-- Customers and orders (M1-4). Nothing here is public. Customers see their own order
-- only through get_order_by_token(). Rows are written by server code (service_role);
-- order placement is M4-4 and status changes are M4-8.

create type public.order_status as enum
  ('pending', 'accepted', 'preparing', 'ready', 'completed', 'rejected', 'cancelled');
create type public.payment_status as enum ('unpaid', 'paid', 'refunded');
create type public.order_source as enum ('web', 'chat', 'agent');
create type public.contact_channel as enum ('email', 'sms');
create type public.verification_method as enum ('email_link', 'sms_code');

-- One row per restaurant, never shared, so no restaurant can see where else someone orders.
create table public.customers (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  name text not null check (length(name) between 1 and 120),
  phone text,
  email text,
  created_at timestamptz not null default now(),
  check (phone is not null or email is not null),
  unique (restaurant_id, id)
);

-- Marketing opt-in. No row, or a revoked one, means no.
create table public.customer_consents (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  customer_id uuid not null,
  channel public.contact_channel not null,
  wording text not null check (length(wording) > 0), -- exactly what the customer agreed to
  granted_at timestamptz not null default now(),
  revoked_at timestamptz check (revoked_at >= granted_at),
  foreign key (restaurant_id, customer_id)
    references public.customers (restaurant_id, id) on delete cascade
);
create index customer_consents_customer_idx
  on public.customer_consents (restaurant_id, customer_id);
create unique index customer_consents_active_idx
  on public.customer_consents (customer_id, channel) where revoked_at is null;

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  customer_id uuid not null,
  number integer not null check (number > 0),
  status public.order_status not null default 'pending',
  source public.order_source not null default 'web',
  pickup_time timestamptz, -- null = as soon as possible
  ready_estimate timestamptz, -- set when staff accept
  notes text not null default '' check (length(notes) <= 500),
  menu_version integer not null,
  currency text not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  subtotal_cents integer not null check (subtotal_cents >= 0),
  tax_cents integer not null default 0 check (tax_cents >= 0),
  total_cents integer not null,
  payment_status public.payment_status not null default 'unpaid',
  idempotency_key text not null check (length(idempotency_key) between 8 and 200),
  -- Two random UUIDs: 244 random bits, so the status link can't be guessed.
  status_token text not null unique
    default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  created_at timestamptz not null default now(),
  check (total_cents = subtotal_cents + tax_cents),
  unique (restaurant_id, id),
  unique (restaurant_id, number),
  unique (restaurant_id, idempotency_key),
  foreign key (restaurant_id, customer_id) references public.customers (restaurant_id, id),
  foreign key (restaurant_id, menu_version)
    references public.menu_snapshots (restaurant_id, version)
);
create index orders_board_idx on public.orders (restaurant_id, status, created_at);
create index orders_customer_idx on public.orders (restaurant_id, customer_id);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  order_id uuid not null,
  menu_item_id uuid not null, -- id inside the snapshot; the draft item may be gone, so no foreign key
  name_snapshot text not null,
  unit_price_cents integer not null check (unit_price_cents >= 0), -- includes modifiers
  qty integer not null check (qty between 1 and 99),
  line_total_cents integer generated always as (unit_price_cents * qty) stored,
  modifiers_snapshot jsonb not null default '[]' check (jsonb_typeof(modifiers_snapshot) = 'array'),
  notes text not null default '' check (length(notes) <= 300),
  position integer not null default 0,
  foreign key (restaurant_id, order_id)
    references public.orders (restaurant_id, id) on delete cascade
);
create index order_items_order_idx on public.order_items (restaurant_id, order_id);

create table public.order_events (
  id bigint generated always as identity primary key,
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  order_id uuid not null,
  from_status public.order_status, -- null for the first event
  to_status public.order_status not null,
  actor uuid references auth.users (id) on delete set null, -- null = customer or system
  note text not null default '',
  at timestamptz not null default now(),
  foreign key (restaurant_id, order_id)
    references public.orders (restaurant_id, id) on delete cascade
);
create index order_events_order_idx on public.order_events (restaurant_id, order_id, at);
create index order_events_actor_idx on public.order_events (actor);

-- An AI agent's proposed order. It becomes an order only after the customer confirms.
create table public.order_intents (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  agent_id text not null check (length(agent_id) between 1 and 200),
  cart jsonb not null,
  customer_name text not null,
  customer_email text,
  customer_phone text,
  verification_method public.verification_method not null default 'email_link',
  token_hash text not null unique, -- hash only; the real token goes to the customer
  expires_at timestamptz not null,
  confirmed_order_id uuid,
  created_at timestamptz not null default now(),
  check (case verification_method
    when 'email_link' then customer_email is not null
    else customer_phone is not null end),
  foreign key (restaurant_id, confirmed_order_id)
    references public.orders (restaurant_id, id) on delete cascade
);
create index order_intents_restaurant_idx on public.order_intents (restaurant_id, created_at);
create index order_intents_order_idx on public.order_intents (restaurant_id, confirmed_order_id);

-- What the customer's private status link shows. No contact details, ids or staff notes.
create function public.get_order_by_token(token text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'restaurant', jsonb_build_object('slug', r.slug, 'name', r.name, 'phone', r.phone,
      'address', r.address, 'timezone', r.timezone),
    'number', o.number, 'status', o.status, 'created_at', o.created_at,
    'pickup_time', o.pickup_time, 'ready_estimate', o.ready_estimate,
    'currency', o.currency, 'subtotal_cents', o.subtotal_cents, 'tax_cents', o.tax_cents,
    'total_cents', o.total_cents, 'payment_status', o.payment_status,
    'items', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'name', i.name_snapshot, 'qty', i.qty, 'line_total_cents', i.line_total_cents,
        'modifiers', i.modifiers_snapshot, 'notes', i.notes
      ) order by i.position, i.id), '[]'::jsonb)
      from public.order_items i where i.order_id = o.id
    ))
  from public.orders o join public.restaurants r on r.id = o.restaurant_id
  where o.status_token = token;
$$;
revoke all on function public.get_order_by_token(text) from public, anon, authenticated;
grant execute on function public.get_order_by_token(text) to anon, authenticated, service_role;

do $$
declare t text;
begin
  foreach t in array array['customers', 'customer_consents', 'orders', 'order_items',
    'order_events', 'order_intents'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    -- order_intents stay server-only: unconfirmed requests never reach the restaurant.
    if t <> 'order_intents' then
      execute format('grant select on public.%I to authenticated', t);
      execute format(
        'create policy "team reads its own" on public.%I for select to authenticated
           using (private.has_role(restaurant_id, ''{owner,manager,staff}''))', t);
    end if;
  end loop;
end $$;
