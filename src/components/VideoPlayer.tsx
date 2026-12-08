import { useEffect, useRef } from 'react'
import { ANALYSIS } from '../config'
import { frameIndexAt } from '../lib/videoWindow'
import { drawSkeleton } from '../pose/drawSkeleton'
import type { PoseFrame, Side } from '../pose/landmarks'

interface Props {
  src: string
  frames: PoseFrame[]
  side: Side
  fps?: number
  /** Optional: lets the parent seek the video (e.g. from a chart click). */
  videoRef?: React.RefObject<HTMLVideoElement | null>
  /** Picture to show before playback starts (seconds), e.g. a bottom dead centre with the skeleton. */
  initialTime?: number
}

/** Video with the detected skeleton drawn on a canvas on top. */
export function VideoPlayer({ src, frames, side, fps = ANALYSIS.sampleFps, videoRef, initialTime }: Props) {
  const ownVideoRef = useRef<HTMLVideoElement>(null)
  const ref = videoRef ?? ownVideoRef
  const canvasRef = useRef<HTMLCanvasElement>(null)

  // Show a meaningful picture with the skeleton instead of the (often dark) first frame.
  // Only once per video and only while nobody has touched the player yet.
  useEffect(() => {
    const video = ref.current
    if (!video || initialTime === undefined || !Number.isFinite(initialTime) || initialTime <= 0) return
    const jump = () => {
      if (video.currentTime === 0 && video.paused) video.currentTime = initialTime
    }
    if (video.readyState >= HTMLMediaElement.HAVE_METADATA) {
      jump()
      return
    }
    video.addEventListener('loadedmetadata', jump, { once: true })
    return () => video.removeEventListener('loadedmetadata', jump)
  }, [ref, src, initialTime])

  useEffect(() => {
    const video = ref.current
    const canvas = canvasRef.current
    if (!video || !canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let stopped = false
    let handle = 0
    // Start time of the picture on screen during playback. The player's currentTime runs ahead of
    // the picture by up to a frame (differently in each browser); the frame callback reports the
    // picture itself, so the skeleton always matches it.
    let presented: number | null = null
    let frameHandle = 0
    const onFrame = (_now: number, metadata: VideoFrameCallbackMetadata) => {
      presented = metadata.mediaTime
      frameHandle = video.requestVideoFrameCallback(onFrame)
    }
    const frameCallbacks = 'requestVideoFrameCallback' in video
    if (frameCallbacks) frameHandle = video.requestVideoFrameCallback(onFrame)
    // After a jump the last reported picture is outdated until the next one is shown.
    const forgetPresented = () => {
      presented = null
    }
    video.addEventListener('seeking', forgetPresented)

    const render = () => {
      // Match the canvas resolution to the displayed video size (sharp on HiDPI screens).
      const rect = video.getBoundingClientRect()
      const dpr = window.devicePixelRatio || 1
      const w = Math.round(rect.width * dpr)
      const h = Math.round(rect.height * dpr)
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
      }
      // Outside the analysed part of a long video there is no skeleton to draw.
      // Paused or seeking: the picture is the one at currentTime.
      const playing = !video.paused && !video.seeking && presented !== null
      const index = frameIndexAt(frames, playing ? (presented as number) : video.currentTime, fps)
      drawSkeleton(ctx, index >= 0 ? frames[index].landmarks : null, side)
    }

    // The poses are pre-computed, so the overlay only has to look up the frame
    // for the picture on screen. A rAF loop (in addition to the frame callback)
    // also keeps it correct while paused, after seeking or resizing.
    const loop = () => {
      if (stopped) return
      render()
      handle = requestAnimationFrame(loop)
    }
    loop()
    return () => {
      stopped = true
      cancelAnimationFrame(handle)
      if (frameCallbacks) video.cancelVideoFrameCallback(frameHandle)
      video.removeEventListener('seeking', forgetPresented)
    }
  }, [ref, frames, side, fps])

  return (
    <div className="relative w-full overflow-hidden rounded-[2rem] bg-ink">
      <video ref={ref} src={src} controls playsInline muted loop preload="auto" className="block h-auto w-full" />
      <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full" />
    </div>
  )
}
