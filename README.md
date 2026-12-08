# FitSpin

*Spin it. Fit it.* – 
Web-App zur Analyse der Sitzposition auf dem Rad aus einem seitlich gefilmten Video.
Die Analyse läuft komplett im Browser, es wird nichts hochgeladen. Details: siehe `CLAUDE.md`.

## Start

```
npm install      # installiert alles und kopiert die MediaPipe-WASM-Dateien nach public/mediapipe/
npm run dev      # Entwicklungsserver, Adresse aus der Ausgabe im Browser öffnen
npm run dev:handy # wie dev, aber im WLAN per HTTPS erreichbar (fürs Handy, Test-Zertifikat)
npm test         # Tests
npm run build    # fertige statische Website in dist/
```

## Modelle

Die beiden MediaPipe-Modelle liegen im Repo unter `public/models/` (damit der Build z. B. auf Vercel ohne
Zusatzschritt funktioniert). Ausgewertet wird immer mit `heavy` (genauer); `full` (schneller) nutzt nur die
Live-Vorschau, damit Ausrichtungs-Check und Auto-Start auch am Handy flüssig laufen.

Quelle (falls sie neu geladen werden müssen):

- https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_heavy/float16/latest/pose_landmarker_heavy.task
- https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/latest/pose_landmarker_full.task

## Online (GitHub + Vercel)

1. Code liegt in einem (privaten) GitHub-Repo, Branch `main`.
2. Auf vercel.com mit GitHub anmelden → „Add New… → Project“ → Repo importieren. Vercel erkennt Vite selbst
   (Build: `npm run build`, Ausgabe: `dist`) – einfach „Deploy“.
3. Danach baut Vercel bei jedem Push auf `main` automatisch neu.

Hinweise:

- Die Seite ist für Suchmaschinen freigegeben. `npm run build` rendert die Startseite als fertiges HTML vor
  (`scripts/prerender.mjs`, Texte in `src/lib/seo.ts`). Auf Vercel kommen Canonical-URL, `sitemap.xml` und die
  Sitemap-Zeile in `robots.txt` dazu (aus `VERCEL_PROJECT_PRODUCTION_URL`). Nur die Startseite ist auffindbar,
  die App-Seiten liegen hinter `#/…`.
- Damit Google die Seite schneller findet: in der Google Search Console die Produktions-Adresse anmelden und
  `https://<adresse>/sitemap.xml` einreichen.
- `vercel.json` setzt Caching (Dateien in `/assets` ein Jahr, Modelle einen Tag) und Sicherheits-Header.
- Die Startseite ist leicht; erst die Auswertung lädt ca. 30–50 MB (Modelle + Erkennung) – am Handy besser im WLAN.
- Kollegen immer die **Produktions-Adresse** geben (Vercel-Projektseite unter „Domains“, z. B.
  `fitspin-….vercel.app` ohne Zufallskennung). Die Adressen einzelner Deployments (mit Zufallskennung) sind
  von Vercel per Login geschützt („Deployment Protection“). QR-Codes zeigen deshalb immer auf die
  Produktions-Adresse (`VERCEL_PROJECT_PRODUCTION_URL`, siehe `vite.config.ts`).

## Lizenzen von Drittanbietern

- MediaPipe Tasks Vision (WASM-Laufzeit) und die Pose-Landmarker-Modelle von Google: Apache License 2.0
  (https://www.apache.org/licenses/LICENSE-2.0).

## Mit dem Handy filmen

1. `npm run dev:handy` starten (Windows-PowerShell: `npm.cmd run dev:handy`). Beim ersten Mal fragt die
   Windows-Firewall, ob Node.js im Netzwerk erreichbar sein darf: **nur „Private Netzwerke“** erlauben.
2. Am PC die angezeigte https-Adresse öffnen und die Zertifikatswarnung bestätigen (Test-Zertifikat).
3. „Analyse starten“ → QR-Code mit dem Handy scannen (Handy im selben WLAN), Warnung dort ebenfalls bestätigen.

### Handy als Kamera für den PC

Im Live-Modus am PC „Handy als Kamera“ wählen und den QR-Code scannen: Das Handy filmt, Bild und Auswertung
laufen am PC. Funktioniert lokal und online gleich.

- Das Video geht direkt vom Handy zum PC (WebRTC), nicht über einen Server.
- Zum Finden nutzen die Geräte die Bibliothek [Trystero](https://github.com/dmotz/trystero) (MIT): kurze
  Verbindungsdaten laufen über mehrere öffentliche Nostr-Relays gleichzeitig, verschlüsselt (AES-GCM, Raum-ID als
  Passwort) – die Relays sehen nur einen gehashten Raumnamen und verschlüsselte Daten.
- STUN-Server von Google und Cloudflare (Trystero-Standard) helfen, wenn Handy und PC nicht im selben WLAN sind.
  Es gibt keinen TURN-Server: Netze, die direkte Verbindungen blockieren (Gäste-/Firmen-WLAN, manche VPNs),
  funktionieren nicht – die App zeigt dann Tipps.
- Trystero wird erst geladen, wenn die Funktion genutzt wird (eigenes Paket, ca. 54 KB komprimiert).
- Für die spätere Datenschutzerklärung: Relays und STUN-Server sehen beim Verbindungsaufbau die IP-Adressen.

## Ablauf der Analyse

1. Video wird hochgeladen oder live aufgenommen (Kamera-Vorschau mit Ausrichtungs-Check, 20 s Aufnahme).
   Dann wird es gleichmäßig mit 30 Bildern/s abgetastet, MediaPipe erkennt pro Bild das Skelett.
   Die Bilder liest [mediabunny](https://github.com/Vanilagy/mediabunny) (MPL-2.0) mit WebCodecs direkt aus der
   Datei – in jedem Browser dieselben Bilder und mehrfach schneller als das Springen im Video-Player (Seeking).
   Nur ältere Browser ohne WebCodecs (z. B. Firefox vor 130) oder Videoformate, die WebCodecs dort nicht kann, nutzen
   noch Seeking. Live-Aufnahmen werden nach dem Aufnehmen ohne Neu-Kodieren in eine normale, spulbare Datei
   umgepackt.
2. Die der Kamera zugewandte Seite wird über die mittlere `visibility` gewählt.
3. Bilder mit `visibility` < 0,6 an Hüfte, Knie oder Knöchel werden verworfen, Landmarks werden geglättet.
4. Unterer/oberer Totpunkt aus der Knöchelhöhe, Umdrehungen von UT zu UT.
5. Werte je Umdrehung → Median ± Standardabweichung, Vergleich mit den Richtwerten in `src/config.ts`.
