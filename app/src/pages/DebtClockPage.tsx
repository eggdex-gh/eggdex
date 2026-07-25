import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { fetchTrustedAvgUnitCost } from '../lib/api'
import {
  computeDebtNow,
  fetchDebtSnapshot,
  type DebtSnapshot,
} from '../lib/debtClock'

const US_POPULATION = 340_000_000

/** Must match the 450ms animation durations in index.css. */
const CRACK_DURATION_MS = 450
const CRACK_MIN_GAP_MS = 1600
const CRACK_MAX_GAP_MS = 4200

function formatUsd(n: number): string {
  return `$${Math.floor(n).toLocaleString('en-US')}`
}

function formatEggsInteger(n: number): string {
  return Math.floor(n).toLocaleString('en-US')
}

function formatTrillionApprox(n: number): string {
  return `${(n / 1e12).toFixed(3)} trillion`
}

interface CrackTarget {
  meterId: string
  charIndex: number
}

interface MeterEntry {
  id: string
  value: string
}

function isDigit(ch: string): boolean {
  return ch >= '0' && ch <= '9'
}

function pickCrackTarget(meters: MeterEntry[]): CrackTarget | null {
  const candidates = meters.filter((m) => [...m.value].some(isDigit))
  if (candidates.length === 0) return null
  const meter = candidates[Math.floor(Math.random() * candidates.length)]
  const digitIndexes = [...meter.value].flatMap((ch, i) => (isDigit(ch) ? [i] : []))
  const charIndex = digitIndexes[Math.floor(Math.random() * digitIndexes.length)]
  return { meterId: meter.id, charIndex }
}

function EggCrackGlyph() {
  return (
    <svg className="egg-crack-svg" viewBox="0 0 32 40" aria-hidden="true" focusable="false">
      <path
        className="egg-crack-shell egg-crack-bottom"
        d="M4 21 L8 19 L12 23 L16 19 L20 23 L24 19 L28 21 C28.7 23 29 25.1 29 27 C29 33.6 23.4 38 16 38 C8.6 38 3 33.6 3 27 C3 25.1 3.3 23 4 21 Z"
      />
      <circle className="egg-crack-yolk" cx="16" cy="20.5" r="5.5" />
      <path
        className="egg-crack-shell egg-crack-top"
        d="M4 21 L8 19 L12 23 L16 19 L20 23 L24 19 L28 21 C27.3 11.4 22.6 3 16 3 C9.4 3 4.7 11.4 4 21 Z"
      />
      <polyline
        className="egg-crack-line"
        points="4 21 8 19 12 23 16 19 20 23 24 19 28 21"
      />
    </svg>
  )
}

interface MeterValueProps {
  meterId: string
  value: string
  crack: CrackTarget | null
  className?: string
  style?: CSSProperties
}

/** Renders a formatted number as per-character cells so a single digit can crack into an egg. */
function MeterValue({ meterId, value, crack, className, style }: MeterValueProps) {
  return (
    <span className={className} style={style} aria-label={value}>
      <span aria-hidden="true">
        {[...value].map((ch, i) => {
          const cracking =
            crack != null && crack.meterId === meterId && crack.charIndex === i
          return (
            <span key={i} className="egg-meter-cell">
              <span
                className={
                  cracking ? 'egg-meter-char egg-meter-char-cracking' : 'egg-meter-char'
                }
              >
                {ch}
              </span>
              {cracking && (
                <span className="egg-crack-holder">
                  <EggCrackGlyph />
                </span>
              )}
            </span>
          )
        })}
      </span>
    </span>
  )
}

export function DebtClockPage() {
  const [snap, setSnap] = useState<DebtSnapshot | null>(null)
  const [avgEgg, setAvgEgg] = useState<number | null>(null)
  const [sampleCount, setSampleCount] = useState(0)
  const [lastPriceAt, setLastPriceAt] = useState<string | null>(null)
  const [debtNow, setDebtNow] = useState<number | null>(null)
  const [crack, setCrack] = useState<CrackTarget | null>(null)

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

  const eggsValue = eggsNow != null ? formatEggsInteger(eggsNow) : null
  const usdValue = debtNow != null ? formatUsd(debtNow) : null
  const avgEggValue = avgEgg != null ? `$${avgEgg.toFixed(4)}` : null
  const perCitizenValue =
    eggsPerCitizen != null
      ? eggsPerCitizen.toLocaleString(undefined, { maximumFractionDigits: 0 })
      : null
  const perSecondValue =
    eggsPerSecond != null
      ? eggsPerSecond.toLocaleString(undefined, { maximumFractionDigits: 0 })
      : null

  // Latest formatted meters, readable from the crack scheduler without re-arming it every tick.
  const metersRef = useRef<MeterEntry[]>([])
  useEffect(() => {
    const meters: MeterEntry[] = []
    if (eggsValue != null) meters.push({ id: 'eggs', value: eggsValue })
    if (usdValue != null) meters.push({ id: 'usd', value: usdValue })
    if (avgEggValue != null) meters.push({ id: 'avg', value: avgEggValue })
    if (perCitizenValue != null) meters.push({ id: 'perCitizen', value: perCitizenValue })
    if (perSecondValue != null) meters.push({ id: 'perSecond', value: perSecondValue })
    metersRef.current = meters
  })

  // Single page-level coordinator: at most one egg crack anywhere at a time.
  useEffect(() => {
    if (!snap) return

    let cancelled = false
    let gapTimer: number | undefined
    let clearTimer: number | undefined
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')

    const schedule = () => {
      const gap =
        CRACK_MIN_GAP_MS + Math.random() * (CRACK_MAX_GAP_MS - CRACK_MIN_GAP_MS)
      gapTimer = window.setTimeout(() => {
        if (cancelled) return
        const target = reducedMotion.matches
          ? null
          : pickCrackTarget(metersRef.current)
        if (!target) {
          schedule()
          return
        }
        setCrack(target)
        clearTimer = window.setTimeout(() => {
          if (cancelled) return
          setCrack(null)
          schedule()
        }, CRACK_DURATION_MS)
      }, gap)
    }

    schedule()
    return () => {
      cancelled = true
      window.clearTimeout(gapTimer)
      window.clearTimeout(clearTimer)
      setCrack(null)
    }
  }, [snap])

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
          {eggsValue != null ? (
            <MeterValue
              meterId="eggs"
              value={eggsValue}
              crack={crack}
              className="inline-block font-mono text-2xl font-bold tabular-nums tracking-tight text-clock-digit sm:text-4xl md:text-5xl lg:text-6xl"
              style={{ textShadow: '0 0 24px rgba(255,59,47,0.35)' }}
            />
          ) : (
            <span
              className="inline-block font-mono text-2xl font-bold tabular-nums tracking-tight text-clock-digit sm:text-4xl md:text-5xl lg:text-6xl"
              style={{ textShadow: '0 0 24px rgba(255,59,47,0.35)' }}
            >
              —
            </span>
          )}
          {eggsNow != null && (
            <div className="mt-2 font-mono text-sm text-clock-muted">
              ≈ {formatTrillionApprox(eggsNow)} eggs
            </div>
          )}
          <div className="mt-6 grid gap-6 border-t border-white/10 pt-6 sm:grid-cols-3">
            <div>
              <div className="text-[10px] uppercase tracking-widest text-clock-muted">USD debt</div>
              <div className="mt-1 font-mono text-lg text-white/90 sm:text-xl">
                {usdValue != null ? (
                  <MeterValue meterId="usd" value={usdValue} crack={crack} />
                ) : (
                  '…'
                )}
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-widest text-clock-muted">
                Avg egg (trusted)
              </div>
              <div className="mt-1 font-mono text-lg text-yolk sm:text-xl">
                {avgEggValue != null ? (
                  <MeterValue meterId="avg" value={avgEggValue} crack={crack} />
                ) : (
                  '…'
                )}
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-widest text-clock-muted">
                Eggs / citizen
              </div>
              <div className="mt-1 font-mono text-lg text-white/90 sm:text-xl">
                {perCitizenValue != null ? (
                  <MeterValue meterId="perCitizen" value={perCitizenValue} crack={crack} />
                ) : (
                  '…'
                )}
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
              {perSecondValue != null ? (
                <MeterValue meterId="perSecond" value={perSecondValue} crack={crack} />
              ) : (
                '…'
              )}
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
