/**
 * Druidin — projectiles, zones and summons used by her abilities, talents and ability variants.
 * Numbers that also exist as AbilityDef.params (radius, duration, coeffs) are the defaults; the ability params
 * are authoritative at runtime (talents modify the params), see docs/classes/druidin.md.
 */
import type { ProjectileDef, SummonDef, ZoneDef } from '../../../types';

// ─────────────────────────────────────────────────────────────────────────────
// Projectiles
// ─────────────────────────────────────────────────────────────────────────────

export const DRUIDIN_PROJECTILES: ProjectileDef[] = [
  {
    // Naturstab basic: a seed that mends the weakest ally on impact.
    id: 'dr_samenschuss',
    speed: 20,
    radius: 0.3,
    lifetime: 0.6,
    pierce: 0,
    visual: 'seed_nature',
    tags: ['nature'],
    onHit: [{ op: 'heal', coeff: 0.06, target: 'lowestAlly', vfx: 'heal_nature' }],
  },
  {
    // Dornenzepter basic: short-lived piercing thorn with a poison chance.
    id: 'dr_dorn',
    speed: 17,
    radius: 0.25,
    lifetime: 0.5,
    pierce: 1,
    visual: 'shard_nature',
    tags: ['nature', 'thorns'],
    onHit: [{ op: 'status', status: 'poison', stacks: 1, target: 'target', chance: 0.2 }],
  },
  {
    // Naturgeist attack.
    id: 'dr_geistfunke',
    speed: 14,
    radius: 0.3,
    lifetime: 0.9,
    pierce: 0,
    homing: 3,
    visual: 'orb_nature',
    tags: ['nature', 'spirit'],
  },
  {
    // Raven attack (feather dart).
    id: 'dr_rabenfeder',
    speed: 18,
    radius: 0.25,
    lifetime: 0.6,
    pierce: 0,
    visual: 'arrow_physical_feather',
    tags: ['physical', 'beast'],
  },
  {
    // Dornenranke turret attack.
    id: 'dr_ranken_dorn',
    speed: 16,
    radius: 0.25,
    lifetime: 0.5,
    pierce: 0,
    visual: 'spear_nature',
    tags: ['nature', 'thorns'],
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// Zones
// ─────────────────────────────────────────────────────────────────────────────

export const DRUIDIN_ZONES: ZoneDef[] = [
  {
    // Heilkreis (default). Carries the co-op synergy tag 'heal_circle' (→ Göttliche Nova with Lichtlanze).
    id: 'dr_heilkreis_zone',
    name: 'Heilkreis',
    shape: 'circle',
    radius: 4.5,
    duration: 8,
    tickInterval: 1,
    allyTick: [{ op: 'heal', coeff: 0.2, pctMaxHp: 0.012, target: 'target', vfx: 'heal_nature' }],
    tags: ['heal_circle', 'heal', 'nature'],
    visual: 'circle_nature',
  },
  {
    // Heilkreis variant 'wanderhain': follows the druid.
    id: 'dr_heilkreis_wanderhain',
    name: 'Wandernder Hain',
    shape: 'circle',
    radius: 3.4,
    duration: 8,
    tickInterval: 1,
    allyTick: [{ op: 'heal', coeff: 0.2, pctMaxHp: 0.012, target: 'target', vfx: 'heal_nature' }],
    attached: true,
    tags: ['heal_circle', 'heal', 'nature'],
    visual: 'aura_nature',
  },
  {
    // Heilkreis variant 'dornenring': also hurts and slows enemies.
    id: 'dr_heilkreis_dornenring',
    name: 'Dornenring',
    shape: 'circle',
    radius: 4.5,
    duration: 8,
    tickInterval: 1,
    allyTick: [{ op: 'heal', coeff: 0.16, pctMaxHp: 0.012, target: 'target', vfx: 'heal_nature' }],
    enemyTick: [
      { op: 'damage', coeff: 0.22, dtype: 'nature', target: 'target', tags: ['aoe', 'nature', 'thorns'], vfx: 'hit_nature' },
      { op: 'status', status: 'slow', duration: 1.5, target: 'target' },
    ],
    tags: ['heal_circle', 'heal', 'nature', 'thorns'],
    visual: 'circle_nature_thorns',
  },
  {
    // Dornenwuchs: lingering thorn field after the eruption.
    id: 'dr_dornenfeld',
    name: 'Dornenfeld',
    shape: 'circle',
    radius: 3.2,
    duration: 5,
    tickInterval: 0.5,
    enemyTick: [
      { op: 'damage', coeff: 0.14, dtype: 'nature', target: 'target', tags: ['aoe', 'nature', 'thorns'], vfx: 'hit_nature' },
      { op: 'status', status: 'slow', duration: 1.5, target: 'target' },
    ],
    tags: ['thorns', 'nature'],
    visual: 'field_nature',
  },
  {
    // Dornenwuchs variant 'dornenwall': blocking wall (rect: radius = half length, width = half thickness).
    id: 'dr_dornenwall',
    name: 'Dornenwall',
    shape: 'rect',
    radius: 3.5,
    width: 0.6,
    duration: 6,
    tickInterval: 0.5,
    enemyTick: [
      { op: 'damage', coeff: 0.14, dtype: 'nature', target: 'target', tags: ['aoe', 'nature', 'thorns'], vfx: 'hit_nature' },
    ],
    tags: ['thorns', 'nature', 'wall'],
    visual: 'wall_nature',
  },
  {
    // Dornenwuchs variant 'giftsporen': poison cloud (co-op synergy tag 'poison_cloud').
    id: 'dr_giftsporen',
    name: 'Giftsporen',
    shape: 'circle',
    radius: 3.2,
    duration: 6,
    tickInterval: 0.5,
    enemyTick: [
      { op: 'damage', coeff: 0.112, dtype: 'poison', target: 'target', tags: ['aoe', 'poison'], vfx: 'hit_poison' },
      { op: 'status', status: 'poison', stacks: 1, target: 'target', chance: 0.5 },
    ],
    tags: ['poison_cloud', 'poison', 'nature'],
    visual: 'cloud_poison',
  },
  {
    // Sturmböe: lingering wind zone. Carries the co-op synergy tag 'wind' (→ Feuersturm with fire).
    id: 'dr_sturmboee_zone',
    name: 'Sturmböe',
    shape: 'circle',
    radius: 3.5,
    duration: 6,
    tickInterval: 1,
    enemyTick: [
      { op: 'damage', coeff: 0.16, dtype: 'nature', target: 'target', tags: ['aoe', 'nature', 'wind'], vfx: 'hit_nature' },
      { op: 'status', status: 'slow', duration: 1.2, target: 'target' },
    ],
    allyTick: [{ op: 'status', status: 'haste', duration: 1.5, target: 'target' }],
    tags: ['wind', 'nature'],
    visual: 'storm_nature',
  },
  {
    // Sturmböe variant 'sog': the wind drags enemies to its centre (z.pull is set by the script).
    id: 'dr_sturmboee_sog',
    name: 'Auge des Orkans',
    shape: 'circle',
    radius: 3.5,
    duration: 6,
    tickInterval: 1,
    enemyTick: [
      { op: 'damage', coeff: 0.16, dtype: 'nature', target: 'target', tags: ['aoe', 'nature', 'wind'], vfx: 'hit_nature' },
      { op: 'status', status: 'slow', duration: 1.2, target: 'target' },
    ],
    allyTick: [{ op: 'status', status: 'haste', duration: 1.5, target: 'target' }],
    tags: ['wind', 'nature'],
    visual: 'storm_nature_vortex',
  },
  {
    // Sturmböe variant 'gewitter': still a wind zone, but its ticks are lightning (the pull of 'sog' comes from the script).
    id: 'dr_sturmboee_gewitter',
    name: 'Gewitterfront',
    shape: 'circle',
    radius: 3.5,
    duration: 6,
    tickInterval: 1,
    enemyTick: [
      { op: 'damage', coeff: 0.16, dtype: 'lightning', target: 'target', tags: ['aoe', 'lightning', 'wind'], vfx: 'hit_lightning' },
      { op: 'status', status: 'slow', duration: 1.2, target: 'target' },
    ],
    allyTick: [{ op: 'status', status: 'haste', duration: 1.5, target: 'target' }],
    tags: ['wind', 'nature', 'lightning'],
    visual: 'storm_lightning',
  },
  {
    // Zorn des Waldes: the primeval forest (thorn spears are driven by the ability script).
    id: 'dr_urwald',
    name: 'Urwald',
    shape: 'circle',
    radius: 9,
    duration: 10,
    tickInterval: 0.8,
    enemyTick: [{ op: 'status', status: 'slow', duration: 1.2, target: 'target' }],
    allyTick: [{ op: 'status', status: 'fortify', duration: 1.2, target: 'target' }],
    tags: ['nature', 'thorns'],
    visual: 'field_nature_big',
  },
  {
    // Segen des Weltenbaums: large heal circle (also carries 'heal_circle').
    id: 'dr_weltenbaum_zone',
    name: 'Weltenbaum',
    shape: 'circle',
    radius: 7,
    duration: 8,
    tickInterval: 1,
    allyTick: [
      { op: 'heal', pctMaxHp: 0.04, target: 'target', vfx: 'heal_nature' },
      { op: 'status', status: 'fortify', duration: 1.5, target: 'target' },
    ],
    tags: ['heal_circle', 'heal', 'nature'],
    visual: 'circle_nature_big',
  },
  {
    // Dash variant 'bluetenspur': healing strip along the dashed path (the script sets length and width).
    id: 'dr_bluetenspur',
    name: 'Blütenspur',
    shape: 'rect',
    radius: 3.3,
    width: 1.1,
    duration: 3,
    tickInterval: 0.5,
    allyTick: [{ op: 'heal', coeff: 0.1, target: 'target', vfx: 'heal_nature' }],
    tags: ['heal', 'nature'],
    visual: 'field_nature_bloom',
  },
  {
    // Dash variant 'dornenspur': damaging strip along the dashed path.
    id: 'dr_dornenspur',
    name: 'Dornenspur',
    shape: 'rect',
    radius: 3.3,
    width: 1.1,
    duration: 3,
    tickInterval: 0.5,
    enemyTick: [
      { op: 'damage', coeff: 0.2, dtype: 'nature', target: 'target', tags: ['aoe', 'nature', 'thorns'], vfx: 'hit_nature' },
      { op: 'status', status: 'slow', duration: 1, target: 'target' },
    ],
    tags: ['thorns', 'nature'],
    visual: 'field_nature_thorns',
  },
  {
    // Lebensblüte: aura on the bearer. Pulses, early bloom and blooming are driven by the ability script.
    id: 'dr_lebensbluete_zone',
    name: 'Lebensblüte',
    shape: 'circle',
    radius: 0.9,
    duration: 6,
    tickInterval: 1,
    tags: ['heal', 'nature'],
    visual: 'aura_nature_bloom',
  },
  {
    // Lebensblüte variant 'ewige_bluete': never blooms.
    id: 'dr_lebensbluete_ewig',
    name: 'Ewige Blüte',
    shape: 'circle',
    radius: 0.9,
    duration: 12,
    tickInterval: 1,
    tags: ['heal', 'nature'],
    visual: 'aura_nature_bloom_big',
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// Summons (ids = model ids, see docs/CONTENT_IDS.md)
// ─────────────────────────────────────────────────────────────────────────────

export const DRUIDIN_SUMMONS: SummonDef[] = [
  {
    id: 'summon_wolf',
    name: 'Geisterwolf',
    model: 'summon_wolf',
    scale: 1,
    radius: 0.5,
    hpPct: 0.4,
    damageCoeff: 0.46,
    speed: 7.5,
    duration: 30,
    cap: 2,
    ai: 'melee',
    attack: { range: 1.6, cooldown: 1, windup: 0.25, dtype: 'physical' },
    tags: ['beast', 'wolf', 'nature'],
  },
  {
    id: 'summon_baer',
    name: 'Höhlenbär',
    model: 'summon_baer',
    scale: 1.35,
    radius: 0.9,
    hpPct: 1.1,
    damageCoeff: 0.7,
    speed: 5,
    duration: 30,
    cap: 1,
    ai: 'tank',
    attack: { range: 2, cooldown: 1.8, windup: 0.45, dtype: 'physical', radius: 2.2, status: 'weaken' },
    tags: ['beast', 'bear', 'nature'],
    taunt: true,
  },
  {
    id: 'summon_rabe',
    name: 'Sturmrabe',
    model: 'summon_rabe',
    scale: 0.8,
    radius: 0.35,
    hpPct: 0.18,
    damageCoeff: 0.28,
    speed: 9,
    duration: 30,
    cap: 3,
    ai: 'ranged',
    attack: { range: 8, cooldown: 1.2, windup: 0.2, dtype: 'physical', proj: 'dr_rabenfeder' },
    tags: ['beast', 'raven', 'flying'],
  },
  {
    id: 'summon_naturgeist',
    name: 'Naturgeist',
    model: 'summon_naturgeist',
    scale: 0.9,
    radius: 0.4,
    hpPct: 0.3,
    damageCoeff: 0.25,
    speed: 6.5,
    duration: 25,
    cap: 1,
    ai: 'healer',
    attack: { range: 9, cooldown: 1.4, windup: 0.3, dtype: 'nature', proj: 'dr_geistfunke' },
    tags: ['spirit', 'nature', 'heal'],
    onDeath: [{ op: 'heal', pctMaxHp: 0.05, target: 'allies', vfx: 'heal_nature' }],
  },
  {
    id: 'summon_dornenranke',
    name: 'Dornenranke',
    model: 'summon_dornenranke',
    scale: 1,
    radius: 0.5,
    hpPct: 0.35,
    damageCoeff: 0.32,
    speed: 0,
    duration: 12,
    cap: 3,
    ai: 'turret',
    attack: { range: 7, cooldown: 1.1, windup: 0.25, dtype: 'nature', proj: 'dr_ranken_dorn', status: 'poison' },
    tags: ['plant', 'nature', 'thorns'],
  },
];
