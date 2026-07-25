import { Fragment, useEffect, useState, type CSSProperties, type RefObject } from 'react'
import { EGG_SPLATS, EGG_WHOLE } from '../lib/pixelSprites'
import { PixelSprite } from './PixelEgg'

const BURST_MIN_GAP_MS = 7000
const BURST_MAX_GAP_MS = 10_000
const THROW_STAGGER_MS = 130
const FLIGHT_MIN_MS = 720
const FLIGHT_MAX_MS = 900
const SPLAT_LIFE_MIN_MS = 1400
const SPLAT_LIFE_MAX_MS = 2100
const MAX_LIVE_EGGS = 9

interface TossEgg {
  id: number
  splat: number
  /** ms from burst start until the splat has fully faded. */
  lifeMs: number
  style: CSSProperties
}

function rand(min: number, max: number): number {
  return min + Math.random() * (max - min)
}

function randInt(min: number, max: number): number {
  return Math.floor(rand(min, max + 1))
}

/**
 * Builds one thrown egg: it starts below the viewport (as if lobbed from behind
 * the viewer), arcs up while shrinking away, and lands inside `target`.
 */
function makeEgg(id: number, target: DOMRect, delayMs: number): TossEgg {
  const fromX = window.innerWidth * rand(0.28, 0.72)
  const fromY = window.innerHeight + rand(60, 140)

  const toX = target.left + rand(0.08, 0.92) * target.width
  const toY = target.top + rand(0.12, 0.88) * target.height

  const dy = toY - fromY
  // Arc high enough to read as a lob, scaled to how far the egg travels.
  const peak = Math.max(90, Math.abs(dy) * rand(0.28, 0.45))

  const flightMs = Math.round(rand(FLIGHT_MIN_MS, FLIGHT_MAX_MS))
  const splatLifeMs = Math.round(rand(SPLAT_LIFE_MIN_MS, SPLAT_LIFE_MAX_MS))
  const eggSize = Math.round(rand(52, 74))
  const spin = Math.round(rand(200, 520)) * (randInt(0, 1) === 0 ? -1 : 1)

  return {
    id,
    splat: randInt(0, EGG_SPLATS.length - 1),
    lifeMs: delayMs + flightMs + splatLifeMs,
    style: {
      '--from-x': `${Math.round(fromX)}px`,
      '--from-y': `${Math.round(fromY)}px`,
      '--to-x': `${Math.round(toX)}px`,
      '--to-y': `${Math.round(toY)}px`,
      '--dy': `${Math.round(dy)}px`,
      '--apex': `${Math.round(dy - peak)}px`,
      '--flight': `${flightMs}ms`,
      '--delay': `${delayMs}ms`,
      '--spin': `${spin}deg`,
      '--scale-from': rand(1.5, 2.1).toFixed(2),
      '--scale-to': rand(0.42, 0.6).toFixed(2),
      '--egg-size': `${eggSize}px`,
      '--splat-size': `${Math.round(eggSize * rand(1.5, 2))}px`,
      '--splat-delay': `${delayMs + flightMs}ms`,
      '--splat-life': `${splatLifeMs}ms`,
    } as CSSProperties,
  }
}

interface EggTossProps {
  /** The element eggs should splat onto — usually the clock card. */
  targetRef: RefObject<HTMLElement | null>
  /** Held false until data has loaded so eggs never hit an empty card. */
  enabled: boolean
}

export function EggToss({ targetRef, enabled }: EggTossProps) {
  const [eggs, setEggs] = useState<TossEgg[]>([])
  const [allowed, setAllowed] = useState(false)

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => setAllowed(!query.matches)
    sync()
    query.addEventListener('change', sync)
    return () => query.removeEventListener('change', sync)
  }, [])

  useEffect(() => {
    if (!enabled || !allowed) return

    let cancelled = false
    let nextId = 0
    let burstTimer: number | undefined
    const cleanupTimers = new Set<number>()

    const throwBurst = () => {
      const target = targetRef.current?.getBoundingClientRect()

      if (target && target.width > 0) {
        const count = randInt(2, 3)
        const batch: TossEgg[] = []
        for (let i = 0; i < count; i += 1) {
          const delay = Math.round(i * THROW_STAGGER_MS + rand(0, 70))
          batch.push(makeEgg(nextId, target, delay))
          nextId += 1
        }

        setEggs((current) =>
          current.length >= MAX_LIVE_EGGS ? current : [...current, ...batch],
        )

        const ids = new Set(batch.map((egg) => egg.id))
        const lastAlive = Math.max(...batch.map((egg) => egg.lifeMs))
        const cleanup = window.setTimeout(() => {
          cleanupTimers.delete(cleanup)
          if (cancelled) return
          setEggs((current) => current.filter((egg) => !ids.has(egg.id)))
        }, lastAlive + 150)
        cleanupTimers.add(cleanup)
      }

      burstTimer = window.setTimeout(
        throwBurst,
        rand(BURST_MIN_GAP_MS, BURST_MAX_GAP_MS),
      )
    }

    burstTimer = window.setTimeout(throwBurst, rand(1400, 2800))

    return () => {
      cancelled = true
      window.clearTimeout(burstTimer)
      cleanupTimers.forEach((timer) => window.clearTimeout(timer))
      setEggs([])
    }
  }, [enabled, allowed, targetRef])

  if (!allowed || eggs.length === 0) return null

  return (
    <div className="egg-toss-layer" aria-hidden="true">
      {eggs.map((egg) => (
        <Fragment key={egg.id}>
          <div className="egg-toss-egg" style={egg.style}>
            <div className="egg-toss-lift">
              <div className="egg-toss-spin">
                <PixelSprite map={EGG_WHOLE} className="egg-toss-sprite" />
              </div>
            </div>
          </div>
          <div className="egg-toss-splat" style={egg.style}>
            <PixelSprite
              map={EGG_SPLATS[egg.splat]}
              className="egg-toss-splat-sprite"
            />
          </div>
        </Fragment>
      ))}
    </div>
  )
}
