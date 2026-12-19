# Restaurant MVP build plan

Branch `restaurant-mvp` · Planning · December 19, 2026

## What we ship

A restaurant owner signs up in a Flutter web portal, adds their profile, hours, branding and menu, previews the result, and publishes a restaurant website. Customers browse the site and place pickup orders on the web or in a branded Flutter iOS app. Staff manage orders from both channels in one web queue. Menu and hour changes reach both storefronts through the same backend. The iOS app can later be generated from the same restaurant configuration.

For the pilot, plan for one location per restaurant, guest checkout, ASAP pickup and payment at pickup. Support menu categories, items, prices, photos, availability and simple modifier groups. Use one pilot restaurant and seed a second tenant to verify isolation. Defer scheduled pickup, delivery, online payments, POS integrations, custom domains, self-service app generation and chat until the core flow works.

## Architecture

| Surface | Implementation |
|---|---|
| Restaurant admin | Flutter web for guided setup, editing, preview, publishing and the staff order queue. Use Supabase Auth for staff sign-in and a restaurant membership table for access. |
| Public restaurant website | Server-rendered HTML for menu, hours, address and branding at a stable path such as `/r/spice-house`. Include page metadata and canonical URLs. An Order button opens Flutter web for order customization, cart, checkout and status. |
| iOS storefront | The same Flutter customer app targets web and iOS. A branded iOS build selects one restaurant and sets the app name, icon and bundle ID. The app fetches published content at runtime, so a menu edit needs no new build. |
| Backend | Supabase Postgres, Auth and Storage. Use database migrations and verified row-level security for tenant data, transactional server commands for placing and updating orders, and polling initially for queue and customer status. Add Realtime if pilot feedback calls for it. |
| Repo | Use a Dart Pub workspace with `apps/admin`, `apps/storefront` and a shared Dart package for catalog and order contracts. Keep the small public renderer with the web backend and schema, policies and seeds in `supabase/`. |

Flutter recommends serving indexable, document-style content as HTML. Make the public menu visible in the initial HTML response so visitors can read it before opening the Flutter ordering flow. Start with path-based URLs on one host so every restaurant can publish without provisioning DNS. [Flutter web FAQ](https://docs.flutter.dev/platform-integration/web/faq#search-engine-optimization-seo)

Staff access is derived from authenticated restaurant membership. Apply row-level security and explicit grants to exposed tables, keep draft photos private, and serve public data from a published restaurant projection. A restaurant slug or ID determines which storefront to load. Private access is checked independently. [Supabase RLS guidance](https://supabase.com/docs/guides/database/postgres/row-level-security) · [Dart Pub workspaces](https://dart.dev/tools/pub/workspaces)

## Catalog and order contracts

| Area | First implementation |
|---|---|
| Setup and publishing | Store the profile, timezone, hours, branding, categories, items and modifiers as working data. Create the restaurant and owner membership together. Publish a validated snapshot in a single transaction so the website and iOS app read a consistent version. Keep a separate sold-out and pause-ordering control that staff can change immediately. |
| Checkout | Accept item IDs, modifier IDs, quantities and guest contact details. Re-read the published menu and live availability, verify order intake and hours server-side, validate modifiers, and return an updated quote for confirmation if prices changed. Store authoritative amounts in integer minor units with the currency, and snapshot ordered names, quantities and prices. Confirm how the pilot displays and collects applicable taxes before live ordering. |
| Submission | Place the confirmed order transactionally with an idempotency key so a network retry does not create a duplicate ticket. Give the customer an order number plus an unguessable private status link. Keep contact details out of the public catalog and status response. |
| Order management | Use `pending → accepted → ready → completed`, with rejection from pending and cancellation from accepted or ready. Staff supply a pickup estimate at acceptance. Enforce allowed transitions server-side and capture each change, actor and timestamp. Both channels use the same order and status APIs. |

## Pricing and billing

Restaurants pay LowGear a subscription and LowGear takes no commission on orders. That is a selling point against marketplace apps that charge per order. Keep the two money flows separate: restaurants pay LowGear through Stripe Billing, and customers later pay restaurants directly through Stripe Connect with no application fee. Pay at pickup stays the pilot default.

| Area | First implementation |
|---|---|
| Plans | Store plans with a Stripe price ID, billing interval and a feature map. A possible tier shape: a website, menu and pickup ordering tier; a tier that adds the branded iOS app and order notifications; and a tier that adds the ordering assistant with a monthly message allowance sized to cover hosted-model costs. Prices, trial length and any annual discount are still open. |
| Subscription state | One subscription per restaurant, holding the Stripe customer and subscription IDs, status (`trialing`, `active`, `past_due`, `canceled`), trial end and current period end. A verified Stripe webhook is the only writer. Read feature access from the plan server-side, not from the client. |
| Owner flow | Start a trial at sign-up without a card so onboarding is not blocked. Use Stripe Checkout to subscribe and the Stripe Customer Portal for card changes, plan changes and cancellation. |
| Lapsed payment | After a grace period, pause ordering and show that state on the public page rather than taking the site down. Keep the restaurant's data so reactivation restores everything. |

The pilot restaurant can run without billing. Add billing before onboarding a second paying restaurant.

## Build sequence

1. **Prove publish on web and iOS.** Set up the two Flutter targets, local Supabase, the Dart workspace and CI for analysis, tests and database policy checks. Build the smallest vertical slice: an owner signs in, creates a restaurant, enters hours and one menu item, then publishes. Open the public HTML page, Flutter web ordering screen and iOS simulator against the same published data. Verify that a draft edit stays private until republished and another tenant cannot read or edit it.
2. **Complete pickup ordering.** Add the cart, modifiers, guest checkout and the staff queue. Place an order from mobile Safari and iOS and work both through to completion on the same queue. Exercise duplicate submissions, closed and paused ordering, sold-out items, stale prices, simultaneous staff actions and access to another restaurant's orders.
3. **Run a live web pilot and a branded iOS TestFlight pilot.** Finish the owner setup and preview, add iOS order-status notifications and use the pilot's real menu. Have the restaurant publish without developer help, then run a live ordering week. Review how many orders reached completion, how staff handled rush periods and where customers abandoned checkout. For iOS, test the branded build on a physical iPhone and have the restaurant review it in its own App Store Connect account.
4. **Package iOS generation after the pilot.** Make restaurant selection, app name, icons, bundle ID and store assets repeatable from a config file. Automate reproducible build steps after one restaurant completes the submission process. An admin request can generate a build and track its status. The restaurant owns its App Store Connect workflow and submits directly for review. Apple also lists a shared multi-restaurant app as an option if individual apps are a poor fit. [Apple App Review Guidelines, minimum functionality](https://developer.apple.com/app-store/review/guidelines/#minimum-functionality)
5. **Add an ordering assistant.** Start with searchable menu and modifier data. Evaluate a small model on real utterances and pick the least expensive option that reliably matches items, handles ambiguity and builds a valid cart. On supported iPhones, check Apple Foundation Models availability at runtime and evaluate on-device guided output. Web and unsupported iPhones can use a small hosted model, with ordinary ordering always available. Let the assistant look up the published catalog and propose cart changes for review. The customer confirms checkout through the same order flow. Keep factual answers tied to the restaurant's data, including ingredient and allergen information, and ask for clarification when the menu cannot support an answer. [Apple Foundation Models documentation](https://developer.apple.com/documentation/foundationmodels/detecting-available-apple-foundation-models)

## Pilot decisions

Pick a restaurant and confirm its real menu, hours, pickup counter workflow and appetite for an iOS listing. Choose a pilot host before public launch. Use a local seed and a placeholder host for the first build while those details are being settled.
