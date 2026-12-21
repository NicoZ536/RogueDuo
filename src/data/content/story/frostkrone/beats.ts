/**
 * Chapter IV – Frostkrone: story beats sb_fk_1 … sb_fk_6 (STORY_BIBLE §5, wiring §16.3).
 * fk_exp1: sb_fk_1, sb_fk_2 · fk_exp2: sb_fk_3, sb_fk_4 · fk_exp3: sb_fk_5 (before the boss room), sb_fk_6 (after
 * the fight, in the arena). Where a beat has both `cutscene` and `dialog`, the cutscene is pure staging and is
 * expected to play first; it contains no dialog step itself.
 */
import { DB } from '../../../registry';
import type { StoryBeatDef } from '../../../types';

const R = 'frostkrone' as const;

const defs: StoryBeatDef[] = [
  {
    id: 'sb_fk_1',
    region: R,
    name: 'Marens Spur',
    staging: 'camp_snow',
    npc: 'npc_laternenkind',
    dialog: 'dlg_sb_fk_1',
    lore: ['lore_fk_01', 'lore_fk_13'],
  },
  {
    id: 'sb_fk_2',
    region: R,
    name: 'Der Gefrorene Zug',
    staging: 'frozen_procession',
    npc: 'npc_laternenkind',
    dialog: 'dlg_sb_fk_2',
    lore: ['lore_fk_02'],
  },
  {
    id: 'sb_fk_3',
    region: R,
    name: 'Wiegenlied',
    staging: 'frozen_chapel',
    npc: 'npc_laternenkind',
    cutscene: 'cs_fk_wiegenlied',
    dialog: 'dlg_sb_fk_3',
    lore: ['lore_fk_04', 'lore_fk_03'],
  },
  {
    id: 'sb_fk_4',
    region: R,
    name: 'Joss',
    staging: 'ice_gallery',
    npc: 'npc_joss',
    cutscene: 'cs_fk_galerie',
    dialog: 'dlg_sb_fk_4',
    lore: ['lore_fk_10', 'lore_fk_06'],
    setFlags: ['story_joss_gefunden'],
  },
  {
    id: 'sb_fk_5',
    region: R,
    name: 'Die Stille Halle',
    staging: 'crypt_ice',
    cutscene: 'cs_fk_gesicht_im_eis',
    dialog: 'dlg_sb_fk_5',
    lore: ['lore_fk_11', 'lore_fk_08'],
  },
  {
    // After-boss scene: its dialog dlg_sb_fk_6 plays at the end of the boss death cutscene (beats cannot
    // be staged after the boss dies). The story room keeps only its staging; flags and lore come with the dialog.
    id: 'sb_fk_6',
    region: R,
    name: 'Ihr Name',
    staging: 'crypt_ice_after',
  },
];

DB.storyBeats.addAll(defs);

export const FK_BEAT_IDS: readonly string[] = defs.map((d) => d.id);
