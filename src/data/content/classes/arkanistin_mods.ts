/**
 * Arkanistin — Modifikationsbaum ('arkanistin_mods'). Proves the AbilityMod engine: every node changes real
 * simulation behaviour through params / flags (see src/sim/scripts/arkanistin.ts for the Feuerball script).
 *
 * Feuerball forms (mutually exclusive, group 'ar_feuerball_form'):
 *   Meteor        flag 'meteor'        slow, large delayed impact at the target point
 *   Seelenflamme  flag 'homing'        homing soul flame
 *   Flammenwirbel flag 'flame_vortex'  explodes into a rotating fire field
 */
import { DB } from '../../registry';
import type { TalentTreeDef } from '../../types';

const TREE: TalentTreeDef = {
  id: 'arkanistin_mods',
  name: 'Zauberformung',
  desc: 'Forme deine Zauber um: neue Wirkungsweisen, zusätzliche Effekte und Spezialisierungen für einzelne Fähigkeiten.',
  kind: 'mods',
  classId: 'arkanistin',
  pool: 'class',
  color: '#d06bff',
  nodes: [
    // ── Feuerball: three exclusive forms ─────────────────────────────────────
    {
      id: 'arm_fb_meteor',
      name: 'Meteor',
      desc: 'Feuerball wird zum Meteor: Er schlägt nach kurzer Verzögerung am Zielort ein, trifft ein viel größeres Gebiet und verursacht deutlich mehr Schaden — kostet aber mehr Mana und hat eine längere Abklingzeit.',
      icon: 'meteor:fire',
      kind: 'branch',
      maxRank: 1,
      pos: { x: 0, y: 0 },
      exclusiveGroup: 'ar_feuerball_form',
      previewAbility: 'ar_feuerball',
      atRank1: {
        abilityMods: [
          { ability: 'ar_feuerball', flag: 'meteor' },
          { ability: 'ar_feuerball', param: 'cooldown', op: 'add', value: 3 },
          { ability: 'ar_feuerball', param: 'cost', op: 'add', value: 10 },
          { ability: 'ar_feuerball', param: 'windup', op: 'add', value: 0.15 },
        ],
      },
    },
    {
      id: 'arm_fb_seelenflamme',
      name: 'Seelenflamme',
      desc: 'Feuerball wird zur Seelenflamme: Sie verfolgt ihr Ziel selbstständig und fliegt länger, verursacht aber 15 % weniger Schaden.',
      icon: 'soul:fire',
      kind: 'branch',
      maxRank: 1,
      pos: { x: 2, y: 0 },
      exclusiveGroup: 'ar_feuerball_form',
      previewAbility: 'ar_feuerball',
      atRank1: {
        abilityMods: [
          { ability: 'ar_feuerball', flag: 'homing' },
          { ability: 'ar_feuerball', param: 'coeff', op: 'more', value: -0.15 },
        ],
      },
    },
    {
      id: 'arm_fb_flammenwirbel',
      name: 'Flammenwirbel',
      desc: 'Feuerball explodiert zu einem rotierenden Flammenwirbel, der 4 s lang alle Gegner in seinem Feld verbrennt.',
      icon: 'tornado:fire',
      kind: 'branch',
      maxRank: 1,
      pos: { x: 4, y: 0 },
      exclusiveGroup: 'ar_feuerball_form',
      previewAbility: 'ar_feuerball',
      atRank1: {
        abilityMods: [
          { ability: 'ar_feuerball', flag: 'flame_vortex' },
          { ability: 'ar_feuerball', param: 'cooldown', op: 'add', value: 1 },
        ],
      },
    },
    // ── Feuerball: further directions ────────────────────────────────────────
    {
      id: 'arm_fb_explosion',
      name: 'Gewaltige Explosion',
      desc: 'Der Explosionsradius von Feuerball (auch von Meteor und Flammenwirbel) ist um {v} % größer. Feuerball zählt als explosiver Zauber und bringt Schattenfallen deines Partners zur Detonation.',
      descValues: { v: [15, 30, 45] },
      icon: 'explosion:fire',
      kind: 'mod',
      maxRank: 3,
      pos: { x: 0, y: 1 },
      previewAbility: 'ar_feuerball',
      perRank: {
        abilityMods: [
          { ability: 'ar_feuerball', param: 'explodeRadius', op: 'inc', value: 0.15 },
          { ability: 'ar_feuerball', param: 'meteorRadius', op: 'inc', value: 0.15 },
          { ability: 'ar_feuerball', param: 'vortexRadius', op: 'inc', value: 0.15 },
        ],
      },
      // the ability half of the synergy Schattenexplosion (shadow_trap × explosive)
      atRank1: { abilityMods: [{ ability: 'ar_feuerball', flag: 'tag:explosive' }] },
    },
    {
      id: 'arm_fb_mehrfach',
      name: 'Feuersalve',
      desc: 'Feuerball feuert {v} zusätzliche(s) Geschoss(e); jedes Geschoss verursacht dafür weniger Schaden.',
      descValues: { v: [1, 2] },
      icon: 'fireball:fire',
      kind: 'mod',
      maxRank: 2,
      pos: { x: 1, y: 1 },
      previewAbility: 'ar_feuerball',
      perRank: {
        abilityMods: [
          { ability: 'ar_feuerball', param: 'count', op: 'add', value: 1 },
          { ability: 'ar_feuerball', param: 'coeff', op: 'more', value: -0.22 },
          { ability: 'ar_feuerball', param: 'meteorCoeff', op: 'more', value: -0.22 },
        ],
      },
    },
    {
      id: 'arm_fb_brand',
      name: 'Zündstoff',
      desc: 'Feuerball setzt getroffene Gegner mit {v} % Wahrscheinlichkeit in Brand. Auf höchstem Rang entstehen zwei Stapel.',
      descValues: { v: [34, 67, 100] },
      icon: 'ember:fire',
      kind: 'mod',
      maxRank: 3,
      pos: { x: 2, y: 1 },
      previewAbility: 'ar_feuerball',
      perRank: { abilityMods: [{ ability: 'ar_feuerball', param: 'st_burn', op: 'add', value: 0.34 }] },
      atMax: { abilityMods: [{ ability: 'ar_feuerball', param: 'st_burn_stacks', op: 'add', value: 2 }] },
    },
    {
      id: 'arm_fb_feuerfeld',
      name: 'Verbrannte Erde',
      desc: 'Feuerball hinterlässt am Einschlagsort für 4 s ein Feuerfeld.',
      icon: 'flame:fire',
      kind: 'mod',
      maxRank: 1,
      pos: { x: 3, y: 1 },
      previewAbility: 'ar_feuerball',
      atRank1: { abilityMods: [{ ability: 'ar_feuerball', flag: 'leaves_fire' }] },
    },
    {
      id: 'arm_fb_krit',
      name: 'Glutkern',
      desc: 'Feuerball hat +{v} % kritische Trefferchance. Auf höchstem Rang zusätzlich +30 % kritischen Schaden.',
      descValues: { v: [8, 16, 24] },
      icon: 'crit:fire',
      kind: 'mod',
      maxRank: 3,
      pos: { x: 4, y: 1 },
      previewAbility: 'ar_feuerball',
      perRank: { abilityMods: [{ ability: 'ar_feuerball', param: 'critBonus', op: 'add', value: 0.08 }] },
      atMax: { abilityMods: [{ ability: 'ar_feuerball', param: 'critDmgBonus', op: 'add', value: 0.3 }] },
    },
    {
      id: 'arm_fb_elementar',
      name: 'Elementarer Einklang',
      desc: 'Trifft Feuerball ein unterkühltes, eingefrorenes oder durchnässtes Ziel, verursacht er 30 % mehr Schaden und entlädt einen Kettenblitz auf bis zu zwei weitere Gegner.',
      icon: 'chain_lightning:lightning',
      kind: 'synergy',
      maxRank: 1,
      pos: { x: 2, y: 2 },
      requires: ['arm_fb_brand', 'arm_fb_explosion'],
      requiresAny: true,
      previewAbility: 'ar_feuerball',
      atRank1: { abilityMods: [{ ability: 'ar_feuerball', flag: 'elemental' }] },
    },
    // ── other abilities ──────────────────────────────────────────────────────
    {
      id: 'arm_nova_tiefkuehl',
      name: 'Tiefkühlung',
      desc: 'Frostnova verursacht {v} zusätzliche(n) Stapel Unterkühlung und hat einen um 10 % größeren Radius pro Rang. Auf höchstem Rang friert sie Getroffene sofort ein.',
      descValues: { v: [1, 2] },
      icon: 'frost_nova:frost',
      kind: 'mod',
      maxRank: 2,
      pos: { x: 0, y: 3 },
      previewAbility: 'ar_frostnova',
      perRank: {
        abilityMods: [
          { ability: 'ar_frostnova', param: 'st_chill_stacks', op: 'add', value: 1 },
          { ability: 'ar_frostnova', param: 'radius', op: 'inc', value: 0.1 },
        ],
      },
      // five stacks at once do not freeze by themselves (the interaction needs a target that is already chilled)
      atMax: { abilityMods: [{ ability: 'ar_frostnova', param: 'st_freeze', op: 'add', value: 1 }] },
    },
    {
      id: 'arm_strahl_fokus',
      name: 'Gebündelter Strahl',
      desc: 'Arkaner Strahl verursacht {v} % mehr Schaden. Auf höchstem Rang kanalisiert er 1 s länger.',
      descValues: { v: [10, 20, 30] },
      icon: 'beam:arcane',
      kind: 'mod',
      maxRank: 3,
      pos: { x: 2, y: 3 },
      previewAbility: 'ar_arkaner_strahl',
      perRank: { abilityMods: [{ ability: 'ar_arkaner_strahl', param: 'coeff', op: 'inc', value: 0.1 }] },
      atMax: { abilityMods: [{ ability: 'ar_arkaner_strahl', param: 'channel', op: 'add', value: 1 }] },
    },
    {
      id: 'arm_feuer_meisterschaft',
      name: 'Flammenbeherrschung',
      desc: 'Alle Feuerfähigkeiten haben eine um {v} % kürzere Abklingzeit.',
      descValues: { v: [4, 8, 12, 16, 20] },
      icon: 'flame:fire',
      kind: 'mastery',
      maxRank: 5,
      pos: { x: 4, y: 3 },
      requiredPoints: 5,
      perRank: { abilityMods: [{ ability: 'tag:fire', param: 'cooldown', op: 'inc', value: -0.04 }] },
    },
    {
      id: 'arm_basic_ueberladung',
      name: 'Überladene Angriffe',
      desc: 'Grundangriffe verursachen {v} % mehr Schaden.',
      descValues: { v: [5, 10, 15] },
      icon: 'wand:arcane',
      kind: 'mod',
      maxRank: 3,
      pos: { x: 1, y: 3 },
      perRank: {
        abilityMods: [
          { ability: 'slot:basic', param: 'coeff', op: 'inc', value: 0.05 },
          { ability: 'slot:basic', param: 'coeff2', op: 'inc', value: 0.05 },
          { ability: 'slot:basic', param: 'coeff3', op: 'inc', value: 0.05 },
        ],
      },
    },
  ],
};

DB.talentTrees.add(TREE);
