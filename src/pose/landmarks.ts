// MediaPipe Pose landmark indices and shared types.
// See https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker

export type Side = 'left' | 'right'

/** One landmark in normalised image coordinates (0..1), y pointing down. */
export interface Landmark {
  x: number
  y: number
  visibility: number
}

/** Pose result of one sampled video frame. `landmarks` is null if no pose was found. */
export interface PoseFrame {
  /** Time in the video in seconds at which this frame was sampled. */
  time: number
  /** Start time of the video picture that was analysed, if known (WebCodecs). Two samples
   *  hitting the same picture (video with fewer frames per second than sampled) share it. */
  frameTime?: number
  landmarks: Landmark[] | null
}

export const JOINTS = ['shoulder', 'elbow', 'wrist', 'hip', 'knee', 'ankle', 'heel', 'footIndex'] as const
export type Joint = (typeof JOINTS)[number]

export const LANDMARK_INDEX: Record<Side, Record<Joint, number>> = {
  left: { shoulder: 11, elbow: 13, wrist: 15, hip: 23, knee: 25, ankle: 27, heel: 29, footIndex: 31 },
  right: { shoulder: 12, elbow: 14, wrist: 16, hip: 24, knee: 26, ankle: 28, heel: 30, footIndex: 32 },
}

/** Bones drawn for one body side. */
export const BONES: [Joint, Joint][] = [
  ['shoulder', 'elbow'],
  ['elbow', 'wrist'],
  ['shoulder', 'hip'],
  ['hip', 'knee'],
  ['knee', 'ankle'],
  ['ankle', 'heel'],
  ['heel', 'footIndex'],
  ['ankle', 'footIndex'],
]
