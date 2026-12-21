# Agenten-Organisation und Modell-Routing

## Umgebung (geprüft am 2026-12-15)

- Claude Code 2.1.348 (Cloud-Session). Verfügbar: Subagenten (`Agent`-Tool, Hintergrundbetrieb), deterministische
  Multi-Agent-**Workflows** (max. 2 gleichzeitige Agenten je Workflow, mehrere Workflows parallel), Worktree-Isolation.
  „Agent Teams" als eigene Funktion sind in dieser Session nicht vorhanden → Workflows + Subagenten.
- Modell: Seit 21.12.2026 arbeiten Lead und alle Entwicklungs-Agenten auf Wunsch des Auftraggebers mit demselben
  Modell – dem der Session (Agentendefinitionen: `model: inherit`).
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

Alle Entwicklungsaufgaben (Architektur, Sim, Netz, Renderer, UI, Inhalte, Reviews) laufen auf dem Session-Modell.
Kein Workflow-Skript setzt ein anderes Modell oder einen Kurznamen (Kurznamen können auf eine ältere Version zeigen).
Die frühere Aufteilung nach Aufgabentyp gilt nicht mehr.
