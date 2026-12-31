# Restaurant MVP — Plan (web-first)

Branch: `restaurant-mvp` · Status: building (M0–M1 done, most of M2 and M3) · Last updated: 2026-12-29

This is the single plan for the MVP: what we're building and why. It includes the 2026-12-19 additions (menu upload, owner copilot) and the 2026-12-26 decisions (card payment in the MVP, order safety net, portion counts, new pitch). Dev tickets are in [BUILD_PLAN.md](./BUILD_PLAN.md).

## 1. What we're building

A platform where a restaurant onboards itself, adds its menu, and gets a fast, personalized website that takes orders and can be ordered from by people **and by AI agents**. The core goal: dead-simple menu upload, plus a copilot for owners who aren't technical.

**MVP (decided 2026-12-19):**
1. **Personalized restaurant website with ordering** — onboarding with **menu upload from a photo**, admin portal, branded public site, pickup ordering **paid at the counter first, with card payment online to follow**, staff order board with a safety net for missed orders (section 2.8). Includes portion counts, customer contact capture, simple upsells and basic sales numbers.
2. **Web chat ordering assistant** — helps customers build an order, routed through the LowGear gateway to the cheapest model that works.
3. **Home-screen install + order alerts** — the site installs like an app (PWA) and sends web push for order status.
4. **Agent-callable ordering** — each restaurant's menu and ordering exposed to AI assistants (MCP + API + structured data).
5. **Owner copilot** — owners run the restaurant by messaging an assistant. Web chat in the dashboard first, then SMS (section 2.7).

**Why web-first:** most customers order from a given restaurant occasionally and won't install an app for it. They arrive from Google Maps, Instagram, a shared link or a QR code at the counter, so the website is the main channel and must be fast and indexable. Native iOS apps come later (section 9).

**Business model:** one flat subscription; no order fees for the restaurant or its guests (section 2.6). The pitch is in section 10.

### The first five minutes (onboarding goal)
1. The owner snaps a photo of the paper menu. AI extracts items, prices and categories, suggests descriptions, and asks about anything unclear ("Is the Combo $12.99 or $13.99?").
2. The site is live with pickup ordering at their own link.
3. **The wow moment:** on the owner's own phone, ask an AI assistant to order from their restaurant. They tap the confirm link, pay, and the order lands on their order board. It's a good live demo, but not the headline: Owner.com sites can do this too (section 10).

---

## 2. Key decisions

### 2.1 Web stack (chosen)
| Layer | Choice | Why |
|---|---|---|
| Framework | **Next.js (App Router, React Server Components), TypeScript** | Server-rendered pages load fast on phones and are fully indexable; one app serves the public sites, the admin portal and the APIs; largest ecosystem and best AI tooling. |
| UI | **Tailwind CSS + shadcn/ui** | Fast to build; per-restaurant theming through CSS variables generated from branding. |
| Backend | **Supabase** — Postgres + Row Level Security, Auth, Storage, Realtime | Multi-tenant data isolation in the database, staff/customer auth, menu photos with image transforms, live order board. |
| Validation & types | **Zod** + generated Supabase types | One schema shared by forms, server actions, chat tools and the agent API. |
| Chat UI | **Vercel AI SDK** (streaming, tool calling) | Calls the LowGear gateway as an OpenAI-compatible provider. |
| Agent access | **Remote MCP server** (Streamable HTTP) + OpenAPI + schema.org JSON-LD | Lets ChatGPT/Claude/other agents read menus and place verified orders. |
| PWA / push | Per-restaurant web app manifest, service worker, **Web Push (VAPID)** via `web-push` | App-like install and alerts without the App Store. |
| Email / SMS | Resend for receipts and staff emails; Twilio for owner copilot SMS (WhatsApp later through the same adapter) | |
| Hosting | **Vercel** (wildcard subdomain, preview deploys, edge cache; Domains API for custom domains later) | Fastest path for multi-tenant Next.js. Cloudflare is the alternative if hosting cost becomes an issue. |
| Monorepo | **pnpm + Turborepo** | Shared packages for DB types, ordering logic and agent tools. |
| Testing | Vitest (unit), Playwright (end-to-end), pgTAP (RLS policies) | Tenant isolation is tested, not assumed. |

**Alternatives considered:**
- *Flutter web* — rejected for the public site: heavy first load on phones and poor indexability, which hurts the main channel.
- *SvelteKit* — smaller bundles, but smaller ecosystem and less AI/agent tooling.
- *Astro* — excellent for static content, weaker for the app-like admin and ordering flows.

### 2.2 Multi-tenancy
- Every tenant row carries `restaurant_id`; RLS lets staff touch only their restaurant and the public read only **published** data.
- Public URL: `{slug}.<domain>` (placeholder until the domain is chosen). Next.js middleware rewrites the subdomain to `/s/[slug]/…`. Custom domains later via the Vercel Domains API.
- **Publishing creates a versioned menu snapshot** in one transaction, so the site, chat and agent API always read one consistent version. Staff can still toggle sold-out items and pause ordering instantly, outside of publishing.
- Public pages are cached per restaurant and **revalidated on publish** (tag-based revalidation), so they're static-fast but never stale.

### 2.3 Website speed & discoverability
- Server-rendered menu in the first HTML response; minimal client JavaScript outside the cart and chat.
- schema.org `Restaurant` + `Menu` JSON-LD, Open Graph images generated per restaurant, canonical URLs, sitemap per tenant.
- Targets: Lighthouse mobile performance ≥ 90; menu visible in < 2s on 4G.
- "Order online" link: an onboarding step helps the owner add it to their Google Business Profile.

### 2.4 Ordering rules (MVP)
- Pickup only, ASAP or a time slot later the same day; guest checkout with name and phone. The kitchen has to be open to take any order.
- **Pay at pickup first** (decided 2026-12-30). Card payment online (Apple Pay and Google Pay included) comes after the order flow has proven itself.
- The server re-prices the cart from the published menu and live availability before confirming; amounts are integer cents; names and prices are snapshotted into the order.
- **Idempotency key** on order placement so retries never create duplicate tickets or double charges.
- **Portion counts (optional, per item):** "12 biryanis online tonight" counts down with each order and stops at zero. Portions are taken when the customer checks out, and returned if the payment fails, or the order is rejected or cancelled. This counts online orders only: it can't see walk-in sales, so the owner sets aside an online amount. No ingredient inventory.
- **Contact capture:** email/SMS marketing opt-in at checkout, with consent recorded (channel, wording, time). No campaigns in the MVP, but the list exists from day one.
- **Simple upsells** at checkout ("Add a drink?").
- **Basic sales numbers:** orders, revenue, top items, and orders from AI assistants.
- Customer gets an order number and an unguessable private status link.
- Status flow: `awaiting payment →` (card orders only, hidden from the kitchen) `pending → accepted → preparing → ready → completed` (or `rejected` / `cancelled`); transitions enforced server-side with an audit trail.

### 2.5 One shared tool layer for chat and agents
The web chat assistant and external AI agents use **the same set of tools** in `packages/ordering-tools`, so the logic is written and tested once:
`search_menu`, `get_item`, `check_hours`, `quote_cart(items, options)`, `add_to_cart` / `remove_from_cart` (chat only), `create_order_intent`, `get_order_status`.

**Web chat assistant (MVP 2):**
- Answer plain menu questions ("anything vegetarian?", "do you have paneer?") **without a model**, using Postgres full-text + trigram search (pgvector for fuzzy "something spicy and light" later).
- Only call a model for understanding requests and building the cart; LowGear routes to the cheapest model that works and escalates rarely. Restaurant context (menu, allergens, hours, policies) is prepared at publish time, matching LowGear's upfront-context design.
- The assistant **proposes** cart changes; the customer confirms and checks out through the normal flow. Allergen and ingredient answers come only from restaurant data; otherwise it says it doesn't know and suggests asking staff.
- Log engine, model, tokens, cost and outcome per message → LowGear usage dashboard; enforce the plan's monthly message allowance.

**Agent-callable ordering (MVP 4):**
- Per-restaurant remote MCP endpoint (e.g. `https://<domain>/s/{slug}/mcp`) plus an OpenAPI spec and an `agents.json`/`llms.txt`-style discovery file.
- Read tools are open (menu, hours, quotes). **Placing an order requires human verification:** `create_order_intent` returns a confirm link, sent by email by default (free; SMS code later); the customer confirms and pays there, and only then does the order reach the kitchen. Prevents fake and no-show orders.
- Rate limits per agent and per phone number; restaurant can turn agent ordering off.
- Align the schema with the **Bazaar Protocol / RetailAgentOS** so restaurants are orderable agent-to-agent.

### 2.6 Pricing & payments
**Subscription, no commission on orders** — a selling point against marketplace apps that take a cut of every order.

1. **Restaurant → LowGear:** Stripe Billing (Checkout + Customer Portal). A verified webhook is the only writer of `subscriptions`; features are gated by plan, checked server-side.
2. **Customer → Restaurant:** card payment through Stripe Connect, after pay at pickup.
   - **Direct charges on the restaurant's own Stripe account**, with Stripe setting and collecting its fee from the restaurant and carrying the losses. We take no application fee. (This replaces the earlier "Express" note: with that setup we would owe Stripe's fees ourselves.)
   - The restaurant pays Stripe's standard rate, 2.9% + 30¢ per US card payment (checked 2026-12-26). **Always say this in the pitch:** "no order fees" means none from us.
   - **Hold first, charge on accept.** The card is only authorized at checkout and charged when staff accept. A rejected or missed order releases the hold, so there's no refund to wait for.
   - Card details go straight to Stripe and never touch our servers. A verified webhook, not the browser, decides that an order is paid.
   - Refunds, full or partial, from the order screen (owner and manager only).

Suggested tiers (prices and the AI split are decided after the MVP; the positioning in section 10 leans towards including AI features rather than upselling them):
| Tier | Includes |
|---|---|
| **Starter** | Branded website, menu manager, pickup ordering with card payment, order board and safety net, home-screen install + alerts, agent-callable ordering |
| **Pro + AI** | Starter + web chat ordering assistant with a monthly message allowance (covers hosted-model costs) |
| **Later: App** | Restaurant's own branded iOS app |

Free trial with no card to start onboarding. After a failed payment and grace period, ordering pauses and the site says so; data is kept. **The pilot runs without billing; billing ships before the second restaurant.**

### 2.7 Owner copilot — phone-first
**Principle:** the web dashboard is for setup, menu photos, billing and reviewing big changes. Day-to-day running happens over messages.

**Behaviours:**
- Text or voice note: "Out of goat curry, back tomorrow" → transcribed, applied, confirmed.
- Photo of a specials board → new menu items.
- Every change is previewed and confirmed before going live ("Raise 12 drink prices by $0.50? Reply YES"). Visual changes get a preview link.
- Proactive: new-order alerts, end-of-day summary, nudges ("4 people tried to order mango lassi while it was sold out"), and a weekly "N orders came from AI assistants" line.
- Over SMS, identity is the verified phone number. Staff numbers get limited rights (e.g. mark sold-out, not change prices).

**Architecture:** one copilot engine with channels as adapters (web chat, SMS, WhatsApp). Build and test it as web chat first: no registration, no message cost. Twilio covers SMS and WhatsApp, so a second channel is mostly configuration.

**Channels:**
- **SMS (US)** is the phone launch default because it works on every phone. It needs A2P 10DLC brand and campaign registration, so **start registering early**. One shared LowGear number serves all owners. Customer order-status texts would be a separate campaign.
- **WhatsApp** comes when an owner asks for it. Since 2026-01-15 Meta bans general-purpose AI chatbots on the Business API, while AI serving a business purpose is allowed. Keep the copilot strictly about the restaurant and check Meta's terms before relying on it. Alerts and summaries need pre-approved templates.

### 2.8 Order safety net
An online order nobody sees is the fastest way to lose a restaurant. These ship before the first live order.

**Missed-order alarm.** The clock starts when an order reaches the kitchen, and only runs during opening hours. Default times, adjustable per restaurant:

| After | What happens |
|---|---|
| 0 min | Board rings until someone responds; backup email |
| 3 min | **Text and phone call to the owner**, then the next contact |
| 6 min | New online orders pause; the customer is told it's taking longer than usual |
| 15 min | Order is cancelled, the card hold is released, and the customer is told right away |

Calls don't need A2P 10DLC registration, but texts do. So the alarm works by phone call from day one, and texts join once registration clears.

**Tablet check.** The order board checks in every 5 seconds, and only while its sound works. If no board has checked in for 60 seconds, online ordering stops. It resumes by itself when a board is back, unless a person paused it. The board also keeps the tablet's screen awake.

**Built 2026-12-30:** the ringing board, the 6 and 15 minute steps and the tablet check. **Not built:** the call and text at 3 minutes (needs Twilio) and the backup email (needs Resend). Until then, someone has to be near the screen.

**Every pause has a reason** (owner, missed order, tablet offline), shown to the owner in plain words, with one tap to resume.

---

## 3. Architecture

```
 Customers ─► {slug}.<domain> ─┐                         ┌──────────── Supabase ────────────┐
 (browser / installed PWA)     │   ┌─ Next.js on Vercel ─┐│ Postgres + RLS · Auth · Storage   │
                               ├──►│ public site (SSR)   ││ Realtime (order board)            │
 Staff ─► <domain>/admin ──────┤   │ admin portal        │├───────────────────────────────────┘
                               │   │ order + push APIs   │
 AI agents ─► /s/{slug}/mcp ───┤   │ chat route ─────────┼──► LowGear gateway (cheapest model)
                               │   │ MCP / OpenAPI       │
 Owner (web chat / SMS) ───────┘   │ copilot engine ─────┼──► LowGear gateway · Twilio (SMS)
                                   └─────────────────────┘──► Web Push · Resend (email)
                                                          ──► Stripe (cards) · Twilio (alarm calls)
```

---

## 4. Repo layout

```
lowgear/
  apps/
    web/                    # Next.js: public sites, /admin, APIs, MCP endpoint
  packages/
    db/                     # generated Supabase types, typed queries
    ordering/               # cart pricing, validation (Zod), order state machine
    ordering-tools/         # shared tools for chat assistant + MCP/agent API
    copilot/                # owner copilot engine + channel adapters (web, SMS)
    ui/                     # site styles, palettes and readable-color rules
  supabase/
    migrations/             # schema + RLS policies
    tests/                  # pgTAP policy tests
    seed.sql                # demo restaurants (two tenants to test isolation)
  docs/restaurant-mvp/
```

---

## 5. Data model (first cut)

| Table | Key columns |
|---|---|
| `restaurants` | id, slug, name, description, cuisine, phone, address, lat/lng, timezone, status, ordering_paused, pause_reason, pay_at_pickup_enabled, agent_ordering_enabled |
| `restaurant_members` | restaurant_id, user_id, role (`owner`/`manager`/`staff`) |
| `branding` | restaurant_id, logo_url, cover_url, style (bohemian/coastal/bold), primary_color, accent_color, headline, story, story_by, announcement, offers_catering, owner_photo_url, faqs |
| `opening_hours` / `special_hours` | restaurant_id, weekday or date, opens_at, closes_at |
| `menu_categories` | id, restaurant_id, name, position, is_active |
| `menu_items` | id, restaurant_id, category_id, name, description, price_cents, photo_url, dietary_tags[], allergens[], is_available, online_remaining (null = not counted), online_daily_portions, position |
| `modifier_groups` / `modifiers` / `menu_item_modifier_groups` | e.g. "Spice level" (required, pick 1) → Mild/Medium/Hot (+price) |
| `menu_snapshots` | restaurant_id, version, published_at, data (jsonb) — what the site, chat and agents read |
| `customers` | id, restaurant_id, name, phone, email (no public read) |
| `customer_consents` | customer_id, restaurant_id, channel (`email`/`sms`), wording, granted_at, revoked_at |
| `orders` | id, restaurant_id, customer_id, number, status, pickup_time, totals (cents), currency, payment_status, source (`web`/`chat`/`agent`), idempotency_key, status_token |
| `payment_accounts` | restaurant_id, stripe_account_id, charges_enabled, updated_at |
| `payments` | order_id, restaurant_id, stripe_payment_intent_id, status (`held`/`charged`/`released`/`refunded`/`failed`), amount and refunded (cents), at |
| `alert_contacts` | restaurant_id, name, phone, position, verified_at, consent wording and time |
| `order_alerts` | order_id, restaurant_id, step, channel, result, at |
| `board_sessions` | restaurant_id, device_id, last_seen_at |
| `order_items` | order_id, menu_item_id, name_snapshot, unit_price_cents, qty, modifiers_snapshot (jsonb), notes |
| `order_events` | order_id, from_status, to_status, actor, at |
| `order_intents` | id, restaurant_id, agent_id, cart (jsonb), verification_method, expires_at, confirmed_order_id |
| `push_subscriptions` | id, restaurant_id, customer_id or user_id, endpoint, keys, created_at |
| `plans` / `subscriptions` | plan features (jsonb); Stripe customer/subscription IDs, status, trial_ends_at, current_period_end |
| `assistant_logs` | restaurant_id, session_id, engine, model, tokens, cost, latency, outcome |
| `copilot_identities` | restaurant_id, user_id, channel, phone, verified_at |
| `copilot_messages` | restaurant_id, identity_id, channel, direction, body, media_url, engine, model, cost, at |
| `copilot_actions` | restaurant_id, identity_id, action, payload (jsonb), status (`proposed`/`confirmed`/`applied`/`cancelled`), at |
| `agent_requests` | restaurant_id, agent_id, tool, status, at (for rate limits and analytics) |

---

## 6. Phases

Sizes for one builder: **S** ≈ a few days, **M** ≈ 1–2 weeks, **L** ≈ 2–4 weeks.

### Phase 0 — Foundations (S)
pnpm + Turborepo, Next.js app, Tailwind + shadcn, local Supabase, first migration with RLS, two seeded tenants, pgTAP isolation tests, CI (typecheck, lint, test), Vercel preview deploys with a placeholder wildcard domain.
**Exit:** both seeded restaurants render on their own subdomains; tenant A can't read tenant B in tests.

### Phase 1 — Onboarding & admin portal (M) · MVP 1
Staff sign-up → create restaurant wizard (name/slug → address, hours → logo, cover, colors → **menu upload**), menu import from photo/PDF/text with a review screen, Google Business Profile step, menu manager (reorder, photos, modifiers, sold-out toggle), live preview, **Publish** (snapshot + revalidate).
**Exit:** a real restaurant goes from zero to a published menu in under 15 minutes without help; aim for five.

### Phase 2 — Personalized website (M) · MVP 1
Subdomain routing, **three site styles (Bohemian, Coastal, Bold)** that differ in layout, fonts, artwork and tone, not just color, plus the owner's own headline and story; home (hours, open now, map, call), menu (categories, search, dietary filters), item detail, JSON-LD, OG images, sitemap.
**Exit:** Lighthouse mobile ≥ 90; menu indexable; looks like *their* brand.

### Phase 3 — Ordering & order board (L) · MVP 1
Cart with modifiers and notes, pickup time, guest checkout, **card payment (hold, then charge on accept)**, portion counts, server re-pricing, idempotent placement, status page, email receipt, contact opt-in, simple upsells; basic sales numbers; admin order board on Realtime with sound alert, accept with ETA / reject, ready, complete, history; **missed-order alarm and tablet check** (section 2.8).
**Exit:** pilot restaurant takes real, paid orders end-to-end for a week with none missed.

### Phase 4 — Home-screen install + alerts (S–M) · MVP 3
Per-restaurant manifest and icons, service worker (offline menu shell), install prompt (with "Add to Home Screen" guidance on iPhone, where web push only works once installed), web push for order accepted/ready, staff push for new orders.
**Exit:** an installed customer gets "your order is ready" on their phone.

### Phase 5 — Web chat ordering assistant (M) · MVP 2
`packages/ordering-tools`, model-free menu answers, LowGear routing, cart proposals with confirm, cost logging, plan allowance.
**Exit:** "two spicy chicken biryanis and a mango lassi for 7pm" produces a correct cart to confirm; most messages handled by the cheapest tier or no model.

### Phase 6 — Agent-callable ordering (M) · MVP 4
MCP endpoint and OpenAPI using the same tools, discovery file, order intents with customer verification, rate limits, per-restaurant on/off, Bazaar Protocol alignment.
**Exit:** an external AI assistant reads the pilot's menu and places an order that reaches the kitchen only after the customer confirms.

### Phase 7 — Owner copilot (M–L) · MVP 5
Copilot engine and admin tools, web chat in the dashboard, photo and voice input, preview-and-confirm, daily summary, then the SMS adapter once 10DLC registration clears. The pilot can start on web chat; it doesn't wait for SMS.
**Exit:** an owner marks an item sold out, changes a price and adds a special by message, each confirmed before it goes live.

### Then — Billing (S–M), before restaurant #2
Plans, trial, Stripe Checkout, Customer Portal, webhook, feature gates, ordering-paused state.

---

## 7. Out of scope for MVP
Delivery · ingredient inventory · reservations · catering orders (the chat assistant takes catering *inquiries* only) · multi-location chains · loyalty/coupons · marketing campaigns · custom domains · customer SMS/phone ordering agent · WhatsApp channel · native apps.

**Not planned at all:** a POS or POS integrations.

## 8. After MVP
**Strong next candidates**
1. **SMS / missed-call and AI phone ordering** — restaurants lose orders when they can't answer during the rush. Same assistant, new front end.
2. **Delivery** via DoorDash Drive or similar, and **rewards**. These two are what an Owner.com customer would miss most.
3. **Custom domains** for restaurants that already own one.
4. **Dine-in QR ordering** — reuses the storefront.
5. **WhatsApp** for the owner copilot.

**Later:** automated win-back campaigns · review requester · catering orders · free "restaurant grader" as a sales tool.

## 9. iOS apps (later)
Deferred until pilot data shows enough repeat customers. When we do it:
- Each restaurant's own branded app must be **submitted by the restaurant under its own Apple Developer account** (Apple Guideline 4.2.6 rejects template/app-generator apps otherwise); we build and upload through their App Store Connect API key.
- A single multi-restaurant LowGear app under our account is the alternative.
- The app must offer more than the website (push, Apple Pay, reorder, on-device chat via Apple Foundation Models) to pass review.
- Client stack decided then: Flutter or Expo/React Native both work against the same APIs; Expo can reuse the TypeScript packages.

## 10. Pilot & positioning
**Target area:** Westborough and Shrewsbury, MA — Indian, Thai and local independents.
Candidates: Mitti Chulha (Westborough), Jay Bhavani, Dean's / Dean Park Pizza (to confirm which location).

### The pitch
> **A site that feels like your restaurant, run by text, for one low flat price. No order fees from us, for you or your guests.**

Two cautions. Don't promise "by text" to a restaurant until SMS is live (M9-7); until then, say "by chat". And the first line only holds if each restaurant's own words and photos are in.

**Competition to plan around:** many local restaurants already use Toast online ordering, which is also commission-free, plus DoorDash/Uber Eats/Slice for discovery, and some have their own branded ordering app. So "no commission" alone isn't the pitch. Ours is:
- AI chat ordering on their own site (and catering inquiries, for restaurants that cater).
- A site that looks and sounds like the restaurant, not a template.
- Changes by text message, with no dashboard to learn.
- Set up in minutes, from a photo of the menu.

### Versus Owner.com
The closest national competitor: an "AI platform for restaurants" sold through demos with heavy hands-on support. Pricing was checked 2026-12-26 and the local sites 2026-12-25.

- **Pricing:** Flex $249/mo + 5% per order; Flat $499/mo with no restaurant fee. Guests pay another 5% on both. Month-to-month, no cancellation fee. Example: on $3,000 a month of online orders, Flex costs the restaurant $399 and its guests $150.
- **What people say (2026-12-29):** about 4.7 out of 5 on G2, with setup and support praised most. Complaints are about price, control and orders not reaching the restaurant's Toast POS.
- **Already here:** Mawa House (Westborough) and Mirchi Nation (Marlborough, Quincy, Brookline). Both sites use the same layout with a different logo and color.
- **They already have AI ordering.** Mirchi Nation's site has an "Order with AI" page for Claude, ChatGPT and Muse. So ours is something every site includes, **not the headline**.

| | Owner.com | Us |
|---|---|---|
| Pickup ordering, card payment | Yes | MVP |
| Ordering through AI assistants | Yes | MVP |
| Order fees | 5% guest fee on every plan, plus 5% on Flex | None from us |
| Look and voice | Shared template | The restaurant's own |
| Run by text or chat | Has an "Owner Agent"; channels not checked | MVP |
| Delivery, rewards, marketing | Yes | After MVP |
| Branded app | Yes | Home-screen install now; app later |

**How we win:**
1. **Price.** One low flat price with no order fee and no guest fee. Cheapest-model routing keeps our AI cost per restaurant low.
2. **Identity.** Their own look and their own words.
3. **Ease.** Paper menu to live site in minutes, then changes by message.
4. **Control.** They can export their data and customer list anytime. Their own domain comes after the MVP, so don't promise it yet.

**Risk to respect:** reviewers praise Owner.com's support more than anything else. Self-serve has to feel effortless, and the first restaurants get us personally.

**Who to pitch, in order:**
1. **Restaurants without Owner.com**, with weak or third-party-only online ordering. The MVP is a clear step up for them.
2. **Owner.com customers who mostly do pickup.** Offer a free 30-day trial alongside Owner.com, not instead of it. Before they leave, check who controls their domain and export their customer list.
3. **Not yet:** Owner.com customers who rely on delivery, rewards or the app. Come back once those exist.

**Pilot pick:** a restaurant with weak or third-party-only online ordering is the easiest first pilot. A restaurant that already has an app (e.g. Mitti Chulha) gets a "works alongside what you have" pitch: chat assistant + catering + agent ordering, not a replacement.

### What others charge
Checked 2026-12-29 on comparison sites that quote each provider's published prices; recheck on the provider's own page before using a number in a pitch. Example: 100 pickup orders of $30 in a month ($3,000), card fees included.

| Provider | Monthly fee | Restaurant pays | Notes |
|---|---|---|---|
| DoorDash's own-site ordering | $0 | about $117–129 | No commission on own-site orders |
| Square, free plan | $0 | $129 | 3.3% + 30¢ |
| **LowGear at $99 (example, not decided)** | $99 | $216 | Stripe's 2.9% + 30¢ |
| Toast Starter Kit, Core pack | $219 | $339 | Includes the POS; 2-year term |
| ChowNow Launch | $249 | $367 | Plus $119–499 setup |
| Owner.com Flex | $249 + 5% | $516 | Guests pay another $150 |
| Owner.com Flat | $499 | $616 | Guests pay another $150 |

**So price beats Owner.com and ChowNow, but not Square or DoorDash, which are free.** Price can open the door; it can't be the reason to stay.

### How a one-person company wins
1. **Don't sell a POS.** Work next to whatever they have. Toast already runs the counter for many of them.
2. **Do the setup ourselves.** We build the site from their paper menu before the first meeting and show it to them finished. Big companies book demos.
3. **Be the one who picks up.** Local, reachable by text, same person every time.
4. **Never lose an order.** The missed-order alarm is a promise others' reviews show is needed. It has to be live before the first order.
5. **No lock-in.** Month to month, their customer list and menu exportable at any time.
6. **Stay narrow.** Pickup restaurants in Westborough and Shrewsbury first. Ten happy ones beat a longer feature list.

**First offer (proposed):** site built free, 60 days free, no card, runs beside what they use now. Ask for a testimonial and one introduction if it works.

**Prove one number:** direct pickup orders per week, before and after. Without that, the pitch is only an opinion.

**Biggest objections to prepare for**
- *"I don't want another tablet."* We have no POS connection, so orders don't print from Toast. Answers: the board runs on any phone, plus the alarm call. Test a cheap receipt printer with the pilot (candidate, not planned yet).
- *"What if you disappear?"* Payments sit in their own Stripe account, and they can export everything. Get their domain in their own name.
- *"Square is free."* True. We win on look, setup, support and being told about every order, or we don't win that customer.

**Don't depend on Toast.** In December 2026 Otter publicly accused Toast of blocking new connections, which Toast disputes. Building on a competitor's connection is a risk for a small company.

### Customer discovery (alongside the build)
Talk to 5–10 owners before the MVP is finished. These conversations are also the pilot pipeline. Learn:
- How they'd want to talk to the copilot (SMS, WhatsApp, web).
- Whether "orderable from ChatGPT" excites or confuses them.
- What they pay today and what they'd pay us.
- Who in the restaurant would use it day to day.

## 11. Open questions for Rik
1. **Pilot restaurant** — first pick, and what each candidate uses for ordering today.
2. **Domain** for restaurant sites (`{slug}.<domain>`).
3. **First phone channel** — SMS by default; the pilot owner's habits decide.
4. ~~Site designs~~ — decided 2026-12-26: Bohemian, Coastal and Bold. Designs for checkout, order status, order board, missed-order alert, menu from a photo, owner chat and sales were added 2026-12-29 and wait for Rik's OK.
5. ~~Sales tax~~ — built 2026-12-30: each restaurant sets its own rate, starting at 7%. In Massachusetts that is 6.25% plus the 0.75% local option, so check it against the restaurant's register.
6. **Tips** — offer a tip at checkout?

Deferred until after the MVP: tier prices, and whether AI features sit in every tier.
Default unless changed: agent orders are verified by email confirm link.

## 12. Prerequisites
Node.js LTS + pnpm · Docker + Supabase CLI · Vercel account · Resend account · Twilio account (calls and texts) + A2P 10DLC registration · Stripe account with Connect, in test mode first.

## 13. Immediate next steps
1. Rik: pick the site designs, domain and pilot restaurant; open the Stripe and Twilio accounts; start A2P 10DLC registration; begin the owner conversations.
2. Built 2026-12-30: checkout, order board and safety net, paid at pickup. Next, in this order: M2-10 menu import → M2-5 photos → M5 alerts and the alarm call → card payment. The AI chat, agent ordering and owner copilot follow once real orders are flowing.

---

**Sources (2026-12-19):** Owner.com: owner.com, owner.com/pricing, getsauce.com/post/owner-com-pricing-fees · WhatsApp policy: respond.io/blog/whatsapp-chatbot-policy-2026 · A2P 10DLC: getterms.io/blog/what-is-a2p-10dlc

**Sources (2026-12-29):** expresso.io/blog (owner-com-pricing, toast-online-ordering, online-ordering-system-for-restaurants) · gingerserve.com/guides/chownow-pricing · menuline.ai/blog (best-online-ordering-systems, what-does-owner-com-do) · get.beyondmenu.com/blog/owner-com-alternatives-restaurants · restaurantvelocity.com/blog/owner-com-alternative-for-restaurants · bostonglobe.com (2026-12-18, Toast and Otter). Several of these sites sell competing products.

**Sources (2026-12-25 and 26):** owner.com/pricing · mirchination.com and its /order-with-ai page · mawahouse.com · Stripe: docs.stripe.com/connect/direct-charges-fee-payer-behavior, docs.stripe.com/payments/place-a-hold-on-a-payment-method, stripe.com/connect/pricing, stripe.com/pricing
