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

-- Menus. Allergens are left null on two items to show the "ask the restaurant" case.
with r as (select id, slug from public.restaurants)
insert into public.menu_categories (restaurant_id, name, position)
select r.id, c.name, c.position from r join (values
  ('saffron-lane', 'Starters', 1), ('saffron-lane', 'Curries', 2), ('saffron-lane', 'Biryani', 3),
  ('saffron-lane', 'Breads', 4), ('saffron-lane', 'Drinks', 5),
  ('maple-cafe', 'Coffee & Tea', 1), ('maple-cafe', 'Breakfast', 2), ('maple-cafe', 'Bakes', 3)
) c (slug, name, position) using (slug);

insert into public.menu_items
  (restaurant_id, category_id, name, description, price_cents, dietary_tags, allergens, position)
select r.id, c.id, i.name, i.description, i.cents, i.tags::text[], i.allergens::text[], i.position
from (values
  ('saffron-lane', 'Starters', 'Vegetable Samosa', 'Two crisp pastries with spiced potato and peas.', 599, '{vegetarian,vegan}', '{wheat}', 1),
  ('saffron-lane', 'Starters', 'Onion Pakora', 'Chickpea-battered onion fritters with mint chutney.', 699, '{vegetarian,vegan}', '{}', 2),
  ('saffron-lane', 'Starters', 'Chicken 65', 'Fried chicken tossed with curry leaves and chili.', 1099, '{halal}', '{egg}', 3),
  ('saffron-lane', 'Curries', 'Butter Chicken', 'Tandoor chicken in a creamy tomato sauce.', 1699, '{halal,gluten_free}', '{milk,tree_nuts}', 1),
  ('saffron-lane', 'Curries', 'Goat Curry', 'Bone-in goat, slow-cooked with whole spices.', 1899, '{halal,gluten_free,dairy_free}', null, 2),
  ('saffron-lane', 'Curries', 'Palak Paneer', 'Paneer in a smooth spinach sauce.', 1499, '{vegetarian,gluten_free}', '{milk}', 3),
  ('saffron-lane', 'Curries', 'Chana Masala', 'Chickpeas in an onion and tomato gravy.', 1299, '{vegetarian,vegan,gluten_free}', '{}', 4),
  ('saffron-lane', 'Curries', 'Jain Dal Tadka', 'Yellow lentils with cumin, no onion or garlic.', 1199, '{vegetarian,jain,gluten_free}', '{milk}', 5),
  ('saffron-lane', 'Biryani', 'Chicken Biryani', 'Layered basmati rice and chicken, with raita.', 1599, '{halal}', '{milk}', 1),
  ('saffron-lane', 'Biryani', 'Vegetable Biryani', 'Basmati rice with seasonal vegetables, with raita.', 1399, '{vegetarian}', '{milk}', 2),
  ('saffron-lane', 'Breads', 'Garlic Naan', 'Tandoor flatbread with garlic and butter.', 399, '{vegetarian}', '{milk,wheat}', 1),
  ('saffron-lane', 'Breads', 'Tandoori Roti', 'Whole wheat flatbread.', 299, '{vegetarian,vegan}', '{wheat}', 2),
  ('saffron-lane', 'Drinks', 'Mango Lassi', 'Yogurt blended with mango.', 499, '{vegetarian,gluten_free}', '{milk}', 1),
  ('saffron-lane', 'Drinks', 'Masala Chai', 'Black tea with milk and spices.', 299, '{vegetarian,gluten_free}', '{milk}', 2),
  ('maple-cafe', 'Coffee & Tea', 'Drip Coffee', 'Medium roast, brewed all day.', 295, '{vegan,vegetarian,gluten_free}', '{}', 1),
  ('maple-cafe', 'Coffee & Tea', 'Latte', 'Double espresso with steamed milk.', 475, '{vegetarian,gluten_free}', '{milk}', 2),
  ('maple-cafe', 'Coffee & Tea', 'Maple Cold Brew', 'Slow-steeped, lightly sweetened with maple.', 495, '{vegan,vegetarian,gluten_free}', '{}', 3),
  ('maple-cafe', 'Breakfast', 'Egg & Cheese Sandwich', 'Fried egg and cheddar on your choice of bread.', 695, '{vegetarian}', '{egg,milk,wheat}', 1),
  ('maple-cafe', 'Breakfast', 'Avocado Toast', 'Sourdough, avocado, lemon and chili flakes.', 895, '{vegan,vegetarian}', '{wheat}', 2),
  ('maple-cafe', 'Bakes', 'Blueberry Muffin', 'Baked every morning.', 375, '{vegetarian}', '{egg,milk,wheat}', 1),
  ('maple-cafe', 'Bakes', 'Maple Pecan Scone', 'Buttery scone with a maple glaze.', 395, '{vegetarian}', null, 2)
) i (slug, category, name, description, cents, tags, allergens, position)
join public.restaurants r using (slug)
join public.menu_categories c on c.restaurant_id = r.id and c.name = i.category;

insert into public.modifier_groups (restaurant_id, name, min_select, max_select)
select r.id, g.name, g.lo, g.hi from (values
  ('saffron-lane', 'Spice level', 1, 1), ('saffron-lane', 'Extras', 0, 3),
  ('maple-cafe', 'Size', 1, 1), ('maple-cafe', 'Milk', 0, 1), ('maple-cafe', 'Bread', 1, 1)
) g (slug, name, lo, hi) join public.restaurants r using (slug);

insert into public.modifiers (restaurant_id, group_id, name, price_cents, position)
select g.restaurant_id, g.id, m.name, m.cents, m.position from (values
  ('Spice level', 'Mild', 0, 1), ('Spice level', 'Medium', 0, 2), ('Spice level', 'Hot', 0, 3),
  ('Extras', 'Basmati rice', 300, 1), ('Extras', 'Raita', 250, 2), ('Extras', 'Mango chutney', 150, 3),
  ('Size', 'Small', 0, 1), ('Size', 'Large', 75, 2),
  ('Milk', 'Oat milk', 80, 1), ('Milk', 'Almond milk', 80, 2),
  ('Bread', 'English muffin', 0, 1), ('Bread', 'Bagel', 50, 2), ('Bread', 'Croissant', 125, 3)
) m (grp, name, cents, position) join public.modifier_groups g on g.name = m.grp;

insert into public.menu_item_modifier_groups (restaurant_id, item_id, group_id, position)
select i.restaurant_id, i.id, g.id, l.position
from (values
  ('Curries', null, 'Spice level', 1), ('Biryani', null, 'Spice level', 1), ('Curries', null, 'Extras', 2),
  ('Coffee & Tea', null, 'Size', 1), ('Coffee & Tea', 'Latte', 'Milk', 2),
  ('Breakfast', 'Egg & Cheese Sandwich', 'Bread', 1)
) l (category, item, grp, position)
join public.menu_categories c on c.name = l.category
join public.menu_items i on i.category_id = c.id and (l.item is null or i.name = l.item)
join public.modifier_groups g on g.restaurant_id = i.restaurant_id and g.name = l.grp;

select private.publish_menu(id, null) from public.restaurants order by slug;
