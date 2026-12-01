import qrcode from 'qrcode-generator'
import { useMemo } from 'react'

interface Props {
  text: string
  className?: string
}

/** QR code drawn as SVG (dark modules on white, 4-module quiet zone for reliable scanning). */
export function QrCode({ text, className }: Props) {
  const { path, size } = useMemo(() => {
    const qr = qrcode(0, 'M')
    qr.addData(text)
    qr.make()
    const n = qr.getModuleCount()
    let d = ''
    for (let row = 0; row < n; row++) {
      for (let col = 0; col < n; col++) {
        if (qr.isDark(row, col)) d += `M${col} ${row}h1v1h-1z`
      }
    }
    return { path: d, size: n }
  }, [text])

  return (
    <svg
      viewBox={`-4 -4 ${size + 8} ${size + 8}`}
      shapeRendering="crispEdges"
      className={className}
      role="img"
      aria-label={`QR-Code für ${text}`}
    >
      <rect x={-4} y={-4} width={size + 8} height={size + 8} fill="#ffffff" />
      <path d={path} fill="#1e1b18" />
    </svg>
  )
}
