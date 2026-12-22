/** Effect layer: vocabulary of ids, looks of projectiles and zones, hard budgets, and that every recipe runs. */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { FrameView, ViewEntity } from '../../../src/render/api';
import { DecalBatch, GlowBatch, ShapeBatch } from '../../../src/render/entities/batches';
import { drawPickup } from '../../../src/render/entities/defaults';
import type { VisualContext } from '../../../src/render/entities/registries';
import { Cell } from '../../../src/render/fx/cells';
import { playFx } from '../../../src/render/fx/effects';
import { FxKit, MAX_CARDS, MAX_PARTICLES, MAX_RIBBON_VERTS } from '../../../src/render/fx/kit';
import { ShotVisual, shotLook } from '../../../src/render/fx/projectiles';
import { resolveFx } from '../../../src/render/fx/resolve';
import { Telegraphs } from '../../../src/render/fx/telegraphs';
import { ZoneVisual, zoneLook } from '../../../src/render/fx/zones';
import { ELEMENTS, PROJECTILE_ARCHETYPES, VFX_ARCHETYPES, ZONE_ARCHETYPES, parseProjectileId, parseZoneId } from '../../../src/render/visualIds';
import { EntFlag } from '../../../src/sim/api';

const DT = 1 / 60;

function context(): VisualContext {
  const m = { elements: new Float32Array([1, 0, 0, 0, 0, 0.57, -0.82, 0, 0, 0.82, 0.57, 0, 0, 0, 0, 1]) };
  const ctx = {
    time: 1,
    dt: DT,
    decals: new DecalBatch(256, true, 2),
    shadows: new DecalBatch(192, false, 1),
    glows: new GlowBatch(64, 6),
    shapes: new ShapeBatch(64, 5),
    lights: { acquireLight: () => null, releaseLight() {}, addTransient() {} },
    camera: { camera: { matrixWorld: m } },
    quality: { preset: 'high', particles: 1 },
    reducedEffects: false,
    root: null,
  } as unknown as VisualContext;
  ctx.fx = new FxKit(ctx);
  return ctx;
}
const ent = (o: Partial<ViewEntity>): ViewEntity => ({ id: 11, kind: 3, def: 0, x: 5, y: 5, z: 0, vx: 0, vy: 0, facing: 0, scale: 1, extra: 200, flags: 0, status: 0, hp: 1, maxHp: 1, shield: 0, ...o }) as unknown as ViewEntity;

function frame(ctx: VisualContext): void {
  ctx.time += DT;
  ctx.decals.begin(ctx.time);
  ctx.shadows.begin(ctx.time);
}
function flush(ctx: VisualContext): void {
  ctx.fx!.update(DT);
  ctx.fx!.commit(ctx.time);
}

/** All effect ids written in content and scripts. */
function contentIds(): Set<string> {
  const ids = new Set<string>();
  const walk = (d: string): void => {
    for (const f of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, f.name);
      if (f.isDirectory()) walk(p);
      else if (p.endsWith('.ts')) {
        const s = readFileSync(p, 'utf8');
        for (const re of [/\b(?:fx|vfx|[a-z]+Vfx|[a-z]+Fx)\s*:\s*'([a-z0-9_]+)'/g, /\bvfx\(\s*(?:[a-z.]+,\s*)?'([a-z0-9_]+)'/gi]) for (const m of s.matchAll(re)) ids.add(m[1] as string);
      }
    }
  };
  walk('src/sim');
  walk('src/data');
  return ids;
}

describe('effect vocabulary', () => {
  it('knows a word of every effect id in content and scripts', () => {
    const ids = [...contentIds()];
    expect(ids.length).toBeGreaterThan(300);
    expect(ids.filter((id) => !resolveFx(id).known)).toEqual([]);
  });
  it('finds recipe and element of free names', () => {
    expect(resolveFx('explosion_fire')).toMatchObject({ recipe: 'explosion', element: 'fire' });
    expect(resolveFx('ab_gravity_well').recipe).toBe('implode');
    expect(resolveFx('fk_ice_prison')).toMatchObject({ element: 'frost' });
  });
  it('falls back to a neutral burst instead of throwing', () => {
    expect(resolveFx('')).toMatchObject({ recipe: 'burst', known: false });
    expect(resolveFx('zzz_qqq').known).toBe(false);
  });
});

describe('looks', () => {
  it('projectile variants change what flies', () => {
    expect(shotLook(parseProjectileId('spear_physical_harpoon')).cell).toBe(Cell.Harpoon);
    expect(shotLook(parseProjectileId('blade_physical_cog')).cell).toBe(Cell.Cog);
    expect(shotLook(parseProjectileId('lob_sand_urn')).cell).toBe(Cell.Urn);
    expect(shotLook(parseProjectileId('spear_holy_big')).len).toBeGreaterThan(shotLook(parseProjectileId('spear_holy')).len);
  });
  it('zones get sign and matter from archetype, element and variant', () => {
    expect(zoneLook(parseZoneId('field_fire'))).toMatchObject({ sign: 'pool', body: 'stand', cell: Cell.Flame });
    expect(zoneLook(parseZoneId('pool_water_whirl')).sign).toBe('vortex');
    expect(zoneLook(parseZoneId('zone_void_rift')).sign).toBe('vortex');
    expect(zoneLook(parseZoneId('circle_nature_thorns')).cell).toBe(Cell.Thorn);
    expect(zoneLook(parseZoneId('cloud_nature_beetles')).cell).toBe(Cell.Beetle);
  });
});

describe('budgets', () => {
  it('every recipe runs for every element and the pools never exceed their caps', () => {
    const ctx = context();
    const k = ctx.fx!;
    for (const a of VFX_ARCHETYPES) for (const el of ELEMENTS) {
      frame(ctx);
      playFx(k, { t: 'vfx', fx: `${a}_${el}`, x: 5, y: 5, x2: 9, y2: 6, dir: 0.4, scale: 3 });
      flush(ctx);
      expect(k.particles.used).toBeLessThanOrEqual(MAX_PARTICLES);
      expect(k.cards.used).toBeLessThanOrEqual(MAX_CARDS);
      expect(k.ribbons.used).toBeLessThanOrEqual(MAX_RIBBON_VERTS);
    }
    // everything ends: nothing is left on the stage after three seconds
    for (let i = 0; i < 200; i++) {
      frame(ctx);
      flush(ctx);
    }
    expect(k.particles.used).toBe(0);
    expect(k.marks.used).toBe(0);
  });

  it('is much calmer with "reduce effects"', () => {
    const run = (reduced: boolean): number => {
      const ctx = context();
      ctx.reducedEffects = reduced;
      frame(ctx);
      flush(ctx);
      playFx(ctx.fx!, { t: 'vfx', fx: 'explosion_fire', x: 5, y: 5, scale: 3 });
      flush(ctx);
      return ctx.fx!.particles.used;
    };
    expect(run(true)).toBeLessThan(run(false) * 0.7);
  });

  it('draws every projectile and zone archetype; hostile shots get their red frame', () => {
    const ctx = context();
    const k = ctx.fx!;
    for (const el of ELEMENTS) {
      for (const a of PROJECTILE_ARCHETYPES) {
        const cards = (flags: number): number => {
          const v = new ShotVisual(parseProjectileId(`${a}_${el}`));
          k.clear();
          frame(ctx);
          const e = ent({ vx: 9, flags });
          v.spawn(e, ctx);
          ctx.dt = 0;
          v.update(e, ctx);
          ctx.dt = DT;
          k.particles.clear();
          k.commit(ctx.time);
          return k.cards.used;
        };
        expect(cards(0)).toBe(1);
        expect(cards(EntFlag.Hostile)).toBe(2);
      }
      for (const a of ZONE_ARCHETYPES) {
        const v = new ZoneVisual(parseZoneId(`${a}_${el}`));
        frame(ctx);
        const e = ent({ scale: 3, flags: EntFlag.Hostile });
        v.spawn();
        for (let i = 0; i < 20; i++) {
          ctx.decals.begin(ctx.time);
          v.update(e, ctx);
          flush(ctx);
        }
        expect(ctx.decals.used).toBeGreaterThan(0);
        expect(k.cards.used).toBeLessThan(60);
      }
    }
  });

  it('pickups without a relic batch still draw', () => {
    const ctx = context();
    frame(ctx);
    for (let d = 0; d < 8; d++) drawPickup(ent({ def: d, extra: 5 }), ctx);
    flush(ctx);
    expect(ctx.shadows.used).toBe(8);
    expect(ctx.fx!.cards.used).toBeGreaterThan(4);
  });
});

describe('telegraphs', () => {
  it('fill over their duration, flash and leave', () => {
    const ctx = context();
    const t = new Telegraphs();
    const f = { ents: [], count: 0 } as unknown as FrameView;
    t.add({ t: 'telegraph', id: 1, shape: { k: 'circle', r: 2 }, x: 0, y: 0, dir: 0, dur: 0.5, hostile: true });
    frame(ctx);
    t.update(0.25, f, ctx.decals);
    expect(ctx.decals.used).toBe(1);
    frame(ctx);
    t.update(0.2, f, ctx.decals);
    frame(ctx);
    t.update(0.06, f, ctx.decals);
    expect(ctx.decals.used).toBe(1);
    for (let i = 0; i < 30; i++) t.update(DT, f, ctx.decals);
    frame(ctx);
    t.update(DT, f, ctx.decals);
    expect(ctx.decals.used).toBe(0);
  });
});
