import { useState } from 'react'
import { FlowLayout } from '../components/FlowLayout'
import { IconCheck, IconUpload } from '../components/icons'

interface Props {
  onSelect: (file: File) => void
}

const TIPS = [
  'Genau seitlich gefilmt, Kamera gerade und etwa auf Sattelhöhe',
  'Ganzer Körper im Bild (Hoch- oder Querformat)',
  'Helles Licht und normales Objektiv (1×) – kein Weitwinkel (0,5×), das verzerrt die Winkel',
  'Mindestens 10 Kurbelumdrehungen (ca. 15–20 Sekunden)',
]

/** Step 2 (upload): pick or drop a video file. It never leaves the device. */
export function UploadPage({ onSelect }: Props) {
  const [dragging, setDragging] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const accept = (file: File | undefined) => {
    if (!file) return
    if (!file.type.startsWith('video/')) {
      setError('Das ist keine Videodatei. Bitte wähle ein Video aus (z. B. MP4 oder MOV).')
      return
    }
    setError(null)
    onSelect(file)
  }

  return (
    <FlowLayout step={1} back={{ route: 'start', label: 'Andere Aufnahmeart' }}>
      <div>
        <h1 className="font-display text-4xl font-bold tracking-tight sm:text-5xl">Video hochladen</h1>
        <p className="mt-3 text-lg text-ink-soft">Das Video bleibt auf deinem Gerät und wird nur hier ausgewertet.</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr] lg:items-start">
        <div className="flex flex-col gap-6">
          <label
            onDragOver={(e) => {
              e.preventDefault()
              setDragging(true)
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault()
              setDragging(false)
              accept(e.dataTransfer.files[0])
            }}
            className={`flex cursor-pointer flex-col items-center gap-4 rounded-[2rem] border-2 border-dashed px-6 py-14 text-center transition ${
              dragging ? 'border-ink bg-sun-soft' : 'border-ink/20 bg-white/70 hover:border-ink/50 hover:bg-white'
            }`}
          >
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-sun-soft">
              <IconUpload className="h-8 w-8" />
            </span>
            <span className="font-display text-2xl font-bold tracking-tight">Video auswählen</span>
            <span className="text-ink-soft">
              <span className="hidden sm:inline">oder hierher ziehen · </span>MP4, MOV oder WebM
            </span>
            <input
              type="file"
              accept="video/*"
              className="sr-only"
              onChange={(event) => {
                accept(event.target.files?.[0])
                event.target.value = ''
              }}
            />
          </label>

          {error && (
            <p role="alert" className="rounded-2xl bg-brand-soft p-4 text-sm">
              {error}
            </p>
          )}
        </div>

        <div className="rounded-[2rem] bg-white/70 p-6">
          <h2 className="font-display text-xl font-bold tracking-tight">Damit die Auswertung klappt</h2>
          <ul className="mt-4 flex flex-col gap-3">
            {TIPS.map((tip) => (
              <li key={tip} className="flex items-start gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-leaf-soft">
                  <IconCheck className="h-3.5 w-3.5" strokeWidth={3} />
                </span>
                {tip}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </FlowLayout>
  )
}
