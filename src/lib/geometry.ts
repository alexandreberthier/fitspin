// Pure 2D geometry: angles and distances. No MediaPipe dependency.
// All points are in PIXELS (not normalised), otherwise angles are distorted
// by the video's aspect ratio.

export interface Point {
  x: number
  y: number
}

const RAD_TO_DEG = 180 / Math.PI

/** Converts normalised (0..1) coordinates to pixels. */
export function toPixels(p: Point, width: number, height: number): Point {
  return { x: p.x * width, y: p.y * height }
}

export function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

/**
 * Inner angle at `vertex` between the rays vertex→a and vertex→c, in degrees
 * (0..180). Returns NaN if one of the rays has zero length.
 */
export function innerAngle(a: Point, vertex: Point, c: Point): number {
  const v1x = a.x - vertex.x
  const v1y = a.y - vertex.y
  const v2x = c.x - vertex.x
  const v2y = c.y - vertex.y
  const len = Math.hypot(v1x, v1y) * Math.hypot(v2x, v2y)
  if (len === 0) return NaN
  const cos = (v1x * v2x + v1y * v2y) / len
  return Math.acos(Math.min(1, Math.max(-1, cos))) * RAD_TO_DEG
}

/** Knee flexion = 180° − inner angle (hip, knee, ankle). 0° = straight leg. */
export function kneeFlexion(hip: Point, knee: Point, ankle: Point): number {
  return 180 - innerAngle(hip, knee, ankle)
}

/** Hip angle = inner angle (shoulder, hip, knee): angle between trunk and thigh. */
export function hipAngle(shoulder: Point, hip: Point, knee: Point): number {
  return innerAngle(shoulder, hip, knee)
}

/** Shoulder angle = inner angle (hip, shoulder, elbow): angle between trunk and upper arm. */
export function shoulderAngle(hip: Point, shoulder: Point, elbow: Point): number {
  return innerAngle(hip, shoulder, elbow)
}

/**
 * Ankle plantarflexion, approximated from the shank (ankle→knee) and the foot
 * (ankle→foot index): inner angle − 90°. 0° = foot at a right angle to the
 * shank, positive = toes pointing down (plantarflexion), negative =
 * dorsiflexion. Approximation: MediaPipe's foot points are less precise than
 * the large joints.
 */
export function anklePlantarflexion(knee: Point, ankle: Point, footIndex: Point): number {
  return innerAngle(knee, ankle, footIndex) - 90
}

/**
 * Back (trunk) angle relative to the horizontal: line hip → shoulder.
 * 0° = flat back, 90° = upright. Independent of riding direction (left/right).
 * Only reliable if the camera is level (image horizon = real horizon).
 */
export function backAngle(hip: Point, shoulder: Point): number {
  return Math.atan2(hip.y - shoulder.y, Math.abs(shoulder.x - hip.x)) * RAD_TO_DEG
}

/** Elbow angle = inner angle (shoulder, elbow, wrist). 180° = straight arm. */
export function elbowAngle(shoulder: Point, elbow: Point, wrist: Point): number {
  return innerAngle(shoulder, elbow, wrist)
}
