/**
 * Chapter V story beats (bible §5, Kapitel V). Wiring per bible §16.3:
 * vw_exp1 → sb_vw_1, sb_vw_2 · vw_exp2 → sb_vw_3, sb_vw_4 · vw_exp3 → sb_vw_5 (before the boss), sb_vw_6 (after).
 *
 * Where a beat has both `cutscene` and `dialog`, the cutscene only stages the room (camera, vfx) and is meant to
 * play first; the dialog carries the text. The cutscene does not embed the dialog.
 */
import { DB } from '../../../registry';
import type { StoryBeatDef } from '../../../types';

const R = 'vergessene_wueste' as const;

const beats: StoryBeatDef[] = [
  {
    id: 'sb_vw_1',
    region: R,
    name: 'Wegweiser ohne Schrift',
    staging: 'signpost_ruin',
    npc: 'npc_liora',
    dialog: 'dlg_sb_vw_1',
    lore: ['lore_vw_01'],
  },
  {
    id: 'sb_vw_2',
    region: R,
    name: 'Quendels Kontobuch',
    staging: 'camp_merchant',
    npc: 'npc_quendel',
    dialog: 'dlg_sb_vw_2',
    lore: ['lore_vw_02'],
    setFlags: ['story_kontobuch'],
  },
  {
    id: 'sb_vw_3',
    region: R,
    name: 'Der Lehrsaal',
    staging: 'lecture_hall_buried',
    npc: 'npc_liora',
    cutscene: 'cs_vw_sb3_lehrsaal',
    dialog: 'dlg_sb_vw_3',
    lore: ['lore_vw_04', 'lore_vw_03'],
  },
  {
    id: 'sb_vw_4',
    region: R,
    name: 'Die Dreizehn',
    staging: 'vault_glass',
    npc: 'npc_liora',
    cutscene: 'cs_vw_sb4_glas',
    dialog: 'dlg_sb_vw_4',
    lore: ['lore_vw_05', 'lore_vw_12'],
    setFlags: ['story_register_der_dreizehn'],
  },
  {
    id: 'sb_vw_5',
    region: R,
    name: 'Der Vertrag der Sieben',
    staging: 'ritual_archive',
    npc: 'npc_liora',
    cutscene: 'cs_vw_sb5_vertrag',
    dialog: 'dlg_sb_vw_5',
    lore: ['lore_vw_06', 'lore_vw_07'],
    setFlags: ['story_e2a'],
  },
  {
    // After-boss scene: its dialog dlg_sb_vw_6 plays at the end of the boss death cutscene (beats cannot
    // be staged after the boss dies). The story room keeps only its staging; flags and lore come with the dialog.
    id: 'sb_vw_6',
    region: R,
    name: 'Du wusstest es',
    staging: 'ritual_archive_after',
  },
];

DB.storyBeats.addAll(beats);
