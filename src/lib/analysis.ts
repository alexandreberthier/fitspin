import { ANALYSIS, REFERENCE, type Range } from '../config'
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
import { anklePlantarflexion, hipAngle, kneeFlexion, shoulderAngle, type Point } from './geometry'

/** Joint angles of one frame in degrees; null = not measurable in this frame. */
export interface FrameAngles {
  time: number
  /** False if hip, knee or ankle were below the visibility threshold. */
  valid: boolean
  knee: number | null
  hip: number | null
  ankle: number | null
  shoulder: number | null
  /** Ankle height in pixels (image y, pointing down), used for dead-centre detection. */
  ankleY: number | null
}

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
      return { time: f.time, valid: false, knee: null, hip: null, ankle: null, shoulder: null, ankleY: null }
    }
    const shoulder = point('shoulder', i)
    const elbow = point('elbow', i)
    const foot = point('footIndex', i)
    return {
      time: f.time,
      valid: true,
      knee: finite(kneeFlexion(hip, knee, ankle)),
      hip: shoulder ? finite(hipAngle(shoulder, hip, knee)) : null,
      ankle: foot ? finite(anklePlantarflexion(knee, ankle, foot)) : null,
      shoulder: shoulder && elbow ? finite(shoulderAngle(hip, shoulder, elbow)) : null,
      ankleY: ankle.y,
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

export interface CycleSummary {
  revolutions: Revolution[]
  bdcTimes: number[]
  tdcTimes: number[]
  /** True if at least ANALYSIS.minRevolutions complete revolutions were found. */
  enoughRevolutions: boolean
  /** Share of frames that passed the visibility check (0..1). */
  validFrameShare: number
  /** Median cadence in revolutions per minute, null if no revolution was found. */
  cadenceRpm: number | null
  kneeAtBdc: MetricSummary | null
  ankleAtBdc: MetricSummary | null
  hipAtTdc: MetricSummary | null
  /** Median shoulder angle within each revolution, summarised over revolutions. */
  shoulder: MetricSummary | null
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
  const revolutions = buildRevolutions(deadCentres)

  const at = (i: number, key: 'knee' | 'hip' | 'ankle') => angles[i]?.[key] ?? null
  const periods = revolutions.map((r) => angles[r.end].time - angles[r.start].time)
  const medianPeriod = median(periods)

  return {
    revolutions,
    bdcTimes: deadCentres.bdc.map((i) => angles[i].time),
    tdcTimes: deadCentres.tdc.map((i) => angles[i].time),
    enoughRevolutions: revolutions.length >= ANALYSIS.minRevolutions,
    validFrameShare: angles.length ? angles.filter((a) => a.valid).length / angles.length : 0,
    cadenceRpm: Number.isFinite(medianPeriod) && medianPeriod > 0 ? 60 / medianPeriod : null,
    kneeAtBdc: summarise(revolutions.map((r) => at(r.start, 'knee'))),
    ankleAtBdc: summarise(revolutions.map((r) => at(r.start, 'ankle'))),
    hipAtTdc: summarise(revolutions.map((r) => at(r.tdc, 'hip'))),
    shoulder: summarise(
      revolutions.map((r) => {
        const within = angles
          .slice(r.start, r.end)
          .map((a) => a.shoulder)
          .filter((x): x is number => x !== null)
        return within.length ? median(within) : null
      }),
    ),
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
  id: 'knee' | 'hip' | 'ankle' | 'shoulder'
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
export function buildFindings(summary: CycleSummary): Finding[] {
  if (!summary.enoughRevolutions) return []

  const knee = summary.kneeAtBdc
  const kneeRating = knee ? rate(knee.median, REFERENCE.kneeFlexionAtBdc) : null
  const hip = summary.hipAtTdc
  const hipRating = hip ? rate(hip.median, REFERENCE.hipAngleAtTdc) : null
  const ankle = summary.ankleAtBdc
  const ankleRating = ankle ? rate(ankle.median, REFERENCE.anklePlantarflexionAtBdc) : null
  const shoulder = summary.shoulder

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
      reference: `ca. ${REFERENCE.shoulderAngleTarget}°`,
      target: REFERENCE.shoulderAngleTarget,
      rating: shoulder ? 'info' : null,
      text: shoulder
        ? 'Nur zur Information: Für diesen Wert ist kein Toleranzbereich hinterlegt, daher gibt es hier keine Empfehlung.'
        : notMeasurable,
    },
  ]
}
