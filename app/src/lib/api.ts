import type {
  MapFilters,
  PriceObservation,
  AvgUnitCost,
  DailyAvg,
  TrendsOverview,
  BrandAvg,
} from '../types/eggdex'
import { isSupabaseConfigured, supabase } from './supabase'
import {
  DEMO_OBSERVATIONS,
  DEMO_AVG_UNIT_COST,
  DEMO_DAILY_AVG,
  DEMO_ZIP_CENTROIDS,
} from '../data/demo'

function inBbox(
  obs: PriceObservation,
  minLng: number,
  minLat: number,
  maxLng: number,
  maxLat: number,
): boolean {
  return obs.lng >= minLng && obs.lng <= maxLng && obs.lat >= minLat && obs.lat <= maxLat
}

function applyFilters(obs: PriceObservation[], filters: MapFilters): PriceObservation[] {
  return obs.filter((o) => {
    if (!filters.includeUnverified && o.trust === 'unverified') return false
    if (filters.brand && !o.brand.toLowerCase().includes(filters.brand.toLowerCase())) return false
    if (filters.organic !== null && o.is_organic !== filters.organic) return false
    if (filters.cageFree !== null && o.is_cage_free !== filters.cageFree) return false
    if (filters.freeRange !== null && o.is_free_range !== filters.freeRange) return false
    if (filters.pasture !== null && o.is_pasture_raised !== filters.pasture) return false
    if (filters.purchased !== null && o.purchased !== filters.purchased) return false
    return true
  })
}

function demoTrusted(includeUnverified: boolean): PriceObservation[] {
  return includeUnverified
    ? DEMO_OBSERVATIONS
    : DEMO_OBSERVATIONS.filter((o) => o.trust !== 'unverified')
}

export async function fetchObservationsInBbox(
  minLng: number,
  minLat: number,
  maxLng: number,
  maxLat: number,
  filters: MapFilters,
): Promise<PriceObservation[]> {
  if (!isSupabaseConfigured || !supabase) {
    return applyFilters(
      DEMO_OBSERVATIONS.filter((o) => inBbox(o, minLng, minLat, maxLng, maxLat)),
      filters,
    )
  }

  const { data, error } = await supabase.rpc('get_observations_in_bbox', {
    min_lng: minLng,
    min_lat: minLat,
    max_lng: maxLng,
    max_lat: maxLat,
    include_unverified: filters.includeUnverified,
    filter_brand: filters.brand || null,
    filter_organic: filters.organic,
    filter_cage_free: filters.cageFree,
    filter_free_range: filters.freeRange,
    filter_pasture: filters.pasture,
    filter_purchased: filters.purchased,
    limit_n: 2000,
  })

  if (error) {
    console.error('bbox query failed', error)
    throw new Error(error.message || 'Failed to load map observations')
  }

  return (data ?? []) as PriceObservation[]
}

export async function lookupZip(zip: string): Promise<{
  zip: string
  city: string | null
  state_code: string
  lat: number
  lng: number
} | null> {
  if (!/^\d{5}$/.test(zip)) return null

  if (!isSupabaseConfigured || !supabase) {
    const demo = DEMO_ZIP_CENTROIDS[zip]
    if (demo) {
      return {
        zip,
        city: demo.city,
        state_code: demo.state,
        lat: demo.lat,
        lng: demo.lng,
      }
    }
    const match = DEMO_OBSERVATIONS.find((o) => o.zip === zip)
    if (!match) return null
    return {
      zip: match.zip,
      city: match.city,
      state_code: match.state_code,
      lat: match.lat,
      lng: match.lng,
    }
  }

  const { data, error } = await supabase.rpc('lookup_zip', { p_zip: zip })
  if (error || !data?.length) return null
  return data[0]
}

export async function fetchTrustedAvgUnitCost(): Promise<AvgUnitCost> {
  if (!isSupabaseConfigured || !supabase) {
    return DEMO_AVG_UNIT_COST
  }

  const { data, error } = await supabase.from('avg_unit_cost_trusted').select('*').maybeSingle()
  if (error) {
    console.error('avg unit cost failed', error)
    throw new Error(error.message || 'Failed to load average unit cost')
  }
  if (!data) {
    return { avg_unit_cost: 0, sample_count: 0, last_observed_at: null }
  }
  return data as AvgUnitCost
}

export async function fetchDailyAvg(
  daysBack = 90,
  includeUnverified = false,
): Promise<DailyAvg[]> {
  if (!isSupabaseConfigured || !supabase) {
    return DEMO_DAILY_AVG
  }

  const { data, error } = await supabase.rpc('get_daily_avg_unit_cost', {
    days_back: daysBack,
    include_unverified: includeUnverified,
  })

  if (error) {
    console.error('daily avg failed', error)
    throw new Error(error.message || 'Failed to load daily averages')
  }
  return (data ?? []) as DailyAvg[]
}

export async function fetchTrendsOverview(
  daysBack = 90,
  includeUnverified = false,
): Promise<TrendsOverview> {
  if (!isSupabaseConfigured || !supabase) {
    const rows = demoTrusted(includeUnverified)
    const avg = rows.length
      ? rows.reduce((s, o) => s + o.unit_cost, 0) / rows.length
      : 0
    return {
      avg_unit_cost: Number(avg.toFixed(4)),
      sample_count: rows.length,
      location_count: new Set(rows.map((o) => o.store_location_id)).size,
      last_observed_at: rows[0]?.observed_at ?? null,
    }
  }

  const { data, error } = await supabase.rpc('get_trends_overview', {
    days_back: daysBack,
    include_unverified: includeUnverified,
  })

  if (error) {
    console.error('trends overview failed', error)
    throw new Error(error.message || 'Failed to load trends overview')
  }

  const row = Array.isArray(data) ? data[0] : data
  if (!row) {
    return {
      avg_unit_cost: 0,
      sample_count: 0,
      location_count: 0,
      last_observed_at: null,
    }
  }
  return row as TrendsOverview
}

export async function fetchBrandAverages(
  daysBack = 90,
  includeUnverified = false,
  limitN = 12,
): Promise<BrandAvg[]> {
  if (!isSupabaseConfigured || !supabase) {
    const map = new Map<string, { sum: number; n: number; min: number }>()
    for (const o of demoTrusted(includeUnverified)) {
      const cur = map.get(o.brand) ?? { sum: 0, n: 0, min: Infinity }
      cur.sum += o.unit_cost
      cur.n += 1
      cur.min = Math.min(cur.min, o.unit_cost)
      map.set(o.brand, cur)
    }
    return [...map.entries()]
      .map(([brand, v]) => ({
        brand,
        avg_unit_cost: Number((v.sum / v.n).toFixed(4)),
        min_unit_cost: Number(v.min.toFixed(4)),
        sample_count: v.n,
      }))
      .sort((a, b) => a.avg_unit_cost - b.avg_unit_cost)
      .slice(0, limitN)
  }

  const { data, error } = await supabase.rpc('get_brand_unit_cost_stats', {
    days_back: daysBack,
    include_unverified: includeUnverified,
    limit_n: limitN,
  })

  if (error) {
    console.error('brand averages failed', error)
    throw new Error(error.message || 'Failed to load brand averages')
  }
  return (data ?? []) as BrandAvg[]
}

export async function fetchPriceLeaders(
  cheapest: boolean,
  daysBack = 90,
  includeUnverified = false,
  limitN = 8,
): Promise<PriceObservation[]> {
  if (!isSupabaseConfigured || !supabase) {
    const sorted = [...demoTrusted(includeUnverified)].sort((a, b) =>
      cheapest ? a.unit_cost - b.unit_cost : b.unit_cost - a.unit_cost,
    )
    return sorted.slice(0, limitN)
  }

  const { data, error } = await supabase.rpc('get_price_extremes', {
    p_direction: cheapest ? 'low' : 'high',
    days_back: daysBack,
    include_unverified: includeUnverified,
    limit_n: limitN,
  })

  if (error) {
    console.error('price leaders failed', error)
    throw new Error(error.message || 'Failed to load price leaders')
  }
  return (data ?? []) as PriceObservation[]
}

export async function fetchBrands(): Promise<string[]> {
  if (!isSupabaseConfigured || !supabase) {
    return [...new Set(DEMO_OBSERVATIONS.map((o) => o.brand))].sort()
  }
  const { data } = await supabase.from('brands').select('name').order('name')
  return (data ?? []).map((r: { name: string }) => r.name)
}

export async function fetchStoreChains(): Promise<string[]> {
  if (!isSupabaseConfigured || !supabase) {
    return [...new Set(DEMO_OBSERVATIONS.map((o) => o.chain_name))].sort()
  }
  const { data } = await supabase.from('store_chains').select('name').order('name')
  return (data ?? []).map((r: { name: string }) => r.name)
}
