import { LIVE } from '../config'

/**
 * Dashed line across the camera image: the saddle should be roughly on it. Only an aid for
 * placing the camera, not a check – the camera height hardly changes the angles, being
 * exactly side-on matters much more (see CLAUDE.md). Place inside a `relative` container
 * that has the video's aspect ratio (no cropping), otherwise the line is off.
 */
export function SaddleGuide() {
  return (
    <div
      className="pointer-events-none absolute inset-x-0"
      style={{ top: `${LIVE.saddleGuideY * 100}%` }}
      aria-hidden="true"
    >
      <span className="absolute bottom-2 left-3 rounded-full bg-ink/70 px-2.5 py-1 text-xs font-semibold text-cream">
        Sattel etwa auf diese Linie
      </span>
      {/* dark underlay keeps the light dashes visible on bright walls */}
      <div className="h-1 -translate-y-1/2 bg-ink/30">
        <div className="translate-y-px border-t-2 border-dashed border-cream" />
      </div>
    </div>
  )
}
