import { JOINTS, LANDMARK_INDEX, type PoseFrame, type Side } from '../pose/landmarks'

/**
 * Picks the body side facing the camera: the side whose landmarks have the
 * higher mean `visibility` over all frames. Falls back to 'right' when no pose
 * was detected at all.
 */
export function chooseSide(frames: PoseFrame[]): Side {
  const meanVisibility = (side: Side): number => {
    let sum = 0
    let count = 0
    for (const frame of frames) {
      if (!frame.landmarks) continue
      for (const joint of JOINTS) {
        const lm = frame.landmarks[LANDMARK_INDEX[side][joint]]
        if (lm) {
          sum += lm.visibility
          count++
        }
      }
    }
    return count === 0 ? 0 : sum / count
  }
  return meanVisibility('left') > meanVisibility('right') ? 'left' : 'right'
}
