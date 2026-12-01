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

function makeFrames(revolutions: number, visibility = 0.95, startPhaseFrames = 13): PoseFrame[] {
  return Array.from({ length: revolutions * FRAMES_PER_REV }, (_, i) => {
    const phase = (2 * Math.PI * (i + startPhaseFrames)) / FRAMES_PER_REV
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
    // Smoothing slightly flattens the extremes, hence a tolerance of 1°.
    expect(Math.abs(summary.kneeAtBdc!.median - expectedKneeAtBdc)).toBeLessThan(1)
    expect(Math.abs(summary.hipAtTdc!.median - expectedHipAtTdc)).toBeLessThan(1)
    expect(summary.kneeAtBdc!.sd).toBeLessThan(0.01)
  })

  it('flags too few revolutions', () => {
    const short = summariseCycles(computeFrameAngles(makeFrames(3), 'right', SIZE, SIZE))
    expect(short.enoughRevolutions).toBe(false)
  })
})
