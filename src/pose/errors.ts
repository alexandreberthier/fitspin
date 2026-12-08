/** Error with a German message that can be shown to the user directly. */
export class UserFacingError extends Error {}

/**
 * MediaPipe always needs WebGL – also with the CPU delegate it uploads every video frame as a
 * WebGL texture. Without it (disabled hardware acceleration, blocked graphics driver, crashed
 * GPU process) the detection cannot run at all.
 */
export const WEBGL_MESSAGE =
  'Die Körpererkennung braucht die Grafikbeschleunigung deines Browsers (WebGL), und die ist gerade nicht verfügbar. ' +
  'Schließe den Browser einmal komplett und öffne ihn neu. Hilft das nicht: In den Browser-Einstellungen die ' +
  'Hardwarebeschleunigung einschalten – oder Chrome bzw. Edge verwenden.'

/** MediaPipe's WebAssembly runtime needs SIMD (Chrome 91, Firefox 89, Safari 16.4 and newer). */
export const BROWSER_TOO_OLD_MESSAGE =
  'Dein Browser ist zu alt für die Körpererkennung. Bitte aktualisiere ihn (am iPhone/iPad: iOS ab Version 16.4) ' +
  'oder nimm einen aktuellen Chrome, Edge, Firefox oder Safari.'

/** True if this browser can create a WebGL context right now. */
export function webglAvailable(): boolean {
  try {
    const canvas = document.createElement('canvas')
    const gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl')
    if (!gl) return false
    // Free the test context right away – browsers limit the number of live contexts.
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return true
  } catch {
    return false
  }
}

/** Smallest WebAssembly module using a SIMD instruction (v128 const, i8x16.popcnt). */
const SIMD_TEST_MODULE = new Uint8Array([
  0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11,
])

/** True if this browser supports WebAssembly with SIMD, which MediaPipe's runtime requires. */
export function wasmSimdAvailable(): boolean {
  try {
    return typeof WebAssembly === 'object' && WebAssembly.validate(SIMD_TEST_MODULE)
  } catch {
    return false
  }
}

/** Why the pose detection cannot run in this browser (message for the user), or null if it can. */
export function detectionSupportProblem(): string | null {
  // MediaPipe's runtime needs WebAssembly SIMD (e.g. Safari from 16.4).
  if (!wasmSimdAvailable()) return BROWSER_TOO_OLD_MESSAGE
  // Without WebGL neither the GPU nor the CPU delegate works (see WEBGL_MESSAGE).
  if (!webglAvailable()) return WEBGL_MESSAGE
  return null
}

/** Errors thrown from inside MediaPipe when WebGL is missing or was lost. */
const WEBGL_FAILURE = /GLctx|WebGL|activeTexture|kGpuService|OpenGL/i

/** Turns a WebGL failure from MediaPipe into an explanation for the user; other errors stay as they are. */
export function explainDetectionError(error: unknown): unknown {
  if (error instanceof UserFacingError) return error
  const message = error instanceof Error ? error.message : String(error)
  return WEBGL_FAILURE.test(message) ? new UserFacingError(WEBGL_MESSAGE) : error
}
