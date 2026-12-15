# Entwicklungsübersicht (zentral, vom Lead gepflegt)

Stand: 2026-12-15

## Phasen

| Phase | Inhalt | Status |
|---|---|---|
| 0 | Analyse, Setup, Architektur, Verträge, Agenten, Doku | ✅ abgeschlossen |
| 1 | Technischer Kern (Rendering, Loop, Input, Kamera, Kollision, Basis-UI, PWA, Perf-Monitor) | 🔄 in Arbeit |
| 2 | Multiplayer (Lobby, QR, Signalisierung, WebRTC, Sync, Reconnect) | 🔄 in Arbeit |
| 3 | Vertical Slice (2 Klassen, Arena, Gegner, Elite, Boss, Loot, Inventar, Synergie, Expedition) | ⏳ |
| 4 | Alle Gameplay-Systeme (6 Klassen, Skilltrees, Items, Crafting, Koop) | ⏳ |
| 5 | Welt & Kampagne (7 Gebiete, Story, Quests, Hub) | ⏳ |
| 6 | Integration & Gesamttests | ⏳ |
| 7 | Content- und Qualitätsabschluss | ⏳ |
| 8 | Audio-Produktion (Suno, ElevenLabs) — erst nach Freigabe der Phasen 1–7 | ⛔ gesperrt |
| 9 | Finales QA, Release, GitHub Pages | ⏳ |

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

(wird je Phase ergänzt)
