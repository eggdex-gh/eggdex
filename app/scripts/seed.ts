/**
 * Seed verified egg prices into Supabase.
 *
 * Usage:
 *   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... npx tsx scripts/seed.ts [path/to/seed.json]
 *   npx tsx scripts/seed.ts ./data/eggregators/batch.json --allow-uniform-prices
 *
 * If no file is given, seeds built-in sample data as trust=verified.
 * Re-running the same batch is safe: same-day / same-price product rows are skipped.
 *
 * Lat/lng are optional when zip_centroids are seeded (`npm run seed:zips`).
 * Batches where ≥5 states share an identical product+price vector are refused
 * unless `--allow-uniform-prices` is passed (guards against national scrape data).
 */
import { createClient } from '@supabase/supabase-js'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { config } from 'dotenv'

config({ path: resolve(process.cwd(), '.env.local') })
config({ path: resolve(process.cwd(), '.env') })

const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
const key = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!url || !key) {
  console.error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (or VITE_SUPABASE_URL + service role).')
  process.exit(1)
}

const supabase = createClient(url, key, { auth: { persistSession: false } })

type EggSize = 'S' | 'M' | 'L' | 'XL'
type EggColor = 'white' | 'brown'

interface SeedRow {
  chainName: string
  address?: string
  city?: string
  stateCode: string
  zip: string
  /** Optional when zip_centroids are loaded; required if ZIP is unknown. */
  lat?: number
  lng?: number
  brand: string
  price: number
  count: number
  size?: EggSize
  color?: EggColor
  isOrganic?: boolean
  isCageFree?: boolean
  isFreeRange?: boolean
  isPastureRaised?: boolean
  purchased?: boolean
  observedAt?: string
}

interface ResolvedRow {
  chainName: string
  address: string | null
  city: string | null
  stateCode: string
  zip: string
  lat: number
  lng: number
  brand: string
  price: number
  count: number
  size: EggSize
  color: EggColor
  isOrganic: boolean
  isCageFree: boolean
  isFreeRange: boolean
  isPastureRaised: boolean
  purchased: boolean
  observedAt: string
  observedDay: string
}

const SIZES = new Set<EggSize>(['S', 'M', 'L', 'XL'])
const COLORS = new Set<EggColor>(['white', 'brown'])

const DEFAULT_SEED: SeedRow[] = [
  {
    chainName: 'Costco',
    address: '4500 5th Ave S',
    city: 'Seattle',
    stateCode: 'WA',
    zip: '98108',
    lat: 47.563,
    lng: -122.328,
    brand: 'Kirkland Signature',
    price: 7.99,
    count: 24,
    isCageFree: true,
    purchased: true,
  },
  {
    chainName: "Trader Joe's",
    address: '1429 Elliott Ave W',
    city: 'Seattle',
    stateCode: 'WA',
    zip: '98119',
    lat: 47.632,
    lng: -122.372,
    brand: "Trader Joe's",
    price: 3.49,
    count: 12,
    color: 'brown',
    isCageFree: true,
    isFreeRange: true,
    purchased: true,
  },
  {
    chainName: 'Whole Foods',
    address: '2001 University Ave',
    city: 'Austin',
    stateCode: 'TX',
    zip: '78705',
    lat: 30.284,
    lng: -97.734,
    brand: 'Vital Farms',
    price: 8.99,
    count: 12,
    color: 'brown',
    isOrganic: true,
    isCageFree: true,
    isFreeRange: true,
    isPastureRaised: true,
  },
  {
    chainName: 'Walmart',
    address: '2700 S Lamar Blvd',
    city: 'Austin',
    stateCode: 'TX',
    zip: '78704',
    lat: 30.245,
    lng: -97.789,
    brand: 'Great Value',
    price: 2.98,
    count: 18,
    purchased: true,
  },
  {
    chainName: 'Publix',
    address: '1100 S Miami Ave',
    city: 'Miami',
    stateCode: 'FL',
    zip: '33130',
    lat: 25.763,
    lng: -80.193,
    brand: 'Publix',
    price: 4.29,
    count: 18,
    isCageFree: true,
    purchased: true,
  },
  {
    chainName: 'Aldi',
    address: '2100 N Lincoln Ave',
    city: 'Chicago',
    stateCode: 'IL',
    zip: '60614',
    lat: 41.92,
    lng: -87.647,
    brand: 'Friendly Farms',
    price: 2.65,
    count: 12,
    isCageFree: true,
    purchased: true,
  },
  {
    chainName: 'Wegmans',
    address: '1500 Central Ave',
    city: 'Albany',
    stateCode: 'NY',
    zip: '12205',
    lat: 42.684,
    lng: -73.825,
    brand: "Eggland's Best",
    price: 5.99,
    count: 18,
    isCageFree: true,
    purchased: true,
  },
  {
    chainName: 'H-E-B',
    address: '1801 N Lamar Blvd',
    city: 'Austin',
    stateCode: 'TX',
    zip: '78701',
    lat: 30.28,
    lng: -97.745,
    brand: 'H-E-B',
    price: 3.48,
    count: 18,
    isCageFree: true,
    purchased: true,
  },
]

const BRANDS = [
  "Eggland's Best",
  'Vital Farms',
  "Happy Egg Co.",
  "Pete and Gerry's",
  'Simple Truth',
  '365 by Whole Foods Market',
  'Organic Valley',
  'Kirkland Signature',
  'Great Value',
  'Marketside',
  "Trader Joe's",
  'Good & Gather',
  'Friendly Farms',
  'Publix',
  'H-E-B',
  'Other',
]

const CHAINS = [
  'Aldi',
  'Costco',
  'H-E-B',
  'Harris Teeter',
  'Kroger',
  'Publix',
  "Trader Joe's",
  'Target',
  'Walmart',
  'Wegmans',
  'Whole Foods',
  'Sprouts Farmers Market',
  'Other',
]

function utcDay(iso: string): string {
  return iso.slice(0, 10)
}

function validateRaw(row: SeedRow, index: number): string | null {
  const label = `row ${index + 1}`
  const chainName = (row.chainName ?? '').trim()
  const brand = (row.brand ?? '').trim()
  const stateCode = (row.stateCode ?? '').trim().toUpperCase()
  const zip = String(row.zip ?? '').trim()
  const price = Number(row.price)
  const count = Number(row.count)

  if (!chainName || !brand) return `${label}: chainName and brand are required`
  if (!/^[A-Z]{2}$/.test(stateCode)) return `${label}: stateCode must be 2-letter (e.g. WA)`
  if (!/^\d{5}$/.test(zip)) return `${label}: zip must be 5 digits`
  if (!Number.isFinite(price) || price < 0 || price > 200) return `${label}: price must be 0–200`
  if (!Number.isInteger(count) || count < 1 || count > 120) return `${label}: count must be integer 1–120`
  if (row.size != null && !SIZES.has(row.size)) return `${label}: size must be S|M|L|XL`
  if (row.color != null && !COLORS.has(row.color)) return `${label}: color must be white|brown`
  if (row.observedAt != null && Number.isNaN(Date.parse(row.observedAt))) {
    return `${label}: observedAt must be a valid ISO date/time`
  }
  if (row.lat != null && !Number.isFinite(Number(row.lat))) return `${label}: lat must be a number`
  if (row.lng != null && !Number.isFinite(Number(row.lng))) return `${label}: lng must be a number`
  return null
}

async function resolveCoords(
  zip: string,
  lat: number | undefined,
  lng: number | undefined,
  city: string | undefined,
): Promise<{ lat: number; lng: number; city: string | null } | null> {
  const hasLat = lat != null && Number.isFinite(lat)
  const hasLng = lng != null && Number.isFinite(lng)
  if (hasLat && hasLng) {
    return { lat: lat as number, lng: lng as number, city: city?.trim() || null }
  }

  const { data: zipRow, error } = await supabase.rpc('lookup_zip', { p_zip: zip })
  if (error) {
    console.error(`lookup_zip failed for ${zip}`, error)
    return null
  }
  const hit = Array.isArray(zipRow) ? zipRow[0] : null
  if (!hit?.lat || !hit?.lng) return null

  return {
    lat: hit.lat,
    lng: hit.lng,
    city: city?.trim() || hit.city || null,
  }
}

async function upsertLookups() {
  await supabase.from('brands').upsert(
    BRANDS.map((name) => ({ name })),
    { onConflict: 'name' },
  )
  await supabase.from('store_chains').upsert(
    CHAINS.map((name) => ({ name })),
    { onConflict: 'name' },
  )
}

/** Only upsert centroids when the batch provides explicit lat/lng. */
async function upsertZipsFromCoords(rows: ResolvedRow[]) {
  const zips = new Map<string, ResolvedRow>()
  for (const r of rows) {
    if (!zips.has(r.zip)) zips.set(r.zip, r)
  }
  for (const r of zips.values()) {
    const { error } = await supabase.rpc('upsert_zip_centroid', {
      p_zip: r.zip,
      p_city: r.city,
      p_state: r.stateCode,
      p_lng: r.lng,
      p_lat: r.lat,
    })
    if (error) console.error('zip upsert failed', error)
  }
}

async function findDuplicate(storeId: string, r: ResolvedRow): Promise<boolean> {
  const dayStart = `${r.observedDay}T00:00:00.000Z`
  const dayEnd = `${r.observedDay}T23:59:59.999Z`

  const { data, error } = await supabase
    .from('price_observations')
    .select('id')
    .eq('store_location_id', storeId)
    .eq('brand', r.brand)
    .eq('count', r.count)
    .eq('size', r.size)
    .eq('color', r.color)
    .eq('is_organic', r.isOrganic)
    .eq('is_cage_free', r.isCageFree)
    .eq('is_free_range', r.isFreeRange)
    .eq('is_pasture_raised', r.isPastureRaised)
    .eq('price', r.price)
    .eq('source', 'seed')
    .gte('observed_at', dayStart)
    .lte('observed_at', dayEnd)
    .limit(1)

  if (error) {
    console.error('dedupe lookup failed', error)
    return false
  }
  return (data?.length ?? 0) > 0
}

async function seedObservations(rows: ResolvedRow[]) {
  let inserted = 0
  let skipped = 0
  let failed = 0

  for (const r of rows) {
    const { data: chain } = await supabase
      .from('store_chains')
      .select('id')
      .eq('name', r.chainName)
      .maybeSingle()

    const { data: storeId, error: storeErr } = await supabase.rpc('upsert_store_location', {
      p_chain_name: r.chainName,
      p_address: r.address,
      p_city: r.city,
      p_state: r.stateCode,
      p_zip: r.zip,
      p_lng: r.lng,
      p_lat: r.lat,
      p_chain_id: chain?.id ?? null,
    })

    if (storeErr || !storeId) {
      console.error(`✗ store upsert failed ${r.chainName} ${r.zip}`, storeErr)
      failed++
      continue
    }

    if (await findDuplicate(storeId as string, r)) {
      console.log(`↷ skip ${r.chainName} ${r.zip} ${r.brand} $${r.price} (${r.observedDay})`)
      skipped++
      continue
    }

    const unitCost = Number((r.price / r.count).toFixed(4))
    const { error: obsErr } = await supabase.from('price_observations').insert({
      store_location_id: storeId,
      brand: r.brand,
      price: r.price,
      count: r.count,
      unit_cost: unitCost,
      size: r.size,
      color: r.color,
      is_organic: r.isOrganic,
      is_cage_free: r.isCageFree,
      is_free_range: r.isFreeRange,
      is_pasture_raised: r.isPastureRaised,
      purchased: r.purchased,
      observed_at: r.observedAt,
      source: 'seed',
      trust: 'verified',
      submitter_label: 'EggDex',
    })

    if (obsErr) {
      console.error(`✗ observation insert failed ${r.chainName} ${r.zip}`, obsErr)
      failed++
    } else {
      console.log(`✓ ${r.chainName} ${r.zip} — $${unitCost}/egg`)
      inserted++
    }
  }

  return { inserted, skipped, failed }
}

async function prepareRows(
  raw: SeedRow[],
): Promise<{ resolved: ResolvedRow[]; withExplicitCoords: ResolvedRow[]; failed: number }> {
  const resolved: ResolvedRow[] = []
  const withExplicitCoords: ResolvedRow[] = []
  let failed = 0

  for (let i = 0; i < raw.length; i++) {
    const row = raw[i]
    const err = validateRaw(row, i)
    if (err) {
      console.error(`✗ ${err}`)
      failed++
      continue
    }

    const stateCode = row.stateCode.trim().toUpperCase()
    const zip = String(row.zip).trim()
    const latNum = row.lat != null ? Number(row.lat) : undefined
    const lngNum = row.lng != null ? Number(row.lng) : undefined
    const hadExplicitCoords =
      latNum != null && Number.isFinite(latNum) && lngNum != null && Number.isFinite(lngNum)

    const coords = await resolveCoords(zip, latNum, lngNum, row.city)

    if (!coords) {
      console.error(
        `✗ row ${i + 1}: no lat/lng and ZIP ${zip} not found in zip_centroids (run npm run seed:zips)`,
      )
      failed++
      continue
    }

    const observedAt = row.observedAt ? new Date(row.observedAt).toISOString() : new Date().toISOString()
    const size: EggSize = row.size && SIZES.has(row.size) ? row.size : 'L'
    const color: EggColor = row.color && COLORS.has(row.color) ? row.color : 'white'

    const resolvedRow: ResolvedRow = {
      chainName: row.chainName.trim(),
      address: row.address?.trim() || null,
      city: coords.city,
      stateCode,
      zip,
      lat: coords.lat,
      lng: coords.lng,
      brand: row.brand.trim(),
      price: Number(row.price),
      count: Number(row.count),
      size,
      color,
      isOrganic: row.isOrganic ?? false,
      isCageFree: row.isCageFree ?? false,
      isFreeRange: row.isFreeRange ?? false,
      isPastureRaised: row.isPastureRaised ?? false,
      purchased: row.purchased ?? false,
      observedAt,
      observedDay: utcDay(observedAt),
    }

    resolved.push(resolvedRow)
    if (hadExplicitCoords) withExplicitCoords.push(resolvedRow)
  }

  return { resolved, withExplicitCoords, failed }
}

async function warnUniformCrossStatePrices(rows: SeedRow[], allowUniform: boolean) {
  /** Fingerprint of the full product+price set for a state. */
  const byState = new Map<string, string>()
  const stateRows = new Map<string, SeedRow[]>()
  for (const r of rows) {
    const st = r.stateCode.trim().toUpperCase()
    const list = stateRows.get(st) ?? []
    list.push(r)
    stateRows.set(st, list)
  }
  for (const [st, list] of stateRows) {
    const fp = list
      .map(
        (r) =>
          `${r.brand.trim()}|${r.count}|${r.size ?? 'L'}|${r.color ?? 'white'}|${Number(r.price)}|${r.isOrganic ?? false}|${r.isCageFree ?? false}|${r.isFreeRange ?? false}|${r.isPastureRaised ?? false}`,
      )
      .sort()
      .join(';')
    byState.set(st, fp)
  }

  const groups = new Map<string, string[]>()
  for (const [st, fp] of byState) {
    const g = groups.get(fp) ?? []
    g.push(st)
    groups.set(fp, g)
  }

  const uniform = [...groups.values()].filter((sts) => sts.length >= 3)
  if (!uniform.length) return

  console.warn('')
  console.warn('⚠  Uniform cross-state prices detected:')
  for (const sts of uniform) {
    console.warn(
      `   ${sts.length} states share an identical product+price vector: ${sts.sort().join(', ')}`,
    )
  }
  console.warn(
    '   This usually means national/default shelf data, not local store prices.',
  )

  const maxShared = Math.max(...uniform.map((s) => s.length))
  if (maxShared >= 5 && !allowUniform) {
    console.error('')
    console.error(
      'Refusing to seed: ≥5 states share identical prices. Pass --allow-uniform-prices to override.',
    )
    process.exit(1)
  }
  if (maxShared >= 5 && allowUniform) {
    console.warn('   Continuing because --allow-uniform-prices was set.')
  }
  console.warn('')
}

async function main() {
  const argv = process.argv.slice(2)
  const allowUniform = argv.includes('--allow-uniform-prices')
  const fileArg = argv.find((a) => !a.startsWith('--'))
  let rows: SeedRow[] = DEFAULT_SEED
  if (fileArg) {
    const parsed = JSON.parse(readFileSync(resolve(fileArg), 'utf8'))
    if (!Array.isArray(parsed)) {
      console.error('Seed file must be a JSON array of observations.')
      process.exit(1)
    }
    rows = parsed as SeedRow[]
  }

  console.log(`Preparing ${rows.length} observations…`)
  await warnUniformCrossStatePrices(rows, allowUniform)
  await upsertLookups()

  const { resolved, withExplicitCoords, failed: prepareFailed } = await prepareRows(rows)
  await upsertZipsFromCoords(withExplicitCoords)

  const { inserted, skipped, failed: seedFailed } = await seedObservations(resolved)
  const failed = prepareFailed + seedFailed

  console.log(`Done. inserted=${inserted} skipped=${skipped} failed=${failed}`)
  if (failed > 0) process.exitCode = 1
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
