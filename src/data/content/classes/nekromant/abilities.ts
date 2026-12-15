/**
 * Nekromant — ability definitions (3 basic attacks, dash, 3 starter skills, 2 class-tree skills,
 * 6 specialisation skills, 3 ultimates).
 *
 * Conventions
 *  - `coeff`-like params are multipliers of the owner's attack damage; params ending in `Pct` / `Chance` are
 *    fractions (0.04 = 4 %); everything else is seconds / metres / counts.
 *  - Params with base value 0 exist only so that talent nodes can switch on a behaviour variant with real
 *    numbers in data (flag + param mod). The matching flag is documented in docs/classes/nekromant.md.
 */
import type { AbilityDef } from '../../../types';

// ─────────────────────────────────────────────────────────────────────────────
// Basic attacks (one per weapon family)
// ─────────────────────────────────────────────────────────────────────────────

const BASICS: AbilityDef[] = [
  {
    id: 'ne_basic_knochensense',
    owner: 'nekromant',
    name: 'Sensenhieb',
    desc:
      'Weiter Sensenbogen ({arc}°, {reach} m) für {coeff}× Waffenschaden. Jeder {comboHits}. Hieb ist ein Ernteschnitt: ' +
      '{finisherCoeff}× Schaden im Bogen von {finisherArc}° und +{finisherResource} Seelenkraft pro getroffenem Gegner.',
    icon: 'scythe:bone',
    slot: 'basic',
    weapon: 'knochensense',
    cooldown: 0,
    cost: 0,
    windup: 0.24,
    recover: 0.3,
    moveFactor: 0.5,
    range: 3,
    targeting: 'enemy',
    dtype: 'physical',
    tags: ['melee', 'aoe', 'physical'],
    anim: 'attack1',
    params: { coeff: 0.9, arc: 140, reach: 3, comboHits: 3, finisherCoeff: 1.5, finisherArc: 200, finisherResource: 3 },
    script: 'melee_arc',
    unlockLevel: 1,
    vfx: { cast: 'slash_shadow', impact: 'hit_physical' },
    audio: { cast: 'sfx_ne_sense_swing', impact: 'sfx_ne_sense_hit' },
  },
  {
    id: 'ne_basic_seelenstab',
    owner: 'nekromant',
    name: 'Seelenbolzen',
    desc:
      'Schneller, leicht zielsuchender Seelenbolzen für {coeff}× Waffenschaden. Jeder {nth}. Schuss ist ein Seelenlicht: ' +
      'Es durchschlägt alle Gegner für {nthCoeff}× Schaden, kehrt zu dir zurück und bringt {nthResource} Seelenkraft mit.',
    icon: 'staff:soul',
    slot: 'basic',
    weapon: 'seelenstab',
    cooldown: 0,
    cost: 0,
    windup: 0.16,
    recover: 0.24,
    moveFactor: 0.75,
    range: 13,
    targeting: 'enemy',
    dtype: 'soul',
    tags: ['ranged', 'spell', 'projectile', 'soul'],
    anim: 'shoot',
    params: { coeff: 0.62, nth: 4, nthCoeff: 0.9, nthResource: 5 },
    script: 'projectile',
    unlockLevel: 1,
    vfx: { cast: 'cast_soul', impact: 'hit_soul', trail: 'orb_soul' },
    audio: { cast: 'sfx_ne_stab_shot', impact: 'sfx_ne_stab_hit' },
  },
  {
    id: 'ne_basic_ritualbuch',
    owner: 'nekromant',
    name: 'Fluchrune',
    desc:
      'Zeichnet eine Rune unter dein Ziel, die nach {delay} s aufbricht: {coeff}× Waffenschaden im Umkreis von {radius} m. ' +
      'Getroffene werden mit {curseChance} % Wahrscheinlichkeit für {curseDuration} s verflucht.',
    icon: 'tome:shadow',
    slot: 'basic',
    weapon: 'ritualbuch',
    cooldown: 0,
    cost: 0,
    windup: 0.3,
    recover: 0.4,
    moveFactor: 0.4,
    range: 10,
    targeting: 'ground',
    dtype: 'shadow',
    tags: ['spell', 'aoe', 'shadow', 'curse'],
    anim: 'cast_ground',
    params: { coeff: 1.15, radius: 1.8, delay: 0.35, curseChance: 0.25, curseDuration: 3 },
    script: 'ground_aoe',
    unlockLevel: 1,
    vfx: { cast: 'cast_shadow', impact: 'pillar_shadow_small', zone: 'rune_shadow' },
    audio: { cast: 'sfx_ne_buch_cast', impact: 'sfx_ne_buch_rune' },
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// Dash
// ─────────────────────────────────────────────────────────────────────────────

const DASH: AbilityDef = {
  id: 'ne_dash',
  owner: 'nekromant',
  name: 'Grabeswandel',
  desc:
    'Du zerfällst zu Grabesnebel und gleitest {distance} m weit – durch Gegner hindurch und {iframes} s lang unverwundbar. ' +
    '2 Aufladungen.',
  icon: 'dash:shadow',
  slot: 'dash',
  cooldown: 5,
  charges: 2,
  cost: 0,
  windup: 0,
  recover: 0.08,
  moveFactor: 1,
  range: 6,
  targeting: 'dir',
  tags: ['movement', 'shadow'],
  anim: 'dash',
  params: { distance: 6, duration: 0.2, iframes: 0.25, trailCoeff: 0, trailResource: 0 },
  script: 'dash',
  unlockLevel: 1,
  vfx: { cast: 'teleport_shadow', trail: 'aura_shadow', impact: 'spawn_shadow' },
  audio: { cast: 'sfx_ne_dash' },
};

// ─────────────────────────────────────────────────────────────────────────────
// Starter skills
// ─────────────────────────────────────────────────────────────────────────────

const STARTERS: AbilityDef[] = [
  {
    id: 'ne_skelettbeschwoerung',
    owner: 'nekromant',
    name: 'Skelettbeschwörung',
    desc:
      'Reißt {count} Skelettkrieger aus dem Boden (höchstens {cap}, {duration} s). Ihr Hervorbrechen verursacht ' +
      '{impactCoeff}× Waffenschaden im Umkreis von {impactRadius} m. Bei vollem Trupp ersetzen sie die ältesten Skelette.',
    icon: 'skeleton:bone',
    slot: 'skill',
    cooldown: 6,
    cost: 25,
    windup: 0.35,
    recover: 0.2,
    moveFactor: 0.3,
    range: 6,
    targeting: 'ground',
    dtype: 'physical',
    tags: ['spell', 'summon', 'physical'],
    anim: 'summon',
    params: {
      count: 2,
      cap: 4,
      duration: 40,
      dmgMul: 1,
      hpMul: 1,
      impactCoeff: 0.6,
      impactRadius: 2,
      // variant params (0 = inactive)
      cleaveRadius: 0,
      archerRange: 0,
      explodeCoeff: 0,
      explodeRadius: 0,
      hitResource: 0,
    },
    script: 'summon',
    unlockLevel: 1,
    vfx: { cast: 'cast_shadow', impact: 'ground_crack_physical', zone: 'rune_shadow' },
    audio: { cast: 'sfx_ne_skelett_cast', impact: 'sfx_ne_skelett_rise' },
  },
  {
    id: 'ne_seelenraub',
    owner: 'nekromant',
    name: 'Seelenraub',
    desc:
      'Entreißt einem Gegner ein Stück seiner Seele: {coeff}× Waffenschaden als Seelenschaden und {rotDuration} s Seelenfäule. ' +
      'Die geraubte Seele fliegt zu dir zurück, gewährt {resourceGain} Seelenkraft und heilt dich um {healPct} % deiner ' +
      'maximalen LP. Stirbt das Ziel daran, ist die Beute {killMul}-fach.',
    icon: 'soul:soul',
    slot: 'skill',
    cooldown: 5,
    cost: 0,
    windup: 0.2,
    recover: 0.25,
    moveFactor: 0.6,
    range: 11,
    targeting: 'enemy',
    dtype: 'soul',
    tags: ['spell', 'ranged', 'soul', 'drain'],
    anim: 'cast1',
    params: {
      coeff: 1.7,
      resourceGain: 18,
      healPct: 0.04,
      rotDuration: 4,
      killMul: 2,
      // variant params (0 = inactive)
      chains: 0,
      chainFalloff: 0.8,
      channelDuration: 0,
      tickCoeff: 0,
      tickResource: 0,
      slowPct: 0,
      partnerHealPct: 0,
    },
    script: 'ne_seelenraub',
    unlockLevel: 1,
    vfx: { cast: 'beam_soul', impact: 'hit_soul', trail: 'orb_soul' },
    audio: { cast: 'sfx_ne_seelenraub_cast', impact: 'sfx_ne_seelenraub_return' },
  },
  {
    id: 'ne_todesfluch',
    owner: 'nekromant',
    name: 'Todesfluch',
    desc:
      'Verflucht alle Gegner im Umkreis von {radius} m für {duration} s: Sie erleiden jede Sekunde {tickCoeff}× Waffenschaden ' +
      'als Schattenschaden. Stirbt ein Verfluchter, springt der Fluch auf bis zu {jumps} Gegner in {jumpRange} m über.',
    icon: 'curse:shadow',
    slot: 'skill',
    cooldown: 8,
    cost: 20,
    windup: 0.3,
    recover: 0.25,
    moveFactor: 0.5,
    range: 11,
    targeting: 'ground',
    dtype: 'shadow',
    tags: ['spell', 'aoe', 'dot', 'shadow', 'curse'],
    anim: 'cast2',
    params: {
      radius: 3,
      duration: 8,
      tickCoeff: 0.3,
      jumps: 2,
      jumpRange: 5,
      // variant params (0 = inactive)
      spreadInterval: 0,
      spreadRadius: 0,
      doomDelay: 0,
      doomCoeff: 0,
      doomLowHpBonus: 0,
      sigilRoot: 0,
    },
    script: 'ne_todesfluch',
    unlockLevel: 1,
    vfx: { cast: 'cast_shadow', impact: 'burst_shadow', trail: 'chain_shadow' },
    audio: { cast: 'sfx_ne_todesfluch_cast', impact: 'sfx_ne_todesfluch_hit' },
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// Class-tree skills
// ─────────────────────────────────────────────────────────────────────────────

const CLASS_SKILLS: AbilityDef[] = [
  {
    id: 'ne_knochenpanzer',
    owner: 'nekromant',
    name: 'Knochenpanzer',
    desc:
      'Umgibt dich {duration} s lang mit einem Schild aus Gebein in Höhe von {shieldPct} % deiner maximalen LP. Zerbricht ' +
      'der Schild oder läuft er ab, zerbirst er: {burstCoeff}× Waffenschaden im Umkreis von {burstRadius} m.',
    icon: 'armor_up:bone',
    slot: 'skill',
    cooldown: 14,
    cost: 20,
    windup: 0,
    recover: 0.15,
    moveFactor: 1,
    range: 0,
    targeting: 'self',
    dtype: 'physical',
    tags: ['spell', 'shield', 'aoe', 'physical', 'explosive'],
    anim: 'cast1',
    params: { shieldPct: 0.2, duration: 6, burstCoeff: 1.4, burstRadius: 4, minionShieldPct: 0 },
    script: 'ne_knochenpanzer',
    vfx: { cast: 'shield_physical', impact: 'burst_physical', zone: 'aura_physical' },
    audio: { cast: 'sfx_ne_knochenpanzer_cast', impact: 'sfx_ne_knochenpanzer_burst' },
  },
  {
    id: 'ne_opferritual',
    owner: 'nekromant',
    name: 'Opferritual',
    desc:
      'Du opferst {hpCostPct} % deiner aktuellen LP und erhältst dafür {resourceGain} Seelenkraft. {duration} s lang ' +
      'verursachen du und deine Diener {buffPct} % mehr Schaden.',
    icon: 'blood:blood',
    slot: 'skill',
    cooldown: 16,
    cost: 0,
    windup: 0.25,
    recover: 0.15,
    moveFactor: 0.6,
    range: 0,
    targeting: 'self',
    tags: ['spell', 'buff', 'blood', 'soul'],
    anim: 'special1',
    params: { hpCostPct: 0.12, resourceGain: 40, buffPct: 0.2, duration: 6 },
    script: 'ne_opferritual',
    vfx: { cast: 'burst_blood', zone: 'aura_blood' },
    audio: { cast: 'sfx_ne_opferritual_cast' },
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// Specialisation: Skelette
// ─────────────────────────────────────────────────────────────────────────────

const SKELETTE: AbilityDef[] = [
  {
    id: 'ne_skelettmagier',
    owner: 'nekromant',
    name: 'Skelettmagier',
    desc:
      'Erweckt {count} Skelettmagier (höchstens {cap}, {duration} s), der Gegner aus der Ferne mit Schattenbolzen beschießt.',
    icon: 'skeleton:shadow',
    slot: 'skill',
    spec: 'ne_skelette',
    cooldown: 10,
    cost: 30,
    windup: 0.4,
    recover: 0.2,
    moveFactor: 0.3,
    range: 6,
    targeting: 'ground',
    dtype: 'shadow',
    tags: ['spell', 'summon', 'shadow'],
    anim: 'summon',
    params: { count: 1, cap: 2, duration: 40, dmgMul: 1, hpMul: 1, curseDuration: 0 },
    script: 'summon',
    vfx: { cast: 'cast_shadow', impact: 'spawn_shadow', zone: 'rune_shadow' },
    audio: { cast: 'sfx_ne_skelettmagier_cast', impact: 'sfx_ne_skelett_rise' },
  },
  {
    id: 'ne_leichenexplosion',
    owner: 'nekromant',
    name: 'Leichenexplosion',
    desc:
      'Sprengt bis zu {maxMinions} deiner Skelette nahe dem Zielpunkt: je {coeff}× Waffenschaden im Umkreis von {radius} m. ' +
      'Gesprengte Diener erheben sich nach {reviveDelay} s mit {reviveHpPct} % Leben erneut. Ohne Diener in Reichweite bricht ' +
      'ein Knochenhaufen aus dem Boden ({fallbackCoeff}× Schaden).',
    icon: 'explosion:shadow',
    slot: 'skill',
    spec: 'ne_skelette',
    cooldown: 9,
    cost: 15,
    windup: 0.2,
    recover: 0.2,
    moveFactor: 0.6,
    range: 12,
    targeting: 'ground',
    dtype: 'shadow',
    tags: ['spell', 'aoe', 'shadow', 'summon', 'explosive'],
    anim: 'cast2',
    params: { maxMinions: 2, pickRadius: 5, radius: 3.5, coeff: 2.2, reviveDelay: 3, reviveHpPct: 0.5, fallbackCoeff: 1.1 },
    script: 'ne_leichenexplosion',
    vfx: { cast: 'cast_shadow', impact: 'explosion_shadow' },
    audio: { cast: 'sfx_ne_leichenexplosion_cast', impact: 'sfx_ne_leichenexplosion_boom' },
  },
  {
    id: 'ne_knochengolem',
    owner: 'nekromant',
    name: 'Knochengolem',
    desc:
      'Ein Knochengolem bricht am Zielpunkt aus der Erde: {slamCoeff}× Waffenschaden im Umkreis von {slamRadius} m und ' +
      '{stun} s Betäubung. Danach kämpft er {duration} s an deiner Seite, verspottet Gegner und zerbirst am Ende.',
    icon: 'golem:bone',
    slot: 'ultimate',
    spec: 'ne_skelette',
    cooldown: 0,
    cost: 0,
    windup: 0.6,
    recover: 0.3,
    moveFactor: 0,
    range: 7,
    targeting: 'ground',
    dtype: 'physical',
    tags: ['spell', 'summon', 'aoe', 'physical', 'ultimate'],
    anim: 'summon',
    params: { duration: 25, slamCoeff: 3.5, slamRadius: 5, stun: 1.5, hpMul: 1, dmgMul: 1, pulseInterval: 0 },
    script: 'ne_knochengolem',
    ultCost: 100,
    vfx: { cast: 'cast_shadow_big', impact: 'ground_crack_physical_big', zone: 'rune_shadow' },
    audio: { cast: 'sfx_ne_knochengolem_cast', impact: 'sfx_ne_knochengolem_slam' },
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// Specialisation: Seelen
// ─────────────────────────────────────────────────────────────────────────────

const SEELEN: AbilityDef[] = [
  {
    id: 'ne_seelenexplosion',
    owner: 'nekromant',
    name: 'Seelenexplosion',
    desc:
      'Verdichtet Seelenkraft am Zielpunkt, die nach {delay} s detoniert: {coeff}× Waffenschaden als Seelenschaden im Umkreis ' +
      'von {radius} m. Verbraucht deine Seelenfragmente (+{fragmentCoeff}× je Fragment) und trifft Ziele mit Seelenfäule ' +
      '{rotBonusPct} % härter.',
    icon: 'explosion:soul',
    slot: 'skill',
    spec: 'ne_seelen',
    cooldown: 8,
    cost: 35,
    windup: 0.35,
    recover: 0.25,
    moveFactor: 0.4,
    range: 11,
    targeting: 'ground',
    dtype: 'soul',
    tags: ['spell', 'aoe', 'soul', 'explosive'],
    anim: 'cast_ground',
    params: { coeff: 2.4, radius: 4, delay: 0.4, fragmentCoeff: 0.3, rotBonusPct: 0.25, overflowPct: 0 },
    script: 'ne_seelenexplosion',
    vfx: { cast: 'cast_soul', impact: 'explosion_soul', zone: 'circle_soul' },
    audio: { cast: 'sfx_ne_seelenexplosion_cast', impact: 'sfx_ne_seelenexplosion_boom' },
  },
  {
    id: 'ne_seelenschwarm',
    owner: 'nekromant',
    name: 'Seelenschwarm',
    desc:
      'Entfesselt {count} suchende Seelen, die sich eigenständig Ziele suchen: je {coeff}× Waffenschaden als Seelenschaden ' +
      'und {rotStacks} Stapel Seelenfäule für {rotDuration} s.',
    icon: 'ghost:soul',
    slot: 'skill',
    spec: 'ne_seelen',
    cooldown: 7,
    cost: 25,
    windup: 0.25,
    recover: 0.2,
    moveFactor: 0.6,
    range: 12,
    targeting: 'enemy',
    dtype: 'soul',
    tags: ['spell', 'ranged', 'projectile', 'soul'],
    anim: 'cast1',
    params: { count: 5, coeff: 0.6, spreadDeg: 70, rotStacks: 1, rotDuration: 4 },
    script: 'projectile_fan',
    vfx: { cast: 'cast_soul', impact: 'hit_soul', trail: 'skull_soul_small' },
    audio: { cast: 'sfx_ne_seelenschwarm_cast', impact: 'sfx_ne_seelenschwarm_hit' },
  },
  {
    id: 'ne_geisterarmee',
    owner: 'nekromant',
    name: 'Geisterarmee',
    desc:
      'Du öffnest die Schwelle: Eine Schockwelle verursacht {novaCoeff}× Waffenschaden im Umkreis von {novaRadius} m und ' +
      'versetzt Gegner {fear} s in Furcht. {count} Geister strömen hervor und jagen {duration} s lang alles Lebende.',
    icon: 'summon:soul',
    slot: 'ultimate',
    spec: 'ne_seelen',
    cooldown: 0,
    cost: 0,
    windup: 0.5,
    recover: 0.3,
    moveFactor: 0,
    range: 0,
    targeting: 'self',
    dtype: 'soul',
    tags: ['spell', 'summon', 'aoe', 'soul', 'ultimate'],
    anim: 'roar',
    params: { count: 6, duration: 12, dmgMul: 1, novaCoeff: 1.5, novaRadius: 6, fear: 1.5, endCoeff: 0, endRadius: 2.5 },
    script: 'ne_geisterarmee',
    ultCost: 100,
    vfx: { cast: 'nova_soul_big', impact: 'spawn_soul', zone: 'aura_soul' },
    audio: { cast: 'sfx_ne_geisterarmee_cast', impact: 'sfx_ne_geisterarmee_wail' },
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// Specialisation: Flüche
// ─────────────────────────────────────────────────────────────────────────────

const FLUECHE: AbilityDef[] = [
  {
    id: 'ne_siechtum',
    owner: 'nekromant',
    name: 'Siechtum',
    desc:
      'Lässt den Boden im Umkreis von {radius} m für {duration} s verrotten. Gegner darin erleiden alle 0,5 s {tickCoeff}× ' +
      'Waffenschaden als Schattenschaden, werden verlangsamt und sammeln Seelenfäule.',
    icon: 'cloud:shadow',
    slot: 'skill',
    spec: 'ne_flueche',
    cooldown: 10,
    cost: 30,
    windup: 0.35,
    recover: 0.2,
    moveFactor: 0.5,
    range: 11,
    targeting: 'ground',
    dtype: 'shadow',
    tags: ['spell', 'aoe', 'zone', 'dot', 'shadow', 'curse'],
    anim: 'cast_ground',
    params: { radius: 4, duration: 8, tickCoeff: 0.22 },
    script: 'zone',
    vfx: { cast: 'cast_shadow', zone: 'cloud_shadow' },
    audio: { cast: 'sfx_ne_siechtum_cast' },
  },
  {
    id: 'ne_grabesgriff',
    owner: 'nekromant',
    name: 'Grabesgriff',
    desc:
      'Nach {delay} s greifen Totenhände im Umkreis von {radius} m aus dem Boden: {coeff}× Waffenschaden, {rootDuration} s ' +
      'Verwurzelung und {weakenDuration} s Schwächung.',
    icon: 'hand:shadow',
    slot: 'skill',
    spec: 'ne_flueche',
    cooldown: 12,
    cost: 25,
    windup: 0.3,
    recover: 0.2,
    moveFactor: 0.5,
    range: 10,
    targeting: 'ground',
    dtype: 'shadow',
    tags: ['spell', 'aoe', 'control', 'shadow', 'curse'],
    anim: 'cast_ground',
    params: { radius: 3.5, delay: 0.5, coeff: 1.2, rootDuration: 2, weakenDuration: 5, silenceDuration: 0 },
    script: 'ne_grabesgriff',
    vfx: { cast: 'cast_shadow', impact: 'ground_crack_shadow', zone: 'field_shadow' },
    audio: { cast: 'sfx_ne_grabesgriff_cast', impact: 'sfx_ne_grabesgriff_grab' },
  },
  {
    id: 'ne_schwarze_ernte',
    owner: 'nekromant',
    name: 'Schwarze Ernte',
    desc:
      'Eine riesige Schattensense fährt durch alles im Umkreis von {radius} m: {coeff}× Waffenschaden, +{perDebuffPct} % je ' +
      'Schwächung auf dem Ziel (höchstens {maxDebuffs}). Deine Schaden-über-Zeit-Effekte werden geerntet und entladen ' +
      '{dotBurstPct} % ihres Restschadens sofort. Gegner unter {executePct} % LP sterben. Jede geerntete Seele heilt dich ' +
      'um {harvestHealPct} % und gewährt {harvestResource} Seelenkraft.',
    icon: 'scythe:shadow',
    slot: 'ultimate',
    spec: 'ne_flueche',
    cooldown: 0,
    cost: 0,
    windup: 0.7,
    recover: 0.4,
    moveFactor: 0,
    range: 0,
    targeting: 'self',
    dtype: 'shadow',
    tags: ['spell', 'aoe', 'shadow', 'soul', 'curse', 'ultimate'],
    anim: 'spin',
    params: {
      radius: 9,
      coeff: 4,
      perDebuffPct: 0.2,
      maxDebuffs: 5,
      dotBurstPct: 1,
      executePct: 0.15,
      harvestHealPct: 0.03,
      harvestResource: 10,
    },
    script: 'ne_schwarze_ernte',
    ultCost: 100,
    vfx: { cast: 'slash_shadow_big', impact: 'hit_soul', zone: 'nova_shadow_big' },
    audio: { cast: 'sfx_ne_schwarze_ernte_cast', impact: 'sfx_ne_schwarze_ernte_reap' },
  },
];

export const NE_ABILITIES: AbilityDef[] = [...BASICS, DASH, ...STARTERS, ...CLASS_SKILLS, ...SKELETTE, ...SEELEN, ...FLUECHE];
