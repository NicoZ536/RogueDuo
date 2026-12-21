import { beforeAll, describe, expect, it } from 'vitest';
import { DB } from '@/data/registry';
import { createProfile } from '@/meta';
import { seedSkilltreeProfile } from '@/ui/harness/panels/skilltree_seed';
import { NODE, NODE_BOX_W, layoutTree } from '@/ui/panels/skilltree/layout';
import { abilityPreviews, grantedBy, paramLabel, previewAbilityIds } from '@/ui/panels/skilltree/preview';
import { HOME_ZOOM, MAX_ZOOM, centerOn, clampView, fitView, isVisible, minZoom, overflows, visibleRect, zoomAt } from '@/ui/panels/skilltree/viewport';
import { loadClasses } from './fixtures';

beforeAll(async () => {
  await loadClasses();
});

function seeded() {
  const p = createProfile('Lyra', { id: 'p-test', campaignId: 'c-test', now: 1000 });
  seedSkilltreeProfile(p, { classId: 'paladin' });
  return p;
}

describe('ability preview', () => {
  it('compares the tooltip before / after a mod node with the hypothetical talent set', () => {
    const p = seeded();
    const node = DB.talentTrees.get('paladin_mods').nodes.find((n) => n.id === 'pam_lanze_sonnenspeer')!;
    expect(previewAbilityIds(node)).toContain(node.previewAbility);
    const [pv] = abilityPreviews(p, 'paladin', 'paladin_mods', node.id);
    expect(pv).toBeDefined();
    expect(pv!.mode).toBe('change');
    expect(pv!.fromRank).toBe(0);
    expect(pv!.toRank).toBe(1);
    expect(pv!.columns).toEqual(['Jetzt', node.maxRank > 1 ? 'Rang 1' : 'Mit Talent']);
    // the profile itself is not touched by the hypothetical build
    expect(p.characters.paladin!.talents[node.id] ?? 0).toBe(0);
    // something visible must differ: a number, a described behaviour or a note
    expect(pv!.rows.some((r) => r.changed) || pv!.newBehaviour || pv!.otherChanges > 0 || pv!.notes.length > 0 || pv!.numbersUnchanged).toBe(true);
  });

  it('shows the granted ability as new for an unlearned active node', () => {
    const p = seeded();
    const tree = DB.talentTrees.all().find((t) => t.classId === 'paladin' && t.nodes.some((n) => grantedBy(n).length > 0 && !(p.characters.paladin!.talents[n.id] > 0)));
    if (!tree) return;
    const node = tree.nodes.find((n) => grantedBy(n).length > 0 && !(p.characters.paladin!.talents[n.id] > 0))!;
    const pv = abilityPreviews(p, 'paladin', tree.id, node.id).find((x) => grantedBy(node).includes(x.ability.id))!;
    expect(pv.mode).toBe('grant');
    expect(pv.rows.every((r) => r.before === null)).toBe(true);
  });

  it('needs a character of the tree class', () => {
    const p = seeded();
    expect(abilityPreviews(p, null, 'paladin_mods', 'pam_lanze_sonnenspeer')).toEqual([]);
    expect(abilityPreviews(p, 'druidin', 'paladin_mods', 'pam_lanze_sonnenspeer')).toEqual([]);
  });

  it('labels ability params in German', () => {
    expect(paramLabel('coeff')).toEqual({ label: 'Schaden (Waffe)', unit: 'wd' });
    expect(paramLabel('meteorCoeff')).toEqual({ label: 'Meteor: Schaden (Waffe)', unit: 'wd' });
    expect(paramLabel('explodeRadius')).toEqual({ label: 'Explosion: Radius', unit: 'm' });
    expect(paramLabel('totallyUnknownKey')).toBeNull();
  });
});

describe('layout', () => {
  it('lays out every registered tree without overlapping nodes, with edges for every prerequisite', () => {
    for (const tree of DB.talentTrees.all()) {
      const l = layoutTree(tree);
      expect(l.nodes.length).toBe(tree.nodes.length);
      const seen = new Set<string>();
      for (const n of l.nodes) {
        const key = `${n.x}/${n.y}`;
        expect(seen.has(key), `${tree.id}: two nodes at ${key}`).toBe(false);
        seen.add(key);
        expect(n.x - NODE_BOX_W / 2).toBeGreaterThanOrEqual(0);
        expect(n.x + NODE_BOX_W / 2).toBeLessThanOrEqual(l.width);
      }
      const reqs = tree.nodes.reduce((a, n) => a + (n.requires ?? []).filter((id) => tree.nodes.some((m) => m.id === id)).length, 0);
      expect(l.edges.length).toBe(reqs);
      for (const e of l.edges) {
        const to = tree.nodes.find((n) => n.id === e.to)!;
        expect(e.any).toBe(!!to.requiresAny && (to.requires?.length ?? 0) > 1);
      }
      const groups = new Set(tree.nodes.map((n) => n.exclusiveGroup).filter(Boolean));
      expect(l.groups.length).toBe([...groups].filter((g) => tree.nodes.filter((n) => n.exclusiveGroup === g).length > 1).length);
    }
  });
});

describe('viewport math', () => {
  const world = { width: 900, height: 1300 };
  const vp = { width: 600, height: 300 };

  it('fits the whole tree and never zooms beyond the limits', () => {
    const fit = fitView(world, vp);
    expect(fit.z).toBeCloseTo(300 / 1300, 5);
    expect(minZoom(world, vp)).toBeCloseTo(fit.z, 5);
    expect(clampView({ x: 0, y: 0, z: 9 }, world, vp).z).toBe(MAX_ZOOM);
    expect(overflows(fit, world, vp)).toBe(false);
    expect(overflows({ x: 0, y: 0, z: HOME_ZOOM }, world, vp)).toBe(true);
  });

  it('fits the whole tree into the free area below the title and beside the sheet', () => {
    const insets = { left: 0, right: 200, top: 50, bottom: 0 };
    const fit = fitView(world, vp, insets);
    expect(fit.y).toBeGreaterThanOrEqual(50 - 0.001);
    expect(fit.y + world.height * fit.z).toBeLessThanOrEqual(vp.height + 0.001);
    expect(fit.x + world.width * fit.z).toBeLessThanOrEqual(vp.width - 200 + 0.001);
  });

  it('draws nodes at 56 px or more at the default zoom', () => {
    expect(NODE * HOME_ZOOM).toBeGreaterThanOrEqual(56);
  });

  it('keeps the point under the finger fixed while zooming and centres nodes', () => {
    const v = { x: -100, y: -200, z: 1 };
    const z = zoomAt(v, 1.3, 300, 150, world, vp);
    expect((300 - z.x) / z.z).toBeCloseTo((300 - v.x) / v.z, 5);
    const c = centerOn(450, 650, 1, world, vp);
    expect(isVisible(c, 450, 650, vp)).toBe(true);
    const r = visibleRect(c, world, vp);
    expect(r.w).toBeCloseTo(600, 5);
    expect(r.h).toBeCloseTo(300, 5);
  });

  it('respects the area covered by the side sheet', () => {
    const insets = { left: 0, right: 300, top: 0, bottom: 0 };
    const c = centerOn(450, 650, 1, world, vp, insets);
    expect(c.x + 450).toBeCloseTo(150, 5);
    expect(isVisible(c, 450, 650, vp, insets)).toBe(true);
  });
});
