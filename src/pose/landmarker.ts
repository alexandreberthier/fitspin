import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision'
import { MODELS, WASM_PATH, type ModelVariant } from '../config'

/** Error with a German message that can be shown to the user directly. */
export class UserFacingError extends Error {}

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
 * Creates a PoseLandmarker in VIDEO mode. Tries the GPU first and falls back
 * to the CPU, because not every (mobile) browser supports WebGL2 delegates.
 */
export async function createPoseLandmarker(variant: ModelVariant): Promise<PoseLandmarker> {
  const modelAssetPath = MODELS[variant].path
  await assertModelAvailable(modelAssetPath)
  const vision = await FilesetResolver.forVisionTasks(WASM_PATH)

  const create = (delegate: 'GPU' | 'CPU') =>
    PoseLandmarker.createFromOptions(vision, {
      baseOptions: { modelAssetPath, delegate },
      runningMode: 'VIDEO',
      numPoses: 1,
    })

  try {
    return await create('GPU')
  } catch (gpuError) {
    console.warn('GPU delegate failed, falling back to CPU', gpuError)
    return await create('CPU')
  }
}
