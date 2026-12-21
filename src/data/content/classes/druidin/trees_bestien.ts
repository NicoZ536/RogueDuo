/**
 * Druidin — specialisation tree 'dr_bestien' (node prefix drb_): summons and animal companions.
 * Tier y needs 2·y points in the tree; the second skill and the ultimate open one / three points earlier, so that
 * they can really be learned at their class level (8 / 12, GAME_DESIGN §2). Exclusive branches sit side by side on one tier.
 */
import type { TalentNode, TalentTreeDef } from '../../../types';
import { LEVEL_KEYSTONE, LEVEL_SKILL_1, LEVEL_SKILL_2, LEVEL_ULTIMATE, add, ownDamage, param, ranks } from './helpers';

const nodes: TalentNode[] = [
  // ── Tier 0 ────────────────────────────────────────────────────────────────
  {
    id: 'drb_rudelstaerke',
    name: 'Rudelstärke',
    desc: 'Deine Bestien und Geister verursachen {v} % mehr Schaden.',
    descValues: { v: ranks(3, 5) },
    icon: 'fang:nature',
    kind: 'passive',
    maxRank: 3,
    pos: { x: 3, y: 0 },
    perRank: { stats: [add('minionDamage', 0.05)] },
  },
  {
    id: 'drb_ruf_der_gefallenen',
    name: 'Ruf der Gefallenen',
    desc: 'Stirbt eine deiner Bestien, verkürzt sich die Abklingzeit von Bestienruf um {v} s und du erhältst {v2} Essenz.',
    descValues: { v: [4], v2: [10] },
    icon: 'horn:nature',
    kind: 'mechanic',
    maxRank: 1,
    pos: { x: 5, y: 0 },
    atRank1: {
      triggers: [
        {
          id: 'drb_ruf_der_gefallenen',
          on: 'onMinionDeath',
          cond: { abilityTag: 'beast' },
          effects: [
            { op: 'cooldown', ability: 'dr_bestienruf', seconds: 4 },
            { op: 'resource', amount: 10, target: 'self' },
          ],
        },
      ],
    },
  },

  // ── Tier 1 ────────────────────────────────────────────────────────────────
  {
    id: 'drb_zaehes_fell',
    name: 'Zähes Fell',
    desc: 'Deine Bestien und Geister haben {v} % mehr Leben.',
    descValues: { v: ranks(3, 8) },
    icon: 'leather:nature',
    kind: 'passive',
    maxRank: 3,
    pos: { x: 2, y: 1 },
    requiredPoints: 2,
    perRank: { stats: [add('minionHp', 0.08)] },
  },
  {
    id: 'drb_naturgeist',
    name: 'Naturgeist',
    desc: 'Schaltet die Fähigkeit Naturgeist frei: ein Geist, der dir folgt, Gegner beschießt und regelmäßig den am stärksten verletzten Verbündeten heilt.',
    icon: 'ghost:nature',
    kind: 'active',
    maxRank: 1,
    pos: { x: 4, y: 1 },
    requiredPoints: 2,
    requiredLevel: LEVEL_SKILL_1,
    atRank1: { grantAbilities: ['dr_naturgeist'] },
    previewAbility: 'dr_naturgeist',
  },

  // ── Tier 2 ────────────────────────────────────────────────────────────────
  {
    id: 'drb_geisterband',
    name: 'Geisterband',
    desc: 'Der Naturgeist heilt {v} % stärker und bleibt {v2} s länger.',
    descValues: { v: ranks(2, 20), v2: ranks(2, 5) },
    icon: 'link:soul',
    kind: 'mod',
    maxRank: 2,
    pos: { x: 3, y: 2 },
    requires: ['drb_naturgeist'],
    requiredPoints: 4,
    perRank: { abilityMods: [param('dr_naturgeist', 'healCoeff', 'inc', 0.2), param('dr_naturgeist', 'duration', 'add', 5)] },
    previewAbility: 'dr_naturgeist',
  },
  {
    id: 'drb_zwillingsgeist',
    name: 'Zwillingsgeist',
    desc: 'Naturgeist ruft {v} zusätzlichen Geist, der deinem Partner folgt. Jeder Geist heilt {v2} % schwächer.',
    descValues: { v: [1], v2: [30] },
    icon: 'clone:nature',
    kind: 'mod',
    maxRank: 1,
    pos: { x: 5, y: 2 },
    requires: ['drb_naturgeist'],
    requiredPoints: 4,
    atRank1: {
      abilityMods: [
        param('dr_naturgeist', 'count', 'add', 1),
        param('dr_naturgeist', 'capBonus', 'add', 1),
        param('dr_naturgeist', 'healCoeff', 'more', -0.3),
      ],
    },
    previewAbility: 'dr_naturgeist',
  },

  // ── Tier 3: branch "Jagdart" ──────────────────────────────────────────────
  {
    id: 'drb_alpha',
    name: 'Alphatier',
    desc: 'Du führst {v} Bestie weniger, aber deine Bestien verursachen {v2} % mehr Schaden, haben {v3} % mehr Leben und ihre Nahkampfangriffe treffen alle Gegner im Umkreis von 1,5 m um das Ziel.',
    descValues: { v: [1], v2: [40], v3: [40] },
    icon: 'wolf:gold',
    kind: 'branch',
    maxRank: 1,
    pos: { x: 3, y: 3 },
    requiredPoints: 6,
    exclusiveGroup: 'drb_jagdart',
    atRank1: {
      stats: [add('minionCount', -1), add('minionDamage', 0.4), add('minionHp', 0.4)],
      flags: ['dr_alpha'],
    },
  },
  {
    id: 'drb_schwarm',
    name: 'Schwarmjagd',
    desc: 'Du führst {v} Bestie mehr, aber jede verursacht {v2} % weniger Schaden. Jede Beschwörung erhöht den Schaden deiner Bestien {v3} s lang um {v4} % (bis zu {v5} Stapel).',
    descValues: { v: [1], v2: [10], v3: [6], v4: [5], v5: [4] },
    icon: 'raven:nature',
    kind: 'branch',
    maxRank: 1,
    pos: { x: 5, y: 3 },
    requiredPoints: 6,
    exclusiveGroup: 'drb_jagdart',
    atRank1: {
      stats: [add('minionCount', 1), add('minionDamage', -0.1)],
      triggers: [
        {
          id: 'drb_schwarm',
          on: 'onSummon',
          effects: [
            { op: 'buff', id: 'drb_schwarm', name: 'Schwarmjagd', stats: [add('minionDamage', 0.05)], duration: 6, maxStacks: 4, target: 'self', icon: 'raven:nature' },
          ],
        },
      ],
    },
  },

  // ── Tier 4 ────────────────────────────────────────────────────────────────
  {
    id: 'drb_jagdbefehl',
    name: 'Jagdbefehl',
    desc: 'Schaltet die Fähigkeit Jagdbefehl frei: Markiere ein Ziel – all deine Bestien springen es an und geraten in Raserei.',
    icon: 'target:nature',
    kind: 'active',
    maxRank: 1,
    pos: { x: 4, y: 4 },
    requiredPoints: 7,
    requiredLevel: LEVEL_SKILL_2,
    atRank1: { grantAbilities: ['dr_jagdbefehl'] },
    previewAbility: 'dr_jagdbefehl',
  },
  {
    id: 'drb_seelenjagd',
    name: 'Ruf der Seelenjagd',
    desc: 'Zündet eine Synergie, an der du beteiligt bist, erscheint {v} s lang ein zusätzlicher Geisterwolf, und ihr erhaltet {v2} Seelenenergie. Abklingzeit {v3} s.',
    descValues: { v: [8], v2: [4], v3: [10] },
    icon: 'duo:nature',
    kind: 'synergy',
    maxRank: 1,
    pos: { x: 7, y: 4 },
    requiredPoints: 8,
    atRank1: {
      triggers: [
        {
          id: 'drb_seelenjagd',
          on: 'onSynergy',
          icd: 10,
          effects: [
            { op: 'summon', summon: 'summon_wolf', count: 1, duration: 8, at: 'self' },
            { op: 'soulEnergy', amount: 4 },
          ],
        },
      ],
    },
  },

  // ── Tier 5 ────────────────────────────────────────────────────────────────
  {
    id: 'drb_reisszaehne',
    name: 'Reißzähne',
    desc: 'Jagdbefehl markiert {v} s länger, und der Ansprung deiner Bestien verursacht {v2} % mehr Schaden.',
    descValues: { v: ranks(2, 1), v2: ranks(2, 25) },
    icon: 'claw:physical',
    kind: 'mod',
    maxRank: 2,
    pos: { x: 3, y: 5 },
    requires: ['drb_jagdbefehl'],
    requiredPoints: 10,
    perRank: { abilityMods: [param('dr_jagdbefehl', 'markDuration', 'add', 1), param('dr_jagdbefehl', 'minionLeapCoeff', 'inc', 0.25)] },
    previewAbility: 'dr_jagdbefehl',
  },
  {
    id: 'drb_meutenrausch',
    name: 'Meutenrausch',
    desc: 'Jeder Kill (auch durch deine Bestien) gewährt {v} s lang {v2} % Bestienschaden und {v3} % Angriffstempo (bis zu {v4} Stapel).',
    descValues: { v: [5], v2: [6], v3: [3], v4: [5] },
    icon: 'rage:nature',
    kind: 'mechanic',
    maxRank: 1,
    pos: { x: 5, y: 5 },
    requiredPoints: 10,
    atRank1: {
      triggers: [
        {
          id: 'drb_meutenrausch',
          on: 'onKill',
          effects: [
            {
              op: 'buff',
              id: 'drb_meutenrausch',
              name: 'Meutenrausch',
              stats: [add('minionDamage', 0.06), add('attackSpeed', 0.03)],
              duration: 5,
              maxStacks: 5,
              target: 'self',
              icon: 'rage:nature',
            },
          ],
        },
      ],
    },
  },

  // ── Tier 6: branch "Bund" + co-op ─────────────────────────────────────────
  {
    id: 'drb_geisterbund',
    name: 'Geisterbund',
    desc: 'Stirbt eine deiner Bestien, kämpft sie {v} s lang als unverwundbarer Geist weiter und verursacht dabei {v2} % ihres Schadens.',
    descValues: { v: [6], v2: [50] },
    icon: 'ghost:soul',
    kind: 'branch',
    maxRank: 1,
    pos: { x: 3, y: 6 },
    requiredPoints: 11,
    exclusiveGroup: 'drb_bund',
    atRank1: {
      triggers: [
        {
          id: 'drb_geisterbund',
          on: 'onMinionDeath',
          cond: { abilityTag: 'beast' },
          effects: [{ op: 'script', id: 'dr_geisterbund', args: { duration: 6, damage: 0.5 } }],
        },
      ],
    },
  },
  {
    id: 'drb_opferbund',
    name: 'Opferbund',
    desc: 'Stirbt eine deiner Bestien, zerbirst sie in Dornen: {v} % Waffenschaden als Naturschaden im Umkreis von {v2} m. Verbündete werden um {v3} % ihrer maximalen LP geheilt.',
    descValues: { v: [120], v2: [3], v3: [4] },
    icon: 'explosion:nature',
    kind: 'branch',
    maxRank: 1,
    pos: { x: 5, y: 6 },
    requiredPoints: 11,
    exclusiveGroup: 'drb_bund',
    atRank1: {
      triggers: [
        {
          id: 'drb_opferbund',
          on: 'onMinionDeath',
          cond: { abilityTag: 'beast' },
          effects: [
            { op: 'damage', coeff: 1.2, dtype: 'nature', target: 'aoeTarget', radius: 3, tags: ['aoe', 'nature', 'thorns'], vfx: 'burst_nature_thorns' },
            { op: 'heal', pctMaxHp: 0.04, target: 'allies', vfx: 'heal_nature_small' },
          ],
        },
      ],
    },
  },
  {
    id: 'drb_treuer_waechter',
    name: 'Treuer Wächter',
    desc: 'Du belebst {v} % schneller wieder. Wird dein Partner kampfunfähig, erscheint bei ihm {v2} s lang ein Höhlenbär, der Gegner verspottet.',
    descValues: { v: [30], v2: [12] },
    icon: 'bear:nature',
    kind: 'coop',
    maxRank: 1,
    pos: { x: 7, y: 6 },
    requiredPoints: 11,
    atRank1: {
      stats: [add('reviveSpeed', 0.3)],
      triggers: [
        {
          id: 'drb_treuer_waechter',
          on: 'onAllyDowned',
          effects: [{ op: 'summon', summon: 'summon_baer', count: 1, duration: 12, at: 'target' }],
        },
      ],
    },
  },

  // ── Tier 7 ────────────────────────────────────────────────────────────────
  {
    id: 'drb_wilde_jagd',
    name: 'Wilde Jagd',
    desc: 'Schaltet die ultimative Fähigkeit Wilde Jagd frei: Dein Heulen ruft Wölfe, einen Bären und Raben zusätzlich zu deinem Rudel und stärkt alle Bestien.',
    icon: 'bear:nature',
    kind: 'ultimate',
    maxRank: 1,
    pos: { x: 4, y: 7 },
    requiredPoints: 11,
    requiredLevel: LEVEL_ULTIMATE,
    atRank1: { grantAbilities: ['dr_wilde_jagd'] },
    previewAbility: 'dr_wilde_jagd',
  },

  // ── Tier 8 ────────────────────────────────────────────────────────────────
  {
    id: 'drb_ewige_jagd',
    name: 'Ewige Jagd',
    desc: 'Wilde Jagd hält {v} s länger und ruft {v2} Raben mehr.',
    descValues: { v: ranks(2, 2), v2: ranks(2, 1) },
    icon: 'moon:nature',
    kind: 'mod',
    maxRank: 2,
    pos: { x: 4, y: 8 },
    requires: ['drb_wilde_jagd'],
    requiredPoints: 16,
    perRank: { abilityMods: [param('dr_wilde_jagd', 'duration', 'add', 2), param('dr_wilde_jagd', 'ravens', 'add', 1)] },
    previewAbility: 'dr_wilde_jagd',
  },

  // ── Tier 9: keystone + mastery ────────────────────────────────────────────
  {
    id: 'drb_eins_mit_dem_rudel',
    name: 'Eins mit dem Rudel',
    desc: 'Du führst {v} Bestien mehr, und deine Bestien verursachen {v2} % mehr Schaden. 20 % des Schadens, den du erleidest, tragen stattdessen deine Bestien. Dafür ist dein eigener Schaden um {v3} % verringert.',
    descValues: { v: [2], v2: [20], v3: [30] },
    icon: 'crown:gold',
    kind: 'keystone',
    maxRank: 1,
    pos: { x: 3, y: 9 },
    requires: ['drb_wilde_jagd'],
    requiredPoints: 18,
    requiredLevel: LEVEL_KEYSTONE,
    atRank1: {
      stats: [add('minionCount', 2), add('minionDamage', 0.2), ...ownDamage(-0.3)],
      flags: ['dr_pack_shares_damage'],
    },
  },
  {
    id: 'drb_herrin_der_meute',
    name: 'Herrin der Meute',
    desc: 'Deine Bestien und Geister verursachen {v} % mehr Schaden und haben {v2} % mehr Leben.',
    descValues: { v: ranks(5, 2), v2: ranks(5, 3) },
    icon: 'paw:gold',
    kind: 'mastery',
    maxRank: 5,
    pos: { x: 5, y: 9 },
    requires: ['drb_wilde_jagd'],
    requiredPoints: 18,
    perRank: { stats: [add('minionDamage', 0.02), add('minionHp', 0.03)] },
  },
];

export const DRUIDIN_BESTIEN_TREE: TalentTreeDef = {
  id: 'dr_bestien',
  name: 'Bestien',
  desc: 'Beschwörungen und Tierbegleiter: Führe ein Rudel aus Wölfen, Bär, Raben und Naturgeistern.',
  kind: 'spec',
  classId: 'druidin',
  specId: 'dr_bestien',
  pool: 'class',
  nodes,
  color: '#c9a25a',
};
