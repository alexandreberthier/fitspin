# Bike-Fitting-Web-App – Projektkontext für Claude Code

## Projektziel
App-Name: **FitSpin** (Slogan „Spin it. Fit it.“), Logo-Variante „Kurbel“ (src/components/Logo.tsx).
Eine Web-App, die aus einem seitlich gefilmten Video (Radfahrer auf der Rolle) die Sitzposition analysiert.
Sie erkennt das Körperskelett, berechnet Gelenkwinkel über mehrere Kurbelumdrehungen und gibt
verständliche Empfehlungen (z. B. "Sattel etwas höher"). Zielgruppe: Hobby-Radfahrer, kein Profi-Fitting.

Die gesamte Analyse läuft **im Browser des Nutzers**. Es gibt keinen Server, Videos werden nirgends hochgeladen.
Die App muss am Desktop und am Handy funktionieren.

## Tech-Stack
- Node.js (LTS) + npm
- Vite + React + TypeScript
- `@mediapipe/tasks-vision` – `PoseLandmarker` im Modus `VIDEO` (für Dateien) bzw. Live-Kamera später
- Modell: `pose_landmarker_heavy.task`, liegt in `public/models/` und wird lokal ausgeliefert.
  Die Auswertung nutzt **immer** heavy (Entscheidung 01.12.2026: immer genau, keine Modell-Einstellung).
  `pose_landmarker_full.task` nur für die Live-Vorschau (Ausrichtungs-Check, Auto-Start), die in Echtzeit
  mitlaufen muss – die Werte im Bericht stammen immer aus heavy.
- WASM-Dateien von MediaPipe ebenfalls lokal aus `public/` laden, nicht von einem fremden CDN
- `recharts` für Diagramme
- `mediabunny` liest die Videobilder per WebCodecs (Begründung: Seeking lieferte in Edge/Firefox bei manchen WebM,
  u. a. Firefox-Live-Aufnahmen, immer wieder dasselbe Bild und kostete 90–240 ms pro Bild). Nur bei Bedarf geladen.
- Styling: Tailwind CSS
- Tests: Vitest
- Keine weiteren Abhängigkeiten ohne kurze Begründung

## Projektstruktur
```
src/
  pose/          # MediaPipe-Setup, Video -> Landmarks pro Frame
  lib/geometry.ts   # reine Mathematik: Winkel, Distanzen (ohne MediaPipe, voll getestet)
  lib/cycle.ts      # Kurbelumdrehungen und Totpunkte erkennen, Glättung
  lib/analysis.ts   # Auswertung, Vergleich mit Richtwerten, Empfehlungstexte
  lib/seo.ts        # Titel, Beschreibung, strukturierte Daten, robots/sitemap (Suchmaschinen)
  prerender.tsx     # Build-Schritt: Startseite als fertiges HTML (scripts/prerender.mjs)
  config.ts         # ALLE Richtwerte und Schwellen zentral, mit Quellenkommentar
  components/       # UI: Upload, Videoplayer mit Skelett-Overlay (Canvas), Diagramme, Bericht
  pages/            # Seiten: Landingpage, Analyse-Ablauf
  live/             # Live-Modus: Handy als Kamera (WebRTC, Vermittlung über Trystero/Nostr), Wasserwaage
  router.ts         # einfache Navigation über die Adresse (#/analyse)
  App.tsx
public/models/
tests/
```

## Fachliche Regeln (wichtig – nicht eigenmächtig ändern)
- **Kamera**: genau seitlich (wichtigste Bedingung) und gerade, etwa auf Sattelhöhe. Analysiert wird die der
  Kamera zugewandte Körperseite. (Entscheidung 08.12.2026, vorher „auf Tretlagerhöhe“: In einer Simulation ändert
  die Kamerahöhe den Kniewinkel um < 1°, auf Tretlagerhöhe ist der Hüftwinkel sogar 2–3° ungenauer; 10° verdreht
  kostet dagegen 3–4°.) Im Live-Bild zeigt eine Linie, wo der Sattel sein soll – nur Hilfe, keine Prüfung.
  Seite automatisch wählen über die mittlere `visibility` der linken vs. rechten Landmarks.
- **Kniebeugewinkel** = 180° − Innenwinkel(Hüfte, Knie, Knöchel). 0° = gestrecktes Bein.
- **Unterer Totpunkt (UT)** = Frame, in dem der Knöchel bzw. die Ferse im Bild am tiefsten ist
  (größter y-Wert). **Oberer Totpunkt (OT)** = höchster Punkt.
- Video-Frames gleichmäßig verarbeiten (z. B. `requestVideoFrameCallback` oder schrittweises Seeking),
  Zeitstempel korrekt an `detectForVideo` übergeben.
- Werte **nie aus einem einzelnen Frame** ableiten: Landmarks glätten, über mind. 5 Umdrehungen mitteln,
  Median und Streuung ausgeben.
- Frames mit `visibility` < 0.6 an Hüfte, Knie oder Knöchel verwerfen.
- Video = **dynamische** Messung. Richtwerte (in `config.ts`, konfigurierbar):
  - Knie am UT, dynamisch: 33–43° (statisch wären es 25–35°)
  - Sprunggelenk am UT: ca. 5–15° Plantarflexion
  - Hüftwinkel am OT (Rennrad): ca. 55–65°
  - Schulterwinkel (Rumpf–Oberarm): ca. 90°
- KOPS (Knie über Pedalachse bei 3 Uhr) nur als **Näherung** – MediaPipe kennt keine Pedalachse.
  Klar als Schätzung kennzeichnen.
- Empfehlungen immer als Richtwert formulieren, nie als medizinische Aussage. In der App einen kurzen
  Hinweis anzeigen: 2D-Messung, Genauigkeit hängt von Kameraposition ab, bei Schmerzen Profi-Fitter.
- Keine Richtwerte erfinden. Wenn ein Wert fehlt: nachfragen.

## Arbeitsweise
- **Arbeite selbstständig** alle Meilensteine der Reihe nach ab, ohne nach jedem Schritt auf mein OK zu warten.
- Vor jedem Meilenstein kurz für dich planen, dann umsetzen, dann prüfen:
  `npm run build` und `npm test` müssen fehlerfrei laufen, sonst Fehler selbst beheben.
- Nur anhalten und fragen bei: echten Produktentscheidungen, fehlenden Richtwerten,
  Dingen, die nur ich tun kann (z. B. Testvideo aufnehmen), oder wenn ein Fehler nach 3 Versuchen bleibt.
- Nach jedem Meilenstein den Abschnitt "Aktueller Stand" aktualisieren und kurz zusammenfassen,
  was ich im Browser ausprobieren kann.
- In kleinen Schritten arbeiten; nach jedem Schritt muss die App lauffähig sein.
- `geometry.ts` und `cycle.ts` mit Vitest-Tests absichern (bekannte Winkel aus künstlichen Punkten).
- Nach jedem fertigen Schritt einen Git-Commit mit aussagekräftiger Nachricht.
- Bei Unklarheiten fragen statt raten. Ich bin Einsteiger: Schritte, die ich selbst machen muss, kurz erklären.
- Code, Variablen und Kommentare auf Englisch; alle Texte in der Oberfläche auf Deutsch.
- Mobile first: Layout muss am Handy gut bedienbar sein.

## Befehle
```
npm install
npm run dev      # Entwicklungsserver, App im Browser öffnen
npm run dev:handy # Entwicklungsserver im WLAN per HTTPS (Test-Zertifikat), für Handy/QR-Code
npm test
npm run build
```

## Meilensteine
1. Projekt aufsetzen, Video auswählen und abspielen, Skelett als Overlay einzeichnen
2. Gelenkwinkel pro Frame berechnen + Diagramm
3. Totpunkte und Umdrehungen erkennen, Werte mitteln
4. Vergleich mit Richtwerten + Empfehlungen in Klartext
5. Ergebnisseite / Bericht, Feinschliff am Handy
5b. Redesign „Clean & minimal“: Landingpage, geführter Ablauf (Schrittanzeige), Live-Modus mit Kamera
    (Vorschau + Ausrichtungs-Check + Aufnahme, danach normale Auswertung), Handy per QR-Code im WLAN
    (`npm run dev:handy`, Test-Zertifikat)
6. (später) KOPS-Näherung; Veröffentlichung als statische Website (SEO umgesetzt, Impressum offen)

## Aktueller Stand
<!-- Hier nach jeder Sitzung kurz eintragen, was fertig ist und was als Nächstes kommt. -->
Meilensteine 1–5 umgesetzt (Stand 01.12.2026). Offene Punkte:
- Schulterwinkel: Toleranzband fehlt (nur „ca. 90°“) – wird nur informativ angezeigt, keine Empfehlung.
- Noch nicht mit echten Radfahrer-Videos getestet (nur synthetische Daten + Browser-Smoke-Test in Edge).
- Meilenstein 5b umgesetzt: Landingpage (warmes Design, eigene Schriften), geführter Ablauf, Live-Modus mit
  Ausrichtungs-Check, neuer Bericht, QR-Code fürs Handy (`npm run dev:handy`).
- Live-Modus und Handy-Weg nur mit simulierter Kamera bzw. simulierter WLAN-Adresse getestet – Test mit echter
  Kamera/echtem Handy steht aus.
- Handy als Kamera für den PC (QR-Code, WebRTC): Vermittlung über Trystero (öffentliche Nostr-Relays,
  verschlüsselt, kein Konto), funktioniert lokal und online. Abhängigkeit `trystero` begründet: ersetzt die eigene
  Vermittlung im Dev-Server, die statisch gehostet nicht möglich war; wird nur bei Bedarf geladen. Kein TURN.
- „Dein Rad“ (Radtyp, Kurbellänge, Sattelhöhe) umgesetzt: Hüftwinkel nur beim Rennrad bewertet; mm-Schätzung
  Sattel (Maßstab = Kurbellänge), Lenker nur Richtung (siehe unten); Einstell-Anleitungen. Kurbellänge: keine Empfehlung
  (keine validierte Fitting-Regel gefunden), nur Hintergrund-Info mit Quellen.
- Vorher/Nachher-Vergleich + Verlauf (#/verlauf) umgesetzt: nur Messwerte, nur lokal im Browser (localStorage).
- Farbpalette „Beere & Senf“ umgesetzt; Live-Aufnahme startet automatisch, sobald Fahrer bereit ist.
- Richtwerte je Radtyp zentral in src/lib/references.ts: Rennrad (Hüfte), Triathlon (Rücken, Schulter),
  MTB (Rücken 50–65°, Hüfte 66–76°, Schulter 60–70°; Scoz et al. 2021), Trekking (Schulter 70–90°; ADAC),
  Gravel nur Info. Widersprechen sich Hüfte und Rücken, gibt es keine Lenker-Richtung.
- Alle Richtwerte haben Literaturquellen (config.ts, SOURCES) und der Bericht zeigt sie an. Radtyp „Anderes“ entfernt.
- Optimierungsrunde: Barrierefreiheit (axe-core, WCAG AA) auf allen Seiten ohne Befund, keine seitlichen
  Überstände bei 360 px; Videos > 60 s werden nur in der Mitte (60 s) ausgewertet; Restzeit-Anzeige;
  Bildschirm bleibt während der Auswertung an.
- Ablauf-Seiten so breit wie die Startseite; am PC Spalten (Bericht mit mitlaufendem Video rechts).
- Hosting: GitHub-Repo + Vercel (baut automatisch bei Push auf `main`). Modelle liegen dafür im Repo.
  Produktions-Build lokal als statische Seite getestet, inkl. Handy als Kamera über öffentliche Relays (01.12.2026).
- Glättung der Landmarks: lokale Parabel (Savitzky–Golay, 5 Frames) statt gleitendem Mittelwert. Der
  gleitende Mittelwert hat Totpunkte abgeflacht (Knie am UT bei 90 U/min ca. 5° zu groß, Kurbelkreis und damit
  mm-Schätzungen zu klein); Simulation und Test in tests/analysis.test.ts (03.12.2026).
- QR-Codes zeigen online auf die öffentliche Vercel-Produktionsadresse (Deployment-Adressen sind per Login geschützt).
- MediaPipe braucht immer WebGL (auch mit CPU-Delegate, für das Einlesen der Bilder). Ohne WebGL (z. B. Firefox mit
  abgeschalteter Hardwarebeschleunigung) zeigt die App jetzt eine verständliche Meldung statt „GLctx is undefined“
  bzw. einer stummen Live-Vorschau. Getestet mit Playwright-Firefox (mit/ohne WebGL) und Edge (08.12.2026).
- Browser-Gleichheit (08.12.2026), gemessen mit Laborvideo (CC BY 2.0) in Edge, Firefox, WebKit per Playwright:
  Videobilder werden per WebCodecs (mediabunny) gelesen statt per Seeking → gleiche Bilder in allen Browsern,
  Edge 15 statt 121 ms/Bild, Firefox 25 statt 93 ms/Bild. Seeking hatte bei Firefox-Live-Aufnahmen (WebM ohne
  Index) nur Schlüsselbilder geliefert → kein Ergebnis; das ist behoben. Seeking bleibt nur als Ersatzweg.
  Live-Aufnahmen werden ohne Neu-Kodieren umgepackt (spulbar, mit Dauer). Skelett im Bericht folgt dem gezeigten Bild
  (requestVideoFrameCallback). GPU fällt während der Auswertung auf CPU zurück. Startseite warnt vorab, wenn der
  Browser zu alt ist oder kein WebGL hat. Nicht lesbares Video (z. B. HEVC) → klare Meldung.
  Restunterschied Edge↔Firefox: gleiche Umdrehungen, Winkel ±1° (Knöchel bis ±3°), weil jeder Browser die
  Videofarben minimal anders umrechnet (Firefox liefert schon umgerechnete Bilder, bitgleich ist also nicht möglich).
  Echtes Safari (Mac/iPhone) noch nicht getestet – Playwright-WebKit unter Windows kann keine Videos dekodieren.
- Nutzerführung überarbeitet (08.12.2026): „Dein Rad“ als kompakte Zeile mit „Ändern“ – auf der Startseite
  zugeklappt, während der Auswertung („Während du wartest“) und ganz oben im Bericht; Hinweise wie „Jetzt angeben“
  öffnen das Feld. Am Handy steht das Video mit Skelett direkt unter dem Ergebnis, Vorschaubild = erster UT.
  Am PC ist „Handy als Kamera“ der empfohlene Weg (Webcam nur, wenn sie genau seitlich stehen kann); „Lieber alles
  am Handy?“ ist zugeklappt.
- Grenzbereich: Liegt eine Richtwert-Grenze innerhalb Median ± Streuung, heißt es „knapp …“ – keine Verstell-Empfehlung,
  sondern zweite Messung (Richtwerte selbst unverändert). Die Fußstellung zählt nicht in „x von y bewerteten Werten“
  (Richtwert nur Praxiserfahrung, stützt nur das Knie).
- Quellen aktualisiert (08.12.2026), Werte unverändert: Knie 33–43° jetzt mit Millour et al. 2019 (2D-Video beim
  Treten, schlägt genau 33–43° vor) und Übersichtsarbeit Bini & Priego-Quesada 2022 (dynamisch messen). Fuß, Hüfte
  (Rennrad), Schulter: weiterhin keine Studien, Stand laut Holliday & Swart 2021 (Praxiserfahrung, Burt 2014).
- Suchmaschinen freigegeben (08.12.2026, Wunsch Alex): Startseite wird beim Build als HTML vorgerendert und von
  React übernommen (Hydration), mit strukturierten Daten (WebApplication, FAQ), Vorschaubild, Icons, Manifest;
  auf Vercel zusätzlich Canonical-URL, sitemap.xml, robots.txt mit Sitemap. Nur die Startseite ist auffindbar
  (App-Seiten liegen hinter „#/…“). Analyse-Seiten werden erst bei Bedarf geladen (Startseite 265 statt 378 KB),
  Fehlerseite statt weißem Bildschirm, falls eine Seite nicht lädt (z. B. nach neuer Version). vercel.json:
  Caching und Sicherheits-Header. Datenschutz-Seite (#/datenschutz) mit den echten Datenflüssen.
  Lighthouse lokal: Handy 95/100/100/100, PC 100/100/100/100 (Tempo/Barrierefreiheit/Best Practices/SEO).
  Offen: Impressum und Kontakt für die Datenschutz-Seite (Angaben von Alex nötig), Google Search Console.
- Bericht nach Rückmeldung von Alex überarbeitet (08.12.2026):
  - Statt „1 von 2 bewerteten Werten“ steht im Ergebnis „Außerdem bewertet:“ mit Namen und Status je Wert.
  - Kamera-Hinweis „Weg des Fußes schmal statt rund“ entfernt: Der Knöchelweg ist auch bei genau seitlicher Kamera
    natürlich schmal (Breite/Höhe ≈ 0,65–0,8 im Laborvideo), die Warnung kam also fast immer. Der mm-Maßstab nimmt
    ohnehin die senkrechte Ausdehnung (≈ Kurbeldurchmesser).
  - Lenker: keine mm-Schätzung mehr (Modell ergab 6–10 cm, unrealistisch – Becken, Rücken, Arme gleichen viel aus).
    Stattdessen Richtung + „einen Spacer (5–10 mm) umsetzen, neu messen“.
  - Aufrechter als der Richtwert (Hüfte Rennrad/MTB, Rücken MTB) = „aufrecht – für Komfort ok“: kein Verstell-Schritt,
    nur optionaler Tipp „Sportlicher sitzen?“; zählt nicht für die Lenker-Richtung.
  - Hauptbericht zeigt nur bewertete Werte. Alles ohne Richtwert (Schulter/Rücken/Ellbogen je nach Rad, Reach,
    Überhöhung) steht zugeklappt unter „Alle Messwerte & Diagramme“, mit Erklärung je Wert; Streuung > 10° →
    „schwankt stark – unsicher erkannt“. Rückenwinkel-Abschnitt nur, wenn bewertet (Triathlon: „Aero-Position“, MTB).
- Als Nächstes: Test mit echter Kamera/echtem Handy, Meilenstein 6 (KOPS-Näherung).
