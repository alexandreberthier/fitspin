import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

const root = document.getElementById('root')!
const app = (
  <StrictMode>
    <App />
  </StrictMode>
)

// In the production build the landing page is pre-rendered into index.html (scripts/prerender.mjs).
// On the landing page React takes over that HTML instead of rebuilding it, so the first picture
// is already the final one. Other addresses ("#/…" links, e.g. from a QR code) hide it via
// data-deep-link and render their page from scratch.
const prerendered = root.querySelector<HTMLElement>('[data-prerender]')
if (prerendered && !document.documentElement.hasAttribute('data-deep-link')) {
  hydrateRoot(prerendered, app)
} else {
  prerendered?.remove()
  createRoot(root).render(app)
}
