/**
 * Schatten — passive class boni tree `schatten_passives` (12 nodes, prefix `scp_`).
 * Mostly steady stat growth; the tier-1+ nodes add small conditional mechanics on top.
 */
import type { TalentNode, TalentTreeDef } from '../../../types';
import { add, inc, trig } from './helpers';

const RP = [0, 4, 9, 15] as const;

const NODES: TalentNode[] = [
  // ── Tier 0 ────────────────────────────────────────────────────────────────
  {
    id: 'scp_klingenhaertung',
    name: 'Klingenhärtung',
    desc: 'Erhöht deinen physischen Schaden um {v} %.',
    descValues: { v: [2, 4, 6, 8, 10] },
    icon: 'anvil:physical',
    kind: 'passive',
    maxRank: 5,
    pos: { x: 2, y: 0 },
    perRank: { stats: [add('dmg_physical', 0.02)] },
  },
  {
    id: 'scp_schattenaffinitaet',
    name: 'Schattenaffinität',
    desc: 'Erhöht deinen Schattenschaden um {v} %.',
    descValues: { v: [2, 4, 6, 8, 10] },
    icon: 'moon:shadow',
    kind: 'passive',
    maxRank: 5,
    pos: { x: 4, y: 0 },
    perRank: { stats: [add('dmg_shadow', 0.02)] },
  },
  {
    id: 'scp_ausdauer',
    name: 'Ausdauer',
    desc: 'Erhöht dein maximales Leben um {v} %.',
    descValues: { v: [2, 4, 6, 8, 10] },
    icon: 'heart:blood',
    kind: 'passive',
    maxRank: 5,
    pos: { x: 6, y: 0 },
    perRank: { stats: [inc('maxHp', 0.02)] },
  },

  // ── Tier 1 ────────────────────────────────────────────────────────────────
  {
    id: 'scp_reflexe',
    name: 'Reflexe',
    desc: 'Erhöht deine Ausweichchance um {v} %. Auf Rang 3: Ausweichen gewährt {v2} Fokus.',
    descValues: { v: [1.5, 3, 4.5], v2: [10, 10, 10] },
    icon: 'wind:shadow',
    kind: 'passive',
    maxRank: 3,
    pos: { x: 2, y: 1 },
    requiredPoints: RP[1],
    perRank: { stats: [add('dodge', 0.015)] },
    atMax: {
      triggers: [trig('scp_reflexe', 'onDodge', [{ op: 'resource', amount: 10, target: 'self' }])],
    },
  },
  {
    id: 'scp_fokusreserve',
    name: 'Fokusreserve',
    desc: 'Erhöht deinen maximalen Fokus um {v}. Auf Rang 3: Dein Ultimate füllt deinen Fokus vollständig auf.',
    descValues: { v: [5, 10, 15] },
    icon: 'focus:gold',
    kind: 'passive',
    maxRank: 3,
    pos: { x: 4, y: 1 },
    requiredPoints: RP[1],
    perRank: { stats: [add('resourceMax', 5)] },
    atMax: {
      triggers: [trig('scp_fokusreserve', 'onUltimate', [{ op: 'resource', pct: 1, target: 'self' }])],
    },
  },
  {
    id: 'scp_narbengewebe',
    name: 'Narbengewebe',
    desc:
      'Erhöht deine Rüstung um {v} %. Fällst du unter 30 % Leben, erhältst du 4 s lang einen Schild in Höhe von ' +
      '{v2} % deines maximalen Lebens (höchstens alle 30 s).',
    descValues: { v: [5, 10, 15], v2: [10, 10, 10] },
    icon: 'armor_up:physical',
    kind: 'passive',
    maxRank: 3,
    pos: { x: 6, y: 1 },
    requiredPoints: RP[1],
    perRank: { stats: [inc('armor', 0.05)] },
    atRank1: {
      triggers: [
        trig('scp_narbengewebe', 'onLowHp', [{ op: 'shield', pctMaxHp: 0.1, duration: 4, target: 'self' }], {
          cond: { hpBelow: 0.3 },
          icd: 30,
        }),
      ],
    },
  },

  // ── Tier 2 ────────────────────────────────────────────────────────────────
  {
    id: 'scp_opportunist',
    name: 'Opportunist',
    desc: 'Erhöht deinen Schaden gegen Ziele mit mindestens einer Beeinträchtigung um {v} %.',
    descValues: { v: [3, 6, 9] },
    icon: 'target:physical',
    kind: 'passive',
    maxRank: 3,
    pos: { x: 1, y: 2 },
    requiredPoints: RP[2],
    perRank: { stats: [add('dmgVsStatus', 0.03)] },
  },
  {
    id: 'scp_nachtsicht',
    name: 'Nachtsicht',
    desc: 'Erhöht deine kritische Trefferchance um {v} %.',
    descValues: { v: [1, 2, 3] },
    icon: 'eye:shadow',
    kind: 'passive',
    maxRank: 3,
    pos: { x: 3, y: 2 },
    requiredPoints: RP[2],
    perRank: { stats: [add('critChance', 0.01)] },
  },
  {
    id: 'scp_schnelle_haende',
    name: 'Schnelle Hände',
    desc: 'Erhöht dein Angriffstempo um {v} %.',
    descValues: { v: [3, 6, 9] },
    icon: 'hand:physical',
    kind: 'passive',
    maxRank: 3,
    pos: { x: 5, y: 2 },
    requiredPoints: RP[2],
    perRank: { stats: [add('attackSpeed', 0.03)] },
  },
  {
    id: 'scp_zweite_haut',
    name: 'Zweite Haut',
    desc: 'Erhöht alle Resistenzen um {v} %. Dein Dash entfernt eine Beeinträchtigung (höchstens alle {v2} s).',
    descValues: { v: [4, 8], v2: [10, 10] },
    icon: 'cloak:shadow',
    kind: 'passive',
    maxRank: 2,
    pos: { x: 7, y: 2 },
    requiredPoints: RP[2],
    perRank: { stats: [add('resAll', 0.04)] },
    atRank1: {
      triggers: [trig('scp_zweite_haut', 'onDash', [{ op: 'cleanse', target: 'self', count: 1 }], { icd: 10 })],
    },
  },

  // ── Tier 3 ────────────────────────────────────────────────────────────────
  {
    id: 'scp_seelenband',
    name: 'Gestähltes Seelenband',
    desc:
      'Ihr gewinnt {v} % mehr Seelenenergie (der höhere Bonus von euch beiden zählt). Nach einer Wiederbelebung bewegt ihr euch beide 5 s lang {v2} % ' +
      'schneller.',
    descValues: { v: [4, 8, 12], v2: [20, 20, 20] },
    icon: 'link:soul',
    kind: 'coop',
    maxRank: 3,
    pos: { x: 3, y: 3 },
    requiredPoints: RP[3],
    perRank: { stats: [add('soulGain', 0.04)] },
    atRank1: {
      triggers: [
        trig('scp_seelenband', 'onRevive', [
          {
            op: 'buff',
            id: 'scp_seelenband',
            name: 'Gestähltes Seelenband',
            stats: [add('moveSpeed', 0.2)],
            duration: 5,
            maxStacks: 1,
            target: 'allies',
            icon: 'link:soul',
          },
        ]),
      ],
    },
  },
  {
    id: 'scp_vollendung',
    name: 'Vollendung',
    desc:
      'Erhöht deinen Schaden um {v} % und deine Ultimate-Aufladung um {v2} %. Auf Rang 5: Dein Ultimate gewährt ' +
      'dir {v3} s lang Hast.',
    descValues: { v: [1, 2, 3, 4, 5], v2: [2, 4, 6, 8, 10], v3: [6, 6, 6, 6, 6] },
    icon: 'eclipse:gold',
    kind: 'mastery',
    maxRank: 5,
    pos: { x: 5, y: 3 },
    requiredPoints: RP[3],
    perRank: { stats: [add('power', 0.01), add('ultCharge', 0.02)] },
    atMax: {
      triggers: [
        trig('scp_vollendung', 'onUltimate', [{ op: 'status', status: 'haste', duration: 6, target: 'self' }]),
      ],
    },
  },
];

export const SCHATTEN_PASSIVES_TREE: TalentTreeDef = {
  id: 'schatten_passives',
  name: 'Instinkte',
  desc: 'Dauerhafte Verbesserungen von Körper und Geist: Schaden, Überleben, Tempo und Fokus.',
  kind: 'passives',
  classId: 'schatten',
  pool: 'class',
  nodes: NODES,
  color: '#f2d16b',
};
