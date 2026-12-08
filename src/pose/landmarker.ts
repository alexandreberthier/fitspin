import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision'
import { MODELS, WASM_PATH, type ModelUse } from '../config'
import { UserFacingError, WEBGL_MESSAGE, webglAvailable } from './errors'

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
 * Both still need WebGL for reading the video frames.
 */
export async function createPoseLandmarker(use: ModelUse): Promise<PoseLandmarker> {
  // Checked first: without WebGL neither delegate works (see WEBGL_MESSAGE).
  if (!webglAvailable()) throw new UserFacingError(WEBGL_MESSAGE)
  const modelAssetPath = MODELS[use]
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
