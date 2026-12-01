// Spirit level for the phone camera, computed from the gravity vector
// (DeviceMotionEvent.accelerationIncludingGravity, device coordinates:
// x = right, y = up along the screen, z = out of the screen).
// The formulas only use absolute values, because iOS and Android report the
// axes with opposite signs – for "is it level?" the sign does not matter.

export interface Level {
  /** Camera looking up or down, in degrees (0 = optical axis horizontal). */
  pitch: number
  /** Image horizon tilted, in degrees (0 = upright portrait or landscape). */
  roll: number
}

const DEG = 180 / Math.PI

export function levelFromGravity(gx: number, gy: number, gz: number): Level | null {
  const g = Math.hypot(gx, gy, gz)
  if (!Number.isFinite(g) || g < 1) return null // no or implausible sensor data
  const pitch = Math.asin(Math.min(1, Math.abs(gz) / g)) * DEG
  // Angle of gravity in the screen plane; upright portrait = 0°, landscape = 90°.
  const inPlane = Math.atan2(Math.abs(gx), Math.abs(gy)) * DEG
  const roll = Math.min(inPlane, 90 - inPlane)
  return { pitch, roll }
}

/** True if both tilts are within the tolerance (technical value, see LIVE.levelToleranceDeg). */
export function isLevel(level: Level, toleranceDeg: number): boolean {
  return level.pitch <= toleranceDeg && level.roll <= toleranceDeg
}
