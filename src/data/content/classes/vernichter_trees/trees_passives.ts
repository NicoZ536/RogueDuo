/**
 * 'vernichter_passives' — passive class boni "Narben und Stahl" (node prefix `vnp_`, 12 nodes, 38 ranks).
 * Three lanes: Wut (x 1), Körper (x 4), Waffen (x 7); each lane is a chain of four nodes with one real
 * mechanic (Kampftrunk, Zweiter Atem, Waffenkunde). No new engine behaviour.
 */
import type { TalentNode, TalentTreeDef } from '../../../types';
import { VERNICHTER_COLOR, add, ck, inc, more, node, pmod, rk, tree, trig } from './helpers';

const TIERS = [0, 3, 8, 14] as const;

const nodes: TalentNode[] = [
  // ── Wut ───────────────────────────────────────────────────────────────────
  node('vnp_zornesader', 'Zornesader', 'passive', 5, [1, 0], 'rage:blood', 'Jeder Angriff und jede Fähigkeit, die trifft, erzeugt {v} zusätzliche Wut (einmal je Schlag, egal wie viele Gegner er trifft).', {
    v: { v: rk(0.5, 5) },
    perRank: { stats: [add('resourceOnHit', 0.5)] },
  }),
  node('vnp_kochendes_blut', 'Kochendes Blut', 'passive', 3, [1, 1], 'drop:blood', 'Du erzeugst {v} Wut pro Sekunde. Jeder getötete Gegner gibt {v2} Wut.', {
    requires: ['vnp_zornesader'],
    v: { v: rk(0.5, 3), v2: ck(3, 3) },
    perRank: { stats: [add('resourceRegen', 0.5)] },
    atRank1: { triggers: [trig('vnp_kochendes_blut', 'onKill', [{ op: 'resource', amount: 3, target: 'self' }])] },
  }),
  node('vnp_kampftrunk', 'Kampftrunk', 'mechanic', 1, [1, 2], 'potion:blood', 'Heiltränke geben dir zusätzlich {v} Wut und versetzen dich {v2} s lang in Raserei.', {
    requires: ['vnp_kochendes_blut'],
    v: { v: [40], v2: [4] },
    atRank1: {
      triggers: [
        trig('vnp_kampftrunk', 'onPotion', [
          { op: 'resource', amount: 40, target: 'self' },
          { op: 'status', status: 'enrage', duration: 4, target: 'self' },
        ]),
      ],
    },
  }),
  node(
    'vnp_unstillbarer_zorn',
    'Unstillbarer Zorn',
    'passive',
    3,
    [1, 3],
    'eclipse:blood',
    'Ultimate-Aufladung +{v} %. Nach dem Einsatz deiner ultimativen Fähigkeit ist deine Wut sofort voll.',
    {
      requires: ['vnp_kampftrunk'],
      v: { v: rk(4, 3) },
      perRank: { stats: [add('ultCharge', 0.04)] },
      atRank1: { triggers: [trig('vnp_unstillbarer_zorn', 'onUltimate', [{ op: 'resource', pct: 1, target: 'self' }])] },
    },
  ),

  // ── Körper ────────────────────────────────────────────────────────────────
  node('vnp_eisenkonstitution', 'Eisenkonstitution', 'passive', 5, [4, 0], 'heart:blood', 'Maximale LP +{v} %.', {
    v: { v: rk(2, 5) },
    perRank: { stats: [inc('maxHp', 0.02)] },
  }),
  node('vnp_dickes_fell', 'Dickes Fell', 'passive', 5, [4, 1], 'armor:physical', 'Rüstung +{v} %, alle Resistenzen +{v2} %.', {
    requires: ['vnp_eisenkonstitution'],
    v: { v: rk(3, 5), v2: rk(1, 5) },
    perRank: { stats: [inc('armor', 0.03), add('resAll', 0.01)] },
  }),
  node(
    'vnp_zweiter_atem',
    'Zweiter Atem',
    'mechanic',
    1,
    [4, 2],
    'regen:blood',
    'Fällst du unter 30 % LP, heilst du dich um {v} % deiner maximalen LP und entfernst alle negativen Effekte (höchstens alle {v2} s).',
    {
      requires: ['vnp_dickes_fell'],
      v: { v: [15], v2: [60] },
      atRank1: {
        triggers: [
          trig(
            'vnp_zweiter_atem',
            'onLowHp',
            [
              { op: 'cleanse', target: 'self' },
              { op: 'heal', pctMaxHp: 0.15, target: 'self', vfx: 'heal_blood' },
            ],
            { cond: { hpBelow: 0.3 }, icd: 60 },
          ),
        ],
      },
    },
  ),
  node(
    'vnp_kampfnarben',
    'Kampfnarben',
    'passive',
    3,
    [4, 3],
    'campfire:blood',
    'Erhaltene Heilung +{v} %. Nach jedem abgeschlossenen Raum heilst du dich um {v2} % deiner maximalen LP.',
    {
      requires: ['vnp_zweiter_atem'],
      v: { v: rk(3, 3), v2: ck(10, 3) },
      perRank: { stats: [add('healTaken', 0.03)] },
      atRank1: { triggers: [trig('vnp_kampfnarben', 'onRoomClear', [{ op: 'heal', pctMaxHp: 0.1, target: 'self', vfx: 'heal_blood' }])] },
    },
  ),

  // ── Waffen ────────────────────────────────────────────────────────────────
  node('vnp_scharfe_schneide', 'Scharfe Schneide', 'passive', 5, [7, 0], 'crit:physical', 'Kritische Trefferchance +{v} %.', {
    v: { v: rk(1, 5) },
    perRank: { stats: [add('critChance', 0.01)] },
  }),
  node('vnp_schwere_waffen', 'Schwere Waffen', 'passive', 3, [7, 1], 'warhammer:physical', 'Kritischer Schaden +{v} %.', {
    requires: ['vnp_scharfe_schneide'],
    v: { v: rk(5, 3) },
    perRank: { stats: [add('critDamage', 0.05)] },
  }),
  node(
    'vnp_waffenkunde',
    'Waffenkunde',
    'mechanic',
    1,
    [7, 2],
    'anvil:physical',
    'Der dritte Schlag jeder Waffe wird gefährlicher – Großschwert: +{v} % kritische Trefferchance; Kriegshammer: Radius des Bodenschlags +{v2} m; Doppelaxt: Radius der Drehung +{v3} m.',
    {
      requires: ['vnp_schwere_waffen'],
      v: { v: [25], v2: [0.6], v3: [0.5] },
      atRank1: {
        abilityMods: [
          // finisherCritBonus is a param of the generic melee_arc script (crit bonus of the last combo hit)
          pmod('vn_basic_grossschwert', 'finisherCritBonus', 'add', 0.25),
          pmod('vn_basic_kriegshammer', 'slamRadius', 'add', 0.6),
          pmod('vn_basic_doppelaxt', 'spinRadius', 'add', 0.5),
        ],
      },
    },
  ),
  node(
    'vnp_schlachtenlenker',
    'Schlachtenlenker',
    'passive',
    3,
    [7, 3],
    'banner:blood',
    'Flächenschaden +{v} %. Sind mindestens {v2} Gegner im Umkreis von 6 m um dich, verursachst du {v3} % mehr Schaden und erleidest {v4} % weniger Schaden.',
    {
      requires: ['vnp_waffenkunde'],
      v: { v: rk(3, 3), v2: ck(4, 3), v3: ck(8, 3), v4: ck(6, 3) },
      perRank: { stats: [add('dmgAoe', 0.03)] },
      atRank1: {
        triggers: [
          trig(
            'vnp_schlachtenlenker',
            'onInterval',
            [{ op: 'buff', id: 'vnp_schlachtenlenker', name: 'Schlachtenlenker', stats: [add('power', 0.08), more('damageTaken', -0.06)], duration: 1.5, target: 'self', icon: 'banner:blood' }],
            { interval: 1, cond: { enemiesNear: 4 } },
          ),
        ],
      },
    },
  ),
];

export const VERNICHTER_PASSIVES_TREE: TalentTreeDef = tree(
  {
    id: 'vernichter_passives',
    name: 'Narben und Stahl',
    desc: 'Dauerhafte Stärkungen in drei Bahnen: Wut, Körper und Waffen. Jede Bahn endet nicht bei Zahlen, sondern bei einer eigenen Mechanik.',
    kind: 'passives',
    color: VERNICHTER_COLOR,
  },
  TIERS,
  nodes,
);
