import { describe, expect, it } from 'vitest'
import {
  anklePlantarflexion,
  backAngle,
  distance,
  elbowAngle,
  hipAngle,
  innerAngle,
  kneeFlexion,
  shoulderAngle,
  toPixels,
  type Point,
} from '../src/lib/geometry'

const deg = (d: number) => (d * Math.PI) / 180
/** Point at `length` from `origin` in direction `angleDeg` (0° = +x, counter-clockwise, y down). */
const polar = (origin: Point, angleDeg: number, length = 100): Point => ({
  x: origin.x + Math.cos(deg(angleDeg)) * length,
  y: origin.y - Math.sin(deg(angleDeg)) * length,
})

describe('innerAngle', () => {
  const o = { x: 0, y: 0 }
  it.each([0, 30, 45, 90, 120, 145, 180])('returns %i° for a constructed angle', (angle) => {
    expect(innerAngle(polar(o, 0), o, polar(o, angle))).toBeCloseTo(angle, 6)
  })

  it('is symmetric and independent of ray length and position', () => {
    const v = { x: 37, y: -12 }
    expect(innerAngle(polar(v, 10, 5), v, polar(v, 80, 300))).toBeCloseTo(70, 6)
    expect(innerAngle(polar(v, 80, 300), v, polar(v, 10, 5))).toBeCloseTo(70, 6)
  })

  it('returns NaN for a degenerate ray', () => {
    expect(innerAngle(o, o, { x: 1, y: 0 })).toBeNaN()
  })
})

describe('kneeFlexion', () => {
  it('is 0° for a straight leg', () => {
    expect(kneeFlexion({ x: 0, y: 0 }, { x: 0, y: 50 }, { x: 0, y: 100 })).toBeCloseTo(0, 6)
  })

  it('is 180° − inner angle', () => {
    const knee = { x: 0, y: 0 }
    // inner angle 142° -> flexion 38°
    expect(kneeFlexion(polar(knee, 90), knee, polar(knee, 90 + 142))).toBeCloseTo(38, 6)
  })

  it('is 90° for a right-angled knee', () => {
    expect(kneeFlexion({ x: 0, y: 0 }, { x: 0, y: 100 }, { x: 100, y: 100 })).toBeCloseTo(90, 6)
  })
})

describe('hipAngle and shoulderAngle', () => {
  it('measure the inner angle at the hip / shoulder', () => {
    const hip = { x: 0, y: 0 }
    expect(hipAngle(polar(hip, 20), hip, polar(hip, 20 - 60))).toBeCloseTo(60, 6)
    const shoulder = { x: 10, y: 10 }
    expect(shoulderAngle(polar(shoulder, 200), shoulder, polar(shoulder, 290))).toBeCloseTo(90, 6)
  })
})

describe('anklePlantarflexion', () => {
  const ankle = { x: 0, y: 0 }
  const knee = { x: 0, y: -100 } // shank vertical, knee above ankle

  it('is 0° when the foot is at a right angle to the shank', () => {
    expect(anklePlantarflexion(knee, ankle, { x: 50, y: 0 })).toBeCloseTo(0, 6)
  })

  it('is positive when the toes point down', () => {
    expect(anklePlantarflexion(knee, ankle, polar(ankle, -10, 50))).toBeCloseTo(10, 6)
  })

  it('is negative for dorsiflexion', () => {
    expect(anklePlantarflexion(knee, ankle, polar(ankle, 15, 50))).toBeCloseTo(-15, 6)
  })
})

describe('toPixels and distance', () => {
  it('scales normalised coordinates', () => {
    expect(toPixels({ x: 0.5, y: 0.25 }, 1920, 1080)).toEqual({ x: 960, y: 270 })
  })

  it('aspect ratio matters: 45° in pixels is not 45° in normalised space', () => {
    const a = toPixels({ x: 1, y: 0 }, 1920, 1080)
    const o = toPixels({ x: 0, y: 0 }, 1920, 1080)
    const c = toPixels({ x: 1, y: 1 }, 1920, 1080)
    expect(innerAngle(a, o, c)).toBeCloseTo((Math.atan(1080 / 1920) * 180) / Math.PI, 6)
  })

  it('computes euclidean distance', () => {
    expect(distance({ x: 0, y: 0 }, { x: 3, y: 4 })).toBe(5)
  })
})

describe('backAngle', () => {
  it('is 0° for a flat back and 90° for an upright trunk', () => {
    expect(backAngle({ x: 0, y: 0 }, { x: 100, y: 0 })).toBeCloseTo(0, 6)
    expect(backAngle({ x: 0, y: 0 }, { x: 0, y: -100 })).toBeCloseTo(90, 6)
  })

  it('measures the trunk against the horizontal, independent of riding direction', () => {
    const hip = { x: 0, y: 0 }
    expect(backAngle(hip, polar(hip, 35))).toBeCloseTo(35, 6) // riding to the right
    expect(backAngle(hip, polar(hip, 180 - 35))).toBeCloseTo(35, 6) // riding to the left
  })
})

describe('elbowAngle', () => {
  it('is 180° for a straight arm and the inner angle otherwise', () => {
    expect(elbowAngle({ x: 0, y: 0 }, { x: 0, y: 50 }, { x: 0, y: 100 })).toBeCloseTo(180, 6)
    const elbow = { x: 0, y: 0 }
    expect(elbowAngle(polar(elbow, 90), elbow, polar(elbow, 90 - 150))).toBeCloseTo(150, 6)
  })
})
