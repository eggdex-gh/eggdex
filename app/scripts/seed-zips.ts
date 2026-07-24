/**
 * Seed all US ZIP centroids from GeoNames into zip_centroids.
 *
 *   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... npx tsx scripts/seed-zips.ts
 *
 * Downloads https://download.geonames.org/export/zip/US.zip on first run
 * (cached under scripts/.cache/US.txt). Re-run anytime to refresh.
 */
import { createClient } from '@supabase/supabase-js'
import { execFileSync } from 'node:child_process'
import { createWriteStream, existsSync, mkdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { fileURLToPath } from 'node:url'
import { config } from 'dotenv'

config({ path: '.env.local' })
config()

const __dirname = dirname(fileURLToPath(import.meta.url))
const CACHE_DIR = join(__dirname, '.cache')
const CACHE_FILE = join(CACHE_DIR, 'US.txt')
const GEONAMES_URL = 'https://download.geonames.org/export/zip/US.zip'
const BATCH = 500

type ZipRow = { zip: string; city: string; state: string; lat: number; lng: number }

const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
const key = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!url || !key) {
  console.error('Need SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY')
  process.exit(1)
}

const supabase = createClient(url, key, { auth: { persistSession: false } })

async function ensureUsTxt(): Promise<string> {
  if (existsSync(CACHE_FILE)) {
    console.log(`Using cached ${CACHE_FILE}`)
    return CACHE_FILE
  }
  mkdirSync(CACHE_DIR, { recursive: true })
  console.log(`Downloading ${GEONAMES_URL}…`)
  const res = await fetch(GEONAMES_URL)
  if (!res.ok || !res.body) {
    throw new Error(`Download failed: ${res.status}`)
  }

  const zipPath = join(CACHE_DIR, 'US.zip')
  const buf = Buffer.from(await res.arrayBuffer())
  await pipeline(Readable.from(buf), createWriteStream(zipPath))

  execFileSync('unzip', ['-o', zipPath, 'US.txt', '-d', CACHE_DIR], { stdio: 'inherit' })
  if (!existsSync(CACHE_FILE)) {
    throw new Error('US.txt missing after unzip')
  }
  return CACHE_FILE
}

function parseGeonames(text: string): ZipRow[] {
  const byZip = new Map<string, ZipRow>()
  for (const line of text.split('\n')) {
    if (!line.trim()) continue
    const cols = line.split('\t')
    // country, postal, place, admin1name, admin1code, ..., lat, lng, accuracy
    const zip = (cols[1] || '').trim()
    if (!/^\d{5}$/.test(zip)) continue
    const city = (cols[2] || '').trim()
    const state = (cols[4] || '').trim().toUpperCase()
    if (!/^[A-Z]{2}$/.test(state)) continue
    const lat = parseFloat(cols[9] || '')
    const lng = parseFloat(cols[10] || '')
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue
    if (!byZip.has(zip)) {
      byZip.set(zip, { zip, city, state, lat, lng })
    }
  }
  return [...byZip.values()]
}

async function main() {
  const path = await ensureUsTxt()
  const rows = parseGeonames(readFileSync(path, 'utf8'))
  console.log(`Parsed ${rows.length} unique US ZIPs`)

  let upserted = 0
  for (let i = 0; i < rows.length; i += BATCH) {
    const chunk = rows.slice(i, i + BATCH)
    const { data, error } = await supabase.rpc('bulk_upsert_zip_centroids', {
      rows: chunk,
    })
    if (error) {
      console.error(`Batch at ${i} failed:`, error.message)
      process.exit(1)
    }
    upserted += typeof data === 'number' ? data : chunk.length
    if (i % 5000 === 0 || i + BATCH >= rows.length) {
      console.log(`… ${Math.min(i + BATCH, rows.length)} / ${rows.length}`)
    }
  }

  console.log(`Done. Upserted ~${upserted} rows into zip_centroids.`)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
