import type { MapFilters, PriceObservation, AvgUnitCost, DailyAvg } from '../types/eggdex'
import { isSupabaseConfigured, supabase } from './supabase'
import { DEMO_OBSERVATIONS, DEMO_AVG_UNIT_COST, DEMO_DAILY_AVG, DEMO_ZIP_CENTROIDS } from '../data/demo'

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
    limit_n: 800,
  })

  if (error) {
    console.error('bbox query failed', error)
    return applyFilters(
      DEMO_OBSERVATIONS.filter((o) => inBbox(o, minLng, minLat, maxLng, maxLat)),
      filters,
    )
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
  if (error || !data) return DEMO_AVG_UNIT_COST
  return data as AvgUnitCost
}

export async function fetchDailyAvg(daysBack = 90): Promise<DailyAvg[]> {
  if (!isSupabaseConfigured || !supabase) {
    return DEMO_DAILY_AVG
  }

  const { data, error } = await supabase.rpc('get_daily_avg_unit_cost', {
    days_back: daysBack,
    include_unverified: false,
  })

  if (error || !data) return DEMO_DAILY_AVG
  return data as DailyAvg[]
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

export async function fetchAllTrustedObservations(): Promise<PriceObservation[]> {
  if (!isSupabaseConfigured || !supabase) {
    return DEMO_OBSERVATIONS.filter((o) => o.trust !== 'unverified')
  }

  // Wide US bbox
  return fetchObservationsInBbox(-125, 24, -66, 50, {
    includeUnverified: false,
    brand: '',
    organic: null,
    cageFree: null,
    freeRange: null,
    pasture: null,
    purchased: null,
  })
}
