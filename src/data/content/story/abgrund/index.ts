/**
 * Story package: chapter VI – Der Abgrund (ab), boss_stimme_der_leere
 *
 * Owns (see docs/STORY_BIBLE.md §0.1 and §16 for the complete id list):
 *   cs_ab_*, cs_boss_stimme_der_leere_*, sb_ab_*, dlg_sb_ab_*, dlg_mb_*, dlg_boss_stimme_der_leere_*, dlg_dec_lied,
 *   mq_ab_*, lore_ab_*, ev_ab_*, hub reactions dlg_<npc>_nach_ab (Ilm: dlg_ilm_gestaendnis), dlg_ilm_auftrag_ab,
 *   dlg_ilm_default_vergeben / _verstossen, dlg_orrin_kettenglied, dlg_orrin_glied_uebergabe, dlg_brannok_glied,
 *   dlg_selma_verlesung.
 *
 * Modules:
 *   cutscenes      – expedition intros/outros, warden intros (cs_ab_mb_*), boss intro/death
 *   dialogs_story  – beats, wardens, boss pre-fight (+ NG+), decision D6
 *   dialogs_hub    – briefing, confession D11, nach_ab reactions, chain link / closing ring, public reading
 *   lore           – lore_ab_01…12, Akten, NG+ fragments, lore_epilog_lied
 *   beats, quests, events, achievements (incl. cosmetics)
 */
import './cutscenes';
import './dialogs_story';
import './dialogs_hub';
import './lore';
import './beats';
import './quests';
import './events';
import './achievements';
