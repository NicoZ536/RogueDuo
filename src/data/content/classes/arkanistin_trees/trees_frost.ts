/**
 * 'ar_frost' — specialisation tree Frost (node prefix `arfr_`, 20 nodes, 33 ranks).
 * Chill, freeze and shatter: control of the battlefield. Skills: Eislanze, Blizzard. Ultimate: Absoluter Nullpunkt.
 *
 * Exclusive choices: Eislanze form (Splitterfächer ⟷ Gletscherspeer) and the path (Ewiger Winter ⟷ Splitterfrost).
 * Partner nodes: Kälteschock, Frostwacht, Eisgrab. Keystone: Auge des Sturms.
 *
 * Engine requirement of this tree (docs/classes/arkanistin.md § 5): ability flag `ar_blizzard` · `follow`.
 * Note: `ar_eislanze` has no `count` param — the generic projectile script reads it with default 1, a mod
 * starts at 0, so Splitterfächer adds the final number of lances (3).
 */
import type { TalentNode, TalentTreeDef } from '../../../types';
import { SPEC_TIERS, add, aflag, ck, more, node, pmod, rk, tree, trig } from './helpers';

const LANZE_FORM = ['arfr_lanze_faecher', 'arfr_lanze_gletscher'];
const PFAD = ['arfr_pfad_winter', 'arfr_pfad_splitterfrost'];

const nodes: TalentNode[] = [
  // ── Tier 0 ────────────────────────────────────────────────────────────────
  node('arfr_kaeltekern', 'Kältekern', 'passive', 3, [4, 0], 'snowflake:frost', 'Frostschaden +{v} %, Schaden gegen Gegner mit negativen Effekten +{v2} %.', {
    v: { v: rk(3, 3), v2: rk(2, 3) },
    perRank: { stats: [add('dmg_frost', 0.03), add('dmgVsStatus', 0.02)] },
  }),

  // ── Tier 1 ────────────────────────────────────────────────────────────────
  node(
    'arfr_eislanze',
    'Eislanze',
    'active',
    1,
    [1, 1],
    'icicle:frost',
    'Schaltet die Fähigkeit Eislanze frei: eine Lanze aus Eis, die bis zu drei Gegner durchbohrt und stark unterkühlt.',
    { requires: ['arfr_kaeltekern'], requiredLevel: 4, previewAbility: 'ar_eislanze', atRank1: { grantAbilities: ['ar_eislanze'] } },
  ),
  node(
    'arfr_raureif',
    'Raureif',
    'passive',
    3,
    [7, 1],
    'wand:frost',
    'Grundangriffe verursachen {v} % mehr Schaden. Jeder {v2}. Grundangriffstreffer unterkühlt das Ziel.',
    {
      requires: ['arfr_kaeltekern'],
      v: { v: rk(3, 3), v2: ck(3, 3) },
      perRank: { stats: [add('dmgBasic', 0.03)] },
      atRank1: { triggers: [trig('arfr_raureif', 'onBasicHit', [{ op: 'status', status: 'chill', target: 'target' }], { cond: { everyNth: 3 } })] },
    },
  ),

  // ── Tier 2 ────────────────────────────────────────────────────────────────
  node('arfr_geschliffenes_eis', 'Geschliffenes Eis', 'mod', 3, [1, 2], 'icicle:frost', 'Eislanze: Schaden +{v} %, Abklingzeit −{v2} s.', {
    requires: ['arfr_eislanze'],
    previewAbility: 'ar_eislanze',
    v: { v: rk(8, 3), v2: rk(0.3, 3) },
    perRank: { abilityMods: [pmod('ar_eislanze', 'coeff', 'inc', 0.08), pmod('ar_eislanze', 'cooldown', 'add', -0.3)] },
  }),
  node(
    'arfr_blizzard',
    'Blizzard',
    'active',
    1,
    [4, 2],
    'storm:frost',
    'Schaltet die Fähigkeit Blizzard frei: ein Eissturm am Zielort, der Gegner fortlaufend schädigt und unterkühlt.',
    { requires: ['arfr_kaeltekern'], requiredLevel: 8, previewAbility: 'ar_blizzard', atRank1: { grantAbilities: ['ar_blizzard'] } },
  ),

  // ── Tier 3 ────────────────────────────────────────────────────────────────
  node(
    'arfr_lanze_faecher',
    'Splitterfächer',
    'branch',
    1,
    [0, 3],
    'shard:frost',
    'Eislanze feuert {v} Lanzen im Fächer; jede verursacht {v2} % weniger Schaden. Schließt Gletscherspeer aus.',
    {
      requires: ['arfr_geschliffenes_eis'],
      exclusiveGroup: 'arfr_lanze_form',
      previewAbility: 'ar_eislanze',
      v: { v: [3], v2: [45] },
      atRank1: { abilityMods: [pmod('ar_eislanze', 'count', 'add', 3), pmod('ar_eislanze', 'coeff', 'more', -0.45)] },
    },
  ),
  node(
    'arfr_lanze_gletscher',
    'Gletscherspeer',
    'branch',
    1,
    [2, 3],
    'spear:frost',
    'Eislanze friert getroffene Gegner {v} s lang ein und verursacht {v2} % mehr Schaden, hat aber {v3} s mehr Abklingzeit und kostet {v4} Mana mehr. Schließt Splitterfächer aus.',
    {
      requires: ['arfr_geschliffenes_eis'],
      exclusiveGroup: 'arfr_lanze_form',
      previewAbility: 'ar_eislanze',
      v: { v: [1.5], v2: [15], v3: [3], v4: [10] },
      atRank1: {
        abilityMods: [
          pmod('ar_eislanze', 'st_freeze', 'add', 1),
          pmod('ar_eislanze', 'st_freeze_dur', 'add', 1.5),
          pmod('ar_eislanze', 'coeff', 'inc', 0.15),
          pmod('ar_eislanze', 'cooldown', 'add', 3),
          pmod('ar_eislanze', 'cost', 'add', 10),
        ],
      },
    },
  ),
  node('arfr_whiteout', 'Whiteout', 'mod', 3, [4, 3], 'cloud:frost', 'Blizzard: Radius +{v} m, Dauer +{v2} s.', {
    requires: ['arfr_blizzard'],
    previewAbility: 'ar_blizzard',
    v: { v: rk(0.4, 3), v2: rk(1, 3) },
    perRank: { abilityMods: [pmod('ar_blizzard', 'radius', 'add', 0.4), pmod('ar_blizzard', 'duration', 'add', 1)] },
  }),
  node(
    'arfr_zersplittern',
    'Zersplittern',
    'mechanic',
    1,
    [7, 3],
    'shard:frost',
    'Direkte Treffer deiner Fähigkeiten gegen eingefrorene Gegner lassen Eissplitter zerspringen: {v} % Waffenschaden als Frostschaden im Umkreis von {v2} m und {v3} Stapel Unterkühlung für alle Getroffenen (höchstens alle {v4} s).',
    {
      requires: ['arfr_raureif'],
      v: { v: [120], v2: [3], v3: [2], v4: [1] },
      atRank1: {
        triggers: [
          trig(
            'arfr_zersplittern',
            'onSkillHit',
            [
              { op: 'damage', coeff: 1.2, dtype: 'frost', target: 'aoeTarget', radius: 3, tags: ['frost', 'aoe', 'spell'], vfx: 'shatter_frost' },
              { op: 'status', status: 'chill', stacks: 2, target: 'aoeTarget', radius: 3 },
            ],
            { cond: { targetStatus: 'freeze' }, icd: 1 },
          ),
        ],
      },
    },
  ),

  // ── Tier 4 ────────────────────────────────────────────────────────────────
  node(
    'arfr_kaelteschock',
    'Kälteschock',
    'synergy',
    1,
    [1, 4],
    'link:frost',
    'Löst du eine Synergie oder Elementarreaktion aus, erhalten alle Gegner im Umkreis von {v} m um ihren Ort {v2} Stapel Unterkühlung und du erhältst {v3} Mana (höchstens alle {v4} s).',
    {
      requires: LANZE_FORM,
      requiresAny: true,
      v: { v: [4], v2: [3], v3: [12], v4: [4] },
      atRank1: {
        triggers: [
          trig(
            'arfr_kaelteschock',
            'onSynergy',
            [
              { op: 'status', status: 'chill', stacks: 3, target: 'aoeTarget', radius: 4 },
              { op: 'resource', amount: 12, target: 'self' },
            ],
            { icd: 4 },
          ),
        ],
      },
    },
  ),
  node(
    'arfr_pfad_winter',
    'Ewiger Winter',
    'branch',
    1,
    [3, 4],
    'snowflake:frost',
    'Deine Statuseffekte halten {v} % länger. Gegner, die du einfrierst, sind {v2} s lang verwundbar (+20 % erlittener Schaden aus allen Quellen). Schließt Splitterfrost aus.',
    {
      requires: ['arfr_whiteout'],
      exclusiveGroup: 'arfr_pfad',
      v: { v: [25], v2: [4] },
      atRank1: {
        stats: [add('statusDuration', 0.25)],
        triggers: [trig('arfr_pfad_winter', 'onStatusApplied', [{ op: 'status', status: 'vulnerable', duration: 4, target: 'target' }], { cond: { status: 'freeze' } })],
      },
    },
  ),
  node(
    'arfr_pfad_splitterfrost',
    'Splitterfrost',
    'branch',
    1,
    [5, 4],
    'crit:frost',
    'Frostfähigkeiten treffen mit {v} % höherer Chance kritisch. Kritische Frosttreffer schleudern Eissplitter: {v2} % Waffenschaden an allen Gegnern im Umkreis von {v3} m um das Ziel (höchstens alle {v4} s). Schließt Ewiger Winter aus.',
    {
      requires: ['arfr_whiteout'],
      exclusiveGroup: 'arfr_pfad',
      v: { v: [12], v2: [70], v3: [2.5], v4: [0.4] },
      atRank1: {
        abilityMods: [pmod('tag:frost', 'critBonus', 'add', 0.12)],
        triggers: [
          trig('arfr_pfad_splitterfrost', 'onCrit', [{ op: 'damage', coeff: 0.7, dtype: 'frost', target: 'aoeTarget', radius: 2.5, tags: ['frost', 'aoe', 'spell'], canCrit: false, vfx: 'shatter_frost' }], {
            cond: { dtype: 'frost' },
            icd: 0.4,
          }),
        ],
      },
    },
  ),
  node(
    'arfr_frostwacht',
    'Frostwacht',
    'coop',
    1,
    [7, 4],
    'duo:frost',
    'Solange dein Partner höchstens {v} m entfernt ist, erleidet ihr beide {v2} % weniger Schaden.',
    {
      requires: ['arfr_zersplittern'],
      v: { v: [8], v2: [8] },
      atRank1: {
        triggers: [
          trig(
            'arfr_frostwacht',
            'onInterval',
            [{ op: 'buff', id: 'arfr_frostwacht', name: 'Frostwacht', icon: 'duo:frost', stats: [more('damageTaken', -0.08)], duration: 1.5, target: 'allies' }],
            { interval: 1, cond: { partnerWithin: 8 } },
          ),
        ],
      },
    },
  ),

  // ── Tier 5 ────────────────────────────────────────────────────────────────
  node(
    'arfr_eisige_adern',
    'Eisige Adern',
    'mechanic',
    1,
    [1, 5],
    'mana:frost',
    'Frierst du einen Gegner ein, erhältst du {v} Mana und die Abklingzeit der Eislanze wird zurückgesetzt (höchstens alle {v2} s).',
    {
      requires: ['arfr_kaelteschock'],
      v: { v: [8], v2: [2] },
      atRank1: {
        triggers: [
          trig(
            'arfr_eisige_adern',
            'onStatusApplied',
            [
              { op: 'resource', amount: 8, target: 'self' },
              { op: 'cooldown', ability: 'ar_eislanze', pct: 1 },
            ],
            { cond: { status: 'freeze' }, icd: 2 },
          ),
        ],
      },
    },
  ),
  node(
    'arfr_nullpunkt',
    'Absoluter Nullpunkt',
    'ultimate',
    1,
    [4, 5],
    'snowflake:frost',
    'Schaltet die ultimative Fähigkeit Absoluter Nullpunkt frei: Alles in weitem Umkreis um dich erstarrt zu Eis.',
    { requires: PFAD, requiresAny: true, requiredLevel: 12, previewAbility: 'ar_absoluter_nullpunkt', atRank1: { grantAbilities: ['ar_absoluter_nullpunkt'] } },
  ),
  node(
    'arfr_eisgrab',
    'Eisgrab',
    'coop',
    1,
    [7, 5],
    'revive:frost',
    'Wird dein Partner kampfunfähig, gefrieren alle Gegner im Umkreis von {v} m um ihn {v2} s lang und du belebst {v4} s lang {v3} % schneller wieder.',
    {
      requires: ['arfr_frostwacht'],
      v: { v: [6], v2: [3], v3: [50], v4: [10] },
      atRank1: {
        triggers: [
          trig('arfr_eisgrab', 'onAllyDowned', [
            { op: 'status', status: 'freeze', duration: 3, target: 'aoeTarget', radius: 6 },
            { op: 'buff', id: 'arfr_eisgrab', name: 'Eisgrab', icon: 'revive:frost', stats: [add('reviveSpeed', 0.5)], duration: 10, target: 'self' },
          ]),
        ],
      },
    },
  ),

  // ── Tier 6 ────────────────────────────────────────────────────────────────
  node('arfr_ewiges_eis', 'Ewiges Eis', 'mod', 2, [4, 6], 'hourglass:frost', 'Absoluter Nullpunkt: Einfrieren +{v} s, Schaden +{v2} %.', {
    requires: ['arfr_nullpunkt'],
    previewAbility: 'ar_absoluter_nullpunkt',
    v: { v: rk(0.5, 2), v2: rk(15, 2) },
    perRank: { abilityMods: [pmod('ar_absoluter_nullpunkt', 'st_freeze_dur', 'add', 0.5), pmod('ar_absoluter_nullpunkt', 'coeff', 'inc', 0.15)] },
  }),
  node(
    'arfr_eisblock',
    'Eisblock',
    'mechanic',
    1,
    [7, 6],
    'crystal:frost',
    'Fällst du unter {v} % LP, hüllt dich ein Eisblock ein: Du bist {v2} s lang unverwundbar, wirst um {v3} % deiner maximalen LP geheilt und Gegner im Umkreis von {v5} m erhalten {v6} Stapel Unterkühlung (höchstens alle {v4} s).',
    {
      requires: ['arfr_eisgrab'],
      v: { v: [30], v2: [2.5], v3: [20], v4: [60], v5: [4], v6: [3] },
      atRank1: {
        triggers: [
          trig(
            'arfr_eisblock',
            'onLowHp',
            [
              { op: 'status', status: 'invulnerable', duration: 2.5, target: 'self' },
              { op: 'heal', pctMaxHp: 0.2, target: 'self', vfx: 'shield_frost' },
              { op: 'status', status: 'chill', stacks: 3, target: 'aoeSelf', radius: 4 },
            ],
            { cond: { hpBelow: 0.3 }, icd: 60 },
          ),
        ],
      },
    },
  ),

  // ── Tier 7 ────────────────────────────────────────────────────────────────
  node(
    'arfr_auge_des_sturms',
    'Auge des Sturms',
    'keystone',
    1,
    [3, 7],
    'tornado:frost',
    'Blizzard entsteht um dich herum, folgt dir und hält {v} s länger. Dafür bewegst du dich {v2} % langsamer und der Flimmerschritt verliert {v3} Aufladung.',
    {
      requires: ['arfr_nullpunkt'],
      requiredLevel: 30,
      v: { v: [3], v2: [12], v3: [1] },
      atRank1: {
        abilityMods: [aflag('ar_blizzard', 'follow'), pmod('ar_blizzard', 'duration', 'add', 3), pmod('ar_dash', 'charges', 'add', -1)],
        stats: [more('moveSpeed', -0.12)],
      },
    },
  ),
  node('arfr_meisterin_des_frosts', 'Meisterin des Frosts', 'mastery', 5, [5, 7], 'star:frost', 'Frostschaden +{v} %, Dauer deiner Statuseffekte +{v2} %.', {
    requires: ['arfr_ewiges_eis'],
    v: { v: rk(2, 5), v2: rk(2, 5) },
    perRank: { stats: [add('dmg_frost', 0.02), add('statusDuration', 0.02)] },
  }),
];

export const ARKANISTIN_FROST_TREE: TalentTreeDef = tree(
  {
    id: 'ar_frost',
    name: 'Frost',
    desc: 'Unterkühlen, Einfrieren und Zersplittern. Eislanze, Blizzard und die ultimative Fähigkeit Absoluter Nullpunkt.',
    kind: 'spec',
    specId: 'ar_frost',
    color: '#7fd4ff',
  },
  SPEC_TIERS,
  nodes,
);
