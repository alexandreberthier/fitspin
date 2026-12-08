/** Which part of a video is analysed, and which analysed frame belongs to a playback time. */

export interface TimeWindow {
  /** Start of the analysed part in seconds of video time. */
  start: number
  /** End of the analysed part in seconds of video time. */
  end: number
}

/**
 * Part of the video that is analysed: the whole video if it is short enough,
 * otherwise `maxSeconds` from the middle – getting on and off the bike or
 * reaching for the camera usually happens at the start and the end.
 */
export function analysisWindow(duration: number, maxSeconds: number): TimeWindow {
  if (!(duration > 0)) return { start: 0, end: 0 }
  if (duration <= maxSeconds) return { start: 0, end: duration }
  const start = (duration - maxSeconds) / 2
  return { start, end: start + maxSeconds }
}

/** Evenly spaced sampling times (seconds) within the window, `fps` per second, starting at its start. */
export function sampleTimes(window: TimeWindow, fps: number): number[] {
  const count = Math.max(0, Math.floor((window.end - window.start) * fps + 1e-9))
  return Array.from({ length: count }, (_, i) => window.start + i / fps)
}

export interface TimedFrame {
  /** Sampling time in seconds. */
  time: number
  /** Start time of the analysed video picture, if known. */
  frameTime?: number
}

/** Tolerance for comparing timestamps from different sources (player vs. file), far below one frame. */
const TIME_EPSILON = 1e-3

/**
 * Index of the analysed frame that shows the same video picture as the player at `displayTime`
 * (its current time, or the start time of the picture on screen), or -1 if that time lies
 * outside the analysed part (more than one frame away from it).
 *
 * A player shows the last picture starting at or before its current time; so this is the last
 * analysed frame whose picture (`frameTime`, else its sampling time) starts at or before
 * `displayTime`. With known picture times the skeleton then matches the picture exactly.
 */
export function frameIndexAt(frames: TimedFrame[], displayTime: number, fps: number): number {
  const count = frames.length
  if (count === 0) return -1
  const key = (f: TimedFrame) => f.frameTime ?? f.time
  const first = Math.min(frames[0].time, key(frames[0]))
  const margin = 1 / fps + TIME_EPSILON
  if (displayTime < first - margin || displayTime > frames[count - 1].time + margin) return -1
  // Binary search: last index with key <= displayTime (keys never decrease).
  let lo = 0
  let hi = count - 1
  let found = 0
  while (lo <= hi) {
    const mid = (lo + hi) >> 1
    if (key(frames[mid]) <= displayTime + TIME_EPSILON) {
      found = mid
      lo = mid + 1
    } else {
      hi = mid - 1
    }
  }
  return found
}
