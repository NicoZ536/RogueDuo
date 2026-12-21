/**
 * 'arkanistin_passives' — passive class boni (node prefix `arp_`, 12 nodes, 36 ranks).
 * Three lanes: Geist (x 1, Mana), Körper (x 4, survival), Kunst (x 7, spellcraft); each lane is a chain of four
 * nodes with one real mechanic (Überlauf, Verschwimmen, Nachhall). No engine requirements.
 */
import type { TalentNode, TalentTreeDef } from '../../../types';
import { ARKANISTIN_COLOR, add, ck, inc, node, pmod, rk, tree, trig } from './helpers';

const TIERS = [0, 3, 8, 14] as const;

const nodes: TalentNode[] = [
  // ── Geist ─────────────────────────────────────────────────────────────────
  node('arp_weiter_geist', 'Weiter Geist', 'passive', 5, [1, 0], 'mana:arcane', 'Maximales Mana +{v}.', {
    v: { v: rk(5, 5) },
    perRank: { stats: [add('resourceMax', 5)] },
  }),
  node(
    'arp_meditation',
    'Meditation',
    'passive',
    3,
    [1, 1],
    'bell:arcane',
    'Du regenerierst {v} Mana pro Sekunde zusätzlich. Zu Beginn jedes Raums schützt dich {v2} s lang eine Barriere vor dem nächsten Treffer.',
    {
      requires: ['arp_weiter_geist'],
      v: { v: rk(0.5, 3), v2: ck(10, 3) },
      perRank: { stats: [add('resourceRegen', 0.5)] },
      atRank1: { triggers: [trig('arp_meditation', 'onRoomStart', [{ op: 'status', status: 'barrier', duration: 10, target: 'self' }])] },
    },
  ),
  node(
    'arp_ueberlauf',
    'Überlauf',
    'mechanic',
    1,
    [1, 2],
    'chalice:arcane',
    'Solange dein Mana im Kampf zu mindestens {v} % gefüllt ist, lädt sich deine ultimative Fähigkeit jede Sekunde um {v2} auf.',
    {
      requires: ['arp_meditation'],
      v: { v: [90], v2: [1.5] },
      atRank1: { triggers: [trig('arp_ueberlauf', 'onInterval', [{ op: 'ultCharge', amount: 1.5, target: 'self' }], { interval: 1, cond: { resourceAbove: 0.9 } })] },
    },
  ),
  node('arp_erleuchtung', 'Erleuchtung', 'passive', 3, [1, 3], 'sun:arcane', 'Fähigkeiten kosten {v} % weniger Mana, deine ultimative Fähigkeit lädt {v2} % schneller auf.', {
    requires: ['arp_ueberlauf'],
    v: { v: rk(4, 3), v2: rk(3, 3) },
    perRank: { abilityMods: [pmod('slot:skill', 'cost', 'inc', -0.04)], stats: [add('ultCharge', 0.03)] },
  }),

  // ── Körper ────────────────────────────────────────────────────────────────
  node('arp_zaeher_wille', 'Zäher Wille', 'passive', 5, [4, 0], 'heart:arcane', 'Maximale LP +{v} %.', {
    v: { v: rk(3, 5) },
    perRank: { stats: [inc('maxHp', 0.03)] },
  }),
  node('arp_runenhaut', 'Runenhaut', 'passive', 3, [4, 1], 'armor:arcane', 'Rüstung +{v} %, alle Resistenzen +{v2} %.', {
    requires: ['arp_zaeher_wille'],
    v: { v: rk(8, 3), v2: rk(1.5, 3) },
    perRank: { stats: [inc('armor', 0.08), add('resAll', 0.015)] },
  }),
  node(
    'arp_verschwimmen',
    'Verschwimmen',
    'mechanic',
    1,
    [4, 2],
    'ghost:arcane',
    'Nach einem Flimmerschritt weichst du {v2} s lang Treffern mit {v} % Chance aus.',
    {
      requires: ['arp_runenhaut'],
      v: { v: [30], v2: [2] },
      atRank1: {
        triggers: [trig('arp_verschwimmen', 'onDash', [{ op: 'buff', id: 'arp_verschwimmen', name: 'Verschwimmen', icon: 'ghost:arcane', stats: [add('dodge', 0.3)], duration: 2, target: 'self' }])],
      },
    },
  ),
  node(
    'arp_lebensfunke',
    'Lebensfunke',
    'passive',
    3,
    [4, 3],
    'potion:arcane',
    'Tränke heilen {v} % stärker. Ein Trank stellt außerdem {v2} % deines maximalen Manas wieder her.',
    {
      requires: ['arp_verschwimmen'],
      v: { v: rk(8, 3), v2: ck(30, 3) },
      perRank: { stats: [add('potionPower', 0.08)] },
      atRank1: { triggers: [trig('arp_lebensfunke', 'onPotion', [{ op: 'resource', pct: 0.3, target: 'self' }])] },
    },
  ),

  // ── Kunst ─────────────────────────────────────────────────────────────────
  node('arp_zauberkunst', 'Zauberkunst', 'passive', 5, [7, 0], 'wand:arcane', 'Zaubertempo +{v} %.', {
    v: { v: rk(2, 5) },
    perRank: { stats: [add('castSpeed', 0.02)] },
  }),
  node('arp_brennpunkt', 'Brennpunkt', 'passive', 3, [7, 1], 'focus:arcane', 'Kritischer Schaden +{v} %.', {
    requires: ['arp_zauberkunst'],
    v: { v: rk(5, 3) },
    perRank: { stats: [add('critDamage', 0.05)] },
  }),
  node(
    'arp_nachhall',
    'Nachhall',
    'mechanic',
    1,
    [7, 2],
    'hourglass:arcane',
    'Jeder getötete Gegner verkürzt die laufenden Abklingzeiten deiner Fähigkeiten um {v} s.',
    {
      requires: ['arp_brennpunkt'],
      v: { v: [0.5] },
      atRank1: { triggers: [trig('arp_nachhall', 'onKill', [{ op: 'cooldown', seconds: 0.5 }])] },
    },
  ),
  node(
    'arp_grosswildjagd',
    'Großwildjagd',
    'passive',
    3,
    [7, 3],
    'trophy:arcane',
    'Schaden gegen Elitegegner und Bosse +{v} %. Tötest du einen Elitegegner oder Boss, erhältst du {v2} % deines maximalen Manas und {v3} Ultimate-Aufladung.',
    {
      requires: ['arp_nachhall'],
      v: { v: rk(3, 3), v2: ck(50, 3), v3: ck(10, 3) },
      perRank: { stats: [add('dmgVsElite', 0.03), add('dmgVsBoss', 0.03)] },
      atRank1: {
        triggers: [
          trig('arp_grosswildjagd', 'onEliteKill', [
            { op: 'resource', pct: 0.5, target: 'self' },
            { op: 'ultCharge', amount: 10, target: 'self' },
          ]),
        ],
      },
    },
  ),
];

export const ARKANISTIN_PASSIVES_TREE: TalentTreeDef = tree(
  {
    id: 'arkanistin_passives',
    name: 'Disziplinen',
    desc: 'Passive Klassenboni in drei Linien: Geist, Körper und Kunst.',
    kind: 'passives',
    color: ARKANISTIN_COLOR,
  },
  TIERS,
  nodes,
);
