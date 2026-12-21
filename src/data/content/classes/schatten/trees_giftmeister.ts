/**
 * Schatten — specialisation tree `sc_giftmeister` (19 nodes, prefix `scg_`).
 * Poison stacks, damage over time and debuffs: Giftklingen, Giftwolke, ultimate Seuchensturm.
 */
import type { TalentNode, TalentTreeDef } from '../../../types';
import { LEVEL_KEYSTONE, LEVEL_SKILL_1, LEVEL_SKILL_2, LEVEL_ULTIMATE, ZONE_POISON_CLOUD, add, amod, trig } from './helpers';

const RP = [0, 2, 4, 7, 9, 12, 15, 18] as const;
const POISON_KIND = 'scg_giftart';
const OUTBREAK = 'scg_ausbruch';

const NODES: TalentNode[] = [
  // ── Tier 0 ────────────────────────────────────────────────────────────────
  {
    id: 'scg_toxikologie',
    name: 'Toxikologie',
    desc: 'Erhöht deinen Giftschaden um {v} %.',
    descValues: { v: [4, 8, 12] },
    icon: 'flask:poison',
    kind: 'passive',
    maxRank: 3,
    pos: { x: 3, y: 0 },
    perRank: { stats: [add('dmg_poison', 0.04)] },
  },
  {
    id: 'scg_kontaktgift',
    name: 'Kontaktgift',
    desc:
      'Deine Grundangriffe vergiften das Ziel mit {v2} % Chance. Außerdem steigt dein Schaden über Zeit (Gift, ' +
      'Blutung, Brennen) um {v} %.',
    descValues: { v: [3, 6, 9], v2: [25, 25, 25] },
    icon: 'drop:poison',
    kind: 'mechanic',
    maxRank: 3,
    pos: { x: 6, y: 0 },
    perRank: { stats: [add('dmgDot', 0.03)] },
    atRank1: {
      triggers: [
        trig('scg_kontaktgift', 'onBasicHit', [{ op: 'status', status: 'poison', stacks: 1, target: 'target' }], {
          chance: 0.25,
        }),
      ],
    },
  },

  // ── Tier 1 ────────────────────────────────────────────────────────────────
  {
    id: 'scg_giftklingen',
    name: 'Giftklingen',
    desc:
      'Schaltet die Fähigkeit Giftklingen frei: Für kurze Zeit vergiftet jeder deiner Treffer und verursacht ' +
      'zusätzlichen Giftschaden.',
    icon: 'dagger:poison',
    kind: 'active',
    maxRank: 1,
    pos: { x: 1, y: 1 },
    requiredPoints: RP[1],
    requiredLevel: LEVEL_SKILL_1,
    atRank1: { grantAbilities: ['sc_giftklingen'] },
    previewAbility: 'sc_giftklingen',
  },
  {
    id: 'scg_schwaechendes_gift',
    name: 'Schwächendes Gift',
    desc: 'Vergiftest du einen Gegner, wird er {v} s lang geschwächt (höchstens alle {v2} s).',
    descValues: { v: [3], v2: [2] },
    icon: 'armor_down:poison',
    kind: 'mechanic',
    maxRank: 1,
    pos: { x: 6, y: 1 },
    requires: ['scg_kontaktgift'],
    requiredPoints: RP[1],
    atRank1: {
      triggers: [
        trig(
          'scg_schwaechendes_gift',
          'onStatusApplied',
          [{ op: 'status', status: 'weaken', duration: 3, target: 'target' }],
          { cond: { status: 'poison' }, icd: 2 },
        ),
      ],
    },
  },

  // ── Tier 2 ────────────────────────────────────────────────────────────────
  {
    id: 'scg_tiefe_wunden',
    name: 'Tiefe Wunden',
    desc: 'Giftklingen hält {v} s länger, und der Zusatzschaden pro Treffer steigt um {v2} Prozentpunkte.',
    descValues: { v: [1, 2, 3], v2: [3, 6, 9] },
    icon: 'stab:poison',
    kind: 'mod',
    maxRank: 3,
    pos: { x: 1, y: 2 },
    requires: ['scg_giftklingen'],
    requiredPoints: RP[2],
    perRank: {
      abilityMods: [amod('sc_giftklingen', 'duration', 'add', 1), amod('sc_giftklingen', 'bonusCoeff', 'add', 0.03)],
    },
    previewAbility: 'sc_giftklingen',
  },
  {
    id: 'scg_giftwolke',
    name: 'Giftwolke',
    desc:
      'Schaltet die Fähigkeit Giftwolke frei: Eine geworfene Phiole hinterlässt eine Wolke, die vergiftet und ' +
      'schwächt – und mit Feuer deines Partners zum Giftbrand wird.',
    icon: 'cloud:poison',
    kind: 'active',
    maxRank: 1,
    pos: { x: 4, y: 2 },
    requiredPoints: RP[2],
    requiredLevel: LEVEL_SKILL_2,
    atRank1: { grantAbilities: ['sc_giftwolke'] },
    previewAbility: 'sc_giftwolke',
  },
  {
    id: 'scg_ansteckung',
    name: 'Ansteckung',
    desc: 'Stirbt ein vergifteter Gegner, springen {v} Giftstapel auf alle Gegner in {v2} m über.',
    descValues: { v: [2], v2: [3.5] },
    icon: 'skull:poison',
    kind: 'mechanic',
    maxRank: 1,
    pos: { x: 7, y: 2 },
    requiredPoints: RP[2],
    atRank1: {
      triggers: [
        trig(
          'scg_ansteckung',
          'onKill',
          [
            { op: 'status', status: 'poison', stacks: 2, target: 'aoeTarget', radius: 3.5 },
            { op: 'vfx', fx: 'burst_poison', at: 'target', scale: 1 },
          ],
          { cond: { targetStatus: 'poison' } },
        ),
      ],
    },
  },

  // ── Tier 3: kind of poison (exclusive) ────────────────────────────────────
  {
    id: 'scg_nervengift',
    name: 'Nervengift',
    desc:
      'Giftart (nur eine wählbar). Vergiftest du einen Gegner, wird er {v} s lang verlangsamt; jede {v2}. ' +
      'Vergiftung verwurzelt ihn 1 s lang.',
    descValues: { v: [2], v2: [6] },
    icon: 'spider:poison',
    kind: 'branch',
    maxRank: 1,
    pos: { x: 5, y: 3 },
    requiredPoints: RP[3],
    exclusiveGroup: POISON_KIND,
    atRank1: {
      triggers: [
        trig(
          'scg_nervengift_slow',
          'onStatusApplied',
          [{ op: 'status', status: 'slow', duration: 2, target: 'target' }],
          { cond: { status: 'poison' } },
        ),
        trig(
          'scg_nervengift_root',
          'onStatusApplied',
          [{ op: 'status', status: 'root', duration: 1, target: 'target' }],
          { cond: { status: 'poison', everyNth: 6 } },
        ),
      ],
    },
  },
  {
    id: 'scg_blutgift',
    name: 'Blutgift',
    desc:
      'Giftart (nur eine wählbar). Vergiftest du einen Gegner, beginnt er zusätzlich zu bluten (höchstens einmal ' +
      'pro Sekunde). Dein Schaden über Zeit steigt um {v} %.',
    descValues: { v: [8] },
    icon: 'blood:poison',
    kind: 'branch',
    maxRank: 1,
    pos: { x: 6, y: 3 },
    requiredPoints: RP[3],
    exclusiveGroup: POISON_KIND,
    atRank1: {
      stats: [add('dmgDot', 0.08)],
      triggers: [
        trig(
          'scg_blutgift',
          'onStatusApplied',
          [{ op: 'status', status: 'bleed', stacks: 1, target: 'target' }],
          { cond: { status: 'poison' }, icd: 1 },
        ),
      ],
    },
  },
  {
    id: 'scg_seelengift',
    name: 'Seelengift',
    desc:
      'Giftart (nur eine wählbar). Vergiftungen verursachen mit {v} % Chance Seelenfäule. Stirbt ein vergifteter ' +
      'Gegner, erhaltet ihr {v2} Seelenenergie.',
    descValues: { v: [25], v2: [1] },
    icon: 'soul:poison',
    kind: 'branch',
    maxRank: 1,
    pos: { x: 7, y: 3 },
    requiredPoints: RP[3],
    exclusiveGroup: POISON_KIND,
    atRank1: {
      triggers: [
        trig(
          'scg_seelengift_rot',
          'onStatusApplied',
          [{ op: 'status', status: 'soulrot', target: 'target' }],
          { cond: { status: 'poison' }, chance: 0.25 },
        ),
        trig('scg_seelengift_energy', 'onKill', [{ op: 'soulEnergy', amount: 1 }], {
          cond: { targetStatus: 'poison' },
        }),
      ],
    },
  },

  // ── Tier 4 ────────────────────────────────────────────────────────────────
  {
    id: 'scg_gegengift',
    name: 'Gegengift',
    desc:
      'Solange dein Partner höchstens 10 m entfernt ist, wird alle {v} s eine Beeinträchtigung von ihm entfernt ' +
      'und er regeneriert {v2} s lang Leben.',
    descValues: { v: [8], v2: [3] },
    icon: 'elixir:nature',
    kind: 'coop',
    maxRank: 1,
    pos: { x: 2, y: 4 },
    requiredPoints: RP[4],
    atRank1: {
      triggers: [
        trig(
          'scg_gegengift',
          'onInterval',
          [
            { op: 'cleanse', target: 'partner', count: 1 },
            { op: 'status', status: 'regen', duration: 3, target: 'partner' },
          ],
          { interval: 8, cond: { partnerWithin: 10 } },
        ),
      ],
    },
  },
  {
    id: 'scg_dichte_schwaden',
    name: 'Dichte Schwaden',
    desc: 'Giftwolke: +{v} m Radius und {v2} % mehr Schaden pro Tick.',
    descValues: { v: [0.3, 0.6, 0.9], v2: [10, 20, 30] },
    icon: 'cloud:nature',
    kind: 'mod',
    maxRank: 3,
    pos: { x: 4, y: 4 },
    requires: ['scg_giftwolke'],
    requiredPoints: RP[4],
    perRank: {
      abilityMods: [amod('sc_giftwolke', 'radius', 'add', 0.3), amod('sc_giftwolke', 'tickCoeff', 'inc', 0.1)],
    },
    previewAbility: 'sc_giftwolke',
  },

  // ── Tier 5: outbreak (exclusive) + synergy ────────────────────────────────
  {
    id: 'scg_giftbrand',
    name: 'Brandbeschleuniger',
    desc:
      'Löst du eine Synergie mit deinem Partner aus, entsteht am Ziel {v} s lang eine Giftwolke und du erhältst ' +
      '{v2} Fokus.',
    descValues: { v: [3], v2: [15] },
    icon: 'link:poison',
    kind: 'synergy',
    maxRank: 1,
    pos: { x: 4, y: 5 },
    requiredPoints: RP[5],
    atRank1: {
      triggers: [
        trig(
          'scg_giftbrand',
          'onSynergy',
          [
            { op: 'zone', zone: ZONE_POISON_CLOUD, at: 'target', duration: 3 },
            { op: 'resource', amount: 15, target: 'self' },
          ],
        ),
      ],
    },
  },
  {
    id: 'scg_schleichender_tod',
    name: 'Schleichender Tod',
    desc:
      'Ausbruch (nur einer wählbar). Dein Schaden über Zeit steigt um {v} %, und kritische Treffer gegen ' +
      'vergiftete Gegner fügen einen weiteren Giftstapel hinzu (höchstens alle 0,5 s).',
    descValues: { v: [15] },
    icon: 'serpent:poison',
    kind: 'branch',
    maxRank: 1,
    pos: { x: 6, y: 5 },
    requiredPoints: RP[5],
    exclusiveGroup: OUTBREAK,
    atRank1: {
      stats: [add('dmgDot', 0.15)],
      triggers: [
        trig(
          'scg_schleichender_tod',
          'onCrit',
          [{ op: 'status', status: 'poison', stacks: 1, target: 'target' }],
          { cond: { targetStatus: 'poison' }, icd: 0.5 },
        ),
      ],
    },
  },
  {
    id: 'scg_toxische_detonation',
    name: 'Toxische Detonation',
    desc:
      'Ausbruch (nur einer wählbar). Fähigkeitstreffer gegen vergiftete Gegner lösen eine Giftexplosion aus: ' +
      '{v} % Waffenschaden in {v2} m Umkreis (höchstens alle 3 s). Die Explosion zählt für Synergien als ' +
      'Sprengstoff.',
    descValues: { v: [70], v2: [2.5] },
    icon: 'explosion:poison',
    kind: 'branch',
    maxRank: 1,
    pos: { x: 7, y: 5 },
    requiredPoints: RP[5],
    exclusiveGroup: OUTBREAK,
    atRank1: {
      triggers: [
        trig(
          'scg_toxische_detonation',
          'onSkillHit',
          [
            {
              op: 'damage',
              coeff: 0.7,
              dtype: 'poison',
              target: 'aoeTarget',
              radius: 2.5,
              tags: ['aoe', 'explosive'],
              vfx: 'explosion_poison',
            },
          ],
          { cond: { targetStatus: 'poison' }, icd: 3 },
        ),
      ],
    },
  },

  // ── Tier 6 ────────────────────────────────────────────────────────────────
  {
    id: 'scg_miasma',
    name: 'Miasma',
    desc:
      'Ist dein Partner höchstens 6 m entfernt, verursacht er {v} % mehr Schaden gegen Ziele mit mindestens ' +
      'einer Beeinträchtigung.',
    descValues: { v: [8] },
    icon: 'aura:poison',
    kind: 'coop',
    maxRank: 1,
    pos: { x: 2, y: 6 },
    requiredPoints: RP[6],
    atRank1: {
      triggers: [
        trig(
          'scg_miasma',
          'onInterval',
          [
            {
              op: 'buff',
              id: 'scg_miasma',
              name: 'Miasma',
              stats: [add('dmgVsStatus', 0.08)],
              duration: 1.5,
              maxStacks: 1,
              target: 'partner',
              icon: 'aura:poison',
            },
          ],
          { interval: 1, cond: { partnerWithin: 6 } },
        ),
      ],
    },
  },
  {
    id: 'scg_seuchensturm',
    name: 'Seuchensturm',
    desc:
      'Schaltet das Ultimate Seuchensturm frei: Ein Sturm aus Gift folgt dir, stapelt Gift auf alles in seiner ' +
      'Nähe und entlädt es am Ende auf einen Schlag.',
    icon: 'storm:poison',
    kind: 'ultimate',
    maxRank: 1,
    pos: { x: 4, y: 6 },
    requiredPoints: RP[6],
    requiredLevel: LEVEL_ULTIMATE,
    atRank1: { grantAbilities: ['sc_seuchensturm'] },
    previewAbility: 'sc_seuchensturm',
  },

  // ── Tier 7: mastery + keystone ────────────────────────────────────────────
  {
    id: 'scg_seuchenfuerst',
    name: 'Seuchenfürst',
    desc:
      'Erhöht deinen Schaden über Zeit um {v} %. Auf Rang 5: Jede {v2}. Vergiftung hinterlässt am Ziel 3 s lang ' +
      'eine kleine Giftwolke (höchstens alle 2 s).',
    descValues: { v: [2.5, 5, 7.5, 10, 12.5], v2: [10, 10, 10, 10, 10] },
    icon: 'crown:poison',
    kind: 'mastery',
    maxRank: 5,
    pos: { x: 3, y: 7 },
    requiredPoints: RP[7],
    perRank: { stats: [add('dmgDot', 0.025)] },
    atMax: {
      triggers: [
        trig(
          'scg_seuchenfuerst',
          'onStatusApplied',
          [{ op: 'zone', zone: ZONE_POISON_CLOUD, at: 'target', duration: 3, radius: 2 }],
          { cond: { status: 'poison', everyNth: 10 }, icd: 2 },
        ),
      ],
    },
  },
  {
    id: 'scg_pesttraeger',
    name: 'Pestträger',
    desc:
      'Jeder deiner Treffer vergiftet das Ziel, und dein Schaden über Zeit steigt um {v} %. Dafür verursachen ' +
      'deine kritischen Treffer {v2} Prozentpunkte weniger kritischen Schaden.',
    descValues: { v: [30], v2: [50] },
    icon: 'skull:poison',
    kind: 'keystone',
    maxRank: 1,
    pos: { x: 5, y: 7 },
    requiredPoints: RP[7],
    requiredLevel: LEVEL_KEYSTONE,
    atRank1: {
      stats: [add('dmgDot', 0.3), add('critDamage', -0.5)],
      triggers: [
        trig('scg_pesttraeger', 'onHit', [{ op: 'status', status: 'poison', stacks: 1, target: 'target' }]),
      ],
    },
  },
];

export const SCHATTEN_GIFTMEISTER_TREE: TalentTreeDef = {
  id: 'sc_giftmeister',
  name: 'Giftmeister',
  desc: 'Geduld ist ein Gift: Stapel um Stapel, Wolke um Wolke zerfallen Gegner, während sie noch kämpfen.',
  kind: 'spec',
  classId: 'schatten',
  specId: 'sc_giftmeister',
  pool: 'class',
  nodes: NODES,
  color: '#8fd94a',
};
