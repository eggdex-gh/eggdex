# EggDex

Track egg prices across the USA. Map-first, auth-light, unit-cost obsessed.

## Stack

- **Vite + React 19 + TypeScript + Tailwind**
- **Supabase** (Postgres + PostGIS + Edge Functions)
- **MapLibre GL** (Carto Positron basemap)
- **Recharts** (Trends)

## Quick start (demo mode)

Works without Supabase — uses built-in demo observations.

```bash
cd tasks/eggdex/app
npm install
npm run dev
```

## Connect Supabase

1. Create a free Supabase project.
2. Enable extensions if prompted (migration creates `postgis` + `pgcrypto`).
3. Run the SQL in [`supabase/migrations/001_initial_schema.sql`](supabase/migrations/001_initial_schema.sql) in the SQL editor.
4. Deploy the Edge Function:

```bash
supabase functions deploy submit-price
```

5. Copy env:

```bash
cp .env.example .env.local
# fill VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY
```

6. Seed US ZIP centroids (required for submit + map ZIP search), then verified prices:

```bash
npm run seed:zips
npm run seed
# or curated batch:
npm run seed -- ./data/eggregators/2026-07-23.json
```

See [`docs/SEEDING.md`](docs/SEEDING.md) for the Eggregator JSON format and periodic reimport workflow.

7. Mint an eggregator code:

```bash
npm run invite -- create --label "Alice" --max-uses 50
```

## Scripts

| Command | Purpose |
|---------|---------|
| `npm run dev` | Local Vite app |
| `npm run build` | Production build |
| `npm run seed:zips` | Load all US ZIP centroids from GeoNames into `zip_centroids` |
| `npm run seed` | Insert verified observations from built-in sample or a JSON batch (service role; day-level dedupe) |
| `npm run invite` | Create / list / deactivate invite codes |

ZIP resolution uses the seeded `zip_centroids` table only (no third-party geocode APIs at submit time). Re-run `seed:zips` to refresh from GeoNames.

Curated price batches live in [`data/eggregators/`](data/eggregators/). Do not scrape retailers — see [`docs/SEEDING.md`](docs/SEEDING.md).

## Trust model

| Trust | Who | Used in debt clock / default map |
|-------|-----|----------------------------------|
| `verified` | Your seed scripts | Yes |
| `eggregator` | Submitters with invite code | Yes |
| `unverified` | Anonymous public submits | Only when “Unverified” filter is on |

No user accounts required to browse or submit.

## Deploy

- Frontend: static build to Vercel/Netlify (`npm run build` → `dist/`)
- Backend: Supabase (DB + `submit-price` function)

See [`docs/SEEDING.md`](docs/SEEDING.md) for verified batch imports and [`docs/EGREGATORS.md`](docs/EGREGATORS.md) for the invite workflow.
