/**
 * Schatten — specialisation tree `sc_trickster` (20 nodes, prefix `sct_`).
 * Deception, teleportation and control: Doppelgänger variants, Rauchbombe, traps, ultimate Maskenball.
 */
import type { TalentNode, TalentTreeDef } from '../../../types';
import { LEVEL_KEYSTONE, LEVEL_SKILL_1, LEVEL_SKILL_2, LEVEL_ULTIMATE, SUMMON_DECOY, add, aflag, amod, more, trig } from './helpers';

const RP = [0, 2, 4, 7, 9, 12, 15, 18] as const;
const DECEPTION = 'sct_taeuschung';
const CONTROL = 'sct_kontrolle';

const NODES: TalentNode[] = [
  // ── Tier 0 ────────────────────────────────────────────────────────────────
  {
    id: 'sct_verschlagenheit',
    name: 'Verschlagenheit',
    desc: 'Deine Kontroll- und Schwächungseffekte halten {v} % länger an.',
    descValues: { v: [4, 8, 12] },
    icon: 'hourglass:shadow',
    kind: 'passive',
    maxRank: 3,
    pos: { x: 3, y: 0 },
    perRank: { stats: [add('statusDuration', 0.04)] },
  },
  {
    id: 'sct_fallensteller',
    name: 'Fallensteller',
    desc: 'Die Abklingzeit der Schattenfalle sinkt um {v} %. Auf Rang 3: {v2} zusätzliche Falle kann gleichzeitig liegen.',
    descValues: { v: [8, 16, 24], v2: [1, 1, 1] },
    icon: 'trap:shadow',
    kind: 'mod',
    maxRank: 3,
    pos: { x: 7, y: 0 },
    perRank: { abilityMods: [amod('sc_schattenfalle', 'cooldown', 'more', -0.08)] },
    atMax: { abilityMods: [amod('sc_schattenfalle', 'maxTraps', 'add', 1)] },
    previewAbility: 'sc_schattenfalle',
  },

  // ── Tier 1 ────────────────────────────────────────────────────────────────
  {
    id: 'sct_doppelgaenger',
    name: 'Doppelgänger',
    desc:
      'Schaltet die Fähigkeit Doppelgänger frei: Ein Trugbild zieht die Gegner auf sich, während du getarnt ' +
      'entkommst – und explodiert, wenn es fällt.',
    icon: 'clone:shadow',
    kind: 'active',
    maxRank: 1,
    pos: { x: 1, y: 1 },
    requiredPoints: RP[1],
    requiredLevel: LEVEL_SKILL_1,
    atRank1: { grantAbilities: ['sc_doppelgaenger'] },
    previewAbility: 'sc_doppelgaenger',
  },
  {
    id: 'sct_schattenwechsel',
    name: 'Schattenwechsel',
    desc:
      'Schattenschritt hinterlässt einen Schatten an deinem Ausgangspunkt. Drückst du die Taste innerhalb von ' +
      '{v} s erneut, kehrst du dorthin zurück.',
    descValues: { v: [4] },
    icon: 'swap:shadow',
    kind: 'mechanic',
    maxRank: 1,
    pos: { x: 4, y: 1 },
    requiredPoints: RP[1],
    atRank1: { abilityMods: [amod('sc_schattenschritt', 'recallWindow', 'add', 4)] },
    previewAbility: 'sc_schattenschritt',
  },
  {
    id: 'sct_desorientierung',
    name: 'Desorientierung',
    desc: 'Dein Dash blendet Gegner in {v} m um deinen Startpunkt für {v2} s (höchstens alle 3 s).',
    descValues: { v: [2.5], v2: [1.5] },
    icon: 'eye:shadow',
    kind: 'mechanic',
    maxRank: 1,
    pos: { x: 6, y: 1 },
    requiredPoints: RP[1],
    atRank1: {
      triggers: [
        trig(
          'sct_desorientierung',
          'onDash',
          [{ op: 'status', status: 'blind', duration: 1.5, target: 'aoeSelf', radius: 2.5 }],
          { icd: 3 },
        ),
      ],
    },
  },

  // ── Tier 2 ────────────────────────────────────────────────────────────────
  {
    id: 'sct_lebensechte_kopie',
    name: 'Lebensechte Kopie',
    desc: 'Der Doppelgänger hält {v} s länger, und seine Explosion verursacht {v2} % mehr Schaden.',
    descValues: { v: [1, 2, 3], v2: [10, 20, 30] },
    icon: 'mirror:shadow',
    kind: 'mod',
    maxRank: 3,
    pos: { x: 1, y: 2 },
    requires: ['sct_doppelgaenger'],
    requiredPoints: RP[2],
    perRank: {
      abilityMods: [amod('sc_doppelgaenger', 'duration', 'add', 1), amod('sc_doppelgaenger', 'explodeCoeff', 'inc', 0.1)],
    },
    previewAbility: 'sc_doppelgaenger',
  },
  {
    id: 'sct_rauchbombe',
    name: 'Rauchbombe',
    desc:
      'Schaltet die Fähigkeit Rauchbombe frei: Eine Rauchwolke blendet Gegner, schützt Verbündete und lässt ' +
      'dich verschwinden.',
    icon: 'cloud:shadow',
    kind: 'active',
    maxRank: 1,
    pos: { x: 4, y: 2 },
    requiredPoints: RP[2],
    requiredLevel: LEVEL_SKILL_2,
    atRank1: { grantAbilities: ['sc_rauchbombe'] },
    previewAbility: 'sc_rauchbombe',
  },

  // ── Tier 3: deception (exclusive Doppelgänger variants) ───────────────────
  {
    id: 'sct_sprengkopie',
    name: 'Sprengkopie',
    desc:
      'Täuschung (nur eine wählbar). Der Doppelgänger wird zur Sprengfalle: Er explodiert nach {v} s von selbst, ' +
      'verursacht {v2} % mehr Schaden, und die Explosion zählt für Synergien als Sprengstoff.',
    descValues: { v: [2.5], v2: [60] },
    icon: 'bomb:shadow',
    kind: 'branch',
    maxRank: 1,
    pos: { x: 0, y: 3 },
    requires: ['sct_lebensechte_kopie'],
    requiredPoints: RP[3],
    exclusiveGroup: DECEPTION,
    atRank1: {
      abilityMods: [
        aflag('sc_doppelgaenger', 'volatile'),
        amod('sc_doppelgaenger', 'fuse', 'add', 2.5),
        amod('sc_doppelgaenger', 'explodeCoeff', 'more', 0.6),
      ],
    },
    previewAbility: 'sc_doppelgaenger',
  },
  {
    id: 'sct_spiegelbild',
    name: 'Spiegelbild',
    desc:
      'Täuschung (nur eine wählbar). Der Doppelgänger verspottet nicht mehr, sondern ahmt deine Grundangriffe ' +
      'mit {v} % deines Schadens nach.',
    descValues: { v: [35] },
    icon: 'mirror:soul',
    kind: 'branch',
    maxRank: 1,
    pos: { x: 1, y: 3 },
    requires: ['sct_lebensechte_kopie'],
    requiredPoints: RP[3],
    exclusiveGroup: DECEPTION,
    atRank1: {
      abilityMods: [aflag('sc_doppelgaenger', 'mirror'), amod('sc_doppelgaenger', 'mirrorCoeff', 'add', 0.35)],
    },
    previewAbility: 'sc_doppelgaenger',
  },
  {
    id: 'sct_lockvogel',
    name: 'Lockvogel',
    desc:
      'Täuschung (nur eine wählbar). Der Doppelgänger hat {v} % mehr Leben, verspottet in {v2} m größerem ' +
      'Umkreis und schwächt Gegner, die ihn angreifen. Er explodiert nicht mehr.',
    descValues: { v: [150], v2: [4] },
    icon: 'taunt:shadow',
    kind: 'branch',
    maxRank: 1,
    pos: { x: 2, y: 3 },
    requires: ['sct_lebensechte_kopie'],
    requiredPoints: RP[3],
    exclusiveGroup: DECEPTION,
    atRank1: {
      abilityMods: [
        aflag('sc_doppelgaenger', 'bulwark'),
        amod('sc_doppelgaenger', 'hpPct', 'more', 1.5),
        amod('sc_doppelgaenger', 'tauntRadius', 'add', 4),
        amod('sc_doppelgaenger', 'explodeCoeff', 'more', -1),
      ],
    },
    previewAbility: 'sc_doppelgaenger',
  },

  // ── Tier 4 ────────────────────────────────────────────────────────────────
  {
    id: 'sct_nebelwand',
    name: 'Nebelwand',
    desc: 'Rauchbombe: +{v} m Radius und +{v2} s Dauer.',
    descValues: { v: [0.3, 0.6, 0.9], v2: [0.5, 1, 1.5] },
    icon: 'cloud:soul',
    kind: 'mod',
    maxRank: 3,
    pos: { x: 4, y: 4 },
    requires: ['sct_rauchbombe'],
    requiredPoints: RP[4],
    perRank: {
      abilityMods: [amod('sc_rauchbombe', 'radius', 'add', 0.3), amod('sc_rauchbombe', 'duration', 'add', 0.5)],
    },
    previewAbility: 'sc_rauchbombe',
  },
  {
    id: 'sct_komplize',
    name: 'Komplize',
    desc:
      'Rufst du einen Doppelgänger, während dein Partner höchstens 10 m entfernt ist, wird auch er {v} s getarnt ' +
      'und erhält 4 s lang einen Schild in Höhe von {v2} % seines maximalen Lebens.',
    descValues: { v: [1.5], v2: [8] },
    icon: 'handshake:shadow',
    kind: 'coop',
    maxRank: 1,
    pos: { x: 6, y: 4 },
    requiredPoints: RP[4],
    atRank1: {
      triggers: [
        trig(
          'sct_komplize',
          'onCast',
          [
            { op: 'status', status: 'stealth', duration: 1.5, target: 'partner' },
            { op: 'shield', pctMaxHp: 0.08, duration: 4, target: 'partner' },
          ],
          { cond: { abilityId: 'sc_doppelgaenger', partnerWithin: 10 } },
        ),
      ],
    },
  },

  // ── Tier 5: control (exclusive) + synergy ─────────────────────────────────
  {
    id: 'sct_trickreich',
    name: 'Trickreich',
    desc:
      'Löst du eine Synergie mit deinem Partner aus, wird Schattenfalle sofort bereit und du erhältst {v} % ' +
      'Ultimate-Ladung.',
    descValues: { v: [6] },
    icon: 'link:shadow',
    kind: 'synergy',
    maxRank: 1,
    pos: { x: 4, y: 5 },
    requiredPoints: RP[5],
    atRank1: {
      triggers: [
        trig('sct_trickreich', 'onSynergy', [
          { op: 'cooldown', ability: 'sc_schattenfalle', pct: 1 },
          { op: 'ultCharge', amount: 6, target: 'self' },
        ]),
      ],
    },
  },
  {
    id: 'sct_meister_der_verwirrung',
    name: 'Meister der Verwirrung',
    desc: 'Kontrolle (nur eine wählbar). Blendest du einen Gegner, wird er mit {v} % Chance zusätzlich {v2} s verwirrt.',
    descValues: { v: [35], v2: [2] },
    icon: 'spiral:arcane',
    kind: 'branch',
    maxRank: 1,
    pos: { x: 6, y: 5 },
    requiredPoints: RP[5],
    exclusiveGroup: CONTROL,
    atRank1: {
      triggers: [
        trig(
          'sct_meister_der_verwirrung',
          'onStatusApplied',
          [{ op: 'status', status: 'confuse', duration: 2, target: 'target' }],
          { cond: { status: 'blind' }, chance: 0.35 },
        ),
      ],
    },
  },
  {
    id: 'sct_puppenspieler',
    name: 'Puppenspieler',
    desc: 'Kontrolle (nur eine wählbar). Verwurzelst du einen Gegner, wird er zusätzlich {v} s lang verwundbar.',
    descValues: { v: [3] },
    icon: 'chain:shadow',
    kind: 'branch',
    maxRank: 1,
    pos: { x: 7, y: 5 },
    requiredPoints: RP[5],
    exclusiveGroup: CONTROL,
    atRank1: {
      triggers: [
        trig(
          'sct_puppenspieler',
          'onStatusApplied',
          [{ op: 'status', status: 'vulnerable', duration: 3, target: 'target' }],
          { cond: { status: 'root' } },
        ),
      ],
    },
  },

  // ── Tier 6 ────────────────────────────────────────────────────────────────
  {
    id: 'sct_seelentausch',
    name: 'Seelentausch',
    desc:
      'Belebst du deinen Partner wieder oder wirst du wiederbelebt, erscheinen {v} Doppelgänger und ihr seid ' +
      'beide {v2} s lang getarnt.',
    descValues: { v: [2], v2: [3] },
    icon: 'revive:shadow',
    kind: 'coop',
    maxRank: 1,
    pos: { x: 2, y: 6 },
    requiredPoints: RP[6],
    atRank1: {
      triggers: [
        trig('sct_seelentausch', 'onRevive', [
          { op: 'summon', summon: SUMMON_DECOY, count: 2, duration: 5, at: 'self' },
          { op: 'status', status: 'stealth', duration: 3, target: 'allies' },
        ]),
      ],
    },
  },
  {
    id: 'sct_maskenball',
    name: 'Maskenball',
    desc:
      'Schaltet das Ultimate Maskenball frei: Drei Schattenklone kämpfen an deiner Seite, die Gegner verlieren ' +
      'die Orientierung – und am Ende fliegt alles in die Luft.',
    icon: 'mask:shadow',
    kind: 'ultimate',
    maxRank: 1,
    pos: { x: 4, y: 6 },
    requiredPoints: RP[6],
    requiredLevel: LEVEL_ULTIMATE,
    atRank1: { grantAbilities: ['sc_maskenball'] },
    previewAbility: 'sc_maskenball',
  },
  {
    id: 'sct_fluchtkuenstler',
    name: 'Fluchtkünstler',
    desc:
      'Erleidest du Schaden, während dein Leben unter 50 % liegt, hinterlässt du einen Doppelgänger und wirst ' +
      '{v} s getarnt. Abklingzeit: {v2} s.',
    descValues: { v: [1.5], v2: [20] },
    icon: 'ghost:shadow',
    kind: 'mechanic',
    maxRank: 1,
    pos: { x: 6, y: 6 },
    requiredPoints: RP[6],
    atRank1: {
      triggers: [
        trig(
          'sct_fluchtkuenstler',
          'onDamaged',
          [
            { op: 'summon', summon: SUMMON_DECOY, count: 1, duration: 4, at: 'self' },
            { op: 'status', status: 'stealth', duration: 1.5, target: 'self' },
          ],
          { cond: { hpBelow: 0.5 }, icd: 20 },
        ),
      ],
    },
  },

  // ── Tier 7: mastery + keystone ────────────────────────────────────────────
  {
    id: 'sct_grossmeister',
    name: 'Großmeister der Täuschung',
    desc: 'Verringert alle Abklingzeiten um {v} %. Auf Rang 5: Jeder {v2}. Dash hinterlässt 3 s lang einen Doppelgänger.',
    descValues: { v: [1.5, 3, 4.5, 6, 7.5], v2: [3, 3, 3, 3, 3] },
    icon: 'crown:shadow',
    kind: 'mastery',
    maxRank: 5,
    pos: { x: 3, y: 7 },
    requiredPoints: RP[7],
    perRank: { stats: [add('cdr', 0.015)] },
    atMax: {
      triggers: [
        trig(
          'sct_grossmeister',
          'onDash',
          [{ op: 'summon', summon: SUMMON_DECOY, count: 1, duration: 3, at: 'self' }],
          { cond: { everyNth: 3 } },
        ),
      ],
    },
  },
  {
    id: 'sct_herr_der_masken',
    name: 'Herr der Masken',
    desc:
      'Du kannst {v} zusätzlichen Doppelgänger gleichzeitig halten, deine Beschwörungen verursachen {v2} % mehr ' +
      'Schaden und Doppelgänger lädt {v3} % schneller auf. Dafür verursachen deine eigenen Angriffe und Fähigkeiten {v4} % weniger Schaden.',
    descValues: { v: [1], v2: [50], v3: [30], v4: [15] },
    icon: 'mask:legendary',
    kind: 'keystone',
    maxRank: 1,
    pos: { x: 5, y: 7 },
    requiredPoints: RP[7],
    requiredLevel: LEVEL_KEYSTONE,
    atRank1: {
      // own attacks only: a `power` penalty would be inherited by the summons and eat a part of their bonus
      stats: [
        add('minionCount', 1),
        add('minionDamage', 0.5),
        more('dmgBasic', -0.15),
        more('dmgSkill', -0.15),
        more('dmgUltimate', -0.15),
      ],
      abilityMods: [amod('sc_doppelgaenger', 'cooldown', 'more', -0.3)],
    },
    previewAbility: 'sc_doppelgaenger',
  },
];

export const SCHATTEN_TRICKSTER_TREE: TalentTreeDef = {
  id: 'sc_trickster',
  name: 'Trickster',
  desc: 'Nichts ist, wie es scheint: Doppelgänger, Rauch, Fallen und Teleportation halten Gegner unter Kontrolle.',
  kind: 'spec',
  classId: 'schatten',
  specId: 'sc_trickster',
  pool: 'class',
  nodes: NODES,
  color: '#9a6be0',
};
