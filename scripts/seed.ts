/**
 * Seed verified egg prices into Supabase.
 *
 * Usage:
 *   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... npx tsx scripts/seed.ts [path/to/seed.json]
 *
 * If no file is given, seeds built-in sample data as trust=verified.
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

interface SeedRow {
  chainName: string
  address?: string
  city?: string
  stateCode: string
  zip: string
  lat: number
  lng: number
  brand: string
  price: number
  count: number
  size?: 'S' | 'M' | 'L' | 'XL'
  color?: 'white' | 'brown'
  isOrganic?: boolean
  isCageFree?: boolean
  isFreeRange?: boolean
  isPastureRaised?: boolean
  purchased?: boolean
  observedAt?: string
}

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

async function upsertZips(rows: SeedRow[]) {
  const zips = new Map<string, SeedRow>()
  for (const r of rows) zips.set(r.zip, r)
  for (const r of zips.values()) {
    const { error } = await supabase.rpc('upsert_zip_centroid', {
      p_zip: r.zip,
      p_city: r.city ?? null,
      p_state: r.stateCode,
      p_lng: r.lng,
      p_lat: r.lat,
    })
    if (error) console.error('zip upsert failed', error)
  }
}

async function seedObservations(rows: SeedRow[]) {
  for (const r of rows) {
    const { data: chain } = await supabase
      .from('store_chains')
      .select('id')
      .eq('name', r.chainName)
      .maybeSingle()

    const { data: storeId, error: storeErr } = await supabase.rpc('upsert_store_location', {
      p_chain_name: r.chainName,
      p_address: r.address ?? null,
      p_city: r.city ?? null,
      p_state: r.stateCode,
      p_zip: r.zip,
      p_lng: r.lng,
      p_lat: r.lat,
      p_chain_id: chain?.id ?? null,
    })

    if (storeErr || !storeId) {
      console.error('store upsert failed', storeErr)
      continue
    }

    const unitCost = Number((r.price / r.count).toFixed(4))
    const { error: obsErr } = await supabase.from('price_observations').insert({
      store_location_id: storeId,
      brand: r.brand,
      price: r.price,
      count: r.count,
      unit_cost: unitCost,
      size: r.size ?? 'L',
      color: r.color ?? 'white',
      is_organic: r.isOrganic ?? false,
      is_cage_free: r.isCageFree ?? false,
      is_free_range: r.isFreeRange ?? false,
      is_pasture_raised: r.isPastureRaised ?? false,
      purchased: r.purchased ?? false,
      observed_at: r.observedAt ?? new Date().toISOString(),
      source: 'seed',
      trust: 'verified',
      submitter_label: 'EggDex',
    })

    if (obsErr) console.error('observation insert failed', obsErr)
    else console.log(`✓ ${r.chainName} ${r.zip} — $${unitCost}/egg`)
  }
}

async function main() {
  const fileArg = process.argv[2]
  let rows = DEFAULT_SEED
  if (fileArg) {
    rows = JSON.parse(readFileSync(resolve(fileArg), 'utf8')) as SeedRow[]
  }

  console.log(`Seeding ${rows.length} observations…`)
  await upsertLookups()
  await upsertZips(rows)
  await seedObservations(rows)
  console.log('Done.')
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
