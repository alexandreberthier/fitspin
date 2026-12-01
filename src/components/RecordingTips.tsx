/** Short checklist for recording a usable video. */
export function RecordingTips() {
  return (
    <details className="rounded-xl bg-white p-4 shadow-sm" open>
      <summary className="cursor-pointer font-semibold">So filmst du richtig</summary>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700">
        <li>Rad auf der Rolle, Kamera (Handy) auf einem Stativ oder Hocker.</li>
        <li>
          <strong>Genau seitlich</strong> filmen, Kamera auf <strong>Tretlagerhöhe</strong> und gerade ausgerichtet.
        </li>
        <li>Querformat; der ganze Körper inklusive Fuß und Kopf ist im Bild.</li>
        <li>Gutes Licht, eng anliegende Kleidung, ruhiger Hintergrund.</li>
        <li>In normaler Position und Trittfrequenz fahren, mindestens 10 Kurbelumdrehungen filmen (ca. 15–20 s).</li>
      </ul>
    </details>
  )
}
