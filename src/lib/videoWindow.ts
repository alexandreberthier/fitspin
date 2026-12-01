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

/**
 * Index of the analysed frame to show at playback time `time`, or -1 if the
 * time lies outside the analysed part (more than one frame away from it).
 * Frames are sampled evenly at `fps`, starting at `firstFrameTime`.
 */
export function frameIndexAt(time: number, firstFrameTime: number, frameCount: number, fps: number): number {
  if (frameCount <= 0) return -1
  const index = Math.round((time - firstFrameTime) * fps)
  if (index < -1 || index > frameCount) return -1
  return Math.min(frameCount - 1, Math.max(0, index))
}
