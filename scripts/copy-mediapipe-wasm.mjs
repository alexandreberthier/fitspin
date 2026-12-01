// Copies the MediaPipe WASM runtime from node_modules into public/,
// so the app serves it locally instead of loading it from a CDN.
// Runs automatically on `npm install`, `npm run dev` and `npm run build`.
import { cpSync, existsSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const source = fileURLToPath(new URL('../node_modules/@mediapipe/tasks-vision/wasm', import.meta.url))
const target = fileURLToPath(new URL('../public/mediapipe/wasm', import.meta.url))

if (!existsSync(source)) {
  console.warn('[copy-mediapipe-wasm] @mediapipe/tasks-vision not installed yet, skipping.')
  process.exit(0)
}
mkdirSync(target, { recursive: true })
cpSync(source, target, { recursive: true })
console.log('[copy-mediapipe-wasm] WASM files copied to public/mediapipe/wasm')
