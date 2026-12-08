import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { FrameAt, FrameReader } from '../src/pose/frameReader'

// The real landmarker needs a browser (WebGL, WebAssembly); only the CPU fallback is mocked.
const cpuDetect = vi.fn()
vi.mock('../src/pose/landmarker', () => ({
  createPoseLandmarker: vi.fn(async () => ({ landmarker: { detectForVideo: cpuDetect, close: vi.fn() }, delegate: 'CPU' })),
}))
const { detectFrames } = await import('../src/pose/processVideo')
type Detector = Parameters<typeof detectFrames>[2]

const pose = (x: number) => ({ landmarks: [[{ x, y: 0.5, visibility: 0.9 }]] })
const image = {} as HTMLCanvasElement

/** Reader yielding the given frames, one per requested time. */
function fakeReader(frames: (FrameAt | null)[]): FrameReader {
  return {
    info: { width: 100, height: 100, duration: 1 },
    method: 'webcodecs',
    async *frames() {
      yield* frames
    },
    close: () => {},
  }
}

function fakeDetector(detect: (image: unknown, timestamp: number) => unknown, delegate: 'GPU' | 'CPU' = 'GPU'): Detector {
  return { landmarker: { detectForVideo: detect, close: vi.fn() } as unknown as Detector['landmarker'], delegate }
}

describe('detectFrames', () => {
  beforeEach(() => cpuDetect.mockReset())

  it('detects each picture once, reuses repeated pictures and keeps timestamps increasing', async () => {
    const timestamps: number[] = []
    let n = 0
    const detector = fakeDetector((_img, ts) => {
      timestamps.push(ts)
      return pose(++n / 10)
    })
    const reader = fakeReader([
      null, // before the first picture
      { image, frameTime: 0.04 },
      { image, frameTime: 0.04 }, // same picture again (25 fps video sampled at 30 fps)
      { image, frameTime: 0.08 },
    ])
    const progress: number[] = []
    const frames = await detectFrames(reader, [0, 0.0333, 0.0667, 0.1], detector, { onProgress: (p) => progress.push(p) })

    expect(frames.map((f) => f.landmarks?.[0].x ?? null)).toEqual([null, 0.1, 0.1, 0.2])
    expect(frames.map((f) => f.frameTime)).toEqual([undefined, 0.04, 0.04, 0.08])
    expect(frames.map((f) => f.time)).toEqual([0, 0.0333, 0.0667, 0.1])
    expect(timestamps).toEqual([33, 100])
    expect(progress).toEqual([0.25, 0.5, 0.75, 1])
  })

  it('detects every sample when picture times are unknown (seeking)', async () => {
    const detect = vi.fn(() => pose(0.3))
    const reader = fakeReader([
      { image, frameTime: null },
      { image, frameTime: null },
    ])
    // Two samples within the same millisecond still get strictly increasing timestamps.
    await detectFrames(reader, [1, 1.0001], fakeDetector(detect), {})
    expect(detect.mock.calls.map((c) => c[1])).toEqual([1000, 1001])
  })

  it('continues on the CPU when the GPU fails mid-way', async () => {
    let calls = 0
    const gpu = fakeDetector(() => {
      if (++calls === 2) throw new Error('WebGL context lost')
      return pose(0.1)
    })
    cpuDetect.mockReturnValue(pose(0.9))
    const reader = fakeReader([
      { image, frameTime: 0 },
      { image, frameTime: 0.1 },
      { image, frameTime: 0.2 },
    ])
    const frames = await detectFrames(reader, [0, 0.1, 0.2], gpu, {})
    expect(frames.map((f) => f.landmarks?.[0].x)).toEqual([0.1, 0.9, 0.9])
    expect(gpu.delegate).toBe('CPU')
    // The failed frame is detected again on the CPU with the same timestamp.
    expect(cpuDetect.mock.calls.map((c) => c[1])).toEqual([100, 200])
  })

  it('reports errors on the CPU instead of retrying forever', async () => {
    const cpu = fakeDetector(() => {
      throw new Error('broken')
    }, 'CPU')
    await expect(detectFrames(fakeReader([{ image, frameTime: 0 }]), [0], cpu, {})).rejects.toThrow('broken')
  })
})
