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

## Modell herunterladen

Die Modelldateien sind zu groß für Git und müssen einmalig manuell geladen werden:

- https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_heavy/float16/latest/pose_landmarker_heavy.task
- https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/latest/pose_landmarker_full.task

Beide unter `public/models/` ablegen. Ausgewertet wird immer mit `heavy` (genauer); `full` (schneller) nutzt
nur die Live-Vorschau, damit Ausrichtungs-Check und Auto-Start auch am Handy flüssig laufen.

## Mit dem Handy filmen

1. `npm run dev:handy` starten (Windows-PowerShell: `npm.cmd run dev:handy`). Beim ersten Mal fragt die
   Windows-Firewall, ob Node.js im Netzwerk erreichbar sein darf: **nur „Private Netzwerke“** erlauben.
2. Am PC die angezeigte https-Adresse öffnen und die Zertifikatswarnung bestätigen (Test-Zertifikat).
3. „Analyse starten“ → QR-Code mit dem Handy scannen (Handy im selben WLAN), Warnung dort ebenfalls bestätigen.

### Handy als Kamera für den PC

Im Live-Modus am PC „Handy als Kamera“ wählen und den QR-Code scannen: Das Handy filmt, Bild und Auswertung
laufen am PC. Das Video geht direkt im WLAN vom Handy zum PC; der Entwicklungsserver vermittelt nur die Verbindung.
Funktioniert deshalb nur mit `npm run dev:handy`.

## Ablauf der Analyse

1. Video wird hochgeladen oder live aufgenommen (Kamera-Vorschau mit Ausrichtungs-Check, 20 s Aufnahme).
   Dann wird es gleichmäßig mit 30 Bildern/s abgetastet (Seeking), MediaPipe erkennt pro Bild das Skelett.
2. Die der Kamera zugewandte Seite wird über die mittlere `visibility` gewählt.
3. Bilder mit `visibility` < 0,6 an Hüfte, Knie oder Knöchel werden verworfen, Landmarks werden geglättet.
4. Unterer/oberer Totpunkt aus der Knöchelhöhe, Umdrehungen von UT zu UT.
5. Werte je Umdrehung → Median ± Standardabweichung, Vergleich mit den Richtwerten in `src/config.ts`.
