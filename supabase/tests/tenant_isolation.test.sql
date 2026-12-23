begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(20);

insert into auth.users (id, email) values
  ('10000000-0000-4000-8000-00000000000a', 'owner-a@example.test'),
  ('10000000-0000-4000-8000-00000000000b', 'owner-b@example.test'),
  ('10000000-0000-4000-8000-00000000000c', 'staff-a@example.test');
insert into public.restaurants (id, slug, name, status) values
  ('20000000-0000-4000-8000-00000000000a', 'test-a', 'Test A', 'draft'),
  ('20000000-0000-4000-8000-00000000000b', 'test-b', 'Test B', 'draft'),
  ('20000000-0000-4000-8000-00000000000c', 'test-c', 'Test C', 'published');
insert into public.branding (restaurant_id)
  select id from public.restaurants where slug like 'test-%';
insert into public.restaurant_members (restaurant_id, user_id, role) values
  ('20000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-00000000000a', 'owner'),
  ('20000000-0000-4000-8000-00000000000b', '10000000-0000-4000-8000-00000000000b', 'owner'),
  ('20000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-00000000000c', 'staff');

-- Public visitor
set local role anon;
select results_eq($$select slug from restaurants where slug like 'test-%'$$, array['test-c'],
  'visitors see published restaurants only');
select is((select count(*) from branding where restaurant_id = '20000000-0000-4000-8000-00000000000a'),
  0::bigint, 'visitors cannot read draft branding');
select throws_ok('select * from restaurant_members', '42501', null, 'visitors cannot read teams');
select throws_ok($$update restaurants set name = 'x'$$, '42501', null, 'visitors cannot edit');
select throws_ok($$insert into branding (restaurant_id) values ('20000000-0000-4000-8000-00000000000a')$$,
  '42501', null, 'visitors cannot add branding');

-- Owner of A
set local role authenticated;
set local request.jwt.claims = '{"sub":"10000000-0000-4000-8000-00000000000a","role":"authenticated"}';
select results_eq($$select slug from restaurants where slug like 'test-%' order by slug$$,
  array['test-a', 'test-c'], 'owner sees own draft, not another tenant''s draft');
select is((select count(*) from restaurant_members), 2::bigint, 'owner sees only their own team');
select results_eq($$update restaurants set name = 'A2' where slug = 'test-a' returning name$$,
  array['A2'], 'owner edits own restaurant');
select is_empty($$update restaurants set name = 'x' where slug = 'test-c' returning 1$$,
  'owner cannot edit a restaurant they can only view');
select is_empty($$update branding set primary_color = '#000000'
  where restaurant_id = '20000000-0000-4000-8000-00000000000b' returning 1$$,
  'owner cannot edit another tenant''s branding');
select throws_ok($$insert into opening_hours (restaurant_id, weekday, opens_at, closes_at)
  values ('20000000-0000-4000-8000-00000000000b', 1, '09:00', '17:00')$$, '42501', null,
  'owner cannot add hours to another tenant');
select throws_ok($$update branding set restaurant_id = '20000000-0000-4000-8000-00000000000b'
  where restaurant_id = '20000000-0000-4000-8000-00000000000a'$$, '42501', null,
  'owner cannot move rows into another tenant');
select throws_ok($$update restaurants set status = 'published' where slug = 'test-a'$$, '42501', null,
  'publishing is not a plain update');
select throws_ok($$insert into restaurant_members values
  ('20000000-0000-4000-8000-00000000000b', '10000000-0000-4000-8000-00000000000a', 'owner')$$,
  '42501', null, 'nobody can add themselves to a team');
select lives_ok($$insert into opening_hours (restaurant_id, weekday, opens_at, closes_at)
  values ('20000000-0000-4000-8000-00000000000a', 1, '09:00', '17:00')$$, 'owner adds own hours');

-- Staff of A
set local request.jwt.claims = '{"sub":"10000000-0000-4000-8000-00000000000c","role":"authenticated"}';
select is((select count(*) from restaurants where slug = 'test-a'), 1::bigint,
  'staff can view their restaurant');
select is_empty($$update restaurants set name = 'x' where slug = 'test-a' returning 1$$,
  'staff cannot edit restaurant details');
select is_empty($$delete from opening_hours
  where restaurant_id = '20000000-0000-4000-8000-00000000000a' returning 1$$,
  'staff cannot delete hours');

-- Constraints
reset role;
select throws_ok($$insert into restaurants (slug, name) values ('admin', 'x')$$, '23514', null,
  'reserved slugs are refused');
select throws_ok($$insert into restaurants (slug, name) values ('Bad_Slug', 'x')$$, '23514', null,
  'malformed slugs are refused');

select * from finish();
rollback;
