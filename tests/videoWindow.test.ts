import { describe, expect, it } from 'vitest'
import { analysisWindow, frameIndexAt } from '../src/lib/videoWindow'

describe('analysisWindow', () => {
  it('analyses a short video completely', () => {
    expect(analysisWindow(20, 60)).toEqual({ start: 0, end: 20 })
    expect(analysisWindow(60, 60)).toEqual({ start: 0, end: 60 })
  })

  it('takes the middle part of a long video', () => {
    expect(analysisWindow(180, 60)).toEqual({ start: 60, end: 120 })
    expect(analysisWindow(61, 60)).toEqual({ start: 0.5, end: 60.5 })
  })

  it('returns an empty window for an invalid duration', () => {
    expect(analysisWindow(0, 60)).toEqual({ start: 0, end: 0 })
    expect(analysisWindow(Number.NaN, 60)).toEqual({ start: 0, end: 0 })
  })
})

describe('frameIndexAt', () => {
  it('maps playback time to the frame index when analysis starts at 0', () => {
    expect(frameIndexAt(0, 0, 600, 30)).toBe(0)
    expect(frameIndexAt(1, 0, 600, 30)).toBe(30)
    expect(frameIndexAt(10.01, 0, 600, 30)).toBe(300)
  })

  it('respects the start of the analysed part', () => {
    expect(frameIndexAt(60, 60, 1800, 30)).toBe(0)
    expect(frameIndexAt(61, 60, 1800, 30)).toBe(30)
  })

  it('clamps at the edges but returns -1 well outside the analysed part', () => {
    // The very end of the video (one frame after the last analysed one) still shows the last frame.
    expect(frameIndexAt(20, 0, 600, 30)).toBe(599)
    expect(frameIndexAt(59.98, 60, 1800, 30)).toBe(0)
    expect(frameIndexAt(30, 60, 1800, 30)).toBe(-1)
    expect(frameIndexAt(150, 60, 1800, 30)).toBe(-1)
    expect(frameIndexAt(5, 0, 0, 30)).toBe(-1)
  })
})
