begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(12);

insert into auth.users (id, email) values
  ('10000000-0000-4000-8000-00000000000a', 'owner@example.test'),
  ('10000000-0000-4000-8000-00000000000b', 'staff@example.test');
insert into public.restaurants (id, slug, name, status) values
  ('20000000-0000-4000-8000-00000000000a', 'test-live', 'Live', 'published'),
  ('20000000-0000-4000-8000-00000000000b', 'test-draft', 'Draft', 'draft'),
  ('20000000-0000-4000-8000-00000000000c', 'test-theirs', 'Theirs', 'published');
insert into public.branding (restaurant_id)
  select id from public.restaurants where slug like 'test-%';
insert into public.restaurant_members (restaurant_id, user_id, role) values
  ('20000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-00000000000a', 'owner'),
  ('20000000-0000-4000-8000-00000000000b', '10000000-0000-4000-8000-00000000000a', 'owner'),
  ('20000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-00000000000b', 'staff');

select throws_ok($$update branding set style = 'comic' where restaurant_id =
  '20000000-0000-4000-8000-00000000000a'$$, '23514', null, 'only known styles');
select throws_ok($$update branding set faqs = '{}' where restaurant_id =
  '20000000-0000-4000-8000-00000000000a'$$, '23514', null, 'questions must be a list');
select throws_ok($$update branding set faqs = '[1,2,3,4,5,6,7]' where restaurant_id =
  '20000000-0000-4000-8000-00000000000a'$$, '23514', null, 'at most six questions');
select throws_ok($$update branding set headline = repeat('x', 81) where restaurant_id =
  '20000000-0000-4000-8000-00000000000a'$$, '23514', null, 'headlines stay short');
select throws_ok($$update restaurants set pickup_minutes = 0 where slug = 'test-live'$$, '23514', null,
  'pickup time must be believable');

set local role anon;
select is((select count(*) from branding where restaurant_id =
  '20000000-0000-4000-8000-00000000000a'), 1::bigint, 'visitors read a live site''s look');
select is((select count(*) from branding where restaurant_id =
  '20000000-0000-4000-8000-00000000000b'), 0::bigint, 'but not a private one''s');

set local role authenticated;
set local request.jwt.claims = '{"sub":"10000000-0000-4000-8000-00000000000a","role":"authenticated"}';
update branding set style = 'bold', story = 'Mine now';
update restaurants set pickup_minutes = 40;
select is((select count(*) from branding where story = 'Mine now'), 2::bigint,
  'owners change their own sites only');
select is((select style from branding where restaurant_id =
  '20000000-0000-4000-8000-00000000000c'), 'bohemian', 'and nobody else''s');
select is((select pickup_minutes::int from restaurants where slug = 'test-live'), 40,
  'owners set their pickup time');
select is((select pickup_minutes::int from restaurants where slug = 'test-theirs'), 25,
  'and nobody else''s');

set local request.jwt.claims = '{"sub":"10000000-0000-4000-8000-00000000000b","role":"authenticated"}';
update branding set story = 'Staff was here';
select is((select count(*) from branding where story = 'Staff was here'), 0::bigint,
  'staff can''t change the site');

select * from finish();
rollback;
