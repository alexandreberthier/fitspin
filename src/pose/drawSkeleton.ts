import { ANALYSIS } from '../config'
import { BONES, JOINTS, LANDMARK_INDEX, type Landmark, type Side } from './landmarks'

const COLORS = {
  passive: 'rgba(255,255,255,0.35)', // other side
  lowVisibility: 'rgba(148,163,184,0.6)',
}

/** Accent colour of the current palette (canvas cannot use CSS variables directly). */
function accentColor(): string {
  return getComputedStyle(document.documentElement).getPropertyValue('--color-accent').trim() || '#ff7a45'
}

/**
 * Draws the skeleton of both body sides onto a canvas whose size matches the
 * displayed video. The analysed side is highlighted, points below the
 * visibility threshold are greyed out.
 */
export function drawSkeleton(
  ctx: CanvasRenderingContext2D,
  landmarks: Landmark[] | null,
  activeSide: Side,
): void {
  const { width, height } = ctx.canvas
  ctx.clearRect(0, 0, width, height)
  if (!landmarks) return

  const scale = Math.max(2, width / 200)
  const active = accentColor()
  const sides: Side[] = activeSide === 'left' ? ['right', 'left'] : ['left', 'right'] // active side last = on top

  for (const side of sides) {
    const isActive = side === activeSide
    const point = (joint: (typeof JOINTS)[number]) => landmarks[LANDMARK_INDEX[side][joint]]
    const visible = (lm: Landmark) => lm.visibility >= ANALYSIS.minVisibility

    ctx.lineWidth = isActive ? scale * 1.2 : scale * 0.6
    for (const [a, b] of BONES) {
      const pa = point(a)
      const pb = point(b)
      if (!pa || !pb) continue
      ctx.strokeStyle = !isActive ? COLORS.passive : visible(pa) && visible(pb) ? active : COLORS.lowVisibility
      ctx.beginPath()
      ctx.moveTo(pa.x * width, pa.y * height)
      ctx.lineTo(pb.x * width, pb.y * height)
      ctx.stroke()
    }

    for (const joint of JOINTS) {
      const p = point(joint)
      if (!p) continue
      ctx.fillStyle = !isActive ? COLORS.passive : visible(p) ? active : COLORS.lowVisibility
      ctx.beginPath()
      ctx.arc(p.x * width, p.y * height, isActive ? scale * 2 : scale, 0, Math.PI * 2)
      ctx.fill()
    }
  }
}
