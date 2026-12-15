/** Nekromant — passive class boni tree 'nekromant_passives' (12 nodes): three columns, four tiers. */
import type { TalentTreeDef } from '../../../types';
import { add, inc, ranks, treeBuilder, trig } from './helpers';

const n = treeBuilder([0, 3, 7, 12]);

export const NE_TREE_PASSIVES: TalentTreeDef = {
  id: 'nekromant_passives',
  name: 'Gaben der Schwelle',
  desc: 'Dauerhafte Stärkungen des Totenwächters – Zähigkeit, dunkle Macht und kleine Vorteile, die sich über eine ganze Expedition summieren.',
  kind: 'passives',
  classId: 'nekromant',
  pool: 'class',
  color: '#59c9b0',
  nodes: [
    // ── Tier 0 ────────────────────────────────────────────────────────────────
    n('nep_zaehigkeit', 'Zähigkeit der Toten', 'passive', 5, 1, 0, 'heart:bone', '+{v} % maximale LP.', {
      dv: { v: ranks(5, 3) },
      perRank: { stats: [inc('maxHp', 0.03)] },
    }),
    n('nep_dunkle_macht', 'Dunkle Macht', 'passive', 5, 4, 0, 'power:shadow', '+{v} % Schaden.', {
      dv: { v: ranks(5, 1.5) },
      perRank: { stats: [add('power', 0.015)] },
    }),
    n('nep_seelenfokus', 'Seelenfokus', 'passive', 5, 7, 0, 'focus:soul', '+{v} % Abklingzeitverringerung.', {
      dv: { v: ranks(5, 1.2) },
      perRank: { stats: [add('cdr', 0.012)] },
    }),

    // ── Tier 1 ────────────────────────────────────────────────────────────────
    n('nep_knochenhaut', 'Knochenhaut', 'passive', 3, 1, 1, 'armor:bone', '+{v} Rüstung und +{v2} % auf alle Resistenzen.', {
      dv: { v: ranks(3, 12), v2: ranks(3, 2) },
      requires: ['nep_zaehigkeit'],
      perRank: { stats: [add('armor', 12), add('resAll', 0.02)] },
    }),
    n(
      'nep_todesnaehe',
      'Todesnähe',
      'mechanic',
      1,
      4,
      1,
      'heart_broken:blood',
      'Fällst du unter 30 % LP, erhältst du {v2} s lang {v} % Lebensraub (einmal alle 30 s).',
      {
        dv: { v: [10], v2: [6] },
        requires: ['nep_dunkle_macht'],
        atRank1: {
          triggers: [
            trig(
              'nep_todesnaehe',
              'onLowHp',
              [{ op: 'buff', id: 'nep_todesnaehe', name: 'Todesnähe', stats: [add('lifesteal', 0.1)], duration: 6, target: 'self', icon: 'heart_broken:blood' }],
              { cond: { hpBelow: 0.3 }, icd: 30 },
            ),
          ],
        },
      },
    ),
    n('nep_grabesstille', 'Grabesstille', 'passive', 3, 7, 1, 'footsteps:shadow', 'Grabeswandel lädt {v} % schneller auf, und du bewegst dich {v2} % schneller.', {
      dv: { v: ranks(3, 5), v2: ranks(3, 1.5) },
      requires: ['nep_seelenfokus'],
      perRank: { stats: [add('dashCdr', 0.05), add('moveSpeed', 0.015)] },
    }),

    // ── Tier 2 ────────────────────────────────────────────────────────────────
    n(
      'nep_seelenwaechter',
      'Seelenwächter',
      'coop',
      1,
      1,
      2,
      'revive:soul',
      'Nach jeder Wiederbelebung – ob du rettest oder gerettet wirst – erhaltet ihr beide {v2} s lang einen Schild in Höhe von {v} % der maximalen LP.',
      {
        dv: { v: [15], v2: [5] },
        requires: ['nep_knochenhaut'],
        atRank1: { triggers: [trig('nep_seelenwaechter', 'onRevive', [{ op: 'shield', pctMaxHp: 0.15, duration: 5, target: 'allies' }])] },
      },
    ),
    n(
      'nep_ernteglueck',
      'Ernteglück',
      'mechanic',
      1,
      4,
      2,
      'orb:soul',
      'Sammelst du eine Lebens- oder Seelenkugel ein, erhältst du {v} Seelenkraft und bewegst dich 4 s lang {v2} % schneller.',
      {
        dv: { v: [10], v2: [12] },
        requires: ['nep_todesnaehe'],
        atRank1: {
          triggers: [
            trig('nep_ernteglueck', 'onPickup', [
              { op: 'resource', amount: 10, target: 'self' },
              { op: 'buff', id: 'nep_ernteglueck', name: 'Ernteglück', stats: [add('moveSpeed', 0.12)], duration: 4, target: 'self', icon: 'speed:soul' },
            ]),
          ],
        },
      },
    ),
    n('nep_peiniger', 'Peiniger', 'passive', 3, 7, 2, 'eye:shadow', '+{v} % Schaden gegen Ziele mit mindestens einer Schwächung.', {
      dv: { v: ranks(3, 3) },
      requires: ['nep_grabesstille'],
      perRank: { stats: [add('dmgVsStatus', 0.03)] },
    }),

    // ── Tier 3 ────────────────────────────────────────────────────────────────
    n(
      'nep_totenruhe',
      'Totenruhe',
      'mechanic',
      1,
      1,
      3,
      'campfire:soul',
      'Ist ein Raum geklärt, werdet ihr beide um {v} % der maximalen LP geheilt und du erhältst {v2} % deiner Seelenkraft.',
      {
        dv: { v: [6], v2: [25] },
        requires: ['nep_seelenwaechter'],
        atRank1: {
          triggers: [
            trig('nep_totenruhe', 'onRoomClear', [
              { op: 'heal', pctMaxHp: 0.06, target: 'allies', vfx: 'heal_soul' },
              { op: 'resource', pct: 0.25, target: 'self' },
            ]),
          ],
        },
      },
    ),
    n('nep_letzter_atem', 'Letzter Atem', 'passive', 3, 4, 3, 'eclipse:shadow', 'Deine ultimative Fähigkeit lädt {v} % schneller auf.', {
      dv: { v: ranks(3, 4) },
      requires: ['nep_ernteglueck'],
      perRank: { stats: [add('ultCharge', 0.04)] },
    }),
    n(
      'nep_seelenwanderer',
      'Seelenwanderer',
      'mechanic',
      1,
      7,
      3,
      'teleport:soul',
      'Nach Grabeswandel bewegst du dich 2,5 s lang {v} % schneller und wirkst Fähigkeiten {v2} % schneller.',
      {
        dv: { v: [15], v2: [20] },
        requires: ['nep_peiniger'],
        atRank1: {
          triggers: [
            trig('nep_seelenwanderer', 'onDash', [
              { op: 'buff', id: 'nep_seelenwanderer', name: 'Seelenwanderer', stats: [add('moveSpeed', 0.15), add('castSpeed', 0.2)], duration: 2.5, target: 'self', icon: 'teleport:soul' },
            ]),
          ],
        },
      },
    ),
  ],
};
