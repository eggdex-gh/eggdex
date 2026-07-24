/**
 * Supabase Edge Function: submit-price
 * Validates payload, optional invite code → eggregator trust, rate limits, inserts observation.
 *
 * Deploy: supabase functions deploy submit-price
 */
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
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

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  if (req.method !== 'POST') {
    return json(405, { error: 'Method not allowed' })
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  const supabase = createClient(supabaseUrl, serviceKey)

  let body: Payload
  try {
    body = await req.json()
  } catch {
    return json(400, { error: 'Invalid JSON' })
  }

  const chainName = (body.chainName || '').trim()
  const brand = (body.brand || '').trim()
  const stateCode = (body.stateCode || '').trim().toUpperCase()
  const zip = (body.zip || '').trim()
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

  // Rate limit: IP + zip, max 10 / hour
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown'
  const bucketKey = `${ip}:${zip}`
  const windowMs = 60 * 60 * 1000
  const maxHits = 10

  const { data: bucket } = await supabase
    .from('submit_rate_limits')
    .select('*')
    .eq('bucket_key', bucketKey)
    .maybeSingle()

  const now = Date.now()
  if (bucket) {
    const start = new Date(bucket.window_start).getTime()
    if (now - start < windowMs) {
      if (bucket.hit_count >= maxHits) {
        return json(429, { error: 'Too many submissions from this location. Try again later.' })
      }
      await supabase
        .from('submit_rate_limits')
        .update({ hit_count: bucket.hit_count + 1 })
        .eq('bucket_key', bucketKey)
    } else {
      await supabase
        .from('submit_rate_limits')
        .update({ window_start: new Date().toISOString(), hit_count: 1 })
        .eq('bucket_key', bucketKey)
    }
  } else {
    await supabase.from('submit_rate_limits').insert({
      bucket_key: bucketKey,
      window_start: new Date().toISOString(),
      hit_count: 1,
    })
  }

  let trust: 'unverified' | 'eggregator' = 'unverified'
  let inviteId: string | null = null

  if (body.inviteCode?.trim()) {
    const codeHash = await sha256(body.inviteCode)
    const { data: invite } = await supabase
      .from('invite_codes')
      .select('*')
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
  let resolvedCity = body.city?.trim() || null

  if (lat == null || lng == null) {
    const { data: zipRow } = await supabase.rpc('lookup_zip', { p_zip: zip })
    if (zipRow?.[0]) {
      lat = zipRow[0].lat
      lng = zipRow[0].lng
      if (!resolvedCity && zipRow[0].city) resolvedCity = zipRow[0].city
    }
  }

  if (lat == null || lng == null || !Number.isFinite(lat) || !Number.isFinite(lng)) {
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
    p_address: body.address ?? null,
    p_city: resolvedCity,
    p_state: stateCode,
    p_zip: zip,
    p_lng: lng,
    p_lat: lat,
    p_chain_id: chain?.id ?? null,
  })

  if (storeErr || !storeId) {
    return json(500, { error: 'Failed to create store location', detail: storeErr?.message })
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
      submitter_label: (body.submitterLabel || 'anon').slice(0, 64),
    })
    .select('id, trust, unit_cost, store_location_id')
    .single()

  if (obsErr) {
    return json(500, { error: 'Failed to save observation', detail: obsErr.message })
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
