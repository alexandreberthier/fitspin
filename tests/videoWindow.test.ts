import { describe, expect, it } from 'vitest'
import { analysisWindow, frameIndexAt, sampleTimes, type TimedFrame } from '../src/lib/videoWindow'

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

describe('sampleTimes', () => {
  it('samples evenly from the start of the window', () => {
    const times = sampleTimes({ start: 0, end: 20 }, 30)
    expect(times).toHaveLength(600)
    expect(times[0]).toBe(0)
    expect(times[30]).toBeCloseTo(1, 10)
    expect(times[599]).toBeCloseTo(599 / 30, 10)
  })

  it('respects the start of a partial window', () => {
    const times = sampleTimes({ start: 60, end: 120 }, 30)
    expect(times).toHaveLength(1800)
    expect(times[0]).toBe(60)
  })

  it('returns nothing for an empty window', () => {
    expect(sampleTimes({ start: 0, end: 0 }, 30)).toEqual([])
  })
})

/** Sampled frames without known picture times (seeking fallback). */
function grid(start: number, count: number, fps: number): TimedFrame[] {
  return sampleTimes({ start, end: start + count / fps }, fps).map((time) => ({ time }))
}

/** Sampled frames as WebCodecs reads them: each sample shows the last picture starting at or before it. */
function decoded(pictureTimes: number[], count: number, fps: number): TimedFrame[] {
  return grid(0, count, fps).map(({ time }) => {
    const shown = pictureTimes.filter((p) => p <= time + 1e-9)
    return shown.length ? { time, frameTime: shown[shown.length - 1] } : { time }
  })
}

describe('frameIndexAt', () => {
  it('maps playback time to the frame index when analysis starts at 0', () => {
    const frames = grid(0, 600, 30)
    expect(frameIndexAt(frames, 0, 30)).toBe(0)
    expect(frameIndexAt(frames, 1, 30)).toBe(30)
    expect(frameIndexAt(frames, 10.01, 30)).toBe(300)
  })

  it('respects the start of the analysed part', () => {
    const frames = grid(60, 1800, 30)
    expect(frameIndexAt(frames, 60, 30)).toBe(0)
    expect(frameIndexAt(frames, 61, 30)).toBe(30)
  })

  it('clamps at the edges but returns -1 well outside the analysed part', () => {
    // The very end of the video (one frame after the last analysed one) still shows the last frame.
    expect(frameIndexAt(grid(0, 600, 30), 20, 30)).toBe(599)
    expect(frameIndexAt(grid(60, 1800, 30), 59.98, 30)).toBe(0)
    expect(frameIndexAt(grid(60, 1800, 30), 30, 30)).toBe(-1)
    expect(frameIndexAt(grid(60, 1800, 30), 150, 30)).toBe(-1)
    expect(frameIndexAt([], 5, 30)).toBe(-1)
  })

  it('finds the sample that analysed the picture on screen (pictures slightly after the sampling grid)', () => {
    // 30 fps video whose pictures start 7 ms after the grid (seen in a real file): the sample at
    // i/30 still shows picture i-1. Rounding the time would pick the neighbouring picture.
    const pictures = Array.from({ length: 600 }, (_, k) => 0.007 + k / 30)
    const frames = decoded(pictures, 600, 30)
    expect(frames[6].frameTime).toBeCloseTo(pictures[5], 10)
    expect(frameIndexAt(frames, pictures[5], 30)).toBe(6)
    // Paused player: current time anywhere within picture 5
    expect(frameIndexAt(frames, pictures[5] + 0.02, 30)).toBe(6)
  })

  it('handles videos with fewer frames per second than sampled', () => {
    // 25 fps video sampled at 30 fps: some pictures are analysed twice (identical results).
    const pictures = Array.from({ length: 500 }, (_, k) => k / 25)
    const frames = decoded(pictures, 600, 30)
    const index = frameIndexAt(frames, pictures[1], 30)
    expect(frames[index].frameTime).toBeCloseTo(pictures[1], 10)
    expect(frameIndexAt(frames, pictures[2], 30)).toBe(3)
  })
})
