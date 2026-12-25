begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(24);

insert into auth.users (id, email) values
  ('10000000-0000-4000-8000-00000000000a', 'staff-a@example.test'),
  ('10000000-0000-4000-8000-00000000000b', 'owner-b@example.test');
insert into restaurants (id, slug, name, status, menu_version) values
  ('20000000-0000-4000-8000-00000000000a', 'test-a', 'Test A', 'published', 1),
  ('20000000-0000-4000-8000-00000000000b', 'test-b', 'Test B', 'published', 1);
insert into menu_snapshots (restaurant_id, version, data)
  select id, 1, '{}' from restaurants where slug like 'test-%';
insert into restaurant_members (restaurant_id, user_id, role) values
  ('20000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-00000000000a', 'staff'),
  ('20000000-0000-4000-8000-00000000000b', '10000000-0000-4000-8000-00000000000b', 'owner');

-- The server can write orders
set local role service_role;
select lives_ok($$
  insert into customers (id, restaurant_id, name, phone, email) values
    ('60000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-00000000000a',
     'Asha', '+15085550199', 'asha@example.test');
  insert into customer_consents (restaurant_id, customer_id, channel, wording) values
    ('20000000-0000-4000-8000-00000000000a', '60000000-0000-4000-8000-00000000000a', 'email', 'Send me offers');
  insert into orders (id, restaurant_id, customer_id, number, menu_version, subtotal_cents, tax_cents,
    total_cents, idempotency_key, status_token) values
    ('70000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-00000000000a',
     '60000000-0000-4000-8000-00000000000a', 1, 1, 2400, 168, 2568, 'test-key-1', 'test-token');
  insert into order_items (restaurant_id, order_id, menu_item_id, name_snapshot, unit_price_cents, qty)
    values ('20000000-0000-4000-8000-00000000000a', '70000000-0000-4000-8000-00000000000a',
     gen_random_uuid(), 'Curry', 1200, 2);
  insert into order_events (restaurant_id, order_id, to_status, note) values
    ('20000000-0000-4000-8000-00000000000a', '70000000-0000-4000-8000-00000000000a', 'pending', 'internal');
  insert into order_intents (restaurant_id, agent_id, cart, customer_name, customer_email, token_hash,
    expires_at) values ('20000000-0000-4000-8000-00000000000a', 'agent', '{}', 'Asha',
    'asha@example.test', 'hash', now() + interval '15 minutes')$$, 'server code writes an order');
select throws_ok($$insert into orders (restaurant_id, customer_id, number, menu_version,
  subtotal_cents, total_cents, idempotency_key) values ('20000000-0000-4000-8000-00000000000a',
  '60000000-0000-4000-8000-00000000000a', 2, 1, 100, 100, 'test-key-1')$$, '23505', null,
  'the same submission cannot create two orders');
select throws_ok($$insert into orders (restaurant_id, customer_id, number, menu_version,
  subtotal_cents, total_cents, idempotency_key) values ('20000000-0000-4000-8000-00000000000b',
  '60000000-0000-4000-8000-00000000000a', 1, 1, 100, 100, 'test-key-2')$$, '23503', null,
  'an order cannot use another restaurant''s customer');
select throws_ok($$insert into orders (restaurant_id, customer_id, number, menu_version,
  subtotal_cents, total_cents, idempotency_key) values ('20000000-0000-4000-8000-00000000000a',
  '60000000-0000-4000-8000-00000000000a', 2, 1, 100, 99, 'test-key-2')$$, '23514', null,
  'totals must add up');
select throws_ok($$insert into customers (restaurant_id, name) values
  ('20000000-0000-4000-8000-00000000000a', 'x')$$, '23514', null, 'a customer needs a phone or email');
select throws_ok($$insert into customer_consents (restaurant_id, customer_id, channel, wording)
  values ('20000000-0000-4000-8000-00000000000a', '60000000-0000-4000-8000-00000000000a', 'email', 'x')$$,
  '23505', null, 'one active opt-in per channel');
select lives_ok($$insert into orders (restaurant_id, customer_id, number, menu_version,
  subtotal_cents, total_cents, idempotency_key) values ('20000000-0000-4000-8000-00000000000a',
  '60000000-0000-4000-8000-00000000000a', 2, 1, 100, 100, 'test-key-3')$$, 'a second order works');
select matches((select status_token from orders where idempotency_key = 'test-key-3'),
  '^[0-9a-f]{64}$', 'orders get a long random link by default');

-- Public visitor
set local role anon;
select throws_ok('select * from customers', '42501', null, 'visitors cannot read customers');
select throws_ok('select * from customer_consents', '42501', null, 'visitors cannot read opt-ins');
select throws_ok('select * from orders', '42501', null, 'visitors cannot read orders');
select throws_ok('select * from order_items', '42501', null, 'visitors cannot read order items');
select throws_ok('select * from order_events', '42501', null, 'visitors cannot read order events');
select throws_ok('select * from order_intents', '42501', null, 'visitors cannot read order intents');
select is(get_order_by_token('test-token') ->> 'total_cents', '2568', 'the private link shows the order');
select unalike(get_order_by_token('test-token')::text, '%sha%', 'the link hides contact details');
select is(get_order_by_token('wrong'), null, 'a wrong link shows nothing');

-- Staff of A
set local role authenticated;
set local request.jwt.claims = '{"sub":"10000000-0000-4000-8000-00000000000a","role":"authenticated"}';
select is((select count(*) from orders), 2::bigint, 'staff see their orders');
select is((select name from customers), 'Asha', 'staff see who ordered');
select throws_ok($$update orders set status = 'completed'$$, '42501', null,
  'status cannot be changed directly');
select throws_ok('select * from order_intents', '42501', null, 'unconfirmed agent orders stay hidden');

-- Owner of B
set local request.jwt.claims = '{"sub":"10000000-0000-4000-8000-00000000000b","role":"authenticated"}';
select is((select count(*) from orders), 0::bigint, 'another owner sees no orders');
select is((select count(*) from customers) + (select count(*) from order_items)
  + (select count(*) from order_events) + (select count(*) from customer_consents), 0::bigint,
  'another owner sees no customers, items, events or opt-ins');

reset role;
select lives_ok($$delete from restaurants where id = '20000000-0000-4000-8000-00000000000a'$$,
  'deleting a restaurant removes its orders');

select * from finish();
rollback;
