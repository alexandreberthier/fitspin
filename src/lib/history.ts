// Measurement history for before/after comparisons. Only values are stored –
// never the video – and only locally in the browser (localStorage).
import { REFERENCE } from '../config'
import type { BikeProfile, BikeType } from '../settings'
import { mmPerPixel } from './adjust'
import { rate, type CycleSummary, type MetricSummary, type Rating } from './analysis'

export type MetricKey = 'kneeAtBdc' | 'hipAtTdc' | 'ankleAtBdc' | 'shoulder' | 'back' | 'elbow'
export type CompareKey = MetricKey | 'reachMm' | 'dropMm'

export interface SavedValue {
  median: number
  sd: number
}

export interface SavedMeasurement {
  id: string
  /** ISO date of the analysis. */
  date: string
  source: 'live' | 'upload'
  fileName: string
  bikeType: BikeType | null
  crankLengthMm: number | null
  saddleHeightMm: number | null
  revolutions: number
  cadenceRpm: number | null
  values: Partial<Record<MetricKey, SavedValue>>
  /** Reach / drop hip → wrist in mm; null without crank length. */
  reachMm: number | null
  dropMm: number | null
  /** Free text, e.g. "Sattel +5 mm". */
  note: string
}

/** At most this many measurements are kept (oldest are dropped). */
export const HISTORY_LIMIT = 50

const METRIC_KEYS: MetricKey[] = ['kneeAtBdc', 'hipAtTdc', 'ankleAtBdc', 'shoulder', 'back', 'elbow']

export const LABELS: Record<CompareKey, string> = {
  kneeAtBdc: 'Knie unten',
  hipAtTdc: 'Hüfte oben',
  ankleAtBdc: 'Fuß unten',
  shoulder: 'Schulter',
  back: 'Rücken',
  elbow: 'Ellbogen',
  reachMm: 'Reach',
  dropMm: 'Überhöhung',
}

const round1 = (v: number) => Math.round(v * 10) / 10

export function measurementFromSummary(
  summary: CycleSummary,
  profile: BikeProfile,
  meta: { id: string; date: string; source: 'live' | 'upload'; fileName: string; note: string },
): SavedMeasurement {
  const values: SavedMeasurement['values'] = {}
  for (const key of METRIC_KEYS) {
    const m: MetricSummary | null = summary[key]
    if (m) values[key] = { median: round1(m.median), sd: round1(m.sd) }
  }
  const scale = mmPerPixel(profile.crankLengthMm, summary.ankleRadiusPx)
  return {
    ...meta,
    bikeType: profile.bikeType,
    crankLengthMm: profile.crankLengthMm,
    saddleHeightMm: profile.saddleHeightMm,
    revolutions: summary.revolutions.length,
    cadenceRpm: summary.cadenceRpm !== null ? Math.round(summary.cadenceRpm) : null,
    values,
    reachMm: scale && summary.reachPx !== null ? Math.round(summary.reachPx * scale) : null,
    dropMm: scale && summary.dropPx !== null ? Math.round(summary.dropPx * scale) : null,
  }
}

/** Inserts or replaces (same id) an entry; newest first, limited to HISTORY_LIMIT. */
export function upsertMeasurement(history: SavedMeasurement[], entry: SavedMeasurement): SavedMeasurement[] {
  const others = history.filter((m) => m.id !== entry.id)
  return [entry, ...others].sort((a, b) => b.date.localeCompare(a.date)).slice(0, HISTORY_LIMIT)
}

function isValue(v: unknown): v is SavedValue {
  return !!v && typeof (v as SavedValue).median === 'number' && typeof (v as SavedValue).sd === 'number'
}

/** Reads the stored history and drops anything malformed (storage may be old or edited). */
export function parseHistory(json: string | null): SavedMeasurement[] {
  try {
    const raw = JSON.parse(json ?? '[]')
    if (!Array.isArray(raw)) return []
    return raw.filter(
      (m): m is SavedMeasurement =>
        !!m &&
        typeof m.id === 'string' &&
        typeof m.date === 'string' &&
        typeof m.values === 'object' &&
        Object.values(m.values ?? {}).every(isValue),
    )
  } catch {
    return []
  }
}

/** Rating of a value against the reference that applies to the bike type (null = not rated). */
export function ratingFor(key: CompareKey, value: number, bikeType: BikeType | null): Rating | null {
  switch (key) {
    case 'kneeAtBdc':
      return rate(value, REFERENCE.kneeFlexionAtBdc)
    case 'ankleAtBdc':
      return rate(value, REFERENCE.anklePlantarflexionAtBdc)
    case 'hipAtTdc':
      return bikeType === 'road' ? rate(value, REFERENCE.hipAngleAtTdc) : null
    case 'back':
      return bikeType === 'tt' ? rate(value, REFERENCE.triBackAngle) : null
    case 'shoulder':
      return bikeType === 'tt' ? rate(value, REFERENCE.triShoulderAngle) : null
    default:
      return null
  }
}

export interface ComparisonRow {
  key: CompareKey
  label: string
  unit: '°' | 'mm'
  before: number | null
  after: number | null
  /** after − before, null if one of them is missing. */
  delta: number | null
}

/** Rows for all values that exist in at least one of the two measurements. */
export function compareMeasurements(before: SavedMeasurement, after: SavedMeasurement): ComparisonRow[] {
  const rows: ComparisonRow[] = []
  for (const key of METRIC_KEYS) {
    const b = before.values[key]?.median ?? null
    const a = after.values[key]?.median ?? null
    if (a === null && b === null) continue
    rows.push({ key, label: LABELS[key], unit: '°', before: b, after: a, delta: a !== null && b !== null ? round1(a - b) : null })
  }
  for (const key of ['reachMm', 'dropMm'] as const) {
    const b = before[key]
    const a = after[key]
    if (a === null && b === null) continue
    rows.push({ key, label: LABELS[key], unit: 'mm', before: b, after: a, delta: a !== null && b !== null ? a - b : null })
  }
  return rows
}
