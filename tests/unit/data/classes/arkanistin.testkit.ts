/**
 * Shared vocabulary and helpers of the Arkanistin talent self-check (tests/unit/data/classes/arkanistin.test.ts).
 * Importing it registers the class kit, the mods tree, the shared zones referenced by trigger effects and the five
 * authored trees.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import '../../../../src/data/content/classes/arkanistin';
import '../../../../src/data/content/classes/arkanistin_mods';
// shared projectiles / zones referenced by trigger effects ('fire_field', 'ice_field')
import '../../../../src/data/content/core/shared';
import { ARKANISTIN_AUTHORED_TREES } from '../../../../src/data/content/classes/arkanistin_trees';
import { DB } from '../../../../src/data/registry';
import type { AbilityDef, EffectOp, ModBundle, TalentNode, TalentTreeDef, TriggerDef } from '../../../../src/data/types';
import { ICON_GLYPHS, ICON_TINTS } from '../../../../src/shared/icons';
import { DAMAGE_TYPES, STATUS_IDS } from '../../../../src/shared/ids';

// ── Vocabulary ───────────────────────────────────────────────────────────────

export const BASE_STATS = [
  'maxHp', 'hpRegen', 'armor', 'resAll', 'power', 'dmgMelee', 'dmgRanged', 'dmgSpell', 'dmgAoe', 'dmgDot', 'dmgBasic', 'dmgSkill',
  'dmgUltimate', 'dmgVsElite', 'dmgVsBoss', 'dmgVsStatus', 'weaponDamage', 'attackSpeed', 'castSpeed', 'critChance', 'critDamage',
  'moveSpeed', 'cdr', 'resourceMax', 'resourceRegen', 'resourceOnHit', 'dashCharges', 'dashCdr', 'lifesteal', 'healPower', 'healTaken',
  'shieldPower', 'statusChance', 'statusDuration', 'areaSize', 'projSpeed', 'projCount', 'range', 'duration', 'minionDamage', 'minionHp',
  'minionCount', 'thorns', 'dodge', 'damageTaken', 'ccResist', 'xpGain', 'goldFind', 'magicFind', 'soulGain', 'ultCharge',
  'potionCharges', 'potionPower', 'reviveSpeed', 'pickupRadius',
];
export const STAT_IDS = new Set<string>([...BASE_STATS, ...DAMAGE_TYPES.map((d) => `res_${d}`), ...DAMAGE_TYPES.map((d) => `dmg_${d}`)]);
export const STAT_OPS = new Set(['add', 'inc', 'more']);
/** Standard stats (docs/SIM_GUIDE.md §2) that have a base value: the only ones where `inc` does anything. */
export const INC_STATS = new Set(['maxHp', 'armor', 'hpRegen', 'weaponDamage', 'resourceMax', 'resourceRegen']);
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
/** Events whose trigger call carries the causing ability (id, tags, damage type) — see sim/combat/triggers.ts. */
export const ABILITY_CTX_EVENTS = new Set(['onHit', 'onBasicHit', 'onSkillHit', 'onCrit', 'onCast', 'onUltimate', 'onDash', 'onDamaged', 'onBlock', 'onKill', 'onEliteKill']);
/** Events that pass a living enemy as the trigger target (statuses still readable). */
export const ENEMY_TARGET_EVENTS = new Set(['onHit', 'onBasicHit', 'onSkillHit', 'onCrit', 'onStatusApplied']);
/** Events with a target actor (enemy, attacker or ally) — effects may use `target: 'target'`. */
export const ACTOR_TARGET_EVENTS = new Set([...ENEMY_TARGET_EVENTS, 'onDamaged', 'onBlock', 'onShieldBreak', 'onDodge', 'onHeal', 'onAllyDowned', 'onRevive', 'onKill', 'onEliteKill']);
/** Events with an event position (target actor or explicit point): area effects around it are allowed. */
export const POSITION_EVENTS = new Set([...ACTOR_TARGET_EVENTS, 'onSynergy']);
export const COOP_EVENTS = new Set(['onRevive', 'onAllyDowned', 'onSynergy', 'onSoulAct']);
export const EFFECT_TARGETS = new Set(['target', 'self', 'partner', 'allies', 'aoeTarget', 'aoeSelf', 'nearest', 'random', 'lowestAlly', 'allEnemies']);
export const ABILITY_CORE_FIELDS = new Set(['cooldown', 'cost', 'windup', 'recover', 'range', 'charges']);
/** Params every hit of every ability understands (sim/abilities/prims.ts). */
export const GENERIC_HIT_PARAMS = new Set(['critBonus', 'critDmgBonus', 'armorPen', 'knockback']);
/** Params a generic script reads with a default although the AbilityDef does not list them (sim/abilities/lib.ts). */
export const SCRIPT_PARAMS: Record<string, string[]> = {
  projectile: ['count', 'spreadDeg'],
  beam: ['hold'],
  ally_heal: ['healCoeff', 'healPct', 'radius', 'allyRange'],
};
/** Scripts that call applySelfStatuses (`self_<status>` / `ally_<status>` params work). */
export const SELF_STATUS_SCRIPTS = new Set(['nova', 'blink', 'dash', 'zone', 'self_buff', 'ally_heal']);
/** Scripts whose hits / zone ticks do NOT apply `st_<status>` params (no hits, or the rift scripts). */
export const NO_HIT_STATUS_SCRIPTS = new Set(['blink', 'ally_heal', 'self_buff', 'ar_dimensionsriss', 'ar_arkane_singularitaet']);
export const ELEMENTS = '(physical|fire|frost|lightning|poison|shadow|holy|soul|arcane|nature|blood|void|sand|water|lava)';
export const VFX_RE = new RegExp(
  `^(hit|explosion|cast|burst|nova|slash|pillar|beam|chain|aura|spawn|death|heal|shield|levelup|pickup|teleport|shatter|ground_crack)_${ELEMENTS}(_[a-z0-9]+)*$`,
);
export const ID_RE = /^[a-z][a-z0-9_]*$/;
export const KINDS = new Set(['passive', 'active', 'mod', 'branch', 'synergy', 'ultimate', 'mechanic', 'coop', 'mastery', 'keystone']);

export const TREE_PREFIX: Record<string, string> = {
  arkanistin_class: 'arc_',
  ar_feuer: 'arf_',
  ar_frost: 'arfr_',
  ar_arkan: 'ara_',
  arkanistin_mods: 'arm_',
  arkanistin_passives: 'arp_',
};
export const SPEC_IDS = ['ar_feuer', 'ar_frost', 'ar_arkan'];
export const AUTHORED_IDS = ['arkanistin_class', 'ar_feuer', 'ar_frost', 'ar_arkan', 'arkanistin_passives'];

/** Everything the wiring engineer has to implement by id — must match the content AND be listed in the docs. */
export const EXPECTED_NEW_ABILITY_FLAGS = ['ar_blizzard:follow', 'ar_flammenwand:ring'];
export const EXPECTED_GENERIC_ABILITY_FLAGS = ['tag:spell|dtype:fire', 'tag:spell|tag:fire'];
export const EXPECTED_BUNDLE_FLAGS = ['ar_burn_spread', 'ar_surge'];
export const EXPECTED_EFFECT_SCRIPTS = ['ar_burn_detonate'];

// ── Helpers ──────────────────────────────────────────────────────────────────

export const CLASS = DB.classes.get('arkanistin');
export const ABILITIES: AbilityDef[] = DB.abilities.all().filter((a) => a.owner === 'arkanistin');
export const abilityById = new Map(ABILITIES.map((a) => [a.id, a]));
export const abilityTags = new Set(ABILITIES.flatMap((a) => a.tags));
export const MODS_TREE = DB.talentTrees.get('arkanistin_mods');
/** All six trees of the class. */
export const TREES: TalentTreeDef[] = [...ARKANISTIN_AUTHORED_TREES, MODS_TREE];
export const authored = (t: TalentTreeDef): boolean => AUTHORED_IDS.includes(t.id);
export const allNodes: { tree: TalentTreeDef; node: TalentNode }[] = TREES.flatMap((tree) => tree.nodes.map((node) => ({ tree, node })));
export const ownNodes = allNodes.filter((x) => authored(x.tree));

export function bundlesOf(n: TalentNode): ModBundle[] {
  return [n.perRank, n.atRank1, n.atMax].filter((b): b is ModBundle => b !== undefined);
}
/** Every ModBundle of the authored trees with a label for error messages. */
export function ownBundles(): { where: string; bundle: ModBundle }[] {
  const out: { where: string; bundle: ModBundle }[] = [];
  for (const { node } of ownNodes) for (const b of bundlesOf(node)) out.push({ where: node.id, bundle: b });
  return out;
}
export function ownTriggers(): { where: string; t: TriggerDef }[] {
  return ownBundles().flatMap(({ where, bundle }) => (bundle.triggers ?? []).map((t) => ({ where, t })));
}
export function ownEffects(): { where: string; on: string; fx: EffectOp }[] {
  return ownTriggers().flatMap(({ where, t }) => t.effects.map((fx) => ({ where: `${where}/${t.id}`, on: t.on, fx })));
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
export function isPlainStatNode(n: TalentNode): boolean {
  const bs = bundlesOf(n);
  const hasStats = bs.some((b) => (b.stats?.length ?? 0) > 0);
  const hasOther = bs.some((b) => (b.abilityMods?.length ?? 0) + (b.triggers?.length ?? 0) + (b.flags?.length ?? 0) + (b.grantAbilities?.length ?? 0) > 0);
  return hasStats && !hasOther;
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
/** Abilities an AbilityMod selector addresses (`<id>`, `tag:<tag>`, `slot:<slot>`). */
export function targetsOf(sel: string): AbilityDef[] {
  if (sel.startsWith('tag:')) return ABILITIES.filter((a) => a.tags.includes(sel.slice(4)));
  if (sel.startsWith('slot:')) return ABILITIES.filter((a) => a.slot === sel.slice(5));
  const a = abilityById.get(sel);
  return a ? [a] : [];
}
/** `st_burn`, `self_fortify_stacks`, `ally_haste` … → parts, or null when it is not a status param. */
export function statusParam(param: string): { prefix: 'st' | 'self' | 'ally'; status: string; suffix: string } | null {
  const m = /^(st|self|ally)_(.+?)(_dur|_stacks)?$/.exec(param);
  if (!m || !(STATUS_IDS as readonly string[]).includes(m[2] as string)) return null;
  return { prefix: m[1] as 'st' | 'self' | 'ally', status: m[2] as string, suffix: m[3] ?? '' };
}
/** Is `param` something the ability (def + its script) really reads? */
export function paramKnown(a: AbilityDef, param: string): boolean {
  if (ABILITY_CORE_FIELDS.has(param) || param in a.params || GENERIC_HIT_PARAMS.has(param)) return true;
  const script = a.script ?? a.id;
  if ((SCRIPT_PARAMS[script] ?? []).includes(param)) return true;
  const sp = statusParam(param);
  if (!sp) return false;
  if (sp.prefix === 'st') return !NO_HIT_STATUS_SCRIPTS.has(script);
  return SELF_STATUS_SCRIPTS.has(script);
}
export const coreBase = (a: AbilityDef, param: string): number => (a as unknown as Record<string, number | undefined>)[param] ?? (param === 'charges' ? 1 : 0);
/** Consequences of a node that hurt the player (used to verify that keystones have a real drawback). */
export function penalties(n: TalentNode): string[] {
  const out: string[] = [];
  for (const b of bundlesOf(n)) {
    for (const s of b.stats ?? []) if (s.stat === 'damageTaken' ? s.value > 0 : s.value < 0) out.push(`${s.stat} ${s.value}`);
    for (const m of b.abilityMods ?? []) {
      if (m.param === undefined || m.value === undefined) continue;
      if ((m.param === 'cost' || m.param === 'cooldown') && m.value > 0) out.push(`${m.ability}.${m.param} +${m.value}`);
      if (m.param === 'charges' && m.value < 0) out.push(`${m.ability}.charges ${m.value}`);
    }
  }
  return out;
}

// ── Documentation ────────────────────────────────────────────────────────────

export const readDoc = (): string => readFileSync(fileURLToPath(new URL('../../../../docs/classes/arkanistin.md', import.meta.url)), 'utf8');

export interface DocBuild {
  title: string;
  /** Tree bullets as written: tree id, the point sum the doc claims, the node entries. */
  trees: { tree: string; claimed: number; entries: [string, number][] }[];
  /** nodeId -> rank over all trees. */
  ranks: Record<string, number>;
}
/** The example builds of § 4: `### 4.x <title>` followed by bullets "- `tree` (points): `node` rank, …". */
export function exampleBuilds(doc: string = readDoc()): DocBuild[] {
  const section = doc.split('\n## 4. ')[1]?.split('\n## 5. ')[0] ?? '';
  return section
    .split('\n### 4.')
    .slice(1)
    .map((block) => {
      const build: DocBuild = { title: block.split('\n')[0] as string, trees: [], ranks: {} };
      for (const m of block.matchAll(/^- `([a-z_]+)` \((\d+)\): ([^]*?)(?=\n- `|\n\n)/gm)) {
        const entries = [...(m[3] as string).matchAll(/`([a-z0-9_]+)` (\d)/g)].map((e): [string, number] => [e[1] as string, Number(e[2])]);
        build.trees.push({ tree: m[1] as string, claimed: Number(m[2]), entries });
        for (const [id, r] of entries) build.ranks[id] = r;
      }
      return build;
    });
}
