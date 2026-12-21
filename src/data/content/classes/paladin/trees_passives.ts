/**
 * 'paladin_passives' — passive class boni (node prefix `pap_`, 12 nodes, 39 ranks).
 * Three lanes: Glaube (x 1), Körper (x 4), Waffen (x 7); each lane is a chain of four nodes.
 */
import type { TalentNode, TalentTreeDef } from '../../../types';
import { PALADIN_COLOR, add, ck, inc, node, pmod, rk, tree, trig } from './helpers';

const TIERS = [0, 3, 8, 14] as const;

const nodes: TalentNode[] = [
  // ── Glaube ────────────────────────────────────────────────────────────────
  node('pap_tiefer_glaube', 'Tiefer Glaube', 'passive', 5, [1, 0], 'faith:holy', 'Maximaler Glaube +{v}.', {
    v: { v: rk(4, 5) },
    perRank: { stats: [add('resourceMax', 4)] },
  }),
  node(
    'pap_stilles_gebet',
    'Stilles Gebet',
    'passive',
    3,
    [1, 1],
    'bell:holy',
    'Du regenerierst {v} Glaube pro Sekunde. Zu Beginn jedes Raums erhältst du {v2} Glaube.',
    {
      requires: ['pap_tiefer_glaube'],
      v: { v: rk(0.4, 3), v2: ck(15, 3) },
      perRank: { stats: [add('resourceRegen', 0.4)] },
      atRank1: { triggers: [trig('pap_stilles_gebet', 'onRoomStart', [{ op: 'resource', amount: 15, target: 'self' }])] },
    },
  ),
  node(
    'pap_opfergabe',
    'Opfergabe',
    'mechanic',
    1,
    [1, 2],
    'chalice:blood',
    'Fehlt dir Glaube für eine Fähigkeit, kannst du sie trotzdem wirken: Jeder fehlende Punkt Glaube kostet 0,4 % deiner maximalen LP (kann dich nicht töten).',
    { requires: ['pap_stilles_gebet'], atRank1: { flags: ['pa_overdraw'] } },
  ),
  node(
    'pap_erleuchtung',
    'Erleuchtung',
    'passive',
    3,
    [1, 3],
    'halo:holy',
    'Ultimate-Aufladung +{v} %. Solange dein Glaube bei mindestens 80 % liegt, sind die Abklingzeiten eingesetzter Fähigkeiten um {v2} % kürzer.',
    {
      requires: ['pap_opfergabe'],
      v: { v: rk(3, 3), v2: ck(8, 3) },
      perRank: { stats: [add('ultCharge', 0.03)] },
      atRank1: {
        triggers: [
          trig(
            'pap_erleuchtung',
            'onInterval',
            [{ op: 'buff', id: 'pap_erleuchtung', name: 'Erleuchtung', stats: [add('cdr', 0.08)], duration: 1.5, target: 'self', icon: 'halo:holy' }],
            { interval: 1, cond: { resourceAbove: 0.8 } },
          ),
        ],
      },
    },
  ),

  // ── Körper ────────────────────────────────────────────────────────────────
  node('pap_zaehigkeit', 'Zähigkeit', 'passive', 5, [4, 0], 'heart:holy', 'Maximale LP +{v} %.', {
    v: { v: rk(2, 5) },
    perRank: { stats: [inc('maxHp', 0.02)] },
  }),
  node('pap_gesegnete_panzerung', 'Gesegnete Panzerung', 'passive', 5, [4, 1], 'armor:holy', 'Rüstung +{v} %, alle Resistenzen +{v2} %.', {
    requires: ['pap_zaehigkeit'],
    v: { v: rk(4, 5), v2: rk(1, 5) },
    perRank: { stats: [inc('armor', 0.04), add('resAll', 0.01)] },
  }),
  node(
    'pap_standhaftigkeit',
    'Standhaftigkeit',
    'passive',
    3,
    [4, 2],
    'rock:holy',
    'Widerstand gegen Kontrolleffekte +{v} %. Fällst du unter 30 % LP, bist du {v2} s lang unaufhaltsam und erhältst einen Schild in Höhe von {v3} % deiner maximalen LP (5 s, höchstens alle 45 s).',
    {
      requires: ['pap_gesegnete_panzerung'],
      v: { v: rk(8, 3), v2: ck(3, 3), v3: ck(8, 3) },
      perRank: { stats: [add('ccResist', 0.08)] },
      atRank1: {
        triggers: [
          trig(
            'pap_standhaftigkeit',
            'onLowHp',
            [
              { op: 'status', status: 'unstoppable', duration: 3, target: 'self' },
              { op: 'shield', pctMaxHp: 0.08, duration: 5, target: 'self' },
            ],
            { cond: { hpBelow: 0.3 }, icd: 45 },
          ),
        ],
      },
    },
  ),
  node(
    'pap_letzter_eid',
    'Letzter Eid',
    'mechanic',
    1,
    [4, 3],
    'revive:holy',
    'Einmal pro Raum überlebst du einen tödlichen Treffer mit 1 LP und bist 2 s lang unverwundbar. Dabei verlierst du deinen gesamten Glauben.',
    { requires: ['pap_standhaftigkeit'], atRank1: { flags: ['pa_cheat_death'] } },
  ),

  // ── Waffen ────────────────────────────────────────────────────────────────
  node('pap_waffenweihe', 'Waffenweihe', 'passive', 5, [7, 0], 'sword:holy', 'Heiligschaden +{v} %.', {
    v: { v: rk(2, 5) },
    perRank: { stats: [add('dmg_holy', 0.02)] },
  }),
  node(
    'pap_wucht',
    'Wucht',
    'passive',
    3,
    [7, 1],
    'crit:holy',
    'Kritischer Schaden +{v} %. Kritische Treffer gewähren {v2} Glaube (höchstens einmal pro Sekunde).',
    {
      requires: ['pap_waffenweihe'],
      v: { v: rk(5, 3), v2: ck(3, 3) },
      perRank: { stats: [add('critDamage', 0.05)] },
      atRank1: { triggers: [trig('pap_wucht', 'onCrit', [{ op: 'resource', amount: 3, target: 'self' }], { icd: 1 })] },
    },
  ),
  node(
    'pap_waffenmeister',
    'Waffenmeister',
    'mechanic',
    2,
    [7, 2],
    'anvil:holy',
    'Hammer: Erdstoß +{v} % Schaden. Schwert und Schild: Der Schildstoß gewährt weitere {v2} % deiner maximalen LP als Schild. Morgenstern: Schwung stapelt {v3}-mal häufiger.',
    {
      requires: ['pap_wucht'],
      v: { v: rk(10, 2), v2: rk(0.5, 2), v3: rk(1, 2) },
      perRank: {
        abilityMods: [
          pmod('pa_basic_hammer', 'finisherCoeff', 'inc', 0.1),
          pmod('pa_basic_schwert_schild', 'bashShieldPct', 'add', 0.005),
          pmod('pa_basic_morgenstern', 'momentumMax', 'add', 1),
        ],
      },
    },
  ),
  node(
    'pap_heiliger_eifer',
    'Heiliger Eifer',
    'passive',
    3,
    [7, 3],
    'speed:holy',
    'Angriffstempo +{v} %. Tötest du einen Gegner, erhältst du {v2} s lang Hast (höchstens alle 6 s).',
    {
      requires: ['pap_waffenmeister'],
      v: { v: rk(3, 3), v2: ck(2, 3) },
      perRank: { stats: [add('attackSpeed', 0.03)] },
      atRank1: { triggers: [trig('pap_heiliger_eifer', 'onKill', [{ op: 'status', status: 'haste', duration: 2, target: 'self' }], { icd: 6 })] },
    },
  ),
];

export const PALADIN_PASSIVES_TREE: TalentTreeDef = tree(
  {
    id: 'paladin_passives',
    name: 'Tugenden',
    desc: 'Passive Klassenboni in drei Linien: Glaube, Körper und Waffen.',
    kind: 'passives',
    color: PALADIN_COLOR,
  },
  TIERS,
  nodes,
);
