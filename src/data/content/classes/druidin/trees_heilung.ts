/**
 * Druidin — specialisation tree 'dr_heilung' (node prefix drh_): healing, support, protection.
 * Tier y needs 2·y points in the tree; the second skill and the ultimate open one / three points earlier, so that
 * they can really be learned at their class level (8 / 12, GAME_DESIGN §2). Exclusive branches sit side by side on one tier.
 */
import type { TalentNode, TalentTreeDef } from '../../../types';
import { LEVEL_KEYSTONE, LEVEL_SKILL_1, LEVEL_SKILL_2, LEVEL_ULTIMATE, add, flag, ownDamage, param, ranks } from './helpers';

const nodes: TalentNode[] = [
  // ── Tier 0 ────────────────────────────────────────────────────────────────
  {
    id: 'drh_sanfte_hand',
    name: 'Sanfte Hand',
    desc: 'Erhöht deine Heilung um {v} %.',
    descValues: { v: ranks(3, 4) },
    icon: 'hand:nature',
    kind: 'passive',
    maxRank: 3,
    pos: { x: 3, y: 0 },
    perRank: { stats: [add('healPower', 0.04)] },
  },
  {
    id: 'drh_morgentau',
    name: 'Morgentau',
    desc: 'Deine Heilungen hinterlassen auf dem Ziel {v} s lang Regeneration (höchstens einmal pro {v2} s).',
    descValues: { v: [3], v2: [6] },
    icon: 'regen:nature',
    kind: 'mechanic',
    maxRank: 1,
    pos: { x: 5, y: 0 },
    atRank1: {
      triggers: [
        { id: 'drh_morgentau', on: 'onHeal', icd: 6, effects: [{ op: 'status', status: 'regen', duration: 3, target: 'target' }] },
      ],
    },
  },

  // ── Tier 1 ────────────────────────────────────────────────────────────────
  {
    id: 'drh_weite_krone',
    name: 'Weite Krone',
    desc: 'Erhöht die Reichweite deiner Fähigkeiten um {v} % und die Größe deiner Flächen um {v2} %.',
    descValues: { v: ranks(3, 5), v2: ranks(3, 3) },
    icon: 'tree:nature',
    kind: 'passive',
    maxRank: 3,
    pos: { x: 2, y: 1 },
    requiredPoints: 2,
    perRank: { stats: [add('range', 0.05), add('areaSize', 0.03)] },
  },
  {
    id: 'drh_lebensbluete',
    name: 'Lebensblüte',
    desc: 'Schaltet die Fähigkeit Lebensblüte frei: eine Blüte, die deinen Partner über Zeit heilt und am Ende in einer Heilwelle erblüht.',
    icon: 'flower:nature',
    kind: 'active',
    maxRank: 1,
    pos: { x: 4, y: 1 },
    requiredPoints: 2,
    requiredLevel: LEVEL_SKILL_1,
    atRank1: { grantAbilities: ['dr_lebensbluete'] },
    previewAbility: 'dr_lebensbluete',
  },

  // ── Tier 2 ────────────────────────────────────────────────────────────────
  {
    id: 'drh_ueppige_bluete',
    name: 'Üppige Blüte',
    desc: 'Das Erblühen der Lebensblüte heilt {v} % stärker und reicht {v2} m weiter.',
    descValues: { v: ranks(3, 12), v2: ranks(3, 0.3) },
    icon: 'flower:gold',
    kind: 'mod',
    maxRank: 3,
    pos: { x: 3, y: 2 },
    requires: ['drh_lebensbluete'],
    requiredPoints: 4,
    perRank: {
      abilityMods: [param('dr_lebensbluete', 'bloomHealCoeff', 'inc', 0.12), param('dr_lebensbluete', 'bloomRadius', 'add', 0.3)],
    },
    previewAbility: 'dr_lebensbluete',
  },
  {
    id: 'drh_doppelbluete',
    name: 'Doppelblüte',
    desc: 'Lebensblüte erhält {v} zusätzliche Aufladung. Pflanzt du sie auf deinen Partner, wächst auch auf dir eine Blüte mit {v2} % der Wirkung.',
    descValues: { v: [1], v2: [50] },
    icon: 'duo:nature',
    kind: 'mod',
    maxRank: 1,
    pos: { x: 5, y: 2 },
    requires: ['drh_lebensbluete'],
    requiredPoints: 4,
    atRank1: { abilityMods: [param('dr_lebensbluete', 'charges', 'add', 1), param('dr_lebensbluete', 'selfShare', 'add', 0.5)] },
    previewAbility: 'dr_lebensbluete',
  },

  // ── Tier 3: branch "Blütenart" ────────────────────────────────────────────
  {
    id: 'drh_dornenbluete',
    name: 'Dornenblüte',
    desc: 'Das Erblühen der Lebensblüte trifft auch Gegner: {v} % Waffenschaden als Naturschaden und {v2} s Verwurzelung.',
    descValues: { v: [120], v2: [1] },
    icon: 'thorn:nature',
    kind: 'branch',
    maxRank: 1,
    pos: { x: 3, y: 3 },
    requires: ['drh_lebensbluete'],
    requiredPoints: 6,
    exclusiveGroup: 'drh_bluetenart',
    atRank1: { abilityMods: [param('dr_lebensbluete', 'bloomCoeff', 'add', 1.2), param('dr_lebensbluete', 'rootDuration', 'add', 1)] },
    previewAbility: 'dr_lebensbluete',
  },
  {
    id: 'drh_ewige_bluete',
    name: 'Ewige Blüte',
    desc: 'Die Lebensblüte erblüht nicht mehr. Stattdessen hält sie {v} % länger, heilt pro Sekunde {v2} % stärker, und jede andere Heilung von dir auf das Ziel setzt ihre Dauer zurück.',
    descValues: { v: [100], v2: [25] },
    icon: 'regen:gold',
    kind: 'branch',
    maxRank: 1,
    pos: { x: 5, y: 3 },
    requires: ['drh_lebensbluete'],
    requiredPoints: 6,
    exclusiveGroup: 'drh_bluetenart',
    atRank1: {
      abilityMods: [
        flag('dr_lebensbluete', 'ewige_bluete'),
        param('dr_lebensbluete', 'duration', 'more', 1),
        param('dr_lebensbluete', 'hotCoeff', 'inc', 0.25),
      ],
    },
    previewAbility: 'dr_lebensbluete',
  },

  // ── Tier 4 ────────────────────────────────────────────────────────────────
  {
    id: 'drh_rindenhaut',
    name: 'Rindenhaut',
    desc: 'Schaltet die Fähigkeit Rindenhaut frei: ein Rindenschild für deinen Partner (und zur Hälfte für dich), der Nahkampfangreifer mit Dornen straft.',
    icon: 'barrier:nature',
    kind: 'active',
    maxRank: 1,
    pos: { x: 4, y: 4 },
    requiredPoints: 7,
    requiredLevel: LEVEL_SKILL_2,
    atRank1: { grantAbilities: ['dr_rindenhaut'] },
    previewAbility: 'dr_rindenhaut',
  },
  {
    id: 'drh_seelenpflege',
    name: 'Seelenpflege',
    desc: 'Zündet eine Synergie, an der du beteiligt bist, werdet ihr beide um {v} % eurer maximalen LP geheilt, von {v2} Statuseffekt gereinigt und erhaltet {v3} Seelenenergie. Abklingzeit {v4} s.',
    descValues: { v: [6], v2: [1], v3: [3], v4: [6] },
    icon: 'duo:holy',
    kind: 'synergy',
    maxRank: 1,
    pos: { x: 7, y: 4 },
    requiredPoints: 8,
    atRank1: {
      triggers: [
        {
          id: 'drh_seelenpflege',
          on: 'onSynergy',
          icd: 6,
          effects: [
            { op: 'heal', pctMaxHp: 0.06, target: 'allies', vfx: 'heal_nature' },
            { op: 'cleanse', target: 'allies', count: 1 },
            { op: 'soulEnergy', amount: 3 },
          ],
        },
      ],
    },
  },

  // ── Tier 5 ────────────────────────────────────────────────────────────────
  {
    id: 'drh_eisenrinde',
    name: 'Eisenrinde',
    desc: 'Rindenhaut absorbiert {v} % mehr Schaden und hält {v2} s länger.',
    descValues: { v: ranks(3, 12), v2: ranks(3, 0.5) },
    icon: 'armor_up:nature',
    kind: 'mod',
    maxRank: 3,
    pos: { x: 3, y: 5 },
    requires: ['drh_rindenhaut'],
    requiredPoints: 10,
    perRank: {
      abilityMods: [
        param('dr_rindenhaut', 'shieldCoeff', 'inc', 0.12),
        param('dr_rindenhaut', 'shieldPct', 'inc', 0.12),
        param('dr_rindenhaut', 'duration', 'add', 0.5),
      ],
    },
    previewAbility: 'dr_rindenhaut',
  },
  {
    id: 'drh_splitternde_rinde',
    name: 'Splitternde Rinde',
    desc: 'Bricht Rindenhaut oder läuft sie aus, zersplittert die Rinde: {v} % Waffenschaden als Naturschaden an allen Gegnern im Umkreis von 3,5 m, Getroffene werden verlangsamt.',
    descValues: { v: [100] },
    icon: 'shard:nature',
    kind: 'mod',
    maxRank: 1,
    pos: { x: 5, y: 5 },
    requires: ['drh_rindenhaut'],
    requiredPoints: 10,
    atRank1: { abilityMods: [param('dr_rindenhaut', 'splinterCoeff', 'add', 1)] },
    previewAbility: 'dr_rindenhaut',
  },

  // ── Tier 6: branch "Berufung" + co-op ─────────────────────────────────────
  {
    id: 'drh_schildhueterin',
    name: 'Schildhüterin',
    desc: 'Deine Schilde sind {v} % stärker. Wirkst du eine Schild-Fähigkeit, erhaltet ihr beide {v2} s lang Standhaftigkeit.',
    descValues: { v: [15], v2: [4] },
    icon: 'shield:nature',
    kind: 'branch',
    maxRank: 1,
    pos: { x: 3, y: 6 },
    requiredPoints: 11,
    exclusiveGroup: 'drh_berufung',
    atRank1: {
      stats: [add('shieldPower', 0.15)],
      triggers: [
        {
          id: 'drh_schildhueterin',
          on: 'onCast',
          cond: { abilityTag: 'shield' },
          effects: [{ op: 'status', status: 'fortify', duration: 4, target: 'allies' }],
        },
      ],
    },
  },
  {
    id: 'drh_lebensspenderin',
    name: 'Lebensspenderin',
    desc: 'Deine Heilung ist um {v} % erhöht, und deine Heilungen können kritisch wirken (deine kritische Trefferchance, 150 % Wirkung).',
    descValues: { v: [10] },
    icon: 'heart:nature',
    kind: 'branch',
    maxRank: 1,
    pos: { x: 5, y: 6 },
    requiredPoints: 11,
    exclusiveGroup: 'drh_berufung',
    atRank1: {
      stats: [add('healPower', 0.1)],
      flags: ['dr_heal_crit'],
    },
  },
  {
    id: 'drh_letzter_fruehling',
    name: 'Letzter Frühling',
    desc: 'Wird dein Partner kampfunfähig, wächst bei ihm {v} s lang ein Heilkreis und du belebst {v2} s lang {v3} % schneller wieder. Nach einer Wiederbelebung erhaltet ihr beide einen Schild in Höhe von {v4} % eurer maximalen LP ({v5} s).',
    descValues: { v: [6], v2: [10], v3: [50], v4: [15], v5: [5] },
    icon: 'revive:holy',
    kind: 'coop',
    maxRank: 1,
    pos: { x: 7, y: 6 },
    requiredPoints: 11,
    atRank1: {
      triggers: [
        {
          id: 'drh_letzter_fruehling_downed',
          on: 'onAllyDowned',
          effects: [
            { op: 'zone', zone: 'dr_heilkreis_zone', at: 'partner', duration: 6 },
            { op: 'buff', id: 'drh_letzter_fruehling', name: 'Letzter Frühling', stats: [add('reviveSpeed', 0.5)], duration: 10, target: 'self', icon: 'revive:holy' },
          ],
        },
        {
          id: 'drh_letzter_fruehling_revive',
          on: 'onRevive',
          effects: [{ op: 'shield', pctMaxHp: 0.15, duration: 5, target: 'allies' }],
        },
      ],
    },
  },

  // ── Tier 7 ────────────────────────────────────────────────────────────────
  {
    id: 'drh_weltenbaum',
    name: 'Segen des Weltenbaums',
    desc: 'Schaltet die ultimative Fähigkeit Segen des Weltenbaums frei: ein Schössling, der euch sofort heilt, reinigt und in seinem Schatten schützt.',
    icon: 'tree:holy',
    kind: 'ultimate',
    maxRank: 1,
    pos: { x: 4, y: 7 },
    requiredPoints: 11,
    requiredLevel: LEVEL_ULTIMATE,
    atRank1: { grantAbilities: ['dr_weltenbaum'] },
    previewAbility: 'dr_weltenbaum',
  },

  // ── Tier 8 ────────────────────────────────────────────────────────────────
  {
    id: 'drh_ewiger_fruehling',
    name: 'Ewiger Frühling',
    desc: 'Segen des Weltenbaums hält {v} s länger und reicht {v2} % weiter.',
    descValues: { v: ranks(2, 1.5), v2: ranks(2, 10) },
    icon: 'sun:nature',
    kind: 'mod',
    maxRank: 2,
    pos: { x: 4, y: 8 },
    requires: ['drh_weltenbaum'],
    requiredPoints: 16,
    perRank: { abilityMods: [param('dr_weltenbaum', 'duration', 'add', 1.5), param('dr_weltenbaum', 'radius', 'inc', 0.1)] },
    previewAbility: 'dr_weltenbaum',
  },

  // ── Tier 9: keystone + mastery ────────────────────────────────────────────
  {
    id: 'drh_hueterin_des_lebens',
    name: 'Hüterin des Lebens',
    desc: 'Deine Heilung ist um {v} % und deine Schilde sind um {v2} % erhöht. Deine Heilungen gewähren dem Ziel {v3} s lang Macht (höchstens einmal pro {v4} s). Dafür ist dein eigener Schaden um {v5} % verringert.',
    descValues: { v: [30], v2: [20], v3: [4], v4: [4], v5: [25] },
    icon: 'halo:nature',
    kind: 'keystone',
    maxRank: 1,
    pos: { x: 3, y: 9 },
    requires: ['drh_weltenbaum'],
    requiredPoints: 18,
    requiredLevel: LEVEL_KEYSTONE,
    atRank1: {
      stats: [add('healPower', 0.3), add('shieldPower', 0.2), ...ownDamage(-0.25)],
      triggers: [
        { id: 'drh_hueterin_des_lebens', on: 'onHeal', icd: 4, effects: [{ op: 'status', status: 'might', duration: 4, target: 'target' }] },
      ],
    },
  },
  {
    id: 'drh_quell_der_ewigkeit',
    name: 'Quell der Ewigkeit',
    desc: 'Erhöht deine Heilung um {v} % und deine Essenzregeneration um {v2} pro Sekunde.',
    descValues: { v: ranks(5, 2), v2: ranks(5, 0.2) },
    icon: 'chalice:nature',
    kind: 'mastery',
    maxRank: 5,
    pos: { x: 5, y: 9 },
    requires: ['drh_weltenbaum'],
    requiredPoints: 18,
    perRank: { stats: [add('healPower', 0.02), add('resourceRegen', 0.2)] },
  },
];

export const DRUIDIN_HEILUNG_TREE: TalentTreeDef = {
  id: 'dr_heilung',
  name: 'Heilung',
  desc: 'Heilung, Unterstützung und Schutz: Lebensblüten, Rindenschilde und der Weltenbaum halten dein Duo am Leben.',
  kind: 'spec',
  classId: 'druidin',
  specId: 'dr_heilung',
  pool: 'class',
  nodes,
  color: '#9fe8b0',
};
