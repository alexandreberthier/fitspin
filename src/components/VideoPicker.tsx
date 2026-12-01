interface Props {
  onSelect: (file: File) => void
}

/** Big file button. The video stays on the device – it is only opened locally. */
export function VideoPicker({ onSelect }: Props) {
  return (
    <label className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-white p-6 text-center transition hover:border-cyan-500 hover:bg-cyan-50">
      <span className="text-lg font-semibold text-slate-800">Video auswählen</span>
      <span className="text-sm text-slate-500">
        Seitlich gefilmt, Kamera auf Tretlagerhöhe, mindestens 5 volle Kurbelumdrehungen.
      </span>
      <input
        type="file"
        accept="video/*"
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0]
          if (file) onSelect(file)
          event.target.value = ''
        }}
      />
    </label>
  )
}
