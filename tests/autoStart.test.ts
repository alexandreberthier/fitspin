import { describe, expect, it } from 'vitest'
import { evaluateReadiness, ReadyHold, type ReadinessInput } from '../src/lib/autoStart'

const allOk: ReadinessInput = {
  checks: { personFound: true, fullBodyVisible: true, sideView: true },
  levelOk: true,
  revolutionsSinceArm: 4,
  cadenceRpm: 85,
  secondsSinceLastBdc: 0.4,
}

describe('evaluateReadiness', () => {
  it('is ready when everything passes and the rider pedals steadily', () => {
    expect(evaluateReadiness(allOk)).toEqual({ ready: true })
    expect(evaluateReadiness({ ...allOk, levelOk: null })).toEqual({ ready: true }) // no level sensor
  })

  it('names the first missing condition in a fixed order', () => {
    const missing = (input: Partial<ReadinessInput>) => {
      const r = evaluateReadiness({ ...allOk, ...input })
      return r.ready ? 'ready' : r.reason
    }
    expect(missing({ checks: { personFound: false, fullBodyVisible: false, sideView: false } })).toBe('person')
    expect(missing({ checks: { personFound: true, fullBodyVisible: false, sideView: false } })).toBe('body')
    expect(missing({ checks: { personFound: true, fullBodyVisible: true, sideView: false } })).toBe('side')
    expect(missing({ levelOk: false })).toBe('level')
    expect(missing({ revolutionsSinceArm: 1 })).toBe('pedal')
    expect(missing({ secondsSinceLastBdc: 5 })).toBe('pedal') // stopped pedalling
    expect(missing({ cadenceRpm: 200 })).toBe('pedal') // implausible
  })

  it('reports pedalling progress towards the required revolutions', () => {
    const r = evaluateReadiness({ ...allOk, revolutionsSinceArm: 2 })
    expect(r.ready).toBe(false)
    if (!r.ready) expect(r.pedalProgress).toBeCloseTo(2 / 3, 5)
  })
})

describe('ReadyHold', () => {
  it('fires only after being ready for the hold time without interruption', () => {
    const hold = new ReadyHold()
    expect(hold.update(true, 10)).toBe(false)
    expect(hold.update(true, 11.5)).toBe(false)
    expect(hold.progress(11.5)).toBeCloseTo(0.5, 5)
    expect(hold.update(false, 12)).toBe(false) // interrupted -> starts over
    expect(hold.update(true, 12.5)).toBe(false)
    expect(hold.update(true, 15.5)).toBe(true)
  })
})
