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

/**
 * Dev-only "switchboard" for the phone camera: phone and desktop browser join
 * the same room via Vite's existing dev WebSocket and exchange the WebRTC
 * connection details (offer/answer/ICE). The video itself then flows directly
 * between the two devices in the local network – it never passes this server.
 */
function phoneSignaling(): Plugin {
  type Client = { send: (event: string, payload?: unknown) => void }
  return {
    name: 'bike-fitting:phone-signaling',
    apply: 'serve',
    configureServer(server) {
      const rooms = new Map<string, Set<Client>>()
      const leave = (client: Client) => {
        for (const [room, members] of rooms) {
          if (members.delete(client)) {
            for (const other of members) other.send('bike:signal', { room, type: 'bye' })
          }
          if (members.size === 0) rooms.delete(room)
        }
      }
      server.ws.on('bike:signal', (data: { room?: unknown; type?: unknown }, client: Client) => {
        if (typeof data?.room !== 'string' || typeof data.type !== 'string') return
        const members = rooms.get(data.room) ?? new Set<Client>()
        rooms.set(data.room, members)
        if (data.type === 'leave') {
          leave(client)
          return
        }
        members.add(client)
        for (const other of members) if (other !== client) other.send('bike:signal', data)
      })
      server.ws.on('vite:client:disconnect', (_data: unknown, client: Client) => leave(client))
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // "npm run dev:handy": reachable in the Wi-Fi via HTTPS with a self-signed
  // test certificate – browsers only allow the camera over HTTPS.
  const phone = mode === 'handy'
  return {
    plugins: [react(), tailwindcss(), networkUrls(), phoneSignaling(), ...(phone ? [basicSsl()] : [])],
    server: phone ? { host: true } : {},
    test: {
      include: ['tests/**/*.test.ts'],
      environment: 'node',
    },
  }
})
