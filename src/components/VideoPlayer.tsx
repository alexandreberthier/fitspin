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
}

/** Video with the detected skeleton drawn on a canvas on top. */
export function VideoPlayer({ src, frames, side, fps = ANALYSIS.sampleFps, videoRef }: Props) {
  const ownVideoRef = useRef<HTMLVideoElement>(null)
  const ref = videoRef ?? ownVideoRef
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const video = ref.current
    const canvas = canvasRef.current
    if (!video || !canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let stopped = false
    let handle = 0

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
      const index = frameIndexAt(video.currentTime, frames[0]?.time ?? 0, frames.length, fps)
      drawSkeleton(ctx, index >= 0 ? frames[index].landmarks : null, side)
    }

    // The poses are pre-computed, so the overlay only has to look up the frame
    // for the current video time. A rAF loop (instead of requestVideoFrameCallback)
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
    }
  }, [ref, frames, side, fps])

  return (
    <div className="relative w-full overflow-hidden rounded-[2rem] bg-ink">
      <video ref={ref} src={src} controls playsInline muted loop className="block h-auto w-full" />
      <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full" />
    </div>
  )
}
