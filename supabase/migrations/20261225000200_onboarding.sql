-- Restaurant setup (M2-2).

-- Restaurant, owner and default branding are created together or not at all.
create function public.create_restaurant(name text, slug text, timezone text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  new_id uuid;
begin
  if me is null then
    raise exception 'Sign in first' using errcode = '42501';
  end if;
  if (select count(*) from public.restaurant_members m
      where m.user_id = me and m.role = 'owner') >= 10 then
    raise exception 'You have reached the limit of 10 restaurants' using errcode = 'P0001';
  end if;
  insert into public.restaurants (name, slug, timezone)
    values (create_restaurant.name, create_restaurant.slug, create_restaurant.timezone)
    returning id into new_id;
  insert into public.restaurant_members (restaurant_id, user_id, role) values (new_id, me, 'owner');
  insert into public.branding (restaurant_id) values (new_id);
  return create_restaurant.slug;
end;
$$;

-- Drafts are hidden by RLS, so a plain lookup would call a draft's slug free.
create function public.slug_taken(candidate text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.restaurants r where r.slug = candidate);
$$;

-- Swaps the whole week in one transaction. Runs as the caller, so RLS still applies.
create function public.replace_opening_hours(target uuid, hours jsonb)
returns void language plpgsql set search_path = '' as $$
begin
  if not private.has_role(target, '{owner,manager}') then
    raise exception 'Only an owner or manager can change hours' using errcode = '42501';
  end if;
  delete from public.opening_hours where restaurant_id = target;
  insert into public.opening_hours (restaurant_id, weekday, opens_at, closes_at)
  select target, h.weekday, h.opens_at, h.closes_at
  from jsonb_to_recordset(hours) as h (weekday smallint, opens_at time, closes_at time);
end;
$$;

revoke all on function public.create_restaurant(text, text, text) from public, anon, authenticated;
revoke all on function public.slug_taken(text) from public, anon, authenticated;
revoke all on function public.replace_opening_hours(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.create_restaurant(text, text, text) to authenticated;
grant execute on function public.slug_taken(text) to authenticated;
grant execute on function public.replace_opening_hours(uuid, jsonb) to authenticated;
