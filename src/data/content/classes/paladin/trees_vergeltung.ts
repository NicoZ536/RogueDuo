/**
 * 'pa_vergeltung' — specialisation tree Vergeltung (node prefix `pav_`, 20 nodes, 35 ranks).
 * Counter-attacks and holy melee damage. Skills: Hammer des Zorns, Aura der Vergeltung. Ultimate: Heiliger Sturm.
 * Exclusive choices: Hammer form (Himmelssturz / Zwillingshammer) and stance (Märtyrer / Richter).
 */
import type { TalentNode, TalentTreeDef } from '../../../types';
import { LEVEL_SKILL_1, LEVEL_SKILL_2, LEVEL_ULTIMATE, SPEC_TIERS, add, aflag, ck, node, pmod, rk, tree, trig } from './helpers';

const nodes: TalentNode[] = [
  // ── Tier 0 ────────────────────────────────────────────────────────────────
  node('pav_zornesglut', 'Zornesglut', 'passive', 3, [4, 0], 'flame:holy', 'Nahkampfschaden +{v} %, kritische Trefferchance +{v2} %.', {
    v: { v: rk(4, 3), v2: rk(1, 3) },
    perRank: { stats: [add('dmgMelee', 0.04), add('critChance', 0.01)] },
  }),

  // ── Tier 1 ────────────────────────────────────────────────────────────────
  node(
    'pav_hammer_des_zorns',
    'Hammer des Zorns',
    'active',
    1,
    [2, 1],
    'leap:holy',
    'Schaltet die Fähigkeit Hammer des Zorns frei: ein Sprung zum Zielort mit vernichtendem Einschlag, der Gegner im Zentrum betäubt.',
    { requires: ['pav_zornesglut'], requiredLevel: LEVEL_SKILL_1, previewAbility: 'pa_hammer_des_zorns', atRank1: { grantAbilities: ['pa_hammer_des_zorns'] } },
  ),
  node(
    'pav_auge_um_auge',
    'Auge um Auge',
    'passive',
    3,
    [6, 1],
    'eye:fire',
    'Kritischer Schaden +{v} %. Jeder erlittene Treffer erhöht deinen Schaden 5 s lang um {v2} % (stapelt bis zu 5-mal).',
    {
      requires: ['pav_zornesglut'],
      v: { v: rk(4, 3), v2: ck(4, 3) },
      perRank: { stats: [add('critDamage', 0.04)] },
      atRank1: {
        triggers: [
          trig(
            'pav_auge_um_auge',
            'onDamaged',
            [{ op: 'buff', id: 'pav_auge_um_auge', name: 'Auge um Auge', stats: [add('power', 0.04)], duration: 5, maxStacks: 5, target: 'self', icon: 'eye:fire' }],
            { icd: 0.5 },
          ),
        ],
      },
    },
  ),

  // ── Tier 2 ────────────────────────────────────────────────────────────────
  node('pav_hammerwucht', 'Hammerwucht', 'mod', 3, [1, 2], 'quake:holy', 'Hammer des Zorns: Radius +{v} m, Abklingzeit −{v2} %.', {
    requires: ['pav_hammer_des_zorns'],
    previewAbility: 'pa_hammer_des_zorns',
    v: { v: rk(0.3, 3), v2: rk(6, 3) },
    perRank: { abilityMods: [pmod('pa_hammer_des_zorns', 'radius', 'add', 0.3), pmod('pa_hammer_des_zorns', 'cooldown', 'inc', -0.06)] },
  }),
  node(
    'pav_aura_der_vergeltung',
    'Aura der Vergeltung',
    'active',
    1,
    [4, 2],
    'aura:holy',
    'Schaltet die Fähigkeit Aura der Vergeltung frei: Jeder Treffer gegen dich wird mit einem Lichtschlag beantwortet, und am Ende entlädt sich die Aura.',
    { requires: ['pav_zornesglut'], requiredLevel: LEVEL_SKILL_2, previewAbility: 'pa_aura_der_vergeltung', atRank1: { grantAbilities: ['pa_aura_der_vergeltung'] } },
  ),
  node(
    'pav_gerechte_strafe',
    'Gerechte Strafe',
    'passive',
    2,
    [7, 2],
    'crit:holy',
    'Kritische Trefferchance +{v} %. Kritische Nahkampftreffer entladen einen Lichtstoß, der Gegnern im Umkreis von 2,5 m um das Ziel {v2} % Waffenschaden als Heiligschaden zufügt (höchstens alle 0,8 s).',
    {
      requires: ['pav_auge_um_auge'],
      v: { v: rk(2, 2), v2: ck(30, 2) },
      perRank: { stats: [add('critChance', 0.02)] },
      atRank1: {
        triggers: [
          trig('pav_gerechte_strafe', 'onCrit', [{ op: 'damage', coeff: 0.3, dtype: 'holy', target: 'aoeTarget', radius: 2.5, tags: ['holy', 'aoe'], canCrit: false, vfx: 'burst_holy_small' }], {
            cond: { abilityTag: 'melee' },
            icd: 0.8,
          }),
        ],
      },
    },
  ),

  // ── Tier 3 ────────────────────────────────────────────────────────────────
  node(
    'pav_hammer_himmelssturz',
    'Himmelssturz',
    'branch',
    1,
    [0, 3],
    'meteor:holy',
    'Du steigst hoch in die Luft (unangreifbar) und schlägst {v} s später ein: Radius +{v2} m, Schaden +{v3} %, Abklingzeit +{v4} s. Schließt Zwillingshammer aus.',
    {
      requires: ['pav_hammerwucht'],
      exclusiveGroup: 'pav_hammer_form',
      previewAbility: 'pa_hammer_des_zorns',
      v: { v: [0.35], v2: [1.5], v3: [35], v4: [3] },
      atRank1: {
        abilityMods: [
          aflag('pa_hammer_des_zorns', 'himmelssturz'),
          pmod('pa_hammer_des_zorns', 'leapTime', 'add', 0.35),
          pmod('pa_hammer_des_zorns', 'radius', 'add', 1.5),
          pmod('pa_hammer_des_zorns', 'coeff', 'inc', 0.35),
          pmod('pa_hammer_des_zorns', 'cooldown', 'add', 3),
        ],
      },
    },
  ),
  node(
    'pav_hammer_zwilling',
    'Zwillingshammer',
    'branch',
    1,
    [2, 3],
    'warhammer:holy',
    'Hammer des Zorns erhält {v} zusätzliche Aufladung, verursacht aber {v2} % weniger Schaden. Ein zweiter Sprung innerhalb von 4 s kostet keinen Glauben. Schließt Himmelssturz aus.',
    {
      requires: ['pav_hammerwucht'],
      exclusiveGroup: 'pav_hammer_form',
      previewAbility: 'pa_hammer_des_zorns',
      v: { v: [1], v2: [20] },
      atRank1: {
        abilityMods: [aflag('pa_hammer_des_zorns', 'zwilling'), pmod('pa_hammer_des_zorns', 'charges', 'add', 1), pmod('pa_hammer_des_zorns', 'coeff', 'inc', -0.2)],
      },
    },
  ),
  node('pav_lodernde_aura', 'Lodernde Aura', 'mod', 2, [4, 3], 'ember:holy', 'Aura der Vergeltung: Dauer +{v} s, Gegenschläge +{v2} % Schaden.', {
    requires: ['pav_aura_der_vergeltung'],
    previewAbility: 'pa_aura_der_vergeltung',
    v: { v: rk(1.5, 2), v2: rk(10, 2) },
    perRank: { abilityMods: [pmod('pa_aura_der_vergeltung', 'duration', 'add', 1.5), pmod('pa_aura_der_vergeltung', 'counterCoeff', 'inc', 0.1)] },
  }),
  node('pav_hexenjaeger', 'Hexenjäger', 'passive', 3, [7, 3], 'crosshair:holy', 'Schaden gegen Elitegegner +{v} %, gegen Bosse +{v2} %.', {
    requires: ['pav_gerechte_strafe'],
    v: { v: rk(3, 3), v2: rk(3, 3) },
    perRank: { stats: [add('dmgVsElite', 0.03), add('dmgVsBoss', 0.03)] },
  }),

  // ── Tier 4 ────────────────────────────────────────────────────────────────
  node(
    'pav_gemeinsamer_zorn',
    'Gemeinsamer Zorn',
    'coop',
    1,
    [1, 4],
    'duo:fire',
    'Tötest du einen Gegner, während dein Partner höchstens 8 m entfernt ist, verursacht ihr beide 6 s lang {v} % mehr Schaden (stapelt bis zu 5-mal).',
    {
      requires: ['pav_hammer_himmelssturz', 'pav_hammer_zwilling'],
      requiresAny: true,
      v: { v: [3] },
      atRank1: {
        triggers: [
          trig(
            'pav_gemeinsamer_zorn',
            'onKill',
            [{ op: 'buff', id: 'pav_gemeinsamer_zorn', name: 'Gemeinsamer Zorn', stats: [add('power', 0.03)], duration: 6, maxStacks: 5, target: 'allies', icon: 'duo:fire' }],
            { cond: { partnerWithin: 8 } },
          ),
        ],
      },
    },
  ),
  node(
    'pav_haltung_maertyrer',
    'Märtyrerhaltung',
    'branch',
    1,
    [3, 4],
    'blood:holy',
    'Solange du unter 50 % LP bist, verursachst du {v} % mehr Schaden und erhältst {v2} % Lebensraub. Schließt Richterhaltung aus.',
    {
      requires: ['pav_lodernde_aura'],
      exclusiveGroup: 'pav_haltung',
      v: { v: [15], v2: [4] },
      atRank1: {
        triggers: [
          trig(
            'pav_haltung_maertyrer',
            'onInterval',
            [{ op: 'buff', id: 'pav_haltung_maertyrer', name: 'Märtyrerhaltung', stats: [add('power', 0.15), add('lifesteal', 0.04)], duration: 1.5, target: 'self', icon: 'blood:holy' }],
            { interval: 1, cond: { hpBelow: 0.5 } },
          ),
        ],
      },
    },
  ),
  node(
    'pav_haltung_richter',
    'Richterhaltung',
    'branch',
    1,
    [5, 4],
    'crown:holy',
    'Solange du über 80 % LP bist, sind deine kritische Trefferchance um {v} % und dein Angriffstempo um {v2} % erhöht. Schließt Märtyrerhaltung aus.',
    {
      requires: ['pav_lodernde_aura'],
      exclusiveGroup: 'pav_haltung',
      v: { v: [10], v2: [8] },
      atRank1: {
        triggers: [
          trig(
            'pav_haltung_richter',
            'onInterval',
            [{ op: 'buff', id: 'pav_haltung_richter', name: 'Richterhaltung', stats: [add('critChance', 0.1), add('attackSpeed', 0.08)], duration: 1.5, target: 'self', icon: 'crown:holy' }],
            { interval: 1, cond: { hpAbove: 0.8 } },
          ),
        ],
      },
    },
  ),
  node(
    'pav_raecher',
    'Rächer',
    'coop',
    1,
    [7, 4],
    'heart_broken:fire',
    'Solange dein Partner kampfunfähig ist, verursachst du {v} % mehr Schaden und bewegst dich {v2} % schneller. Nach einer Wiederbelebung trifft eine Lichtnova Gegner im Umkreis von 6 m für {v3} % Waffenschaden.',
    {
      requires: ['pav_hexenjaeger'],
      v: { v: [25], v2: [15], v3: [200] },
      atRank1: {
        triggers: [
          trig(
            'pav_raecher_zorn',
            'onInterval',
            [{ op: 'buff', id: 'pav_raecher', name: 'Rächer', stats: [add('power', 0.25), add('moveSpeed', 0.15)], duration: 1.5, target: 'self', icon: 'heart_broken:fire' }],
            { interval: 1, cond: { partnerDowned: true } },
          ),
          trig('pav_raecher_nova', 'onRevive', [{ op: 'damage', coeff: 2, dtype: 'holy', target: 'aoeSelf', radius: 6, tags: ['holy', 'aoe'], vfx: 'nova_holy_big' }]),
        ],
      },
    },
  ),

  // ── Tier 5 ────────────────────────────────────────────────────────────────
  node(
    'pav_zuendfunke',
    'Zündfunke',
    'synergy',
    1,
    [1, 5],
    'bolt:holy',
    'Löst du mit deinem Partner eine Synergie aus, wird die Abklingzeit von Vergeltungsschlag zurückgesetzt und du erhältst {v} % Ultimate-Aufladung (höchstens alle 4 s).',
    {
      requires: ['pav_gemeinsamer_zorn'],
      v: { v: [5] },
      atRank1: {
        triggers: [
          trig(
            'pav_zuendfunke',
            'onSynergy',
            [
              { op: 'cooldown', ability: 'pa_vergeltungsschlag', pct: 1 },
              { op: 'ultCharge', amount: 5, target: 'self' },
            ],
            { icd: 4 },
          ),
        ],
      },
    },
  ),
  node(
    'pav_heiliger_sturm',
    'Heiliger Sturm',
    'ultimate',
    1,
    [4, 5],
    'tornado:holy',
    'Schaltet die ultimative Fähigkeit Heiliger Sturm frei: ein beweglicher Wirbel aus Licht und Stahl, der Gegner heranzieht und mit einem Lichtblitz endet.',
    {
      requires: ['pav_haltung_maertyrer', 'pav_haltung_richter'],
      requiresAny: true,
      requiredLevel: LEVEL_ULTIMATE,
      previewAbility: 'pa_heiliger_sturm',
      atRank1: { grantAbilities: ['pa_heiliger_sturm'] },
    },
  ),
  node(
    'pav_zorn_der_gerechten',
    'Zorn der Gerechten',
    'passive',
    2,
    [7, 5],
    'rage:holy',
    'Heiligschaden +{v} %. Wirst du unter 35 % LP getroffen, heilst du dich um {v2} % deiner maximalen LP und triffst Gegner im Umkreis von 4 m für {v3} % Waffenschaden (höchstens alle 20 s).',
    {
      requires: ['pav_raecher'],
      v: { v: rk(3, 2), v2: ck(8, 2), v3: ck(100, 2) },
      perRank: { stats: [add('dmg_holy', 0.03)] },
      atRank1: {
        triggers: [
          trig(
            'pav_zorn_der_gerechten',
            'onDamaged',
            [
              { op: 'heal', pctMaxHp: 0.08, target: 'self', vfx: 'heal_holy' },
              { op: 'damage', coeff: 1, dtype: 'holy', target: 'aoeSelf', radius: 4, tags: ['holy', 'aoe'], vfx: 'nova_holy' },
            ],
            { cond: { hpBelow: 0.35 }, icd: 20 },
          ),
        ],
      },
    },
  ),

  // ── Tier 6 ────────────────────────────────────────────────────────────────
  node('pav_sturmbrecher', 'Sturmbrecher', 'mod', 2, [4, 6], 'storm:holy', 'Heiliger Sturm: Dauer +{v} s, Abschlussschlag +{v2} % Schaden.', {
    requires: ['pav_heiliger_sturm'],
    previewAbility: 'pa_heiliger_sturm',
    v: { v: rk(0.5, 2), v2: rk(20, 2) },
    perRank: { abilityMods: [pmod('pa_heiliger_sturm', 'duration', 'add', 0.5), pmod('pa_heiliger_sturm', 'finalCoeff', 'inc', 0.2)] },
  }),

  // ── Tier 7 ────────────────────────────────────────────────────────────────
  node(
    'pav_fleischgewordener_zorn',
    'Fleischgewordener Zorn',
    'keystone',
    1,
    [3, 7],
    'rage:fire',
    'Du kannst keine Schilde mehr erhalten. Jeder Schild, den du erhalten würdest, wird stattdessen zu Zorn: 8 s lang +1 % Schaden je 1 % deiner maximalen LP an Schildwert (höchstens +40 %).',
    { requires: ['pav_heiliger_sturm'], requiredLevel: 30, atRank1: { flags: ['pa_shield_to_wrath'] } },
  ),
  node('pav_meister_der_vergeltung', 'Meister der Vergeltung', 'mastery', 5, [5, 7], 'sword:holy', 'Nahkampfschaden +{v} %, kritischer Schaden +{v2} %.', {
    requires: ['pav_sturmbrecher'],
    v: { v: rk(2, 5), v2: rk(3, 5) },
    perRank: { stats: [add('dmgMelee', 0.02), add('critDamage', 0.03)] },
  }),
];

export const PALADIN_VERGELTUNG_TREE: TalentTreeDef = tree(
  {
    id: 'pa_vergeltung',
    name: 'Vergeltung',
    desc: 'Gegenangriffe und heiliger Nahkampfschaden. Hammer des Zorns, Aura der Vergeltung und die ultimative Fähigkeit Heiliger Sturm.',
    kind: 'spec',
    specId: 'pa_vergeltung',
    color: '#ff9d5c',
  },
  SPEC_TIERS,
  nodes,
);
