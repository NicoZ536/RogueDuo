/**
 * View models of the crafting panels on real content + a profile seeded through '@/meta' (fixed seed).
 */
import { describe, expect, it } from 'vitest';
import { DB } from '@/data/registry';
import { FEATURE, findItem, hasFeature, upgradeItem } from '@/meta';
import { RARITIES } from '@/shared/ids';
import { elixirModel, potionViews, scrollUse, scrollViews } from '@/ui/panels/crafting/alchemist/model';
import { identifyModel, improveModel, isKnownArtifact, isUnidentified, resonanceViews } from '@/ui/panels/crafting/artifact/model';
import {
  activeFilterCount,
  buildingModel,
  collectItems,
  costAffordable,
  costRows,
  featureLabel,
  featureLock,
  filterEntries,
  flagRequirement,
  materialViews,
  presentKinds,
} from '@/ui/panels/crafting/shared/model';
import { recipeStatus, recipeViews } from '@/ui/panels/crafting/shared/recipeModel';
import { enchantOptions, isWeapon, modModel, salvageTotals, selectUpTo, upgradePreview } from '@/ui/panels/crafting/smith/model';
import { seededProfile } from './fixtures';

describe('shared crafting model', () => {
  it('cost rows list gold, shards and materials with owned amounts', () => {
    const p = seededProfile('rich');
    const mat = DB.materials.all()[0]!;
    const rows = costRows(p, { gold: p.gold + 1, soulShards: 1, materials: { [mat.id]: 1 } });
    expect(rows.map((r) => r.kind)).toEqual(['gold', 'shards', 'material']);
    expect(rows[0]!.enough).toBe(false);
    expect(rows[0]!.have).toBe(p.gold);
    expect(rows[2]!.name).toBe(mat.name);
    expect(costAffordable(rows)).toBe(false);
    expect(costAffordable(rows.slice(1))).toBe(true);
    expect(costRows(p, null)).toEqual([]);
  });

  it('building model of a level-3 smith shows the next level, its cost and the five levels', () => {
    const p = seededProfile('rich');
    const m = buildingModel(p, 'smith');
    expect(m.level).toBe(3);
    expect(m.next?.level).toBe(4);
    expect(m.npc?.name).toBeTruthy();
    expect(m.levels.map((l) => l.state)).toEqual(['done', 'done', 'current', 'next', 'future']);
    expect(m.cost.length).toBeGreaterThan(0);
    expect(m.canUpgrade).toBe(m.blocked === undefined);
  });

  it('a fully built building has no next level and nothing to pay', () => {
    const m = buildingModel(seededProfile('max'), 'alchemist');
    expect(m.level).toBe(m.maxLevel);
    expect(m.next).toBeNull();
    expect(m.cost).toEqual([]);
    expect(m.canUpgrade).toBe(false);
  });

  it('story gates are explained in-world (German)', () => {
    expect(flagRequirement('seal_1_restored')).toMatch(/Siegel/);
    expect(flagRequirement('ngplus_unlocked')).toMatch(/Finsternis/);
    expect(flagRequirement('some_unknown_flag')).toMatch(/Geschichte/);
    // expedition flags name the expedition (only when the world content area is registered in the manifest)
    const exp = DB.regions.all().flatMap((r) => r.expeditions).find((e) => e.completeFlag);
    if (exp) expect(flagRequirement(exp.completeFlag!)).toContain(exp.name);
  });

  it('feature labels are German and locked features name the unlocking level', () => {
    expect(featureLabel(FEATURE.SMITH_ENCHANT)).toBe('Verzauberungen');
    expect(featureLabel(`${FEATURE.SMITH_UPGRADE}.7`)).toBe('Aufwerten bis +7');
    const early = seededProfile('early');
    expect(hasFeature(early.campaign, FEATURE.SMITH_ENCHANT)).toBe(false);
    const lock = featureLock(early, 'smith', FEATURE.SMITH_ENCHANT, 'Verzauberungen');
    expect(lock.locked).toBe(true);
    expect(lock.level).toBeGreaterThan(1);
    expect(lock.text).toContain(`Stufe ${lock.level}`);
  });

  it('collectItems lists the active character’s gear first, never the mailbox, and filters work', () => {
    const p = seededProfile('rich');
    const all = collectItems(p);
    expect(all[0]!.where).toBe('equipped');
    expect(all[0]!.classId).toBe(p.activeClass);
    expect(all.filter((e) => e.where === 'inventory').length).toBe(p.inventory.length);
    const kind = all.find((e) => e.where === 'inventory' && e.rarity === 'rare')!.kind;
    const weapons = filterEntries(all, { source: 'inventory', kind, minRarity: 'rare' });
    expect(weapons.length).toBeGreaterThan(0);
    for (const e of weapons) {
      expect(e.where).toBe('inventory');
      expect(e.kind).toBe(kind);
      expect(RARITIES.indexOf(e.rarity)).toBeGreaterThanOrEqual(RARITIES.indexOf('rare'));
    }
    expect(presentKinds(all)[0]).toBe('weapon');
    expect(activeFilterCount({ source: 'equipped', kind: 'ring', minRarity: 'epic' })).toBe(2);
    const marked = collectItems(p, { disabled: (e) => (e.where === 'equipped' ? 'getragen' : undefined) });
    expect(marked.filter((e) => e.disabled).length).toBe(marked.filter((e) => e.where === 'equipped').length);
  });

  it('upgraded items carry a "+n" badge', () => {
    const p = seededProfile('rich');
    const weapon = p.characters[p.activeClass!]!.equipment.weapon!;
    const entry = collectItems(p).find((e) => e.uid === weapon.uid)!;
    expect(entry.badge).toBe(`+${weapon.upgrade}`);
  });

  it('material views show owned materials and which recipes use them', () => {
    const p = seededProfile('rich');
    const owned = materialViews(p, 'smith');
    expect(owned.length).toBeGreaterThan(0);
    expect(owned.every((v) => v.count > 0)).toBe(true);
    expect(owned.some((v) => v.usedBy.length > 0)).toBe(true);
    expect(materialViews(seededProfile('poor'), 'smith', true).length).toBe(DB.materials.all().length);
  });

  it('recipes: unlocked first, locked ones name the level, statuses are German', () => {
    const p = seededProfile('rich');
    const views = recipeViews(p, 'smith');
    expect(views.length).toBeGreaterThan(0);
    const firstLocked = views.findIndex((v) => v.lockLevel > 0);
    if (firstLocked >= 0) expect(views.slice(firstLocked).every((v) => v.lockLevel > 0)).toBe(true);
    for (const v of views) {
      const s = recipeStatus(v);
      if (v.lockLevel > 0) expect(s.text).toBe(`Ab Stufe ${v.lockLevel}`);
      else if (v.craftable) expect(s.tone).toBe('ok');
      else expect(v.blocked).toBeTruthy();
    }
    expect(recipeViews(p, 'alchemist', ['potion']).every((v) => v.group === 'potion')).toBe(true);
  });
});

describe('smith model', () => {
  it('upgrade preview shows growing base stats, cost and the smith’s cap', () => {
    const p = seededProfile('rich');
    const weapon = p.characters[p.activeClass!]!.equipment.weapon!;
    const pv = upgradePreview(p, weapon.uid)!;
    expect(pv.level).toBe(weapon.upgrade);
    expect(pv.cap).toBeGreaterThan(pv.level);
    expect(pv.limit).toBe('none');
    expect(pv.lines.length).toBeGreaterThan(0);
    expect(pv.lines.some((l) => l.from !== l.to)).toBe(true);
    expect(pv.cost.length).toBeGreaterThan(0);
    expect(pv.can).toBe(true);
    // worn by the active class → the character sheet changes too
    expect(pv.sheet.length).toBeGreaterThan(0);
  });

  it('upgrade preview reports the cap once the smith’s limit is reached', () => {
    const p = seededProfile('rich');
    const weapon = p.characters[p.activeClass!]!.equipment.weapon!;
    const cap = upgradePreview(p, weapon.uid)!.cap;
    p.gold = 1e9;
    for (const m of DB.materials.all()) p.materials[m.id] = 1e6;
    while (weapon.upgrade < cap) expect(upgradeItem(p, weapon.uid).ok).toBe(true);
    const pv = upgradePreview(p, weapon.uid)!;
    expect(pv.limit).toBe('cap');
    expect(pv.can).toBe(false);
    expect(pv.blocked).toBeTruthy();
  });

  it('artifacts are not upgraded at the smith', () => {
    const p = seededProfile('rich');
    const art = p.inventory.find((i) => i.artifact)!;
    expect(upgradePreview(p, art.uid)).toBeNull();
  });

  it('enchant options fit the item kind and mark the current enchantment first', () => {
    const p = seededProfile('rich');
    const weapon = p.characters[p.activeClass!]!.equipment.weapon!;
    const opts = enchantOptions(p, weapon);
    expect(opts.length).toBeGreaterThan(0);
    for (const o of opts) expect(o.def.kinds).toContain('weapon');
    if (weapon.enchant) expect(opts[0]!.current).toBe(true);
  });

  it('weapon mods: slots by smith level, applied mods listed, removal cost known', () => {
    const p = seededProfile('rich');
    const weapon = p.characters[p.activeClass!]!.equipment.weapon!;
    expect(isWeapon(weapon)).toBe(true);
    const m = modModel(p, weapon);
    expect(m.slots).toBe(1);
    expect(m.applied.length).toBe(weapon.weaponMods?.length ?? 0);
    expect(m.free).toBe(m.slots - m.applied.length);
    expect(m.removeGold).toBeGreaterThan(0);
    const max = seededProfile('max');
    expect(modModel(max, max.characters[max.activeClass!]!.equipment.weapon!).slots).toBe(2);
  });

  it('salvage yield sums the meta preview; quick selection skips locked items', () => {
    const p = seededProfile('rich');
    const entries = collectItems(p, { equipped: false, disabled: (e) => (e.item.locked ? 'gesperrt' : undefined) });
    const upTo = selectUpTo(entries, 'uncommon');
    expect(upTo.length).toBeGreaterThan(0);
    for (const uid of upTo) {
      const e = entries.find((x) => x.uid === uid)!;
      expect(e.disabled).toBeUndefined();
      expect(RARITIES.indexOf(e.rarity)).toBeLessThanOrEqual(RARITIES.indexOf('uncommon'));
    }
    expect(selectUpTo(entries, 'epic').some((uid) => entries.find((e) => e.uid === uid)!.item.locked)).toBe(false);
    const items = upTo.map((uid) => findItem(p, uid)!.item);
    const totals = salvageTotals(p, items);
    expect(totals.length).toBeGreaterThan(0);
    expect(totals.every((t) => t.count > 0 && t.name !== t.id)).toBe(true);
  });
});

describe('alchemist model', () => {
  it('potions: the default potion is always usable and one potion is equipped', () => {
    const p = seededProfile('rich');
    const views = potionViews(p);
    expect(views[0]!.owned).toBeNull();
    expect(views[0]!.usable).toBe(true);
    expect(views.filter((v) => v.equipped).length).toBe(1);
  });

  it('elixirs: slot count, queue and free slots', () => {
    const p = seededProfile('rich');
    const m = elixirModel(p);
    expect(m.slots).toBeGreaterThan(0);
    expect(m.queue.length).toBe(p.activeElixirs.length);
    expect(m.free).toBe(m.slots - m.queue.length);
    expect(m.elixirs.filter((e) => e.queued).length).toBe(new Set(p.activeElixirs).size);
    expect(elixirModel(seededProfile('early')).slots).toBe(0);
  });

  it('scrolls: every scroll says how it is used', () => {
    const p = seededProfile('rich');
    const views = scrollViews(p);
    expect(views.length).toBeGreaterThan(0);
    for (const v of views) {
      const use = scrollUse(v.def);
      expect(['direct', 'item', 'elsewhere']).toContain(use.mode);
      if (use.mode === 'elsewhere') expect(use.hint.length).toBeGreaterThan(10);
    }
  });
});

describe('artifact master model', () => {
  it('identification: unidentified artifacts have a cost and the scroll alternative', () => {
    const p = seededProfile('rich');
    const unknown = p.inventory.filter(isUnidentified);
    expect(unknown.length).toBe(3);
    const m = identifyModel(p, unknown[0]!);
    expect(m.offered).toBe(true);
    expect(m.cost.length).toBeGreaterThan(0);
    expect(m.scrollName).toBeTruthy();
  });

  it('improve: per-level stats grow and the chamber caps the level', () => {
    const p = seededProfile('rich');
    const art = p.inventory.find((i) => isKnownArtifact(i) && (DB.artifacts.find(i.artifact)?.perLevel?.stats?.length ?? 0) > 0)!;
    const m = improveModel(p, art.uid)!;
    expect(m.cap).toBeGreaterThan(0);
    expect(m.lines.length).toBeGreaterThan(0);
    expect(m.lines[0]!.from).not.toBe(m.lines[0]!.to);
    expect(m.noNumbers).toBe(false);
    expect(improveModel(p, p.inventory.find(isUnidentified)!.uid)).toBeNull();
  });

  it('resonances: worn pair active, owned pair ready, a single half gives a hint', () => {
    const p = seededProfile('rich');
    const views = resonanceViews(p);
    const states = views.map((v) => v.state);
    expect(states).toContain('active');
    expect(states).toContain('ready');
    expect(states).toContain('hint');
    // sorted active → ready → hint
    expect(states.indexOf('active')).toBeLessThan(states.indexOf('ready'));
    expect(states.indexOf('ready')).toBeLessThan(states.indexOf('hint'));
    const hint = views.find((v) => v.state === 'hint')!;
    expect(hint.owned).toBeDefined();
    expect(hint.missing).toBeDefined();
    expect(hint.title.length).toBeGreaterThan(0);
    expect(resonanceViews(seededProfile('empty'))).toEqual([]);
  });
});
