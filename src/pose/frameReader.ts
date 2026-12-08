// Reads the frames of a video file at given times.
//
// Main path: WebCodecs via mediabunny. The file is demuxed in JavaScript and every frame is
// decoded exactly once, in order; which frame belongs to which time is decided by the
// timestamps stored in the file. So every browser analyses the same frames, and it is several
// times faster than seeking a <video> element frame by frame.
//
// Fallback (browsers without WebCodecs, or codecs WebCodecs cannot decode there): seeking a
// <video> element. Seeking is less reliable: measured in Edge and Firefox (08.12.2026), WebM
// files without a seek index (e.g. Firefox's own camera recordings) only ever showed the
// nearest keyframe, so the same picture was analysed again and again.
import { UserFacingError } from './errors'

export interface VideoInfo {
  /** Display size in pixels (rotation from the file metadata applied). */
  width: number
  height: number
  /** Length in seconds. */
  duration: number
}

export interface FrameAt {
  image: HTMLCanvasElement | OffscreenCanvas | HTMLVideoElement
  /** Timestamp of the decoded frame; the same for two requested times that hit the same frame. null = unknown. */
  frameTime: number | null
}

export interface FrameReader {
  info: VideoInfo
  method: 'webcodecs' | 'seeking'
  /**
   * Yields, for every requested time (ascending), the frame shown at that time – the last frame
   * starting at or before it – or null if the time is before the first frame. The image is only
   * valid until the next frame is requested.
   */
  frames(times: number[], signal?: AbortSignal): AsyncGenerator<FrameAt | null>
  close(): void
}

/** Shown when the browser can open the file but cannot decode its video. */
export const FORMAT_MESSAGE =
  'Dieses Video kann dein Browser nicht lesen. Das passiert vor allem mit iPhone-Videos im Format HEVC. ' +
  'Probier einen anderen Browser (z. B. Safari, Chrome oder Edge) – oder stell am iPhone unter Einstellungen › Kamera › ' +
  'Formate „Maximale Kompatibilität“ ein und filme neu. Am einfachsten: die Live-Aufnahme hier in der App.'

/** Opens a video for frame-by-frame reading: WebCodecs if possible, else a <video> element. */
export async function openVideo(file: Blob, signal?: AbortSignal): Promise<FrameReader> {
  return (await openWithWebCodecs(file)) ?? openWithVideoElement(file, signal)
}

/** Opens the file with the <video> element fallback (also used if WebCodecs fails later). */
export function openVideoBySeeking(file: Blob, signal?: AbortSignal): Promise<FrameReader> {
  return openWithVideoElement(file, signal)
}

/** null = WebCodecs is not available or cannot decode this file in this browser. */
async function openWithWebCodecs(file: Blob): Promise<FrameReader | null> {
  if (typeof VideoDecoder === 'undefined') return null
  const { Input, BlobSource, CanvasSink, MP4, QTFF, WEBM, MATROSKA } = await import('./media')
  const input = new Input({ formats: [MP4, QTFF, WEBM, MATROSKA], source: new BlobSource(file) })
  try {
    const track = await input.getPrimaryVideoTrack()
    if (!track || !(await track.canDecode())) {
      input.dispose()
      return null
    }
    const [width, height, duration] = await Promise.all([
      track.getDisplayWidth(),
      track.getDisplayHeight(),
      track.computeDuration(),
    ])
    if (!(width > 0 && height > 0 && duration > 0)) {
      input.dispose()
      return null
    }
    return {
      info: { width, height, duration },
      method: 'webcodecs',
      async *frames(times, signal) {
        // Rotation metadata (portrait phone videos) is applied like in the <video> element.
        // A small pool keeps memory constant; each canvas is used before the next frame is drawn.
        const sink = new CanvasSink(track, { poolSize: 2 })
        for await (const wrapped of sink.canvasesAtTimestamps(times)) {
          signal?.throwIfAborted()
          yield wrapped ? { image: wrapped.canvas, frameTime: wrapped.timestamp } : null
        }
      },
      close: () => input.dispose(),
    }
  } catch (error) {
    // Unknown container or broken file: let the browser's own player try.
    console.warn('WebCodecs cannot read this video, falling back to seeking', error)
    input.dispose()
    return null
  }
}

function waitForEvent(target: HTMLVideoElement, event: string, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const onAbort = () => {
      cleanup()
      reject(new DOMException('Aborted', 'AbortError'))
    }
    const onError = () => {
      cleanup()
      reject(new UserFacingError(FORMAT_MESSAGE))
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

async function openWithVideoElement(file: Blob, signal?: AbortSignal): Promise<FrameReader> {
  const url = URL.createObjectURL(file)
  const video = document.createElement('video')
  video.muted = true
  video.playsInline = true
  video.preload = 'auto'
  video.src = url
  const close = () => {
    video.removeAttribute('src')
    video.load()
    URL.revokeObjectURL(url)
  }
  try {
    if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
      await waitForEvent(video, 'loadeddata', signal)
    }
    // Audio plays, but the video codec is not supported: no picture.
    if (video.videoWidth === 0 || video.videoHeight === 0) throw new UserFacingError(FORMAT_MESSAGE)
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
      throw new UserFacingError('Die Videolänge konnte nicht ermittelt werden. Probier ein anderes Video.')
    }
    return {
      info: { width: video.videoWidth, height: video.videoHeight, duration },
      method: 'seeking',
      async *frames(times, signal) {
        for (const time of times) {
          signal?.throwIfAborted()
          await seek(video, time, signal)
          yield { image: video, frameTime: null }
        }
      },
      close,
    }
  } catch (error) {
    close()
    throw error
  }
}
