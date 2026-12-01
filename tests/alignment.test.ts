import { describe, expect, it } from 'vitest'
import { checkAlignment, stableChecks, type AlignmentStatus } from '../src/lib/alignment'
import { LANDMARK_INDEX, type Landmark } from '../src/pose/landmarks'

const ASPECT = 16 / 9

/** Rider seen from the side: right side faces the camera, left side hidden behind it. */
function sideViewPose(): Landmark[] {
  const lm: Landmark[] = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0.2 }))
  const set = (i: number, x: number, y: number, visibility: number) => (lm[i] = { x, y, visibility })
  const r = LANDMARK_INDEX.right
  const l = LANDMARK_INDEX.left
  const points: [keyof typeof r, number, number][] = [
    ['shoulder', 0.6, 0.3],
    ['elbow', 0.66, 0.45],
    ['wrist', 0.72, 0.55],
    ['hip', 0.4, 0.45],
    ['knee', 0.5, 0.65],
    ['ankle', 0.47, 0.85],
    ['heel', 0.45, 0.88],
    ['footIndex', 0.53, 0.88],
  ]
  for (const [joint, x, y] of points) {
    set(r[joint], x, y, 0.95)
    set(l[joint], x + 0.01, y + 0.005, 0.5) // hidden side: almost the same position
  }
  return lm
}

describe('checkAlignment', () => {
  it('reports no person without landmarks', () => {
    expect(checkAlignment(null, ASPECT)).toEqual({
      personFound: false,
      fullBodyVisible: false,
      sideView: false,
      side: null,
    })
  })

  it('passes a clean side view and picks the visible side', () => {
    expect(checkAlignment(sideViewPose(), ASPECT)).toEqual({
      personFound: true,
      fullBodyVisible: true,
      sideView: true,
      side: 'right',
    })
  })

  it('fails the full-body check when the foot is outside the image', () => {
    const lm = sideViewPose()
    lm[LANDMARK_INDEX.right.footIndex] = { x: 0.53, y: 0.995, visibility: 0.95 }
    expect(checkAlignment(lm, ASPECT).fullBodyVisible).toBe(false)
  })

  it('fails the full-body check when a joint is barely visible', () => {
    const lm = sideViewPose()
    lm[LANDMARK_INDEX.right.knee].visibility = 0.3
    expect(checkAlignment(lm, ASPECT).fullBodyVisible).toBe(false)
  })

  it('fails the side-view check when filmed from the front', () => {
    const lm = sideViewPose()
    // shoulders and hips far apart horizontally, like in a frontal view
    lm[LANDMARK_INDEX.left.shoulder] = { x: 0.4, y: 0.3, visibility: 0.95 }
    lm[LANDMARK_INDEX.left.hip] = { x: 0.3, y: 0.45, visibility: 0.95 }
    expect(checkAlignment(lm, ASPECT).sideView).toBe(false)
  })
})

describe('stableChecks', () => {
  const ok: AlignmentStatus = { personFound: true, fullBodyVisible: true, sideView: true, side: 'right' }
  const bad: AlignmentStatus = { personFound: true, fullBodyVisible: false, sideView: true, side: 'right' }

  it('passes when most recent frames pass', () => {
    const history = [...Array(8).fill(ok), ...Array(2).fill(bad)]
    expect(stableChecks(history).fullBodyVisible).toBe(true)
  })

  it('fails when too many recent frames fail', () => {
    const history = [...Array(6).fill(ok), ...Array(4).fill(bad)]
    expect(stableChecks(history).fullBodyVisible).toBe(false)
    expect(stableChecks(history).sideView).toBe(true)
  })

  it('fails everything without history', () => {
    expect(stableChecks([])).toEqual({ personFound: false, fullBodyVisible: false, sideView: false })
  })
})
