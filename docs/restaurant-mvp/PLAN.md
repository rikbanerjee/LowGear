# Restaurant MVP — Build Plan

Branch: `restaurant-mvp` · Status: planning · Last updated: 2026-12-19

## 1. What we're building

A platform where a restaurant can:

1. **Onboard** themselves on a web admin portal (sign up, create their restaurant, add details).
2. **Add their content**: profile, hours, location, branding, menu (categories, items, photos, prices, options).
3. **Publish** and instantly get a **personalized website** (e.g. `spice-house.lowgear.app`).
4. **Generate an iOS app** from the same data, branded for them.
5. **Take and manage orders** from both web and app (customer places order → restaurant accepts → ready → picked up).
6. **Later:** a **chat assistant** that helps customers order, running on the cheapest model that works —
   Apple's on-device Foundation Models on iPhone where available, otherwise the LowGear gateway.

Stack: **Flutter** (web + iOS from one codebase), **Supabase** backend. Android comes for free later from the same Flutter code.

---

## 2. Key decisions (and the gotchas behind them)

### 2.1 Two Flutter apps, shared packages
| App | Platforms | Who uses it |
|---|---|---|
| `admin` | Web (later iPad) | Restaurant owner/staff: onboarding, menu, orders board |
| `storefront` | Web + iOS | Customers: browse menu, order, track, chat |

Both share `packages/core` (models, Supabase repositories, auth) and `packages/ui` (design system + per-restaurant theming).
The **storefront is one codebase for every restaurant** — it loads the restaurant's config at runtime (web) or at build time (white-label iOS).

### 2.2 Backend: Supabase
- **Postgres + Row Level Security** for multi-tenancy: every row carries `restaurant_id`; staff can only touch their own restaurant; public can read only *published* menus.
- **Auth** for staff (email magic link / Google) and customers (email/phone OTP, Sign in with Apple on iOS).
- **Storage** for logos and menu photos (with image transforms for thumbnails).
- **Realtime** for live order updates (kitchen board + customer order status).
- **Edge Functions** for checkout/payments webhooks, the SEO shell (below), app-build triggers, and the chat endpoint.

### 2.3 ⚠️ Flutter web + SEO
Flutter web renders to a canvas, so search engines see very little and the first load is heavy (~2 MB+).
For a restaurant site, "pizza near me" discoverability matters.
**Mitigation for MVP:** an edge function serves a per-restaurant HTML shell *before* Flutter boots, containing
`<title>`, meta description, Open Graph image, **schema.org `Restaurant` + `Menu` JSON-LD**, address/hours, and a plain-HTML menu in `<noscript>`.
That gets most of the SEO value. If SEO becomes a priority, swap only the public landing page to a server-rendered stack later; the ordering flow stays Flutter.

### 2.4 ⚠️ iOS apps — Apple Guideline 4.2.6 and how we handle it
Apple rejects apps made from a commercial template or app-generation service **unless the content provider (the restaurant) submits them directly**.
Apple also rejects thin "website wrapper" apps under 4.2 (minimum functionality). So "click a button and we publish an app for every restaurant under our account" is not an option.

**Chosen approach: two tracks from one Flutter codebase.**

**Track A — one LowGear app, under our Apple account (launch first).**
- A single customer app (working name "LowGear Eats") that holds every published restaurant. Apple allows this kind of multi-restaurant app.
- Each restaurant's website gets a "Get the app" link / QR code that deep-links (Universal Links) straight into *that* restaurant inside the app, already in its branding. The customer never has to browse other restaurants.
- One App Store review, one build, menu changes are live without resubmitting.
- Native value beyond the website: order-status push notifications, Apple Pay, Sign in with Apple, saved favorites and one-tap reorder, and later the on-device chat assistant.
- Later option: **App Clips** for the same app — a customer scans a QR code at the counter and orders without installing the full app, with per-restaurant title and image. (Check Flutter App Clip size limits before committing.)

**Track B — the restaurant's own branded app (premium tier, after the pilot).**
- Same storefront code, built with that restaurant's name, icon, colors and a fixed `restaurant_id`.
- Published under the **restaurant's own Apple Developer Program membership** as an organization (needs a D-U-N-S number; the store listing then shows *their* name as seller). They pay Apple's annual fee.
- They give LowGear access: add us to their App Store Connect team, or create an App Store Connect API key for our pipeline. CI (GitHub Actions macOS + fastlane) signs with their certificates and uploads to *their* TestFlight. They (with our help) press submit.
- The app content is fetched at runtime, so menu edits never need a new build; we only rebuild for app-version updates.
- Every branded app is reviewed on its own, so expect occasional rejections; keep each one feature-complete, not a shell.

**Why this order:** Track A gets every restaurant on iOS on day one with zero Apple paperwork for them, and it proves the native experience. Track B is the upsell for restaurants that want their own App Store listing, once one pilot restaurant has gone through the account and review process once.

### 2.5 Pricing & payments
**Business model: subscription.** Restaurants pay LowGear a monthly (or discounted annual) subscription. LowGear takes **no cut of orders**, a selling point against marketplace apps that charge a commission per order.

Two separate money flows:
1. **Restaurant → LowGear (subscription):** Stripe Billing (Checkout + Customer Portal for card changes, upgrades, cancellation). A verified webhook keeps `subscriptions` in sync; features are gated by plan, checked server-side.
2. **Customer → Restaurant (food orders):** below. No platform fee.

Suggested tier shape (prices TBD):
| Tier | Includes |
|---|---|
| **Starter** | Branded website, menu manager, pickup ordering, orders board, listing in the LowGear app (Track A) |
| **Pro** | Starter + the restaurant's own branded iOS app (Track B build, upload and update service) |
| **Pro + AI** | Pro + chat ordering assistant with a monthly message allowance (covers hosted-model costs; on-device Apple model use costs us nothing) |

Free trial (e.g. 14 days) with no card needed to start onboarding. If payment fails, after a grace period ordering pauses and the site says so, rather than disappearing; data is kept so reactivation restores everything.
The pilot restaurant can run without billing; billing ships before the second, paying restaurant.

**Customer payments for orders:**
- Food is a physical good, so **no Apple in-app purchase** — Stripe / Apple Pay is fine.
- **Stripe Connect (Express)**: each restaurant is a connected account; order money goes straight to them with no application fee (we earn from subscriptions).
- **MVP shortcut:** support "pay at pickup" first so ordering can ship before Stripe onboarding is done.

### 2.6 Chat ordering assistant (fits LowGear's model)
- Restaurant context is prepared **upfront** (menu, allergens, hours, policies, upsell rules) — same as LowGear's "vendor sets context ahead of time" design.
- **Routing:** iOS 26+ with Apple Intelligence → on-device Foundation Models (free, private, offline-ish). Otherwise → LowGear gateway, which picks the cheapest model and escalates only when needed. Log model + cost per answer.
- The model **never places orders itself.** It calls tools; the customer confirms with a tap.
  Tools: `search_menu`, `get_item`, `add_to_cart(item, options, qty)`, `remove_from_cart`, `view_cart`, `get_hours`, `start_checkout`.
- Flutter plugins for Foundation Models exist (e.g. `flutter_foundation_models`); wrap behind our own `AssistantEngine` interface so we can swap plugins or write our own Swift channel.

---

## 3. Architecture

```
                 ┌────────────────────────── Supabase ──────────────────────────┐
 Admin (Flutter  │  Auth   Postgres+RLS   Storage   Realtime   Edge Functions   │
 web) ──────────►│                                         ├─ seo-shell         │
                 │                                         ├─ checkout / stripe │
 Storefront ────►│                                         ├─ build-app trigger │
 (Flutter web,   │                                         └─ assistant ────────┼──► LowGear gateway
  per tenant)    └──────────────────────────────────────────────────────────────┘     (cheapest model)
                        ▲                                   ▲
 Storefront iOS ────────┘    on-device Foundation Models ◄──┘ (iOS 26+, tried first)
 (white-label build)
                 GitHub Actions (macOS) + fastlane ──► TestFlight / App Store (restaurant's account)
```

Tenant resolution on web: `{slug}.lowgear.app` → look up restaurant by slug (custom domains later via CNAME).
Tenant on iOS: baked-in `restaurant_id` + theme from a build-time config file.

---

## 4. Repo layout (Flutter monorepo, managed with melos)

```
lowgear/
  apps/
    admin/                # Flutter web — restaurant portal
    storefront/           # Flutter web + iOS — customer site/app
  packages/
    core/                 # models (freezed), repositories, auth, cart logic
    ui/                   # design system, RestaurantTheme from brand config
    assistant/            # AssistantEngine: FoundationModelsEngine, LowGearEngine
  supabase/
    migrations/           # SQL schema + RLS policies
    functions/            # edge functions (seo-shell, checkout, stripe-webhook, assistant, build-app)
    seed.sql              # demo restaurant for local dev
  tooling/
    white_label/          # script: tenant config → icons, bundle id, name, colors
    fastlane/
  docs/restaurant-mvp/
```

State management: Riverpod. Routing: go_router. Models: freezed + json_serializable.

---

## 5. Data model (first cut)

| Table | Key columns |
|---|---|
| `restaurants` | id, slug, name, description, cuisine, phone, address, lat/lng, timezone, status (`draft`/`published`), stripe_account_id |
| `restaurant_members` | restaurant_id, user_id, role (`owner`/`manager`/`staff`) |
| `branding` | restaurant_id, logo_url, cover_url, primary_color, accent_color, font |
| `opening_hours` | restaurant_id, weekday, opens_at, closes_at (+ `special_hours` for holidays) |
| `menu_categories` | id, restaurant_id, name, position, is_active |
| `menu_items` | id, category_id, name, description, price_cents, photo_url, dietary_tags[], allergens[], is_available, position |
| `modifier_groups` / `modifiers` | e.g. "Spice level" (required, pick 1) → Mild/Medium/Hot (+price) |
| `customers` | id, user_id, name, phone, email |
| `orders` | id, restaurant_id, customer_id, status, type (`pickup` first), pickup_time, subtotal/tax/tip/total_cents, payment_status, source (`web`/`ios`/`chat`) |
| `order_items` | order_id, menu_item_id, name_snapshot, unit_price_cents, qty, modifiers_snapshot (jsonb), notes |
| `plans` | id, name, stripe_price_id, interval, features (jsonb: `own_ios_app`, `assistant`, `assistant_msgs_per_month`, …) |
| `subscriptions` | restaurant_id, plan_id, stripe_customer_id, stripe_subscription_id, status (`trialing`/`active`/`past_due`/`canceled`), trial_ends_at, current_period_end |
| `app_builds` | restaurant_id, platform, bundle_id, version, status, store_account_ref, log_url |
| `assistant_logs` | restaurant_id, session_id, engine, model, tokens, cost, latency, outcome |

Order status flow: `pending → accepted → preparing → ready → completed` (or `rejected` / `cancelled`).
Prices and item names are **snapshotted** into `order_items` so menu edits never change past orders.

---

## 6. Phases

Sizes are rough for one builder: **S** ≈ a few days, **M** ≈ 1–2 weeks, **L** ≈ 2–4 weeks.

### Phase 0 — Foundations (S)
- melos monorepo, both Flutter apps scaffolded, shared packages, lint/format, CI (analyze + test).
- Supabase project + local dev (`supabase start`), first migration, seed demo restaurant.
- **Exit:** both apps run locally against local Supabase; CI green.

### Phase 1 — Onboarding & admin portal (M)
- Staff sign-up/login → "Create your restaurant" wizard: name & slug → address/phone/hours → logo, cover, colors → first menu category + items.
- Menu manager: categories (drag to reorder), items with photo upload, modifiers, availability toggle ("86 this item").
- Live preview pane + **Publish** button.
- Billing (before the second restaurant): trial on sign-up, Stripe Checkout, Customer Portal link, `stripe-webhook` syncs `subscriptions`, plan-based feature gates.
- **Exit:** a real restaurant can go from zero to a published menu in under 15 minutes.

### Phase 2 — Personalized storefront website (M)
- Tenant resolution by subdomain; theme generated from branding.
- Pages: home (hero, hours, open/closed now, location), menu (category tabs, search, dietary filters), item detail.
- `seo-shell` edge function (meta, OG, JSON-LD, noscript menu).
- **Exit:** `{slug}.lowgear.app` loads in < 3s on mobile, looks like *their* brand, menu is indexable.

### Phase 3 — Ordering & order management (L)
- Cart (with modifiers + notes), pickup-time picker respecting hours, checkout (guest or OTP login).
- Payment: pay-at-pickup first → Stripe Connect + Apple Pay/Google Pay on web.
- Admin **orders board** (realtime, sound alert, accept/reject with ETA, mark ready/completed), order history.
- Customer order-status page with live updates; email/SMS receipt.
- **Exit:** pilot restaurant takes real orders end-to-end for a week.

### Phase 4 — LowGear iOS app, Track A (M)
- Same `storefront` code on iOS as one multi-restaurant app under our account; Universal Links from each restaurant's site open that restaurant directly in its branding.
- Sign in with Apple, Apple Pay, push notifications (order accepted/ready), reorder & favorites.
- **Exit:** app approved on the App Store; pilot restaurant's customers order through it.

### Phase 5 — "Generate my app", Track B (M)
- Do the first branded app by hand with the pilot restaurant (their Apple account, D-U-N-S, review), then automate what was repeated.
- Admin page: "Get your iOS app" → collects app name, icon (auto-generated from logo if needed), and App Store Connect API key for their account.
- `tooling/white_label` writes tenant config → bundle id, display name, icons, launch screen, colors.
- GitHub Actions macOS runner + fastlane builds, signs and uploads to *their* App Store Connect; status tracked in `app_builds`.
- **Exit:** one click from admin → build appears in the restaurant's TestFlight.

### Phase 6 — Chat ordering assistant (M–L)
- `packages/assistant` with `AssistantEngine` interface; `FoundationModelsEngine` (iOS 26+) and `LowGearEngine` (web + fallback).
- Restaurant context pack built from menu/hours/policies at publish time.
- Tool calling into cart; confirm-before-checkout UI; per-answer model/cost logging → LowGear usage dashboard.
- **Exit:** a customer can say "two spicy chicken biryanis and a mango lassi for 7pm" and get a correct cart to confirm, mostly on the cheapest engine.

---

## 7. Out of scope for MVP
Delivery & driver dispatch · table reservations · POS integrations (Square/Toast/Clover) · multi-location chains · loyalty/coupons · Android store release · dine-in QR ordering (good fast follow — reuses storefront).

---

## 8. Open questions for Rik
1. **Pilot restaurant** — do we have one lined up? Their cuisine/menu size shapes the menu editor.
2. **Domain** — `lowgear.app` subdomains, or a separate brand for the restaurant product?
3. **Payments at launch** — pay-at-pickup only, or Stripe from day one?
4. ~~iOS route~~ — **Proposed:** Track A (one LowGear app) first, Track B (restaurant's own app) as the Pro upsell. Open: the LowGear app's customer-facing name.
5. ~~Pricing model~~ — **Decided 2026-12-19: subscription.** Open: tier prices, trial length, annual discount.
6. **Does this live in the LowGear repo** long-term, or split into its own repo once it grows?

## 9. Prerequisites on the Mac
Flutter SDK (stable) · Xcode 26 + iOS 26 simulator · Supabase CLI + Docker · Apple Developer account (ours, for the aggregator/dev builds) · Stripe account (test mode) · melos (`dart pub global activate melos`).

## 10. Immediate next steps
1. Answer the open questions above.
2. Phase 0: scaffold the monorepo + Supabase schema/RLS on this branch.
3. Build the onboarding wizard against the seeded demo restaurant.
