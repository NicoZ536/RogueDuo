# ROGUE DUO – ECLIPSE

Koop-Action-Roguelite (2 Spieler, Dark Fantasy) als installierbare PWA. TypeScript + Three.js (WebGL 2) +
WebRTC DataChannels, gehostet statisch (GitHub Pages). Primäres Zielgerät: iPhone 15 Pro, Landscape.

## Befehle

```bash
npm run dev          # Vite dev server (LAN: --host)
npm run typecheck    # tsc --noEmit (gesamtes Projekt)
npm test             # vitest (unit, integration, multiplayer, performance)
npm run test:e2e     # Playwright-Skripte unter tests/e2e (braucht `npm run build` + preview)
npm run build        # typecheck + vite build -> dist/
```

Bereichs-Typecheck (schnell, ignoriert fremde Baustellen): `npx tsc --noEmit -p tsconfig.<sim|net|render|ui|meta>.json`
Einzelne Tests: `npx vitest run tests/unit/sim`

## Architektur (Kurzfassung — Details: docs/ARCHITECTURE.md)

| Verzeichnis | Inhalt | Darf importieren |
|---|---|---|
| `src/shared` | ids, math, rng, emitter, icons | – |
| `src/data` | Definitionstypen (`types.ts`), Registry, **alle Inhalte** in `content/**` | shared |
| `src/sim` | autoritative Simulation (pure TS, kein DOM/Three), Vertrag: `sim/api.ts` | shared, data |
| `src/meta` | Progression außerhalb der Sim: Loot-Generator, Inventar, Talente, Crafting, Hub, Quests, Kampagnen-Merge | shared, data, save/schema, sim/api |
| `src/save` | IndexedDB, Migrationen, Backup, ProfileStore | shared, data, meta |
| `src/net` | Signalisierung, WebRTC, Protokoll, Snapshot-Codec, Interpolation, Prediction | shared, sim/api, save/schema |
| `src/render` | Three.js-Renderer, ModelKit, Umgebungen, Partikel, VFX, Qualität | shared, data, sim/api |
| `src/audio` | Audio-Event-Bus (Manifest, Platzhalter) | shared, data |
| `src/input` | Touch-Joystick/-Buttons, Tastatur, Gamepad | shared, sim/api |
| `src/ui` | HTML/CSS-Menüs und HUD (Vanilla TS, kein Framework) | alles außer sim-Interna/render-Interna |
| `src/perf` | Performance-Monitor, Benchmark, dynamische Qualität | render/api |
| `src/app` | Bootstrap, Session-Controller (solo/host/client), Verdrahtung | alles |

Verträge (nur der Lead Architect ändert sie): `src/data/types.ts`, `src/data/registry.ts`, `src/sim/api.ts`,
`src/net/api.ts`, `src/render/api.ts`, `src/audio/api.ts`, `src/save/schema.ts`, `src/app/api.ts`, `src/shared/*`.
Wenn ein Vertrag nicht reicht: additiv erweitern (optionale Felder) und im Abschlussbericht nennen — nie
bestehende Felder umbenennen/entfernen.

## Regeln

- **Sprache:** Code, Bezeichner, Kommentare Englisch. Alle spielersichtbaren Texte Deutsch (mit ä/ö/ü/ß), ids ASCII.
- **Datengetrieben:** Neue Gegner/Items/Talente/Gebiete = Daten in `src/data/content/**` + Registrierung. Engine-Code
  enthält keine Inhalts-ids, außer in Skript-Registries (Ability-Skripte, Attack-Patterns, Effekt-Skripte).
- **Sim-Reinheit:** `src/sim` und `src/meta` nutzen nie `Math.random()`, `Date.now()`, DOM oder Three. Zufall nur über `Rng`.
- **Hot Path:** Im Game Loop (sim step, render, net encode/decode, HUD-Update) keine Allokationen pro Frame:
  Objekte poolen, Arrays wiederverwenden, keine Closures/Spread/`map`/`filter` pro Tick, keine DOM-Layouts pro Frame.
- **Mobile zuerst:** Touch-Ziele ≥ 44 px, Landscape, Safe-Area-Insets, kein Hover als einzige Affordanz.
- **Ehrlichkeit:** Nichts als funktionierend melden, was nicht getestet wurde. Keine simulierten Verbindungen,
  keine Fake-Erfolge. Einschränkungen dokumentieren.
- **Audio:** Nur Event-ids (`src/audio/api.ts`). Keine finalen Audiodateien vor Phase 8; Suno/ElevenLabs-MCP nicht benutzen.
- **Keine Monolithen:** Dateien > ~600 Zeilen aufteilen. Keine zirkulären Importe zwischen Bereichen.
- **Tests:** Kritische Logik (Schaden, Status, Talente, Loot, Save-Migration, Protokoll, Generatoren) bekommt Vitest-Tests
  unter `tests/unit/<bereich>/`. Tests müssen deterministisch sein (feste Seeds).

## Regeln für Subagenten

- Arbeite nur in den dir zugewiesenen Verzeichnissen. Andere Bereiche nur lesen.
- **Nicht committen, nicht pushen, keine Branches/Worktrees anlegen** — der Lead integriert und committet.
- Keine neuen npm-Abhängigkeiten ohne zwingenden Grund (im Bericht begründen).
- Vor dem Abschluss: Bereichs-Typecheck fehlerfrei, eigene Tests grün. Fehler in fremden Bereichen ignorieren, aber melden.
- Abschlussbericht: geänderte/neue Dateien, öffentliche API, Testergebnis (Befehl + Resultat), bekannte Lücken.

## Dokumente

`docs/ARCHITECTURE.md`, `docs/GAME_DESIGN.md`, `docs/ART_DIRECTION.md`, `docs/NETWORKING.md`, `docs/PERFORMANCE.md`,
`docs/TEST_PLAN.md`, `docs/AUDIO_SYSTEM.md`, `docs/DEVELOPMENT_ROADMAP.md` (zentrale Fortschrittsübersicht), `docs/AGENTS.md`.
