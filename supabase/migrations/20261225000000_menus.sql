-- Menus, modifiers and publishing (M1-2, M1-3).
-- The tables hold the working draft. The public only ever reads the published snapshot.

-- Every child row repeats restaurant_id, and composite foreign keys stop it from
-- pointing at another tenant's row.
create table public.menu_categories (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  name text not null check (length(name) between 1 and 80),
  description text not null default '',
  position integer not null default 0,
  is_active boolean not null default true,
  unique (restaurant_id, id)
);

create table public.menu_items (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  category_id uuid not null,
  name text not null check (length(name) between 1 and 120),
  description text not null default '',
  price_cents integer not null check (price_cents between 0 and 1000000),
  photo_url text,
  dietary_tags text[] not null default '{}'
    check (dietary_tags <@ '{vegetarian,vegan,jain,halal,gluten_free,dairy_free}'::text[]),
  -- null = the restaurant hasn't said; '{}' = it confirmed there are none.
  -- Never show null as "allergen free".
  allergens text[]
    check (allergens <@ '{milk,egg,fish,shellfish,tree_nuts,peanuts,wheat,soy,sesame}'::text[]),
  is_available boolean not null default true,
  position integer not null default 0,
  unique (restaurant_id, id),
  foreign key (restaurant_id, category_id)
    references public.menu_categories (restaurant_id, id)
);
create index menu_items_category_idx on public.menu_items (restaurant_id, category_id);

create table public.modifier_groups (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  name text not null check (length(name) between 1 and 80),
  min_select smallint not null default 0 check (min_select >= 0),
  max_select smallint not null default 1 check (max_select >= 1),
  check (max_select >= min_select),
  unique (restaurant_id, id)
);

create table public.modifiers (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  group_id uuid not null,
  name text not null check (length(name) between 1 and 80),
  price_cents integer not null default 0 check (price_cents between 0 and 1000000), -- added to the item price
  is_available boolean not null default true,
  position integer not null default 0,
  foreign key (restaurant_id, group_id)
    references public.modifier_groups (restaurant_id, id) on delete cascade
);
create index modifiers_group_idx on public.modifiers (restaurant_id, group_id);

create table public.menu_item_modifier_groups (
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  item_id uuid not null,
  group_id uuid not null,
  position integer not null default 0,
  primary key (item_id, group_id),
  foreign key (restaurant_id, item_id)
    references public.menu_items (restaurant_id, id) on delete cascade,
  foreign key (restaurant_id, group_id)
    references public.modifier_groups (restaurant_id, id) on delete cascade
);
create index menu_item_modifier_groups_item_idx
  on public.menu_item_modifier_groups (restaurant_id, item_id);
create index menu_item_modifier_groups_group_idx
  on public.menu_item_modifier_groups (restaurant_id, group_id);

create table public.menu_snapshots (
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  version integer not null check (version > 0),
  data jsonb not null,
  published_by uuid references auth.users (id) on delete set null,
  published_at timestamptz not null default now(),
  primary key (restaurant_id, version)
);
create index menu_snapshots_published_by_idx on public.menu_snapshots (published_by);

-- The live version. Null until the first publish.
alter table public.restaurants add column menu_version integer;

-- Builds the menu in one statement, so it is one consistent view of the draft.
-- Availability is left out on purpose: it changes live, see sold_out_ids().
create function private.build_menu(target uuid)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('currency', 'USD', 'categories', coalesce(jsonb_agg(
    jsonb_build_object(
      'id', c.id, 'name', c.name, 'description', c.description, 'items', items.list
    ) order by c.position, c.name, c.id), '[]'::jsonb))
  from public.menu_categories c
  cross join lateral (
    select jsonb_agg(jsonb_build_object(
      'id', i.id, 'name', i.name, 'description', i.description,
      'price_cents', i.price_cents, 'photo_url', i.photo_url,
      'dietary_tags', to_jsonb(i.dietary_tags), 'allergens', to_jsonb(i.allergens),
      'modifier_groups', groups.list
    ) order by i.position, i.name, i.id) as list
    from public.menu_items i
    cross join lateral (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', g.id, 'name', g.name, 'min_select', g.min_select, 'max_select', g.max_select,
        'options', options.list
      ) order by l.position, g.name, g.id), '[]'::jsonb) as list
      from public.menu_item_modifier_groups l
      join public.modifier_groups g on g.id = l.group_id
      cross join lateral (
        select coalesce(jsonb_agg(jsonb_build_object(
          'id', m.id, 'name', m.name, 'price_cents', m.price_cents
        ) order by m.position, m.name, m.id), '[]'::jsonb) as list
        from public.modifiers m where m.group_id = g.id
      ) options
      where l.item_id = i.id
    ) groups
    where i.category_id = c.id
  ) items
  where c.restaurant_id = target and c.is_active and items.list is not null;
$$;

create function private.publish_menu(target uuid, actor uuid)
returns integer language plpgsql set search_path = '' as $$
declare
  r public.restaurants;
  menu jsonb;
  problem text;
  next_version integer;
begin
  -- The lock makes two people publishing at once take turns.
  select * into r from public.restaurants where id = target for update;
  if not found then
    raise exception 'Restaurant not found' using errcode = 'P0002';
  end if;
  if r.status = 'suspended' then
    raise exception 'This restaurant is suspended' using errcode = 'P0001';
  end if;

  menu := private.build_menu(target);
  if jsonb_array_length(menu -> 'categories') = 0 then
    raise exception 'Add at least one item before publishing' using errcode = 'P0001';
  end if;
  select format('"%s" on "%s" needs at least %s option(s)',
      g ->> 'name', i ->> 'name', greatest((g ->> 'min_select')::int, 1))
    into problem
  from jsonb_array_elements(menu -> 'categories') c,
    jsonb_array_elements(c -> 'items') i,
    jsonb_array_elements(i -> 'modifier_groups') g
  where jsonb_array_length(g -> 'options') < greatest((g ->> 'min_select')::int, 1)
  limit 1;
  if problem is not null then
    raise exception '%', problem using errcode = 'P0001';
  end if;

  next_version := coalesce(r.menu_version, 0) + 1;
  insert into public.menu_snapshots (restaurant_id, version, data, published_by)
    values (target, next_version, menu, actor);
  update public.restaurants set menu_version = next_version, status = 'published'
    where id = target;
  return next_version;
end;
$$;

-- What the admin portal calls.
create function public.publish_menu(target uuid)
returns integer language plpgsql security definer set search_path = '' as $$
begin
  if not private.has_role(target, '{owner,manager}') then
    raise exception 'Only an owner or manager can publish' using errcode = '42501';
  end if;
  return private.publish_menu(target, (select auth.uid()));
end;
$$;

-- Sold-out is live, without publishing. Any team member can flip it, including staff,
-- who can't edit anything else on the menu.
create function public.set_item_available(target_item uuid, available boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare owner_restaurant uuid;
begin
  select restaurant_id into owner_restaurant from public.menu_items where id = target_item;
  if owner_restaurant is null
    or not private.has_role(owner_restaurant, '{owner,manager,staff}') then
    raise exception 'Item not found' using errcode = '42501';
  end if;
  update public.menu_items set is_available = available where id = target_item;
end;
$$;

-- Ids of sold-out items and options, for overlaying on the published menu.
create function public.sold_out_ids(target uuid)
returns setof uuid language sql stable security definer set search_path = '' as $$
  select i.id from public.menu_items i
    where i.restaurant_id = target and not i.is_available and private.is_published(target)
  union all
  select m.id from public.modifiers m
    where m.restaurant_id = target and not m.is_available and private.is_published(target);
$$;

create function private.is_live_menu(target uuid, candidate integer)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.restaurants r
    where r.id = target and r.status = 'published' and r.menu_version = candidate
  );
$$;

revoke all on function private.build_menu(uuid) from public;
revoke all on function private.publish_menu(uuid, uuid) from public;
revoke all on function private.is_live_menu(uuid, integer) from public;
revoke all on function public.publish_menu(uuid) from public, anon, authenticated;
revoke all on function public.set_item_available(uuid, boolean) from public, anon, authenticated;
revoke all on function public.sold_out_ids(uuid) from public, anon, authenticated;
grant execute on function private.is_live_menu(uuid, integer) to anon, authenticated;
grant execute on function public.publish_menu(uuid) to authenticated;
grant execute on function public.set_item_available(uuid, boolean) to authenticated;
grant execute on function public.sold_out_ids(uuid) to anon, authenticated, service_role;

do $$
declare t text;
begin
  foreach t in array array['menu_categories', 'menu_items', 'modifier_groups', 'modifiers',
    'menu_item_modifier_groups'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format(
      'create policy "team reads the draft" on public.%I for select to authenticated
         using (private.has_role(restaurant_id, ''{owner,manager,staff}''))', t);
    execute format(
      'create policy "owners and managers insert" on public.%I for insert to authenticated
         with check (private.has_role(restaurant_id, ''{owner,manager}''))', t);
    execute format(
      'create policy "owners and managers update" on public.%I for update to authenticated
         using (private.has_role(restaurant_id, ''{owner,manager}''))
         with check (private.has_role(restaurant_id, ''{owner,manager}''))', t);
    execute format(
      'create policy "owners and managers delete" on public.%I for delete to authenticated
         using (private.has_role(restaurant_id, ''{owner,manager}''))', t);
  end loop;
end $$;

-- Snapshots are written only by publish_menu().
alter table public.menu_snapshots enable row level security;
revoke all on public.menu_snapshots from anon, authenticated;
grant select on public.menu_snapshots to anon, authenticated;
grant all on public.menu_snapshots to service_role;
create policy "live menu is public, history is for the team" on public.menu_snapshots
  for select to anon, authenticated
  using (private.is_live_menu(restaurant_id, version)
    or private.has_role(restaurant_id, '{owner,manager,staff}'));
