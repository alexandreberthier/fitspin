import { describe, expect, it } from 'vitest'
import { chooseSide } from '../src/lib/side'
import { LANDMARK_INDEX, type Landmark, type PoseFrame } from '../src/pose/landmarks'

function frameWithVisibility(left: number, right: number): PoseFrame {
  const landmarks: Landmark[] = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0 }))
  for (const index of Object.values(LANDMARK_INDEX.left)) landmarks[index].visibility = left
  for (const index of Object.values(LANDMARK_INDEX.right)) landmarks[index].visibility = right
  return { time: 0, landmarks }
}

describe('chooseSide', () => {
  it('picks the side with higher mean visibility', () => {
    expect(chooseSide([frameWithVisibility(0.9, 0.4), frameWithVisibility(0.8, 0.5)])).toBe('left')
    expect(chooseSide([frameWithVisibility(0.3, 0.95)])).toBe('right')
  })

  it('averages over all frames', () => {
    expect(chooseSide([frameWithVisibility(1, 0), frameWithVisibility(0, 0.9), frameWithVisibility(0, 0.9)])).toBe(
      'right',
    )
  })

  it('ignores frames without a pose and falls back to right', () => {
    expect(chooseSide([{ time: 0, landmarks: null }])).toBe('right')
  })
})
