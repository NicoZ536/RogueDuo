/**
 * Interactable definitions (InteractableDef.id = visual), exactly the ids listed in docs/CONTENT_IDS.md.
 * Runtime behaviour per kind lives in the scenes (src/sim/expedition, src/sim/scenes/hub.ts).
 */
import type { InteractableDef, InteractableKind } from '../../../types';

function it(id: string, kind: InteractableKind, name: string, prompt: string, radius: number, range: number, extra: Partial<InteractableDef> = {}): InteractableDef {
  return { id, kind, name, prompt, visual: id, radius, range, ...extra };
}

export const INTERACTABLES: InteractableDef[] = [
  // doors: used by standing inside the door field (see ExpeditionScene), the prompt is only a hint
  it('exit_door', 'exit', 'Durchgang', 'Hindurchgehen', 1.2, 0.6),
  it('exit_portal', 'exit', 'Seelentor', 'Hindurchtreten', 1.3, 0.6),
  it('chest', 'chest', 'Truhe', 'Öffnen', 0.6, 1.3),
  it('chest_rich', 'chest', 'Prunktruhe', 'Aufschließen', 0.7, 1.3),
  it('chest_cursed', 'chest', 'Verfluchte Truhe', 'Öffnen', 0.6, 1.3, { holdTime: 0.8 }),
  it('shrine', 'shrine', 'Schrein der Seelen', 'Segen empfangen', 0.8, 1.5),
  it('merchant', 'merchant', 'Wanderhändler', 'Handeln', 0.8, 1.8),
  it('fountain', 'fountain', 'Seelenbrunnen', 'Trinken', 0.9, 1.5),
  it('plate', 'plate', 'Druckplatte', 'Seelenecho setzen', 0.9, 0.6),
  it('lever', 'lever', 'Hebel', 'Umlegen', 0.4, 1.3, { holdTime: 0.6 }),
  it('rune_stone', 'rune', 'Runenstein', 'Berühren', 0.6, 1.4, { holdTime: 1 }),
  it('soul_crystal', 'crystal', 'Seelenkristall', 'Anschlagen', 0.6, 1.4),
  it('gate', 'gate', 'Seelenbarriere', 'Verschlossen', 1.5, 0.5),
  it('lore_tablet', 'lore', 'Inschrift', 'Lesen', 0.5, 1.4),
  it('memory_echo', 'memory', 'Erinnerungsecho', 'Lauschen', 0.5, 1.5),
  it('altar', 'altar', 'Altar', 'Untersuchen', 0.8, 1.5),
  it('cage', 'cage', 'Käfig', 'Befreien', 0.8, 1.4, { holdTime: 1.5 }),
  it('secret_wall', 'secret_wall', 'Brüchige Wand', 'Untersuchen', 1, 1.2),
  it('campfire_rest', 'fountain', 'Rastfeuer', 'Rasten', 0.6, 1.6, { holdTime: 1 }),
  it('hub_smith', 'building', 'Schmiede', 'Schmied aufsuchen', 1.6, 1.8),
  it('hub_alchemist', 'building', 'Alchemistenstube', 'Alchemistin aufsuchen', 1.5, 1.8),
  it('hub_artifact', 'building', 'Werkstatt des Artefaktmeisters', 'Artefaktmeister aufsuchen', 1.5, 1.8),
  it('hub_library', 'building', 'Bibliothek', 'Bibliothek betreten', 1.6, 1.8),
  it('hub_training', 'building', 'Trainingshalle', 'Trainingshalle betreten', 1.6, 1.8),
  it('hub_portal', 'portal', 'Expeditionsportal', 'Expedition wählen', 1.8, 2.2),
  it('hub_trophy', 'building', 'Trophäenhalle', 'Trophäenhalle betreten', 1.6, 1.8),
  it('training_console', 'dummy_console', 'Übungskonsole', 'Training einstellen', 0.5, 1.5),
  it('npc_spot', 'npc', 'Gesprächspartner', 'Ansprechen', 0.45, 1.6),
];
