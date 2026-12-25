begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(15);

insert into auth.users (id, email) values
  ('10000000-0000-4000-8000-00000000000a', 'owner-a@example.test'),
  ('10000000-0000-4000-8000-00000000000b', 'other@example.test');

set local role anon;
select throws_ok($$select create_restaurant('X', 'test-x', 'America/New_York')$$, '42501', null,
  'visitors cannot create restaurants');
select throws_ok($$select slug_taken('test-x')$$, '42501', null, 'visitors cannot probe names');

set local role authenticated;
set local request.jwt.claims = '{"sub":"10000000-0000-4000-8000-00000000000a","role":"authenticated"}';
select is(create_restaurant('Test A', 'test-a', 'America/New_York'), 'test-a', 'owner creates a restaurant');
select results_eq($$select role::text from restaurant_members$$, array['owner'], 'creator becomes the owner');
select is((select count(*) from branding b join restaurants r on r.id = b.restaurant_id
  where r.slug = 'test-a'), 1::bigint, 'branding is created too');
select is((select status::text from restaurants where slug = 'test-a'), 'draft', 'it starts private');
select throws_ok($$select create_restaurant('Again', 'test-a', 'America/New_York')$$, '23505', null,
  'a taken link is refused');
select throws_ok($$select create_restaurant('Admin', 'admin', 'America/New_York')$$, '23514', null,
  'a reserved link is refused');
select lives_ok($$select replace_opening_hours((select id from restaurants where slug = 'test-a'),
  '[{"weekday":1,"opens_at":"11:00","closes_at":"14:00"},{"weekday":1,"opens_at":"17:00","closes_at":"21:00"}]')$$,
  'owner sets split hours');
select lives_ok($$select replace_opening_hours((select id from restaurants where slug = 'test-a'),
  '[{"weekday":2,"opens_at":"11:00","closes_at":"14:00"}]')$$, 'owner replaces them');
select results_eq($$select weekday::int from opening_hours h join restaurants r on r.id = h.restaurant_id
  where r.slug = 'test-a'$$, array[2], 'old hours are gone');

reset role;
select set_config('test.a', (select id::text from restaurants where slug = 'test-a'), true);
set local role authenticated;
set local request.jwt.claims = '{"sub":"10000000-0000-4000-8000-00000000000b","role":"authenticated"}';
select is(slug_taken('test-a'), true, 'a private restaurant''s link still counts as taken');
select throws_ok($$select replace_opening_hours(current_setting('test.a')::uuid, '[]')$$, '42501', null,
  'someone else cannot clear the hours');
select lives_ok($$select create_restaurant('R' || n, 'test-r' || n, 'America/New_York')
  from generate_series(1, 10) n$$, 'ten restaurants are allowed');

select throws_ok($$select create_restaurant('R11', 'test-r11', 'America/New_York')$$, 'P0001', null,
  'the eleventh is refused');

select * from finish();
rollback;
