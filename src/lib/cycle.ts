// Time-series helpers: smoothing, gap filling, dead-centre and revolution detection.
// Series are arrays with one value per sampled frame; `null` = no valid value.

export type Series = (number | null)[]

/**
 * Centred moving average. Missing values (null) are ignored in the window;
 * a missing value stays missing (it is not invented by smoothing).
 */
export function smoothSeries(values: Series, window: number): Series {
  const half = Math.floor(window / 2)
  return values.map((value, i) => {
    if (value === null) return null
    let sum = 0
    let count = 0
    for (let j = Math.max(0, i - half); j <= Math.min(values.length - 1, i + half); j++) {
      const v = values[j]
      if (v !== null) {
        sum += v
        count++
      }
    }
    return sum / count
  })
}

/** Linearly interpolates interior gaps of at most `maxGap` missing values. */
export function interpolateGaps(values: Series, maxGap: number): Series {
  const out = [...values]
  let i = 0
  while (i < out.length) {
    if (out[i] !== null) {
      i++
      continue
    }
    const start = i
    while (i < out.length && out[i] === null) i++
    const end = i // first non-null after the gap (or length)
    const before = out[start - 1]
    const after = out[end]
    const gap = end - start
    if (start > 0 && end < out.length && gap <= maxGap && before != null && after != null) {
      for (let k = 0; k < gap; k++) {
        out[start + k] = before + ((after - before) * (k + 1)) / (gap + 1)
      }
    }
  }
  return out
}

export interface DeadCentres {
  /** Frame indices of bottom dead centres (largest y = lowest point in the image). */
  bdc: number[]
  /** Frame indices of top dead centres (smallest y = highest point in the image). */
  tdc: number[]
}

/**
 * Finds dead centres in the vertical position (image y, pointing down) of the
 * ankle. The signal is split at its mean: every continuous stretch below the
 * mean (foot low, y large) contains one bottom dead centre at its maximum,
 * every stretch above it one top dead centre at its minimum. Stretches shorter
 * than `minSegment` frames or interrupted by missing values are ignored.
 */
export function findDeadCentres(y: Series, minSegment: number): DeadCentres {
  const valid = y.filter((v): v is number => v !== null)
  const result: DeadCentres = { bdc: [], tdc: [] }
  if (valid.length === 0) return result
  const mean = valid.reduce((a, b) => a + b, 0) / valid.length

  let i = 0
  while (i < y.length) {
    const v = y[i]
    if (v === null) {
      i++
      continue
    }
    const low = v > mean
    const start = i
    let complete = true
    while (i < y.length) {
      const w = y[i]
      if (w === null) {
        complete = false
        break
      }
      if (w > mean !== low) break
      i++
    }
    const end = i // exclusive
    // A stretch touching the start/end of the series or a gap may be cut off -> its extreme is unreliable.
    const touchesBorder = start === 0 || end >= y.length || y[start - 1] === null
    if (complete && !touchesBorder && end - start >= minSegment) {
      let best = start
      for (let k = start + 1; k < end; k++) {
        const value = y[k] as number
        const bestValue = y[best] as number
        if (low ? value > bestValue : value < bestValue) best = k
      }
      ;(low ? result.bdc : result.tdc).push(best)
    }
  }
  return result
}

/** One crank revolution, from one bottom dead centre to the next. */
export interface Revolution {
  /** Frame index of the BDC that starts the revolution. */
  start: number
  /** Frame index of the next BDC (exclusive end). */
  end: number
  /** Frame index of the TDC within this revolution. */
  tdc: number
}

/**
 * Builds revolutions from consecutive bottom dead centres. Only revolutions
 * that contain exactly one top dead centre are kept; others indicate a
 * detection problem (e.g. a missed dead centre) and are dropped.
 */
export function buildRevolutions({ bdc, tdc }: DeadCentres): Revolution[] {
  const revolutions: Revolution[] = []
  for (let i = 0; i + 1 < bdc.length; i++) {
    const start = bdc[i]
    const end = bdc[i + 1]
    const inside = tdc.filter((t) => t > start && t < end)
    if (inside.length === 1) revolutions.push({ start, end, tdc: inside[0] })
  }
  return revolutions
}

export function median(values: number[]): number {
  if (values.length === 0) return NaN
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

/** Sample standard deviation (n − 1). 0 for fewer than two values. */
export function standardDeviation(values: number[]): number {
  if (values.length < 2) return 0
  const mean = values.reduce((a, b) => a + b, 0) / values.length
  const variance = values.reduce((sum, v) => sum + (v - mean) ** 2, 0) / (values.length - 1)
  return Math.sqrt(variance)
}
