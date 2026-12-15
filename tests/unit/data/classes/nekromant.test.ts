/**
 * Self-check of the Nekromant class content: ids, references, tree structure, descriptions vs. numbers,
 * icons, stats, budgets and documentation coverage of every engine requirement.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  NEKROMANT,
  NE_ABILITIES,
  NE_ABILITY_DEFS,
  NE_PROJECTILES,
  NE_SUMMONS,
  NE_TREES,
  NE_ZONES,
} from '../../../../src/data/content/classes/nekromant';
import { DB } from '../../../../src/data/registry';
import { ANIM_IDS } from '../../../../src/data/types';
import type {
  AbilityDef,
  AbilityMod,
  EffectOp,
  ModBundle,
  StatId,
  StatMod,
  TalentNode,
  TalentTreeDef,
  TriggerDef,
  TriggerEvent,
} from '../../../../src/data/types';
import { ICON_GLYPHS, ICON_TINTS } from '../../../../src/shared/icons';
import { DAMAGE_TYPES, STATUS_IDS } from '../../../../src/shared/ids';
import type { DamageType } from '../../../../src/shared/ids';

// ─────────────────────────────────────────────────────────────────────────────
// Reference tables
// ─────────────────────────────────────────────────────────────────────────────

type PlainStat = Exclude<StatId, `res_${DamageType}` | `dmg_${DamageType}`>;
/** Exhaustive by construction: a missing or unknown key is a compile error. */
const PLAIN_STATS: Record<PlainStat, true> = {
  maxHp: true, hpRegen: true, armor: true, resAll: true, power: true, dmgMelee: true, dmgRanged: true, dmgSpell: true,
  dmgAoe: true, dmgDot: true, dmgBasic: true, dmgSkill: true, dmgUltimate: true, dmgVsElite: true, dmgVsBoss: true,
  dmgVsStatus: true, weaponDamage: true, attackSpeed: true, castSpeed: true, critChance: true, critDamage: true,
  moveSpeed: true, cdr: true, resourceMax: true, resourceRegen: true, resourceOnHit: true, dashCharges: true,
  dashCdr: true, lifesteal: true, healPower: true, healTaken: true, shieldPower: true, statusChance: true,
  statusDuration: true, areaSize: true, projSpeed: true, projCount: true, range: true, duration: true,
  minionDamage: true, minionHp: true, minionCount: true, thorns: true, dodge: true, damageTaken: true, ccResist: true,
  xpGain: true, goldFind: true, magicFind: true, soulGain: true, ultCharge: true, potionCharges: true,
  potionPower: true, reviveSpeed: true, pickupRadius: true,
};
const STAT_IDS = new Set<string>([
  ...Object.keys(PLAIN_STATS),
  ...DAMAGE_TYPES.map((d) => `res_${d}`),
  ...DAMAGE_TYPES.map((d) => `dmg_${d}`),
]);
const STAT_OPS = new Set(['add', 'inc', 'more']);

const TRIGGER_EVENTS: Record<TriggerEvent, true> = {
  onHit: true, onBasicHit: true, onSkillHit: true, onCrit: true, onKill: true, onEliteKill: true, onDamaged: true,
  onDodge: true, onBlock: true, onShieldBreak: true, onDash: true, onCast: true, onUltimate: true, onHeal: true,
  onStatusApplied: true, onLowHp: true, onRoomStart: true, onRoomClear: true, onRevive: true, onAllyDowned: true,
  onSynergy: true, onSoulAct: true, onInterval: true, onPotion: true, onSummon: true, onMinionDeath: true, onPickup: true,
};
const EFFECT_TARGETS = new Set(['target', 'self', 'partner', 'allies', 'aoeTarget', 'aoeSelf', 'nearest', 'random', 'lowestAlly', 'allEnemies']);
const BUILTIN_PARAMS = new Set(['cooldown', 'cost', 'windup', 'recover', 'range', 'charges']);
const PALETTE_SCRIPTS = new Set([
  'melee_arc', 'thrust', 'whirl', 'projectile', 'projectile_fan', 'nova', 'ground_aoe', 'beam', 'dash', 'blink',
  'leap_slam', 'zone', 'trap', 'summon', 'buff_self', 'heal_ally', 'shield_ally', 'chain', 'pull',
]);

const ELEMENTS = '(physical|fire|frost|lightning|poison|shadow|holy|soul|arcane|nature|blood|void|sand|water|lava)';
const VFX_RE = new RegExp(
  `^(hit|explosion|cast|burst|nova|slash|pillar|beam|chain|aura|spawn|death|heal|shield|levelup|pickup|teleport|shatter|ground_crack)(_${ELEMENTS})?(_[a-z0-9]+)?$`,
);
const PROJ_VISUAL_RE = new RegExp(`^(bolt|orb|arrow|shard|skull|wave|lob|blade|spear|seed|beam)(_${ELEMENTS})?(_[a-z0-9]+)?$`);
const ZONE_VISUAL_RE = new RegExp(`^(field|circle|cloud|storm|trap|aura|wall|rune|pool)(_${ELEMENTS})?(_[a-z0-9]+)?$`);

const NODE_PREFIX: Record<string, string> = {
  nekromant_class: 'nec_',
  ne_skelette: 'nesk_',
  ne_seelen: 'nese_',
  ne_flueche: 'nef_',
  nekromant_mods: 'nem_',
  nekromant_passives: 'nep_',
};
const SPEC_IDS = ['ne_skelette', 'ne_seelen', 'ne_flueche'];
const COOP_EVENTS = new Set<TriggerEvent>(['onSynergy', 'onRevive', 'onAllyDowned', 'onSoulAct']);

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

const abilityById = new Map(NE_ABILITIES.map((a) => [a.id, a]));
const allNodes: { tree: TalentTreeDef; node: TalentNode }[] = NE_TREES.flatMap((tree) => tree.nodes.map((node) => ({ tree, node })));
const treeById = new Map(NE_TREES.map((t) => [t.id, t]));

function bundlesOf(node: TalentNode): { key: 'perRank' | 'atRank1' | 'atMax'; bundle: ModBundle }[] {
  const out: { key: 'perRank' | 'atRank1' | 'atMax'; bundle: ModBundle }[] = [];
  if (node.perRank) out.push({ key: 'perRank', bundle: node.perRank });
  if (node.atRank1) out.push({ key: 'atRank1', bundle: node.atRank1 });
  if (node.atMax) out.push({ key: 'atMax', bundle: node.atMax });
  return out;
}
/** Every bundle of the class: passive + all talent nodes. */
function allBundles(): { source: string; bundle: ModBundle }[] {
  const out: { source: string; bundle: ModBundle }[] = [{ source: 'class passive', bundle: NEKROMANT.passive.bundle }];
  for (const { node } of allNodes) for (const b of bundlesOf(node)) out.push({ source: `${node.id}.${b.key}`, bundle: b.bundle });
  return out;
}
function allTriggers(): { source: string; trigger: TriggerDef }[] {
  return allBundles().flatMap(({ source, bundle }) => (bundle.triggers ?? []).map((trigger) => ({ source, trigger })));
}
/** All effect lists reachable from the class content (triggers, projectiles, zones, summons). */
function allEffects(): { source: string; effect: EffectOp }[] {
  const out: { source: string; effect: EffectOp }[] = [];
  for (const { source, trigger } of allTriggers()) for (const effect of trigger.effects) out.push({ source, effect });
  for (const p of NE_PROJECTILES) for (const effect of p.onHit ?? []) out.push({ source: p.id, effect });
  for (const z of NE_ZONES) {
    for (const effect of [...(z.enemyTick ?? []), ...(z.allyTick ?? []), ...(z.trap?.trigger ?? [])]) out.push({ source: z.id, effect });
  }
  for (const s of NE_SUMMONS) for (const effect of s.onDeath ?? []) out.push({ source: s.id, effect });
  return out;
}
function allAbilityMods(): { source: string; mod: AbilityMod }[] {
  return allBundles().flatMap(({ source, bundle }) => (bundle.abilityMods ?? []).map((mod) => ({ source, mod })));
}
function allStats(): { source: string; stat: StatMod }[] {
  const out: { source: string; stat: StatMod }[] = [];
  for (const { source, bundle } of allBundles()) for (const stat of bundle.stats ?? []) out.push({ source, stat });
  for (const { source, effect } of allEffects()) if (effect.op === 'buff') for (const stat of effect.stats) out.push({ source, stat });
  return out;
}
function collectNumbers(value: unknown, out: number[] = []): number[] {
  if (typeof value === 'number') out.push(value);
  else if (Array.isArray(value)) for (const v of value) collectNumbers(v, out);
  else if (value && typeof value === 'object') for (const v of Object.values(value)) collectNumbers(v, out);
  return out;
}
function iconProblem(icon: string): string | null {
  const [glyph, tint, ...rest] = icon.split(':');
  if (rest.length > 0) return 'too many colons';
  if (!(ICON_GLYPHS as readonly string[]).includes(glyph ?? '')) return `unknown glyph "${glyph}"`;
  if (tint !== undefined && !(tint in ICON_TINTS) && !/^#[0-9a-f]{6}$/i.test(tint)) return `unknown tint "${tint}"`;
  return null;
}
function isPlainStatNode(node: TalentNode): boolean {
  const bundles = bundlesOf(node).map((b) => b.bundle);
  const hasStats = bundles.some((b) => (b.stats?.length ?? 0) > 0);
  const hasMore = bundles.some(
    (b) => (b.abilityMods?.length ?? 0) > 0 || (b.triggers?.length ?? 0) > 0 || (b.flags?.length ?? 0) > 0 || (b.grantAbilities?.length ?? 0) > 0,
  );
  return hasStats && !hasMore;
}
const pointsOf = (node: TalentNode): number => node.maxRank * (node.cost ?? 1);

// ─────────────────────────────────────────────────────────────────────────────
// Tests
// ─────────────────────────────────────────────────────────────────────────────

describe('nekromant: registration', () => {
  it('registers class, abilities, defs and trees through DB on import', () => {
    expect(DB.classes.get('nekromant')).toBe(NEKROMANT);
    for (const a of NE_ABILITIES) expect(DB.abilities.get(a.id)).toBe(a);
    for (const p of NE_PROJECTILES) expect(DB.projectiles.get(p.id)).toBe(p);
    for (const z of NE_ZONES) expect(DB.zones.get(z.id)).toBe(z);
    for (const s of NE_SUMMONS) expect(DB.summons.get(s.id)).toBe(s);
    for (const t of NE_TREES) expect(DB.talentTrees.get(t.id)).toBe(t);
  });
});

describe('nekromant: class definition', () => {
  it('has consistent ids, weapons, basics, dash, starters and tree references', () => {
    expect(NEKROMANT.id).toBe('nekromant');
    expect([...NEKROMANT.weapons]).toEqual(['knochensense', 'seelenstab', 'ritualbuch']);
    for (const w of NEKROMANT.weapons) {
      const basic = abilityById.get(NEKROMANT.basicAttacks[w] ?? '');
      expect(basic, `basic attack for ${w}`).toBeDefined();
      expect(basic?.id).toBe(`ne_basic_${w}`);
      expect(basic?.slot).toBe('basic');
      expect(basic?.weapon).toBe(w);
    }
    expect(abilityById.get(NEKROMANT.dash)?.slot).toBe('dash');
    expect(NEKROMANT.dash).toBe('ne_dash');
    for (const s of NEKROMANT.starterSkills) {
      expect(abilityById.get(s)?.slot, s).toBe('skill');
      expect(abilityById.get(s)?.unlockLevel, s).toBe(1);
    }
    expect(NEKROMANT.classTree).toBe('nekromant_class');
    expect(NEKROMANT.modsTree).toBe('nekromant_mods');
    expect(NEKROMANT.passivesTree).toBe('nekromant_passives');
    expect(NEKROMANT.specs.map((s) => s.id)).toEqual(SPEC_IDS);
    for (const spec of NEKROMANT.specs) {
      expect(spec.tree).toBe(spec.id);
      expect(treeById.get(spec.tree)?.kind).toBe('spec');
      expect(treeById.get(spec.tree)?.specId).toBe(spec.id);
      const ult = abilityById.get(spec.ultimate);
      expect(ult?.slot, spec.ultimate).toBe('ultimate');
      expect(ult?.spec).toBe(spec.id);
      expect(iconProblem(spec.icon), spec.icon).toBeNull();
    }
  });

  it('has base stats in the agreed ballpark and a real signature passive', () => {
    const hp = NEKROMANT.baseStats.maxHp ?? 0;
    expect(hp).toBeGreaterThanOrEqual(500);
    expect(hp).toBeLessThanOrEqual(700);
    const hpPerLevel = NEKROMANT.perLevel.maxHp ?? 0;
    expect(hpPerLevel).toBeGreaterThanOrEqual(35);
    expect(hpPerLevel).toBeLessThanOrEqual(50);
    expect(NEKROMANT.baseStats.moveSpeed ?? 0).toBe(0);
    for (const k of [...Object.keys(NEKROMANT.baseStats), ...Object.keys(NEKROMANT.perLevel)]) expect(STAT_IDS.has(k), k).toBe(true);
    expect(NEKROMANT.complexity).toBeGreaterThanOrEqual(1);
    expect(NEKROMANT.complexity).toBeLessThanOrEqual(3);
    expect(NEKROMANT.resource.name).toBe('Seelenkraft');
    const passive = NEKROMANT.passive.bundle;
    expect((passive.triggers?.length ?? 0) + (passive.flags?.length ?? 0)).toBeGreaterThan(0);
    expect(passive.triggers?.length ?? 0).toBeGreaterThan(0);
  });
});

describe('nekromant: abilities and definitions', () => {
  it('provides at least 16 abilities with unique, correctly prefixed ids', () => {
    expect(NE_ABILITIES.length).toBeGreaterThanOrEqual(16);
    expect(new Set(NE_ABILITIES.map((a) => a.id)).size).toBe(NE_ABILITIES.length);
    for (const a of NE_ABILITIES) {
      expect(a.id.startsWith('ne_'), a.id).toBe(true);
      expect(a.id, a.id).toMatch(/^[a-z0-9_]+$/);
      expect(a.owner).toBe('nekromant');
    }
    const bySlot = (slot: AbilityDef['slot']) => NE_ABILITIES.filter((a) => a.slot === slot);
    expect(bySlot('basic')).toHaveLength(3);
    expect(bySlot('dash')).toHaveLength(1);
    expect(bySlot('ultimate')).toHaveLength(3);
    for (const spec of SPEC_IDS) {
      expect(NE_ABILITIES.filter((a) => a.spec === spec && a.slot === 'skill'), spec).toHaveLength(2);
      expect(NE_ABILITIES.filter((a) => a.spec === spec && a.slot === 'ultimate'), spec).toHaveLength(1);
    }
  });

  it('contains every mandatory ability', () => {
    const names = new Set(NE_ABILITIES.map((a) => a.name));
    for (const name of ['Skelettbeschwörung', 'Seelenraub', 'Todesfluch', 'Geisterarmee', 'Seelenexplosion', 'Schwarze Ernte']) {
      expect(names.has(name), name).toBe(true);
    }
  });

  it('uses the synergy tags soul / curse / summon / explosive', () => {
    const tags = new Set(NE_ABILITIES.flatMap((a) => a.tags));
    for (const t of ['soul', 'curse', 'summon', 'explosive']) expect(tags.has(t), t).toBe(true);
    expect(abilityById.get('ne_seelenexplosion')?.tags).toContain('explosive');
    expect(abilityById.get('ne_leichenexplosion')?.tags).toContain('explosive');
  });

  it('has valid fields, anims, icons, vfx / audio ids and description placeholders', () => {
    for (const a of NE_ABILITIES) {
      expect((ANIM_IDS as readonly string[]).includes(a.anim), `${a.id} anim`).toBe(true);
      expect(iconProblem(a.icon), `${a.id} icon ${a.icon}`).toBeNull();
      expect(a.name.length, a.id).toBeGreaterThan(0);
      expect(a.cooldown, a.id).toBeGreaterThanOrEqual(0);
      expect(a.windup, a.id).toBeGreaterThanOrEqual(0);
      expect(a.recover, a.id).toBeGreaterThanOrEqual(0);
      expect(a.moveFactor, a.id).toBeGreaterThanOrEqual(0);
      expect(a.moveFactor, a.id).toBeLessThanOrEqual(1);
      expect(a.tags.length, a.id).toBeGreaterThanOrEqual(2);
      if (a.dtype) {
        expect(DAMAGE_TYPES.includes(a.dtype), a.id).toBe(true);
        expect(a.tags, `${a.id} element tag`).toContain(a.dtype);
      }
      if (a.slot === 'ultimate') expect(a.ultCost, a.id).toBe(100);
      // script: palette primitive or custom '<kürzel>_<name>'
      expect(a.script, a.id).toBeDefined();
      expect(PALETTE_SCRIPTS.has(a.script ?? '') || /^ne_[a-z0-9_]+$/.test(a.script ?? ''), `${a.id} script ${a.script}`).toBe(true);
      // description placeholders resolve from params
      const placeholders = [...a.desc.matchAll(/\{(\w+)\}/g)].map((m) => m[1] ?? '');
      expect(placeholders.length, `${a.id} desc uses params`).toBeGreaterThan(0);
      for (const p of placeholders) expect(p in a.params, `${a.id} desc placeholder {${p}}`).toBe(true);
      for (const [k, v] of Object.entries(a.params)) expect(Number.isFinite(v), `${a.id}.${k}`).toBe(true);
      // vfx / audio
      expect(a.vfx, a.id).toBeDefined();
      expect(a.audio?.cast, a.id).toMatch(/^sfx_ne_[a-z0-9_]+$/);
      if (a.audio?.impact) expect(a.audio.impact, a.id).toMatch(/^sfx_ne_[a-z0-9_]+$/);
      if (a.vfx?.cast) expect(a.vfx.cast, `${a.id} vfx.cast`).toMatch(VFX_RE);
      if (a.vfx?.impact) expect(a.vfx.impact, `${a.id} vfx.impact`).toMatch(VFX_RE);
      if (a.vfx?.trail) expect(VFX_RE.test(a.vfx.trail) || PROJ_VISUAL_RE.test(a.vfx.trail), `${a.id} vfx.trail`).toBe(true);
      if (a.vfx?.zone) expect(VFX_RE.test(a.vfx.zone) || ZONE_VISUAL_RE.test(a.vfx.zone), `${a.id} vfx.zone`).toBe(true);
    }
  });

  it('has valid projectile, zone and summon definitions', () => {
    const ids = [...NE_PROJECTILES, ...NE_ZONES, ...NE_SUMMONS].map((d) => d.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const p of NE_PROJECTILES) {
      expect(p.id.startsWith('ne_proj_'), p.id).toBe(true);
      expect(p.visual, p.id).toMatch(PROJ_VISUAL_RE);
      expect(p.speed * p.lifetime, p.id).toBeGreaterThan(3);
    }
    for (const z of NE_ZONES) {
      expect(z.id.startsWith('ne_zone_'), z.id).toBe(true);
      expect(z.visual, z.id).toMatch(ZONE_VISUAL_RE);
      expect(z.tags.length, z.id).toBeGreaterThan(0);
    }
    for (const s of NE_SUMMONS) {
      expect(s.id.startsWith('summon_'), s.id).toBe(true);
      expect(s.tags, s.id).toContain('summon');
      expect(DAMAGE_TYPES.includes(s.attack.dtype), s.id).toBe(true);
      if (s.attack.proj) expect(DB.projectiles.has(s.attack.proj), `${s.id} proj`).toBe(true);
      if (s.attack.status) expect(STATUS_IDS.includes(s.attack.status), s.id).toBe(true);
    }
    for (const id of ['summon_skelettkrieger', 'summon_skelettmagier', 'summon_knochengolem', 'summon_geist']) {
      expect(DB.summons.has(id), id).toBe(true);
    }
  });

  it('maps abilities to existing definitions and every definition is used', () => {
    const used = new Set<string>();
    const check = (owner: string, ref: { proj?: string; zone?: string; summon?: string }) => {
      if (ref.proj) {
        expect(DB.projectiles.has(ref.proj), `${owner} proj ${ref.proj}`).toBe(true);
        used.add(ref.proj);
      }
      if (ref.zone) {
        expect(DB.zones.has(ref.zone), `${owner} zone ${ref.zone}`).toBe(true);
        used.add(ref.zone);
      }
      if (ref.summon) {
        expect(DB.summons.has(ref.summon), `${owner} summon ${ref.summon}`).toBe(true);
        used.add(ref.summon);
      }
    };
    for (const [abilityId, ref] of Object.entries(NE_ABILITY_DEFS)) {
      expect(abilityById.has(abilityId), abilityId).toBe(true);
      check(abilityId, ref);
      for (const [variant, vref] of Object.entries(ref.variants ?? {})) check(`${abilityId}/${variant}`, vref);
    }
    for (const s of NE_SUMMONS) if (s.attack.proj) used.add(s.attack.proj);
    for (const { effect } of allEffects()) {
      if (effect.op === 'projectile') used.add(effect.proj);
      if (effect.op === 'zone') used.add(effect.zone);
      if (effect.op === 'summon') used.add(effect.summon);
    }
    for (const d of [...NE_PROJECTILES, ...NE_ZONES, ...NE_SUMMONS]) expect(used.has(d.id), `unused definition ${d.id}`).toBe(true);
    // abilities whose script needs a definition have one
    for (const a of NE_ABILITIES) {
      if (a.script === 'summon') expect(NE_ABILITY_DEFS[a.id]?.summon, a.id).toBeDefined();
      if (a.script === 'zone') expect(NE_ABILITY_DEFS[a.id]?.zone, a.id).toBeDefined();
      if (a.script === 'projectile' || a.script === 'projectile_fan') expect(NE_ABILITY_DEFS[a.id]?.proj, a.id).toBeDefined();
    }
  });
});

describe('nekromant: talent trees — structure', () => {
  it('has the six trees with correct ids, kinds, pool and node counts', () => {
    expect(NE_TREES.map((t) => t.id).sort()).toEqual(Object.keys(NODE_PREFIX).sort());
    const count = (id: string) => treeById.get(id)?.nodes.length ?? 0;
    expect(count('nekromant_class')).toBeGreaterThanOrEqual(24);
    expect(count('nekromant_class')).toBeLessThanOrEqual(30);
    for (const spec of SPEC_IDS) {
      expect(count(spec), spec).toBeGreaterThanOrEqual(16);
      expect(count(spec), spec).toBeLessThanOrEqual(20);
    }
    for (const id of ['nekromant_mods', 'nekromant_passives']) {
      expect(count(id), id).toBeGreaterThanOrEqual(10);
      expect(count(id), id).toBeLessThanOrEqual(12);
    }
    for (const t of NE_TREES) {
      expect(t.pool, t.id).toBe('class');
      expect(t.classId, t.id).toBe('nekromant');
    }
    expect(treeById.get('nekromant_class')?.kind).toBe('class');
    expect(treeById.get('nekromant_mods')?.kind).toBe('mods');
    expect(treeById.get('nekromant_passives')?.kind).toBe('passives');
  });

  it('has globally unique, correctly prefixed node ids', () => {
    const ids = allNodes.map((n) => n.node.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const { tree, node } of allNodes) {
      expect(node.id.startsWith(NODE_PREFIX[tree.id] ?? '???'), `${node.id} in ${tree.id}`).toBe(true);
      expect(node.id, node.id).toMatch(/^[a-z0-9_]+$/);
    }
  });

  it('places nodes on a tidy grid without collisions; prerequisites flow downward', () => {
    for (const tree of NE_TREES) {
      const seen = new Set<string>();
      const byId = new Map(tree.nodes.map((n) => [n.id, n]));
      for (const node of tree.nodes) {
        expect(Number.isInteger(node.pos.x) && node.pos.x >= 0 && node.pos.x <= 8, `${node.id} x`).toBe(true);
        expect(Number.isInteger(node.pos.y) && node.pos.y >= 0 && node.pos.y <= 9, `${node.id} y`).toBe(true);
        const key = `${node.pos.x}:${node.pos.y}`;
        expect(seen.has(key), `${node.id} collides at ${key}`).toBe(false);
        seen.add(key);
        expect(node.maxRank, node.id).toBeGreaterThanOrEqual(1);
        expect(node.maxRank, node.id).toBeLessThanOrEqual(5);
        for (const req of node.requires ?? []) {
          const r = byId.get(req);
          expect(r, `${node.id} requires ${req} (must be in the same tree)`).toBeDefined();
          if (r) expect(r.pos.y, `${node.id} must sit below ${req}`).toBeLessThan(node.pos.y);
        }
      }
      // required points never decrease with the tier
      const sorted = [...tree.nodes].sort((a, b) => a.pos.y - b.pos.y);
      let last = 0;
      for (const node of sorted) {
        expect(node.requiredPoints ?? 0, `${node.id} gate`).toBeGreaterThanOrEqual(last);
        last = Math.max(last, node.requiredPoints ?? 0);
      }
      expect(tree.nodes.some((n) => n.pos.y === 0 && !n.requires && !n.requiredPoints), `${tree.id} has a root`).toBe(true);
    }
  });

  it('has well-formed exclusive groups (≥ 2 members, same tree, side by side on one tier)', () => {
    const groups = new Map<string, { tree: string; node: TalentNode }[]>();
    for (const { tree, node } of allNodes) {
      if (!node.exclusiveGroup) continue;
      const list = groups.get(node.exclusiveGroup) ?? [];
      list.push({ tree: tree.id, node });
      groups.set(node.exclusiveGroup, list);
    }
    expect(groups.size).toBeGreaterThanOrEqual(8);
    for (const [group, members] of groups) {
      expect(members.length, group).toBeGreaterThanOrEqual(2);
      expect(new Set(members.map((m) => m.tree)).size, `${group} spans trees`).toBe(1);
      expect(new Set(members.map((m) => m.node.pos.y)).size, `${group} spans tiers`).toBe(1);
      const xs = members.map((m) => m.node.pos.x).sort((a, b) => a - b);
      expect((xs[xs.length - 1] ?? 0) - (xs[0] ?? 0), `${group} not side by side`).toBeLessThanOrEqual(2 * (members.length - 1));
      for (const m of members) {
        expect(m.node.kind, m.node.id).toBe('branch');
        expect(m.node.maxRank, m.node.id).toBe(1);
      }
    }
    for (const { node } of allNodes) if (node.kind === 'branch') expect(node.exclusiveGroup, node.id).toBeDefined();
  });

  it('is acyclic and every node is reachable from tier 0 within its required points', () => {
    for (const tree of NE_TREES) {
      const byId = new Map(tree.nodes.map((n) => [n.id, n]));
      // cycle check (DFS)
      const state = new Map<string, number>();
      const visit = (id: string): void => {
        if (state.get(id) === 2) return;
        expect(state.get(id), `cycle through ${id}`).not.toBe(1);
        state.set(id, 1);
        for (const r of byId.get(id)?.requires ?? []) visit(r);
        state.set(id, 2);
      };
      for (const node of tree.nodes) visit(node.id);

      // reachability fixpoint: a node unlocks when its prerequisites are unlockable and the other unlockable nodes
      // can supply its required points (exclusive groups only count their most expensive member).
      const unlocked = new Set<string>();
      const supply = (except: TalentNode): number => {
        let sum = 0;
        const groupBest = new Map<string, number>();
        for (const id of unlocked) {
          const node = byId.get(id);
          if (!node || node === except) continue;
          if (node.exclusiveGroup) {
            if (node.exclusiveGroup === except.exclusiveGroup) continue;
            groupBest.set(node.exclusiveGroup, Math.max(groupBest.get(node.exclusiveGroup) ?? 0, pointsOf(node)));
          } else sum += pointsOf(node);
        }
        for (const v of groupBest.values()) sum += v;
        return sum;
      };
      let changed = true;
      while (changed) {
        changed = false;
        for (const node of tree.nodes) {
          if (unlocked.has(node.id)) continue;
          const reqs = node.requires ?? [];
          const reqOk = reqs.length === 0 || (node.requiresAny ? reqs.some((r) => unlocked.has(r)) : reqs.every((r) => unlocked.has(r)));
          if (reqOk && supply(node) >= (node.requiredPoints ?? 0)) {
            unlocked.add(node.id);
            changed = true;
          }
        }
      }
      for (const node of tree.nodes) expect(unlocked.has(node.id), `${node.id} unreachable in ${tree.id}`).toBe(true);
    }
  });

  it('gives every specialisation tree its skills, ultimate, keystone, mastery, branches and co-op nodes', () => {
    for (const spec of NEKROMANT.specs) {
      const tree = treeById.get(spec.tree);
      expect(tree).toBeDefined();
      if (!tree) continue;
      const granted = (kind: TalentNode['kind']) =>
        tree.nodes.filter((n) => n.kind === kind).flatMap((n) => bundlesOf(n).flatMap((b) => b.bundle.grantAbilities ?? []));
      const specSkills = NE_ABILITIES.filter((a) => a.spec === spec.id && a.slot === 'skill').map((a) => a.id);
      expect(granted('active').sort(), `${spec.id} actives`).toEqual(specSkills.sort());
      expect(granted('ultimate'), `${spec.id} ultimate`).toEqual([spec.ultimate]);
      const keystones = tree.nodes.filter((n) => n.kind === 'keystone');
      const masteries = tree.nodes.filter((n) => n.kind === 'mastery');
      expect(keystones.length, `${spec.id} keystone`).toBe(1);
      expect(masteries.length, `${spec.id} mastery`).toBe(1);
      expect(masteries[0]?.maxRank ?? 0).toBeGreaterThan(1);
      const maxY = Math.max(...tree.nodes.map((n) => n.pos.y));
      expect(masteries[0]?.pos.y, `${spec.id} mastery is the last tier`).toBe(maxY);
      expect(keystones[0]?.pos.y, `${spec.id} keystone sits right above the mastery`).toBe(maxY - 1);
      // keystone has a real drawback: a negative damage stat, more damage taken, or a restricting flag
      const ks = keystones[0];
      const ksStats = ks ? bundlesOf(ks).flatMap((b) => b.bundle.stats ?? []) : [];
      const ksFlags = ks ? bundlesOf(ks).flatMap((b) => b.bundle.flags ?? []) : [];
      const drawback =
        ksStats.some((s) => (s.stat === 'damageTaken' ? s.value > 0 : s.value < 0)) || ksFlags.some((f) => f.startsWith('ne_no_'));
      expect(drawback, `${spec.id} keystone drawback`).toBe(true);
      expect(new Set(tree.nodes.map((n) => n.exclusiveGroup).filter(Boolean)).size, `${spec.id} branches`).toBeGreaterThanOrEqual(2);
      const coop = tree.nodes.filter((n) => n.kind === 'synergy' || n.kind === 'coop');
      expect(coop.length, `${spec.id} synergy/coop nodes`).toBeGreaterThanOrEqual(2);
      for (const node of coop) {
        const triggers = bundlesOf(node).flatMap((b) => b.bundle.triggers ?? []);
        const partnerAware = triggers.some(
          (t) => COOP_EVENTS.has(t.on) || t.cond?.partnerWithin !== undefined || t.cond?.partnerDowned !== undefined || t.effects.some((e) => 'target' in e && (e.target === 'partner' || e.target === 'allies')),
        );
        expect(partnerAware, `${node.id} must react to the partner`).toBe(true);
      }
    }
  });

  it('offers exclusive behaviour variants for the signature skills in the mods tree', () => {
    const mods = treeById.get('nekromant_mods');
    expect(mods).toBeDefined();
    if (!mods) return;
    for (const node of mods.nodes) {
      expect(node.previewAbility, node.id).toBeDefined();
      expect(bundlesOf(node).flatMap((b) => b.bundle.abilityMods ?? []).length, node.id).toBeGreaterThan(0);
    }
    for (const skill of NEKROMANT.starterSkills) {
      const variants = mods.nodes.filter((n) => n.previewAbility === skill && n.exclusiveGroup);
      expect(variants.length, `${skill} variants`).toBeGreaterThanOrEqual(3);
      expect(new Set(variants.map((v) => v.exclusiveGroup)).size, `${skill} variants share one group`).toBe(1);
      for (const v of variants) {
        const flags = bundlesOf(v).flatMap((b) => b.bundle.abilityMods ?? []).filter((m) => m.flag);
        expect(flags.length, `${v.id} toggles a behaviour flag`).toBeGreaterThanOrEqual(1);
      }
      expect(mods.nodes.some((n) => n.previewAbility === skill && !n.exclusiveGroup && n.maxRank > 1), `${skill} upgrade direction`).toBe(true);
    }
  });
});

describe('nekromant: talent trees — content', () => {
  it('resolves every reference inside the class', () => {
    for (const { node } of allNodes) {
      if (node.previewAbility) expect(abilityById.has(node.previewAbility), `${node.id} previewAbility`).toBe(true);
      for (const { bundle } of bundlesOf(node)) {
        for (const g of bundle.grantAbilities ?? []) expect(abilityById.has(g), `${node.id} grants ${g}`).toBe(true);
      }
      if (node.kind === 'active' || node.kind === 'ultimate') {
        expect(bundlesOf(node).flatMap((b) => b.bundle.grantAbilities ?? []).length, `${node.id} grants an ability`).toBe(1);
      }
    }
    const knownTags = new Set(NE_ABILITIES.flatMap((a) => a.tags));
    for (const { source, mod } of allAbilityMods()) {
      if (mod.ability.startsWith('tag:')) {
        expect(knownTags.has(mod.ability.slice(4)), `${source} ${mod.ability}`).toBe(true);
      } else if (mod.ability.startsWith('slot:')) {
        expect(['basic', 'skill', 'dash', 'ultimate']).toContain(mod.ability.slice(5));
      } else {
        const ability = abilityById.get(mod.ability);
        expect(ability, `${source} ability ${mod.ability}`).toBeDefined();
        if (ability && mod.param) {
          expect(mod.param in ability.params || BUILTIN_PARAMS.has(mod.param), `${source} param ${mod.ability}.${mod.param}`).toBe(true);
        }
      }
      // either a numeric param mod or a flag
      if (mod.flag) {
        expect(mod.param, `${source} flag mod`).toBeUndefined();
      } else {
        expect(mod.param, `${source} param mod`).toBeDefined();
        expect(STAT_OPS.has(mod.op ?? ''), `${source} op`).toBe(true);
        expect(Number.isFinite(mod.value), `${source} value`).toBe(true);
      }
    }
    for (const { source, effect } of allEffects()) {
      if (effect.op === 'projectile') expect(DB.projectiles.has(effect.proj), `${source} proj ${effect.proj}`).toBe(true);
      if (effect.op === 'zone') expect(DB.zones.has(effect.zone), `${source} zone ${effect.zone}`).toBe(true);
      if (effect.op === 'summon') expect(DB.summons.has(effect.summon), `${source} summon ${effect.summon}`).toBe(true);
      if (effect.op === 'cooldown' && effect.ability) expect(abilityById.has(effect.ability), `${source} cooldown ${effect.ability}`).toBe(true);
    }
    for (const { source, trigger } of allTriggers()) {
      if (trigger.cond?.abilityId) expect(abilityById.has(trigger.cond.abilityId), `${source} cond.abilityId`).toBe(true);
    }
  });

  it('uses only valid stats, operators, statuses, damage types, targets and trigger events', () => {
    for (const { source, stat } of allStats()) {
      expect(STAT_IDS.has(stat.stat), `${source} stat ${stat.stat}`).toBe(true);
      expect(STAT_OPS.has(stat.op), `${source} op ${stat.op}`).toBe(true);
      expect(Number.isFinite(stat.value) && stat.value !== 0, `${source} value`).toBe(true);
      if (stat.stat === 'damageTaken') expect(stat.op, `${source} damageTaken uses more`).toBe('more');
    }
    for (const { source, effect } of allEffects()) {
      if ('target' in effect && effect.target !== undefined) expect(EFFECT_TARGETS.has(effect.target), `${source} target`).toBe(true);
      if (effect.op === 'status') expect(STATUS_IDS.includes(effect.status), `${source} status`).toBe(true);
      if ((effect.op === 'damage' || effect.op === 'projectile') && effect.dtype) expect(DAMAGE_TYPES.includes(effect.dtype), source).toBe(true);
      if (effect.op === 'damage' && effect.vfx) expect(effect.vfx, source).toMatch(VFX_RE);
      if (effect.op === 'heal' && effect.vfx) expect(effect.vfx, source).toMatch(VFX_RE);
      if (effect.op === 'vfx') expect(effect.fx, source).toMatch(VFX_RE);
      if (effect.op === 'buff') {
        expect(effect.stats.length, `${source} buff ${effect.id}`).toBeGreaterThan(0);
        expect(effect.duration, source).toBeGreaterThan(0);
        if (effect.icon) expect(iconProblem(effect.icon), `${source} buff icon`).toBeNull();
      }
      if (effect.op === 'script') expect(effect.id, source).toMatch(/^ne_[a-z0-9_]+$/);
    }
    const triggerIds: string[] = [];
    for (const { source, trigger } of allTriggers()) {
      expect(trigger.on in TRIGGER_EVENTS, `${source} event ${trigger.on}`).toBe(true);
      expect(trigger.id, `${source} trigger id`).toBeDefined();
      triggerIds.push(trigger.id ?? '');
      expect(trigger.effects.length, source).toBeGreaterThan(0);
      if (trigger.on === 'onInterval') expect(trigger.interval, `${source} interval`).toBeGreaterThan(0);
      if (trigger.chance !== undefined) expect(trigger.chance > 0 && trigger.chance <= 1, `${source} chance`).toBe(true);
      const c = trigger.cond;
      if (c?.status) expect(STATUS_IDS.includes(c.status), source).toBe(true);
      if (c?.targetStatus) expect(STATUS_IDS.includes(c.targetStatus), source).toBe(true);
      if (c?.selfStatus) expect(STATUS_IDS.includes(c.selfStatus), source).toBe(true);
      if (c?.dtype) expect(DAMAGE_TYPES.includes(c.dtype), source).toBe(true);
      for (const f of [c?.hpBelow, c?.hpAbove, c?.targetHpBelow, c?.targetHpAbove, c?.resourceAbove, c?.resourceBelow]) {
        if (f !== undefined) expect(f > 0 && f <= 1, `${source} fraction cond`).toBe(true);
      }
    }
    expect(new Set(triggerIds).size, 'trigger ids unique').toBe(triggerIds.length);
  });

  it('keeps rank-scaled bundles free of triggers and flags (perRank holds only numeric mods)', () => {
    for (const { node } of allNodes) {
      if (!node.perRank) continue;
      expect(node.perRank.triggers, `${node.id} perRank.triggers`).toBeUndefined();
      expect(node.perRank.flags, `${node.id} perRank.flags`).toBeUndefined();
      expect(node.perRank.grantAbilities, `${node.id} perRank.grantAbilities`).toBeUndefined();
      for (const m of node.perRank.abilityMods ?? []) expect(m.flag, `${node.id} perRank flag`).toBeUndefined();
      if (node.atMax) expect(node.maxRank, `${node.id} atMax needs several ranks`).toBeGreaterThan(1);
    }
  });

  it('gives every node a bundle, a valid icon and a German name / description', () => {
    for (const { node } of allNodes) {
      expect(bundlesOf(node).length, `${node.id} has no effect`).toBeGreaterThan(0);
      expect(iconProblem(node.icon), `${node.id} icon ${node.icon}`).toBeNull();
      expect(node.name.length, node.id).toBeGreaterThan(2);
      expect(node.desc.length, node.id).toBeGreaterThan(10);
      expect(node.desc.trim().endsWith('.'), `${node.id} desc ends with a full stop`).toBe(true);
    }
  });

  it('has descValues whose length equals maxRank and whose numbers match the actual mods', () => {
    for (const { node } of allNodes) {
      const placeholders = new Set([...node.desc.matchAll(/\{(\w+)\}/g)].map((m) => m[1] ?? ''));
      const keys = new Set(Object.keys(node.descValues ?? {}));
      for (const p of placeholders) {
        expect(['v', 'v2'], `${node.id} placeholder {${p}}`).toContain(p);
        expect(keys.has(p), `${node.id} missing descValues.${p}`).toBe(true);
      }
      for (const k of keys) expect(placeholders.has(k), `${node.id} unused descValues.${k}`).toBe(true);

      const perRank = collectNumbers(node.perRank);
      const constant = [...collectNumbers(node.atRank1), ...collectNumbers(node.atMax)];
      for (const [key, values] of Object.entries(node.descValues ?? {})) {
        expect(values.length, `${node.id} descValues.${key} length`).toBe(node.maxRank);
        values.forEach((shown, i) => {
          const rank = i + 1;
          const candidates = [
            ...perRank.flatMap((v) => [Math.abs(v * rank), Math.abs(v * rank * 100)]),
            ...constant.flatMap((v) => [Math.abs(v), Math.abs(v * 100)]),
          ];
          const ok = candidates.some((c) => Math.abs(c - shown) < 1e-6);
          expect(ok, `${node.id} descValues.${key}[${i}] = ${shown} does not match any mod value`).toBe(true);
        });
        // multi-rank values backed by perRank numbers must actually grow
        if (node.maxRank > 1 && perRank.length > 0 && constant.every((c) => Math.abs(c) !== values[0] && Math.abs(c * 100) !== values[0])) {
          expect(values[values.length - 1], `${node.id} descValues.${key} grows`).toBeGreaterThan(values[0] ?? 0);
        }
      }
    }
  });

  it('keeps plain stat nodes at or below 35 % and total ranks within the budget', () => {
    const plain = allNodes.filter((n) => isPlainStatNode(n.node));
    const share = plain.length / allNodes.length;
    expect(share).toBeLessThanOrEqual(0.35);
    const total = allNodes.reduce((sum, n) => sum + pointsOf(n.node), 0);
    expect(total).toBeGreaterThanOrEqual(180);
    expect(total).toBeLessThanOrEqual(230);
    // report (visible with --reporter=verbose)
    const perTree = NE_TREES.map((t) => `${t.id}: ${t.nodes.length} nodes / ${t.nodes.reduce((s, n) => s + pointsOf(n), 0)} ranks / ${t.nodes.filter(isPlainStatNode).length} plain`);
    console.info(`[nekromant] abilities=${NE_ABILITIES.length} nodes=${allNodes.length} ranks=${total} plain=${plain.length} (${(share * 100).toFixed(1)} %)\n  ${perTree.join('\n  ')}`);
  });

  it('keeps single-rank passive power sane', () => {
    for (const { node } of allNodes) {
      if (node.kind !== 'passive' || !node.perRank) continue;
      for (const s of node.perRank.stats ?? []) {
        const fraction = !['maxHp', 'armor', 'resourceMax', 'resourceRegen', 'minionCount', 'hpRegen'].includes(s.stat) || s.op !== 'add';
        if (fraction) expect(Math.abs(s.value), `${node.id} ${s.stat}`).toBeLessThanOrEqual(0.08);
      }
    }
  });
});

// Example builds from docs/classes/nekromant.md (section 2). Kept here so the documented allocations stay legal.
const allOf = (treeId: string, except: string[]): Record<string, number> =>
  Object.fromEntries((treeById.get(treeId)?.nodes ?? []).filter((n) => !except.includes(n.id)).map((n) => [n.id, n.maxRank]));
const EXAMPLE_BUILDS: Record<string, Record<string, number>> = {
  knochenfuerst: {
    ...allOf('ne_skelette', ['nesk_elitegarde', 'nesk_knochensturm']),
    nec_knochenmark: 3, nec_knochenpanzer: 1, nec_totenwache: 3, nec_knochensplitter: 1, nec_splitterpanzer: 2,
    nec_totenpakt: 1, nec_meister_des_grabes: 1, nec_seelenhunger: 3, nec_nachhall: 1, nec_bund_knochen: 1,
    nec_opferritual: 1, nec_blutzoll: 2, nec_wandel_gebein: 1,
    nem_sk_verstaerkung: 3, nem_sk_schuetzen: 1, nem_sr_tiefer_zug: 1, nem_sr_seelenkette: 1,
    nep_zaehigkeit: 5, nep_knochenhaut: 3, nep_seelenwaechter: 1, nep_totenruhe: 1, nep_dunkle_macht: 3,
  },
  seelenbrenner: {
    ...allOf('ne_seelen', ['nese_seelenbrand', 'nese_rachegeister']),
    nec_seelenhunger: 3, nec_nachhall: 1, nec_seelenfluss: 3, nec_bund_seele: 1, nec_splitterseele: 1,
    nec_gemeinsame_ernte: 1, nec_grabeskaelte: 3, nec_fluchzunge: 1, nec_lebensentzug: 3, nec_opferritual: 1,
    nec_blutzoll: 2, nec_wandel_seelenriss: 1, nec_seelenresonanz: 1, nec_seelenueberladung: 1,
    nem_sr_tiefer_zug: 3, nem_sr_seelenfessel: 1, nem_sk_verstaerkung: 1, nem_sk_seelengebunden: 1,
    nep_dunkle_macht: 5, nep_todesnaehe: 1, nep_ernteglueck: 1, nep_seelenfokus: 4,
  },
  seuchenprediger: {
    ...allOf('ne_flueche', ['nef_lehre_ohnmacht', 'nef_vollstreckung']),
    nec_grabeskaelte: 3, nec_fluchzunge: 1, nec_schwaechende_praesenz: 1, nec_lebensentzug: 3, nec_dunkle_vitalitaet: 3,
    nec_fluchsynergie: 1, nec_seelenhunger: 3, nec_nachhall: 1, nec_seelenfluss: 1, nec_bund_fluch: 1,
    nec_wandel_schrecken: 1, nec_seelenresonanz: 1,
    nem_tf_langes_leiden: 3, nem_tf_seuche: 1, nem_sr_tiefer_zug: 1, nem_sr_lebensraub: 1,
    nep_zaehigkeit: 5, nep_knochenhaut: 3, nep_seelenfokus: 5, nep_grabesstille: 1,
  },
};

describe('nekromant: example builds from the documentation', () => {
  const nodeById = new Map(allNodes.map((n) => [n.node.id, n]));
  for (const [name, build] of Object.entries(EXAMPLE_BUILDS)) {
    it(`"${name}" is a legal 70-point allocation of a level-60 character`, () => {
      let total = 0;
      const groups = new Set<string>();
      for (const [id, rank] of Object.entries(build)) {
        const entry = nodeById.get(id);
        expect(entry, `${name}: unknown node ${id}`).toBeDefined();
        if (!entry) continue;
        expect(rank >= 1 && rank <= entry.node.maxRank, `${name}: rank of ${id}`).toBe(true);
        expect(entry.node.requiredLevel ?? 1, `${name}: level for ${id}`).toBeLessThanOrEqual(60);
        if (entry.node.exclusiveGroup) {
          expect(groups.has(entry.node.exclusiveGroup), `${name}: two picks in ${entry.node.exclusiveGroup}`).toBe(false);
          groups.add(entry.node.exclusiveGroup);
        }
        total += rank * (entry.node.cost ?? 1);
      }
      expect(total, `${name}: total points`).toBe(70);

      // buy in any legal order: prerequisites first, tier gates respected per tree
      const spent = new Map<string, number>();
      const bought = new Set<string>();
      let progress = true;
      while (progress) {
        progress = false;
        for (const [id, rank] of Object.entries(build)) {
          if (bought.has(id)) continue;
          const entry = nodeById.get(id);
          if (!entry) continue;
          const reqs = entry.node.requires ?? [];
          const reqOk = reqs.length === 0 || (entry.node.requiresAny ? reqs.some((r) => bought.has(r)) : reqs.every((r) => bought.has(r)));
          const inTree = spent.get(entry.tree.id) ?? 0;
          if (reqOk && inTree >= (entry.node.requiredPoints ?? 0)) {
            bought.add(id);
            spent.set(entry.tree.id, inTree + rank * (entry.node.cost ?? 1));
            progress = true;
          }
        }
      }
      for (const id of Object.keys(build)) expect(bought.has(id), `${name}: cannot legally buy ${id}`).toBe(true);
      // every build unlocks exactly one specialisation ultimate and both of its skills
      const granted = Object.keys(build).flatMap((id) => bundlesOf(nodeById.get(id)?.node as TalentNode).flatMap((b) => b.bundle.grantAbilities ?? []));
      expect(granted.filter((g) => abilityById.get(g)?.slot === 'ultimate'), name).toHaveLength(1);
    });
  }
});

describe('nekromant: documentation covers every engine requirement', () => {
  const doc = readFileSync(fileURLToPath(new URL('../../../../docs/classes/nekromant.md', import.meta.url)), 'utf8');
  const mentioned = (id: string): boolean => doc.includes('`' + id + '`');

  it('documents every custom ability script and every used palette primitive', () => {
    for (const a of NE_ABILITIES) expect(mentioned(a.script ?? a.id), `script ${a.script} (${a.id})`).toBe(true);
  });
  it('documents every AbilityMod flag', () => {
    const flags = new Set(allAbilityMods().map((m) => m.mod.flag).filter((f): f is string => !!f));
    expect(flags.size).toBeGreaterThan(0);
    for (const f of flags) expect(mentioned(f), `ability flag ${f}`).toBe(true);
  });
  it('documents every ModBundle flag and every EffectOp script id', () => {
    const flags = new Set(allBundles().flatMap((b) => b.bundle.flags ?? []));
    for (const f of flags) expect(mentioned(f), `bundle flag ${f}`).toBe(true);
    const scripts = new Set(allEffects().flatMap((e) => (e.effect.op === 'script' ? [e.effect.id] : [])));
    for (const s of scripts) expect(mentioned(s), `effect script ${s}`).toBe(true);
  });
  it('documents every ability, summon, zone, projectile, buff id and talent node', () => {
    for (const a of NE_ABILITIES) expect(mentioned(a.id), a.id).toBe(true);
    for (const d of [...NE_PROJECTILES, ...NE_ZONES, ...NE_SUMMONS]) expect(mentioned(d.id), d.id).toBe(true);
    for (const { effect } of allEffects()) if (effect.op === 'buff') expect(mentioned(effect.id), `buff ${effect.id}`).toBe(true);
    for (const { node } of allNodes) expect(mentioned(node.id), `node ${node.id}`).toBe(true);
  });
});
