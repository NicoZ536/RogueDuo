/**
 * Schatten — ability definitions (18): 3 basic attacks, dash, 3 starter skills, 2 class-tree skills (this file)
 * and 2 skills + 1 ultimate per specialisation (abilities_specs.ts).
 *
 * Params are the single source of truth for every number a script reads. Variant params that only matter once a
 * talent changes them (chainCount, fuse, pullRadius, partnerStorePct …) are present with a neutral value so that
 * AbilityMods can address them. Exact behaviour per script: docs/classes/schatten.md, "Engine-Anforderungen".
 */
import type { AbilityDef } from '../../../types';
import { ASSASSINE_ABILITIES, GIFTMEISTER_ABILITIES, TRICKSTER_ABILITIES } from './abilities_specs';

const OWNER = 'schatten' as const;

// ── Basic attacks ────────────────────────────────────────────────────────────

const BASICS: AbilityDef[] = [
  {
    id: 'sc_basic_dolche',
    owner: OWNER,
    name: 'Zwillingsstiche',
    desc:
      'Blitzschnelle Dreierkombo auf kurze Distanz: zwei Stiche für je {coeff%} Waffenschaden, dann ein Doppelstich ' +
      'für {finisherCoeff%}, der das Ziel {bleedDuration} s bluten lässt.',
    icon: 'daggers:physical',
    slot: 'basic',
    weapon: 'dolche',
    cooldown: 0,
    cost: 0,
    windup: 0.11,
    recover: 0.12,
    moveFactor: 0.85,
    range: 1.9,
    targeting: 'enemy',
    dtype: 'physical',
    tags: ['basic', 'melee', 'physical', 'dolche'],
    anim: 'attack1',
    params: {
      coeff: 0.5,
      arcDeg: 80,
      comboHits: 3,
      comboWindow: 0.6,
      finisherCoeff: 0.85,
      finisherBleedStacks: 1,
      bleedDuration: 4,
      lunge: 0.4,
    },
    script: 'sc_basic_dolche',
    unlockLevel: 1,
    vfx: { cast: 'slash_physical_small', impact: 'hit_physical' },
    audio: { cast: 'sfx_dagger_swing', impact: 'sfx_dagger_hit' },
  },
  {
    id: 'sc_basic_katanas',
    owner: OWNER,
    name: 'Mondsichel',
    desc:
      'Weite Hiebe in einem Bogen von {arcDeg}°, die alle Getroffenen für {coeff%} Waffenschaden schneiden. Der ' +
      'dritte Hieb ist ein Rundumschnitt für {finisherCoeff%} mit {finisherCritBonus%} zusätzlicher kritischer ' +
      'Trefferchance.',
    icon: 'katana:physical',
    slot: 'basic',
    weapon: 'katanas',
    cooldown: 0,
    cost: 0,
    windup: 0.18,
    recover: 0.2,
    moveFactor: 0.75,
    range: 2.7,
    targeting: 'enemy',
    dtype: 'physical',
    tags: ['basic', 'melee', 'physical', 'katanas', 'cleave'],
    anim: 'attack1',
    params: {
      coeff: 0.8,
      arcDeg: 150,
      comboHits: 3,
      comboWindow: 0.8,
      finisherCoeff: 1.25,
      finisherArcDeg: 300,
      finisherCritBonus: 0.15,
      lunge: 0.6,
    },
    script: 'sc_basic_katanas',
    unlockLevel: 1,
    vfx: { cast: 'slash_physical_wide', impact: 'hit_physical' },
    audio: { cast: 'sfx_katana_swing', impact: 'sfx_katana_hit' },
  },
  {
    id: 'sc_basic_armbrust',
    owner: OWNER,
    name: 'Bolzenschuss',
    desc:
      'Verschießt einen Bolzen für {coeff%} Waffenschaden, der einen Gegner durchschlägt. Jeder {everyNth}. Schuss ' +
      'ist ein Explosionsbolzen: {explosiveCoeff%} Waffenschaden als Schattenschaden an allen Gegnern in {explosiveRadius} m.',
    icon: 'crossbow:physical',
    slot: 'basic',
    weapon: 'armbrust',
    cooldown: 0,
    cost: 0,
    windup: 0.2,
    recover: 0.24,
    moveFactor: 0.65,
    range: 13,
    targeting: 'enemy',
    dtype: 'physical',
    // 'explosive' is deliberately NOT an ability tag here: only the explosive bolt (projectile tag) carries it.
    tags: ['basic', 'ranged', 'projectile', 'physical', 'armbrust'],
    anim: 'shoot',
    params: { coeff: 0.95, everyNth: 4, explosiveCoeff: 1.3, explosiveRadius: 2.2 },
    script: 'sc_basic_armbrust',
    unlockLevel: 1,
    vfx: { cast: 'cast_physical_small', impact: 'hit_physical', trail: 'slash_physical_trail' },
    audio: { cast: 'sfx_crossbow_shot', impact: 'sfx_bolt_hit' },
  },
];

// ── Dash ─────────────────────────────────────────────────────────────────────

const DASH: AbilityDef = {
  id: 'sc_dash',
  owner: OWNER,
  name: 'Schemenlauf',
  desc:
    'Huscht {distance} m in Bewegungsrichtung, gleitet durch Gegner hindurch und ist dabei {iframes} s ' +
    'unverwundbar. Bereitet einen Hinterhalt vor: Dein nächster Treffer innerhalb von {ambushWindow} s trifft ' +
    'kritisch und verursacht {ambushBonus%} mehr Schaden.',
  icon: 'dash:shadow',
  slot: 'dash',
  cooldown: 5,
  charges: 2,
  cost: 0,
  windup: 0,
  recover: 0.05,
  moveFactor: 1,
  range: 5.5,
  targeting: 'dir',
  tags: ['movement', 'dash', 'shadow'],
  anim: 'dash',
  // ambushBonus / ambushWindow are the class-wide numbers of the "Hinterhalt" mechanic (engine flag sc_ambush).
  params: { distance: 5.5, duration: 0.18, iframes: 0.25, ambushBonus: 0.2, ambushWindow: 3 },
  script: 'dash',
  unlockLevel: 1,
  vfx: { cast: 'burst_shadow_small', trail: 'aura_shadow_trail' },
  audio: { cast: 'sfx_shadow_dash' },
};

// ── Starter skills (class-general, level 1) ──────────────────────────────────

const STARTERS: AbilityDef[] = [
  {
    id: 'sc_schattenschritt',
    owner: OWNER,
    name: 'Schattenschritt',
    desc:
      'Teleportiert dich hinter einen Gegner und schlägt sofort für {coeff%} Waffenschaden als Schattenschaden zu. Der Schlag ist ' +
      'immer ein Hinterhalt. Ohne Ziel teleportierst du dich {fallbackDist} m nach vorn.',
    icon: 'teleport:shadow',
    slot: 'skill',
    cooldown: 7,
    cost: 25,
    windup: 0.05,
    recover: 0.2,
    moveFactor: 0,
    range: 9,
    targeting: 'enemy',
    dtype: 'shadow',
    tags: ['skill', 'melee', 'movement', 'teleport', 'shadow'],
    anim: 'special1',
    params: {
      coeff: 1.4,
      behindDist: 1.2,
      hitRadius: 1.6,
      fallbackDist: 6,
      iframes: 0.15,
      // variants (neutral until a talent changes them)
      chainCount: 0,
      chainCoeffMul: 0.6,
      chainRange: 6,
      lineLength: 7,
      lineWidth: 1.5,
      stealthDuration: 0,
      recallWindow: 0,
      fieldDuration: 0,
    },
    script: 'sc_schattenschritt',
    unlockLevel: 1,
    vfx: { cast: 'teleport_shadow', impact: 'slash_shadow' },
    audio: { cast: 'sfx_shadowstep_cast', impact: 'sfx_shadowstep_hit' },
  },
  {
    id: 'sc_sprengbolzen',
    owner: OWNER,
    name: 'Sprengbolzen',
    desc:
      'Feuert einen Explosionsbolzen aus der Handarmbrust: {directCoeff%} Waffenschaden am getroffenen Gegner, ' +
      'dann eine Schattenexplosion für {coeff%} an allen Gegnern in {radius} m.',
    icon: 'bomb:shadow',
    slot: 'skill',
    cooldown: 6,
    cost: 30,
    windup: 0.2,
    recover: 0.25,
    moveFactor: 0.5,
    range: 12,
    targeting: 'enemy',
    dtype: 'shadow',
    tags: ['skill', 'ranged', 'projectile', 'aoe', 'explosive', 'shadow'],
    anim: 'shoot',
    params: {
      coeff: 1.3,
      directCoeff: 0.5,
      radius: 2.8,
      // variants
      count: 1,
      spreadDeg: 0,
      fuse: 0,
      refundPct: 0,
      refundMinTargets: 3,
    },
    script: 'sc_sprengbolzen',
    unlockLevel: 1,
    vfx: { cast: 'cast_shadow_small', impact: 'explosion_shadow', trail: 'aura_shadow_trail' },
    audio: { cast: 'sfx_crossbow_heavy_shot', impact: 'sfx_bolt_explode' },
  },
  {
    id: 'sc_schattenfalle',
    owner: OWNER,
    name: 'Schattenfalle',
    desc:
      'Legt eine verborgene Falle (höchstens {maxTraps} gleichzeitig), die nach {armTime} s scharf ist. Betritt ' +
      'ein Gegner sie, erleiden alle Gegner in {radius} m {coeff%} Waffenschaden als Schattenschaden und werden {rootDuration} s ' +
      'verwurzelt. Danach bleibt {fieldDuration} s lang ein verlangsamendes Schattenfeld zurück.',
    icon: 'trap:shadow',
    slot: 'skill',
    cooldown: 12,
    charges: 1,
    cost: 25,
    windup: 0.15,
    recover: 0.2,
    moveFactor: 0.6,
    range: 8,
    targeting: 'ground',
    dtype: 'shadow',
    tags: ['skill', 'trap', 'zone', 'aoe', 'control', 'shadow', 'shadow_trap'],
    anim: 'cast_ground',
    params: {
      coeff: 1.2,
      radius: 2.5,
      triggerRadius: 1.2,
      armTime: 0.6,
      rootDuration: 1.8,
      duration: 20,
      fieldDuration: 4,
      fieldTickCoeff: 0.15,
      maxTraps: 2,
      // variants
      pullRadius: 0,
      poisonStacks: 0,
    },
    script: 'sc_schattenfalle',
    unlockLevel: 1,
    vfx: { cast: 'cast_shadow_small', impact: 'explosion_shadow', zone: 'trap_shadow' },
    audio: { cast: 'sfx_trap_set', impact: 'sfx_trap_snap' },
  },
];

// ── Class-tree skills ────────────────────────────────────────────────────────

const CLASS_SKILLS: AbilityDef[] = [
  {
    id: 'sc_klingenfaecher',
    owner: OWNER,
    name: 'Klingenfächer',
    desc:
      'Schleudert {count} Wurfmesser im Fächer. Jedes verursacht {coeff%} Waffenschaden und durchschlägt einen ' +
      'Gegner. Treffen mehrere Messer dasselbe Ziel, verursacht jedes weitere nur {multiHitMul%} des Schadens.',
    icon: 'daggers:shadow',
    slot: 'skill',
    cooldown: 5,
    cost: 25,
    windup: 0.12,
    recover: 0.2,
    moveFactor: 0.8,
    range: 9,
    targeting: 'enemy',
    dtype: 'physical',
    tags: ['skill', 'ranged', 'projectile', 'physical'],
    anim: 'attack3',
    params: { coeff: 0.6, count: 5, spreadDeg: 50, multiHitMul: 0.5 },
    script: 'sc_klingenfaecher',
    vfx: { cast: 'slash_physical_wide', impact: 'hit_physical' },
    audio: { cast: 'sfx_knives_throw', impact: 'sfx_dagger_hit' },
  },
  {
    id: 'sc_verschwinden',
    owner: OWNER,
    name: 'Verschwinden',
    desc:
      'Du verschwindest {duration} s lang in den Schatten: getarnt, {moveSpeed%} schneller, und bis zu {cleanse} ' +
      'Beeinträchtigungen werden entfernt. Dein erster Treffer aus der Tarnung ist ein Hinterhalt.',
    icon: 'stealth:shadow',
    slot: 'skill',
    cooldown: 16,
    cost: 0,
    windup: 0,
    recover: 0.1,
    moveFactor: 1,
    range: 0,
    targeting: 'self',
    tags: ['skill', 'buff', 'stealth', 'defensive', 'shadow'],
    anim: 'special2',
    params: { duration: 3, moveSpeed: 0.3, cleanse: 2 },
    script: 'sc_verschwinden',
    vfx: { cast: 'burst_shadow' },
    audio: { cast: 'sfx_vanish' },
  },
];

export const SCHATTEN_ABILITIES: AbilityDef[] = [
  ...BASICS,
  DASH,
  ...STARTERS,
  ...CLASS_SKILLS,
  ...ASSASSINE_ABILITIES,
  ...TRICKSTER_ABILITIES,
  ...GIFTMEISTER_ABILITIES,
];

/**
 * Which ProjectileDef / ZoneDef / SummonDef ids each ability script uses (AbilityDef has no field for it).
 * Exported so the wiring engineer and the tests share one table.
 */
export const SCHATTEN_ABILITY_DEFS: Record<string, { proj?: string[]; zone?: string[]; summon?: string[] }> = {
  sc_basic_armbrust: { proj: ['sc_bolzen', 'sc_bolzen_explosiv'] },
  sc_sprengbolzen: { proj: ['sc_sprengbolzen'] },
  sc_schattenschritt: { zone: ['sc_schattenfeld'] },
  sc_schattenfalle: { zone: ['sc_schattenfalle', 'sc_giftfalle', 'sc_schattenfeld', 'sc_giftwolke'] },
  sc_klingenfaecher: { proj: ['sc_wurfmesser'] },
  sc_doppelgaenger: { summon: ['summon_sc_doppelgaenger'] },
  sc_rauchbombe: { proj: ['sc_rauchbombe'], zone: ['sc_rauchwolke'] },
  sc_maskenball: { summon: ['summon_schattenklon'] },
  sc_giftwolke: { proj: ['sc_giftflasche'], zone: ['sc_giftwolke'] },
  sc_seuchensturm: { zone: ['sc_seuchensturm'] },
};
