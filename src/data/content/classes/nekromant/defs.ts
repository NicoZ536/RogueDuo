/**
 * Nekromant — projectiles, zones and summons used by the class abilities and talent triggers.
 * Numbers that talents can modify live in AbilityDef.params; the definitions here hold the defaults and the
 * values that never change (see docs/classes/nekromant.md, "Engine-Anforderungen").
 */
import type { ProjectileDef, SummonDef, ZoneDef } from '../../../types';

// ─────────────────────────────────────────────────────────────────────────────
// Projectiles
// ─────────────────────────────────────────────────────────────────────────────

export const NE_PROJECTILES: ProjectileDef[] = [
  {
    // Seelenstab basic attack: quick, lightly homing bolt.
    id: 'ne_proj_seelenbolzen',
    speed: 20,
    radius: 0.3,
    lifetime: 0.7,
    pierce: 0,
    homing: 1.2,
    visual: 'orb_soul',
    tags: ['soul'],
  },
  {
    // Seelenstab basic attack, every 4th shot: pierces everything, flies out and returns to the caster.
    id: 'ne_proj_seelenlicht',
    speed: 16,
    radius: 0.45,
    lifetime: 0.85,
    pierce: -1,
    returns: true,
    hitsWalls: false,
    visual: 'skull_soul',
    tags: ['soul'],
  },
  {
    // Seelenschwarm: slow, strongly homing soul wisps.
    id: 'ne_proj_seelenschwarm',
    speed: 12,
    radius: 0.3,
    lifetime: 2.4,
    pierce: 0,
    homing: 6,
    visual: 'skull_soul_small',
    tags: ['soul', 'spirit'],
  },
  {
    // Attack of summon_skelettmagier.
    id: 'ne_proj_knochenbolzen',
    speed: 14,
    radius: 0.3,
    lifetime: 1.0,
    pierce: 0,
    visual: 'bolt_shadow',
    tags: ['shadow', 'summon'],
  },
  {
    // Attack of skeleton warriors turned archers (ability flag 'sk_archers').
    id: 'ne_proj_knochenpfeil',
    speed: 22,
    radius: 0.2,
    lifetime: 0.6,
    pierce: 0,
    visual: 'arrow_physical',
    tags: ['physical', 'summon'],
  },
  {
    // Archers of the Elitegarde ('sk_archers' + 'sk_elite'): the arrow pierces one enemy.
    id: 'ne_proj_grabpfeil',
    speed: 22,
    radius: 0.28,
    lifetime: 0.6,
    pierce: 1,
    visual: 'spear_physical',
    tags: ['physical', 'summon'],
  },
  {
    // Attack of summon_skelettmagier with 'sm_curse_bolts' (Magierzirkel rank 2).
    id: 'ne_proj_fluchbolzen',
    speed: 14,
    radius: 0.35,
    lifetime: 1.0,
    pierce: 0,
    visual: 'skull_shadow',
    tags: ['shadow', 'summon', 'curse'],
  },
  {
    // The stolen soul of Seelenraub flying back to the caster (deals no damage, carries the loot).
    id: 'ne_proj_seelenkugel',
    speed: 18,
    radius: 0.2,
    lifetime: 3,
    pierce: -1,
    returns: true,
    hitsWalls: false,
    visual: 'orb_soul',
    tags: ['soul'],
  },
  {
    // Seelenraub variant 'sr_lifedrain'.
    id: 'ne_proj_blutkugel',
    speed: 18,
    radius: 0.2,
    lifetime: 3,
    pierce: -1,
    returns: true,
    hitsWalls: false,
    visual: 'orb_blood',
    tags: ['blood'],
  },
  {
    // Bone shards flung in a ring by the talent 'nesk_knochensturm'.
    id: 'ne_proj_knochensplitter',
    speed: 16,
    radius: 0.25,
    lifetime: 0.45,
    pierce: 1,
    visual: 'shard_physical',
    tags: ['physical', 'explosive'],
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// Zones
// ─────────────────────────────────────────────────────────────────────────────

export const NE_ZONES: ZoneDef[] = [
  {
    // Siechtum: rotting ground. The ticks run in the ability script (src/sim/scripts/nekromant/curses.ts): they are
    // damage over time and an enemy standing in several fields of one Nekromant is only hit by the oldest one.
    id: 'ne_zone_siechtum',
    name: 'Siechtum',
    shape: 'circle',
    radius: 4,
    duration: 8,
    tickInterval: 0.5,
    tags: ['curse_field', 'shadow'],
    visual: 'cloud_shadow',
  },
  {
    // Grabesgriff: grasping hands linger after the initial root and slow everything that walks in.
    id: 'ne_zone_grabesgriff',
    name: 'Grabesgriff',
    shape: 'circle',
    radius: 3.5,
    duration: 2,
    tickInterval: 0.5,
    enemyTick: [{ op: 'status', status: 'slow', duration: 0.75, target: 'target' }],
    tags: ['curse_field', 'shadow'],
    visual: 'field_shadow',
  },
  {
    // Todesfluch variant 'tf_sigil': curse sigil that waits for the first enemy to step on it.
    id: 'ne_zone_fluchsiegel',
    name: 'Fluchsiegel',
    shape: 'circle',
    radius: 3,
    duration: 20,
    tickInterval: 0.25,
    tags: ['shadow_trap', 'curse_field', 'shadow'],
    visual: 'trap_shadow',
    trap: {
      armTime: 0.6,
      // The ability script replaces this list (Zone.onTrigger): a full Todesfluch instance and the root.
      trigger: [{ op: 'vfx', fx: 'burst_shadow', at: 'target' }],
    },
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// Summons
// ─────────────────────────────────────────────────────────────────────────────

export const NE_SUMMONS: SummonDef[] = [
  {
    id: 'summon_skelettkrieger',
    name: 'Skelettkrieger',
    model: 'summon_skelettkrieger',
    radius: 0.4,
    hpPct: 0.35,
    damageCoeff: 0.2,
    speed: 5.6,
    duration: 40,
    cap: 4,
    ai: 'melee',
    attack: { range: 1.6, cooldown: 1.1, windup: 0.3, dtype: 'physical' },
    tags: ['summon', 'skeleton', 'undead'],
  },
  {
    id: 'summon_skelettmagier',
    name: 'Skelettmagier',
    model: 'summon_skelettmagier',
    radius: 0.4,
    hpPct: 0.22,
    damageCoeff: 0.42,
    speed: 4.6,
    duration: 40,
    cap: 2,
    ai: 'ranged',
    attack: { range: 10, cooldown: 1.8, windup: 0.45, dtype: 'shadow', proj: 'ne_proj_knochenbolzen' },
    tags: ['summon', 'skeleton', 'undead', 'caster'],
  },
  {
    id: 'summon_knochengolem',
    name: 'Knochengolem',
    model: 'summon_knochengolem',
    scale: 1.8,
    radius: 1.1,
    hpPct: 1.8,
    damageCoeff: 1.2,
    speed: 3.8,
    duration: 25,
    cap: 1,
    ai: 'tank',
    attack: { range: 2.4, cooldown: 2.0, windup: 0.6, dtype: 'physical', radius: 2.5, status: 'slow' },
    tags: ['summon', 'skeleton', 'undead', 'golem'],
    taunt: true,
    onDeath: [
      { op: 'damage', coeff: 1.5, dtype: 'physical', target: 'aoeSelf', radius: 4, tags: ['explosive', 'aoe', 'summon'], vfx: 'explosion_physical' },
    ],
  },
  {
    // Short-lived, flying, untargetable spirit: a "living DoT" rather than a body on the field.
    id: 'summon_geist',
    name: 'Geist',
    model: 'summon_geist',
    radius: 0.35,
    hpPct: 0.2,
    damageCoeff: 0.24,
    speed: 8,
    duration: 10,
    cap: 6,
    ai: 'melee',
    attack: { range: 1.4, cooldown: 0.9, windup: 0.2, dtype: 'soul' },
    tags: ['summon', 'spirit', 'soul', 'flying', 'untargetable'],
  },
  {
    // Skelettbeschwörung variant 'sk_kamikaze': runs at the nearest enemy and explodes. Deliberately not tagged
    // 'undead': minion-death talents (Seelenkraft refund, bone splinters, Wiederkehr) do not react to it.
    id: 'summon_knochenlaeufer',
    name: 'Knochenläufer',
    model: 'summon_skelettkrieger',
    scale: 0.7,
    radius: 0.3,
    hpPct: 0.12,
    damageCoeff: 1.0,
    speed: 8.5,
    duration: 6,
    cap: 8,
    ai: 'kamikaze',
    attack: { range: 1.0, cooldown: 0.1, windup: 0.15, dtype: 'physical', radius: 2.5 },
    tags: ['summon', 'skeleton', 'explosive'],
  },
];

/**
 * Which definitions an ability (or one of its flag variants) uses. The wiring engineer maps abilities to
 * projectiles / zones / summons with this table instead of hard-coding ids in scripts.
 */
export const NE_ABILITY_DEFS: Record<string, { proj?: string; zone?: string; summon?: string; variants?: Record<string, { proj?: string; zone?: string; summon?: string }> }> = {
  ne_basic_seelenstab: { proj: 'ne_proj_seelenbolzen', variants: { finisher: { proj: 'ne_proj_seelenlicht' } } },
  ne_skelettbeschwoerung: {
    summon: 'summon_skelettkrieger',
    variants: {
      sk_archers: { proj: 'ne_proj_knochenpfeil' },
      sk_elite: { proj: 'ne_proj_grabpfeil' },
      sk_kamikaze: { summon: 'summon_knochenlaeufer' },
    },
  },
  ne_seelenraub: { proj: 'ne_proj_seelenkugel', variants: { sr_lifedrain: { proj: 'ne_proj_blutkugel' } } },
  ne_skelettmagier: { summon: 'summon_skelettmagier', variants: { sm_curse_bolts: { proj: 'ne_proj_fluchbolzen' } } },
  ne_knochengolem: { summon: 'summon_knochengolem' },
  ne_seelenschwarm: { proj: 'ne_proj_seelenschwarm' },
  ne_geisterarmee: { summon: 'summon_geist' },
  ne_siechtum: { zone: 'ne_zone_siechtum' },
  ne_grabesgriff: { zone: 'ne_zone_grabesgriff' },
  ne_todesfluch: { variants: { tf_sigil: { zone: 'ne_zone_fluchsiegel' } } },
};

/** Fixed numbers of the class mechanics that no talent changes (read by src/sim/scripts/nekromant). */
export const NE_TUNING = {
  /** Seelenernte: enemies dying within this distance (m) of the Nekromant count as harvested. */
  harvestRadius: 8,
  /** Herr der Legion: share of the damage taken that the undead minions carry. */
  legionShare: 0.25,
  /** Ätherhaut: share of the damage taken that Seelenkraft carries, 1 point per 1 % max hp. */
  soulShieldShare: 0.2,
  /** Hungrige Geister: Seelenkraft per spirit hit and the limit per second. */
  ghostHitResource: 1,
  ghostHitCapPerSec: 6,
  /**
   * Threat weight of skeleton warriors (golem: 4, decoys: 6): enough to hold an enemy that is about equally close to
   * the Nekromant although all minion damage counts as his threat (src/sim/ai/brain.ts, threatPick).
   */
  warriorTaunt: 2,
  /** Golemherz rank 3: taunt duration, damage reduction and its duration. */
  golemTaunt: 3,
  golemGuard: 0.3,
} as const;
