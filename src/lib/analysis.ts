import { ANALYSIS, PLAUSIBILITY, REFERENCE, SOURCES, type Range } from '../config'
import { JOINTS, LANDMARK_INDEX, type Joint, type PoseFrame, type Side } from '../pose/landmarks'
import {
  buildRevolutions,
  findDeadCentres,
  interpolateGaps,
  median,
  smoothSeries,
  standardDeviation,
  type Revolution,
  type Series,
} from './cycle'
import {
  anklePlantarflexion,
  backAngle,
  distance,
  elbowAngle,
  hipAngle,
  kneeFlexion,
  shoulderAngle,
  type Point,
} from './geometry'
import type { BikeType } from '../settings'
import { upperReference } from './references'

/** Joint angles of one frame in degrees; null = not measurable in this frame. */
export interface FrameAngles {
  time: number
  /** False if hip, knee or ankle were below the visibility threshold. */
  valid: boolean
  knee: number | null
  hip: number | null
  ankle: number | null
  shoulder: number | null
  /** Back (trunk) angle to the horizontal; needs a level camera. */
  back: number | null
  /** Elbow angle, 180° = straight arm. */
  elbow: number | null
  /** Horizontal distance hip → wrist and vertical drop hip → wrist (positive = hands lower), in pixels. */
  reachPx: number | null
  dropPx: number | null
  /** Ankle position in pixels (image y pointing down); used for dead centres and checks. */
  ankleX: number | null
  ankleY: number | null
  /** Segment lengths in pixels (hip–knee, knee–ankle, shoulder–hip); used for mm estimates. */
  thighLength: number | null
  shankLength: number | null
  torsoLength: number | null
}

const INVALID_FRAME = {
  valid: false,
  knee: null,
  hip: null,
  ankle: null,
  shoulder: null,
  back: null,
  elbow: null,
  reachPx: null,
  dropPx: null,
  ankleX: null,
  ankleY: null,
  thighLength: null,
  shankLength: null,
  torsoLength: null,
} as const

/** Joints whose visibility decides whether a frame is used at all (CLAUDE.md). */
const REQUIRED_JOINTS: Joint[] = ['hip', 'knee', 'ankle']

/**
 * Computes joint angles for every frame of one body side:
 * 1. frames where hip, knee or ankle are below the visibility threshold are discarded,
 * 2. each landmark's pixel coordinates are smoothed over time,
 * 3. the angles are computed from the smoothed points.
 * Optional joints (shoulder, elbow, foot) below the threshold only blank the
 * angles that need them.
 */
export function computeFrameAngles(frames: PoseFrame[], side: Side, width: number, height: number): FrameAngles[] {
  const idx = LANDMARK_INDEX[side]
  const minVis = ANALYSIS.minVisibility

  const valid = frames.map(
    (f) => !!f.landmarks && REQUIRED_JOINTS.every((j) => (f.landmarks![idx[j]]?.visibility ?? 0) >= minVis),
  )

  // Smoothed pixel coordinate series per joint.
  const smoothed = {} as Record<Joint, { x: Series; y: Series }>
  for (const joint of JOINTS) {
    const xs: Series = []
    const ys: Series = []
    frames.forEach((f, i) => {
      const lm = f.landmarks?.[idx[joint]]
      const ok = valid[i] && !!lm && lm.visibility >= minVis
      xs.push(ok ? lm.x * width : null)
      ys.push(ok ? lm.y * height : null)
    })
    smoothed[joint] = {
      x: smoothSeries(xs, ANALYSIS.smoothingWindow),
      y: smoothSeries(ys, ANALYSIS.smoothingWindow),
    }
  }

  const point = (joint: Joint, i: number): Point | null => {
    const x = smoothed[joint].x[i]
    const y = smoothed[joint].y[i]
    return x === null || y === null ? null : { x, y }
  }
  const finite = (v: number) => (Number.isFinite(v) ? v : null)

  return frames.map((f, i) => {
    const hip = point('hip', i)
    const knee = point('knee', i)
    const ankle = point('ankle', i)
    if (!valid[i] || !hip || !knee || !ankle) {
      return { time: f.time, ...INVALID_FRAME }
    }
    const shoulder = point('shoulder', i)
    const elbow = point('elbow', i)
    const foot = point('footIndex', i)
    const wrist = point('wrist', i)
    return {
      time: f.time,
      valid: true,
      knee: finite(kneeFlexion(hip, knee, ankle)),
      hip: shoulder ? finite(hipAngle(shoulder, hip, knee)) : null,
      ankle: foot ? finite(anklePlantarflexion(knee, ankle, foot)) : null,
      shoulder: shoulder && elbow ? finite(shoulderAngle(hip, shoulder, elbow)) : null,
      back: shoulder ? finite(backAngle(hip, shoulder)) : null,
      elbow: shoulder && elbow && wrist ? finite(elbowAngle(shoulder, elbow, wrist)) : null,
      reachPx: wrist ? Math.abs(wrist.x - hip.x) : null,
      dropPx: wrist ? wrist.y - hip.y : null,
      ankleX: ankle.x,
      ankleY: ankle.y,
      thighLength: distance(hip, knee),
      shankLength: distance(knee, ankle),
      torsoLength: shoulder ? distance(shoulder, hip) : null,
    }
  })
}

/** Median and spread of one metric over all revolutions. */
export interface MetricSummary {
  median: number
  /** Sample standard deviation across revolutions. */
  sd: number
  /** Number of revolutions that contributed a value. */
  count: number
  values: number[]
}

/** Why there is no reliable result. */
export type ResultProblem =
  /** No person (hip, knee, ankle) was detected reliably. */
  | 'no-person'
  /** Revolution-like movements were found, but they don't look like steady pedalling. */
  | 'not-pedalling'
  /** Too few complete revolutions. */
  | 'too-few'

export interface CycleSummary {
  /** Plausible revolutions only – all metrics are computed from these. */
  revolutions: Revolution[]
  /** Number of detected revolutions that failed the plausibility checks. */
  rejectedRevolutions: number
  bdcTimes: number[]
  tdcTimes: number[]
  /** True if at least ANALYSIS.minRevolutions plausible revolutions were found. */
  enoughRevolutions: boolean
  /** null = reliable result; otherwise the reason why there is none. */
  problem: ResultProblem | null
  /** Share of frames that passed the visibility check (0..1). */
  validFrameShare: number
  /** Median cadence in revolutions per minute, null if no revolution was found. */
  cadenceRpm: number | null
  /** Median shape of the ankle path (horizontal ÷ vertical extent), ≈ 1 for a side-on, level camera. */
  pathAspect: number | null
  /** True if pathAspect suggests the camera is not side-on or tilted. */
  cameraWarning: boolean
  /** Median radius of the ankle path in pixels (≈ crank length; the scale for mm estimates). */
  ankleRadiusPx: number | null
  /** Median segment lengths in pixels. */
  segments: { thigh: number | null; shank: number | null; torso: number | null }
  kneeAtBdc: MetricSummary | null
  ankleAtBdc: MetricSummary | null
  hipAtTdc: MetricSummary | null
  /** Median shoulder angle within each revolution, summarised over revolutions. */
  shoulder: MetricSummary | null
  /** Median back angle / elbow angle within each revolution, summarised over revolutions. */
  back: MetricSummary | null
  elbow: MetricSummary | null
  /** Median reach and drop (hip → wrist) in pixels over the plausible revolutions. */
  reachPx: number | null
  dropPx: number | null
}

function summarise(values: (number | null)[]): MetricSummary | null {
  const v = values.filter((x): x is number => x !== null && Number.isFinite(x))
  if (v.length === 0) return null
  return { median: median(v), sd: standardDeviation(v), count: v.length, values: v }
}

/**
 * Detects dead centres and revolutions from the ankle height and collects one
 * value per revolution for each metric. Values are never taken from a single
 * frame alone: they are read from smoothed landmarks and summarised as median
 * and standard deviation over all revolutions.
 */
export function summariseCycles(angles: FrameAngles[]): CycleSummary {
  const ankleY = interpolateGaps(
    angles.map((a) => a.ankleY),
    ANALYSIS.maxGapFrames,
  )
  const deadCentres = findDeadCentres(ankleY, ANALYSIS.minHalfCycleFrames)
  const candidates = buildRevolutions(deadCentres)

  const medianOf = (values: (number | null)[]) => {
    const v = values.filter((x): x is number => x !== null)
    return v.length ? median(v) : null
  }
  const segments = {
    thigh: medianOf(angles.map((a) => a.thighLength)),
    shank: medianOf(angles.map((a) => a.shankLength)),
    torso: medianOf(angles.map((a) => a.torsoLength)),
  }

  // --- Plausibility checks (technical thresholds, see PLAUSIBILITY in config.ts) ---
  const period = (r: Revolution) => angles[r.end].time - angles[r.start].time
  const extent = (r: Revolution, key: 'ankleX' | 'ankleY') => {
    const v = angles
      .slice(r.start, r.end + 1)
      .map((a) => a[key])
      .filter((x): x is number => x !== null)
    return v.length ? Math.max(...v) - Math.min(...v) : 0
  }
  const cadenceOk = (r: Revolution) => {
    const rpm = 60 / period(r)
    return rpm >= PLAUSIBILITY.minCadenceRpm && rpm <= PLAUSIBILITY.maxCadenceRpm
  }
  const typicalPeriod = median(candidates.filter(cadenceOk).map(period))
  const revolutions = candidates.filter(
    (r) =>
      cadenceOk(r) &&
      Math.abs(period(r) - typicalPeriod) <= PLAUSIBILITY.maxPeriodDeviation * typicalPeriod &&
      segments.shank !== null &&
      extent(r, 'ankleY') >= PLAUSIBILITY.minAnkleTravelToShank * segments.shank,
  )

  const at = (i: number, key: 'knee' | 'hip' | 'ankle') => angles[i]?.[key] ?? null
  const medianPeriod = median(revolutions.map(period))
  const pathAspect = medianOf(
    revolutions.map((r) => {
      const h = extent(r, 'ankleY')
      return h > 0 ? extent(r, 'ankleX') / h : null
    }),
  )
  // The axis that is not foreshortened by a slightly turned/tilted camera is the longer one.
  const ankleRadiusPx = medianOf(revolutions.map((r) => Math.max(extent(r, 'ankleX'), extent(r, 'ankleY')) / 2))

  const validFrameShare = angles.length ? angles.filter((a) => a.valid).length / angles.length : 0
  const enoughRevolutions = revolutions.length >= ANALYSIS.minRevolutions
  const problem: ResultProblem | null =
    validFrameShare === 0
      ? 'no-person'
      : enoughRevolutions
        ? null
        : candidates.length >= ANALYSIS.minRevolutions
          ? 'not-pedalling'
          : 'too-few'

  return {
    revolutions,
    rejectedRevolutions: candidates.length - revolutions.length,
    bdcTimes: deadCentres.bdc.map((i) => angles[i].time),
    tdcTimes: deadCentres.tdc.map((i) => angles[i].time),
    enoughRevolutions,
    problem,
    validFrameShare,
    cadenceRpm: Number.isFinite(medianPeriod) && medianPeriod > 0 ? 60 / medianPeriod : null,
    pathAspect,
    cameraWarning:
      pathAspect !== null && (pathAspect < PLAUSIBILITY.pathAspect.min || pathAspect > PLAUSIBILITY.pathAspect.max),
    ankleRadiusPx,
    segments,
    kneeAtBdc: summarise(revolutions.map((r) => at(r.start, 'knee'))),
    ankleAtBdc: summarise(revolutions.map((r) => at(r.start, 'ankle'))),
    hipAtTdc: summarise(revolutions.map((r) => at(r.tdc, 'hip'))),
    shoulder: summarise(revolutions.map((r) => withinMedian(r, 'shoulder'))),
    back: summarise(revolutions.map((r) => withinMedian(r, 'back'))),
    elbow: summarise(revolutions.map((r) => withinMedian(r, 'elbow'))),
    reachPx: medianOf(revolutions.map((r) => withinMedian(r, 'reachPx'))),
    dropPx: medianOf(revolutions.map((r) => withinMedian(r, 'dropPx'))),
  }

  /** Median of an upper-body value within one revolution (it hardly changes while pedalling). */
  function withinMedian(r: Revolution, key: 'shoulder' | 'back' | 'elbow' | 'reachPx' | 'dropPx'): number | null {
    const within = angles
      .slice(r.start, r.end)
      .map((a) => a[key])
      .filter((x): x is number => x !== null)
    return within.length ? median(within) : null
  }
}

export type Rating = 'low' | 'ok' | 'high' | 'info'

/** Compares a value with a reference range (bounds inclusive). */
export function rate(value: number, range: Range): Exclude<Rating, 'info'> {
  if (value < range.min) return 'low'
  if (value > range.max) return 'high'
  return 'ok'
}

/**
 * True if a bound of the reference range lies within the spread of the measurement
 * (median ± standard deviation over the revolutions – the faint bar in the report).
 * Then the single revolutions lie on both sides of the bound, and the measurement alone
 * does not allow a clear statement: no adjustment is suggested, only a second measurement.
 * The reference ranges themselves are unchanged.
 */
export function isBorderline(metric: Pick<MetricSummary, 'median' | 'sd'>, range: Range): boolean {
  const spread = Number.isFinite(metric.sd) ? metric.sd : 0
  return Math.abs(metric.median - range.min) <= spread || Math.abs(metric.median - range.max) <= spread
}

/** Which bound of the range a value is closer to. */
function nearerBound(value: number, range: Range): 'min' | 'max' {
  return Math.abs(value - range.min) <= Math.abs(value - range.max) ? 'min' : 'max'
}

export interface Finding {
  id: 'knee' | 'hip' | 'ankle' | 'shoulder' | 'back' | 'elbow'
  title: string
  /** Measured median ± spread, null if not measurable. */
  metric: MetricSummary | null
  /** Reference shown to the user, e.g. "33–43°". */
  reference: string
  /** Reference range for visualisation (absent if only a target value exists). */
  range?: Range
  /** Single target value (shoulder), if no range is defined. */
  target?: number
  /** Short literature source of the reference (shown in the report). */
  source?: string
  rating: Rating | null
  /** True if the measurement lies so close to a bound that it gives no clear statement (see isBorderline). */
  borderline?: boolean
  /** Plain-language explanation and suggestion (always phrased as a guideline). */
  text: string
}

/** Rated outside its range and clear enough to act on (not borderline). */
export function needsAdjustment(f: Pick<Finding, 'rating' | 'borderline'> | undefined): boolean {
  return (f?.rating === 'low' || f?.rating === 'high') && !f.borderline
}

/**
 * Values counted for "x of y values within the reference range". The ankle angle is left out:
 * its reference is practitioner experience only and it depends strongly on the pedalling style,
 * so it only supports the knee and never counts on its own.
 */
export function ratingCount(findings: Finding[]): { inRange: number; total: number } {
  const counted = findings.filter((f) => f.id !== 'ankle' && (f.rating === 'ok' || f.rating === 'low' || f.rating === 'high'))
  return { inRange: counted.filter((f) => f.rating === 'ok').length, total: counted.length }
}

const rangeText = (r: Range) => `${r.min}–${r.max}°`

/**
 * Turns the cycle summary into findings with plain-language suggestions.
 * Returns an empty list if there are not enough revolutions – then no
 * recommendation is given at all.
 */
export function buildFindings(summary: CycleSummary, bikeType: BikeType | null = null): Finding[] {
  if (summary.problem !== null || !summary.enoughRevolutions) return []

  const knee = summary.kneeAtBdc
  const kneeRange = REFERENCE.kneeFlexionAtBdc
  const kneeRating = knee ? rate(knee.median, kneeRange) : null
  const kneeBorderline = knee ? isBorderline(knee, kneeRange) : false
  // Only a clear knee result is supported by the ankle angle.
  const kneeClear = kneeBorderline ? null : kneeRating
  const ankle = summary.ankleAtBdc
  const ankleRating = ankle ? rate(ankle.median, REFERENCE.anklePlantarflexionAtBdc) : null
  const elbow = summary.elbow

  const notMeasurable = 'Nicht messbar – die nötigen Punkte wurden zu unsicher erkannt.'
  const noReference =
    bikeType === null
      ? 'Ob und wie dieser Wert bewertet wird, hängt vom Radtyp ab. Gib unter „Dein Rad“ an, welches Rad du fährst.'
      : 'Für dein Rad ist hierfür kein belegter Richtwert hinterlegt, daher dient der Wert nur zur Information.'

  const kneeText = {
    low: 'Dein Bein ist am unteren Totpunkt stärker gestreckt als der Richtwert. Das spricht eher für einen etwas zu hohen Sattel. Richtwert: Sattel etwas tiefer stellen – in kleinen Schritten und danach erneut messen.',
    high: 'Dein Knie ist am unteren Totpunkt stärker gebeugt als der Richtwert. Das spricht eher für einen etwas zu tiefen Sattel. Richtwert: Sattel etwas höher stellen – in kleinen Schritten und danach erneut messen.',
    ok: 'Die Kniebeugung am unteren Totpunkt liegt im Richtwertbereich. Die Sattelhöhe passt nach dieser Messung.',
  }
  const kneeBorderlineText = {
    low: 'Dein Kniewinkel liegt knapp unter dem Richtwert – einzelne Umdrehungen liegen aber schon im Bereich. Das kann auf einen minimal zu hohen Sattel hindeuten, ist aber keine klare Aussage. Richtwert: erst einmal nichts verstellen und mit einer zweiten Aufnahme nachmessen. Zeigt sie dasselbe, den Sattel in kleinen Schritten etwas tiefer stellen.',
    high: 'Dein Kniewinkel liegt knapp über dem Richtwert – einzelne Umdrehungen liegen aber schon im Bereich. Das kann auf einen minimal zu tiefen Sattel hindeuten, ist aber keine klare Aussage. Richtwert: erst einmal nichts verstellen und mit einer zweiten Aufnahme nachmessen. Zeigt sie dasselbe, den Sattel in kleinen Schritten etwas höher stellen.',
    okMin: 'Die Kniebeugung liegt im Richtwertbereich, aber nah an der Grenze zum gestreckten Bein – einzelne Umdrehungen liegen darunter. Verstellen musst du nichts; höher sollte der Sattel aber nicht werden.',
    okMax: 'Die Kniebeugung liegt im Richtwertbereich, aber nah an der Grenze zum stärker gebeugten Knie – einzelne Umdrehungen liegen darüber. Verstellen musst du nichts; tiefer sollte der Sattel aber nicht werden.',
  }
  const kneeTextValue = (() => {
    if (!knee || !kneeRating) return notMeasurable
    if (!kneeBorderline) return kneeText[kneeRating]
    if (kneeRating !== 'ok') return kneeBorderlineText[kneeRating]
    return nearerBound(knee.median, kneeRange) === 'min' ? kneeBorderlineText.okMin : kneeBorderlineText.okMax
  })()

  // The ankle angle depends strongly on pedalling style, so it is only used to
  // support (not to trigger) a saddle-height suggestion.
  let ankleTextValue = notMeasurable
  if (ankleRating === 'ok') {
    ankleTextValue = 'Die Fußstellung am unteren Totpunkt liegt im Richtwertbereich.'
  } else if (ankleRating === 'high') {
    ankleTextValue =
      kneeClear === 'low'
        ? 'Deine Fußspitze zeigt am unteren Totpunkt stärker nach unten als der Richtwert. Zusammen mit dem gestreckten Knie spricht auch das für einen etwas zu hohen Sattel.'
        : 'Deine Fußspitze zeigt am unteren Totpunkt stärker nach unten als der Richtwert. Das hängt stark vom Tretstil ab und ist allein kein Grund, etwas zu verstellen.'
  } else if (ankleRating === 'low') {
    ankleTextValue =
      kneeClear === 'high'
        ? 'Deine Ferse ist am unteren Totpunkt tiefer als der Richtwert. Zusammen mit dem stark gebeugten Knie spricht auch das für einen etwas zu tiefen Sattel.'
        : 'Deine Ferse ist am unteren Totpunkt tiefer als der Richtwert. Das hängt stark vom Tretstil ab und ist allein kein Grund, etwas zu verstellen.'
  }

  /** Hip, back and shoulder: rated if a reference exists for the bike type (lib/references.ts). */
  const upper = (
    id: 'hip' | 'back' | 'shoulder',
    title: string,
    metric: MetricSummary | null,
    infoText: string,
    fallback: Pick<Finding, 'reference' | 'target' | 'source'>,
  ): Finding => {
    const ref = upperReference(id, bikeType)
    if (!metric) return { id, title, metric, ...fallback, rating: null, text: notMeasurable }
    if (!ref) return { id, title, metric, ...fallback, rating: 'info', text: infoText }
    const rating = rate(metric.median, ref.range)
    const borderline = isBorderline(metric, ref.range)
    let text = ref.text[rating]
    if (borderline && rating !== 'ok') {
      text = `Der Wert liegt nur knapp ${rating === 'low' ? 'unter' : 'über'} dem Richtwert, einzelne Umdrehungen liegen schon im Bereich – erst nachmessen, bevor du etwas verstellst. Zur Einordnung: ${text}`
    } else if (borderline) {
      text = `${text} Er liegt allerdings nah an der Grenze.`
    }
    return {
      id,
      title,
      metric,
      reference: `${rangeText(ref.range)} (${ref.label})`,
      range: ref.range,
      rating,
      borderline,
      text,
      source: ref.source,
    }
  }

  return [
    {
      id: 'knee',
      title: 'Sattelhöhe (Kniebeugung am unteren Totpunkt)',
      metric: knee,
      reference: `${rangeText(REFERENCE.kneeFlexionAtBdc)} (dynamisch gemessen)`,
      range: kneeRange,
      source: SOURCES.knee,
      rating: kneeRating,
      borderline: kneeBorderline,
      text: kneeTextValue,
    },
    upper('hip', 'Hüftwinkel am oberen Totpunkt', summary.hipAtTdc, noReference, {
      reference: 'kein Richtwert für dein Rad (Info)',
    }),
    {
      id: 'ankle',
      title: 'Fußstellung am unteren Totpunkt (Näherung)',
      metric: ankle,
      reference: `${rangeText(REFERENCE.anklePlantarflexionAtBdc)} Plantarflexion`,
      range: REFERENCE.anklePlantarflexionAtBdc,
      source: SOURCES.ankle,
      rating: ankleRating,
      borderline: ankle ? isBorderline(ankle, REFERENCE.anklePlantarflexionAtBdc) : false,
      text: ankleTextValue,
    },
    upper(
      'shoulder',
      'Schulterwinkel (Rumpf–Oberarm)',
      summary.shoulder,
      'Nur zur Information: Für deinen Radtyp ist kein Toleranzbereich hinterlegt, daher gibt es hier keine Empfehlung.',
      bikeType === 'road'
        ? { reference: `ca. ${REFERENCE.shoulderAngleTarget}°`, target: REFERENCE.shoulderAngleTarget, source: SOURCES.shoulderRoad }
        : { reference: 'kein Richtwert für dein Rad (Info)' },
    ),
    upper(
      'back',
      bikeType === 'tt' ? 'Rückenwinkel (Aero-Position)' : upperReference('back', bikeType) ? 'Rückenwinkel' : 'Rückenwinkel – Aero-Anzeiger',
      summary.back,
      'Winkel deines Rückens zur Waagerechten. Je flacher, desto weniger Luftwiderstand – aber desto mehr Belastung für Rücken, Nacken und Hüfte. Für dein Rad ist kein Richtwert hinterlegt; der Wert eignet sich gut zum Vergleichen zwischen Messungen.',
      { reference: 'kein Richtwert (Info)' },
    ),
    {
      id: 'elbow',
      title: 'Ellbogenwinkel',
      metric: elbow,
      reference: 'kein Richtwert (Info)',
      rating: elbow ? 'info' : null,
      text: elbow
        ? 'Winkel zwischen Ober- und Unterarm (180° = gestreckter Arm). Leicht gebeugte Arme federn Stöße ab; der Wert ist hier nur zur Information.'
        : notMeasurable,
    },
  ]
}
