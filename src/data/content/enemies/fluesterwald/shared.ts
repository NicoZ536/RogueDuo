/**
 * Flüsterwald (fw) — shared builders plus the ProjectileDefs / ZoneDefs the region's enemy attacks use.
 *
 * Conventions (docs/ENEMY_GUIDE.md): angles in degrees, distances in metres, times in seconds; `zoneDmg` is the tick
 * damage of a zone left behind as a multiplier of the attacker's damage stat; boss mechanics read their numbers
 * from the attack whose `pattern` equals the mechanic id (parameter carrier, weight 0).
 * Resist maps hold the enemy's own values; RegionDef.enemyMods adds res_nature +0.25 / res_fire −0.20 on top.
 */
import type { DamageType } from '../../../../shared/ids';
import type { AnimId, EnemyAttackDef, ProjectileDef, ZoneDef } from '../../../types';

export const REGION = 'fluesterwald' as const;

/** Difficulty orders for `minDifficulty` (wanderer 0 · veteran 1 · albtraum 2 · verdammnis 3). */
export const DIFF_VETERAN = 1;
export const DIFF_ALBTRAUM = 2;
export const DIFF_VERDAMMNIS = 3;

export interface AttackTiming {
  cd: number;
  range: [number, number];
  windup: number;
  recover: number;
}

/** Compact timing tuple: cooldown, min range, max range, windup, recover. */
export function T(cd: number, min: number, max: number, windup: number, recover: number): AttackTiming {
  return { cd, range: [min, max], windup, recover };
}

/** Builds an EnemyAttackDef with the id `<owner>_<key>` and the audio event `sfx_<owner>_<key>`. */
export function atk(
  owner: string,
  key: string,
  name: string,
  pattern: string,
  t: AttackTiming,
  dmg: number,
  dtype: DamageType,
  anim: AnimId,
  params: Record<string, number>,
  extra: Partial<EnemyAttackDef> = {},
): EnemyAttackDef {
  return {
    id: `${owner}_${key}`,
    name,
    pattern,
    cooldown: t.cd,
    range: t.range,
    windup: t.windup,
    recover: t.recover,
    dmg,
    dtype,
    params,
    anim,
    audio: `sfx_${owner}_${key}`,
    ...extra,
  };
}

/** Parameter carrier for a boss mechanic: never selected by the attack AI (weight 0, not in any phase list). */
export function mechanic(owner: string, mechanicId: string, name: string, params: Record<string, number>, extra: Partial<EnemyAttackDef> = {}): EnemyAttackDef {
  return {
    id: `${owner}_m_${mechanicId}`,
    name,
    pattern: mechanicId,
    cooldown: 0,
    range: [0, 99],
    windup: 0,
    recover: 0,
    dmg: 0,
    dtype: 'nature',
    params,
    anim: 'idle',
    weight: 0,
    telegraph: 'none',
    ...extra,
  };
}

export const FW_PROJECTILES: ProjectileDef[] = [
  // Sporenschütze: straight spore dart.
  { id: 'fw_sporenpfeil', speed: 13, radius: 0.25, lifetime: 1.0, pierce: 0, visual: 'bolt_poison', tags: ['ranged', 'projectile', 'poison'] },
  // Dornenkönigin: thorn volleys and rings.
  { id: 'fw_dorn', speed: 11, radius: 0.25, lifetime: 1.3, pierce: 0, visual: 'seed_nature', tags: ['ranged', 'projectile', 'nature'] },
  // Waldhüter: slow leaf blades of the spiral.
  { id: 'fw_blattklinge', speed: 8, radius: 0.3, lifetime: 2.2, pierce: 0, visual: 'blade_nature', tags: ['ranged', 'projectile', 'nature'] },
  // Waldhüter: seed pods of the mortar (visual only — the ground circle deals the damage).
  { id: 'fw_samenkapsel', speed: 9, radius: 0.4, lifetime: 1.4, pierce: 0, lobbed: true, hitsWalls: false, visual: 'lob_nature', tags: ['ranged', 'projectile', 'aoe', 'nature'] },
];

// Owner = the attacking enemy, so `enemyTick` hits the players. Damage ops take their amount from the spawning
// pattern (`zoneDmg`); the coeff here is only the fallback.
export const FW_ZONES: ZoneDef[] = [
  {
    id: 'fw_giftwolke',
    name: 'Sporenwolke',
    shape: 'circle',
    radius: 2.2,
    duration: 5,
    tickInterval: 1,
    enemyTick: [
      { op: 'damage', coeff: 0.25, dtype: 'poison', target: 'target', tags: ['aoe', 'poison'], canCrit: false },
      { op: 'status', status: 'poison', target: 'target' },
    ],
    tags: ['poison', 'poison_cloud'],
    visual: 'cloud_poison',
  },
  {
    id: 'fw_dornenfeld',
    name: 'Dornengestrüpp',
    shape: 'circle',
    radius: 2.4,
    duration: 7,
    tickInterval: 0.5,
    enemyTick: [
      { op: 'damage', coeff: 0.2, dtype: 'nature', target: 'target', tags: ['aoe', 'nature'], canCrit: false },
      { op: 'status', status: 'slow', target: 'target', duration: 1 },
    ],
    tags: ['nature', 'thorns'],
    visual: 'field_nature',
  },
  // Trigger area of the Sporenschütze's mine: no ticks of its own, the 'mine' pattern handles fuse and blast.
  { id: 'fw_sporenmine', name: 'Sporenkapsel', shape: 'circle', radius: 1.2, duration: 14, tickInterval: 0.1, tags: ['poison', 'trap'], visual: 'trap_poison' },
];
