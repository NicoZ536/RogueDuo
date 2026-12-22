/**
 * Content integrity of the item and hub content: counts required by the design, and every cross-reference
 * inside the content resolves (bases, affixes, powers, sets, materials in recipes / costs, icons, statuses,
 * projectiles, zones, summons listed in docs/CONTENT_IDS.md).
 */
import { describe, expect, it } from 'vitest';
import '@/data/content/items';
import '@/data/content/hub';
import { DB } from '@/data/registry';
import { ECONOMY } from '@/data/content/items/economy';
import { FEATURE, HUB_START_LEVELS } from '@/data/content/hub/config';
import type { EffectOp, ModBundle, StatMod } from '@/data/types';
import { ICON_GLYPHS, ICON_TINTS } from '@/shared/icons';
import { CLASS_IDS, CLASS_WEAPONS, HUB_BUILDING_IDS, RARITIES, REGION_IDS, STATUS_IDS } from '@/shared/ids';
import type { ClassId, ItemKind, WeaponFamilyId } from '@/shared/ids';
import { recipeFeature } from '@/meta/crafting';

const SUMMONS = ['summon_skelettkrieger', 'summon_skelettmagier', 'summon_knochengolem', 'summon_geist', 'summon_wolf', 'summon_baer', 'summon_rabe', 'summon_naturgeist', 'summon_dornenranke', 'summon_doppelgaenger', 'summon_lichtwaechter'];
const BOSSES = ['boss_waldhueter', 'boss_malgrath', 'boss_letzter_koenig', 'boss_ylvara', 'boss_sandverschlinger', 'boss_stimme_der_leere', 'boss_nharos'];
const TRIGGER_EVENTS = ['onHit', 'onBasicHit', 'onSkillHit', 'onCrit', 'onKill', 'onEliteKill', 'onDamaged', 'onDodge', 'onBlock', 'onShieldBreak', 'onDash', 'onCast', 'onUltimate', 'onHeal', 'onStatusApplied', 'onLowHp', 'onRoomStart', 'onRoomClear', 'onRevive', 'onAllyDowned', 'onSynergy', 'onSoulAct', 'onInterval', 'onPotion', 'onSummon', 'onMinionDeath', 'onPickup'];
/** Script ids item content may use: simulation scripts documented in the guide, and meta scripts for scrolls. */
const SIM_SCRIPTS = ['item_spawn_soul_fragment', 'item_pull'];
const META_SCRIPTS = ['meta_identify', 'meta_respec', 'meta_class_xp', 'meta_soul_xp', 'meta_reroll_affixes'];

function iconValid(icon: string): boolean {
  const [glyph, tint] = icon.split(':');
  if (!(ICON_GLYPHS as readonly string[]).includes(glyph as string)) return false;
  if (tint === undefined) return true;
  return tint in ICON_TINTS || /^#[0-9a-f]{6}$/i.test(tint);
}

function checkStats(stats: StatMod[] | undefined, where: string): void {
  for (const s of stats ?? []) {
    expect(typeof s.stat, where).toBe('string');
    expect(['add', 'inc', 'more'], where).toContain(s.op);
    expect(Number.isFinite(s.value), where).toBe(true);
    // fraction stats with base 0 must not use 'inc' (it would do nothing)
    if (s.op === 'inc') expect(['maxHp', 'armor', 'weaponDamage', 'hpRegen', 'resourceMax', 'resourceRegen', 'thorns'], `${where}: inc on ${s.stat}`).toContain(s.stat);
    if (s.stat === 'damageTaken') expect(s.op, where).toBe('more');
  }
}

function checkEffects(effects: EffectOp[] | undefined, where: string, allowMeta = false): void {
  for (const e of effects ?? []) {
    switch (e.op) {
      case 'status':
        expect(STATUS_IDS, where).toContain(e.status);
        break;
      case 'buff':
        expect(e.id.length, where).toBeGreaterThan(0);
        checkStats(e.stats, where);
        if (e.icon) expect(iconValid(e.icon), `${where} icon ${e.icon}`).toBe(true);
        break;
      case 'projectile':
        expect(DB.projectiles.has(e.proj), `${where} projectile ${e.proj}`).toBe(true);
        break;
      case 'zone':
        expect(DB.zones.has(e.zone), `${where} zone ${e.zone}`).toBe(true);
        break;
      case 'summon':
        expect(SUMMONS, where).toContain(e.summon);
        break;
      case 'script':
        expect(allowMeta ? META_SCRIPTS : SIM_SCRIPTS, `${where} script ${e.id}`).toContain(e.id);
        break;
      default:
        break;
    }
  }
}

const triggerIds = new Map<string, string>();
function checkBundle(bundle: ModBundle | undefined, where: string): void {
  if (!bundle) return;
  checkStats(bundle.stats, where);
  for (const t of bundle.triggers ?? []) {
    expect(TRIGGER_EVENTS, where).toContain(t.on);
    expect(t.id, `${where}: trigger needs an id`).toBeTruthy();
    // trigger ids are global keys for cooldowns / counters: no two sources may share one
    const prev = triggerIds.get(t.id as string);
    expect(prev === undefined || prev === where, `trigger id ${t.id} used by ${prev} and ${where}`).toBe(true);
    triggerIds.set(t.id as string, where);
    if (t.on === 'onInterval') expect(t.interval, `${where}: onInterval needs interval`).toBeGreaterThan(0);
    if (t.cond?.status) expect(STATUS_IDS).toContain(t.cond.status);
    if (t.cond?.targetStatus) expect(STATUS_IDS).toContain(t.cond.targetStatus);
    if (t.cond?.selfStatus) expect(STATUS_IDS).toContain(t.cond.selfStatus);
    expect(t.effects.length, where).toBeGreaterThan(0);
    checkEffects(t.effects, where);
  }
  for (const m of bundle.abilityMods ?? []) expect(m.ability.startsWith('slot:') || m.ability.startsWith('tag:'), `${where}: item content may only target slot:/tag: abilities`).toBe(true);
}

function kindOfBase(baseId: string): ItemKind {
  return DB.itemBases.get(baseId).kind;
}

describe('item bases', () => {
  it('has three tiers for each of the 18 weapon families with weaponDamage and a second implicit', () => {
    const families = new Set<WeaponFamilyId>();
    for (const c of CLASS_IDS) for (const f of CLASS_WEAPONS[c]) families.add(f);
    expect(families.size).toBe(18);
    for (const f of families) {
      const bases = DB.itemBases.all().filter((b) => b.weaponFamily === f);
      expect(bases.length, f).toBe(3);
      expect(bases.map((b) => b.minIlvl).sort((a, b) => (a as number) - (b as number))).toEqual([1, 20, 40]);
      for (const b of bases) {
        expect(b.kind).toBe('weapon');
        expect(b.implicit[0]?.stat).toBe('weaponDamage');
        expect(b.implicit.length).toBeGreaterThanOrEqual(2);
        expect(b.gender, b.id).toBeDefined();
      }
    }
  });

  it('has armour in three weights × two tiers per slot, 4 amulets, 5 rings and the artifact base', () => {
    for (const slot of ['helm', 'armor', 'gloves', 'boots'] as const) {
      for (const weight of ['light', 'medium', 'heavy'] as const) {
        expect(DB.itemBases.all().filter((b) => b.kind === slot && b.weight === weight).length, `${slot}/${weight}`).toBe(2);
      }
    }
    expect(DB.itemBases.all().filter((b) => b.kind === 'amulet').length).toBe(4);
    expect(DB.itemBases.all().filter((b) => b.kind === 'ring').length).toBe(5);
    expect(DB.itemBases.get(ECONOMY.artifactBase).kind).toBe('artifact');
  });

  it('uses valid icons and monotone ranges', () => {
    for (const b of DB.itemBases.all()) {
      expect(iconValid(b.icon), `${b.id} icon ${b.icon}`).toBe(true);
      for (const r of b.implicit) {
        expect(Math.abs(r.lo[0])).toBeLessThanOrEqual(Math.abs(r.lo[1]));
        expect(Math.abs(r.hi[0])).toBeLessThanOrEqual(Math.abs(r.hi[1]));
        expect(Math.abs(r.lo[1])).toBeLessThanOrEqual(Math.abs(r.hi[1]));
      }
    }
  });
});

describe('affixes', () => {
  it('has at least 70 affixes covering offense, defense, utility, class flavour and co-op', () => {
    const all = DB.affixes.all();
    expect(all.length).toBeGreaterThanOrEqual(70);
    const stats = new Set(all.map((a) => a.stat));
    for (const s of ['soulGain', 'reviveSpeed', 'critChance', 'armor', 'maxHp', 'moveSpeed', 'cdr', 'magicFind', 'minionDamage', 'healPower']) expect(stats.has(s as never), s).toBe(true);
    for (const c of CLASS_IDS) expect(all.some((a) => a.classes?.includes(c)), `class affix for ${c}`).toBe(true);
    for (const a of all) {
      expect(a.weight).toBeGreaterThan(0);
      expect(a.kinds.length).toBeGreaterThan(0);
      expect(a.kinds).not.toContain('artifact');
      expect(Math.abs(a.lo[0])).toBeLessThanOrEqual(Math.abs(a.lo[1]));
      expect(Math.abs(a.hi[0])).toBeLessThanOrEqual(Math.abs(a.hi[1]));
      expect(Math.abs(a.lo[1])).toBeLessThanOrEqual(Math.abs(a.hi[1]));
      checkStats([{ stat: a.stat, op: a.op, value: a.hi[1] }], a.id);
      if (a.type === 'suffix') expect(a.name.startsWith('des ') || a.name.startsWith('der '), a.id).toBe(true);
      else expect(/^[A-ZÄÖÜ][a-zäöüß]+$/.test(a.name) && !a.name.endsWith('e'), `${a.id}: prefix must be a declinable stem`).toBe(true);
    }
  });

  it('offers every class enough distinct stats per slot for an epic item (3 prefixes + 3 suffixes)', () => {
    for (const c of CLASS_IDS) {
      for (const kind of ['weapon', 'helm', 'armor', 'gloves', 'boots', 'amulet', 'ring'] as ItemKind[]) {
        const pool = DB.affixes.all().filter((a) => a.kinds.includes(kind) && (!a.classes || a.classes.includes(c)) && (!a.minRarity || RARITIES.indexOf(a.minRarity) <= RARITIES.indexOf('uncommon')));
        expect(new Set(pool.filter((a) => a.type === 'prefix').map((a) => a.stat)).size, `${c}/${kind} prefixes`).toBeGreaterThanOrEqual(3);
        expect(new Set(pool.filter((a) => a.type === 'suffix').map((a) => a.stat)).size, `${c}/${kind} suffixes`).toBeGreaterThanOrEqual(3);
      }
    }
  });
});

describe('uniques, powers and sets', () => {
  it('has at least 36 uniques with powers, 4 weapon uniques per class and 4 mythics', () => {
    const uniques = DB.uniques.all();
    expect(uniques.length).toBeGreaterThanOrEqual(36);
    expect(DB.legendaryPowers.size).toBeGreaterThanOrEqual(36);
    for (const c of CLASS_IDS) {
      const weapons = uniques.filter((u) => u.classes?.includes(c) && kindOfBase(u.base) === 'weapon');
      expect(weapons.length, c).toBeGreaterThanOrEqual(4);
      for (const u of weapons) expect(CLASS_WEAPONS[c]).toContain(DB.itemBases.get(u.base).weaponFamily);
    }
    const mythics = uniques.filter((u) => u.rarity === 'mythic');
    expect(mythics.length).toBeGreaterThanOrEqual(4);
    for (const m of mythics) {
      expect(m.ngPlus || (m.minDifficulty ?? 0) >= 3, `${m.id} must be gated to high difficulty / NG+`).toBe(true);
      expect(DB.legendaryPowers.get(m.power).desc).toContain('Zusatzeffekt');
    }
    // armour / jewellery uniques usable by every class
    expect(uniques.filter((u) => !u.classes && !u.set && kindOfBase(u.base) !== 'weapon').length).toBeGreaterThanOrEqual(10);
  });

  it('resolves every unique reference', () => {
    for (const u of DB.uniques.all()) {
      const base = DB.itemBases.get(u.base);
      expect(DB.legendaryPowers.has(u.power), `${u.id} power`).toBe(true);
      if (u.set) expect(DB.sets.get(u.set).pieces, u.id).toContain(u.id);
      if (u.region) expect(REGION_IDS).toContain(u.region);
      if (u.boss) expect(BOSSES).toContain(u.boss);
      expect(u.lore.length).toBeGreaterThan(10);
      const seen = new Set<string>();
      for (const id of u.fixedAffixes ?? []) {
        const a = DB.affixes.get(id);
        expect(a.kinds, `${u.id}: fixed affix ${id} must fit the base kind`).toContain(base.kind);
        expect(seen.has(a.stat), `${u.id}: duplicate stat among fixed affixes`).toBe(false);
        seen.add(a.stat);
        if (a.classes && u.classes) for (const c of u.classes) expect(a.classes, `${u.id}: fixed affix ${id} class`).toContain(c);
        if (a.classes && !u.classes) throw new Error(`${u.id}: class-restricted fixed affix ${id} on an all-class unique`);
      }
    }
  });

  it('gives every non-set power a real mechanic (trigger, ability mod or flag), not just stats', () => {
    const setPowers = new Set(DB.uniques.all().filter((u) => u.set).map((u) => u.power));
    for (const p of DB.legendaryPowers.all()) {
      checkBundle(p.bundle, p.id);
      expect(p.desc.length).toBeGreaterThan(5);
      if (setPowers.has(p.id)) continue;
      const mechanics = (p.bundle.triggers?.length ?? 0) + (p.bundle.abilityMods?.length ?? 0) + (p.bundle.flags?.length ?? 0);
      expect(mechanics, `${p.id} has no mechanic`).toBeGreaterThan(0);
    }
    // powers are mechanically distinct: no two share the same trigger signature
    const signatures = new Map<string, string>();
    for (const p of DB.legendaryPowers.all()) {
      if (setPowers.has(p.id)) continue;
      const sig = JSON.stringify([p.bundle.triggers?.map((t) => [t.on, t.cond, t.effects.map((e) => e.op)]), p.bundle.abilityMods, p.bundle.flags]);
      expect(signatures.has(sig), `${p.id} duplicates ${signatures.get(sig)}`).toBe(false);
      signatures.set(sig, p.id);
    }
  });

  it('implements Seelenschneider as specified in the design brief', () => {
    const u = DB.uniques.get('uq_seelenschneider');
    expect(u.name).toBe('Seelenschneider');
    expect(u.classes).toEqual(['vernichter']);
    const b = DB.legendaryPowers.get(u.power).bundle;
    // bonus soul damage
    expect(b.stats?.some((s) => s.stat === 'dmg_soul' && s.value > 0)).toBe(true);
    expect(b.triggers?.some((t) => t.on === 'onHit' && t.effects.some((e) => e.op === 'damage' && e.dtype === 'soul'))).toBe(true);
    // certain hits create soul fragments
    expect(b.triggers?.some((t) => t.on === 'onCrit' && t.effects.some((e) => e.op === 'script' && e.id === 'item_spawn_soul_fragment'))).toBe(true);
    // collected fragments empower the next attack
    const collect = b.triggers?.find((t) => t.on === 'onPickup');
    const buff = collect?.effects.find((e) => e.op === 'buff');
    expect(buff && buff.op === 'buff' && (buff.maxStacks ?? 0) > 1).toBe(true);
    expect(b.flags).toContain('consume_buff_on_attack:' + (buff && buff.op === 'buff' ? buff.id : ''));
    // a co-op synergy causes an extra explosion
    expect(b.triggers?.some((t) => t.on === 'onSynergy' && t.effects.some((e) => e.op === 'damage' && e.target === 'aoeTarget' && (e.radius ?? 0) > 0))).toBe(true);
  });

  it('has at least 8 sets: one per class plus two generic, with 2/4 or 2/3/5 bonuses', () => {
    const sets = DB.sets.all();
    expect(sets.length).toBeGreaterThanOrEqual(8);
    for (const c of CLASS_IDS) expect(sets.filter((s) => s.classes?.length === 1 && s.classes[0] === c).length, c).toBe(1);
    expect(sets.filter((s) => !s.classes).length).toBeGreaterThanOrEqual(2);
    for (const s of sets) {
      const counts = s.bonuses.map((b) => b.count);
      expect(counts[0]).toBe(2);
      expect(counts).toEqual(counts.slice().sort((a, b) => a - b));
      expect(Math.max(...counts)).toBeLessThanOrEqual(s.pieces.length);
      const slots = new Set<string>();
      for (const id of s.pieces) {
        const u = DB.uniques.get(id);
        expect(u.set).toBe(s.id);
        expect(u.classes).toEqual(s.classes);
        slots.add(kindOfBase(u.base));
      }
      // all pieces can be worn together (rings may appear twice)
      const rings = s.pieces.filter((id) => kindOfBase(DB.uniques.get(id).base) === 'ring').length;
      expect(slots.size + Math.max(0, rings - 1), s.id).toBe(s.pieces.length);
      expect(rings).toBeLessThanOrEqual(2);
      for (const b of s.bonuses) {
        checkBundle(b.bundle, `${s.id}(${b.count})`);
        expect(b.desc.startsWith(`(${b.count})`)).toBe(true);
      }
    }
  });
});

describe('artifacts', () => {
  it('has at least 28 artifacts including the five named ones, perLevel scaling and unidentified ones', () => {
    const arts = DB.artifacts.all();
    expect(arts.length).toBeGreaterThanOrEqual(28);
    const names = arts.map((a) => a.name);
    for (const n of ['Blutkristall', 'Zeitlinse', 'Fluch des Königs', 'Spiegel der Seelen', 'Leere Krone']) expect(names).toContain(n);
    expect(arts.filter((a) => a.needsIdentify).length).toBeGreaterThanOrEqual(4);
    for (const a of arts) {
      expect(iconValid(a.icon), `${a.id} icon ${a.icon}`).toBe(true);
      expect(a.maxLevel).toBeGreaterThanOrEqual(1);
      expect(a.perLevel, `${a.id} perLevel`).toBeDefined();
      expect(RARITIES).toContain(a.rarity);
      if (a.region) expect(REGION_IDS).toContain(a.region);
      checkBundle(a.bundle, a.id);
      checkBundle(a.perLevel, a.id + '.perLevel');
      expect((a.bundle.triggers?.length ?? 0) + (a.bundle.flags?.length ?? 0), `${a.id} needs a mechanic`).toBeGreaterThan(0);
    }
  });

  it('has at least 6 resonance pairs, each declared on exactly one side', () => {
    const pairs = DB.artifacts.all().filter((a) => a.resonance);
    expect(pairs.length).toBeGreaterThanOrEqual(6);
    for (const a of pairs) {
      const partner = DB.artifacts.get(a.resonance!.with);
      expect(partner.id).not.toBe(a.id);
      expect(partner.resonance?.with === a.id, `${a.id} <-> ${partner.id} declared twice`).toBe(false);
      checkBundle(a.resonance!.bundle, a.id + '.resonance');
    }
  });

  it('covers the unusual mechanics from the brief', () => {
    const all = DB.artifacts.all();
    const has = (pred: (b: ModBundle) => boolean): boolean => all.some((a) => pred(a.bundle));
    expect(has((b) => !!b.triggers?.some((t) => t.on === 'onDash' && t.effects.some((e) => e.op === 'damage')))).toBe(true); // dash explodes
    expect(has((b) => !!b.triggers?.some((t) => t.on === 'onHeal' && t.effects.some((e) => e.op === 'damage')))).toBe(true); // healing deals damage
    expect(has((b) => !!b.flags?.includes('minions_inherit_onhit'))).toBe(true); // summons inherit abilities
    expect(has((b) => !!b.triggers?.some((t) => t.on === 'onCrit' && t.effects.some((e) => e.op === 'projectile')))).toBe(true); // crits spawn missiles
    expect(has((b) => !!b.stats?.some((s) => s.stat === 'soulGain' && s.value >= 0.2))).toBe(true); // soul energy charges faster
  });
});

describe('smithing, consumables, materials, recipes, loot tables', () => {
  const materialIds = (): Set<string> => new Set(DB.materials.all().map((m) => m.id));

  it('has enchants and weapon mods with valid costs and bundles', () => {
    expect(DB.enchants.size).toBeGreaterThanOrEqual(14);
    expect(DB.weaponMods.size).toBeGreaterThanOrEqual(14);
    const mats = materialIds();
    for (const e of DB.enchants.all()) {
      checkBundle(e.bundle, e.id);
      expect(e.kinds.length).toBeGreaterThan(0);
      expect(e.cost.gold).toBeGreaterThan(0);
      for (const id of Object.keys(e.cost.materials)) expect(mats.has(id), `${e.id} material ${id}`).toBe(true);
      expect(e.requiresSmithLevel ?? 1).toBeLessThanOrEqual(5);
    }
    const allFamilies = new Set<string>(Object.values(CLASS_WEAPONS).flat());
    for (const m of DB.weaponMods.all()) {
      checkBundle(m.bundle, m.id);
      for (const f of m.families ?? []) expect(allFamilies.has(f), `${m.id} family ${f}`).toBe(true);
      for (const id of Object.keys(m.cost.materials)) expect(mats.has(id), `${m.id} material ${id}`).toBe(true);
      // weapon mods need the smith level that unlocks them
      expect(m.requiresSmithLevel ?? 1).toBeGreaterThanOrEqual(3);
    }
    // every weapon family has at least three mods to choose from
    for (const f of allFamilies) expect(DB.weaponMods.all().filter((m) => !m.families || m.families.includes(f as WeaponFamilyId)).length, f).toBeGreaterThanOrEqual(3);
  });

  it('has potions (incl. the default), elixirs and scrolls', () => {
    const all = DB.consumables.all();
    expect(all.filter((c) => c.kind === 'potion').length).toBeGreaterThanOrEqual(6);
    expect(all.filter((c) => c.kind === 'elixir').length).toBeGreaterThanOrEqual(10);
    expect(all.filter((c) => c.kind === 'scroll').length).toBeGreaterThanOrEqual(3);
    expect(DB.consumables.get('potion_heal').kind).toBe('potion');
    expect(ECONOMY.defaultPotion).toBe('potion_heal');
    for (const c of all) {
      expect(iconValid(c.icon), `${c.id} icon ${c.icon}`).toBe(true);
      if (c.kind === 'potion') {
        expect(c.effects?.length, c.id).toBeGreaterThan(0);
        expect(c.cooldown, c.id).toBeGreaterThan(0);
        checkEffects(c.effects, c.id);
      } else if (c.kind === 'elixir') {
        expect(c.bundle, c.id).toBeDefined();
        checkBundle(c.bundle, c.id);
      } else {
        checkEffects(c.effects, c.id, true);
      }
    }
  });

  it('has generic material tiers and two materials per region', () => {
    for (const r of RARITIES) expect(DB.materials.all().some((m) => !m.region && m.rarity === r), `generic ${r}`).toBe(true);
    for (const region of REGION_IDS) expect(DB.materials.all().filter((m) => m.region === region).length, region).toBe(2);
    for (const m of DB.materials.all()) expect(iconValid(m.icon), `${m.id} icon ${m.icon}`).toBe(true);
  });

  it('resolves every recipe reference and gates recipes consistently with the building features', () => {
    const mats = materialIds();
    const byBuilding = { smith: 0, alchemist: 0, artifact: 0 } as Record<string, number>;
    for (const r of DB.recipes.all()) {
      byBuilding[r.building] = (byBuilding[r.building] ?? 0) + 1;
      expect(r.requiresLevel).toBeGreaterThanOrEqual(1);
      expect(r.requiresLevel).toBeLessThanOrEqual(5);
      for (const id of Object.keys(r.cost.materials)) expect(mats.has(id), `${r.id} material ${id}`).toBe(true);
      const o = r.output;
      if (o.t === 'item') {
        if (o.base) expect(DB.itemBases.has(o.base)).toBe(true);
        if (o.unique) expect(DB.uniques.has(o.unique), `${r.id} unique`).toBe(true);
      } else if (o.t === 'consumable') expect(DB.consumables.has(o.id), `${r.id} consumable`).toBe(true);
      else if (o.t === 'material') expect(mats.has(o.id), `${r.id} output`).toBe(true);
      else if (o.id) expect(DB.artifacts.has(o.id), `${r.id} artifact`).toBe(true);
      // the feature the meta layer checks must be unlocked at the recipe's building level
      const feature = recipeFeature(r);
      if (feature) {
        const building = DB.hubBuildings.get(r.building);
        const unlockedAt = building.levels.find((l) => l.unlocks.includes(feature))?.level;
        expect(unlockedAt, `${r.id}: feature ${feature} not offered by ${r.building}`).toBeDefined();
        expect(unlockedAt as number, `${r.id}: feature ${feature}`).toBeLessThanOrEqual(r.requiresLevel);
      }
    }
    expect(byBuilding.smith).toBeGreaterThanOrEqual(10);
    expect(byBuilding.alchemist).toBeGreaterThanOrEqual(15);
    expect(byBuilding.artifact).toBeGreaterThanOrEqual(5);
    // every craftable consumable except the default potion has a recipe
    for (const c of DB.consumables.all()) {
      if (c.id === ECONOMY.defaultPotion) continue;
      expect(DB.recipes.all().some((r) => r.output.t === 'consumable' && r.output.id === c.id), `recipe for ${c.id}`).toBe(true);
    }
  });

  it('has exactly the loot tables of the id convention', () => {
    const categories = ['swarmer', 'melee', 'armored', 'ranged', 'caster', 'summoner', 'assassin', 'brute', 'support', 'bomber', 'turret'];
    const expected = [...categories.map((c) => `loot_${c}`), 'loot_elite', 'loot_miniboss', 'loot_boss', 'loot_chest', 'loot_chest_rich', 'loot_prop', 'loot_secret'].sort();
    expect(DB.lootTables.all().map((t) => t.id)).toEqual(expected);
    const mats = materialIds();
    for (const t of DB.lootTables.all()) {
      expect(t.itemChance).toBeGreaterThanOrEqual(0);
      expect(t.itemChance).toBeLessThanOrEqual(1);
      expect(t.gold[0]).toBeLessThanOrEqual(t.gold[1]);
      expect(Object.values(t.rarityWeights).reduce((a, b) => a + (b ?? 0), 0)).toBeGreaterThan(0);
      for (const m of t.materials ?? []) {
        expect(mats.has(m.id), `${t.id} material ${m.id}`).toBe(true);
        expect(DB.materials.get(m.id).region, `${t.id}: tables only drop generic materials`).toBeUndefined();
        expect(m.count[0]).toBeLessThanOrEqual(m.count[1]);
      }
    }
    // bosses always drop at least rare
    expect(DB.lootTables.get('loot_boss').rarityWeights.common).toBeUndefined();
    expect(DB.lootTables.get('loot_boss').rarityWeights.uncommon).toBeUndefined();
  });

  it('references only existing ids in the economy config', () => {
    const mats = materialIds();
    for (const r of RARITIES) for (const e of ECONOMY.salvage[r]) expect(mats.has(e.id), `salvage ${r}`).toBe(true);
    expect(mats.has(ECONOMY.salvageArtifact.id)).toBe(true);
    expect(ECONOMY.upgrade.length).toBe(10);
    for (const u of ECONOMY.upgrade) for (const m of u.materials) expect(mats.has(m.id)).toBe(true);
    expect(mats.has(ECONOMY.artifactUpgrade.material)).toBe(true);
    expect(mats.has(ECONOMY.artifactUpgrade.highMaterial.id)).toBe(true);
    expect(DB.consumables.get(ECONOMY.identifyScroll).kind).toBe('scroll');
    for (const c of CLASS_IDS as readonly ClassId[]) for (const id of ECONOMY.starterArmor[c]) expect(DB.itemBases.has(id), `starter ${c}`).toBe(true);
  });

  it('registers projectiles and zones for item effects with the item_ prefix', () => {
    for (const p of DB.projectiles.all()) expect(p.id.startsWith('item_')).toBe(true);
    for (const z of DB.zones.all()) {
      expect(z.id.startsWith('item_')).toBe(true);
      checkEffects(z.enemyTick, z.id);
      checkEffects(z.allyTick, z.id);
    }
  });
});

describe('hub buildings', () => {
  it('defines seven buildings with five levels, NPC ids, costs and feature keys', () => {
    const npcs: Record<string, string> = { smith: 'npc_brannok', alchemist: 'npc_ysolde', artifact: 'npc_orrin', library: 'npc_selma', training: 'npc_reva', portal: 'npc_ilm', trophy: 'npc_fenn' };
    const mats = new Set(DB.materials.all().map((m) => m.id));
    expect(DB.hubBuildings.all().map((b) => b.id).sort()).toEqual([...HUB_BUILDING_IDS].sort());
    const offered = new Set<string>();
    for (const b of DB.hubBuildings.all()) {
      expect(b.npc).toBe(npcs[b.id]);
      expect(iconValid(b.icon)).toBe(true);
      expect(b.levels.map((l) => l.level)).toEqual([1, 2, 3, 4, 5]);
      let prevGold = -1;
      for (const l of b.levels) {
        expect(l.unlocks.length, `${b.id} L${l.level} unlocks`).toBeGreaterThan(0);
        for (const key of l.unlocks) {
          expect(key.startsWith(b.id + '.'), `${key} must be namespaced with the building id`).toBe(true);
          expect(offered.has(key), `${key} unlocked twice`).toBe(false);
          offered.add(key);
        }
        expect(l.cost.gold).toBeGreaterThanOrEqual(prevGold);
        prevGold = l.cost.gold;
        for (const id of Object.keys(l.cost.materials)) expect(mats.has(id), `${b.id} L${l.level} material ${id}`).toBe(true);
        if (l.level >= 3) expect(l.requiresFlag, `${b.id} L${l.level} needs a story gate`).toBeTruthy();
        if (l.requiresFlag) expect(/^(seal_[1-7]_restored|exp_[a-z]{2}_exp[1-3]_done|ngplus_unlocked)$/.test(l.requiresFlag), l.requiresFlag).toBe(true);
        checkBundle(l.bundle, `${b.id}.L${l.level}`);
      }
      // buildings that exist from the start are free at level 1
      if (HUB_START_LEVELS[b.id] >= 1) expect(b.levels[0]?.cost.gold).toBe(0);
    }
    // every feature constant is offered by some building level (ladder keys by at least one step)
    for (const key of Object.values(FEATURE)) {
      expect([...offered].some((k) => k === key || k.startsWith(key + '.')), `feature ${key} is never unlocked`).toBe(true);
    }
  });
});
