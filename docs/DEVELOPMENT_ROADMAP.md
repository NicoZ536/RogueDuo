# Entwicklungsübersicht (zentral, vom Lead gepflegt)

Stand: 2026-12-22

## Phasen

| Phase | Inhalt | Status |
|---|---|---|
| 0 | Analyse, Setup, Architektur, Verträge, Agenten, Doku | ✅ abgeschlossen |
| 1 | Technischer Kern (Rendering, Loop, Input, Kamera, Kollision, Basis-UI, PWA, Perf-Monitor) | ✅ abgeschlossen, Messung auf echtem iPhone steht aus |
| 2 | Multiplayer (Lobby, QR, Signalisierung, WebRTC, Sync, Reconnect) | ✅ automatisiert geprüft, Test mit zwei echten Geräten steht aus |
| 3 | Vertical Slice (2 Klassen, Flüsterwald, Elite, Boss, Loot, Inventar, Synergie, Expedition) | ✅ spielbar veröffentlicht |
| 4 | Alle Gameplay-Systeme (6 Klassen, Skilltrees, Items, Crafting, Koop) | 🔄 in der Simulation fertig; vier Klassen warten auf ihre Modelle (Freigabe: `src/data/playable.ts`) |
| 5 | Welt & Kampagne (7 Gebiete, Story, Quests, Hub) | 🔄 Story und Inhalte vollständig; Gebiet 1 spielbar, 2–5 in Verdrahtung, 6–7 offen |
| 6 | Integration & Gesamttests | 🔄 laufend |
| 7 | Kunst im Stil „Kupferstich“ und Qualitätsabschluss | 🔄 Klassen, Wald, Zuflucht, Effekte, Renderer-Technik in Arbeit; Gebiete 2–7 offen |
| 8 | Audio-Produktion (Suno, ElevenLabs), erst nach Abschluss der Phasen 1–7 | ⛔ gesperrt |
| 9 | Finales QA, Release | ⏳ (GitHub Pages läuft, jeder veröffentlichte Stand aktualisiert sich im Spiel selbst) |

## Phase 0 – Ergebnis

- Repository war leer (nur README). Stack: Vite 8, TypeScript 7, Three.js 0.187, Vitest 5, vite-plugin-pwa, jsQR,
  qrcode-generator. Playwright/Chromium ist in der Entwicklungsumgebung vorinstalliert.
- Verträge: `src/data/types.ts`, `src/data/registry.ts`, `src/sim/api.ts`, `src/net/api.ts`, `src/render/api.ts`,
  `src/audio/api.ts`, `src/save/schema.ts`, `src/app/api.ts`.
- Entscheidungen: siehe `docs/ARCHITECTURE.md` (ADR-Liste).

## Bekannte Risiken

| Risiko | Umgang |
|---|---|
| Tests auf zwei echten Smartphones sind aus der Entwicklungsumgebung nicht möglich | Automatisiert: zwei Browser-Instanzen über echte WebRTC-Verbindung; Gerätetest durch den Nutzer nach Deployment (Checkliste in `TEST_PLAN.md`) |
| Öffentliche Signalisierungsdienste sind aus der Entwicklungsumgebung nicht erreichbar (Netz-Allowlist) | MQTT-Client gegen lokalen Broker getestet; Offline-QR-Fallback ohne Dienst; Dienste konfigurierbar |
| 120 FPS in iOS Safari hängen von Gerät/OS/Energiesparmodus ab | Benchmark, Auto-Profil, dynamische Auflösung, FPS-Cap-Option |
| Umfang | Datengetriebene Inhalte, parallele Agenten, strikte Verträge |

## Testergebnisse / Integrationsstatus

Jede Veröffentlichung läuft über `scripts/publish-snapshot.sh`: Typecheck, Build und `tests/e2e/app/solo-smoke.cjs`
(Titel → Klassenwahl → Zuflucht → erster Expeditionsraum; ein Rückfall auf die Notumgebung gilt als Fehler).

| Prüfung | Werkzeug | Stand 2026-12-22 |
|---|---|---|
| Koop: verbinden, Vorschlag, gemeinsamer Raum, Bewegung | `tests/e2e/app/coop-smoke.cjs` (echte WebRTC-Verbindung, zwei Browserseiten) | ✅ |
| Update ohne Neuinstallation | `tests/e2e/app/auto-update.cjs` | ✅ |
| Expedition im Browser von einem Bot gespielt, Bild je Raum | `tests/e2e/play/play.cjs` | 🔄 Flüsterwald |
| Zwei echte iPhones, öffentliche Signalisierung, 60/120 FPS | nur durch Spieler möglich | ⏳ |

### Offene Fehler

- Waldhüter gegen einen Vernichter allein: 414 s statt höchstens 400 s (Balance).
