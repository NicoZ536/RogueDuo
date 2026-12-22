import { describe, expect, it } from 'vitest';
import '../../../../src/data/content';
import { DB, finalizeRegistry } from '../../../../src/data/registry';
import type { CutsceneDef } from '../../../../src/data/types';
import type { SceneStage, StageCue } from '../../../../src/render/api';
import { stageCues } from '../../../../src/ui/game/acting';
import { CutsceneController, SKIP_HOLD } from '../../../../src/ui/game/cutscene';

finalizeRegistry();

function play(def: CutsceneDef, withStage = true) {
  const log: string[] = [];
  const stage: SceneStage = {
    begin: (cues: readonly StageCue[], ambient) => void log.push(`begin ${cues.length}${ambient ? ' ambient' : ''}`),
    cue: (c) => void log.push(`${c.tag} ${c.anim}${c.who ? ' ' + c.who : ''}`),
    end: () => void log.push('end'),
    find: () => false,
  };
  const none = (): void => undefined;
  const ctl = new CutsceneController({
    find: () => def, findDialog: (id) => DB.dialogs.find(id), send: none, cameraMove: none, cameraRelease: none, cameraShake: none,
    tag: () => ({ x: 0, y: 0 }), music: none, sfx: none, voice: none, stopVoice: none, world: none, stage: withStage ? stage : undefined,
  });
  return { ctl, log };
}
const scene = (steps: CutsceneDef['steps']): CutsceneDef => ({ id: 'cs_test', name: 'Test', skippable: true, steps });
const KNEEL = scene([
  { t: 'anim', tag: 'boss', anim: 'downed' },
  { t: 'wait', dur: 1 },
  { t: 'anim', tag: 'boss', anim: 'death' },
  { t: 'wait', dur: 1 },
]);

describe("'anim' steps of a cutscene", () => {
  it('reach the stage in their order and time; the stage is cleared at the end', () => {
    const { ctl, log } = play(KNEEL);
    ctl.start('cs_test');
    expect(log).toEqual(['begin 2', 'boss downed']);
    for (let i = 0; i < 62; i++) ctl.update(1 / 60);
    expect(log.slice(2)).toEqual(['boss death']);
    for (let i = 0; i < 62; i++) ctl.update(1 / 60);
    expect(log.slice(3)).toEqual(['end']);
    ctl.dispose();
    expect(log.length).toBe(4);
  });

  it('skipping and leaving the screen clear it, too', () => {
    const a = play(KNEEL);
    a.ctl.start('cs_test');
    a.ctl.holdSkip(true);
    a.ctl.update(SKIP_HOLD + 0.01);
    expect(a.log.at(-1)).toBe('end');
    const b = play(KNEEL);
    b.ctl.start('cs_test');
    b.ctl.dispose();
    expect(b.log.at(-1)).toBe('end');
  });

  it('a scene without acting leaves the stage alone, a scene without a stage still plays', () => {
    const quiet = play(scene([{ t: 'wait', dur: 0.1 }]));
    quiet.ctl.start('cs_test');
    quiet.ctl.update(1);
    expect(quiet.log).toEqual([]);
    const bare = play(KNEEL, false);
    bare.ctl.start('cs_test');
    bare.ctl.update(1.1);
    bare.ctl.update(1.1);
    expect(bare.ctl.mode).toBe('waiting');
  });

  it('beside the fight the stage is told so', () => {
    const { ctl, log } = play(KNEEL);
    ctl.start('cs_test', true);
    expect(log[0]).toBe('begin 2 ambient');
  });

  it('the npc mark is played by the next NPC who speaks', () => {
    const cues = stageCues(DB.cutscenes.get('cs_vr_exp1_outro'), (id) => DB.dialogs.find(id));
    expect(cues.find((c) => c?.tag === 'npc')).toEqual({ tag: 'npc', anim: 'walk', who: 'npc_emmerich' });
    const liora = stageCues(DB.cutscenes.get('cs_boss_ylvara_death'), (id) => DB.dialogs.find(id));
    expect(liora.find((c) => c?.tag === 'npc')?.who).toBe('npc_liora');
  });
});

describe('points of a scene', () => {
  it('are offsets from the middle of the room, and the camera stays inside of it', () => {
    const moves: [number, number][] = [];
    const none = (): void => undefined;
    const def = scene([
      { t: 'camera', to: { x: -7, y: 1 }, dur: 0 },
      { t: 'camera', to: { x: 0, y: -34 }, dur: 0 },
      { t: 'camera', to: { tag: 'exit' }, dur: 0 },
      { t: 'wait', dur: 1 },
    ]);
    const ctl = new CutsceneController({
      find: () => def, findDialog: () => undefined, send: none, cameraMove: (x, y) => void moves.push([x, y]), cameraRelease: none, cameraShake: none,
      tag: (n) => (n === 'center' ? { x: 20, y: 14 } : { x: 20, y: 1 }), room: () => ({ w: 40, h: 28 }), music: none, sfx: none, voice: none, stopVoice: none, world: none,
    });
    ctl.start('cs_test');
    ctl.update(0.01);
    expect(moves).toEqual([[13, 15], [20, 5], [20, 1]]);
  });
});
