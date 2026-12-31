# Restaurant MVP — Dev Build Plan

Companion to [PLAN.md](./PLAN.md) (the what and why). This file is the **how**: milestones, tickets, acceptance checks and the order to build in.
Branch: `restaurant-mvp` · Last updated: 2026-12-31

MVP scope: **(1)** personalized website with ordering, paid at pickup first, **(2)** web chat ordering assistant, **(3)** home-screen install + order alerts, **(4)** agent-callable ordering, **(5)** owner copilot (web chat, then SMS).

---

## 0. Ground rules

- **Branches:** feature branches off `restaurant-mvp` (`feat/m1-onboarding`, …), small PRs back into it. `restaurant-mvp` merges to `main` at the end of each milestone once its checks pass.
- **Environments:** `local` (Supabase in Docker + `next dev`), `preview` (Vercel preview per PR + a Supabase branch or staging project), `prod` (later, before the first live pilot).
- **Every PR:** typecheck, lint, unit tests, RLS tests (pgTAP), Playwright smoke on the preview URL.
- **Definition of done for a ticket:** code + tests + seed data updated + a line in the milestone's checklist ticked.
- **IDs:** `M<milestone>-<n>`. Size: **S** ≤ 1 day, **M** 2–3 days, **L** ~1 week.
- **Secrets** live in Vercel / Supabase env settings and `.env.local` (git-ignored), never in the repo.

## Progress

**2026-12-25**
- Done: M0-1 to M0-5, M0-7, M1-1 to M1-6.
- Done apart from the notes: M2-1 (email link sign-in works; Google is built but off and untested until keys exist), M2-2 (logo and cover come with uploads in M2-5).
- Partly done: M1-7 (two tenants with full menus, modifiers and hours; photos wait for upload in M2-5).
- Next: M2-10 menu import, then M2-5 photo upload, then M5 alerts.
- Done 2026-12-29: hosted Supabase project `lowgear` (us-east-1, free plan) has the first six migrations; `20261230000000_order_flow` still has to be applied. They were applied through Supabase's own tool, so its history uses different version numbers from the file names. Before using `supabase db push`, line them up with `supabase migration repair`.
- Decisions made in M1:
  - Customers belong to one restaurant, so no restaurant can see where else someone orders.
  - Sold-out is live and separate from publishing; staff can flip it but can't change prices.
  - Allergens can be "not stated", which is different from "none". Never show it as allergen free.
- Done 2026-12-26: M2-3, M2-4, M2-6, M2-7, M2-8.
  - Publishing always goes through a review page that lists every change, prices first. A price that drops below 60% or rises above 160% of the old one, or becomes $0, is highlighted. If the menu changes while the owner is reading, they have to look again.
  - Prices are read digit by digit into cents. Anything unclear, such as "16,99", is refused instead of guessed.
  - Labels that can't both be true (vegan with milk) are refused. Allergens left empty stay "not stated".
  - A deleted dish stops selling at once, even before the next publish. Option edits wait for the publish.
  - A site can't open without an address, phone and hours.
  - Reordering uses up and down buttons instead of dragging: easier on a phone and with a screen reader.
  - Not built: photos on dishes (M2-5), hiding prices, copying a dish.
- Done 2026-12-26, moved ahead of the rest of M2 because Rik approved the designs: M3-1, M3-2, M3-4, M3-7, and the cart half of M4-1.
  - Three styles: Bohemian (Marigold House), Coastal (Tamarind Cove), Bold (Night Dough). Owners pick one in admin with a live preview (part of M2-6), choose colors, and write their own headline, story, shout-out and questions.
  - Text colors are worked out from the background, so any two colors an owner picks stay readable.
  - Partly done: M3-3 (search and dietary filters left).
  - The pictures in `apps/web/public/site-art/demo` are stand-ins. Real dish and owner photos come with M2-5; reviews and "Pick a time" from the designs are not built yet.
- Done 2026-12-31, paid at pickup: M4-1 to M4-5, M4-7 to M4-9, M4-18, M4-19, and M4-10 without cards.
  - All rules are in SQL (`20261230000000_order_flow.sql`), in one transaction per order. The website calls `place_order()` with the public key, so the web server needs no secret key.
  - An order is only taken while an order screen is on, can be heard and has checked in within 60 seconds. This and the 6 and 15 minute steps are worked out whenever someone looks, so there is no scheduled job that can fail.
  - The customer's browser keeps one key per order until it has an answer. Resending, reloading or a second tab can't make a second order. Every tap on the order screen names the step it starts from, so it can be resent too.
  - The screen polls every 5 seconds instead of using Realtime: fewer parts that can fail. That is about 7,000 small requests per restaurant per 10-hour day, so look at it again around ten restaurants.
  - The order screen is at `/board/{slug}` and can be added to a home screen. Kitchen tablets sign in with a 6-digit code from the email.
  - Limits against fake orders: 5 an hour per phone number, 25 unanswered per restaurant, $500 of food per order. Add a CAPTCHA if that isn't enough.
  - Left: tested in Chrome only, so try it on a real iPad (sound, staying awake, home screen) before the pilot; M4-6 receipts; search in order history; M4-11 to M4-13; the 3-minute call of M4-17.
- Added 2026-12-26: card payment (M4-14 to M4-16), missed-order alarm (M4-17), tablet check (M4-18), portion counts (M4-19).
- Needs Rik: a hosted Supabase project (with the two email templates in `supabase/templates`, the site address in the redirect allow list, and an email provider), M0-6 (connect the repo to a Vercel account), Google sign-in keys (optional), M9-7 (A2P 10DLC registration), a Stripe account with Connect, a Twilio account for alarm calls.
- `packages/ordering-tools` and `packages/copilot` get created with M6 and M9 rather than sitting empty.
- For now, work is committed straight to `restaurant-mvp`.

## 1. Order of work (critical path)

```
M0 Foundations
 └─ M1 Data model + RLS
     ├─ M2 Admin: onboarding & menu
     │   └─ M3 Public storefront ──► ★ Pitch demo (show prospects)
     │        └─ M4 Ordering + order board ──► ★ Pilot-ready (MVP 1)
     │             ├─ M5 PWA install + push (MVP 3)
     │             └─ M6 Shared tools + web chat (MVP 2)
     │                  └─ M7 Agent ordering: MCP + API (MVP 4)
     │             └─ M9 Owner copilot: web chat, then SMS (MVP 5; build before M8)
     └────────────────────────────────────────► M8 Hardening & launch checklist
```
**★ Pitch demo** comes right after M3, so you can show prospects a real branded site for *their* restaurant (seeded from their public menu) before ordering is finished.

---

## M0 — Foundations (S–M)

| ID | Task | Details | Done when |
|---|---|---|---|
| M0-1 | Monorepo | pnpm workspaces + Turborepo; `apps/web`, `packages/{db,ordering,ordering-tools,ui}`; shared `tsconfig`, ESLint, Prettier | `pnpm build` and `pnpm lint` pass from root |
| M0-2 | Next.js app | App Router, TypeScript strict, Tailwind, shadcn/ui init | Hello page renders on local and preview |
| M0-3 | Supabase local | `supabase init`, `supabase start`, migrations folder, `seed.sql` | `supabase db reset` rebuilds a clean DB |
| M0-4 | Typed DB client | `supabase gen types` → `packages/db`; server and browser clients; service-role client only in server code | Types regenerate in one script |
| M0-5 | CI | GitHub Actions: install, typecheck, lint, Vitest, pgTAP (Supabase CLI), Playwright smoke | Green on a PR |
| M0-6 | Vercel | Project linked to repo; preview deploys per PR; env vars; wildcard domain placeholder | Preview URL per PR |
| M0-7 | Tenant routing skeleton | Proxy (Next.js 16's name for middleware): `{slug}.<domain>` → `/s/[slug]`; local dev via `slug.localhost:3000`; reserved slugs (`www`, `admin`, `api`, `app`) | Two fake slugs render different text |

## M1 — Data model & tenant isolation (M)

| ID | Task | Details | Done when |
|---|---|---|---|
| M1-1 | Core schema | `restaurants`, `restaurant_members`, `branding`, `opening_hours`, `special_hours` | Migration applies cleanly |
| M1-2 | Menu schema | `menu_categories`, `menu_items`, `modifier_groups`, `modifiers` (min/max picks, price deltas), positions | Seed has a full demo menu |
| M1-3 | Snapshots | `menu_snapshots` (version, jsonb) + `publish_menu(restaurant_id)` SQL function that validates and writes one snapshot in a transaction | Publishing twice gives versions 1 and 2 |
| M1-4 | Orders schema | `customers`, `orders`, `order_items`, `order_events`, `order_intents`; `status_token` (random, unguessable); `idempotency_key` unique per restaurant | Migration applies |
| M1-5 | RLS policies | Members read/write own restaurant; public reads only published snapshot + branding + hours; customers/orders never public (status via token function only) | — |
| M1-6 | RLS tests | pgTAP: tenant A can't read/write tenant B; anon can't read drafts, customers or orders; staff role limits | All policy tests pass in CI |
| M1-7 | Seed tenants | Two demo restaurants (Indian + café) with photos, modifiers, hours | `db reset` shows both |

## M2 — Admin: onboarding & menu manager (L) · MVP 1

| ID | Task | Details | Done when |
|---|---|---|---|
| M2-1 | Staff auth | Supabase Auth: email magic link + Google; `/admin` protected; session in server components | Sign in / out works |
| M2-2 | Create-restaurant wizard | Steps: name & slug (availability check) → address, phone, timezone → hours (incl. split lunch/dinner) → logo, cover, colors → done | New restaurant + owner membership created together |
| M2-3 | Menu manager | Categories CRUD + drag reorder; items CRUD (name, description, price, photo, dietary tags, allergens, available toggle) | Edits save and persist |
| M2-4 | Modifiers | Groups (required/optional, min/max) and options with price deltas, attach to items | "Spice level: pick 1" works end-to-end |
| M2-5 | Photo upload | Supabase Storage, private drafts bucket → public on publish; client-side resize; image transforms for thumbnails | Upload, crop, replace |
| M2-6 | Live preview | Side-by-side preview of the storefront using the draft data | Changes show without publishing |
| M2-7 | Publish | Button → `publish_menu` → revalidate storefront tag; "unpublished changes" badge | Site updates within seconds |
| M2-8 | Quick controls | Sold-out toggle and "pause online ordering" (instant, no publish) | Toggle reflects on site immediately |
| M2-9 | Team | Invite a manager/staff by email; roles | Staff can see orders but not billing/settings |
| M2-10 | Menu import (**core**: build first in M2 after the wizard) | Paste menu text or upload a menu photo/PDF → LowGear model extracts categories/items/prices → suggests descriptions, asks about unclear items → review screen → save as draft | A real menu goes in in under 10 minutes |
| M2-11 | Google Business Profile step | Onboarding step with instructions and a copyable "Order online" link | Owner can add the link without help |

> M2-10 is what makes the pitch fast: you can build a prospect's demo site from their paper or online menu in minutes.

## M3 — Public storefront (M) · MVP 1

| ID | Task | Details | Done when |
|---|---|---|---|
| M3-1 | Theme | `siteTheme` (style + two colors) from branding → CSS variables; accessible contrast check | Two seeds look clearly different |
| M3-2 | Home page | Hero, open-now status (timezone-aware), hours, map link, call button, "Order now" | Server-rendered, no client JS needed to read |
| M3-3 | Menu page | Category tabs/anchors, search, dietary filters, item cards with photos | Works with JS off (browse) |
| M3-4 | Item detail | Modifiers UI with validation, notes, quantity | Required groups enforced |
| M3-5 | SEO | JSON-LD `Restaurant` + `Menu`, meta, generated OG image per restaurant, canonical, per-tenant sitemap & robots | Google Rich Results test passes |
| M3-6 | Caching | Tag-based revalidation on publish; images via Next/Image | Lighthouse mobile ≥ 90 |
| M3-7 | 404 / closed / paused states | Unknown slug, unpublished restaurant, ordering paused | Each has a friendly page |

**★ Pitch demo checkpoint:** seed a prospect's menu via M2-10, share `{slug}.<domain>`.

## M4 — Ordering & order board (L) · MVP 1

| ID | Task | Details | Done when |
|---|---|---|---|
| M4-1 | Cart | `packages/ordering`: cart model, line pricing with modifiers, persisted in local storage per restaurant | Unit tests for pricing edge cases |
| M4-2 | Pickup time | ASAP or slot within hours, prep-time buffer, closed-day handling, timezone-correct | Tests across DST and split hours |
| M4-3 | Checkout | Guest name + phone or email; notes; card payment (M4-15), or pay at pickup if the owner allows it; terms line | Order placed from mobile Safari |
| M4-4 | Server placement | Route handler: re-price from published snapshot + live availability, add meals tax, reject paused/closed/sold-out/not enough portions, idempotency key, transactional insert, order number | Duplicate submit makes one order |
| M4-5 | Customer status page | `/s/[slug]/o/[status_token]`; live status via Realtime (polling fallback) | Updates without refresh |
| M4-6 | Receipts | Resend email to customer with what was held or charged; email to restaurant as backup alert | Both arrive |
| M4-7 | Order board | `/admin/orders`: new/accepted/ready columns, sound + title flash on new order, accept with ETA, reject with reason, ready, complete | Works on a kitchen tablet |
| M4-8 | State machine | Allowed transitions enforced in SQL function; `order_events` audit with actor | Invalid transition refused |
| M4-9 | Order history | Search by number/name/date; daily totals | — |
| M4-10 | E2E tests | Playwright: browse → cart → pay with a Stripe test card → staff accepts → customer sees ready; also declined card, rejected order and missed order | Runs in CI on preview |
| M4-11 | Contact capture | Email/SMS opt-in at checkout, unticked by default; `customer_consents` (add in M1-4) stores wording and time; owner CSV export | Opt-in recorded; no opt-in means not on the list |
| M4-12 | Simple upsells | Owner picks suggested add-ons; shown once at checkout | Added item is re-priced server-side |
| M4-13 | Sales numbers | Orders, revenue, top items, split by source (`web`/`chat`/`agent`) | Matches order history totals |
| M4-14 | Connect Stripe (M) | Owner links or creates a Stripe account from admin. Direct charges; Stripe collects its own fees and carries losses; no application fee. Tables `payment_accounts`, `payments` with RLS | Card checkout switches on only when Stripe says the account can take charges |
| M4-15 | Card checkout (M) | Stripe's own payment form incl. Apple Pay / Google Pay. New order status `awaiting_payment`, hidden from the board. Card is held, not charged. Only the verified webhook moves the order to `pending`. Unpaid checkouts expire after 10 minutes | Closing the tab mid-payment never leaves a paid order the kitchen can't see |
| M4-16 | Charge, release, refund (M) | Charge on accept; release the hold on reject, cancel or timeout; full and partial refunds (owner/manager). Safe to retry. A daily check compares our records with Stripe | Rejected order shows no charge; double-tapping Accept charges once |
| M4-17 | Missed-order alarm (M) | Steps at 3, 6 and 15 minutes (PLAN.md §2.8), run by a scheduled server job, not by the board. `alert_contacts` with a verified phone and recorded consent; Twilio voice first, SMS once 10DLC clears; every step logged in `order_alerts`; test-call button in admin | With the board closed, the owner's phone rings within 4 minutes |
| M4-18 | Tablet check (S) | Board check-in every 30 s to `board_sessions`; no check-in for 2 min in opening hours → pause with a reason + alert; auto-resume; screen wake lock; big "You're offline" banner on the board | Turning off the tablet's Wi-Fi pauses ordering; turning it on resumes |
| M4-19 | Portion counts (M) | `online_remaining` and optional daily reset. One atomic update at placement, so two people can't buy the last one; returned on expiry, reject or cancel. "Only 3 left" on the site; staff can edit counts | 20 simultaneous orders for 5 portions give exactly 5 orders |

Build order inside M4 (changed 2026-12-30): everything with pay at pickup first, card payment (M4-14 to M4-16) last. **No live orders before M4-17 and M4-18 pass.**

**★ Pilot-ready checkpoint (MVP 1):** a restaurant runs real, paid pickup orders for a week with none missed.

## M5 — Home-screen install + alerts (M) · MVP 3

| ID | Task | Details | Done when |
|---|---|---|---|
| M5-1 | Per-tenant manifest | Dynamic `manifest.webmanifest` route: name, icons generated from logo, theme color, `start_url` = their site | Installs with their icon |
| M5-2 | Service worker | Cache app shell + last published menu for offline browsing; never cache order APIs | Menu opens offline |
| M5-3 | Install prompt | Android/desktop: native prompt after first order; iPhone: "Add to Home Screen" how-to sheet (web push only works once installed) | Shown at the right moment, dismissible |
| M5-4 | Web Push | VAPID keys; `push_subscriptions`; subscribe after order; server sends on accepted/ready | "Ready for pickup" arrives on an installed iPhone |
| M5-5 | Staff alerts | Push to staff devices on new order (backup to the board sound) | Arrives with the board closed |
| M5-6 | Unsubscribe & cleanup | Expired endpoints removed; per-customer opt-out | — |

## M6 — Shared tools + web chat assistant (L) · MVP 2

| ID | Task | Details | Done when |
|---|---|---|---|
| M6-1 | Tool layer | `packages/ordering-tools`: `search_menu`, `get_item`, `check_hours`, `quote_cart`, `add_to_cart`, `remove_from_cart`, `create_order_intent`, `get_order_status`; Zod schemas; read only from the published snapshot | Unit-tested, no UI |
| M6-2 | Menu search | Postgres full-text + `pg_trgm` over items, tags, descriptions; synonyms list (e.g. "paneer", "vegetarian", "no onion garlic") | Common questions answered without a model |
| M6-3 | Router | Rule-based first (FAQ: hours, location, veg options), then LowGear gateway with cheapest model; escalate only on low confidence | Logged engine per message |
| M6-4 | Context pack | Built at publish: menu summary, allergens, hours, policies, upsell rules; versioned with the snapshot | Chat uses the right version |
| M6-5 | Chat UI | Vercel AI SDK streaming; floating button on storefront; proposed cart changes shown as cards the customer accepts | Cart only changes on a tap |
| M6-6 | Safety rules | Allergen/ingredient answers only from data, else "please ask staff"; no prices invented; refuses off-topic | Eval set passes |
| M6-7 | Eval set | 50+ real-style utterances per seed menu (orders, edits, ambiguity, allergies, Hinglish/misspellings) with expected carts | ≥ 90% correct carts on cheapest tier |
| M6-8 | Cost logging | `assistant_logs`: engine, model, tokens, cost, latency, outcome; admin view of chat usage | Matches LowGear dashboard |
| M6-9 | Catering mode | Collects date, headcount, veg/non-veg split, dishes → creates an inquiry for the restaurant (no order) | Restaurant gets a structured inquiry |

> M6-9 is the Mitti Chulha / Mayuri pitch: catering inquiries handled by the assistant.

## M7 — Agent-callable ordering (M) · MVP 4

| ID | Task | Details | Done when |
|---|---|---|---|
| M7-1 | MCP endpoint | `/s/[slug]/mcp` (Streamable HTTP) exposing the M6-1 read tools + `quote_cart`, `create_order_intent`, `get_order_status` | Connects from an MCP client and lists tools |
| M7-2 | OpenAPI | Same tools as REST under `/s/[slug]/api/v1`, generated spec | Spec validates |
| M7-3 | Discovery | `/.well-known/` agent discovery file + `llms.txt` per restaurant; links from JSON-LD | Agents find the endpoint from the site |
| M7-4 | Order intents | Intent → confirm link by email (free, default) or SMS code (later); expires; becomes an order only after the customer confirms and pays | Unconfirmed intent never reaches the kitchen |
| M7-5 | Abuse controls | Rate limits per agent/IP/phone, per-restaurant kill switch, `agent_requests` log | Limits enforced in tests |
| M7-6 | Bazaar alignment | Map tool schemas to Bazaar Protocol / RetailAgentOS objects; document in `docs/` | Mapping doc reviewed |
| M7-7 | Agent E2E | Script an external agent (e.g. Claude with MCP) ordering from the pilot menu | Order appears after confirmation |

## M9 — Owner copilot (M–L) · MVP 5

Depends on M2, M4 and M6-1 patterns. Build before M8. Start M9-7 registration during M0: it has a waiting period.

| ID | Task | Details | Done when |
|---|---|---|---|
| M9-1 | Copilot engine | `packages/copilot`: channel-agnostic message in/out, LowGear routing, `copilot_*` tables with RLS | Same test script passes through a fake channel |
| M9-2 | Admin tools | `set_availability`, `set_portions`, `update_price`, `add_item`, `update_hours`, `pause_ordering`, `get_sales_summary`; reuse admin logic and role checks | Staff role can't change prices |
| M9-3 | Preview & confirm | Every write is a proposed action; applied only on an explicit yes; preview link for visual changes; expires | Nothing changes without a confirm |
| M9-4 | Web chat channel | Chat panel in `/admin` | Sold-out, portion count, price change and new special all work |
| M9-5 | Photo & voice | Specials-board photo → items (reuse M2-10); voice note → transcript | Both end in a confirm step |
| M9-6 | Proactive messages | New-order alert, end-of-day summary, sold-out demand nudge, weekly AI-orders line; opt-out per type | Sent at the restaurant's local time |
| M9-7 | SMS channel | Twilio adapter; A2P 10DLC brand + campaign; phone verification; STOP/HELP handling | Pilot owner marks an item sold out by text |
| M9-8 | Eval set | 40+ owner messages (typos, Hinglish, ambiguous items, bulk edits) with expected actions | No wrong action is applied without a confirm |

## M8 — Hardening & launch checklist (M)

| ID | Task |
|---|---|
| M8-1 | Production Supabase project, backups, PITR; Vercel prod domain + wildcard SSL |
| M8-2 | Error tracking (e.g. Sentry) + uptime check on order placement |
| M8-3 | Privacy policy, terms, cookie-free analytics |
| M8-4 | Accessibility pass (keyboard, contrast, screen reader on menu and checkout) |
| M8-5 | Load test order placement at dinner-rush levels |
| M8-6 | Restaurant onboarding guide + short video |
| M8-7 | Billing (Stripe) — before restaurant #2 (see PLAN.md §2.6) |
| M8-8 | Stripe live mode: live webhooks, one real order charged and one refunded with a real card |
| M8-9 | Safety-net drill at the pilot restaurant: missed order, tablet offline, last portion |

---

## 2. Testing strategy

| Layer | Tool | Covers |
|---|---|---|
| Database | pgTAP | RLS isolation, publish function, order state machine, portion counts under simultaneous orders |
| Logic | Vitest | Cart pricing, modifiers, pickup slots/timezones, tool schemas |
| Assistant | Eval script (CI, nightly) | Cart accuracy, refusals, cost per conversation |
| End-to-end | Playwright | Onboard → publish → order → board → status; agent intent confirm |
| Payments | Stripe test mode + webhook replay | Declines, late or repeated webhooks, hold released, refunds |
| Performance | Lighthouse CI | Storefront mobile ≥ 90 |

## 3. Risks to watch

| Risk | Mitigation |
|---|---|
| Restaurant misses orders (tablet asleep, no sound) | Alarm by phone call at 3 min, pause at 6, cancel and release the card at 15 (M4-17); tablet check (M4-18); staff push; backup email |
| Fake / no-show orders | Card payment is the default; pay at pickup is opt-in; phone/email required; agent orders need confirmation; easy block list |
| Customer charged but no order, or the reverse | Hold first, charge on accept; webhook decides, not the browser; daily check against Stripe (M4-16) |
| Portion count wrong because of walk-in sales | Count is an online set-aside, explained in those words; one tap to change it |
| Restaurant can't pass Stripe's checks | Pay at pickup still works; start Stripe setup during onboarding |
| Wrong allergen answer from chat | Answers only from structured data; otherwise defer to staff; eval set |
| iPhone users never install the PWA | Email receipt + status link still work; push is a bonus, not required |
| Menu entry effort kills onboarding | M2-10 menu import from photo/PDF/text |
| Copilot makes a wrong change | Preview and explicit confirm on every write; roles by verified identity; audit in `copilot_actions` |
| 10DLC registration delays SMS | Register during M0; pilot starts on web chat |
| Model costs on web chat | Model-free answers first; cheapest model via LowGear; per-plan allowance |

## 4. First week on the branch

1. M0-1 → M0-7 (scaffold, CI, preview deploys, tenant routing).
2. M1-1 → M1-3 (schema + publish function) with M1-6 tests started.
3. Seed the two demo restaurants (M1-7).
4. Submit A2P 10DLC registration (M9-7).
