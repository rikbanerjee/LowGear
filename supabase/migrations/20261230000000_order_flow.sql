-- Taking and handling orders, paid at pickup (M4-2, M4-3, M4-4, M4-5, M4-7, M4-8, M4-18, M4-19).
--
-- Every rule lives here, in one transaction per order, so the website, the order screen and
-- later the chat and agents can't disagree. Two promises drive the design:
--   1. An order is only taken while someone can hear it: see private.ordering_state().
--   2. Every order gets an answer: one that nobody answers cancels itself, and the customer sees it.
-- Neither needs a scheduled job. They are worked out whenever anyone looks.
--
-- Anything that adds or moves an order first locks the restaurant's row, so they take turns.

alter table public.restaurants
  add column tax_percent numeric(5, 3) not null default 7 check (tax_percent between 0 and 20),
  -- With ordering_paused: turns itself back on at this time. Null means until someone does it.
  add column paused_until timestamptz;
grant update (tax_percent, paused_until) on public.restaurants to authenticated;

-- Null means not counted. Zero is sold out.
alter table public.menu_items
  add column portions_left integer check (portions_left between 0 and 999);

alter table public.orders
  add column reason text check (reason in ('too_busy', 'sold_out', 'closing', 'no_answer',
    'customer', 'no_show')),
  add column status_at timestamptz not null default now(),
  -- Tells a retry of the same order from a changed one.
  add column request_hash text not null default '';
create index orders_day_idx on public.orders (restaurant_id, created_at);

alter table public.order_items
  add column counted boolean not null default false; -- took from portions_left

-- An order screen that is on, can be heard, and has the restaurant's orders showing.
create table public.board_sessions (
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  id uuid not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  started_at timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  primary key (restaurant_id, id)
);
create index board_sessions_user_idx on public.board_sessions (user_id);
alter table public.board_sessions enable row level security;
revoke all on public.board_sessions from anon, authenticated;
grant all on public.board_sessions to service_role;

-- When the restaurant is open -------------------------------------------------------------

-- Today's opening times that haven't ended yet, and last night's if it is still running.
create function private.open_windows(target uuid, at timestamptz)
returns table (opens timestamptz, closes timestamptz) language sql stable set search_path = '' as $$
  with days as (
    select r.id, r.timezone as tz, (at at time zone r.timezone)::date + o as day
    from public.restaurants r, unnest(array[-1, 0]) o
    where r.id = target
  ), periods as (
    select d.tz, d.day, s.opens_at, s.closes_at
    from days d join public.special_hours s on s.restaurant_id = d.id and s.date = d.day
    where s.opens_at is not null
    union all
    select d.tz, d.day, h.opens_at, h.closes_at
    from days d join public.opening_hours h
      on h.restaurant_id = d.id and h.weekday = extract(dow from d.day)
    where not exists (
      select 1 from public.special_hours s where s.restaurant_id = d.id and s.date = d.day)
  ), windows as (
    select (p.day + p.opens_at) at time zone p.tz as opens,
      (p.day + p.closes_at
        + case when p.closes_at <= p.opens_at then interval '1 day' else interval '0' end)
        at time zone p.tz as closes
    from periods p
  )
  select w.opens, w.closes from windows w where w.closes > at order by w.opens;
$$;

-- Pickup times still possible today, every 15 minutes. asap is false when the kitchen closes
-- before a new order would be done.
create function private.pickup_times(target uuid, at timestamptz)
returns table (asap boolean, slots timestamptz[]) language sql stable set search_path = '' as $$
  with w as (
    select v.opens, v.closes, make_interval(mins => r.pickup_minutes) as lead
    from public.restaurants r, private.open_windows(target, at) v
    where r.id = target
  )
  select
    exists (select 1 from w where w.opens <= at and w.closes >= at + w.lead),
    coalesce((
      select array_agg(s order by s) from w, generate_series(
        date_bin('15 minutes', greatest(at, w.opens) + w.lead + interval '15 minutes'
          - interval '1 microsecond', 'epoch'::timestamptz),
        w.closes, interval '15 minutes') s
    ), '{}');
$$;

create function private.is_paused(r public.restaurants)
returns boolean language sql stable set search_path = '' as $$
  select r.ordering_paused and (r.paused_until is null or r.paused_until > now());
$$;

-- Why a restaurant can or can't take an order this minute:
--   paused   someone turned orders off
--   closed   outside opening hours
--   ended    open, but too late for a new order today
--   offline  no order screen has checked in for a minute, so nobody would see it
--   waiting  an order has gone unanswered for 6 minutes, so don't pile on more
create function private.ordering_state(r public.restaurants)
returns text language sql stable set search_path = '' as $$
  select case
    when r.status <> 'published' or r.menu_version is null then 'unpublished'
    when private.is_paused(r) then 'paused'
    when not exists (select 1 from private.open_windows(r.id, now()) w where w.opens <= now())
      then 'closed'
    when (select not t.asap and t.slots = '{}' from private.pickup_times(r.id, now()) t)
      then 'ended'
    when not exists (select 1 from public.board_sessions b
      where b.restaurant_id = r.id and b.last_seen > now() - interval '60 seconds') then 'offline'
    when exists (select 1 from public.orders o where o.restaurant_id = r.id
      and o.status = 'pending' and o.created_at < now() - interval '6 minutes') then 'waiting'
    else 'open'
  end;
$$;

-- What the public site needs to offer checkout.
create function public.ordering_status(target uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('state', private.ordering_state(r), 'asap', t.asap,
    'slots', to_jsonb(t.slots), 'pickup_minutes', r.pickup_minutes,
    'tax_percent', r.tax_percent,
    'paused_until', case when private.is_paused(r) then r.paused_until end)
  from public.restaurants r, private.pickup_times(r.id, now()) t
  where r.id = target and r.status = 'published';
$$;

-- Moving an order -------------------------------------------------------------------------

-- The only place an order's status changes. The caller holds the restaurant's lock.
create function private.set_order_status(o public.orders, to_status public.order_status,
  actor uuid, why text default null, estimate timestamptz default null)
returns void language plpgsql set search_path = '' as $$
begin
  update public.orders set
    status = to_status,
    status_at = now(),
    reason = why,
    ready_estimate = coalesce(estimate, ready_estimate),
    -- Paid at the counter for now. Card payment will set this on its own.
    payment_status = (case when to_status = 'completed' then 'paid' else 'unpaid' end)
      ::public.payment_status
  where id = o.id;
  insert into public.order_events (restaurant_id, order_id, from_status, to_status, actor, note)
    values (o.restaurant_id, o.id, o.status, to_status, actor, coalesce(why, ''));
  -- The food wasn't handed over, so the portions can be sold again. A no-show's was cooked.
  if to_status in ('rejected', 'cancelled') and why is distinct from 'no_show' then
    update public.menu_items m set portions_left = least(m.portions_left + i.qty, 999)
    from (select menu_item_id, sum(qty)::integer as qty from public.order_items
      where order_id = o.id and counted group by menu_item_id) i
    where m.id = i.menu_item_id and m.portions_left is not null;
  end if;
end;
$$;

-- Nobody waits forever: an order without an answer for 15 minutes is off.
create function private.cancel_unanswered(target uuid)
returns void language plpgsql set search_path = '' as $$
declare o public.orders;
begin
  if not exists (select 1 from public.orders p where p.restaurant_id = target
    and p.status = 'pending' and p.created_at < now() - interval '15 minutes') then
    return;
  end if;
  perform 1 from public.restaurants r where r.id = target for no key update;
  for o in select * from public.orders p where p.restaurant_id = target
    and p.status = 'pending' and p.created_at < now() - interval '15 minutes' for update
  loop
    perform private.set_order_status(o, 'cancelled', null, 'no_answer');
  end loop;
end;
$$;

-- Placing an order ------------------------------------------------------------------------

-- request: {key, name, phone, notes, pickup_time, menu_version, total_cents,
--           lines: [{item_id, option_ids, quantity, notes}]}
-- Answers {token, number, same} or {problem, about?}. A problem means nothing was saved.
-- Sending the same key again never makes a second order. It answers with the first one, and
-- "same" says whether that order is what was asked for this time.
create function public.place_order(slug text, request jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  r public.restaurants;
  menu jsonb;
  key text := request ->> 'key';
  hash text := md5((request - 'key')::text);
  who text := btrim(regexp_replace(coalesce(request ->> 'name', ''), '\s+', ' ', 'g'));
  digits text := regexp_replace(coalesce(request ->> 'phone', ''), '\D', '', 'g');
  number_ok text;
  wants timestamptz := (request ->> 'pickup_time')::timestamptz;
  times record;
  state text;
  gone uuid[];
  l record;
  g jsonb;
  item jsonb;
  picked jsonb;
  chosen uuid[];
  extras jsonb;
  matched integer;
  unit bigint;
  subtotal bigint := 0;
  tax bigint;
  priced jsonb := '[]';
  short record;
  buyer uuid;
  made public.orders;
begin
  if key is null or length(key) not between 16 and 200
    or jsonb_typeof(request -> 'lines') is distinct from 'array' then
    raise exception 'Not an order' using errcode = '22023';
  end if;
  select * into r from public.restaurants x
    where x.slug = place_order.slug and x.status = 'published' for no key update;
  if not found then
    return jsonb_build_object('problem', 'unpublished');
  end if;

  select * into made from public.orders o
    where o.restaurant_id = r.id and o.idempotency_key = key;
  if found then
    return jsonb_build_object('token', made.status_token, 'number', made.number,
      'same', made.request_hash = hash);
  end if;

  perform private.cancel_unanswered(r.id);
  state := private.ordering_state(r);
  if state <> 'open' then
    return jsonb_build_object('problem', state);
  end if;

  if length(who) not between 1 and 80 then
    return jsonb_build_object('problem', 'name');
  end if;
  number_ok := case
    when length(digits) = 10 then '+1' || digits
    when length(digits) = 11 and digits like '1%' then '+' || digits
    when btrim(request ->> 'phone') like '+%' and length(digits) between 8 and 15
      then '+' || digits
  end;
  if number_ok is null then
    return jsonb_build_object('problem', 'phone');
  end if;

  -- Limits on one person, or a script, filling the kitchen with orders nobody will collect.
  if (select count(*) from public.orders o
      join public.customers c on c.id = o.customer_id
      where o.restaurant_id = r.id and c.phone = number_ok
        and o.created_at > now() - interval '1 hour') >= 5
    or (select count(*) from public.orders o
      where o.restaurant_id = r.id and o.status = 'pending') >= 25 then
    return jsonb_build_object('problem', 'busy');
  end if;

  select * into times from private.pickup_times(r.id, now());
  if wants is null then
    if not times.asap then
      return jsonb_build_object('problem', 'time');
    end if;
  -- Ten minutes of slack, for a page that was open a while before the customer pressed send.
  elsif not exists (select 1 from private.open_windows(r.id, now()) w
      where wants <= w.closes and wants >= greatest(w.opens, now())
        + make_interval(mins => r.pickup_minutes) - interval '10 minutes') then
    return jsonb_build_object('problem', 'time');
  end if;

  if (request ->> 'menu_version')::integer is distinct from r.menu_version then
    return jsonb_build_object('problem', 'menu_changed');
  end if;
  select s.data into menu from public.menu_snapshots s
    where s.restaurant_id = r.id and s.version = r.menu_version;
  if jsonb_array_length(request -> 'lines') not between 1 and 50 then
    return jsonb_build_object('problem',
      case jsonb_array_length(request -> 'lines') when 0 then 'empty' else 'too_big' end);
  end if;

  gone := array(select public.sold_out_ids(r.id));
  for l in
    select (x ->> 'item_id')::uuid as id, (x ->> 'quantity')::integer as qty,
      btrim(left(coalesce(x ->> 'notes', ''), 200)) as notes, n,
      array(select jsonb_array_elements_text(x -> 'option_ids')::uuid) as options
    from jsonb_array_elements(request -> 'lines') with ordinality e (x, n) order by n
  loop
    if l.qty is null or l.qty not between 1 and 50 then
      return jsonb_build_object('problem', 'too_big');
    end if;
    select i into item from jsonb_array_elements(menu -> 'categories') c,
      jsonb_array_elements(c -> 'items') i where (i ->> 'id')::uuid = l.id limit 1;
    if not found then
      return jsonb_build_object('problem', 'menu_changed');
    end if;
    if l.id = any (gone) then
      return jsonb_build_object('problem', 'sold_out', 'about', item ->> 'name');
    end if;
    unit := (item ->> 'price_cents')::bigint;
    extras := '[]';
    matched := 0;
    for g in select value from jsonb_array_elements(item -> 'modifier_groups') loop
      select coalesce(jsonb_agg(jsonb_build_object('group', g ->> 'name', 'name', o ->> 'name',
          'price_cents', (o ->> 'price_cents')::integer) order by n), '[]'),
        array_agg((o ->> 'id')::uuid), unit + coalesce(sum((o ->> 'price_cents')::bigint), 0)
        into picked, chosen, unit
      from jsonb_array_elements(g -> 'options') with ordinality e (o, n)
      where (o ->> 'id')::uuid = any (l.options);
      if jsonb_array_length(picked) not between (g ->> 'min_select')::integer
        and (g ->> 'max_select')::integer then
        return jsonb_build_object('problem', 'choices', 'about', item ->> 'name');
      end if;
      if chosen && gone then
        return jsonb_build_object('problem', 'sold_out', 'about', (
          select o ->> 'name' from jsonb_array_elements(g -> 'options') o
          where (o ->> 'id')::uuid = any (chosen) and (o ->> 'id')::uuid = any (gone) limit 1));
      end if;
      matched := matched + jsonb_array_length(picked);
      extras := extras || picked;
    end loop;
    if matched <> cardinality(l.options) then
      return jsonb_build_object('problem', 'choices', 'about', item ->> 'name');
    end if;
    subtotal := subtotal + unit * l.qty;
    priced := priced || jsonb_build_object('id', l.id, 'name', item ->> 'name', 'unit', unit,
      'qty', l.qty, 'extras', extras, 'notes', l.notes, 'n', l.n);
  end loop;

  -- Paid at pickup, so a very large order needs a conversation first.
  if subtotal > 50000 then
    return jsonb_build_object('problem', 'too_big');
  end if;
  tax := round(subtotal * r.tax_percent / 100);
  -- The customer always pays exactly what their screen said.
  if (request ->> 'total_cents')::bigint is distinct from subtotal + tax then
    return jsonb_build_object('problem', 'menu_changed');
  end if;

  -- Hold the counted dishes until this order is saved, then check them all before taking any.
  perform 1 from public.menu_items m where m.restaurant_id = r.id and m.portions_left is not null
    order by m.id for update;
  select m.name, m.portions_left into short
    from (select (p ->> 'id')::uuid as id, sum((p ->> 'qty')::integer) as qty
      from jsonb_array_elements(priced) p group by 1) want
    join public.menu_items m on m.id = want.id
    where m.portions_left < want.qty limit 1;
  if found then
    return jsonb_build_object('problem', 'not_enough', 'about', short.name,
      'left', short.portions_left);
  end if;

  select c.id into buyer from public.customers c
    where c.restaurant_id = r.id and c.phone = number_ok and lower(c.name) = lower(who) limit 1;
  if not found then
    insert into public.customers (restaurant_id, name, phone) values (r.id, who, number_ok)
      returning id into buyer;
  end if;
  insert into public.orders (restaurant_id, customer_id, number, pickup_time, notes, menu_version,
    currency, subtotal_cents, tax_cents, total_cents, idempotency_key, request_hash)
  values (r.id, buyer,
    (select coalesce(max(o.number), 0) + 1 from public.orders o where o.restaurant_id = r.id),
    wants, btrim(left(coalesce(request ->> 'notes', ''), 300)), r.menu_version,
    menu ->> 'currency', subtotal, tax, subtotal + tax, key, hash)
  returning * into made;
  insert into public.order_items (restaurant_id, order_id, menu_item_id, name_snapshot,
    unit_price_cents, qty, modifiers_snapshot, notes, position, counted)
  select r.id, made.id, (p ->> 'id')::uuid, p ->> 'name', (p ->> 'unit')::integer,
    (p ->> 'qty')::integer, p -> 'extras', p ->> 'notes', (p ->> 'n')::integer,
    exists (select 1 from public.menu_items m
      where m.id = (p ->> 'id')::uuid and m.portions_left is not null)
  from jsonb_array_elements(priced) p;
  update public.menu_items m set portions_left = m.portions_left - want.qty
    from (select menu_item_id, sum(qty)::integer as qty from public.order_items
      where order_id = made.id and counted group by menu_item_id) want
    where m.id = want.menu_item_id;
  insert into public.order_events (restaurant_id, order_id, to_status)
    values (r.id, made.id, 'pending');
  return jsonb_build_object('token', made.status_token, 'number', made.number, 'same', true);
end;
$$;

-- For a customer whose connection dropped before the answer came back.
create function public.find_order(slug text, key text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('token', o.status_token, 'number', o.number)
  from public.orders o join public.restaurants r on r.id = o.restaurant_id
  where r.slug = find_order.slug and o.idempotency_key = find_order.key;
$$;

-- What the customer's private status link shows. No contact details, ids or staff names.
create or replace function public.get_order_by_token(token text)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare shown jsonb; at_restaurant uuid;
begin
  select o.restaurant_id into at_restaurant from public.orders o where o.status_token = token;
  if not found then
    return null;
  end if;
  perform private.cancel_unanswered(at_restaurant);
  select jsonb_build_object(
    'restaurant', jsonb_build_object('slug', r.slug, 'name', r.name, 'phone', r.phone,
      'address', r.address, 'timezone', r.timezone),
    'number', o.number, 'status', o.status, 'reason', o.reason, 'created_at', o.created_at,
    'status_at', o.status_at, 'pickup_time', o.pickup_time, 'ready_estimate', o.ready_estimate,
    'slow', o.status = 'pending' and o.created_at < now() - interval '6 minutes',
    'currency', o.currency, 'subtotal_cents', o.subtotal_cents, 'tax_cents', o.tax_cents,
    'total_cents', o.total_cents, 'payment_status', o.payment_status, 'notes', o.notes,
    'items', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'name', i.name_snapshot, 'qty', i.qty, 'line_total_cents', i.line_total_cents,
        'modifiers', i.modifiers_snapshot, 'notes', i.notes
      ) order by i.position, i.id), '[]'::jsonb)
      from public.order_items i where i.order_id = o.id
    )) into shown
  from public.orders o join public.restaurants r on r.id = o.restaurant_id
  where o.status_token = token;
  return shown;
end;
$$;

-- A customer can change their mind until the kitchen says yes. Answers whether it is off.
create function public.cancel_order_by_token(token text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare o public.orders;
begin
  perform 1 from public.restaurants r where r.id =
    (select x.restaurant_id from public.orders x where x.status_token = token) for no key update;
  select * into o from public.orders x where x.status_token = token for update;
  if not found then
    return false;
  end if;
  if o.status = 'pending' then
    perform private.set_order_status(o, 'cancelled', null, 'customer');
    return true;
  end if;
  return o.status = 'cancelled';
end;
$$;

-- The order screen ------------------------------------------------------------------------

create function private.order_card(o public.orders)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', o.id, 'number', o.number, 'status', o.status,
    'reason', o.reason, 'name', c.name, 'phone', c.phone, 'created_at', o.created_at,
    'status_at', o.status_at, 'pickup_time', o.pickup_time, 'ready_estimate', o.ready_estimate,
    'notes', o.notes, 'currency', o.currency, 'subtotal_cents', o.subtotal_cents,
    'tax_cents', o.tax_cents, 'total_cents', o.total_cents,
    'items', (select coalesce(jsonb_agg(jsonb_build_object('item_id', i.menu_item_id,
        'name', i.name_snapshot, 'qty', i.qty, 'line_total_cents', i.line_total_cents,
        'modifiers', i.modifiers_snapshot, 'notes', i.notes) order by i.position, i.id), '[]')
      from public.order_items i where i.order_id = o.id))
  from public.customers c where c.id = o.customer_id;
$$;

-- Everything the screen shows. With live = true it also counts as the screen's check-in, so
-- a screen that can't get its orders can't keep online ordering on either.
create function public.board_feed(target uuid, session uuid, live boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.restaurants;
begin
  if not private.has_role(target, '{owner,manager,staff}') then
    raise exception 'Restaurant not found' using errcode = '42501';
  end if;
  if live then
    insert into public.board_sessions as b (restaurant_id, id, user_id)
      values (target, session, (select auth.uid()))
      on conflict (restaurant_id, id) do update set last_seen = now(), user_id = excluded.user_id;
    delete from public.board_sessions b
      where b.restaurant_id = target and b.last_seen < now() - interval '7 days';
  else
    delete from public.board_sessions b where b.restaurant_id = target and b.id = session;
  end if;
  perform private.cancel_unanswered(target);
  select * into r from public.restaurants x where x.id = target;
  return jsonb_build_object('now', now(), 'state', private.ordering_state(r),
    'paused', private.is_paused(r),
    'paused_until', case when private.is_paused(r) then r.paused_until end,
    'orders', (select coalesce(jsonb_agg(private.order_card(o) order by o.number), '[]')
      from public.orders o where o.restaurant_id = target
        and o.status in ('pending', 'accepted', 'preparing', 'ready')),
    'recent', (select coalesce(jsonb_agg(private.order_card(o) order by o.status_at desc), '[]')
      from (select * from public.orders x where x.restaurant_id = target
        and x.status in ('completed', 'rejected', 'cancelled')
        and x.status_at > now() - interval '1 hour'
        order by x.status_at desc limit 12) o));
end;
$$;

-- from_status is what the person saw when they tapped. Two screens, a double tap or a resend
-- after a lost connection therefore can't move an order twice. Answers {ok, status}.
create function public.move_order(target_order uuid, from_status public.order_status,
  to_status public.order_status, minutes integer default null, why text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  o public.orders;
  home uuid;
begin
  select x.restaurant_id into home from public.orders x where x.id = target_order;
  if home is null or not private.has_role(home, '{owner,manager,staff}') then
    raise exception 'Order not found' using errcode = '42501';
  end if;
  perform 1 from public.restaurants r where r.id = home for no key update;
  perform private.cancel_unanswered(home);
  select * into o from public.orders x where x.id = target_order for update;
  if o.status <> from_status then
    return jsonb_build_object('ok', o.status = to_status, 'status', o.status);
  end if;
  if (from_status, to_status) not in (
    ('pending', 'accepted'), ('pending', 'rejected'),
    ('accepted', 'ready'), ('accepted', 'cancelled'), ('preparing', 'ready'),
    ('preparing', 'cancelled'), ('ready', 'completed'), ('ready', 'cancelled'),
    -- Undoing a wrong tap.
    ('ready', 'accepted'), ('completed', 'ready')
  ) then
    raise exception 'An order can''t go from % to %', from_status, to_status using errcode = '22023';
  end if;
  if from_status = 'pending' and to_status = 'accepted' and o.pickup_time is null
    and (minutes is null or minutes not between 1 and 240) then
    raise exception 'Say when it will be ready' using errcode = '22023';
  end if;
  if to_status in ('rejected', 'cancelled') and (why is null or why = 'no_answer') then
    raise exception 'Say why' using errcode = '22023';
  end if;
  perform private.set_order_status(o, to_status, (select auth.uid()),
    case when to_status in ('rejected', 'cancelled') then why end,
    case when from_status = 'pending' and to_status = 'accepted'
      then coalesce(o.pickup_time, now() + make_interval(mins => minutes)) end);
  return jsonb_build_object('ok', true, 'status', to_status);
end;
$$;

-- "Running late". Takes the new time and not a number to add, so a resend can't add twice.
create function public.set_ready_time(target_order uuid, ready_at timestamptz)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  update public.orders o set ready_estimate = ready_at
    where o.id = target_order and o.status in ('accepted', 'preparing')
      and private.has_role(o.restaurant_id, '{owner,manager,staff}')
      and ready_at between o.created_at and now() + interval '12 hours';
  return found;
end;
$$;

-- Anyone on the team can stop new orders, because it's the kitchen that gets swamped.
create function public.pause_ordering(target uuid, paused boolean, minutes integer default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.has_role(target, '{owner,manager,staff}') then
    raise exception 'Restaurant not found' using errcode = '42501';
  end if;
  update public.restaurants set ordering_paused = paused,
    paused_until = case when paused and minutes is not null
      then now() + make_interval(mins => least(greatest(minutes, 1), 1440)) end
    where id = target;
end;
$$;

-- One day of finished and open orders, by the restaurant's own clock.
create function public.order_history(target uuid, day date default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  tz text;
  shown date;
begin
  if not private.has_role(target, '{owner,manager,staff}') then
    raise exception 'Restaurant not found' using errcode = '42501';
  end if;
  select r.timezone into tz from public.restaurants r where r.id = target;
  shown := coalesce(day, (now() at time zone tz)::date);
  return (
    with today as (
      select * from public.orders o where o.restaurant_id = target
        and o.created_at >= shown::timestamp at time zone tz
        and o.created_at < (shown + 1)::timestamp at time zone tz
    )
    select jsonb_build_object('day', shown, 'today', (now() at time zone tz)::date,
      'orders', coalesce(jsonb_agg(private.order_card(t) order by t.number desc), '[]'),
      'picked_up', count(*) filter (where t.status = 'completed'),
      'not_made', count(*) filter (where t.status in ('rejected', 'cancelled')),
      'food_cents', coalesce(sum(t.subtotal_cents) filter (where t.status = 'completed'), 0),
      'tax_cents', coalesce(sum(t.tax_cents) filter (where t.status = 'completed'), 0),
      'total_cents', coalesce(sum(t.total_cents) filter (where t.status = 'completed'), 0))
    from (select * from today) t);
end;
$$;

-- Sold out and portion counts -------------------------------------------------------------

create or replace function public.sold_out_ids(target uuid)
returns setof uuid language sql stable security definer set search_path = '' as $$
  select i.id from public.menu_items i where i.restaurant_id = target
    and (not i.is_available or i.portions_left = 0) and private.is_published(target)
  union all
  select m.id from public.modifiers m
    where m.restaurant_id = target and not m.is_available and private.is_published(target)
  union all
  select w.id from private.withdrawn w
    where w.restaurant_id = target and private.is_published(target);
$$;

-- Putting a dish back on sale also clears a count that had run out.
create or replace function public.set_item_available(target_item uuid, available boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare owner_restaurant uuid;
begin
  select restaurant_id into owner_restaurant from public.menu_items where id = target_item;
  if owner_restaurant is null
    or not private.has_role(owner_restaurant, '{owner,manager,staff}') then
    raise exception 'Item not found' using errcode = '42501';
  end if;
  update public.menu_items set is_available = available,
    portions_left = case when available and portions_left = 0 then null else portions_left end
    where id = target_item;
end;
$$;

-- "Only 6 left tonight". Null stops counting.
create function public.set_item_portions(target_item uuid, portions integer)
returns void language plpgsql security definer set search_path = '' as $$
declare owner_restaurant uuid;
begin
  select restaurant_id into owner_restaurant from public.menu_items where id = target_item;
  if owner_restaurant is null
    or not private.has_role(owner_restaurant, '{owner,manager,staff}') then
    raise exception 'Item not found' using errcode = '42501';
  end if;
  update public.menu_items set portions_left = portions where id = target_item;
end;
$$;

-- Who can call what. Helpers are for the functions above only.
do $$
declare f text;
begin
  foreach f in array array['open_windows(uuid, timestamptz)', 'pickup_times(uuid, timestamptz)',
    'is_paused(public.restaurants)', 'ordering_state(public.restaurants)',
    'set_order_status(public.orders, public.order_status, uuid, text, timestamptz)',
    'cancel_unanswered(uuid)', 'order_card(public.orders)'] loop
    execute format('revoke all on function private.%s from public', f);
  end loop;
  foreach f in array array['ordering_status(uuid)', 'place_order(text, jsonb)',
    'find_order(text, text)', 'cancel_order_by_token(text)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to anon, authenticated, service_role', f);
  end loop;
  foreach f in array array['board_feed(uuid, uuid, boolean)',
    'move_order(uuid, public.order_status, public.order_status, integer, text)',
    'set_ready_time(uuid, timestamptz)', 'pause_ordering(uuid, boolean, integer)',
    'order_history(uuid, date)', 'set_item_portions(uuid, integer)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
