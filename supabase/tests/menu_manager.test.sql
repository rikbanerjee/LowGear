begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(31);

insert into auth.users (id, email) values
  ('10000000-0000-4000-8000-00000000000a', 'owner@example.test'),
  ('10000000-0000-4000-8000-00000000000b', 'staff@example.test'),
  ('10000000-0000-4000-8000-00000000000c', 'rival@example.test');
insert into public.restaurants (id, slug, name) values
  ('20000000-0000-4000-8000-00000000000a', 'test-a', 'A'),
  ('20000000-0000-4000-8000-00000000000b', 'test-b', 'B');
insert into public.restaurant_members (restaurant_id, user_id, role) values
  ('20000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-00000000000a', 'owner'),
  ('20000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-00000000000b', 'staff'),
  ('20000000-0000-4000-8000-00000000000b', '10000000-0000-4000-8000-00000000000c', 'owner');
insert into public.menu_categories (id, restaurant_id, name, position) values
  ('30000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-00000000000a', 'Mains', 1),
  ('30000000-0000-4000-8000-00000000000c', '20000000-0000-4000-8000-00000000000a', 'Sides', 2),
  ('30000000-0000-4000-8000-00000000000b', '20000000-0000-4000-8000-00000000000b', 'Theirs', 1);

-- Shorthand for a dish in a section, with choices.
create function pg_temp.dish(name text, cents int, category text default 'a', groups text[] default '{}')
returns jsonb language sql as $$
  select jsonb_build_object('category_id', '30000000-0000-4000-8000-00000000000' || category,
    'name', name, 'description', '', 'price_cents', cents, 'dietary_tags', '["vegan"]'::jsonb,
    'allergens', null, 'group_ids', to_jsonb(groups));
$$;
create function pg_temp.keep(key text, value uuid) returns uuid language sql as $$
  select set_config('test.' || key, value::text, true)::uuid;
$$;
create function pg_temp.kept(key text) returns uuid language sql as $$
  select current_setting('test.' || key)::uuid;
$$;

set local role anon;
select throws_ok($$select draft_menu('20000000-0000-4000-8000-00000000000a')$$, '42501', null,
  'visitors can''t read a draft');
select throws_ok($$select reorder_menu('20000000-0000-4000-8000-00000000000a', '{}')$$, '42501', null,
  'or reorder a menu');

set local role authenticated;
set local request.jwt.claims = '{"sub":"10000000-0000-4000-8000-00000000000a","role":"authenticated"}';

select isnt(pg_temp.keep('spice', save_modifier_group('20000000-0000-4000-8000-00000000000a',
  '{"name":"Spice","min_select":1,"max_select":1,"options":[{"name":"Mild","price_cents":0},{"name":"Hot","price_cents":50}]}')),
  null, 'owner adds a choice');
select isnt(pg_temp.keep('curry', save_menu_item('20000000-0000-4000-8000-00000000000a',
  pg_temp.dish('Curry', 1500, 'a', array[current_setting('test.spice')]))), null, 'owner adds a dish with it');
select isnt(pg_temp.keep('rice', save_menu_item('20000000-0000-4000-8000-00000000000a',
  pg_temp.dish('Rice', 300))), null, 'and another');
select results_eq($$select name, position, allergens is null from menu_items order by position$$,
  $$values ('Curry', 1, true), ('Rice', 2, true)$$, 'new dishes go last, allergens stay unstated');

select pg_temp.keep('hot', (select id from modifiers where name = 'Hot'));
select set_modifier_available(pg_temp.kept('hot'), false);
select lives_ok(format($$select save_modifier_group('20000000-0000-4000-8000-00000000000a',
  '{"name":"Heat","min_select":1,"max_select":1,"options":[{"id":"%s","name":"Very hot","price_cents":75},{"name":"Medium","price_cents":0}]}', %L)$$,
  pg_temp.kept('hot'), pg_temp.kept('spice')), 'owner renames, adds and removes options');
select results_eq($$select name, price_cents, is_available from modifiers order by position$$,
  $$values ('Very hot', 75, false), ('Medium', 0, true)$$, 'an edited option keeps its sold-out mark');
select throws_ok(format($$select save_modifier_group('20000000-0000-4000-8000-00000000000a',
  '{"name":"Heat","min_select":1,"max_select":2,"options":[{"name":"Only","price_cents":0}]}', %L)$$,
  pg_temp.kept('spice')), '23514', null, 'can''t ask for more options than exist');
select is((select count(*) from modifiers), 2::bigint, 'a refused save changes nothing');
select throws_ok($$select save_modifier_group('20000000-0000-4000-8000-00000000000a',
  '{"name":"Empty","min_select":0,"max_select":1,"options":[]}')$$, '23514', null, 'a choice needs options');

select lives_ok(format($$select save_menu_item('20000000-0000-4000-8000-00000000000a', %L, %L)$$,
  pg_temp.dish('Red curry', 1600, 'c'), pg_temp.kept('curry')), 'owner edits and moves a dish');
select results_eq($$select i.name, c.name, i.position from menu_items i
  join menu_categories c on c.id = i.category_id where i.name = 'Red curry'$$,
  $$values ('Red curry', 'Sides', 1)$$, 'it lands at the end of its new section');
select is((select count(*) from menu_item_modifier_groups), 0::bigint, 'unticked choices are removed');

select throws_ok($$select save_menu_item('20000000-0000-4000-8000-00000000000a',
  pg_temp.dish('Stray', 100, 'b'))$$, '23503', null, 'a dish can''t go in another restaurant''s section');
select throws_ok($$select save_menu_item('20000000-0000-4000-8000-00000000000b',
  pg_temp.dish('Sabotage', 100, 'b'))$$, '42501', null, 'or on another restaurant''s menu');
select throws_ok($$select save_menu_item('20000000-0000-4000-8000-00000000000a',
  pg_temp.dish('Negative', -1))$$, '23514', null, 'prices can''t be negative');

select reorder_menu('20000000-0000-4000-8000-00000000000a', array['30000000-0000-4000-8000-00000000000c',
  '30000000-0000-4000-8000-00000000000a', '30000000-0000-4000-8000-00000000000b']::uuid[]);
select results_eq($$select c ->> 'name' from jsonb_array_elements(
  draft_menu('20000000-0000-4000-8000-00000000000a') -> 'categories') c$$,
  array['Sides', 'Mains'], 'sections follow the new order in the draft');

select is(publish_menu('20000000-0000-4000-8000-00000000000a'), 1, 'the menu goes live');
select set_item_available(pg_temp.kept('rice'), false);
delete from menu_items where id = pg_temp.kept('rice');
delete from menu_items where id = pg_temp.kept('curry');
delete from modifier_groups where id = pg_temp.kept('spice');
set local role anon;
select ok(pg_temp.kept('rice') in (select sold_out_ids('20000000-0000-4000-8000-00000000000a')),
  'a deleted sold-out dish doesn''t come back on the live menu');
select ok(pg_temp.kept('curry') in (select sold_out_ids('20000000-0000-4000-8000-00000000000a')),
  'any deleted dish stops selling at once');
select ok(pg_temp.kept('hot') in (select sold_out_ids('20000000-0000-4000-8000-00000000000a')),
  'a deleted sold-out option stays unavailable');
select is((select count(*) from sold_out_ids('20000000-0000-4000-8000-00000000000a')), 3::bigint,
  'an option that was available stays available until publishing');

set local role authenticated;
select isnt(save_menu_item('20000000-0000-4000-8000-00000000000a', pg_temp.dish('Soup', 700)), null,
  'owner adds a new dish');
select is(publish_menu('20000000-0000-4000-8000-00000000000a'), 2, 'and publishes again');
select is((select count(*) from sold_out_ids('20000000-0000-4000-8000-00000000000a')), 0::bigint,
  'the new menu starts clean');

set local request.jwt.claims = '{"sub":"10000000-0000-4000-8000-00000000000b","role":"authenticated"}';
select isnt(draft_menu('20000000-0000-4000-8000-00000000000a'), null, 'staff can see the draft');
select throws_ok($$select save_menu_item('20000000-0000-4000-8000-00000000000a',
  pg_temp.dish('Staff special', 1))$$, '42501', null, 'staff can''t change dishes or prices');

set local request.jwt.claims = '{"sub":"10000000-0000-4000-8000-00000000000c","role":"authenticated"}';
select throws_ok($$select draft_menu('20000000-0000-4000-8000-00000000000a')$$, '42501', null,
  'a rival can''t see the draft');
select throws_ok($$select set_modifier_available((select id from modifiers limit 1), false)$$, '42501',
  null, 'or touch options');

reset role;
select lives_ok($$delete from restaurants where id = '20000000-0000-4000-8000-00000000000b'$$,
  'removing a whole restaurant still works');
select * from finish();
rollback;
