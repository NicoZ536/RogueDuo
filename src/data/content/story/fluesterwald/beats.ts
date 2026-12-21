/**
 * Flüsterwald story beats sb_fw_1..6 (STORY_BIBLE §5 Kapitel I, wiring §16.3):
 *   fw_exp1 → sb_fw_1, sb_fw_2 · fw_exp2 → sb_fw_3, sb_fw_4 · fw_exp3 → sb_fw_5 (before the boss room),
 *   sb_fw_6 (after the boss fight, in the seal chamber; see the package report for the fallback).
 */
import { DB } from '../../../registry';
import type { StoryBeatDef } from '../../../types';

const LK = 'npc_laternenkind';

const beats: StoryBeatDef[] = [
  {
    id: 'sb_fw_1',
    region: 'fluesterwald',
    name: 'Das Licht zwischen den Stämmen',
    staging: 'clearing_lantern',
    npc: LK,
    dialog: 'dlg_sb_fw_1',
    lore: ['lore_fw_01'],
    setFlags: ['story_laternenkind_getroffen'],
  },
  {
    id: 'sb_fw_2',
    region: 'fluesterwald',
    name: 'Das Wandbild der Sieben',
    staging: 'mural_ruin',
    npc: LK,
    dialog: 'dlg_sb_fw_2',
    lore: ['lore_fw_03'],
  },
  {
    id: 'sb_fw_3',
    region: 'fluesterwald',
    name: 'Der Herold im Laub',
    staging: 'ruin_courtyard',
    npc: 'npc_emmerich',
    dialog: 'dlg_sb_fw_3',
    lore: ['lore_fw_02'],
    setFlags: ['story_emmerich_getroffen'],
  },
  {
    id: 'sb_fw_4',
    region: 'fluesterwald',
    name: 'Der erste Funke',
    staging: 'camp_abandoned',
    npc: LK,
    dialog: 'dlg_sb_fw_4',
    lore: ['lore_fw_04'],
    setFlags: ['story_paartagebuch_gefunden'],
  },
  {
    id: 'sb_fw_5',
    region: 'fluesterwald',
    name: 'Die Stimmen im Stamm',
    staging: 'heartwood_antechamber',
    npc: LK,
    dialog: 'dlg_sb_fw_5',
    lore: ['lore_fw_10'],
  },
  {
    // After-boss scene: its dialog dlg_sb_fw_6 plays at the end of the boss death cutscene (beats cannot
    // be staged after the boss dies). The story room keeps only its staging; flags and lore come with the dialog.
    id: 'sb_fw_6',
    region: 'fluesterwald',
    name: 'Was übrig bleibt',
    staging: 'seal_chamber',
  },
];

DB.storyBeats.addAll(beats);
