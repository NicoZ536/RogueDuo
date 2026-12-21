/**
 * Schatten — general class tree `schatten_class` (29 nodes, prefix `scc_`).
 * Themes: ambush, critical hits, focus economy, weapon styles, two extra skills, partner play.
 *
 * Authoring convention (all Schatten trees): `perRank` only holds stats and numeric ability mods (value × rank);
 * triggers, flags and grants live in `atRank1` / `atMax` with fixed numbers.
 */
import type { TalentNode, TalentTreeDef } from '../../../types';
import { LEVEL_KEYSTONE, PROJ_KNIFE, add, amod, more, trig } from './helpers';

/** Points that must be spent in this tree per tier (y). */
const RP = [0, 3, 6, 10, 14, 18, 22, 27, 32, 38] as const;
const WEAPON_STYLE = 'scc_waffenstil';

const NODES: TalentNode[] = [
  // ── Tier 0 ────────────────────────────────────────────────────────────────
  {
    id: 'scc_scharfe_klingen',
    name: 'Scharfe Klingen',
    desc: 'Erhöht deine kritische Trefferchance um {v} %.',
    descValues: { v: [1.2, 2.4, 3.6, 4.8, 6] },
    icon: 'crit:physical',
    kind: 'passive',
    maxRank: 5,
    pos: { x: 2, y: 0 },
    perRank: { stats: [add('critChance', 0.012)] },
  },
  {
    id: 'scc_leichtfuessig',
    name: 'Leichtfüßig',
    desc:
      'Erhöht dein Bewegungstempo um {v} %. Auf Rang 3: Nach einem Dash bewegst du dich 1,5 s lang zusätzlich ' +
      '{v2} % schneller.',
    descValues: { v: [2, 4, 6], v2: [15, 15, 15] },
    icon: 'footsteps:shadow',
    kind: 'passive',
    maxRank: 3,
    pos: { x: 4, y: 0 },
    perRank: { stats: [add('moveSpeed', 0.02)] },
    atMax: {
      triggers: [
        trig('scc_leichtfuessig_dash', 'onDash', [
          {
            op: 'buff',
            id: 'scc_leichtfuessig',
            name: 'Leichtfüßig',
            stats: [add('moveSpeed', 0.15)],
            duration: 1.5,
            maxStacks: 1,
            target: 'self',
            icon: 'speed:shadow',
          },
        ]),
      ],
    },
  },
  {
    id: 'scc_fokussiert',
    name: 'Fokussiert',
    desc: 'Erhöht deine Fokus-Regeneration um {v} pro Sekunde.',
    descValues: { v: [0.8, 1.6, 2.4] },
    icon: 'focus:gold',
    kind: 'passive',
    maxRank: 3,
    pos: { x: 6, y: 0 },
    perRank: { stats: [add('resourceRegen', 0.8)] },
  },

  // ── Tier 1 ────────────────────────────────────────────────────────────────
  {
    id: 'scc_hinterhaeltig',
    name: 'Hinterhältig',
    desc: 'Hinterhalte verursachen zusätzlich {v} % mehr Schaden.',
    descValues: { v: [6, 12, 18] },
    icon: 'stealth:shadow',
    kind: 'mechanic',
    maxRank: 3,
    pos: { x: 2, y: 1 },
    requires: ['scc_scharfe_klingen'],
    requiredPoints: RP[1],
    perRank: { abilityMods: [amod('sc_dash', 'ambushBonus', 'add', 0.06)] },
    previewAbility: 'sc_dash',
  },
  {
    id: 'scc_nachsetzen',
    name: 'Nachsetzen',
    desc: 'Tötungen verkürzen die Abklingzeit deines Dash um {v} s (höchstens einmal pro Sekunde).',
    descValues: { v: [1.5] },
    icon: 'dash:physical',
    kind: 'mechanic',
    maxRank: 1,
    pos: { x: 4, y: 1 },
    requires: ['scc_leichtfuessig'],
    requiredPoints: RP[1],
    atRank1: {
      triggers: [trig('scc_nachsetzen', 'onKill', [{ op: 'cooldown', ability: 'sc_dash', seconds: 1.5 }], { icd: 1 })],
    },
  },
  {
    id: 'scc_fokusfluss',
    name: 'Fokusfluss',
    desc: 'Kritische Treffer gewähren {v} Fokus (höchstens alle 0,4 s).',
    descValues: { v: [3] },
    icon: 'energy:gold',
    kind: 'passive',
    maxRank: 1,
    pos: { x: 6, y: 1 },
    requires: ['scc_fokussiert'],
    requiredPoints: RP[1],
    atRank1: {
      triggers: [trig('scc_fokusfluss', 'onCrit', [{ op: 'resource', amount: 3, target: 'self' }], { icd: 0.4 })],
    },
  },

  // ── Tier 2 ────────────────────────────────────────────────────────────────
  {
    id: 'scc_klingenfaecher',
    name: 'Klingenfächer',
    desc:
      'Schaltet die Fähigkeit Klingenfächer frei: ein Fächer aus Wurfmessern, der Gegnergruppen auf Distanz ' +
      'zerschneidet.',
    icon: 'daggers:shadow',
    kind: 'active',
    maxRank: 1,
    pos: { x: 1, y: 2 },
    requiredPoints: RP[2],
    atRank1: { grantAbilities: ['sc_klingenfaecher'] },
    previewAbility: 'sc_klingenfaecher',
  },
  {
    id: 'scc_schattenmantel',
    name: 'Schattenmantel',
    desc:
      'Erhöht deine Ausweichchance um {v} %. Nach dem Ausweichen erhältst du 3 s lang {v2} % kritische ' +
      'Trefferchance.',
    descValues: { v: [2, 4, 6], v2: [10, 10, 10] },
    icon: 'cloak:shadow',
    kind: 'passive',
    maxRank: 3,
    pos: { x: 3, y: 2 },
    requiredPoints: RP[2],
    perRank: { stats: [add('dodge', 0.02)] },
    atRank1: {
      triggers: [
        trig('scc_schattenmantel', 'onDodge', [
          {
            op: 'buff',
            id: 'scc_schattenmantel',
            name: 'Schattenmantel',
            stats: [add('critChance', 0.1)],
            duration: 3,
            maxStacks: 1,
            target: 'self',
            icon: 'cloak:shadow',
          },
        ]),
      ],
    },
  },
  {
    id: 'scc_verschwinden',
    name: 'Verschwinden',
    desc:
      'Schaltet die Fähigkeit Verschwinden frei: Du wirst kurz unsichtbar, schüttelst Beeinträchtigungen ab und ' +
      'schlägst aus der Tarnung mit einem Hinterhalt zu.',
    icon: 'stealth:shadow',
    kind: 'active',
    maxRank: 1,
    pos: { x: 5, y: 2 },
    requiredPoints: RP[2],
    atRank1: { grantAbilities: ['sc_verschwinden'] },
    previewAbility: 'sc_verschwinden',
  },
  {
    id: 'scc_praezision',
    name: 'Präzision',
    desc: 'Erhöht deinen kritischen Schaden um {v} %.',
    descValues: { v: [4, 8, 12, 16, 20] },
    icon: 'crosshair:physical',
    kind: 'passive',
    maxRank: 5,
    pos: { x: 7, y: 2 },
    requiredPoints: RP[2],
    perRank: { stats: [add('critDamage', 0.04)] },
  },

  // ── Tier 3: weapon style (exclusive) ──────────────────────────────────────
  {
    id: 'scc_stil_dolche',
    name: 'Dolchtanz',
    desc:
      'Waffenstil (nur einer wählbar). Zwillingsstiche: {v} % kürzere Erholzeit, und der Abschlussstich ' +
      'verursacht {v2} zusätzlichen Blutungsstapel.',
    descValues: { v: [15], v2: [1] },
    icon: 'daggers:blood',
    kind: 'branch',
    maxRank: 1,
    pos: { x: 3, y: 3 },
    requiredPoints: RP[3],
    exclusiveGroup: WEAPON_STYLE,
    atRank1: {
      abilityMods: [
        amod('sc_basic_dolche', 'recover', 'more', -0.15),
        amod('sc_basic_dolche', 'finisherBleedStacks', 'add', 1),
      ],
    },
    previewAbility: 'sc_basic_dolche',
  },
  {
    id: 'scc_stil_katanas',
    name: 'Klingenwirbel',
    desc:
      'Waffenstil (nur einer wählbar). Mondsichel: Der dritte Hieb verursacht {v} % mehr Schaden, und alle Hiebe ' +
      'reichen {v2} m weiter.',
    descValues: { v: [25], v2: [0.5] },
    icon: 'katana:shadow',
    kind: 'branch',
    maxRank: 1,
    pos: { x: 4, y: 3 },
    requiredPoints: RP[3],
    exclusiveGroup: WEAPON_STYLE,
    atRank1: {
      abilityMods: [
        amod('sc_basic_katanas', 'finisherCoeff', 'inc', 0.25),
        amod('sc_basic_katanas', 'range', 'add', 0.5),
      ],
    },
    previewAbility: 'sc_basic_katanas',
  },
  {
    id: 'scc_stil_armbrust',
    name: 'Scharfschütze',
    desc:
      'Waffenstil (nur einer wählbar). Bolzenschuss: Der Explosionsbolzen kommt {v} Schuss früher (jeder dritte ' +
      'statt jeder vierte), und die Reichweite steigt um {v2} m.',
    descValues: { v: [1], v2: [2] },
    icon: 'crossbow:shadow',
    kind: 'branch',
    maxRank: 1,
    pos: { x: 5, y: 3 },
    requiredPoints: RP[3],
    exclusiveGroup: WEAPON_STYLE,
    atRank1: {
      abilityMods: [amod('sc_basic_armbrust', 'everyNth', 'add', -1), amod('sc_basic_armbrust', 'range', 'add', 2)],
    },
    previewAbility: 'sc_basic_armbrust',
  },

  // ── Tier 4 ────────────────────────────────────────────────────────────────
  {
    id: 'scc_klingenregen',
    name: 'Klingenregen',
    desc: 'Klingenfächer schleudert {v} zusätzliche Wurfmesser.',
    descValues: { v: [1, 2] },
    icon: 'daggers:physical',
    kind: 'mod',
    maxRank: 2,
    pos: { x: 1, y: 4 },
    requires: ['scc_klingenfaecher'],
    requiredPoints: RP[4],
    perRank: { abilityMods: [amod('sc_klingenfaecher', 'count', 'add', 1)] },
    previewAbility: 'sc_klingenfaecher',
  },
  {
    id: 'scc_blutgier',
    name: 'Blutgier',
    desc:
      'Kritische Treffer gegen blutende Gegner heilen dich um {v} % deines maximalen Lebens (höchstens einmal ' +
      'pro Sekunde).',
    descValues: { v: [1.5] },
    icon: 'blood:blood',
    kind: 'mechanic',
    maxRank: 1,
    pos: { x: 3, y: 4 },
    requiredPoints: RP[4],
    atRank1: {
      triggers: [
        trig('scc_blutgier', 'onCrit', [{ op: 'heal', pctMaxHp: 0.015, target: 'self', vfx: 'heal_blood' }], {
          cond: { targetStatus: 'bleed' },
          icd: 1,
        }),
      ],
    },
  },
  {
    id: 'scc_schattenschleier',
    name: 'Schattenschleier',
    desc: 'Verschwinden hält {v} s länger an, und seine Abklingzeit sinkt um {v2} %.',
    descValues: { v: [0.5, 1], v2: [8, 16] },
    icon: 'cloak:shadow',
    kind: 'mod',
    maxRank: 2,
    pos: { x: 5, y: 4 },
    requires: ['scc_verschwinden'],
    requiredPoints: RP[4],
    perRank: {
      abilityMods: [amod('sc_verschwinden', 'duration', 'add', 0.5), amod('sc_verschwinden', 'cooldown', 'more', -0.08)],
    },
    previewAbility: 'sc_verschwinden',
  },
  {
    id: 'scc_gemeinsame_jagd',
    name: 'Gemeinsame Jagd',
    desc:
      'Ist dein Partner höchstens 8 m entfernt, erhältst du {v2} % kritische Trefferchance. Außerdem gewinnt ihr ' +
      '{v} % mehr Seelenenergie (der höhere Bonus von euch beiden zählt).',
    descValues: { v: [3, 6, 9], v2: [5, 5, 5] },
    icon: 'duo:soul',
    kind: 'coop',
    maxRank: 3,
    pos: { x: 7, y: 4 },
    requiredPoints: RP[4],
    perRank: { stats: [add('soulGain', 0.03)] },
    atRank1: {
      triggers: [
        trig(
          'scc_gemeinsame_jagd',
          'onInterval',
          [
            {
              op: 'buff',
              id: 'scc_gemeinsame_jagd',
              name: 'Gemeinsame Jagd',
              stats: [add('critChance', 0.05)],
              duration: 1.5,
              maxStacks: 1,
              target: 'self',
              icon: 'duo:soul',
            },
          ],
          { interval: 1, cond: { partnerWithin: 8 } },
        ),
      ],
    },
  },

  // ── Tier 5 ────────────────────────────────────────────────────────────────
  {
    id: 'scc_doppelsprung',
    name: 'Doppelsprung',
    desc: 'Dein Dash erhält {v} zusätzliche Aufladung.',
    descValues: { v: [1] },
    icon: 'dash:shadow',
    kind: 'mechanic',
    maxRank: 1,
    pos: { x: 4, y: 5 },
    requiredPoints: RP[5],
    atRank1: { abilityMods: [amod('sc_dash', 'charges', 'add', 1)] },
    previewAbility: 'sc_dash',
  },
  {
    id: 'scc_gezinkte_karten',
    name: 'Gezinkte Karten',
    desc: 'Beim Einsatz einer Fähigkeit erhältst du mit {v} % Chance {v2} Fokus zurück.',
    descValues: { v: [20], v2: [18] },
    icon: 'dice:gold',
    kind: 'mechanic',
    maxRank: 1,
    pos: { x: 6, y: 5 },
    requiredPoints: RP[5],
    atRank1: {
      triggers: [
        trig('scc_gezinkte_karten', 'onCast', [{ op: 'resource', amount: 18, target: 'self' }], { chance: 0.2 }),
      ],
    },
  },

  // ── Tier 6 ────────────────────────────────────────────────────────────────
  {
    id: 'scc_schwachpunkt',
    name: 'Schwachpunkt',
    desc: 'Kritische Treffer machen das Ziel {v} s lang verwundbar (höchstens alle {v2} s).',
    descValues: { v: [3], v2: [6] },
    icon: 'armor_down:physical',
    kind: 'mechanic',
    maxRank: 1,
    pos: { x: 1, y: 6 },
    requiredPoints: RP[6],
    atRank1: {
      triggers: [
        trig('scc_schwachpunkt', 'onCrit', [{ op: 'status', status: 'vulnerable', duration: 3, target: 'target' }], {
          icd: 6,
        }),
      ],
    },
  },
  {
    id: 'scc_rueckendeckung',
    name: 'Rückendeckung',
    desc:
      'Dashst du, während dein Partner höchstens 5 m entfernt ist, erhält er {v2} s lang einen Schild in Höhe ' +
      'von {v} % seines maximalen Lebens (höchstens alle 6 s).',
    descValues: { v: [6], v2: [4] },
    icon: 'shield:soul',
    kind: 'coop',
    maxRank: 1,
    pos: { x: 3, y: 6 },
    requiredPoints: RP[6],
    atRank1: {
      triggers: [
        trig(
          'scc_rueckendeckung',
          'onDash',
          [{ op: 'shield', pctMaxHp: 0.06, duration: 4, target: 'partner' }],
          { cond: { partnerWithin: 5 }, icd: 6 },
        ),
      ],
    },
  },
  {
    id: 'scc_fluchtinstinkt',
    name: 'Fluchtinstinkt',
    desc:
      'Fällst du unter 30 % Leben, wirst du {v} s getarnt und eine Beeinträchtigung wird entfernt. ' +
      'Abklingzeit: {v2} s.',
    descValues: { v: [2], v2: [45] },
    icon: 'heart_broken:shadow',
    kind: 'mechanic',
    maxRank: 1,
    pos: { x: 5, y: 6 },
    requiredPoints: RP[6],
    atRank1: {
      triggers: [
        trig(
          'scc_fluchtinstinkt',
          'onLowHp',
          [
            { op: 'status', status: 'stealth', duration: 2, target: 'self' },
            { op: 'cleanse', target: 'self', count: 1 },
          ],
          { cond: { hpBelow: 0.3 }, icd: 45 },
        ),
      ],
    },
  },
  {
    id: 'scc_kaltbluetig',
    name: 'Kaltblütig',
    desc: 'Verringert alle Abklingzeiten um {v} %.',
    descValues: { v: [2, 4, 6] },
    icon: 'hourglass:frost',
    kind: 'passive',
    maxRank: 3,
    pos: { x: 7, y: 6 },
    requiredPoints: RP[6],
    perRank: { stats: [add('cdr', 0.02)] },
  },

  // ── Tier 7 ────────────────────────────────────────────────────────────────
  {
    id: 'scc_seelenjaeger',
    name: 'Seelenjäger',
    desc:
      'Löst du eine Synergie mit deinem Partner aus, wird Schattenschritt sofort bereit und du erhältst {v} Fokus.',
    descValues: { v: [25] },
    icon: 'link:soul',
    kind: 'synergy',
    maxRank: 1,
    pos: { x: 2, y: 7 },
    requiredPoints: RP[7],
    atRank1: {
      triggers: [
        trig('scc_seelenjaeger', 'onSynergy', [
          { op: 'cooldown', ability: 'sc_schattenschritt', pct: 1 },
          { op: 'resource', amount: 25, target: 'self' },
        ]),
      ],
    },
  },
  {
    id: 'scc_klingensturm',
    name: 'Klingensturm',
    desc:
      'Jeder {v}. Treffer mit Grundangriffen schleudert 3 Wurfmesser auf das Ziel, die je {v2} % Waffenschaden ' +
      'verursachen.',
    descValues: { v: [5], v2: [35] },
    icon: 'spin:physical',
    kind: 'mechanic',
    maxRank: 1,
    pos: { x: 4, y: 7 },
    requiredPoints: RP[7],
    atRank1: {
      triggers: [
        trig(
          'scc_klingensturm',
          'onBasicHit',
          [
            {
              op: 'projectile',
              proj: PROJ_KNIFE,
              count: 3,
              spreadDeg: 24,
              coeff: 0.35,
              dtype: 'physical',
              aim: 'target',
              tags: ['ranged', 'projectile'],
            },
          ],
          { cond: { everyNth: 5 } },
        ),
      ],
    },
  },

  // ── Tier 8 ────────────────────────────────────────────────────────────────
  {
    id: 'scc_retter_im_schatten',
    name: 'Retter im Schatten',
    desc:
      'Geht dein Partner zu Boden, wirst du {v} s getarnt, dein Dash wird sofort bereit und du belebst 8 s lang ' +
      '{v2} % schneller wieder.',
    descValues: { v: [3], v2: [50] },
    icon: 'revive:soul',
    kind: 'coop',
    maxRank: 1,
    pos: { x: 3, y: 8 },
    requiredPoints: RP[8],
    atRank1: {
      triggers: [
        trig('scc_retter_im_schatten', 'onAllyDowned', [
          { op: 'status', status: 'stealth', duration: 3, target: 'self' },
          { op: 'cooldown', ability: 'sc_dash', pct: 1 },
          {
            op: 'buff',
            id: 'scc_retter_im_schatten',
            name: 'Retter im Schatten',
            stats: [add('reviveSpeed', 0.5)],
            duration: 8,
            maxStacks: 1,
            target: 'self',
            icon: 'revive:soul',
          },
        ]),
      ],
    },
  },
  {
    id: 'scc_toedliche_eleganz',
    name: 'Tödliche Eleganz',
    desc:
      'Tötungen gewähren 4 s lang {v} % Angriffstempo und {v2} % Bewegungstempo (bis zu 4-fach stapelbar).',
    descValues: { v: [5], v2: [3] },
    icon: 'wing:shadow',
    kind: 'mechanic',
    maxRank: 1,
    pos: { x: 5, y: 8 },
    requiredPoints: RP[8],
    atRank1: {
      triggers: [
        trig('scc_toedliche_eleganz', 'onKill', [
          {
            op: 'buff',
            id: 'scc_toedliche_eleganz',
            name: 'Tödliche Eleganz',
            stats: [add('attackSpeed', 0.05), add('moveSpeed', 0.03)],
            duration: 4,
            maxStacks: 4,
            target: 'self',
            icon: 'wing:shadow',
          },
        ]),
      ],
    },
  },

  // ── Tier 9: mastery + keystone ────────────────────────────────────────────
  {
    id: 'scc_meister_der_schatten',
    name: 'Meister der Schatten',
    desc: 'Erhöht deinen Schaden um {v} %. Auf Rang 5: Du beginnst jeden Raum {v2} s lang getarnt.',
    descValues: { v: [1.5, 3, 4.5, 6, 7.5], v2: [3, 3, 3, 3, 3] },
    icon: 'eclipse:shadow',
    kind: 'mastery',
    maxRank: 5,
    pos: { x: 3, y: 9 },
    requiredPoints: RP[9],
    perRank: { stats: [add('power', 0.015)] },
    atMax: {
      triggers: [
        trig('scc_meister_der_schatten', 'onRoomStart', [
          { op: 'status', status: 'stealth', duration: 3, target: 'self' },
        ]),
      ],
    },
  },
  {
    id: 'scc_messers_schneide',
    name: 'Tanz auf Messers Schneide',
    desc:
      'Solange dein Leben unter 50 % liegt, verursachst du {v} % mehr Schaden und weichst {v2} % häufiger aus. ' +
      'Dafür wirkt jede Heilung auf dich um {v3} % schwächer.',
    descValues: { v: [20], v2: [15], v3: [30] },
    icon: 'heart_broken:blood',
    kind: 'keystone',
    maxRank: 1,
    pos: { x: 5, y: 9 },
    requiredPoints: RP[9],
    requiredLevel: LEVEL_KEYSTONE,
    atRank1: {
      stats: [more('healTaken', -0.3)],
      triggers: [
        trig(
          'scc_messers_schneide',
          'onInterval',
          [
            {
              op: 'buff',
              id: 'scc_messers_schneide',
              name: 'Tanz auf Messers Schneide',
              stats: [add('power', 0.2), add('dodge', 0.15)],
              duration: 1,
              maxStacks: 1,
              target: 'self',
              icon: 'heart_broken:blood',
            },
          ],
          { interval: 0.5, cond: { hpBelow: 0.5 } },
        ),
      ],
    },
  },
];

export const SCHATTEN_CLASS_TREE: TalentTreeDef = {
  id: 'schatten_class',
  name: 'Pfad des Schattens',
  desc:
    'Allgemeine Künste des Schattens: Hinterhalte, kritische Treffer, Fokus, Waffenstile und das Zusammenspiel ' +
    'mit dem Seelenpartner.',
  kind: 'class',
  classId: 'schatten',
  pool: 'class',
  nodes: NODES,
  color: '#7d5bd0',
};
