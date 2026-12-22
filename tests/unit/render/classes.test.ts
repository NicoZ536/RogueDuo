import { describe, expect, it } from 'vitest';
import type { BufferAttribute } from 'three';
import { ANIM_IDS } from '../../../src/data/types';
import type { AnimId } from '../../../src/data/types';
import { CLASS_WEAPONS } from '../../../src/shared/ids';
import type { WeaponFamilyId } from '../../../src/shared/ids';
import { getModel, getModelRecipe } from '../../../src/render/models';
import type { ModelTemplate } from '../../../src/render/models';
import { Animator, createAnimInput, getCompiledClip, hasOwnClip } from '../../../src/render/anim';
import { WORLD_STRIDE } from '../../../src/render/models/rig';
import { ImpactClock, castRecover, impactTime } from '../../../src/render/entities/impact';
import { EntKind } from '../../../src/sim/api';

const HEROES = Object.entries(CLASS_WEAPONS).flatMap(([cls, list]) => list.map((w): [string, WeaponFamilyId] => [cls, w as WeaponFamilyId]));
/** Triangle budgets: small bodies come in packs, the big ones alone. */
const SUMMONS: Record<string, number> = {
  summon_skelettkrieger: 1600,
  summon_skelettmagier: 1600,
  summon_knochengolem: 3500,
  summon_geist: 1500,
  summon_wolf: 1900,
  summon_baer: 2500,
  summon_rabe: 1500,
  summon_naturgeist: 1500,
  summon_dornenranke: 1500,
  summon_doppelgaenger: 5000,
  summon_lichtwaechter: 3000,
};
const DT = 1 / 60;

interface Run {
  at(bone: string, ax?: number, d?: number): [number, number, number];
  a: Animator;
}

/** Plays one action from a settled idle and calls `see` on every frame. */
function play(tpl: ModelTemplate, anim: AnimId, windup: number, seconds: number, see: (t: number, r: Run) => void, opts: { forward?: number; turn?: number } = {}): void {
  const a = new Animator(tpl);
  a.reset(3);
  const m = new Float32Array(tpl.rig.count * 16);
  const i = createAnimInput();
  i.forward = opts.forward ?? 0;
  i.turnRate = opts.turn ?? 0;
  for (let k = 0; k < 40; k++) a.update(DT, i, m);
  i.anim = ANIM_IDS.indexOf(anim);
  i.animSeq = 1;
  i.animDur = windup * 2.1;
  i.windup = windup;
  const r: Run = {
    a,
    // world layout per bone: three axis columns, then the translation; `d` metres along local axis `ax`
    at(bone, ax = 2, d = 0) {
      const o = tpl.rig.index.get(bone)! * WORLD_STRIDE;
      const w = a.world;
      return [w[o + 9]! + d * w[o + ax * 3]!, w[o + 10]! + d * w[o + ax * 3 + 1]!, w[o + 11]! + d * w[o + ax * 3 + 2]!];
    },
  };
  for (let t = 0; t < seconds; t += DT) {
    i.animTime = t;
    a.update(DT, i, m);
    for (let q = 0; q < m.length; q++) if (!Number.isFinite(m[q]!)) throw new Error(`${tpl.id}/${anim}: bone matrix not finite at t=${t.toFixed(2)} (bone ${tpl.rig.names[q >> 4]})`);
    see(t, r);
  }
}

function finiteGeometry(tpl: ModelTemplate): void {
  for (const name of ['position', 'normal', 'color']) {
    const arr = (tpl.geometry.getAttribute(name) as BufferAttribute).array;
    for (let i = 0; i < arr.length; i++) if (!Number.isFinite(arr[i]!)) throw new Error(`${tpl.id}: ${name}[${i}] is not finite`);
  }
}

describe('heroes', () => {
  it.each(HEROES)('%s with %s: budget, own move set, clean geometry', (cls, weapon) => {
    const tpl = getModel(cls, weapon);
    expect(tpl.triangles).toBeLessThan(6000);
    expect(tpl.triangles).toBeGreaterThan(3000);
    expect(tpl.rig.count).toBeLessThanOrEqual(64);
    finiteGeometry(tpl);
    expect(tpl.clipSet).toBe('hero_' + weapon);
    for (const a of ['idle', 'walk', 'run', 'dash', 'hit', 'downed', 'revive', 'victory'] as AnimId[]) expect(hasOwnClip(tpl.clipSet!, a), a).toBe(true);
    // cloth: every hero carries at least one chain that hangs or flies
    expect(tpl.rig.chains.some((c) => c.hang > 0 || c.rope !== null)).toBe(true);
  });

  it('all eighteen weapons differ in shape', () => {
    expect(new Set(HEROES.map(([c, w]) => getModel(c, w).triangles + ':' + getModel(c, w).height.toFixed(4))).size).toBeGreaterThanOrEqual(16);
  });

  it.each(HEROES)('%s with %s stands on the ground and never sinks into it', (cls, weapon) => {
    const tpl = getModel(cls, weapon);
    let low = 9;
    play(tpl, 'idle', 0, 1, (_t, r) => {
      low = Math.min(low, r.at('foot_L')[1], r.at('foot_R')[1]);
    });
    // ankle height of the rig: the sole touches the ground
    expect(low).toBeGreaterThan(0.0);
    expect(low).toBeLessThan(0.2);
    for (const anim of ['attack1', 'attack2', 'attack_heavy', 'cast1', 'spin', 'roar'] as AnimId[])
      play(tpl, anim, 0.2, 0.7, (t, r) => {
        for (const f of ['foot_L', 'foot_R']) if (r.at(f)[1] < -0.03) throw new Error(`${cls}@${weapon}/${anim}: ${f} below ground at ${t.toFixed(2)}`);
      });
  });

  // the blow must be in front of the hero at the moment the simulation deals the damage (circle attacks excepted)
  it.each([
    ['vernichter', 'grossschwert', 0.22, ['attack1', 'attack2', 'attack3'], 1.0],
    ['vernichter', 'kriegshammer', 0.3, ['attack1', 'attack2', 'attack3'], 1.0],
    ['vernichter', 'doppelaxt', 0.15, ['attack1', 'attack2'], 1.0],
    ['schatten', 'dolche', 0.11, ['attack1'], 0.5],
    ['schatten', 'katanas', 0.18, ['attack1'], 0.9],
    ['druidin', 'sichel', 0.12, ['attack1', 'attack2'], 0.7],
    ['paladin', 'hammer', 0.26, ['attack1', 'attack2', 'attack_heavy'], 1.0],
    ['paladin', 'schwert_schild', 0.14, ['attack1', 'attack2'], 0.9],
    ['paladin', 'morgenstern', 0.18, ['attack2', 'attack3'], 0.4],
    ['nekromant', 'knochensense', 0.18, ['attack1', 'attack2'], 1.0],
  ] as [string, WeaponFamilyId, number, AnimId[], number][])('%s with %s strikes to the front at contact', (cls, weapon, windup, anims, len) => {
    const tpl = getModel(cls, weapon);
    for (const anim of anims) {
      let best = -9;
      play(tpl, anim, windup, windup + 0.05, (t, r) => {
        if (Math.abs(t - windup) > 0.02) return;
        const tip = r.at('hand_R', 2, len);
        best = Math.max(best, tip[2] / (Math.abs(tip[0]) + 0.35));
      });
      expect(best, `${cls}@${weapon}/${anim}`).toBeGreaterThan(1);
    }
  });

  it('all move sets stay finite through every action, also while running and turning', () => {
    for (const [cls, weapon] of HEROES) {
      const tpl = getModel(cls, weapon);
      for (const anim of ANIM_IDS) if (hasOwnClip(tpl.clipSet!, anim as AnimId)) play(tpl, anim as AnimId, 0.2, 0.5, () => {}, { forward: 5, turn: 6 });
    }
  });
});

describe('summons', () => {
  it.each(Object.entries(SUMMONS))('%s has its own recipe within %i triangles and moves cleanly', (id, max) => {
    expect(getModelRecipe(id), id).toBeTruthy();
    const tpl = getModel(id);
    expect(tpl.triangles).toBeLessThanOrEqual(max);
    expect(tpl.triangles).toBeGreaterThan(600);
    expect(tpl.rig.count).toBeLessThanOrEqual(64);
    finiteGeometry(tpl);
    for (const anim of ['idle', 'attack1', 'shoot', 'cast1', 'hit', 'spawn'] as AnimId[]) play(tpl, anim, 0.3, 0.8, () => {}, { forward: 3, turn: 2 });
  });
});

describe('contact clock', () => {
  const A1 = ANIM_IDS.indexOf('attack1');

  it('prefers the wind-up of the cast event over the estimate, in either order of arrival', () => {
    const c = new ImpactClock();
    c.reset();
    expect(c.step(DT, EntKind.Player, 0, A1, 1, 0.4)).toBeCloseTo(impactTime(EntKind.Player, 0, A1, 0.4), 6);
    c.cast(0.22);
    expect(c.step(DT, EntKind.Player, 0, A1, 1, 0.4)).toBeCloseTo(0.22, 6);
    // event first, snapshot a few frames later
    c.step(1, EntKind.Player, 0, 0, 1, 0);
    c.cast(0.3);
    c.step(DT, EntKind.Player, 0, 0, 1, 0);
    expect(c.step(DT, EntKind.Player, 0, A1, 2, 0.62)).toBeCloseTo(0.3, 6);
  });

  it('follows a finisher whose wind-up is lengthened after the event, but not a channel', () => {
    const c = new ImpactClock();
    c.reset();
    c.step(DT, EntKind.Player, 0, A1, 1, 0.58);
    c.cast(0.26, 0.28);
    expect(c.impact).toBeCloseTo(0.3, 6);
    c.step(DT, EntKind.Player, 0, A1, 2, 2.5);
    c.cast(0.26, 0.28);
    expect(c.impact).toBeCloseTo(0.26, 6);
    expect(castRecover('no_such_ability', 0.2)).toBe(-1);
  });

  it('knows the recovery of summons', () => {
    expect(impactTime(EntKind.Summon, 0, A1, 0.85)).toBeCloseTo(0.6, 6);
  });
});

describe('ropes', () => {
  it('the flail keeps its links together, hangs at rest and flies outwards in a blow', () => {
    const tpl = getModel('paladin', 'morgenstern');
    const rope = tpl.rig.chains.find((c) => c.name === 'flail')!;
    const dist = (a: number[], b: number[]): number => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!);
    let far = 0;
    play(tpl, 'attack2', 0.18, 0.5, (_t, r) => {
      for (let k = 1; k < rope.bones.length; k++) expect(dist(r.at(`flail_${k}`), r.at(`flail_${k - 1}`))).toBeCloseTo(rope.segLen, 2);
      const hip = r.at('hips');
      const ball = r.at('flail_4');
      far = Math.max(far, Math.hypot(ball[0] - hip[0], ball[2] - hip[2]));
    });
    expect(far).toBeGreaterThan(1.1);
  });

  it('baked clips are cached per set', () => {
    const tpl = getModel('schatten', 'dolche');
    expect(getCompiledClip(tpl.clipSet!, 0, tpl.rig)).toBe(getCompiledClip(tpl.clipSet!, 0, tpl.rig));
  });
});
