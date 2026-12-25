# LowGear

Restaurant ordering platform (branch `restaurant-mvp`). The plan is in [docs/restaurant-mvp/PLAN.md](docs/restaurant-mvp/PLAN.md) and the tickets are in [BUILD_PLAN.md](docs/restaurant-mvp/BUILD_PLAN.md).

## Run it

Needs Node 22.12+ and pnpm (`corepack enable`).

```bash
pnpm install
pnpm dev
```

- http://saffron-lane.localhost:3000 and http://maple-cafe.localhost:3000: two demo restaurants
- http://localhost:3000: platform home
- Safari may not open `*.localhost`; use http://localhost:3000/s/saffron-lane instead

With no Supabase settings the app uses built-in demo data. To use the real database (needs Docker):

```bash
pnpm db:start && pnpm db:reset
cp apps/web/.env.example apps/web/.env.local   # then fill in the URL and publishable key
```

## Check it

`pnpm lint` · `pnpm typecheck` · `pnpm test` · `pnpm e2e` · `pnpm db:test`

After a migration, run `pnpm db:types`. CI fails if the types are out of date.

## Layout

- `apps/web`: Next.js app (restaurant sites, admin, APIs)
- `packages/db`: database client, types and queries
- `packages/ordering`: published menu format, money and order status rules
- `packages/ui`: restaurant theming
- `supabase`: migrations, seed data and access tests
