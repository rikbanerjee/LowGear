begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(30);

insert into auth.users (id, email) values
  ('10000000-0000-4000-8000-00000000000a', 'owner-a@example.test'),
  ('10000000-0000-4000-8000-00000000000b', 'owner-b@example.test'),
  ('10000000-0000-4000-8000-00000000000c', 'staff-a@example.test');
insert into restaurants (id, slug, name) values
  ('20000000-0000-4000-8000-00000000000a', 'test-a', 'Test A'),
  ('20000000-0000-4000-8000-00000000000b', 'test-b', 'Test B');
insert into restaurant_members (restaurant_id, user_id, role) values
  ('20000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-00000000000a', 'owner'),
  ('20000000-0000-4000-8000-00000000000b', '10000000-0000-4000-8000-00000000000b', 'owner'),
  ('20000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-00000000000c', 'staff');
insert into menu_categories (id, restaurant_id, name) values
  ('30000000-0000-4000-8000-00000000000b', '20000000-0000-4000-8000-00000000000b', 'B food');
insert into menu_items (id, restaurant_id, category_id, name, price_cents) values
  ('40000000-0000-4000-8000-00000000000b', '20000000-0000-4000-8000-00000000000b',
   '30000000-0000-4000-8000-00000000000b', 'B dish', 500);

-- Seed
select is((select count(*) from menu_snapshots s join restaurants r on r.id = s.restaurant_id
  where r.slug in ('saffron-lane', 'maple-cafe')), 2::bigint, 'both demo menus are published');
select is((select sum(jsonb_array_length(c -> 'items'))::bigint from menu_snapshots s
  join restaurants r on r.id = s.restaurant_id, jsonb_array_elements(s.data -> 'categories') c
  where r.slug = 'saffron-lane'), 14::bigint, 'demo menu has every item');

-- Owner of A builds and publishes a menu
set local role authenticated;
set local request.jwt.claims = '{"sub":"10000000-0000-4000-8000-00000000000a","role":"authenticated"}';
select throws_ok($$select publish_menu('20000000-0000-4000-8000-00000000000a')$$, 'P0001',
  'Add at least one item before publishing', 'an empty menu cannot be published');
select lives_ok($$
  insert into menu_categories (id, restaurant_id, name) values
    ('30000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-00000000000a', 'Mains');
  insert into menu_items (id, restaurant_id, category_id, name, price_cents) values
    ('40000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-00000000000a',
     '30000000-0000-4000-8000-00000000000a', 'Curry', 1200);
  insert into modifier_groups (id, restaurant_id, name, min_select, max_select) values
    ('50000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-00000000000a', 'Spice', 1, 1);
  insert into menu_item_modifier_groups (restaurant_id, item_id, group_id) values
    ('20000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-00000000000a',
     '50000000-0000-4000-8000-00000000000a')$$, 'owner builds a menu');
select throws_ok($$select publish_menu('20000000-0000-4000-8000-00000000000a')$$, 'P0001',
  '"Spice" on "Curry" needs at least 1 option(s)', 'a required choice needs options');
insert into modifiers (restaurant_id, group_id, name) values
  ('20000000-0000-4000-8000-00000000000a', '50000000-0000-4000-8000-00000000000a', 'Hot');
select is(publish_menu('20000000-0000-4000-8000-00000000000a'), 1, 'first publish is version 1');
update menu_items set price_cents = 1500 where id = '40000000-0000-4000-8000-00000000000a';

-- Public sees the snapshot, not the draft
set local role anon;
set local request.jwt.claims = '';
select is((select data #>> '{categories,0,items,0,price_cents}' from menu_snapshots
  where restaurant_id = '20000000-0000-4000-8000-00000000000a'), '1200',
  'draft price changes stay private until published');
select throws_ok('select * from menu_items', '42501', null, 'visitors cannot read draft items');
select throws_ok('select * from modifiers', '42501', null, 'visitors cannot read draft options');
select throws_ok($$select publish_menu('20000000-0000-4000-8000-00000000000a')$$, '42501', null,
  'visitors cannot publish');
select throws_ok($$select set_item_available('40000000-0000-4000-8000-00000000000a', false)$$,
  '42501', null, 'visitors cannot mark items sold out');

set local role authenticated;
set local request.jwt.claims = '{"sub":"10000000-0000-4000-8000-00000000000a","role":"authenticated"}';
select is(publish_menu('20000000-0000-4000-8000-00000000000a'), 2, 'second publish is version 2');
select is((select count(*) from menu_snapshots
  where restaurant_id = '20000000-0000-4000-8000-00000000000a'), 2::bigint,
  'the team can read past versions');
set local role anon;
set local request.jwt.claims = '';
select results_eq($$select version from menu_snapshots
  where restaurant_id = '20000000-0000-4000-8000-00000000000a'$$, array[2],
  'visitors see the latest version only');

-- Crossing tenants
set local role authenticated;
set local request.jwt.claims = '{"sub":"10000000-0000-4000-8000-00000000000a","role":"authenticated"}';
select is((select count(*) from menu_items
  where restaurant_id = '20000000-0000-4000-8000-00000000000b'), 0::bigint,
  'owner cannot read another draft menu');
select throws_ok($$select publish_menu('20000000-0000-4000-8000-00000000000b')$$, '42501', null,
  'owner cannot publish another restaurant');
select throws_ok($$select set_item_available('40000000-0000-4000-8000-00000000000b', false)$$,
  '42501', null, 'owner cannot sell out another restaurant''s item');
select throws_ok($$insert into menu_items (restaurant_id, category_id, name, price_cents) values
  ('20000000-0000-4000-8000-00000000000b', '30000000-0000-4000-8000-00000000000b', 'x', 1)$$,
  '42501', null, 'owner cannot add items to another restaurant');
select throws_ok($$insert into menu_items (restaurant_id, category_id, name, price_cents) values
  ('20000000-0000-4000-8000-00000000000a', '30000000-0000-4000-8000-00000000000b', 'x', 1)$$,
  '23503', null, 'an item cannot sit in another restaurant''s category');
select throws_ok($$insert into menu_snapshots (restaurant_id, version, data) values
  ('20000000-0000-4000-8000-00000000000a', 9, '{}')$$, '42501', null,
  'snapshots cannot be written directly');
select throws_ok($$update restaurants set menu_version = 1
  where id = '20000000-0000-4000-8000-00000000000a'$$, '42501', null,
  'the live version cannot be set directly');

-- Staff of A
set local request.jwt.claims = '{"sub":"10000000-0000-4000-8000-00000000000c","role":"authenticated"}';
select is_empty($$update menu_items set price_cents = 1 returning 1$$, 'staff cannot change prices');
select throws_ok($$select publish_menu('20000000-0000-4000-8000-00000000000a')$$, '42501', null,
  'staff cannot publish');
select lives_ok($$select set_item_available('40000000-0000-4000-8000-00000000000a', false)$$,
  'staff can mark an item sold out');
set local role anon;
set local request.jwt.claims = '';
select results_eq($$select sold_out_ids('20000000-0000-4000-8000-00000000000a')$$,
  array['40000000-0000-4000-8000-00000000000a'::uuid], 'sold out shows without publishing');
select is_empty($$select sold_out_ids('20000000-0000-4000-8000-00000000000b')$$,
  'an unpublished restaurant shows nothing');

-- Rules
reset role;
select throws_ok($$update menu_items set price_cents = -1$$, '23514', null, 'no negative prices');
select throws_ok($$update menu_items set allergens = '{gluten}'$$, '23514', null,
  'unknown allergen names are refused');
update restaurants set status = 'suspended' where id = '20000000-0000-4000-8000-00000000000a';
select throws_ok($$select private.publish_menu('20000000-0000-4000-8000-00000000000a', null)$$,
  'P0001', 'This restaurant is suspended', 'a suspended restaurant cannot publish');
select lives_ok($$delete from restaurants where id = '20000000-0000-4000-8000-00000000000a'$$,
  'deleting a restaurant removes its menu');

select * from finish();
rollback;
