// Minimal line drawing: road bike side view with the rider's skeleton and the
// knee angle at the bottom of the pedal stroke. Geometry: thigh and shank are
// both 86 units long, hip–ankle distance 162.8 → knee flexion ≈ 38°.

const BIKE = '#d4d4d4'
const BODY = '#171717'
const ACCENT = 'var(--color-accent)'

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
      <title id="cyclist-title">Radfahrer von der Seite mit eingezeichneten Gelenken und einem Kniewinkel von 38°</title>

      {/* ground */}
      <path d="M24 280h352" stroke="#e5e5e5" strokeWidth={2} strokeLinecap="round" />

      {/* bike */}
      <g fill="none" stroke={BIKE} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
        <circle cx={100} cy={220} r={58} strokeWidth={2.5} />
        <circle cx={312} cy={220} r={58} strokeWidth={2.5} />
        <path d="M185 225 164 110" />
        <path d="M168 132 278 128 286 158 312 220" />
        <path d="M284 150 185 225 100 220 168 132" />
        <path d="M278 128 294 121q12 1 9 22" />
        <path d="M146 107q18-5 38-1" strokeWidth={4} />
        <circle cx={185} cy={225} r={11} />
        <path d="M185 225 190 270M181 270h18" />
      </g>

      {/* rider */}
      <g fill="none" stroke={BODY} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round">
        <circle cx={270} cy={29} r={13} strokeWidth={3} fill="white" />
        <path d="M166 102 251 50 271 90 293 118" />
        <path d="M166 102 208 177 196 262" />
        <path d="M186 266h36l-26-4" strokeWidth={3.5} />
      </g>

      {/* knee angle */}
      <path d="M198.2 159.6A20 20 0 0 0 205.2 196.8" fill="none" stroke={ACCENT} strokeWidth={2} />
      <text
        x={183}
        y={192}
        textAnchor="end"
        fontSize={14}
        fontWeight={600}
        fill={ACCENT}
        stroke="white"
        strokeWidth={4}
        paintOrder="stroke"
        fontFamily="inherit"
      >
        38°
      </text>

      {/* joints */}
      {JOINTS.map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r={5} fill={ACCENT} stroke="white" strokeWidth={2} />
      ))}
    </svg>
  )
}
