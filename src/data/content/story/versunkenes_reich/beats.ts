/**
 * Chapter III – story beats sb_vr_1 … sb_vr_6 (STORY_BIBLE §5, Kapitel III; wiring §16.3:
 * vr_exp1 → sb_vr_1/2, vr_exp2 → sb_vr_3/4, vr_exp3 → sb_vr_5 before the boss, sb_vr_6 after the boss).
 *
 * E1 placement: the vision itself plays inside cs_boss_letzter_koenig_death (immediately followed by D3, so the
 * decision is never made without the knowledge it is about). sb_vr_6 is the quiet after-scene in the throne hall
 * that reacts to D3 (played inside cs_boss_letzter_koenig_death; dlg_dec_krone sets story_e1).
 */
import { DB } from '../../../registry';
import type { StoryBeatDef } from '../../../types';

const R = 'versunkenes_reich' as const;

const B: StoryBeatDef[] = [
  {
    id: 'sb_vr_1',
    region: R,
    name: 'Die Glocken unter Wasser',
    staging: 'flooded_plaza',
    npc: 'npc_emmerich',
    dialog: 'dlg_sb_vr_1',
    lore: ['lore_vr_01'],
  },
  {
    id: 'sb_vr_2',
    region: R,
    name: 'Das Kinderzimmer',
    staging: 'nursery_ruin',
    npc: 'npc_laternenkind',
    dialog: 'dlg_sb_vr_2',
    lore: ['lore_vr_02', 'lore_vr_03'],
  },
  {
    id: 'sb_vr_3',
    region: R,
    name: 'Hofstaat',
    staging: 'throne_antechamber',
    npc: 'npc_laternenkind',
    // the cutscene carries dlg_sb_vr_3 as a dialog step – do not stage the dialog separately
    cutscene: 'cs_vr_rat_der_sieben',
    lore: ['lore_vr_05'],
  },
  {
    id: 'sb_vr_4',
    region: R,
    name: 'Der Brief an die Sieben',
    staging: 'archive_flooded',
    npc: 'npc_laternenkind',
    dialog: 'dlg_sb_vr_4',
    lore: ['lore_vr_06', 'lore_vr_10'],
    setFlags: ['story_brief_an_die_sieben'],
  },
  {
    id: 'sb_vr_5',
    region: R,
    name: 'Der leere Stuhl',
    staging: 'throne_hall',
    npc: 'npc_laternenkind',
    dialog: 'dlg_sb_vr_5',
    lore: ['lore_vr_11'],
  },
  {
    // After-boss scene: its dialog dlg_sb_vr_6 plays at the end of the boss death cutscene (beats cannot
    // be staged after the boss dies). The story room keeps only its staging; flags and lore come with the dialog.
    id: 'sb_vr_6',
    region: R,
    name: 'Die letzte Audienz',
    staging: 'vision',
  },
];

DB.storyBeats.addAll(B);

export const VR_BEATS = B;
