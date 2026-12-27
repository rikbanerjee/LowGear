-- Fictional tenants. The first three show off the site styles with stand-in dish pictures.
-- The last two have no pictures, which is how a new restaurant starts out.
-- After changing this file, run "pnpm demo:data" so the site without a database matches.
insert into public.restaurants (id, slug, name, description, cuisine, phone, address, status) values
  ('00000000-0000-4000-8000-000000000001', 'saffron-lane', 'Saffron Lane',
   'Home-style North Indian cooking, tandoor breads and slow-cooked curries.',
   'Indian', '+1 508-555-0101', '1 Demo Street, Westborough, MA', 'published'),
  ('00000000-0000-4000-8000-000000000002', 'maple-cafe', 'Maple Cafe',
   'Neighborhood coffee, breakfast sandwiches and fresh bakes.',
   'Cafe', '+1 508-555-0102', '2 Demo Street, Shrewsbury, MA', 'published'),
  ('00000000-0000-4000-8000-000000000003', 'marigold-house', 'Marigold House',
   'North Indian home cooking in Westborough.',
   'Indian', '+1 508-555-0103', '11 Demo Street, Westborough, MA', 'published'),
  ('00000000-0000-4000-8000-000000000004', 'tamarind-cove', 'Tamarind Cove',
   'Goan beach cooking, an hour from the ocean.',
   'Goan', '+1 508-555-0104', '12 Demo Street, Westborough, MA', 'published'),
  ('00000000-0000-4000-8000-000000000005', 'night-dough', 'Night Dough',
   'Blistered pizza until one in the morning.',
   'Pizza', '+1 508-555-0105', '13 Demo Street, Shrewsbury, MA', 'published');

update public.restaurants set pickup_minutes = 30 where slug = 'tamarind-cove';
update public.restaurants set pickup_minutes = 18 where slug = 'night-dough';

insert into public.branding (restaurant_id, style, primary_color, accent_color) values
  ('00000000-0000-4000-8000-000000000001', 'bohemian', '#7a1f1f', '#e8a33d'),
  ('00000000-0000-4000-8000-000000000002', 'coastal', '#f5d565', '#2f5d50');
insert into public.branding (restaurant_id, style, primary_color, accent_color, cover_url,
  headline, story, story_by, announcement, offers_catering, faqs) values
  ('00000000-0000-4000-8000-000000000003', 'bohemian', '#4a1242', '#ffb52b',
   '/site-art/demo/marigold-hero.jpg', 'Leela''s been at the stove since six. Come hungry.',
   'If you leave with an empty box, you ordered wrong. Ask me next time.',
   'Leela Auntie, who grinds the spices herself every morning', '', true,
   '[{"question": "Is the meat halal?", "answer": "Yes, all of it."},
     {"question": "How spicy is it?", "answer": "You pick mild, medium or hot on every curry and biryani."}]'),
  ('00000000-0000-4000-8000-000000000004', 'coastal', '#06303f', '#ff6b57',
   '/site-art/demo/cove-hero.jpg', '',
   'My grandmother cooked ten steps from the sea in Goa. I cook her recipes a mile from Route 9. Come eat.',
   'Meera', '', false, '[]'),
  ('00000000-0000-4000-8000-000000000005', 'bold', '#ff4326', '#d4ff3a',
   '/site-art/demo/dough-hero.jpg', '', 'My wife says the hot honey is too much. My wife is wrong.',
   'Dom, owner, still in the kitchen', '$4 slices at the window till we run out', false, '[]');

-- Saffron Lane: split lunch and dinner, closed Monday. Maple Cafe: every day.
insert into public.opening_hours (restaurant_id, weekday, opens_at, closes_at)
select '00000000-0000-4000-8000-000000000001'::uuid, d, h.o::time, h.c::time
from unnest(array[0, 2, 3, 4, 5, 6]) d
cross join (values ('11:30', '14:30'), ('17:00', '21:30')) h (o, c);
insert into public.opening_hours (restaurant_id, weekday, opens_at, closes_at)
select '00000000-0000-4000-8000-000000000002'::uuid, d, '07:00', '15:00'
from generate_series(0, 6) d;
insert into public.opening_hours (restaurant_id, weekday, opens_at, closes_at)
select '00000000-0000-4000-8000-000000000003'::uuid, weekday, opens_at, closes_at
from public.opening_hours where restaurant_id = '00000000-0000-4000-8000-000000000001';
insert into public.opening_hours (restaurant_id, weekday, opens_at, closes_at)
select '00000000-0000-4000-8000-000000000004'::uuid, d, '12:00', '21:00'
from unnest(array[0, 1, 3, 4, 5, 6]) d;
insert into public.opening_hours (restaurant_id, weekday, opens_at, closes_at)
select '00000000-0000-4000-8000-000000000005'::uuid, d, '17:00', '01:00'
from generate_series(0, 6) d;

-- Menus. Allergens are left null on two items to show the "ask the restaurant" case.
with r as (select id, slug from public.restaurants)
insert into public.menu_categories (restaurant_id, name, position)
select r.id, c.name, c.position from r join (values
  ('saffron-lane', 'Starters', 1), ('saffron-lane', 'Curries', 2), ('saffron-lane', 'Biryani', 3),
  ('saffron-lane', 'Breads', 4), ('saffron-lane', 'Drinks', 5),
  ('maple-cafe', 'Coffee & Tea', 1), ('maple-cafe', 'Breakfast', 2), ('maple-cafe', 'Bakes', 3),
  ('marigold-house', 'Curries', 1), ('marigold-house', 'Biryani', 2),
  ('marigold-house', 'Starters', 3), ('marigold-house', 'Breads', 4), ('marigold-house', 'Drinks', 5),
  ('tamarind-cove', 'Mains', 1), ('tamarind-cove', 'Breads', 2), ('tamarind-cove', 'Drinks', 3),
  ('night-dough', 'Pizza', 1), ('night-dough', 'Sides', 2)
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
  ('maple-cafe', 'Bakes', 'Maple Pecan Scone', 'Buttery scone with a maple glaze.', 395, '{vegetarian}', null, 2),
  ('marigold-house', 'Curries', 'Butter Chicken', 'Tandoor chicken in creamy tomato sauce.', 1699, '{halal,gluten_free}', '{milk,tree_nuts}', 1),
  ('marigold-house', 'Curries', 'Palak Paneer', 'Paneer in smooth spinach.', 1499, '{vegetarian,gluten_free}', '{milk}', 2),
  ('marigold-house', 'Curries', 'House Thali', 'Five curries, rice and roti.', 2200, '{vegetarian}', '{milk,wheat}', 3),
  ('marigold-house', 'Curries', 'Goat Curry', 'Bone-in goat with whole spices.', 1899, '{halal}', null, 4),
  ('marigold-house', 'Biryani', 'Sunday Biryani', 'Chicken and saffron rice, sealed and slow-cooked, with raita.', 1700, '{halal}', '{milk}', 1),
  ('marigold-house', 'Starters', 'Samosas', 'Two, with mint chutney.', 599, '{vegetarian,vegan}', '{wheat}', 1),
  ('marigold-house', 'Breads', 'Garlic Naan', 'From the tandoor, brushed with butter.', 399, '{vegetarian}', '{milk,wheat}', 1),
  ('marigold-house', 'Drinks', 'Mango Lassi', 'Yogurt, mango, a little saffron.', 600, '{vegetarian,gluten_free}', '{milk}', 1),
  ('tamarind-cove', 'Mains', 'Grilled Mackerel', 'Whole fish on a banana leaf with lemon.', 2100, '{gluten_free,dairy_free}', '{fish}', 1),
  ('tamarind-cove', 'Mains', 'Prawn Curry', 'Coconut, tamarind and curry leaves.', 1850, '{gluten_free,dairy_free}', '{shellfish}', 2),
  ('tamarind-cove', 'Mains', 'Chicken Biryani', 'Layered basmati rice and chicken.', 1750, '{}', '{milk}', 3),
  ('tamarind-cove', 'Breads', 'Garlic Naan', 'Hot, soft, made for the curry.', 399, '{vegetarian}', '{milk,wheat}', 1),
  ('tamarind-cove', 'Drinks', 'Mango Lassi', 'Yogurt blended with mango.', 550, '{vegetarian,gluten_free}', '{milk}', 1),
  ('tamarind-cove', 'Drinks', 'Kokum Cooler', 'Sour, salty and pink.', 600, '{vegan,vegetarian,gluten_free}', '{}', 2),
  ('night-dough', 'Pizza', 'Hot Honey Pepperoni', 'Pepperoni, mozzarella, basil, a lot of honey.', 2000, '{}', '{milk,wheat}', 1),
  ('night-dough', 'Pizza', 'The Marg', 'Basil, mozzarella, no speeches.', 1600, '{vegetarian}', '{milk,wheat}', 2),
  ('night-dough', 'Pizza', 'Mushroom and Thyme', 'White base, roasted mushrooms.', 1900, '{vegetarian}', '{milk,wheat}', 3),
  ('night-dough', 'Sides', 'Garlic Knots', 'Six, with something to dip them in.', 700, '{vegetarian}', '{milk,wheat}', 1)
) i (slug, category, name, description, cents, tags, allergens, position)
join public.restaurants r using (slug)
join public.menu_categories c on c.restaurant_id = r.id and c.name = i.category;

-- Stand-in pictures, not photos of real dishes.
update public.menu_items i set photo_url = '/site-art/demo/sq-' || p.file || '.jpg'
from (values
  ('marigold-house', 'Butter Chicken', 'butter-chicken'), ('marigold-house', 'Palak Paneer', 'palak-paneer'),
  ('marigold-house', 'House Thali', 'thali'), ('marigold-house', 'Sunday Biryani', 'biryani'),
  ('marigold-house', 'Samosas', 'samosa'), ('marigold-house', 'Garlic Naan', 'garlic-naan'),
  ('marigold-house', 'Mango Lassi', 'mango-lassi'), ('tamarind-cove', 'Grilled Mackerel', 'grilled-fish'),
  ('tamarind-cove', 'Prawn Curry', 'prawn-curry'), ('tamarind-cove', 'Chicken Biryani', 'biryani'),
  ('tamarind-cove', 'Garlic Naan', 'garlic-naan'), ('tamarind-cove', 'Mango Lassi', 'mango-lassi'),
  ('night-dough', 'Hot Honey Pepperoni', 'pepperoni'), ('night-dough', 'The Marg', 'margherita')
) p (slug, name, file)
join public.restaurants r using (slug)
where i.restaurant_id = r.id and i.name = p.name;
update public.menu_items i set is_available = false
from public.restaurants r
where r.id = i.restaurant_id and r.slug = 'marigold-house' and i.name = 'Goat Curry';

insert into public.modifier_groups (restaurant_id, name, min_select, max_select)
select r.id, g.name, g.lo, g.hi from (values
  ('saffron-lane', 'Spice level', 1, 1), ('saffron-lane', 'Extras', 0, 3),
  ('maple-cafe', 'Size', 1, 1), ('maple-cafe', 'Milk', 0, 1), ('maple-cafe', 'Bread', 1, 1),
  ('marigold-house', 'Spice level', 1, 1), ('marigold-house', 'Extras', 0, 3),
  ('tamarind-cove', 'Spice level', 1, 1), ('night-dough', 'Pizza size', 1, 1)
) g (slug, name, lo, hi) join public.restaurants r using (slug);

insert into public.modifiers (restaurant_id, group_id, name, price_cents, position)
select g.restaurant_id, g.id, m.name, m.cents, m.position from (values
  ('Spice level', 'Mild', 0, 1), ('Spice level', 'Medium', 0, 2), ('Spice level', 'Hot', 0, 3),
  ('Extras', 'Basmati rice', 300, 1), ('Extras', 'Raita', 250, 2), ('Extras', 'Mango chutney', 150, 3),
  ('Size', 'Small', 0, 1), ('Size', 'Large', 75, 2),
  ('Pizza size', '12 inch', 0, 1), ('Pizza size', '16 inch', 600, 2),
  ('Milk', 'Oat milk', 80, 1), ('Milk', 'Almond milk', 80, 2),
  ('Bread', 'English muffin', 0, 1), ('Bread', 'Bagel', 50, 2), ('Bread', 'Croissant', 125, 3)
) m (grp, name, cents, position) join public.modifier_groups g on g.name = m.grp;

insert into public.menu_item_modifier_groups (restaurant_id, item_id, group_id, position)
select i.restaurant_id, i.id, g.id, l.position
from (values
  ('Curries', null, 'Spice level', 1), ('Biryani', null, 'Spice level', 1), ('Curries', null, 'Extras', 2),
  ('Coffee & Tea', null, 'Size', 1), ('Coffee & Tea', 'Latte', 'Milk', 2),
  ('Breakfast', 'Egg & Cheese Sandwich', 'Bread', 1),
  ('Mains', 'Prawn Curry', 'Spice level', 1), ('Mains', 'Chicken Biryani', 'Spice level', 1),
  ('Pizza', null, 'Pizza size', 1)
) l (category, item, grp, position)
join public.menu_categories c on c.name = l.category
join public.menu_items i on i.category_id = c.id and (l.item is null or i.name = l.item)
join public.modifier_groups g on g.restaurant_id = i.restaurant_id and g.name = l.grp;

select private.publish_menu(id, null) from public.restaurants order by slug;
