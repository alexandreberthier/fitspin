import type { PoseLandmarker } from '@mediapipe/tasks-vision'
import { ANALYSIS } from '../config'
import { analysisWindow, sampleTimes, type TimeWindow } from '../lib/videoWindow'
import { explainDetectionError } from './errors'
import { openVideo, openVideoBySeeking, type FrameReader } from './frameReader'
import { createPoseLandmarker, type Delegate } from './landmarker'
import type { Landmark, PoseFrame } from './landmarks'

export interface ProcessOptions {
  fps?: number
  signal?: AbortSignal
  onProgress?: (fraction: number) => void
  /** Called when processing enters a new stage (for user feedback). */
  onStage?: (stage: 'loading' | 'detecting') => void
  /** Called once the video length is known: which part of it is analysed. */
  onWindow?: (window: TimeWindow, duration: number) => void
}

export interface ProcessResult {
  frames: PoseFrame[]
  width: number
  height: number
  /** Length of the whole video in seconds. */
  duration: number
  /** Analysed part of the video (long videos are only analysed partly). */
  window: TimeWindow
}

export interface Detector {
  landmarker: PoseLandmarker
  delegate: Delegate
}

/**
 * Runs pose detection on the video (long videos: only the middle part, see `analysisWindow`)
 * at an even sampling rate. Every sample is the video picture shown at that time, read by
 * `openVideo` – independent of playback speed and device performance, and with WebCodecs the
 * same pictures in every browser.
 *
 * Timestamps passed to `detectForVideo` are the video times in milliseconds;
 * they increase strictly, as MediaPipe's VIDEO mode requires.
 */
export async function processVideo(file: Blob, options: ProcessOptions): Promise<ProcessResult> {
  const { fps = ANALYSIS.sampleFps, signal, onProgress, onStage, onWindow } = options
  onStage?.('loading')
  // The file first: a video the browser cannot read is reported before the large model loads.
  let reader = await openVideo(file, signal)
  let detector: Detector | null = null
  try {
    // Always the accurate model – the report is based on these frames.
    detector = await createPoseLandmarker('analysis')
    const { duration } = reader.info
    const window = analysisWindow(duration, ANALYSIS.maxAnalysisSeconds)
    onWindow?.(window, duration)
    onStage?.('detecting')
    const times = sampleTimes(window, fps)

    let frames: PoseFrame[]
    try {
      frames = await detectFrames(reader, times, detector, { signal, onProgress })
    } catch (error) {
      // WebCodecs said it could decode the video, but failed on it: let the browser's player try.
      if (reader.method !== 'webcodecs' || signal?.aborted) throw error
      console.warn('Reading the video with WebCodecs failed, falling back to seeking', error)
      reader.close()
      reader = await openVideoBySeeking(file, signal)
      // VIDEO mode needs increasing timestamps – start over with a fresh detector.
      detector.landmarker.close()
      detector = await createPoseLandmarker('analysis', [detector.delegate])
      frames = await detectFrames(reader, times, detector, { signal, onProgress })
    }
    return { frames, width: reader.info.width, height: reader.info.height, duration, window }
  } catch (error) {
    throw explainDetectionError(error)
  } finally {
    detector?.landmarker.close()
    reader.close()
  }
}

/** Detects the pose in every sampled frame (exported for tests). */
export async function detectFrames(
  reader: FrameReader,
  times: number[],
  detector: Detector,
  { signal, onProgress }: Pick<ProcessOptions, 'signal' | 'onProgress'>,
): Promise<PoseFrame[]> {
  const frames: PoseFrame[] = []
  let lastTimestamp = -1
  let previous = null as { frameTime: number; landmarks: Landmark[] | null } | null
  let i = 0
  for await (const frame of reader.frames(times, signal)) {
    const time = times[i]
    if (!frame) {
      // Before the first picture of the video.
      frames.push({ time, landmarks: null })
    } else if (frame.frameTime !== null && previous?.frameTime === frame.frameTime) {
      // Same picture as the previous sample (video with fewer than `fps` frames per second).
      frames.push({ time, frameTime: frame.frameTime, landmarks: previous.landmarks })
    } else {
      const timestamp = Math.max(Math.round(time * 1000), lastTimestamp + 1)
      lastTimestamp = timestamp
      const landmarks = await detect(detector, frame.image, timestamp)
      frames.push({ time, ...(frame.frameTime !== null ? { frameTime: frame.frameTime } : {}), landmarks })
      if (frame.frameTime !== null) previous = { frameTime: frame.frameTime, landmarks }
    }
    i++
    onProgress?.(i / times.length)
  }
  return frames
}

/**
 * Detects the pose in one picture. If the GPU delegate breaks down mid-way (e.g. a lost WebGL
 * context on a phone), the analysis continues on the CPU instead of failing.
 */
async function detect(detector: Detector, image: TexImageSource, timestamp: number): Promise<Landmark[] | null> {
  let result
  try {
    result = detector.landmarker.detectForVideo(image, timestamp)
  } catch (error) {
    if (detector.delegate !== 'GPU') throw error
    console.warn('GPU detection failed, continuing on the CPU', error)
    detector.landmarker.close()
    Object.assign(detector, await createPoseLandmarker('analysis', ['CPU']))
    result = detector.landmarker.detectForVideo(image, timestamp)
  }
  const pose = result.landmarks[0]
  return pose ? pose.map(({ x, y, visibility }) => ({ x, y, visibility: visibility ?? 0 })) : null
}
