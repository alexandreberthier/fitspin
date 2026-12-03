import { describe, expect, it } from 'vitest'
import {
  buildRevolutions,
  findDeadCentres,
  interpolateGaps,
  median,
  smoothSeries,
  standardDeviation,
} from '../src/lib/cycle'

/** Ankle height like on the bike: y = centre + r·cos(phase); phase 0 = lowest point (largest y). */
function pedalling(revolutions: number, framesPerRev: number, start = 0): number[] {
  return Array.from({ length: revolutions * framesPerRev + 1 }, (_, i) => {
    const phase = (2 * Math.PI * (i + start)) / framesPerRev
    return 500 + 100 * Math.cos(phase)
  })
}

describe('smoothSeries', () => {
  it('keeps a constant series unchanged', () => {
    expect(smoothSeries([3, 3, 3, 3], 3)).toEqual([3, 3, 3, 3])
  })

  it('keeps straight lines unchanged', () => {
    const out = smoothSeries([0, 3, 6, 9, 12, 15], 5)
    out.forEach((v, i) => expect(v).toBeCloseTo(3 * i, 9))
  })

  it('does not flatten peaks (a parabola stays unchanged)', () => {
    const parabola = Array.from({ length: 9 }, (_, i) => 100 - (i - 4) ** 2 * 3)
    const out = smoothSeries(parabola, 5)
    out.forEach((v, i) => expect(v).toBeCloseTo(parabola[i], 9))
  })

  it('ignores missing values and keeps them missing', () => {
    expect(smoothSeries([0, null, 6, 6], 3)).toEqual([0, null, 6, 6])
  })

  it('reduces a single outlier', () => {
    const out = smoothSeries([0, 0, 50, 0, 0], 5)
    expect(out[2]).toBeCloseTo((50 * 17) / 35, 9) // Savitzky–Golay weights −3, 12, 17, 12, −3 (/35)
  })
})

describe('interpolateGaps', () => {
  it('fills short interior gaps linearly', () => {
    expect(interpolateGaps([0, null, null, 3], 2)).toEqual([0, 1, 2, 3])
  })

  it('leaves gaps longer than maxGap and border gaps untouched', () => {
    expect(interpolateGaps([0, null, null, null, 4], 2)).toEqual([0, null, null, null, 4])
    expect(interpolateGaps([null, 1, 2, null], 5)).toEqual([null, 1, 2, null])
  })
})

describe('findDeadCentres', () => {
  it('finds one BDC (largest y) and one TDC (smallest y) per revolution', () => {
    // Start a quarter revolution in, so the series does not begin at a dead centre.
    const y = pedalling(6, 30, 7)
    const { bdc, tdc } = findDeadCentres(y, 4)
    for (const i of bdc) expect(y[i]).toBeCloseTo(600, 0)
    for (const i of tdc) expect(y[i]).toBeCloseTo(400, 0)
    expect(bdc.length).toBeGreaterThanOrEqual(5)
    expect(tdc.length).toBeGreaterThanOrEqual(5)
    // dead centres are one revolution (30 frames) apart
    for (let k = 1; k < bdc.length; k++) expect(bdc[k] - bdc[k - 1]).toBe(30)
  })

  it('ignores stretches cut off by the start, the end or a gap', () => {
    const y: (number | null)[] = pedalling(3, 20, 0) // starts exactly at a BDC
    const { bdc } = findDeadCentres(y, 3)
    expect(bdc).not.toContain(0)
    expect(bdc).toContain(20)
    y[22] = null // gap inside the low stretch around the BDC at frame 20
    const withGap = findDeadCentres(y, 3)
    expect(withGap.bdc).not.toContain(20)
    expect(withGap.bdc).toContain(40)
  })

  it('suppresses short noise stretches', () => {
    const y = [0, 0, 0, 0, 10, 0, 0, 0, 0, 10, 10, 10, 10, 10, 0, 0, 0]
    const { bdc } = findDeadCentres(y, 3)
    expect(bdc).toEqual([9])
  })
})

describe('buildRevolutions', () => {
  it('pairs consecutive BDCs with the single TDC between them', () => {
    expect(buildRevolutions({ bdc: [10, 40, 70], tdc: [25, 55] })).toEqual([
      { start: 10, end: 40, tdc: 25 },
      { start: 40, end: 70, tdc: 55 },
    ])
  })

  it('drops revolutions without exactly one TDC', () => {
    expect(buildRevolutions({ bdc: [10, 40, 70], tdc: [25, 30, 80] })).toEqual([])
  })

  it('counts revolutions of a synthetic pedalling signal', () => {
    // 8 revolutions starting 7 frames in: BDCs at 23, 53, …, 233. The last one sits
    // too close to the end of the video (its low stretch is cut off) and is
    // dropped, so 7 BDCs remain -> 6 complete revolutions.
    const y = pedalling(8, 30, 7)
    expect(buildRevolutions(findDeadCentres(y, 4))).toHaveLength(6)
  })
})

describe('median and standardDeviation', () => {
  it('computes the median for odd and even counts', () => {
    expect(median([3, 1, 2])).toBe(2)
    expect(median([4, 1, 3, 2])).toBe(2.5)
    expect(median([])).toBeNaN()
  })

  it('computes the sample standard deviation', () => {
    expect(standardDeviation([2, 4, 4, 4, 5, 5, 7, 9])).toBeCloseTo(2.138, 3)
    expect(standardDeviation([5])).toBe(0)
  })
})
