import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { REFERENCE, type Range } from '../config'
import type { FrameAngles } from '../lib/analysis'
import { formatDegrees } from '../lib/format'

type AngleKey = 'knee' | 'hip' | 'ankle' | 'shoulder'

interface ChartSpec {
  key: AngleKey
  title: string
  description: string
  reference?: Range
  /** Where the reference range applies (shown as hint below the title). */
  referenceHint?: string
  referenceLine?: number
}

const CHARTS: ChartSpec[] = [
  {
    key: 'knee',
    title: 'Kniebeugung',
    description: '0° = gestrecktes Bein',
    reference: REFERENCE.kneeFlexionAtBdc,
    referenceHint: 'Richtwert gilt am unteren Totpunkt',
  },
  {
    key: 'hip',
    title: 'Hüftwinkel (Rumpf–Oberschenkel)',
    description: 'kleiner = geschlossener',
    reference: REFERENCE.hipAngleAtTdc,
    referenceHint: 'Richtwert gilt am oberen Totpunkt',
  },
  {
    key: 'ankle',
    title: 'Sprunggelenk (Plantarflexion)',
    description: 'positiv = Fußspitze nach unten (Näherung)',
    reference: REFERENCE.anklePlantarflexionAtBdc,
    referenceHint: 'Richtwert gilt am unteren Totpunkt',
  },
  {
    key: 'shoulder',
    title: 'Schulterwinkel (Rumpf–Oberarm)',
    description: 'Richtwert ca. 90°',
    referenceLine: REFERENCE.shoulderAngleTarget,
  },
]

const SERIES_COLOR = 'var(--color-brand-strong)' // ≥3:1 against the white card
const BAND_COLOR = 'var(--color-deep)' // used with low opacity
const MARKER_COLOR = 'var(--color-ink)' // used with low opacity

interface Props {
  angles: FrameAngles[]
  /** Times (s) of bottom dead centres, drawn as thin vertical lines. */
  bdcTimes?: number[]
  onSeek?: (time: number) => void
}

const formatDeg = (v: unknown) => (typeof v === 'number' ? formatDegrees(v) : '–')

/** One small line chart per joint angle, sharing a synchronised crosshair. */
export function AngleCharts({ angles, bdcTimes = [], onSeek }: Props) {
  const data = angles.map((a) => ({
    time: Math.round(a.time * 1000) / 1000,
    knee: a.knee,
    hip: a.hip,
    ankle: a.ankle,
    shoulder: a.shoulder,
  }))

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {CHARTS.map((spec) => {
        const hasData = data.some((d) => d[spec.key] !== null)
        return (
          <figure key={spec.key} className="rounded-2xl bg-white p-4">
            <figcaption className="mb-1">
              <span className="block text-sm font-semibold text-ink">{spec.title}</span>
              <span className="block text-xs text-ink-soft">
                {spec.description}
                {spec.reference &&
                  ` · farbig hinterlegt: Richtwert ${spec.reference.min}–${spec.reference.max}° (${spec.referenceHint})`}
              </span>
            </figcaption>
            {hasData ? (
              <div className="h-44">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={data}
                    syncId="angles"
                    margin={{ top: 4, right: 8, bottom: 0, left: -16 }}
                    onClick={(state) => {
                      const t = Number(state?.activeLabel)
                      if (onSeek && Number.isFinite(t)) onSeek(t)
                    }}
                  >
                    <CartesianGrid stroke="var(--color-line)" vertical={false} />
                    {spec.reference && (
                      <ReferenceArea
                        y1={spec.reference.min}
                        y2={spec.reference.max}
                        fill={BAND_COLOR}
                        fillOpacity={0.12}
                        stroke="none"
                        ifOverflow="extendDomain"
                      />
                    )}
                    {spec.referenceLine !== undefined && (
                      <ReferenceLine
                        y={spec.referenceLine}
                        stroke={BAND_COLOR}
                        strokeDasharray="4 4"
                        ifOverflow="extendDomain"
                      />
                    )}
                    {bdcTimes.map((t) => (
                      <ReferenceLine key={t} x={t} stroke={MARKER_COLOR} strokeOpacity={0.15} />
                    ))}
                    <XAxis
                      dataKey="time"
                      type="number"
                      domain={['dataMin', 'dataMax']}
                      tickFormatter={(t: number) => `${t.toFixed(0)} s`}
                      tick={{ fontSize: 11, fill: 'var(--color-ink-soft)' }}
                      stroke="var(--color-line)"
                    />
                    <YAxis
                      tickFormatter={(v: number) => `${v}°`}
                      tick={{ fontSize: 11, fill: 'var(--color-ink-soft)' }}
                      stroke="var(--color-line)"
                      domain={['auto', 'auto']}
                      allowDecimals={false}
                    />
                    <Tooltip
                      formatter={(v) => [formatDeg(v), spec.title]}
                      labelFormatter={(t) => `${Number(t).toLocaleString('de-DE', { maximumFractionDigits: 2 })} s`}
                      contentStyle={{ fontSize: 12, borderRadius: 8 }}
                    />
                    <Line
                      type="monotone"
                      dataKey={spec.key}
                      stroke={SERIES_COLOR}
                      strokeWidth={2}
                      dot={false}
                      activeDot={{ r: 4 }}
                      connectNulls={false}
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="py-8 text-center text-sm text-ink-soft">Nicht messbar (Punkte zu unsicher erkannt).</p>
            )}
          </figure>
        )
      })}
    </div>
  )
}
