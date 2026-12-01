# Bike-Fitting

Web-App zur Analyse der Sitzposition auf dem Rad aus einem seitlich gefilmten Video.
Die Analyse läuft komplett im Browser. Details zum Projekt: siehe `CLAUDE.md`.

## Start

```
npm install
npm run dev
npm test
npm run build
```

## Modell herunterladen

Die Modelldatei ist zu groß für Git und muss einmalig manuell geladen werden:

- https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_heavy/float16/latest/pose_landmarker_heavy.task
- optional (schneller, fürs Handy): https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/latest/pose_landmarker_full.task

Ablegen unter `public/models/`.
