# Entwicklungsübersicht (zentral, vom Lead gepflegt)

Stand: 2026-12-22

## Phasen

| Phase | Inhalt | Status |
|---|---|---|
| 0 | Analyse, Setup, Architektur, Verträge, Agenten, Doku | ✅ abgeschlossen |
| 1 | Technischer Kern (Rendering, Loop, Input, Kamera, Kollision, Basis-UI, PWA, Perf-Monitor) | ✅ abgeschlossen, Messung auf echtem iPhone steht aus |
| 2 | Multiplayer (Lobby, QR, Signalisierung, WebRTC, Sync, Reconnect) | ✅ automatisiert geprüft, Test mit zwei echten Geräten steht aus. Keine Übergabe des Hosts (`NETWORKING.md`, 4.1) |
| 3 | Vertical Slice (2 Klassen, Flüsterwald, Elite, Boss, Loot, Inventar, Synergie, Expedition) | ✅ veröffentlicht |
| 4 | Alle Gameplay-Systeme (6 Klassen, Skilltrees, Items, Crafting, Koop) | 🔄 alle sechs Klassen freigegeben (`src/data/playable.ts`) und mit eigenen Modellen; Lücken aus dem Auftragsabgleich in Arbeit |
| 5 | Welt & Kampagne (7 Gebiete, Story, Quests, Hub) | 🔄 alle sieben Gebiete sind begehbar; Lücken bei Quests, Enden und Lore in Arbeit |
| 6 | Integration & Gesamttests | 🔄 laufend |
| 7 | Kunst im Stil „Kupferstich“ und Qualitätsabschluss | 🔄 Klassen, Zuflucht und Effekte im Spiel; Gebiete siehe unten |
| 8 | Audio-Produktion (Suno, ElevenLabs), erst nach Abschluss der Phasen 1–7 | ⛔ nicht begonnen: Abspielsystem fertig, `public/audio/manifest.json` ist leer |
| 9 | Finales QA, Release | ⏳ GitHub Pages läuft; Gerätetests, Balance und die Entscheidung über `main` stehen aus |

## Stand der Gebiete

Spielbar heißt: Räume, Gegner, Wächter, Boss und Story laufen in der Simulation und haben Tests. Grafik nennt den **veröffentlichten**
Stand (Commit `7d00ae5`, 2026-12-22). Gebiete ohne eigene Grafik zeigen eine einfache Umgebung und Ersatzfiguren.

| Gebiet | Spielbar | Umgebung im Kupferstich | Eigene Gegner, Wächter und Boss |
|---|---|---|---|
| Flüsterwald | ✅ | ✅ | ✅ |
| Aschelande | ✅ | ✅, Überarbeitung läuft | ✅, Überarbeitung läuft |
| Versunkenes Königreich | ✅ | ✅ | 🔄 fertig, aber in diesem Commit nicht eingebunden (siehe Offene Fehler) |
| Vergessene Wüste | ✅ | 🔄 in Arbeit | 🔄 in Arbeit |
| Frostkrone | ✅ | 🔄 in Arbeit | 🔄 in Arbeit |
| Abgrund | ✅ | 🔄 in Arbeit | 🔄 in Arbeit |
| Ewige Finsternis | ✅ | 🔄 am Anfang | 🔄 in Arbeit |

## Was noch fehlt

- **Grafik der Gebiete** wie oben.
- **Balance:** die Länge aller 21 Expeditionen ist mit Bots gemessen (im Mittel 8 bis 28 Minuten), als Kampagne mit ehrlicher Ausrüstung
  nur der Flüsterwald (`BALANCE.md`, Abschnitt 7). Mit Menschen ist nichts gemessen; das Ziel von 15 bis 30 Minuten ist nur geschätzt.
- **Audio** vollständig.
- **Auftragsabgleich vom 2026-12-22:** Belohnungen nach Schwierigkeit, Boss-Enden, Quest-Fortschritt, Leistungsregler, Zuflucht-Ausbau
  und weitere Lücken sind in Pakete aufgeteilt und in Arbeit.
- **Expedition nach einem Neustart fortsetzen** gibt es nicht. Ob ein Zwischenstand je Raum gebaut wird, entscheidet der Besitzer.
- **`main`** enthält nur den ersten Commit. Wann das Spiel dorthin kommt, entscheidet der Besitzer (Branches: `README.md`).

## Phase 0 – Ergebnis

- Repository war leer (nur README). Stack: Vite 8, TypeScript 7, Three.js 0.187, Vitest 5, vite-plugin-pwa, jsQR,
  qrcode-generator. Playwright/Chromium ist in der Entwicklungsumgebung vorinstalliert.
- Verträge: `src/data/types.ts`, `src/data/registry.ts`, `src/sim/api.ts`, `src/net/api.ts`, `src/render/api.ts`,
  `src/audio/api.ts`, `src/save/schema.ts`, `src/app/api.ts`.
- Entscheidungen: siehe `docs/ARCHITECTURE.md` (ADR-Liste).

## Bekannte Risiken

| Risiko | Umgang |
|---|---|
| Tests auf zwei echten Smartphones sind aus der Entwicklungsumgebung nicht möglich | Automatisiert: zwei Browser-Instanzen über echte WebRTC-Verbindung; Gerätetest durch den Nutzer nach Deployment (Checkliste in `NETWORKING.md`, Abschnitt 12) |
| Host fällt mitten in der Expedition aus | Keine Übergabe; Erhaltenes bleibt bei beiden, die Expedition ist verloren (`NETWORKING.md`, 4.1) |
| Öffentliche Signalisierungsdienste sind aus der Entwicklungsumgebung nicht erreichbar (Netz-Allowlist) | MQTT-Client gegen lokalen Broker getestet; Offline-QR-Fallback ohne Dienst; Dienste konfigurierbar |
| 120 FPS in iOS Safari hängen von Gerät/OS/Energiesparmodus ab | Benchmark, Auto-Profil, dynamische Auflösung, FPS-Cap-Option |
| Umfang | Datengetriebene Inhalte, parallele Agenten, strikte Verträge |

## Testergebnisse / Integrationsstatus

Ablauf, Branches und Rückweg auf eine ältere Version stehen in `README.md`. Der Lead veröffentlicht über
`scripts/publish-snapshot.sh`: Typecheck, Build und `tests/e2e/app/solo-smoke.cjs`
(Titel → Klassenwahl → Zuflucht → erster Expeditionsraum; ein Rückfall auf die Notumgebung gilt als Fehler).

| Prüfung | Werkzeug | Stand 2026-12-22 |
|---|---|---|
| Koop: verbinden, Vorschlag, gemeinsamer Raum, Bewegung | `tests/e2e/app/coop-smoke.cjs` (echte WebRTC-Verbindung, zwei Browserseiten) | ✅ |
| Update ohne Neuinstallation | `tests/e2e/app/auto-update.cjs` | ✅ |
| Zurück ins laufende Spiel nach App-Neustart des Gasts | `tests/e2e/net/ingame-rejoin.cjs` | geprüft mit Commit `880622f`, seither nicht neu gelaufen |
| Netz: Protokoll, Signalisierung, Sitzungen (28 Dateien, 295 Tests) | `npx vitest run tests/unit/net tests/multiplayer` | ✅ |
| Alle Vitest-Tests in der CI | `.github/workflows/ci.yml` | ❌ `7d00ae5`: 3 von 3782 fehlgeschlagen (siehe unten) |
| Expedition im Browser von einem Bot gespielt, Bild je Raum | `tests/e2e/play/play.cjs` | 🔄 Flüsterwald |
| Zwei echte iPhones, öffentliche Signalisierung, 60/120 FPS | nur durch Spieler möglich | ⏳ |

### Offene Fehler

- **CI rot seit `c89a447`:** In `src/render/models/index.ts` fehlt der Import der Figuren des Versunkenen Königreichs. Die veröffentlichte
  Fassung zeigt dort deshalb Ersatzfiguren, und drei Tests in `tests/unit/render/regions/versunkenes_reich.test.ts` schlagen fehl. Im
  Arbeitsverzeichnis ist der Import vorhanden, und die Tests laufen durch. Behoben, sobald dieser Stand veröffentlicht ist.
- Der Waldhüter dauert für einen Vernichter allein zu lang: bis 333 s Kampf statt höchstens 240 s (`BALANCE.md`, Abschnitt 7).
