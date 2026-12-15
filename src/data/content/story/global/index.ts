/**
 * Story package: global (no region)
 *
 * Owns (see docs/STORY_BIBLE.md §0.1 and §16 for the complete id list):
 *   cs_prolog, cs_ending_*, cs_epilog, cs_ngplus_intro; dlg_<npc>_intro / _default_1..3 / _ng for the hub NPCs;
 *   dlg_quendel_*, fallback dialogs of the wandering characters, dlg_epilog; lore_chronik_*, lore_epilog_<ending>,
 *   lore_ng_welt_*; global sq_/cq_/bq_ quests; ev_any_*; ach_/cos_ without a region code
 *   (achievements and cosmetics live in src/data/content/progression/story.ts).
 *
 * Additional global-only ids (prefixed so they cannot collide with region packages): topic dialogs
 * dlg_<npc>_thema_*, building reactions dlg_<npc>_ausbau_3/_5, quest turn-in dialogs, ending branches
 * dlg_<npc>_ng_<ending>, dlg_epilog_<ending>, dlg_schluss_*, dlg_emmerich_default_leise.
 */
import './dialogs_hub_a';
import './dialogs_hub_b';
import './dialogs_hub_c';
import './dialogs_wander';
import './cutscenes';
import './lore_chronik';
import './lore_epilog';
import './quests';
import './events';
