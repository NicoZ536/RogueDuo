/**
 * 'paladin_mods' — ability modification tree (node prefix `pam_`, 12 nodes, 18 ranks).
 *
 * One column group per signature skill (Lichtlanze x 0–2, Heiliger Schild x 3–5, Vergeltungsschlag x 6–8):
 * a multi-rank upgrade node on top and three mutually exclusive behaviour variants below it.
 * Every variant sets an AbilityMod flag (behaviour spec: docs/classes/paladin.md) plus the numbers it needs.
 */
import type { TalentNode, TalentTreeDef } from '../../../types';
import { PALADIN_COLOR, aflag, node, pmod, rk, tree } from './helpers';

const TIERS = [0, 1] as const;

const LANZE = 'pa_lichtlanze';
const SCHILD = 'pa_heiliger_schild';
const SCHLAG = 'pa_vergeltungsschlag';

const nodes: TalentNode[] = [
  // ── Lichtlanze ────────────────────────────────────────────────────────────
  node(
    'pam_lanze_fokus',
    'Gebündeltes Licht',
    'mod',
    3,
    [1, 0],
    'light_ray:holy',
    'Lichtlanze: Schaden +{v} %, Heilung durchflogener Verbündeter +{v2} % ihrer maximalen LP.',
    {
      requiredLevel: 3,
      previewAbility: LANZE,
      v: { v: rk(8, 3), v2: rk(1, 3) },
      perRank: { abilityMods: [pmod(LANZE, 'coeff', 'inc', 0.08), pmod(LANZE, 'allyHealPct', 'add', 0.01)] },
    },
  ),
  node(
    'pam_lanze_sonnenspeer',
    'Sonnenspeer',
    'branch',
    1,
    [0, 1],
    'spear:holy',
    'Die Lanze durchbohrt nicht mehr, sondern detoniert am ersten Gegner (oder am Ende ihrer Flugbahn): {v} % mehr Schaden an allen Gegnern im Umkreis von {v2} m, die außerdem {v3} s lang geblendet sind.',
    {
      requires: ['pam_lanze_fokus'],
      requiredLevel: 10,
      exclusiveGroup: 'pam_lichtlanze',
      previewAbility: LANZE,
      v: { v: [15], v2: [3.5], v3: [2] },
      atRank1: {
        abilityMods: [aflag(LANZE, 'sonnenspeer'), pmod(LANZE, 'coeff', 'inc', 0.15), pmod(LANZE, 'explodeRadius', 'add', 3.5), pmod(LANZE, 'blindDuration', 'add', 2)],
      },
    },
  ),
  node(
    'pam_lanze_prisma',
    'Prismenlanze',
    'branch',
    1,
    [1, 1],
    'crystal:holy',
    'Am ersten getroffenen Gegner spaltet sich die Lanze in {v} kleinere Lanzen auf, die sich hinter ihm auffächern und je {v2} % Waffenschaden verursachen. Die Hauptlanze verursacht {v3} % weniger Schaden.',
    {
      requires: ['pam_lanze_fokus'],
      requiredLevel: 10,
      exclusiveGroup: 'pam_lichtlanze',
      previewAbility: LANZE,
      v: { v: [3], v2: [45], v3: [15] },
      atRank1: {
        abilityMods: [aflag(LANZE, 'prisma'), pmod(LANZE, 'splitCount', 'add', 3), pmod(LANZE, 'splitCoeff', 'add', 0.45), pmod(LANZE, 'coeff', 'inc', -0.15)],
      },
    },
  ),
  node(
    'pam_lanze_strahl',
    'Läuternder Strahl',
    'branch',
    1,
    [2, 1],
    'beam:holy',
    'Statt einer Lanze kanalisierst du {v} s lang einen Lichtstrahl, der {v2}-mal für je {v3} % Waffenschaden trifft und Verbündete im Strahl bei jedem Impuls heilt (Lanzenheilung um {v5} % verringert). Abklingzeit +{v4} s.',
    {
      requires: ['pam_lanze_fokus'],
      requiredLevel: 10,
      exclusiveGroup: 'pam_lichtlanze',
      previewAbility: LANZE,
      v: { v: [1.2], v2: [6], v3: [45], v4: [2], v5: [60] },
      atRank1: {
        abilityMods: [
          aflag(LANZE, 'strahl'),
          pmod(LANZE, 'beamDuration', 'add', 1.2),
          pmod(LANZE, 'beamTicks', 'add', 6),
          pmod(LANZE, 'beamTickCoeff', 'add', 0.45),
          pmod(LANZE, 'allyHealPct', 'more', -0.6),
          pmod(LANZE, 'cooldown', 'add', 2),
        ],
      },
    },
  ),

  // ── Heiliger Schild ───────────────────────────────────────────────────────
  node('pam_schild_segen', 'Gesegneter Stahl', 'mod', 3, [4, 0], 'shield:holy', 'Heiliger Schild: Schildwert +{v} % deiner maximalen LP, Dauer +{v2} s.', {
    requiredLevel: 3,
    previewAbility: SCHILD,
    v: { v: rk(1.5, 3), v2: rk(0.5, 3) },
    perRank: { abilityMods: [pmod(SCHILD, 'shieldPct', 'add', 0.015), pmod(SCHILD, 'duration', 'add', 0.5)] },
  }),
  node(
    'pam_schild_spiegel',
    'Spiegelschild',
    'branch',
    1,
    [3, 1],
    'mirror:holy',
    'Solange der Schild hält, werden feindliche Geschosse zurückgeworfen ({v} % Waffenschaden als Heiligschaden am Schützen) und Nahkampfangreifer erleiden {v2} % Waffenschaden. Der Schildwert ist um {v3} % verringert.',
    {
      requires: ['pam_schild_segen'],
      requiredLevel: 10,
      exclusiveGroup: 'pam_heiliger_schild',
      previewAbility: SCHILD,
      v: { v: [100], v2: [35], v3: [25] },
      atRank1: {
        abilityMods: [aflag(SCHILD, 'spiegel'), pmod(SCHILD, 'reflectCoeff', 'add', 1), pmod(SCHILD, 'thornsCoeff', 'add', 0.35), pmod(SCHILD, 'shieldPct', 'inc', -0.25)],
      },
    },
  ),
  node(
    'pam_schild_aegis',
    'Geteilte Ägis',
    'branch',
    1,
    [4, 1],
    'link:holy',
    'Dein Partner erhält {v} Prozentpunkte mehr vom Schildwert (also den vollen Schild), die Reichweite steigt um {v2} m, und solange beide Schilde halten, werden {v3} % des Schadens am Partner auf deinen Schild umgeleitet.',
    {
      requires: ['pam_schild_segen'],
      requiredLevel: 10,
      exclusiveGroup: 'pam_heiliger_schild',
      previewAbility: SCHILD,
      v: { v: [30], v2: [4], v3: [30] },
      atRank1: {
        abilityMods: [aflag(SCHILD, 'aegis'), pmod(SCHILD, 'partnerPct', 'add', 0.3), pmod(SCHILD, 'partnerRange', 'add', 4), pmod(SCHILD, 'redirectPct', 'add', 0.3)],
      },
    },
  ),
  node(
    'pam_schild_zorn',
    'Zornesschild',
    'branch',
    1,
    [5, 1],
    'explosion:holy',
    'Setze die Fähigkeit erneut ein, um den Schild vorzeitig zu sprengen: Der Lichtstoß verursacht {v} % mehr Schaden und zusätzlich {v2} % des verbliebenen Schildwerts als Heiligschaden. Der Schild hält {v3} s kürzer.',
    {
      requires: ['pam_schild_segen'],
      requiredLevel: 10,
      exclusiveGroup: 'pam_heiliger_schild',
      previewAbility: SCHILD,
      v: { v: [50], v2: [100], v3: [2] },
      atRank1: {
        abilityMods: [aflag(SCHILD, 'zornesschild'), pmod(SCHILD, 'burstCoeff', 'inc', 0.5), pmod(SCHILD, 'detonateShieldDmg', 'add', 1), pmod(SCHILD, 'duration', 'add', -2)],
      },
    },
  ),

  // ── Vergeltungsschlag ─────────────────────────────────────────────────────
  node(
    'pam_schlag_zorn',
    'Aufgestauter Zorn',
    'mod',
    3,
    [7, 0],
    'smash:holy',
    'Vergeltungsschlag: entlädt weitere {v} % des erlittenen Schadens, Grundschaden +{v2} %.',
    {
      requiredLevel: 3,
      previewAbility: SCHLAG,
      v: { v: rk(10, 3), v2: rk(6, 3) },
      perRank: { abilityMods: [pmod(SCHLAG, 'storePct', 'add', 0.1), pmod(SCHLAG, 'coeff', 'inc', 0.06)] },
    },
  ),
  node(
    'pam_schlag_parade',
    'Parade',
    'branch',
    1,
    [6, 1],
    'sword_shield:holy',
    'Statt sofort zuzuschlagen, nimmst du {v} s lang eine Paradehaltung ein, die alle Treffer von vorn abwehrt. Wehrst du etwas ab, folgt ein Konter mit {v2} % mehr Schaden, der {v3} s lang betäubt; sonst trifft der Schlag {v4} % schwächer.',
    {
      requires: ['pam_schlag_zorn'],
      requiredLevel: 10,
      exclusiveGroup: 'pam_vergeltungsschlag',
      previewAbility: SCHLAG,
      v: { v: [0.5], v2: [80], v3: [1], v4: [30] },
      atRank1: {
        abilityMods: [
          aflag(SCHLAG, 'parade'),
          pmod(SCHLAG, 'parryWindow', 'add', 0.5),
          pmod(SCHLAG, 'parryBonus', 'add', 0.8),
          pmod(SCHLAG, 'stunDuration', 'add', 1),
          pmod(SCHLAG, 'whiffFactor', 'add', -0.3),
        ],
      },
    },
  ),
  node(
    'pam_schlag_richthammer',
    'Richthammer',
    'branch',
    1,
    [7, 1],
    'hammer:holy',
    'Du schleuderst einen Hammer aus Licht, der Gegner durchschlägt und zu dir zurückkehrt: Reichweite +{v} m, Schaden −{v2} %. Der gespeicherte Vergeltungsschaden trifft nur das erste Ziel.',
    {
      requires: ['pam_schlag_zorn'],
      requiredLevel: 10,
      exclusiveGroup: 'pam_vergeltungsschlag',
      previewAbility: SCHLAG,
      v: { v: [9], v2: [20] },
      atRank1: { abilityMods: [aflag(SCHLAG, 'richthammer'), pmod(SCHLAG, 'range', 'add', 9), pmod(SCHLAG, 'coeff', 'inc', -0.2)] },
    },
  ),
  node(
    'pam_schlag_erschuetterung',
    'Erschütterung',
    'branch',
    1,
    [8, 1],
    'quake:holy',
    'Der Schlag wird zu einem Rundumschlag im Umkreis von {v} m, der Gegner {v2} s lang verlangsamt und 4 s lang Geweihten Boden hinterlässt. Schaden −{v3} %.',
    {
      requires: ['pam_schlag_zorn'],
      requiredLevel: 10,
      exclusiveGroup: 'pam_vergeltungsschlag',
      previewAbility: SCHLAG,
      v: { v: [4], v2: [3], v3: [15] },
      atRank1: {
        abilityMods: [aflag(SCHLAG, 'erschuetterung'), pmod(SCHLAG, 'quakeRadius', 'add', 4), pmod(SCHLAG, 'slowDuration', 'add', 3), pmod(SCHLAG, 'coeff', 'inc', -0.15)],
      },
    },
  ),
];

export const PALADIN_MODS_TREE: TalentTreeDef = tree(
  {
    id: 'paladin_mods',
    name: 'Formen des Lichts',
    desc: 'Verändert Lichtlanze, Heiligen Schild und Vergeltungsschlag: je eine Verstärkung und drei sich ausschließende Varianten.',
    kind: 'mods',
    color: PALADIN_COLOR,
  },
  TIERS,
  nodes,
);
