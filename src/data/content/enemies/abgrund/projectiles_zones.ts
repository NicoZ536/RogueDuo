/**
 * Der Abgrund — projectiles and zones referenced by enemy / warden / boss attacks.
 * Zone ticks are owned by the casting enemy: `enemyTick` therefore hits players (and their summons).
 * Damage coefficients in zone ticks multiply the owner's damage stat.
 */
import type { ProjectileDef, ZoneDef } from '../../../types';

export const AB_ENEMY_PROJECTILES: ProjectileDef[] = [
  // ── regular roster ─────────────────────────────────────────────────────────
  { id: 'ab_echobolzen', speed: 18, radius: 0.3, lifetime: 0.9, pierce: 0, visual: 'arrow_arcane', tags: ['ranged', 'projectile', 'echo'] },
  { id: 'ab_leerenschnitt', speed: 13, radius: 0.6, lifetime: 0.85, pierce: -1, hitsWalls: true, visual: 'blade_shadow', tags: ['melee', 'projectile'] },
  { id: 'ab_truemmerbrocken', speed: 14, radius: 0.35, lifetime: 1.0, pierce: 0, visual: 'shard_physical', tags: ['ranged', 'projectile'] },
  { id: 'ab_rissgeschoss', speed: 8, radius: 0.4, lifetime: 2.4, pierce: 0, homing: 1.6, visual: 'orb_shadow', tags: ['ranged', 'spell', 'projectile'] },
  // ── Risswandler ────────────────────────────────────────────────────────────
  { id: 'ab_rissbolzen', speed: 15, radius: 0.35, lifetime: 1.4, pierce: 0, visual: 'bolt_shadow', tags: ['ranged', 'spell', 'projectile'] },
  { id: 'ab_rissbrocken', speed: 10, radius: 0.4, lifetime: 1.0, pierce: 0, lobbed: true, explodeRadius: 2, hitsWalls: false, visual: 'lob_shadow', tags: ['spell', 'aoe'] },
  // ── Spiegelzwilling ────────────────────────────────────────────────────────
  { id: 'ab_spiegelsplitter', speed: 17, radius: 0.3, lifetime: 1.1, pierce: 0, visual: 'shard_arcane', tags: ['ranged', 'projectile'] },
  { id: 'ab_scherbe', speed: 10, radius: 0.4, lifetime: 1.1, pierce: 0, lobbed: true, explodeRadius: 1.8, hitsWalls: false, visual: 'lob_arcane', tags: ['spell', 'aoe'] },
  { id: 'ab_spiralsplitter', speed: 9, radius: 0.3, lifetime: 2.6, pierce: 0, visual: 'shard_shadow', tags: ['ranged', 'projectile'] },
  // ── Die Stimme der Leere ───────────────────────────────────────────────────
  { id: 'ab_silbe', speed: 11, radius: 0.4, lifetime: 2.6, pierce: 0, hitsWalls: false, visual: 'orb_arcane', tags: ['spell', 'projectile', 'sound'] },
  { id: 'ab_kanonton', speed: 7.5, radius: 0.35, lifetime: 3.6, pierce: 0, hitsWalls: false, visual: 'orb_arcane_small', tags: ['spell', 'projectile', 'sound'] },
];

export const AB_ENEMY_ZONES: ZoneDef[] = [
  {
    id: 'ab_rissnarbe',
    name: 'Rissnarbe',
    shape: 'circle',
    radius: 1.8,
    duration: 3,
    tickInterval: 0.5,
    enemyTick: [
      { op: 'damage', coeff: 0.25, dtype: 'shadow', target: 'target', tags: ['aoe'], canCrit: false },
      { op: 'status', status: 'voidtouched', stacks: 1, target: 'target', chance: 0.5 },
    ],
    tags: ['shadow', 'rift'],
    visual: 'pool_void',
  },
  {
    id: 'ab_leerenfeld',
    name: 'Leerenfeld',
    shape: 'circle',
    radius: 3,
    duration: 5,
    tickInterval: 0.5,
    enemyTick: [
      { op: 'damage', coeff: 0.3, dtype: 'shadow', target: 'target', tags: ['aoe'], canCrit: false },
      { op: 'status', status: 'voidtouched', stacks: 1, target: 'target', chance: 0.6 },
    ],
    tags: ['shadow', 'rift'],
    visual: 'field_void',
  },
  {
    id: 'ab_glutfleck',
    name: 'Zitierte Glut',
    shape: 'circle',
    radius: 2.8,
    duration: 4,
    tickInterval: 0.5,
    enemyTick: [
      { op: 'damage', coeff: 0.22, dtype: 'fire', target: 'target', tags: ['aoe', 'fire'], canCrit: false },
      { op: 'status', status: 'burn', stacks: 1, target: 'target', chance: 0.5 },
    ],
    tags: ['fire', 'fire_field'],
    visual: 'field_fire',
  },
  {
    id: 'ab_stillezone',
    name: 'Stillezone',
    shape: 'circle',
    radius: 5,
    duration: 8,
    tickInterval: 0.5,
    // No damage: whoever stands inside is silenced; the sim additionally blocks soul acts for units inside
    // zones tagged 'no_soul_act' (see docs/regions/abgrund.md, Engine-Anforderungen).
    enemyTick: [{ op: 'status', status: 'silence', duration: 0.8, target: 'target' }],
    tags: ['shadow', 'silence', 'no_soul_act'],
    visual: 'field_shadow_still',
  },
  {
    id: 'ab_sandstrudel',
    name: 'Zitierter Sand',
    shape: 'circle',
    radius: 3,
    duration: 3,
    tickInterval: 0.5,
    enemyTick: [{ op: 'status', status: 'sanded', stacks: 1, target: 'target' }],
    tags: ['sand'],
    visual: 'pool_sand',
  },
];
