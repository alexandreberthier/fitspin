import { describe, expect, it } from 'vitest'
import { LiveRevolutionTracker } from '../src/lib/liveCycle'

/**
 * Synthetic live stream at 30 fps: ankle on a circle (BDC at phase 0), the knee
 * angle is largest-straight (38°) at BDC and the hip angle smallest (58°) at TDC.
 */
function feed(tracker: LiveRevolutionTracker, seconds: number, noise = 0, fps = 30) {
  const rpm = 85
  let seed = 1
  const random = () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647 - 0.5
  }
  for (let i = 0; i < seconds * fps; i++) {
    const t = i / fps
    const phase = 2 * Math.PI * (rpm / 60) * t + 1 // start away from a dead centre
    tracker.push(
      {
        time: t,
        ankleY: 600 + 85 * Math.cos(phase) + noise * random(),
        knee: 73 - 35 * Math.cos(phase) + noise * 0.2 * random(), // 38° at BDC
        hip: 78 + 20 * Math.cos(phase), // 58° at TDC
        back: 42,
      },
      0.3 * 290,
    )
  }
}

describe('LiveRevolutionTracker', () => {
  it('reports the knee at BDC, hip at TDC and the back angle', () => {
    const tracker = new LiveRevolutionTracker()
    feed(tracker, 6)
    const v = tracker.values()
    expect(v.revolutions).toBeGreaterThanOrEqual(7)
    expect(v.kneeAtBdc!).toBeCloseTo(38, 0)
    expect(v.hipAtTdc!).toBeCloseTo(58, 0)
    expect(v.back).toBe(42)
    // revolution times are rounded to whole frames at 30 fps (85 rpm -> 21 frames = 85.7 rpm)
    expect(Math.abs(v.cadenceRpm! - 85)).toBeLessThan(1.5)
    expect(v.lastBdcTime!).toBeGreaterThan(5)
  })

  it('stays stable with noisy detections', () => {
    const tracker = new LiveRevolutionTracker()
    feed(tracker, 6, 12)
    const v = tracker.values()
    expect(v.revolutions).toBeGreaterThanOrEqual(7)
    expect(v.revolutions).toBeLessThanOrEqual(9) // noise must not create extra dead centres
    expect(Math.abs(v.kneeAtBdc! - 38)).toBeLessThan(2)
  })

  it('reports nothing before the first revolution and after a reset', () => {
    const tracker = new LiveRevolutionTracker()
    expect(tracker.values()).toEqual({
      kneeAtBdc: null,
      hipAtTdc: null,
      back: null,
      revolutions: 0,
      cadenceRpm: null,
      lastBdcTime: null,
    })
    feed(tracker, 3)
    tracker.reset()
    expect(tracker.values().revolutions).toBe(0)
  })
})
