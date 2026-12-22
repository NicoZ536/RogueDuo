# Performance

Leistungs-Werkzeuge (`src/perf`): Messen (PerfMonitor + Overlay), Einstufen (Leistungstest) und Nachregeln
(dynamische Qualität). Zielgerät: iPhone 15 Pro im Querformat, 60 fps sicher, bis 120 fps, wo das Gerät es zulässt.

> **Stand der Zahlen:** Alles, was in diesem Dokument gemessen wurde, stammt aus Headless-Chromium mit
> **SwiftShader (Software-Rendering auf der CPU)**. Das sind **keine Gerätewerte**. Auf einem echten Telefon ist
> bisher nichts gemessen — dafür gibt es die Checkliste in §9.

## 1. Überblick

| Datei | Inhalt |
|---|---|
| `src/perf/monitor.ts`, `overlay.ts`, `ring.ts` | `createPerfMonitor` — Frame-Zeiten im Ringpuffer, Statistik, FPS-Zähler / Detail-Overlay |
| `src/perf/benchmark.ts`, `benchScore.ts`, `benchScene.ts`, `benchContent.ts`, `reportText.ts` | `runBenchmark` — reproduzierbare Testszene, Abschnitte, Punkte, Empfehlung |
| `src/perf/governor.ts`, `dynamicQuality.ts` | `createDynamicQuality` — Qualitätsleiter mit Hysterese (reine Logik + Renderer-Anbindung) |
| `src/perf/harness.ts`, `perf-harness.html` | Dev-Harness: echter Renderer + Testszene + Overlay + Leistungstest |
| `tests/unit/perf/**`, `tests/e2e/perf/benchmark.mjs` | 127 Unit-Tests, End-to-End-Prüfung mit Playwright |

`src/perf` benutzt vom Renderer nur die öffentliche API (`src/render/api.ts`, `QUALITY_PRESETS`, `cloneQuality`,
`dynamicScaleRange` aus `src/render/index.ts`). Zusätzlich gelesen: Konstanten aus `src/sim/api.ts`, `Rng` aus
`src/shared`, `ANIM_IDS` aus `src/data/types.ts` und die Registry (nur Indizes, keine Inhalts-ids im Code).

## 2. Budgets je Stufe

Zeitbudget pro Bild: 120 fps = 8,33 ms · 60 fps = 16,67 ms · 30 fps = 33,3 ms. Faustregel: JavaScript insgesamt
(Sim + `render()`) höchstens die Hälfte des Bildes, also ≤ 4 ms bei 120 fps und ≤ 8 ms bei 60 fps; kein
Heap-Wachstum pro Bild (Hot-Path-Regel in `CLAUDE.md`).

| Stufe | gedacht für | Bildrate | interne Auflösung auf dem iPhone 15 Pro¹ | Draw Calls | Dreiecke | Punktlichter | Schatten | Effekte |
|---|---|---|---|---|---|---|---|---|
| `low` | ältere / heiße Geräte, Stromsparmodus | ≥ 55 fps (p95), nie unter 30 | 1022×472 | ≤ 90 | ≤ 120 k | 2 | Blob | ×0,4 |
| `medium` | Mittelklasse | ≥ 55 fps (p95) | 1363×629 | ≤ 130 | ≤ 200 k | 3 | 1 Karte 1024 | ×0,7 |
| `high` | iPhone 15 Pro, Standard | ≥ 55 fps (p95), 120 wo möglich | 1704×786 | ≤ 150 | ≤ 250 k | 4 | 1 Karte 2048 | ×1 |
| `ultra` | nur bei nachgewiesenen ≥ 100 fps | ≥ 100 fps (p95) | 2556×1179 | ≤ 170 | ≤ 300 k | 6 | 1 Karte 2048 | ×1 |

¹ CSS-Größe 852×393, `min(DPR 3, maxDpr) × renderScale` aus `src/render/quality.ts`.

Die Budgets für `high` stammen aus `docs/RENDER_GUIDE.md` §7, die übrigen sind daraus abgeleitete **Zielwerte** —
auf dem Gerät zu bestätigen. Gezählt im Harness (Stufe `high`, Stand dieses Commits, Renderer wird gerade
überarbeitet, echte Inhalte): 30 Figuren = 81 Draw Calls / 62 k Dreiecke / 4 Lichter; 60 Figuren = 141 Draw Calls / 97 k Dreiecke.
60 Figuren liegen damit knapp unter dem Draw-Call-Budget — jede Figur kostet einen Draw Call plus einen im
Schattenpass (ohne Schatten: 49 statt 81).

## 3. Leistungstest (`runBenchmark`)

```ts
const report = await runBenchmark(renderer, {
  onProgress: (fraction, label) => …,          // 0..1 und deutscher Abschnittsname
  signal,                                       // AbortSignal: stellt den Zustand wieder her, wirft AbortError
  restore: { layout, dynamicResolution: { enabled, targetFps } },
});
settings.graphics = applyAutoPreset(settings.graphics, report);   // speichert autoPreset + benchmarkScore
```

Der Test fährt eine **reproduzierbare synthetische Szene** (`BenchScene`, fester Seed `0xEC11`) ausschließlich über die
öffentliche `GameRenderer`-API: zwei Spielerfiguren und n − 2 Gegner gemischter Definitionen laufen auf festen Bahnen
und greifen in festen Abständen an; dazu Projektile (0,4 je Figur), Zonen, Treffer-VFX, Telegraphs, Schadenszahlen
auf einem synthetischen Raum (40×26 m, Szene = erstes Gebiet). Alle Zustände sind reine Funktionen der Szenenzeit —
die Last zum Zeitpunkt t ist auf einem 30-fps- und einem 120-fps-Gerät dieselbe. Während des Tests läuft eine
eigene `requestAnimationFrame`-Schleife; **die App-Schleife muss so lange angehalten sein** (`GameLoop.stop()`).

### Abschnitte

Jeder Abschnitt rendert zuerst eine Einschwingzeit (nicht gemessen: Shader-Kompilierung, Pools) und misst dann die
echten Abstände zwischen den Animation-Frames. Geplante Dauer: 20,5 s (im Unit-Test abgesichert: ≤ 22 s) plus
Laden des Raums; der vollständige Lauf im Harness dauerte hier 25,1 s (auf einem langsamen Software-Renderer, der
einzelne Abschnitte verlängert). Ändert sich zwischen zwei Abschnitten eine Einstellung, für die der Renderer den Raum
neu aufbaut (`envDetail`, `fog`, `liquids`, `weather` — fünfmal pro Lauf), wartet der Test den Aufbau ab, damit kein
Bild ohne Umgebung gemessen wird.

| # | id | Szene | Einstellung | Einschwingen + Messung | misst |
|---|---|---|---|---|---|
| 1 | `warmup` | 30 Figuren + 12 Effekte/s | `high` | 0 + 1,2 s | nichts Gewertetes: kompiliert Shader, füllt Pools |
| 2 | `refresh` | 2 Figuren | `low` | 0,3 + 0,8 s | leichteste Last → Schätzung der Bildwiederholrate |
| 3 | `actors_10` | 10 Figuren | `high` | 0,35 + 1,25 s | Objektleiter: Grundlast |
| 4 | `actors_60` | 60 Figuren | `high` | 0,35 + 1,25 s | Objektleiter: Skalierung mit Figuren (Skinning, Draw Calls) |
| 5 | `actors_30` | 30 Figuren | `high` | 0,35 + 1,25 s | **Referenz** für alle Vergleiche |
| 6 | `shadows_off` | 30 Figuren | `high`, Schatten aus | 0,35 + 1,25 s | Kosten des Schattenpasses (Referenz − dieser Wert) |
| 7 | `post_off` | 30 Figuren | `high` ohne Bloom, FXAA, Vignette, Grading | 0,35 + 1,25 s | Kosten der Nachbearbeitung |
| 8 | `scale_low` | 30 Figuren | `high`, 60 % Auflösung | 0,35 + 1,25 s | Auflösungs-Empfindlichkeit → GPU- oder CPU-begrenzt |
| 9 | `effects` | 30 Figuren + 40 Effekte/s | `high` | 0,35 + 1,25 s | Effektgewitter: VFX, Telegraphs, Schadenszahlen |
| 10–13 | `preset_low … preset_ultra` | 30 Figuren | jeweilige Stufe | 0,5 + 1,25 s | Grundlage der Empfehlung |

Sehr langsame Geräte: ein Abschnitt läuft bis zu dreimal so lange, bis 8 Bilder zusammen sind; mindestens 3 Bilder
über die volle geplante Messzeit gelten ebenfalls.

### Kennzahlen je Abschnitt (`StageResult`)

`avgMs`, `p95Ms`, `p99Ms`, `maxMs` (Abstände der Animation-Frames), `fps = 1000 / avgMs`, `fpsP95 = 1000 / p95Ms`,
`cpuMs` (JS-Zeit pro Bild in der Testschleife: Szene + Events + `render()`), `gpuMs` (Timer-Query des Renderers
oder −1), Draw Calls, Dreiecke, Effekte, Lichter, interne Auflösung, `stalls` (Bilder > 250 ms), `valid`.
Perzentile nach „nearest rank"; `p95Ms` heißt: 95 % der Bilder waren höchstens so lang.

### Punkte (0–100)

```
Punkte = 100 · Σ Gewicht · min(1, (0,4 · fps + 0,6 · fpsP95) / 120)
Gewichte: actors_10 0,15 · actors_30 0,40 · actors_60 0,25 · effects 0,20      (alle auf Stufe high)
```

Die Punkte beschreiben die **tatsächlich gelieferte** Flüssigkeit. Ein auf 60 Hz begrenztes Gerät kommt deshalb
höchstens auf 50 Punkte, auch wenn es Reserven hätte (hinter VSync sind Reserven nicht messbar — der Bericht nennt
dann `limitedBy: 'display'`). Fehlende oder ungültige Abschnitte zählen als 0.

### Empfohlene Stufe

Höchste Stufe, deren Abschnitt `preset_<stufe>` (30 Figuren) **≥ 55 fps im p95** hält; `ultra` nur bei **≥ 100 fps
im p95** — gemessen, nicht geschätzt. Hinter einer 60-Hz-Grenze wird also nie `ultra` empfohlen. Qualifiziert sich
nichts, lautet die Empfehlung `low`. `presetFromReport(report)` liefert `null` bei ungültigem Lauf,
`applyAutoPreset(settings, report)` lässt die Einstellungen dann unverändert; `resolvePreset(settings)` löst `auto` auf.

### Weitere Aussagen

- `refreshHz` / `refreshSnapped`: kürzester stabiler Durchschnittsabstand aller Abschnitte, eingerastet auf
  30 / 60 / 90 / 120 / 144 / 165 / 240 Hz (±6 %, p95 ≤ 1,25 × Ø). Rastet nichts ein, lief das Gerät nie im Takt des
  Bildschirms — der Wert ist dann nur eine **Untergrenze**. Ein eingerasteter Wert ab 55 Hz gilt danach für den
  Qualitätsregler als Bildschirmrate (`PerfControl.benchmarkDone`).
- `memory`: höchster JS-Heap am Ende eines Abschnitts (nur Chrome gibt ihn preis; sonst steht im Bericht „nicht
  messbar") sowie Geometrien, Texturen und Shader des Renderers.
- `limitedBy`: `display` (Referenz läuft im Bildschirmtakt), `gpu` (60 % Auflösung spart ≥ 15 % Zeit), `cpu` (spart
  < 7 % oder JS füllt ≥ 60 % des Bildes), sonst `mixed`. `cpuBound` / `gpuBound` sind dieselben Hinweise als Flags.
- `shadowCostMs`, `postCostMs`, `scaleGain`: Differenzen zur Referenz (bei `display` naturgemäß ≈ 0).
- `device`: User-Agent, DPR, Canvas- und CSS-Größe, WebGL-Renderer/-Vendor, `softwareRenderer`, `gpuTimer`,
  `canvasVisible`, Kerne, RAM (wo der Browser es verrät).

### Wann ein Bericht ungültig ist (`valid: false`, Punkte 0)

| `invalidReason` | Auslöser |
|---|---|
| `hidden` | Seite war irgendwann nicht sichtbar (`visibilitychange`) — der Lauf endet sofort |
| `canvas_hidden` | Canvas wird nicht angezeigt (`display: none`, nicht im Dokument, Größe 0) |
| `throttled` | ≥ 6 s lang keine Animation-Frames (Watchdog; der Lauf endet, statt zu hängen) |
| `suspended` | ≥ 3 Lücken über 1 s innerhalb von Messungen (der Lauf endet dann sofort — auch wenn das Gerät für jedes Bild über 1 s braucht) oder zusammen > 15 % der Laufzeit |
| `context_lost` | WebGL-Kontext verloren |
| `too_few_frames` | Referenzabschnitt ohne verwertbare Bilder |
| `not_rendering` | Referenzabschnitt ohne Draw Calls |

Eine einzelne Lücke über 1 s wird nicht als Bild gezählt und verdirbt den Lauf nicht.

### Zustand danach

Wiederhergestellt wird: die vorherige `QualitySettings` (immer); Layout und dynamische Auflösung nur, wenn sie in
`opts.restore` übergeben werden — der Render-Vertrag kann beides nicht auslesen (siehe §12). Ohne `restore.layout`
bleibt der Testraum im Renderer geladen, ohne `restore.dynamicResolution` bleibt die dynamische Auflösung aus.
Der Test ruft `renderer.setActive(true)`.

Der App-Canvas ist außerhalb des Spielbildschirms in einem `visibility: hidden`-Container geparkt. Ein nicht
angezeigter Canvas misst das Gerät nicht (kein Present, kein Rückstau von der GPU), deshalb setzt der Test für
seine Dauer `canvas.style.visibility = 'visible'` und danach den alten Wert zurück. **Offen:** Liegt die
Menü-Oberfläche deckend über dem Canvas, ist ungeprüft, ob iOS trotzdem präsentiert — der Benchmark-Screen sollte
den Canvas sichtbar zeigen.

### Wo der Spieler ihn findet

Einstellungen → Grafik → „Leistungstest starten"; „Details" zeigt danach den ganzen Bericht (`formatReportText`) mit
„Bericht kopieren". Solange die Stufe „Automatisch" ist und kein Ergebnis vorliegt, bietet ihn auch eine abwählbare
Zeile unten im Hauptmenü an (`src/ui/screens/deviceTest.ts`).

## 4. Dynamische Qualität (`createDynamicQuality`)

```ts
const monitor = createPerfMonitor(renderer);
const dq = createDynamicQuality(renderer, monitor, { targetFps: 60, preset: 'high' });
loop.add(monitor.frameListener());   // idle(dt) → monitor.sample(dt)
loop.add(dq.frameListener());        // idle(dt) → dq.update(dt)   — NACH dem Monitor; neue roomId → dq.roomChanged()
```

`targetFps: 0` folgt der Bildwiederholrate (siehe „Welche Bildrate gilt als Bildschirmrate"). `preset` ist ein Stufenname oder eine
vollständige `QualitySettings`. `dq.level`, `dq.maxLevel`, `dq.label`, `dq.capped`, `dq.effectiveTargetFps` zeigen
den Zustand; `setPreset`, `setTargetFps`, `setEnabled(false)` und `dispose()` stellen jeweils die Basis wieder her.
In der App verdrahtet `src/app/perfControl.ts` Monitor, Regler und Grafikeinstellungen; `boot.ts` ruft es aus der
Bildschleife auf. In den Menüs lernt es nur die Bildschirmrate, gesteuert wird die Qualität allein in einer Sitzung.

### Leiter

Stufe 0 = volle Basis. Jede Stufe darunter gibt eine weitere Sache auf; zurück geht es in umgekehrter Reihenfolge.
Schritte, die an der Basis nichts ändern würden, entfallen (`low` hat nur Auflösung → Partikel → Details).

| Stufe | Schritt | Wirkung |
|---|---|---|
| 1 | Auflösung | `renderer.setDynamicResolution(true, ziel)` — der Renderer skaliert selbst zwischen 65 % und 100 % der Stufenauflösung |
| 2 | Partikel | `particles` × 0,5 (min. 0,2) |
| 3 | Schatten | eine Stufe tiefer (`high` → `low` → `blob`), Schattenkarte halbiert (min. 512) |
| 4 | Bloom | aus |
| 5 | Details | `envDetail` × 0,6 (min. 0,2) — **nur beim Raumwechsel** |
| 6 | Nebel | `volumetric` → `simple` — **nur beim Raumwechsel** |

`scale: 'always'` (Nutzer hat „Dynamische Auflösung" an): Auflösung skaliert schon auf Stufe 0, die Leiter beginnt
bei Partikel. `scale: 'never'`: Auflösung wird nie angefasst. Solange die dynamische Auflösung des Renderers noch
nicht an ihrer Untergrenze ist, wird keine weitere Stufe aufgegeben. Umgekehrt kommt nichts zurück, solange sie an der
Untergrenze klebt; ganz abgeschaltet wird sie erst, wenn sie von selbst wieder bei 100 % angekommen ist. Der Renderer wird nur bei einem Stufenwechsel
angefasst (`setQuality` höchstens einmal je Wechsel).

**Raumstufen (5 und 6):** Kein Umgebungs-Kit hat derzeit ein `setQuality`; der Renderer baut dann bei jeder Änderung
von Details oder Nebel den Raum neu auf und Boden, Figuren und Telegraphs verschwinden kurz. Mitten im Kampf ist das
schlimmer als eine niedrige Bildrate. Deshalb bewegt sich der Regler im Raum nur zwischen Stufe 0 und 4. Hat ein Raum das
Ziel mit allen vier Stufen insgesamt ≥ 3 s verfehlt, wird **beim nächsten Raumwechsel** eine Raumstufe aufgegeben. Eine
kommt zurück, wenn der Raum nicht verfehlt hat und mindestens eine der Stufen 1–4 schon wieder frei ist. Am besten ruft
die App `dq.roomChanged()` direkt **vor** `renderer.setLayout()` (dann wird nur einmal gebaut); der Loop-Adapter erkennt
den Wechsel sonst an `FrameView.roomId`. `roomSteps: 'live'` hebt die Sperre auf, sobald die Kits `setQuality` können.

### Schwellen (`DEFAULT_GOVERNOR` in `governor.ts`)

| Regel | Wert |
|---|---|
| Grundlage | zeitbasiert gleitender Mittelwert der Bildzeit, τ = 0,25 s (gleiches Verhalten bei 30 / 60 / 120 fps) |
| verfehlt | Mittelwert > Ziel × 1,12 |
| im Ziel | Mittelwert < Ziel × 1,04 — dazwischen passiert nichts (Totband) |
| Stufe runter | 1,0 s durchgehend verfehlt **und** ≥ 2,0 s seit dem letzten Wechsel |
| Stufe hoch | 6 s durchgehend im Ziel (3 s bei sichtbarer Reserve: Mittelwert < Ziel × 0,85) **und** ≥ 6 s seit dem letzten Wechsel; ist die Rechenzeit bekannt (GPU-Timer), zusätzlich CPU+GPU ≤ 80 % des Ziels |
| nach jedem Wechsel | 0,75 s ignoriert (Shader-Neukompilierung), Mittelwert neu |
| Ausreißer | einzelne Bilder > 250 ms zählen nicht; fünf in Folge gelten als echte Bildrate |
| gescheiterter Versuch | Rückfall innerhalb 10 s nach „Stufe hoch" sperrt das Hochschalten für 30 → 60 → 120 → 240 s |
| Grenze von außen | drei Schritte in Folge ohne ≥ 5 % Gewinn (und CPU-Anteil < 40 %) → Schritte zurücknehmen, gemessene Rate wird Ziel („Limit"); neuer Versuch nach 30 → 60 → … → 300 s, sofort, wenn das Gerät von selbst ≥ 10 % schneller wird |

Warum Versuche nötig sind: Hinter VSync sieht jedes Bild gleich lang aus, egal ob das Gerät zu 30 % oder 95 %
ausgelastet ist. Ohne GPU-Timer (iOS) lässt sich Reserve nur feststellen, indem man eine Stufe hochschaltet und
beobachtet. Die exponentiell wachsende Sperre macht daraus höchstens eine Handvoll kurzer Versuche in zehn
Minuten (Unit-Test „oscillation attempt") — kein Pendeln.

Warum die „Grenze von außen": Verlangt die Einstellung 120 fps, liefert der Browser aber 60 (Safari-Grenze,
Stromsparmodus), dann hilft keine Qualitätsstufe. Ist die Bildschirmrate bekannt, zielt der Regler nie darüber.
Taucht die Grenze erst später auf, erkennt er nach drei wirkungslosen Schritten, dass er nichts ausrichten kann.

### Welche Bildrate gilt als Bildschirmrate (`src/perf/displayRate.ts`)

Ein überlastetes Gerät läuft hinter VSync genauso gleichmäßig wie ein langsamer Bildschirm: 20 ms Arbeit sind auf 60 Hz
stabile 30 fps, 11 ms auf 120 Hz stabile 60 fps. Eine unter Last gesehene Rate beweist deshalb nur, dass der Bildschirm
**mindestens** so schnell ist (`refreshHz`, Overlay). Als Obergrenze (`displayHz`) zählt eine Rate nur, wenn

1. sie in den Menüs gemessen wurde (ohne Spielszene; 60 Animation-Frames, davon ≥ 60 % im selben kürzesten Takt),
2. der Leistungstest auf sie eingerastet ist, oder
3. drei Reduktionen das Gerät nicht schneller gemacht haben oder alle ausgeschöpft sind und das Ziel 3 s lang verfehlt
   bleibt (dann gilt die höchste stabil gesehene Rate; sonst jagte ein 60-Hz-Gerät mit viel CPU-Arbeit dauerhaft 120 fps).

Werte unter 55 Hz werden nie übernommen: 30 fps bedeuten Überlast oder Stromsparmodus. Eine bekannte Rate steigt, wenn
später eine höhere gesehen wird, und fällt nie. Solange nichts bekannt ist, gilt die eingestellte Begrenzung als Ziel,
bei „Unbegrenzt" 120 fps. Gemessen werden alle Animation-Frames des Browsers, auch die von der Begrenzung übersprungenen.

Nachweis (virtuelle Bildschirme, keine Gerätewerte): `tests/unit/app/perf-control.test.ts` lässt Schleife, Monitor, Regler
und dynamische Auflösung mit 60, 90, 120 und 144 Hz laufen, vom ersten Bild an überlastet, mit und ohne vorheriges Menü.

**Bekannte Nebenwirkungen:** Schatten- und Bloom-Wechsel kompilieren Shader neu (kurzer Ruckler, deshalb die
0,75 s Pause). Laut `docs/RENDER_GUIDE.md` §9 wertet der Renderer-Kern `particles` und
`fog: 'volumetric'` derzeit nicht selbst aus; diese Stufen wirken erst, sobald VFX/Kits sie umsetzen.

## 5. Overlay lesen (`createPerfMonitor`)

```ts
const monitor = createPerfMonitor(renderer, { anchor: 'bottom-left', targetFps: 0 });
monitor.setOverlay('off' | 'fps' | 'detail');   // Einstellungen „FPS anzeigen" / „Leistungs-Overlay"
monitor.sample(dt);                             // einmal pro Bild nach dem Rendern
```

`sample()` allokiert nichts: echter Abstand zum vorigen Aufruf (Wanduhr, nicht das auf 0,1 s gekappte `dt`) in einen
Ringpuffer (240 Bilder), Zähler für lange Bilder. Statistik (Sortieren) und DOM höchstens **4×/s**; Textknoten
werden nur geschrieben, wenn sich der Text ändert. Das Element hat `pointer-events: none`, sitzt innerhalb der
Safe-Area und entsteht erst, wenn ein Modus eingeschaltet wird. Standardecke ist **unten links**: Oben stehen im HUD
Lebensbalken, Ziel und Knöpfe. Der FPS-Zähler liegt dort unter dem Joystick; das Detail-Overlay (rund 241×174 px) liegt
durchsichtig über ihm, Berührungen gehen hindurch.

```
118 fps                                  Kopfzeile: grün ≤ Ziel × 1,15 (p95) · gelb ≤ × 1,6 · rot darüber
Ø 8.4 · p95 9.1 · p99 12.4 ms            Bildzeiten des Fensters (letzte 240 Bilder)
1%-Low 72 fps · Ruckler 3 · 120 Hz       Mittel der langsamsten 1 % · lange Bilder seit Start · höchste gesehene Bildschirmrate
CPU 3.1 (Frame 5.0) · GPU 4.2 ms         render() · beginFrame()→sample() · GPU-Timer („–" = nicht verfügbar, z. B. iOS)
Draws 95 · Dreiecke 78.1k                letztes Bild
Effekte 240 · Lichter 4 · Ent 31/44      Instanzen in den Effekt-Batches · schattierte Punktlichter · sichtbare/alle Figuren
2556×1179 @ 0.85                         interne Auflösung · wirksamer Render-Scale (dynamische Auflösung)
Dyn. Qualität 2/6 Partikel               Stufe der Leiter · zuletzt aufgegebener Schritt · „Limit" = Grenze von außen
Heap 62 MB                               nur Chrome
```

Graph: ein Balken je Bild (rechts = neu), Hilfslinien bei Ziel und 2 × Ziel, Farben wie die Kopfzeile.
„Ruckler" = Bild länger als 1,5 × Ziel; ohne festes Ziel 1,5 × Median (mindestens Median + 4 ms). Lücken über 1 s
(App im Hintergrund) zählen als Pause, nicht als Bild; ab der dritten in Folge gelten sie als echte Bildrate. Unter
10 fps zeigt die Kopfzeile eine Nachkommastelle.

Lesehilfe: **p95 hoch, Ø gut** → einzelne Ruckler (GC, Shader, Laden). **CPU nahe Bildzeit** → JS-begrenzt
(Sim/Animation/Draw Calls). **Render-Scale klebt bei 0,65** → GPU-Füllrate. **Bildrate exakt 60 oder 30 bei wenig
CPU** → Grenze von außen (§7).

## 6. Profilen auf dem echten Gerät

**Dev-Harness im LAN** (nicht Teil des Produktions-Builds): `npm run dev`, dann am Telefon
`http://<rechner-ip>:5173/perf-harness.html`. Parameter: `preset=`, `overlay=off|fps|detail`, `actors=`, `burst=`,
`dq=1`, `target=`, `scale=ladder|always|never`, `rooms=change|live`, `auto=1` (Test sofort starten), `content=fixtures`. Der Bericht
erscheint als Text und in `window.__perf.report`.

**iPhone / iPad (Safari Web Inspector):** Am Gerät *Einstellungen → Apps → Safari → Erweitert → Web-Inspektor* an.
Per Kabel an einen Mac, dort Safari → *Entwickler → [Gerät] → [Seite]* (auch die installierte Home-Screen-App
erscheint dort). Tab *Zeitachsen*: „JavaScript & Ereignisse", „Layout & Rendering", „CPU", „Speicher" aufzeichnen;
30 s Kampf reichen. Zu prüfen: Dauer des `requestAnimationFrame`-Callbacks, GC-Pausen, Heap-Sägezahn.
Der Inspector selbst kostet Bildrate — Zahlen mit dem Overlay ohne Inspector gegenprüfen. Einen GPU-Timer gibt es
in Safari nicht; GPU-Last nur indirekt über den Abschnitt `scale_low` des Leistungstests.

**Android (Chrome Remote Debugging):** USB-Debugging an, am Rechner `chrome://inspect` → *inspect*. Panel
*Performance* aufzeichnen (Frames-Spur, Main-Thread, GPU-Spur), *Memory* für Heap-Vergleiche. `chrome://gpu` zeigt
den verwendeten Renderer.

## 7. 120 Hz in iOS Safari — was wir wissen und was nicht

> **Quellenstand:** Die WebKit-Einträge stammen aus der ersten Fassung dieses Dokuments und konnten bei der Überarbeitung
> nicht erneut geöffnet werden (bugs.webkit.org ist aus der Entwicklungsumgebung nicht erreichbar). Alles in diesem
> Abschnitt ist eine Erwartung, die der Gerätetest (§9, Schritte 2, 3 und 9) bestätigen oder widerlegen muss. Der Pfad zu
> den Safari-Einstellungen heißt seit iOS 18 *Einstellungen → Apps → Safari → Erweitert*.

- **Standard ist 60 fps.** Safari hält `requestAnimationFrame` auf ProMotion-Geräten per Feature-Flag
  „Prefer Page Rendering Updates near 60fps" (standardmäßig **an**) bei etwa 60 fps. Schaltet man das Flag in
  *Einstellungen → Safari → Erweitert → Feature Flags* aus, erreicht Safari 120 fps
  ([WebKit-Bug 280183](https://bugs.webkit.org/show_bug.cgi?id=280183),
  [WebKit-Bug 173434](https://bugs.webkit.org/show_bug.cgi?id=173434)).
- **Installierte Web-App:** Laut [WebKit-Bug 272226](https://bugs.webkit.org/show_bug.cgi?id=272226) und
  [294338](https://bugs.webkit.org/show_bug.cgi?id=294338) wirkt das Flag nicht zuverlässig auf Home-Screen-Apps.
  **Es ist also möglich, dass die installierte PWA auf dem iPhone 15 Pro bei 60 fps bleibt, egal was wir tun.**
  Ob das auf der iOS-Version des Auftraggebers so ist, wissen wir nicht — Punkt 2 der Checkliste klärt es.
- **Stromsparmodus:** WebKit drosselt `requestAnimationFrame` seit iOS 14 absichtlich auf 30 fps
  ([WebKit-Bug 215745](https://bugs.webkit.org/show_bug.cgi?id=215745)); für aktuelle ProMotion-Geräte nennen
  andere Quellen eine Grenze bei 60 Hz. Welcher Wert heute gilt, ist aus den Quellen nicht eindeutig — messen.
- **Thermische Drosselung:** Nach einigen Minuten Volllast senkt iOS CPU-/GPU-Takt und zum Teil die
  Bildschirmrate. Ein Leistungstest auf kaltem Gerät ist deshalb optimistisch.
- **„Unbegrenzt" (fpsCap 0) vs. feste Grenze:** „Unbegrenzt" heißt nur „jedes Animation-Frame nutzen" — die Rate
  bestimmt der Browser. Eine feste 60 auf einem 120-Hz-Gerät überspringt jedes zweite Frame (gleichmäßig). Teilt die
  Begrenzung die Bildschirmrate nicht, stimmt der Durchschnitt, aber nicht jeder Abstand ist gleich: 60 auf 90 Hz zeigt
  zwei von drei Frames (11 und 22 ms im Wechsel), 120 auf 144 Hz fünf von sechs. Das Overlay kann dabei gelb werden. Eine
  feste 120 kann nichts erzwingen. Für Akku und Wärme ist 60 auf dem Telefon oft die bessere Wahl.
- **Zeitauflösung:** Safari rundet Zeitstempel auf 1 ms. Einzelne Bildzeiten sind dann 8 oder 9 ms statt 8,33;
  Mittelwerte stimmen, die Schwellen (55 / 100 fps im p95) sind so gewählt, dass die Rundung sie nicht kippt.

Konsequenz im Code: Nichts verlässt sich auf 120 Hz. Der Leistungstest meldet die tatsächlich gelieferte Rate
(`refreshHz`), `ultra` wird nur bei gemessenen ≥ 100 fps empfohlen, der Qualitätsregler zielt nie über die
beobachtete Bildschirmrate und erkennt eine später auftretende Grenze.

## 8. Messwerte aus dieser Umgebung — Software-Rendering, keine Gerätewerte

Headless-Chromium 158, ANGLE/Vulkan auf **SwiftShader**, 4 CPU-Kerne, die sich die Maschine während der Messung
mit anderen laufenden Prozessen teilten. Die Werte schwanken von Lauf zu Lauf um ein Mehrfaches (die 30 Figuren lagen
in drei Läufen bei 2,6, 12,5 und 15,4 fps) und taugen nur als Beleg, dass die Werkzeuge funktionieren.

Vollständiger Lauf (`PERF_BENCH_SCALE=1`, echte Inhalte), Canvas **426×197 bei DPR 1** (ein Sechzehntel der Pixel, die
`high` auf dem Zielgerät rendert): 7 Punkte, Empfehlung `low`, Bildwiederholrate nicht erkannt (Untergrenze 50 Hz),
Engpass „GPU / Füllrate", Dauer 25,1 s.

| Abschnitt | fps | fps p95 | Ø ms | p95 ms | JS ms | Draws | Dreiecke | Auflösung | Bilder |
|---|---|---|---|---|---|---|---|---|---|
| Aufwärmen | 5,7 | 4,3 | 175,0 | 233,3 | 13,9 | 81 | 62,4 k | 426×197 | 8 |
| Bildwiederholrate | 30,6 | 12,0 | 32,7 | 83,3 | 3,0 | 12 | 17,2 k | 256×118 | 25 |
| 10 Figuren | 12,8 | 4,3 | 78,4 | 233,3 | 6,2 | 41 | 36,8 k | 426×197 | 17 |
| 60 Figuren | 5,9 | 4,6 | 168,7 | 216,7 | 15,3 | 141 | 96,7 k | 426×197 | 8 |
| 30 Figuren | 12,5 | 7,5 | 80,2 | 133,3 | 8,5 | 81 | 62,3 k | 426×197 | 16 |
| Schatten aus | 25,6 | 15,0 | 39,1 | 66,7 | 3,9 | 49 | 36,7 k | 426×197 | 32 |
| Nachbearbeitung aus | 23,7 | 20,0 | 42,2 | 50,1 | 2,5 | 74 | 62,3 k | 426×197 | 30 |
| Reduzierte Auflösung | 21,8 | 15,0 | 45,8 | 66,6 | 3,0 | 78 | 62,2 k | 256×118 | 28 |
| Effektgewitter | 12,5 | 7,5 | 80,2 | 133,4 | 7,3 | 81 | 62,5 k | 426×197 | 16 |
| Stufe Niedrig | 49,7 | 30,0 | 20,1 | 33,3 | 2,4 | 42 | 35,6 k | 256×118 | 63 |
| Stufe Mittel | 22,6 | 12,0 | 44,3 | 83,3 | 3,4 | 79 | 61,6 k | 341×158 | 29 |
| Stufe Hoch | 12,8 | 8,6 | 78,1 | 116,7 | 5,7 | 81 | 62,2 k | 426×197 | 16 |
| Stufe Ultra | 14,3 | 10,0 | 70,2 | 100,0 | 4,3 | 81 | 62,3 k | 426×197 | 19 |

In Gerätegröße (852×393 CSS bei DPR 2 = 1704×786 intern, Stufe `high`, 30 Figuren) schaffte SwiftShader rund
**3 fps** — der Leistungstest wird im e2e deshalb im kleinen Fenster gefahren, das Overlay in Gerätegröße geprüft.
Verlässlich übertragbar sind nur die gezählten Größen (Draw Calls, Dreiecke, Auflösungen, Lichter), nicht die Zeiten.

Dynamische Qualität im selben Aufbau (Ziel 120 fps, unerreichbar): Stufe 0 → 4 in etwa 12 s, Render-Scale 0,65, Bildrate
von 5 auf 17–20 fps (die übrige Last der Maschine schwankte mit); im Raum bleibt es bei Stufe 4, `roomChanged()` nimmt
Stufe 5 dazu; nach `dispose()` wieder die volle Stufe `high`.

## 9. Checkliste für den Gerätetest

Gerät notieren (Modell, iOS-Version), Akku > 50 %, nicht am Ladegerät, Raumtemperatur, andere Apps geschlossen.

1. **Stromsparmodus aus.** App über den Home-Bildschirm starten (installierte PWA), Querformat.
2. *Einstellungen → Grafik → „FPS anzeigen"* an, Bildrate „Unbegrenzt". Im Hub 10 s stehen: **Welche Zahl steht da —
   60 oder 120?** Dasselbe einmal im Safari-Tab (nicht installiert). Beide Werte notieren.
3. Falls 60: am iPhone *Einstellungen → Safari → Erweitert → Feature Flags → „Prefer Page Rendering Updates near
   60fps"* aus, Schritt 2 wiederholen (Tab und installierte App getrennt notieren).
4. *Einstellungen → Grafik → Leistungstest* starten, Gerät ruhig liegen lassen, nicht wegwischen (~25 s).
   Notieren: Punkte, empfohlene Stufe. Zweimal wiederholen — die Punkte sollten um höchstens ±5 schwanken.
5. „Leistungs-Overlay" an. Expedition im ersten Gebiet, einen vollen Kampfraum spielen. Notieren: fps, p95,
   1%-Low, Ruckler nach dem Raum, Draws, Auflösung @ Scale.
6. Dasselbe auf den Stufen Niedrig / Mittel / Hoch / Ultra (je ein Kampfraum).
7. Bosskampf oder dichtester bekannter Raum auf der empfohlenen Stufe: fällt die Bildrate sichtbar? Ruckler-Zähler?
8. **Dauerlauf:** 15 Minuten am Stück spielen. Bildrate und Scale zu Beginn und am Ende notieren, Gehäusewärme
   beschreiben. Danach Leistungstest erneut — Punkte im warmen Zustand notieren.
9. **Stromsparmodus an:** Schritt 2 und 5 wiederholen (erwartet: 30 oder 60 fps — welcher Wert?).
10. Koop mit zweitem Gerät: Schritt 5 als Host und als Client.
11. Während des Leistungstests einmal die App verlassen: Der Test muss „unterbrochen" melden, keine Punkte.
12. Auffälligkeiten mit Uhrzeit notieren: Hänger beim Raumwechsel, Flackern der Auflösung, Schärfesprünge.

Zurückmelden: die Notizen, je ein Screenshot des Leistungs-Overlays im Kampf pro Stufe, und (wenn ein Rechner zur
Hand ist) den Berichtstext aus dem Dev-Harness.

## 10. Tests und Befehle

```bash
npx vitest run tests/unit/perf                 # 127 Tests: Ringpuffer, Perzentile, Monitor/Overlay (happy-dom),
                                               # Regler-Entscheidungen, Leiter, Punkte/Empfehlung, Szenen-Generator,
                                               # Ablauf des Leistungstests mit virtuellem Browser
npx tsc --noEmit -p tsconfig.render.json       # Bereichs-Typecheck (enthält src/perf)
node tests/e2e/perf/benchmark.mjs              # startet Vite selbst; Screenshots/Bericht → tests/e2e/artifacts/perf/
PERF_BENCH_SCALE=1 node tests/e2e/perf/benchmark.mjs    # Abschnitte in voller Länge (Standard im e2e: halbe Länge)
```

Das e2e prüft gegen den echten Renderer: FPS-Zähler und Detail-Overlay (Inhalt, Graph, Drosselung, klickdurchlässig,
im Bild), vollständiger Leistungstest mit plausiblem Bericht, Wiederherstellung von Qualität / Layout / Auflösung,
Abbruch (`AbortError`), versteckter Tab (ungültiger Bericht), Qualitätsregler (Leiter bewegt sich, kein Raumaufbau im
laufenden Raum, Overlay zeigt die Stufe, `dispose()` stellt die Basis her). Es prüft **keine** Bildraten.

## 11. Raumaufbau und Last bei vielen Figuren

**Aufbau in Schritten** (`src/render/core/steps.ts`): Lange Arbeiten sind Generatoren, die zwischen kleinen Stücken
`yield` rufen; der `StepRunner` verteilt sie auf Bilder (Budget 6 ms, ein Abschnitt endet bei 70 %). `drainSteps` führt
dieselbe Arbeit am Stück aus (Tests, Werkzeuge). Umgebungs-Kits bekommen den Runner über `EnvContext.steps`.

- `renderer.setLayout()` liefert ein Promise; die App blendet erst danach auf. Ein überholter Aufbau bricht sauber ab.
- Der Boden wird in einem Worker mit `OffscreenCanvas` gemalt (`env/ink/ground.worker.ts`). Fehlt `OffscreenCanvas`,
  läuft derselbe Generator schrittweise im Haupt-Thread. Texturen werden in Streifen hochgeladen, Puffer einzeln.
- `renderer.preload(scene)` baut Heldenmodelle, Gegner der Szene und Shader vorab. Der Titelbildschirm ruft es für `hub`.
- Muster-Objekte (`core/warmup.ts`) halten Shader zwischen Räumen am Leben.

**Mengen-Geometrie** (`entities/lod.ts`): Ab 12 sichtbaren Gegnern zeigen gewöhnliche Gegner eine vereinfachte Fassung,
unter 9 wieder die volle. Helden, Elite und Bosse bleiben immer voll. Die Schattenkarte nutzt eine noch gröbere Fassung.

**Konturen unter voller Auflösung:** Auf `low` und `medium` ist die Tuschekontur ein eigener, geglätteter Durchgang in
Szenenauflösung. `ao` steuert Falten- und Diagonalkonturen, `liquids` die einfache oder volle Wasserfläche.

| Messung (Software-Rendering, `high`) | vorher | jetzt |
|---|---|---|
| Raumwechsel, längster Block | 992–1342 ms | 20–98 ms (Maschine unter Last) |
| 30 Gegner, Dreiecke | 261 k | 207 k (109 Draw Calls) |
| Textur-Lesezugriffe je Pixel, Szene | 20,1 | 12,3 |
| 40 Raumwechsel | – | Geometrien 101–103, Texturen 17, kein Zuwachs |

Auf einem Gerät ist davon noch nichts gemessen.

## 12. Bekannte Grenzen und fehlende Renderer-Hooks

- **Kein Gerätewert vorhanden.** Budgets, Schwellen und Stufenwerte sind begründete Annahmen bis zum Gerätetest.
- **GPU-Zeit:** nur über `RenderStats.gpuMs` (Timer-Query). In Safari/iOS nicht verfügbar → `gpuMs = −1`, der
  Regler arbeitet dann mit Versuchen statt mit gemessener Reserve.
- **Hinter VSync ist Reserve unsichtbar:** Punkte und `ultra`-Empfehlung sind durch die Bildschirmrate begrenzt.
- **Bildschirm-Schätzung des Monitors** ist die höchste bisher stabil beobachtete Rate. Hat das Gerät die echte
  Rate nie gezeigt (sofort Volllast, VSync halbiert auf konstante 30), hält der Regler 30 für das Ziel, bis er
  einmal mehr sieht.
- **Reproduzierbarkeit:** gleicher Build + gleicher Seed → gleiche Szene. Die Auswahl der Gegner/Projektile hängt
  an Registry-Indizes und ändert sich, wenn Inhalte dazukommen; Punktzahlen verschiedener Builds sind nur grob
  vergleichbar.
- **`frameCpuMs`** misst über den Loop-Adapter erst ab dem `frame`-Hook, also ohne `game.update()` (Sim). Für die
  volle JS-Zeit muss die Schleife `monitor.beginFrame()` am Anfang des Animation-Frames rufen.
- **Raumstufen des Reglers:** `setQuality` wirkt inzwischen auf den stehenden Raum, ein Neuaufbau ist nicht mehr nötig.
  Der Regler hält Zierwerk- und Nebelstufen trotzdem bis zum nächsten Raum zurück (`onRoomChange`), weil Pflanzen
  sonst mitten im Kampf sichtbar kommen und gehen.
- **Erster Besuch eines Gebiets:** einzelne Requisiten (Riesenbaum, Kronen) entstehen in einem Stück und überschreiten
  das Schrittbudget von 6 ms. Das geschieht hinter der Blende.
- **Fehlende Hooks im Render-Vertrag** (alle umgehbar, siehe `opts.restore`): kein Getter für das aktuelle Layout,
  für den Zustand der dynamischen Auflösung (an/aus, Ziel) und für `setOptions`/`setActive`; `RenderStats` nennt
  weder die Scale-Grenzen der dynamischen Auflösung noch, ob ein GPU-Timer existiert. Wünschenswert für genauere
  Messung auf iOS: eine GPU-Rückstau-Messung per `fenceSync` im Renderer (unabhängig von Timer-Queries).
- **App-Anbindung:** Monitor, Qualitätsregler und Leistungstest sind in `src/app/boot.ts` verdrahtet; der Test startet unter
  Einstellungen → Grafik.
