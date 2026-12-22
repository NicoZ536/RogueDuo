/** Every 'anim' step of every cutscene: somebody plays it, and the figure has a clip that shows it. */
import { describe, expect, it } from 'vitest';
import '../../../../src/data/content';
import { DB, finalizeRegistry, isBossDef } from '../../../../src/data/registry';
import { ANIM_IDS } from '../../../../src/data/types';
import type { AnimId, CutsceneDef } from '../../../../src/data/types';
import { clipSetFor, getClipSrc } from '../../../../src/render/anim/clipsets';
import { getModelRecipe, hasModelRecipe } from '../../../../src/render/models';
import { getModel } from '../../../../src/render/models';
import { stageCues } from '../../../../src/ui/game/acting';

finalizeRegistry();

const MARKS = ['p1', 'p2', 'boss', 'npc'];
/** 'npc' marks without a speaker after them: who plays them is part of the room (or an open point of the data). */
const ROOM_NPC: Record<string, string> = { cs_vw_sb5_vertrag: 'npc_liora' };
/** Nobody is named for this mark; the step has no figure and is skipped by the stage. */
const NOBODY = ['cs_vr_exp2_outro'];

/** Bosses and wardens a scene plays with. */
function bossesOf(id: string): string[] {
  const out = new Set<string>();
  const long = DB.cutscenes.all().find((c) => c.repeatWith === id)?.id;
  for (const e of DB.enemies.all()) {
    const phases = isBossDef(e) ? JSON.stringify(e.phases) : '';
    const death = isBossDef(e) ? e.deathCutscene : undefined;
    if (e.introCutscene === id || (death && (death === id || death === long)) || phases.includes(`"${id}"`)) out.add(e.id);
  }
  for (const r of DB.regions.all()) for (const x of r.expeditions) if (x.outroCutscene === id) out.add(x.finaleEnemy);
  return [...out];
}

/** Clip sets a model may wear: its own, or one per phase. */
function setsOf(model: string, weaponSet?: string): string[] {
  const r = getModelRecipe(model);
  if (!r) return [];
  const phases = r.anim?.phases;
  return (phases && phases.length > 0 ? phases : [weaponSet ?? r.anim?.set]).map((s) => clipSetFor(r.archetype, s ?? undefined));
}
const shows = (set: string, anim: AnimId): boolean => anim === 'idle' || getClipSrc(set, anim) !== getClipSrc(set, 'idle');

const steps: { scene: CutsceneDef; tag: string; anim: AnimId; who?: string }[] = [];
for (const scene of DB.cutscenes.all()) for (const c of stageCues(scene, (id) => DB.dialogs.find(id))) if (c) steps.push({ scene, ...c });

describe('acting in the cutscenes of the game', () => {
  it('there are staged steps in every region', () => {
    expect(steps.length).toBeGreaterThan(90);
    for (const p of ['fw', 'al', 'fk', 'vr', 'fi']) expect(steps.some((s) => s.scene.id.startsWith(`cs_${p}_`)), p).toBe(true);
  });

  it('every step names a known mark and pose', () => {
    for (const s of steps) {
      expect(MARKS, `${s.scene.id}: ${s.tag}`).toContain(s.tag);
      expect(ANIM_IDS, `${s.scene.id}: ${s.anim}`).toContain(s.anim);
    }
  });

  it('every boss step belongs to a boss or warden whose model shows the pose', () => {
    for (const s of steps) {
      if (s.tag !== 'boss') continue;
      const ids = bossesOf(s.scene.id);
      expect(ids.length, `${s.scene.id}: nobody plays 'boss'`).toBeGreaterThan(0);
      for (const id of ids) {
        const model = DB.enemies.get(id).model;
        expect(hasModelRecipe(model), model).toBe(true);
        for (const set of setsOf(model)) expect(shows(set, s.anim), `${s.scene.id}: ${id} has no '${s.anim}' (${set})`).toBe(true);
      }
    }
  });

  it('every npc step has a figure that shows the pose', () => {
    for (const s of steps) {
      if (s.tag !== 'npc') continue;
      const who = s.who ?? ROOM_NPC[s.scene.id];
      if (!who) {
        expect(NOBODY, `${s.scene.id}: nobody plays 'npc'`).toContain(s.scene.id);
        continue;
      }
      const model = DB.npcs.get(who).model;
      expect(hasModelRecipe(model), model).toBe(true);
      for (const set of setsOf(model)) expect(shows(set, s.anim), `${s.scene.id}: ${who} has no '${s.anim}' (${set})`).toBe(true);
    }
  });

  it('every hero of every class shows the poses of the heroes', () => {
    const poses = new Set(steps.filter((s) => s.tag === 'p1' || s.tag === 'p2').map((s) => s.anim));
    expect(poses.size).toBeGreaterThan(5);
    for (const c of DB.classes.all()) {
      const set = clipSetFor(getModelRecipe(c.model)!.archetype, getModel(c.model).clipSet);
      for (const anim of poses) expect(shows(set, anim), `${c.id} has no '${anim}'`).toBe(true);
      // bent over an object for as long as the button is held
      expect(getClipSrc(set, 'interact').loopFrom, `${c.id}: interact`).toBeGreaterThan(0);
    }
  });
});
