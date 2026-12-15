/**
 * Vocabularies and helpers for the Druidin class self-check (druidin.test.ts). Not a test file itself.
 */
import {
  DRUIDIN_ABILITIES,
  DRUIDIN_CLASS,
  DRUIDIN_PROJECTILES,
  DRUIDIN_SUMMONS,
  DRUIDIN_TREES,
  DRUIDIN_ZONES,
} from '../../../../src/data/content/classes/druidin';
import type { AbilityDef, AbilityMod, EffectOp, ModBundle, StatMod, TalentNode, TalentTreeDef, TriggerDef } from '../../../../src/data/types';
import { DAMAGE_TYPES } from '../../../../src/shared/ids';
import { ICON_GLYPHS, ICON_TINTS } from '../../../../src/shared/icons';

// ─────────────────────────────────────────────────────────────────────────────
// Vocabularies
// ─────────────────────────────────────────────────────────────────────────────

export const STAT_IDS = new Set<string>([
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
export const STAT_OPS = new Set(['add', 'inc', 'more']);
/** Flat base stats that may use the percentage operator 'inc'. */
export const INC_STATS = new Set(['maxHp', 'armor', 'hpRegen', 'weaponDamage', 'resourceMax', 'thorns']);
export const TRIGGER_EVENTS = new Set([
  'onHit', 'onBasicHit', 'onSkillHit', 'onCrit', 'onKill', 'onEliteKill', 'onDamaged', 'onDodge', 'onBlock',
  'onShieldBreak', 'onDash', 'onCast', 'onUltimate', 'onHeal', 'onStatusApplied', 'onLowHp', 'onRoomStart',
  'onRoomClear', 'onRevive', 'onAllyDowned', 'onSynergy', 'onSoulAct', 'onInterval', 'onPotion', 'onSummon',
  'onMinionDeath', 'onPickup',
]);
export const EFFECT_TARGETS = new Set(['target', 'self', 'partner', 'allies', 'aoeTarget', 'aoeSelf', 'nearest', 'random', 'lowestAlly', 'allEnemies']);
export const BUILTIN_PARAMS = new Set(['cooldown', 'cost', 'windup', 'recover', 'range', 'charges']);
export const PALETTE = new Set([
  'melee_arc', 'thrust', 'whirl', 'projectile', 'projectile_fan', 'nova', 'ground_aoe', 'beam', 'dash', 'blink',
  'leap_slam', 'zone', 'trap', 'summon', 'buff_self', 'heal_ally', 'shield_ally', 'chain', 'pull',
]);
export const ELEMENTS = 'physical|fire|frost|lightning|poison|shadow|holy|soul|arcane|nature|blood|void|sand|water|lava';
export const VFX_RE = new RegExp(
  `^(hit|explosion|cast|burst|nova|slash|pillar|beam|chain|aura|spawn|death|heal|shield|levelup|pickup|teleport|shatter|ground_crack)(_(${ELEMENTS}))?(_[a-z0-9]+)*$`,
);
export const ZONE_VISUAL_RE = new RegExp(`^(field|circle|cloud|storm|trap|aura|wall|rune|pool)(_(${ELEMENTS}))?(_[a-z0-9]+)*$`);
export const PROJ_VISUAL_RE = new RegExp(`^(bolt|orb|arrow|shard|skull|wave|lob|blade|spear|seed|beam)(_(${ELEMENTS}))?(_[a-z0-9]+)*$`);
export const ID_RE = /^[a-z][a-z0-9_]*$/;

export const TREE_PREFIX: Record<string, string> = {
  druidin_class: 'drc_',
  dr_natur: 'drn_',
  dr_bestien: 'drb_',
  dr_heilung: 'drh_',
  druidin_mods: 'drm_',
  druidin_passives: 'drp_',
};
export const SPEC_IDS = ['dr_natur', 'dr_bestien', 'dr_heilung'];

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

export const abilityById = new Map<string, AbilityDef>(DRUIDIN_ABILITIES.map((a) => [a.id, a]));
export const allNodes: { tree: TalentTreeDef; node: TalentNode }[] = DRUIDIN_TREES.flatMap((tree) => tree.nodes.map((node) => ({ tree, node })));
export const nodeBundles = (n: TalentNode): ModBundle[] => [n.perRank, n.atRank1, n.atMax].filter((b): b is ModBundle => !!b);
/** Every ModBundle of the class with a label for error messages. */
export const allBundles: { where: string; bundle: ModBundle }[] = [
  { where: 'class passive', bundle: DRUIDIN_CLASS.passive.bundle },
  ...allNodes.flatMap(({ node }) => nodeBundles(node).map((bundle) => ({ where: node.id, bundle }))),
];
export const allTriggers: { where: string; trigger: TriggerDef }[] = allBundles.flatMap(({ where, bundle }) =>
  (bundle.triggers ?? []).map((trigger) => ({ where, trigger })),
);
/** Every EffectOp of the class: triggers, projectile onHit, zone ticks / traps, summon onDeath. */
export const allEffects: { where: string; effect: EffectOp }[] = [
  ...allTriggers.flatMap(({ where, trigger }) => trigger.effects.map((effect) => ({ where, effect }))),
  ...DRUIDIN_PROJECTILES.flatMap((p) => (p.onHit ?? []).map((effect) => ({ where: p.id, effect }))),
  ...DRUIDIN_ZONES.flatMap((z) =>
    [...(z.enemyTick ?? []), ...(z.allyTick ?? []), ...(z.trap?.trigger ?? [])].map((effect) => ({ where: z.id, effect })),
  ),
  ...DRUIDIN_SUMMONS.flatMap((s) => (s.onDeath ?? []).map((effect) => ({ where: s.id, effect }))),
];
export const allAbilityMods: { where: string; mod: AbilityMod }[] = allBundles.flatMap(({ where, bundle }) =>
  (bundle.abilityMods ?? []).map((mod) => ({ where, mod })),
);
export const allStatMods: { where: string; mod: StatMod }[] = [
  ...allBundles.flatMap(({ where, bundle }) => (bundle.stats ?? []).map((mod) => ({ where, mod }))),
  ...allEffects.flatMap(({ where, effect }) => (effect.op === 'buff' ? effect.stats.map((mod) => ({ where, mod })) : [])),
];

/** All numbers found anywhere inside a value (deep). */
export function collectNumbers(value: unknown, out: number[] = []): number[] {
  if (typeof value === 'number') out.push(value);
  else if (Array.isArray(value)) for (const v of value) collectNumbers(v, out);
  else if (value && typeof value === 'object') for (const v of Object.values(value)) collectNumbers(v, out);
  return out;
}
export const near = (a: number, b: number): boolean => Math.abs(a - b) < 1e-6;
/** A displayed value matches a data number either raw (seconds, metres, stacks) or as a percentage. */
export const displays = (shown: number, data: number[]): boolean => data.some((n) => near(shown, Math.abs(n)) || near(shown, Math.abs(n) * 100));
export const placeholders = (text: string): string[] => Array.from(text.matchAll(/\{(\w+)\}/g), (m) => m[1] as string);
export const iconOk = (icon: string): boolean => {
  const [glyph, tint, ...rest] = icon.split(':');
  if (rest.length > 0 || !(ICON_GLYPHS as readonly string[]).includes(glyph ?? '')) return false;
  return tint === undefined || tint in ICON_TINTS || /^#[0-9a-f]{6}$/i.test(tint);
};
export const isPlainStatNode = (n: TalentNode): boolean =>
  nodeBundles(n).every(
    (b) => !(b.triggers?.length || b.abilityMods?.length || b.flags?.length || b.grantAbilities?.length) && (b.stats?.length ?? 0) > 0,
  ) && nodeBundles(n).length > 0;
export const abilitiesForRef = (ref: string): AbilityDef[] => {
  if (ref.startsWith('tag:')) return DRUIDIN_ABILITIES.filter((a) => a.tags.includes(ref.slice(4)));
  if (ref.startsWith('slot:')) return DRUIDIN_ABILITIES.filter((a) => a.slot === ref.slice(5));
  const a = abilityById.get(ref);
  return a ? [a] : [];
};
export const isPartnerTrigger = (t: TriggerDef): boolean =>
  ['onSynergy', 'onRevive', 'onAllyDowned', 'onSoulAct'].includes(t.on) ||
  t.cond?.partnerWithin !== undefined ||
  t.cond?.partnerBeyond !== undefined ||
  t.cond?.partnerDowned !== undefined;

/** Greedy purchase simulation (ignores levels). `prefer` wins inside exclusive groups. Returns bought node ids. */
export function simulate(tree: TalentTreeDef, prefer: Set<string>, onlyBelowTier = Infinity): { bought: Set<string>; points: number } {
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
export function requiresClosure(tree: TalentTreeDef, id: string, out = new Set<string>()): Set<string> {
  if (out.has(id)) return out;
  out.add(id);
  const n = tree.nodes.find((x) => x.id === id);
  for (const r of n?.requires ?? []) requiresClosure(tree, r, out);
  return out;
}
