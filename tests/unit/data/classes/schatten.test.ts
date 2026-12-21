/**
 * Self-check of the Schatten class content: ids, references, tree structure, description values and budgets.
 * Imports only the class module (which registers itself), the registry and contract constants.
 */
import { describe, expect, it } from 'vitest';
import {
  SCHATTEN_ABILITIES,
  SCHATTEN_ABILITY_DEFS,
  SCHATTEN_CLASS,
  SCHATTEN_PROJECTILES,
  SCHATTEN_SUMMONS,
  SCHATTEN_TREES,
  SCHATTEN_ZONES,
} from '../../../../src/data/content/classes/schatten';
import { DB } from '../../../../src/data/registry';
import { ANIM_IDS } from '../../../../src/data/types';
import type { AbilityMod, EffectOp, ModBundle, StatMod, TalentNode, TalentTreeDef, TriggerDef } from '../../../../src/data/types';
import { ICON_GLYPHS, ICON_TINTS } from '../../../../src/shared/icons';
import { CLASS_WEAPONS, DAMAGE_TYPES, STATUS_IDS } from '../../../../src/shared/ids';

// ── Reference vocabularies ───────────────────────────────────────────────────

const STAT_IDS = new Set<string>([
  'maxHp', 'hpRegen', 'armor', 'resAll', 'power', 'dmgMelee', 'dmgRanged', 'dmgSpell', 'dmgAoe', 'dmgDot',
  'dmgBasic', 'dmgSkill', 'dmgUltimate', 'dmgVsElite', 'dmgVsBoss', 'dmgVsStatus', 'weaponDamage', 'attackSpeed',
  'castSpeed', 'critChance', 'critDamage', 'moveSpeed', 'cdr', 'resourceMax', 'resourceRegen', 'resourceOnHit',
  'dashCharges', 'dashCdr', 'lifesteal', 'healPower', 'healTaken', 'shieldPower', 'statusChance', 'statusDuration',
  'areaSize', 'projSpeed', 'projCount', 'range', 'duration', 'minionDamage', 'minionHp', 'minionCount', 'thorns',
  'dodge', 'damageTaken', 'ccResist', 'xpGain', 'goldFind', 'magicFind', 'soulGain', 'ultCharge', 'potionCharges',
  'potionPower', 'reviveSpeed', 'pickupRadius',
  ...DAMAGE_TYPES.map((d) => `res_${d}`),
  ...DAMAGE_TYPES.map((d) => `dmg_${d}`),
]);
/** Stats with a non-zero base: percent increases use 'inc'. Every other stat is a fraction and must use 'add'. */
const BASE_STATS = new Set(['maxHp', 'hpRegen', 'armor', 'weaponDamage', 'resourceMax', 'resourceRegen', 'thorns']);
const BUILTIN_PARAMS = new Set(['cooldown', 'cost', 'windup', 'recover', 'range', 'charges']);
const SCRIPT_PALETTE = new Set([
  'melee_arc', 'thrust', 'whirl', 'projectile', 'projectile_fan', 'nova', 'ground_aoe', 'beam', 'dash', 'blink',
  'leap_slam', 'zone', 'trap', 'summon', 'buff_self', 'heal_ally', 'shield_ally', 'chain', 'pull',
]);
const VFX_ARCHETYPES = new Set([
  'hit', 'explosion', 'cast', 'burst', 'nova', 'slash', 'pillar', 'beam', 'chain', 'aura', 'spawn', 'death', 'heal',
  'shield', 'levelup', 'pickup', 'teleport', 'shatter', 'ground_crack',
]);
const ZONE_ARCHETYPES = new Set(['field', 'circle', 'cloud', 'storm', 'trap', 'aura', 'wall', 'rune', 'pool']);
const PROJ_ARCHETYPES = new Set(['bolt', 'orb', 'arrow', 'shard', 'skull', 'wave', 'lob', 'blade', 'spear', 'seed', 'beam']);
const VISUAL_ELEMENTS = new Set([...DAMAGE_TYPES, 'blood', 'void', 'sand', 'water', 'lava']);
const TRIGGER_EVENTS = new Set([
  'onHit', 'onBasicHit', 'onSkillHit', 'onCrit', 'onKill', 'onEliteKill', 'onDamaged', 'onDodge', 'onBlock',
  'onShieldBreak', 'onDash', 'onCast', 'onUltimate', 'onHeal', 'onStatusApplied', 'onLowHp', 'onRoomStart',
  'onRoomClear', 'onRevive', 'onAllyDowned', 'onSynergy', 'onSoulAct', 'onInterval', 'onPotion', 'onSummon',
  'onMinionDeath', 'onPickup',
]);
const COOP_EVENTS = new Set(['onSynergy', 'onRevive', 'onAllyDowned', 'onSoulAct']);
const NODE_PREFIX: Record<string, string> = {
  schatten_class: 'scc_',
  sc_assassine: 'sca_',
  sc_trickster: 'sct_',
  sc_giftmeister: 'scg_',
  schatten_mods: 'scm_',
  schatten_passives: 'scp_',
};
const SPEC_IDS = ['sc_assassine', 'sc_trickster', 'sc_giftmeister'];

// ── Helpers ──────────────────────────────────────────────────────────────────

const abilityById = new Map(SCHATTEN_ABILITIES.map((a) => [a.id, a]));
const allNodes: { tree: TalentTreeDef; node: TalentNode }[] = SCHATTEN_TREES.flatMap((tree) =>
  tree.nodes.map((node) => ({ tree, node })),
);
const bundlesOf = (n: TalentNode): ModBundle[] =>
  [n.perRank, n.atRank1, n.atMax].filter((b): b is ModBundle => b !== undefined);
const ranksOf = (n: TalentNode): number => n.maxRank * (n.cost ?? 1);

function validIcon(icon: string): boolean {
  const [glyph, tint, ...rest] = icon.split(':');
  if (rest.length > 0 || !glyph) return false;
  if (!(ICON_GLYPHS as readonly string[]).includes(glyph)) return false;
  if (tint === undefined) return true;
  return tint in ICON_TINTS || /^#[0-9a-f]{6}$/i.test(tint);
}

/** `<archetype>[_<element>][_<variant>]` with a known archetype (longest prefix match for 'ground_crack'). */
function validVisual(id: string, archetypes: Set<string>): boolean {
  const parts = id.split('_');
  let rest: string[];
  if (archetypes.has(parts.slice(0, 2).join('_'))) rest = parts.slice(2);
  else if (parts[0] !== undefined && archetypes.has(parts[0])) rest = parts.slice(1);
  else return false;
  // If an element is given it must be a known one; a pure variant ('big') is not allowed without element here.
  return rest.length === 0 || VISUAL_ELEMENTS.has(rest[0] as string);
}

function collectNumbers(value: unknown, out: number[]): number[] {
  if (typeof value === 'number') out.push(value);
  else if (Array.isArray(value)) for (const v of value) collectNumbers(v, out);
  else if (value && typeof value === 'object') for (const v of Object.values(value)) collectNumbers(v, out);
  return out;
}

const near = (a: number, b: number): boolean => Math.abs(a - b) < 1e-6;

/** Does the per-rank value list of a placeholder correspond to an actual number in the node's bundles? */
function descValuesMatch(n: TalentNode, vals: number[]): boolean {
  const perRank = collectNumbers(n.perRank, []).map(Math.abs);
  const fixed = collectNumbers([n.atRank1, n.atMax], []).map(Math.abs);
  for (const k of [1, 100]) {
    if (perRank.some((x) => vals.every((v, i) => near(v, x * (i + 1) * k)))) return true;
    if (fixed.some((x) => vals.every((v) => near(v, x * k)))) return true;
  }
  return false;
}

function effectsOf(b: ModBundle): EffectOp[] {
  return (b.triggers ?? []).flatMap((t) => t.effects);
}

function checkEffect(e: EffectOp, where: string): void {
  switch (e.op) {
    case 'damage':
      expect(DAMAGE_TYPES, where).toContain(e.dtype);
      expect((e.coeff ?? 0) + (e.flat ?? 0) + (e.pctTargetMaxHp ?? 0), where).toBeGreaterThan(0);
      if (e.vfx) expect(validVisual(e.vfx, VFX_ARCHETYPES), `${where} vfx ${e.vfx}`).toBe(true);
      break;
    case 'status':
      expect(STATUS_IDS, where).toContain(e.status);
      break;
    case 'buff':
      expect(e.duration, where).toBeGreaterThan(0);
      expect(e.stats.length, where).toBeGreaterThan(0);
      for (const s of e.stats) checkStat(s, `${where} buff ${e.id}`);
      if (e.icon) expect(validIcon(e.icon), `${where} icon ${e.icon}`).toBe(true);
      break;
    case 'cooldown':
      if (e.ability) expect(abilityById.has(e.ability), `${where} cooldown ${e.ability}`).toBe(true);
      expect((e.seconds ?? 0) + (e.pct ?? 0), where).toBeGreaterThan(0);
      break;
    case 'projectile':
      expect(DB.projectiles.has(e.proj), `${where} proj ${e.proj}`).toBe(true);
      expect(DAMAGE_TYPES, where).toContain(e.dtype);
      break;
    case 'zone':
      expect(DB.zones.has(e.zone), `${where} zone ${e.zone}`).toBe(true);
      break;
    case 'summon':
      expect(DB.summons.has(e.summon), `${where} summon ${e.summon}`).toBe(true);
      break;
    case 'vfx':
      expect(validVisual(e.fx, VFX_ARCHETYPES), `${where} fx ${e.fx}`).toBe(true);
      break;
    case 'heal':
      if (e.vfx) expect(validVisual(e.vfx, VFX_ARCHETYPES), `${where} vfx ${e.vfx}`).toBe(true);
      break;
    case 'script':
      expect(e.id.startsWith('sc_'), `${where} script ${e.id}`).toBe(true);
      break;
    default:
      break;
  }
}

function checkStat(s: StatMod, where: string): void {
  expect(STAT_IDS.has(s.stat), `${where}: unknown stat ${s.stat}`).toBe(true);
  expect(Number.isFinite(s.value) && s.value !== 0, `${where}: value of ${s.stat}`).toBe(true);
  if (s.stat === 'damageTaken') expect(s.op, `${where}: damageTaken uses more`).toBe('more');
  else if (BASE_STATS.has(s.stat)) expect(['add', 'inc'], `${where}: ${s.stat}`).toContain(s.op);
  else expect(s.op, `${where}: fraction stat ${s.stat} must use add`).toBe('add');
}

function checkAbilityMod(m: AbilityMod, where: string): void {
  if (m.ability.startsWith('tag:')) {
    const tag = m.ability.slice(4);
    expect(SCHATTEN_ABILITIES.some((a) => a.tags.includes(tag)), `${where}: no ability with tag ${tag}`).toBe(true);
  } else if (m.ability.startsWith('slot:')) {
    expect(['basic', 'skill', 'dash', 'ultimate'], where).toContain(m.ability.slice(5));
  } else {
    const a = abilityById.get(m.ability);
    expect(a, `${where}: unknown ability ${m.ability}`).toBeDefined();
    if (a && m.param) {
      expect(m.param in a.params || BUILTIN_PARAMS.has(m.param), `${where}: ${m.ability} has no param ${m.param}`).toBe(true);
    }
  }
  if (m.flag !== undefined) {
    expect(m.param === undefined && m.value === undefined, `${where}: flag mods carry no param`).toBe(true);
    expect(/^[a-z][a-z0-9_]*$/.test(m.flag), where).toBe(true);
  } else {
    expect(m.param, `${where}: param mod needs param`).toBeDefined();
    expect(['add', 'inc', 'more'], where).toContain(m.op);
    expect(Number.isFinite(m.value) && m.value !== 0, `${where}: value`).toBe(true);
  }
}

function checkTrigger(t: TriggerDef, where: string): void {
  expect(t.id, `${where}: trigger id`).toBeTruthy();
  expect(TRIGGER_EVENTS.has(t.on), `${where}: event ${t.on}`).toBe(true);
  expect(t.effects.length, where).toBeGreaterThan(0);
  if (t.on === 'onInterval') expect(t.interval, `${where}: interval`).toBeGreaterThan(0);
  if (t.chance !== undefined) expect(t.chance > 0 && t.chance <= 1, `${where}: chance`).toBe(true);
  const c = t.cond;
  if (c?.abilityId) expect(abilityById.has(c.abilityId), `${where}: cond ability ${c.abilityId}`).toBe(true);
  for (const s of [c?.targetStatus, c?.selfStatus, c?.status]) if (s) expect(STATUS_IDS, where).toContain(s);
  for (const e of t.effects) checkEffect(e, where);
}

/** A node that only changes stats (no trigger, ability mod, flag or grant) counts as a plain stat increase. */
function isPlainStatNode(n: TalentNode): boolean {
  return bundlesOf(n).every(
    (b) => !b.triggers?.length && !b.abilityMods?.length && !b.flags?.length && !b.grantAbilities?.length,
  );
}

function hasCoopHook(n: TalentNode): boolean {
  return bundlesOf(n).some((b) => {
    const partnerParam = (b.abilityMods ?? []).some((m) => m.param !== undefined && /partner/i.test(m.param));
    const trig = (b.triggers ?? []).some(
      (t) =>
        COOP_EVENTS.has(t.on) ||
        t.cond?.partnerWithin !== undefined ||
        t.cond?.partnerBeyond !== undefined ||
        t.cond?.partnerDowned !== undefined ||
        t.cond?.synergyId !== undefined,
    );
    return partnerParam || trig;
  });
}

/** Points that can be spent in nodes of `tree` above tier `y` (exclusive groups count once). */
function budgetAbove(tree: TalentTreeDef, y: number, reachable: Set<string>): number {
  let sum = 0;
  const groups = new Map<string, number>();
  for (const n of tree.nodes) {
    if (n.pos.y >= y || !reachable.has(n.id)) continue;
    if (n.exclusiveGroup) groups.set(n.exclusiveGroup, Math.max(groups.get(n.exclusiveGroup) ?? 0, ranksOf(n)));
    else sum += ranksOf(n);
  }
  for (const v of groups.values()) sum += v;
  return sum;
}

// ── Tests ────────────────────────────────────────────────────────────────────

describe('schatten: registration', () => {
  it('registers class, abilities, defs and trees in the registry', () => {
    expect(DB.classes.get('schatten')).toBe(SCHATTEN_CLASS);
    for (const a of SCHATTEN_ABILITIES) expect(DB.abilities.get(a.id)).toBe(a);
    for (const p of SCHATTEN_PROJECTILES) expect(DB.projectiles.get(p.id)).toBe(p);
    for (const z of SCHATTEN_ZONES) expect(DB.zones.get(z.id)).toBe(z);
    for (const s of SCHATTEN_SUMMONS) expect(DB.summons.get(s.id)).toBe(s);
    for (const t of SCHATTEN_TREES) expect(DB.talentTrees.get(t.id)).toBe(t);
  });
});

describe('schatten: class definition', () => {
  const c = SCHATTEN_CLASS;

  it('has sane base values and the contract ids', () => {
    expect(c.id).toBe('schatten');
    expect(c.weapons).toEqual(CLASS_WEAPONS.schatten);
    expect(c.classTree).toBe('schatten_class');
    expect(c.modsTree).toBe('schatten_mods');
    expect(c.passivesTree).toBe('schatten_passives');
    expect(c.resource.name).toBe('Fokus');
    expect(c.baseStats.maxHp).toBeGreaterThanOrEqual(500);
    expect(c.baseStats.maxHp).toBeLessThanOrEqual(700);
    expect(c.perLevel.maxHp).toBeGreaterThanOrEqual(35);
    expect(c.perLevel.maxHp).toBeLessThanOrEqual(50);
    expect(c.baseStats.moveSpeed).toBe(0);
    expect(c.baseStats.weaponDamage).toBeUndefined();
    expect(c.complexity).toBeGreaterThanOrEqual(1);
    expect(c.complexity).toBeLessThanOrEqual(3);
    for (const k of [...Object.keys(c.baseStats), ...Object.keys(c.perLevel)]) expect(STAT_IDS.has(k), k).toBe(true);
    for (const text of [c.name, c.title, c.role, c.desc, c.lore, c.passive.name, c.passive.desc]) {
      expect(text.length).toBeGreaterThan(0);
    }
  });

  it('maps every weapon family to a basic attack and references existing abilities', () => {
    for (const w of c.weapons) {
      const id = c.basicAttacks[w];
      expect(id).toBe(`sc_basic_${w}`);
      const a = abilityById.get(id as string);
      expect(a?.slot).toBe('basic');
      expect(a?.weapon).toBe(w);
    }
    expect(abilityById.get(c.dash)?.slot).toBe('dash');
    for (const s of c.starterSkills) {
      const a = abilityById.get(s);
      expect(a?.slot, s).toBe('skill');
      expect(a?.unlockLevel, s).toBe(1);
      expect(a?.spec, s).toBeUndefined();
    }
  });

  it('defines three specialisations with trees and ultimates', () => {
    expect(c.specs.map((s) => s.id)).toEqual(SPEC_IDS);
    for (const s of c.specs) {
      expect(s.tree).toBe(s.id);
      const tree = SCHATTEN_TREES.find((t) => t.id === s.tree);
      expect(tree?.kind).toBe('spec');
      expect(tree?.specId).toBe(s.id);
      const ult = abilityById.get(s.ultimate);
      expect(ult?.slot).toBe('ultimate');
      expect(ult?.spec).toBe(s.id);
      expect(validIcon(s.icon), s.icon).toBe(true);
    }
  });

  it('has a class passive that is a real mechanic (flags + triggers, no flat stats)', () => {
    const b = c.passive.bundle;
    expect(b.flags).toContain('sc_ambush');
    expect(b.triggers?.length).toBeGreaterThanOrEqual(2);
    expect(b.stats ?? []).toHaveLength(0);
    for (const t of b.triggers ?? []) checkTrigger(t, 'class passive');
  });
});

describe('schatten: abilities', () => {
  it('has at least 16 abilities with unique, correctly prefixed ids', () => {
    expect(SCHATTEN_ABILITIES.length).toBeGreaterThanOrEqual(16);
    expect(new Set(SCHATTEN_ABILITIES.map((a) => a.id)).size).toBe(SCHATTEN_ABILITIES.length);
    for (const a of SCHATTEN_ABILITIES) {
      expect(a.id.startsWith('sc_'), a.id).toBe(true);
      expect(a.owner).toBe('schatten');
    }
  });

  it('covers the required kit: 3 basics, dash, 3 starters, 2 skills + 1 ultimate per spec, mandatory skills', () => {
    const by = (f: (a: (typeof SCHATTEN_ABILITIES)[number]) => boolean) => SCHATTEN_ABILITIES.filter(f);
    expect(by((a) => a.slot === 'basic')).toHaveLength(3);
    expect(by((a) => a.slot === 'dash')).toHaveLength(1);
    expect(by((a) => a.slot === 'skill' && a.unlockLevel === 1)).toHaveLength(3);
    for (const spec of SPEC_IDS) {
      expect(by((a) => a.spec === spec && a.slot === 'skill'), spec).toHaveLength(2);
      expect(by((a) => a.spec === spec && a.slot === 'ultimate'), spec).toHaveLength(1);
    }
    const names = SCHATTEN_ABILITIES.map((a) => a.name);
    for (const n of ['Schattenschritt', 'Todeszeichen', 'Giftklingen', 'Doppelgänger', 'Schattenfalle', 'Hinrichtung']) {
      expect(names, n).toContain(n);
    }
  });

  it('fills every field with valid values', () => {
    for (const a of SCHATTEN_ABILITIES) {
      const w = a.id;
      expect(a.name.length, w).toBeGreaterThan(0);
      expect(a.desc.length, w).toBeGreaterThan(20);
      expect(validIcon(a.icon), `${w} icon ${a.icon}`).toBe(true);
      expect(ANIM_IDS as readonly string[], w).toContain(a.anim);
      expect(a.cooldown, w).toBeGreaterThanOrEqual(0);
      expect(a.windup, w).toBeGreaterThanOrEqual(0);
      expect(a.recover, w).toBeGreaterThanOrEqual(0);
      expect(a.moveFactor >= 0 && a.moveFactor <= 1, w).toBe(true);
      expect(a.range, w).toBeGreaterThanOrEqual(0);
      expect(a.tags.length, w).toBeGreaterThanOrEqual(3);
      if (a.dtype) expect(DAMAGE_TYPES, w).toContain(a.dtype);
      expect(Object.keys(a.params).length, w).toBeGreaterThan(0);
      for (const [k, v] of Object.entries(a.params)) expect(Number.isFinite(v), `${w}.${k}`).toBe(true);
      expect(a.script, w).toBeDefined();
      const script = a.script as string;
      expect(SCRIPT_PALETTE.has(script) || script.startsWith('sc_'), `${w} script ${script}`).toBe(true);
      if (a.spec) expect(SPEC_IDS, w).toContain(a.spec);
      if (a.slot === 'basic') {
        expect(a.cost, w).toBeLessThanOrEqual(0);
        expect(a.cooldown, w).toBe(0);
        expect(a.tags, w).toContain('basic');
      }
      if (a.slot === 'ultimate') {
        expect(a.ultCost, w).toBe(100);
        expect(a.tags, w).toContain('ultimate');
      } else expect(a.ultCost, w).toBeUndefined();
      if (a.slot === 'skill' && a.unlockLevel === undefined) {
        // talent-granted: some node must grant it
        const granted = allNodes.some(({ node }) => bundlesOf(node).some((b) => b.grantAbilities?.includes(a.id)));
        expect(granted, `${w} is not granted by any node`).toBe(true);
      }
      expect(a.vfx?.cast, w).toBeDefined();
      for (const [slot, id] of Object.entries(a.vfx ?? {})) {
        const archetypes = slot === 'zone' ? ZONE_ARCHETYPES : VFX_ARCHETYPES;
        expect(validVisual(id as string, archetypes), `${w} vfx.${slot} ${id}`).toBe(true);
      }
      expect(a.audio?.cast, w).toBeDefined();
      for (const id of Object.values(a.audio ?? {})) expect((id as string).startsWith('sfx_'), `${w} audio ${id}`).toBe(true);
    }
  });

  it('only uses {param} placeholders that exist in params', () => {
    for (const a of SCHATTEN_ABILITIES) {
      const used = [...a.desc.matchAll(/\{(\w+)\}/g)].map((m) => m[1] as string);
      expect(used.length, `${a.id} should explain its numbers`).toBeGreaterThan(0);
      for (const p of used) expect(p in a.params, `${a.id}: {${p}}`).toBe(true);
    }
  });

  it('provides the co-op synergy tags', () => {
    const zoneTags = SCHATTEN_ZONES.flatMap((z) => z.tags);
    expect(zoneTags).toContain('shadow_trap');
    expect(zoneTags).toContain('poison_cloud');
    expect(DB.zones.get('sc_schattenfalle').tags).toContain('shadow_trap');
    expect(DB.zones.get('sc_giftwolke').tags).toContain('poison_cloud');
    expect(abilityById.get('sc_sprengbolzen')?.tags).toContain('explosive');
    expect(DB.projectiles.get('sc_bolzen_explosiv').tags).toContain('explosive');
    expect(DB.projectiles.get('sc_sprengbolzen').tags).toContain('explosive');
  });

  it('resolves every projectile / zone / summon reference', () => {
    for (const [ability, refs] of Object.entries(SCHATTEN_ABILITY_DEFS)) {
      expect(abilityById.has(ability), ability).toBe(true);
      for (const p of refs.proj ?? []) expect(DB.projectiles.has(p), `${ability} → ${p}`).toBe(true);
      for (const z of refs.zone ?? []) expect(DB.zones.has(z), `${ability} → ${z}`).toBe(true);
      for (const s of refs.summon ?? []) expect(DB.summons.has(s), `${ability} → ${s}`).toBe(true);
    }
    for (const p of SCHATTEN_PROJECTILES) {
      expect(p.id.startsWith('sc_'), p.id).toBe(true);
      expect(validVisual(p.visual, PROJ_ARCHETYPES), `${p.id} visual ${p.visual}`).toBe(true);
      for (const e of p.onHit ?? []) checkEffect(e, p.id);
    }
    for (const z of SCHATTEN_ZONES) {
      expect(z.id.startsWith('sc_'), z.id).toBe(true);
      expect(validVisual(z.visual, ZONE_ARCHETYPES), `${z.id} visual ${z.visual}`).toBe(true);
      for (const e of [...(z.enemyTick ?? []), ...(z.allyTick ?? []), ...(z.trap?.trigger ?? [])]) checkEffect(e, z.id);
    }
    for (const s of SCHATTEN_SUMMONS) {
      expect(s.id.startsWith('summon_'), s.id).toBe(true);
      expect(s.model.startsWith('summon_'), s.id).toBe(true);
      expect(DAMAGE_TYPES, s.id).toContain(s.attack.dtype);
      for (const e of s.onDeath ?? []) checkEffect(e, s.id);
    }
    expect(DB.summons.has('summon_sc_doppelgaenger')).toBe(true);
  });
});

describe('schatten: talent trees', () => {
  it('has the six trees with the contract ids, kinds and sizes', () => {
    expect(SCHATTEN_TREES.map((t) => t.id).sort()).toEqual(Object.keys(NODE_PREFIX).sort());
    const size = (id: string) => SCHATTEN_TREES.find((t) => t.id === id)?.nodes.length ?? 0;
    expect(size('schatten_class')).toBeGreaterThanOrEqual(24);
    expect(size('schatten_class')).toBeLessThanOrEqual(30);
    for (const s of SPEC_IDS) {
      expect(size(s), s).toBeGreaterThanOrEqual(16);
      expect(size(s), s).toBeLessThanOrEqual(20);
    }
    for (const id of ['schatten_mods', 'schatten_passives']) {
      expect(size(id), id).toBeGreaterThanOrEqual(10);
      expect(size(id), id).toBeLessThanOrEqual(12);
    }
    for (const t of SCHATTEN_TREES) {
      expect(t.pool, t.id).toBe('class');
      expect(t.classId, t.id).toBe('schatten');
      expect(t.name.length, t.id).toBeGreaterThan(0);
      expect(t.desc.length, t.id).toBeGreaterThan(0);
    }
    expect(DB.talentTrees.get('schatten_class').kind).toBe('class');
    expect(DB.talentTrees.get('schatten_mods').kind).toBe('mods');
    expect(DB.talentTrees.get('schatten_passives').kind).toBe('passives');
  });

  it('uses globally unique node ids with the tree prefix', () => {
    const ids = allNodes.map(({ node }) => node.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const { tree, node } of allNodes) {
      expect(node.id.startsWith(NODE_PREFIX[tree.id] as string), `${node.id} in ${tree.id}`).toBe(true);
      expect(/^[a-z0-9_]+$/.test(node.id), node.id).toBe(true);
    }
    const trigIds = allNodes.flatMap(({ node }) => bundlesOf(node).flatMap((b) => (b.triggers ?? []).map((t) => t.id)));
    expect(new Set(trigIds).size).toBe(trigIds.length);
  });

  it('has valid basic node fields (names, icons, kinds, ranks, grid positions without collisions)', () => {
    for (const tree of SCHATTEN_TREES) {
      const seen = new Set<string>();
      for (const n of tree.nodes) {
        expect(n.name.length, n.id).toBeGreaterThan(0);
        expect(n.desc.length, n.id).toBeGreaterThan(10);
        expect(validIcon(n.icon), `${n.id} icon ${n.icon}`).toBe(true);
        expect(n.maxRank >= 1 && n.maxRank <= 5 && Number.isInteger(n.maxRank), n.id).toBe(true);
        expect(Number.isInteger(n.pos.x) && n.pos.x >= 0 && n.pos.x <= 8, `${n.id} x`).toBe(true);
        expect(Number.isInteger(n.pos.y) && n.pos.y >= 0 && n.pos.y <= 9, `${n.id} y`).toBe(true);
        const key = `${n.pos.x}/${n.pos.y}`;
        expect(seen.has(key), `${n.id} collides at ${key}`).toBe(false);
        seen.add(key);
        expect(bundlesOf(n).length, `${n.id} has no effect`).toBeGreaterThan(0);
        if (['active', 'ultimate', 'branch', 'keystone', 'synergy'].includes(n.kind)) expect(n.maxRank, n.id).toBe(1);
        if (n.kind === 'mastery') expect(n.maxRank, n.id).toBeGreaterThan(1);
        if (n.kind === 'branch') expect(n.exclusiveGroup, n.id).toBeDefined();
        if (n.kind === 'active' || n.kind === 'ultimate') {
          expect(n.atRank1?.grantAbilities?.length, n.id).toBe(1);
        }
      }
    }
  });

  it('resolves requires / exclusiveGroup / grantAbilities / previewAbility / ability mods within the class', () => {
    for (const tree of SCHATTEN_TREES) {
      const byId = new Map(tree.nodes.map((n) => [n.id, n]));
      const groups = new Map<string, TalentNode[]>();
      for (const n of tree.nodes) {
        for (const r of n.requires ?? []) {
          const req = byId.get(r);
          expect(req, `${n.id} requires unknown ${r}`).toBeDefined();
          // prerequisites flow downward
          if (req) expect(req.pos.y, `${n.id} ← ${r}`).toBeLessThan(n.pos.y);
        }
        if (n.requiresAny) expect((n.requires ?? []).length, n.id).toBeGreaterThan(1);
        if (n.exclusiveGroup) groups.set(n.exclusiveGroup, [...(groups.get(n.exclusiveGroup) ?? []), n]);
        if (n.previewAbility) expect(abilityById.has(n.previewAbility), `${n.id} preview`).toBe(true);
        for (const b of bundlesOf(n)) {
          for (const g of b.grantAbilities ?? []) {
            const a = abilityById.get(g);
            expect(a, `${n.id} grants unknown ${g}`).toBeDefined();
            if (tree.kind === 'spec') expect(a?.spec, `${n.id} grants ${g}`).toBe(tree.specId);
            if (n.kind === 'ultimate') expect(a?.slot, n.id).toBe('ultimate');
            if (n.kind === 'active') expect(a?.slot, n.id).toBe('skill');
          }
          for (const m of b.abilityMods ?? []) checkAbilityMod(m, n.id);
          for (const s of b.stats ?? []) checkStat(s, n.id);
          for (const t of b.triggers ?? []) checkTrigger(t, n.id);
          for (const f of b.flags ?? []) expect(f.startsWith('sc_'), `${n.id} flag ${f}`).toBe(true);
        }
        if (n.kind === 'mod') {
          expect(n.previewAbility, `${n.id} needs previewAbility`).toBeDefined();
          expect(bundlesOf(n).some((b) => b.abilityMods?.length), `${n.id} has no ability mod`).toBe(true);
        }
      }
      for (const [g, members] of groups) {
        expect(g.startsWith(NODE_PREFIX[tree.id] as string), g).toBe(true);
        expect(members.length, `group ${g}`).toBeGreaterThanOrEqual(2);
        // exclusive options sit side by side on one tier
        expect(new Set(members.map((m) => m.pos.y)).size, `group ${g} tiers`).toBe(1);
        const xs = members.map((m) => m.pos.x).sort((a, b) => a - b);
        expect((xs[xs.length - 1] as number) - (xs[0] as number), `group ${g} spread`).toBeLessThanOrEqual(2);
      }
    }
  });

  it('keeps perRank to scalable numbers (stats and numeric ability mods only)', () => {
    for (const { node } of allNodes) {
      const p = node.perRank;
      if (!p) continue;
      expect(p.triggers ?? [], node.id).toHaveLength(0);
      expect(p.flags ?? [], node.id).toHaveLength(0);
      expect(p.grantAbilities ?? [], node.id).toHaveLength(0);
      for (const m of p.abilityMods ?? []) expect(m.flag, node.id).toBeUndefined();
    }
    for (const { node } of allNodes) {
      if (node.maxRank > 1) expect(node.perRank, `${node.id}: multi-rank node without perRank`).toBeDefined();
      if (node.maxRank === 1) expect(node.atMax, `${node.id}: use atRank1 on 1-rank nodes`).toBeUndefined();
    }
  });

  it('is acyclic and every node is reachable within its requiredPoints', () => {
    for (const tree of SCHATTEN_TREES) {
      const byId = new Map(tree.nodes.map((n) => [n.id, n]));
      // acyclic: DFS over requires
      const state = new Map<string, number>();
      const visit = (id: string): void => {
        if (state.get(id) === 2) return;
        expect(state.get(id), `cycle at ${id}`).not.toBe(1);
        state.set(id, 1);
        for (const r of byId.get(id)?.requires ?? []) visit(r);
        state.set(id, 2);
      };
      for (const n of tree.nodes) visit(n.id);

      // requiredPoints grow with the tier; tier 0 is free
      const tierPoints = new Map<number, number>();
      for (const n of tree.nodes) {
        const rp = n.requiredPoints ?? 0;
        if (n.pos.y === 0) expect(rp, n.id).toBe(0);
        if (tierPoints.has(n.pos.y)) expect(rp, `${n.id}: same tier, same gate`).toBe(tierPoints.get(n.pos.y));
        tierPoints.set(n.pos.y, rp);
      }
      const tiers = [...tierPoints.keys()].sort((a, b) => a - b);
      for (let i = 1; i < tiers.length; i++) {
        expect(tierPoints.get(tiers[i] as number), `${tree.id} tier ${tiers[i]}`).toBeGreaterThan(
          tierPoints.get(tiers[i - 1] as number) as number,
        );
      }
      expect(tiers[0], tree.id).toBe(0);

      // reachability fix point
      const reachable = new Set<string>();
      let changed = true;
      while (changed) {
        changed = false;
        for (const n of tree.nodes) {
          if (reachable.has(n.id)) continue;
          const reqs = n.requires ?? [];
          const reqOk =
            reqs.length === 0 || (n.requiresAny ? reqs.some((r) => reachable.has(r)) : reqs.every((r) => reachable.has(r)));
          if (reqOk && budgetAbove(tree, n.pos.y, reachable) >= (n.requiredPoints ?? 0)) {
            reachable.add(n.id);
            changed = true;
          }
        }
      }
      for (const n of tree.nodes) expect(reachable.has(n.id), `${n.id} unreachable`).toBe(true);
    }
  });

  it('has description placeholders that match descValues and the actual numbers', () => {
    for (const { node } of allNodes) {
      const used = new Set([...node.desc.matchAll(/\{(\w+)\}/g)].map((m) => m[1] as string));
      const given = new Set(Object.keys(node.descValues ?? {}));
      expect([...used].sort(), `${node.id}: placeholders vs descValues`).toEqual([...given].sort());
      for (const [key, vals] of Object.entries(node.descValues ?? {})) {
        expect(vals.length, `${node.id}.${key} length`).toBe(node.maxRank);
        expect(descValuesMatch(node, vals), `${node.id}.${key} = [${vals.join(', ')}] matches no mod value`).toBe(true);
      }
      // nodes with numbers must show them (grant-only nodes are exempt)
      const numeric = bundlesOf(node).some((b) => b.stats?.length || b.abilityMods?.some((m) => m.value !== undefined));
      if (numeric) expect(used.size, `${node.id} hides its numbers`).toBeGreaterThan(0);
    }
  });

  it('gives each specialisation its skills, ultimate, branches, co-op nodes, mastery and keystone', () => {
    for (const spec of SPEC_IDS) {
      const tree = SCHATTEN_TREES.find((t) => t.id === spec) as TalentTreeDef;
      const kind = (k: string) => tree.nodes.filter((n) => n.kind === k);
      expect(kind('active'), spec).toHaveLength(2);
      expect(kind('ultimate'), spec).toHaveLength(1);
      expect(kind('keystone'), spec).toHaveLength(1);
      expect(kind('mastery'), spec).toHaveLength(1);
      const lastTier = Math.max(...tree.nodes.map((n) => n.pos.y));
      expect(kind('keystone')[0]?.pos.y, spec).toBe(lastTier);
      expect(kind('mastery')[0]?.pos.y, spec).toBe(lastTier);
      expect(kind('mastery')[0]?.maxRank, spec).toBeGreaterThanOrEqual(3);
      const groups = new Set(tree.nodes.filter((n) => n.kind === 'branch').map((n) => n.exclusiveGroup));
      expect(groups.size, `${spec} branch groups`).toBeGreaterThanOrEqual(2);
      const coop = tree.nodes.filter((n) => n.kind === 'synergy' || n.kind === 'coop');
      expect(coop.length, `${spec} coop nodes`).toBeGreaterThanOrEqual(2);
      for (const n of coop) expect(hasCoopHook(n), `${n.id} has no partner hook`).toBe(true);
      // keystones carry a real drawback: at least one negative stat
      const ks = kind('keystone')[0] as TalentNode;
      const drawback = bundlesOf(ks).some((b) => (b.stats ?? []).some((s) => s.value < 0));
      expect(drawback, `${ks.id} drawback`).toBe(true);
      const ultimate = abilityById.get(DB.classes.get('schatten').specs.find((s) => s.id === spec)?.ultimate as string);
      expect(kind('ultimate')[0]?.atRank1?.grantAbilities, spec).toEqual([ultimate?.id]);
    }
    for (const { node } of allNodes) {
      if (node.kind === 'synergy' || node.kind === 'coop') expect(hasCoopHook(node), node.id).toBe(true);
    }
  });

  it('offers exclusive behaviour variants in the mods tree', () => {
    const tree = SCHATTEN_TREES.find((t) => t.id === 'schatten_mods') as TalentTreeDef;
    const groups = new Map<string, TalentNode[]>();
    for (const n of tree.nodes) {
      expect(n.previewAbility, n.id).toBeDefined();
      if (n.exclusiveGroup) groups.set(n.exclusiveGroup, [...(groups.get(n.exclusiveGroup) ?? []), n]);
    }
    expect(groups.size).toBeGreaterThanOrEqual(3);
    for (const [g, members] of groups) {
      // all variants of a group change the same ability
      expect(new Set(members.map((m) => m.previewAbility)).size, g).toBe(1);
    }
    const flags = tree.nodes.flatMap((n) => bundlesOf(n).flatMap((b) => (b.abilityMods ?? []).filter((m) => m.flag)));
    expect(flags.length).toBeGreaterThanOrEqual(5);
  });

  it('stays within the plain-stat share and the point budget', () => {
    const total = allNodes.length;
    const plain = allNodes.filter(({ node }) => isPlainStatNode(node));
    expect(plain.length / total).toBeLessThanOrEqual(0.35);
    const points = allNodes.reduce((sum, { node }) => sum + ranksOf(node), 0);
    expect(points).toBeGreaterThanOrEqual(180);
    expect(points).toBeLessThanOrEqual(230);
  });

  it('accepts the three example builds from docs/classes/schatten.md (70 points each, all gates met)', () => {
    const builds: Record<string, Record<string, number>> = {
      nachtklinge: {
        scc_scharfe_klingen: 5, scc_hinterhaeltig: 3, scc_leichtfuessig: 3, scc_nachsetzen: 1, scc_schattenmantel: 3,
        scc_praezision: 5, scc_stil_dolche: 1, scc_blutgier: 1, scc_doppelsprung: 1, scc_schwachpunkt: 1,
        sca_grosswildjaeger: 3, sca_lauern: 3, sca_todeszeichen: 1, sca_kehlenschnitt: 1, sca_gezeichnet: 3,
        sca_hinrichtung: 1, sca_einzelgaenger: 1, sca_gnadenlos: 3, sca_blutspur: 1, sca_zeichen_des_todes: 1,
        sca_meuchelmord: 3, sca_todestanz: 1, sca_seelenernte: 1, sca_meisterassassine: 5, sca_klinge_der_geduld: 1,
        scm_weiter_schritt: 2, scm_kettenschritt: 1, scm_nachhall: 1,
        scp_klingenhaertung: 5, scp_schattenaffinitaet: 2, scp_reflexe: 3, scp_nachtsicht: 3,
      },
      maskenspieler: {
        scc_leichtfuessig: 3, scc_fokussiert: 3, scc_fokusfluss: 1, scc_nachsetzen: 1, scc_scharfe_klingen: 2,
        scc_verschwinden: 1, scc_schattenmantel: 3, scc_stil_katanas: 1, scc_schattenschleier: 2,
        scc_gemeinsame_jagd: 3, scc_doppelsprung: 1, scc_gezinkte_karten: 1, scc_rueckendeckung: 1,
        scc_fluchtinstinkt: 1,
        sct_verschlagenheit: 3, sct_fallensteller: 3, sct_doppelgaenger: 1, sct_schattenwechsel: 1,
        sct_desorientierung: 1, sct_lebensechte_kopie: 3, sct_rauchbombe: 1, sct_lockvogel: 1, sct_nebelwand: 3,
        sct_komplize: 1, sct_trickreich: 1, sct_puppenspieler: 1, sct_seelentausch: 1, sct_maskenball: 1,
        sct_fluchtkuenstler: 1, sct_grossmeister: 5, sct_herr_der_masken: 1,
        scm_fallenkunde: 2, scm_sogfalle: 1, scm_weiter_schritt: 2, scm_phantomschritt: 1, scm_nachhall: 1,
        scp_ausdauer: 5, scp_narbengewebe: 3, scp_fokusreserve: 2,
      },
      seuchenschuetze: {
        scc_fokussiert: 3, scc_fokusfluss: 1, scc_leichtfuessig: 3, scc_nachsetzen: 1, scc_scharfe_klingen: 2,
        scc_klingenfaecher: 1, scc_schattenmantel: 3, scc_stil_armbrust: 1, scc_klingenregen: 2,
        scc_gemeinsame_jagd: 1, scc_gezinkte_karten: 1, scc_doppelsprung: 1,
        scg_toxikologie: 3, scg_kontaktgift: 3, scg_giftklingen: 1, scg_schwaechendes_gift: 1, scg_tiefe_wunden: 3,
        scg_giftwolke: 1, scg_ansteckung: 1, scg_nervengift: 1, scg_gegengift: 1, scg_dichte_schwaden: 3,
        scg_giftbrand: 1, scg_toxische_detonation: 1, scg_miasma: 1, scg_seuchensturm: 1, scg_seuchenfuerst: 5,
        scg_pesttraeger: 1,
        scm_sprengladung: 2, scm_streubolzen: 1, scm_kettenreaktion: 1, scm_fallenkunde: 2, scm_giftfalle: 1,
        scp_ausdauer: 5, scp_fokusreserve: 3, scp_reflexe: 1, scp_schnelle_haende: 3, scp_opportunist: 3,
      },
    };
    const nodeById = new Map(allNodes.map(({ node }) => [node.id, node]));
    for (const [name, ranks] of Object.entries(builds)) {
      let total = 0;
      for (const [id, rank] of Object.entries(ranks)) {
        const n = nodeById.get(id);
        expect(n, `${name}: unknown node ${id}`).toBeDefined();
        if (!n) continue;
        expect(rank >= 1 && rank <= n.maxRank, `${name}: rank of ${id}`).toBe(true);
        total += rank * (n.cost ?? 1);
      }
      expect(total, `${name}: total points`).toBe(70);
      for (const tree of SCHATTEN_TREES) {
        const chosen = tree.nodes.filter((n) => ranks[n.id] !== undefined);
        const groups = new Set<string>();
        for (const n of chosen) {
          const spentAbove = chosen
            .filter((o) => o.pos.y < n.pos.y)
            .reduce((sum, o) => sum + (ranks[o.id] as number) * (o.cost ?? 1), 0);
          expect(spentAbove, `${name}: gate of ${n.id}`).toBeGreaterThanOrEqual(n.requiredPoints ?? 0);
          const reqs = n.requires ?? [];
          const ok = reqs.length === 0 || (n.requiresAny ? reqs.some((r) => r in ranks) : reqs.every((r) => r in ranks));
          expect(ok, `${name}: requires of ${n.id}`).toBe(true);
          if (n.exclusiveGroup) {
            expect(groups.has(n.exclusiveGroup), `${name}: two picks in ${n.exclusiveGroup}`).toBe(false);
            groups.add(n.exclusiveGroup);
          }
          if (n.requiredLevel) expect(n.requiredLevel, n.id).toBeLessThanOrEqual(60);
        }
      }
    }
  });

  it('prints the content summary', () => {
    const lines = SCHATTEN_TREES.map((t) => {
      const plain = t.nodes.filter(isPlainStatNode).length;
      const pts = t.nodes.reduce((s, n) => s + ranksOf(n), 0);
      return `${t.id}: ${t.nodes.length} nodes, ${pts} ranks, ${plain} plain`;
    });
    const total = allNodes.length;
    const plain = allNodes.filter(({ node }) => isPlainStatNode(node)).length;
    const points = allNodes.reduce((sum, { node }) => sum + ranksOf(node), 0);
    lines.push(`total: ${total} nodes, ${points} ranks, ${plain} plain (${((plain / total) * 100).toFixed(1)} %)`);
    lines.push(`abilities: ${SCHATTEN_ABILITIES.length}`);
    // eslint-disable-next-line no-console
    console.log(lines.join('\n'));
    expect(total).toBeGreaterThan(100);
  });
});
