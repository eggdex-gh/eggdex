/**
 * Supabase Edge Function: submit-price
 * Validates payload, optional invite code → eggregator trust, rate limits, inserts observation.
 *
 * Deploy: supabase functions deploy submit-price
 */
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1'

/**
 * Comma-separated origin allowlist. Unset falls back to `*` so an existing
 * deployment keeps working; set it in production to stop third-party pages
 * driving submissions from a visitor's browser.
 */
const allowedOrigins = (Deno.env.get('ALLOWED_ORIGINS') ?? '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean)

/** Reject bodies far larger than a legitimate submission before parsing them. */
const MAX_BODY_BYTES = 4096

/** Per-field caps so a single request cannot store megabytes of free text. */
const LIMITS = {
  chainName: 120,
  brand: 120,
  city: 100,
  address: 200,
  submitterLabel: 64,
  inviteCode: 64,
} as const

/** Bucket caps. The ZIP bucket alone let one IP rotate ZIPs for unlimited writes. */
const RATE_LIMITS = {
  windowSeconds: 60 * 60,
  perIpPerZip: 10,
  perIp: 30,
} as const

function corsHeaders(origin: string | null): Record<string, string> {
  const headers: Record<string, string> = {
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  }
  if (allowedOrigins.length === 0) {
    headers['Access-Control-Allow-Origin'] = '*'
  } else if (origin && allowedOrigins.includes(origin)) {
    headers['Access-Control-Allow-Origin'] = origin
  }
  return headers
}

function originAllowed(origin: string | null): boolean {
  if (allowedOrigins.length === 0) return true
  // Non-browser callers send no Origin; CORS cannot police those anyway.
  if (!origin) return true
  return allowedOrigins.includes(origin)
}

interface Payload {
  chainName: string
  address?: string
  city?: string
  stateCode: string
  zip: string
  brand: string
  price: number
  count: number
  size?: string
  color?: string
  isOrganic?: boolean
  isCageFree?: boolean
  isFreeRange?: boolean
  isPastureRaised?: boolean
  purchased?: boolean
  submitterLabel?: string
  inviteCode?: string
  lat?: number
  lng?: number
}

async function sha256(text: string): Promise<string> {
  const data = new TextEncoder().encode(text.trim().toUpperCase())
  const hash = await crypto.subtle.digest('SHA-256', data)
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/** Cap free-text fields that have no format requirement. */
function clean(value: unknown, max: number): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : ''
}

/**
 * Trim only. Fields with a strict format (zip, stateCode) must be validated at
 * full length -- truncating first would turn 'washington' into a valid 'WA'
 * and '981080000' into a valid '98108'.
 */
function trimmed(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

Deno.serve(async (req) => {
  const origin = req.headers.get('origin')
  const cors = corsHeaders(origin)

  const json = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...cors, 'Content-Type': 'application/json' },
    })

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: cors })
  }

  if (req.method !== 'POST') {
    return json(405, { error: 'Method not allowed' })
  }

  if (!originAllowed(origin)) {
    return json(403, { error: 'Origin not allowed' })
  }

  const declaredLength = Number(req.headers.get('content-length') ?? '0')
  if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
    return json(413, { error: 'Payload too large' })
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  const supabase = createClient(supabaseUrl, serviceKey)

  const raw = await req.text()
  if (raw.length > MAX_BODY_BYTES) {
    return json(413, { error: 'Payload too large' })
  }

  let body: Payload
  try {
    body = JSON.parse(raw)
  } catch {
    return json(400, { error: 'Invalid JSON' })
  }
  if (typeof body !== 'object' || body === null) {
    return json(400, { error: 'Invalid JSON' })
  }

  const chainName = clean(body.chainName, LIMITS.chainName)
  const brand = clean(body.brand, LIMITS.brand)
  const city = clean(body.city, LIMITS.city)
  const address = clean(body.address, LIMITS.address)
  const submitterLabel = clean(body.submitterLabel, LIMITS.submitterLabel)
  const inviteCode = clean(body.inviteCode, LIMITS.inviteCode)
  const stateCode = trimmed(body.stateCode).toUpperCase()
  const zip = trimmed(body.zip)
  const price = Number(body.price)
  const count = Number(body.count)

  if (!chainName || !brand || !/^[A-Z]{2}$/.test(stateCode) || !/^\d{5}$/.test(zip)) {
    return json(400, { error: 'Missing or invalid store / location fields' })
  }
  if (!Number.isFinite(price) || price < 0 || price > 200) {
    return json(400, { error: 'Invalid price' })
  }
  if (!Number.isInteger(count) || count < 1 || count > 120) {
    return json(400, { error: 'Invalid count' })
  }

  // Rate limit via an atomic upsert RPC. The previous read-then-write let
  // concurrent requests all observe the same hit_count and race past the cap.
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown'

  const buckets: Array<{ key: string; max: number }> = [
    { key: `ip:${ip}`, max: RATE_LIMITS.perIp },
    { key: `ip:${ip}|zip:${zip}`, max: RATE_LIMITS.perIpPerZip },
  ]

  for (const bucket of buckets) {
    const { data: allowed, error } = await supabase.rpc('bump_rate_limit', {
      p_bucket: bucket.key,
      p_window_seconds: RATE_LIMITS.windowSeconds,
      p_max_hits: bucket.max,
    })

    if (error) {
      // Fail closed: without a working limiter this endpoint is an open write.
      console.error('rate limit check failed', error)
      return json(503, { error: 'Submissions are temporarily unavailable. Try again shortly.' })
    }
    if (allowed !== true) {
      return json(429, { error: 'Too many submissions from this location. Try again later.' })
    }
  }

  let trust: 'unverified' | 'eggregator' = 'unverified'
  let inviteId: string | null = null

  if (inviteCode) {
    const codeHash = await sha256(inviteCode)
    const { data: invite } = await supabase
      .from('invite_codes')
      .select('id, uses_count, max_uses')
      .eq('code_hash', codeHash)
      .eq('active', true)
      .maybeSingle()

    if (!invite) {
      return json(403, { error: 'Invalid eggregator code' })
    }
    if (invite.max_uses != null && invite.uses_count >= invite.max_uses) {
      return json(403, { error: 'Eggregator code has reached its use limit' })
    }
    trust = 'eggregator'
    inviteId = invite.id
  }

  // Resolve coordinates: client payload → zip_centroids (GeoNames-seeded)
  let lat = typeof body.lat === 'number' && Number.isFinite(body.lat) ? body.lat : null
  let lng = typeof body.lng === 'number' && Number.isFinite(body.lng) ? body.lng : null
  let resolvedCity = city || null

  if (lat == null || lng == null) {
    const { data: zipRow } = await supabase.rpc('lookup_zip', { p_zip: zip })
    if (zipRow?.[0]) {
      lat = zipRow[0].lat
      lng = zipRow[0].lng
      if (!resolvedCity && zipRow[0].city) resolvedCity = zipRow[0].city
    }
  }

  if (
    lat == null ||
    lng == null ||
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    return json(400, {
      error: 'Unknown ZIP code. Use a valid 5-digit US ZIP.',
    })
  }

  const { data: chain } = await supabase
    .from('store_chains')
    .select('id')
    .eq('name', chainName)
    .maybeSingle()

  // Find or create store location via RPC (handles geography)
  const { data: storeId, error: storeErr } = await supabase.rpc('upsert_store_location', {
    p_chain_name: chainName,
    p_address: address || null,
    p_city: resolvedCity,
    p_state: stateCode,
    p_zip: zip,
    p_lng: lng,
    p_lat: lat,
    p_chain_id: chain?.id ?? null,
  })

  if (storeErr || !storeId) {
    console.error('upsert_store_location failed', storeErr)
    return json(500, { error: 'Failed to create store location' })
  }

  const unitCost = Number((price / count).toFixed(4))
  const size = ['S', 'M', 'L', 'XL'].includes(body.size || '') ? body.size : 'L'
  const color = body.color === 'brown' ? 'brown' : 'white'

  const { data: obs, error: obsErr } = await supabase
    .from('price_observations')
    .insert({
      store_location_id: storeId,
      brand,
      price,
      count,
      unit_cost: unitCost,
      size,
      color,
      is_organic: Boolean(body.isOrganic),
      is_cage_free: Boolean(body.isCageFree),
      is_free_range: Boolean(body.isFreeRange),
      is_pasture_raised: Boolean(body.isPastureRaised),
      purchased: Boolean(body.purchased),
      source: 'user',
      trust,
      submitter_label: submitterLabel || 'anon',
    })
    .select('id, trust, unit_cost, store_location_id')
    .single()

  if (obsErr) {
    console.error('price_observations insert failed', obsErr)
    return json(500, { error: 'Failed to save observation' })
  }

  if (inviteId) {
    const { data: invite } = await supabase
      .from('invite_codes')
      .select('uses_count')
      .eq('id', inviteId)
      .single()
    await supabase
      .from('invite_codes')
      .update({
        uses_count: (invite?.uses_count ?? 0) + 1,
        last_used_at: new Date().toISOString(),
      })
      .eq('id', inviteId)
  }

  return json(200, {
    ok: true,
    observation: obs,
    lat,
    lng,
    message:
      trust === 'eggregator'
        ? 'Thanks, eggregator! Your price is marked as trusted.'
        : 'Submitted as unverified. It will appear when “Show unverified” is on.',
  })
})
