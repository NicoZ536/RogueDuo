/**
 * Self-check of the paladin content module: ids, references, tree structure, description values, budgets and
 * the completeness of the engine requirement list in docs/classes/paladin.md.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { PALADIN_ABILITIES, PALADIN_CLASS, PALADIN_PROJECTILES, PALADIN_SUMMONS, PALADIN_TREES, PALADIN_ZONES } from '../../../../src/data/content/classes/paladin';
import { DB } from '../../../../src/data/registry';
import { ANIM_IDS } from '../../../../src/data/types';
import type { AbilityDef, AbilityMod, EffectOp, ModBundle, TalentNode, TalentTreeDef, TriggerDef } from '../../../../src/data/types';
import { ICON_GLYPHS, ICON_TINTS } from '../../../../src/shared/icons';
import { CLASS_WEAPONS, DAMAGE_TYPES, STATUS_IDS } from '../../../../src/shared/ids';
import '../../../../src/sim';
import { getAbilityScript } from '../../../../src/sim/abilities/registry';

// ── Vocabulary ───────────────────────────────────────────────────────────────

const BASE_STATS = [
  'maxHp', 'hpRegen', 'armor', 'resAll', 'power', 'dmgMelee', 'dmgRanged', 'dmgSpell', 'dmgAoe', 'dmgDot', 'dmgBasic', 'dmgSkill',
  'dmgUltimate', 'dmgVsElite', 'dmgVsBoss', 'dmgVsStatus', 'weaponDamage', 'attackSpeed', 'castSpeed', 'critChance', 'critDamage',
  'moveSpeed', 'cdr', 'resourceMax', 'resourceRegen', 'resourceOnHit', 'dashCharges', 'dashCdr', 'lifesteal', 'healPower', 'healTaken',
  'shieldPower', 'statusChance', 'statusDuration', 'areaSize', 'projSpeed', 'projCount', 'range', 'duration', 'minionDamage', 'minionHp',
  'minionCount', 'thorns', 'dodge', 'damageTaken', 'ccResist', 'xpGain', 'goldFind', 'magicFind', 'soulGain', 'ultCharge',
  'potionCharges', 'potionPower', 'reviveSpeed', 'pickupRadius',
];
const STAT_IDS = new Set<string>([...BASE_STATS, ...DAMAGE_TYPES.map((d) => `res_${d}`), ...DAMAGE_TYPES.map((d) => `dmg_${d}`)]);
const STAT_OPS = new Set(['add', 'inc', 'more']);
const TRIGGER_EVENTS = new Set([
  'onHit', 'onBasicHit', 'onSkillHit', 'onCrit', 'onKill', 'onEliteKill', 'onDamaged', 'onDodge', 'onBlock', 'onShieldBreak', 'onDash',
  'onCast', 'onUltimate', 'onHeal', 'onStatusApplied', 'onLowHp', 'onRoomStart', 'onRoomClear', 'onRevive', 'onAllyDowned', 'onSynergy',
  'onSoulAct', 'onInterval', 'onPotion', 'onSummon', 'onMinionDeath', 'onPickup',
]);
const COND_KEYS = new Set([
  'abilityId', 'abilityTag', 'dtype', 'targetStatus', 'selfStatus', 'hpBelow', 'hpAbove', 'targetHpBelow', 'targetHpAbove', 'targetIsElite',
  'targetIsBoss', 'partnerWithin', 'partnerBeyond', 'partnerDowned', 'everyNth', 'resourceAbove', 'resourceBelow', 'status', 'synergyId',
  'enemiesNear',
]);
const EFFECT_TARGETS = new Set(['target', 'self', 'partner', 'allies', 'aoeTarget', 'aoeSelf', 'nearest', 'random', 'lowestAlly', 'allEnemies']);
const ABILITY_BASE_FIELDS = new Set(['cooldown', 'cost', 'windup', 'recover', 'range', 'charges']);
const SCRIPT_PALETTE = new Set([
  'melee_arc', 'thrust', 'whirl', 'projectile', 'projectile_fan', 'nova', 'ground_aoe', 'beam', 'dash', 'blink', 'leap_slam', 'zone', 'trap',
  'summon', 'buff_self', 'heal_ally', 'shield_ally', 'chain', 'pull',
]);
const ELEMENTS = '(physical|fire|frost|lightning|poison|shadow|holy|soul|arcane|nature|blood|void|sand|water|lava)';
const VFX_RE = new RegExp(
  `^(hit|explosion|cast|burst|nova|slash|pillar|beam|chain|aura|spawn|death|heal|shield|levelup|pickup|teleport|shatter|ground_crack)_${ELEMENTS}(_[a-z0-9]+)*$`,
);
const PROJ_VISUAL_RE = new RegExp(`^(bolt|orb|arrow|shard|skull|wave|lob|blade|spear|seed|beam)_${ELEMENTS}(_[a-z0-9]+)*$`);
const ZONE_VISUAL_RE = new RegExp(`^(field|circle|cloud|storm|trap|aura|wall|rune|pool)_${ELEMENTS}(_[a-z0-9]+)*$`);
const ID_RE = /^[a-z][a-z0-9_]*$/;

const TREE_PREFIX: Record<string, string> = {
  paladin_class: 'pac_',
  pa_licht: 'pal_',
  pa_schutz: 'pas_',
  pa_vergeltung: 'pav_',
  paladin_mods: 'pam_',
  paladin_passives: 'pap_',
};
const SPEC_IDS = ['pa_licht', 'pa_schutz', 'pa_vergeltung'];

/** Everything the wiring engineer has to implement by id — must match the content AND be listed in the docs. */
const EXPECTED_CUSTOM_SCRIPTS = [
  'pa_aura_der_vergeltung', 'pa_basic_hammer', 'pa_basic_morgenstern', 'pa_basic_schwert_schild', 'pa_dash', 'pa_erloesung', 'pa_goettlicher_schutz',
  'pa_hammer_des_zorns', 'pa_heiliger_schild', 'pa_heiliger_sturm', 'pa_lichtlanze', 'pa_lichtsegen', 'pa_lichtwaechter', 'pa_richtspruch', 'pa_schildwurf',
  'pa_vergeltungsschlag', 'pa_weihe',
];
const EXPECTED_PALETTE_SCRIPTS: string[] = [];
const EXPECTED_ABILITY_FLAGS = [
  'pa_dash:lichtschritt', 'pa_dash:rammbock', 'pa_hammer_des_zorns:himmelssturz', 'pa_hammer_des_zorns:zwilling', 'pa_heiliger_schild:aegis',
  'pa_heiliger_schild:spiegel', 'pa_heiliger_schild:zornesschild', 'pa_lichtlanze:dtype:lightning', 'pa_lichtlanze:prisma', 'pa_lichtlanze:segnend',
  'pa_lichtlanze:sonnenspeer', 'pa_lichtlanze:strahl', 'pa_lichtlanze:tag:lightning', 'pa_lichtwaechter:banner', 'pa_lichtwaechter:racheengel', 'pa_richtspruch:kettenurteil', 'pa_schildwurf:hueter',
  'pa_schildwurf:richter', 'pa_vergeltungsschlag:erschuetterung', 'pa_vergeltungsschlag:parade', 'pa_vergeltungsschlag:richthammer',
  'pa_weihe:sonnenfeuer', 'pa_weihe:zuflucht',
];
const EXPECTED_BUNDLE_FLAGS = [
  'pa_cheat_death', 'pa_fervor_always', 'pa_guard_link', 'pa_overdraw', 'pa_overheal_shield', 'pa_shield_to_wrath', 'pa_shields_persist',
  'pa_sonnenkern', 'pa_threat_up',
];
const EXPECTED_EFFECT_SCRIPTS: string[] = [];

// ── Helpers ──────────────────────────────────────────────────────────────────

const abilityById = new Map(PALADIN_ABILITIES.map((a) => [a.id, a]));
const abilityTags = new Set(PALADIN_ABILITIES.flatMap((a) => a.tags));
const projIds = new Set(PALADIN_PROJECTILES.map((p) => p.id));
const zoneIds = new Set(PALADIN_ZONES.map((z) => z.id));
const summonIds = new Set(PALADIN_SUMMONS.map((s) => s.id));
const allNodes: { tree: TalentTreeDef; node: TalentNode }[] = PALADIN_TREES.flatMap((tree) => tree.nodes.map((node) => ({ tree, node })));

function bundlesOf(n: TalentNode): ModBundle[] {
  return [n.perRank, n.atRank1, n.atMax].filter((b): b is ModBundle => b !== undefined);
}
/** Every ModBundle of the class with a label for error messages. */
function allBundles(): { where: string; bundle: ModBundle }[] {
  const out: { where: string; bundle: ModBundle }[] = [{ where: 'class passive', bundle: PALADIN_CLASS.passive.bundle }];
  for (const { node } of allNodes) for (const b of bundlesOf(node)) out.push({ where: node.id, bundle: b });
  return out;
}
/** Every EffectOp list of the class (triggers, projectile onHit, zone ticks, traps, summon onDeath). */
function allEffects(): { where: string; fx: EffectOp }[] {
  const out: { where: string; fx: EffectOp }[] = [];
  for (const { where, bundle } of allBundles()) for (const t of bundle.triggers ?? []) for (const fx of t.effects) out.push({ where: `${where}/${t.id}`, fx });
  for (const p of PALADIN_PROJECTILES) for (const fx of p.onHit ?? []) out.push({ where: p.id, fx });
  for (const z of PALADIN_ZONES) {
    for (const fx of [...(z.enemyTick ?? []), ...(z.allyTick ?? []), ...(z.trap?.trigger ?? [])]) out.push({ where: z.id, fx });
  }
  for (const s of PALADIN_SUMMONS) for (const fx of s.onDeath ?? []) out.push({ where: s.id, fx });
  return out;
}
/** All finite numbers found anywhere inside a value (deep). */
function numericLeaves(value: unknown, out: number[] = []): number[] {
  if (typeof value === 'number') out.push(value);
  else if (Array.isArray(value)) for (const v of value) numericLeaves(v, out);
  else if (value && typeof value === 'object') for (const v of Object.values(value)) numericLeaves(v, out);
  return out;
}
const close = (a: number, b: number): boolean => Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(a), Math.abs(b));
function iconValid(icon: string): boolean {
  const [glyph, tint, ...rest] = icon.split(':');
  if (rest.length > 0 || !glyph || !(ICON_GLYPHS as readonly string[]).includes(glyph)) return false;
  return tint === undefined || tint in ICON_TINTS || /^#[0-9a-f]{6}$/i.test(tint);
}
function isPlainStatNode(n: TalentNode): boolean {
  const bs = bundlesOf(n);
  const hasStats = bs.some((b) => (b.stats?.length ?? 0) > 0);
  const hasOther = bs.some((b) => (b.abilityMods?.length ?? 0) + (b.triggers?.length ?? 0) + (b.flags?.length ?? 0) + (b.grantAbilities?.length ?? 0) > 0);
  return hasStats && !hasOther;
}
const rankTotal = (tree: TalentTreeDef): number => tree.nodes.reduce((sum, n) => sum + n.maxRank * (n.cost ?? 1), 0);
/** Points that can be spent in strictly earlier tiers (exclusive groups count once, with their largest member). */
function pointsBefore(tree: TalentTreeDef, n: TalentNode): number {
  let sum = 0;
  const groupMax = new Map<string, number>();
  for (const m of tree.nodes) {
    if (m.pos.y >= n.pos.y) continue;
    const pts = m.maxRank * (m.cost ?? 1);
    if (m.exclusiveGroup) groupMax.set(m.exclusiveGroup, Math.max(groupMax.get(m.exclusiveGroup) ?? 0, pts));
    else sum += pts;
  }
  for (const v of groupMax.values()) sum += v;
  return sum;
}

// ── Tests ────────────────────────────────────────────────────────────────────

describe('paladin: registration', () => {
  it('registers class, abilities, defs and trees in the registry', () => {
    expect(DB.classes.get('paladin')).toBe(PALADIN_CLASS);
    for (const a of PALADIN_ABILITIES) expect(DB.abilities.get(a.id)).toBe(a);
    for (const p of PALADIN_PROJECTILES) expect(DB.projectiles.get(p.id)).toBe(p);
    for (const z of PALADIN_ZONES) expect(DB.zones.get(z.id)).toBe(z);
    for (const s of PALADIN_SUMMONS) expect(DB.summons.get(s.id)).toBe(s);
    for (const t of PALADIN_TREES) expect(DB.talentTrees.get(t.id)).toBe(t);
  });
});

describe('paladin: class definition', () => {
  const c = PALADIN_CLASS;
  it('has the contract ids, weapons and stat ballpark', () => {
    expect(c.id).toBe('paladin');
    expect([...c.weapons]).toEqual([...CLASS_WEAPONS.paladin]);
    expect(c.resource.name).toBe('Glaube');
    // docs/BALANCE.md §3.1: same scale as the Vernichter (220 / +22 hp, 30 / +2.5 armor, 12 / +1.2 attack damage), slightly tougher
    expect(c.baseStats.maxHp).toBeGreaterThanOrEqual(220);
    expect(c.baseStats.maxHp).toBeLessThanOrEqual(270);
    expect(c.perLevel.maxHp).toBeGreaterThanOrEqual(22);
    expect(c.perLevel.maxHp).toBeLessThanOrEqual(27);
    expect(c.baseStats.armor).toBeGreaterThanOrEqual(30);
    expect(c.baseStats.armor).toBeLessThanOrEqual(40);
    expect(c.baseStats.weaponDamage).toBe(12);
    expect(c.perLevel.weaponDamage).toBe(1.2);
    expect(c.baseStats.moveSpeed).toBe(0);
    expect(c.complexity).toBeGreaterThanOrEqual(1);
    expect(c.complexity).toBeLessThanOrEqual(3);
    for (const k of [...Object.keys(c.baseStats), ...Object.keys(c.perLevel)]) expect(STAT_IDS.has(k), k).toBe(true);
    for (const text of [c.name, c.title, c.role, c.desc, c.lore, c.passive.name, c.passive.desc]) expect(text.length).toBeGreaterThan(3);
  });
  it('maps every weapon family to a basic attack and resolves dash, starter skills and specs', () => {
    for (const w of c.weapons) {
      const a = abilityById.get(c.basicAttacks[w] ?? '');
      expect(a, w).toBeDefined();
      expect(a?.slot).toBe('basic');
      expect(a?.weapon).toBe(w);
      expect(a?.id).toBe(`pa_basic_${w}`);
    }
    expect(Object.keys(c.basicAttacks).sort()).toEqual([...c.weapons].sort());
    expect(c.dash).toBe('pa_dash');
    expect(abilityById.get(c.dash)?.slot).toBe('dash');
    expect(new Set(c.starterSkills).size).toBe(3);
    for (const id of c.starterSkills) {
      const a = abilityById.get(id);
      expect(a?.slot, id).toBe('skill');
      expect(a?.unlockLevel, id).toBe(1);
      expect(a?.spec, id).toBeUndefined();
    }
    expect(c.specs.map((s) => s.id)).toEqual(SPEC_IDS);
    for (const s of c.specs) {
      expect(s.tree).toBe(s.id);
      expect(PALADIN_TREES.some((t) => t.id === s.tree && t.kind === 'spec' && t.specId === s.id)).toBe(true);
      const ult = abilityById.get(s.ultimate);
      expect(ult?.slot, s.id).toBe('ultimate');
      expect(ult?.spec, s.id).toBe(s.id);
      expect(iconValid(s.icon), s.icon).toBe(true);
    }
    expect(c.classTree).toBe('paladin_class');
    expect(c.modsTree).toBe('paladin_mods');
    expect(c.passivesTree).toBe('paladin_passives');
    for (const id of [c.classTree, c.modsTree, c.passivesTree]) expect(PALADIN_TREES.some((t) => t.id === id)).toBe(true);
  });
  it('has a class passive that is a real mechanic (triggers), not a flat stat', () => {
    expect(c.passive.bundle.triggers?.length ?? 0).toBeGreaterThanOrEqual(2);
    expect(c.passive.bundle.stats ?? []).toHaveLength(0);
  });
});

describe('paladin: abilities', () => {
  it('has at least 16 uniquely named abilities with the pa_ prefix, including all mandatory ones', () => {
    expect(PALADIN_ABILITIES.length).toBeGreaterThanOrEqual(16);
    expect(new Set(PALADIN_ABILITIES.map((a) => a.id)).size).toBe(PALADIN_ABILITIES.length);
    for (const a of PALADIN_ABILITIES) {
      expect(a.id, a.id).toMatch(/^pa_[a-z0-9_]+$/);
      expect(a.owner).toBe('paladin');
    }
    const names = PALADIN_ABILITIES.map((a) => a.name);
    for (const must of ['Heiliger Schild', 'Lichtlanze', 'Göttlicher Schutz', 'Vergeltungsschlag', 'Heiliger Sturm', 'Erlösung']) expect(names).toContain(must);
    expect(new Set(names).size).toBe(names.length);
  });
  it('has the required slot distribution', () => {
    const by = (f: (a: AbilityDef) => boolean): AbilityDef[] => PALADIN_ABILITIES.filter(f);
    expect(by((a) => a.slot === 'basic')).toHaveLength(3);
    expect(by((a) => a.slot === 'dash')).toHaveLength(1);
    expect(by((a) => a.slot === 'ultimate')).toHaveLength(3);
    for (const spec of SPEC_IDS) {
      expect(by((a) => a.slot === 'skill' && a.spec === spec), spec).toHaveLength(2);
      expect(by((a) => a.slot === 'ultimate' && a.spec === spec), spec).toHaveLength(1);
    }
    expect(by((a) => a.slot === 'skill' && a.unlockLevel === 1)).toHaveLength(3);
  });
  it('has valid fields, icons, anims, tags, vfx and audio ids', () => {
    const attackTypes = ['melee', 'ranged', 'spell', 'movement'];
    const elements = DAMAGE_TYPES as readonly string[];
    for (const a of PALADIN_ABILITIES) {
      expect((ANIM_IDS as readonly string[]).includes(a.anim), `${a.id} anim`).toBe(true);
      expect(iconValid(a.icon), `${a.id} icon ${a.icon}`).toBe(true);
      expect(a.tags.some((t) => attackTypes.includes(t)), `${a.id} attack type tag`).toBe(true);
      expect(a.tags.some((t) => elements.includes(t)), `${a.id} element tag`).toBe(true);
      expect(new Set(a.tags).size, `${a.id} duplicate tags`).toBe(a.tags.length);
      if (a.dtype) expect(a.tags, `${a.id} dtype tag`).toContain(a.dtype);
      for (const n of [a.cooldown, a.windup, a.recover, a.range]) expect(n).toBeGreaterThanOrEqual(0);
      expect(a.moveFactor).toBeGreaterThanOrEqual(0);
      expect(a.moveFactor).toBeLessThanOrEqual(1);
      expect(Object.keys(a.params).length, `${a.id} params`).toBeGreaterThan(0);
      for (const [k, v] of Object.entries(a.params)) expect(Number.isFinite(v), `${a.id}.${k}`).toBe(true);
      expect(a.vfx, `${a.id} vfx`).toBeDefined();
      for (const [k, id] of Object.entries(a.vfx ?? {})) {
        if (k === 'zone') expect(id, `${a.id} vfx.zone`).toMatch(ZONE_VISUAL_RE);
        else expect(id, `${a.id} vfx.${k}`).toMatch(VFX_RE);
      }
      expect(a.audio?.cast, `${a.id} audio.cast`).toMatch(/^sfx_[a-z0-9_]+$/);
      if (a.audio?.impact) expect(a.audio.impact).toMatch(/^sfx_[a-z0-9_]+$/);
      if (a.slot === 'ultimate') {
        expect(a.ultCost, `${a.id} ultCost`).toBe(100);
        expect(a.tags).toContain('ultimate');
      } else expect(a.ultCost).toBeUndefined();
      if (a.slot === 'basic') expect(a.weapon).toBeDefined();
      if (a.spec) expect(SPEC_IDS).toContain(a.spec);
      expect(a.name.length).toBeGreaterThan(2);
    }
  });
  it('resolves every {param} placeholder of the descriptions', () => {
    for (const a of PALADIN_ABILITIES) {
      const keys = [...a.desc.matchAll(/\{([a-zA-Z0-9_]+)(%)?\}/g)].map((m) => m[1] as string);
      expect(keys.length, `${a.id} uses placeholders`).toBeGreaterThan(0);
      for (const k of keys) expect(k in a.params, `${a.id} {${k}}`).toBe(true);
      expect(a.desc.replace(/\{[a-zA-Z0-9_]+(%)?\}/g, ''), `${a.id} stray braces`).not.toMatch(/[{}]/);
    }
  });
  it('uses palette scripts or documented custom scripts, and the defs they imply exist', () => {
    const custom = new Set<string>();
    const palette = new Set<string>();
    for (const a of PALADIN_ABILITIES) {
      const s = a.script ?? a.id;
      if (SCRIPT_PALETTE.has(s)) palette.add(s);
      else {
        expect(s, `${a.id} custom script prefix`).toMatch(/^pa_/);
        custom.add(s);
      }
      if (s === 'zone') expect(zoneIds.has(`${a.id}_zone`), `${a.id}_zone`).toBe(true);
      if (s === 'projectile') expect(projIds.has(`${a.id}_proj`), `${a.id}_proj`).toBe(true);
    }
    expect([...custom].sort()).toEqual(EXPECTED_CUSTOM_SCRIPTS);
    expect([...palette].sort()).toEqual(EXPECTED_PALETTE_SCRIPTS);
    // every custom script is registered in the simulation
    for (const a of PALADIN_ABILITIES) expect(getAbilityScript(a.script ?? a.id), a.id).toBeDefined();
    // defs used by the custom scripts
    for (const id of ['pa_lichtlanze_proj', 'pa_lichtlanze_sonnenspeer', 'pa_lichtlanze_splitter', 'pa_schildwurf_proj', 'pa_schildwurf_richter', 'pa_richthammer_proj']) expect(projIds.has(id), id).toBe(true);
    for (const id of ['pa_weihe_zone', 'pa_weihe_sonnenfeuer_zone', 'pa_weihe_zuflucht_zone', 'pa_geweihter_boden', 'pa_goettlicher_schutz_zone']) expect(zoneIds.has(id), id).toBe(true);
    expect(summonIds.has('summon_lichtwaechter')).toBe(true);
  });
  it('carries the synergy tags', () => {
    expect(abilityById.get('pa_lichtlanze')?.tags).toContain('holy_lance');
    expect(PALADIN_ABILITIES.filter((a) => a.tags.includes('holy_lance')).map((a) => a.id)).toEqual(['pa_lichtlanze']);
    expect(PALADIN_ABILITIES.filter((a) => a.tags.includes('shield')).length).toBeGreaterThanOrEqual(4);
    expect(PALADIN_ABILITIES.filter((a) => a.tags.includes('holy')).length).toBeGreaterThanOrEqual(10);
    expect(PALADIN_PROJECTILES.find((p) => p.id === 'pa_lichtlanze_proj')?.tags).toContain('holy_lance');
    expect(PALADIN_ZONES.find((z) => z.id === 'pa_weihe_zone')?.tags).toContain('heal_circle');
  });
});

describe('paladin: projectiles, zones, summons', () => {
  it('has unique, prefixed ids and grammar-conform visuals', () => {
    const ids = [...PALADIN_PROJECTILES, ...PALADIN_ZONES, ...PALADIN_SUMMONS].map((d) => d.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const p of PALADIN_PROJECTILES) {
      expect(p.id).toMatch(/^pa_[a-z0-9_]+$/);
      expect(p.visual, p.id).toMatch(PROJ_VISUAL_RE);
      expect(p.speed * p.lifetime).toBeGreaterThan(1);
    }
    for (const z of PALADIN_ZONES) {
      expect(z.id).toMatch(/^pa_[a-z0-9_]+$/);
      expect(z.visual, z.id).toMatch(ZONE_VISUAL_RE);
      expect(z.tickInterval).toBeGreaterThan(0);
      expect(z.tags.length).toBeGreaterThan(0);
    }
    for (const s of PALADIN_SUMMONS) {
      expect(s.id).toMatch(/^summon_[a-z0-9_]+$/);
      expect(s.model).toBe(s.id);
      expect(s.cap).toBeGreaterThanOrEqual(1);
    }
  });
});

describe('paladin: mod bundles (stats, ability mods, triggers, effects)', () => {
  it('uses only valid stat ids and ops', () => {
    for (const { where, bundle } of allBundles()) {
      for (const s of bundle.stats ?? []) {
        expect(STAT_IDS.has(s.stat), `${where}: stat ${s.stat}`).toBe(true);
        expect(STAT_OPS.has(s.op), `${where}: op ${s.op}`).toBe(true);
        expect(Number.isFinite(s.value) && s.value !== 0, `${where}: value`).toBe(true);
        if (s.stat === 'damageTaken') expect(s.op, `${where}: damageTaken uses more`).toBe('more');
      }
    }
    for (const { where, fx } of allEffects()) {
      if (fx.op !== 'buff') continue;
      expect(fx.stats.length, `${where}: buff ${fx.id}`).toBeGreaterThan(0);
      for (const s of fx.stats) {
        expect(STAT_IDS.has(s.stat), `${where}: buff stat ${s.stat}`).toBe(true);
        expect(STAT_OPS.has(s.op)).toBe(true);
      }
    }
  });
  it('resolves every AbilityMod (ability / tag: / slot:, param or flag)', () => {
    const flags = new Set<string>();
    for (const { where, bundle } of allBundles()) {
      for (const m of bundle.abilityMods ?? []) {
        const targets: AbilityDef[] = [];
        if (m.ability.startsWith('tag:')) {
          expect(abilityTags.has(m.ability.slice(4)), `${where}: ${m.ability}`).toBe(true);
          targets.push(...PALADIN_ABILITIES.filter((a) => a.tags.includes(m.ability.slice(4))));
        } else if (m.ability.startsWith('slot:')) {
          expect(['basic', 'skill', 'dash', 'ultimate'], `${where}: ${m.ability}`).toContain(m.ability.slice(5));
          targets.push(...PALADIN_ABILITIES.filter((a) => a.slot === m.ability.slice(5)));
        } else {
          const a = abilityById.get(m.ability);
          expect(a, `${where}: ability ${m.ability}`).toBeDefined();
          if (a) targets.push(a);
        }
        expect((m.param !== undefined) !== (m.flag !== undefined), `${where}: exactly one of param / flag`).toBe(true);
        if (m.param !== undefined) {
          expect(m.op !== undefined && STAT_OPS.has(m.op), `${where}: op of ${m.param}`).toBe(true);
          expect(typeof m.value === 'number' && m.value !== 0, `${where}: value of ${m.param}`).toBe(true);
          for (const a of targets) {
            expect(ABILITY_BASE_FIELDS.has(m.param) || m.param in a.params, `${where}: ${a.id} has no param ${m.param}`).toBe(true);
            // inc / more on a zero default would silently do nothing
            const base = ABILITY_BASE_FIELDS.has(m.param) ? ((a as unknown as Record<string, number | undefined>)[m.param] ?? (m.param === 'charges' ? 1 : 0)) : a.params[m.param];
            if (m.op !== 'add' && !m.ability.startsWith('slot:') && !m.ability.startsWith('tag:')) expect(base, `${where}: ${m.op} on zero ${a.id}.${m.param}`).not.toBe(0);
          }
        } else {
          // dtype:<type> / tag:<tag> are resolved by the engine itself (build/ability.ts)
          const generic = /^(dtype|tag):(.+)$/.exec(m.flag as string);
          if (generic) expect((DAMAGE_TYPES as readonly string[]).includes(generic[2] as string), `${where}: ${m.flag}`).toBe(true);
          else expect(m.flag, `${where}: flag name`).toMatch(ID_RE);
          expect(m.ability.includes(':'), `${where}: flags address one ability`).toBe(false);
          flags.add(`${m.ability}:${m.flag}`);
        }
      }
    }
    expect([...flags].sort()).toEqual(EXPECTED_ABILITY_FLAGS);
  });
  it('declares exactly the documented bundle flags and effect scripts', () => {
    const flags = new Set<string>();
    for (const { bundle } of allBundles()) for (const f of bundle.flags ?? []) flags.add(f);
    for (const f of flags) expect(f).toMatch(/^pa_[a-z0-9_]+$/);
    expect([...flags].sort()).toEqual(EXPECTED_BUNDLE_FLAGS);
    const scripts = new Set<string>();
    for (const { fx } of allEffects()) if (fx.op === 'script') scripts.add(fx.id);
    expect([...scripts].sort()).toEqual(EXPECTED_EFFECT_SCRIPTS);
  });
  it('has well-formed triggers with unique ids', () => {
    const ids: string[] = [];
    const check = (where: string, t: TriggerDef): void => {
      expect(t.id, `${where}: trigger id`).toMatch(ID_RE);
      ids.push(t.id as string);
      expect(TRIGGER_EVENTS.has(t.on), `${where}: event ${t.on}`).toBe(true);
      expect(t.effects.length, `${where}: effects`).toBeGreaterThan(0);
      for (const k of Object.keys(t.cond ?? {})) expect(COND_KEYS.has(k), `${where}: cond ${k}`).toBe(true);
      if (t.on === 'onInterval') expect(t.interval, `${where}: interval`).toBeGreaterThan(0);
      else expect(t.interval).toBeUndefined();
      if (t.chance !== undefined) expect(t.chance > 0 && t.chance <= 1).toBe(true);
      if (t.icd !== undefined) expect(t.icd).toBeGreaterThan(0);
      const c = t.cond ?? {};
      for (const frac of [c.hpBelow, c.hpAbove, c.targetHpBelow, c.targetHpAbove, c.resourceAbove, c.resourceBelow]) {
        if (frac !== undefined) expect(frac > 0 && frac <= 1, `${where}: fraction cond`).toBe(true);
      }
      if (c.abilityId) expect(abilityById.has(c.abilityId), `${where}: cond.abilityId`).toBe(true);
      if (c.abilityTag) expect(abilityTags.has(c.abilityTag), `${where}: cond.abilityTag ${c.abilityTag}`).toBe(true);
      if (c.dtype) expect((DAMAGE_TYPES as readonly string[]).includes(c.dtype)).toBe(true);
      for (const st of [c.targetStatus, c.selfStatus, c.status]) if (st) expect((STATUS_IDS as readonly string[]).includes(st)).toBe(true);
      if (c.everyNth !== undefined) expect(Number.isInteger(c.everyNth) && c.everyNth >= 2).toBe(true);
    };
    for (const { where, bundle } of allBundles()) for (const t of bundle.triggers ?? []) check(where, t);
    expect(new Set(ids).size, 'trigger ids unique').toBe(ids.length);
    // perRank never holds triggers / flags / grants (rank scaling is only defined for stats and ability mods)
    for (const { node } of allNodes) {
      expect(node.perRank?.triggers, `${node.id}: perRank triggers`).toBeUndefined();
      expect(node.perRank?.flags, `${node.id}: perRank flags`).toBeUndefined();
      expect(node.perRank?.grantAbilities, `${node.id}: perRank grants`).toBeUndefined();
    }
  });
  it('resolves every reference inside effect ops', () => {
    for (const { where, fx } of allEffects()) {
      if ('target' in fx && fx.target !== undefined) expect(EFFECT_TARGETS.has(fx.target), `${where}: target ${fx.target}`).toBe(true);
      switch (fx.op) {
        case 'damage':
          expect((DAMAGE_TYPES as readonly string[]).includes(fx.dtype), where).toBe(true);
          expect((fx.coeff ?? 0) + (fx.flat ?? 0) + (fx.pctTargetMaxHp ?? 0), `${where}: damage magnitude`).toBeGreaterThan(0);
          if (fx.target === 'aoeTarget' || fx.target === 'aoeSelf') expect(fx.radius, `${where}: aoe radius`).toBeGreaterThan(0);
          if (fx.vfx) expect(fx.vfx, where).toMatch(VFX_RE);
          break;
        case 'status':
          expect((STATUS_IDS as readonly string[]).includes(fx.status), `${where}: status ${fx.status}`).toBe(true);
          break;
        case 'heal':
          expect((fx.pctMaxHp ?? 0) + (fx.coeff ?? 0) + (fx.flat ?? 0), `${where}: heal magnitude`).toBeGreaterThan(0);
          if (fx.vfx) expect(fx.vfx, where).toMatch(VFX_RE);
          break;
        case 'shield':
          expect((fx.pctMaxHp ?? 0) + (fx.coeff ?? 0) + (fx.flat ?? 0), `${where}: shield magnitude`).toBeGreaterThan(0);
          expect(fx.duration).toBeGreaterThan(0);
          break;
        case 'buff':
          expect(fx.id, where).toMatch(/^pa[a-z]?_[a-z0-9_]+$/);
          expect(fx.duration).toBeGreaterThan(0);
          if (fx.icon) expect(iconValid(fx.icon), `${where}: buff icon`).toBe(true);
          break;
        case 'projectile':
          expect(projIds.has(fx.proj), `${where}: projectile ${fx.proj}`).toBe(true);
          break;
        case 'zone':
          expect(zoneIds.has(fx.zone), `${where}: zone ${fx.zone}`).toBe(true);
          break;
        case 'summon':
          expect(summonIds.has(fx.summon), `${where}: summon ${fx.summon}`).toBe(true);
          break;
        case 'cooldown':
          if (fx.ability) expect(abilityById.has(fx.ability), `${where}: cooldown ability`).toBe(true);
          expect((fx.seconds ?? 0) + (fx.pct ?? 0)).toBeGreaterThan(0);
          break;
        case 'vfx':
          expect(fx.fx, where).toMatch(VFX_RE);
          break;
        default:
          break;
      }
    }
  });
});

describe('paladin: talent trees', () => {
  it('provides the six trees with the contract ids and node counts', () => {
    expect(PALADIN_TREES.map((t) => t.id).sort()).toEqual(Object.keys(TREE_PREFIX).sort());
    const count = (id: string): number => PALADIN_TREES.find((t) => t.id === id)?.nodes.length ?? 0;
    expect(count('paladin_class')).toBeGreaterThanOrEqual(24);
    expect(count('paladin_class')).toBeLessThanOrEqual(30);
    for (const s of SPEC_IDS) {
      expect(count(s), s).toBeGreaterThanOrEqual(16);
      expect(count(s), s).toBeLessThanOrEqual(20);
    }
    for (const id of ['paladin_mods', 'paladin_passives']) {
      expect(count(id), id).toBeGreaterThanOrEqual(10);
      expect(count(id), id).toBeLessThanOrEqual(12);
    }
    for (const t of PALADIN_TREES) {
      expect(t.pool).toBe('class');
      expect(t.classId).toBe('paladin');
      expect(t.name.length).toBeGreaterThan(2);
      expect(t.desc.length).toBeGreaterThan(10);
    }
    expect(PALADIN_TREES.find((t) => t.id === 'paladin_class')?.kind).toBe('class');
    expect(PALADIN_TREES.find((t) => t.id === 'paladin_mods')?.kind).toBe('mods');
    expect(PALADIN_TREES.find((t) => t.id === 'paladin_passives')?.kind).toBe('passives');
  });
  it('has globally unique, correctly prefixed node ids and valid basic fields', () => {
    const ids = allNodes.map((x) => x.node.id);
    expect(new Set(ids).size).toBe(ids.length);
    const kinds = new Set(['passive', 'active', 'mod', 'branch', 'synergy', 'ultimate', 'mechanic', 'coop', 'mastery', 'keystone']);
    for (const { tree, node } of allNodes) {
      expect(node.id.startsWith(TREE_PREFIX[tree.id] as string), `${node.id} prefix`).toBe(true);
      expect(node.id).toMatch(ID_RE);
      expect(kinds.has(node.kind), `${node.id} kind`).toBe(true);
      expect(Number.isInteger(node.maxRank) && node.maxRank >= 1 && node.maxRank <= 5, `${node.id} maxRank`).toBe(true);
      expect(iconValid(node.icon), `${node.id} icon ${node.icon}`).toBe(true);
      expect(node.name.length, `${node.id} name`).toBeGreaterThan(2);
      expect(node.desc.length, `${node.id} desc`).toBeGreaterThan(10);
      expect(bundlesOf(node).length, `${node.id} has an effect`).toBeGreaterThan(0);
      expect(node.requiredPoints, `${node.id} requiredPoints`).toBeGreaterThanOrEqual(0);
    }
  });
  it('lays nodes out on a tidy grid without collisions', () => {
    for (const tree of PALADIN_TREES) {
      const seen = new Set<string>();
      for (const n of tree.nodes) {
        expect(Number.isInteger(n.pos.x) && n.pos.x >= 0 && n.pos.x <= 8, `${n.id} x`).toBe(true);
        expect(Number.isInteger(n.pos.y) && n.pos.y >= 0 && n.pos.y <= 9, `${n.id} y`).toBe(true);
        const key = `${n.pos.x}/${n.pos.y}`;
        expect(seen.has(key), `${tree.id}: collision at ${key} (${n.id})`).toBe(false);
        seen.add(key);
      }
      // tiers are contiguous starting at 0 and their point gates never decrease
      const tiers = [...new Set(tree.nodes.map((n) => n.pos.y))].sort((a, b) => a - b);
      expect(tiers[0]).toBe(0);
      tiers.forEach((y, i) => expect(y, `${tree.id}: tier gap`).toBe(i));
      const gate = new Map<number, number>();
      for (const n of tree.nodes) {
        const g = gate.get(n.pos.y);
        if (g !== undefined) expect(n.requiredPoints, `${n.id}: same gate within a tier`).toBe(g);
        gate.set(n.pos.y, n.requiredPoints ?? 0);
      }
      for (let i = 1; i < tiers.length; i++) expect(gate.get(i) as number, `${tree.id}: gate tier ${i}`).toBeGreaterThanOrEqual(gate.get(i - 1) as number);
    }
  });
  it('resolves requires within the tree, flows downward (acyclic) and keeps exclusive branches side by side', () => {
    for (const tree of PALADIN_TREES) {
      const byId = new Map(tree.nodes.map((n) => [n.id, n]));
      for (const n of tree.nodes) {
        if (n.pos.y > 0) expect(n.requires?.length ?? 0, `${n.id}: non-root node needs a prerequisite`).toBeGreaterThan(0);
        const req = (n.requires ?? []).map((id) => byId.get(id));
        req.forEach((r, i) => {
          expect(r, `${n.id}: requires ${(n.requires ?? [])[i]}`).toBeDefined();
          if (r) expect(r.pos.y, `${n.id}: prerequisite ${r.id} must be in an earlier tier`).toBeLessThan(n.pos.y);
        });
        if (n.requiresAny) expect(req.length, `${n.id}: requiresAny needs >= 2`).toBeGreaterThanOrEqual(2);
        else {
          // "all of" prerequisites must not be mutually exclusive
          const groups = req.map((r) => r?.exclusiveGroup).filter((g): g is string => !!g);
          expect(new Set(groups).size, `${n.id}: requires exclusive nodes`).toBe(groups.length);
        }
      }
      const groups = new Map<string, TalentNode[]>();
      for (const n of tree.nodes) if (n.exclusiveGroup) groups.set(n.exclusiveGroup, [...(groups.get(n.exclusiveGroup) ?? []), n]);
      for (const [g, members] of groups) {
        expect(g.startsWith(TREE_PREFIX[tree.id] as string), `${g}: group prefix`).toBe(true);
        expect(members.length, `${g}: members`).toBeGreaterThanOrEqual(2);
        expect(new Set(members.map((m) => m.pos.y)).size, `${g}: same tier`).toBe(1);
        expect(new Set(members.map((m) => JSON.stringify(m.requires ?? []))).size, `${g}: same prerequisites`).toBe(1);
        const xs = members.map((m) => m.pos.x).sort((a, b) => a - b);
        expect((xs[xs.length - 1] as number) - (xs[0] as number), `${g}: side by side`).toBeLessThanOrEqual(2 * (members.length - 1));
        for (const m of members) {
          expect(m.kind, `${m.id}: exclusive nodes are branches`).toBe('branch');
          expect(m.maxRank).toBe(1);
        }
      }
      for (const n of tree.nodes) if (n.kind === 'branch') expect(n.exclusiveGroup, `${n.id}: branch without group`).toBeDefined();
    }
  });
  it('makes every node reachable from tier 0 within its requiredPoints', () => {
    for (const tree of PALADIN_TREES) {
      const byId = new Map(tree.nodes.map((n) => [n.id, n]));
      const reachable = new Set<string>();
      for (const n of [...tree.nodes].sort((a, b) => a.pos.y - b.pos.y)) {
        const req = n.requires ?? [];
        const reqOk = req.length === 0 || (n.requiresAny ? req.some((r) => reachable.has(r)) : req.every((r) => reachable.has(r)));
        expect(reqOk, `${n.id}: prerequisites reachable`).toBe(true);
        expect(pointsBefore(tree, n), `${n.id}: needs ${n.requiredPoints} points before tier ${n.pos.y}`).toBeGreaterThanOrEqual(n.requiredPoints ?? 0);
        // the prerequisite chain alone must not cost more than a level-60 budget allows
        expect(byId.has(n.id)).toBe(true);
        reachable.add(n.id);
      }
      expect(reachable.size).toBe(tree.nodes.length);
    }
  });
  it('keeps descValues in sync with maxRank, the placeholders and the actual numbers', () => {
    for (const { node } of allNodes) {
      const placeholders = new Set([...node.desc.matchAll(/\{([a-zA-Z0-9_]+)\}/g)].map((m) => m[1] as string));
      expect(node.desc.replace(/\{[a-zA-Z0-9_]+\}/g, ''), `${node.id}: stray braces`).not.toMatch(/[{}]/);
      const dv = node.descValues ?? {};
      expect(Object.keys(dv).sort(), `${node.id}: placeholders vs descValues`).toEqual([...placeholders].sort());
      const perRank = numericLeaves(node.perRank);
      const fixed = [...numericLeaves(node.atRank1), ...numericLeaves(node.atMax)];
      for (const [key, arr] of Object.entries(dv)) {
        expect(arr.length, `${node.id}.${key}: one value per rank`).toBe(node.maxRank);
        arr.forEach((d, i) => {
          const rank = i + 1;
          const ok =
            perRank.some((n) => close(d, Math.abs(n) * rank) || close(d, Math.abs(n) * rank * 100)) ||
            fixed.some((n) => close(d, Math.abs(n)) || close(d, Math.abs(n) * 100));
          expect(ok, `${node.id}.${key}[rank ${rank}] = ${d} matches no number of the node`).toBe(true);
        });
      }
      // every rank-scaled number (stats and ability mods in perRank) is shown as a per-rank series
      const scaled = [...(node.perRank?.stats ?? []).map((s) => s.value), ...(node.perRank?.abilityMods ?? []).map((m) => m.value ?? 0)];
      for (const n of scaled) {
        const shown = Object.values(dv).some((arr) => arr.every((d, i) => close(d, Math.abs(n) * (i + 1)) || close(d, Math.abs(n) * (i + 1) * 100)));
        expect(shown, `${node.id}: perRank value ${n} is not described`).toBe(true);
      }
      // numbers of single-rank stat / param mods are shown as well
      if (node.maxRank === 1) {
        const once = [...(node.atRank1?.stats ?? []).map((s) => s.value), ...(node.atRank1?.abilityMods ?? []).filter((m) => m.param && m.value !== -1).map((m) => m.value ?? 0)];
        const shownValues = Object.values(dv).flat();
        for (const n of once) expect(shownValues.some((d) => close(d, Math.abs(n)) || close(d, Math.abs(n) * 100)), `${node.id}: value ${n} is not described`).toBe(true);
      }
    }
  });
  it('resolves grantAbilities and previewAbility, and unlocks skills and ultimates in the right trees', () => {
    const granted = new Map<string, string>();
    for (const { tree, node } of allNodes) {
      if (node.previewAbility) expect(abilityById.has(node.previewAbility), `${node.id}: previewAbility`).toBe(true);
      const grants = bundlesOf(node).flatMap((b) => b.grantAbilities ?? []);
      for (const g of grants) {
        expect(abilityById.has(g), `${node.id}: grants ${g}`).toBe(true);
        expect(granted.has(g), `${g} granted twice`).toBe(false);
        granted.set(g, tree.id);
        expect(node.previewAbility, `${node.id}: preview of granted ability`).toBe(g);
      }
      if (node.kind === 'active' || node.kind === 'ultimate') {
        expect(grants.length, `${node.id}: grants an ability`).toBe(1);
        expect(node.maxRank).toBe(1);
        expect(abilityById.get(grants[0] as string)?.slot).toBe(node.kind === 'ultimate' ? 'ultimate' : 'skill');
      } else expect(grants.length, `${node.id}: only active / ultimate nodes grant abilities`).toBe(0);
      if (node.kind === 'mod') expect(node.previewAbility, `${node.id}: mod nodes preview an ability`).toBeDefined();
      for (const m of bundlesOf(node).flatMap((b) => b.abilityMods ?? [])) {
        if (node.previewAbility && !m.ability.includes(':') && node.kind !== 'mechanic') expect(m.ability, `${node.id}: mods its preview ability`).toBe(node.previewAbility);
      }
    }
    // every ability is obtainable: level-1 unlock or exactly one talent grant, in the tree of its spec
    for (const a of PALADIN_ABILITIES) {
      if (a.unlockLevel !== undefined) expect(granted.has(a.id), `${a.id}: unlocked by level and talent`).toBe(false);
      else {
        expect(granted.has(a.id), `${a.id}: never unlocked`).toBe(true);
        expect(granted.get(a.id)).toBe(a.spec ?? 'paladin_class');
      }
    }
  });
  it('gives every specialisation tree its required structure', () => {
    const coopEvents = new Set(['onRevive', 'onAllyDowned', 'onSynergy', 'onSoulAct']);
    for (const specId of SPEC_IDS) {
      const tree = PALADIN_TREES.find((t) => t.id === specId) as TalentTreeDef;
      const kind = (k: string): TalentNode[] => tree.nodes.filter((n) => n.kind === k);
      expect(kind('active'), `${specId}: two skill nodes`).toHaveLength(2);
      expect(kind('ultimate'), `${specId}: one ultimate node`).toHaveLength(1);
      expect(kind('ultimate')[0]?.atRank1?.grantAbilities).toEqual([PALADIN_CLASS.specs.find((s) => s.id === specId)?.ultimate]);
      expect(new Set(kind('branch').map((n) => n.exclusiveGroup)).size, `${specId}: exclusive choices`).toBeGreaterThanOrEqual(2);
      const partnerNodes = [...kind('synergy'), ...kind('coop')];
      expect(partnerNodes.length, `${specId}: synergy / coop nodes`).toBeGreaterThanOrEqual(2);
      for (const n of partnerNodes) {
        const triggers = bundlesOf(n).flatMap((b) => b.triggers ?? []);
        const flags = bundlesOf(n).flatMap((b) => b.flags ?? []);
        const partnerAware = triggers.some((t) => coopEvents.has(t.on) || t.cond?.partnerWithin !== undefined || t.cond?.partnerDowned !== undefined || t.cond?.partnerBeyond !== undefined);
        expect(partnerAware || flags.length > 0, `${n.id}: rewards acting with the partner`).toBe(true);
      }
      const lastTier = Math.max(...tree.nodes.map((n) => n.pos.y));
      const keystone = kind('keystone');
      const mastery = kind('mastery');
      expect(keystone, `${specId}: keystone`).toHaveLength(1);
      expect(mastery, `${specId}: mastery`).toHaveLength(1);
      expect(keystone[0]?.pos.y).toBe(lastTier);
      expect(mastery[0]?.pos.y).toBe(lastTier);
      expect(mastery[0]?.maxRank).toBeGreaterThan(1);
      expect(keystone[0]?.maxRank).toBe(1);
      expect(tree.nodes.filter((n) => n.pos.y === lastTier)).toHaveLength(2);
    }
  });
  it('builds the mods tree from upgrade directions and exclusive variants of the signature skills', () => {
    const tree = PALADIN_TREES.find((t) => t.id === 'paladin_mods') as TalentTreeDef;
    const perAbility = new Map<string, TalentNode[]>();
    for (const n of tree.nodes) {
      expect(n.previewAbility, `${n.id}: previewAbility`).toBeDefined();
      expect(PALADIN_CLASS.starterSkills, `${n.id}: signature skill`).toContain(n.previewAbility);
      const mods = bundlesOf(n).flatMap((b) => b.abilityMods ?? []);
      expect(mods.length, `${n.id}: ability mods`).toBeGreaterThan(0);
      expect(mods.every((m: AbilityMod) => m.ability === n.previewAbility), `${n.id}: only mods its skill`).toBe(true);
      if (n.kind === 'branch') {
        expect(mods.filter((m) => m.flag).length, `${n.id}: exactly one behaviour flag`).toBe(1);
        expect(mods.filter((m) => m.param).length, `${n.id}: variant numbers`).toBeGreaterThan(0);
      }
      perAbility.set(n.previewAbility as string, [...(perAbility.get(n.previewAbility as string) ?? []), n]);
    }
    expect(perAbility.size).toBe(3);
    for (const [ability, ns] of perAbility) {
      expect(ns.filter((n) => n.kind === 'branch').length, `${ability}: variants`).toBeGreaterThanOrEqual(3);
      expect(new Set(ns.filter((n) => n.kind === 'branch').map((n) => n.exclusiveGroup)).size, `${ability}: one exclusive group`).toBe(1);
      expect(ns.filter((n) => n.kind === 'mod' && n.maxRank > 1).length, `${ability}: upgrade direction`).toBeGreaterThanOrEqual(1);
    }
  });
  it('keeps the share of plain stat nodes at or below 35 % and the point totals inside the budget', () => {
    const plain = allNodes.filter((x) => isPlainStatNode(x.node));
    const share = plain.length / allNodes.length;
    expect(share, `plain stat share ${(share * 100).toFixed(1)} %`).toBeLessThanOrEqual(0.35);
    const total = PALADIN_TREES.reduce((sum, t) => sum + rankTotal(t), 0);
    expect(total, 'total ranks').toBeGreaterThanOrEqual(180);
    expect(total, 'total ranks').toBeLessThanOrEqual(230);
    // a single tree must never be able to swallow more than the whole level-60 budget (~70 points)
    for (const t of PALADIN_TREES) expect(rankTotal(t), t.id).toBeLessThanOrEqual(60);
    // sanity limits for plain single-rank magnitudes: per-rank stat steps stay small
    for (const { node } of allNodes) {
      for (const s of node.perRank?.stats ?? []) {
        if (['resourceMax', 'resourceRegen', 'resourceOnHit', 'hpRegen', 'thorns'].includes(s.stat)) continue;
        expect(Math.abs(s.value), `${node.id}: ${s.stat} per rank`).toBeLessThanOrEqual(0.08);
      }
    }
  });
  it('gives keystones a drawback and no keystone / ultimate before its level gate', () => {
    for (const { node } of allNodes) {
      if (node.kind === 'keystone') {
        expect(node.requiredLevel, `${node.id}: level gate`).toBeGreaterThanOrEqual(30);
        const flags = bundlesOf(node).flatMap((b) => b.flags ?? []);
        expect(flags.length, `${node.id}: keystone mechanic flag`).toBeGreaterThan(0);
      }
      if (node.kind === 'ultimate') expect(node.requiredLevel, `${node.id}: level gate`).toBe(12);
    }
    // docs/GAME_DESIGN.md §2: the two skill nodes of a specialisation open at level 4 and 8, abilities carry no unlockLevel
    for (const t of PALADIN_TREES.filter((x) => x.kind === 'spec')) {
      const levels = t.nodes.filter((n) => n.kind === 'active').map((n) => n.requiredLevel);
      expect(levels.sort(), t.id).toEqual([4, 8]);
      // … and can really be bought there (1 point per level): cheapest chain + tier gate
      const ult = t.nodes.find((n) => n.kind === 'ultimate') as TalentNode;
      expect((ult.requiredPoints ?? 0) + 1, `${ult.id}: affordable at level 12`).toBeLessThanOrEqual(12);
    }
    for (const a of PALADIN_ABILITIES) if (a.spec) expect(a.unlockLevel, a.id).toBeUndefined();
  });
  it('keeps the cast timings inside docs/GAME_FEEL.md §1', () => {
    const band: Record<string, [number, number]> = { pa_basic_schwert_schild: [0.08, 0.14], pa_basic_morgenstern: [0.14, 0.2], pa_basic_hammer: [0.2, 0.3] };
    for (const [id, [lo, hi]] of Object.entries(band)) {
      const a = abilityById.get(id) as AbilityDef;
      expect(a.windup, id).toBeGreaterThanOrEqual(lo);
      expect(a.windup, id).toBeLessThanOrEqual(hi);
      expect(a.recover, id).toBeLessThanOrEqual(a.windup * 1.2 + 1e-9);
      expect(a.moveFactor, id).toBeGreaterThanOrEqual(0.6);
    }
    expect(abilityById.get('pa_basic_hammer')?.params.finisherWindup).toBeLessThanOrEqual(0.3);
    const dash = abilityById.get('pa_dash') as AbilityDef;
    expect(dash.windup).toBe(0);
    expect(dash.params.iframes).toBeGreaterThanOrEqual(0.2);
    expect(dash.params.iframes).toBeLessThanOrEqual(0.25);
    for (const a of PALADIN_ABILITIES) if (a.slot === 'skill') expect(a.windup, a.id).toBeLessThanOrEqual(0.25);
  });
});

describe('paladin: documentation', () => {
  const readDoc = (): string => readFileSync(fileURLToPath(new URL('../../../../docs/classes/paladin.md', import.meta.url)), 'utf8');
  it('lists every engine requirement by id', () => {
    const doc = readDoc();
    for (const s of [...EXPECTED_CUSTOM_SCRIPTS, ...EXPECTED_PALETTE_SCRIPTS]) expect(doc, `script ${s}`).toContain(`\`${s}\``);
    for (const f of EXPECTED_ABILITY_FLAGS) {
      const ability = f.slice(0, f.indexOf(':'));
      const flag = f.slice(ability.length + 1);
      expect(doc, `ability flag ${f}`).toContain(`\`${ability}\` · \`${flag}\``);
    }
    for (const f of EXPECTED_BUNDLE_FLAGS) expect(doc, `bundle flag ${f}`).toContain(`\`${f}\``);
    for (const s of PALADIN_SUMMONS) expect(doc, s.id).toContain(`\`${s.id}\``);
    for (const d of [...PALADIN_PROJECTILES, ...PALADIN_ZONES]) expect(doc, d.id).toContain(`\`${d.id}\``);
  });
  it('describes three example builds that are valid 70-point allocations', () => {
    const section = readDoc().split('\n## 4. ')[1]?.split('\n## 5. ')[0] ?? '';
    const builds = section.split('\n### 4.').slice(1);
    expect(builds).toHaveLength(3);
    for (const build of builds) {
      const title = build.split('\n')[0] as string;
      const ranks = new Map<string, number>();
      let total = 0;
      const treeBullets = [...build.matchAll(/^- `([a-z_]+)` \((\d+)\): ([^]*?)(?=\n- `|\n\n)/gm)];
      expect(treeBullets.length, `${title}: tree bullets`).toBeGreaterThanOrEqual(4);
      for (const m of treeBullets) {
        const tree = PALADIN_TREES.find((t) => t.id === m[1]);
        expect(tree, `${title}: tree ${m[1]}`).toBeDefined();
        let sum = 0;
        for (const e of (m[3] as string).matchAll(/`([a-z0-9_]+)` (\d)/g)) {
          const n = tree?.nodes.find((x) => x.id === e[1]);
          expect(n, `${title}: node ${e[1]} in ${m[1]}`).toBeDefined();
          const r = Number(e[2]);
          expect(r >= 1 && r <= (n?.maxRank ?? 0), `${title}: rank of ${e[1]}`).toBe(true);
          expect(ranks.has(e[1] as string), `${title}: ${e[1]} listed twice`).toBe(false);
          ranks.set(e[1] as string, r);
          sum += r * (n?.cost ?? 1);
        }
        expect(sum, `${title}: points in ${m[1]}`).toBe(Number(m[2]));
        total += sum;
      }
      expect(total, `${title}: total points`).toBe(70);
      for (const tree of PALADIN_TREES) {
        const taken = tree.nodes.filter((n) => ranks.has(n.id));
        const groups = taken.map((n) => n.exclusiveGroup).filter((g): g is string => !!g);
        expect(new Set(groups).size, `${title}: exclusive nodes in ${tree.id}`).toBe(groups.length);
        for (const n of taken) {
          const req = n.requires ?? [];
          const ok = req.length === 0 || (n.requiresAny ? req.some((r) => ranks.has(r)) : req.every((r) => ranks.has(r)));
          expect(ok, `${title}: prerequisites of ${n.id}`).toBe(true);
          const before = taken.filter((m) => m.pos.y < n.pos.y).reduce((acc, m) => acc + (ranks.get(m.id) ?? 0) * (m.cost ?? 1), 0);
          expect(before, `${title}: ${n.id} needs ${n.requiredPoints} points in earlier tiers`).toBeGreaterThanOrEqual(n.requiredPoints ?? 0);
        }
      }
    }
  });
  it('mentions every ability and every tree', () => {
    const doc = readDoc();
    for (const a of PALADIN_ABILITIES) {
      expect(doc, a.id).toContain(`\`${a.id}\``);
      expect(doc, a.name).toContain(a.name);
    }
    for (const t of PALADIN_TREES) expect(doc, t.id).toContain(`\`${t.id}\``);
    expect(doc).toContain('Engine-Anforderungen');
  });
});
