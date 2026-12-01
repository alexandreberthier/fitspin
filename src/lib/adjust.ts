// Millimetre estimates for adjustments, derived from the measured angles.
// These are ESTIMATES from a 2D video: the scale comes from the crank length
// (the ankle moves on a circle of roughly crank-length radius) or – less exact –
// from the body height; segment lengths come from the detected joints. All
// results must be shown as approximations.
import { ADJUST, ANTHROPOMETRY, REFERENCE, type Range } from '../config'
import type { CycleSummary } from './analysis'

const RAD = Math.PI / 180

export interface AdjustmentEstimate {
  direction: 'up' | 'down'
  /** Smallest change that reaches the reference range (mm). */
  minMm: number
  /** Change that reaches the middle of the range (mm). */
  maxMm: number
}

/** Millimetres per pixel from the known crank length; null if not measurable. */
export function mmPerPixel(crankLengthMm: number | null, ankleRadiusPx: number | null): number | null {
  if (!crankLengthMm || !ankleRadiusPx || ankleRadiusPx <= 0) return null
  return crankLengthMm / ankleRadiusPx
}

/**
 * Millimetres per pixel from the body height: thigh + shank ≈ ANTHROPOMETRY.legToHeight
 * × body height (see config.ts). null if not measurable.
 */
export function mmPerPixelFromHeight(
  bodyHeightCm: number | null,
  thighPx: number | null,
  shankPx: number | null,
): number | null {
  if (!bodyHeightCm || !thighPx || !shankPx) return null
  return (bodyHeightCm * 10 * ANTHROPOMETRY.legToHeight) / (thighPx + shankPx)
}

export interface Scale {
  mmPerPx: number
  /** What the scale is based on – the crank length is the more exact one. */
  basis: 'crank' | 'height'
}

/** Scale for mm estimates: crank length if known, otherwise body height. */
export function measurementScale(
  summary: CycleSummary,
  profile: { crankLengthMm: number | null; bodyHeightCm: number | null },
): Scale | null {
  const crank = mmPerPixel(profile.crankLengthMm, summary.ankleRadiusPx)
  if (crank !== null) return { mmPerPx: crank, basis: 'crank' }
  const height = mmPerPixelFromHeight(profile.bodyHeightCm, summary.segments.thigh, summary.segments.shank)
  return height !== null ? { mmPerPx: height, basis: 'height' } : null
}

/**
 * Cross-check if both crank length and body height are known: relative difference
 * of the two scales (0.1 = 10 %). A large difference points to a camera that is not
 * side-on, a wide-angle lens or a wrong entry. null if not both are available.
 */
export function scaleMismatch(
  summary: CycleSummary,
  profile: { crankLengthMm: number | null; bodyHeightCm: number | null },
): number | null {
  const crank = mmPerPixel(profile.crankLengthMm, summary.ankleRadiusPx)
  const height = mmPerPixelFromHeight(profile.bodyHeightCm, summary.segments.thigh, summary.segments.shank)
  if (crank === null || height === null) return null
  return Math.abs(crank / height - 1)
}

export function isScaleMismatch(mismatch: number | null): boolean {
  return mismatch !== null && mismatch > ADJUST.scaleMismatch
}

/**
 * Distance hip–ankle for given thigh and shank lengths and knee flexion
 * (0° = straight leg): law of cosines with the inner angle 180° − flexion.
 */
export function hipToAnkle(thigh: number, shank: number, kneeFlexionDeg: number): number {
  return Math.sqrt(thigh ** 2 + shank ** 2 + 2 * thigh * shank * Math.cos(kneeFlexionDeg * RAD))
}

/** Targets to aim for: the nearest edge of the range and its middle. */
function targets(value: number, range: Range): [number, number] | null {
  const middle = (range.min + range.max) / 2
  if (value < range.min) return [range.min, middle]
  if (value > range.max) return [range.max, middle]
  return null
}

function estimate(changes: [number, number]): AdjustmentEstimate {
  const [a, b] = changes.map((c) => Math.abs(c))
  return {
    direction: changes[0] + changes[1] > 0 ? 'up' : 'down',
    minMm: Math.round(Math.min(a, b)),
    maxMm: Math.round(Math.max(a, b)),
  }
}

/**
 * Saddle height change that brings the knee flexion at bottom dead centre into
 * the reference range. Raising the saddle by Δ lengthens the hip–ankle distance
 * at BDC by roughly Δ (the seat tube is close to that line), so the change is
 * the difference between the target and the current hip–ankle distance.
 * Returns null if the knee is in range or something needed is missing.
 */
/** `scale`: millimetres per pixel (see measurementScale). */
export function saddleHeightChange(summary: CycleSummary, scale: number | null): AdjustmentEstimate | null {
  const knee = summary.kneeAtBdc?.median
  const { thigh, shank } = summary.segments
  if (scale === null || knee === undefined || thigh === null || shank === null) return null
  const aims = targets(knee, REFERENCE.kneeFlexionAtBdc)
  if (!aims) return null
  const current = hipToAnkle(thigh, shank, knee)
  return estimate([
    (hipToAnkle(thigh, shank, aims[0]) - current) * scale,
    (hipToAnkle(thigh, shank, aims[1]) - current) * scale,
  ])
}

/**
 * Rough handlebar height change for the hip angle at top dead centre (road
 * bike). With the saddle fixed, raising the bars lifts the shoulders and rotates
 * the trunk about the hip: Δheight ≈ trunk length · sin(Δangle). Arms and
 * elbows can compensate, so this is only a rough guide.
 */
export function handlebarHeightChange(
  summary: CycleSummary,
  scale: number | null,
  hipRange: Range = REFERENCE.hipAngleAtTdc,
): AdjustmentEstimate | null {
  const hip = summary.hipAtTdc?.median
  const torso = summary.segments.torso
  if (scale === null || hip === undefined || torso === null) return null
  const aims = targets(hip, hipRange)
  if (!aims) return null
  const torsoMm = torso * scale
  return estimate([Math.sin((aims[0] - hip) * RAD) * torsoMm, Math.sin((aims[1] - hip) * RAD) * torsoMm])
}

/** "ca. 4–8 mm" / "ca. 5 mm" / "nur wenige Millimeter". */
export function formatRange(e: AdjustmentEstimate): string {
  if (e.maxMm < 2) return 'nur ein, zwei Millimeter'
  return e.minMm === e.maxMm ? `ca. ${e.minMm} mm` : `ca. ${e.minMm}–${e.maxMm} mm`
}
