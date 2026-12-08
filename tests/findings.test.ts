import { describe, expect, it } from 'vitest'
import {
  alsoRated,
  buildFindings,
  isBorderline,
  needsAdjustment,
  rate,
  type CycleSummary,
  type Finding,
  type MetricSummary,
} from '../src/lib/analysis'
import { handlebarDirection } from '../src/lib/references'
import { findingStatus } from '../src/lib/status'

const metric = (median: number, sd = 1): MetricSummary => ({ median, sd, count: 6, values: [median] })

function summary(overrides: Partial<CycleSummary> = {}): CycleSummary {
  return {
    revolutions: [],
    rejectedRevolutions: 0,
    problem: null,
    ankleRadiusPx: null,
    segments: { thigh: null, shank: null, torso: null },
    bdcTimes: [],
    tdcTimes: [],
    enoughRevolutions: true,
    validFrameShare: 1,
    cadenceRpm: 85,
    kneeAtBdc: metric(38),
    ankleAtBdc: metric(10),
    hipAtTdc: metric(60),
    shoulder: metric(88),
    back: metric(40),
    elbow: metric(155),
    reachPx: null,
    dropPx: null,
    ...overrides,
  }
}

const finding = (s: CycleSummary, id: string) => buildFindings(s, 'road').find((f) => f.id === id)!

describe('rate', () => {
  it('treats the bounds as inside the range', () => {
    const range = { min: 33, max: 43 }
    expect(rate(33, range)).toBe('ok')
    expect(rate(43, range)).toBe('ok')
    expect(rate(32.9, range)).toBe('low')
    expect(rate(43.1, range)).toBe('high')
  })
})

describe('buildFindings', () => {
  it('gives no recommendations with too few revolutions or another problem', () => {
    expect(buildFindings(summary({ enoughRevolutions: false, problem: 'too-few' }))).toEqual([])
    expect(buildFindings(summary({ problem: 'not-pedalling' }))).toEqual([])
  })

  it('rates all values in range as ok', () => {
    const findings = buildFindings(summary(), 'road')
    const rated = findings.filter((f) => ['knee', 'hip', 'ankle'].includes(f.id))
    expect(rated.every((f) => f.rating === 'ok')).toBe(true)
    // back and elbow have no reference for road bikes: information only
    expect(findings.find((f) => f.id === 'back')!.rating).toBe('info')
    expect(findings.find((f) => f.id === 'elbow')!.rating).toBe('info')
  })

  it('suggests a lower saddle when the knee is too straight at BDC', () => {
    const f = finding(summary({ kneeAtBdc: metric(28) }), 'knee')
    expect(f.rating).toBe('low')
    expect(f.text).toContain('tiefer')
  })

  it('suggests a higher saddle when the knee is too bent at BDC', () => {
    const f = finding(summary({ kneeAtBdc: metric(48) }), 'knee')
    expect(f.rating).toBe('high')
    expect(f.text).toContain('höher')
  })

  it('uses the ankle only as supporting evidence', () => {
    expect(finding(summary({ kneeAtBdc: metric(28), ankleAtBdc: metric(25) }), 'ankle').text).toContain(
      'zu hohen Sattel',
    )
    expect(finding(summary({ ankleAtBdc: metric(25) }), 'ankle').text).toContain('Tretstil')
  })

  it('never rates the shoulder (no tolerance defined)', () => {
    expect(finding(summary({ shoulder: metric(120) }), 'shoulder').rating).toBe('info')
  })

  it('rates the hip angle only for road bikes', () => {
    const other = buildFindings(summary({ hipAtTdc: metric(80) }), 'trekking').find((f) => f.id === 'hip')!
    expect(other.rating).toBe('info')
    expect(other.text).toContain('kein belegter Richtwert')
    const unknown = buildFindings(summary({ hipAtTdc: metric(80) })).find((f) => f.id === 'hip')!
    expect(unknown.rating).toBe('info')
    expect(unknown.text).toContain('Dein Rad')
    expect(finding(summary({ hipAtTdc: metric(80) }), 'hip').rating).toBe('high')
  })

  it('marks missing values as not measurable', () => {
    const f = finding(summary({ hipAtTdc: null }), 'hip')
    expect(f.rating).toBeNull()
    expect(f.text).toContain('Nicht messbar')
  })
})

describe('triathlon / time-trial bikes', () => {
  const tt = (s: CycleSummary, id: string) => buildFindings(s, 'tt').find((f) => f.id === id)!

  it('rates back and shoulder angle against the aero ranges, hip only as information', () => {
    const s = summary({ back: metric(15), shoulder: metric(85), hipAtTdc: metric(45) })
    expect(tt(s, 'back').rating).toBe('ok')
    expect(tt(s, 'shoulder').rating).toBe('ok')
    expect(tt(s, 'hip').rating).toBe('info')
  })

  it('suggests lower arm pads for a steep back and pad position changes for the shoulder', () => {
    expect(tt(summary({ back: metric(28) }), 'back').text).toContain('tiefer')
    expect(tt(summary({ shoulder: metric(100) }), 'shoulder').text).toContain('näher')
    expect(tt(summary({ shoulder: metric(70) }), 'shoulder').text).toContain('nach vorne')
  })
})


describe('mountain bike, trekking and gravel references', () => {
  const find = (s: CycleSummary, bike: Parameters<typeof buildFindings>[1], id: string) =>
    buildFindings(s, bike).find((f) => f.id === id)!

  it('rates hip, back and shoulder against the MTB ranges (Scoz et al. 2021)', () => {
    const s = summary({ hipAtTdc: metric(70), back: metric(55), shoulder: metric(65) })
    expect(find(s, 'mtb', 'hip')).toMatchObject({ rating: 'ok', range: { min: 66, max: 76 } })
    expect(find(s, 'mtb', 'back')).toMatchObject({ rating: 'ok', range: { min: 50, max: 65 } })
    expect(find(s, 'mtb', 'shoulder')).toMatchObject({ rating: 'ok', range: { min: 60, max: 70 } })
    expect(find(summary({ back: metric(40) }), 'mtb', 'back').text).toContain('höherer Lenker')
  })

  it('rates only the shoulder for trekking bikes (ADAC 70–90°)', () => {
    const s = summary({ shoulder: metric(95), hipAtTdc: metric(80), back: metric(60) })
    expect(find(s, 'trekking', 'shoulder')).toMatchObject({ rating: 'high' })
    expect(find(s, 'trekking', 'shoulder').text).toContain('näher')
    expect(find(s, 'trekking', 'hip').rating).toBe('info')
    expect(find(s, 'trekking', 'back').rating).toBe('info')
  })

  it('shows upper-body values for gravel bikes as information only', () => {
    const s = summary({ shoulder: metric(95), hipAtTdc: metric(80), back: metric(60) })
    for (const id of ['hip', 'back', 'shoulder']) expect(find(s, 'gravel', id).rating).toBe('info')
    expect(find(s, 'gravel', 'knee').rating).toBe('ok') // knee is rated for every bike
  })
})

describe('borderline values', () => {
  const range = { min: 33, max: 43 }

  it('is borderline when a bound lies within median ± spread, on either side', () => {
    expect(isBorderline({ median: 31, sd: 2.5 }, range)).toBe(true) // just below
    expect(isBorderline({ median: 34, sd: 1.5 }, range)).toBe(true) // inside, close to the lower bound
    expect(isBorderline({ median: 44, sd: 1 }, range)).toBe(true) // exactly one spread above
    expect(isBorderline({ median: 38, sd: 2 }, range)).toBe(false)
    expect(isBorderline({ median: 28, sd: 2 }, range)).toBe(false) // clearly outside
    expect(isBorderline({ median: 33, sd: Number.NaN }, range)).toBe(true) // on the bound itself
  })

  it('suggests a second measurement instead of a new saddle height for a borderline knee', () => {
    const f = finding(summary({ kneeAtBdc: metric(31.5, 2) }), 'knee')
    expect(f).toMatchObject({ rating: 'low', borderline: true })
    expect(f.text).toContain('knapp unter')
    expect(f.text).toContain('nachmessen')
    expect(needsAdjustment(f)).toBe(false)
    // clearly outside: adjustment as before
    const clear = finding(summary({ kneeAtBdc: metric(28, 2) }), 'knee')
    expect(clear.borderline).toBe(false)
    expect(needsAdjustment(clear)).toBe(true)
  })

  it('warns which way not to go for a knee inside the range but close to a bound', () => {
    const nearLow = finding(summary({ kneeAtBdc: metric(34, 2) }), 'knee')
    expect(nearLow).toMatchObject({ rating: 'ok', borderline: true })
    expect(nearLow.text).toContain('höher sollte der Sattel aber nicht')
    const nearHigh = finding(summary({ kneeAtBdc: metric(42, 2) }), 'knee')
    expect(nearHigh.text).toContain('tiefer sollte der Sattel aber nicht')
  })

  it('does not let the ankle support a borderline knee', () => {
    const s = summary({ kneeAtBdc: metric(31.5, 2), ankleAtBdc: metric(25) })
    expect(finding(s, 'ankle').text).toContain('Tretstil')
  })

  it('marks borderline upper-body values and asks for a second measurement', () => {
    const hip = finding(summary({ hipAtTdc: metric(66, 2) }), 'hip') // road: 55–65°
    expect(hip).toMatchObject({ rating: 'high', borderline: true })
    expect(hip.text).toMatch(/^Der Wert liegt nur knapp über dem Richtwert/)
    expect(needsAdjustment(hip)).toBe(false)
    const inside = finding(summary({ hipAtTdc: metric(64, 2) }), 'hip')
    expect(inside).toMatchObject({ rating: 'ok', borderline: true })
    expect(inside.text).toContain('nah an der Grenze')
  })
})

describe('alsoRated', () => {
  it('lists rated values besides the knee, without the ankle and information-only values', () => {
    const findings = buildFindings(summary({ ankleAtBdc: metric(25), hipAtTdc: metric(70) }), 'road')
    // knee ok (shown separately), hip high (rated), ankle high (not listed), shoulder/back/elbow info
    expect(alsoRated(findings).map((f) => f.id)).toEqual(['hip'])
    expect(alsoRated(buildFindings(summary()))).toEqual([])
  })

  it('never lists unmeasurable values', () => {
    const findings: Finding[] = buildFindings(summary({ hipAtTdc: null }), 'road')
    expect(alsoRated(findings)).toEqual([])
  })
})

describe('optional values (more upright than the reference)', () => {
  it('turns a clearly upright road hip angle into a tip, not a step', () => {
    const hip = finding(summary({ hipAtTdc: metric(72) }), 'hip') // road: 55–65°
    expect(hip).toMatchObject({ rating: 'high', optional: true })
    expect(needsAdjustment(hip)).toBe(false)
    expect(findingStatus(hip.rating!, hip.borderline, hip.optional).label).toBe('aufrecht – für Komfort ok')
    expect(handlebarDirection(buildFindings(summary({ hipAtTdc: metric(72) }), 'road'))).toBeNull()
  })

  it('still asks for a change when the hip is too closed', () => {
    const hip = finding(summary({ hipAtTdc: metric(48) }), 'hip')
    expect(hip).toMatchObject({ rating: 'low', optional: false })
    expect(needsAdjustment(hip)).toBe(true)
    expect(handlebarDirection(buildFindings(summary({ hipAtTdc: metric(48) }), 'road'))).toBe('up')
  })

  it('treats an upright MTB back as optional', () => {
    const back = buildFindings(summary({ back: metric(75) }), 'mtb').find((f) => f.id === 'back')!
    expect(back).toMatchObject({ rating: 'high', optional: true })
    expect(needsAdjustment(back)).toBe(false)
  })
})
