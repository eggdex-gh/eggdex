import { memo, useEffect, useRef, useState, type CSSProperties } from 'react'
import { EggCrackSprite } from './PixelEgg'

/** Boot scramble: cells settle left-to-right, finishing ~900ms after first paint. */
const BOOT_SETTLE_MS = 380
const BOOT_STAGGER_MS = 40
const BOOT_FRAME_MS = 55

function isDigit(ch: string): boolean {
  return ch >= '0' && ch <= '9'
}

function randomDigit(): string {
  return String(Math.floor(Math.random() * 10))
}

interface TickerCellProps {
  ch: string
  cracking: boolean
}

/**
 * One digit window. Keeps the previous glyph so a change can roll the old one
 * out of the top while the new one rises in from below.
 */
const TickerCell = memo(function TickerCell({ ch, cracking }: TickerCellProps) {
  const [roll, setRoll] = useState({ ch, prev: ch, seq: 0 })

  if (roll.ch !== ch) {
    setRoll((r) => ({ ch, prev: r.ch, seq: r.seq + 1 }))
  }

  return (
    <span className="ticker-cell">
      <span className={cracking ? 'ticker-window ticker-window-cracking' : 'ticker-window'}>
        <span key={roll.seq} className={roll.seq === 0 ? 'ticker-roll' : 'ticker-roll ticker-roll-active'}>
          <span className="ticker-glyph">{roll.prev}</span>
          <span className="ticker-glyph">{roll.ch}</span>
        </span>
      </span>
      {cracking && (
        <span className="egg-crack-holder">
          <EggCrackSprite />
        </span>
      )}
    </span>
  )
})

/** Elapsed boot time, sampled slowly; null once the scramble has finished. */
function useBootProgress(totalMs: number): number | null {
  const totalRef = useRef(totalMs)
  totalRef.current = totalMs
  const [elapsed, setElapsed] = useState<number | null>(0)

  useEffect(() => {
    const start = performance.now()
    const id = window.setInterval(() => {
      const next = performance.now() - start
      if (next >= totalRef.current) {
        window.clearInterval(id)
        setElapsed(null)
      } else {
        setElapsed(next)
      }
    }, BOOT_FRAME_MS)
    return () => window.clearInterval(id)
  }, [])

  return elapsed
}

interface TickerNumberProps {
  /** Identifies this meter to the page-level crack scheduler. */
  meterId: string
  value: string
  crackMeterId?: string | null
  crackCharIndex?: number | null
  className?: string
  style?: CSSProperties
}

/**
 * Renders a formatted number as pixel ticker cells: digits roll on change, a
 * load-time scramble settles left-to-right, and any single digit can be
 * replaced by a cracking egg.
 */
export function TickerNumber({
  meterId,
  value,
  crackMeterId,
  crackCharIndex,
  className,
  style,
}: TickerNumberProps) {
  const chars = [...value]
  const elapsed = useBootProgress(BOOT_SETTLE_MS + chars.length * BOOT_STAGGER_MS)
  const booting = elapsed != null

  return (
    <span className={className ? `ticker ${className}` : 'ticker'} style={style} aria-label={value}>
      <span aria-hidden="true">
        {chars.map((ch, i) => {
          if (!isDigit(ch)) {
            const narrow = ch === ',' || ch === '.'
            return (
              <span
                key={i}
                className={narrow ? 'ticker-sep ticker-sep-narrow' : 'ticker-sep'}
              >
                {ch}
              </span>
            )
          }
          const settleAt = BOOT_SETTLE_MS + i * BOOT_STAGGER_MS
          const shown = elapsed != null && elapsed < settleAt ? randomDigit() : ch
          const cracking =
            !booting && crackMeterId === meterId && crackCharIndex === i
          return <TickerCell key={i} ch={shown} cracking={cracking} />
        })}
      </span>
    </span>
  )
}
