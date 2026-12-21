/**
 * Chapter II – Aschelande: story beats sb_al_1 … sb_al_6 (docs/STORY_BIBLE.md §5, wiring §16.3).
 * al_exp1: sb_al_1, sb_al_2 · al_exp2: sb_al_3, sb_al_4 · al_exp3: sb_al_5 (before the boss), sb_al_6 (after).
 */
import { DB } from '../../../registry';
import type { StoryBeatDef } from '../../../types';

const beats: StoryBeatDef[] = [
  {
    id: 'sb_al_1',
    region: 'aschelande',
    name: 'Die Zählung',
    staging: 'battlefield_ash',
    npc: 'npc_laternenkind',
    dialog: 'dlg_sb_al_1',
    lore: ['lore_al_06', 'lore_al_01'],
  },
  {
    id: 'sb_al_2',
    region: 'aschelande',
    name: 'Quendels Waage',
    staging: 'camp_merchant',
    npc: 'npc_quendel',
    dialog: 'dlg_sb_al_2',
    lore: ['lore_al_04'],
  },
  {
    id: 'sb_al_3',
    region: 'aschelande',
    name: 'Die Halbe',
    staging: 'camp_hidden',
    npc: 'npc_maren',
    dialog: 'dlg_sb_al_3',
    lore: ['lore_al_08'],
    setFlags: ['story_maren_getroffen'],
  },
  {
    id: 'sb_al_4',
    region: 'aschelande',
    name: 'Sieben Gussformen',
    staging: 'forge_hall',
    npc: 'npc_laternenkind',
    dialog: 'dlg_sb_al_4',
    lore: ['lore_al_02', 'lore_al_07'],
    setFlags: ['story_gussauftrag'],
  },
  {
    id: 'sb_al_5',
    region: 'aschelande',
    name: 'Appell',
    staging: 'parade_ground',
    npc: 'npc_laternenkind',
    dialog: 'dlg_sb_al_5',
    lore: ['lore_al_12'],
  },
  {
    // After-boss scene: its dialog dlg_sb_al_6 plays at the end of the boss death cutscene (beats cannot
    // be staged after the boss dies). The story room keeps only its staging; flags and lore come with the dialog.
    id: 'sb_al_6',
    region: 'aschelande',
    name: 'Wegtreten',
    staging: 'pyre_court',
  },
];

DB.storyBeats.addAll(beats);
