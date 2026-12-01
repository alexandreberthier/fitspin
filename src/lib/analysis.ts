import { ANALYSIS } from '../config'
import { JOINTS, LANDMARK_INDEX, type Joint, type PoseFrame, type Side } from '../pose/landmarks'
import { smoothSeries, type Series } from './cycle'
import { anklePlantarflexion, hipAngle, kneeFlexion, shoulderAngle, type Point } from './geometry'

/** Joint angles of one frame in degrees; null = not measurable in this frame. */
export interface FrameAngles {
  time: number
  /** False if hip, knee or ankle were below the visibility threshold. */
  valid: boolean
  knee: number | null
  hip: number | null
  ankle: number | null
  shoulder: number | null
  /** Ankle height in pixels (image y, pointing down), used for dead-centre detection. */
  ankleY: number | null
}

/** Joints whose visibility decides whether a frame is used at all (CLAUDE.md). */
const REQUIRED_JOINTS: Joint[] = ['hip', 'knee', 'ankle']

/**
 * Computes joint angles for every frame of one body side:
 * 1. frames where hip, knee or ankle are below the visibility threshold are discarded,
 * 2. each landmark's pixel coordinates are smoothed over time,
 * 3. the angles are computed from the smoothed points.
 * Optional joints (shoulder, elbow, foot) below the threshold only blank the
 * angles that need them.
 */
export function computeFrameAngles(frames: PoseFrame[], side: Side, width: number, height: number): FrameAngles[] {
  const idx = LANDMARK_INDEX[side]
  const minVis = ANALYSIS.minVisibility

  const valid = frames.map(
    (f) => !!f.landmarks && REQUIRED_JOINTS.every((j) => (f.landmarks![idx[j]]?.visibility ?? 0) >= minVis),
  )

  // Smoothed pixel coordinate series per joint.
  const smoothed = {} as Record<Joint, { x: Series; y: Series }>
  for (const joint of JOINTS) {
    const xs: Series = []
    const ys: Series = []
    frames.forEach((f, i) => {
      const lm = f.landmarks?.[idx[joint]]
      const ok = valid[i] && !!lm && lm.visibility >= minVis
      xs.push(ok ? lm.x * width : null)
      ys.push(ok ? lm.y * height : null)
    })
    smoothed[joint] = {
      x: smoothSeries(xs, ANALYSIS.smoothingWindow),
      y: smoothSeries(ys, ANALYSIS.smoothingWindow),
    }
  }

  const point = (joint: Joint, i: number): Point | null => {
    const x = smoothed[joint].x[i]
    const y = smoothed[joint].y[i]
    return x === null || y === null ? null : { x, y }
  }
  const finite = (v: number) => (Number.isFinite(v) ? v : null)

  return frames.map((f, i) => {
    const hip = point('hip', i)
    const knee = point('knee', i)
    const ankle = point('ankle', i)
    if (!valid[i] || !hip || !knee || !ankle) {
      return { time: f.time, valid: false, knee: null, hip: null, ankle: null, shoulder: null, ankleY: null }
    }
    const shoulder = point('shoulder', i)
    const elbow = point('elbow', i)
    const foot = point('footIndex', i)
    return {
      time: f.time,
      valid: true,
      knee: finite(kneeFlexion(hip, knee, ankle)),
      hip: shoulder ? finite(hipAngle(shoulder, hip, knee)) : null,
      ankle: foot ? finite(anklePlantarflexion(knee, ankle, foot)) : null,
      shoulder: shoulder && elbow ? finite(shoulderAngle(hip, shoulder, elbow)) : null,
      ankleY: ankle.y,
    }
  })
}
