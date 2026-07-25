import type { CSSProperties, ReactElement } from 'react'
import {
  CRACK_LINE,
  EGG_BOTTOM,
  EGG_TOP,
  EGG_WHOLE,
  EGG_YOLK,
  PIXEL_PALETTE,
  pixelMapWidth,
  type PixelMap,
} from '../lib/pixelSprites'

interface PixelRectsProps {
  map: PixelMap
  x?: number
  y?: number
}

/** Emits one rect per horizontal run of same-colored pixels. */
export function PixelRects({ map, x = 0, y = 0 }: PixelRectsProps) {
  const rects: ReactElement[] = []

  map.forEach((row, rowIndex) => {
    let col = 0
    while (col < row.length) {
      const ch = row[col]
      const fill = PIXEL_PALETTE[ch]
      if (!fill) {
        col += 1
        continue
      }
      let run = 1
      while (col + run < row.length && row[col + run] === ch) run += 1
      rects.push(
        <rect
          key={`${rowIndex}-${col}`}
          x={x + col}
          y={y + rowIndex}
          width={run}
          height={1}
          fill={fill}
        />,
      )
      col += run
    }
  })

  return <>{rects}</>
}

interface PixelSpriteProps {
  map: PixelMap
  className?: string
  style?: CSSProperties
}

export function PixelSprite({ map, className, style }: PixelSpriteProps) {
  return (
    <svg
      className={className}
      style={style}
      viewBox={`0 0 ${pixelMapWidth(map)} ${map.length}`}
      shapeRendering="crispEdges"
      aria-hidden="true"
      focusable="false"
    >
      <PixelRects map={map} />
    </svg>
  )
}

/**
 * The digit-to-egg crack. Groups are animated by index.css over
 * --egg-crack-duration: wobble, crack line, shell split, yolk swell, fade.
 */
export function EggCrackSprite() {
  return (
    <svg
      className="egg-crack-svg"
      viewBox="0 0 12 17"
      shapeRendering="crispEdges"
      aria-hidden="true"
      focusable="false"
    >
      <g className="egg-crack-whole">
        <PixelRects map={EGG_WHOLE} />
      </g>
      <g className="egg-crack-cracked">
        <g className="egg-crack-yolk">
          <PixelRects map={EGG_YOLK} x={1} y={5} />
        </g>
        <g className="egg-crack-bottom">
          <PixelRects map={EGG_BOTTOM} y={8} />
        </g>
        <g className="egg-crack-top">
          <PixelRects map={EGG_TOP} />
        </g>
      </g>
      <g className="egg-crack-line">
        <PixelRects map={CRACK_LINE} y={7} />
      </g>
    </svg>
  )
}
