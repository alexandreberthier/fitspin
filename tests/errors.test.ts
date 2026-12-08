import { describe, expect, it } from 'vitest'
import { explainDetectionError, UserFacingError, WEBGL_MESSAGE } from '../src/pose/errors'

describe('explainDetectionError', () => {
  it('explains MediaPipe crashes caused by missing WebGL', () => {
    // Firefox with WebGL disabled (seen in the wild, 08.12.2026)
    const firefox = new TypeError('can\'t access property "activeTexture", GLctx is undefined')
    const chrome = new TypeError("Cannot read properties of undefined (reading 'activeTexture')")
    for (const error of [firefox, chrome]) {
      const explained = explainDetectionError(error)
      expect(explained).toBeInstanceOf(UserFacingError)
      expect((explained as Error).message).toBe(WEBGL_MESSAGE)
    }
  })

  it('leaves other errors and user-facing errors unchanged', () => {
    const other = new Error('Die Videolänge konnte nicht ermittelt werden.')
    expect(explainDetectionError(other)).toBe(other)
    const userFacing = new UserFacingError('schon erklärt')
    expect(explainDetectionError(userFacing)).toBe(userFacing)
  })
})

describe('wasmSimdAvailable', () => {
  it('recognises WebAssembly SIMD (supported by Node, like by all current browsers)', async () => {
    const { wasmSimdAvailable } = await import('../src/pose/errors')
    expect(wasmSimdAvailable()).toBe(true)
  })
})
