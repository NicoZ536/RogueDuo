/**
 * 'vn_berserker' — specialisation tree Berserker (node prefix `vnb_`, 20 nodes, 36 ranks).
 * Attack speed, bleeds, lifesteal and the Blutrausch. Skills: Blutrausch, Rasende Klinge. Ultimate: Weltenspalter.
 * Exclusive choices: Blutrausch form (Todesrausch / Endloser Rausch) and blade form (Wiederkehrende Klinge / Zerfleischen).
 * Behaviour flags (src/sim/scripts/vernichter.ts): ability flags `vn_blutrausch:kill_extends`, `vn_rasende_klinge:return`; bundle flag `vn_heal_cap`.
 */
import type { TalentNode, TalentTreeDef } from '../../../types';
import { LEVEL_KEYSTONE, LEVEL_SKILL_1, LEVEL_SKILL_2, LEVEL_ULTIMATE, SPEC_TIERS, add, aflag, ck, more, node, pmod, rk, tree, trig } from './helpers';

const nodes: TalentNode[] = [
  // ── Tier 0 ────────────────────────────────────────────────────────────────
  node('vnb_kampfrausch', 'Kampfrausch', 'passive', 3, [4, 0], 'rage:blood', 'Angriffstempo +{v} %, kritische Trefferchance +{v2} %.', {
    v: { v: rk(3, 3), v2: rk(1, 3) },
    perRank: { stats: [add('attackSpeed', 0.03), add('critChance', 0.01)] },
  }),

  // ── Tier 1 ────────────────────────────────────────────────────────────────
  node(
    'vnb_blutrausch',
    'Blutrausch',
    'active',
    1,
    [2, 1],
    'rage:blood',
    'Schaltet die Fähigkeit Blutrausch frei: Raserei mit mehr Schaden, Angriffstempo und Lebensraub – du erleidest dabei aber mehr Schaden.',
    { requires: ['vnb_kampfrausch'], requiredLevel: LEVEL_SKILL_1, previewAbility: 'vn_blutrausch', atRank1: { grantAbilities: ['vn_blutrausch'] } },
  ),
  node(
    'vnb_offene_wunden',
    'Offene Wunden',
    'passive',
    3,
    [6, 1],
    'blood:blood',
    'Schaden über Zeit +{v} %. Kritische Nahkampftreffer verursachen eine Blutung (höchstens alle {v2} s).',
    {
      requires: ['vnb_kampfrausch'],
      v: { v: rk(5, 3), v2: ck(0.5, 3) },
      perRank: { stats: [add('dmgDot', 0.05)] },
      atRank1: { triggers: [trig('vnb_offene_wunden', 'onCrit', [{ op: 'status', status: 'bleed', target: 'target' }], { cond: { abilityTag: 'melee' }, icd: 0.5 })] },
    },
  ),

  // ── Tier 2 ────────────────────────────────────────────────────────────────
  node('vnb_blutgier', 'Blutgier', 'mod', 3, [1, 2], 'drop:blood', 'Blutrausch: Lebensraub +{v} %, Abklingzeit −{v2} %.', {
    requires: ['vnb_blutrausch'],
    previewAbility: 'vn_blutrausch',
    v: { v: rk(1, 3), v2: rk(6, 3) },
    perRank: { abilityMods: [pmod('vn_blutrausch', 'lifesteal', 'add', 0.01), pmod('vn_blutrausch', 'cooldown', 'inc', -0.06)] },
  }),
  node(
    'vnb_rasende_klinge',
    'Rasende Klinge',
    'active',
    1,
    [4, 2],
    'slash:blood',
    'Schaltet die Fähigkeit Rasende Klinge frei: Du schnellst durch die Gegner hindurch und hinterlässt bei allen auf dem Weg Blutungen.',
    { requires: ['vnb_kampfrausch'], requiredLevel: LEVEL_SKILL_2, previewAbility: 'vn_rasende_klinge', atRank1: { grantAbilities: ['vn_rasende_klinge'] } },
  ),
  node(
    'vnb_blutgeruch',
    'Blutgeruch',
    'passive',
    2,
    [7, 2],
    'wolf:blood',
    'Bewegungstempo +{v} %. Grundangriffstreffer gegen blutende Ziele erhöhen dein Angriffstempo {v2} s lang um {v3} % (stapelt bis zu {v4}-mal).',
    {
      requires: ['vnb_offene_wunden'],
      v: { v: rk(3, 2), v2: ck(4, 2), v3: ck(3, 2), v4: ck(5, 2) },
      perRank: { stats: [add('moveSpeed', 0.03)] },
      atRank1: {
        triggers: [
          trig(
            'vnb_blutgeruch',
            'onBasicHit',
            [{ op: 'buff', id: 'vnb_blutgeruch', name: 'Blutgeruch', stats: [add('attackSpeed', 0.03)], duration: 4, maxStacks: 5, target: 'self', icon: 'wolf:blood' }],
            { cond: { targetStatus: 'bleed' }, icd: 0.3 },
          ),
        ],
      },
    },
  ),

  // ── Tier 3 ────────────────────────────────────────────────────────────────
  node(
    'vnb_rausch_todesrausch',
    'Todesrausch',
    'branch',
    1,
    [0, 3],
    'skull:blood',
    'Blutrausch verleiht zusätzlich {v} Stapel Macht, dauert aber {v2} s kürzer; seine Abklingzeit sinkt um {v3} s. Schließt Endloser Rausch aus.',
    {
      requires: ['vnb_blutgier'],
      exclusiveGroup: 'vnb_rausch_form',
      previewAbility: 'vn_blutrausch',
      v: { v: [3], v2: [3], v3: [5] },
      atRank1: {
        abilityMods: [
          pmod('vn_blutrausch', 'self_might', 'add', 5),
          pmod('vn_blutrausch', 'self_might_stacks', 'add', 3),
          pmod('vn_blutrausch', 'self_enrage', 'add', -3),
          pmod('vn_blutrausch', 'cooldown', 'add', -5),
        ],
      },
    },
  ),
  node(
    'vnb_rausch_endlos',
    'Endloser Rausch',
    'branch',
    1,
    [2, 3],
    'hourglass:blood',
    'Jeder getötete Gegner verlängert einen laufenden Blutrausch um {v} s (insgesamt höchstens +{v2} s je Blutrausch). Schließt Todesrausch aus.',
    {
      requires: ['vnb_blutgier'],
      exclusiveGroup: 'vnb_rausch_form',
      previewAbility: 'vn_blutrausch',
      v: { v: [1], v2: [6] },
      atRank1: {
        abilityMods: [aflag('vn_blutrausch', 'kill_extends'), pmod('vn_blutrausch', 'extendPerKill', 'add', 1), pmod('vn_blutrausch', 'extendMax', 'add', 6)],
      },
    },
  ),
  node('vnb_klingentanz', 'Klingentanz', 'mod', 3, [4, 3], 'daggers:blood', 'Rasende Klinge: Schaden +{v} %, Wutkosten −{v2}.', {
    requires: ['vnb_rasende_klinge'],
    previewAbility: 'vn_rasende_klinge',
    v: { v: rk(10, 3), v2: rk(2, 3) },
    perRank: { abilityMods: [pmod('vn_rasende_klinge', 'coeff', 'inc', 0.1), pmod('vn_rasende_klinge', 'cost', 'add', -2)] },
  }),

  // ── Tier 4 ────────────────────────────────────────────────────────────────
  node(
    'vnb_blutsbrueder',
    'Blutsbrüder',
    'coop',
    1,
    [1, 4],
    'duo:blood',
    'Wirkst du Blutrausch, während dein Partner höchstens {v} m entfernt ist, verfällt auch er {v2} s lang in Raserei.',
    {
      requires: ['vnb_rausch_todesrausch', 'vnb_rausch_endlos'],
      requiresAny: true,
      v: { v: [10], v2: [5] },
      atRank1: {
        triggers: [
          trig('vnb_blutsbrueder', 'onCast', [{ op: 'status', status: 'enrage', duration: 5, target: 'partner' }], { cond: { abilityId: 'vn_blutrausch', partnerWithin: 10 } }),
        ],
      },
    },
  ),
  node(
    'vnb_klinge_wiederkehr',
    'Wiederkehrende Klinge',
    'branch',
    1,
    [3, 4],
    'swap:blood',
    'Nach {v} s schnellst du an den Ausgangspunkt zurück und triffst alle Gegner auf dem Weg erneut für {v2} % Angriffskraft. Rasende Klinge hat dafür {v3} Aufladung weniger. Schließt Zerfleischen aus.',
    {
      requires: ['vnb_klingentanz'],
      exclusiveGroup: 'vnb_klinge_form',
      previewAbility: 'vn_rasende_klinge',
      v: { v: [0.4], v2: [120], v3: [1] },
      atRank1: {
        abilityMods: [
          aflag('vn_rasende_klinge', 'return'),
          pmod('vn_rasende_klinge', 'returnDelay', 'add', 0.4),
          pmod('vn_rasende_klinge', 'returnCoeff', 'add', 1.2),
          pmod('vn_rasende_klinge', 'charges', 'add', -1),
        ],
      },
    },
  ),
  node(
    'vnb_klinge_zerfleischen',
    'Zerfleischen',
    'branch',
    1,
    [5, 4],
    'claw:blood',
    'Rasende Klinge erhält {v} zusätzliche Aufladung und verursacht {v2} Blutung mehr, aber {v3} % weniger Schaden. Schließt Wiederkehrende Klinge aus.',
    {
      requires: ['vnb_klingentanz'],
      exclusiveGroup: 'vnb_klinge_form',
      previewAbility: 'vn_rasende_klinge',
      v: { v: [1], v2: [1], v3: [25] },
      atRank1: {
        abilityMods: [
          pmod('vn_rasende_klinge', 'charges', 'add', 1),
          pmod('vn_rasende_klinge', 'st_bleed_stacks', 'add', 1),
          pmod('vn_rasende_klinge', 'coeff', 'inc', -0.25),
        ],
      },
    },
  ),
  node(
    'vnb_schlachtfieber',
    'Schlachtfieber',
    'synergy',
    1,
    [7, 4],
    'bolt:blood',
    'Löst du mit deinem Partner eine Synergie aus, erhaltet ihr beide {v} s lang +{v2} % Angriffstempo und +{v3} % Lebensraub, und Rasende Klinge erhält sofort eine Aufladung zurück (höchstens alle {v4} s).',
    {
      requires: ['vnb_blutgeruch'],
      v: { v: [6], v2: [15], v3: [3], v4: [4] },
      atRank1: {
        triggers: [
          trig(
            'vnb_schlachtfieber',
            'onSynergy',
            [
              { op: 'buff', id: 'vnb_schlachtfieber', name: 'Schlachtfieber', stats: [add('attackSpeed', 0.15), add('lifesteal', 0.03)], duration: 6, target: 'allies', icon: 'bolt:blood' },
              { op: 'cooldown', ability: 'vn_rasende_klinge', pct: 1 },
            ],
            { icd: 4 },
          ),
        ],
      },
    },
  ),

  // ── Tier 5 ────────────────────────────────────────────────────────────────
  node(
    'vnb_todesverachtung',
    'Todesverachtung',
    'passive',
    2,
    [1, 5],
    'heart_broken:blood',
    'Lebensraub +{v} %. Solange du unter 50 % LP bist, verursachst du {v2} % mehr Schaden und greifst {v3} % schneller an.',
    {
      requires: ['vnb_blutsbrueder'],
      v: { v: rk(1, 2), v2: ck(12, 2), v3: ck(8, 2) },
      perRank: { stats: [add('lifesteal', 0.01)] },
      atRank1: {
        triggers: [
          trig(
            'vnb_todesverachtung',
            'onInterval',
            [{ op: 'buff', id: 'vnb_todesverachtung', name: 'Todesverachtung', stats: [add('power', 0.12), add('attackSpeed', 0.08)], duration: 1.5, target: 'self', icon: 'heart_broken:blood' }],
            { interval: 1, cond: { hpBelow: 0.5 } },
          ),
        ],
      },
    },
  ),
  node(
    'vnb_weltenspalter',
    'Weltenspalter',
    'ultimate',
    1,
    [4, 5],
    'cleave:blood',
    'Schaltet die ultimative Fähigkeit Weltenspalter frei: Du spaltest die Erde auf ganzer Länge – schwerer Schaden, Blutungen und Rückstoß für alles auf der Linie.',
    {
      requires: ['vnb_klinge_wiederkehr', 'vnb_klinge_zerfleischen'],
      requiresAny: true,
      requiredLevel: LEVEL_ULTIMATE,
      previewAbility: 'vn_weltenspalter',
      atRank1: { grantAbilities: ['vn_weltenspalter'] },
    },
  ),
  node(
    'vnb_aderlass',
    'Aderlass',
    'passive',
    2,
    [7, 5],
    'drop:blood',
    'Blutungen und andere Statuseffekte halten {v} % länger an. Jede Blutung, die du verursachst, erzeugt {v2} Wut (höchstens alle {v3} s).',
    {
      requires: ['vnb_schlachtfieber'],
      v: { v: rk(8, 2), v2: ck(2, 2), v3: ck(0.25, 2) },
      perRank: { stats: [add('statusDuration', 0.08)] },
      atRank1: { triggers: [trig('vnb_aderlass', 'onStatusApplied', [{ op: 'resource', amount: 2, target: 'self' }], { cond: { status: 'bleed' }, icd: 0.25 })] },
    },
  ),

  // ── Tier 6 ────────────────────────────────────────────────────────────────
  node('vnb_spaltende_wut', 'Spaltende Wut', 'mod', 2, [4, 6], 'quake:blood', 'Weltenspalter: Schaden +{v} %, Breite +{v2} m.', {
    requires: ['vnb_weltenspalter'],
    previewAbility: 'vn_weltenspalter',
    v: { v: rk(12, 2), v2: rk(0.4, 2) },
    perRank: { abilityMods: [pmod('vn_weltenspalter', 'coeff', 'inc', 0.12), pmod('vn_weltenspalter', 'width', 'add', 0.4)] },
  }),
  node(
    'vnb_blutrache',
    'Blutrache',
    'coop',
    1,
    [7, 6],
    'ghost:blood',
    'Wird dein Partner kampfunfähig, verfällst du {v} s lang in Raserei, deine Wut ist sofort voll und du erhältst für dieselbe Zeit {v2} % Lebensraub.',
    {
      requires: ['vnb_aderlass'],
      v: { v: [10], v2: [10] },
      atRank1: {
        triggers: [
          trig('vnb_blutrache', 'onAllyDowned', [
            { op: 'status', status: 'enrage', duration: 10, target: 'self' },
            { op: 'resource', pct: 1, target: 'self' },
            { op: 'buff', id: 'vnb_blutrache', name: 'Blutrache', stats: [add('lifesteal', 0.1)], duration: 10, target: 'self', icon: 'ghost:blood' },
          ]),
        ],
      },
    },
  ),

  // ── Tier 7 ────────────────────────────────────────────────────────────────
  node(
    'vnb_am_abgrund',
    'Am Abgrund',
    'keystone',
    1,
    [3, 7],
    'eclipse:blood',
    'Du verursachst {v} % mehr Schaden, greifst {v2} % schneller an und erhältst {v3} % Lebensraub. Dafür kann Heilung deine LP nicht mehr über 60 % deines Maximums anheben.',
    {
      requires: ['vnb_weltenspalter'],
      requiredLevel: LEVEL_KEYSTONE,
      v: { v: [15], v2: [10], v3: [3] },
      atRank1: { stats: [more('power', 0.15), add('attackSpeed', 0.1), add('lifesteal', 0.03)], flags: ['vn_heal_cap'] },
    },
  ),
  node('vnb_meister_des_gemetzels', 'Meister des Gemetzels', 'mastery', 5, [5, 7], 'double_axe:blood', 'Nahkampfschaden +{v} %, Angriffstempo +{v2} %.', {
    requires: ['vnb_spaltende_wut'],
    v: { v: rk(2, 5), v2: rk(2, 5) },
    perRank: { stats: [add('dmgMelee', 0.02), add('attackSpeed', 0.02)] },
  }),
];

export const VERNICHTER_BERSERKER_TREE: TalentTreeDef = tree(
  {
    id: 'vn_berserker',
    name: 'Berserker',
    desc: 'Rasende Angriffe, Blutungen und Lebensraub. Blutrausch, Rasende Klinge und die ultimative Fähigkeit Weltenspalter.',
    kind: 'spec',
    specId: 'vn_berserker',
    color: '#d8452e',
  },
  SPEC_TIERS,
  nodes,
);
