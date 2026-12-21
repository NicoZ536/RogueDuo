/**
 * Schatten — specialisation abilities: 2 skills + 1 ultimate each for Assassine, Trickster and Giftmeister.
 * (Split from abilities.ts to keep files small; see the header there for the param conventions.)
 */
import type { AbilityDef } from '../../../types';

const OWNER = 'schatten' as const;

// ── Assassine ────────────────────────────────────────────────────────────────

export const ASSASSINE_ABILITIES: AbilityDef[] = [
  {
    id: 'sc_todeszeichen',
    owner: OWNER,
    name: 'Todeszeichen',
    desc:
      'Zeichnet einen Gegner {duration} s lang (Todesmal). {storePct} deines Schadens am Ziel wird gespeichert und ' +
      'entlädt sich am Ende als Schattenschaden (höchstens {maxCoeff%} Waffenschaden). Stirbt das Ziel vorher, ' +
      'trifft die Entladung alle Gegner in {radius} m.',
    icon: 'target:shadow',
    slot: 'skill',
    spec: 'sc_assassine',
    cooldown: 14,
    cost: 25,
    windup: 0.1,
    recover: 0.15,
    moveFactor: 1,
    range: 12,
    targeting: 'enemy',
    dtype: 'shadow',
    tags: ['skill', 'spell', 'debuff', 'mark', 'single', 'shadow'],
    anim: 'cast1',
    params: {
      duration: 6,
      storePct: 0.25,
      maxCoeff: 6,
      radius: 3,
      // variants
      partnerStorePct: 0,
      executeBelow: 0,
    },
    script: 'sc_todeszeichen',
    vfx: { cast: 'cast_shadow', impact: 'burst_shadow' },
    audio: { cast: 'sfx_deathmark_cast', impact: 'sfx_deathmark_burst' },
  },
  {
    id: 'sc_hinrichtung',
    owner: OWNER,
    name: 'Hinrichtung',
    desc:
      'Springt bis zu {lunge} m zum Ziel und führt einen vernichtenden Stoß für {coeff%} Waffenschaden aus. Gegen ' +
      'Ziele unter {executeThreshold%} Leben verursacht er {executeBonus%} mehr Schaden. Tötet der Stoß, werden ' +
      '{killRefundPct} der Abklingzeit erstattet.',
    icon: 'stab:blood',
    slot: 'skill',
    spec: 'sc_assassine',
    cooldown: 10,
    cost: 35,
    windup: 0.22,
    recover: 0.25,
    moveFactor: 0.3,
    range: 3,
    targeting: 'enemy',
    dtype: 'physical',
    tags: ['skill', 'melee', 'physical', 'execute', 'single'],
    anim: 'attack_heavy',
    params: { coeff: 2.6, executeThreshold: 0.3, executeBonus: 1, lunge: 3, killRefundPct: 0.6 },
    script: 'sc_hinrichtung',
    vfx: { cast: 'slash_physical_heavy', impact: 'hit_blood_big' },
    audio: { cast: 'sfx_execute_cast', impact: 'sfx_execute_hit' },
  },
  {
    id: 'sc_todestanz',
    owner: OWNER,
    name: 'Todestanz',
    desc:
      'Du löst dich in Schatten auf und triffst {hits}-mal Gegner in {radius} m für je {coeff%} Waffenschaden als Schattenschaden – ' +
      'möglichst jedes Mal ein anderes Ziel. Währenddessen bist du unverwundbar. Der letzte Schlag trifft alle ' +
      'Gegner in {finalRadius} m für {finalCoeff%}.',
    icon: 'spiral:shadow',
    slot: 'ultimate',
    spec: 'sc_assassine',
    cooldown: 0,
    cost: 0,
    windup: 0.2,
    recover: 0.3,
    moveFactor: 0,
    range: 9,
    targeting: 'enemy',
    dtype: 'shadow',
    tags: ['ultimate', 'melee', 'teleport', 'shadow'],
    anim: 'special3',
    // the script ends the channel itself after `hits` × `interval`; `channel` only sizes the animation
    params: { hits: 8, coeff: 0.9, interval: 0.14, radius: 9, finalCoeff: 2.5, finalRadius: 3, channel: 1.12 },
    script: 'sc_todestanz',
    ultCost: 100,
    vfx: { cast: 'burst_shadow_big', impact: 'slash_shadow', trail: 'aura_shadow_trail' },
    audio: { cast: 'sfx_deathdance_cast', impact: 'sfx_deathdance_hit' },
  },
];

// ── Trickster ────────────────────────────────────────────────────────────────

export const TRICKSTER_ABILITIES: AbilityDef[] = [
  {
    id: 'sc_doppelgaenger',
    owner: OWNER,
    name: 'Doppelgänger',
    desc:
      'Hinterlässt einen Doppelgänger, der {duration} s lang Gegner in {tauntRadius} m auf sich zieht, und tarnt ' +
      'dich {stealthDuration} s. Wird er zerstört oder läuft er ab, explodiert er für {explodeCoeff%} ' +
      'Waffenschaden als Schattenschaden in {explodeRadius} m.',
    icon: 'clone:shadow',
    slot: 'skill',
    spec: 'sc_trickster',
    cooldown: 18,
    cost: 30,
    windup: 0.1,
    recover: 0.15,
    moveFactor: 1,
    range: 0,
    targeting: 'self',
    dtype: 'shadow',
    tags: ['skill', 'summon', 'decoy', 'stealth', 'shadow'],
    anim: 'summon',
    params: {
      duration: 6,
      stealthDuration: 1.5,
      explodeCoeff: 1.4,
      explodeRadius: 3,
      tauntRadius: 8,
      hpPct: 0.5,
      cap: 1,
      // variants
      fuse: 0,
      mirrorCoeff: 0,
    },
    script: 'sc_doppelgaenger',
    vfx: { cast: 'spawn_shadow', impact: 'explosion_shadow' },
    audio: { cast: 'sfx_decoy_spawn', impact: 'sfx_decoy_explode' },
  },
  {
    id: 'sc_rauchbombe',
    owner: OWNER,
    name: 'Rauchbombe',
    desc:
      'Wirft eine Rauchbombe: {duration} s lang sind Gegner in {radius} m geblendet und erleiden alle 0,5 s ' +
      '{tickCoeff%} Waffenschaden als Schattenschaden. Verbündete im Rauch erhalten {allyDodge%} Ausweichchance. Du selbst wirst beim ' +
      'Wurf {stealthDuration} s getarnt.',
    icon: 'cloud:shadow',
    slot: 'skill',
    spec: 'sc_trickster',
    cooldown: 15,
    cost: 25,
    windup: 0.1,
    recover: 0.15,
    moveFactor: 0.8,
    range: 7,
    targeting: 'ground',
    dtype: 'shadow',
    tags: ['skill', 'zone', 'aoe', 'control', 'smoke', 'shadow'],
    anim: 'cast2',
    params: { radius: 3.5, duration: 5, tickCoeff: 0.1, blindDuration: 1, allyDodge: 0.25, stealthDuration: 1.5 },
    script: 'sc_rauchbombe',
    vfx: { cast: 'cast_shadow_small', impact: 'burst_shadow', zone: 'cloud_shadow' },
    audio: { cast: 'sfx_smokebomb_throw', impact: 'sfx_smokebomb_burst' },
  },
  {
    id: 'sc_maskenball',
    owner: OWNER,
    name: 'Maskenball',
    desc:
      'Beschwört {count} Schattenklone, die {duration} s lang mit {cloneCoeff%} deines Schadens kämpfen, verwirrt ' +
      'alle Gegner in {confuseRadius} m für {confuseDuration} s und tarnt dich {stealthDuration} s. Am Ende ' +
      'explodiert jeder Klon für {explodeCoeff%} Waffenschaden als Schattenschaden in {explodeRadius} m.',
    icon: 'mask:shadow',
    slot: 'ultimate',
    spec: 'sc_trickster',
    cooldown: 0,
    cost: 0,
    windup: 0.3,
    recover: 0.3,
    moveFactor: 0,
    range: 0,
    targeting: 'self',
    dtype: 'shadow',
    tags: ['ultimate', 'summon', 'decoy', 'control', 'shadow'],
    anim: 'special4',
    params: {
      count: 3,
      duration: 10,
      cloneCoeff: 0.45,
      stealthDuration: 2,
      explodeCoeff: 1.5,
      explodeRadius: 3,
      confuseDuration: 2.5,
      confuseRadius: 8,
    },
    script: 'sc_maskenball',
    ultCost: 100,
    vfx: { cast: 'nova_shadow_big', impact: 'explosion_shadow' },
    audio: { cast: 'sfx_masquerade_cast', impact: 'sfx_decoy_explode' },
  },
];

// ── Giftmeister ──────────────────────────────────────────────────────────────

export const GIFTMEISTER_ABILITIES: AbilityDef[] = [
  {
    id: 'sc_giftklingen',
    owner: OWNER,
    name: 'Giftklingen',
    desc:
      'Bestreicht deine Waffen {duration} s lang mit Gift: Jeder Treffer verursacht zusätzlich {bonusCoeff%} ' +
      'Waffenschaden als Giftschaden und vergiftet das Ziel ({stacksPerHit} Stapel, Fähigkeiten {skillStacks}).',
    icon: 'dagger:poison',
    slot: 'skill',
    spec: 'sc_giftmeister',
    cooldown: 14,
    cost: 20,
    windup: 0,
    recover: 0.1,
    moveFactor: 1,
    range: 0,
    targeting: 'self',
    dtype: 'poison',
    tags: ['skill', 'buff', 'enchant', 'poison'],
    anim: 'special2',
    params: { duration: 8, bonusCoeff: 0.15, stacksPerHit: 1, skillStacks: 2 },
    script: 'sc_giftklingen',
    vfx: { cast: 'cast_poison', impact: 'hit_poison', trail: 'aura_poison_trail' },
    audio: { cast: 'sfx_poison_coat', impact: 'sfx_poison_hit' },
  },
  {
    id: 'sc_giftwolke',
    owner: OWNER,
    name: 'Giftwolke',
    desc:
      'Wirft eine Giftphiole: {impactCoeff%} Waffenschaden als Giftschaden beim Aufprall, danach bleibt {duration} s lang eine ' +
      'Giftwolke mit {radius} m Radius. Sie verursacht alle {tickInterval} s {tickCoeff%} Giftschaden, vergiftet ' +
      'und schwächt Gegner.',
    icon: 'cloud:poison',
    slot: 'skill',
    spec: 'sc_giftmeister',
    cooldown: 11,
    cost: 30,
    windup: 0.2,
    recover: 0.2,
    moveFactor: 0.6,
    range: 9,
    targeting: 'ground',
    dtype: 'poison',
    tags: ['skill', 'zone', 'aoe', 'dot', 'poison', 'poison_cloud'],
    anim: 'cast2',
    params: { impactCoeff: 0.5, tickCoeff: 0.12, tickInterval: 0.5, radius: 3.2, duration: 6, weakenDuration: 1 },
    script: 'sc_giftwolke',
    vfx: { cast: 'cast_poison_small', impact: 'burst_poison', zone: 'cloud_poison' },
    audio: { cast: 'sfx_flask_throw', impact: 'sfx_flask_shatter' },
  },
  {
    id: 'sc_seuchensturm',
    owner: OWNER,
    name: 'Seuchensturm',
    desc:
      'Ein Seuchensturm umgibt dich {duration} s lang ({radius} m): alle {tickInterval} s {tickCoeff%} Waffenschaden als Giftschaden, ' +
      'ein Giftstapel und Schwächung. Am Ende bricht die Seuche aus und jeder Gegner im Sturm erleidet ' +
      '{burstCoeffPerStack%} Waffenschaden pro Giftstapel (höchstens {burstMaxStacks} Stapel).',
    icon: 'storm:poison',
    slot: 'ultimate',
    spec: 'sc_giftmeister',
    cooldown: 0,
    cost: 0,
    windup: 0.3,
    recover: 0.25,
    moveFactor: 0.6,
    range: 0,
    targeting: 'self',
    dtype: 'poison',
    tags: ['ultimate', 'zone', 'aoe', 'dot', 'poison', 'poison_cloud'],
    anim: 'channel',
    params: {
      radius: 5.5,
      duration: 8,
      tickCoeff: 0.35,
      tickInterval: 0.5,
      burstCoeffPerStack: 0.5,
      burstMaxStacks: 10,
    },
    script: 'sc_seuchensturm',
    ultCost: 100,
    vfx: { cast: 'nova_poison_big', impact: 'explosion_poison', zone: 'storm_poison' },
    audio: { cast: 'sfx_plaguestorm_cast', impact: 'sfx_plaguestorm_burst' },
  },
];
