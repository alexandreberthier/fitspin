import { describe, expect, it } from 'vitest'
import { computeFrameAngles, summariseCycles } from '../src/lib/analysis'
import { hipAngle, kneeFlexion, type Point } from '../src/lib/geometry'
import { LANDMARK_INDEX, type Landmark, type PoseFrame } from '../src/pose/landmarks'

// Synthetic rider, right side, in a 1000×1000 px video (y pointing down).
const SIZE = 1000
const HIP: Point = { x: 500, y: 300 }
const SHOULDER: Point = { x: 750, y: 120 }
const ELBOW: Point = { x: 760, y: 330 }
const CRANK: Point = { x: 520, y: 760 }
const CRANK_RADIUS = 85
const THIGH = 290
const SHANK = 290
const FPS = 30
const FRAMES_PER_REV = 60 // 30 rpm, so the dead centres fall exactly on frames

/** Ankle on the crank circle; phase 0 = bottom dead centre. */
function anklePosition(phase: number): Point {
  return { x: CRANK.x + CRANK_RADIUS * Math.sin(phase), y: CRANK.y + CRANK_RADIUS * Math.cos(phase) }
}

/** Two-link inverse kinematics, knee pointing forward (+x). */
function kneePosition(ankle: Point): Point {
  const dx = ankle.x - HIP.x
  const dy = ankle.y - HIP.y
  const d = Math.hypot(dx, dy)
  const base = Math.atan2(dy, dx)
  const offset = Math.acos((THIGH ** 2 + d ** 2 - SHANK ** 2) / (2 * THIGH * d))
  const angle = base - offset // rotate towards +x (forward)
  return { x: HIP.x + THIGH * Math.cos(angle), y: HIP.y + THIGH * Math.sin(angle) }
}

function makeFrames(
  revolutions: number,
  visibility = 0.95,
  startPhaseFrames = 13,
  framesPerRev = FRAMES_PER_REV,
): PoseFrame[] {
  return Array.from({ length: revolutions * framesPerRev }, (_, i) => {
    const phase = (2 * Math.PI * (i + startPhaseFrames)) / framesPerRev
    const ankle = anklePosition(phase)
    const knee = kneePosition(ankle)
    const foot = { x: ankle.x + 90, y: ankle.y + 20 }
    const heel = { x: ankle.x - 30, y: ankle.y + 20 }
    const landmarks: Landmark[] = Array.from({ length: 33 }, () => ({ x: 0, y: 0, visibility: 0.1 }))
    const set = (index: number, p: Point) => (landmarks[index] = { x: p.x / SIZE, y: p.y / SIZE, visibility })
    const idx = LANDMARK_INDEX.right
    set(idx.shoulder, SHOULDER)
    set(idx.elbow, ELBOW)
    set(idx.wrist, { x: 900, y: 420 })
    set(idx.hip, HIP)
    set(idx.knee, knee)
    set(idx.ankle, ankle)
    set(idx.heel, heel)
    set(idx.footIndex, foot)
    return { time: i / FPS, landmarks }
  })
}

const bdcAnkle = anklePosition(0)
const expectedKneeAtBdc = kneeFlexion(HIP, kneePosition(bdcAnkle), bdcAnkle)
const tdcAnkle = anklePosition(Math.PI)
const expectedHipAtTdc = hipAngle(SHOULDER, HIP, kneePosition(tdcAnkle))

it('synthetic rider has realistic angles', () => {
  expect(expectedKneeAtBdc).toBeGreaterThan(35)
  expect(expectedKneeAtBdc).toBeLessThan(45)
})

describe('computeFrameAngles', () => {
  it('computes plausible angles for valid frames', () => {
    const angles = computeFrameAngles(makeFrames(2), 'right', SIZE, SIZE)
    expect(angles.every((a) => a.valid)).toBe(true)
    expect(angles.every((a) => a.knee !== null && a.hip !== null && a.shoulder !== null)).toBe(true)
  })

  it('discards frames with low visibility at hip, knee or ankle', () => {
    const frames = makeFrames(1)
    frames[10].landmarks![LANDMARK_INDEX.right.knee].visibility = 0.5
    frames[11].landmarks = null
    const angles = computeFrameAngles(frames, 'right', SIZE, SIZE)
    expect(angles[10]).toMatchObject({ valid: false, knee: null })
    expect(angles[11]).toMatchObject({ valid: false, knee: null })
    expect(angles[12].valid).toBe(true)
  })

  it('only blanks the shoulder angle when the elbow is not visible', () => {
    const frames = makeFrames(1)
    frames[5].landmarks![LANDMARK_INDEX.right.elbow].visibility = 0.2
    const angles = computeFrameAngles(frames, 'right', SIZE, SIZE)
    expect(angles[5].valid).toBe(true)
    expect(angles[5].shoulder).toBeNull()
    expect(angles[5].knee).not.toBeNull()
  })
})

describe('summariseCycles', () => {
  const angles = computeFrameAngles(makeFrames(7), 'right', SIZE, SIZE)
  const summary = summariseCycles(angles)

  it('finds enough revolutions and the cadence', () => {
    expect(summary.revolutions.length).toBeGreaterThanOrEqual(5)
    expect(summary.enoughRevolutions).toBe(true)
    expect(summary.cadenceRpm).toBeCloseTo(30, 5)
  })

  it('reports the knee flexion at BDC and the hip angle at TDC', () => {
    expect(Math.abs(summary.kneeAtBdc!.median - expectedKneeAtBdc)).toBeLessThan(0.5)
    expect(Math.abs(summary.hipAtTdc!.median - expectedHipAtTdc)).toBeLessThan(0.5)
    expect(summary.kneeAtBdc!.sd).toBeLessThan(0.01)
  })

  it('keeps the values at a high cadence (smoothing must not flatten the extremes)', () => {
    // 90 rpm at 30 fps = 20 frames per revolution; a moving average would add ~5° here.
    const fast = summariseCycles(computeFrameAngles(makeFrames(8, 0.95, 13, 20), 'right', SIZE, SIZE))
    expect(fast.cadenceRpm).toBeCloseTo(90, 5)
    expect(Math.abs(fast.kneeAtBdc!.median - expectedKneeAtBdc)).toBeLessThan(0.5)
    expect(Math.abs(fast.hipAtTdc!.median - expectedHipAtTdc)).toBeLessThan(0.5)
    // The crank-circle radius is the scale for the mm estimates.
    expect(fast.ankleRadiusPx!).toBeCloseTo(CRANK_RADIUS, 0)
  })

  it('flags too few revolutions', () => {
    const short = summariseCycles(computeFrameAngles(makeFrames(3), 'right', SIZE, SIZE))
    expect(short.enoughRevolutions).toBe(false)
  })
})

describe('plausibility checks', () => {
  it('measures the ankle path: radius ≈ crank radius', () => {
    const summary = summariseCycles(computeFrameAngles(makeFrames(7), 'right', SIZE, SIZE))
    expect(summary.problem).toBeNull()
    expect(summary.rejectedRevolutions).toBe(0)
    // smoothing flattens the extremes slightly
    expect(Math.abs(summary.ankleRadiusPx! - CRANK_RADIUS)).toBeLessThan(2)
    expect(summary.segments.thigh).toBeCloseTo(THIGH, 0)
    expect(summary.segments.shank).toBeCloseTo(SHANK, 0)
  })

  it('takes the crank radius from the vertical ankle travel, even if the path is narrow', () => {
    // Real riders: the ankle path is only ≈ 0.7 as wide as high (the foot tilts during the stroke).
    const frames = makeFrames(7).map((f) => {
      const lm = f.landmarks!.map((p) => ({ ...p }))
      const ankle = lm[LANDMARK_INDEX.right.ankle]
      lm[LANDMARK_INDEX.right.ankle] = { ...ankle, x: (CRANK.x + (ankle.x * SIZE - CRANK.x) * 0.7) / SIZE }
      return { ...f, landmarks: lm }
    })
    const summary = summariseCycles(computeFrameAngles(frames, 'right', SIZE, SIZE))
    expect(summary.problem).toBeNull()
    expect(Math.abs(summary.ankleRadiusPx! - CRANK_RADIUS)).toBeLessThan(2)
  })

  it('rejects "revolutions" when the foot barely moves (not pedalling)', () => {
    // Same rhythm, but the ankle only moves ±10 px – e.g. someone standing and swaying.
    const frames = makeFrames(7).map((f, i) => {
      const lm = f.landmarks!.map((p) => ({ ...p }))
      const idx = LANDMARK_INDEX.right
      const phase = (2 * Math.PI * (i + 13)) / FRAMES_PER_REV
      lm[idx.ankle] = { x: 0.52, y: (760 + 10 * Math.cos(phase)) / SIZE, visibility: 0.95 }
      lm[idx.knee] = { x: 0.6, y: 0.55, visibility: 0.95 }
      return { ...f, landmarks: lm }
    })
    const summary = summariseCycles(computeFrameAngles(frames, 'right', SIZE, SIZE))
    expect(summary.revolutions).toHaveLength(0)
    expect(summary.problem).toBe('not-pedalling')
  })

  it('reports no person when nothing was detected', () => {
    const frames = makeFrames(2).map((f) => ({ ...f, landmarks: null }))
    expect(summariseCycles(computeFrameAngles(frames, 'right', SIZE, SIZE)).problem).toBe('no-person')
  })
})

describe('upper body values', () => {
  it('reports back angle, reach and drop of the synthetic rider', () => {
    const summary = summariseCycles(computeFrameAngles(makeFrames(7), 'right', SIZE, SIZE))
    // hip (500,300) -> shoulder (750,120): atan(180/250) ≈ 35.75°
    expect(summary.back!.median).toBeCloseTo(35.75, 1)
    // wrist at (900,420): reach 400 px, hands 120 px below the hip
    expect(summary.reachPx).toBeCloseTo(400, 0)
    expect(summary.dropPx).toBeCloseTo(120, 0)
    expect(summary.elbow!.median).toBeGreaterThan(90)
  })
})
