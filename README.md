# Bike-Fitting

Web-App zur Analyse der Sitzposition auf dem Rad aus einem seitlich gefilmten Video.
Die Analyse läuft komplett im Browser, es wird nichts hochgeladen. Details: siehe `CLAUDE.md`.

## Start

```
npm install      # installiert alles und kopiert die MediaPipe-WASM-Dateien nach public/mediapipe/
npm run dev      # Entwicklungsserver, Adresse aus der Ausgabe im Browser öffnen
npm test         # Tests
npm run build    # fertige statische Website in dist/
```

## Modell herunterladen

Die Modelldateien sind zu groß für Git und müssen einmalig manuell geladen werden:

- https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_heavy/float16/latest/pose_landmarker_heavy.task
- https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/latest/pose_landmarker_full.task

Beide unter `public/models/` ablegen.

## Ablauf der Analyse

1. Video wird gleichmäßig mit 30 Bildern/s abgetastet (Seeking), MediaPipe erkennt pro Bild das Skelett.
2. Die der Kamera zugewandte Seite wird über die mittlere `visibility` gewählt.
3. Bilder mit `visibility` < 0,6 an Hüfte, Knie oder Knöchel werden verworfen, Landmarks werden geglättet.
4. Unterer/oberer Totpunkt aus der Knöchelhöhe, Umdrehungen von UT zu UT.
5. Werte je Umdrehung → Median ± Standardabweichung, Vergleich mit den Richtwerten in `src/config.ts`.
