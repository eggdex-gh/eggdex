/**
 * Retarget trust on observations that match a curated seed batch JSON.
 *
 * Usage:
 *   npx tsx scripts/retrust-batch.ts ./data/eggregators/2026-07-24-walmart.json unverified
 *   npx tsx scripts/retrust-batch.ts ./data/eggregators/2026-07-24-walmart.json unverified --apply
 *
 * Dry-run by default. Requires SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY.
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
  console.error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.')
  process.exit(1)
}

const supabase = createClient(url, key, { auth: { persistSession: false } })

type EggSize = 'S' | 'M' | 'L' | 'XL'
type EggColor = 'white' | 'brown'
type Trust = 'verified' | 'eggregator' | 'unverified'

interface SeedRow {
  chainName: string
  address?: string
  city?: string
  stateCode: string
  zip: string
  brand: string
  price: number
  count: number
  size?: EggSize
  color?: EggColor
  isOrganic?: boolean
  isCageFree?: boolean
  isFreeRange?: boolean
  isPastureRaised?: boolean
  observedAt?: string
}

const TRUSTS = new Set<Trust>(['verified', 'eggregator', 'unverified'])
const SIZES = new Set<EggSize>(['S', 'M', 'L', 'XL'])
const COLORS = new Set<EggColor>(['white', 'brown'])

function utcDay(iso: string): string {
  return new Date(iso).toISOString().slice(0, 10)
}

async function findStoreId(row: SeedRow): Promise<string | null> {
  const chainName = row.chainName.trim()
  const zip = String(row.zip).trim()
  const address = row.address?.trim() || null

  let q = supabase
    .from('store_locations')
    .select('id')
    .eq('chain_name', chainName)
    .eq('zip', zip)

  if (address == null) {
    q = q.is('address', null)
  } else {
    q = q.eq('address', address)
  }

  const { data, error } = await q.limit(1)
  if (error) {
    console.error('store lookup failed', error)
    return null
  }
  return data?.[0]?.id ?? null
}

async function findObservationIds(storeId: string, row: SeedRow): Promise<string[]> {
  const size: EggSize = row.size && SIZES.has(row.size) ? row.size : 'L'
  const color: EggColor = row.color && COLORS.has(row.color) ? row.color : 'white'
  const observedAt = row.observedAt
    ? new Date(row.observedAt).toISOString()
    : new Date().toISOString()
  const day = utcDay(observedAt)
  const dayStart = `${day}T00:00:00.000Z`
  const dayEnd = `${day}T23:59:59.999Z`

  const { data, error } = await supabase
    .from('price_observations')
    .select('id, trust')
    .eq('store_location_id', storeId)
    .eq('brand', row.brand.trim())
    .eq('count', Number(row.count))
    .eq('size', size)
    .eq('color', color)
    .eq('is_organic', row.isOrganic ?? false)
    .eq('is_cage_free', row.isCageFree ?? false)
    .eq('is_free_range', row.isFreeRange ?? false)
    .eq('is_pasture_raised', row.isPastureRaised ?? false)
    .eq('price', Number(row.price))
    .eq('source', 'seed')
    .gte('observed_at', dayStart)
    .lte('observed_at', dayEnd)

  if (error) {
    console.error('observation lookup failed', error)
    return []
  }
  return (data ?? []).map((r: { id: string }) => r.id)
}

async function fetchTrustedAvg(): Promise<{ avg: number | null; n: number }> {
  const { data } = await supabase.from('avg_unit_cost_trusted').select('*').maybeSingle()
  if (!data) return { avg: null, n: 0 }
  return { avg: Number(data.avg_unit_cost), n: Number(data.sample_count) }
}

async function main() {
  const args = process.argv.slice(2).filter((a) => a !== '--')
  const apply = args.includes('--apply')
  const positional = args.filter((a) => a !== '--apply')
  const fileArg = positional[0]
  const trustArg = positional[1] as Trust | undefined

  if (!fileArg || !trustArg || !TRUSTS.has(trustArg)) {
    console.error(
      'Usage: npx tsx scripts/retrust-batch.ts <batch.json> <verified|eggregator|unverified> [--apply]',
    )
    process.exit(1)
  }

  const parsed = JSON.parse(readFileSync(resolve(fileArg), 'utf8'))
  if (!Array.isArray(parsed)) {
    console.error('Batch file must be a JSON array of observations.')
    process.exit(1)
  }
  const rows = parsed as SeedRow[]

  console.log(
    `${apply ? 'APPLY' : 'DRY RUN'}: set trust=${trustArg} for matches from ${fileArg} (${rows.length} rows)`,
  )

  const before = await fetchTrustedAvg()
  console.log(
    `avg_unit_cost_trusted before: avg=${before.avg ?? 'n/a'} sample_count=${before.n}`,
  )

  let matched = 0
  let updated = 0
  let notFound = 0
  let already = 0
  const idsToUpdate = new Set<string>()

  for (const row of rows) {
    const storeId = await findStoreId(row)
    if (!storeId) {
      notFound++
      console.log(
        `✗ store not found: ${row.chainName} ${row.zip} ${row.address ?? '(no address)'}`,
      )
      continue
    }
    const ids = await findObservationIds(storeId, row)
    if (!ids.length) {
      notFound++
      console.log(
        `✗ observation not found: ${row.chainName} ${row.zip} ${row.brand} $${row.price}`,
      )
      continue
    }
    matched += ids.length
    for (const id of ids) idsToUpdate.add(id)
  }

  if (apply && idsToUpdate.size) {
    const idList = [...idsToUpdate]
    // Chunk updates to stay under payload limits
    const chunkSize = 100
    for (let i = 0; i < idList.length; i += chunkSize) {
      const chunk = idList.slice(i, i + chunkSize)
      const { data, error } = await supabase
        .from('price_observations')
        .update({ trust: trustArg })
        .in('id', chunk)
        .neq('trust', trustArg)
        .select('id')

      if (error) {
        console.error('update failed', error)
        process.exit(1)
      }
      updated += data?.length ?? 0
    }
    already = idsToUpdate.size - updated
  } else if (!apply) {
    // Preview how many would change
    if (idsToUpdate.size) {
      const { data } = await supabase
        .from('price_observations')
        .select('id, trust')
        .in('id', [...idsToUpdate])
      const wouldChange = (data ?? []).filter(
        (r: { trust: string }) => r.trust !== trustArg,
      ).length
      already = (data?.length ?? 0) - wouldChange
      updated = wouldChange
    }
  }

  const after = apply ? await fetchTrustedAvg() : before
  console.log(
    `Done. matched=${matched} unique_ids=${idsToUpdate.size} ${apply ? 'updated' : 'would_update'}=${updated} already=${already} not_found=${notFound}`,
  )
  console.log(
    `avg_unit_cost_trusted ${apply ? 'after' : '(unchanged)'}: avg=${after.avg ?? 'n/a'} sample_count=${after.n}`,
  )
  if (!apply) {
    console.log('Re-run with --apply to write changes.')
  }
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
