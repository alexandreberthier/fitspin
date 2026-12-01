import { describe, expect, it } from 'vitest'
import { RemainingTimeEstimator } from '../src/lib/progress'

describe('RemainingTimeEstimator', () => {
  it('ignores the slow warm-up and measures the speed afterwards', () => {
    const estimator = new RemainingTimeEstimator(0.05, 2)
    // Warm-up: 5 % took 10 s.
    expect(estimator.update(0.02, 4)).toBeNull()
    expect(estimator.update(0.05, 10)).toBeNull()
    // Afterwards 1 % per second.
    expect(estimator.update(0.06, 11)).toBeNull() // too early for a stable estimate
    expect(estimator.update(0.1, 15)).toBeCloseTo(90)
    expect(estimator.update(0.55, 60)).toBeCloseTo(45)
    expect(estimator.update(1, 105)).toBe(0)
  })

  it('gives no estimate without progress', () => {
    const estimator = new RemainingTimeEstimator(0, 1)
    expect(estimator.update(0, 0)).toBeNull()
    expect(estimator.update(0, 5)).toBeNull()
  })
})
