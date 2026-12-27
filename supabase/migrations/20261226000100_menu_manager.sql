-- Menu manager (M2-3, M2-4, M2-7, M2-8).
-- Saves that touch several rows go through one function, so a dropped connection can't leave
-- a dish without its choices. They run as the caller, so the existing policies still apply.

-- Dishes and options that must stay unavailable on the live menu until the next publish.
-- Without this, deleting a sold-out dish would delete its sold-out mark too, and customers
-- could order it again from the menu that is still live.
create table private.withdrawn (
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  id uuid not null,
  primary key (restaurant_id, id)
);
alter table private.withdrawn enable row level security;

create function private.remember_withdrawn()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- A deleted dish always stops selling. A deleted option only if it was sold out: taking away
  -- the last choice of a required group would otherwise block every dish that uses it.
  if tg_table_name = 'menu_items' or not old.is_available then
    insert into private.withdrawn (restaurant_id, id)
    select r.id, old.id from public.restaurants r where r.id = old.restaurant_id
    on conflict do nothing;
  end if;
  return null;
end;
$$;
create trigger remember_withdrawn after delete on public.menu_items
  for each row execute function private.remember_withdrawn();
create trigger remember_withdrawn after delete on public.modifiers
  for each row execute function private.remember_withdrawn();

-- A new live menu no longer has them.
create function private.forget_withdrawn()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from private.withdrawn where restaurant_id = new.restaurant_id;
  return null;
end;
$$;
create trigger forget_withdrawn after insert on public.menu_snapshots
  for each row execute function private.forget_withdrawn();

create or replace function public.sold_out_ids(target uuid)
returns setof uuid language sql stable security definer set search_path = '' as $$
  select i.id from public.menu_items i
    where i.restaurant_id = target and not i.is_available and private.is_published(target)
  union all
  select m.id from public.modifiers m
    where m.restaurant_id = target and not m.is_available and private.is_published(target)
  union all
  select w.id from private.withdrawn w
    where w.restaurant_id = target and private.is_published(target);
$$;

-- dish: {category_id, name, description, price_cents, dietary_tags, allergens, group_ids}
create function public.save_menu_item(target uuid, dish jsonb, item uuid default null)
returns uuid language plpgsql set search_path = '' as $$
declare
  saved uuid := item;
  category uuid := (dish ->> 'category_id')::uuid;
  tags text[] := array(select jsonb_array_elements_text(dish -> 'dietary_tags'));
  -- Null stays null: the restaurant hasn't said.
  contains text[] := case when jsonb_typeof(dish -> 'allergens') = 'array'
    then array(select jsonb_array_elements_text(dish -> 'allergens')) end;
  last integer;
begin
  if not private.has_role(target, '{owner,manager}') then
    raise exception 'Only an owner or manager can change the menu' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(target::text, 0));
  select coalesce(max(i.position), 0) + 1 into last
    from public.menu_items i where i.restaurant_id = target and i.category_id = category;

  if saved is null then
    insert into public.menu_items (restaurant_id, category_id, name, description, price_cents,
      dietary_tags, allergens, position)
    values (target, category, dish ->> 'name', dish ->> 'description',
      (dish ->> 'price_cents')::integer, tags, contains, last)
    returning id into saved;
  else
    update public.menu_items i set
      name = dish ->> 'name',
      description = dish ->> 'description',
      price_cents = (dish ->> 'price_cents')::integer,
      dietary_tags = tags,
      allergens = contains,
      position = case when i.category_id = category then i.position else last end,
      category_id = category
    where i.id = saved and i.restaurant_id = target;
    if not found then
      raise exception 'Dish not found' using errcode = 'P0002';
    end if;
    delete from public.menu_item_modifier_groups l where l.item_id = saved;
  end if;

  insert into public.menu_item_modifier_groups (restaurant_id, item_id, group_id, position)
  select target, saved, g.id::uuid, g.n
  from jsonb_array_elements_text(dish -> 'group_ids') with ordinality g (id, n);
  return saved;
end;
$$;

-- choice: {name, min_select, max_select, options: [{id?, name, price_cents}]}
-- Options keep their id, so carts and sold-out marks survive a rename or a new price.
create function public.save_modifier_group(target uuid, choice jsonb, grp uuid default null)
returns uuid language plpgsql set search_path = '' as $$
declare
  saved uuid := grp;
  options jsonb := choice -> 'options';
  how_many integer := jsonb_array_length(options);
  o record;
begin
  if not private.has_role(target, '{owner,manager}') then
    raise exception 'Only an owner or manager can change the menu' using errcode = '42501';
  end if;
  if how_many not between 1 and 30 or (choice ->> 'max_select')::integer > how_many then
    raise exception 'Not enough options' using errcode = '23514';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(target::text, 0));

  if saved is null then
    insert into public.modifier_groups (restaurant_id, name, min_select, max_select)
    values (target, choice ->> 'name', (choice ->> 'min_select')::smallint,
      (choice ->> 'max_select')::smallint)
    returning id into saved;
  else
    update public.modifier_groups g set
      name = choice ->> 'name',
      min_select = (choice ->> 'min_select')::smallint,
      max_select = (choice ->> 'max_select')::smallint
    where g.id = saved and g.restaurant_id = target;
    if not found then
      raise exception 'Choice not found' using errcode = 'P0002';
    end if;
    delete from public.modifiers m where m.group_id = saved and not exists (
      select 1 from jsonb_array_elements(options) x where (x ->> 'id')::uuid = m.id);
  end if;

  for o in
    select (x ->> 'id')::uuid as id, x ->> 'name' as name, (x ->> 'price_cents')::integer as cents, n
    from jsonb_array_elements(options) with ordinality e (x, n)
  loop
    if o.id is null then
      insert into public.modifiers (restaurant_id, group_id, name, price_cents, position)
      values (target, saved, o.name, o.cents, o.n);
    else
      update public.modifiers m set name = o.name, price_cents = o.cents, position = o.n
      where m.id = o.id and m.group_id = saved;
      if not found then
        raise exception 'This choice was changed somewhere else' using errcode = 'P0002';
      end if;
    end if;
  end loop;
  return saved;
end;
$$;

-- Takes the ids in their new order. Ids from anywhere else are ignored.
create function public.reorder_menu(target uuid, ids uuid[])
returns void language plpgsql set search_path = '' as $$
begin
  if not private.has_role(target, '{owner,manager}') then
    raise exception 'Only an owner or manager can change the menu' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(target::text, 0));
  update public.menu_categories c set position = o.n
    from unnest(ids) with ordinality o (id, n) where c.id = o.id and c.restaurant_id = target;
  update public.menu_items i set position = o.n
    from unnest(ids) with ordinality o (id, n) where i.id = o.id and i.restaurant_id = target;
end;
$$;

-- The option version of set_item_available(): live at once, and staff may use it.
create function public.set_modifier_available(target_modifier uuid, available boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare owner_restaurant uuid;
begin
  select restaurant_id into owner_restaurant from public.modifiers where id = target_modifier;
  if owner_restaurant is null
    or not private.has_role(owner_restaurant, '{owner,manager,staff}') then
    raise exception 'Option not found' using errcode = '42501';
  end if;
  update public.modifiers set is_available = available where id = target_modifier;
end;
$$;

-- What publishing would put live right now, for the review page and the preview.
create function public.draft_menu(target uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.has_role(target, '{owner,manager,staff}') then
    raise exception 'Restaurant not found' using errcode = '42501';
  end if;
  return private.build_menu(target);
end;
$$;

revoke all on function private.remember_withdrawn() from public;
revoke all on function private.forget_withdrawn() from public;
do $$
declare f text;
begin
  foreach f in array array['save_menu_item(uuid, jsonb, uuid)',
    'save_modifier_group(uuid, jsonb, uuid)', 'reorder_menu(uuid, uuid[])',
    'set_modifier_available(uuid, boolean)', 'draft_menu(uuid)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
