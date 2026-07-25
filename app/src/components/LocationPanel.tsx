import { format } from 'date-fns'
import type { PriceObservation } from '../types/eggdex'
import { ObservationCard } from './ObservationCard'
import { TrustBadge } from './TrustBadge'

function attrChips(o: PriceObservation) {
  const chips: string[] = []
  if (o.is_organic) chips.push('Organic')
  if (o.is_pasture_raised) chips.push('Pasture')
  if (o.is_free_range) chips.push('Free range')
  if (o.is_cage_free) chips.push('Cage free')
  chips.push(o.color)
  chips.push(o.size)
  return chips
}

function trustRank(t: PriceObservation['trust']): number {
  if (t === 'verified') return 3
  if (t === 'eggregator') return 2
  return 1
}

export interface LocationGroup {
  key: string
  lat: number
  lng: number
  observations: PriceObservation[]
}

export function LocationPanel({
  group,
  onClose,
}: {
  group: LocationGroup
  onClose?: () => void
}) {
  const sorted = [...group.observations].sort((a, b) => a.unit_cost - b.unit_cost)

  if (sorted.length === 1) {
    return <ObservationCard observation={sorted[0]} onClose={onClose} />
  }

  const stores = new Map<string, PriceObservation>()
  for (const o of sorted) {
    if (!stores.has(o.store_location_id)) stores.set(o.store_location_id, o)
  }
  const storeList = [...stores.values()]
  const header = storeList[0]
  const chainLabel =
    storeList.length === 1
      ? header.chain_name
      : `${storeList.length} stores`
  const bestTrust = sorted.reduce(
    (best, o) => (trustRank(o.trust) > trustRank(best) ? o.trust : best),
    sorted[0].trust,
  )
  const minCost = sorted[0].unit_cost
  const maxCost = sorted[sorted.length - 1].unit_cost

  return (
    <div className="flex max-h-[70vh] w-[300px] flex-col bg-white text-ink md:w-80">
      <div className="shrink-0 border-b border-shell-dim p-4">
        <div className="mb-1 flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="font-display text-lg font-semibold leading-tight">{chainLabel}</div>
            <div className="text-xs text-ink-muted">
              {[header.city, header.state_code, header.zip].filter(Boolean).join(', ')}
            </div>
          </div>
          <TrustBadge trust={bestTrust} />
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="font-mono text-xl font-bold text-moss">
            ${Number(minCost).toFixed(3)}
            {maxCost !== minCost && (
              <span className="text-sm font-semibold text-ink-muted">
                –${Number(maxCost).toFixed(3)}
              </span>
            )}
          </span>
          <span className="text-xs text-ink-muted">/ egg</span>
        </div>
        <div className="mt-1 text-xs font-medium text-ink-muted">
          {sorted.length} prices here
          {storeList.length > 1 ? ` · ${storeList.length} stores` : ''}
        </div>
      </div>

      <ul className="min-h-0 flex-1 divide-y divide-shell-dim overflow-y-auto">
        {sorted.map((o) => (
          <li key={o.observation_id} className="px-4 py-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="truncate text-sm font-medium">{o.brand}</div>
                {storeList.length > 1 && (
                  <div className="truncate text-[11px] text-ink-muted">{o.chain_name}</div>
                )}
                <div className="mt-0.5 text-xs text-ink-muted">
                  ${Number(o.price).toFixed(2)} / {o.count}-pack
                </div>
              </div>
              <div className="shrink-0 text-right">
                <div className="font-mono text-sm font-bold text-moss">
                  ${Number(o.unit_cost).toFixed(3)}
                </div>
                <TrustBadge trust={o.trust} />
              </div>
            </div>
            <div className="mt-2 flex flex-wrap gap-1">
              {attrChips(o).map((c) => (
                <span
                  key={c}
                  className="rounded-md bg-shell-dim px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-ink-muted"
                >
                  {c}
                </span>
              ))}
              {o.purchased && (
                <span className="rounded-md bg-moss/10 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-moss">
                  Purchased
                </span>
              )}
            </div>
            <div className="mt-1.5 text-[11px] text-ink-muted">
              {format(new Date(o.observed_at), 'MMM d, yyyy')}
              {o.submitter_label ? ` · ${o.submitter_label}` : ''}
            </div>
          </li>
        ))}
      </ul>

      {onClose && (
        <div className="shrink-0 border-t border-shell-dim p-3">
          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-lg border border-shell-dim py-1.5 text-xs font-medium text-ink-muted hover:bg-shell"
          >
            Close
          </button>
        </div>
      )}
    </div>
  )
}
