import { useEffect, useMemo, useState } from 'react'
import { fetchTrustedAvgUnitCost } from '../lib/api'

const US_POPULATION = 340_000_000
const TREASURY_URL =
  'https://api.fiscaldata.treasury.gov/services/api/fiscal_service/v2/accounting/od/debt_to_penny?sort=-record_date&page[size]=1'

/** Fallback when Treasury API is blocked/unavailable */
const FALLBACK_DEBT = 36_200_000_000_000

function useTickingNumber(target: number, durationMs = 1200) {
  const [value, setValue] = useState(0)

  useEffect(() => {
    if (!Number.isFinite(target) || target <= 0) {
      setValue(0)
      return
    }
    const start = performance.now()
    const from = 0
    let raf = 0
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs)
      const eased = 1 - Math.pow(1 - t, 3)
      setValue(from + (target - from) * eased)
      if (t < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target, durationMs])

  return value
}

function formatEggs(n: number): string {
  if (n >= 1e12) return `${(n / 1e12).toFixed(3)} trillion`
  if (n >= 1e9) return `${(n / 1e9).toFixed(2)} billion`
  if (n >= 1e6) return `${(n / 1e6).toFixed(2)} million`
  return n.toLocaleString(undefined, { maximumFractionDigits: 0 })
}

function DigitStrip({ value, width }: { value: string; width?: string }) {
  return (
    <span
      className={`inline-block font-mono text-4xl font-bold tabular-nums tracking-tight text-clock-digit sm:text-5xl md:text-6xl lg:text-7xl ${width ?? ''}`}
      style={{ textShadow: '0 0 24px rgba(255,59,47,0.35)' }}
    >
      {value}
    </span>
  )
}

export function DebtClockPage() {
  const [debt, setDebt] = useState<number | null>(null)
  const [debtDate, setDebtDate] = useState<string | null>(null)
  const [avgEgg, setAvgEgg] = useState<number | null>(null)
  const [sampleCount, setSampleCount] = useState(0)
  const [lastPriceAt, setLastPriceAt] = useState<string | null>(null)
  const [debtError, setDebtError] = useState(false)
  const [liveTick, setLiveTick] = useState(0)

  useEffect(() => {
    void (async () => {
      try {
        const res = await fetch(TREASURY_URL)
        const json = await res.json()
        const row = json?.data?.[0]
        if (row?.tot_pub_debt_out_amt) {
          setDebt(Number(row.tot_pub_debt_out_amt))
          setDebtDate(row.record_date)
        } else {
          setDebt(FALLBACK_DEBT)
          setDebtError(true)
        }
      } catch {
        setDebt(FALLBACK_DEBT)
        setDebtError(true)
      }

      const avg = await fetchTrustedAvgUnitCost()
      setAvgEgg(Number(avg.avg_unit_cost))
      setSampleCount(avg.sample_count)
      setLastPriceAt(avg.last_observed_at)
    })()
  }, [])

  // Mild live drift (~$1M/sec order-of-magnitude toy for “ticking” feel when we lack intraday debt)
  useEffect(() => {
    const id = setInterval(() => setLiveTick((t) => t + 1), 100)
    return () => clearInterval(id)
  }, [])

  const displayDebt = useMemo(() => {
    if (debt == null) return null
    // ~$50k/sec rough growth for animation flavor
    return debt + liveTick * 5_000
  }, [debt, liveTick])

  const eggsInDebt = useMemo(() => {
    if (displayDebt == null || !avgEgg || avgEgg <= 0) return null
    return displayDebt / avgEgg
  }, [displayDebt, avgEgg])

  const eggsPerCitizen = useMemo(() => {
    if (eggsInDebt == null) return null
    return eggsInDebt / US_POPULATION
  }, [eggsInDebt])

  const eggsPerSecond = useMemo(() => {
    if (!avgEgg || avgEgg <= 0) return null
    return 50_000 / avgEgg // paired with $50k/sec animation rate
  }, [avgEgg])

  const tickingEggs = useTickingNumber(eggsInDebt ?? 0, 1400)
  const tickingDebt = useTickingNumber(displayDebt ?? 0, 1400)

  const eggDigits = eggsInDebt != null ? formatEggs(tickingEggs || eggsInDebt) : '—'
  const debtDigits =
    displayDebt != null
      ? `$${(tickingDebt || displayDebt).toLocaleString(undefined, { maximumFractionDigits: 0 })}`
      : '—'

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
          <div className="mb-2 text-xs uppercase tracking-[0.2em] text-clock-muted">
            National debt in eggs
          </div>
          <DigitStrip value={eggDigits} />
          <div className="mt-6 grid gap-6 border-t border-white/10 pt-6 sm:grid-cols-3">
            <div>
              <div className="text-[10px] uppercase tracking-widest text-clock-muted">USD debt</div>
              <div className="mt-1 font-mono text-lg text-white/90 sm:text-xl">{debtDigits}</div>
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
              Illustrative growth rate for the ticking display — not an official Treasury figure.
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <div className="text-[10px] uppercase tracking-widest text-clock-muted">Data</div>
            <ul className="mt-2 space-y-1 text-xs text-clock-muted">
              <li>
                Debt: Treasury Fiscal Data
                {debtDate ? ` · ${debtDate}` : ''}
                {debtError ? ' (fallback estimate)' : ''}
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
          Satirical / illustrative. Not financial advice. If eggs paid the national debt, we&apos;d
          need a bigger carton.
        </p>
      </div>
    </div>
  )
}
