/**
 * Self-check of the Druidin class content (data contract only — no simulation involved).
 * Imports the class module (which self-registers) and the registry, plus the shared id vocabularies.
 */
import { describe, expect, it } from 'vitest';
import { DB } from '../../../../src/data/registry';
import {
  DRUIDIN_ABILITIES,
  DRUIDIN_ABILITY_SCRIPTS,
  DRUIDIN_BUFF_IDS,
  DRUIDIN_BUNDLE_FLAGS,
  DRUIDIN_CLASS,
  DRUIDIN_EFFECT_SCRIPTS,
  DRUIDIN_EXAMPLE_BUILDS,
  DRUIDIN_PRIMITIVE_SCRIPTS,
  DRUIDIN_PROJECTILES,
  DRUIDIN_SUMMONS,
  DRUIDIN_TREES,
  DRUIDIN_WIRING,
  DRUIDIN_ZONES,
} from '../../../../src/data/content/classes/druidin';
import { ANIM_IDS } from '../../../../src/data/types';
import type { AbilityDef, AbilityMod, EffectOp, ModBundle, StatMod, TalentNode, TalentTreeDef, TriggerDef } from '../../../../src/data/types';
import { CLASS_WEAPONS, DAMAGE_TYPES, STATUS_IDS } from '../../../../src/shared/ids';
import { ICON_GLYPHS, ICON_TINTS } from '../../../../src/shared/icons';

// ─────────────────────────────────────────────────────────────────────────────
// Vocabularies
// ─────────────────────────────────────────────────────────────────────────────

const STAT_IDS = new Set<string>([
  'maxHp', 'hpRegen', 'armor', 'resAll', 'power', 'dmgMelee', 'dmgRanged', 'dmgSpell', 'dmgAoe', 'dmgDot', 'dmgBasic',
  'dmgSkill', 'dmgUltimate', 'dmgVsElite', 'dmgVsBoss', 'dmgVsStatus', 'weaponDamage', 'attackSpeed', 'castSpeed',
  'critChance', 'critDamage', 'moveSpeed', 'cdr', 'resourceMax', 'resourceRegen', 'resourceOnHit', 'dashCharges',
  'dashCdr', 'lifesteal', 'healPower', 'healTaken', 'shieldPower', 'statusChance', 'statusDuration', 'areaSize',
  'projSpeed', 'projCount', 'range', 'duration', 'minionDamage', 'minionHp', 'minionCount', 'thorns', 'dodge',
  'damageTaken', 'ccResist', 'xpGain', 'goldFind', 'magicFind', 'soulGain', 'ultCharge', 'potionCharges',
  'potionPower', 'reviveSpeed', 'pickupRadius',
  ...DAMAGE_TYPES.map((d) => `res_${d}`),
  ...DAMAGE_TYPES.map((d) => `dmg_${d}`),
]);
const STAT_OPS = new Set(['add', 'inc', 'more']);
/** Flat base stats that may use the percentage operator 'inc'. */
const INC_STATS = new Set(['maxHp', 'armor', 'hpRegen', 'weaponDamage', 'resourceMax', 'thorns']);
const TRIGGER_EVENTS = new Set([
  'onHit', 'onBasicHit', 'onSkillHit', 'onCrit', 'onKill', 'onEliteKill', 'onDamaged', 'onDodge', 'onBlock',
  'onShieldBreak', 'onDash', 'onCast', 'onUltimate', 'onHeal', 'onStatusApplied', 'onLowHp', 'onRoomStart',
  'onRoomClear', 'onRevive', 'onAllyDowned', 'onSynergy', 'onSoulAct', 'onInterval', 'onPotion', 'onSummon',
  'onMinionDeath', 'onPickup',
]);
const EFFECT_TARGETS = new Set(['target', 'self', 'partner', 'allies', 'aoeTarget', 'aoeSelf', 'nearest', 'random', 'lowestAlly', 'allEnemies']);
const BUILTIN_PARAMS = new Set(['cooldown', 'cost', 'windup', 'recover', 'range', 'charges']);
const PALETTE = new Set([
  'melee_arc', 'thrust', 'whirl', 'projectile', 'projectile_fan', 'nova', 'ground_aoe', 'beam', 'dash', 'blink',
  'leap_slam', 'zone', 'trap', 'summon', 'buff_self', 'heal_ally', 'shield_ally', 'chain', 'pull',
]);
const ELEMENTS = 'physical|fire|frost|lightning|poison|shadow|holy|soul|arcane|nature|blood|void|sand|water|lava';
const VFX_RE = new RegExp(
  `^(hit|explosion|cast|burst|nova|slash|pillar|beam|chain|aura|spawn|death|heal|shield|levelup|pickup|teleport|shatter|ground_crack)(_(${ELEMENTS}))?(_[a-z0-9]+)*$`,
);
const ZONE_VISUAL_RE = new RegExp(`^(field|circle|cloud|storm|trap|aura|wall|rune|pool)(_(${ELEMENTS}))?(_[a-z0-9]+)*$`);
const PROJ_VISUAL_RE = new RegExp(`^(bolt|orb|arrow|shard|skull|wave|lob|blade|spear|seed|beam)(_(${ELEMENTS}))?(_[a-z0-9]+)*$`);
const ID_RE = /^[a-z][a-z0-9_]*$/;

const TREE_PREFIX: Record<string, string> = {
  druidin_class: 'drc_',
  dr_natur: 'drn_',
  dr_bestien: 'drb_',
  dr_heilung: 'drh_',
  druidin_mods: 'drm_',
  druidin_passives: 'drp_',
};
const SPEC_IDS = ['dr_natur', 'dr_bestien', 'dr_heilung'];

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

const abilityById = new Map<string, AbilityDef>(DRUIDIN_ABILITIES.map((a) => [a.id, a]));
const allNodes: { tree: TalentTreeDef; node: TalentNode }[] = DRUIDIN_TREES.flatMap((tree) => tree.nodes.map((node) => ({ tree, node })));
const nodeBundles = (n: TalentNode): ModBundle[] => [n.perRank, n.atRank1, n.atMax].filter((b): b is ModBundle => !!b);
/** Every ModBundle of the class with a label for error messages. */
const allBundles: { where: string; bundle: ModBundle }[] = [
  { where: 'class passive', bundle: DRUIDIN_CLASS.passive.bundle },
  ...allNodes.flatMap(({ node }) => nodeBundles(node).map((bundle) => ({ where: node.id, bundle }))),
];
const allTriggers: { where: string; trigger: TriggerDef }[] = allBundles.flatMap(({ where, bundle }) =>
  (bundle.triggers ?? []).map((trigger) => ({ where, trigger })),
);
/** Every EffectOp of the class: triggers, projectile onHit, zone ticks / traps, summon onDeath. */
const allEffects: { where: string; effect: EffectOp }[] = [
  ...allTriggers.flatMap(({ where, trigger }) => trigger.effects.map((effect) => ({ where, effect }))),
  ...DRUIDIN_PROJECTILES.flatMap((p) => (p.onHit ?? []).map((effect) => ({ where: p.id, effect }))),
  ...DRUIDIN_ZONES.flatMap((z) =>
    [...(z.enemyTick ?? []), ...(z.allyTick ?? []), ...(z.trap?.trigger ?? [])].map((effect) => ({ where: z.id, effect })),
  ),
  ...DRUIDIN_SUMMONS.flatMap((s) => (s.onDeath ?? []).map((effect) => ({ where: s.id, effect }))),
];
const allAbilityMods: { where: string; mod: AbilityMod }[] = allBundles.flatMap(({ where, bundle }) =>
  (bundle.abilityMods ?? []).map((mod) => ({ where, mod })),
);
const allStatMods: { where: string; mod: StatMod }[] = [
  ...allBundles.flatMap(({ where, bundle }) => (bundle.stats ?? []).map((mod) => ({ where, mod }))),
  ...allEffects.flatMap(({ where, effect }) => (effect.op === 'buff' ? effect.stats.map((mod) => ({ where, mod })) : [])),
];

/** All numbers found anywhere inside a value (deep). */
function collectNumbers(value: unknown, out: number[] = []): number[] {
  if (typeof value === 'number') out.push(value);
  else if (Array.isArray(value)) for (const v of value) collectNumbers(v, out);
  else if (value && typeof value === 'object') for (const v of Object.values(value)) collectNumbers(v, out);
  return out;
}
const near = (a: number, b: number): boolean => Math.abs(a - b) < 1e-6;
/** A displayed value matches a data number either raw (seconds, metres, stacks) or as a percentage. */
const displays = (shown: number, data: number[]): boolean => data.some((n) => near(shown, Math.abs(n)) || near(shown, Math.abs(n) * 100));
const placeholders = (text: string): string[] => Array.from(text.matchAll(/\{(\w+)\}/g), (m) => m[1] as string);
const iconOk = (icon: string): boolean => {
  const [glyph, tint, ...rest] = icon.split(':');
  if (rest.length > 0 || !(ICON_GLYPHS as readonly string[]).includes(glyph ?? '')) return false;
  return tint === undefined || tint in ICON_TINTS || /^#[0-9a-f]{6}$/i.test(tint);
};
const isPlainStatNode = (n: TalentNode): boolean =>
  nodeBundles(n).every(
    (b) => !(b.triggers?.length || b.abilityMods?.length || b.flags?.length || b.grantAbilities?.length) && (b.stats?.length ?? 0) > 0,
  ) && nodeBundles(n).length > 0;
const abilitiesForRef = (ref: string): AbilityDef[] => {
  if (ref.startsWith('tag:')) return DRUIDIN_ABILITIES.filter((a) => a.tags.includes(ref.slice(4)));
  if (ref.startsWith('slot:')) return DRUIDIN_ABILITIES.filter((a) => a.slot === ref.slice(5));
  const a = abilityById.get(ref);
  return a ? [a] : [];
};
const isPartnerTrigger = (t: TriggerDef): boolean =>
  ['onSynergy', 'onRevive', 'onAllyDowned', 'onSoulAct'].includes(t.on) ||
  t.cond?.partnerWithin !== undefined ||
  t.cond?.partnerBeyond !== undefined ||
  t.cond?.partnerDowned !== undefined;

/** Greedy purchase simulation (ignores levels). `prefer` wins inside exclusive groups. Returns bought node ids. */
function simulate(tree: TalentTreeDef, prefer: Set<string>, onlyBelowTier = Infinity): { bought: Set<string>; points: number } {
  const bought = new Set<string>();
  let points = 0;
  const groupTaken = new Map<string, string>();
  const preferredGroups = new Set(tree.nodes.filter((n) => prefer.has(n.id) && n.exclusiveGroup).map((n) => n.exclusiveGroup as string));
  let progress = true;
  while (progress) {
    progress = false;
    for (const n of tree.nodes) {
      if (bought.has(n.id) || n.pos.y >= onlyBelowTier) continue;
      if (n.exclusiveGroup) {
        if (groupTaken.has(n.exclusiveGroup)) continue;
        if (preferredGroups.has(n.exclusiveGroup) && !prefer.has(n.id)) continue;
      }
      const req = n.requires ?? [];
      const reqOk = req.length === 0 || (n.requiresAny ? req.some((r) => bought.has(r)) : req.every((r) => bought.has(r)));
      if (!reqOk || points < (n.requiredPoints ?? 0)) continue;
      bought.add(n.id);
      points += n.maxRank * (n.cost ?? 1);
      if (n.exclusiveGroup) groupTaken.set(n.exclusiveGroup, n.id);
      progress = true;
    }
  }
  return { bought, points };
}
function requiresClosure(tree: TalentTreeDef, id: string, out = new Set<string>()): Set<string> {
  if (out.has(id)) return out;
  out.add(id);
  const n = tree.nodes.find((x) => x.id === id);
  for (const r of n?.requires ?? []) requiresClosure(tree, r, out);
  return out;
}

// ─────────────────────────────────────────────────────────────────────────────
// Tests
// ─────────────────────────────────────────────────────────────────────────────

describe('druidin: registration', () => {
  it('registers class, abilities, defs and trees in the DB', () => {
    expect(DB.classes.get('druidin')).toBe(DRUIDIN_CLASS);
    for (const a of DRUIDIN_ABILITIES) expect(DB.abilities.get(a.id)).toBe(a);
    for (const p of DRUIDIN_PROJECTILES) expect(DB.projectiles.has(p.id)).toBe(true);
    for (const z of DRUIDIN_ZONES) expect(DB.zones.has(z.id)).toBe(true);
    for (const s of DRUIDIN_SUMMONS) expect(DB.summons.has(s.id)).toBe(true);
    for (const t of DRUIDIN_TREES) expect(DB.talentTrees.get(t.id)).toBe(t);
  });
});

describe('druidin: ids', () => {
  it('ids are unique, ASCII lower_snake and correctly prefixed', () => {
    const groups: Record<string, string[]> = {
      abilities: DRUIDIN_ABILITIES.map((a) => a.id),
      projectiles: DRUIDIN_PROJECTILES.map((p) => p.id),
      zones: DRUIDIN_ZONES.map((z) => z.id),
      summons: DRUIDIN_SUMMONS.map((s) => s.id),
      trees: DRUIDIN_TREES.map((t) => t.id),
      nodes: allNodes.map(({ node }) => node.id),
    };
    for (const [name, ids] of Object.entries(groups)) {
      expect(new Set(ids).size, `duplicate ids in ${name}`).toBe(ids.length);
      for (const id of ids) expect(id, `${name}: ${id}`).toMatch(ID_RE);
    }
    for (const id of [...groups.abilities!, ...groups.projectiles!, ...groups.zones!]) expect(id.startsWith('dr_'), id).toBe(true);
    for (const id of groups.summons!) expect(id.startsWith('summon_'), id).toBe(true);
    for (const s of DRUIDIN_SUMMONS) expect(s.model, s.id).toBe(s.id);
    expect(groups.trees!.sort()).toEqual(Object.keys(TREE_PREFIX).sort());
    for (const { tree, node } of allNodes) expect(node.id.startsWith(TREE_PREFIX[tree.id] as string), `${node.id} in ${tree.id}`).toBe(true);
    // trigger ids (icd / counter keys) and buff ids are unique and prefixed too
    const triggerIds = allTriggers.map(({ trigger }) => trigger.id);
    expect(triggerIds.every((id) => !!id && /^dr[cnbhmp]?_/.test(id))).toBe(true);
    expect(new Set(triggerIds).size).toBe(triggerIds.length);
  });
});

describe('druidin: class definition', () => {
  const c = DRUIDIN_CLASS;
  it('has valid weapons, basic attacks, dash, starter skills and specs', () => {
    expect(c.id).toBe('druidin');
    expect([...c.weapons]).toEqual([...CLASS_WEAPONS.druidin]);
    for (const w of c.weapons) {
      const basic = abilityById.get(c.basicAttacks[w] as string);
      expect(basic?.id, w).toBe(`dr_basic_${w}`);
      expect(basic?.slot).toBe('basic');
      expect(basic?.weapon).toBe(w);
    }
    expect(Object.keys(c.basicAttacks).sort()).toEqual([...c.weapons].sort());
    expect(c.dash).toBe('dr_dash');
    expect(abilityById.get(c.dash)?.slot).toBe('dash');
    for (const s of c.starterSkills) {
      expect(abilityById.get(s)?.slot, s).toBe('skill');
      expect(abilityById.get(s)?.unlockLevel, s).toBe(1);
      expect(abilityById.get(s)?.spec, s).toBeUndefined();
    }
    expect(c.specs.map((s) => s.id)).toEqual(SPEC_IDS);
    for (const s of c.specs) {
      expect(s.tree).toBe(s.id);
      expect(DRUIDIN_TREES.some((t) => t.id === s.tree && t.kind === 'spec' && t.specId === s.id)).toBe(true);
      const ult = abilityById.get(s.ultimate);
      expect(ult?.slot, s.ultimate).toBe('ultimate');
      expect(ult?.spec).toBe(s.id);
      expect(iconOk(s.icon), s.icon).toBe(true);
    }
    expect(c.classTree).toBe('druidin_class');
    expect(c.modsTree).toBe('druidin_mods');
    expect(c.passivesTree).toBe('druidin_passives');
    expect(c.resource.name).toBe('Essenz');
  });
  it('has base stats in the agreed ballpark and a real passive mechanic', () => {
    expect(c.baseStats.maxHp).toBeGreaterThanOrEqual(500);
    expect(c.baseStats.maxHp).toBeLessThanOrEqual(700);
    expect(c.perLevel.maxHp).toBeGreaterThanOrEqual(35);
    expect(c.perLevel.maxHp).toBeLessThanOrEqual(50);
    expect(c.baseStats.moveSpeed).toBe(0);
    expect(c.baseStats.weaponDamage).toBeUndefined();
    for (const k of [...Object.keys(c.baseStats), ...Object.keys(c.perLevel)]) expect(STAT_IDS.has(k), k).toBe(true);
    expect(c.complexity).toBeGreaterThanOrEqual(1);
    expect(c.complexity).toBeLessThanOrEqual(3);
    expect((c.passive.bundle.triggers ?? []).length).toBeGreaterThan(0);
  });
});

describe('druidin: abilities', () => {
  it('covers the required kit (>= 16 abilities, all mandatory ones)', () => {
    expect(DRUIDIN_ABILITIES.length).toBeGreaterThanOrEqual(16);
    for (const id of ['dr_heilkreis', 'dr_dornenwuchs', 'dr_bestienruf', 'dr_naturgeist', 'dr_wurzelgefaengnis', 'dr_lebensbluete']) {
      expect(abilityById.has(id), id).toBe(true);
    }
    expect(DRUIDIN_ABILITIES.filter((a) => a.slot === 'basic')).toHaveLength(3);
    expect(DRUIDIN_ABILITIES.filter((a) => a.slot === 'dash')).toHaveLength(1);
    for (const spec of SPEC_IDS) {
      expect(DRUIDIN_ABILITIES.filter((a) => a.spec === spec && a.slot === 'skill'), spec).toHaveLength(2);
      expect(DRUIDIN_ABILITIES.filter((a) => a.spec === spec && a.slot === 'ultimate'), spec).toHaveLength(1);
    }
    const summoned = new Set(Object.values(DRUIDIN_WIRING).flatMap((w) => [...(w.summon ?? []), ...Object.values(w.flags ?? {}).map((f) => f.summon)]));
    for (const s of ['summon_wolf', 'summon_baer', 'summon_rabe', 'summon_naturgeist']) expect(summoned.has(s), s).toBe(true);
  });
  it('every ability is complete and uses valid vocabulary', () => {
    for (const a of DRUIDIN_ABILITIES) {
      expect(a.owner, a.id).toBe('druidin');
      expect(a.name.length, a.id).toBeGreaterThan(0);
      expect(a.desc.length, a.id).toBeGreaterThan(20);
      expect(iconOk(a.icon), `${a.id} icon ${a.icon}`).toBe(true);
      expect((ANIM_IDS as readonly string[]).includes(a.anim), `${a.id} anim`).toBe(true);
      expect(a.tags.some((t) => ['melee', 'ranged', 'spell', 'movement'].includes(t)), `${a.id} attack type tag`).toBe(true);
      expect(a.tags.some((t) => (DAMAGE_TYPES as readonly string[]).includes(t)), `${a.id} element tag`).toBe(true);
      if (a.dtype) expect((DAMAGE_TYPES as readonly string[]).includes(a.dtype), a.id).toBe(true);
      for (const v of [a.cooldown, a.cost, a.windup, a.recover, a.range]) expect(v, a.id).toBeGreaterThanOrEqual(0);
      expect(a.moveFactor, a.id).toBeGreaterThanOrEqual(0);
      expect(a.moveFactor, a.id).toBeLessThanOrEqual(1);
      expect(Object.keys(a.params).length, `${a.id} params`).toBeGreaterThan(0);
      for (const ph of placeholders(a.desc)) expect(a.params[ph], `${a.id} desc placeholder {${ph}}`).toBeTypeOf('number');
      for (const fx of Object.values(a.vfx ?? {})) expect(fx, `${a.id} vfx`).toMatch(ID_RE);
      expect(a.audio?.cast, a.id).toMatch(/^sfx_dr_[a-z0-9_]+$/);
      if (a.audio?.impact) expect(a.audio.impact, a.id).toMatch(/^sfx_dr_[a-z0-9_]+$/);
      expect(a.script, a.id).toBeDefined();
      const script = a.script as string;
      expect(PALETTE.has(script) || (DRUIDIN_ABILITY_SCRIPTS as readonly string[]).includes(script), `${a.id} script ${script}`).toBe(true);
      if (a.slot === 'ultimate') expect(a.ultCost, a.id).toBe(100);
      if (a.slot === 'basic') expect(a.cost, a.id).toBe(0);
      if (a.spec) expect(a.unlockLevel, `${a.id} is talent-granted`).toBeUndefined();
    }
  });
  it('vfx ids, zone visuals and projectile visuals follow the render grammar', () => {
    const vfx: string[] = [
      ...DRUIDIN_ABILITIES.flatMap((a) => [a.vfx?.cast, a.vfx?.impact]),
      ...Object.values(DRUIDIN_WIRING).flatMap((w) => Object.values(w.flags ?? {}).flatMap((f) => [f.vfx?.cast, f.vfx?.impact])),
      ...allEffects.map(({ effect }) => (effect.op === 'vfx' ? effect.fx : 'vfx' in effect ? effect.vfx : undefined)),
    ].filter((x): x is string => !!x);
    for (const id of vfx) expect(id).toMatch(VFX_RE);
    // trails and attached auras are vfx ids as well
    const trails = [
      ...DRUIDIN_ABILITIES.map((a) => a.vfx?.trail),
      ...Object.values(DRUIDIN_WIRING).flatMap((w) => Object.values(w.flags ?? {}).map((f) => f.vfx?.trail)),
    ].filter((x): x is string => !!x);
    for (const id of trails) expect(id).toMatch(VFX_RE);
    const zoneVisuals = [
      ...DRUIDIN_ZONES.map((z) => z.visual),
      ...DRUIDIN_ABILITIES.map((a) => a.vfx?.zone),
      ...Object.values(DRUIDIN_WIRING).flatMap((w) => Object.values(w.flags ?? {}).map((f) => f.vfx?.zone)),
    ].filter((x): x is string => !!x);
    for (const id of zoneVisuals) expect(id).toMatch(ZONE_VISUAL_RE);
    for (const p of DRUIDIN_PROJECTILES) expect(p.visual, p.id).toMatch(PROJ_VISUAL_RE);
  });
  it('carries the co-op synergy tags (heal_circle, wind, nature)', () => {
    const zone = (id: string) => DRUIDIN_ZONES.find((z) => z.id === id);
    expect(abilityById.get('dr_heilkreis')?.tags).toContain('heal_circle');
    for (const id of ['dr_heilkreis_zone', 'dr_heilkreis_wanderhain', 'dr_heilkreis_dornenring', 'dr_weltenbaum_zone']) {
      expect(zone(id)?.tags, id).toContain('heal_circle');
    }
    expect(abilityById.get('dr_sturmboee')?.tags).toContain('wind');
    expect(zone('dr_sturmboee_zone')?.tags).toContain('wind');
    expect(DRUIDIN_ABILITIES.filter((a) => a.tags.includes('nature')).length).toBeGreaterThanOrEqual(12);
    for (const z of DRUIDIN_ZONES) expect(z.tags, z.id).toContain('nature');
  });
  it('default zones match the params of the ability that spawns them', () => {
    for (const [abilityId, wiring] of Object.entries(DRUIDIN_WIRING)) {
      if (!wiring.zone) continue;
      const a = abilityById.get(abilityId) as AbilityDef;
      const z = DRUIDIN_ZONES.find((x) => x.id === wiring.zone);
      expect(z, `${abilityId} zone`).toBeDefined();
      expect(z?.radius, `${abilityId} radius`).toBe(a.params.radius);
      expect(z?.duration, `${abilityId} duration`).toBe(a.params.duration);
      expect(z?.tickInterval, `${abilityId} tickInterval`).toBe(a.params.tickInterval);
    }
  });
});

describe('druidin: defs', () => {
  it('projectiles, zones and summons are sane', () => {
    for (const p of DRUIDIN_PROJECTILES) {
      expect(p.speed * p.lifetime, p.id).toBeGreaterThan(3);
      expect(p.radius, p.id).toBeGreaterThan(0);
    }
    for (const z of DRUIDIN_ZONES) {
      expect(z.radius, z.id).toBeGreaterThan(0);
      expect(z.duration, z.id).toBeGreaterThan(0);
      expect(z.tickInterval, z.id).toBeGreaterThan(0);
      expect((z.enemyTick?.length ?? 0) + (z.allyTick?.length ?? 0), z.id).toBeGreaterThan(0);
    }
    for (const s of DRUIDIN_SUMMONS) {
      expect(s.hpPct, s.id).toBeGreaterThan(0);
      expect(s.damageCoeff, s.id).toBeGreaterThan(0);
      expect(s.cap, s.id).toBeGreaterThanOrEqual(1);
      expect((DAMAGE_TYPES as readonly string[]).includes(s.attack.dtype), s.id).toBe(true);
      if (s.attack.proj) expect(DB.projectiles.has(s.attack.proj), `${s.id} proj`).toBe(true);
      if (s.attack.status) expect((STATUS_IDS as readonly string[]).includes(s.attack.status), s.id).toBe(true);
    }
  });
});

describe('druidin: effects, triggers, stats', () => {
  it('stat mods use valid stats and operators (and the operator conventions)', () => {
    expect(allStatMods.length).toBeGreaterThan(40);
    for (const { where, mod } of allStatMods) {
      expect(STAT_IDS.has(mod.stat), `${where}: stat ${mod.stat}`).toBe(true);
      expect(STAT_OPS.has(mod.op), `${where}: op ${mod.op}`).toBe(true);
      expect(Number.isFinite(mod.value) && mod.value !== 0, `${where}: value`).toBe(true);
      if (mod.op === 'inc') expect(INC_STATS.has(mod.stat), `${where}: 'inc' on ${mod.stat}`).toBe(true);
      if (mod.op === 'more') expect(mod.stat, `${where}: 'more' only on damageTaken`).toBe('damageTaken');
      if (mod.op === 'add' && ['maxHp', 'armor'].includes(mod.stat)) expect(Math.abs(mod.value), where).toBeGreaterThanOrEqual(1);
    }
  });
  it('triggers use valid events, conditions and probabilities', () => {
    expect(allTriggers.length).toBeGreaterThan(30);
    for (const { where, trigger: t } of allTriggers) {
      expect(TRIGGER_EVENTS.has(t.on), `${where}: ${t.on}`).toBe(true);
      expect(t.effects.length, where).toBeGreaterThan(0);
      if (t.chance !== undefined) expect(t.chance > 0 && t.chance <= 1, where).toBe(true);
      if (t.on === 'onInterval') expect(t.interval, where).toBeGreaterThan(0);
      else expect(t.interval, where).toBeUndefined();
      const c = t.cond ?? {};
      if (c.abilityId) expect(abilityById.has(c.abilityId), `${where}: cond.abilityId`).toBe(true);
      if (c.abilityTag) expect(DRUIDIN_ABILITIES.some((a) => a.tags.includes(c.abilityTag as string)), `${where}: cond.abilityTag`).toBe(true);
      for (const s of [c.status, c.targetStatus, c.selfStatus]) if (s) expect((STATUS_IDS as readonly string[]).includes(s), `${where}: ${s}`).toBe(true);
      for (const f of [c.hpBelow, c.hpAbove, c.targetHpBelow, c.targetHpAbove, c.resourceAbove, c.resourceBelow]) {
        if (f !== undefined) expect(f > 0 && f < 1, `${where}: fraction cond`).toBe(true);
      }
    }
  });
  it('effect ops reference existing defs, statuses and targets', () => {
    for (const { where, effect: e } of allEffects) {
      if ('target' in e && e.target !== undefined) expect(EFFECT_TARGETS.has(e.target), `${where}: target ${e.target}`).toBe(true);
      switch (e.op) {
        case 'damage':
          expect((DAMAGE_TYPES as readonly string[]).includes(e.dtype), where).toBe(true);
          expect((e.coeff ?? 0) + (e.flat ?? 0) + (e.pctTargetMaxHp ?? 0), where).toBeGreaterThan(0);
          if (e.target === 'aoeTarget' || e.target === 'aoeSelf') expect(e.radius, `${where}: aoe radius`).toBeGreaterThan(0);
          break;
        case 'status':
          expect((STATUS_IDS as readonly string[]).includes(e.status), `${where}: status ${e.status}`).toBe(true);
          if (e.target === 'aoeTarget' || e.target === 'aoeSelf') expect(e.radius, `${where}: aoe radius`).toBeGreaterThan(0);
          break;
        case 'heal':
          expect((e.coeff ?? 0) + (e.flat ?? 0) + (e.pctMaxHp ?? 0), where).toBeGreaterThan(0);
          break;
        case 'shield':
          expect((e.coeff ?? 0) + (e.flat ?? 0) + (e.pctMaxHp ?? 0), where).toBeGreaterThan(0);
          expect(e.duration, where).toBeGreaterThan(0);
          break;
        case 'buff':
          expect((DRUIDIN_BUFF_IDS as readonly string[]).includes(e.id), `${where}: buff ${e.id} missing in manifest`).toBe(true);
          expect(e.stats.length, where).toBeGreaterThan(0);
          expect(e.duration, where).toBeGreaterThan(0);
          if (e.icon) expect(iconOk(e.icon), where).toBe(true);
          break;
        case 'cooldown':
          if (e.ability) expect(abilityById.has(e.ability), `${where}: cooldown ${e.ability}`).toBe(true);
          expect((e.seconds ?? 0) + (e.pct ?? 0), where).toBeGreaterThan(0);
          break;
        case 'projectile':
          expect(DB.projectiles.has(e.proj), `${where}: proj ${e.proj}`).toBe(true);
          break;
        case 'zone':
          expect(DB.zones.has(e.zone), `${where}: zone ${e.zone}`).toBe(true);
          break;
        case 'summon':
          expect(DB.summons.has(e.summon), `${where}: summon ${e.summon}`).toBe(true);
          break;
        case 'script':
          expect((DRUIDIN_EFFECT_SCRIPTS as readonly string[]).includes(e.id), `${where}: script ${e.id}`).toBe(true);
          break;
        default:
          break;
      }
    }
  });
  it('ability mods resolve to abilities, params and documented flags', () => {
    expect(allAbilityMods.length).toBeGreaterThan(50);
    for (const { where, mod } of allAbilityMods) {
      const targets = abilitiesForRef(mod.ability);
      expect(targets.length, `${where}: ability ref ${mod.ability}`).toBeGreaterThan(0);
      expect(!!mod.param !== !!mod.flag, `${where}: exactly one of param / flag`).toBe(true);
      if (mod.param) {
        expect(STAT_OPS.has(mod.op as string), `${where}: op`).toBe(true);
        expect(Number.isFinite(mod.value) && mod.value !== 0, `${where}: value`).toBe(true);
        for (const a of targets) {
          expect(BUILTIN_PARAMS.has(mod.param) || mod.param in a.params, `${where}: ${a.id} has no param ${mod.param}`).toBe(true);
          // percentage operators on a zero default would do nothing
          const base = mod.param in a.params ? a.params[mod.param] : mod.param === 'charges' ? (a.charges ?? 1) : (a as unknown as Record<string, number>)[mod.param];
          if (mod.op !== 'add') expect(base, `${where}: '${mod.op}' on zero param ${mod.param}`).not.toBe(0);
          if (mod.op === 'more') expect(mod.value as number, where).toBeGreaterThan(-1);
        }
      } else {
        expect(targets, `${where}: flags target one ability`).toHaveLength(1);
        const wiring = DRUIDIN_WIRING[mod.ability];
        expect(wiring?.flags && (mod.flag as string) in wiring.flags, `${where}: flag ${mod.ability}/${mod.flag} missing in manifest`).toBe(true);
      }
    }
  });
  it('engine manifest lists exactly the flags, scripts and defs the data uses', () => {
    // ability scripts
    const usedScripts = new Set(DRUIDIN_ABILITIES.map((a) => a.script as string));
    for (const s of DRUIDIN_ABILITY_SCRIPTS) expect(usedScripts.has(s), `unused custom script ${s}`).toBe(true);
    for (const s of DRUIDIN_PRIMITIVE_SCRIPTS) {
      expect(PALETTE.has(s), s).toBe(true);
      expect(usedScripts.has(s), `unused primitive ${s}`).toBe(true);
    }
    for (const s of usedScripts) {
      expect((DRUIDIN_ABILITY_SCRIPTS as readonly string[]).includes(s) || (DRUIDIN_PRIMITIVE_SCRIPTS as readonly string[]).includes(s), s).toBe(true);
    }
    // wiring covers every ability and only references registered defs
    expect(Object.keys(DRUIDIN_WIRING).sort()).toEqual(DRUIDIN_ABILITIES.map((a) => a.id).sort());
    const usedFlags = new Set(allAbilityMods.filter(({ mod }) => mod.flag).map(({ mod }) => `${mod.ability}/${mod.flag}`));
    for (const [abilityId, w] of Object.entries(DRUIDIN_WIRING)) {
      if (w.proj) expect(DB.projectiles.has(w.proj), `${abilityId} proj`).toBe(true);
      if (w.zone) expect(DB.zones.has(w.zone), `${abilityId} zone`).toBe(true);
      for (const s of w.summon ?? []) expect(DB.summons.has(s), `${abilityId} summon`).toBe(true);
      for (const [flagName, v] of Object.entries(w.flags ?? {})) {
        expect(usedFlags.has(`${abilityId}/${flagName}`), `manifest flag ${abilityId}/${flagName} is not used by any talent`).toBe(true);
        if (v.proj) expect(DB.projectiles.has(v.proj), flagName).toBe(true);
        if (v.zone) expect(DB.zones.has(v.zone), flagName).toBe(true);
        if (v.summon) expect(DB.summons.has(v.summon), flagName).toBe(true);
      }
    }
    // every registered def is used somewhere
    const usedDefs = new Set<string>([
      ...Object.values(DRUIDIN_WIRING).flatMap((w) => [w.proj, w.zone, ...(w.summon ?? []), ...Object.values(w.flags ?? {}).flatMap((f) => [f.proj, f.zone, f.summon])]),
      ...DRUIDIN_SUMMONS.map((s) => s.attack.proj),
      ...allEffects.map(({ effect: e }) => (e.op === 'zone' ? e.zone : e.op === 'summon' ? e.summon : e.op === 'projectile' ? e.proj : undefined)),
    ].filter((x): x is string => !!x));
    for (const d of [...DRUIDIN_PROJECTILES, ...DRUIDIN_ZONES, ...DRUIDIN_SUMMONS]) expect(usedDefs.has(d.id), `unused def ${d.id}`).toBe(true);
    // bundle flags, effect scripts, buff ids
    const bundleFlags = new Set(allBundles.flatMap(({ bundle }) => bundle.flags ?? []));
    expect([...bundleFlags].sort()).toEqual([...DRUIDIN_BUNDLE_FLAGS].sort());
    const effectScripts = new Set(allEffects.flatMap(({ effect: e }) => (e.op === 'script' ? [e.id] : [])));
    expect([...effectScripts].sort()).toEqual([...DRUIDIN_EFFECT_SCRIPTS].sort());
    const buffIds = new Set(allEffects.flatMap(({ effect: e }) => (e.op === 'buff' ? [e.id] : [])));
    for (const b of buffIds) expect((DRUIDIN_BUFF_IDS as readonly string[]).includes(b), b).toBe(true);
    expect(new Set(DRUIDIN_BUFF_IDS).size).toBe(DRUIDIN_BUFF_IDS.length);
  });
});

describe('druidin: talent trees', () => {
  it('tree headers are correct', () => {
    for (const t of DRUIDIN_TREES) {
      expect(t.classId, t.id).toBe('druidin');
      expect(t.pool, t.id).toBe('class');
      expect(t.name.length, t.id).toBeGreaterThan(0);
      expect(t.desc.length, t.id).toBeGreaterThan(10);
    }
    const kinds = Object.fromEntries(DRUIDIN_TREES.map((t) => [t.id, t.kind]));
    expect(kinds).toEqual({ druidin_class: 'class', dr_natur: 'spec', dr_bestien: 'spec', dr_heilung: 'spec', druidin_mods: 'mods', druidin_passives: 'passives' });
  });
  it('node counts are within the required ranges', () => {
    const count = (id: string) => DRUIDIN_TREES.find((t) => t.id === id)!.nodes.length;
    expect(count('druidin_class')).toBeGreaterThanOrEqual(24);
    expect(count('druidin_class')).toBeLessThanOrEqual(30);
    for (const s of SPEC_IDS) {
      expect(count(s), s).toBeGreaterThanOrEqual(16);
      expect(count(s), s).toBeLessThanOrEqual(20);
    }
    for (const id of ['druidin_mods', 'druidin_passives']) {
      expect(count(id), id).toBeGreaterThanOrEqual(10);
      expect(count(id), id).toBeLessThanOrEqual(12);
    }
  });
  it('every node is complete: text, icon, kind, ranks, bundles', () => {
    for (const { node: n } of allNodes) {
      expect(n.name.length, n.id).toBeGreaterThan(0);
      expect(n.desc.length, n.id).toBeGreaterThan(15);
      expect(iconOk(n.icon), `${n.id} icon ${n.icon}`).toBe(true);
      expect(Number.isInteger(n.maxRank) && n.maxRank >= 1 && n.maxRank <= 5, `${n.id} maxRank`).toBe(true);
      expect(nodeBundles(n).length, `${n.id} has no effect`).toBeGreaterThan(0);
      for (const b of nodeBundles(n)) {
        expect((b.stats?.length ?? 0) + (b.abilityMods?.length ?? 0) + (b.triggers?.length ?? 0) + (b.flags?.length ?? 0) + (b.grantAbilities?.length ?? 0), `${n.id} empty bundle`).toBeGreaterThan(0);
      }
      // class convention: rank scaling only through stats / ability param mods
      expect(n.perRank?.triggers, `${n.id}: no triggers in perRank`).toBeUndefined();
      expect(n.perRank?.flags, `${n.id}: no flags in perRank`).toBeUndefined();
      expect(n.perRank?.grantAbilities, `${n.id}: no grants in perRank`).toBeUndefined();
      for (const m of n.perRank?.abilityMods ?? []) expect(m.flag, `${n.id}: no flags in perRank`).toBeUndefined();
      if (n.maxRank === 1) {
        expect(n.perRank, `${n.id}: single-rank nodes use atRank1`).toBeUndefined();
        expect(n.atMax, `${n.id}: single-rank nodes use atRank1`).toBeUndefined();
      } else {
        expect(n.perRank, `${n.id}: multi-rank node needs perRank`).toBeDefined();
      }
      if (n.kind === 'mastery') expect(n.maxRank, n.id).toBeGreaterThanOrEqual(3);
      if (n.kind === 'active' || n.kind === 'ultimate') {
        const granted = n.atRank1?.grantAbilities ?? [];
        expect(granted, n.id).toHaveLength(1);
        expect(abilityById.get(granted[0] as string)?.slot, n.id).toBe(n.kind === 'ultimate' ? 'ultimate' : 'skill');
        expect(n.previewAbility, n.id).toBe(granted[0]);
      }
      if (n.kind === 'mod') {
        expect(nodeBundles(n).some((b) => (b.abilityMods?.length ?? 0) > 0), `${n.id}: mod without ability mods`).toBe(true);
        expect(n.previewAbility, `${n.id}: mod needs previewAbility`).toBeDefined();
      }
      if (n.kind === 'coop' || n.kind === 'synergy') {
        const triggers = nodeBundles(n).flatMap((b) => b.triggers ?? []);
        expect(triggers.some(isPartnerTrigger), `${n.id}: co-op node must react to the partner`).toBe(true);
      }
    }
  });
  it('references resolve inside the class', () => {
    for (const { tree, node: n } of allNodes) {
      const ids = new Set(tree.nodes.map((x) => x.id));
      for (const r of n.requires ?? []) expect(ids.has(r), `${n.id} requires ${r}`).toBe(true);
      if (n.previewAbility) expect(abilityById.has(n.previewAbility), `${n.id} previewAbility`).toBe(true);
      for (const b of nodeBundles(n)) {
        for (const g of b.grantAbilities ?? []) expect(abilityById.has(g), `${n.id} grants ${g}`).toBe(true);
      }
      if (n.previewAbility) {
        const modded = nodeBundles(n).flatMap((b) => [...(b.abilityMods ?? []).map((m) => m.ability), ...(b.grantAbilities ?? [])]);
        expect(modded.every((m) => m === n.previewAbility), `${n.id}: previewAbility must be the modified ability`).toBe(true);
      }
      if (n.exclusiveGroup) {
        const members = tree.nodes.filter((x) => x.exclusiveGroup === n.exclusiveGroup);
        expect(members.length, `${n.id} group ${n.exclusiveGroup}`).toBeGreaterThanOrEqual(2);
        expect(n.exclusiveGroup.startsWith(TREE_PREFIX[tree.id] as string), `${n.id} group prefix`).toBe(true);
        // side by side: same tier, same prerequisites and gates, no gaps wider than one column
        for (const m of members) {
          expect(m.pos.y, `${n.id} / ${m.id} same tier`).toBe(n.pos.y);
          expect(m.requires ?? [], `${n.id} / ${m.id} same requires`).toEqual(n.requires ?? []);
          expect(m.requiredPoints ?? 0).toBe(n.requiredPoints ?? 0);
          expect(m.maxRank).toBe(1);
        }
        const xs = members.map((m) => m.pos.x).sort((a, b) => a - b);
        for (let i = 1; i < xs.length; i++) expect((xs[i] as number) - (xs[i - 1] as number), `${n.exclusiveGroup} spacing`).toBeLessThanOrEqual(3);
        // exclusive groups are not shared across trees
        expect(allNodes.filter((x) => x.node.exclusiveGroup === n.exclusiveGroup).every((x) => x.tree === tree)).toBe(true);
      }
    }
    // every spec ability is granted by exactly one node of its own spec tree
    for (const a of DRUIDIN_ABILITIES.filter((x) => x.spec)) {
      const granting = allNodes.filter(({ node }) => nodeBundles(node).some((b) => b.grantAbilities?.includes(a.id)));
      expect(granting, a.id).toHaveLength(1);
      expect(granting[0]?.tree.id, a.id).toBe(a.spec);
    }
  });
  it('layout: tidy grid, no collisions, prerequisites flow downward', () => {
    for (const t of DRUIDIN_TREES) {
      const seen = new Set<string>();
      for (const n of t.nodes) {
        expect(Number.isInteger(n.pos.x) && n.pos.x >= 0 && n.pos.x <= 8, `${n.id} x`).toBe(true);
        expect(Number.isInteger(n.pos.y) && n.pos.y >= 0 && n.pos.y <= 9, `${n.id} y`).toBe(true);
        const key = `${n.pos.x}/${n.pos.y}`;
        expect(seen.has(key), `${t.id}: position collision at ${key} (${n.id})`).toBe(false);
        seen.add(key);
        for (const r of n.requires ?? []) {
          const req = t.nodes.find((x) => x.id === r) as TalentNode;
          expect(req.pos.y, `${n.id} requires ${r} from a lower tier`).toBeLessThan(n.pos.y);
          expect(Math.abs(req.pos.x - n.pos.x), `${n.id} -> ${r} edge is short`).toBeLessThanOrEqual(2);
        }
      }
      expect(t.nodes.some((n) => n.pos.y === 0 && !n.requires?.length && !n.requiredPoints), `${t.id} has an entry node`).toBe(true);
      // requiredPoints grow monotonically with the tier
      const byTier = new Map<number, number[]>();
      for (const n of t.nodes) byTier.set(n.pos.y, [...(byTier.get(n.pos.y) ?? []), n.requiredPoints ?? 0]);
      let prevMax = 0;
      for (const y of [...byTier.keys()].sort((a, b) => a - b)) {
        const pts = byTier.get(y) as number[];
        expect(Math.min(...pts), `${t.id} tier ${y}`).toBeGreaterThanOrEqual(prevMax);
        prevMax = Math.max(...pts);
      }
    }
  });
  it('trees are acyclic and every node is reachable within its requiredPoints', () => {
    for (const t of DRUIDIN_TREES) {
      // acyclic
      const state = new Map<string, number>();
      const visit = (id: string): void => {
        if (state.get(id) === 2) return;
        expect(state.get(id), `${t.id}: cycle through ${id}`).not.toBe(1);
        state.set(id, 1);
        for (const r of t.nodes.find((n) => n.id === id)?.requires ?? []) visit(r);
        state.set(id, 2);
      };
      for (const n of t.nodes) visit(n.id);
      for (const n of t.nodes) {
        const prefer = requiresClosure(t, n.id);
        // the prerequisite chain must not contain two members of one exclusive group
        const groups = [...prefer].map((id) => t.nodes.find((x) => x.id === id)?.exclusiveGroup).filter(Boolean);
        expect(new Set(groups).size, `${n.id}: conflicting exclusive prerequisites`).toBe(groups.length);
        // strict: the points gate can be met with lower tiers alone
        expect(simulate(t, prefer, n.pos.y).points, `${n.id}: requiredPoints unreachable from lower tiers`).toBeGreaterThanOrEqual(n.requiredPoints ?? 0);
        // and the node itself can actually be bought
        expect(simulate(t, prefer).bought.has(n.id), `${n.id} unreachable`).toBe(true);
      }
    }
  });
  it('descriptions: placeholders, descValues per rank and numbers match the data', () => {
    for (const { node: n } of allNodes) {
      const used = placeholders(n.desc);
      const keys = Object.keys(n.descValues ?? {});
      expect([...new Set(used)].sort(), `${n.id}: placeholders vs descValues`).toEqual([...keys].sort());
      const perRank = collectNumbers(n.perRank);
      const fixedNums = collectNumbers([n.atRank1, n.atMax]);
      for (const [key, values] of Object.entries(n.descValues ?? {})) {
        expect(values, `${n.id}.{${key}} length`).toHaveLength(n.maxRank);
        const first = values[0] as number;
        expect(first, `${n.id}.{${key}}`).toBeGreaterThan(0);
        if (n.maxRank === 1) {
          expect(displays(first, [...perRank, ...fixedNums]), `${n.id}.{${key}} = ${first} not found in the node data`).toBe(true);
          continue;
        }
        const linear = values.every((v, i) => near(v, first * (i + 1)));
        const constant = values.every((v) => near(v, first));
        expect(linear || constant, `${n.id}.{${key}} must be linear (perRank) or constant (atRank1 / atMax)`).toBe(true);
        if (linear) expect(displays(first, perRank), `${n.id}.{${key}} = ${first}/rank not found in perRank`).toBe(true);
        else expect(displays(first, fixedNums), `${n.id}.{${key}} = ${first} not found in atRank1 / atMax`).toBe(true);
      }
      // every numeric perRank value is shown to the player
      for (const p of perRank) {
        const shown = Object.values(n.descValues ?? {}).some((values) => near(values[0] as number, Math.abs(p)) || near(values[0] as number, Math.abs(p) * 100));
        expect(shown, `${n.id}: perRank value ${p} is not described`).toBe(true);
      }
    }
  });
  it('specialisation trees have the required structure', () => {
    for (const specId of SPEC_IDS) {
      const t = DRUIDIN_TREES.find((x) => x.id === specId) as TalentTreeDef;
      const kind = (k: string) => t.nodes.filter((n) => n.kind === k);
      const maxTier = Math.max(...t.nodes.map((n) => n.pos.y));
      expect(kind('active'), specId).toHaveLength(2);
      expect(kind('ultimate'), specId).toHaveLength(1);
      expect(kind('keystone'), specId).toHaveLength(1);
      expect(kind('mastery'), specId).toHaveLength(1);
      // ends in keystone + multi-rank mastery
      expect(kind('keystone')[0]?.pos.y, specId).toBe(maxTier);
      expect(kind('mastery')[0]?.pos.y, specId).toBe(maxTier);
      expect(kind('mastery')[0]?.maxRank, specId).toBeGreaterThanOrEqual(3);
      // keystone: strong with a real drawback (a negative stat)
      const keystoneStats = nodeBundles(kind('keystone')[0] as TalentNode).flatMap((b) => b.stats ?? []);
      expect(keystoneStats.some((s) => s.value < 0), `${specId} keystone drawback`).toBe(true);
      expect(keystoneStats.some((s) => s.value > 0), `${specId} keystone benefit`).toBe(true);
      // grants exactly this spec's two skills and its ultimate
      const granted = t.nodes.flatMap((n) => nodeBundles(n).flatMap((b) => b.grantAbilities ?? [])).sort();
      expect(granted, specId).toEqual(DRUIDIN_ABILITIES.filter((a) => a.spec === specId).map((a) => a.id).sort());
      expect(kind('ultimate')[0]?.atRank1?.grantAbilities, specId).toEqual([DRUIDIN_CLASS.specs.find((s) => s.id === specId)?.ultimate]);
      // at least two exclusive branch choices
      const branchGroups = new Set(kind('branch').map((n) => n.exclusiveGroup));
      expect(kind('branch').every((n) => !!n.exclusiveGroup), specId).toBe(true);
      expect(branchGroups.size, `${specId} branch groups`).toBeGreaterThanOrEqual(2);
      // at least two partner-combining nodes
      expect(t.nodes.filter((n) => n.kind === 'coop' || n.kind === 'synergy').length, `${specId} co-op nodes`).toBeGreaterThanOrEqual(2);
    }
  });
  it('mods tree offers exclusive behaviour variants for the signature skills', () => {
    const t = DRUIDIN_TREES.find((x) => x.id === 'druidin_mods') as TalentTreeDef;
    for (const n of t.nodes) {
      expect(n.kind, n.id).toBe('mod');
      expect(DRUIDIN_CLASS.starterSkills.includes(n.previewAbility as string), `${n.id} targets a signature skill`).toBe(true);
    }
    for (const skill of DRUIDIN_CLASS.starterSkills) {
      const forSkill = t.nodes.filter((n) => n.previewAbility === skill);
      const variants = forSkill.filter((n) => n.exclusiveGroup);
      expect(variants.length, `${skill} variants`).toBeGreaterThanOrEqual(3);
      expect(new Set(variants.map((n) => n.exclusiveGroup)).size, skill).toBe(1);
      for (const v of variants) expect((v.atRank1?.abilityMods ?? []).filter((m) => m.flag), `${v.id} has one behaviour flag`).toHaveLength(1);
      expect(forSkill.some((n) => !n.exclusiveGroup && n.maxRank > 1), `${skill} upgrade direction`).toBe(true);
    }
  });
  it('builds differ: plain stat nodes <= 35 %, point totals within budget', () => {
    const plain = allNodes.filter(({ node }) => isPlainStatNode(node));
    const share = plain.length / allNodes.length;
    expect(share).toBeLessThanOrEqual(0.35);
    const total = allNodes.reduce((sum, { node }) => sum + node.maxRank * (node.cost ?? 1), 0);
    expect(total).toBeGreaterThanOrEqual(180);
    expect(total).toBeLessThanOrEqual(230);
    // a level-60 character (~70 points) can never buy everything, even with all exclusive branches resolved
    const spendable = DRUIDIN_TREES.reduce((sum, t) => sum + simulate(t, new Set()).points, 0);
    expect(spendable).toBeGreaterThan(140);
    // power sanity: single passive ranks stay small
    for (const { node: n } of allNodes) {
      if (n.kind !== 'passive' && n.kind !== 'mastery') continue;
      for (const s of n.perRank?.stats ?? []) {
        if (['resourceOnHit', 'resourceMax', 'resourceRegen', 'dashCdr'].includes(s.stat)) continue;
        expect(Math.abs(s.value), `${n.id} ${s.stat}`).toBeLessThanOrEqual(0.08);
      }
    }
  });
});

describe('druidin: example builds', () => {
  it('the three documented builds are legal 70-point builds that differ', () => {
    expect(DRUIDIN_EXAMPLE_BUILDS).toHaveLength(3);
    expect(DRUIDIN_EXAMPLE_BUILDS.map((b) => b.spec).sort()).toEqual([...SPEC_IDS].sort());
    for (const build of DRUIDIN_EXAMPLE_BUILDS) {
      expect((CLASS_WEAPONS.druidin as readonly string[]).includes(build.weapon), build.id).toBe(true);
      let total = 0;
      for (const [id, rank] of Object.entries(build.talents)) {
        const entry = allNodes.find(({ node }) => node.id === id);
        expect(entry, `${build.id}: unknown node ${id}`).toBeDefined();
        expect(rank >= 1 && rank <= (entry?.node.maxRank ?? 0), `${build.id}: rank of ${id}`).toBe(true);
        total += rank * (entry?.node.cost ?? 1);
      }
      expect(total, `${build.id} points`).toBe(70);
      for (const t of DRUIDIN_TREES) {
        const chosen = t.nodes.filter((n) => build.talents[n.id]);
        // exclusive groups: at most one member
        const groups = chosen.map((n) => n.exclusiveGroup).filter(Boolean);
        expect(new Set(groups).size, `${build.id}: exclusive conflict in ${t.id}`).toBe(groups.length);
        // can be bought in some order respecting requires and requiredPoints
        const bought = new Set<string>();
        let points = 0;
        let progress = true;
        while (progress) {
          progress = false;
          for (const n of chosen) {
            if (bought.has(n.id)) continue;
            if (!(n.requires ?? []).every((r) => bought.has(r)) || points < (n.requiredPoints ?? 0)) continue;
            bought.add(n.id);
            points += build.talents[n.id] as number;
            progress = true;
          }
        }
        expect(chosen.filter((n) => !bought.has(n.id)).map((n) => n.id), `${build.id}: unreachable picks in ${t.id}`).toEqual([]);
      }
      // each build commits to its spec: ultimate + keystone of that spec, and no other keystone
      const specTree = DRUIDIN_TREES.find((t) => t.id === build.spec) as TalentTreeDef;
      for (const kind of ['ultimate', 'keystone']) {
        expect(specTree.nodes.some((n) => n.kind === kind && build.talents[n.id]), `${build.id} ${kind}`).toBe(true);
      }
    }
    // builds differ substantially: less than half of the picked nodes are shared between any two builds
    for (let i = 0; i < DRUIDIN_EXAMPLE_BUILDS.length; i++) {
      for (let j = i + 1; j < DRUIDIN_EXAMPLE_BUILDS.length; j++) {
        const a = Object.keys((DRUIDIN_EXAMPLE_BUILDS[i] as (typeof DRUIDIN_EXAMPLE_BUILDS)[number]).talents);
        const b = new Set(Object.keys((DRUIDIN_EXAMPLE_BUILDS[j] as (typeof DRUIDIN_EXAMPLE_BUILDS)[number]).talents));
        const shared = a.filter((id) => b.has(id)).length;
        expect(shared / Math.min(a.length, b.size)).toBeLessThan(0.5);
      }
    }
  });
});
