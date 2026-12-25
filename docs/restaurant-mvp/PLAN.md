# Restaurant MVP — Plan (web-first)

Branch: `restaurant-mvp` · Status: planning · Last updated: 2026-12-25

This is the single plan for the MVP: what we're building and why. It includes the 2026-12-19 additions (Owner.com positioning, menu upload, owner copilot). Dev tickets are in [BUILD_PLAN.md](./BUILD_PLAN.md).

## 1. What we're building

A platform where a restaurant onboards itself, adds its menu, and gets a fast, personalized website that takes orders and can be ordered from by people **and by AI agents**. The core goal: dead-simple menu upload, plus a copilot for owners who aren't technical.

**MVP (decided 2026-12-19):**
1. **Personalized restaurant website with ordering** — onboarding with **menu upload from a photo**, admin portal, branded public site, pickup ordering, staff order board. Includes customer contact capture, simple upsells and basic sales numbers.
2. **Web chat ordering assistant** — helps customers build an order, routed through the LowGear gateway to the cheapest model that works.
3. **Home-screen install + order alerts** — the site installs like an app (PWA) and sends web push for order status.
4. **Agent-callable ordering** — each restaurant's menu and ordering exposed to AI assistants (MCP + API + structured data).
5. **Owner copilot** — owners run the restaurant by messaging an assistant. Web chat in the dashboard first, then SMS (section 2.7).

**Why web-first:** most customers order from a given restaurant occasionally and won't install an app for it. They arrive from Google Maps, Instagram, a shared link or a QR code at the counter, so the website is the main channel and must be fast and indexable. Native iOS apps come later (section 9).

**Business model:** subscription; no commission on orders (section 2.6).

### The first five minutes (onboarding goal)
1. The owner snaps a photo of the paper menu. AI extracts items, prices and categories, suggests descriptions, and asks about anything unclear ("Is the Combo $12.99 or $13.99?").
2. The site is live with pickup ordering at their own link.
3. **The wow moment:** on the owner's own phone, ask an AI assistant to order from their restaurant. They tap the confirm link and the order lands on their order board. This live demo is the sales pitch.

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
- Pickup only, ASAP or a time slot within opening hours; guest checkout with phone or email; **pay at pickup**.
- The server re-prices the cart from the published menu and live availability before confirming; amounts are integer cents; names and prices are snapshotted into the order.
- **Idempotency key** on order placement so retries never create duplicate tickets.
- **Contact capture:** email/SMS marketing opt-in at checkout, with consent recorded (channel, wording, time). No campaigns in the MVP, but the list exists from day one.
- **Simple upsells** at checkout ("Add a drink?").
- **Basic sales numbers:** orders, revenue, top items, and orders from AI assistants.
- Customer gets an order number and an unguessable private status link.
- Status flow: `pending → accepted → preparing → ready → completed` (or `rejected` / `cancelled`); transitions enforced server-side with an audit trail.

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
- Read tools are open (menu, hours, quotes). **Placing an order requires human verification:** `create_order_intent` returns a confirm link, sent by email by default (free; SMS code later); the order reaches the kitchen only once confirmed. Prevents fake/no-show orders on pay-at-pickup.
- Rate limits per agent and per phone number; restaurant can turn agent ordering off.
- Align the schema with the **Bazaar Protocol / RetailAgentOS** so restaurants are orderable agent-to-agent.

### 2.6 Pricing & payments
**Subscription, no commission on orders** — a selling point against marketplace apps that take a cut of every order.

1. **Restaurant → LowGear:** Stripe Billing (Checkout + Customer Portal). A verified webhook is the only writer of `subscriptions`; features are gated by plan, checked server-side.
2. **Customer → Restaurant:** pay at pickup for MVP; Stripe Connect (Express) later, with money going straight to the restaurant and no application fee.

Suggested tiers (prices and the AI split are decided after the MVP; the positioning in section 10 leans towards including AI features rather than upselling them):
| Tier | Includes |
|---|---|
| **Starter** | Branded website, menu manager, pickup ordering, order board, home-screen install + alerts, agent-callable ordering |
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
    ui/                     # shadcn components + RestaurantTheme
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
| `restaurants` | id, slug, name, description, cuisine, phone, address, lat/lng, timezone, status, ordering_paused, agent_ordering_enabled |
| `restaurant_members` | restaurant_id, user_id, role (`owner`/`manager`/`staff`) |
| `branding` | restaurant_id, logo_url, cover_url, primary_color, accent_color, font |
| `opening_hours` / `special_hours` | restaurant_id, weekday or date, opens_at, closes_at |
| `menu_categories` | id, restaurant_id, name, position, is_active |
| `menu_items` | id, restaurant_id, category_id, name, description, price_cents, photo_url, dietary_tags[], allergens[], is_available, position |
| `modifier_groups` / `modifiers` / `menu_item_modifier_groups` | e.g. "Spice level" (required, pick 1) → Mild/Medium/Hot (+price) |
| `menu_snapshots` | restaurant_id, version, published_at, data (jsonb) — what the site, chat and agents read |
| `customers` | id, restaurant_id, name, phone, email (no public read) |
| `customer_consents` | customer_id, restaurant_id, channel (`email`/`sms`), wording, granted_at, revoked_at |
| `orders` | id, restaurant_id, customer_id, number, status, pickup_time, totals (cents), currency, payment_status, source (`web`/`chat`/`agent`), idempotency_key, status_token |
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
Subdomain routing, branded theme, home (hours, open now, map, call), menu (categories, search, dietary filters), item detail, JSON-LD, OG images, sitemap.
**Exit:** Lighthouse mobile ≥ 90; menu indexable; looks like *their* brand.

### Phase 3 — Ordering & order board (L) · MVP 1
Cart with modifiers and notes, pickup time, guest checkout, pay at pickup, server re-pricing, idempotent placement, status page, email receipt, contact opt-in, simple upsells; basic sales numbers; admin order board on Realtime with sound alert, accept with ETA / reject, ready, complete, history.
**Exit:** pilot restaurant takes real orders end-to-end for a week.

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
Online payments (Stripe Connect) · delivery · reservations · catering orders (the chat assistant takes catering *inquiries* only) · multi-location chains · loyalty/coupons · marketing campaigns · custom domains · customer SMS/phone ordering agent · WhatsApp channel · native apps.

**Not planned at all:** a POS or POS integrations.

## 8. After MVP
**Strong next candidates**
1. **SMS / missed-call and AI phone ordering** — restaurants lose orders when they can't answer during the rush. Same assistant, new front end.
2. **Online payments** via Stripe Connect + Apple Pay / Google Pay on the web.
3. **Custom domains** for restaurants that already own one.
4. **Dine-in QR ordering** — reuses the storefront.
5. **WhatsApp** for the owner copilot.

**Later:** loyalty and rewards · automated win-back campaigns · review requester · catering orders · delivery via DoorDash Drive or similar · free "restaurant grader" as a sales tool.

## 9. iOS apps (later)
Deferred until pilot data shows enough repeat customers. When we do it:
- Each restaurant's own branded app must be **submitted by the restaurant under its own Apple Developer account** (Apple Guideline 4.2.6 rejects template/app-generator apps otherwise); we build and upload through their App Store Connect API key.
- A single multi-restaurant LowGear app under our account is the alternative.
- The app must offer more than the website (push, Apple Pay, reorder, on-device chat via Apple Foundation Models) to pass review.
- Client stack decided then: Flutter or Expo/React Native both work against the same APIs; Expo can reuse the TypeScript packages.

## 10. Pilot & positioning
**Target area:** Westborough and Shrewsbury, MA — Indian, Thai and local independents.
Candidates: Mitti Chulha (Westborough), Jay Bhavani, Dean's / Dean Park Pizza (to confirm which location).

**Competition to plan around:** many local restaurants already use Toast online ordering, which is also commission-free, plus DoorDash/Uber Eats/Slice for discovery, and some have their own branded ordering app. So "no commission" alone isn't the pitch. Ours is:
- AI chat ordering on their own site (and catering inquiries, for restaurants that cater).
- Orderable by AI assistants (agent-callable ordering) — nobody local offers this.
- A fast, branded website that ranks, set up in minutes.

### Versus Owner.com
The closest national competitor: an "AI platform for restaurants" sold through demos with heavy hands-on support. Facts below were checked 2026-12-19.

- **Offers:** website, SEO, reviews and listings; online ordering, upsells, delivery, catering, AI phone ordering; branded app, email/SMS marketing, loyalty; POS and an "Owner Agent" (both new).
- **Pricing:** Flex $249/mo + 5% per order; Flat $499/mo with no restaurant fee. A 5% guest fee applies on both.

**How we win:**
1. **Price.** No big-company baggage. Target the restaurants Owner prices out (under $5k/mo online): a low flat monthly price, no order fee, no guest fee. Cheapest-model routing keeps AI cost per restaurant low.
2. **AI-agent ordering is the headline.** Owner sells "rank higher on Google"; we sell being found and ordered from inside AI assistants such as ChatGPT and Claude. Pitch it as "the new Google", with checkout as the proof.
3. **Phone-first copilot.** Owner has an assistant too, so our edge is the channel and the simplicity.
4. **Control.** Their own look, and they can export their data and customer list anytime. Their own domain comes after the MVP, so don't promise it yet.
5. **Self-serve in minutes.** Paper menu to live site with no demo call, plus a "we set it up for you" fallback.

**Risk to respect:** Owner's hand-holding is a big part of why owners like them. Self-serve has to feel effortless.

**Pilot pick:** a restaurant with weak or third-party-only online ordering is the easiest first pilot. A restaurant that already has an app (e.g. Mitti Chulha) gets a "works alongside what you have" pitch: chat assistant + catering + agent ordering, not a replacement.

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

Deferred until after the MVP: tier prices, and whether AI features sit in every tier.
Default unless changed: agent orders are verified by email confirm link.

## 12. Prerequisites
Node.js LTS + pnpm · Docker + Supabase CLI · Vercel account · Resend account · Twilio account + A2P 10DLC registration · (later) Stripe account in test mode.

## 13. Immediate next steps
1. Pick the domain placeholder and pilot restaurant.
2. Start A2P 10DLC registration and the first owner conversations.
3. Phase 0 scaffold on this branch.
4. Onboarding wizard against the seeded demo restaurant.

---

**Sources (2026-12-19):** Owner.com: owner.com, owner.com/pricing, getsauce.com/post/owner-com-pricing-fees · WhatsApp policy: respond.io/blog/whatsapp-chatbot-policy-2026 · A2P 10DLC: getterms.io/blog/what-is-a2p-10dlc
