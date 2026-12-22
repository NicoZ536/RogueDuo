/**
 * Shared expectations and helpers of the frostkrone self-check (tests/unit/data/regions/frostkrone.test.ts).
 * The expectations are hard-coded from docs/REGION_BRIEFS.md §4 and docs/STORY_BIBLE.md §16.3 on purpose.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { FK_ALL_ENEMIES, FK_BOSS, FK_ENEMIES, FK_PROJECTILES, FK_WARDENS, FK_ZONES } from '../../../../src/data/content/enemies/frostkrone';
import { FK_BOONS, FK_MODIFIERS, FK_PROPS } from '../../../../src/data/content/world/frostkrone';
import { ANIM_IDS } from '../../../../src/data/types';
import type { BossDef, EffectOp, EnemyAttackDef, EnemyDef, ModBundle } from '../../../../src/data/types';
import { ICON_GLYPHS, ICON_TINTS } from '../../../../src/shared/icons';
import { DAMAGE_TYPES, STATUS_IDS } from '../../../../src/shared/ids';

export const DOC = readFileSync(fileURLToPath(new URL('../../../../docs/regions/frostkrone.md', import.meta.url)), 'utf8');

// ── expectations hard-coded from docs/REGION_BRIEFS.md §4 and docs/STORY_BIBLE.md §16.3 ─────────────────────────
export const ROSTER: Record<string, { category: string; archetype: string; minStage: number }> = {
  fk_frostling: { category: 'swarmer', archetype: 'chaser', minStage: 1 },
  fk_reifklinge: { category: 'melee', archetype: 'chaser', minStage: 1 },
  fk_gletscherschild: { category: 'armored', archetype: 'guardian', minStage: 1 },
  fk_zapfenschuetze: { category: 'ranged', archetype: 'kiter', minStage: 1 },
  fk_schneeweberin: { category: 'caster', archetype: 'caster', minStage: 2 },
  fk_klagefrau: { category: 'summoner', archetype: 'summoner', minStage: 2 },
  fk_firnschleicher: { category: 'assassin', archetype: 'assassin', minStage: 2 },
  fk_gletscherhauer: { category: 'brute', archetype: 'charger', minStage: 2 },
  fk_kaeltelicht: { category: 'support', archetype: 'support', minStage: 2 },
};
export const WARDEN_IDS = ['fk_mb_frostwyrm', 'fk_mb_eisgardist'];
export const BOSS_ID = 'boss_ylvara';
export const THEMES = ['fk_nordpass', 'fk_gefrorener_zug', 'fk_gletscherspalte', 'fk_hochfirn', 'fk_stille_halle'];
export const HAZARD_IDS = ['hz_ice_floor', 'hz_frost_aura', 'hz_freeze_zone', 'hz_collapsing_ice', 'hz_blizzard_gust'];
export const BRIEF_PROPS = [
  'fk_ice_pillar', 'fk_ice_pillar_cracked', 'fk_frozen_figure', 'fk_snow_drift', 'fk_rock_frost', 'fk_pine_frozen', 'fk_brazier',
  'fk_steel_gate', 'fk_banner_hochfirn', 'fk_icicle_cluster', 'fk_bier_empty', 'fk_lantern_procession', 'fk_statue_king',
  'fk_sarcophagus', 'fk_ice_wall', 'fk_weapon_rack_frozen', 'fk_wyrm_bones', 'fk_frost_crystal', 'fk_sled_wreck', 'fk_ice_bridge',
];
export const BRIEF_DESTRUCTIBLE = ['fk_ice_pillar_cracked', 'fk_icicle_cluster', 'fk_ice_wall', 'fk_weapon_rack_frozen', 'fk_frost_crystal', 'fk_sled_wreck'];
export const BRIEF_TALL = ['fk_ice_pillar', 'fk_ice_pillar_cracked', 'fk_pine_frozen', 'fk_steel_gate', 'fk_statue_king', 'fk_ice_wall'];
export const BRIEF_DECOR = ['fk_snow_drift', 'fk_banner_hochfirn', 'fk_ice_bridge', 'fk_bedroll'];

export const LIBRARY_PATTERNS = new Set([
  'melee_arc', 'thrust', 'slam', 'ground_aoe', 'charge', 'leap', 'shot', 'spread', 'burst', 'ring', 'spiral', 'mortar', 'beam', 'breath',
  'wave', 'trail', 'pull', 'push', 'teleport_strike', 'summon', 'heal_allies', 'buff_allies', 'shield_allies', 'mine', 'tether',
  'mark_target', 'sweep', 'enrage', 'line', 'cross',
]);
export const LIBRARY_MECHANICS = new Set(['rune_channel', 'soul_tether', 'split_soak', 'add_waves', 'arena_hazard_cycle', 'weak_point']);
export const GENERIC_HAZARD_SCRIPTS = new Set([
  'periodic_zone', 'eruption', 'current', 'quicksand', 'snare', 'darkness', 'cloud', 'tile_toggle', 'collapse', 'teleporter',
  'gravity_well', 'electrified_water', 'random_strike', 'slippery', 'freezing',
]);
export const AI_ARCHETYPES = new Set(['chaser', 'charger', 'kiter', 'caster', 'summoner', 'assassin', 'guardian', 'leaper', 'bomber', 'turret', 'burrower', 'support', 'boss']);
export const TELEGRAPHS = new Set(['circle', 'cone', 'line', 'ring', 'rect', 'none']);
export const ANIMS = new Set<string>(ANIM_IDS);
export const STATUSES = new Set<string>(STATUS_IDS);
export const DTYPES = new Set<string>(DAMAGE_TYPES);

export const STAT_IDS = new Set<string>([
  'maxHp', 'hpRegen', 'armor', 'resAll', 'power', 'dmgMelee', 'dmgRanged', 'dmgSpell', 'dmgAoe', 'dmgDot', 'dmgBasic', 'dmgSkill',
  'dmgUltimate', 'dmgVsElite', 'dmgVsBoss', 'dmgVsStatus', 'weaponDamage', 'attackSpeed', 'castSpeed', 'critChance', 'critDamage',
  'moveSpeed', 'cdr', 'resourceMax', 'resourceRegen', 'resourceOnHit', 'dashCharges', 'dashCdr', 'lifesteal', 'healPower', 'healTaken',
  'shieldPower', 'statusChance', 'statusDuration', 'areaSize', 'projSpeed', 'projCount', 'range', 'duration', 'minionDamage', 'minionHp',
  'minionCount', 'thorns', 'dodge', 'damageTaken', 'ccResist', 'xpGain', 'goldFind', 'magicFind', 'soulGain', 'ultCharge', 'potionCharges',
  'potionPower', 'reviveSpeed', 'pickupRadius',
  ...DAMAGE_TYPES.map((t) => `res_${t}`),
  ...DAMAGE_TYPES.map((t) => `dmg_${t}`),
]);

// ── helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────
export const regulars = FK_ENEMIES as readonly EnemyDef[];
export const bosses: readonly BossDef[] = [...FK_WARDENS, FK_BOSS];
export const all = FK_ALL_ENEMIES;
export const projIds = new Set(FK_PROJECTILES.map((p) => p.id));
export const zoneIds = new Set(FK_ZONES.map((z) => z.id));
export const enemyIds = new Set(all.map((e) => e.id));
export const propIds = new Set(FK_PROPS.map((p) => p.id));

export const text = (s: unknown): boolean => typeof s === 'string' && s.trim().length > 0;
export const unique = (ids: readonly string[]): boolean => new Set(ids).size === ids.length;
export const iconOk = (icon: string): boolean => {
  const [glyph, tint, ...rest] = icon.split(':');
  if (rest.length > 0 || !(ICON_GLYPHS as readonly string[]).includes(glyph ?? '')) return false;
  return tint === undefined || tint in ICON_TINTS || /^#[0-9a-f]{6}$/i.test(tint);
};
/** Short prefix every attack id of an enemy must carry. */
export const attackPrefix = (e: EnemyDef): string => (e.id === BOSS_ID ? 'ylvara_' : `${e.id.replace('_mb_', '_')}_`);
export const isDamaging = (a: EnemyAttackDef): boolean => a.dmg > 0;

/** All EffectOps reachable from the region's data, with a label for error messages. */
export function collectEffects(): { where: string; op: EffectOp }[] {
  const out: { where: string; op: EffectOp }[] = [];
  const push = (where: string, ops: readonly EffectOp[] | undefined): void => {
    for (const op of ops ?? []) out.push({ where, op });
  };
  for (const e of all) push(`${e.id}.onDeath`, e.onDeath);
  for (const b of bosses) for (const ph of b.phases) push(`${b.id}.${ph.name}.onEnter`, ph.onEnter?.effects);
  for (const p of FK_PROJECTILES) push(`${p.id}.onHit`, p.onHit);
  for (const z of FK_ZONES) {
    push(`${z.id}.enemyTick`, z.enemyTick);
    push(`${z.id}.allyTick`, z.allyTick);
    push(`${z.id}.trap`, z.trap?.trigger);
  }
  for (const p of FK_PROPS) push(`${p.id}.onDestroy`, p.destructible?.onDestroy);
  const bundle = (where: string, b: ModBundle | undefined): void => {
    for (const t of b?.triggers ?? []) push(`${where}.${t.id ?? t.on}`, t.effects);
  };
  for (const b of FK_BOONS) bundle(b.id, b.bundle);
  for (const m of FK_MODIFIERS) bundle(m.id, m.playerBundle);
  return out;
}
