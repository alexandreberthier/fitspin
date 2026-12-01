import { describe, expect, it } from 'vitest'
import { isLevel, levelFromGravity } from '../src/lib/level'

const G = 9.81
const rad = (deg: number) => (deg * Math.PI) / 180

describe('levelFromGravity', () => {
  it('is level for an upright phone in portrait and landscape, regardless of sign', () => {
    expect(levelFromGravity(0, G, 0)).toEqual({ pitch: 0, roll: 0 })
    expect(levelFromGravity(0, -G, 0)).toEqual({ pitch: 0, roll: 0 }) // iOS sign convention
    expect(levelFromGravity(G, 0, 0)).toEqual({ pitch: 0, roll: 0 }) // landscape
    expect(levelFromGravity(-G, 0, 0)).toEqual({ pitch: 0, roll: 0 })
  })

  it('measures the camera looking up or down', () => {
    const level = levelFromGravity(0, G * Math.cos(rad(10)), G * Math.sin(rad(10)))!
    expect(level.pitch).toBeCloseTo(10, 6)
    expect(level.roll).toBeCloseTo(0, 6)
  })

  it('measures a tilted horizon', () => {
    const level = levelFromGravity(G * Math.sin(rad(5)), G * Math.cos(rad(5)), 0)!
    expect(level.roll).toBeCloseTo(5, 6)
    expect(level.pitch).toBeCloseTo(0, 6)
  })

  it('ignores missing sensor data', () => {
    expect(levelFromGravity(0, 0, 0)).toBeNull()
    expect(levelFromGravity(NaN, 1, 1)).toBeNull()
  })
})

describe('isLevel', () => {
  it('compares both tilts with the tolerance', () => {
    expect(isLevel({ pitch: 1, roll: 2 }, 3)).toBe(true)
    expect(isLevel({ pitch: 4, roll: 0 }, 3)).toBe(false)
  })
})
