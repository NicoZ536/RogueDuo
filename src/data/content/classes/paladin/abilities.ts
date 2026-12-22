/**
 * Paladin abilities (17): 3 basic attacks, dash, 3 starter skills, 1 class-tree skill (this file) and 2 skills +
 * 1 ultimate per specialisation (abilities_spec.ts).
 *
 * Params are the tunable numbers the ability scripts read (fractions, seconds, metres). Params that default to 0
 * (or 1 for factors) belong to behaviour variants that are switched on by AbilityMod flags from the talent trees;
 * they exist here so that AbilityMods can address them. The exact behaviour of every script id and flag is
 * specified in docs/classes/paladin.md ("Engine-Anforderungen").
 *
 * Desc placeholders (docs/SIM_GUIDE.md §14.1 B9): {x} raw number, {x%} fraction as percent; units stand in the text.
 * Cast timings follow docs/GAME_FEEL.md §1. `knockback` is a push speed in m/s (distance ≈ value / 9, read by every hit);
 * the paladin's own scripts take pushes in metres from `bashKnockback` / `pushDist`.
 */
import type { AbilityDef } from '../../../types';
import { PALADIN_SPEC_ABILITIES } from './abilities_spec';

// ─────────────────────────────────────────────────────────────────────────────
// Basic attacks — one per weapon family
// ─────────────────────────────────────────────────────────────────────────────

const basicHammer: AbilityDef = {
  id: 'pa_basic_hammer',
  owner: 'paladin',
  name: 'Hammerschlag',
  desc:
    'Wuchtige, langsame Hiebe in einem Bogen für {coeff%} Waffenschaden. Jeder {comboHits}. Schlag ist ein Erdstoß: ' +
    '{finisherCoeff%} Waffenschaden im Umkreis von {finisherRadius} m um den Einschlag und {stunDuration} s Betäubung.',
  icon: 'hammer:holy',
  slot: 'basic',
  weapon: 'hammer',
  cooldown: 0,
  cost: 0,
  windup: 0.26,
  recover: 0.28,
  moveFactor: 0.6,
  range: 2.8,
  targeting: 'enemy',
  dtype: 'physical',
  tags: ['melee', 'physical', 'hammer'],
  anim: 'attack_heavy',
  params: {
    coeff: 0.8,
    arcDeg: 110,
    reach: 2.8,
    comboHits: 3,
    comboWindow: 1.5,
    finisherCoeff: 1.4,
    finisherRadius: 2.4,
    finisherWindup: 0.3,
    stunDuration: 0.4,
    lunge: 0.4,
    knockback: 6,
  },
  script: 'pa_basic_hammer',
  unlockLevel: 1,
  vfx: { cast: 'slash_physical_heavy', impact: 'hit_physical' },
  audio: { cast: 'sfx_hammer_swing', impact: 'sfx_hammer_hit' },
};

const basicSchwertSchild: AbilityDef = {
  id: 'pa_basic_schwert_schild',
  owner: 'paladin',
  name: 'Klinge und Schild',
  desc:
    'Schnelle Schwerthiebe für {coeff%} Waffenschaden. Jeder {comboHits}. Angriff ist ein Schildstoß: {bashCoeff%} ' +
    'Waffenschaden, stößt Gegner zurück und gewährt dir einen Schild in Höhe von {bashShieldPct%} deiner maximalen LP ' +
    '({bashShieldDuration} s, stapelbar bis {bashShieldCap%}).',
  icon: 'sword_shield:holy',
  slot: 'basic',
  weapon: 'schwert_schild',
  cooldown: 0,
  cost: 0,
  windup: 0.14,
  recover: 0.16,
  moveFactor: 0.7,
  range: 2.2,
  targeting: 'enemy',
  dtype: 'physical',
  tags: ['melee', 'physical', 'sword', 'shield'],
  anim: 'attack1',
  params: {
    coeff: 0.46,
    arcDeg: 85,
    reach: 2.2,
    comboHits: 3,
    comboWindow: 1.2,
    bashCoeff: 0.72,
    finisherWeight: 2,
    bashArcDeg: 70,
    bashKnockback: 2.5,
    bashShieldPct: 0.01,
    bashShieldDuration: 4,
    bashShieldCap: 0.05,
    lunge: 0.35,
    knockback: 3,
  },
  script: 'pa_basic_schwert_schild',
  unlockLevel: 1,
  vfx: { cast: 'slash_physical', impact: 'hit_physical' },
  audio: { cast: 'sfx_sword_swing', impact: 'sfx_sword_hit' },
};

const basicMorgenstern: AbilityDef = {
  id: 'pa_basic_morgenstern',
  owner: 'paladin',
  name: 'Kettenschwung',
  desc:
    'Weit ausholende Kettenschwünge ({arcDeg}°-Bogen) für {coeff%} Waffenschaden. Die Stachelkugel am äußeren Rand ' +
    'trifft für {tipCoeff%} und lässt Gegner mit {bleedChance%} Chance bluten. Jeder Schwung in Folge erhöht dein ' +
    'Angriffstempo um {momentumPerSwing%} (bis zu {momentumMax}-mal).',
  icon: 'morningstar:holy',
  slot: 'basic',
  weapon: 'morgenstern',
  cooldown: 0,
  cost: 0,
  windup: 0.18,
  recover: 0.2,
  moveFactor: 0.6,
  range: 3.4,
  targeting: 'enemy',
  dtype: 'physical',
  tags: ['melee', 'physical', 'aoe', 'flail'],
  anim: 'attack2',
  params: {
    coeff: 0.42,
    tipCoeff: 0.54,
    tipBand: 1.6,
    arcDeg: 200,
    reach: 3.4,
    bleedChance: 0.3,
    momentumPerSwing: 0.06,
    momentumMax: 5,
    momentumReset: 1.2,
    comboHits: 2,
    lunge: 0.3,
    knockback: 4,
  },
  script: 'pa_basic_morgenstern',
  unlockLevel: 1,
  vfx: { cast: 'slash_physical_wide', impact: 'hit_physical' },
  audio: { cast: 'sfx_flail_swing', impact: 'sfx_flail_hit' },
};

// ─────────────────────────────────────────────────────────────────────────────
// Dash
// ─────────────────────────────────────────────────────────────────────────────

const dash: AbilityDef = {
  id: 'pa_dash',
  owner: 'paladin',
  name: 'Schildansturm',
  desc:
    'Stürmt {distance} m mit erhobenem Schild vor und ist dabei kurz unverwundbar. Gegner auf dem Weg erleiden ' +
    '{coeff%} Waffenschaden und werden zur Seite gestoßen. Trifft der Ansturm, erhältst du {faithOnHit} Glaube.',
  icon: 'dash:holy',
  slot: 'dash',
  cooldown: 4.5,
  charges: 1,
  cost: 0,
  windup: 0,
  recover: 0.05,
  moveFactor: 1,
  range: 5.5,
  targeting: 'dir',
  dtype: 'physical',
  tags: ['movement', 'melee', 'physical', 'shield'],
  anim: 'dash',
  params: { distance: 5.5, duration: 0.22, iframes: 0.25, coeff: 0.5, width: 1.4, pushDist: 1.6, stunDuration: 0, faithOnHit: 6 },
  script: 'pa_dash',
  unlockLevel: 1,
  vfx: { cast: 'burst_holy_small', trail: 'aura_holy_trail', impact: 'hit_physical' },
  audio: { cast: 'sfx_paladin_dash', impact: 'sfx_shield_bash' },
};

// ─────────────────────────────────────────────────────────────────────────────
// Starter skills (level 1)
// ─────────────────────────────────────────────────────────────────────────────

const heiligerSchild: AbilityDef = {
  id: 'pa_heiliger_schild',
  owner: 'paladin',
  name: 'Heiliger Schild',
  desc:
    'Hüllt dich und deinen Partner (bis {partnerRange} m entfernt) {duration} s lang in einen Schild aus Licht: ' +
    '{shieldPct%} deiner maximalen LP für dich, {partnerPct%} davon für den Partner. Bricht ein Schild, entlädt er ' +
    'sich als Lichtstoß für {burstCoeff%} Waffenschaden im Umkreis von {burstRadius} m.',
  icon: 'shield:holy',
  slot: 'skill',
  cooldown: 12,
  cost: 25,
  windup: 0.1,
  recover: 0.1,
  moveFactor: 1,
  range: 8,
  targeting: 'self',
  dtype: 'holy',
  tags: ['spell', 'shield', 'holy'],
  anim: 'block',
  params: {
    shieldPct: 0.16,
    partnerPct: 0.7,
    partnerRange: 8,
    duration: 6,
    burstCoeff: 0.9,
    burstRadius: 3,
    // variants (talent flags): Spiegelschild / Geteilte Ägis / Zornesschild
    reflectCoeff: 0,
    thornsCoeff: 0,
    redirectPct: 0,
    detonateShieldDmg: 0,
  },
  script: 'pa_heiliger_schild',
  unlockLevel: 1,
  vfx: { cast: 'shield_holy', impact: 'burst_holy' },
  audio: { cast: 'sfx_holy_shield_cast', impact: 'sfx_holy_shield_break' },
};

const lichtlanze: AbilityDef = {
  id: 'pa_lichtlanze',
  owner: 'paladin',
  name: 'Lichtlanze',
  desc:
    'Schleudert eine Lanze aus reinem Licht, die alle Gegner in einer Linie durchbohrt: {coeff%} Waffenschaden als ' +
    'Heiligschaden, {firstHitBonus%} mehr am ersten Ziel, danach {falloff%} weniger je weiterem Ziel. Verbündete, ' +
    'die die Lanze durchfliegt, werden um {allyHealPct%} ihrer maximalen LP geheilt. Trifft die Lanze einen ' +
    'Heilkreis deines Partners, entlädt er sich als Göttliche Nova.',
  icon: 'light_ray:holy',
  slot: 'skill',
  cooldown: 6,
  cost: 20,
  windup: 0.2,
  recover: 0.16,
  moveFactor: 0.6,
  range: 14,
  targeting: 'enemy',
  dtype: 'holy',
  tags: ['spell', 'ranged', 'projectile', 'holy', 'holy_lance'],
  anim: 'cast1',
  params: {
    coeff: 1.9,
    firstHitBonus: 0.3,
    falloff: 0.12,
    minDamagePct: 0.5,
    allyHealPct: 0.04,
    blessDuration: 0,
    // variants (talent flags): Sonnenspeer / Prismenlanze / Läuternder Strahl
    explodeRadius: 0,
    blindDuration: 0,
    splitCount: 0,
    splitCoeff: 0,
    channel: 0,
    beamTicks: 0,
    beamTickCoeff: 0,
    // talent hook (inactive at 0): chance to shock per hit
    st_shock: 0,
  },
  script: 'pa_lichtlanze',
  unlockLevel: 1,
  vfx: { cast: 'cast_holy', trail: 'beam_holy_thin', impact: 'hit_holy' },
  audio: { cast: 'sfx_light_lance_cast', impact: 'sfx_light_lance_hit' },
};

const vergeltungsschlag: AbilityDef = {
  id: 'pa_vergeltungsschlag',
  owner: 'paladin',
  name: 'Vergeltungsschlag',
  desc:
    'Ein gewaltiger heiliger Hieb für {coeff%} Waffenschaden, der Glaube erzeugt statt ihn zu verbrauchen. ' +
    'Zusätzlich entlädst du {storePct%} des Schadens, den du oder deine Schilde in den letzten {storeWindow} s ' +
    'erlitten haben (höchstens {storeCapCoeff%} Waffenschaden). Wurdest du in den letzten {counterWindow} s ' +
    'getroffen, trifft der Schlag kritisch und seine Abklingzeit sinkt um {counterCdRefund%}.',
  icon: 'smash:holy',
  slot: 'skill',
  cooldown: 7,
  cost: -12,
  windup: 0.2,
  recover: 0.2,
  moveFactor: 0.5,
  range: 3,
  targeting: 'enemy',
  dtype: 'holy',
  tags: ['melee', 'holy', 'counter'],
  anim: 'attack_heavy',
  params: {
    coeff: 2,
    arcDeg: 140,
    reach: 3,
    storeWindow: 4,
    storePct: 0.5,
    storeCapCoeff: 2.5,
    counterWindow: 1.2,
    counterCdRefund: 0.4,
    // variants (talent flags): Parade / Richthammer / Erschütterung
    parryWindow: 0,
    parryBonus: 0,
    whiffFactor: 1,
    stunDuration: 0,
    quakeRadius: 0,
    slowDuration: 0,
    knockback: 7,
  },
  script: 'pa_vergeltungsschlag',
  unlockLevel: 1,
  vfx: { cast: 'slash_holy_heavy', impact: 'explosion_holy_small' },
  audio: { cast: 'sfx_retribution_swing', impact: 'sfx_retribution_hit' },
};

// ─────────────────────────────────────────────────────────────────────────────
// Class tree skill
// ─────────────────────────────────────────────────────────────────────────────

const richtspruch: AbilityDef = {
  id: 'pa_richtspruch',
  owner: 'paladin',
  name: 'Richtspruch',
  desc:
    'Du sprichst ein Urteil über einen Gegner und alle Feinde im Umkreis von {radius} m: {coeff%} Waffenschaden als ' +
    'Heiligschaden, {markDuration} s markiert und {tauntDuration} s lang gezwungen, dich anzugreifen (Bosse und Siegelwächter nicht). Du erhältst ' +
    '{faithPerTarget} Glaube je getroffenem Ziel (höchstens {faithCap}).',
  icon: 'taunt:holy',
  slot: 'skill',
  cooldown: 14,
  cost: 15,
  windup: 0.12,
  recover: 0.12,
  moveFactor: 1,
  range: 10,
  targeting: 'enemy',
  dtype: 'holy',
  tags: ['spell', 'ranged', 'aoe', 'holy', 'taunt'],
  anim: 'cast2',
  params: { coeff: 0.8, radius: 4, markDuration: 6, tauntDuration: 4, faithPerTarget: 3, faithCap: 15 },
  script: 'pa_richtspruch',
  vfx: { cast: 'cast_holy', impact: 'pillar_holy_small' },
  audio: { cast: 'sfx_judgement_cast', impact: 'sfx_judgement_hit' },
};

export const PALADIN_ABILITIES: AbilityDef[] = [
  basicHammer,
  basicSchwertSchild,
  basicMorgenstern,
  dash,
  heiligerSchild,
  lichtlanze,
  vergeltungsschlag,
  richtspruch,
  ...PALADIN_SPEC_ABILITIES,
];
