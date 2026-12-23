-- Two fictional tenants. packages/db/src/demo.ts mirrors them for running without a database.
insert into public.restaurants (id, slug, name, description, cuisine, phone, address, status) values
  ('00000000-0000-4000-8000-000000000001', 'saffron-lane', 'Saffron Lane',
   'Home-style North Indian cooking, tandoor breads and slow-cooked curries.',
   'Indian', '+1 508-555-0101', '1 Demo Street, Westborough, MA', 'published'),
  ('00000000-0000-4000-8000-000000000002', 'maple-cafe', 'Maple Cafe',
   'Neighborhood coffee, breakfast sandwiches and fresh bakes.',
   'Cafe', '+1 508-555-0102', '2 Demo Street, Shrewsbury, MA', 'published');

insert into public.branding (restaurant_id, primary_color, accent_color) values
  ('00000000-0000-4000-8000-000000000001', '#7a1f1f', '#e8a33d'),
  ('00000000-0000-4000-8000-000000000002', '#f5d565', '#2f5d50');

-- Saffron Lane: split lunch and dinner, closed Monday. Maple Cafe: every day.
insert into public.opening_hours (restaurant_id, weekday, opens_at, closes_at)
select '00000000-0000-4000-8000-000000000001'::uuid, d, h.o::time, h.c::time
from unnest(array[0, 2, 3, 4, 5, 6]) d
cross join (values ('11:30', '14:30'), ('17:00', '21:30')) h (o, c);
insert into public.opening_hours (restaurant_id, weekday, opens_at, closes_at)
select '00000000-0000-4000-8000-000000000002'::uuid, d, '07:00', '15:00'
from generate_series(0, 6) d;
