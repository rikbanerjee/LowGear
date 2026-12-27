-- Site styles and home page words (M3-1, M3-2).

-- A style sets fonts, layout and artwork, so a free choice of font is gone.
-- primary_color is the main background color, accent_color is the order button.
alter table public.branding
  drop column font,
  alter column primary_color set default '#4a1242',
  alter column accent_color set default '#ffb52b',
  add column style text not null default 'bohemian'
    check (style in ('bohemian', 'coastal', 'bold')),
  add column headline text not null default '' check (length(headline) <= 80),
  add column story text not null default '' check (length(story) <= 280),
  add column story_by text not null default '' check (length(story_by) <= 80),
  add column announcement text not null default '' check (length(announcement) <= 90),
  add column offers_catering boolean not null default false,
  add column owner_photo_url text,
  -- [{"question": "...", "answer": "..."}]
  add column faqs jsonb not null default '[]'
    check (case when jsonb_typeof(faqs) = 'array' then jsonb_array_length(faqs) <= 6 else false end);

-- How long an order usually takes. Shown to customers, and later the default when accepting.
alter table public.restaurants
  add column pickup_minutes smallint not null default 25 check (pickup_minutes between 5 and 180);
grant update (pickup_minutes) on public.restaurants to authenticated;
