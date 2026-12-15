/**
 * Story package: chapter III – Das versunkene Königreich (vr), boss_letzter_koenig
 *
 * Owns (see docs/STORY_BIBLE.md §0.1 and §16 for the complete id list):
 *   cs_vr_*, cs_boss_letzter_koenig_*, sb_vr_*, dlg_sb_vr_*, dlg_mb_*, dlg_boss_letzter_koenig_*, dlg_dec_krone,
 *   dlg_dec_herold, mq_vr_*, lore_vr_*, ev_vr_*, hub reactions dlg_<npc>_nach_vr, dlg_ilm_auftrag_vr,
 *   dlg_emmerich_zuflucht.
 *
 * Modules:
 *   cutscenes      – expedition intros/outros, warden intros, council echo, boss intro/death (E1 + D3)
 *   dialogs_story  – beat dialogs, wardens, boss, decisions D3 (krone) and D8 (herold)
 *   dialogs_hub    – Ilm briefing, seven chapter reactions, Emmerich hub crier, side-quest turn-ins
 *   lore           – lore_vr_01 … lore_vr_13
 *   lore_akten     – warden/boss files, NG+ memories, lore_epilog_krone
 *   beats          – sb_vr_1 … sb_vr_6
 *   quests         – mq_vr_1..3, sq_vr_*, cq_vr_schleusen, bq_vr_*
 *   events         – ev_vr_* (5 + 1 NG+)
 *   achievements   – ach_vr_*, cos_title_bittsteller, cos_banner_haus_elar
 */
import './dialogs_story';
import './dialogs_hub';
import './cutscenes';
import './lore';
import './lore_akten';
import './beats';
import './quests';
import './events';
import './achievements';
