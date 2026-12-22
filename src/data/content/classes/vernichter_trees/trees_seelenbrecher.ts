/**
 * 'vn_seelenbrecher' — specialisation tree Seelenbrecher (node prefix `vns_`, 20 nodes, 34 ranks).
 * Soul damage, heavy single hits and weakening the enemy. Skills: Blutdurst, Todesurteil. Ultimate: Seelenernte.
 * Exclusive choices: Blutdurst form (Seelenschlag / Weiter Durst) and verdict form (Henkersbeil / Verdammnis).
 * Behaviour flags (src/sim/scripts/vernichter.ts): ability flag `vn_todesurteil:execute_reset`. `dtype:soul` is the engine's generic
 * damage type conversion flag.
 */
import type { TalentNode, TalentTreeDef } from '../../../types';
import { LEVEL_KEYSTONE, LEVEL_SKILL_1, LEVEL_SKILL_2, LEVEL_ULTIMATE, SPEC_TIERS, add, aflag, ck, more, node, pmod, rk, tree, trig } from './helpers';

const nodes: TalentNode[] = [
  // ── Tier 0 ────────────────────────────────────────────────────────────────
  node('vns_seelenhunger', 'Seelenhunger', 'passive', 3, [4, 0], 'soul:soul', 'Seelenschaden +{v} %, Fähigkeitsschaden +{v2} %.', {
    v: { v: rk(4, 3), v2: rk(2, 3) },
    perRank: { stats: [add('dmg_soul', 0.04), add('dmgSkill', 0.02)] },
  }),

  // ── Tier 1 ────────────────────────────────────────────────────────────────
  node(
    'vns_blutdurst',
    'Blutdurst',
    'active',
    1,
    [2, 1],
    'blood:blood',
    'Schaltet die Fähigkeit Blutdurst frei: ein gieriger, schwerer Hieb, der dich heilt, wenn er trifft.',
    { requires: ['vns_seelenhunger'], requiredLevel: LEVEL_SKILL_1, previewAbility: 'vn_blutdurst', atRank1: { grantAbilities: ['vn_blutdurst'] } },
  ),
  node(
    'vns_brechende_hiebe',
    'Brechende Hiebe',
    'passive',
    3,
    [6, 1],
    'armor_down:soul',
    'Grundangriffe ignorieren weitere {v} % der gegnerischen Rüstung. Jeder {v2}. Grundangriffstreffer schwächt das Ziel {v3} s lang.',
    {
      requires: ['vns_seelenhunger'],
      v: { v: rk(6, 3), v2: ck(3, 3), v3: ck(3, 3) },
      perRank: { abilityMods: [pmod('slot:basic', 'armorPen', 'add', 0.06)] },
      atRank1: { triggers: [trig('vns_brechende_hiebe', 'onBasicHit', [{ op: 'status', status: 'weaken', duration: 3, target: 'target' }], { cond: { everyNth: 3 } })] },
    },
  ),

  // ── Tier 2 ────────────────────────────────────────────────────────────────
  node('vns_seelentrunk', 'Seelentrunk', 'mod', 3, [1, 2], 'chalice:blood', 'Blutdurst: Schaden +{v} %, Heilung +{v2} % der maximalen LP.', {
    requires: ['vns_blutdurst'],
    previewAbility: 'vn_blutdurst',
    v: { v: rk(8, 3), v2: rk(2, 3) },
    perRank: { abilityMods: [pmod('vn_blutdurst', 'coeff', 'inc', 0.08), pmod('vn_blutdurst', 'healPct', 'add', 0.02)] },
  }),
  node(
    'vns_todesurteil',
    'Todesurteil',
    'active',
    1,
    [4, 2],
    'skull:soul',
    'Schaltet die Fähigkeit Todesurteil frei: ein Richtschlag aus Seelenschaden, der geschwächte Ziele hinrichtet und ein Todesmal hinterlässt.',
    { requires: ['vns_seelenhunger'], requiredLevel: LEVEL_SKILL_2, previewAbility: 'vn_todesurteil', atRank1: { grantAbilities: ['vn_todesurteil'] } },
  ),
  node(
    'vns_seelenfaeule',
    'Fäulnis der Seele',
    'mechanic',
    1,
    [7, 2],
    'poison:soul',
    'Treffer deiner Fähigkeiten, die Seelenschaden verursachen, belegen das Ziel {v} s lang mit Seelenfäule (höchstens alle {v2} s).',
    {
      requires: ['vns_brechende_hiebe'],
      v: { v: [2], v2: [6] },
      atRank1: { triggers: [trig('vns_seelenfaeule', 'onSkillHit', [{ op: 'status', status: 'soulrot', duration: 2, target: 'target' }], { cond: { dtype: 'soul' }, icd: 6 })] },
    },
  ),

  // ── Tier 3 ────────────────────────────────────────────────────────────────
  node(
    'vns_durst_seelenschlag',
    'Seelenschlag',
    'branch',
    1,
    [0, 3],
    'slash:soul',
    'Blutdurst verursacht Seelenschaden und belegt das Ziel {v2} s lang mit Seelenfäule, heilt dich aber {v} % weniger. Schließt Weiter Durst aus.',
    {
      requires: ['vns_seelentrunk'],
      exclusiveGroup: 'vns_durst_form',
      previewAbility: 'vn_blutdurst',
      v: { v: [50], v2: [2] },
      atRank1: {
        abilityMods: [
          aflag('vn_blutdurst', 'dtype:soul'),
          pmod('vn_blutdurst', 'st_soulrot', 'add', 1),
          pmod('vn_blutdurst', 'st_soulrot_dur', 'add', 2),
          pmod('vn_blutdurst', 'healPct', 'more', -0.5),
        ],
      },
    },
  ),
  node(
    'vns_durst_weit',
    'Weiter Durst',
    'branch',
    1,
    [2, 3],
    'cleave:blood',
    'Blutdurst trifft in einem um {v}° breiteren Bogen mit {v2} m mehr Reichweite, seine Abklingzeit ist aber {v3} s länger. Schließt Seelenschlag aus.',
    {
      requires: ['vns_seelentrunk'],
      exclusiveGroup: 'vns_durst_form',
      previewAbility: 'vn_blutdurst',
      v: { v: [110], v2: [0.6], v3: [2] },
      atRank1: {
        abilityMods: [pmod('vn_blutdurst', 'arc', 'add', 110), pmod('vn_blutdurst', 'radius', 'add', 0.6), pmod('vn_blutdurst', 'cooldown', 'add', 2)],
      },
    },
  ),
  node('vns_richtspruch', 'Richtspruch', 'mod', 3, [4, 3], 'target:soul', 'Todesurteil: Schaden +{v} %, Hinrichtungsschwelle +{v2} % LP.', {
    requires: ['vns_todesurteil'],
    previewAbility: 'vn_todesurteil',
    v: { v: rk(8, 3), v2: rk(3, 3) },
    perRank: { abilityMods: [pmod('vn_todesurteil', 'coeff', 'inc', 0.08), pmod('vn_todesurteil', 'executeBelow', 'add', 0.03)] },
  }),

  // ── Tier 4 ────────────────────────────────────────────────────────────────
  node(
    'vns_seelenband',
    'Seelenband',
    'coop',
    1,
    [1, 4],
    'link:soul',
    'Trifft Blutdurst, während dein Partner höchstens {v} m entfernt ist, wird auch er um {v2} % seiner maximalen LP geheilt.',
    {
      requires: ['vns_durst_seelenschlag', 'vns_durst_weit'],
      requiresAny: true,
      v: { v: [8], v2: [6] },
      atRank1: {
        triggers: [
          trig('vns_seelenband', 'onSkillHit', [{ op: 'heal', pctMaxHp: 0.06, target: 'partner', vfx: 'heal_soul' }], {
            cond: { abilityId: 'vn_blutdurst', partnerWithin: 8 },
            icd: 1,
          }),
        ],
      },
    },
  ),
  node(
    'vns_urteil_henker',
    'Henkersbeil',
    'branch',
    1,
    [3, 4],
    'axe:soul',
    'Tötet Todesurteil sein Ziel, wird seine Abklingzeit zurückgesetzt und du erhältst {v} % der Wutkosten zurück. Der Hinrichtungsbonus steigt um {v2} %. Schließt Verdammnis aus.',
    {
      requires: ['vns_richtspruch'],
      exclusiveGroup: 'vns_urteil_form',
      previewAbility: 'vn_todesurteil',
      v: { v: [100], v2: [50] },
      atRank1: {
        abilityMods: [aflag('vn_todesurteil', 'execute_reset'), pmod('vn_todesurteil', 'refundPct', 'add', 1), pmod('vn_todesurteil', 'executeBonus', 'add', 0.5)],
      },
    },
  ),
  node(
    'vns_urteil_verdammnis',
    'Verdammnis',
    'branch',
    1,
    [5, 4],
    'curse:soul',
    'Todesurteil macht das Ziel verwundbar und belegt es mit {v} Stapeln Seelenfäule; das Todesmal hält {v2} s länger an. Dafür verursacht Todesurteil {v3} % weniger Schaden. Schließt Henkersbeil aus.',
    {
      requires: ['vns_richtspruch'],
      exclusiveGroup: 'vns_urteil_form',
      previewAbility: 'vn_todesurteil',
      v: { v: [2], v2: [4], v3: [15] },
      atRank1: {
        abilityMods: [
          pmod('vn_todesurteil', 'st_vulnerable', 'add', 1),
          pmod('vn_todesurteil', 'st_soulrot', 'add', 1),
          pmod('vn_todesurteil', 'st_soulrot_stacks', 'add', 2),
          pmod('vn_todesurteil', 'st_mark_dur', 'add', 4),
          pmod('vn_todesurteil', 'coeff', 'inc', -0.15),
        ],
      },
    },
  ),
  node(
    'vns_seelenecho',
    'Seelenecho',
    'synergy',
    1,
    [7, 4],
    'spiral:soul',
    'Löst du mit deinem Partner eine Synergie aus, erhältst du {v} Wut und {v2} Ultimate-Aufladung, und die laufende Abklingzeit von Todesurteil sinkt um {v3} s (höchstens alle {v4} s).',
    {
      requires: ['vns_seelenfaeule'],
      v: { v: [20], v2: [6], v3: [4], v4: [4] },
      atRank1: {
        triggers: [
          trig(
            'vns_seelenecho',
            'onSynergy',
            [
              { op: 'resource', amount: 20, target: 'self' },
              { op: 'ultCharge', amount: 6, target: 'self' },
              { op: 'cooldown', ability: 'vn_todesurteil', seconds: 4 },
            ],
            { icd: 4 },
          ),
        ],
      },
    },
  ),

  // ── Tier 5 ────────────────────────────────────────────────────────────────
  node(
    'vns_seelenfresser',
    'Seelenfresser',
    'mechanic',
    1,
    [1, 5],
    'ghost:soul',
    'Jeder getötete Gegner nährt dich {v} s lang mit seiner Seele: +{v2} % Schaden je Seele (bis zu {v3} Seelen). Getötete Elitegegner und Bosse heilen dich um {v4} % deiner maximalen LP.',
    {
      requires: ['vns_seelenband'],
      v: { v: [12], v2: [2], v3: [10], v4: [8] },
      atRank1: {
        triggers: [
          trig('vns_seelenfresser_kill', 'onKill', [
            { op: 'buff', id: 'vns_seelenfresser', name: 'Seelenfresser', stats: [add('power', 0.02)], duration: 12, maxStacks: 10, target: 'self', icon: 'ghost:soul' },
          ]),
          trig('vns_seelenfresser_elite', 'onEliteKill', [{ op: 'heal', pctMaxHp: 0.08, target: 'self', vfx: 'heal_soul' }]),
        ],
      },
    },
  ),
  node(
    'vns_seelenernte',
    'Seelenernte',
    'ultimate',
    1,
    [4, 5],
    'soul:soul',
    'Schaltet die ultimative Fähigkeit Seelenernte frei: Du reißt die Seelen aller Gegner in deiner Nähe an dich – Seelenschaden, Seelenfäule und Heilung je getroffenem Gegner.',
    {
      requires: ['vns_urteil_henker', 'vns_urteil_verdammnis'],
      requiresAny: true,
      requiredLevel: LEVEL_ULTIMATE,
      previewAbility: 'vn_seelenernte',
      atRank1: { grantAbilities: ['vn_seelenernte'] },
    },
  ),
  node(
    'vns_wucht_des_richters',
    'Wucht des Richters',
    'passive',
    2,
    [7, 5],
    'crit:soul',
    'Kritischer Schaden +{v} %. Kritische Treffer gegen Ziele mit Todesmal fügen zusätzlich {v2} % Angriffskraft als Seelenschaden zu (höchstens alle {v3} s).',
    {
      requires: ['vns_seelenecho'],
      v: { v: rk(6, 2), v2: ck(80, 2), v3: ck(1, 2) },
      perRank: { stats: [add('critDamage', 0.06)] },
      atRank1: {
        triggers: [
          trig('vns_wucht_des_richters', 'onCrit', [{ op: 'damage', coeff: 0.8, dtype: 'soul', target: 'target', canCrit: false, vfx: 'burst_soul' }], {
            cond: { targetStatus: 'mark' },
            icd: 1,
          }),
        ],
      },
    },
  ),

  // ── Tier 6 ────────────────────────────────────────────────────────────────
  node('vns_grosse_ernte', 'Große Ernte', 'mod', 2, [4, 6], 'scythe:soul', 'Seelenernte: Radius +{v} m, Heilung je getroffenem Gegner +{v2} % der maximalen LP.', {
    requires: ['vns_seelenernte'],
    previewAbility: 'vn_seelenernte',
    v: { v: rk(1, 2), v2: rk(1, 2) },
    perRank: { abilityMods: [pmod('vn_seelenernte', 'radius', 'add', 1), pmod('vn_seelenernte', 'healPerHit', 'add', 0.01)] },
  }),
  node(
    'vns_totenwache',
    'Totenwache',
    'coop',
    1,
    [7, 6],
    'skull:soul',
    'Wird dein Partner kampfunfähig, erhalten alle Gegner im Umkreis von {v} m Todesmal und Schwäche. Nach einer Wiederbelebung trifft eine Seelennova Gegner im Umkreis von {v2} m für {v3} % Angriffskraft und erzeugt {v4} Seelenenergie.',
    {
      requires: ['vns_wucht_des_richters'],
      v: { v: [10], v2: [6], v3: [250], v4: [12] },
      atRank1: {
        triggers: [
          trig('vns_totenwache_down', 'onAllyDowned', [
            { op: 'status', status: 'mark', target: 'aoeSelf', radius: 10 },
            { op: 'status', status: 'weaken', target: 'aoeSelf', radius: 10 },
          ]),
          trig('vns_totenwache_revive', 'onRevive', [
            { op: 'damage', coeff: 2.5, dtype: 'soul', target: 'aoeSelf', radius: 6, tags: ['aoe'], vfx: 'nova_soul' },
            { op: 'soulEnergy', amount: 12 },
          ]),
        ],
      },
    },
  ),

  // ── Tier 7 ────────────────────────────────────────────────────────────────
  node(
    'vns_seelenzehrer',
    'Seelenzehrer',
    'keystone',
    1,
    [3, 7],
    'eclipse:soul',
    'Alle deine Nahkampfangriffe verursachen Seelenschaden, der Rüstung ignoriert. Dafür erhältst du {v} % weniger Heilung aus allen Quellen.',
    {
      requires: ['vns_seelenernte'],
      requiredLevel: LEVEL_KEYSTONE,
      v: { v: [40] },
      atRank1: {
        stats: [more('healTaken', -0.4)],
        abilityMods: [aflag('tag:melee', 'dtype:soul')],
      },
    },
  ),
  node('vns_meister_der_seelen', 'Meister der Seelen', 'mastery', 5, [5, 7], 'soul:soul', 'Seelenschaden +{v} %, kritischer Schaden +{v2} %.', {
    requires: ['vns_grosse_ernte'],
    v: { v: rk(2, 5), v2: rk(3, 5) },
    perRank: { stats: [add('dmg_soul', 0.02), add('critDamage', 0.03)] },
  }),
];

export const VERNICHTER_SEELENBRECHER_TREE: TalentTreeDef = tree(
  {
    id: 'vn_seelenbrecher',
    name: 'Seelenbrecher',
    desc: 'Seelenschaden, schwere Einzeltreffer und geschwächte Gegner. Blutdurst, Todesurteil und die ultimative Fähigkeit Seelenernte.',
    kind: 'spec',
    specId: 'vn_seelenbrecher',
    color: '#6fe3e1',
  },
  SPEC_TIERS,
  nodes,
);
