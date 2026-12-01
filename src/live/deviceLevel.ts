// Reads the phone's gravity sensor for the spirit level.
import { levelFromGravity, type Level } from '../lib/level'

type MotionPermission = { requestPermission?: () => Promise<'granted' | 'denied'> }

/**
 * iOS only allows motion sensors after asking – and only from a click handler.
 * Other browsers grant access without a prompt. Returns false if denied.
 */
export async function requestMotionPermission(): Promise<boolean> {
  const api = (globalThis as { DeviceMotionEvent?: MotionPermission }).DeviceMotionEvent
  if (!api) return false
  if (typeof api.requestPermission !== 'function') return true
  try {
    return (await api.requestPermission()) === 'granted'
  } catch {
    return false
  }
}

/** Calls `onLevel` a few times per second with a smoothed reading. Returns a stop function. */
export function watchLevel(onLevel: (level: Level | null) => void): () => void {
  let gravity: [number, number, number] | null = null
  let lastReport = 0
  const onMotion = (event: DeviceMotionEvent) => {
    const g = event.accelerationIncludingGravity
    if (g?.x == null || g.y == null || g.z == null) return
    // Low-pass filter against hand shake and pedalling vibrations.
    gravity = gravity
      ? [gravity[0] * 0.85 + g.x * 0.15, gravity[1] * 0.85 + g.y * 0.15, gravity[2] * 0.85 + g.z * 0.15]
      : [g.x, g.y, g.z]
    const now = performance.now()
    if (now - lastReport > 200) {
      lastReport = now
      onLevel(levelFromGravity(...gravity))
    }
  }
  window.addEventListener('devicemotion', onMotion)
  return () => window.removeEventListener('devicemotion', onMotion)
}
