import type { PriceObservation } from '../types/eggdex'
import { TrustBadge } from './TrustBadge'
import { format } from 'date-fns'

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

export function ObservationCard({
  observation,
  onClose,
}: {
  observation: PriceObservation
  onClose?: () => void
}) {
  const o = observation
  return (
    <div className="w-[280px] bg-white p-4 text-ink">
      <div className="mb-2 flex items-start justify-between gap-2">
        <div>
          <div className="font-display text-lg font-semibold leading-tight">{o.chain_name}</div>
          <div className="text-xs text-ink-muted">
            {[o.city, o.state_code, o.zip].filter(Boolean).join(', ')}
          </div>
        </div>
        <TrustBadge trust={o.trust} />
      </div>

      <div className="mb-3 flex items-baseline gap-2">
        <span className="font-mono text-2xl font-bold text-moss">${o.unit_cost.toFixed(3)}</span>
        <span className="text-xs text-ink-muted">/ egg</span>
      </div>

      <div className="mb-2 text-sm">
        <span className="font-medium">{o.brand}</span>
        <span className="text-ink-muted">
          {' '}
          · ${Number(o.price).toFixed(2)} / {o.count}-pack
        </span>
      </div>

      <div className="mb-3 flex flex-wrap gap-1">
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

      <div className="flex items-center justify-between text-[11px] text-ink-muted">
        <span>{format(new Date(o.observed_at), 'MMM d, yyyy')}</span>
        {o.submitter_label && <span>{o.submitter_label}</span>}
      </div>

      {onClose && (
        <button
          type="button"
          onClick={onClose}
          className="mt-3 w-full rounded-lg border border-shell-dim py-1.5 text-xs font-medium text-ink-muted hover:bg-shell"
        >
          Close
        </button>
      )}
    </div>
  )
}
