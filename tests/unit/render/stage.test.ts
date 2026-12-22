/** Acting in cutscenes: poses, ways, bodies that stay, stand-ins, and that nothing of it outlives the scene. */
import { beforeEach, describe, expect, it } from 'vitest';
import '../../../src/data/content';
import { DB, finalizeRegistry } from '../../../src/data/registry';
import { ANIM_IDS } from '../../../src/data/types';
import type { AnimId } from '../../../src/data/types';
import type { FrameView, ViewEntity } from '../../../src/render/api';
import { BOSS_STEP, HERO_STEP, Stage } from '../../../src/render/entities/stage';
import { EntFlag, EntKind, Tile } from '../../../src/sim/api';
import type { RoomLayout } from '../../../src/sim/api';

finalizeRegistry();

const A = (id: AnimId): number => ANIM_IDS.indexOf(id);
const DT = 1 / 60;

function ent(id: number, kind: number, x: number, y: number, over: Partial<ViewEntity> = {}): ViewEntity {
  return { id, kind, def: 0, x, y, z: 0, facing: 0, hp: 100, maxHp: 100, shield: 0, anim: 0, animSeq: 7, animDur: 0, flags: 0, status: 0, owner: 0, scale: 1, extra: 0, animTime: 0, vx: 0, vy: 0, isNew: false, ...over } as ViewEntity;
}
function layout(): RoomLayout {
  return { w: 30, h: 30, tiles: new Uint8Array(900), props: [], tags: { center: { x: 15, y: 15 }, npc: { x: 20, y: 11 }, exit: { x: 20, y: 5 }, boss: { x: 15, y: 10 } } } as unknown as RoomLayout;
}

let stage: Stage;
let room: RoomLayout;
let ents: ViewEntity[];
let bodies: Set<number>;
let gone: { id: number; body: boolean }[];
let p1: ViewEntity;
let p2: ViewEntity;
let boss: ViewEntity;

/** One layer update: what is drawn for every entity and stand-in. */
function frame(dt = DT): Map<number, ViewEntity> {
  const f = { count: ents.length, ents } as unknown as FrameView;
  stage.frameStart(f, dt);
  const out = new Map<number, ViewEntity>();
  for (const e of ents) {
    const v = stage.shown(e, dt);
    if (v) out.set(e.id, { ...v });
  }
  for (const p of stage.parts) if (p.standIn) out.set(p.id, { ...p.view });
  return out;
}
function frames(seconds: number): Map<number, ViewEntity> {
  let out = frame();
  for (let t = DT; t < seconds; t += DT) out = frame();
  return out;
}
const standIn = (tag: string): number => stage.parts.find((p) => p.tag === tag)!.id;

beforeEach(() => {
  bodies = new Set();
  gone = [];
  stage = new Stage({
    adopt: (old, id) => bodies.delete(old) && !!bodies.add(id),
    dismiss: (id, body) => void gone.push({ id, body }),
  });
  room = layout();
  stage.enter(room);
  p1 = ent(1, EntKind.Player, 14, 20, { extra: 0 });
  p2 = ent(2, EntKind.Player, 16, 20, { extra: 1 });
  boss = ent(3, EntKind.Enemy, 15, 12, { flags: EntFlag.Boss, def: 4 });
  ents = [p1, p2, boss];
  frame();
});

describe('poses', () => {
  it('puts the pose on the figure of the mark and nobody else, and drops it at the end', () => {
    stage.begin([{ tag: 'boss', anim: 'roar' }]);
    expect(frame().get(3)!.anim).toBe(0);
    stage.cue({ tag: 'boss', anim: 'roar' });
    let v = frames(0.5);
    expect(v.get(3)!.anim).toBe(A('roar'));
    expect(v.get(3)!.animSeq).not.toBe(boss.animSeq);
    expect(v.get(3)!.animTime).toBeGreaterThan(0.4);
    expect(v.get(1)).toMatchObject({ anim: 0, animSeq: 7 });
    expect(boss.anim, 'the entity itself is never written to').toBe(0);
    stage.end();
    v = frame();
    expect(v.get(3)).toMatchObject({ anim: 0, animSeq: 7, x: 15, y: 12 });
    expect(stage.active).toBe(false);
  });

  it('every cue restarts its clip, also the same pose again', () => {
    stage.begin([{ tag: 'boss', anim: 'roar' }]);
    stage.cue({ tag: 'boss', anim: 'roar' });
    const a = frame().get(3)!.animSeq;
    stage.cue({ tag: 'boss', anim: 'roar' });
    expect(frame().get(3)!.animSeq).not.toBe(a);
  });

  it('heroes are told apart by their index; a lone hero never plays the part of the other', () => {
    ents = [p1, boss];
    frame();
    stage.begin([{ tag: 'p2', anim: 'downed' }]);
    stage.cue({ tag: 'p2', anim: 'downed' });
    expect(frame().get(1)!.anim).toBe(0);
    expect(stage.active).toBe(false);
  });

  it('whoever gets up in a scene lies there from its start', () => {
    stage.begin([{ tag: 'p1', anim: 'revive' }]);
    expect(frame().get(1)!.anim).toBe(A('downed'));
    stage.cue({ tag: 'p1', anim: 'revive' });
    expect(frame().get(1)!.anim).toBe(A('revive'));
  });

  it('an errand ends by itself; a pose may turn to something', () => {
    stage.begin([]);
    stage.cue({ tag: 'p1', anim: 'interact', to: { tag: 'p2' } });
    const v = frame().get(1)!;
    expect(v.anim).toBe(A('interact'));
    expect(v.facing).toBeCloseTo(0);
    expect(frames(3).get(1)!.anim).toBe(0);
  });

  it('a downed hero stays down whatever the scene says', () => {
    p1.flags = EntFlag.Downed;
    p1.anim = A('downed');
    stage.begin([{ tag: 'p1', anim: 'channel' }]);
    stage.cue({ tag: 'p1', anim: 'channel' });
    expect(frame().get(1)!.anim).toBe(A('downed'));
  });

  it('beside a fight the simulation has the last word', () => {
    stage.begin([{ tag: 'boss', anim: 'special1' }], true);
    stage.cue({ tag: 'boss', anim: 'special1' });
    boss.vx = 2;
    expect(frame().get(3)).toMatchObject({ anim: A('special1'), vx: 2 });
    boss.anim = A('attack1');
    boss.animSeq++;
    expect(frame().get(3)!.anim).toBe(A('attack1'));
    expect(stage.active).toBe(false);
  });
});

describe('ways', () => {
  it('a boss takes one step towards the heroes and is back in its place after the scene', () => {
    stage.begin([{ tag: 'boss', anim: 'walk' }]);
    stage.cue({ tag: 'boss', anim: 'walk' });
    const mid = frames(0.3).get(3)!;
    expect(mid.anim).toBe(0);
    expect(Math.hypot(mid.vx, mid.vy), 'moves, so the walk cycle plays').toBeGreaterThan(1);
    const v = frames(2).get(3)!;
    expect(Math.hypot(v.x - 15, v.y - 12)).toBeCloseTo(BOSS_STEP, 1);
    expect(v.y).toBeGreaterThan(12);
    expect(Math.sin(v.facing)).toBeGreaterThan(0.9);
    expect(v.vx).toBe(0);
    stage.end();
    expect(frame().get(3)!.y, 'walks back instead of jumping').toBeGreaterThan(12.5);
    const home = frames(1).get(3)!;
    expect(home).toMatchObject({ x: 15, y: 12, facing: 0 });
    expect(stage.active).toBe(false);
  });

  it('heroes step up to the boss, cameras are told where they will stand', () => {
    stage.begin([{ tag: 'p1', anim: 'walk' }]);
    stage.cue({ tag: 'p1', anim: 'walk' });
    const at = { x: 0, y: 0 };
    expect(stage.find('p1', at)).toBe(true);
    const v = frames(3).get(1)!;
    expect(Math.hypot(v.x - 14, v.y - 20)).toBeCloseTo(HERO_STEP, 1);
    expect(v.y).toBeLessThan(20);
    expect(at.x).toBeCloseTo(v.x, 1);
    expect(at.y).toBeCloseTo(v.y, 1);
  });

  it('nobody walks through a wall', () => {
    for (let x = 0; x < 30; x++) room.tiles[19 * 30 + x] = Tile.Wall;
    stage.begin([]);
    stage.cue({ tag: 'p1', anim: 'walk', to: { x: -1, y: -10 } }); // offsets from the middle of the room
    expect(frames(3).get(1)!.y).toBeGreaterThanOrEqual(20);
  });
});

describe('the fallen boss', () => {
  const die = (): void => {
    boss.flags |= EntFlag.Dead;
    boss.anim = A('death');
    boss.hp = 0;
    bodies.add(3);
  };

  it('stays on the stage after its entity is gone, kneels, dies again and is released at the end', () => {
    die();
    frame();
    stage.begin([{ tag: 'boss', anim: 'downed' }, { tag: 'boss', anim: 'death' }]);
    const id = standIn('boss');
    expect(bodies.has(id), 'the body itself is taken over').toBe(true);
    let v = frame();
    expect(v.has(3), 'not drawn twice').toBe(false);
    expect(v.get(id)!.flags & EntFlag.Dead).toBeTruthy();
    ents = [p1, p2];
    stage.cue({ tag: 'boss', anim: 'downed' });
    v = frames(5);
    expect(v.get(id)).toMatchObject({ anim: A('downed'), def: 4, x: 15, y: 12 });
    expect(v.get(id)!.flags & EntFlag.Dead).toBe(0);
    stage.cue({ tag: 'boss', anim: 'death' });
    expect(frame().get(id)!.flags & EntFlag.Dead).toBeTruthy();
    stage.end();
    expect(gone).toEqual([{ id, body: true }]);
    expect(frame().has(id)).toBe(false);
  });

  it('is taken over in mid-scene when the picture still showed it alive', () => {
    stage.begin([{ tag: 'boss', anim: 'downed' }]);
    stage.cue({ tag: 'boss', anim: 'downed' });
    expect(frame().get(3)!.anim).toBe(A('downed'));
    die();
    const v = frame();
    expect(v.has(3)).toBe(false);
    expect(v.get(standIn('boss'))!.anim).toBe(A('downed'));
  });

  it('is put back where it fell when its body dissolved long ago (outro)', () => {
    boss.x = 9;
    frame();
    die();
    frame();
    bodies.clear();
    ents = [p1, p2];
    frames(3);
    stage.begin([{ tag: 'boss', anim: 'death' }]);
    const v = frame().get(standIn('boss'))!;
    expect(v).toMatchObject({ x: 9, y: 12, anim: A('stunned') });
    expect(v.flags & EntFlag.Dead).toBe(0);
    const at = { x: 0, y: 0 };
    expect(stage.find('boss', at)).toBe(true);
    expect(at).toEqual({ x: 9, y: 12 });
  });

  it('is forgotten with its room', () => {
    die();
    frame();
    stage.clear();
    ents = [p1];
    frame();
    stage.begin([{ tag: 'boss', anim: 'death' }]);
    stage.cue({ tag: 'boss', anim: 'death' });
    expect(frame().size).toBe(1);
  });
});

describe('the npc mark', () => {
  it('a stand-in enters from the exit, walks to its mark and leaves with the scene', () => {
    const who = DB.npcs.all()[0]!.id;
    stage.begin([]);
    stage.cue({ tag: 'npc', anim: 'walk', who });
    const id = standIn('npc');
    const start = frame().get(id)!;
    expect(start.kind).toBe(EntKind.Npc);
    expect(DB.npcs.byIndex(start.def)!.id).toBe(who);
    expect(start.y).toBeLessThan(8);
    const v = frames(4).get(id)!;
    expect(v.x).toBeCloseTo(20, 1);
    expect(v.y).toBeCloseTo(11, 1);
    stage.end();
    expect(gone).toEqual([{ id, body: false }]);
  });

  it('is played by whoever really stands there', () => {
    ents = [p1, ent(9, EntKind.Npc, 21, 12)];
    frame();
    stage.begin([]);
    stage.cue({ tag: 'npc', anim: 'interact', who: DB.npcs.all()[0]!.id });
    const v = frame();
    expect(v.get(9)!.anim).toBe(A('interact'));
    expect(v.size).toBe(2);
  });

  it.each([['without that mark', undefined], ['where it is by the entrance', { x: 20, y: 27 }]])('in a room %s they stop inside the exit, where the camera looks', (_, npc) => {
    if (npc) room.tags.npc = npc;
    else delete (room.tags as Record<string, unknown>).npc;
    stage.begin([]);
    stage.cue({ tag: 'npc', anim: 'walk', who: DB.npcs.all()[0]!.id });
    const v = frames(4).get(standIn('npc'))!;
    expect(Math.hypot(v.x - 20, v.y - 5)).toBeCloseTo(2.5, 1);
    expect(v.y).toBeGreaterThan(5);
  });

  it('a room built after the scene began still gets its cast', () => {
    const s = stage;
    s.clear();
    s.begin([{ tag: 'p1', anim: 'revive' }]);
    expect(frame().get(1)!.anim).toBe(A('downed'));
  });
});
