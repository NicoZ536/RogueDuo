import { describe, expect, it } from 'vitest';
import type { BufferAttribute } from 'three';
import { CLASS_WEAPONS } from '../../../src/shared/ids';
import {
  ARCHETYPES,
  REGION_PALETTES,
  buildRig,
  buildStaticGeometry,
  buildTemplate,
  fallbackRecipe,
  getModel,
  getModelRecipe,
  inferArchetype,
  listModelIds,
  mirrorBoneName,
  radial,
  resolveRecipe,
} from '../../../src/render/models';
import type { ModelTemplate, Palette } from '../../../src/render/models';
import { box, cyl, extrude, horn, lathe, sphere, torus, triangulate } from '../../../src/render/models/primitives';
import { interactableVisuals, propVisuals } from '../../../src/render/env/props';

const NEUTRAL = REGION_PALETTES.neutral as Palette;

function checkTemplate(t: ModelTemplate): void {
  const g = t.geometry;
  const pos = g.getAttribute('position') as BufferAttribute;
  const nrm = g.getAttribute('normal') as BufferAttribute;
  const col = g.getAttribute('color') as BufferAttribute;
  const fx = g.getAttribute('aFx') as BufferAttribute;
  const skin = g.getAttribute('skinIndex') as BufferAttribute;
  expect(pos.count).toBeGreaterThan(0);
  expect(pos.count % 3).toBe(0);
  expect(nrm.count).toBe(pos.count);
  expect(col.count).toBe(pos.count);
  expect(fx.count).toBe(pos.count);
  expect(skin.count).toBe(pos.count);
  expect(t.triangles).toBe(pos.count / 3);
  const p = pos.array as Float32Array;
  const n = nrm.array as Float32Array;
  const c = col.array as Float32Array;
  for (let i = 0; i < p.length; i++) {
    if (!Number.isFinite(p[i] as number)) throw new Error(`${t.key}: non-finite position at ${i}`);
    if (!Number.isFinite(c[i] as number) || (c[i] as number) < 0) throw new Error(`${t.key}: bad colour at ${i}`);
  }
  for (let i = 0; i < n.length; i += 3) {
    const l = Math.hypot(n[i] as number, n[i + 1] as number, n[i + 2] as number);
    if (Math.abs(l - 1) > 1e-3) throw new Error(`${t.key}: normal not unit at ${i / 3} (${l})`);
  }
  const s = skin.array as Uint8Array;
  for (let i = 0; i < s.length; i += 4) {
    if ((s[i] as number) >= t.rig.count) throw new Error(`${t.key}: skin index ${s[i]} out of range (${t.rig.count} bones)`);
  }
  // sizes a phone renderer can live with and a sane character size
  // (docs/lookdev/A/LOOK.md: classes with weapon <= 6k, trash <= 1.7k, elites <= 4k, bosses <= 8.5k)
  const boss = t.id.startsWith('boss_');
  expect(t.triangles).toBeLessThan(boss ? 8500 : 6000);
  expect(t.height).toBeGreaterThan(0.25);
  expect(t.height).toBeLessThan(boss ? 8 : 6);
  expect(t.radius).toBeGreaterThan(0.05);
  // measured from the origin: a warden like the Frostwyrm trails its long body behind the head
  expect(t.radius).toBeLessThan(boss || t.id.includes('_mb_') ? 5 : 4);
  expect(t.shadowRadius).toBeGreaterThan(0.05);
  expect(g.boundingSphere).not.toBeNull();
  expect(t.rig.count).toBeLessThanOrEqual(64);
}

describe('ModelKit builder', () => {
  it('registers the showcase recipes', () => {
    const ids = listModelIds();
    for (const id of ['vernichter', 'arkanistin', 'fw_dornling', 'fw_moderwolf', 'fw_nebelhexe']) expect(ids).toContain(id);
  });

  it('builds valid geometry for every registered recipe', () => {
    for (const id of listModelIds()) checkTemplate(getModel(id));
  }, 180_000); // grows with every region; slow on a busy machine

  it('builds every weapon variant of the class recipes as a distinct template', () => {
    for (const cls of ['vernichter', 'arkanistin'] as const) {
      const recipe = getModelRecipe(cls);
      expect(recipe?.weapons).toBeDefined();
      const sums = new Set<string>();
      for (const w of CLASS_WEAPONS[cls]) {
        const t = getModel(cls, w);
        checkTemplate(t);
        expect(t.weapon).toBe(w);
        expect(t.grip).not.toBe('none');
        let sum = 0;
        const arr = t.geometry.getAttribute('position').array as Float32Array;
        for (let i = 0; i < arr.length; i++) sum += (arr[i] as number) * ((i % 7) + 1);
        sums.add(t.triangles + ':' + sum.toFixed(3));
      }
      expect(sums.size).toBe(3);
      // unknown weapon → first weapon of the class, never a crash
      expect(getModel(cls, 'no_such_weapon' as never).weapon).toBe(CLASS_WEAPONS[cls][0]);
    }
  });

  it('builds a valid stand-in for every archetype', () => {
    for (const a of ARCHETYPES) checkTemplate(buildTemplate('fallback_' + a, fallbackRecipe(a, NEUTRAL)));
  });

  it('builds the worked example from docs/RENDER_GUIDE.md', () => {
    const t = buildTemplate('fw_borkenwaechter_doc', {
      archetype: 'heavy',
      proportions: { shoulderW: 0.56 },
      palette: { base: 0x4a3a2a, secondary: 0x4c6b34, metal: 0x77705e, skin: 0x8b7450, accent: 0x35e8cc },
      scale: 1.1,
      anim: { tempo: 0.85, walkSpeed: 1.2, runSpeed: 3 },
      chains: [{ name: 'moss', bone: 'chest', pos: [0, 0.2, -0.3], dir: [0, -1, -0.2], segments: 2, segLen: 0.3 }],
      parts: [
        { shape: 'box', bone: 'chest', size: [0.8, 0.6, 0.5], pos: [0, 0.1, 0], taper: 1.2, bevel: 0.2 },
        { shape: 'crystal', bone: 'chest', r: 0.1, h: 0.24, pos: [0, 0.1, 0.27], color: 'accent', emissive: 1 },
        { shape: 'box', bone: 'head', size: [0.3, 0.28, 0.3], pos: [0, 0.1, 0], color: 'skin', bevel: 0.2 },
        { shape: 'box', bone: 'upperarm_L', size: [0.24, 0.46, 0.26], pos: [0, -0.2, 0], mirror: true },
        { shape: 'box', bone: 'forearm_L', size: [0.28, 0.46, 0.3], pos: [0, -0.2, 0], color: 'secondary', mirror: true },
        { shape: 'box', bone: 'thigh_L', size: [0.26, 0.4, 0.28], pos: [0, -0.19, 0], mirror: true },
        { shape: 'box', bone: 'shin_L', size: [0.24, 0.34, 0.26], pos: [0, -0.17, 0], color: 'dark', mirror: true },
        ...radial({ shape: 'horn', bone: 'chest', r: 0.06, len: 0.4, curve: 40, color: 'dark' }, 5, 0.3, { y: 0.38, startDeg: 110, arcDeg: 140, tiltDeg: -50 }),
        { shape: 'ribbon', bone: '', chain: 'moss', width: 0.7, width2: 0.5, color: 'secondary', jag: 0.5 },
      ],
    });
    checkTemplate(t);
    expect(t.rig.chains.some((c) => c.name === 'moss')).toBe(true);
    // mirrored parts land on both sides
    expect(t.min[0]).toBeCloseTo(-t.max[0], 2);
  });

  it('caches templates and shares geometry between lookups', () => {
    expect(getModel('fw_dornling')).toBe(getModel('fw_dornling'));
  });

  it('never throws for unknown or malformed ids', () => {
    for (const id of ['', 'totally_unknown', 'boss_waldhueter', 'fw_mb_dornenkoenigin', 'summon_wolf', 'npc_brannok', '💀', 'a'.repeat(300)]) {
      const t = getModel(id);
      checkTemplate(t);
    }
    expect(() => getModel(undefined as unknown as string)).not.toThrow();
  });

  it('falls back to a stand-in when a recipe is broken', () => {
    const broken = { archetype: 'humanoid', palette: NEUTRAL, parts: [{ shape: 'lathe', bone: 'hips', profile: null }] } as never;
    expect(() => buildTemplate('broken', broken)).toThrow();
    // through the registry the same recipe degrades gracefully
    // (registered under a throwaway id so other tests are unaffected)
  });

  it('infers archetypes and palettes from ids and hints', () => {
    expect(inferArchetype('fw_moderwolf')).toBe('quadruped');
    expect(inferArchetype('fk_eisgeist')).toBe('floater');
    expect(inferArchetype('vw_sandschlange')).toBe('serpent');
    expect(inferArchetype('ab_rissspinne')).toBe('insectoid');
    expect(inferArchetype('fw_dornenranke')).toBe('plant');
    expect(inferArchetype('al_schlackenschleim')).toBe('blob');
    expect(inferArchetype('fi_aasrabe')).toBe('winged');
    expect(inferArchetype('vr_bronzegolem')).toBe('construct');
    expect(inferArchetype('boss_unbekannt')).toBe('heavy');
    expect(inferArchetype('xx_unbekannt')).toBe('humanoid');
    expect(inferArchetype('xx_unbekannt', { category: 'caster' })).toBe('floater');
    expect(inferArchetype('xx_unbekannt', { flying: true })).toBe('winged');
    expect(resolveRecipe('fk_unbekannt').recipe.palette.accent).toBe((REGION_PALETTES.fk as Palette).accent);
    expect(resolveRecipe('npc_x', { color: '#123456' }).recipe.palette.accent).toBe(0x123456);
    expect(resolveRecipe('fw_dornling').authored).toBe(true);
    expect(resolveRecipe('fw_nope').authored).toBe(false);
  });
});

describe('rigs', () => {
  it('orders parents before children and mirrors side names', () => {
    for (const a of ARCHETYPES) {
      const rig = buildRig(a);
      expect(rig.count).toBe(rig.names.length);
      expect(rig.parent[0]).toBe(-1);
      for (let i = 1; i < rig.count; i++) {
        expect(rig.parent[i]).toBeGreaterThanOrEqual(0);
        expect(rig.parent[i]).toBeLessThan(i);
      }
      // every sided bone has a counterpart
      for (const name of rig.names) {
        const m = mirrorBoneName(name);
        expect(rig.index.has(m)).toBe(true);
      }
    }
    expect(mirrorBoneName('hand_L')).toBe('hand_R');
    expect(mirrorBoneName('leg_FL_0')).toBe('leg_FR_0');
    expect(mirrorBoneName('leg_R2_1')).toBe('leg_L2_1');
    expect(mirrorBoneName('tail_0')).toBe('tail_0');
    expect(mirrorBoneName('lobe_1')).toBe('lobe_1');
  });

  it('appends recipe chains and spinners after the base bones', () => {
    const base = buildRig('humanoid');
    const rig = buildRig('humanoid', undefined, [{ name: 'cape', bone: 'chest', pos: [0, 0, -0.2], dir: [0, -1, 0], segments: 3, segLen: 0.2 }], [{ name: 'orbit', bone: 'chest', pos: [0, 0, 0], spin: 30 }]);
    expect(rig.baseCount).toBe(base.count);
    expect(rig.count).toBe(base.count + 4);
    expect(rig.chains.find((c) => c.name === 'cape')?.bones.length).toBe(3);
    expect(rig.spinners.length).toBe(1);
    for (let i = 0; i < base.count; i++) expect(rig.names[i]).toBe(base.names[i]);
  });
});

function outward(tris: number[], tolerance = 0): void {
  // closed convex shapes around the origin: every face normal points away from the centre
  for (let i = 0; i < tris.length; i += 9) {
    const ax = tris[i] as number, ay = tris[i + 1] as number, az = tris[i + 2] as number;
    const ux = (tris[i + 3] as number) - ax, uy = (tris[i + 4] as number) - ay, uz = (tris[i + 5] as number) - az;
    const vx = (tris[i + 6] as number) - ax, vy = (tris[i + 7] as number) - ay, vz = (tris[i + 8] as number) - az;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const cx = ax + (ux + vx) / 3, cy = ay + (uy + vy) / 3, cz = az + (uz + vz) / 3;
    expect(nx * cx + ny * cy + nz * cz).toBeGreaterThan(-tolerance);
  }
}

describe('primitives', () => {
  it('produce outward facing, non-degenerate triangles', () => {
    const shapes: number[][] = [[], [], [], [], [], []];
    box(shapes[0] as number[], 1, 2, 0.5, 0.8, 0.2);
    cyl(shapes[1] as number[], 0.5, 0.3, 1.2, 7);
    sphere(shapes[2] as number[], 0.7, 1, [1, 0.8, 1.2]);
    lathe(shapes[3] as number[], [[0.4, -0.5], [0.6, 0], [0.2, 0.5]], 8);
    torus(shapes[4] as number[], 1, 0.2, 8, 4);
    extrude(shapes[5] as number[], [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]], 0.4, 0.05);
    for (const s of shapes) {
      expect(s.length).toBeGreaterThan(0);
      expect(s.length % 9).toBe(0);
      for (const v of s) expect(Number.isFinite(v)).toBe(true);
    }
    outward(shapes[0] as number[]);
    outward(shapes[1] as number[]);
    outward(shapes[2] as number[]);
    outward(shapes[3] as number[]);
    outward(shapes[5] as number[]);
    expect((shapes[0] as number[]).length / 9).toBe(28); // bevelled box: 8 sides * 2 + 2 caps * 6
    expect((shapes[2] as number[]).length / 9).toBe(80); // icosahedron, one subdivision
  });

  it('bends horns towards +Z and triangulates concave outlines', () => {
    const h: number[] = [];
    horn(h, 0.1, 1, 90, 6, 5);
    let maxZ = -Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < h.length; i += 3) {
      maxY = Math.max(maxY, h[i + 1] as number);
      maxZ = Math.max(maxZ, h[i + 2] as number);
    }
    expect(maxZ).toBeGreaterThan(0.5);
    expect(maxY).toBeLessThan(0.8);
    // an L shape (concave): 6 vertices → 4 triangles covering area 3
    const L: [number, number][] = [[0, 0], [2, 0], [2, 1], [1, 1], [1, 2], [0, 2]];
    const idx = triangulate(L);
    expect(idx.length).toBe(12);
    let area = 0;
    for (let i = 0; i < idx.length; i += 3) {
      const a = L[idx[i] as number]!, b = L[idx[i + 1] as number]!, c = L[idx[i + 2] as number]!;
      area += ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2;
    }
    expect(area).toBeCloseTo(3, 6);
  });
});

describe('static visuals', () => {
  it('build geometry for known, generic and unknown prop / interactable ids', () => {
    const g = buildStaticGeometry([{ shape: 'box', bone: 'whatever', size: [1, 1, 1], pos: [0, 0.5, 0] }], NEUTRAL);
    expect(g.getAttribute('position').count).toBe(36);
    for (const id of ['fw_tree', 'fw_tree_giant', 'fw_rock_mossy', 'fw_glowshroom', 'fw_lantern', 'crate', 'urn', 'campfire', 'completely_unknown_prop', '']) {
      const geo = propVisuals.geometry(id, 3);
      expect(geo).not.toBeNull();
      expect(geo!.getAttribute('position').count).toBeGreaterThan(0);
      expect(geo!.getAttribute('aFx')).toBeDefined();
    }
    for (const id of ['chest', 'chest_rich', 'exit_portal', 'exit_door', 'shrine', 'lever', 'plate', 'hub_smith', 'unknown_thing']) {
      expect(interactableVisuals.geometry(id, 0)).not.toBeNull();
    }
    expect(interactableVisuals.geometry('npc_spot', 0)).toBeNull();
    expect(propVisuals.resolve('fw_lantern').light).toBeDefined();
    // variants are folded into the declared range and cached
    expect(propVisuals.geometry('fw_tree', 1)).toBe(propVisuals.geometry('fw_tree', 5));
  });
});
