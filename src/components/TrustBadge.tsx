import clsx from 'clsx'
import type { ObservationTrust } from '../types/eggdex'

const labels: Record<ObservationTrust, string> = {
  verified: 'Verified',
  eggregator: 'Eggregator',
  unverified: 'Unverified',
}

export function TrustBadge({ trust, className }: { trust: ObservationTrust; className?: string }) {
  return (
    <span
      className={clsx(
        'inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide',
        trust === 'verified' && 'bg-verified/15 text-verified',
        trust === 'eggregator' && 'bg-eggregator/15 text-eggregator',
        trust === 'unverified' && 'bg-unverified/20 text-unverified',
        className,
      )}
    >
      {labels[trust]}
    </span>
  )
}
