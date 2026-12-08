import { ANALYSIS } from '../config'
import { analysisWindow, type TimeWindow } from '../lib/videoWindow'
import { explainDetectionError } from './errors'
import { createPoseLandmarker } from './landmarker'
import type { PoseFrame } from './landmarks'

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

function waitForEvent(target: HTMLVideoElement, event: string, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const onAbort = () => {
      cleanup()
      reject(new DOMException('Aborted', 'AbortError'))
    }
    const onError = () => {
      cleanup()
      reject(new Error('Video konnte nicht gelesen werden.'))
    }
    const onEvent = () => {
      cleanup()
      resolve()
    }
    const cleanup = () => {
      target.removeEventListener(event, onEvent)
      target.removeEventListener('error', onError)
      signal?.removeEventListener('abort', onAbort)
    }
    target.addEventListener(event, onEvent, { once: true })
    target.addEventListener('error', onError, { once: true })
    signal?.addEventListener('abort', onAbort, { once: true })
  })
}

async function seek(video: HTMLVideoElement, time: number, signal?: AbortSignal): Promise<void> {
  const seeked = waitForEvent(video, 'seeked', signal)
  video.currentTime = time
  await seeked
}

/**
 * Runs pose detection on the video (long videos: only the middle part, see
 * `analysisWindow`) at an even sampling rate by seeking
 * frame by frame. This is independent of playback speed and device
 * performance, so every analysis sees the same frames.
 *
 * Timestamps passed to `detectForVideo` are the video times in milliseconds;
 * they increase strictly, as MediaPipe's VIDEO mode requires.
 */
export async function processVideo(src: string, options: ProcessOptions): Promise<ProcessResult> {
  const { fps = ANALYSIS.sampleFps, signal, onProgress, onStage, onWindow } = options

  const video = document.createElement('video')
  video.muted = true
  video.playsInline = true
  video.preload = 'auto'
  video.src = src

  onStage?.('loading')
  // Always the accurate model – the report is based on these frames.
  const landmarker = await createPoseLandmarker('analysis')
  try {
    if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
      await waitForEvent(video, 'loadeddata', signal)
    }
    // iOS Safari only decodes frames after playback was started once.
    try {
      await video.play()
      video.pause()
    } catch {
      // Not needed / not allowed on this browser – seeking works anyway.
    }

    // Some files (e.g. WebM from screen recorders) report an infinite duration
    // until the browser has seen the end; seeking far ahead resolves it.
    if (!Number.isFinite(video.duration)) {
      await seek(video, 1e9, signal)
    }
    const duration = video.duration
    if (!Number.isFinite(duration) || duration <= 0) {
      throw new Error('Die Videolänge konnte nicht ermittelt werden.')
    }

    const window = analysisWindow(duration, ANALYSIS.maxAnalysisSeconds)
    onWindow?.(window, duration)
    onStage?.('detecting')
    const step = 1 / fps
    const total = Math.floor((window.end - window.start) / step)
    const frames: PoseFrame[] = []
    let lastTimestamp = -1

    for (let i = 0; i < total; i++) {
      signal?.throwIfAborted()
      const time = window.start + i * step
      await seek(video, time, signal)

      const timestamp = Math.max(Math.round(time * 1000), lastTimestamp + 1)
      lastTimestamp = timestamp
      const result = landmarker.detectForVideo(video, timestamp)
      const pose = result.landmarks[0]
      frames.push({
        time,
        landmarks: pose ? pose.map(({ x, y, visibility }) => ({ x, y, visibility: visibility ?? 0 })) : null,
      })
      onProgress?.((i + 1) / total)
    }

    return { frames, width: video.videoWidth, height: video.videoHeight, duration, window }
  } catch (error) {
    throw explainDetectionError(error)
  } finally {
    landmarker.close()
    video.removeAttribute('src')
    video.load()
  }
}
