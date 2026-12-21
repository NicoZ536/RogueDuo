/**
 * Paladin specialisation abilities: two skills and one ultimate each for Licht, Schutz and Vergeltung.
 * Conventions (params, variant params with 0 defaults, desc placeholders): see abilities.ts.
 */
import type { AbilityDef } from '../../../types';

// ─────────────────────────────────────────────────────────────────────────────
// Licht — Heilung, Lichtschaden
// ─────────────────────────────────────────────────────────────────────────────

const weihe: AbilityDef = {
  id: 'pa_weihe',
  owner: 'paladin',
  name: 'Weihe',
  desc:
    'Weiht den Boden unter dir für {duration} s (Radius {radius} m). Verbündete im Kreis werden jede Sekunde um ' +
    '{healPct%} ihrer maximalen LP geheilt, Gegner erleiden jede Sekunde {coeff%} Waffenschaden als Heiligschaden. ' +
    'Die Weihe ist ein Heilkreis: Lichtlanzen eines zweiten Paladins entladen in ihr eine Göttliche Nova.',
  icon: 'sun:holy',
  slot: 'skill',
  spec: 'pa_licht',
  cooldown: 14,
  cost: 30,
  windup: 0.2,
  recover: 0.15,
  moveFactor: 0.6,
  range: 0,
  targeting: 'self',
  dtype: 'holy',
  tags: ['spell', 'aoe', 'heal', 'holy', 'zone'],
  anim: 'cast_ground',
  params: {
    radius: 4,
    duration: 8,
    tickInterval: 1,
    healPct: 0.025,
    coeff: 0.3,
    // variants (talent flags): Sonnenfeuer / Zuflucht
    blindChance: 0,
    allyDr: 0,
  },
  script: 'pa_weihe',
  vfx: { cast: 'cast_holy', zone: 'circle_holy', impact: 'hit_holy_small' },
  audio: { cast: 'sfx_consecration_cast', impact: 'sfx_consecration_tick' },
};

const lichtsegen: AbilityDef = {
  id: 'pa_lichtsegen',
  owner: 'paladin',
  name: 'Lichtsegen',
  desc:
    'Ein Lichtstrahl trifft den am schwersten verwundeten Verbündeten in Reichweite (dich oder deinen Partner), ' +
    'heilt ihn um {healPct%} seiner maximalen LP und segnet ihn {blessedDuration} s lang. Am Ziel entlädt sich eine ' +
    'Lichtexplosion für {burstCoeff%} Waffenschaden im Umkreis von {burstRadius} m.',
  icon: 'heal:holy',
  slot: 'skill',
  spec: 'pa_licht',
  cooldown: 9,
  cost: 25,
  windup: 0.15,
  recover: 0.12,
  moveFactor: 0.8,
  range: 14,
  targeting: 'ally',
  dtype: 'holy',
  tags: ['spell', 'heal', 'aoe', 'holy'],
  anim: 'cast2',
  params: { healPct: 0.14, burstCoeff: 1.2, burstRadius: 3.5, blessedDuration: 5 },
  script: 'pa_lichtsegen',
  vfx: { cast: 'cast_holy', trail: 'beam_holy', impact: 'heal_holy_big' },
  audio: { cast: 'sfx_light_blessing_cast', impact: 'sfx_light_blessing_hit' },
};

const erloesung: AbilityDef = {
  id: 'pa_erloesung',
  owner: 'paladin',
  name: 'Erlösung',
  desc:
    'Eine Säule aus Licht bricht über dir herein (Radius {radius} m). Verbündete werden um {healPct%} ihrer maximalen ' +
    'LP geheilt, von allen negativen Effekten befreit, {blessedDuration} s gesegnet und sind {invulnDuration} s ' +
    'unverwundbar. Ein kampfunfähiger Partner im Wirkungsbereich wird ohne Seelenfunken mit {reviveHpPct%} LP ' +
    'wiederbelebt. Gegner erleiden {coeff%} Waffenschaden als Heiligschaden und sind {blindDuration} s geblendet.',
  icon: 'halo:holy',
  slot: 'ultimate',
  spec: 'pa_licht',
  cooldown: 0,
  cost: 0,
  windup: 0.45,
  recover: 0.3,
  moveFactor: 0,
  range: 0,
  targeting: 'self',
  dtype: 'holy',
  tags: ['spell', 'aoe', 'heal', 'holy', 'ultimate'],
  anim: 'special1',
  params: { radius: 9, healPct: 0.5, reviveHpPct: 0.5, coeff: 3.5, blindDuration: 3, blessedDuration: 8, invulnDuration: 1.5 },
  script: 'pa_erloesung',
  ultCost: 100,
  vfx: { cast: 'pillar_holy_big', impact: 'nova_holy_big' },
  audio: { cast: 'sfx_redemption_cast', impact: 'sfx_redemption_impact' },
};

// ─────────────────────────────────────────────────────────────────────────────
// Schutz — Schilde, Teamverteidigung
// ─────────────────────────────────────────────────────────────────────────────

const schildwurf: AbilityDef = {
  id: 'pa_schildwurf',
  owner: 'paladin',
  name: 'Schildwurf',
  desc:
    'Wirft einen Schild aus Licht, der bis zu {bounces}-mal zwischen Gegnern springt und dann zu dir zurückkehrt. ' +
    'Jeder Treffer verursacht {coeff%} Waffenschaden als Heiligschaden, schwächt das Ziel {weakenDuration} s lang ' +
    'und gewährt dir einen Schild in Höhe von {shieldPctPerHit%} deiner maximalen LP ({shieldDuration} s).',
  icon: 'shield:legendary',
  slot: 'skill',
  spec: 'pa_schutz',
  cooldown: 8,
  cost: 20,
  windup: 0.16,
  recover: 0.16,
  moveFactor: 0.7,
  range: 11,
  targeting: 'enemy',
  dtype: 'holy',
  tags: ['ranged', 'projectile', 'holy', 'shield'],
  anim: 'attack2',
  params: {
    coeff: 1.3,
    bounces: 4,
    bounceRange: 7,
    shieldPctPerHit: 0.02,
    shieldDuration: 4,
    weakenDuration: 3,
    // variants (talent flags): Schild des Richters / Schild des Hüters
    stunDuration: 0,
    allyShieldPct: 0,
  },
  script: 'pa_schildwurf',
  vfx: { cast: 'slash_holy', trail: 'aura_holy_trail', impact: 'hit_holy' },
  audio: { cast: 'sfx_shield_throw_cast', impact: 'sfx_shield_throw_hit' },
};

const lichtwaechter: AbilityDef = {
  id: 'pa_lichtwaechter',
  owner: 'paladin',
  name: 'Lichtwächter',
  desc:
    'Ruft für {duration} s einen Lichtwächter herbei. Beim Erscheinen verursacht er {spawnCoeff%} Waffenschaden im ' +
    'Umkreis von {spawnRadius} m, danach verspottet er Gegner und kämpft an deiner Seite. Alle {pulseInterval} s ' +
    'gewährt er Verbündeten im Umkreis von {pulseRadius} m einen Schild in Höhe von {guardShieldPct%} deiner ' +
    'maximalen LP ({guardShieldDuration} s).',
  icon: 'golem:holy',
  slot: 'skill',
  spec: 'pa_schutz',
  cooldown: 24,
  cost: 35,
  windup: 0.25,
  recover: 0.2,
  moveFactor: 0.5,
  range: 7,
  targeting: 'ground',
  dtype: 'holy',
  tags: ['spell', 'summon', 'holy', 'shield'],
  anim: 'summon',
  params: {
    duration: 14,
    spawnCoeff: 1,
    spawnRadius: 3,
    pulseInterval: 3,
    pulseRadius: 5,
    guardShieldPct: 0.05,
    guardShieldDuration: 4,
    // variants (talent flags): Banner des Lichts / Racheengel
    bannerDr: 0,
    bannerHealPct: 0,
    redirectPct: 0,
    guardDamageBonus: 0,
  },
  script: 'pa_lichtwaechter',
  vfx: { cast: 'cast_holy', impact: 'spawn_holy' },
  audio: { cast: 'sfx_light_guardian_cast', impact: 'sfx_light_guardian_spawn' },
};

const goettlicherSchutz: AbilityDef = {
  id: 'pa_goettlicher_schutz',
  owner: 'paladin',
  name: 'Göttlicher Schutz',
  desc:
    'Errichtet für {duration} s eine Kuppel aus Licht (Radius {radius} m). Beim Erscheinen werden Gegner für ' +
    '{coeff%} Waffenschaden getroffen und aus der Kuppel geschleudert. Verbündete darin sind {invulnDuration} s ' +
    'unverwundbar, erleiden danach {damageReduction%} weniger Schaden und sind unaufhaltsam. Feindliche Geschosse ' +
    'zerschellen an der Kuppel.',
  icon: 'barrier:holy',
  slot: 'ultimate',
  spec: 'pa_schutz',
  cooldown: 0,
  cost: 0,
  windup: 0.2,
  recover: 0.2,
  moveFactor: 0,
  range: 0,
  targeting: 'self',
  dtype: 'holy',
  tags: ['spell', 'aoe', 'shield', 'holy', 'zone', 'ultimate'],
  anim: 'special2',
  params: { radius: 6, duration: 6, damageReduction: 0.6, invulnDuration: 1.5, coeff: 1.5, pushDist: 6 },
  script: 'pa_goettlicher_schutz',
  ultCost: 100,
  vfx: { cast: 'nova_holy_big', zone: 'aura_holy_dome', impact: 'shield_holy' },
  audio: { cast: 'sfx_divine_protection_cast', impact: 'sfx_divine_protection_block' },
};

// ─────────────────────────────────────────────────────────────────────────────
// Vergeltung — Gegenangriffe, heiliger Nahkampf
// ─────────────────────────────────────────────────────────────────────────────

const hammerDesZorns: AbilityDef = {
  id: 'pa_hammer_des_zorns',
  owner: 'paladin',
  name: 'Hammer des Zorns',
  desc:
    'Springt zum Zielort und schmettert die Waffe zu Boden: {coeff%} Waffenschaden als Heiligschaden im Umkreis von ' +
    '{radius} m. Gegner im Zentrum erleiden {centerBonus%} mehr Schaden und sind {stunDuration} s betäubt, alle ' +
    'anderen werden {slowDuration} s verlangsamt. Je getroffenem Gegner erhältst du {faithPerHit} Glaube ' +
    '(höchstens {faithCap}).',
  icon: 'leap:holy',
  slot: 'skill',
  spec: 'pa_vergeltung',
  cooldown: 10,
  cost: 25,
  windup: 0.1,
  recover: 0.15,
  moveFactor: 0,
  range: 9,
  targeting: 'ground',
  dtype: 'holy',
  tags: ['melee', 'aoe', 'movement', 'holy'],
  anim: 'leap',
  params: {
    coeff: 2.4,
    radius: 3.5,
    leapTime: 0.4,
    centerRadius: 1.2,
    centerBonus: 0.35,
    stunDuration: 0.8,
    slowDuration: 2.5,
    faithPerHit: 4,
    faithCap: 20,
  },
  script: 'pa_hammer_des_zorns',
  vfx: { cast: 'burst_holy_small', impact: 'ground_crack_holy' },
  audio: { cast: 'sfx_wrath_hammer_leap', impact: 'sfx_wrath_hammer_impact' },
};

const auraDerVergeltung: AbilityDef = {
  id: 'pa_aura_der_vergeltung',
  owner: 'paladin',
  name: 'Aura der Vergeltung',
  desc:
    'Umgibt dich {duration} s lang mit einer Aura des Zorns: Du erleidest {damageReduction%} weniger Schaden, und ' +
    'jeder Treffer gegen dich wird mit einem Lichtschlag für {counterCoeff%} Waffenschaden gegen den Angreifer und ' +
    'alle Gegner im Umkreis von {counterRadius} m beantwortet. Am Ende entlädt sich die Aura für {finalCoeff%} ' +
    'Waffenschaden im Umkreis von {finalRadius} m – plus {finalPerCounter%} je Gegenschlag (bis {finalMaxCounters}).',
  icon: 'aura:holy',
  slot: 'skill',
  spec: 'pa_vergeltung',
  cooldown: 16,
  cost: 30,
  windup: 0.1,
  recover: 0.1,
  moveFactor: 1,
  range: 0,
  targeting: 'self',
  dtype: 'holy',
  tags: ['spell', 'aoe', 'holy', 'counter', 'buff'],
  anim: 'roar',
  params: {
    duration: 8,
    damageReduction: 0.15,
    counterCoeff: 0.7,
    counterRadius: 3,
    counterIcd: 0.35,
    finalCoeff: 1.5,
    finalPerCounter: 0.2,
    finalMaxCounters: 8,
    finalRadius: 4.5,
  },
  script: 'pa_aura_der_vergeltung',
  vfx: { cast: 'aura_holy', impact: 'nova_holy' },
  audio: { cast: 'sfx_retribution_aura_cast', impact: 'sfx_retribution_aura_burst' },
};

const heiligerSturm: AbilityDef = {
  id: 'pa_heiliger_sturm',
  owner: 'paladin',
  name: 'Heiliger Sturm',
  desc:
    'Du wirbelst {duration} s lang in einem Sturm aus Licht und Stahl und kannst dich dabei bewegen und ausweichen: alle ' +
    '{tickInterval} s {coeff%} Waffenschaden als Heiligschaden im Umkreis von {radius} m, Gegner werden zu dir ' +
    'gezogen. Währenddessen bist du unaufhaltsam und erleidest {damageReduction%} weniger Schaden. Zum Abschluss ' +
    'schlägt ein Lichtblitz für {finalCoeff%} Waffenschaden im Umkreis von {finalRadius} m ein.',
  icon: 'tornado:holy',
  slot: 'ultimate',
  spec: 'pa_vergeltung',
  cooldown: 0,
  cost: 0,
  windup: 0.15,
  recover: 0.1,
  moveFactor: 0.85,
  range: 0,
  targeting: 'self',
  dtype: 'holy',
  tags: ['melee', 'aoe', 'holy', 'channel', 'ultimate'],
  anim: 'spin',
  params: { duration: 4, tickInterval: 0.25, coeff: 0.55, radius: 4, pullForce: 2, damageReduction: 0.3, finalCoeff: 3, finalRadius: 6 },
  script: 'pa_heiliger_sturm',
  ultCost: 100,
  vfx: { cast: 'aura_holy_storm', trail: 'slash_holy_wide', impact: 'pillar_holy_big' },
  audio: { cast: 'sfx_holy_storm_cast', impact: 'sfx_holy_storm_finish' },
};

export const PALADIN_SPEC_ABILITIES: AbilityDef[] = [
  weihe,
  lichtsegen,
  erloesung,
  schildwurf,
  lichtwaechter,
  goettlicherSchutz,
  hammerDesZorns,
  auraDerVergeltung,
  heiligerSturm,
];
