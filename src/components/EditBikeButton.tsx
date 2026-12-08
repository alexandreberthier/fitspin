/** Inline link that opens the "Dein Rad" panel at the top of the report. */
export function EditBikeButton({ onClick, children = 'Jetzt angeben' }: { onClick?: () => void; children?: string }) {
  if (!onClick) return null
  return (
    <button type="button" onClick={onClick} className="font-semibold text-ink underline underline-offset-4 print:hidden">
      {children}
    </button>
  )
}
