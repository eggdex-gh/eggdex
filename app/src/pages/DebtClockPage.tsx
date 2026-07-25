import { useEffect, useRef, useState } from 'react'
import { EggToss } from '../components/EggToss'
import { TickerNumber } from '../components/TickerNumber'
import { fetchTrustedAvgUnitCost } from '../lib/api'
import {
  computeDebtNow,
  fetchDebtSnapshot,
  type DebtSnapshot,
} from '../lib/debtClock'

const US_POPULATION = 340_000_000

/** Must match --egg-crack-duration in index.css. */
const CRACK_DURATION_MS = 1500
/** A digit cracks open roughly every 5 seconds. */
const CRACK_MIN_GAP_MS = 4200
const CRACK_MAX_GAP_MS = 6000

/** ~20fps keeps the low digits rolling continuously without a 1s stair-step. */
const TICK_INTERVAL_MS = 50
const REDUCED_MOTION_TICK_MS = 1000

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

export function DebtClockPage() {
  const [snap, setSnap] = useState<DebtSnapshot | null>(null)
  const [avgEgg, setAvgEgg] = useState<number | null>(null)
  const [sampleCount, setSampleCount] = useState(0)
  const [lastPriceAt, setLastPriceAt] = useState<string | null>(null)
  const [debtNow, setDebtNow] = useState<number | null>(null)
  const [crack, setCrack] = useState<CrackTarget | null>(null)
  const cardRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    void (async () => {
      try {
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
      } catch (err) {
        console.error('debt clock load failed', err)
      }
    })()
  }, [])

  // Drive the meters off requestAnimationFrame so the fast digits roll like a
  // ticker tape instead of jumping ~$89k once a second.
  useEffect(() => {
    if (!snap) return

    const interval = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ? REDUCED_MOTION_TICK_MS
      : TICK_INTERVAL_MS

    let frame = 0
    let lastPaint = 0

    const loop = (now: number) => {
      if (now - lastPaint >= interval) {
        lastPaint = now
        setDebtNow(computeDebtNow(snap))
      }
      frame = window.requestAnimationFrame(loop)
    }

    setDebtNow(computeDebtNow(snap))
    frame = window.requestAnimationFrame(loop)
    return () => window.cancelAnimationFrame(frame)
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
      <EggToss targetRef={cardRef} enabled={eggsValue != null} />
      <div className="mx-auto flex min-h-full max-w-5xl flex-col justify-center px-4 py-12 md:py-16">
        <h1 className="text-center font-display text-3xl font-bold tracking-tight sm:text-4xl md:text-5xl">
          The Egg Debt Clock
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-center text-sm text-clock-muted">
          U.S. public debt, denominated in eggs — using EggDex&apos;s trusted average unit cost.
        </p>

        <div
          ref={cardRef}
          className="mt-12 rounded-3xl border border-white/10 bg-black/40 p-6 text-center shadow-2xl md:p-10"
        >
          <div className="mb-2 text-xs uppercase tracking-[0.2em] text-clock-muted">
            National debt in eggs
          </div>
          {eggsValue != null ? (
            <TickerNumber
              meterId="eggs"
              value={eggsValue}
              crackMeterId={crack?.meterId}
              crackCharIndex={crack?.charIndex}
              className="ticker-hero text-clock-digit"
              style={{ textShadow: '0 0 24px rgba(255,59,47,0.35)' }}
            />
          ) : (
            <span
              className="ticker ticker-hero text-clock-digit"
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
              <div className="mt-2 text-white/90">
                {usdValue != null ? (
                  <TickerNumber
                    meterId="usd"
                    value={usdValue}
                    crackMeterId={crack?.meterId}
                    crackCharIndex={crack?.charIndex}
                    className="ticker-sub"
                  />
                ) : (
                  '…'
                )}
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-widest text-clock-muted">
                Avg egg (trusted)
              </div>
              <div className="mt-2 text-yolk">
                {avgEggValue != null ? (
                  <TickerNumber
                    meterId="avg"
                    value={avgEggValue}
                    crackMeterId={crack?.meterId}
                    crackCharIndex={crack?.charIndex}
                    className="ticker-mid"
                  />
                ) : (
                  '…'
                )}
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-widest text-clock-muted">
                Eggs / citizen
              </div>
              <div className="mt-2 text-white/90">
                {perCitizenValue != null ? (
                  <TickerNumber
                    meterId="perCitizen"
                    value={perCitizenValue}
                    crackMeterId={crack?.meterId}
                    crackCharIndex={crack?.charIndex}
                    className="ticker-mid"
                  />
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
            <div className="mt-2 text-clock-digit">
              {perSecondValue != null ? (
                <TickerNumber
                  meterId="perSecond"
                  value={perSecondValue}
                  crackMeterId={crack?.meterId}
                  crackCharIndex={crack?.charIndex}
                  className="ticker-mid"
                />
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
