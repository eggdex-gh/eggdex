# Seeding verified egg prices

EggDex does **not** scrape retailers (Walmart, Publix, etc.) and does not use unofficial grocery APIs. Core map data is curated JSON batches imported as `trust=verified`.

Human invite-code submitters are a separate path — see [EGREGATORS.md](./EGREGATORS.md).

## Prerequisites

```bash
# once per environment (or to refresh GeoNames ZIPs)
npm run seed:zips
```

Set `SUPABASE_URL` (or `VITE_SUPABASE_URL`) and `SUPABASE_SERVICE_ROLE_KEY` in `.env.local`.

## Periodic workflow

1. Copy the template:

```bash
cp data/eggregators/TEMPLATE.json data/eggregators/YYYY-MM-DD.json
```

2. Fill rows from store visits, receipts, or trusted notes.
3. Set `observedAt` to the observation day (ISO date or datetime).
4. Import:

```bash
npm run seed -- ./data/eggregators/YYYY-MM-DD.json
```

5. Re-run the same file anytime — unchanged same-day / same-price product rows are **skipped**. A new day or a price change inserts a new observation (trends keep history).

Built-in sample (no file):

```bash
npm run seed
```

## File format

A JSON **array** of observations. Required fields:

| Field | Notes |
|-------|--------|
| `chainName` | Store chain (e.g. `Costco`, `Walmart`) |
| `stateCode` | Two-letter US state (`WA`) |
| `zip` | Five-digit ZIP |
| `brand` | Carton brand |
| `price` | Pack price, 0–200 |
| `count` | Eggs in pack, integer 1–120 |

Optional:

| Field | Notes |
|-------|--------|
| `address`, `city` | Store address / city |
| `lat`, `lng` | Store coords; if omitted, resolved from `zip_centroids` |
| `size` | `S` \| `M` \| `L` \| `XL` (default `L`) |
| `color` | `white` \| `brown` (default `white`) |
| `isOrganic`, `isCageFree`, `isFreeRange`, `isPastureRaised` | booleans |
| `purchased` | shelf vs bought |
| `observedAt` | ISO date/time; default = import time |

Example (coords optional when ZIPs are seeded):

```json
[
  {
    "chainName": "Costco",
    "address": "4500 5th Ave S",
    "city": "Seattle",
    "stateCode": "WA",
    "zip": "98108",
    "brand": "Kirkland Signature",
    "price": 7.99,
    "count": 24,
    "isCageFree": true,
    "purchased": true,
    "observedAt": "2026-07-23"
  }
]
```

Files live under [`data/eggregators/`](../data/eggregators/). See `TEMPLATE.json` and dated batches like `2026-07-23.json`.

## What the importer does

- Validates rows (same bounds as the public submit endpoint).
- Upserts store locations on `(chain_name, zip, address)`.
- Inserts `source=seed`, `trust=verified`, `submitter_label=EggDex`.
- Day-level dedupe: skips if the same store + product identity + price already exists for that UTC day.
- Prints a summary: `inserted=… skipped=… failed=…`

## Do not scrape retailers

Do not add scrapers or unofficial Walmart/Publix/API clients. Prefer curated batches, invite eggregators, or licensed data if you need more volume.
