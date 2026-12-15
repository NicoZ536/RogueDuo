/**
 * Schatten — ability modification tree `schatten_mods` (12 nodes, prefix `scm_`).
 *
 * Three columns, one per signature skill. Each column: an upgrade direction (tier 0), mutually exclusive
 * behaviour variants (tier 1) and — for Schattenschritt and Sprengbolzen — a capstone that needs any variant.
 *
 *   Schattenschritt → Kettenschritt / Schattenriss / Phantomschritt   (+ Nachhall)
 *   Sprengbolzen    → Streubolzen / Haftladung                         (+ Kettenreaktion)
 *   Schattenfalle   → Sogfalle / Giftfalle
 *
 * Behaviour flags are specified in docs/classes/schatten.md, "Engine-Anforderungen" (b).
 */
import type { TalentNode, TalentTreeDef } from '../../../types';
import { aflag, amod } from './helpers';

const RP = [0, 2, 3] as const;
const STEP = 'sc_schattenschritt';
const BOLT = 'sc_sprengbolzen';
const TRAP = 'sc_schattenfalle';
const STEP_VARIANT = 'scm_schattenschritt';
const BOLT_VARIANT = 'scm_sprengbolzen';
const TRAP_VARIANT = 'scm_schattenfalle';

const NODES: TalentNode[] = [
  // ── Schattenschritt (columns 0–2) ─────────────────────────────────────────
  {
    id: 'scm_weiter_schritt',
    name: 'Weiter Schritt',
    desc: 'Schattenschritt: +{v} m Reichweite und {v2} % kürzere Abklingzeit.',
    descValues: { v: [1.5, 3], v2: [6, 12] },
    icon: 'teleport:shadow',
    kind: 'mod',
    maxRank: 2,
    pos: { x: 1, y: 0 },
    perRank: { abilityMods: [amod(STEP, 'range', 'add', 1.5), amod(STEP, 'cooldown', 'more', -0.06)] },
    previewAbility: STEP,
  },
  {
    id: 'scm_kettenschritt',
    name: 'Kettenschritt',
    desc:
      'Variante (nur eine wählbar). Nach dem Schlag springst du zu bis zu {v} weiteren Gegnern in 6 m und triffst ' +
      'jeden für 60 % des Schadens. Nur der erste Schlag ist ein Hinterhalt.',
    descValues: { v: [2] },
    icon: 'chain:shadow',
    kind: 'branch',
    maxRank: 1,
    pos: { x: 0, y: 1 },
    requires: ['scm_weiter_schritt'],
    requiredPoints: RP[1],
    exclusiveGroup: STEP_VARIANT,
    atRank1: { abilityMods: [aflag(STEP, 'chain'), amod(STEP, 'chainCount', 'add', 2)] },
    previewAbility: STEP,
  },
  {
    id: 'scm_schattenriss',
    name: 'Schattenriss',
    desc:
      'Variante (nur eine wählbar). Statt hinter ein Ziel zu treten, schießt du 7 m durch die Schatten und triffst ' +
      'alle Gegner auf deiner Bahn. Der Schlag verursacht dafür {v} % weniger Schaden.',
    descValues: { v: [20] },
    icon: 'rift:shadow',
    kind: 'branch',
    maxRank: 1,
    pos: { x: 1, y: 1 },
    requires: ['scm_weiter_schritt'],
    requiredPoints: RP[1],
    exclusiveGroup: STEP_VARIANT,
    atRank1: { abilityMods: [aflag(STEP, 'rift_line'), amod(STEP, 'coeff', 'more', -0.2)] },
    previewAbility: STEP,
  },
  {
    id: 'scm_phantomschritt',
    name: 'Phantomschritt',
    desc:
      'Variante (nur eine wählbar). Schattenschritt wird zum Fluchtwerkzeug: {v3} zusätzliche Aufladung, keine ' +
      'Fokuskosten, {v2} s Tarnung nach dem Schritt, und du kannst auch einen freien Punkt oder deinen Partner ' +
      'anvisieren. Der Schlag verursacht dafür {v} % weniger Schaden.',
    descValues: { v: [50], v2: [1], v3: [1] },
    icon: 'ghost:shadow',
    kind: 'branch',
    maxRank: 1,
    pos: { x: 2, y: 1 },
    requires: ['scm_weiter_schritt'],
    requiredPoints: RP[1],
    exclusiveGroup: STEP_VARIANT,
    atRank1: {
      abilityMods: [
        aflag(STEP, 'phantom'),
        amod(STEP, 'charges', 'add', 1),
        amod(STEP, 'cost', 'more', -1),
        amod(STEP, 'coeff', 'more', -0.5),
        amod(STEP, 'stealthDuration', 'add', 1),
      ],
    },
    previewAbility: STEP,
  },
  {
    id: 'scm_nachhall',
    name: 'Nachhall',
    desc:
      'Schattenschritt hinterlässt an deinem Ausgangspunkt {v} s lang ein Schattenfeld, das Gegner verlangsamt ' +
      'und für Synergien als Schattenfalle zählt.',
    descValues: { v: [3] },
    icon: 'void:shadow',
    kind: 'mod',
    maxRank: 1,
    pos: { x: 1, y: 2 },
    requires: ['scm_kettenschritt', 'scm_schattenriss', 'scm_phantomschritt'],
    requiresAny: true,
    requiredPoints: RP[2],
    atRank1: { abilityMods: [aflag(STEP, 'leaves_field'), amod(STEP, 'fieldDuration', 'add', 3)] },
    previewAbility: STEP,
  },

  // ── Sprengbolzen (columns 3–5) ────────────────────────────────────────────
  {
    id: 'scm_sprengladung',
    name: 'Sprengladung',
    desc: 'Sprengbolzen: Die Explosion verursacht {v} % mehr Schaden und ihr Radius wächst um {v2} m.',
    descValues: { v: [8, 16], v2: [0.3, 0.6] },
    icon: 'bomb:shadow',
    kind: 'mod',
    maxRank: 2,
    pos: { x: 4, y: 0 },
    perRank: { abilityMods: [amod(BOLT, 'coeff', 'inc', 0.08), amod(BOLT, 'radius', 'add', 0.3)] },
    previewAbility: BOLT,
  },
  {
    id: 'scm_streubolzen',
    name: 'Streubolzen',
    desc:
      'Variante (nur eine wählbar). Sprengbolzen feuert {v} zusätzliche Bolzen im Fächer. Jeder Bolzen verursacht ' +
      'dafür {v2} % weniger Schaden.',
    descValues: { v: [2], v2: [45] },
    icon: 'arrow:shadow',
    kind: 'branch',
    maxRank: 1,
    pos: { x: 3, y: 1 },
    requires: ['scm_sprengladung'],
    requiredPoints: RP[1],
    exclusiveGroup: BOLT_VARIANT,
    atRank1: {
      abilityMods: [
        amod(BOLT, 'count', 'add', 2),
        amod(BOLT, 'spreadDeg', 'add', 24),
        amod(BOLT, 'coeff', 'more', -0.45),
        amod(BOLT, 'directCoeff', 'more', -0.45),
      ],
    },
    previewAbility: BOLT,
  },
  {
    id: 'scm_haftladung',
    name: 'Haftladung',
    desc:
      'Variante (nur eine wählbar). Der Bolzen bleibt im ersten Gegner (oder im Boden) stecken und detoniert erst ' +
      'nach {v} s – mit {v2} % mehr Schaden und {v3} m größerem Radius. Der Träger ist bis dahin verlangsamt.',
    descValues: { v: [1.5], v2: [60], v3: [1] },
    icon: 'explosion:shadow',
    kind: 'branch',
    maxRank: 1,
    pos: { x: 5, y: 1 },
    requires: ['scm_sprengladung'],
    requiredPoints: RP[1],
    exclusiveGroup: BOLT_VARIANT,
    atRank1: {
      abilityMods: [
        aflag(BOLT, 'sticky'),
        amod(BOLT, 'fuse', 'add', 1.5),
        amod(BOLT, 'coeff', 'more', 0.6),
        amod(BOLT, 'radius', 'add', 1),
      ],
    },
    previewAbility: BOLT,
  },
  {
    id: 'scm_kettenreaktion',
    name: 'Kettenreaktion',
    desc: 'Trifft Sprengbolzen mit einem Einsatz mindestens 3 Gegner, werden {v} % seiner Abklingzeit erstattet.',
    descValues: { v: [50] },
    icon: 'time:shadow',
    kind: 'mod',
    maxRank: 1,
    pos: { x: 4, y: 2 },
    requires: ['scm_streubolzen', 'scm_haftladung'],
    requiresAny: true,
    requiredPoints: RP[2],
    atRank1: { abilityMods: [amod(BOLT, 'refundPct', 'add', 0.5)] },
    previewAbility: BOLT,
  },

  // ── Schattenfalle (columns 6–8) ───────────────────────────────────────────
  {
    id: 'scm_fallenkunde',
    name: 'Fallenkunde',
    desc: 'Schattenfalle: {v} % mehr Schaden und {v2} s längere Verwurzelung.',
    descValues: { v: [10, 20], v2: [0.3, 0.6] },
    icon: 'trap:shadow',
    kind: 'mod',
    maxRank: 2,
    pos: { x: 7, y: 0 },
    perRank: { abilityMods: [amod(TRAP, 'coeff', 'inc', 0.1), amod(TRAP, 'rootDuration', 'add', 0.3)] },
    previewAbility: TRAP,
  },
  {
    id: 'scm_sogfalle',
    name: 'Sogfalle',
    desc:
      'Variante (nur eine wählbar). Schnappt die Falle zu, reißt sie zuerst alle Gegner in {v} m Umkreis in ihre ' +
      'Mitte und verwurzelt sie dann.',
    descValues: { v: [5] },
    icon: 'spiral:shadow',
    kind: 'branch',
    maxRank: 1,
    pos: { x: 6, y: 1 },
    requires: ['scm_fallenkunde'],
    requiredPoints: RP[1],
    exclusiveGroup: TRAP_VARIANT,
    atRank1: { abilityMods: [aflag(TRAP, 'vortex'), amod(TRAP, 'pullRadius', 'add', 5)] },
    previewAbility: TRAP,
  },
  {
    id: 'scm_giftfalle',
    name: 'Giftfalle',
    desc:
      'Variante (nur eine wählbar). Die Falle verursacht Giftschaden, vergiftet mit {v} Stapeln statt zu ' +
      'verwurzeln und hinterlässt eine Giftwolke statt eines Schattenfelds (zählt für Synergien als Giftwolke).',
    descValues: { v: [3] },
    icon: 'trap:poison',
    kind: 'branch',
    maxRank: 1,
    pos: { x: 8, y: 1 },
    requires: ['scm_fallenkunde'],
    requiredPoints: RP[1],
    exclusiveGroup: TRAP_VARIANT,
    atRank1: {
      abilityMods: [
        aflag(TRAP, 'poison'),
        amod(TRAP, 'poisonStacks', 'add', 3),
        amod(TRAP, 'rootDuration', 'more', -1),
      ],
    },
    previewAbility: TRAP,
  },
];

export const SCHATTEN_MODS_TREE: TalentTreeDef = {
  id: 'schatten_mods',
  name: 'Schattenkünste',
  desc:
    'Verändert, wie deine Kernfähigkeiten funktionieren: Schattenschritt, Sprengbolzen und Schattenfalle erhalten ' +
    'je eine von mehreren sich ausschließenden Varianten.',
  kind: 'mods',
  classId: 'schatten',
  pool: 'class',
  nodes: NODES,
  color: '#9a6be0',
};
