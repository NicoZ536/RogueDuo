/**
 * Druidin — general class tree ('druidin_class', node prefix drc_).
 * Layout: x 0–2 thorns / damage, x 3–5 pack & cycle, x 6–8 healing / support. Tier y needs 3·y points in the tree.
 * Convention: perRank holds only stats and ability param mods (unambiguous rank scaling); triggers and flags
 * live in atRank1 / atMax.
 */
import type { TalentNode, TalentTreeDef } from '../../../types';
import { add, fixed, flag, inc, ownDamage, param, ranks } from './helpers';

const nodes: TalentNode[] = [
  // ── Tier 0 ────────────────────────────────────────────────────────────────
  {
    id: 'drc_dornensaat',
    name: 'Dornensaat',
    desc: 'Erhöht deinen Naturschaden um {v} %.',
    descValues: { v: ranks(3, 3) },
    icon: 'thorn:nature',
    kind: 'passive',
    maxRank: 3,
    pos: { x: 1, y: 0 },
    perRank: { stats: [add('dmg_nature', 0.03)] },
  },
  {
    id: 'drc_instinkt',
    name: 'Instinkt des Rudels',
    desc: 'Deine Bestien und Geister verursachen {v} % mehr Schaden und haben {v2} % mehr Leben.',
    descValues: { v: ranks(3, 4), v2: ranks(3, 4) },
    icon: 'paw:nature',
    kind: 'passive',
    maxRank: 3,
    pos: { x: 4, y: 0 },
    perRank: { stats: [add('minionDamage', 0.04), add('minionHp', 0.04)] },
  },
  {
    id: 'drc_tauperlen',
    name: 'Tauperlen',
    desc: 'Erhöht deine Heilung um {v} %.',
    descValues: { v: ranks(3, 3) },
    icon: 'drop:nature',
    kind: 'passive',
    maxRank: 3,
    pos: { x: 7, y: 0 },
    perRank: { stats: [add('healPower', 0.03)] },
  },

  // ── Tier 1 ────────────────────────────────────────────────────────────────
  {
    id: 'drc_wilder_wuchs',
    name: 'Wilder Wuchs',
    desc: 'Jeder {v}. Grundangriffstreffer lässt unter dem Ziel Dornen sprießen: {v2} % Waffenschaden als Naturschaden im Umkreis von {v3} m (höchstens einmal pro {v4} s).',
    descValues: { v: [4], v2: [60], v3: [1.8], v4: [1] },
    icon: 'seed:nature',
    kind: 'mechanic',
    maxRank: 1,
    pos: { x: 1, y: 1 },
    requires: ['drc_dornensaat'],
    requiredPoints: 3,
    atRank1: {
      triggers: [
        {
          id: 'drc_wilder_wuchs',
          on: 'onBasicHit',
          cond: { everyNth: 4 },
          icd: 1,
          effects: [
            { op: 'damage', coeff: 0.6, dtype: 'nature', target: 'aoeTarget', radius: 1.8, tags: ['aoe', 'nature', 'thorns'], vfx: 'pillar_nature_small' },
          ],
        },
      ],
    },
  },
  {
    id: 'drc_essenzernte',
    name: 'Essenzernte',
    desc: 'Deine Treffer erzeugen zusätzlich {v} Essenz (einmal je Hieb, Geschoss oder Zonenpuls). Maximale Essenz +{v2}.',
    descValues: { v: ranks(3, 0.4), v2: ranks(3, 5) },
    icon: 'essence:nature',
    kind: 'passive',
    maxRank: 3,
    pos: { x: 4, y: 1 },
    requiredPoints: 3,
    perRank: { stats: [add('resourceOnHit', 0.4), add('resourceMax', 5)] },
  },
  {
    id: 'drc_quell_des_lebens',
    name: 'Quell des Lebens',
    desc: 'Heilkreis heilt pro Puls {v} % stärker.',
    descValues: { v: ranks(3, 10) },
    icon: 'heal:nature',
    kind: 'mod',
    maxRank: 3,
    pos: { x: 7, y: 1 },
    requires: ['drc_tauperlen'],
    requiredPoints: 3,
    perRank: { abilityMods: [param('dr_heilkreis', 'healCoeff', 'inc', 0.1), param('dr_heilkreis', 'healPct', 'inc', 0.1)] },
    previewAbility: 'dr_heilkreis',
  },

  // ── Tier 2 ────────────────────────────────────────────────────────────────
  {
    id: 'drc_stechende_ranken',
    name: 'Stechende Ranken',
    desc: 'Das Dornenfeld von Dornenwuchs verursacht {v} % mehr Schaden pro Tick und verlangsamt {v2} s länger.',
    descValues: { v: ranks(2, 20), v2: ranks(2, 0.5) },
    icon: 'thorn:poison',
    kind: 'mod',
    maxRank: 2,
    pos: { x: 0, y: 2 },
    requires: ['drc_wilder_wuchs'],
    requiredPoints: 6,
    perRank: { abilityMods: [param('dr_dornenwuchs', 'tickCoeff', 'inc', 0.2), param('dr_dornenwuchs', 'slowDuration', 'add', 0.5)] },
    previewAbility: 'dr_dornenwuchs',
  },
  {
    id: 'drc_blutdornen',
    name: 'Blutdornen',
    desc: 'Der Ausbruch von Dornenwuchs fügt getroffenen Gegnern {v} Stapel Blutung zu.',
    descValues: { v: [2] },
    icon: 'blood:blood',
    kind: 'mod',
    maxRank: 1,
    pos: { x: 2, y: 2 },
    requires: ['drc_wilder_wuchs'],
    requiredPoints: 6,
    atRank1: { abilityMods: [param('dr_dornenwuchs', 'bleedStacks', 'add', 2)] },
    previewAbility: 'dr_dornenwuchs',
  },
  {
    id: 'drc_rudelfuehrer',
    name: 'Rudelführerin',
    desc: 'Bestienruf lädt {v} s schneller auf. Gerufene Bestien sind {v2} % stärker (Leben und Schaden).',
    descValues: { v: ranks(2, 1.5), v2: ranks(2, 10) },
    icon: 'wolf:nature',
    kind: 'mod',
    maxRank: 2,
    pos: { x: 4, y: 2 },
    requires: ['drc_instinkt'],
    requiredPoints: 6,
    perRank: { abilityMods: [param('dr_bestienruf', 'cooldown', 'add', -1.5), param('dr_bestienruf', 'power', 'inc', 0.1)] },
    previewAbility: 'dr_bestienruf',
  },
  {
    id: 'drc_schuetzender_hain',
    name: 'Schützender Hain',
    desc: 'Verbündete im Heilkreis erleiden {v} % weniger Schaden.',
    descValues: { v: [10] },
    icon: 'barrier:nature',
    kind: 'mod',
    maxRank: 1,
    pos: { x: 6, y: 2 },
    requires: ['drc_quell_des_lebens'],
    requiredPoints: 6,
    atRank1: { abilityMods: [param('dr_heilkreis', 'allyDamageReduction', 'add', 0.1)] },
    previewAbility: 'dr_heilkreis',
  },
  {
    id: 'drc_windlaeufer',
    name: 'Windläuferin',
    desc: 'Blätterwirbel lädt {v} % schneller auf. Auf Rang 2: +{v2} % Bewegungstempo.',
    descValues: { v: ranks(2, 10), v2: fixed(2, 4) },
    icon: 'footsteps:nature',
    kind: 'passive',
    maxRank: 2,
    pos: { x: 8, y: 2 },
    requiredPoints: 6,
    perRank: { stats: [add('dashCdr', 0.1)] },
    atMax: { stats: [add('moveSpeed', 0.04)] },
  },

  // ── Tier 3 ────────────────────────────────────────────────────────────────
  {
    id: 'drc_nesselgift',
    name: 'Nesselgift',
    desc: 'Kritische Treffer vergiften das Ziel ({v} Stapel, höchstens einmal pro {v2} s).',
    descValues: { v: [1], v2: [1] },
    icon: 'poison:poison',
    kind: 'mechanic',
    maxRank: 1,
    pos: { x: 1, y: 3 },
    requires: ['drc_wilder_wuchs'],
    requiredPoints: 9,
    atRank1: {
      triggers: [
        { id: 'drc_nesselgift', on: 'onCrit', icd: 1, effects: [{ op: 'status', status: 'poison', stacks: 1, target: 'target' }] },
      ],
    },
  },
  {
    id: 'drc_borkenpanzer',
    name: 'Borkenpanzer',
    desc: 'Erhöht deine Rüstung um {v} % und deine maximalen LP um {v2} %.',
    descValues: { v: ranks(3, 6), v2: ranks(3, 2) },
    icon: 'armor_up:nature',
    kind: 'passive',
    maxRank: 3,
    pos: { x: 3, y: 3 },
    requiredPoints: 9,
    perRank: { stats: [inc('armor', 0.06), inc('maxHp', 0.02)] },
  },
  {
    id: 'drc_fotosynthese',
    name: 'Fotosynthese',
    desc: 'Stehst du in einer deiner eigenen Zonen, regenerierst du im Kampf {v} Essenz pro Sekunde zusätzlich.',
    descValues: { v: [3] },
    icon: 'sun:nature',
    kind: 'mechanic',
    maxRank: 1,
    pos: { x: 5, y: 3 },
    requiredPoints: 9,
    atRank1: {
      triggers: [
        { id: 'drc_fotosynthese', on: 'onInterval', interval: 1, effects: [{ op: 'script', id: 'dr_fotosynthese', args: { resource: 3 } }] },
      ],
    },
  },
  {
    id: 'drc_bluetenspur',
    name: 'Blütenspur',
    desc: 'Blätterwirbel hinterlässt {v} s lang eine Blütenspur, die Verbündete alle 0,5 s um {v2} % Waffenschaden heilt.',
    descValues: { v: [3], v2: [10] },
    icon: 'flower:nature',
    kind: 'branch',
    maxRank: 1,
    pos: { x: 7, y: 3 },
    requires: ['drc_windlaeufer'],
    requiredPoints: 9,
    exclusiveGroup: 'drc_spur',
    atRank1: {
      abilityMods: [flag('dr_dash', 'bluetenspur'), param('dr_dash', 'trailDuration', 'add', 3), param('dr_dash', 'trailHealCoeff', 'add', 0.1)],
    },
    previewAbility: 'dr_dash',
  },
  {
    id: 'drc_dornenspur',
    name: 'Dornenspur',
    desc: 'Blätterwirbel hinterlässt {v} s lang eine Dornenspur, die Gegnern alle 0,5 s {v2} % Waffenschaden zufügt und sie verlangsamt.',
    descValues: { v: [3], v2: [20] },
    icon: 'thorn:physical',
    kind: 'branch',
    maxRank: 1,
    pos: { x: 8, y: 3 },
    requires: ['drc_windlaeufer'],
    requiredPoints: 9,
    exclusiveGroup: 'drc_spur',
    atRank1: {
      abilityMods: [flag('dr_dash', 'dornenspur'), param('dr_dash', 'trailDuration', 'add', 3), param('dr_dash', 'trailCoeff', 'add', 0.2)],
    },
    previewAbility: 'dr_dash',
  },

  // ── Tier 4: the three paths (mutually exclusive) ──────────────────────────
  {
    id: 'drc_pfad_der_dornen',
    name: 'Pfad der Dornen',
    desc: 'Du verursachst {v} % mehr Schaden gegen Gegner mit Statuseffekten und erhältst {v2} Essenz, wenn du einen Statuseffekt verursachst (höchstens alle {v3} s). Deine Heilung ist um {v4} % verringert.',
    descValues: { v: [12], v2: [4], v3: [3], v4: [8] },
    icon: 'thorn:blood',
    kind: 'branch',
    maxRank: 1,
    pos: { x: 1, y: 4 },
    requiredPoints: 12,
    exclusiveGroup: 'drc_pfad',
    atRank1: {
      stats: [add('dmgVsStatus', 0.12), add('healPower', -0.08)],
      triggers: [{ id: 'drc_pfad_der_dornen', on: 'onStatusApplied', icd: 3, effects: [{ op: 'resource', amount: 4, target: 'self' }] }],
    },
  },
  {
    id: 'drc_pfad_des_rudels',
    name: 'Pfad des Rudels',
    desc: 'Du führst {v} Bestie mehr, und deine Bestien haben {v2} % mehr Leben. Jede Beschwörung gewährt dir {v3} s lang {v4} % Angriffstempo. Dein eigener Schaden ist um {v5} % verringert.',
    descValues: { v: [1], v2: [15], v3: [5], v4: [10], v5: [6] },
    icon: 'paw:gold',
    kind: 'branch',
    maxRank: 1,
    pos: { x: 4, y: 4 },
    requiredPoints: 12,
    exclusiveGroup: 'drc_pfad',
    atRank1: {
      stats: [add('minionCount', 1), add('minionHp', 0.15), ...ownDamage(-0.06)],
      triggers: [
        {
          id: 'drc_pfad_des_rudels',
          on: 'onSummon',
          effects: [
            { op: 'buff', id: 'drc_rudelruf', name: 'Rudelruf', stats: [add('attackSpeed', 0.1)], duration: 5, target: 'self', icon: 'paw:gold' },
          ],
        },
      ],
    },
  },
  {
    id: 'drc_pfad_der_bluete',
    name: 'Pfad der Blüte',
    desc: 'Überheilung wird zu 30 % in einen Schild umgewandelt (höchstens 15 % der maximalen LP des Ziels, 6 s). Deine Heilung ist um {v} % erhöht, dein eigener Schaden um {v2} % verringert.',
    descValues: { v: [6], v2: [6] },
    icon: 'flower:holy',
    kind: 'branch',
    maxRank: 1,
    pos: { x: 7, y: 4 },
    requiredPoints: 12,
    exclusiveGroup: 'drc_pfad',
    atRank1: {
      stats: [add('healPower', 0.06), ...ownDamage(-0.06)],
      flags: ['dr_overheal_shield'],
    },
  },

  // ── Tier 5 ────────────────────────────────────────────────────────────────
  {
    id: 'drc_seelengarten',
    name: 'Seelengarten',
    desc: 'Zündet eine Synergie, an der du beteiligt bist, wächst bei deinem Partner {v} s lang ein kleiner Heilkreis ({v2} m), und ihr erhaltet {v3} Seelenenergie. Abklingzeit {v4} s.',
    descValues: { v: [4], v2: [3], v3: [4], v4: [12] },
    icon: 'duo:nature',
    kind: 'coop',
    maxRank: 1,
    pos: { x: 1, y: 5 },
    requiredPoints: 15,
    atRank1: {
      triggers: [
        {
          id: 'drc_seelengarten',
          on: 'onSynergy',
          icd: 12,
          effects: [
            { op: 'zone', zone: 'dr_heilkreis_zone', at: 'partner', duration: 4, radius: 3 },
            { op: 'soulEnergy', amount: 4 },
          ],
        },
      ],
    },
  },
  {
    id: 'drc_tiefer_einklang',
    name: 'Tiefer Einklang',
    desc: 'Solange du im Einklang bist (beide Kreislauf-Stapel voll), erhältst du {v} % Abklingzeitverringerung und {v2} % Bewegungstempo.',
    descValues: { v: [10], v2: [8] },
    icon: 'spiral:nature',
    kind: 'mechanic',
    maxRank: 1,
    pos: { x: 4, y: 5 },
    requiredPoints: 15,
    atRank1: {
      triggers: [
        {
          id: 'drc_tiefer_einklang',
          on: 'onInterval',
          interval: 1,
          effects: [{ op: 'script', id: 'dr_einklang_bonus', args: { cdr: 0.1, moveSpeed: 0.08, duration: 2 } }],
        },
      ],
    },
  },
  {
    id: 'drc_gemeinsame_wurzeln',
    name: 'Gemeinsame Wurzeln',
    desc: 'Solange dein Partner höchstens {v} m entfernt ist, erhaltet ihr beide alle {v2} s {v3} Ressource und {v4} % eurer maximalen LP.',
    descValues: { v: [7], v2: [3], v3: [4], v4: [1] },
    icon: 'link:nature',
    kind: 'coop',
    maxRank: 1,
    pos: { x: 7, y: 5 },
    requiredPoints: 15,
    atRank1: {
      triggers: [
        {
          id: 'drc_gemeinsame_wurzeln',
          on: 'onInterval',
          interval: 3,
          cond: { partnerWithin: 7 },
          effects: [
            { op: 'resource', amount: 4, target: 'allies' },
            { op: 'heal', pctMaxHp: 0.01, target: 'allies', vfx: 'heal_nature_small' },
          ],
        },
      ],
    },
  },

  // ── Tier 6 ────────────────────────────────────────────────────────────────
  {
    id: 'drc_ueberfluss',
    name: 'Überfluss',
    desc: 'Wirkst du eine Fähigkeit mit mehr als {v} % Essenz, erhältst du {v2} s lang {v3} % Schaden und Heilung.',
    descValues: { v: [80], v2: [4], v3: [10] },
    icon: 'essence:gold',
    kind: 'mechanic',
    maxRank: 1,
    pos: { x: 1, y: 6 },
    requiredPoints: 18,
    atRank1: {
      triggers: [
        {
          id: 'drc_ueberfluss',
          on: 'onCast',
          cond: { resourceAbove: 0.8 },
          effects: [
            {
              op: 'buff',
              id: 'drc_ueberfluss',
              name: 'Überfluss',
              stats: [add('power', 0.1), add('healPower', 0.1)],
              duration: 4,
              target: 'self',
              icon: 'essence:gold',
            },
          ],
        },
      ],
    },
  },
  {
    id: 'drc_zaehe_wurzeln',
    name: 'Zähe Wurzeln',
    desc: 'Fällst du unter {v} % LP, verwurzeln Ranken alle Gegner im Umkreis von {v2} m für {v3} s und du erhältst einen Schild in Höhe von {v4} % deiner maximalen LP. Abklingzeit {v5} s.',
    descValues: { v: [35], v2: [5], v3: [2], v4: [15], v5: [60] },
    icon: 'root:nature',
    kind: 'mechanic',
    maxRank: 1,
    pos: { x: 3, y: 6 },
    requires: ['drc_borkenpanzer'],
    requiredPoints: 18,
    atRank1: {
      triggers: [
        {
          id: 'drc_zaehe_wurzeln',
          on: 'onLowHp',
          cond: { hpBelow: 0.35 },
          icd: 60,
          effects: [
            { op: 'status', status: 'root', duration: 2, target: 'aoeSelf', radius: 5 },
            { op: 'shield', pctMaxHp: 0.15, duration: 5, target: 'self' },
            { op: 'vfx', fx: 'ground_crack_nature', at: 'self' },
          ],
        },
      ],
    },
  },
  {
    id: 'drc_gezeiten',
    name: 'Gezeiten der Natur',
    desc: 'Deine ultimative Fähigkeit lädt {v} % schneller auf.',
    descValues: { v: ranks(2, 6) },
    icon: 'moon:nature',
    kind: 'passive',
    maxRank: 2,
    pos: { x: 5, y: 6 },
    requiredPoints: 18,
    perRank: { stats: [add('ultCharge', 0.06)] },
  },

  // ── Tier 7 ────────────────────────────────────────────────────────────────
  {
    id: 'drc_saatkapseln',
    name: 'Saatkapseln',
    desc: 'Getötete Gegner platzen mit {v} % Wahrscheinlichkeit in Dornen: {v2} % Waffenschaden als Naturschaden im Umkreis von {v3} m.',
    descValues: { v: [25], v2: [50], v3: [3] },
    icon: 'explosion:nature',
    kind: 'mechanic',
    maxRank: 1,
    pos: { x: 1, y: 7 },
    requiredPoints: 21,
    atRank1: {
      triggers: [
        {
          id: 'drc_saatkapseln',
          on: 'onKill',
          chance: 0.25,
          effects: [
            { op: 'damage', coeff: 0.5, dtype: 'nature', target: 'aoeTarget', radius: 3, tags: ['aoe', 'nature', 'thorns'], vfx: 'burst_nature_thorns' },
          ],
        },
      ],
    },
  },
  {
    id: 'drc_nachhall',
    name: 'Nachhall der Wildnis',
    desc: 'Deine ultimative Fähigkeit füllt {v} % deiner Essenz auf und verkürzt die laufenden Abklingzeiten deiner drei Fähigkeiten um {v2} %.',
    descValues: { v: [100], v2: [30] },
    icon: 'roar:nature',
    kind: 'mechanic',
    maxRank: 1,
    pos: { x: 4, y: 7 },
    requires: ['drc_gezeiten'],
    requiredPoints: 21,
    atRank1: {
      triggers: [
        {
          id: 'drc_nachhall',
          on: 'onUltimate',
          effects: [
            { op: 'resource', pct: 1, target: 'self' },
            { op: 'cooldown', pct: 0.3 },
          ],
        },
      ],
    },
  },
  {
    id: 'drc_wiedergeburt',
    name: 'Wiedergeburt',
    desc: 'Du belebst {v} % schneller wieder. Nach einer Wiederbelebung (deiner oder der deines Partners) erhaltet ihr beide einen Schild in Höhe von {v2} % eurer maximalen LP ({v3} s) und werdet von Statuseffekten gereinigt.',
    descValues: { v: [25], v2: [20], v3: [6] },
    icon: 'revive:nature',
    kind: 'coop',
    maxRank: 1,
    pos: { x: 7, y: 7 },
    requiredPoints: 21,
    atRank1: {
      stats: [add('reviveSpeed', 0.25)],
      triggers: [
        {
          id: 'drc_wiedergeburt',
          on: 'onRevive',
          effects: [
            { op: 'shield', pctMaxHp: 0.2, duration: 6, target: 'allies' },
            { op: 'cleanse', target: 'allies' },
            { op: 'vfx', fx: 'heal_nature_big', at: 'self' },
          ],
        },
      ],
    },
  },

  // ── Tier 8 ────────────────────────────────────────────────────────────────
  {
    id: 'drc_jahreszeiten',
    name: 'Kreislauf der Jahreszeiten',
    desc: 'Wirkst du Heilkreis, Dornenwuchs oder Bestienruf, verkürzt sich die Abklingzeit der beiden anderen um {v} s.',
    descValues: { v: [1.5] },
    icon: 'hourglass:nature',
    kind: 'mechanic',
    maxRank: 1,
    pos: { x: 4, y: 8 },
    requiredPoints: 24,
    atRank1: {
      triggers: [
        {
          id: 'drc_jahreszeiten_heilkreis',
          on: 'onCast',
          cond: { abilityId: 'dr_heilkreis' },
          effects: [
            { op: 'cooldown', ability: 'dr_dornenwuchs', seconds: 1.5 },
            { op: 'cooldown', ability: 'dr_bestienruf', seconds: 1.5 },
          ],
        },
        {
          id: 'drc_jahreszeiten_dornenwuchs',
          on: 'onCast',
          cond: { abilityId: 'dr_dornenwuchs' },
          effects: [
            { op: 'cooldown', ability: 'dr_heilkreis', seconds: 1.5 },
            { op: 'cooldown', ability: 'dr_bestienruf', seconds: 1.5 },
          ],
        },
        {
          id: 'drc_jahreszeiten_bestienruf',
          on: 'onCast',
          cond: { abilityId: 'dr_bestienruf' },
          effects: [
            { op: 'cooldown', ability: 'dr_heilkreis', seconds: 1.5 },
            { op: 'cooldown', ability: 'dr_dornenwuchs', seconds: 1.5 },
          ],
        },
      ],
    },
  },

  // ── Tier 9 ────────────────────────────────────────────────────────────────
  {
    id: 'drc_meisterin_der_natur',
    name: 'Meisterin der Natur',
    desc: 'Erhöht deinen Schaden, deine Heilung und den Schaden deiner Bestien um je {v} %.',
    descValues: { v: ranks(5, 1) },
    icon: 'tree:gold',
    kind: 'mastery',
    maxRank: 5,
    pos: { x: 4, y: 9 },
    requires: ['drc_jahreszeiten'],
    requiredPoints: 27,
    perRank: { stats: [add('power', 0.01), add('healPower', 0.01), add('minionDamage', 0.01)] },
  },
];

export const DRUIDIN_CLASS_TREE: TalentTreeDef = {
  id: 'druidin_class',
  name: 'Pfade der Hüterin',
  desc: 'Der allgemeine Klassenbaum der Druidin: Grundangriffe, Ausweichen, Essenz, der Kreislauf des Lebens und die drei Start-Fähigkeiten.',
  kind: 'class',
  classId: 'druidin',
  pool: 'class',
  nodes,
  color: '#5fbf6a',
};
