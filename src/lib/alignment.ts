// Live camera set-up checks: is a person visible, is the whole body in the
// frame, is the camera roughly side-on? Pure functions, no MediaPipe.
import { ANALYSIS, LIVE } from '../config'
import { JOINTS, LANDMARK_INDEX, type Joint, type Landmark, type Side } from '../pose/landmarks'

export interface AlignmentStatus {
  personFound: boolean
  /** All relevant joints of the camera-facing side are visible and inside the frame. */
  fullBodyVisible: boolean
  /** Left and right side overlap in the image, i.e. the camera looks from the side. */
  sideView: boolean
  /** Camera-facing side in this frame, null if no person was found. */
  side: Side | null
}

/** Joints that must be inside the image for a useful recording. */
const REQUIRED: Joint[] = ['shoulder', 'elbow', 'wrist', 'hip', 'knee', 'ankle', 'heel', 'footIndex']

function meanVisibility(landmarks: Landmark[], side: Side): number {
  const values = JOINTS.map((j) => landmarks[LANDMARK_INDEX[side][j]]?.visibility ?? 0)
  return values.reduce((a, b) => a + b, 0) / values.length
}

/**
 * Checks one frame. `aspect` = image width / height, needed because the
 * landmarks are normalised separately in x and y.
 */
export function checkAlignment(landmarks: Landmark[] | null, aspect: number): AlignmentStatus {
  if (!landmarks) return { personFound: false, fullBodyVisible: false, sideView: false, side: null }

  const side: Side = meanVisibility(landmarks, 'left') > meanVisibility(landmarks, 'right') ? 'left' : 'right'
  const idx = LANDMARK_INDEX[side]
  const m = LIVE.frameMargin

  const fullBodyVisible = REQUIRED.every((joint) => {
    const p = landmarks[idx[joint]]
    return (
      !!p && p.visibility >= ANALYSIS.minVisibility && p.x >= m && p.x <= 1 - m && p.y >= m && p.y <= 1 - m
    )
  })

  const dist = (a: Landmark, b: Landmark) => Math.hypot((a.x - b.x) * aspect, a.y - b.y)
  const lShoulder = landmarks[LANDMARK_INDEX.left.shoulder]
  const rShoulder = landmarks[LANDMARK_INDEX.right.shoulder]
  const lHip = landmarks[LANDMARK_INDEX.left.hip]
  const rHip = landmarks[LANDMARK_INDEX.right.hip]
  let sideView = false
  if (lShoulder && rShoulder && lHip && rHip) {
    const torso = dist(landmarks[idx.shoulder], landmarks[idx.hip])
    if (torso > 0) {
      const ratio = Math.max(dist(lShoulder, rShoulder), dist(lHip, rHip)) / torso
      sideView = ratio <= LIVE.maxLeftRightRatio
    }
  }

  return { personFound: true, fullBodyVisible, sideView, side }
}

export interface StableChecks {
  personFound: boolean
  fullBodyVisible: boolean
  sideView: boolean
}

/**
 * Smooths checks over the recent frames: a check passes if at least
 * LIVE.checkPassShare of the given frames pass it. Avoids flickering ticks.
 */
export function stableChecks(history: AlignmentStatus[]): StableChecks {
  const share = (key: keyof StableChecks) =>
    history.length === 0 ? 0 : history.filter((s) => s[key]).length / history.length
  const pass = (key: keyof StableChecks) => share(key) >= LIVE.checkPassShare
  return { personFound: pass('personFound'), fullBodyVisible: pass('fullBodyVisible'), sideView: pass('sideView') }
}
