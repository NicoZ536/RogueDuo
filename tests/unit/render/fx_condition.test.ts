/** The state of bodies and things at a glance: armour, the open side, medals, gauges, traps, shelter. */
import { Color, Group } from 'three';
import { describe, expect, it } from 'vitest';
import '../../../src/data/content';
import { DB } from '../../../src/data/registry';
import type { ViewEntity } from '../../../src/render/api';
import { DecalBatch, DecalShape, GlowBatch, ShapeBatch } from '../../../src/render/entities/batches';
import type { VisualContext } from '../../../src/render/entities/registries';
import { StaticEntities } from '../../../src/render/entities/statics';
import { interactableVisuals, propVisuals } from '../../../src/render/env/props';
import '../../../src/render/env/kits/shared';
import { Cell } from '../../../src/render/fx/cells';
import { MAX_SIGNS, SHIELD_CLOSED, SHIELD_MIRROR, SHIELD_NONE, SHIELD_SOAK, SIGNS, armourSigns, shieldLook, shieldTint, statusSigns, weakSide } from '../../../src/render/fx/condition';
import { FxKit } from '../../../src/render/fx/kit';
import { ZoneVisual } from '../../../src/render/fx/zones';
import type { LightRig } from '../../../src/render/lighting/rig';
import { parseZoneId } from '../../../src/render/visualIds';
import { statusBit } from '../../../src/shared/ids';
import { EntFlag, EntKind } from '../../../src/sim/api';

interface Seen {
  ctx: VisualContext;
  shapes: number[];
  angles: number[];
  cells: number[];
}
function seen(): Seen {
  const m = { elements: new Float32Array([1, 0, 0, 0, 0, 0.57, -0.82, 0, 0, 0.82, 0.57, 0, 0, 0, 0, 1]) };
  const ctx = {
    time: 1, dt: 1 / 60, decals: new DecalBatch(420, true, 2), shadows: new DecalBatch(192, false, 1), glows: new GlowBatch(64, 6), shapes: new ShapeBatch(64, 5),
    lights: { acquireLight: () => null, releaseLight() {}, addTransient() {} }, camera: { camera: { matrixWorld: m }, sphereVisible: () => true },
    quality: { preset: 'high', particles: 1 }, reducedEffects: false, root: null,
  } as unknown as VisualContext;
  ctx.fx = new FxKit(ctx);
  const s: Seen = { ctx, shapes: [], angles: [], cells: [] };
  const dp = ctx.decals.push.bind(ctx.decals);
  ctx.decals.push = ((...a: Parameters<typeof dp>) => (s.shapes.push(a[0]), s.angles.push(a[5]), dp(...a))) as typeof dp;
  const face = ctx.fx.face.bind(ctx.fx);
  ctx.fx.face = ((...a: Parameters<typeof face>) => (s.cells.push(a[0]), face(...a))) as typeof face;
  return s;
}
const ent = (o: Partial<ViewEntity>): ViewEntity => ({ id: 5, kind: EntKind.Interactable, def: 0, x: 4, y: 4, z: 0, vx: 0, vy: 0, facing: 0, scale: 1, extra: 0, flags: 0, status: 0, hp: 1, maxHp: 1, shield: 0, ...o }) as unknown as ViewEntity;

describe('armour', () => {
  it('soaking, closed and mirrored shields are three different answers', () => {
    expect(shieldLook(0, 0, true)).toBe(SHIELD_NONE);
    expect(shieldLook(EntFlag.Shielded, 20, true)).toBe(SHIELD_SOAK);
    expect(shieldLook(EntFlag.Invulnerable | EntFlag.Shielded, 20, true)).toBe(SHIELD_CLOSED);
    expect(shieldLook(EntFlag.Reflecting | EntFlag.Shielded, 20, true)).toBe(SHIELD_MIRROR);
    const c = new Color();
    const tint = (look: number, enemy: boolean): number => (shieldTint(look, 0, c, enemy), c.getHex());
    expect(new Set([tint(SHIELD_SOAK, true), tint(SHIELD_CLOSED, true), tint(SHIELD_MIRROR, true), tint(SHIELD_SOAK, false)]).size).toBe(4);
    const pictures = [SHIELD_SOAK, SHIELD_CLOSED, SHIELD_MIRROR].map((look) => {
      const s = seen();
      armourSigns(s.ctx, look, 0, 0, 0, 0.6, 1.8, 1);
      s.ctx.fx!.commit(1);
      return s.ctx.fx!.cards.used + ':' + s.shapes.join();
    });
    expect(new Set(pictures).size).toBe(3);
  });
  it('the bracket lies on the side that is open', () => {
    const back = seen();
    weakSide(back.ctx, EntFlag.WeakBack, 0, 0, 0.6, 1.8, 0.5, 1, true);
    expect(back.shapes).toEqual([DecalShape.Bracket]);
    expect(back.angles[0]).toBeCloseTo(0.5 + Math.PI);
    const front = seen();
    weakSide(front.ctx, EntFlag.WeakFront, 0, 0, 0.6, 1.8, 0.5, 1, true);
    expect(front.angles[0]).toBeCloseTo(0.5);
    const all = seen();
    weakSide(all.ctx, EntFlag.Exposed | EntFlag.WeakBack, 0, 0, 0.6, 1.8, 0.5, 1, true);
    expect(all.shapes).toEqual([DecalShape.Crack]);
  });
});

describe('medals', () => {
  it('shows at most three, the most useful first', () => {
    const s = seen();
    let all = 0;
    for (const [id] of SIGNS) all |= statusBit(id);
    expect(statusSigns(s.ctx, all, 0, 0, 2)).toBe(MAX_SIGNS);
    expect(s.cells).toEqual([Cell.IcoMark, Cell.IcoVulnerable, Cell.IcoRoot]);
    expect(statusSigns(s.ctx, statusBit('burn'), 0, 0, 2)).toBe(0);
  });
  it('every sign is a status of the game with a cell of its own', () => {
    for (const [id] of SIGNS) expect(DB.statuses.find(id), id).toBeDefined();
    expect(new Set(SIGNS.map((s) => s[1])).size).toBe(SIGNS.length);
  });
});

describe('things', () => {
  const statics = (): StaticEntities => new StaticEntities(new Group(), { acquireLight: () => null, releaseLight() {} } as unknown as LightRig);
  const index = (kind: string): number => DB.interactables.all().findIndex((d) => d.kind === kind);
  it('a gauge shows progress but not small numbers, and never on a building', () => {
    const plate = DB.interactables.all().findIndex((d) => d.kind !== 'building' && d.kind !== 'portal');
    const run = (def: number, extra: number): number[] => {
      const s = seen();
      const st = statics();
      for (let i = 0; i < 20; i++) st.update(ent({ def, extra }), i, s.ctx);
      return s.shapes;
    };
    expect(run(plate, 128)).toContain(DecalShape.Gauge);
    expect(run(plate, 3)).not.toContain(DecalShape.Gauge);
    if (index('building') >= 0) expect(run(index('building'), 200)).not.toContain(DecalShape.Gauge);
  });
  it('fires that shelter have a lit and an unlit body and name their radius', () => {
    for (const id of ['fk_brazier', 'fi_lantern_post', 'fk_lantern_procession']) {
      const def = interactableVisuals.resolve(id);
      // the procession lantern is carried and protects nobody
      if (id !== 'fk_lantern_procession') expect(def.shelter?.radius, id).toBeGreaterThan(1);
      expect(def.stateVariant!(EntFlag.Active, 0), id).not.toBe(def.stateVariant!(0, 0));
    }
  });
  it('the shelter circle is there while it burns and gone when it is out', () => {
    const def = DB.interactables.all().findIndex((d) => d.visual === 'fk_brazier');
    expect(def).toBeGreaterThanOrEqual(0);
    const s = seen();
    const st = statics();
    st.update(ent({ def, flags: EntFlag.Active }), 1, s.ctx);
    expect(s.shapes).toContain(DecalShape.Ring);
    for (let i = 0; i < 200; i++) {
      s.shapes.length = 0;
      st.update(ent({ def }), i + 2, s.ctx);
    }
    expect(s.shapes).not.toContain(DecalShape.Ring);
  });
  it('a placed prop keeps variant, angle and size of the layout', () => {
    const def = DB.props.all().findIndex((d) => propVisuals.geometry(d.visual, 0) !== propVisuals.geometry(d.visual, 1));
    expect(def).toBeGreaterThanOrEqual(0);
    const visual = DB.props.byIndex(def)!.visual;
    const s = seen();
    const root = new Group();
    const st = new StaticEntities(root, { acquireLight: () => null, releaseLight() {} } as unknown as LightRig);
    st.update(ent({ kind: EntKind.Prop, def, extra: 1, facing: 1.2, scale: 1.4 }), 1, s.ctx);
    const mesh = root.children[0] as unknown as { geometry: unknown; scale: { x: number }; rotation: { y: number } };
    expect(mesh.geometry).toBe(propVisuals.geometry(visual, 1));
    expect(mesh.scale.x).toBeCloseTo(1.4);
    // same convention as the instanced layout props
    expect(mesh.rotation.y).toBeCloseTo(Math.PI / 2 - 1.2);
  });
});

describe('traps', () => {
  it('a laid trap is thin until it is armed, then snaps in with one glint', () => {
    const def = DB.zones.all().findIndex((z) => z.visual.startsWith('trap_'));
    expect(def).toBeGreaterThanOrEqual(0);
    const s = seen();
    const z = new ZoneVisual(parseZoneId(DB.zones.byIndex(def)!.visual));
    const e = ent({ kind: EntKind.Zone, def, scale: 1.5, extra: 255, flags: EntFlag.Hostile });
    const crest: number[] = [];
    const push = s.ctx.fx!.cards.push.bind(s.ctx.fx!.cards);
    s.ctx.fx!.cards.push = ((...a: Parameters<typeof push>) => (crest.push(a[0]), push(...a))) as typeof push;
    let glints = 0;
    const spawn = s.ctx.fx!.particles.spawn.bind(s.ctx.fx!.particles);
    s.ctx.fx!.particles.spawn = ((...a: Parameters<typeof spawn>) => (a[0] === Cell.StarThin && glints++, spawn(...a))) as typeof spawn;
    for (let i = 0; i < 30; i++) z.update(e, s.ctx);
    const arming = s.shapes.length;
    expect(arming).toBeGreaterThan(0);
    expect(glints).toBe(0);
    e.flags |= EntFlag.Active;
    for (let i = 0; i < 30; i++) z.update(e, s.ctx);
    expect(glints).toBe(1);
    expect(crest.length).toBeGreaterThan(0);
  });
});
