-- Tenants, who can manage them, and what the public can see (M1-1 and its part of M1-5).

create schema if not exists private;

create type public.restaurant_status as enum ('draft', 'published', 'suspended');
create type public.member_role as enum ('owner', 'manager', 'staff');

create table public.restaurants (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique
    check (slug ~ '^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$')
    check (slug not in ('www', 'admin', 'api', 'app', 's', 'mail', 'status')),
  name text not null check (length(name) between 1 and 120),
  description text not null default '',
  cuisine text not null default '',
  phone text,
  address text,
  lat double precision,
  lng double precision,
  timezone text not null default 'America/New_York',
  status public.restaurant_status not null default 'draft',
  ordering_paused boolean not null default false,
  agent_ordering_enabled boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.restaurant_members (
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.member_role not null,
  created_at timestamptz not null default now(),
  primary key (restaurant_id, user_id)
);
create index restaurant_members_user_id_idx on public.restaurant_members (user_id);

create table public.branding (
  restaurant_id uuid primary key references public.restaurants (id) on delete cascade,
  logo_url text,
  cover_url text,
  primary_color text not null default '#1f2937' check (primary_color ~ '^#[0-9a-fA-F]{6}$'),
  accent_color text not null default '#f59e0b' check (accent_color ~ '^#[0-9a-fA-F]{6}$'),
  font text
);

-- Several rows per weekday allow split lunch and dinner hours.
-- closes_at earlier than opens_at means closing after midnight.
create table public.opening_hours (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  weekday smallint not null check (weekday between 0 and 6), -- 0 = Sunday
  opens_at time not null,
  closes_at time not null,
  check (opens_at <> closes_at),
  unique (restaurant_id, weekday, opens_at)
);

-- Overrides a date. Both times null means closed that day.
create table public.special_hours (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  date date not null,
  opens_at time,
  closes_at time,
  note text,
  check ((opens_at is null) = (closes_at is null)),
  unique nulls not distinct (restaurant_id, date, opens_at)
);

-- Policy helpers. Security definer avoids recursive RLS on restaurant_members;
-- the private schema keeps them out of the public API.
create function private.has_role(target uuid, allowed public.member_role[])
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.restaurant_members m
    where m.restaurant_id = target
      and m.user_id = (select auth.uid())
      and m.role = any (allowed)
  );
$$;

create function private.is_published(target uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.restaurants r where r.id = target and r.status = 'published'
  );
$$;

revoke all on function private.has_role(uuid, public.member_role[]) from public;
revoke all on function private.is_published(uuid) from public;
grant usage on schema private to anon, authenticated;
grant execute on function private.has_role(uuid, public.member_role[]) to anon, authenticated;
grant execute on function private.is_published(uuid) to anon, authenticated;

alter table public.restaurants enable row level security;
alter table public.restaurant_members enable row level security;
alter table public.branding enable row level security;
alter table public.opening_hours enable row level security;
alter table public.special_hours enable row level security;

-- Start from no access, then grant only what the policies below are meant to allow.
revoke all on public.restaurants, public.restaurant_members, public.branding,
  public.opening_hours, public.special_hours from anon, authenticated;
grant select on public.restaurants, public.branding, public.opening_hours, public.special_hours
  to anon, authenticated;
grant select on public.restaurant_members to authenticated;
-- slug and status are left out: changing them goes through functions (create, publish).
grant update (name, description, cuisine, phone, address, lat, lng, timezone,
  ordering_paused, agent_ordering_enabled) on public.restaurants to authenticated;
grant insert, update, delete on public.branding, public.opening_hours, public.special_hours
  to authenticated;
grant all on public.restaurants, public.restaurant_members, public.branding,
  public.opening_hours, public.special_hours to service_role;

create policy "published or own restaurants are readable" on public.restaurants
  for select to anon, authenticated
  using (status = 'published' or private.has_role(id, '{owner,manager,staff}'));
create policy "owners and managers update their restaurant" on public.restaurants
  for update to authenticated
  using (private.has_role(id, '{owner,manager}'))
  with check (private.has_role(id, '{owner,manager}'));

create policy "members see their own team" on public.restaurant_members
  for select to authenticated
  using (private.has_role(restaurant_id, '{owner,manager,staff}'));

do $$
declare t text;
begin
  foreach t in array array['branding', 'opening_hours', 'special_hours'] loop
    execute format(
      'create policy "published or own rows are readable" on public.%I
         for select to anon, authenticated
         using (private.is_published(restaurant_id)
           or private.has_role(restaurant_id, ''{owner,manager,staff}''))', t);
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
