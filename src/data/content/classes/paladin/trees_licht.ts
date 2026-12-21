/**
 * 'pa_licht' — specialisation tree Licht (node prefix `pal_`, 20 nodes, 34 ranks).
 * Healing, light damage and holy attacks. Skills: Weihe, Lichtsegen. Ultimate: Erlösung.
 * Exclusive choices: Weihe form (Sonnenfeuer / Zuflucht) and path (Gnade / Lichtzorn).
 */
import type { TalentNode, TalentTreeDef } from '../../../types';
import { LEVEL_SKILL_1, LEVEL_SKILL_2, LEVEL_ULTIMATE, SPEC_TIERS, add, aflag, ck, node, pmod, rk, tree, trig } from './helpers';

const nodes: TalentNode[] = [
  // ── Tier 0 ────────────────────────────────────────────────────────────────
  node('pal_lichtbringer', 'Lichtbringer', 'passive', 3, [4, 0], 'sun:holy', 'Erhöht deine verursachte Heilung um {v} % und deinen Heiligschaden um {v2} %.', {
    v: { v: rk(4, 3), v2: rk(3, 3) },
    perRank: { stats: [add('healPower', 0.04), add('dmg_holy', 0.03)] },
  }),

  // ── Tier 1 ────────────────────────────────────────────────────────────────
  node(
    'pal_weihe',
    'Weihe',
    'active',
    1,
    [2, 1],
    'sun:holy',
    'Schaltet die Fähigkeit Weihe frei: ein Heilkreis unter dir, der Verbündete heilt und Gegnern Heiligschaden zufügt.',
    { requires: ['pal_lichtbringer'], requiredLevel: LEVEL_SKILL_1, previewAbility: 'pa_weihe', atRank1: { grantAbilities: ['pa_weihe'] } },
  ),
  node(
    'pal_strahlende_schlaege',
    'Strahlende Schläge',
    'passive',
    3,
    [6, 1],
    'slash:holy',
    'Grundangriffe verursachen {v} % mehr Schaden. Jeder 3. Grundangriffstreffer heilt den am schwersten verwundeten Verbündeten um {v2} % seiner maximalen LP.',
    {
      requires: ['pal_lichtbringer'],
      v: { v: rk(3, 3), v2: ck(1.5, 3) },
      perRank: { stats: [add('dmgBasic', 0.03)] },
      atRank1: {
        triggers: [trig('pal_strahlende_schlaege', 'onBasicHit', [{ op: 'heal', pctMaxHp: 0.015, target: 'lowestAlly', vfx: 'heal_holy_small' }], { cond: { everyNth: 3 } })],
      },
    },
  ),

  // ── Tier 2 ────────────────────────────────────────────────────────────────
  node('pal_weite_weihe', 'Weite Weihe', 'mod', 3, [1, 2], 'aura:holy', 'Weihe: Radius +{v} m, Dauer +{v2} s.', {
    requires: ['pal_weihe'],
    previewAbility: 'pa_weihe',
    v: { v: rk(0.4, 3), v2: rk(1, 3) },
    perRank: { abilityMods: [pmod('pa_weihe', 'radius', 'add', 0.4), pmod('pa_weihe', 'duration', 'add', 1)] },
  }),
  node(
    'pal_lichtsegen',
    'Lichtsegen',
    'active',
    1,
    [4, 2],
    'heal:holy',
    'Schaltet die Fähigkeit Lichtsegen frei: heilt den am schwersten verwundeten Verbündeten aus der Ferne und löst an ihm eine Lichtexplosion aus.',
    { requires: ['pal_lichtbringer'], requiredLevel: LEVEL_SKILL_2, previewAbility: 'pa_lichtsegen', atRank1: { grantAbilities: ['pa_lichtsegen'] } },
  ),
  node(
    'pal_sengendes_licht',
    'Sengendes Licht',
    'passive',
    2,
    [7, 2],
    'flame:holy',
    'Heiligschaden +{v} %. Treffer mit heiligen Fähigkeiten machen das Ziel mit 30 % Chance {v2} s lang verwundbar (höchstens alle 2 s).',
    {
      requires: ['pal_strahlende_schlaege'],
      v: { v: rk(3, 2), v2: ck(3, 2) },
      perRank: { stats: [add('dmg_holy', 0.03)] },
      atRank1: {
        triggers: [
          trig('pal_sengendes_licht', 'onSkillHit', [{ op: 'status', status: 'vulnerable', duration: 3, target: 'target' }], {
            cond: { dtype: 'holy' },
            chance: 0.3,
            icd: 2,
          }),
        ],
      },
    },
  ),

  // ── Tier 3 ────────────────────────────────────────────────────────────────
  node(
    'pal_weihe_sonnenfeuer',
    'Sonnenfeuer',
    'branch',
    1,
    [0, 3],
    'ember:holy',
    'Weihe verursacht {v} % mehr Schaden und blendet Gegner je Schadensimpuls mit {v2} % Chance, heilt aber {v3} % schwächer. Schließt Zuflucht aus.',
    {
      requires: ['pal_weite_weihe'],
      exclusiveGroup: 'pal_weihe_form',
      previewAbility: 'pa_weihe',
      v: { v: [100], v2: [15], v3: [50] },
      atRank1: {
        abilityMods: [aflag('pa_weihe', 'sonnenfeuer'), pmod('pa_weihe', 'coeff', 'inc', 1), pmod('pa_weihe', 'blindChance', 'add', 0.15), pmod('pa_weihe', 'healPct', 'inc', -0.5)],
      },
    },
  ),
  node(
    'pal_weihe_zuflucht',
    'Zuflucht',
    'branch',
    1,
    [2, 3],
    'barrier:holy',
    'Verbündete in der Weihe erleiden {v} % weniger Schaden und werden jede zweite Sekunde von einem negativen Effekt befreit. Der Schaden der Weihe sinkt um {v2} %. Schließt Sonnenfeuer aus.',
    {
      requires: ['pal_weite_weihe'],
      exclusiveGroup: 'pal_weihe_form',
      previewAbility: 'pa_weihe',
      v: { v: [15], v2: [50] },
      atRank1: { abilityMods: [aflag('pa_weihe', 'zuflucht'), pmod('pa_weihe', 'allyDr', 'add', 0.15), pmod('pa_weihe', 'coeff', 'inc', -0.5)] },
    },
  ),
  node('pal_segensfluss', 'Segensfluss', 'mod', 2, [4, 3], 'wave:holy', 'Lichtsegen: Abklingzeit −{v} %, Radius der Lichtexplosion +{v2} m.', {
    requires: ['pal_lichtsegen'],
    previewAbility: 'pa_lichtsegen',
    v: { v: rk(8, 2), v2: rk(0.5, 2) },
    perRank: { abilityMods: [pmod('pa_lichtsegen', 'cooldown', 'inc', -0.08), pmod('pa_lichtsegen', 'burstRadius', 'add', 0.5)] },
  }),
  node(
    'pal_heilende_lanze',
    'Heilende Lanze',
    'mod',
    2,
    [7, 3],
    'light_ray:holy',
    'Lichtlanze heilt durchflogene Verbündete um weitere {v} % ihrer maximalen LP und segnet sie {v2} s lang.',
    {
      requires: ['pal_sengendes_licht'],
      previewAbility: 'pa_lichtlanze',
      v: { v: rk(2, 2), v2: ck(4, 2) },
      perRank: { abilityMods: [pmod('pa_lichtlanze', 'allyHealPct', 'add', 0.02)] },
      atRank1: { abilityMods: [aflag('pa_lichtlanze', 'segnend'), pmod('pa_lichtlanze', 'blessDuration', 'add', 4)] },
    },
  ),

  // ── Tier 4 ────────────────────────────────────────────────────────────────
  node(
    'pal_goettliche_resonanz',
    'Göttliche Resonanz',
    'synergy',
    1,
    [1, 4],
    'link:holy',
    'Löst du mit deinem Partner eine Synergie aus, entsteht am Ziel {v} s lang Geweihter Boden und du erhältst {v2} Glaube (höchstens alle 4 s).',
    {
      requires: ['pal_weihe_sonnenfeuer', 'pal_weihe_zuflucht'],
      requiresAny: true,
      v: { v: [4], v2: [10] },
      atRank1: {
        triggers: [
          trig(
            'pal_goettliche_resonanz',
            'onSynergy',
            [
              { op: 'zone', zone: 'pa_geweihter_boden', at: 'target', duration: 4 },
              { op: 'resource', amount: 10, target: 'self' },
            ],
            { icd: 4 },
          ),
        ],
      },
    },
  ),
  node(
    'pal_pfad_der_gnade',
    'Pfad der Gnade',
    'branch',
    1,
    [3, 4],
    'heart:holy',
    'Deine Heilung ist {v} % stärker. Überheilung durch deine Fähigkeiten wird zu einem Schild (bis zu 10 % der maximalen LP des Ziels, 6 s). Schließt den Pfad des Lichtzorns aus.',
    {
      requires: ['pal_segensfluss'],
      exclusiveGroup: 'pal_pfad',
      v: { v: [15] },
      atRank1: { stats: [add('healPower', 0.15)], flags: ['pa_overheal_shield'] },
    },
  ),
  node(
    'pal_pfad_des_lichtzorns',
    'Pfad des Lichtzorns',
    'branch',
    1,
    [5, 4],
    'explosion:holy',
    'Heilst du mit einer Fähigkeit, versengst du Gegner im Umkreis von 3 m um das geheilte Ziel für {v} % Waffenschaden als Heiligschaden (höchstens alle 0,5 s). Schließt den Pfad der Gnade aus.',
    {
      requires: ['pal_segensfluss'],
      exclusiveGroup: 'pal_pfad',
      v: { v: [45] },
      atRank1: {
        triggers: [
          trig('pal_pfad_des_lichtzorns', 'onHeal', [{ op: 'damage', coeff: 0.45, dtype: 'holy', target: 'aoeTarget', radius: 3, tags: ['holy', 'aoe'], vfx: 'burst_holy_small' }], {
            icd: 0.5,
          }),
        ],
      },
    },
  ),
  node(
    'pal_zwillingslicht',
    'Zwillingslicht',
    'coop',
    1,
    [7, 4],
    'duo:holy',
    'Solange dein Partner höchstens 7 m entfernt ist, erhaltet ihr beide {v} % mehr Heilung und verursacht {v2} % mehr Heiligschaden.',
    {
      requires: ['pal_heilende_lanze'],
      v: { v: [10], v2: [6] },
      atRank1: {
        triggers: [
          trig(
            'pal_zwillingslicht',
            'onInterval',
            [{ op: 'buff', id: 'pal_zwillingslicht', name: 'Zwillingslicht', stats: [add('healTaken', 0.1), add('dmg_holy', 0.06)], duration: 1.5, target: 'allies', icon: 'duo:holy' }],
            { interval: 1, cond: { partnerWithin: 7 } },
          ),
        ],
      },
    },
  ),

  // ── Tier 5 ────────────────────────────────────────────────────────────────
  node(
    'pal_nachgluehen',
    'Nachglühen',
    'passive',
    2,
    [1, 5],
    'regen:holy',
    'Heilung +{v} %. Heilungen durch deine Fähigkeiten gewähren dem Ziel {v2} s lang Regeneration (höchstens alle 3 s).',
    {
      requires: ['pal_goettliche_resonanz'],
      v: { v: rk(4, 2), v2: ck(4, 2) },
      perRank: { stats: [add('healPower', 0.04)] },
      atRank1: { triggers: [trig('pal_nachgluehen', 'onHeal', [{ op: 'status', status: 'regen', duration: 4, target: 'target' }], { icd: 3 })] },
    },
  ),
  node(
    'pal_erloesung',
    'Erlösung',
    'ultimate',
    1,
    [4, 5],
    'halo:holy',
    'Schaltet die ultimative Fähigkeit Erlösung frei: eine Säule aus Licht, die Verbündete heilt, einen kampfunfähigen Partner ohne Seelenfunken wiederbelebt und Gegner versengt.',
    {
      requires: ['pal_pfad_der_gnade', 'pal_pfad_des_lichtzorns'],
      requiresAny: true,
      requiredLevel: LEVEL_ULTIMATE,
      previewAbility: 'pa_erloesung',
      atRank1: { grantAbilities: ['pa_erloesung'] },
    },
  ),
  node(
    'pal_letzte_oelung',
    'Letzte Ölung',
    'coop',
    1,
    [7, 5],
    'revive:holy',
    'Solange dein Partner kampfunfähig ist, belebst du {v} % schneller wieder. Nach einer Wiederbelebung erhalten beide Spieler einen Schild in Höhe von {v2} % ihrer maximalen LP (6 s).',
    {
      requires: ['pal_zwillingslicht'],
      v: { v: [50], v2: [20] },
      atRank1: {
        triggers: [
          trig(
            'pal_letzte_oelung_haste',
            'onInterval',
            [{ op: 'buff', id: 'pal_letzte_oelung', name: 'Letzte Ölung', stats: [add('reviveSpeed', 0.5)], duration: 1.5, target: 'self', icon: 'revive:holy' }],
            { interval: 1, cond: { partnerDowned: true } },
          ),
          trig('pal_letzte_oelung_shield', 'onRevive', [{ op: 'shield', pctMaxHp: 0.2, duration: 6, target: 'allies' }]),
        ],
      },
    },
  ),

  // ── Tier 6 ────────────────────────────────────────────────────────────────
  node('pal_gnadenflut', 'Gnadenflut', 'mod', 2, [4, 6], 'wave:holy', 'Erlösung: Heilung +{v} Prozentpunkte, Schaden +{v2} %.', {
    requires: ['pal_erloesung'],
    previewAbility: 'pa_erloesung',
    v: { v: rk(10, 2), v2: rk(15, 2) },
    perRank: { abilityMods: [pmod('pa_erloesung', 'healPct', 'add', 0.1), pmod('pa_erloesung', 'coeff', 'inc', 0.15)] },
  }),

  // ── Tier 7 ────────────────────────────────────────────────────────────────
  node(
    'pal_sonnenkern',
    'Sonnenkern',
    'keystone',
    1,
    [3, 7],
    'eclipse:holy',
    'Deine heiligen Fähigkeiten kosten keinen Glauben mehr, sondern jeweils 6 % deiner maximalen LP (sie können dich nicht töten). Dafür sind dein Heiligschaden und deine Heilung um {v} % erhöht.',
    {
      requires: ['pal_erloesung'],
      requiredLevel: 30,
      v: { v: [20] },
      atRank1: { flags: ['pa_sonnenkern'], stats: [add('dmg_holy', 0.2), add('healPower', 0.2)] },
    },
  ),
  node('pal_meister_des_lichts', 'Meister des Lichts', 'mastery', 5, [5, 7], 'star:holy', 'Heilung +{v} %, Heiligschaden +{v2} %.', {
    requires: ['pal_gnadenflut'],
    v: { v: rk(2, 5), v2: rk(2, 5) },
    perRank: { stats: [add('healPower', 0.02), add('dmg_holy', 0.02)] },
  }),
];

export const PALADIN_LICHT_TREE: TalentTreeDef = tree(
  {
    id: 'pa_licht',
    name: 'Licht',
    desc: 'Heilung, Lichtschaden und heilige Angriffe. Weihe, Lichtsegen und die ultimative Fähigkeit Erlösung.',
    kind: 'spec',
    specId: 'pa_licht',
    color: '#ffe9a8',
  },
  SPEC_TIERS,
  nodes,
);
