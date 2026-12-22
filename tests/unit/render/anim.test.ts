import { describe, expect, it } from 'vitest';
import { ANIM_IDS } from '../../../src/data/types';
import type { AnimId } from '../../../src/data/types';
import { ARCHETYPES, REGION_PALETTES, buildRig, buildTemplate, fallbackRecipe, getModel, listModelIds } from '../../../src/render/models';
import type { Palette } from '../../../src/render/models';
import { Animator, AnimMode, compileClip, createAnimInput, getClipSrc, getCompiledClip, hasOwnClip, mirrorClip, osc, sampleClip } from '../../../src/render/anim';
import type { ClipSrc } from '../../../src/render/anim';
import { bodyMode } from '../../../src/render/entities/actors';
import { EntFlag } from '../../../src/sim/api';
import { POSE_STRIDE, WORLD_STRIDE, computeWorld, resetPose, writeBoneMatrices } from '../../../src/render/models/rig';

const NEUTRAL = REGION_PALETTES.neutral as Palette;
const CORE: AnimId[] = ['idle', 'walk', 'attack1', 'cast1', 'hit', 'stunned', 'death', 'spawn'];

describe('clip sets', () => {
  it('resolve every AnimId for every archetype to a clip with tracks on that rig', () => {
    for (const a of ARCHETYPES) {
      const rig = buildRig(a);
      for (let i = 0; i < ANIM_IDS.length; i++) {
        const src = getClipSrc(a, ANIM_IDS[i] as AnimId);
        expect(src.dur, `${a}/${ANIM_IDS[i]}`).toBeGreaterThan(0);
        const clip = getCompiledClip(a, i, rig);
        expect(clip.tracks.length, `${a}/${ANIM_IDS[i]} has no tracks for this rig`).toBeGreaterThan(0);
        for (const t of clip.tracks) {
          expect(t.bone).toBeLessThan(rig.baseCount);
          for (let k = 1; k < t.count; k++) expect(t.times[k]!).toBeGreaterThanOrEqual(t.times[k - 1]!);
          for (const v of t.values) expect(Number.isFinite(v)).toBe(true);
        }
        if (clip.impact > 0) expect(clip.impact).toBeLessThanOrEqual(clip.dur + 1e-6);
      }
    }
  });

  it('author the core animations per archetype instead of borrowing generic fallbacks', () => {
    for (const a of ARCHETYPES) for (const anim of CORE) expect(hasOwnClip(a, anim), `${a}/${anim}`).toBe(true);
    // complete hand-authored sets
    for (const a of ['humanoid', 'quadruped'] as const) {
      for (const anim of ['run', 'attack2', 'attack_heavy', 'dash', 'leap', 'roar', 'block', 'burrow', 'spin'] as AnimId[]) expect(hasOwnClip(a, anim), `${a}/${anim}`).toBe(true);
    }
  });

  it('loops are seamless and locomotion clips declare a stride', () => {
    for (const a of ARCHETYPES) {
      const rig = buildRig(a);
      for (const anim of ['idle', 'walk', 'run'] as AnimId[]) {
        const clip = getCompiledClip(a, ANIM_IDS.indexOf(anim), rig);
        expect(clip.loop, `${a}/${anim}`).toBe(true);
        if (anim !== 'idle') expect(clip.stride, `${a}/${anim} stride`).toBeGreaterThan(0);
        const p0 = new Float32Array(rig.count * POSE_STRIDE);
        const p1 = new Float32Array(rig.count * POSE_STRIDE);
        resetPose(p0, rig.count);
        resetPose(p1, rig.count);
        sampleClip(clip, 0, p0, 1);
        sampleClip(clip, clip.dur - 1e-5, p1, 1);
        for (let i = 0; i < p0.length; i++) expect(Math.abs(p0[i]! - p1[i]!), `${a}/${anim} pops at the loop point (channel ${i})`).toBeLessThan(0.02);
      }
    }
  });
});

describe('clip sampler', () => {
  const rig = buildRig('humanoid');
  const src: ClipSrc = { dur: 1, tracks: { chest: [[0, 0, 0, 0, 'lin'], [1, 0, 90, 0, 'lin']], 'hips.p': [[0, 0, 0, 0, 'lin'], [1, 0, 1, 0, 'lin']], 'root.s': [[0, 1, 1, 1], [1, 2, 2, 2, 'lin']], no_such_bone: [[0, 1, 2, 3]] } };
  const clip = compileClip(src, rig.index, rig.baseCount);

  it('interpolates rotation, position and scale and skips unknown bones', () => {
    expect(clip.tracks.length).toBe(3);
    const pose = new Float32Array(rig.count * POSE_STRIDE);
    resetPose(pose, rig.count);
    sampleClip(clip, 0.5, pose, 1);
    const chest = rig.index.get('chest')! * POSE_STRIDE;
    // 45° about Y
    expect(pose[chest + 1]).toBeCloseTo(Math.sin(Math.PI / 8), 3);
    expect(pose[chest + 3]).toBeCloseTo(Math.cos(Math.PI / 8), 3);
    const hips = rig.index.get('hips')! * POSE_STRIDE;
    expect(pose[hips + 5]).toBeCloseTo(0.5, 5);
    expect(pose[7]).toBeCloseTo(1.5, 5);
    // clamped outside the clip
    sampleClip(clip, 5, pose, 1);
    expect(pose[hips + 5]).toBeCloseTo(1, 5);
    sampleClip(clip, -3, pose, 1);
    expect(pose[hips + 5]).toBeCloseTo(0, 5);
  });

  it('is deterministic and blends by weight', () => {
    const a = new Float32Array(rig.count * POSE_STRIDE);
    const b = new Float32Array(rig.count * POSE_STRIDE);
    resetPose(a, rig.count);
    resetPose(b, rig.count);
    for (const t of [0.13, 0.5, 0.77, 0.13]) {
      sampleClip(clip, t, a, 1);
      sampleClip(clip, t, b, 1);
      expect(Array.from(a)).toEqual(Array.from(b));
    }
    resetPose(a, rig.count);
    sampleClip(clip, 1, a, 0.5);
    const hips = rig.index.get('hips')! * POSE_STRIDE;
    expect(a[hips + 5]).toBeCloseTo(0.5, 5);
    const chest = rig.index.get('chest')! * POSE_STRIDE;
    const len = Math.hypot(a[chest]!, a[chest + 1]!, a[chest + 2]!, a[chest + 3]!);
    expect(len).toBeCloseTo(1, 5);
    resetPose(b, rig.count);
    sampleClip(clip, 1, b, 0);
    expect(b[hips + 5]).toBe(0);
  });

  it('mirrors clips and generates smooth oscillations', () => {
    const m = mirrorClip({ dur: 1, tracks: { upperarm_L: [[0, 10, 20, 30]], 'hand_R.p': [[0, 1, 2, 3]], chest: [[0, 1, 2, 3]] } });
    expect(m.tracks.upperarm_R).toEqual([[0, 10, -20, -30, undefined]]);
    expect(m.tracks['hand_L.p']).toEqual([[0, -1, 2, 3, undefined]]);
    expect(m.tracks.chest).toEqual([[0, 1, -2, -3, undefined]]);
    const keys = osc(2, [1, 0, 0], [3, 0, 0], 0, 8);
    expect(keys.length).toBe(9);
    expect(keys[0]![1]).toBeCloseTo(4);
    expect(keys[4]![1]).toBeCloseTo(-2);
    expect(keys[8]![0]).toBeCloseTo(2);
    expect(keys[8]![1]).toBeCloseTo(keys[0]![1]);
  });
});

describe('animator', () => {
  it('warps action time so the impact marker lands on animDur', () => {
    const tpl = getModel('vernichter');
    const clip = getCompiledClip('humanoid', ANIM_IDS.indexOf('attack1'), tpl.rig);
    for (const windup of [0.1, 0.24, 0.6, 1.5]) {
      expect(Animator.warp(clip, windup, windup, 1)).toBeCloseTo(clip.impact, 6);
      expect(Animator.warp(clip, windup / 2, windup, 1)).toBeCloseTo(clip.impact / 2, 6);
      // after the impact the clip runs at its natural rate
      expect(Animator.warp(clip, windup + 0.1, windup, 1)).toBeCloseTo(clip.impact + 0.1, 6);
    }
    expect(Animator.warp(clip, 0.2, 0, 1)).toBeCloseTo(0.2, 6);
  });

  it('produces identical, finite bone matrices for identical inputs (every model, every animation)', () => {
    const ids = [...listModelIds()];
    const templates = ids.map((id) => getModel(id));
    for (const a of ARCHETYPES) templates.push(buildTemplate('anim_fallback_' + a, fallbackRecipe(a, NEUTRAL)));
    for (const tpl of templates) {
      const a = new Animator(tpl);
      const b = new Animator(tpl);
      a.reset(5);
      b.reset(5);
      const ma = new Float32Array(tpl.rig.count * 16);
      const mb = new Float32Array(tpl.rig.count * 16);
      const input = createAnimInput();
      let seq = 0;
      for (let anim = 0; anim < ANIM_IDS.length; anim++) {
        input.anim = anim;
        input.animSeq = ++seq;
        input.animDur = anim % 3 === 0 ? 0.3 : 0;
        for (let f = 0; f < 14; f++) {
          input.animTime = f * 0.05;
          input.forward = anim === 1 ? 1.5 : anim === 2 ? 5 : f % 5;
          input.side = (f % 3) - 1;
          input.turnRate = (f % 4) - 1.5;
          a.update(0.05, input, ma);
          b.update(0.05, input, mb);
        }
        for (let i = 0; i < ma.length; i++) {
          if (!Number.isFinite(ma[i] as number)) throw new Error(`${tpl.key}/${ANIM_IDS[anim]}: non-finite bone matrix`);
          if (ma[i] !== mb[i]) throw new Error(`${tpl.key}/${ANIM_IDS[anim]}: animators diverged`);
          if (Math.abs(ma[i] as number) > 60) throw new Error(`${tpl.key}/${ANIM_IDS[anim]}: bone matrix exploded (${ma[i]})`);
        }
      }
      // death, downed and frozen states
      input.mode = AnimMode.Dead;
      for (let f = 0; f < 40; f++) a.update(0.05, input, ma);
      expect(a.deadTime).toBeGreaterThan(1.5);
      input.mode = AnimMode.Downed;
      a.update(0.05, input, ma);
      input.mode = AnimMode.Normal;
      input.frozen = true;
      a.update(0.05, input, ma);
      a.flinch(1, -1, 1.5);
      a.playLocal(ANIM_IDS.indexOf('spawn'));
      input.frozen = false;
      for (let f = 0; f < 20; f++) a.update(0.05, input, ma);
      for (let i = 0; i < ma.length; i++) expect(Number.isFinite(ma[i] as number)).toBe(true);
    }
  }, 120_000); // grows with every region; slow on a busy machine

  it('evaluates the bind pose to identity skin matrices and parents transforms correctly', () => {
    for (const arch of ARCHETYPES) {
      const rig = buildRig(arch, undefined, [{ name: 'cape', bone: 'root', pos: [0, 1, -0.2], dir: [0, -1, 0], segments: 2, segLen: 0.3 }]);
      const pose = new Float32Array(rig.count * POSE_STRIDE);
      const world = new Float32Array(rig.count * WORLD_STRIDE);
      const out = new Float32Array(rig.count * 16);
      resetPose(pose, rig.count);
      computeWorld(rig, pose, world);
      writeBoneMatrices(rig, world, out);
      const identity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
      for (let i = 0; i < rig.count; i++) for (let k = 0; k < 16; k++) expect(out[i * 16 + k]!).toBeCloseTo(identity[k]!, 5);
      // lifting the root by 1 m lifts every bone by 1 m
      pose[5] = 1;
      computeWorld(rig, pose, world);
      writeBoneMatrices(rig, world, out);
      for (let i = 0; i < rig.count; i++) expect(out[i * 16 + 13]!).toBeCloseTo(1, 5);
    }
    // a 90° yaw of the root swings a bone on +X towards −Z around the origin
    const rig = buildRig('humanoid');
    const pose = new Float32Array(rig.count * POSE_STRIDE);
    const world = new Float32Array(rig.count * WORLD_STRIDE);
    resetPose(pose, rig.count);
    pose[1] = Math.sin(Math.PI / 4);
    pose[3] = Math.cos(Math.PI / 4);
    computeWorld(rig, pose, world);
    const hand = rig.index.get('hand_L')!;
    const rest = [rig.restWorld[hand * 3]!, rig.restWorld[hand * 3 + 1]!, rig.restWorld[hand * 3 + 2]!];
    expect(world[hand * WORLD_STRIDE + 9]!).toBeCloseTo(rest[2]!, 5);
    expect(world[hand * WORLD_STRIDE + 10]!).toBeCloseTo(rest[1]!, 5);
    expect(world[hand * WORLD_STRIDE + 11]!).toBeCloseTo(-rest[0]!, 5);
  });
});

describe('the last pose of a run', () => {
  it('a fallen hero lies until the run has failed, then the defeat clip plays and holds', () => {
    const id = (a: AnimId): number => ANIM_IDS.indexOf(a);
    const bledOut = EntFlag.Downed | EntFlag.Dead;
    expect(bodyMode(EntFlag.Downed, id('idle'), true)).toBe(AnimMode.Downed);
    expect(bodyMode(bledOut, id('downed'), true)).toBe(AnimMode.Dead);
    // alone the hero is dead the moment the run fails: that must not hide the pose
    for (const flags of [0, EntFlag.Downed, bledOut]) expect(bodyMode(flags, id('defeat'), true)).toBe(AnimMode.Normal);
    expect(bodyMode(EntFlag.Dead, id('defeat'), false)).toBe(AnimMode.Dead); // a boss in a death scene stays dead
    expect(bodyMode(0, id('victory'), true)).toBe(AnimMode.Normal);
    expect(getClipSrc('humanoid', 'defeat').hold).toBe(true);
  });
});
