/**
 * Shared vocabulary, fixtures and helpers of the Vernichter talent tree self-check (vernichter.test.ts):
 * the engine semantics the trees are checked against (docs/SIM_GUIDE.md), the expected engine requirement list
 * and small tree / ability-mod utilities. Importing it registers the class, the mods tree and the new trees.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import '../../../../src/data/content/classes/vernichter';
import '../../../../src/data/content/classes/vernichter_mods';
import { VERNICHTER_TREES } from '../../../../src/data/content/classes/vernichter_trees';
import { DB } from '../../../../src/data/registry';
import type { AbilityDef, AbilityMod, ModBundle, StatMod, TalentNode, TalentTreeDef, TriggerDef } from '../../../../src/data/types';
import { ICON_GLYPHS, ICON_TINTS } from '../../../../src/shared/icons';
import { DAMAGE_TYPES, STATUS_IDS } from '../../../../src/shared/ids';

// ── Vocabulary (engine semantics: docs/SIM_GUIDE.md) ─────────────────────────

/** Standard stats: (base + Σadd) × (1 + Σinc) × Π(1 + more). `inc` needs a base to do anything. */
export const STANDARD_STATS = [
  'maxHp', 'hpRegen', 'armor', 'resAll', 'weaponDamage', 'critChance', 'critDamage', 'cdr', 'dashCdr', 'resourceMax', 'resourceRegen',
  'resourceOnHit', 'dashCharges', 'lifesteal', 'projCount', 'minionCount', 'thorns', 'dodge', 'ccResist', 'potionCharges',
];
/** Multiplier stats: (1 + Σadd + Σinc) × Π(1 + more) − 1. */
export const MULTIPLIER_STATS = [
  'power', 'dmgMelee', 'dmgRanged', 'dmgSpell', 'dmgAoe', 'dmgDot', 'dmgBasic', 'dmgSkill', 'dmgUltimate', 'dmgVsElite', 'dmgVsBoss',
  'dmgVsStatus', 'attackSpeed', 'castSpeed', 'moveSpeed', 'healPower', 'healTaken', 'shieldPower', 'statusChance', 'statusDuration',
  'areaSize', 'projSpeed', 'range', 'duration', 'minionDamage', 'minionHp', 'damageTaken', 'xpGain', 'goldFind', 'magicFind', 'soulGain',
  'ultCharge', 'potionPower', 'reviveSpeed', 'pickupRadius',
];
export const STAT_IDS = new Set<string>([...STANDARD_STATS, ...MULTIPLIER_STATS, ...DAMAGE_TYPES.map((d) => `res_${d}`), ...DAMAGE_TYPES.map((d) => `dmg_${d}`)]);
export const STANDARD = new Set<string>([...STANDARD_STATS, ...DAMAGE_TYPES.map((d) => `res_${d}`)]);
/** Standard stats the Vernichter has a base value for (ClassDef.baseStats) — the only ones `inc` works on. */
export const STATS_WITH_BASE = new Set(['maxHp', 'hpRegen', 'armor', 'weaponDamage', 'critChance']);
export const STAT_OPS = new Set(['add', 'inc', 'more']);
/** Flat per-rank steps that are not fractions. */
export const FLAT_STATS = new Set(['resourceMax', 'resourceRegen', 'resourceOnHit', 'hpRegen', 'thorns']);

export const TRIGGER_EVENTS = new Set([
  'onHit', 'onBasicHit', 'onSkillHit', 'onCrit', 'onKill', 'onEliteKill', 'onDamaged', 'onDodge', 'onBlock', 'onShieldBreak', 'onDash',
  'onCast', 'onUltimate', 'onHeal', 'onStatusApplied', 'onLowHp', 'onRoomStart', 'onRoomClear', 'onRevive', 'onAllyDowned', 'onSynergy',
  'onSoulAct', 'onInterval', 'onPotion', 'onSummon', 'onMinionDeath', 'onPickup',
]);
export const COND_KEYS = new Set([
  'abilityId', 'abilityTag', 'dtype', 'targetStatus', 'selfStatus', 'hpBelow', 'hpAbove', 'targetHpBelow', 'targetHpAbove', 'targetIsElite',
  'targetIsBoss', 'partnerWithin', 'partnerBeyond', 'partnerDowned', 'everyNth', 'resourceAbove', 'resourceBelow', 'status', 'synergyId',
  'enemiesNear',
]);
/** Events for which the sim passes the causing ability (id + tags) to the trigger engine (combat/damage.ts, abilities/cast.ts). */
export const EVENTS_WITH_ABILITY = new Set(['onHit', 'onBasicHit', 'onSkillHit', 'onCrit', 'onDamaged', 'onCast', 'onUltimate', 'onDash']);
/** Events with a damage type. */
export const EVENTS_WITH_DTYPE = new Set(['onHit', 'onBasicHit', 'onSkillHit', 'onCrit', 'onDamaged']);
/** Events whose target is a living enemy with statuses (onKill fires after the statuses were cleared). */
export const EVENTS_WITH_ENEMY_TARGET = new Set(['onHit', 'onBasicHit', 'onSkillHit', 'onCrit', 'onStatusApplied', 'onDamaged']);
/** Events that carry at least a position for `aoeTarget`. */
export const EVENTS_WITH_POSITION = new Set([...EVENTS_WITH_ENEMY_TARGET, 'onSynergy', 'onKill', 'onEliteKill']);
export const EFFECT_TARGETS = new Set(['target', 'self', 'partner', 'allies', 'aoeTarget', 'aoeSelf', 'nearest', 'random', 'lowestAlly', 'allEnemies']);
export const ABILITY_CORE_FIELDS = new Set(['cooldown', 'cost', 'windup', 'recover', 'range', 'charges']);
/** Params every hit primitive understands (abilities/prims.ts). */
export const GENERIC_HIT_PARAMS = new Set(['critBonus', 'critDmgBonus', 'armorPen', 'knockback']);
/** Extra params of the generic scripts (abilities/lib.ts) that an AbilityDef may leave at their defaults. */
export const SCRIPT_PARAMS: Record<string, string[]> = {
  melee_arc: ['coeff2', 'coeff3', 'finisherCoeff', 'arcDeg', 'arc3', 'finisherArcDeg', 'comboHits', 'comboWindow', 'finisherCritBonus', 'finisherBleedStacks', 'bleedDuration'],
  vn_unaufhaltsam: ['shieldPct', 'shieldDur', 'healPct'],
};
/**
 * Abilities whose script applies `self_<status>` / `ally_<status>` params (applySelfStatuses): generic scripts
 * `dash`, and the custom scripts of Kriegsschrei, Bollwerk, Blutrausch and Unaufhaltsam (selfBuff factory).
 */
export const SELF_STATUS_ABILITIES = new Set(['vn_dash', 'vn_unaufhaltsam', 'vn_blutrausch', 'vn_kriegsschrei', 'vn_bollwerk']);
export const ELEMENTS = '(physical|fire|frost|lightning|poison|shadow|holy|soul|arcane|nature|blood|void|sand|water|lava)';
export const VFX_RE = new RegExp(
  `^(hit|explosion|cast|burst|nova|slash|pillar|beam|chain|aura|spawn|death|heal|shield|levelup|pickup|teleport|shatter|ground_crack)_${ELEMENTS}(_[a-z0-9]+)*$`,
);
export const ID_RE = /^[a-z][a-z0-9_]*$/;
export const GENERIC_FLAG_RE = new RegExp(`^(dtype:(${DAMAGE_TYPES.join('|')})|tag:[a-z_]+)$`);

export const CLASS_ID = 'vernichter';
export const TREE_PREFIX: Record<string, string> = {
  vernichter_class: 'vnc_',
  vn_berserker: 'vnb_',
  vn_waechter: 'vnw_',
  vn_seelenbrecher: 'vns_',
  vernichter_mods: 'vnm_',
  vernichter_passives: 'vnp_',
};
export const SPEC_IDS = ['vn_berserker', 'vn_waechter', 'vn_seelenbrecher'];
export const RAGE_MAX = 100;

// ── Engine requirement list — must match the content AND be listed in docs/classes/vernichter.md ──────────────

/** Script flags of the mods tree. */
export const EXISTING_ABILITY_FLAGS = ['vn_dash:dash_damage', 'vn_kriegsschrei:fear', 'vn_wirbelsturm:pull', 'vn_zerschmetterer:aftershock', 'vn_zerschmetterer:leap'];
/** Behaviour flags of the five trees: `<ability>:<flag>` (scripts: src/sim/scripts/vernichter.ts). */
export const EXPECTED_ABILITY_FLAGS = [
  'vn_blutrausch:kill_extends',
  'vn_kriegsschrei:taunt',
  'vn_rasende_klinge:return',
  'vn_todesurteil:execute_reset',
  'vn_unaufhaltsam:ram',
];
/** Params that do not exist yet: introduced by a talent (base 0) and read only by the flag behaviour above. */
export const EXPECTED_NEW_PARAMS = [
  'vn_blutrausch:extendMax',
  'vn_blutrausch:extendPerKill',
  'vn_kriegsschrei:tauntDur',
  'vn_rasende_klinge:returnCoeff',
  'vn_rasende_klinge:returnDelay',
  'vn_todesurteil:refundPct',
  'vn_unaufhaltsam:ramCoeff',
  'vn_unaufhaltsam:ramStun',
];
export const EXPECTED_BUNDLE_FLAGS = ['vn_heal_cap', 'vn_immovable', 'vn_rage_no_decay'];
/** Bundle flags that are (part of) a keystone drawback. */
export const DRAWBACK_FLAGS = new Set(['vn_heal_cap']);
export const EXPECTED_EFFECT_SCRIPTS: string[] = [];

// ── Fixtures ─────────────────────────────────────────────────────────────────

export const CLASS = DB.classes.get(CLASS_ID);
export const ABILITIES: AbilityDef[] = DB.abilities.all().filter((a) => a.owner === CLASS_ID);
export const MODS_TREE = DB.talentTrees.get('vernichter_mods');
/** The five trees authored in vernichter_trees/. */
export const NEW_TREES: TalentTreeDef[] = VERNICHTER_TREES;
/** All six trees of the class. */
export const ALL_TREES: TalentTreeDef[] = [...NEW_TREES, MODS_TREE];

export const abilityById = new Map(ABILITIES.map((a) => [a.id, a]));
export const abilityTags = new Set(ABILITIES.flatMap((a) => a.tags));
export const newNodes: { tree: TalentTreeDef; node: TalentNode }[] = NEW_TREES.flatMap((tree) => tree.nodes.map((node) => ({ tree, node })));
export const allNodes: { tree: TalentTreeDef; node: TalentNode }[] = ALL_TREES.flatMap((tree) => tree.nodes.map((node) => ({ tree, node })));

export function bundlesOf(n: TalentNode): ModBundle[] {
  return [n.perRank, n.atRank1, n.atMax].filter((b): b is ModBundle => b !== undefined);
}
export const statsOf = (n: TalentNode): StatMod[] => bundlesOf(n).flatMap((b) => b.stats ?? []);
export const modsOf = (n: TalentNode): AbilityMod[] => bundlesOf(n).flatMap((b) => b.abilityMods ?? []);
export const triggersOf = (n: TalentNode): TriggerDef[] => bundlesOf(n).flatMap((b) => b.triggers ?? []);
export const flagsOf = (n: TalentNode): string[] => bundlesOf(n).flatMap((b) => b.flags ?? []);
export const grantsOf = (n: TalentNode): string[] => bundlesOf(n).flatMap((b) => b.grantAbilities ?? []);

/** Every trigger of the new trees with its node. */
export function newTriggers(): { node: TalentNode; t: TriggerDef }[] {
  return newNodes.flatMap(({ node }) => triggersOf(node).map((t) => ({ node, t })));
}
/** Abilities addressed by an AbilityMod selector (id, `tag:`, `slot:`). */
export function targetsOf(sel: string): AbilityDef[] {
  if (sel.startsWith('tag:')) return ABILITIES.filter((a) => a.tags.includes(sel.slice(4)));
  if (sel.startsWith('slot:')) return ABILITIES.filter((a) => a.slot === sel.slice(5));
  const a = abilityById.get(sel);
  return a ? [a] : [];
}
/** All finite numbers found anywhere inside a value (deep). */
export function numericLeaves(value: unknown, out: number[] = []): number[] {
  if (typeof value === 'number') out.push(value);
  else if (Array.isArray(value)) for (const v of value) numericLeaves(v, out);
  else if (value && typeof value === 'object') for (const v of Object.values(value)) numericLeaves(v, out);
  return out;
}
export const close = (a: number, b: number): boolean => Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(a), Math.abs(b));
export function iconValid(icon: string): boolean {
  const [glyph, tint, ...rest] = icon.split(':');
  if (rest.length > 0 || !glyph || !(ICON_GLYPHS as readonly string[]).includes(glyph)) return false;
  return tint === undefined || tint in ICON_TINTS || /^#[0-9a-f]{6}$/i.test(tint);
}
/** A node that only changes stats (no ability mod, trigger, flag or grant). */
export function isPlainStatNode(n: TalentNode): boolean {
  return statsOf(n).length > 0 && modsOf(n).length + triggersOf(n).length + flagsOf(n).length + grantsOf(n).length === 0;
}
export const rankTotal = (tree: TalentTreeDef): number => tree.nodes.reduce((sum, n) => sum + n.maxRank * (n.cost ?? 1), 0);
/** Points that can be spent in strictly earlier tiers (exclusive groups count once, with their largest member). */
export function pointsBefore(tree: TalentTreeDef, n: TalentNode): number {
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
/** Is `param` something the sim reads on this ability today (def param, core field, generic hit / status / script param)? */
export function paramKnown(a: AbilityDef, param: string): boolean {
  if (ABILITY_CORE_FIELDS.has(param) || param in a.params || GENERIC_HIT_PARAMS.has(param)) return true;
  if ((SCRIPT_PARAMS[a.script ?? a.id] ?? []).includes(param)) return true;
  const st = /^(st|self|ally)_([a-z]+?)(_dur|_stacks)?$/.exec(param);
  if (!st || !(STATUS_IDS as readonly string[]).includes(st[2] as string)) return false;
  if (st[1] === 'st') return true; // every hit primitive applies st_* statuses
  if (st[3] === '_dur') return false; // self_/ally_ params are durations themselves
  return SELF_STATUS_ABILITIES.has(a.id);
}
/** Final value of a param after the given mods (docs/SIM_GUIDE.md §5): (base + Σadd) × (1 + Σinc) × Π(1 + more). */
export function resolveParam(a: AbilityDef, param: string, mods: { mod: AbilityMod; rank: number }[]): number {
  const base = ABILITY_CORE_FIELDS.has(param) ? ((a as unknown as Record<string, number | undefined>)[param] ?? (param === 'charges' ? 1 : 0)) : (a.params[param] ?? 0);
  let add = 0;
  let inc = 0;
  let more = 1;
  for (const { mod, rank } of mods) {
    if (mod.param !== param || !targetsOf(mod.ability).includes(a)) continue;
    const v = (mod.value ?? 0) * rank;
    if (mod.op === 'inc') inc += v;
    else if (mod.op === 'more') more *= Math.max(0, 1 + v);
    else add += v;
  }
  return (base + add) * (1 + inc) * more;
}
/** Ability mods of a node at max rank: perRank × maxRank, atRank1 / atMax × 1. */
export function modsAtMax(n: TalentNode): { mod: AbilityMod; rank: number }[] {
  return [
    ...(n.perRank?.abilityMods ?? []).map((mod) => ({ mod, rank: n.maxRank })),
    ...(n.atRank1?.abilityMods ?? []).map((mod) => ({ mod, rank: 1 })),
    ...(n.atMax?.abilityMods ?? []).map((mod) => ({ mod, rank: 1 })),
  ];
}
export const nodeById = (id: string): TalentNode => {
  const e = allNodes.find((x) => x.node.id === id);
  if (!e) throw new Error(`unknown node ${id}`);
  return e.node;
};
/** Does a keystone hurt? A harmful stat, a harmful ability mod or a drawback flag. */
export function hasDrawback(n: TalentNode): boolean {
  const badStat = statsOf(n).some((s) => (s.stat === 'damageTaken' ? s.value > 0 : s.value < 0));
  const badMod = modsOf(n).some((m) => {
    const value = m.value;
    if (m.param === undefined || value === undefined) return false;
    if (m.param === 'cooldown' || m.param === 'windup' || m.param === 'recover') return value > 0;
    if (m.param === 'cost') return targetsOf(m.ability).some((a) => (a.cost < 0 ? m.op === 'more' && value < 0 : value > 0));
    return value < 0;
  });
  return badStat || badMod || flagsOf(n).some((f) => DRAWBACK_FLAGS.has(f));
}

/** The three example builds of docs/classes/vernichter.md § 4: title and talent ranks. */
export function exampleBuilds(): { title: string; ranks: Record<string, number> }[] {
  const doc = readFileSync(fileURLToPath(new URL('../../../../docs/classes/vernichter.md', import.meta.url)), 'utf8');
  const section = doc.split('\n## 4. ')[1]?.split('\n## 5. ')[0] ?? '';
  return section
    .split('\n### 4.')
    .slice(1)
    .map((block) => {
      const ranks: Record<string, number> = {};
      for (const m of block.matchAll(/^- `[a-z_]+` \(\d+\): ([^]*?)(?=\n- `|\n\n)/gm)) {
        for (const e of (m[1] as string).matchAll(/`([a-z0-9_]+)` (\d)/g)) ranks[e[1] as string] = Number(e[2]);
      }
      return { title: block.split('\n')[0] as string, ranks };
    });
}
