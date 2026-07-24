import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import * as maplibregl from 'maplibre-gl'
import type { FeatureCollection, Point } from 'geojson'
import type { MapFilters, PriceObservation } from '../types/eggdex'
import { fetchObservationsInBbox, lookupZip } from '../lib/api'
import { ObservationCard } from './ObservationCard'
import { TrustBadge } from './TrustBadge'
import { DEMO_ZIP_CENTROIDS } from '../data/demo'

type MaplibreMap = maplibregl.Map
type GeoJSONSource = maplibregl.GeoJSONSource

const USA_BOUNDS: [number, number, number, number] = [-125.5, 24.2, -66.5, 49.5]

const STYLE = 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json'

function toGeoJSON(observations: PriceObservation[]): FeatureCollection<Point> {
  const latest = new Map<string, PriceObservation>()
  for (const o of observations) {
    const prev = latest.get(o.store_location_id)
    if (!prev || new Date(o.observed_at) > new Date(prev.observed_at)) {
      latest.set(o.store_location_id, o)
    }
  }

  return {
    type: 'FeatureCollection',
    features: [...latest.values()].map((o) => ({
      type: 'Feature',
      properties: {
        id: o.observation_id,
        store_id: o.store_location_id,
        chain: o.chain_name,
        unit_cost: o.unit_cost,
        trust: o.trust,
        label: `$${o.unit_cost.toFixed(2)}`,
      },
      geometry: {
        type: 'Point',
        coordinates: [o.lng, o.lat],
      },
    })),
  }
}

const defaultFilters: MapFilters = {
  includeUnverified: false,
  brand: '',
  organic: null,
  cageFree: null,
  freeRange: null,
  pasture: null,
  purchased: null,
}

export function EggMap() {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<MaplibreMap | null>(null)
  const observationsRef = useRef<PriceObservation[]>([])
  const [searchParams, setSearchParams] = useSearchParams()
  const pendingFlyRef = useRef<{ lat: number; lng: number } | null>(null)
  const didConsumeParams = useRef(false)

  const [filters, setFilters] = useState<MapFilters>(() => ({
    ...defaultFilters,
    includeUnverified: searchParams.get('unverified') === '1',
  }))
  const [selected, setSelected] = useState<PriceObservation | null>(null)
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(false)
  const [count, setCount] = useState(0)
  const filtersRef = useRef(filters)
  filtersRef.current = filters

  useEffect(() => {
    if (didConsumeParams.current) return
    didConsumeParams.current = true
    const lat = parseFloat(searchParams.get('lat') || '')
    const lng = parseFloat(searchParams.get('lng') || '')
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      pendingFlyRef.current = { lat, lng }
    }
    if (searchParams.has('unverified') || searchParams.has('lat') || searchParams.has('lng')) {
      setSearchParams({}, { replace: true })
    }
  }, [searchParams, setSearchParams])

  const loadBbox = async (map: MaplibreMap) => {
    const b = map.getBounds()
    setLoading(true)
    try {
      const rows = await fetchObservationsInBbox(
        b.getWest(),
        b.getSouth(),
        b.getEast(),
        b.getNorth(),
        filtersRef.current,
      )
      observationsRef.current = rows
      setCount(rows.length)
      const source = map.getSource('eggs') as GeoJSONSource | undefined
      source?.setData(toGeoJSON(rows))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: STYLE,
      center: [-98.5, 39.5],
      zoom: 3.6,
      maxBounds: [
        [-170, 15],
        [-50, 72],
      ],
    })

    map.addControl(new maplibregl.NavigationControl({ visualizePitch: false }), 'bottom-right')
    map.addControl(new maplibregl.ScaleControl({ maxWidth: 120 }), 'bottom-left')

    map.on('load', () => {
      map.addSource('eggs', {
        type: 'geojson',
        data: toGeoJSON([]),
        cluster: true,
        clusterMaxZoom: 12,
        clusterRadius: 52,
      })

      map.addLayer({
        id: 'clusters',
        type: 'circle',
        source: 'eggs',
        filter: ['has', 'point_count'],
        paint: {
          'circle-color': '#f5b942',
          'circle-radius': ['step', ['get', 'point_count'], 16, 5, 22, 15, 28],
          'circle-stroke-width': 2,
          'circle-stroke-color': '#fff8ee',
        },
      })

      map.addLayer({
        id: 'cluster-count',
        type: 'symbol',
        source: 'eggs',
        filter: ['has', 'point_count'],
        layout: {
          'text-field': '{point_count_abbreviated}',
          'text-size': 12,
          'text-font': ['Open Sans Bold', 'Arial Unicode MS Bold'],
        },
        paint: { 'text-color': '#1a1410' },
      })

      map.addLayer({
        id: 'unclustered',
        type: 'circle',
        source: 'eggs',
        filter: ['!', ['has', 'point_count']],
        paint: {
          'circle-color': [
            'match',
            ['get', 'trust'],
            'verified',
            '#2f5d3a',
            'eggregator',
            '#1d4e89',
            '#8a6a2f',
          ],
          'circle-radius': 8,
          'circle-stroke-width': 2,
          'circle-stroke-color': '#fff8ee',
        },
      })

      map.addLayer({
        id: 'unclustered-label',
        type: 'symbol',
        source: 'eggs',
        filter: ['!', ['has', 'point_count']],
        layout: {
          'text-field': ['get', 'label'],
          'text-offset': [0, 1.3],
          'text-size': 11,
          'text-font': ['Open Sans Semibold', 'Arial Unicode MS Regular'],
        },
        paint: {
          'text-color': '#1a1410',
          'text-halo-color': '#fff8ee',
          'text-halo-width': 1.5,
        },
      })

      void (async () => {
        const pending = pendingFlyRef.current
        pendingFlyRef.current = null
        if (pending) {
          map.jumpTo({ center: [pending.lng, pending.lat], zoom: 11 })
        }
        await loadBbox(map)
      })()
    })

    map.on('moveend', () => {
      void loadBbox(map)
    })

    map.on('click', 'clusters', (e: maplibregl.MapLayerMouseEvent) => {
      const features = map.queryRenderedFeatures(e.point, { layers: ['clusters'] })
      const clusterId = features[0]?.properties?.cluster_id as number | undefined
      if (clusterId == null) return
      const source = map.getSource('eggs') as GeoJSONSource
      void source.getClusterExpansionZoom(clusterId).then((zoom) => {
        const geometry = features[0].geometry as Point
        const coords = geometry.coordinates as [number, number]
        map.easeTo({ center: coords, zoom })
      })
    })

    map.on('click', 'unclustered', (e: maplibregl.MapLayerMouseEvent) => {
      const id = e.features?.[0]?.properties?.id as string | undefined
      if (!id) return
      const obs = observationsRef.current.find((o) => o.observation_id === id)
      if (obs) setSelected(obs)
    })

    map.on('mouseenter', 'clusters', () => {
      map.getCanvas().style.cursor = 'pointer'
    })
    map.on('mouseleave', 'clusters', () => {
      map.getCanvas().style.cursor = ''
    })
    map.on('mouseenter', 'unclustered', () => {
      map.getCanvas().style.cursor = 'pointer'
    })
    map.on('mouseleave', 'unclustered', () => {
      map.getCanvas().style.cursor = ''
    })

    mapRef.current = map
    return () => {
      map.remove()
      mapRef.current = null
    }
  }, [])

  useEffect(() => {
    if (mapRef.current?.isStyleLoaded()) {
      void loadBbox(mapRef.current)
    }
  }, [filters])

  const flyToSearch = async () => {
    const q = search.trim()
    if (!q || !mapRef.current) return

    if (/^\d{5}$/.test(q)) {
      const hit = await lookupZip(q)
      const fallback = DEMO_ZIP_CENTROIDS[q]
      const lat = hit?.lat ?? fallback?.lat
      const lng = hit?.lng ?? fallback?.lng
      if (lat != null && lng != null) {
        mapRef.current.flyTo({ center: [lng, lat], zoom: 11, essential: true })
        return
      }
    }

    const cityMatch = observationsRef.current.find(
      (o) => o.city?.toLowerCase() === q.toLowerCase(),
    )
    if (cityMatch) {
      mapRef.current.flyTo({ center: [cityMatch.lng, cityMatch.lat], zoom: 10, essential: true })
      return
    }

    const demoCity = Object.values(DEMO_ZIP_CENTROIDS).find(
      (z) => z.city.toLowerCase() === q.toLowerCase(),
    )
    if (demoCity) {
      mapRef.current.flyTo({ center: [demoCity.lng, demoCity.lat], zoom: 10, essential: true })
    }
  }

  const resetView = () => {
    mapRef.current?.fitBounds(
      [
        [USA_BOUNDS[0], USA_BOUNDS[1]],
        [USA_BOUNDS[2], USA_BOUNDS[3]],
      ],
      { padding: 40, duration: 800 },
    )
  }

  const triState = useMemo(
    () =>
      (
        key: 'organic' | 'cageFree' | 'freeRange' | 'pasture' | 'purchased',
        label: string,
      ) => {
        const val = filters[key]
        return (
          <button
            type="button"
            key={key}
            onClick={() =>
              setFilters((f) => ({
                ...f,
                [key]: val === null ? true : val === true ? false : null,
              }))
            }
            className={`rounded-full px-2.5 py-1 text-xs font-medium transition ${
              val === true
                ? 'bg-moss text-white'
                : val === false
                  ? 'bg-ink/80 text-shell'
                  : 'bg-white/80 text-ink-muted hover:bg-white'
            }`}
            title="Click to cycle: any → yes → no"
          >
            {label}
            {val === true ? ' ✓' : val === false ? ' ✕' : ''}
          </button>
        )
      },
    [filters],
  )

  return (
    <div className="relative h-full w-full">
      <div ref={containerRef} className="h-full w-full" />

      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex flex-col gap-2 p-3 md:max-w-xl md:p-4">
        <div className="pointer-events-auto flex gap-2">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && void flyToSearch()}
            placeholder="Search city or ZIP…"
            className="flex-1 rounded-full border-0 bg-white/95 px-4 py-2.5 text-sm shadow-lg outline-none ring-1 ring-black/5 placeholder:text-ink-muted focus:ring-2 focus:ring-yolk"
          />
          <button
            type="button"
            onClick={() => void flyToSearch()}
            className="rounded-full bg-ink px-4 py-2.5 text-sm font-semibold text-shell shadow-lg hover:bg-ink/90"
          >
            Go
          </button>
          <button
            type="button"
            onClick={resetView}
            className="hidden rounded-full bg-white/95 px-3 py-2.5 text-sm font-medium text-ink-muted shadow-lg ring-1 ring-black/5 hover:text-ink sm:block"
          >
            USA
          </button>
        </div>

        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 rounded-2xl bg-white/90 p-2 shadow-lg ring-1 ring-black/5 backdrop-blur">
          <input
            value={filters.brand}
            onChange={(e) => setFilters((f) => ({ ...f, brand: e.target.value }))}
            placeholder="Brand"
            className="w-28 rounded-full bg-shell px-3 py-1 text-xs outline-none ring-1 ring-shell-dim focus:ring-yolk"
          />
          {triState('organic', 'Organic')}
          {triState('cageFree', 'Cage-free')}
          {triState('freeRange', 'Free-range')}
          {triState('pasture', 'Pasture')}
          {triState('purchased', 'Purchased')}
          <label className="ml-1 flex cursor-pointer items-center gap-1.5 rounded-full bg-shell px-2.5 py-1 text-xs text-ink-muted">
            <input
              type="checkbox"
              checked={filters.includeUnverified}
              onChange={(e) =>
                setFilters((f) => ({ ...f, includeUnverified: e.target.checked }))
              }
              className="accent-unverified"
            />
            Unverified
          </label>
        </div>

        <div className="pointer-events-none text-xs text-ink-muted">
          {loading ? 'Updating…' : `${count} observation${count === 1 ? '' : 's'} in view`}
          <span className="mx-2">·</span>
          <span className="inline-flex items-center gap-2">
            <TrustBadge trust="verified" />
            <TrustBadge trust="eggregator" />
            <TrustBadge trust="unverified" />
          </span>
        </div>
      </div>

      {selected && (
        <div className="absolute bottom-4 left-4 right-4 z-20 md:bottom-auto md:left-auto md:right-4 md:top-24 md:w-80">
          <div className="overflow-hidden rounded-2xl shadow-2xl ring-1 ring-black/10">
            <ObservationCard observation={selected} onClose={() => setSelected(null)} />
          </div>
        </div>
      )}
    </div>
  )
}
