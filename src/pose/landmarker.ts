import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision'
import { MODELS, WASM_PATH, type ModelUse } from '../config'
import { detectionSupportProblem, UserFacingError } from './errors'

export type Delegate = 'GPU' | 'CPU'

async function assertModelAvailable(path: string): Promise<void> {
  let ok = false
  try {
    const response = await fetch(path, { method: 'HEAD' })
    // Vite's dev server answers unknown paths with index.html, so check the type too.
    ok = response.ok && !(response.headers.get('content-type') ?? '').includes('text/html')
  } catch {
    ok = false
  }
  if (!ok) {
    throw new UserFacingError(
      `Die Modelldatei wurde nicht gefunden (${path}). Bitte lade sie herunter und lege sie in den Ordner public/models/ – siehe README.`,
    )
  }
}

/**
 * Creates a PoseLandmarker in VIDEO mode on the first delegate that works. By default it tries
 * the GPU first and falls back to the CPU, because not every (mobile) browser supports WebGL2
 * delegates. Both still need WebGL for reading the video frames.
 */
export async function createPoseLandmarker(
  use: ModelUse,
  delegates: Delegate[] = ['GPU', 'CPU'],
): Promise<{ landmarker: PoseLandmarker; delegate: Delegate }> {
  const problem = detectionSupportProblem()
  if (problem) throw new UserFacingError(problem)
  const modelAssetPath = MODELS[use]
  await assertModelAvailable(modelAssetPath)
  const vision = await FilesetResolver.forVisionTasks(WASM_PATH)

  let lastError: unknown
  for (const delegate of delegates) {
    try {
      const landmarker = await PoseLandmarker.createFromOptions(vision, {
        baseOptions: { modelAssetPath, delegate },
        runningMode: 'VIDEO',
        numPoses: 1,
      })
      return { landmarker, delegate }
    } catch (error) {
      console.warn(`${delegate} delegate failed`, error)
      lastError = error
    }
  }
  throw lastError
}
