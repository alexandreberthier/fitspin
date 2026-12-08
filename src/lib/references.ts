// Which reference range applies to the upper-body values for which bike type,
// plus the plain-language hints. Single source for report, live view, history
// and adjustment estimates. All ranges and their sources live in config.ts.
import { REFERENCE, SOURCES, type Range } from '../config'
import type { BikeType } from '../settings'

export type UpperMetric = 'hip' | 'back' | 'shoulder'

export interface BikeReference {
  range: Range
  /** Short context shown after the range, e.g. "Rennrad". */
  label: string
  /** Hints for below / above / inside the range (always phrased as guidance). */
  text: { low: string; high: string; ok: string }
  /** Short literature source (shown in the report). */
  source: string
  /** Side of the range that is fine for comfort (sitting more upright): shown as an optional
   *  tip for a sportier position, never as a necessary adjustment. */
  comfortSide?: 'high'
}

const HIP_ROAD: BikeReference = {
  range: REFERENCE.hipAngleAtTdc,
  label: 'Rennrad',
  source: SOURCES.hipRoad,
  comfortSide: 'high',
  text: {
    low: 'Der Hüftwinkel am oberen Totpunkt ist kleiner als der Richtwert, die Hüfte ist also recht geschlossen. Mögliche Stellschrauben: Lenker etwas höher oder näher (z. B. Spacer, kürzerer Vorbau). Prüfe aber zuerst die Sattelhöhe.',
    high: 'Der Hüftwinkel am oberen Totpunkt ist größer als der Richtwert – du sitzt eher aufrecht. Für Komfort ist das in Ordnung; wer sportlicher sitzen möchte, kann den Lenker etwas tiefer oder weiter vorne montieren.',
    ok: 'Der Hüftwinkel am oberen Totpunkt liegt im Richtwertbereich für ein Rennrad.',
  },
}

const HIP_MTB: BikeReference = {
  range: REFERENCE.mtbHipAngleClosed,
  label: 'MTB',
  source: SOURCES.mtb,
  comfortSide: 'high',
  text: {
    low: 'Der Hüftwinkel oben ist kleiner als der Orientierungsbereich fürs MTB – die Hüfte ist recht geschlossen. Mögliche Stellschrauben: Lenker etwas höher (Spacer, Lenker mit mehr Rise) oder ein kürzerer Vorbau. Prüfe aber zuerst die Sattelhöhe.',
    high: 'Der Hüftwinkel oben ist größer als der Orientierungsbereich fürs MTB – du sitzt eher aufrecht. Für Touren ist das in Ordnung; für mehr Druck aufs Vorderrad bergauf kann ein etwas tieferer Lenker helfen.',
    ok: 'Der Hüftwinkel oben liegt im Orientierungsbereich fürs MTB.',
  },
}

const BACK_TT: BikeReference = {
  range: REFERENCE.triBackAngle,
  label: 'Aero-Position',
  source: SOURCES.tt,
  text: {
    low: 'Dein Rücken ist sehr flach – sehr aerodynamisch, aber anstrengend. Prüfe, ob du die Position über die ganze Distanz halten kannst; sonst die Armauflagen etwas höher setzen.',
    high: 'Dein Rücken ist steiler als der Orientierungsbereich. Aerodynamisch wäre mehr drin: die Armauflagen schrittweise tiefer setzen und prüfen, ob du die Position gut halten kannst.',
    ok: 'Dein Rückenwinkel liegt im Orientierungsbereich für Triathlon und Zeitfahren.',
  },
}

const BACK_MTB: BikeReference = {
  range: REFERENCE.mtbBackAngle,
  label: 'MTB',
  source: SOURCES.mtb,
  comfortSide: 'high',
  text: {
    low: 'Dein Rücken ist flacher als der Orientierungsbereich fürs MTB. Ein etwas höherer Lenker (Spacer, Lenker mit mehr Rise) entlastet Rücken und Nacken.',
    high: 'Du sitzt aufrechter als der Orientierungsbereich fürs MTB. Für Komfort ist das in Ordnung; ein etwas tieferer oder weiter vorne liegender Lenker bringt mehr Gewicht aufs Vorderrad.',
    ok: 'Dein Rückenwinkel liegt im Orientierungsbereich fürs MTB.',
  },
}

const SHOULDER_TT: BikeReference = {
  range: REFERENCE.triShoulderAngle,
  label: 'Aero-Position',
  source: SOURCES.tt,
  text: {
    low: 'Deine Ellbogen liegen eher hinter der Schulter. Richtwert: die Armauflagen (Pads) etwas weiter nach vorne setzen.',
    high: 'Deine Arme sind weit nach vorne gestreckt. Richtwert: die Armauflagen (Pads) etwas näher zum Sattel setzen.',
    ok: 'Der Schulterwinkel liegt im Orientierungsbereich für die Aero-Position.',
  },
}

const SHOULDER_MTB: BikeReference = {
  range: REFERENCE.mtbShoulderAngle,
  label: 'MTB',
  source: SOURCES.mtb,
  text: {
    low: 'Deine Arme sind recht nah am Körper. Ein etwas längerer Vorbau oder ein Lenker mit weniger Backsweep kann helfen.',
    high: 'Deine Arme sind weit nach vorne gestreckt. Ein kürzerer Vorbau oder ein Lenker mit mehr Backsweep kann helfen.',
    ok: 'Der Schulterwinkel liegt im Orientierungsbereich fürs MTB.',
  },
}

const SHOULDER_TREKKING: BikeReference = {
  range: REFERENCE.trekkingShoulderAngle,
  label: 'Trekking / City',
  source: SOURCES.trekking,
  text: {
    low: 'Deine Arme sind recht nah am Körper. Der Lenker darf etwas weiter vorne sitzen, z. B. mit einem längeren oder flacheren Vorbau.',
    high: 'Deine Arme sind weit nach vorne gestreckt. Hol den Lenker etwas näher, z. B. mit einem kürzeren oder steileren (verstellbaren) Vorbau.',
    ok: 'Der Schulterwinkel liegt im Orientierungsbereich fürs Trekking- und Citybike.',
  },
}

const REFERENCES: Record<UpperMetric, Partial<Record<BikeType, BikeReference>>> = {
  hip: { road: HIP_ROAD, mtb: HIP_MTB },
  back: { tt: BACK_TT, mtb: BACK_MTB },
  shoulder: { tt: SHOULDER_TT, mtb: SHOULDER_MTB, trekking: SHOULDER_TREKKING },
}

/** Reference for an upper-body value and bike type; null = shown for information only. */
export function upperReference(metric: UpperMetric, bikeType: BikeType | null): BikeReference | null {
  return bikeType ? (REFERENCES[metric][bikeType] ?? null) : null
}

/** Rated value outside its range, as needed to decide on the handlebar height. */
interface RatedUpper {
  id: string
  rating: 'low' | 'high' | 'ok' | 'info' | null
  /** Borderline or optional values never decide the direction. */
  borderline?: boolean
  optional?: boolean
}

/**
 * Which way the handlebar (or arm pads) should go according to hip and back angle:
 * a closed hip or a flat back → higher; an open hip or an upright back → lower.
 * 'conflict' if hip and back point in different directions (then no clear advice),
 * null if neither is outside its range. The shoulder angle concerns reach, not height.
 */
export function handlebarDirection(findings: RatedUpper[]): 'up' | 'down' | 'conflict' | null {
  const directions = new Set(
    findings
      .filter(
        (f) =>
          (f.id === 'hip' || f.id === 'back') &&
          (f.rating === 'low' || f.rating === 'high') &&
          !f.borderline &&
          !f.optional,
      )
      .map((f) => (f.rating === 'low' ? 'up' : 'down')),
  )
  if (directions.size === 0) return null
  return directions.size > 1 ? 'conflict' : [...directions][0]
}
