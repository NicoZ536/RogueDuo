/**
 * Druidin — passive class boni tree ('druidin_passives', node prefix drp_).
 * Tier y needs 3·y points in the tree.
 */
import type { TalentNode, TalentTreeDef } from '../../../types';
import { add, inc, ranks } from './helpers';

const nodes: TalentNode[] = [
  // ── Tier 0 ────────────────────────────────────────────────────────────────
  {
    id: 'drp_lebenskraft',
    name: 'Lebenskraft',
    desc: 'Erhöht deine maximalen LP um {v} %.',
    descValues: { v: ranks(5, 2) },
    icon: 'heart:nature',
    kind: 'passive',
    maxRank: 5,
    pos: { x: 1, y: 0 },
    perRank: { stats: [inc('maxHp', 0.02)] },
  },
  {
    id: 'drp_essenzfluss',
    name: 'Essenzfluss',
    desc: 'Du regenerierst {v} Essenz pro Sekunde zusätzlich. Maximale Essenz +{v2}.',
    descValues: { v: ranks(5, 0.3), v2: ranks(5, 3) },
    icon: 'essence:nature',
    kind: 'passive',
    maxRank: 5,
    pos: { x: 4, y: 0 },
    perRank: { stats: [add('resourceRegen', 0.3), add('resourceMax', 3)] },
  },
  {
    id: 'drp_scharfe_sinne',
    name: 'Scharfe Sinne',
    desc: 'Erhöht deine kritische Trefferchance um {v} % und deinen kritischen Schaden um {v2} %.',
    descValues: { v: ranks(5, 1), v2: ranks(5, 2) },
    icon: 'eye:nature',
    kind: 'passive',
    maxRank: 5,
    pos: { x: 7, y: 0 },
    perRank: { stats: [add('critChance', 0.01), add('critDamage', 0.02)] },
  },

  // ── Tier 1 ────────────────────────────────────────────────────────────────
  {
    id: 'drp_dickes_fell',
    name: 'Dickes Fell',
    desc: 'Erhöht alle Resistenzen um {v} % und deine Rüstung um {v2} %.',
    descValues: { v: ranks(3, 2), v2: ranks(3, 3) },
    icon: 'leather:nature',
    kind: 'passive',
    maxRank: 3,
    pos: { x: 1, y: 1 },
    requires: ['drp_lebenskraft'],
    requiredPoints: 3,
    perRank: { stats: [add('resAll', 0.02), inc('armor', 0.03)] },
  },
  {
    id: 'drp_wachsamer_geist',
    name: 'Wachsamer Geist',
    desc: 'Verringert deine Abklingzeiten um {v} %.',
    descValues: { v: ranks(3, 2) },
    icon: 'hourglass:nature',
    kind: 'passive',
    maxRank: 3,
    pos: { x: 4, y: 1 },
    requires: ['drp_essenzfluss'],
    requiredPoints: 3,
    perRank: { stats: [add('cdr', 0.02)] },
  },
  {
    id: 'drp_flinke_pfoten',
    name: 'Flinke Pfoten',
    desc: 'Erhöht dein Bewegungstempo um {v} %.',
    descValues: { v: ranks(3, 2) },
    icon: 'speed:nature',
    kind: 'passive',
    maxRank: 3,
    pos: { x: 7, y: 1 },
    requires: ['drp_scharfe_sinne'],
    requiredPoints: 3,
    perRank: { stats: [add('moveSpeed', 0.02)] },
  },

  // ── Tier 2 ────────────────────────────────────────────────────────────────
  {
    id: 'drp_saat_des_lebens',
    name: 'Saat des Lebens',
    desc: 'Tötest du einen Gegner, wird mit {v} % Wahrscheinlichkeit der am stärksten verletzte Verbündete um {v2} % seiner maximalen LP geheilt.',
    descValues: { v: [20], v2: [3] },
    icon: 'seed:holy',
    kind: 'mechanic',
    maxRank: 1,
    pos: { x: 1, y: 2 },
    requires: ['drp_dickes_fell'],
    requiredPoints: 6,
    atRank1: {
      triggers: [
        {
          id: 'drp_saat_des_lebens',
          on: 'onKill',
          chance: 0.2,
          effects: [{ op: 'heal', pctMaxHp: 0.03, target: 'lowestAlly', vfx: 'heal_nature_small' }],
        },
      ],
    },
  },
  {
    id: 'drp_langer_atem',
    name: 'Langer Atem',
    desc: 'Zu Beginn jedes Raums füllt sich {v} % deiner Essenz auf, und du bewegst dich {v2} s lang {v3} % schneller.',
    descValues: { v: [100], v2: [6], v3: [10] },
    icon: 'wind:nature',
    kind: 'mechanic',
    maxRank: 1,
    pos: { x: 4, y: 2 },
    requires: ['drp_wachsamer_geist'],
    requiredPoints: 6,
    atRank1: {
      triggers: [
        {
          id: 'drp_langer_atem',
          on: 'onRoomStart',
          effects: [
            { op: 'resource', pct: 1, target: 'self' },
            { op: 'buff', id: 'drp_langer_atem', name: 'Langer Atem', stats: [add('moveSpeed', 0.1)], duration: 6, target: 'self', icon: 'wind:nature' },
          ],
        },
      ],
    },
  },
  {
    id: 'drp_raubtierblick',
    name: 'Raubtierblick',
    desc: 'Kritische Treffer markieren das Ziel {v} s lang (höchstens einmal pro {v2} s).',
    descValues: { v: [4], v2: [4] },
    icon: 'crosshair:nature',
    kind: 'mechanic',
    maxRank: 1,
    pos: { x: 7, y: 2 },
    requires: ['drp_flinke_pfoten'],
    requiredPoints: 6,
    atRank1: {
      triggers: [
        { id: 'drp_raubtierblick', on: 'onCrit', icd: 4, effects: [{ op: 'status', status: 'mark', duration: 4, target: 'target' }] },
      ],
    },
  },

  // ── Tier 3 ────────────────────────────────────────────────────────────────
  {
    id: 'drp_zweite_bluete',
    name: 'Zweite Blüte',
    desc: 'Fällst du unter {v} % LP, wirst du sofort um {v2} % deiner maximalen LP geheilt und erhältst {v3} s Regeneration. Abklingzeit {v4} s.',
    descValues: { v: [30], v2: [20], v3: [5], v4: [90] },
    icon: 'flower:nature',
    kind: 'mechanic',
    maxRank: 1,
    pos: { x: 2, y: 3 },
    requiredPoints: 9,
    atRank1: {
      triggers: [
        {
          id: 'drp_zweite_bluete',
          on: 'onLowHp',
          cond: { hpBelow: 0.3 },
          icd: 90,
          effects: [
            { op: 'heal', pctMaxHp: 0.2, target: 'self', vfx: 'heal_nature_big' },
            { op: 'status', status: 'regen', duration: 5, target: 'self' },
          ],
        },
      ],
    },
  },
  {
    id: 'drp_seelenwurzeln',
    name: 'Seelenwurzeln',
    desc: 'Löst du oder dein Partner einen Seelenakt aus, werdet ihr beide um {v} % eurer maximalen LP geheilt und erhaltet {v2} % eurer Ressource zurück.',
    descValues: { v: [10], v2: [50] },
    icon: 'soul:nature',
    kind: 'coop',
    maxRank: 1,
    pos: { x: 6, y: 3 },
    requiredPoints: 9,
    atRank1: {
      triggers: [
        {
          id: 'drp_seelenwurzeln',
          on: 'onSoulAct',
          effects: [
            { op: 'heal', pctMaxHp: 0.1, target: 'allies', vfx: 'heal_nature' },
            { op: 'resource', pct: 0.5, target: 'allies' },
          ],
        },
      ],
    },
  },

  // ── Tier 4 ────────────────────────────────────────────────────────────────
  {
    id: 'drp_urkraft',
    name: 'Urkraft',
    desc: 'Erhöht deine maximalen LP um {v} % und deinen Schaden um {v2} %.',
    descValues: { v: ranks(5, 1), v2: ranks(5, 1) },
    icon: 'power:nature',
    kind: 'mastery',
    maxRank: 5,
    pos: { x: 4, y: 4 },
    requiredPoints: 12,
    perRank: { stats: [inc('maxHp', 0.01), add('power', 0.01)] },
  },
];

export const DRUIDIN_PASSIVES_TREE: TalentTreeDef = {
  id: 'druidin_passives',
  name: 'Gaben des Waldes',
  desc: 'Passive Klassenboni der Druidin: Leben, Essenz, Sinne – und einige Gaben, die von selbst erwachen.',
  kind: 'passives',
  classId: 'druidin',
  pool: 'class',
  nodes,
  color: '#8fd94a',
};
