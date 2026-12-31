begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(89);

insert into auth.users (id, email) values
  ('10000000-0000-4000-8000-00000000000a', 'staff-a@example.test'),
  ('10000000-0000-4000-8000-00000000000b', 'owner-b@example.test');
insert into restaurants (id, slug, name, timezone, tax_percent) values
  ('20000000-0000-4000-8000-00000000000a', 'test-a', 'Test A', 'UTC', 7),
  ('20000000-0000-4000-8000-00000000000b', 'test-b', 'Test B', 'America/New_York', 6.25);
insert into restaurant_members (restaurant_id, user_id, role) values
  ('20000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-00000000000a', 'staff'),
  ('20000000-0000-4000-8000-00000000000b', '10000000-0000-4000-8000-00000000000b', 'owner');

-- Opening times. B: weekdays with a break, Saturday past midnight, closed Sunday.
insert into opening_hours (restaurant_id, weekday, opens_at, closes_at)
  select '20000000-0000-4000-8000-00000000000b', d, o::time, c::time from generate_series(1, 5) d,
    (values ('11:00', '14:30'), ('17:00', '21:00')) h (o, c);
insert into opening_hours (restaurant_id, weekday, opens_at, closes_at) values
  ('20000000-0000-4000-8000-00000000000b', 6, '17:00', '03:30');
insert into special_hours (restaurant_id, date, opens_at, closes_at) values
  ('20000000-0000-4000-8000-00000000000b', '2026-11-26', null, null),
  ('20000000-0000-4000-8000-00000000000b', '2026-11-27', '12:00', '13:00');

create function pg_temp.asap(at timestamptz) returns boolean language sql as
  $$select asap from private.pickup_times('20000000-0000-4000-8000-00000000000b', at)$$;
create function pg_temp.slots(at timestamptz) returns text language sql as $$
  select string_agg(to_char(s at time zone 'America/New_York', 'HH24:MI'), ' ' order by s)
  from private.pickup_times('20000000-0000-4000-8000-00000000000b', at) t, unnest(t.slots) s$$;
select ok(pg_temp.asap('2026-12-30 12:00 America/New_York'), 'open for lunch');
select is(left(pg_temp.slots('2026-12-30 13:36 America/New_York'), 29), '14:15 14:30 17:30 17:45 18:00',
  'pickup times skip the break, and dinner starts once the kitchen has had time');
select ok(pg_temp.asap('2026-12-30 14:05 America/New_York'), 'the last lunch order just fits');
select ok(not pg_temp.asap('2026-12-30 14:06 America/New_York'), 'an order that would be late does not');
select ok(not pg_temp.asap('2026-12-30 15:00 America/New_York'), 'closed in the afternoon');
select is(right(pg_temp.slots('2026-12-30 19:00 America/New_York'), 5), '21:00', 'the last pickup is at closing');
select is(pg_temp.slots('2026-12-30 20:50 America/New_York'), null, 'no times left tonight');
select ok(not pg_temp.asap('2026-12-27 12:00 America/New_York'), 'closed on Sunday');
select ok(pg_temp.asap('2026-12-27 02:00 America/New_York'), 'Saturday night runs into Sunday');
select is(pg_temp.slots('2026-12-27 02:40 America/New_York'), '03:15 03:30', 'and so do its pickup times');
select ok(not pg_temp.asap('2026-11-26 12:00 America/New_York'), 'closed for a holiday');
select is(pg_temp.slots('2026-11-27 12:10 America/New_York'), '12:45 13:00', 'special hours replace the usual ones');
-- Clocks go back at 2 AM on Nov 1 2026, so 1:15 AM happens twice.
select is((select count(*) from private.pickup_times('20000000-0000-4000-8000-00000000000b',
  '2026-11-01 05:00+00') t, unnest(t.slots) s), 13::bigint, 'the extra hour in fall has its own times');
select is(pg_temp.slots('2026-03-08 06:40+00'), '03:15 03:30', 'the missing hour in spring has none');

-- A is open now, whatever time the tests run
insert into opening_hours (restaurant_id, weekday, opens_at, closes_at)
  select '20000000-0000-4000-8000-00000000000a', d, (now() at time zone 'UTC')::time - interval '2 hours',
    (now() at time zone 'UTC')::time + interval '10 hours' from generate_series(0, 6) d;
insert into menu_categories (id, restaurant_id, name) values
  ('30000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-00000000000a', 'Mains');
insert into menu_items (id, restaurant_id, category_id, name, price_cents) values
  ('40000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-00000000000a', '30000000-0000-4000-8000-00000000000a', 'Curry', 1699),
  ('40000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-00000000000a', '30000000-0000-4000-8000-00000000000a', 'Naan', 399);
insert into modifier_groups (id, restaurant_id, name, min_select, max_select) values
  ('50000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-00000000000a', 'Spice', 1, 1),
  ('50000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-00000000000a', 'Extras', 0, 2);
insert into modifiers (id, restaurant_id, group_id, name, price_cents) values
  ('51000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-00000000000a', '50000000-0000-4000-8000-000000000001', 'Mild', 0),
  ('51000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-00000000000a', '50000000-0000-4000-8000-000000000001', 'Hot', 0),
  ('51000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-00000000000a', '50000000-0000-4000-8000-000000000002', 'Raita', 250);
insert into menu_item_modifier_groups (restaurant_id, item_id, group_id) values
  ('20000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000001'),
  ('20000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000002');

-- Two hot curries with raita: (1699 + 250) * 2 = 3898, tax 272.86 -> 273
create function pg_temp.req(key text, changes jsonb default '{}') returns jsonb language sql as $$
  select jsonb_build_object('key', 'test-key-0000000-' || key, 'name', '  Asha   Rao ',
    'phone', '(508) 555-0142', 'notes', 'Side door', 'pickup_time', null, 'menu_version', 1,
    'total_cents', 4171, 'lines', '[{"item_id": "40000000-0000-4000-8000-000000000001", "quantity": 2,
      "option_ids": ["51000000-0000-4000-8000-000000000002", "51000000-0000-4000-8000-000000000003"],
      "notes": "No cilantro"}]'::jsonb) || changes$$;
create function pg_temp.naan(qty integer) returns jsonb language sql as $$
  select jsonb_build_object('total_cents', 399 * qty + round(399 * qty * 0.07), 'lines',
    jsonb_build_array(jsonb_build_object('item_id', '40000000-0000-4000-8000-000000000002',
      'quantity', qty, 'option_ids', '[]'::jsonb, 'notes', '')))$$;
create function pg_temp.place(key text, changes jsonb default '{}') returns text language sql as $$
  select coalesce(a ->> 'problem', 'ok') || coalesce(' ' || (a ->> 'about'), '')
  from place_order('test-a', pg_temp.req(key, changes)) a$$;
create function pg_temp.state() returns text language sql as
  $$select ordering_status('20000000-0000-4000-8000-00000000000a') ->> 'state'$$;
create function pg_temp.id(key text) returns uuid language sql security definer as
  $$select id from public.orders where idempotency_key = 'test-key-0000000-' || key$$;
create function pg_temp.token(key text) returns text language sql security definer as
  $$select status_token from public.orders where idempotency_key = 'test-key-0000000-' || key$$;
create function pg_temp.age(key text, by interval) returns void language sql security definer as
  $$update public.orders set created_at = created_at - by where idempotency_key = 'test-key-0000000-' || key$$;
create function pg_temp.left_of() returns integer language sql security definer as
  $$select portions_left from public.menu_items where name = 'Naan'
    and restaurant_id = '20000000-0000-4000-8000-00000000000a'$$;
create function pg_temp.as_staff() returns void language sql as $$
  select set_config('request.jwt.claims',
    '{"sub":"10000000-0000-4000-8000-00000000000a","role":"authenticated"}', true)$$;

set local role anon;
select is(pg_temp.place('draft'), 'unpublished', 'a private restaurant takes no orders');
reset role;
select private.publish_menu('20000000-0000-4000-8000-00000000000a', null);

-- Only while a screen is on
set local role anon;
select is(pg_temp.state(), 'offline', 'no order screen, no online orders');
select is(pg_temp.place('a'), 'offline', 'and the server refuses them too');
select throws_ok($$select board_feed('20000000-0000-4000-8000-00000000000a', gen_random_uuid(), true)$$,
  '42501', null, 'visitors cannot pretend to be a screen');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-00000000000b","role":"authenticated"}', true);
select throws_ok($$select board_feed('20000000-0000-4000-8000-00000000000a', gen_random_uuid(), true)$$,
  '42501', null, 'nor can another restaurant''s owner');
select pg_temp.as_staff();
select is(board_feed('20000000-0000-4000-8000-00000000000a', '80000000-0000-4000-8000-000000000001', false)
  ->> 'state', 'offline', 'a screen without sound does not count');
select is(board_feed('20000000-0000-4000-8000-00000000000a', '80000000-0000-4000-8000-000000000001', true)
  ->> 'state', 'open', 'staff can turn the screen on');
select throws_ok('select * from board_sessions', '42501', null, 'screens are not readable directly');

-- Placing
set local role anon;
select is(pg_temp.state(), 'open', 'now it takes orders');
select is(place_order('test-a', pg_temp.req('a')) - 'token', '{"number": 1, "same": true}', 'an order goes in');
select is(place_order('test-a', pg_temp.req('a')) - 'token', '{"number": 1, "same": true}', 'sending it again is the same order');
select is(place_order('test-a', pg_temp.req('a', pg_temp.naan(1))) - 'token', '{"number": 1, "same": false}',
  'a changed order under the same key is pointed at the first one');
select is(find_order('test-a', 'test-key-0000000-a') ->> 'token', pg_temp.token('a'), 'a lost answer can be looked up');
select is(find_order('test-b', 'test-key-0000000-a'), null, 'only at its own restaurant');
select is(find_order('test-a', 'test-key-0000000-zz'), null, 'an order that never arrived is not found');
reset role;
select is((select count(*) from orders where restaurant_id = '20000000-0000-4000-8000-00000000000a'), 1::bigint, 'one order in all');
select results_eq($$select subtotal_cents, tax_cents, total_cents, notes from orders where id = pg_temp.id('a')$$,
  $$values (3898, 273, 4171, 'Side door')$$, 'priced from the menu, with tax');
select results_eq($$select name, phone from customers where restaurant_id = '20000000-0000-4000-8000-00000000000a'$$,
  $$values ('Asha Rao', '+15085550142')$$, 'name and phone are tidied');
select results_eq($$select name_snapshot, unit_price_cents, qty, notes, modifiers_snapshot -> 0 ->> 'name'
  from order_items where order_id = pg_temp.id('a')$$,
  $$values ('Curry', 1949, 2, 'No cilantro', 'Raita')$$, 'with its choices and note');

-- What gets refused, before anything is saved
set local role anon;
select is(pg_temp.place('x', '{"total_cents": 4170}'), 'menu_changed', 'a different total');
select is(pg_temp.place('x', '{"menu_version": 7}'), 'menu_changed', 'another version of the menu');
select is(pg_temp.place('x', '{"name": "  "}'), 'name', 'no name');
select is(pg_temp.place('x', '{"phone": "555-0142"}'), 'phone', 'half a phone number');
select is(pg_temp.place('x', '{"lines": []}'), 'empty', 'nothing in it');
select is(pg_temp.place('x', '{"lines": [{"item_id": "40000000-0000-4000-8000-000000000001", "quantity": 1, "option_ids": []}]}'),
  'choices Curry', 'a missing choice');
select is(pg_temp.place('x', '{"lines": [{"item_id": "40000000-0000-4000-8000-000000000001", "quantity": 1,
  "option_ids": ["51000000-0000-4000-8000-000000000001", "51000000-0000-4000-8000-000000000002"]}]}'),
  'choices Curry', 'too many choices');
select is(pg_temp.place('x', '{"lines": [{"item_id": "40000000-0000-4000-8000-000000000002", "quantity": 1,
  "option_ids": ["51000000-0000-4000-8000-000000000002"]}]}'), 'choices Naan', 'a choice from another dish');
select is(pg_temp.place('x', '{"lines": [{"item_id": "40000000-0000-4000-8000-0000000000ff", "quantity": 1, "option_ids": []}]}'),
  'menu_changed', 'a dish that is not on the menu');
select is(pg_temp.place('x', '{"lines": [{"item_id": "40000000-0000-4000-8000-000000000002", "quantity": -1, "option_ids": []}]}'),
  'too_big', 'a negative quantity');
select is(pg_temp.place('x', '{"lines": [{"item_id": "40000000-0000-4000-8000-000000000001", "quantity": 40,
  "option_ids": ["51000000-0000-4000-8000-000000000002"]}]}'), 'too_big', 'hundreds of dollars without a call');
select is(pg_temp.place('x', jsonb_build_object('pickup_time', now() + interval '5 minutes')), 'time', 'a pickup that is too soon');
select is(pg_temp.place('x', jsonb_build_object('pickup_time', now() + interval '11 hours')), 'time', 'a pickup after closing');
select throws_ok($$select place_order('test-a', '{"key": "short", "lines": []}')$$, '22023', null, 'junk');
reset role;
update modifiers set is_available = false where name = 'Raita';
set local role anon;
select is(pg_temp.place('x'), 'sold_out Raita', 'a sold-out option');
reset role;
update modifiers set is_available = true where name = 'Raita';
update menu_items set is_available = false where name = 'Curry';
set local role anon;
select is(pg_temp.place('x'), 'sold_out Curry', 'a sold-out dish');
reset role;
update menu_items set is_available = true where name = 'Curry';
select is((select count(*) from orders where restaurant_id = '20000000-0000-4000-8000-00000000000a'), 1::bigint, 'none of them left an order');

-- Counted portions
set local role authenticated;
select pg_temp.as_staff();
select set_item_portions('40000000-0000-4000-8000-000000000002', 5);
set local role anon;
select is(place_order('test-a', pg_temp.req('x', pg_temp.naan(6))), '{"problem": "not_enough", "about": "Naan", "left": 5}', 'more than are left');
select is(pg_temp.place('x', jsonb_build_object('total_cents', 2562, 'lines',
  (pg_temp.naan(3) -> 'lines') || (pg_temp.naan(3) -> 'lines'))), 'not_enough Naan', 'also when split over two lines');
select is(pg_temp.place('b', pg_temp.naan(5) || jsonb_build_object('pickup_time', date_trunc('hour', now()) + interval '3 hours')), 'ok', 'the last five, for later');
select is(pg_temp.left_of(), 0, 'and none are left');
select is(pg_temp.place('x', pg_temp.naan(1)), 'sold_out Naan', 'so it is sold out');

-- The order screen
set local role authenticated;
select is(jsonb_array_length(board_feed('20000000-0000-4000-8000-00000000000a', '80000000-0000-4000-8000-000000000001', true) -> 'orders'),
  2, 'the screen has both orders');
select throws_ok($$select move_order(pg_temp.id('a'), 'pending', 'accepted')$$, '22023', null, 'yes needs a time');
select is(move_order(pg_temp.id('a'), 'pending', 'accepted', 25), '{"ok": true, "status": "accepted"}', 'accepted');
select is(move_order(pg_temp.id('a'), 'pending', 'accepted', 40), '{"ok": true, "status": "accepted"}', 'a second tap is fine');
select is((select ready_estimate - now() from orders where id = pg_temp.id('a')), interval '25 minutes', 'and keeps the first time');
select is(move_order(pg_temp.id('a'), 'pending', 'rejected', null, 'too_busy'), '{"ok": false, "status": "accepted"}', 'too late to say no from another screen');
select throws_ok($$select move_order(pg_temp.id('a'), 'accepted', 'completed')$$, '22023', null, 'steps cannot be skipped');
select ok(set_ready_time(pg_temp.id('a'), now() + interval '35 minutes'), 'running late');
select is(move_order(pg_temp.id('a'), 'accepted', 'ready') ->> 'ok', 'true', 'ready');
select is(move_order(pg_temp.id('a'), 'ready', 'accepted') ->> 'ok', 'true', 'a wrong tap can be undone');
select is(move_order(pg_temp.id('a'), 'accepted', 'ready') ->> 'ok', 'true', 'ready again');
select is(move_order(pg_temp.id('a'), 'ready', 'completed') ->> 'ok', 'true', 'picked up');
select is((select payment_status::text from orders where id = pg_temp.id('a')), 'paid', 'and paid at the counter');
select is(move_order(pg_temp.id('b'), 'pending', 'accepted'), '{"ok": true, "status": "accepted"}', 'a later pickup needs no time');
select is((select ready_estimate from orders where id = pg_temp.id('b')), date_trunc('hour', now()) + interval '3 hours', 'it is for when they asked');
select throws_ok($$select move_order(pg_temp.id('b'), 'accepted', 'cancelled')$$, '22023', null, 'calling it off needs a reason');
select move_order(pg_temp.id('b'), 'accepted', 'cancelled', null, 'customer');
select is(pg_temp.left_of(), 5, 'a cancelled order gives its portions back');
select is((select array_agg(to_status::text order by id) from order_events where order_id = pg_temp.id('a')),
  '{pending,accepted,ready,accepted,ready,completed}', 'every step is on record');
select results_eq($$select (h ->> 'picked_up')::int, (h ->> 'not_made')::int, (h ->> 'total_cents')::int
  from order_history('20000000-0000-4000-8000-00000000000a') h$$, 'values (1, 1, 4171)', 'the day adds up');
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-00000000000b","role":"authenticated"}', true);
select throws_ok($$select move_order(pg_temp.id('a'), 'completed', 'ready')$$, '42501', null, 'another owner cannot touch it');
select throws_ok($$select order_history('20000000-0000-4000-8000-00000000000a')$$, '42501', null, 'or read the day');
select throws_ok($$select pause_ordering('20000000-0000-4000-8000-00000000000a', true)$$, '42501', null, 'or pause it');

-- The customer's side
set local role anon;
select is(pg_temp.place('c', pg_temp.naan(2)), 'ok', 'another order');
select ok(cancel_order_by_token(pg_temp.token('c')), 'the customer changes their mind');
select is(pg_temp.left_of(), 5, 'and the portions are back');
select ok(not cancel_order_by_token(pg_temp.token('a')), 'but not once it was made');

-- Nobody answers
select is(pg_temp.place('d'), 'ok', 'an order nobody answers');
select pg_temp.age('d', interval '7 minutes');
select is(pg_temp.state(), 'waiting', 'stops new orders after 6 minutes');
select is(get_order_by_token(pg_temp.token('d')) ->> 'slow', 'true', 'and the customer is told');
select pg_temp.age('d', interval '9 minutes');
select is(get_order_by_token(pg_temp.token('d')) ->> 'reason', 'no_answer', 'after 15 it is called off');
select is(pg_temp.state(), 'open', 'and new orders come in again');

-- Pausing
set local role authenticated;
select pg_temp.as_staff();
select pause_ordering('20000000-0000-4000-8000-00000000000a', true, 20);
select is(pg_temp.state(), 'paused', 'staff can pause orders');
reset role;
update restaurants set paused_until = now() - interval '1 minute' where slug = 'test-a';
select is(pg_temp.state(), 'open', 'and a timed pause ends by itself');
update board_sessions set last_seen = now() - interval '61 seconds';
select is(pg_temp.state(), 'offline', 'a screen that goes quiet stops orders within a minute');

select * from finish();
rollback;
