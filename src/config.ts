// Central place for ALL reference values and thresholds.
//
// The reference ranges were specified by the project owner (CLAUDE.md, section
// "Fachliche Regeln") or added after research with the owner's approval; every
// range names its literature source below and in SOURCES (shown in the report).
// Do not change them without the project owner's OK and do not add new ones
// without a source.

/** A reference range in degrees. */
export interface Range {
  min: number
  max: number
}

export const REFERENCE = {
  /** Knee flexion at bottom dead centre, DYNAMIC measurement (video).
   *  Main source: Millour, Duc, Puel & Bertucci (2019, Acta of Bioengineering and
   *  Biomechanics 21(4):93–99, PMID 32022807): 26 cyclists, 2D video analysis while
   *  pedalling (the same method as this app); dynamic knee angle 8° larger than the
   *  static one, they suggest 33–43° during pedalling. Supported by the systematic
   *  review Bini & Priego-Quesada (2022, J Sports Sci 40(4):386–400, PMID 34706617,
   *  41 studies): "strong evidence" to set saddle height from DYNAMIC knee angles.
   *  Background: the classic static range 25–35° (Holmes et al. 1994) plus ~8° gives
   *  the same range (Bini & Hume 2016); Scoz et al. (2021): 32–42° in 3D fitting data. */
  kneeFlexionAtBdc: { min: 33, max: 43 } satisfies Range,

  /** Ankle plantarflexion at bottom dead centre, approx. 5–15°. Source: Burt (2014),
   *  practitioner experience; de Vey Mestdagh (1998) gives 13°. Both are listed as
   *  experience-based in Holliday & Swart (2021, Sports Medicine and Health Science
   *  3(2):93–100, PMC9219349). No controlled studies (none found up to 2026);
   *  ankle angles vary a lot between riders. */
  anklePlantarflexionAtBdc: { min: 5, max: 15 } satisfies Range,

  /** Hip angle (shoulder–hip–knee) at top dead centre, road bike, approx. 55–65°.
   *  Source: Burt (2014), practitioner experience, listed in Holliday & Swart (2021,
   *  PMC9219349); not validated by controlled studies. */
  hipAngleAtTdc: { min: 55, max: 65 } satisfies Range,

  /** Shoulder angle (trunk–upper arm) on a road bike, approx. 90° with hands on the
   *  hoods. Source: rule of thumb of bike-fitting guides (e.g. REI); Holliday & Swart
   *  (2021, PMC9219349) list no studies for the shoulder. No tolerance band is sourced,
   *  so the app shows this value for information only. */
  shoulderAngleTarget: 90,

  // --- Triathlon / time-trial bikes (aero position) ---
  // Added after own research, approved by the project owner (Dec 2026). These are
  // practitioner/coach guidance, not results of controlled studies; landmark
  // conventions differ between sources, so they are orientation values.

  /** Back (trunk) angle to the horizontal, 10–20°. Coach guidance: short course
   *  10–15°, long course 15–20° (Slowtwitch). A lab study on time-trial positions
   *  (University of Birmingham) found the best compromise of aerodynamics and
   *  physiology at about 12° trunk angle. */
  triBackAngle: { min: 10, max: 20 } satisfies Range,

  /** Shoulder angle (trunk–upper arm) in the aero position, 80–90°. Fitter guidance:
   *  BikeFit ~90°, Empfield ~80° (different landmarks). */
  triShoulderAngle: { min: 80, max: 90 } satisfies Range,

  // --- Mountain bike ---
  // Source: Scoz et al. (2021), "Discomfort, pain and fatigue levels of 160 cyclists
  // after a kinematic bike-fitting method", BMJ Open Sport Exerc Med 7:e001096,
  // Table 2: reference ranges from 3D bike-fitting data (Retul), used for 160
  // amateur mountain bikers. Approved by the project owner (Dec 2026).
  // (The same table gives max. knee extension 32–42°, consistent with 33–43° above.)

  /** Back angle to the horizontal (hip–shoulder), 50–65°. */
  mtbBackAngle: { min: 50, max: 65 } satisfies Range,
  /** Hip angle at its most closed point (knee–hip–shoulder), 66–76° – compared with
   *  our hip angle at top dead centre, where the hip is most closed. */
  mtbHipAngleClosed: { min: 66, max: 76 } satisfies Range,
  /** Shoulder angle hip–shoulder–elbow, 60–70°. */
  mtbShoulderAngle: { min: 60, max: 70 } satisfies Range,

  // --- Trekking / city bike ---
  /** Angle upper arm–trunk 70–90°. Source: ADAC advice on the riding position of
   *  trekking and city bikes (consumer guide, not a study). Approved by the project
   *  owner (Dec 2026). No sourced values for hip and back. */
  trekkingShoulderAngle: { min: 70, max: 90 } satisfies Range,
} as const

export const ANALYSIS = {
  /** Frames with visibility below this at hip, knee or ankle are discarded.
   *  Source: CLAUDE.md. */
  minVisibility: 0.6,

  /** Minimum number of crank revolutions to average over. Source: CLAUDE.md. */
  minRevolutions: 5,

  /** Frames per second at which the video is sampled (technical parameter). */
  sampleFps: 30,

  /** Longer videos are only analysed for this many seconds from the middle, so the
   *  analysis stays fast on phones. 60 s at a normal cadence are far more than
   *  `minRevolutions` (technical parameter). */
  maxAnalysisSeconds: 60,

  /** Window (in frames) of the local quadratic fit (Savitzky–Golay) that smooths the
   *  landmarks (technical parameter, odd number). At `sampleFps` = 30 and 60–110 rpm it
   *  shifts the knee angle at BDC by < 0.5° in simulations (a moving average: 2.5–7°). */
  smoothingWindow: 5,

  /** Gaps of discarded frames up to this length are interpolated before
   *  dead-centre detection (technical parameter). */
  maxGapFrames: 5,

  /** A half revolution (segment above/below the mean ankle height) must span at
   *  least this many frames to count; suppresses jitter (technical parameter). */
  minHalfCycleFrames: 4,
} as const

/** Plausibility checks against "fake" revolutions (e.g. someone standing next to
 *  the bike). ALL values are TECHNICAL parameters, not fitting reference values. */
export const PLAUSIBILITY = {
  /** Revolutions outside this cadence range are ignored. */
  minCadenceRpm: 30,
  maxCadenceRpm: 150,
  /** A revolution may differ from the median revolution duration by at most this share. */
  maxPeriodDeviation: 0.3,
  /** Vertical ankle travel per revolution must be at least this share of the shank
   *  length (on a bike it is roughly twice the crank length ≈ 0.8 × shank). */
  minAnkleTravelToShank: 0.3,
  /** Above this spread (standard deviation over the revolutions, degrees) a value is marked as
   *  "unsicher erkannt" in the table of all values. Well-detected values vary by about 1–5°;
   *  arms or hands hidden behind the handlebar gave 15–25° in test recordings. */
  unreliableSpreadDeg: 10,
  /** Live mode: if a person was found in less than this share of the frames during
   *  recording, the analysis is skipped and the user asked to record again. */
  minLivePersonShare: 0.3,
} as const

/** Short source notes shown in the report next to each reference range. */
export const SOURCES = {
  knee: 'Millour et al. 2019 (Videoanalyse beim Treten: 33–43°); Übersichtsarbeit Bini & Priego-Quesada 2022',
  ankle: 'Holliday & Swart 2021: nur Praxiserfahrung von Bike-Fittern (Burt 2014), keine Studien',
  hipRoad: 'Holliday & Swart 2021: Praxiserfahrung von Bike-Fittern (Burt 2014)',
  shoulderRoad: 'Faustregel aus Bike-Fitting-Ratgebern – Holliday & Swart 2021 nennen dazu keine Studien',
  tt: 'Empfehlungen von Bike-Fittern und Trainern (BikeFit, Slowtwitch), Studie Univ. Birmingham',
  mtb: 'Scoz et al. 2021, BMJ Open Sport & Exercise Medicine (3D-Bike-Fitting-Daten)',
  trekking: 'ADAC-Ratgeber zur Sitzposition',
  bodyHeight: 'Körperproportionen nach Drillis & Contini 1966 (Ober- + Unterschenkel ≈ 49 % der Körpergröße)',
} as const

/** Body proportions for the fallback scale when the crank length is unknown.
 *  Thigh + shank (hip–knee–ankle) ≈ 0.49 × body height: Drillis & Contini (1966)
 *  give 0.245 + 0.246 (thigh value confirmed via Plagenhoef et al. 1983); another
 *  common table (Winter) gives 0.254 + 0.233 – both sum to ≈ 0.49. Individual
 *  proportions vary by a few percent, so this scale is less exact than the crank. */
export const ANTHROPOMETRY = {
  legToHeight: 0.49,
} as const

/** Adjustment hints. TECHNICAL value for user guidance, not a fitting reference. */
export const ADJUST = {
  /** Above this estimated saddle change (mm) the app recommends checking the
   *  camera/measurement first and adjusting in several steps. */
  largeChangeMm: 20,
  /** If the scales from crank length and body height differ by more than this share,
   *  the report warns (camera not side-on, wide-angle lens or a wrong entry). */
  scaleMismatch: 0.15,
} as const

/** Live camera mode. ALL values here are TECHNICAL parameters for usability,
 *  not fitting reference values. */
export const LIVE = {
  /** Height of the saddle guide line in the camera image (share of the image height from
   *  the top). With a level camera, saddle at 40 % puts the camera a bit below saddle
   *  height and leaves more room below (feet) than above (head) – framing only. */
  saddleGuideY: 0.4,
  /** Countdown before recording starts, so the rider can get on the bike. */
  countdownSeconds: 10,
  /** Length of the recording. At ~80–90 rpm this gives well over 5 revolutions. */
  recordSeconds: 20,
  /** Body points must keep this margin (fraction of the image) from the image border. */
  frameMargin: 0.02,
  /** Side-view check: distance between left and right shoulder (and hip) relative
   *  to the torso length. Technical estimate: close to 0 in a true side view,
   *  roughly 0.7–1 when filmed from the front. */
  maxLeftRightRatio: 0.35,
  /** Live checks are evaluated over this many recent frames … */
  checkWindow: 20,
  /** … and count as passed if at least this share of them passes (avoids flicker). */
  checkPassShare: 0.7,
  /** Recording bitrate; high enough for clean frames when seeking during analysis. */
  videoBitsPerSecond: 5_000_000,
  /** Phone spirit level: camera tilt (up/down) and horizon tilt up to this many
   *  degrees count as "level". Technical tolerance for small sensor noise. */
  levelToleranceDeg: 3,
  /** Maximum bitrate for the live phone → desktop video (local network). */
  phoneStreamBitrate: 8_000_000,
  /** Auto start: number of consecutive revolutions the rider must pedal first … */
  autoStartRevolutions: 3,
  /** … and how long all checks must pass without interruption (s) … */
  autoStartHoldSeconds: 3,
  /** … before a short 3-2-1 countdown starts the recording. */
  autoCountdownSeconds: 3,
  /** Pedalling counts as "still going" if the last revolution is at most this old (s). */
  pedallingTimeoutSeconds: 2,
} as const

/**
 * Pose models, served locally from public/models/. No setting (decision 01.12.2026:
 * the analysis should always be as accurate as possible):
 * - analysis: "heavy", the most accurate model – used for EVERY evaluation of a video,
 *   so all values in the report come from it.
 * - preview: "full", smaller and faster – only for the live preview (alignment checks,
 *   auto start, live values), which has to keep up with the camera even on phones.
 */
export const MODELS = {
  analysis: '/models/pose_landmarker_heavy.task',
  preview: '/models/pose_landmarker_full.task',
} as const

export type ModelUse = keyof typeof MODELS

export const WASM_PATH = '/mediapipe/wasm'
