import { ANALYSIS, PLAUSIBILITY, REFERENCE, type Range } from '../config'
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
  rating: Rating | null
  /** Plain-language explanation and suggestion (always phrased as a guideline). */
  text: string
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
  const kneeRating = knee ? rate(knee.median, REFERENCE.kneeFlexionAtBdc) : null
  const hip = summary.hipAtTdc
  // The hip reference range applies to road bikes only (CLAUDE.md); for other
  // bikes (or if unknown) the value is shown for information only.
  const hipRated = bikeType === 'road'
  const hipRating = hip ? (hipRated ? rate(hip.median, REFERENCE.hipAngleAtTdc) : 'info') : null
  const ankle = summary.ankleAtBdc
  const ankleRating = ankle ? rate(ankle.median, REFERENCE.anklePlantarflexionAtBdc) : null
  const shoulder = summary.shoulder
  const back = summary.back
  const elbow = summary.elbow
  const tt = bikeType === 'tt'

  const notMeasurable = 'Nicht messbar – die nötigen Punkte wurden zu unsicher erkannt.'

  const kneeText = {
    low: 'Dein Bein ist am unteren Totpunkt stärker gestreckt als der Richtwert. Das spricht eher für einen etwas zu hohen Sattel. Richtwert: Sattel etwas tiefer stellen – in kleinen Schritten und danach erneut messen.',
    high: 'Dein Knie ist am unteren Totpunkt stärker gebeugt als der Richtwert. Das spricht eher für einen etwas zu tiefen Sattel. Richtwert: Sattel etwas höher stellen – in kleinen Schritten und danach erneut messen.',
    ok: 'Die Kniebeugung am unteren Totpunkt liegt im Richtwertbereich. Die Sattelhöhe passt nach dieser Messung.',
  }

  const hipText = {
    low: 'Der Hüftwinkel am oberen Totpunkt ist kleiner als der Richtwert, die Hüfte ist also recht geschlossen. Mögliche Stellschrauben: Lenker etwas höher oder näher (z. B. Spacer, kürzerer Vorbau). Prüfe aber zuerst die Sattelhöhe.',
    high: 'Der Hüftwinkel am oberen Totpunkt ist größer als der Richtwert – du sitzt eher aufrecht. Für Komfort ist das in Ordnung; wer sportlicher sitzen möchte, kann den Lenker etwas tiefer oder weiter vorne montieren.',
    ok: 'Der Hüftwinkel am oberen Totpunkt liegt im Richtwertbereich für ein Rennrad.',
    info:
      bikeType === null
        ? 'Der Richtwert für den Hüftwinkel gilt fürs Rennrad. Gib unter „Dein Rad“ an, welches Rad du fährst – beim Rennrad wird der Wert dann bewertet.'
        : 'Der Richtwert für den Hüftwinkel gilt fürs Rennrad. Für dein Rad ist kein Richtwert hinterlegt, daher dient der Wert nur zur Information.',
  }

  // The ankle angle depends strongly on pedalling style, so it is only used to
  // support (not to trigger) a saddle-height suggestion.
  let ankleTextValue = notMeasurable
  if (ankleRating === 'ok') {
    ankleTextValue = 'Die Fußstellung am unteren Totpunkt liegt im Richtwertbereich.'
  } else if (ankleRating === 'high') {
    ankleTextValue =
      kneeRating === 'low'
        ? 'Deine Fußspitze zeigt am unteren Totpunkt stärker nach unten als der Richtwert. Zusammen mit dem gestreckten Knie spricht auch das für einen etwas zu hohen Sattel.'
        : 'Deine Fußspitze zeigt am unteren Totpunkt stärker nach unten als der Richtwert. Das hängt stark vom Tretstil ab und ist allein kein Grund, etwas zu verstellen.'
  } else if (ankleRating === 'low') {
    ankleTextValue =
      kneeRating === 'high'
        ? 'Deine Ferse ist am unteren Totpunkt tiefer als der Richtwert. Zusammen mit dem stark gebeugten Knie spricht auch das für einen etwas zu tiefen Sattel.'
        : 'Deine Ferse ist am unteren Totpunkt tiefer als der Richtwert. Das hängt stark vom Tretstil ab und ist allein kein Grund, etwas zu verstellen.'
  }

  return [
    {
      id: 'knee',
      title: 'Sattelhöhe (Kniebeugung am unteren Totpunkt)',
      metric: knee,
      reference: `${rangeText(REFERENCE.kneeFlexionAtBdc)} (dynamisch gemessen)`,
      range: REFERENCE.kneeFlexionAtBdc,
      rating: kneeRating,
      text: kneeRating ? kneeText[kneeRating] : notMeasurable,
    },
    {
      id: 'hip',
      title: 'Hüftwinkel am oberen Totpunkt',
      metric: hip,
      reference: `${rangeText(REFERENCE.hipAngleAtTdc)} (Rennrad)`,
      range: REFERENCE.hipAngleAtTdc,
      rating: hipRating,
      text: hipRating ? hipText[hipRating] : notMeasurable,
    },
    {
      id: 'ankle',
      title: 'Fußstellung am unteren Totpunkt (Näherung)',
      metric: ankle,
      reference: `${rangeText(REFERENCE.anklePlantarflexionAtBdc)} Plantarflexion`,
      range: REFERENCE.anklePlantarflexionAtBdc,
      rating: ankleRating,
      text: ankleTextValue,
    },
    {
      id: 'shoulder',
      title: 'Schulterwinkel (Rumpf–Oberarm)',
      metric: shoulder,
      ...(tt
        ? { reference: `${rangeText(REFERENCE.triShoulderAngle)} (Aero-Position)`, range: REFERENCE.triShoulderAngle }
        : { reference: `ca. ${REFERENCE.shoulderAngleTarget}°`, target: REFERENCE.shoulderAngleTarget }),
      rating: shoulder ? (tt ? rate(shoulder.median, REFERENCE.triShoulderAngle) : 'info') : null,
      text: !shoulder
        ? notMeasurable
        : !tt
          ? 'Nur zur Information: Für diesen Wert ist kein Toleranzbereich hinterlegt, daher gibt es hier keine Empfehlung.'
          : {
              low: 'Deine Ellbogen liegen eher hinter der Schulter. Richtwert: die Armauflagen (Pads) etwas weiter nach vorne setzen.',
              high: 'Deine Arme sind weit nach vorne gestreckt. Richtwert: die Armauflagen (Pads) etwas näher zum Sattel setzen.',
              ok: 'Der Schulterwinkel liegt im Orientierungsbereich für die Aero-Position.',
            }[rate(shoulder.median, REFERENCE.triShoulderAngle)],
    },
    {
      id: 'back',
      title: tt ? 'Rückenwinkel (Aero-Position)' : 'Rückenwinkel – Aero-Anzeiger',
      metric: back,
      ...(tt
        ? { reference: `${rangeText(REFERENCE.triBackAngle)} zur Waagerechten`, range: REFERENCE.triBackAngle }
        : { reference: 'kein Richtwert (Info)' }),
      rating: back ? (tt ? rate(back.median, REFERENCE.triBackAngle) : 'info') : null,
      text: !back
        ? notMeasurable
        : !tt
          ? 'Winkel deines Rückens zur Waagerechten. Je flacher, desto weniger Luftwiderstand – aber desto mehr Belastung für Rücken, Nacken und Hüfte. Für dein Rad ist kein Richtwert hinterlegt; der Wert eignet sich gut zum Vergleichen zwischen Messungen.'
          : {
              low: 'Dein Rücken ist sehr flach – sehr aerodynamisch, aber anstrengend. Prüfe, ob du die Position über die ganze Distanz halten kannst; sonst die Armauflagen etwas höher setzen.',
              high: 'Dein Rücken ist steiler als der Orientierungsbereich. Aerodynamisch wäre mehr drin: die Armauflagen schrittweise tiefer setzen und prüfen, ob du die Position gut halten kannst.',
              ok: 'Dein Rückenwinkel liegt im Orientierungsbereich für Triathlon und Zeitfahren.',
            }[rate(back.median, REFERENCE.triBackAngle)],
    },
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
