/**
 * Chapter VI – story beats sb_ab_1…6 (docs/STORY_BIBLE.md §5, §16.3).
 * ab_exp1: sb_ab_1, sb_ab_2 · ab_exp2: sb_ab_3, sb_ab_4 · ab_exp3: sb_ab_5 (before the boss), sb_ab_6 (after it).
 */
import { DB } from '../../../registry';
import type { StoryBeatDef } from '../../../types';

const R = 'abgrund' as const;

const list: StoryBeatDef[] = [
  {
    id: 'sb_ab_1',
    region: R,
    name: 'Stimmen, die man kennt',
    dialog: 'dlg_sb_ab_1',
    npc: 'npc_liora',
    lore: ['lore_ab_01'],
    staging: 'echo_bridge',
  },
  {
    id: 'sb_ab_2',
    region: R,
    name: 'Das erste Paar',
    dialog: 'dlg_sb_ab_2',
    npc: 'npc_liora',
    lore: ['lore_ab_02', 'lore_ab_12'],
    staging: 'floating_ruin',
  },
  {
    id: 'sb_ab_3',
    region: R,
    name: 'Die siebte Kette',
    dialog: 'dlg_sb_ab_3',
    npc: 'npc_liora',
    lore: ['lore_ab_03', 'lore_ab_09'],
    setFlags: ['story_siebte_kette'],
    staging: 'chain_pit',
  },
  {
    id: 'sb_ab_4',
    region: R,
    name: 'Der Spiegel',
    dialog: 'dlg_sb_ab_4',
    npc: 'npc_liora',
    lore: ['lore_ab_04'],
    staging: 'mirror_hall',
  },
  {
    id: 'sb_ab_5',
    region: R,
    name: 'Die Kanzel',
    dialog: 'dlg_sb_ab_5',
    npc: 'npc_liora',
    lore: ['lore_ab_07', 'lore_ab_10'],
    setFlags: ['story_e2b'],
    staging: 'pulpit_void',
  },
  {
    // After-boss scene: its dialog dlg_sb_ab_6 plays at the end of the boss death cutscene (beats cannot
    // be staged after the boss dies). The story room keeps only its staging; flags and lore come with the dialog.
    id: 'sb_ab_6',
    region: R,
    name: 'Ihr eigener Satz',
    staging: 'pulpit_void_after',
  },
];

DB.storyBeats.addAll(list);
