# LowGear

Restaurant ordering platform (branch `restaurant-mvp`). The plan is in [docs/restaurant-mvp/PLAN.md](docs/restaurant-mvp/PLAN.md) and the tickets are in [BUILD_PLAN.md](docs/restaurant-mvp/BUILD_PLAN.md).

## Run it

Needs Node 22.12+ and pnpm (`corepack enable`).

```bash
pnpm install
pnpm dev
```

- http://marigold-house.localhost:3000, http://tamarind-cove.localhost:3000 and http://night-dough.localhost:3000: the three site styles
- http://saffron-lane.localhost:3000 and http://maple-cafe.localhost:3000: restaurants that have no photos yet
- http://localhost:3000: platform home
- Safari may not open `*.localhost`; use http://localhost:3000/s/marigold-house instead

With no Supabase settings the app uses built-in demo data. To use the real database (needs Docker):

```bash
pnpm db:start && pnpm db:reset
cp apps/web/.env.example apps/web/.env.local   # then fill in the URL and publishable key
```

Then sign in at http://localhost:3000/admin. Sign-in emails aren't really sent; read them at http://localhost:54324.

## Check it

`pnpm lint` · `pnpm typecheck` · `pnpm test` · `pnpm e2e` (add `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` and `DB_URL` to include sign-up and orders; needs `psql`) · `pnpm db:test`

After a migration, run `pnpm db:types`. CI fails if the types are out of date. After changing `seed.sql`, run `pnpm demo:data` with `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` set.

## Layout

- `apps/web`: Next.js app (restaurant sites, admin, APIs)
- `packages/db`: database client, types and queries
- `packages/ordering`: published menu format, cart, opening hours, money and order status rules
- `packages/ui`: site styles and colors
- `supabase`: migrations, seed data and access tests
