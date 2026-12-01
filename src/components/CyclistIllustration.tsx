// Line drawing: road bike on a turbo trainer, side view, with the rider's
// skeleton and the knee angle at the bottom of the pedal stroke.
// Geometry: thigh and shank are both 86 units long, hip–ankle distance 162.8
// → knee flexion ≈ 38°.

const BIKE = 'var(--color-sketch)'
const BODY = 'var(--color-ink)'
const ACCENT = 'var(--color-brand)'

const JOINTS: [number, number][] = [
  [166, 102], // hip
  [208, 177], // knee
  [196, 262], // ankle
  [251, 50], // shoulder
  [271, 90], // elbow
  [293, 118], // wrist
]

export function CyclistIllustration({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 400 300" className={className} role="img" aria-labelledby="cyclist-title">
      <title id="cyclist-title">
        Radfahrer auf der Rolle von der Seite, mit eingezeichneten Gelenken und einem Kniewinkel von 38°
      </title>

      {/* floor and turbo trainer */}
      <path d="M24 284h352" stroke={BIKE} strokeWidth={2} strokeLinecap="round" />
      <path
        d="M100 220 68 284M100 220l32 64M58 284h20M122 284h20"
        stroke={BODY}
        strokeWidth={3}
        strokeLinecap="round"
        opacity={0.55}
      />
      <rect x={292} y={272} width={40} height={12} rx={4} fill={BIKE} />

      {/* bike */}
      <g fill="none" stroke={BIKE} strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round">
        <circle cx={100} cy={220} r={58} strokeWidth={3} />
        <circle cx={312} cy={220} r={58} strokeWidth={3} />
        <path d="M185 225 164 110" />
        <path d="M168 132 278 128 286 158 312 220" />
        <path d="M284 150 185 225 100 220 168 132" />
        <path d="M278 128 294 121q12 1 9 22" />
        <path d="M146 107q18-5 38-1" strokeWidth={5} stroke={BODY} />
        <circle cx={185} cy={225} r={11} />
        <path d="M185 225 190 270M181 270h18" stroke={BODY} strokeWidth={3} />
      </g>

      {/* rider */}
      <g fill="none" stroke={BODY} strokeWidth={4.5} strokeLinecap="round" strokeLinejoin="round">
        <circle cx={270} cy={29} r={13} strokeWidth={3.5} fill="var(--color-cream)" />
        <path d="M166 102 251 50 271 90 293 118" />
        <path d="M166 102 208 177 196 262" />
        <path d="M186 266h36l-26-4" strokeWidth={4} />
      </g>

      {/* knee angle */}
      <path d="M198.2 159.6A20 20 0 0 0 205.2 196.8" fill="none" stroke={ACCENT} strokeWidth={3} />
      <text
        x={183}
        y={193}
        textAnchor="end"
        fontSize={17}
        fontWeight={700}
        fill={BODY}
        stroke="var(--color-brand-soft)"
        strokeWidth={5}
        paintOrder="stroke"
        fontFamily="var(--font-display)"
      >
        38°
      </text>

      {/* joints */}
      {JOINTS.map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r={6} fill={ACCENT} stroke="var(--color-ink)" strokeWidth={2} />
      ))}
    </svg>
  )
}
