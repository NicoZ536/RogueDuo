# Agenten-Organisation und Modell-Routing

## Umgebung (geprüft am 2026-12-15)

- Claude Code 2.1.348 (Cloud-Session). Verfügbar: Subagenten (`Agent`-Tool, Hintergrundbetrieb), deterministische
  Multi-Agent-**Workflows** (max. 2 gleichzeitige Agenten je Workflow, mehrere Workflows parallel), Worktree-Isolation.
  „Agent Teams" als eigene Funktion sind in dieser Session nicht vorhanden → Workflows + Subagenten.
- Modelle für Subagenten: `fable` (stärkstes, Standard der Session), `opus`, `sonnet`, `haiku`.
- MCP: **Suno** (Musik; 8 274 Credits, 32 Download-Credits) und **ElevenLabs** (eingeschränkter Connector: Sprache,
  Voice-Design, SFX über Flows; ~11 500 Zeichen-Credits bis zum monatlichen Reset) sind verbunden. Bis Phase 8 wird
  nichts generiert.

## Rollen

Definitionen: `.claude/agents/*.md` (Lead Architect, Gameplay, Network, Graphics, World, Mobile UX, Progression,
QA, Audio). Verzeichnis-Eigentum siehe dort und `CLAUDE.md`.

## Koordination

- Der Lead schreibt die **Verträge zuerst** (Typen/Interfaces), dann arbeiten Agenten parallel in getrennten
  Verzeichnissen desselben Arbeitsbaums. Subagenten committen nicht; der Lead prüft (Typecheck, Tests, Build,
  Browser-Sichtprüfung) und committet je Arbeitspaket.
- Worktrees nur, wenn zwei Agenten zwingend dieselben Dateien ändern müssten (bisher vermieden durch Eigentum).
- Nach jeder Implementierungsstufe folgt eine unabhängige Review-/Härtungsstufe mit frischem Kontext.

## Modell-Routing

| Aufgabe | Modell | Grund |
|---|---|---|
| Architektur, Sim-Kern, Netzprotokoll/WebRTC, Renderer/Shader, Integration, schwierige Bugs, Reviews | `fable` | höchste Anforderungen an Korrektheit und Systemverständnis |
| Umfangreiche Inhaltsdaten nach festem Schema (Talentbäume, Items, Lore, Dialoge), UI-Screens nach Vorlage | `opus` | viel strukturierter Output, moderates Reasoning |
| Dokumentation, Testlauf-Auswertung, einfache Recherche, Audio-Katalogisierung | `sonnet` | Routine |
| Triviale Prüfungen/Extraktionen | `haiku` | günstig und schnell |

Eskalation: scheitert ein Paket an einem günstigeren Modell (Tests rot, Review-Befunde), wird es mit `fable` wiederholt.
Die Wahl wird pro Workflow im Skript festgelegt (`opts.model`), nicht global.
