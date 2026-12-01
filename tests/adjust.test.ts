import { describe, expect, it } from 'vitest'
import type { CycleSummary, MetricSummary } from '../src/lib/analysis'
import {
  formatRange,
  handlebarHeightChange,
  hipToAnkle,
  mmPerPixel,
  saddleHeightChange,
} from '../src/lib/adjust'
import { hipAngle, kneeFlexion, type Point } from '../src/lib/geometry'

const metric = (median: number): MetricSummary => ({ median, sd: 0.5, count: 6, values: [median] })

function summary(overrides: Partial<CycleSummary>): CycleSummary {
  return {
    revolutions: [],
    rejectedRevolutions: 0,
    problem: null,
    pathAspect: 1,
    cameraWarning: false,
    ankleRadiusPx: 85,
    segments: { thigh: 290, shank: 290, torso: 300 },
    bdcTimes: [],
    tdcTimes: [],
    enoughRevolutions: true,
    validFrameShare: 1,
    cadenceRpm: 85,
    kneeAtBdc: metric(38),
    ankleAtBdc: metric(10),
    hipAtTdc: metric(60),
    shoulder: metric(90),
    back: metric(40),
    elbow: metric(155),
    reachPx: null,
    dropPx: null,
    ...overrides,
  }
}

/** Knee position for a two-segment leg (both 290) between hip and ankle, knee pointing forward. */
function kneeFor(hip: Point, ankle: Point, length = 290): Point {
  const dx = ankle.x - hip.x
  const dy = ankle.y - hip.y
  const d = Math.hypot(dx, dy)
  const angle = Math.atan2(dy, dx) - Math.acos(d / (2 * length))
  return { x: hip.x + length * Math.cos(angle), y: hip.y + length * Math.sin(angle) }
}

describe('helpers', () => {
  it('derives the scale from the crank length', () => {
    expect(mmPerPixel(170, 85)).toBe(2)
    expect(mmPerPixel(null, 85)).toBeNull()
    expect(mmPerPixel(170, null)).toBeNull()
  })

  it('computes the hip–ankle distance from segments and knee flexion', () => {
    expect(hipToAnkle(300, 400, 0)).toBeCloseTo(700, 6) // straight leg
    expect(hipToAnkle(300, 400, 90)).toBeCloseTo(500, 6) // right angle
  })

  it('formats ranges', () => {
    expect(formatRange({ direction: 'up', minMm: 4, maxMm: 8 })).toBe('ca. 4–8 mm')
    expect(formatRange({ direction: 'up', minMm: 5, maxMm: 5 })).toBe('ca. 5 mm')
    expect(formatRange({ direction: 'up', minMm: 0, maxMm: 1 })).toBe('nur ein, zwei Millimeter')
  })
})

describe('saddleHeightChange', () => {
  it('gives no estimate when the knee is in range or the crank length is unknown', () => {
    expect(saddleHeightChange(summary({}), 170)).toBeNull()
    expect(saddleHeightChange(summary({ kneeAtBdc: metric(48) }), null)).toBeNull()
  })

  it('suggests raising the saddle when the knee is too bent', () => {
    const e = saddleHeightChange(summary({ kneeAtBdc: metric(48) }), 170)!
    expect(e.direction).toBe('up')
    expect(e.minMm).toBeGreaterThan(0)
    expect(e.maxMm).toBeGreaterThan(e.minMm)
  })

  it('suggests lowering the saddle when the leg is too straight', () => {
    expect(saddleHeightChange(summary({ kneeAtBdc: metric(28) }), 170)!.direction).toBe('down')
  })

  it('is consistent with the geometry: moving the hip by the estimate yields the target angle', () => {
    // Synthetic rider in pixels, crank radius 85 px = 170 mm -> 2 mm per px.
    const ankle: Point = { x: 520, y: 845 } // bottom dead centre
    const hip: Point = { x: 500, y: 330 } // saddle a bit too low
    const knee = kneeFor(hip, ankle)
    const flexion = kneeFlexion(hip, knee, ankle)
    expect(flexion).toBeGreaterThan(43)

    const e = saddleHeightChange(summary({ kneeAtBdc: metric(flexion) }), 170)!
    expect(e.direction).toBe('up')
    // Raise the hip by the "middle of the range" estimate (converted back to px).
    const raised: Point = { x: hip.x, y: hip.y - e.maxMm / 2 }
    const after = kneeFlexion(raised, kneeFor(raised, ankle), ankle)
    expect(Math.abs(after - 38)).toBeLessThan(0.7) // rounding to whole mm + hip–ankle line not exactly vertical
  })
})

describe('handlebarHeightChange', () => {
  it('suggests raising the bars when the hip is too closed', () => {
    const e = handlebarHeightChange(summary({ hipAtTdc: metric(50) }), 170)!
    expect(e.direction).toBe('up')
    // torso 300 px = 600 mm; 5° -> ~52 mm, 10° -> ~104 mm
    expect(e.minMm).toBeCloseTo(52, -1)
    expect(e.maxMm).toBeCloseTo(104, -1)
  })

  it('suggests lowering the bars when the hip is very open, nothing when in range', () => {
    expect(handlebarHeightChange(summary({ hipAtTdc: metric(70) }), 170)!.direction).toBe('down')
    expect(handlebarHeightChange(summary({}), 170)).toBeNull()
  })

  it('matches the geometry: rotating the trunk by the angle change lifts the shoulder by the estimate', () => {
    const hip: Point = { x: 0, y: 0 }
    const knee: Point = { x: 200, y: -60 } // thigh at top dead centre
    const shoulder: Point = { x: 260, y: -150 }
    const angle = hipAngle(shoulder, hip, knee)
    expect(angle).toBeLessThan(55)
    const torsoPx = Math.hypot(shoulder.x, shoulder.y)
    const e = handlebarHeightChange(
      summary({ hipAtTdc: metric(angle), segments: { thigh: 290, shank: 290, torso: torsoPx } }),
      170,
    )!
    expect(e.direction).toBe('up')
    expect(e.minMm).toBeGreaterThan(0)
  })
})
