import { describe, expect, it } from 'vitest'
import { buildFindings, rate, type CycleSummary, type MetricSummary } from '../src/lib/analysis'

const metric = (median: number): MetricSummary => ({ median, sd: 1, count: 6, values: [median] })

function summary(overrides: Partial<CycleSummary> = {}): CycleSummary {
  return {
    revolutions: [],
    rejectedRevolutions: 0,
    problem: null,
    pathAspect: 1,
    cameraWarning: false,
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
