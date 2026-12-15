/**
 * Story package: chapter II – Aschelande (al), boss_malgrath
 *
 * Owns (see docs/STORY_BIBLE.md §0.1 and §16 for the complete id list):
 *   cs_al_*, cs_boss_malgrath_*, sb_al_*, dlg_sb_al_*, dlg_mb_*, dlg_boss_malgrath_*, dlg_dec_glut, mq_al_*,
 *   lore_al_*, ev_al_*, hub reactions dlg_<npc>_nach_al, dlg_ilm_auftrag_al, dlg_reva_maren.
 *
 * Modules:
 *   cutscenes   – 8 bible cutscenes + seal-warden intros cs_al_mb_*_intro
 *   dialogs     – beat dialogs, warden/boss dialogs, decisions D2 (dlg_dec_glut) and D7 (dlg_sb_al_3)
 *   hub_dialogs – dlg_<npc>_nach_al ×7, dlg_ilm_auftrag_al, dlg_reva_maren, quest turn-in dialogs
 *   lore        – lore_al_01 … lore_al_12
 *   lore_files  – warden/boss files, NG+ fragments, lore_epilog_glut
 *   beats       – sb_al_1 … sb_al_6
 *   quests      – mq_al_1..3, sq_al_*, cq_al_loeschkette, bq_al_*
 *   events      – ev_al_*
 *   meta        – ach_al_*, cos_title_rekrut, cos_title_abgeloest, cos_trail_asche
 */
import './cutscenes';
import './dialogs';
import './hub_dialogs';
import './lore';
import './lore_files';
import './beats';
import './quests';
import './events';
import './meta';
