import type { Range } from '../config'
import { formatDegrees } from '../lib/format'

interface Props {
  /** Measured median. */
  value: number
  /** Spread (standard deviation) shown as a faint bar around the value. */
  spread: number
  range?: Range
  target?: number
}

/**
 * Horizontal scale: reference range as a green band (or a target tick),
 * the measured median as a dot, the spread as a faint bar around it.
 */
export function RangeBar({ value, spread, range, target }: Props) {
  const refLo = range?.min ?? target ?? value
  const refHi = range?.max ?? target ?? value
  const width = Math.max(refHi - refLo, 10)
  const lo = Math.min(refLo, value - spread) - width * 0.6
  const hi = Math.max(refHi, value + spread) + width * 0.6
  const pos = (v: number) => `${((v - lo) / (hi - lo)) * 100}%`

  return (
    <div className="relative mt-8 mb-6 h-2.5" aria-hidden="true">
      <div className="absolute inset-0 rounded-full bg-line" />
      {range && (
        <>
          <div
            className="absolute inset-y-0 rounded-full bg-leaf-soft ring-1 ring-deep/25"
            style={{ left: pos(range.min), width: `calc(${pos(range.max)} - ${pos(range.min)})` }}
          />
          <span className="absolute top-4 -translate-x-1/2 text-xs text-ink-soft" style={{ left: pos(range.min) }}>
            {range.min}°
          </span>
          <span className="absolute top-4 -translate-x-1/2 text-xs text-ink-soft" style={{ left: pos(range.max) }}>
            {range.max}°
          </span>
        </>
      )}
      {target !== undefined && !range && (
        <>
          <div className="absolute -inset-y-1 w-0.5 -translate-x-1/2 rounded bg-deep" style={{ left: pos(target) }} />
          <span className="absolute top-4 -translate-x-1/2 text-xs text-ink-soft" style={{ left: pos(target) }}>
            ca. {target}°
          </span>
        </>
      )}
      {spread > 0 && (
        <div
          className="absolute inset-y-0.5 rounded-full bg-brand/35"
          style={{ left: pos(value - spread), width: `calc(${pos(value + spread)} - ${pos(value - spread)})` }}
        />
      )}
      <div
        className="absolute top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-ink bg-brand"
        style={{ left: pos(value) }}
      />
      <span
        className="absolute -top-7 -translate-x-1/2 font-display text-sm font-bold whitespace-nowrap"
        style={{ left: pos(value) }}
      >
        {formatDegrees(value)}
      </span>
    </div>
  )
}
