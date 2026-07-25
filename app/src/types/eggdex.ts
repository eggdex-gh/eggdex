export type ObservationSource = 'seed' | 'user'
export type ObservationTrust = 'verified' | 'eggregator' | 'unverified'
export type EggSize = 'S' | 'M' | 'L' | 'XL'
export type EggColor = 'white' | 'brown'

export interface StoreLocation {
  id: string
  chain_name: string
  address: string | null
  city: string | null
  state_code: string
  zip: string
  lat: number
  lng: number
}

export interface PriceObservation {
  observation_id: string
  store_location_id: string
  chain_name: string
  address: string | null
  city: string | null
  state_code: string
  zip: string
  lat: number
  lng: number
  brand: string
  price: number
  count: number
  unit_cost: number
  size: EggSize
  color: EggColor
  is_organic: boolean
  is_cage_free: boolean
  is_free_range: boolean
  is_pasture_raised: boolean
  purchased: boolean
  observed_at: string
  source: ObservationSource
  trust: ObservationTrust
  submitter_label: string | null
}

export interface MapFilters {
  includeUnverified: boolean
  brand: string
  organic: boolean | null
  cageFree: boolean | null
  freeRange: boolean | null
  pasture: boolean | null
  purchased: boolean | null
}

export interface SubmitPricePayload {
  chainName: string
  address?: string
  city?: string
  stateCode: string
  zip: string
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
  submitterLabel?: string
  inviteCode?: string
  lat?: number
  lng?: number
}

export interface AvgUnitCost {
  avg_unit_cost: number
  sample_count: number
  last_observed_at: string | null
}

export interface DailyAvg {
  day: string
  avg_unit_cost: number
  sample_count: number
}

export interface TrendsOverview {
  avg_unit_cost: number
  sample_count: number
  location_count: number
  last_observed_at: string | null
}

export interface BrandAvg {
  brand: string
  avg_unit_cost: number
  min_unit_cost: number
  sample_count: number
}
