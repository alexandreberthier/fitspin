// Central place for ALL reference values and thresholds.
//
// Source of the reference ranges: project specification (CLAUDE.md, section
// "Fachliche Regeln"). Do not change them without the project owner's OK and
// do not add new ones without a source.

/** A reference range in degrees. */
export interface Range {
  min: number
  max: number
}

export const REFERENCE = {
  /** Knee flexion at bottom dead centre, DYNAMIC measurement (video).
   *  Source: CLAUDE.md. (A static measurement would be 25–35°.) */
  kneeFlexionAtBdc: { min: 33, max: 43 } satisfies Range,

  /** Ankle plantarflexion at bottom dead centre, approx. 5–15°. Source: CLAUDE.md. */
  anklePlantarflexionAtBdc: { min: 5, max: 15 } satisfies Range,

  /** Hip angle (shoulder–hip–knee) at top dead centre, road bike, approx. 55–65°.
   *  Source: CLAUDE.md. */
  hipAngleAtTdc: { min: 55, max: 65 } satisfies Range,

  /** Shoulder angle (trunk–upper arm), approx. 90°. Source: CLAUDE.md.
   *  OPEN QUESTION: the specification gives no tolerance band, so the app
   *  shows this value for information only and makes no recommendation. */
  shoulderAngleTarget: 90,
} as const

export const ANALYSIS = {
  /** Frames with visibility below this at hip, knee or ankle are discarded.
   *  Source: CLAUDE.md. */
  minVisibility: 0.6,

  /** Minimum number of crank revolutions to average over. Source: CLAUDE.md. */
  minRevolutions: 5,

  /** Frames per second at which the video is sampled (technical parameter). */
  sampleFps: 30,

  /** Centred moving-average window (in frames) for smoothing landmarks
   *  (technical parameter, odd number). */
  smoothingWindow: 5,

  /** Gaps of discarded frames up to this length are interpolated before
   *  dead-centre detection (technical parameter). */
  maxGapFrames: 5,

  /** A half revolution (segment above/below the mean ankle height) must span at
   *  least this many frames to count; suppresses jitter (technical parameter). */
  minHalfCycleFrames: 4,
} as const

export type ModelVariant = 'heavy' | 'full'

export const MODELS: Record<ModelVariant, { path: string; label: string; hint: string }> = {
  heavy: {
    path: '/models/pose_landmarker_heavy.task',
    label: 'Genau (heavy)',
    hint: 'Beste Genauigkeit, braucht mehr Rechenleistung.',
  },
  full: {
    path: '/models/pose_landmarker_full.task',
    label: 'Schnell (full)',
    hint: 'Schneller, besonders am Handy. Etwas ungenauer.',
  },
}

export const WASM_PATH = '/mediapipe/wasm'
