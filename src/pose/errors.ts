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

/** Errors thrown from inside MediaPipe when WebGL is missing or was lost. */
const WEBGL_FAILURE = /GLctx|WebGL|activeTexture|kGpuService|OpenGL/i

/** Turns a WebGL failure from MediaPipe into an explanation for the user; other errors stay as they are. */
export function explainDetectionError(error: unknown): unknown {
  if (error instanceof UserFacingError) return error
  const message = error instanceof Error ? error.message : String(error)
  return WEBGL_FAILURE.test(message) ? new UserFacingError(WEBGL_MESSAGE) : error
}
