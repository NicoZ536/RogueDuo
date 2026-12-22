/**
 * Aschelande (al) — shared builders plus the ProjectileDefs / ZoneDefs referenced by the region's enemy attacks.
 *
 * Conventions used by every attack of this region (binding spec: docs/regions/aschelande.md, "Engine-Anforderungen"):
 *  - angles in params are degrees, distances metres, times seconds;
 *  - `zoneDmg`   tick damage of a zone left behind, as a multiplier of the attacker's damage stat;
 *  - `zoneDuration` / `zoneRadius` override the ZoneDef values of `EnemyAttackDef.zone`;
 *  - boss mechanics read their tunables from the boss attack whose `pattern` equals the mechanic id
 *    ("parameter carrier": weight 0, never part of a phase's attack list);
 *  - `al_*` patterns and mechanics are implemented in src/sim/regions/aschelande.
 */
import type { DamageType } from '../../../../shared/ids';
import type { AnimId, EnemyAttackDef, ProjectileDef, ZoneDef } from '../../../types';

export const REGION = 'aschelande' as const;

/** Difficulty orders used for `minDifficulty` (wanderer 0 · veteran 1 · albtraum 2 · verdammnis 3). */
export const DIFF_VETERAN = 1;
export const DIFF_ALBTRAUM = 2;
export const DIFF_VERDAMMNIS = 3;

export interface AttackTiming {
  cd: number;
  range: [number, number];
  windup: number;
  recover: number;
}

/**
 * Compact timing tuple: cooldown, min range, max range, windup, recover. Ranges are gaps between the two bodies and the
 * gap turns negative when a player stands inside a large one (after a charge): "from 0" therefore reaches below it.
 */
export function T(cd: number, min: number, max: number, windup: number, recover: number): AttackTiming {
  return { cd, range: [min > 0 ? min : -5, max], windup, recover };
}

/**
 * Builds an EnemyAttackDef with the id `<owner>_<key>`. Audio defaults to `sfx_<owner>_<key>` (bosses:
 * `sfx_boss_malgrath_<key>`), everything else comes from `extra`.
 */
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

/** Parameter carrier for a boss mechanic script (see file header): never selected by the attack AI. */
export function mechanic(
  owner: string,
  mechanicId: string,
  name: string,
  params: Record<string, number>,
  extra: Partial<EnemyAttackDef> = {},
): EnemyAttackDef {
  return {
    id: `${owner}_m_${mechanicId}`,
    name,
    pattern: mechanicId,
    cooldown: 0,
    range: [0, 99],
    windup: 0,
    recover: 0,
    dmg: 0,
    dtype: 'fire',
    params,
    anim: 'idle',
    weight: 0,
    telegraph: 'none',
    ...extra,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Projectiles
// ─────────────────────────────────────────────────────────────────────────────

export const AL_PROJECTILES: ProjectileDef[] = [
  // Funkenschleuderer: straight sling shot.
  { id: 'al_glutkugel', speed: 13, radius: 0.25, lifetime: 1.0, pierce: 0, visual: 'bolt_fire', tags: ['ranged', 'projectile', 'fire'] },
  // Funkenschleuderer: lobbed ember clump, leaves a small fire field where it lands.
  { id: 'al_glutbrocken', speed: 9, radius: 0.3, lifetime: 1.2, pierce: 0, lobbed: true, explodeRadius: 1.2, hitsWalls: false, visual: 'lob_fire', tags: ['ranged', 'projectile', 'aoe', 'fire'] },
  // Schlackenbestie: slag mortar, leaves a lava pool.
  { id: 'al_schlackebrocken', speed: 10, radius: 0.5, lifetime: 1.2, pierce: 0, lobbed: true, explodeRadius: 2.2, hitsWalls: false, visual: 'lob_lava', tags: ['ranged', 'projectile', 'aoe', 'fire'] },
  // Aschepriester: thrown censer, bursts into a blinding incense cloud.
  { id: 'al_weihrauchfass', speed: 9, radius: 0.4, lifetime: 1.0, pierce: 0, lobbed: true, explodeRadius: 3, hitsWalls: false, visual: 'lob_shadow', tags: ['ranged', 'projectile', 'aoe', 'shadow'] },
  // Aschepriester (Verdammnis): slow ember from the burning book, fired in spirals.
  { id: 'al_buchglut', speed: 7.5, radius: 0.3, lifetime: 3.2, pierce: 0, visual: 'orb_fire', tags: ['ranged', 'projectile', 'spell', 'fire'] },
  // Malgrath: volley arrows of the wall archers; cross the whole yard, ignore props and walls.
  { id: 'al_brandpfeil', speed: 26, radius: 0.3, lifetime: 1.8, pierce: -1, hitsWalls: false, visual: 'arrow_fire', tags: ['ranged', 'projectile', 'fire'] },
];

// ─────────────────────────────────────────────────────────────────────────────
// Zones (owner = the attacking enemy; `enemyTick` therefore hits the players)
// A damage op without coeff uses the per-tick damage set by the spawning pattern (`zoneDmg`).
// ─────────────────────────────────────────────────────────────────────────────

function fireZone(id: string, name: string, radius: number, duration: number, burnChance: number, visual: string, extraTags: string[] = []): ZoneDef {
  return {
    id,
    name,
    shape: 'circle',
    radius,
    duration,
    tickInterval: 0.5,
    enemyTick: [
      { op: 'damage', dtype: 'fire', target: 'target', tags: ['aoe', 'fire'], canCrit: false },
      { op: 'status', status: 'burn', target: 'target', chance: burnChance, duration: 3 },
    ],
    tags: ['fire', 'fire_field', ...extraTags],
    visual,
  };
}

export const AL_ZONES: ZoneDef[] = [
  fireZone('al_feuerfeld_klein', 'Glutnest', 1.2, 4, 0.15, 'field_fire'),
  fireZone('al_feuerfeld', 'Feuerfeld', 3, 6, 0.2, 'field_fire'),
  fireZone('al_lavalache', 'Schlackelache', 2.2, 6, 0.25, 'pool_lava', ['lava']),
  fireZone('al_glutspur', 'Glutspur', 1.3, 5, 0.15, 'field_fire_trail'),
  fireZone('al_brandspur', 'Brandspur', 1.3, 6, 0.15, 'field_fire_brand'),
  {
    // Rußklinge: soot charge on the ground; the pattern 'mine' springs it (the zone itself does nothing).
    id: 'al_russfalle',
    name: 'Rußladung',
    shape: 'circle',
    radius: 1.6,
    duration: 8,
    tickInterval: 0.1,
    tags: ['shadow', 'smoke'],
    visual: 'cloud_shadow',
  },
  {
    // Magmakoloss breath: the cone he sprayed stays liquid for a while (radius/width are overridden by the pattern).
    id: 'al_magmalache',
    name: 'Magmalache',
    shape: 'cone',
    radius: 7,
    width: 0.44,
    duration: 6,
    tickInterval: 0.5,
    enemyTick: [
      { op: 'damage', dtype: 'fire', target: 'target', tags: ['aoe', 'fire'], canCrit: false },
      { op: 'status', status: 'burn', target: 'target', chance: 0.6, duration: 3 },
    ],
    tags: ['fire', 'fire_field', 'lava'],
    visual: 'pool_lava',
  },
  {
    // Aschepriester censer: light shadow damage, keeps everyone inside blind.
    id: 'al_weihrauchwolke',
    name: 'Weihrauchschwaden',
    shape: 'circle',
    radius: 3,
    duration: 7,
    tickInterval: 1,
    enemyTick: [
      { op: 'damage', dtype: 'shadow', target: 'target', tags: ['aoe', 'shadow'], canCrit: false },
      { op: 'status', status: 'blind', target: 'target', duration: 1.5 },
    ],
    tags: ['shadow', 'smoke'],
    visual: 'cloud_shadow',
  },
];
