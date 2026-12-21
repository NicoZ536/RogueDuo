/**
 * Schatten — specialisation tree `sc_assassine` (19 nodes, prefix `sca_`).
 * High single-target damage: ambush bursts, Todeszeichen (mark), Hinrichtung (execute), ultimate Todestanz.
 */
import type { TalentNode, TalentTreeDef } from '../../../types';
import { AMBUSH_TAG, LEVEL_KEYSTONE, LEVEL_SKILL_1, LEVEL_SKILL_2, LEVEL_ULTIMATE, add, ambushBuff, amod, more, trig } from './helpers';

const RP = [0, 2, 4, 7, 9, 12, 15, 18] as const;
const HUNT_STYLE = 'sca_jagdstil';
const MARK_STYLE = 'sca_zeichen';

const NODES: TalentNode[] = [
  // ── Tier 0 ────────────────────────────────────────────────────────────────
  {
    id: 'sca_grosswildjaeger',
    name: 'Großwildjäger',
    desc: 'Erhöht deinen Schaden gegen Elitegegner und Bosse um {v} %.',
    descValues: { v: [3, 6, 9] },
    icon: 'trophy:blood',
    kind: 'passive',
    maxRank: 3,
    pos: { x: 3, y: 0 },
    perRank: { stats: [add('dmgVsElite', 0.03), add('dmgVsBoss', 0.03)] },
  },
  {
    id: 'sca_lauern',
    name: 'Lauern',
    desc: 'Hinterhalte bleiben {v2} s länger bereit und verursachen zusätzlich {v} % mehr Schaden.',
    descValues: { v: [5, 10, 15], v2: [0.5, 1, 1.5] },
    icon: 'eye:shadow',
    kind: 'mechanic',
    maxRank: 3,
    pos: { x: 6, y: 0 },
    perRank: {
      abilityMods: [amod('sc_dash', 'ambushBonus', 'add', 0.05), amod('sc_dash', 'ambushWindow', 'add', 0.5)],
    },
    previewAbility: 'sc_dash',
  },

  // ── Tier 1 ────────────────────────────────────────────────────────────────
  {
    id: 'sca_todeszeichen',
    name: 'Todeszeichen',
    desc:
      'Schaltet die Fähigkeit Todeszeichen frei: Markiert ein Opfer, sammelt einen Teil deines Schadens und ' +
      'entlädt ihn am Ende auf einen Schlag.',
    icon: 'target:shadow',
    kind: 'active',
    maxRank: 1,
    pos: { x: 1, y: 1 },
    requiredPoints: RP[1],
    requiredLevel: LEVEL_SKILL_1,
    atRank1: { grantAbilities: ['sc_todeszeichen'] },
    previewAbility: 'sc_todeszeichen',
  },
  {
    id: 'sca_kehlenschnitt',
    name: 'Kehlenschnitt',
    desc: 'Hinterhalte lassen das Ziel bluten ({v} Stapel) und schwächen es {v2} s lang (25 % weniger Schaden).',
    descValues: { v: [2], v2: [4] },
    icon: 'slash:blood',
    kind: 'mechanic',
    maxRank: 1,
    pos: { x: 6, y: 1 },
    requires: ['sca_lauern'],
    requiredPoints: RP[1],
    atRank1: {
      triggers: [
        trig(
          'sca_kehlenschnitt',
          'onHit',
          [
            { op: 'status', status: 'bleed', stacks: 2, target: 'target' },
            { op: 'status', status: 'weaken', duration: 4, target: 'target' },
          ],
          { cond: { abilityTag: AMBUSH_TAG } },
        ),
      ],
    },
  },

  // ── Tier 2 ────────────────────────────────────────────────────────────────
  {
    id: 'sca_gezeichnet',
    name: 'Gezeichnet',
    desc: 'Todeszeichen speichert zusätzlich {v} % deines Schadens.',
    descValues: { v: [5, 10, 15] },
    icon: 'crosshair:shadow',
    kind: 'mod',
    maxRank: 3,
    pos: { x: 1, y: 2 },
    requires: ['sca_todeszeichen'],
    requiredPoints: RP[2],
    perRank: { abilityMods: [amod('sc_todeszeichen', 'storePct', 'add', 0.05)] },
    previewAbility: 'sc_todeszeichen',
  },
  {
    id: 'sca_hinrichtung',
    name: 'Hinrichtung',
    desc:
      'Schaltet die Fähigkeit Hinrichtung frei: ein vernichtender Stoß, der verwundete Gegner mit doppelter ' +
      'Wucht trifft und sich bei einer Tötung teilweise zurücksetzt.',
    icon: 'stab:blood',
    kind: 'active',
    maxRank: 1,
    pos: { x: 4, y: 2 },
    requiredPoints: RP[2],
    requiredLevel: LEVEL_SKILL_2,
    atRank1: { grantAbilities: ['sc_hinrichtung'] },
    previewAbility: 'sc_hinrichtung',
  },

  // ── Tier 3: hunting style (exclusive) ─────────────────────────────────────
  {
    id: 'sca_einzelgaenger',
    name: 'Einzelgänger',
    desc:
      'Jagdstil (nur einer wählbar). Ist dein Partner weiter als 10 m entfernt oder kämpfst du allein, ' +
      'verursachst du {v} % mehr Schaden und weichst {v2} % häufiger aus.',
    descValues: { v: [10], v2: [5] },
    icon: 'wolf:shadow',
    kind: 'branch',
    maxRank: 1,
    pos: { x: 5, y: 3 },
    requiredPoints: RP[3],
    exclusiveGroup: HUNT_STYLE,
    atRank1: {
      triggers: [
        trig(
          'sca_einzelgaenger',
          'onInterval',
          [
            {
              op: 'buff',
              id: 'sca_einzelgaenger',
              name: 'Einzelgänger',
              stats: [add('power', 0.1), add('dodge', 0.05)],
              duration: 1.5,
              maxStacks: 1,
              target: 'self',
              icon: 'wolf:shadow',
            },
          ],
          { interval: 1, cond: { partnerBeyond: 10 } },
        ),
      ],
    },
  },
  {
    id: 'sca_rudeljaeger',
    name: 'Rudeljäger',
    desc:
      'Jagdstil (nur einer wählbar). Ist dein Partner höchstens 8 m entfernt, erhaltet ihr beide {v} % kritische ' +
      'Trefferchance.',
    descValues: { v: [6] },
    icon: 'duo:blood',
    kind: 'branch',
    maxRank: 1,
    pos: { x: 6, y: 3 },
    requiredPoints: RP[3],
    exclusiveGroup: HUNT_STYLE,
    atRank1: {
      triggers: [
        trig(
          'sca_rudeljaeger',
          'onInterval',
          [
            {
              op: 'buff',
              id: 'sca_rudeljaeger',
              name: 'Rudeljäger',
              stats: [add('critChance', 0.06)],
              duration: 1.5,
              maxStacks: 1,
              target: 'allies',
              icon: 'duo:blood',
            },
          ],
          { interval: 1, cond: { partnerWithin: 8 } },
        ),
      ],
    },
  },
  {
    id: 'sca_kopfgeldjaeger',
    name: 'Kopfgeldjäger',
    desc:
      'Jagdstil (nur einer wählbar). Du verursachst {v} % mehr Schaden gegen Elitegegner. Tötest du einen ' +
      'Elitegegner, wird dein Fokus aufgefüllt und du erhältst {v2} % Ultimate-Ladung.',
    descValues: { v: [8], v2: [15] },
    icon: 'coins:gold',
    kind: 'branch',
    maxRank: 1,
    pos: { x: 7, y: 3 },
    requiredPoints: RP[3],
    exclusiveGroup: HUNT_STYLE,
    atRank1: {
      stats: [add('dmgVsElite', 0.08)],
      triggers: [
        trig('sca_kopfgeldjaeger', 'onEliteKill', [
          { op: 'resource', pct: 1, target: 'self' },
          { op: 'ultCharge', amount: 15, target: 'self' },
        ]),
      ],
    },
  },

  // ── Tier 4 ────────────────────────────────────────────────────────────────
  {
    id: 'sca_gnadenlos',
    name: 'Gnadenlos',
    desc: 'Die Lebensschwelle, unter der Hinrichtung mehr Schaden verursacht, steigt um {v} Prozentpunkte.',
    descValues: { v: [4, 8, 12] },
    icon: 'skull:blood',
    kind: 'mod',
    maxRank: 3,
    pos: { x: 4, y: 4 },
    requires: ['sca_hinrichtung'],
    requiredPoints: RP[4],
    perRank: { abilityMods: [amod('sc_hinrichtung', 'executeThreshold', 'add', 0.04)] },
    previewAbility: 'sc_hinrichtung',
  },
  {
    id: 'sca_blutspur',
    name: 'Blutspur',
    desc: 'Tötungen bereiten sofort einen neuen Hinterhalt vor (höchstens alle {v} s).',
    descValues: { v: [4] },
    icon: 'footsteps:blood',
    kind: 'mechanic',
    maxRank: 1,
    pos: { x: 7, y: 4 },
    requiredPoints: RP[4],
    atRank1: { triggers: [trig('sca_blutspur', 'onKill', [ambushBuff()], { icd: 4 })] },
  },

  // ── Tier 5: mark style (exclusive) + Schattenschritt upgrade ──────────────
  {
    id: 'sca_zeichen_der_beute',
    name: 'Zeichen der Beute',
    desc:
      'Zeichen (nur eines wählbar). Todeszeichen speichert zusätzlich {v} % des Schadens, den dein Partner dem ' +
      'Ziel zufügt.',
    descValues: { v: [15] },
    icon: 'handshake:shadow',
    kind: 'branch',
    maxRank: 1,
    pos: { x: 0, y: 5 },
    requires: ['sca_gezeichnet'],
    requiredPoints: RP[5],
    exclusiveGroup: MARK_STYLE,
    atRank1: { abilityMods: [amod('sc_todeszeichen', 'partnerStorePct', 'add', 0.15)] },
    previewAbility: 'sc_todeszeichen',
  },
  {
    id: 'sca_zeichen_des_todes',
    name: 'Zeichen des Todes',
    desc:
      'Zeichen (nur eines wählbar). Liegt das Leben eines Ziels mit deinem Todeszeichen nach deinem Treffer unter {v} %, ' +
      'stirbt es sofort. Wirkt nicht auf Bosse und Siegelwächter.',
    descValues: { v: [12] },
    icon: 'skull:shadow',
    kind: 'branch',
    maxRank: 1,
    pos: { x: 2, y: 5 },
    requires: ['sca_gezeichnet'],
    requiredPoints: RP[5],
    exclusiveGroup: MARK_STYLE,
    atRank1: { abilityMods: [amod('sc_todeszeichen', 'executeBelow', 'add', 0.12)] },
    previewAbility: 'sc_todeszeichen',
  },
  {
    id: 'sca_meuchelmord',
    name: 'Meuchelmord',
    desc: 'Schattenschritt verursacht {v} % mehr Schaden.',
    descValues: { v: [10, 20, 30] },
    icon: 'teleport:blood',
    kind: 'mod',
    maxRank: 3,
    pos: { x: 4, y: 5 },
    requiredPoints: RP[5],
    perRank: { abilityMods: [amod('sc_schattenschritt', 'coeff', 'inc', 0.1)] },
    previewAbility: 'sc_schattenschritt',
  },

  // ── Tier 6 ────────────────────────────────────────────────────────────────
  {
    id: 'sca_seelenernte',
    name: 'Seelenernte',
    desc:
      'Nach einem Seelenakt ist Todeszeichen sofort bereit, ein Hinterhalt wird vorbereitet und du erhältst ' +
      '{v} % Ultimate-Ladung.',
    descValues: { v: [10] },
    icon: 'soul:soul',
    kind: 'coop',
    maxRank: 1,
    pos: { x: 1, y: 6 },
    requiredPoints: RP[6],
    atRank1: {
      triggers: [
        trig('sca_seelenernte', 'onSoulAct', [
          { op: 'cooldown', ability: 'sc_todeszeichen', pct: 1 },
          ambushBuff(),
          { op: 'ultCharge', amount: 10, target: 'self' },
        ]),
      ],
    },
  },
  {
    id: 'sca_todestanz',
    name: 'Todestanz',
    desc:
      'Schaltet das Ultimate Todestanz frei: Du wirst zum Schatten und zerschneidest unverwundbar alles in ' +
      'deiner Nähe.',
    icon: 'spiral:shadow',
    kind: 'ultimate',
    maxRank: 1,
    pos: { x: 4, y: 6 },
    requiredPoints: RP[6],
    requiredLevel: LEVEL_ULTIMATE,
    atRank1: { grantAbilities: ['sc_todestanz'] },
    previewAbility: 'sc_todestanz',
  },
  {
    id: 'sca_blutsbrueder',
    name: 'Blutsbrüder',
    desc:
      'Tötest du einen Gegner, während dein Partner höchstens 8 m entfernt ist, erhaltet ihr beide {v} s lang ' +
      'Macht (höchstens alle {v2} s).',
    descValues: { v: [4], v2: [6] },
    icon: 'power:blood',
    kind: 'coop',
    maxRank: 1,
    pos: { x: 7, y: 6 },
    requiredPoints: RP[6],
    atRank1: {
      triggers: [
        trig('sca_blutsbrueder', 'onKill', [{ op: 'status', status: 'might', duration: 4, target: 'allies' }], {
          cond: { partnerWithin: 8 },
          icd: 6,
        }),
      ],
    },
  },

  // ── Tier 7: mastery + keystone ────────────────────────────────────────────
  {
    id: 'sca_meisterassassine',
    name: 'Meisterassassine',
    desc:
      'Erhöht deinen Schaden gegen Ziele mit mindestens einer Beeinträchtigung um {v} %. Auf Rang 5: Hinterhalte ' +
      'machen das Ziel {v2} s lang verwundbar.',
    descValues: { v: [2, 4, 6, 8, 10], v2: [3, 3, 3, 3, 3] },
    icon: 'crown:blood',
    kind: 'mastery',
    maxRank: 5,
    pos: { x: 3, y: 7 },
    requiredPoints: RP[7],
    perRank: { stats: [add('dmgVsStatus', 0.02)] },
    atMax: {
      triggers: [
        trig(
          'sca_meisterassassine',
          'onHit',
          [{ op: 'status', status: 'vulnerable', duration: 3, target: 'target' }],
          { cond: { abilityTag: AMBUSH_TAG } },
        ),
      ],
    },
  },
  {
    id: 'sca_klinge_der_geduld',
    name: 'Klinge der Geduld',
    desc:
      'Hinterhalte verursachen {v} % mehr Schaden, und jeder Hinterhalt verkürzt die Abklingzeiten deiner ' +
      'Fähigkeiten um {v3} s. Dafür verursachen deine Grundangriffe {v2} % weniger Schaden.',
    descValues: { v: [45], v2: [25], v3: [1] },
    icon: 'katana:blood',
    kind: 'keystone',
    maxRank: 1,
    pos: { x: 5, y: 7 },
    requiredPoints: RP[7],
    requiredLevel: LEVEL_KEYSTONE,
    atRank1: {
      stats: [more('dmgBasic', -0.25)],
      abilityMods: [amod('sc_dash', 'ambushBonus', 'add', 0.45)],
      triggers: [
        trig('sca_klinge_der_geduld', 'onHit', [{ op: 'cooldown', seconds: 1 }], {
          cond: { abilityTag: AMBUSH_TAG },
          icd: 0.5,
        }),
      ],
    },
    previewAbility: 'sc_dash',
  },
];

export const SCHATTEN_ASSASSINE_TREE: TalentTreeDef = {
  id: 'sc_assassine',
  name: 'Assassine',
  desc: 'Ein Ziel, ein Moment, ein Schnitt: Hinterhalte, Todeszeichen und Hinrichtungen für maximalen Einzelzielschaden.',
  kind: 'spec',
  classId: 'schatten',
  specId: 'sc_assassine',
  pool: 'class',
  nodes: NODES,
  color: '#c8384a',
};
