/**
 * Druidin — specialisation tree 'dr_natur' (node prefix drn_): plants, roots, area control.
 * Tier y needs 2·y points in the tree; the second skill and the ultimate open one / three points earlier, so that
 * they can really be learned at their class level (8 / 12, GAME_DESIGN §2). Exclusive branches sit side by side on one tier.
 */
import type { TalentNode, TalentTreeDef } from '../../../types';
import { LEVEL_KEYSTONE, LEVEL_SKILL_1, LEVEL_SKILL_2, LEVEL_ULTIMATE, add, flag, param, ranks } from './helpers';

const nodes: TalentNode[] = [
  // ── Tier 0 ────────────────────────────────────────────────────────────────
  {
    id: 'drn_wildwuchs',
    name: 'Wildwuchs',
    desc: 'Dein Flächenschaden ist um {v} % erhöht, deine Flächen sind {v2} % größer.',
    descValues: { v: ranks(3, 3), v2: ranks(3, 2) },
    icon: 'leaf:nature',
    kind: 'passive',
    maxRank: 3,
    pos: { x: 3, y: 0 },
    perRank: { stats: [add('dmgAoe', 0.03), add('areaSize', 0.02)] },
  },
  {
    id: 'drn_dornen_im_fleisch',
    name: 'Dornen im Fleisch',
    desc: 'Verlangsamst du einen Gegner, beginnt er zu bluten ({v} Stapel, höchstens alle {v2} s). Verwurzelst du ihn, erleidet er {v3} Stapel Blutung.',
    descValues: { v: [1], v2: [2], v3: [2] },
    icon: 'blood:blood',
    kind: 'mechanic',
    maxRank: 1,
    pos: { x: 5, y: 0 },
    atRank1: {
      triggers: [
        {
          id: 'drn_dornen_im_fleisch_slow',
          on: 'onStatusApplied',
          cond: { status: 'slow' },
          icd: 2,
          effects: [{ op: 'status', status: 'bleed', stacks: 1, target: 'target' }],
        },
        {
          id: 'drn_dornen_im_fleisch_root',
          on: 'onStatusApplied',
          cond: { status: 'root' },
          effects: [{ op: 'status', status: 'bleed', stacks: 2, target: 'target' }],
        },
      ],
    },
  },

  // ── Tier 1 ────────────────────────────────────────────────────────────────
  {
    id: 'drn_naehrboden',
    name: 'Nährboden',
    desc: 'Deine Zonen und Beschwörungen halten {v} % länger.',
    descValues: { v: ranks(3, 5) },
    icon: 'seed:nature',
    kind: 'passive',
    maxRank: 3,
    pos: { x: 2, y: 1 },
    requiredPoints: 2,
    perRank: { stats: [add('duration', 0.05)] },
  },
  {
    id: 'drn_wurzelgefaengnis',
    name: 'Wurzelgefängnis',
    desc: 'Schaltet die Fähigkeit Wurzelgefängnis frei: Wurzeln verwurzeln alle Gegner an der Zielstelle und zerquetschen sie, wenn die Verwurzelung endet.',
    icon: 'root:nature',
    kind: 'active',
    maxRank: 1,
    pos: { x: 4, y: 1 },
    requiredPoints: 2,
    requiredLevel: LEVEL_SKILL_1,
    atRank1: { grantAbilities: ['dr_wurzelgefaengnis'] },
    previewAbility: 'dr_wurzelgefaengnis',
  },

  // ── Tier 2 ────────────────────────────────────────────────────────────────
  {
    id: 'drn_wuergegriff',
    name: 'Würgegriff',
    desc: 'Wurzelgefängnis verwurzelt {v} s länger, und das Zerquetschen verursacht {v2} % mehr Schaden.',
    descValues: { v: ranks(3, 0.3), v2: ranks(3, 15) },
    icon: 'chain:nature',
    kind: 'mod',
    maxRank: 3,
    pos: { x: 3, y: 2 },
    requires: ['drn_wurzelgefaengnis'],
    requiredPoints: 4,
    perRank: {
      abilityMods: [param('dr_wurzelgefaengnis', 'rootDuration', 'add', 0.3), param('dr_wurzelgefaengnis', 'crushCoeff', 'inc', 0.15)],
    },
    previewAbility: 'dr_wurzelgefaengnis',
  },
  {
    id: 'drn_saatbett',
    name: 'Saatbett',
    desc: 'Stirbt ein verwurzelter Gegner, wächst an seiner Stelle {v} s lang ein Dornenfeld ({v2} m, {v3} % Waffenschaden pro Tick).',
    descValues: { v: [3], v2: [2.5], v3: [14] },
    icon: 'flower:poison',
    kind: 'mechanic',
    maxRank: 1,
    pos: { x: 5, y: 2 },
    requires: ['drn_wurzelgefaengnis'],
    requiredPoints: 4,
    atRank1: {
      triggers: [
        {
          id: 'drn_saatbett',
          on: 'onKill',
          cond: { targetStatus: 'root' },
          effects: [{ op: 'zone', zone: 'dr_dornenfeld', at: 'target', duration: 3, radius: 2.5, coeff: 0.14, dtype: 'nature' }],
        },
      ],
    },
  },

  // ── Tier 3: branch "Wurzelwerk" ───────────────────────────────────────────
  {
    id: 'drn_eiserne_wurzeln',
    name: 'Eiserne Wurzeln',
    desc: 'Deine Treffer gegen verwurzelte Gegner machen sie {v} s lang verwundbar (höchstens einmal pro {v2} s).',
    descValues: { v: [3], v2: [1] },
    icon: 'lock:nature',
    kind: 'branch',
    maxRank: 1,
    pos: { x: 3, y: 3 },
    requires: ['drn_wurzelgefaengnis'],
    requiredPoints: 6,
    exclusiveGroup: 'drn_wurzelwerk',
    atRank1: {
      triggers: [
        {
          id: 'drn_eiserne_wurzeln',
          on: 'onHit',
          cond: { targetStatus: 'root' },
          icd: 1,
          effects: [{ op: 'status', status: 'vulnerable', duration: 3, target: 'target' }],
        },
      ],
    },
  },
  {
    id: 'drn_wandernde_wurzeln',
    name: 'Wandernde Wurzeln',
    desc: 'Stirbt ein verwurzelter Gegner, greifen seine Wurzeln auf alle Gegner im Umkreis von {v} m über und verwurzeln sie {v2} s lang.',
    descValues: { v: [4], v2: [1.5] },
    icon: 'root:poison',
    kind: 'branch',
    maxRank: 1,
    pos: { x: 5, y: 3 },
    requires: ['drn_wurzelgefaengnis'],
    requiredPoints: 6,
    exclusiveGroup: 'drn_wurzelwerk',
    atRank1: {
      triggers: [
        {
          id: 'drn_wandernde_wurzeln',
          on: 'onKill',
          cond: { targetStatus: 'root' },
          effects: [
            { op: 'status', status: 'root', duration: 1.5, target: 'aoeTarget', radius: 4 },
            { op: 'vfx', fx: 'ground_crack_nature', at: 'target' },
          ],
        },
      ],
    },
  },

  // ── Tier 4 ────────────────────────────────────────────────────────────────
  {
    id: 'drn_sturmboee',
    name: 'Sturmböe',
    desc: 'Schaltet die Fähigkeit Sturmböe frei: ein Windstoß mit Rückstoß, der eine Windzone hinterlässt. Feuer deines Partners entfacht darin einen Feuersturm.',
    icon: 'wind:nature',
    kind: 'active',
    maxRank: 1,
    pos: { x: 4, y: 4 },
    requiredPoints: 7,
    requiredLevel: LEVEL_SKILL_2,
    atRank1: { grantAbilities: ['dr_sturmboee'] },
    previewAbility: 'dr_sturmboee',
  },
  {
    id: 'drn_resonanzwurzeln',
    name: 'Resonanzwurzeln',
    desc: 'Zündet eine Synergie, an der du beteiligt bist, verwurzeln Ranken alle Gegner im Umkreis von {v} m um dich für {v2} s, und ihr erhaltet {v3} Seelenenergie. Abklingzeit {v4} s.',
    descValues: { v: [6], v2: [1.5], v3: [5], v4: [8] },
    icon: 'duo:nature',
    kind: 'synergy',
    maxRank: 1,
    pos: { x: 7, y: 4 },
    requiredPoints: 8,
    atRank1: {
      triggers: [
        {
          id: 'drn_resonanzwurzeln',
          on: 'onSynergy',
          icd: 8,
          effects: [
            { op: 'status', status: 'root', duration: 1.5, target: 'aoeSelf', radius: 6 },
            { op: 'soulEnergy', amount: 5 },
            { op: 'vfx', fx: 'ground_crack_nature', at: 'self' },
          ],
        },
      ],
    },
  },

  // ── Tier 5 ────────────────────────────────────────────────────────────────
  {
    id: 'drn_orkanauge',
    name: 'Auge des Orkans',
    desc: 'Die Windzone der Sturmböe ist {v} % größer und der Rückstoß {v2} % stärker. Auf Rang 2 zieht die Zone Gegner zur Mitte, statt sie nur zu verlangsamen.',
    descValues: { v: ranks(2, 12), v2: ranks(2, 20) },
    icon: 'tornado:nature',
    kind: 'mod',
    maxRank: 2,
    pos: { x: 3, y: 5 },
    requires: ['drn_sturmboee'],
    requiredPoints: 10,
    perRank: { abilityMods: [param('dr_sturmboee', 'radius', 'inc', 0.12), param('dr_sturmboee', 'knockback', 'inc', 0.2)] },
    atMax: { abilityMods: [flag('dr_sturmboee', 'sog')] },
    previewAbility: 'dr_sturmboee',
  },
  {
    id: 'drn_pollensturm',
    name: 'Pollensturm',
    desc: 'Die Windzone der Sturmböe trägt giftige Pollen: Gegner darin erhalten jede Sekunde {v} Stapel Gift.',
    descValues: { v: [1] },
    icon: 'cloud:poison',
    kind: 'mod',
    maxRank: 1,
    pos: { x: 5, y: 5 },
    requires: ['drn_sturmboee'],
    requiredPoints: 10,
    atRank1: { abilityMods: [param('dr_sturmboee', 'poisonStacks', 'add', 1)] },
    previewAbility: 'dr_sturmboee',
  },
  {
    id: 'drn_gewitterfront',
    name: 'Gewitterfront',
    desc: 'Sturmböe wird zur Blitzfähigkeit: Böe und Windzone verursachen Blitzschaden statt Naturschaden, und die Böe schockt getroffene Gegner mit {v} % Wahrscheinlichkeit.',
    descValues: { v: [40] },
    icon: 'storm:lightning',
    kind: 'mod',
    maxRank: 1,
    pos: { x: 4, y: 5 },
    requires: ['drn_sturmboee'],
    requiredPoints: 10,
    atRank1: {
      abilityMods: [
        flag('dr_sturmboee', 'gewitter'),
        flag('dr_sturmboee', 'dtype:lightning'),
        flag('dr_sturmboee', 'tag:lightning'),
        param('dr_sturmboee', 'st_shock', 'add', 0.4),
      ],
    },
    previewAbility: 'dr_sturmboee',
  },

  // ── Tier 6: branch "Herrschaft" + co-op ───────────────────────────────────
  {
    id: 'drn_dornenherz',
    name: 'Dornenherz',
    desc: 'Dein Schaden über Zeit ist um {v} % erhöht. Flächentreffer verursachen mit {v2} % Wahrscheinlichkeit {v3} Stapel Blutung.',
    descValues: { v: [10], v2: [25], v3: [1] },
    icon: 'heart:blood',
    kind: 'branch',
    maxRank: 1,
    pos: { x: 3, y: 6 },
    requiredPoints: 11,
    exclusiveGroup: 'drn_herrschaft',
    atRank1: {
      stats: [add('dmgDot', 0.1)],
      triggers: [
        {
          id: 'drn_dornenherz',
          on: 'onHit',
          cond: { abilityTag: 'aoe' },
          chance: 0.25,
          icd: 0.5,
          effects: [{ op: 'status', status: 'bleed', stacks: 1, target: 'target' }],
        },
      ],
    },
  },
  {
    id: 'drn_steinwurzel',
    name: 'Steinwurzel',
    desc: 'Deine Statuseffekte halten {v} % länger. Verwurzelte Gegner sind zusätzlich {v2} s lang geschwächt und verursachen weniger Schaden.',
    descValues: { v: [10], v2: [4] },
    icon: 'rock:nature',
    kind: 'branch',
    maxRank: 1,
    pos: { x: 5, y: 6 },
    requiredPoints: 11,
    exclusiveGroup: 'drn_herrschaft',
    atRank1: {
      stats: [add('statusDuration', 0.1)],
      triggers: [
        {
          id: 'drn_steinwurzel',
          on: 'onStatusApplied',
          cond: { status: 'root' },
          effects: [{ op: 'status', status: 'weaken', duration: 4, target: 'target' }],
        },
      ],
    },
  },
  {
    id: 'drn_gemeinsamer_garten',
    name: 'Gemeinsamer Garten',
    desc: 'Wirkst du eine Zonen-Fähigkeit, während dein Partner höchstens {v} m entfernt ist, erhält er {v2} s lang {v3} % Schaden und wird um {v4} % seiner maximalen LP geheilt.',
    descValues: { v: [8], v2: [5], v3: [8], v4: [2] },
    icon: 'handshake:nature',
    kind: 'coop',
    maxRank: 1,
    pos: { x: 7, y: 6 },
    requiredPoints: 11,
    atRank1: {
      triggers: [
        {
          id: 'drn_gemeinsamer_garten',
          on: 'onCast',
          cond: { abilityTag: 'zone', partnerWithin: 8 },
          effects: [
            { op: 'buff', id: 'drn_garten', name: 'Gemeinsamer Garten', stats: [add('power', 0.08)], duration: 5, target: 'partner', icon: 'handshake:nature' },
            { op: 'heal', pctMaxHp: 0.02, target: 'partner', vfx: 'heal_nature_small' },
          ],
        },
      ],
    },
  },

  // ── Tier 7 ────────────────────────────────────────────────────────────────
  {
    id: 'drn_zorn_des_waldes',
    name: 'Zorn des Waldes',
    desc: 'Schaltet die ultimative Fähigkeit Zorn des Waldes frei: Der Wald verwurzelt alle Gegner um dich und lässt Urwald wuchern, aus dem Dornenspeere brechen.',
    icon: 'tree:nature',
    kind: 'ultimate',
    maxRank: 1,
    pos: { x: 4, y: 7 },
    requiredPoints: 11,
    requiredLevel: LEVEL_ULTIMATE,
    atRank1: { grantAbilities: ['dr_zorn_des_waldes'] },
    previewAbility: 'dr_zorn_des_waldes',
  },

  // ── Tier 8 ────────────────────────────────────────────────────────────────
  {
    id: 'drn_uralter_hain',
    name: 'Uralter Hain',
    desc: 'Zorn des Waldes hält {v} s länger und lässt pro Welle {v2} Dornenspeer mehr hervorbrechen.',
    descValues: { v: ranks(2, 1.5), v2: ranks(2, 1) },
    icon: 'spear:nature',
    kind: 'mod',
    maxRank: 2,
    pos: { x: 4, y: 8 },
    requires: ['drn_zorn_des_waldes'],
    requiredPoints: 16,
    perRank: { abilityMods: [param('dr_zorn_des_waldes', 'duration', 'add', 1.5), param('dr_zorn_des_waldes', 'spearCount', 'add', 1)] },
    previewAbility: 'dr_zorn_des_waldes',
  },

  // ── Tier 9: keystone + mastery ────────────────────────────────────────────
  {
    id: 'drn_herrin_des_dickichts',
    name: 'Herrin des Dickichts',
    desc: 'Deine Zonen halten {v} % länger, sind {v2} % größer und pulsieren {v3} % schneller. Dafür verursachen deine Grundangriffe {v4} % weniger Schaden.',
    descValues: { v: [30], v2: [20], v3: [15], v4: [50] },
    icon: 'crown:nature',
    kind: 'keystone',
    maxRank: 1,
    pos: { x: 3, y: 9 },
    requires: ['drn_zorn_des_waldes'],
    requiredPoints: 18,
    requiredLevel: LEVEL_KEYSTONE,
    atRank1: {
      stats: [add('duration', 0.3), add('areaSize', 0.2), add('dmgBasic', -0.5)],
      abilityMods: [param('tag:zone', 'tickInterval', 'more', -0.15)],
    },
  },
  {
    id: 'drn_meisterin_des_dickichts',
    name: 'Meisterin des Dickichts',
    desc: 'Erhöht deinen Naturschaden um {v} % und die Dauer deiner Statuseffekte um {v2} %.',
    descValues: { v: ranks(5, 2), v2: ranks(5, 2) },
    icon: 'thorn:gold',
    kind: 'mastery',
    maxRank: 5,
    pos: { x: 5, y: 9 },
    requires: ['drn_zorn_des_waldes'],
    requiredPoints: 18,
    perRank: { stats: [add('dmg_nature', 0.02), add('statusDuration', 0.02)] },
  },
];

export const DRUIDIN_NATUR_TREE: TalentTreeDef = {
  id: 'dr_natur',
  name: 'Natur',
  desc: 'Pflanzen, Wurzeln und Flächenkontrolle: Halte Gegner im Dickicht fest und lass sie darin verbluten.',
  kind: 'spec',
  classId: 'druidin',
  specId: 'dr_natur',
  pool: 'class',
  nodes,
  color: '#4fa35a',
};
