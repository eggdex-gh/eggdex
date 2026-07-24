import { useEffect, useState } from 'react'
import { fetchTrustedAvgUnitCost } from '../lib/api'
import {
  computeDebtNow,
  fetchDebtSnapshot,
  type DebtSnapshot,
} from '../lib/debtClock'

const US_POPULATION = 340_000_000

function formatUsd(n: number): string {
  return `$${Math.floor(n).toLocaleString('en-US')}`
}

function formatEggsInteger(n: number): string {
  return Math.floor(n).toLocaleString('en-US')
}

function formatTrillionApprox(n: number): string {
  return `${(n / 1e12).toFixed(3)} trillion`
}

function DigitStrip({ value }: { value: string }) {
  return (
    <span
      className="inline-block font-mono text-2xl font-bold tabular-nums tracking-tight text-clock-digit sm:text-4xl md:text-5xl lg:text-6xl"
      style={{ textShadow: '0 0 24px rgba(255,59,47,0.35)' }}
    >
      {value}
    </span>
  )
}

export function DebtClockPage() {
  const [snap, setSnap] = useState<DebtSnapshot | null>(null)
  const [avgEgg, setAvgEgg] = useState<number | null>(null)
  const [sampleCount, setSampleCount] = useState(0)
  const [lastPriceAt, setLastPriceAt] = useState<string | null>(null)
  const [debtNow, setDebtNow] = useState<number | null>(null)

  useEffect(() => {
    void (async () => {
      const [debtSnap, avg] = await Promise.all([
        fetchDebtSnapshot(),
        fetchTrustedAvgUnitCost(),
      ])
      setSnap(debtSnap)
      setAvgEgg(Number(avg.avg_unit_cost))
      setSampleCount(avg.sample_count)
      setLastPriceAt(avg.last_observed_at)
      // Open immediately near extrapolated current debt — no count-from-zero
      setDebtNow(computeDebtNow(debtSnap))
    })()
  }, [])

  // Slow the clock to a 1-second tick; the displayed value doesn't need frame-by-frame updates.
  useEffect(() => {
    if (!snap) return

    const tick = () => {
      setDebtNow(computeDebtNow(snap))
    }

    tick()
    const intervalId = window.setInterval(tick, 1000)
    return () => window.clearInterval(intervalId)
  }, [snap])

  const eggsNow =
    debtNow != null && avgEgg != null && avgEgg > 0 ? debtNow / avgEgg : null
  const eggsPerCitizen =
    eggsNow != null ? eggsNow / US_POPULATION : null
  const dollarsPerSecond = snap?.dollarsPerSecond ?? null
  const eggsPerSecond =
    dollarsPerSecond != null && avgEgg != null && avgEgg > 0
      ? dollarsPerSecond / avgEgg
      : null

  return (
    <div className="h-full overflow-y-auto bg-clock-bg text-white">
      <div className="mx-auto flex min-h-full max-w-5xl flex-col justify-center px-4 py-12 md:py-16">
        <p className="mb-2 text-center text-xs font-semibold uppercase tracking-[0.25em] text-clock-muted">
          EggDex presents
        </p>
        <h1 className="text-center font-display text-3xl font-bold tracking-tight sm:text-4xl md:text-5xl">
          The Egg Debt Clock
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-center text-sm text-clock-muted">
          U.S. public debt, denominated in eggs — using EggDex&apos;s trusted average unit cost.
        </p>

        <div className="mt-12 rounded-3xl border border-white/10 bg-black/40 p-6 text-center shadow-2xl md:p-10">
          <div className="mb-3 flex items-center justify-center gap-2 text-[10px] uppercase tracking-[0.2em] text-clock-muted">
            <span>National debt in eggs</span>
            <span className="rounded-full border border-white/10 bg-white/5 px-2 py-1 text-[9px] font-semibold tracking-[0.2em] text-white/80">
              {snap?.usedFallback
                ? 'fallback estimate'
                : snap?.rateFromApi
                  ? 'live treasury rate'
                  : 'treasury snapshot'}
            </span>
          </div>
          <DigitStrip value={eggsNow != null ? formatEggsInteger(eggsNow) : '—'} />
          {eggsNow != null && (
            <div className="mt-2 font-mono text-sm text-clock-muted">
              ≈ {formatTrillionApprox(eggsNow)} eggs
            </div>
          )}
          <div className="mt-4 text-[11px] text-clock-muted">
            Treasury {snap?.recordDate ?? '—'}
            {lastPriceAt ? ` · EggDex avg updated ${new Date(lastPriceAt).toLocaleDateString()}` : ''}
          </div>
          <div className="mt-6 grid gap-6 border-t border-white/10 pt-6 sm:grid-cols-3">
            <div>
              <div className="text-[10px] uppercase tracking-widest text-clock-muted">USD debt</div>
              <div className="mt-1 font-mono text-lg text-white/90 sm:text-xl">
                {debtNow != null ? formatUsd(debtNow) : '…'}
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-widest text-clock-muted">
                Avg egg (trusted)
              </div>
              <div className="mt-1 font-mono text-lg text-yolk sm:text-xl">
                {avgEgg != null ? `$${avgEgg.toFixed(4)}` : '…'}
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-widest text-clock-muted">
                Eggs / citizen
              </div>
              <div className="mt-1 font-mono text-lg text-white/90 sm:text-xl">
                {eggsPerCitizen != null
                  ? eggsPerCitizen.toLocaleString(undefined, { maximumFractionDigits: 0 })
                  : '…'}
              </div>
            </div>
          </div>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <div className="text-[10px] uppercase tracking-widest text-clock-muted">
              Est. eggs / second
            </div>
            <div className="mt-1 font-mono text-2xl text-clock-digit">
              {eggsPerSecond != null
                ? eggsPerSecond.toLocaleString(undefined, { maximumFractionDigits: 0 })
                : '…'}
            </div>
            <p className="mt-2 text-xs text-clock-muted">
              {snap?.rateFromApi
                ? `Based on ~$${Math.round(snap.dollarsPerSecond).toLocaleString()}/sec from recent Treasury daily changes.`
                : `Using ~$${Math.round(dollarsPerSecond ?? 0).toLocaleString()}/sec fallback rate (JEC past-year average).`}
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <div className="text-[10px] uppercase tracking-widest text-clock-muted">Data</div>
            <ul className="mt-2 space-y-1 text-xs text-clock-muted">
              <li>
                Debt: Treasury Fiscal Data
                {snap?.recordDate ? ` · ${snap.recordDate}` : ''}
                {snap?.usedFallback ? ' (fallback estimate)' : ' · extrapolated to now'}
              </li>
              <li>
                EggDex sample: {sampleCount} trusted observations
                {lastPriceAt
                  ? ` · updated ${new Date(lastPriceAt).toLocaleDateString()}`
                  : ''}
              </li>
            </ul>
          </div>
        </div>

        <p className="mt-10 text-center text-xs text-clock-muted">
          Satirical / illustrative. Debt ticks from the latest Treasury close at the recent daily
          growth rate. Not financial advice. If eggs paid the national debt, we&apos;d need a bigger
          carton.
        </p>
      </div>
    </div>
  )
}
