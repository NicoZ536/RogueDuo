/**
 * Story beats of chapter VII (bible §5, Kapitel VII). sb_fi_1/2 → fi_exp1, sb_fi_3/4 → fi_exp2,
 * sb_fi_5 (before the boss room) / sb_fi_6 (after phase V, before D12) → fi_exp3.
 * sb_fi_6 is additionally played from cs_boss_nharos_death (bible §17.3 fallback) – see package report.
 */
import { DB } from '../../../registry';
import type { StoryBeatDef } from '../../../types';

const beats: StoryBeatDef[] = [
  {
    id: 'sb_fi_1',
    region: 'finsternis',
    name: 'Die Stadt, die ansteht',
    staging: 'city_square',
    npc: 'npc_liora',
    dialog: 'dlg_sb_fi_1',
    lore: ['lore_fi_01', 'lore_fi_06'],
  },
  {
    id: 'sb_fi_2',
    region: 'finsternis',
    name: 'Das Buch des Richters',
    staging: 'court_hall',
    npc: 'npc_liora',
    dialog: 'dlg_sb_fi_2',
    lore: ['lore_fi_02', 'lore_fi_03'],
    setFlags: ['story_e3_buch'],
  },
  {
    id: 'sb_fi_3',
    region: 'finsternis',
    name: 'Die Nacht der Zügelung',
    staging: 'ritual_court',
    npc: 'npc_liora',
    dialog: 'dlg_sb_fi_3',
    lore: ['lore_fi_04', 'lore_fi_08'],
  },
  {
    id: 'sb_fi_4',
    region: 'finsternis',
    name: 'Am Saum',
    staging: 'vision',
    npc: 'npc_liora',
    dialog: 'dlg_sb_fi_4',
    lore: ['lore_fi_05'],
    setFlags: ['story_e3_saum'],
  },
  {
    id: 'sb_fi_5',
    region: 'finsternis',
    name: 'Die Schwelle',
    staging: 'threshold',
    npc: 'npc_liora',
    dialog: 'dlg_sb_fi_5',
    lore: ['lore_fi_10', 'lore_fi_09'],
    setFlags: ['story_e3'],
  },
  {
    // After-boss scene: its dialog dlg_sb_fi_6 plays at the end of the boss death cutscene (beats cannot
    // be staged after the boss dies). The story room keeps only its staging; flags and lore come with the dialog.
    id: 'sb_fi_6',
    region: 'finsternis',
    name: 'Vor der Wahl',
    staging: 'threshold_open',
  },
];

DB.storyBeats.addAll(beats);
