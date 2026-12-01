/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite'
import basicSsl from '@vitejs/plugin-basic-ssl'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

/**
 * Dev-only endpoint "/__network-urls" listing the addresses under which the
 * dev server is reachable in the local network. The app uses it to show a
 * QR code for the phone. It does not exist in the production build.
 */
function networkUrls(): Plugin {
  return {
    name: 'bike-fitting:network-urls',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__network-urls', (_req, res) => {
        res.setHeader('Content-Type', 'application/json')
        res.end(JSON.stringify(server.resolvedUrls?.network ?? []))
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // "npm run dev:handy": reachable in the Wi-Fi via HTTPS with a self-signed
  // test certificate – browsers only allow the camera over HTTPS.
  const phone = mode === 'handy'
  return {
    plugins: [react(), tailwindcss(), networkUrls(), ...(phone ? [basicSsl()] : [])],
    server: phone ? { host: true } : {},
    test: {
      include: ['tests/**/*.test.ts'],
      environment: 'node',
    },
  }
})
