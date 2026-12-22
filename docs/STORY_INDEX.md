# STORY INDEX – ROGUE DUO: ECLIPSE

Kompakter Index der gesamten Erzähldaten in Spielreihenfolge, die Verdrahtungslisten für den Lead und das
Sprachaufnahme-Budget. Grundlage: `docs/STORY_BIBLE.md` (verbindlich, Errata in deren Anhang A). Geprüft durch
`tests/unit/data/story/story-validation.test.ts`. Die Tabellen in §2, §3, §4.4 und §5 wurden aus den registrierten
Daten erzeugt (Stand dieser Redaktion); bei Datenänderungen neu erzeugen statt von Hand nachziehen.

## 1. Umfang

| Kategorie | Anzahl |
|---|---:|
| Dialoge (`DialogDef`, inkl. Weichen-Fortsetzungen) | 416 |
| Dialogzeilen | 1.893 |
| Zwischensequenzen | 95 (davon 217 gesprochene `line`-Schritte; sieben sind Kurzfassungen für Wiederholungen, §4.6) |
| Lore-Einträge | 157 |
| Story-Beats | 42 |
| Quests (21 Haupt-, Neben-, Koop-, Kopfgeldquests) | 96 |
| Ereignisräume | 47 |
| Erfolge | 68 |
| Kosmetik | 45 |
| NPCs | 15 |
| Vertonte Zeilen gesamt / Zeichen | 2.110 / 120.624 |

## 2. Spielreihenfolge

Legende: **CS** Zwischensequenz · **SB** Story-Beat (Raum) · **D** Dialog (inkl. Weichen-Fortsetzungen) · **E** Entscheidung · **L** Lore · **F** gesetzte Flags. Hub-Dialoge stehen in §3.

### Prolog (global)
- CS `cs_prolog` → D `dlg_ilm_intro` (Erwachen im Ritualkreis); Hub: `dlg_<npc>_intro`, `sq_ankunft`

### Kapitel I – Der Flüsterwald (`fw`, Region `fluesterwald`)

- Hub vorher: D `dlg_ilm_auftrag_fw`
- **`fw_exp1`** – CS `cs_fw_exp1_intro`
  - SB `sb_fw_1` „Das Licht zwischen den Stämmen“ (clearing_lantern): D `dlg_sb_fw_1` · L `lore_fw_01` · F `story_laternenkind_getroffen`
  - SB `sb_fw_2` „Das Wandbild der Sieben“ (mural_ruin): D `dlg_sb_fw_2` · L `lore_fw_03`
  - Finale `fw_mb_dornenkoenigin`: CS `cs_fw_mb_dornenkoenigin_intro` → D `dlg_mb_dornenkoenigin`
  - CS `cs_fw_exp1_outro`
  - Hauptquest `mq_fw_1` „Was die Blätter sagen“ → F `exp_fw_exp1_done (Expedition)` · Abgabe D `dlg_ilm_fw_bericht_1`
- **`fw_exp2`** – CS `cs_fw_exp2_intro`
  - SB `sb_fw_3` „Der Herold im Laub“ (ruin_courtyard): D `dlg_sb_fw_3` · L `lore_fw_02` · F `story_emmerich_getroffen`
  - SB `sb_fw_4` „Der erste Funke“ (camp_abandoned): D `dlg_sb_fw_4` · L `lore_fw_04` · F `story_paartagebuch_gefunden`
  - Finale `fw_mb_hohler_ritter`: CS `cs_fw_mb_hohler_ritter_intro` → D `dlg_mb_hohler_ritter`
  - CS `cs_fw_exp2_outro`
  - Hauptquest `mq_fw_2` „Unter den Wurzeln“ → F `exp_fw_exp2_done (Expedition)` · Abgabe D `dlg_ilm_fw_bericht_2`
- **`fw_exp3`** – CS `cs_fw_exp3_intro`
  - SB `sb_fw_5` „Die Stimmen im Stamm“ (heartwood_antechamber): D `dlg_sb_fw_5` · L `lore_fw_10`
  - SB `sb_fw_6` „Was übrig bleibt“ – nur Raum-Staging `seal_chamber`; Inhalt spielt in `cs_boss_waldhueter_death`
  - Boss `boss_waldhueter`: CS `cs_boss_waldhueter_intro` → D `dlg_boss_waldhueter_pre`
  - Tod: CS `cs_boss_waldhueter_death` → D `dlg_dec_wald` → `dlg_sb_fw_6` · E `dlg_dec_wald`
  - CS `cs_fw_exp3_outro`
  - Hauptquest `mq_fw_3` „Das Siegel der Wurzel“ → F `seal_1_restored`, `region_aschelande_unlocked`, `boss_waldhueter_dead`
- Neben-/Koop-/Kopfgeldquests: `bq_fw_dornen`, `bq_fw_hirsch`, `cq_fw_zweiherz`, `sq_fw_aldwins_abloesung`, `sq_fw_schoessling`, `sq_fw_tagebuch`
- Ereignisräume: `ev_fw_altes_lager`, `ev_fw_fluesternder_baum`, `ev_fw_hohler_jaeger`, `ev_fw_laternenlicht`, `ev_fw_stehende_laterne`, `ev_fw_wurzelbrunnen`
- Lore: `lore_akte_dornenkoenigin`, `lore_akte_hohler_ritter`, `lore_boss_waldhueter`, `lore_epilog_wald`, `lore_fw_01`, `lore_fw_02`, `lore_fw_03`, `lore_fw_04`, `lore_fw_05`, `lore_fw_06`, `lore_fw_07`, `lore_fw_08`, `lore_fw_09`, `lore_fw_10`, `lore_fw_11`, `lore_fw_12`, `lore_ng_fw_01`, `lore_ng_fw_02`

### Kapitel II – Die Aschelande (`al`, Region `aschelande`)

- Hub vorher: D `dlg_ilm_auftrag_al`
- **`al_exp1`** – CS `cs_al_exp1_intro`
  - SB `sb_al_1` „Die Zählung“ (battlefield_ash): D `dlg_sb_al_1` · L `lore_al_06`, `lore_al_01`
  - SB `sb_al_2` „Quendels Waage“ (camp_merchant): D `dlg_sb_al_2` · L `lore_al_04`
  - Finale `al_mb_schlackenbestie`: CS `cs_al_mb_schlackenbestie_intro`
  - CS `cs_al_exp1_outro`
  - Hauptquest `mq_al_1` „Die Zählung“ → F `exp_al_exp1_done (Expedition)` · Abgabe D `dlg_brannok_al_kettenglied`
- **`al_exp2`** – CS `cs_al_exp2_intro`
  - SB `sb_al_3` „Die Halbe“ (camp_hidden): D `dlg_sb_al_3` · L `lore_al_08` · F `story_maren_getroffen` · E `dlg_sb_al_3`
  - SB `sb_al_4` „Sieben Gussformen“ (forge_hall): D `dlg_sb_al_4` · L `lore_al_02`, `lore_al_07` · F `story_gussauftrag`
  - Finale `al_mb_aschepriester`: CS `cs_al_mb_aschepriester_intro` → D `dlg_mb_aschepriester`
  - CS `cs_al_exp2_outro`
  - Hauptquest `mq_al_2` „Sieben Formen“ → F `exp_al_exp2_done (Expedition)` · Abgabe D `dlg_selma_al_gussauftrag`
- **`al_exp3`** – CS `cs_al_exp3_intro`
  - SB `sb_al_5` „Appell“ (parade_ground): D `dlg_sb_al_5` · L `lore_al_12`
  - SB `sb_al_6` „Wegtreten“ – nur Raum-Staging `pyre_court`; Inhalt spielt in `cs_boss_malgrath_death`
  - Boss `boss_malgrath`: CS `cs_boss_malgrath_intro` → D `dlg_boss_malgrath_pre`
  - Tod: CS `cs_boss_malgrath_death` → D `dlg_dec_glut` → `dlg_sb_al_6` · E `dlg_dec_glut`
  - CS `cs_al_exp3_outro`
  - Hauptquest `mq_al_3` „Das Siegel der Glut“ → F `seal_2_restored`, `region_versunkenes_reich_unlocked`, `boss_malgrath_dead`
- Neben-/Koop-/Kopfgeldquests: `bq_al_koloss`, `bq_al_zunder`, `cq_al_loeschkette`, `sq_al_heerliste`, `sq_al_marens_bitte`, `sq_al_schmiedezeichen`
- Ereignisräume: `ev_al_feldpost`, `ev_al_glutopfer`, `ev_al_letzte_marke`, `ev_al_marens_versteck`, `ev_al_warteschlange`, `ev_al_zaehlstein`
- Lore: `lore_akte_aschepriester`, `lore_akte_schlackenbestie`, `lore_al_01`, `lore_al_02`, `lore_al_03`, `lore_al_04`, `lore_al_05`, `lore_al_06`, `lore_al_07`, `lore_al_08`, `lore_al_09`, `lore_al_10`, `lore_al_11`, `lore_al_12`, `lore_boss_malgrath`, `lore_epilog_glut`, `lore_ng_al_01`, `lore_ng_al_02`

### Kapitel III – Das versunkene Königreich (`vr`, Region `versunkenes_reich`)

- Hub vorher: D `dlg_ilm_auftrag_vr`
- **`vr_exp1`** – CS `cs_vr_exp1_intro`
  - SB `sb_vr_1` „Die Glocken unter Wasser“ (flooded_plaza): D `dlg_sb_vr_1` · L `lore_vr_01`
  - SB `sb_vr_2` „Das Kinderzimmer“ (nursery_ruin): D `dlg_sb_vr_2` · L `lore_vr_02`, `lore_vr_03`
  - Finale `vr_mb_gezeitenwaechter`: CS `cs_vr_mb_gezeitenwaechter_intro` → D `dlg_mb_gezeitenwaechter`
  - CS `cs_vr_exp1_outro`
  - Hauptquest `mq_vr_1` „Die Glocken unter Wasser“ → F `exp_vr_exp1_done (Expedition)`
- **`vr_exp2`** – CS `cs_vr_exp2_intro`
  - SB `sb_vr_3` „Hofstaat“ (throne_antechamber): CS `cs_vr_rat_der_sieben` · L `lore_vr_05`
  - SB `sb_vr_4` „Der Brief an die Sieben“ (archive_flooded): D `dlg_sb_vr_4` · L `lore_vr_06`, `lore_vr_10` · F `story_brief_an_die_sieben`
  - Finale `vr_mb_ertrunkene_hofdame`: CS `cs_vr_mb_ertrunkene_hofdame_intro` → D `dlg_mb_ertrunkene_hofdame`
  - CS `cs_vr_exp2_outro`
  - Hauptquest `mq_vr_2` „Der ertrunkene Hof“ → F `exp_vr_exp2_done (Expedition)`
- **`vr_exp3`** – CS `cs_vr_exp3_intro`
  - SB `sb_vr_5` „Der leere Stuhl“ (throne_hall): D `dlg_sb_vr_5` · L `lore_vr_11`
  - SB `sb_vr_6` „Die letzte Audienz“ – nur Raum-Staging `vision`; Inhalt spielt in `cs_boss_letzter_koenig_death`
  - Boss `boss_letzter_koenig`: CS `cs_boss_letzter_koenig_intro` → D `dlg_boss_letzter_koenig_pre`
  - Tod: CS `cs_boss_letzter_koenig_death` → D `dlg_dec_krone` → `dlg_sb_vr_6` · E `dlg_dec_krone`
  - CS `cs_vr_exp3_outro` → D `dlg_dec_herold` · E `dlg_dec_herold`
  - Hauptquest `mq_vr_3` „Das Siegel der Krone“ → F `seal_3_restored`, `region_frostkrone_unlocked`, `boss_letzter_koenig_dead`
- Neben-/Koop-/Kopfgeldquests: `bq_vr_harpuniere`, `bq_vr_koloss`, `cq_vr_schleusen`, `sq_vr_ausruferrolle`, `sq_vr_irmelines_gebet`, `sq_vr_sonnenglas`
- Ereignisräume: `ev_vr_audienz`, `ev_vr_bankett`, `ev_vr_laterne_am_steg`, `ev_vr_schleusenrad`, `ev_vr_spieluhr`, `ev_vr_wunschbrunnen`
- Lore: `lore_akte_ertrunkene_hofdame`, `lore_akte_gezeitenwaechter`, `lore_boss_letzter_koenig`, `lore_epilog_krone`, `lore_ng_vr_01`, `lore_ng_vr_02`, `lore_vr_01`, `lore_vr_02`, `lore_vr_03`, `lore_vr_04`, `lore_vr_05`, `lore_vr_06`, `lore_vr_07`, `lore_vr_08`, `lore_vr_09`, `lore_vr_10`, `lore_vr_11`, `lore_vr_12`, `lore_vr_13`

### Kapitel IV – Die Frostkrone (`fk`, Region `frostkrone`)

- Hub vorher: D `dlg_ilm_auftrag_fk`
- **`fk_exp1`** – CS `cs_fk_exp1_intro`
  - SB `sb_fk_1` „Marens Spur“ (camp_snow): D `dlg_sb_fk_1` · L `lore_fk_01`, `lore_fk_13`
  - SB `sb_fk_2` „Der Gefrorene Zug“ (frozen_procession): D `dlg_sb_fk_2` · L `lore_fk_02`
  - Finale `fk_mb_frostwyrm`: CS `cs_fk_mb_frostwyrm_intro`
  - CS `cs_fk_exp1_outro`
  - Hauptquest `mq_fk_1` „Marens Spur“ → F `exp_fk_exp1_done (Expedition)`
- **`fk_exp2`** – CS `cs_fk_exp2_intro`
  - SB `sb_fk_3` „Wiegenlied“ (frozen_chapel): CS `cs_fk_wiegenlied` · D `dlg_sb_fk_3` · L `lore_fk_04`, `lore_fk_03`
  - SB `sb_fk_4` „Joss“ (ice_gallery): CS `cs_fk_galerie` · D `dlg_sb_fk_4` · L `lore_fk_10`, `lore_fk_06` · F `story_joss_gefunden`
  - Finale `fk_mb_eisgardist`: CS `cs_fk_mb_eisgardist_intro` → D `dlg_mb_eisgardist`
  - CS `cs_fk_exp2_outro`
  - Hauptquest `mq_fk_2` „Hochfirn“ → F `exp_fk_exp2_done (Expedition)`
- **`fk_exp3`** – CS `cs_fk_exp3_intro`
  - SB `sb_fk_5` „Die Stille Halle“ (crypt_ice): CS `cs_fk_gesicht_im_eis` · D `dlg_sb_fk_5` · L `lore_fk_11`, `lore_fk_08`
  - SB `sb_fk_6` „Ihr Name“ – nur Raum-Staging `crypt_ice_after`; Inhalt spielt in `cs_boss_ylvara_death`
  - Boss `boss_ylvara`: CS `cs_boss_ylvara_intro` → D `dlg_boss_ylvara_pre`
  - Tod: CS `cs_boss_ylvara_death` → D `dlg_dec_eis` → `dlg_sb_fk_6` · E `dlg_dec_eis`
  - CS `cs_fk_exp3_outro`
  - Hauptquest `mq_fk_3` „Das Siegel der Stille“ → F `seal_4_restored`, `region_vergessene_wueste_unlocked`, `boss_ylvara_dead`
- Neben-/Koop-/Kopfgeldquests: `bq_fk_garde`, `bq_fk_hauer`, `cq_fk_waermen`, `sq_fk_gefrorener_zug`, `sq_fk_joss_brief`, `sq_ysolde_fieber`
- Ereignisräume: `ev_fk_eisspiegel`, `ev_fk_erfrorener_bote`, `ev_fk_feuerschale`, `ev_fk_gefrorener_zug`, `ev_fk_laterne_im_schnee`, `ev_fk_wiegenlied`
- Lore: `lore_akte_eisgardist`, `lore_akte_frostwyrm`, `lore_boss_ylvara`, `lore_epilog_eis`, `lore_fk_01`, `lore_fk_02`, `lore_fk_03`, `lore_fk_04`, `lore_fk_05`, `lore_fk_06`, `lore_fk_07`, `lore_fk_08`, `lore_fk_09`, `lore_fk_10`, `lore_fk_11`, `lore_fk_12`, `lore_fk_13`, `lore_ng_fk_01`, `lore_ng_fk_02`

### Kapitel V – Die vergessene Wüste (`vw`, Region `vergessene_wueste`)

- Hub vorher: D `dlg_ilm_auftrag_vw`
- **`vw_exp1`** – CS `cs_vw_exp1_intro`
  - SB `sb_vw_1` „Wegweiser ohne Schrift“ (signpost_ruin): D `dlg_sb_vw_1` · L `lore_vw_01`
  - SB `sb_vw_2` „Quendels Kontobuch“ (camp_merchant): D `dlg_sb_vw_2` · L `lore_vw_02` · F `story_kontobuch`
  - Finale `vw_mb_grabwaechter`: CS `cs_vw_mb_grabwaechter_intro` → D `dlg_mb_grabwaechter`
  - CS `cs_vw_exp1_outro`
  - Hauptquest `mq_vw_1` „Land ohne Namen“ → F `exp_vw_exp1_done (Expedition)`
- **`vw_exp2`** – CS `cs_vw_exp2_intro`
  - SB `sb_vw_3` „Der Lehrsaal“ (lecture_hall_buried): CS `cs_vw_sb3_lehrsaal` · D `dlg_sb_vw_3` · L `lore_vw_04`, `lore_vw_03`
  - SB `sb_vw_4` „Die Dreizehn“ (vault_glass): CS `cs_vw_sb4_glas` · D `dlg_sb_vw_4` · L `lore_vw_05`, `lore_vw_12` · F `story_register_der_dreizehn`
  - Finale `vw_mb_skarabaeenmutter`: CS `cs_vw_mb_skarabaeenmutter_intro`
  - CS `cs_vw_exp2_outro`
  - Hauptquest `mq_vw_2` „Das Stundenarchiv“ → F `exp_vw_exp2_done (Expedition)`
- **`vw_exp3`** – CS `cs_vw_exp3_intro`
  - SB `sb_vw_5` „Der Vertrag der Sieben“ (ritual_archive): CS `cs_vw_sb5_vertrag` · D `dlg_sb_vw_5` · L `lore_vw_06`, `lore_vw_07` · F `story_e2a`
  - SB `sb_vw_6` „Du wusstest es“ – nur Raum-Staging `ritual_archive_after`; Inhalt spielt in `cs_boss_sandverschlinger_death`
  - Boss `boss_sandverschlinger`: CS `cs_boss_sandverschlinger_intro` → D `dlg_boss_sandverschlinger_pre`
  - Tod: CS `cs_boss_sandverschlinger_death` → D `dlg_dec_name` → `dlg_sb_vw_6` · E `dlg_dec_name`
  - CS `cs_vw_exp3_outro`
  - Hauptquest `mq_vw_3` „Das Siegel des Vergessens“ → F `seal_5_restored`, `region_abgrund_unlocked`, `boss_sandverschlinger_dead`
- Neben-/Koop-/Kopfgeldquests: `bq_vw_duenenbrecher`, `bq_vw_kaefer`, `cq_vw_gleichschritt`, `sq_vw_leere_seiten`, `sq_vw_namen_der_dreizehn`, `sq_vw_quendels_schuld`
- Ereignisräume: `ev_vw_buchkaefer_nest`, `ev_vw_fata_morgana`, `ev_vw_laterne_im_sand`, `ev_vw_namenloser_grabstein`, `ev_vw_quendels_schuldschein`, `ev_vw_stundenglas`
- Lore: `lore_akte_grabwaechter`, `lore_akte_skarabaeenmutter`, `lore_boss_sandverschlinger`, `lore_epilog_name`, `lore_ng_vw_01`, `lore_ng_vw_02`, `lore_vw_01`, `lore_vw_02`, `lore_vw_03`, `lore_vw_04`, `lore_vw_05`, `lore_vw_06`, `lore_vw_07`, `lore_vw_08`, `lore_vw_09`, `lore_vw_10`, `lore_vw_11`, `lore_vw_12`, `lore_vw_13`, `lore_vw_14`

### Kapitel VI – Der Abgrund (`ab`, Region `abgrund`)

- Hub vorher: D `dlg_ilm_auftrag_ab`
- **`ab_exp1`** – CS `cs_ab_exp1_intro`
  - SB `sb_ab_1` „Stimmen, die man kennt“ (echo_bridge): D `dlg_sb_ab_1` · L `lore_ab_01` · E `dlg_sb_ab_1`
  - SB `sb_ab_2` „Das erste Paar“ (floating_ruin): D `dlg_sb_ab_2` · L `lore_ab_02`, `lore_ab_12`
  - Finale `ab_mb_risswandler`: CS `cs_ab_mb_risswandler_intro` → D `dlg_mb_risswandler`
  - CS `cs_ab_exp1_outro`
  - Hauptquest `mq_ab_1` „Der Rand“ → F `exp_ab_exp1_done (Expedition)`
- **`ab_exp2`** – CS `cs_ab_exp2_intro`
  - SB `sb_ab_3` „Die siebte Kette“ (chain_pit): D `dlg_sb_ab_3` · L `lore_ab_03`, `lore_ab_09` · F `story_siebte_kette`
  - SB `sb_ab_4` „Der Spiegel“ (mirror_hall): D `dlg_sb_ab_4` · L `lore_ab_04`
  - Finale `ab_mb_spiegelzwilling`: CS `cs_ab_mb_spiegelzwilling_intro` → D `dlg_mb_spiegelzwilling`
  - CS `cs_ab_exp2_outro`
  - Hauptquest `mq_ab_2` „Die Kettengrube“ → F `exp_ab_exp2_done (Expedition)`
- **`ab_exp3`** – CS `cs_ab_exp3_intro`
  - SB `sb_ab_5` „Die Kanzel“ (pulpit_void): D `dlg_sb_ab_5` · L `lore_ab_07`, `lore_ab_10` · F `story_e2b`
  - SB `sb_ab_6` „Ihr eigener Satz“ – nur Raum-Staging `pulpit_void_after`; Inhalt spielt in `cs_boss_stimme_der_leere_death`
  - Boss `boss_stimme_der_leere`: CS `cs_boss_stimme_der_leere_intro` → D `dlg_boss_stimme_der_leere_pre`
  - Tod: CS `cs_boss_stimme_der_leere_death` → D `dlg_dec_lied` → `dlg_sb_ab_6` · E `dlg_dec_lied`
  - CS `cs_ab_exp3_outro`
  - Hauptquest `mq_ab_3` „Das Siegel des Wortes“ → F `seal_6_restored`, `region_finsternis_unlocked`, `boss_stimme_der_leere_dead`
- Neben-/Koop-/Kopfgeldquests: `bq_ab_nachbilder`, `bq_ab_schlepper`, `cq_ab_spiegel`, `sq_ab_erstes_paar`, `sq_ab_geleitlied`, `sq_orrin_glied`
- Ereignisräume: `ev_ab_bote_der_toten`, `ev_ab_echo`, `ev_ab_falscher_ausgang`, `ev_ab_kettenglied`, `ev_ab_laterne_am_rand`, `ev_ab_schwebender_altar`
- Lore: `lore_ab_01`, `lore_ab_02`, `lore_ab_03`, `lore_ab_04`, `lore_ab_05`, `lore_ab_06`, `lore_ab_07`, `lore_ab_08`, `lore_ab_09`, `lore_ab_10`, `lore_ab_11`, `lore_ab_12`, `lore_akte_risswandler`, `lore_akte_spiegelzwilling`, `lore_boss_stimme_der_leere`, `lore_epilog_lied`, `lore_ng_ab_01`, `lore_ng_ab_02`

### Kapitel VII – Das Reich der Finsternis (`fi`, Region `finsternis`)

- Hub vorher: D `dlg_ilm_auftrag_fi` (Weiche `ilm`)
- **`fi_exp1`** – CS `cs_fi_exp1_intro`
  - SB `sb_fi_1` „Die Stadt, die ansteht“ (city_square): D `dlg_sb_fi_1` · L `lore_fi_01`, `lore_fi_06`
  - SB `sb_fi_2` „Das Buch des Richters“ (court_hall): D `dlg_sb_fi_2` · L `lore_fi_02`, `lore_fi_03` · F `story_e3_buch`
  - Finale `fi_mb_seelenrichter`: CS `cs_fi_mb_seelenrichter_intro` → D `dlg_mb_seelenrichter`
  - CS `cs_fi_exp1_outro`
  - Hauptquest `mq_fi_1` „Die Stadt, die ansteht“ → F `exp_fi_exp1_done (Expedition)`
- **`fi_exp2`** – CS `cs_fi_exp2_intro`
  - SB `sb_fi_3` „Die Nacht der Zügelung“ (ritual_court): D `dlg_sb_fi_3` · L `lore_fi_04`, `lore_fi_08`
  - SB `sb_fi_4` „Am Saum“ (vision): D `dlg_sb_fi_4` · L `lore_fi_05` · F `story_e3_saum`
  - Finale `fi_mb_knochenkoloss`: CS `cs_fi_mb_knochenkoloss_intro`
  - CS `cs_fi_exp2_outro`
  - Hauptquest `mq_fi_2` „Der Sonnenhof“ → F `exp_fi_exp2_done (Expedition)`
- **`fi_exp3`** – CS `cs_fi_exp3_intro`
  - SB `sb_fi_5` „Die Schwelle“ (threshold): D `dlg_sb_fi_5` · L `lore_fi_10`, `lore_fi_09` · F `story_e3`
  - SB `sb_fi_6` „Vor der Wahl“ – nur Raum-Staging `threshold_open`; Inhalt spielt in `cs_boss_nharos_death`
  - Boss `boss_nharos`: CS `cs_boss_nharos_intro` → D `dlg_boss_nharos_pre`
  - Phasen: `cs_boss_nharos_phase2`, `cs_boss_nharos_phase3`, `cs_boss_nharos_phase4`, `cs_boss_nharos_schwelle`
  - Tod: CS `cs_boss_nharos_death` → D `dlg_sb_fi_6` → `dlg_dec_schwelle` · E `dlg_dec_schwelle`
  - CS `cs_fi_exp3_outro`
  - Hauptquest `mq_fi_3` „Heimholen“ → F `seal_7_restored`, `ngplus_unlocked`, `boss_nharos_dead`
- Ende: D `dlg_ending_<ende>` (Arena) → CS `cs_fi_exp3_outro` → CS `cs_ending_<ende>` (outroVariants) → CS `cs_epilog` (D `dlg_epilog`) → NG+: CS `cs_ngplus_intro`
- Neben-/Koop-/Kopfgeldquests: `bq_fi_gebeinriese`, `bq_fi_haescher`, `cq_fi_zusammen`, `sq_fi_baecker`, `sq_fi_brief_des_koenigs`, `sq_fi_richterbuch`
- Ereignisräume: `ev_fi_anstehende`, `ev_fi_baeckerei`, `ev_fi_kinderlaterne`, `ev_fi_laterne_ng`, `ev_fi_richtstuhl`, `ev_fi_sonnenuhr`
- Lore: `lore_akte_knochenkoloss`, `lore_akte_seelenrichter`, `lore_boss_nharos`, `lore_fi_01`, `lore_fi_02`, `lore_fi_03`, `lore_fi_04`, `lore_fi_05`, `lore_fi_06`, `lore_fi_07`, `lore_fi_08`, `lore_fi_09`, `lore_fi_10`, `lore_fi_11`, `lore_fi_12`, `lore_fi_13`, `lore_fi_14`, `lore_ng_fi_01`, `lore_ng_fi_02`


## 3. Hub-Dialoge (Reihenfolge laut `npcs.ts`, erster passender Eintrag gewinnt)

| NPC | Einträge (Bedingung) |
|---|---|
| `npc_brannok` | `dlg_brannok_ng` (ngplus_unlocked, 1×) · `dlg_brannok_intro` (1×) · `dlg_brannok_nach_fw` (exp_fw_exp3_done, ¬exp_al_exp1_done, 1×) · `dlg_brannok_nach_al` (exp_al_exp3_done, ¬exp_vr_exp1_done, 1×) · `dlg_brannok_nach_vr` (exp_vr_exp3_done, ¬exp_fk_exp1_done, 1×) · `dlg_brannok_nach_fk` (exp_fk_exp3_done, ¬exp_vw_exp1_done, 1×) · `dlg_brannok_nach_vw` (exp_vw_exp3_done, ¬exp_ab_exp1_done, 1×) · `dlg_brannok_nach_ab` (exp_ab_exp3_done, 1×) · `dlg_brannok_glied` (story_glied_erhalten, ¬story_glied_geschmiedet) · `dlg_brannok_default_3` (seal_5_restored) · `dlg_brannok_default_2` (seal_3_restored) · `dlg_brannok_default_1` |
| `npc_chor` |  |
| `npc_emmerich` | `dlg_emmerich_zuflucht` (decision_herold_dienst) · `dlg_emmerich_default` |
| `npc_fenn` | `dlg_fenn_ng` (ngplus_unlocked, 1×) · `dlg_fenn_intro` (1×) · `dlg_fenn_nach_fw` (exp_fw_exp3_done, ¬exp_al_exp1_done, 1×) · `dlg_fenn_nach_al` (exp_al_exp3_done, ¬exp_vr_exp1_done, 1×) · `dlg_fenn_nach_vr` (exp_vr_exp3_done, ¬exp_fk_exp1_done, 1×) · `dlg_fenn_nach_fk` (exp_fk_exp3_done, ¬exp_vw_exp1_done, 1×) · `dlg_fenn_vw_leere_seite` (exp_vw_exp1_done, ¬exp_vw_exp3_done, 1×) · `dlg_fenn_nach_vw` (exp_vw_exp3_done, ¬exp_ab_exp1_done, 1×) · `dlg_fenn_nach_ab` (exp_ab_exp3_done, 1×) · `dlg_fenn_default_3` (seal_5_restored) · `dlg_fenn_default_2` (seal_3_restored) · `dlg_fenn_default_1` |
| `npc_ilm` | `dlg_ilm_ng` (ngplus_unlocked, 1×) · `dlg_ilm_intro` (1×) · `dlg_ilm_auftrag_fw` (¬exp_fw_exp1_done, 1×) · `dlg_ilm_nach_fw` (exp_fw_exp3_done, ¬exp_al_exp1_done, 1×) · `dlg_ilm_auftrag_al` (seal_1_restored, ¬exp_al_exp1_done, 1×) · `dlg_ilm_nach_al` (exp_al_exp3_done, ¬exp_vr_exp1_done, 1×) · `dlg_ilm_auftrag_vr` (seal_2_restored, ¬exp_vr_exp1_done, 1×) · `dlg_ilm_nach_vr` (exp_vr_exp3_done, ¬exp_fk_exp1_done, 1×) · `dlg_ilm_auftrag_fk` (seal_3_restored, ¬exp_fk_exp1_done, 1×) · `dlg_ilm_nach_fk` (exp_fk_exp3_done, ¬exp_vw_exp1_done, 1×) · `dlg_ilm_auftrag_vw` (seal_4_restored, ¬exp_vw_exp1_done, 1×) · `dlg_ilm_nach_vw` (exp_vw_exp3_done, ¬exp_ab_exp1_done, 1×) · `dlg_ilm_auftrag_ab` (seal_5_restored, ¬exp_ab_exp1_done, 1×) · `dlg_ilm_gestaendnis` (exp_ab_exp3_done, ¬story_ilm_gestanden) · `dlg_ilm_auftrag_fi` (story_ilm_gestanden, 1×) · `dlg_ilm_default_vergeben` (decision_ilm_vergeben) · `dlg_ilm_default_verstossen` (decision_ilm_verstossen) · `dlg_ilm_default_3` (seal_5_restored) · `dlg_ilm_default_2` (seal_3_restored) · `dlg_ilm_default_1` |
| `npc_joss` |  |
| `npc_laternenkind` | `dlg_laternenkind_default` |
| `npc_liora` | `dlg_liora_default` |
| `npc_maren` (am Tor von `story_joss_gefunden` bis `story_maren_brief`) | `dlg_maren_abschied` (story_maren_brief) · `dlg_maren_tor_verraten` (decision_maren_verraten, 1×) · `dlg_maren_tor` (story_joss_gefunden, ¬decision_maren_verraten, 1×) · `dlg_maren_default` (story_maren_getroffen) |
| `npc_orrin` | `dlg_orrin_ng` (ngplus_unlocked, 1×) · `dlg_orrin_intro` (1×) · `dlg_orrin_nach_fw` (exp_fw_exp3_done, ¬exp_al_exp1_done, 1×) · `dlg_orrin_nach_al` (exp_al_exp3_done, ¬exp_vr_exp1_done, 1×) · `dlg_orrin_nach_vr` (exp_vr_exp3_done, ¬exp_fk_exp1_done, 1×) · `dlg_orrin_nach_fk` (exp_fk_exp3_done, ¬exp_vw_exp1_done, 1×) · `dlg_orrin_nach_vw` (exp_vw_exp3_done, ¬exp_ab_exp1_done, 1×) · `dlg_orrin_kettenglied` (exp_ab_exp2_done, 1×) · `dlg_orrin_nach_ab` (exp_ab_exp3_done, 1×) · `dlg_orrin_default_3` (seal_5_restored) · `dlg_orrin_default_2` (seal_3_restored) · `dlg_orrin_default_1` |
| `npc_quendel` | `dlg_quendel_ng` (ngplus_unlocked, 1×) · `dlg_quendel_erstkontakt` (1×) · `dlg_quendel_nach_e2` (seal_5_restored) · `dlg_quendel_nach_e1` (seal_3_restored) · `dlg_quendel_default` |
| `npc_reva` | `dlg_reva_ng` (ngplus_unlocked, 1×) · `dlg_reva_intro` (1×) · `dlg_reva_nach_fw` (exp_fw_exp3_done, ¬exp_al_exp1_done, 1×) · `dlg_reva_maren` (decision_maren_verraten, 1×) · `dlg_reva_nach_al` (exp_al_exp3_done, ¬exp_vr_exp1_done, 1×) · `dlg_reva_nach_vr` (exp_vr_exp3_done, ¬exp_fk_exp1_done, 1×) · `dlg_reva_nach_fk` (exp_fk_exp3_done, ¬exp_vw_exp1_done, 1×) · `dlg_reva_nach_vw` (exp_vw_exp3_done, ¬exp_ab_exp1_done, 1×) · `dlg_reva_nach_ab` (exp_ab_exp3_done, 1×) · `dlg_reva_default_3` (seal_5_restored) · `dlg_reva_default_2` (seal_3_restored) · `dlg_reva_default_1` |
| `npc_schoessling` | `dlg_schoessling_ng` (ngplus_unlocked, 1×) · `dlg_schoessling_zeugnis` (story_ilm_gestanden, 1×) · `dlg_schoessling_baum` (seal_5_restored) · `dlg_schoessling_spross` (seal_3_restored) · `dlg_schoessling_keim` |
| `npc_selma` | `dlg_selma_ng` (ngplus_unlocked, 1×) · `dlg_selma_intro` (1×) · `dlg_selma_nach_fw` (exp_fw_exp3_done, ¬exp_al_exp1_done, 1×) · `dlg_selma_nach_al` (exp_al_exp3_done, ¬exp_vr_exp1_done, 1×) · `dlg_selma_nach_vr` (exp_vr_exp3_done, ¬exp_fk_exp1_done, 1×) · `dlg_selma_nach_fk` (exp_fk_exp3_done, ¬exp_vw_exp1_done, 1×) · `dlg_selma_vw_vergessen` (exp_vw_exp1_done, ¬exp_vw_exp3_done, 1×) · `dlg_selma_nach_vw` (exp_vw_exp3_done, ¬exp_ab_exp1_done, 1×) · `dlg_selma_nach_ab` (exp_ab_exp3_done, 1×) · `dlg_selma_verlesung` (story_ilm_gestanden, 1×) · `dlg_selma_default_3` (seal_5_restored) · `dlg_selma_default_2` (seal_3_restored) · `dlg_selma_default_1` |
| `npc_ysolde` | `dlg_ysolde_ng` (ngplus_unlocked, 1×) · `dlg_ysolde_intro` (1×) · `dlg_ysolde_nach_fw` (exp_fw_exp3_done, ¬exp_al_exp1_done, 1×) · `dlg_ysolde_nach_al` (exp_al_exp3_done, ¬exp_vr_exp1_done, 1×) · `dlg_ysolde_nach_vr` (exp_vr_exp3_done, ¬exp_fk_exp1_done, 1×) · `dlg_ysolde_fieber` (exp_fk_exp1_done, 1×) · `dlg_ysolde_nach_fk` (exp_fk_exp3_done, ¬exp_vw_exp1_done, 1×) · `dlg_ysolde_tauherz` (story_tauherz, ¬story_tauherz_entschieden) · `dlg_ysolde_nach_vw` (exp_vw_exp3_done, ¬exp_ab_exp1_done, 1×) · `dlg_ysolde_nach_ab` (exp_ab_exp3_done, 1×) · `dlg_ysolde_default_3` (seal_5_restored) · `dlg_ysolde_default_2` (seal_3_restored) · `dlg_ysolde_default_1` |

## 4. Für den Lead – Verdrahtung außerhalb der Story-Pakete

Alles hier betrifft Dateien anderer Bereiche; die Story-Daten sind fertig und warten nur auf den Verweis.

### 4.1 `EnemyDef.introCutscene` der Siegelwächter

Konvention: `introCutscene = cs_<enemyId>_intro`. Der Test prüft registrierte Wächter gegen diese Konvention.

| Siegelwächter (`EnemyDef.id`) | `introCutscene` | spielt Dialog | Stand |
|---|---|---|---|
| `fw_mb_dornenkoenigin` | `cs_fw_mb_dornenkoenigin_intro` | `dlg_mb_dornenkoenigin` | **fehlt** (Gegnerdaten noch nicht registriert) |
| `fw_mb_hohler_ritter` | `cs_fw_mb_hohler_ritter_intro` | `dlg_mb_hohler_ritter` | **fehlt** (Gegnerdaten noch nicht registriert) |
| `al_mb_schlackenbestie` | `cs_al_mb_schlackenbestie_intro` | – | **fehlt** (EnemyDef registriert) |
| `al_mb_aschepriester` | `cs_al_mb_aschepriester_intro` | `dlg_mb_aschepriester` | **fehlt** (EnemyDef registriert) |
| `vr_mb_gezeitenwaechter` | `cs_vr_mb_gezeitenwaechter_intro` | `dlg_mb_gezeitenwaechter` | verdrahtet |
| `vr_mb_ertrunkene_hofdame` | `cs_vr_mb_ertrunkene_hofdame_intro` | `dlg_mb_ertrunkene_hofdame` | verdrahtet |
| `fk_mb_frostwyrm` | `cs_fk_mb_frostwyrm_intro` | – | **fehlt** (EnemyDef registriert) |
| `fk_mb_eisgardist` | `cs_fk_mb_eisgardist_intro` | `dlg_mb_eisgardist` | **fehlt** (EnemyDef registriert) |
| `vw_mb_grabwaechter` | `cs_vw_mb_grabwaechter_intro` | `dlg_mb_grabwaechter` | verdrahtet |
| `vw_mb_skarabaeenmutter` | `cs_vw_mb_skarabaeenmutter_intro` | – | verdrahtet |
| `ab_mb_risswandler` | `cs_ab_mb_risswandler_intro` | `dlg_mb_risswandler` | **fehlt** (EnemyDef registriert) |
| `ab_mb_spiegelzwilling` | `cs_ab_mb_spiegelzwilling_intro` | `dlg_mb_spiegelzwilling` | **fehlt** (EnemyDef registriert) |
| `fi_mb_seelenrichter` | `cs_fi_mb_seelenrichter_intro` | `dlg_mb_seelenrichter` | **fehlt** (EnemyDef registriert) |
| `fi_mb_knochenkoloss` | `cs_fi_mb_knochenkoloss_intro` | – | **fehlt** (EnemyDef registriert) |

Ohne diese Verweise sind `dlg_mb_aschepriester`, `dlg_mb_eisgardist`, `dlg_mb_risswandler`,
`dlg_mb_spiegelzwilling`, `dlg_mb_seelenrichter` (und in `fw` beide Wächterdialoge) im Spiel unerreichbar.

### 4.2 `StoryExpeditionDef.outroVariants` (nur `fi_exp3`)

Nach `cs_fi_exp3_outro` spielt die Engine das Ende, das **in diesem Durchlauf** gewählt wurde (D12,
`dlg_dec_schwelle`). Ein Spielstand kann mehrere `ending_*`-Flags tragen; welches dann zählt, regelt §4.6.

| Flag | Zwischensequenz |
|---|---|
| `ending_siegel` | `cs_ending_siegel` |
| `ending_morgengrauen` | `cs_ending_morgengrauen` |
| `ending_durchlass` | `cs_ending_durchlass` |
| `ending_eins` | `cs_ending_eins` |

Kein anderes Kapitel braucht Varianten: Entscheidungsfolgen laufen dort über Weichen-Dialoge.

Wiederholungen von `fi_exp3` erzählen ein Ende samt `cs_epilog` nur, wenn es in diesem Durchlauf gewählt und noch
nie gesehen wurde (`CampaignState.seenCutscenes`); sonst folgen direkt die Ergebnisse.

### 4.3 Weitere Verweise und Engine-Hooks

| Was | Wo | Stand |
|---|---|---|
| `cs_boss_nharos_phase2`, `_phase3`, `_phase4` | `boss_nharos.phases[1..3].onEnter.cutscene` (`enemies/finsternis/boss_nharos.ts`) | **fehlt** (optional; Phase V `cs_boss_nharos_schwelle` ist verdrahtet) |
| `cs_prolog` | neues Spiel | Engine |
| `cs_epilog` | nach `cs_ending_*` | Engine |
| `cs_ngplus_intro` | erster Hub-Besuch mit `ngplus_unlocked` | Engine |
| Flüsterwald | `world/fluesterwald` hat keinen registrierenden Index, `enemies/fluesterwald` ist leer | Region nach Bibel §16.3 verdrahten; der Test nimmt bis dahin die Konvention an |
| `sb_<k>_6` | bleibt in `storyBeats` von `<k>_exp3` | ist jetzt ein reiner Staging-Raum vor dem Boss (kein Dialog, keine Flags, keine Lore); der Inhalt spielt am Ende von `cs_boss_<boss>_death`. Der Lead kann den Beat auch aus `storyBeats` streichen – dann bitte den Test „references every story beat …“ anpassen |
| Anwesenheit im Hub | `npc_schoessling` nur mit `decision_wald_welken`, `npc_emmerich` nur mit `decision_herold_dienst` | Hub-Platzierung (Bibel §17.6) |
| Sprechernamen | `DialogLine.speaker` kann eine Gegner-id sein (`boss_*`, `<k>_mb_*`) | UI muss über `DB.enemies` auflösen (Bibel §17.5) |

### 4.4 Medien-ids der Zwischensequenzen (für Renderer und Audio)

Jede Liste ist dedupliziert. Konventionen (vom Test geprüft): Effekte `fx_*`, Musik `music_*`, Ambience in einem
`music`-Schritt `ambient_*` (der Player routet nach Präfix, vgl. `src/audio/conventions.ts`), Geräusche
`sfx_*`/`ambient_*`/`ui_*`. Kamera-Tags: `center`, `boss`, `npc`, `seal`, `exit`, `p1`, `p2` (der Raum muss sie
bereitstellen; `npc` ist das Laternenkind/Liora bzw. der Herold). Alle `voice_*`-ids (2.110) brauchen einen
Manifest-Eintrag; sie folgen `voice_<sprecherKurz>_<dialogOderCutscene>_<nn>`.

#### Umgebungswechsel (`env`) (20)

| id | Zwischensequenzen |
|---|---|
| `clear_cold` | `cs_fk_exp1_outro` |
| `corona_ring` | `cs_boss_nharos_schwelle` |
| `dawn` | `cs_ending_morgengrauen` |
| `dawn_pale` | `cs_ending_durchlass` |
| `diamond_dust` | `cs_fk_exp2_intro` |
| `eclipse_on` | `cs_al_exp1_intro`, `cs_boss_letzter_koenig_death`, `cs_ending_siegel`, `cs_fi_exp1_intro` (+4) |
| `eclipse_total` | `cs_ending_eins`, `cs_epilog`, `cs_fi_exp3_intro`, `cs_ngplus_intro` |
| `frost_spread` | `cs_boss_ylvara_intro` |
| `gravity_flip` | `cs_ab_exp2_intro` |
| `hub_gate` | `cs_vw_exp3_outro` |
| `memory_echo` | `cs_fk_galerie`, `cs_fk_wiegenlied` |
| `seal_break` | `cs_boss_letzter_koenig_death`, `cs_boss_waldhueter_death`, `cs_boss_ylvara_death`, `cs_ending_durchlass` |
| `seal_restore` | `cs_ab_exp3_outro`, `cs_al_exp3_outro`, `cs_fk_exp3_outro`, `cs_fw_exp3_outro` (+2) |
| `snow_still` | `cs_fk_exp1_intro`, `cs_fk_exp3_intro` |
| `stillness` | `cs_ab_exp3_outro` |
| `vision_off` | `cs_boss_letzter_koenig_death`, `cs_vr_rat_der_sieben` |
| `vision_on` | `cs_boss_letzter_koenig_death`, `cs_vr_rat_der_sieben` |
| `vw_sand_still` | `cs_boss_sandverschlinger_death`, `cs_vw_exp3_outro` |
| `water_level_down` | `cs_vr_exp1_outro` |
| `weather_still_noon` | `cs_vw_exp1_intro`, `cs_vw_exp3_intro` |

#### Musik / Ambience (`music`) (39)

| id | Zwischensequenzen |
|---|---|
| `ambient_ab` | `cs_ab_exp1_intro`, `cs_ab_exp1_outro`, `cs_ab_exp2_intro`, `cs_boss_stimme_der_leere_death` |
| `ambient_ab_stille` | `cs_ab_exp3_outro` |
| `ambient_al` | `cs_al_exp2_intro` |
| `music_ab_explore` | `cs_ab_exp1_intro`, `cs_ab_exp2_intro` |
| `music_al_elite` | `cs_al_mb_aschepriester_intro`, `cs_al_mb_schlackenbestie_intro` |
| `music_al_explore` | `cs_al_exp1_intro`, `cs_al_exp2_intro` |
| `music_boss_letzter_koenig` | `cs_boss_letzter_koenig_intro` |
| `music_boss_letzter_koenig_gambe` | `cs_boss_letzter_koenig_death` |
| `music_boss_malgrath` | `cs_boss_malgrath_intro` |
| `music_boss_nharos` | `cs_boss_nharos_intro` |
| `music_boss_nharos_p2` | `cs_boss_nharos_phase2` |
| `music_boss_nharos_p3` | `cs_boss_nharos_phase3` |
| `music_boss_nharos_p4` | `cs_boss_nharos_phase4` |
| `music_boss_nharos_p5` | `cs_boss_nharos_schwelle` |
| `music_boss_sandverschlinger` | `cs_boss_sandverschlinger_intro` |
| `music_boss_stimme_der_leere` | `cs_boss_stimme_der_leere_intro` |
| `music_boss_waldhueter` | `cs_boss_waldhueter_intro` |
| `music_boss_ylvara` | `cs_boss_ylvara_intro` |
| `music_boss_ylvara_end` | `cs_boss_ylvara_death` |
| `music_boss_ylvara_hum` | `cs_boss_ylvara_intro` |
| `music_ending_durchlass` | `cs_ending_durchlass` |
| `music_ending_eins` | `cs_ending_eins` |
| `music_ending_morgengrauen` | `cs_ending_morgengrauen` |
| `music_ending_siegel` | `cs_ending_siegel` |
| `music_epilog` | `cs_epilog` |
| `music_fi_elite` | `cs_fi_mb_knochenkoloss_intro`, `cs_fi_mb_seelenrichter_intro` |
| `music_fi_explore` | `cs_fi_exp1_intro`, `cs_fi_exp1_outro` |
| `music_fi_geleitlied` | `cs_boss_nharos_death` |
| `music_fi_schwelle` | `cs_fi_exp3_intro` |
| `music_fk_elite` | `cs_fk_mb_eisgardist_intro`, `cs_fk_mb_frostwyrm_intro` |
| `music_fk_explore` | `cs_fk_exp1_intro`, `cs_fk_exp2_intro` |
| `music_fk_silence` | `cs_fk_gesicht_im_eis` |
| `music_fw_explore` | `cs_fw_exp1_intro`, `cs_fw_exp2_intro`, `cs_fw_exp3_intro` |
| `music_hub` | `cs_ngplus_intro`, `cs_prolog` |
| `music_ngplus_intro` | `cs_ngplus_intro` |
| `music_prolog` | `cs_prolog` |
| `music_prolog_stille` | `cs_prolog` |
| `music_vr_explore` | `cs_vr_exp1_intro`, `cs_vr_exp2_intro`, `cs_vr_exp3_intro` |
| `music_vw_explore` | `cs_vw_exp1_intro`, `cs_vw_exp2_intro` |

#### Geräusche (`sfx`) (96)

| id | Zwischensequenzen |
|---|---|
| `sfx_ab_chain_snap` | `cs_boss_stimme_der_leere_death` |
| `sfx_ab_chain_strain` | `cs_ab_exp1_intro`, `cs_ab_exp2_intro` |
| `sfx_ab_gravity_turn` | `cs_ab_exp2_intro` |
| `sfx_ab_held_note` | `cs_ab_exp1_intro`, `cs_ab_exp2_outro`, `cs_ab_exp3_intro` |
| `sfx_ab_mirror_break` | `cs_ab_exp2_outro` |
| `sfx_ab_mirror_ring` | `cs_ab_mb_spiegelzwilling_intro` |
| `sfx_ab_pipes_breathe` | `cs_boss_stimme_der_leere_intro` |
| `sfx_ab_pipes_fade` | `cs_boss_stimme_der_leere_death` |
| `sfx_ab_rift_open` | `cs_ab_mb_risswandler_intro` |
| `sfx_ab_ring_cool` | `cs_ab_exp1_outro` |
| `sfx_al_anvil_beat` | `cs_al_exp2_intro` |
| `sfx_al_censer` | `cs_al_mb_aschepriester_intro` |
| `sfx_al_chain_drag` | `cs_al_exp1_outro`, `cs_al_exp2_intro`, `cs_al_mb_schlackenbestie_intro` |
| `sfx_al_count_call` | `cs_al_exp1_intro`, `cs_boss_malgrath_intro` |
| `sfx_al_distant_drum` | `cs_al_exp1_intro`, `cs_al_exp3_intro` |
| `sfx_al_mold_cool` | `cs_al_exp2_outro` |
| `sfx_al_pyre_roar` | `cs_al_exp3_intro` |
| `sfx_al_pyre_settle` | `cs_boss_malgrath_death` |
| `sfx_al_slag_crack` | `cs_al_exp1_outro`, `cs_al_mb_schlackenbestie_intro` |
| `sfx_al_sword_draw` | `cs_boss_malgrath_intro` |
| `sfx_armor_collapse` | `cs_fw_exp2_outro` |
| `sfx_armor_creak` | `cs_fw_mb_hohler_ritter_intro` |
| `sfx_atem_eins` | `cs_prolog` |
| `sfx_atem_gemeinsam` | `cs_ngplus_intro`, `cs_prolog` |
| `sfx_atem_zwei` | `cs_prolog` |
| `sfx_echo_einsetzen` | `cs_vr_rat_der_sieben` |
| `sfx_feder_kratzt` | `cs_epilog` |
| `sfx_fi_baeckerrhythmus` | `cs_fi_exp1_intro` |
| `sfx_fi_bones_shift` | `cs_fi_mb_knochenkoloss_intro` |
| `sfx_fi_chain_strain` | `cs_fi_exp2_intro` |
| `sfx_fi_chains_tighten` | `cs_boss_nharos_phase3` |
| `sfx_fi_chor_verstummt` | `cs_fi_mb_knochenkoloss_intro` |
| `sfx_fi_crowd_steps` | `cs_fi_exp1_intro`, `cs_fi_exp2_outro` |
| `sfx_fi_floor_collapse` | `cs_boss_nharos_schwelle` |
| `sfx_fi_gavel` | `cs_fi_mb_seelenrichter_intro` |
| `sfx_fi_heartbeat_two` | `cs_fi_exp3_intro` |
| `sfx_fi_page_turn` | `cs_fi_exp1_outro` |
| `sfx_fk_humming_far` | `cs_fk_exp2_intro` |
| `sfx_fk_humming_near` | `cs_fk_exp3_intro`, `cs_fk_gesicht_im_eis`, `cs_fk_wiegenlied` |
| `sfx_fk_ice_crack` | `cs_boss_ylvara_death`, `cs_fk_exp2_outro` |
| `sfx_fk_ice_groan` | `cs_fk_mb_frostwyrm_intro` |
| `sfx_fk_ice_slide` | `cs_fk_exp1_outro` |
| `sfx_fk_ice_work` | `cs_fk_exp2_intro`, `cs_fk_exp2_outro` |
| `sfx_fk_ring_hum` | `cs_fk_galerie` |
| `sfx_fk_steel_step` | `cs_fk_mb_eisgardist_intro` |
| `sfx_fk_wind_far` | `cs_fk_exp1_intro` |
| `sfx_fw_bowstrings_creak` | `cs_fw_exp2_intro` |
| `sfx_fw_roots_release` | `cs_boss_waldhueter_death` |
| `sfx_fw_roots_strain` | `cs_fw_exp3_intro` |
| `sfx_fw_thorns_creak` | `cs_fw_exp1_outro`, `cs_fw_mb_dornenkoenigin_intro` |
| `sfx_fw_whisper_swell` | `cs_fw_exp1_intro`, `cs_fw_exp1_outro` |
| `sfx_fw_wood_groan` | `cs_boss_waldhueter_intro` |
| `sfx_gate_release` | `cs_fw_exp1_intro` |
| `sfx_helm_roll` | `cs_fw_exp2_outro` |
| `sfx_hub_torfeuer` | `cs_fi_exp3_outro`, `cs_fk_exp3_outro`, `cs_vw_exp3_outro` |
| `sfx_hub_torfeuer_flicker` | `cs_fi_exp3_outro` |
| `sfx_kette_reisst` | `cs_boss_letzter_koenig_death` |
| `sfx_memory_echo` | `cs_vw_sb3_lehrsaal` |
| `sfx_nharos_band_pull` | `cs_boss_nharos_phase4` |
| `sfx_nharos_mask_fall` | `cs_boss_nharos_phase2` |
| `sfx_nharos_roar` | `cs_boss_nharos_intro` |
| `sfx_prolog_ketten` | `cs_prolog` |
| `sfx_prolog_sonne_erlischt` | `cs_prolog` |
| `sfx_schlussring` | `cs_ending_morgengrauen` |
| `sfx_schwelle_reisst` | `cs_ending_durchlass` |
| `sfx_seal_restore` | `cs_al_exp3_outro`, `cs_fk_exp3_outro`, `cs_fw_exp3_outro`, `cs_vr_exp3_outro` (+1) |
| `sfx_sword_draw` | `cs_fw_mb_hohler_ritter_intro` |
| `sfx_torfeuer` | `cs_vr_exp3_outro` |
| `sfx_vr_atem_unter_wasser` | `cs_vr_exp3_outro` |
| `sfx_vr_faecher` | `cs_vr_mb_ertrunkene_hofdame_intro` |
| `sfx_vr_glocke_audienz` | `cs_boss_letzter_koenig_intro` |
| `sfx_vr_glocke_unter_wasser` | `cs_vr_exp1_intro` |
| `sfx_vr_krone_faellt` | `cs_boss_letzter_koenig_death` |
| `sfx_vr_sarabande_fern` | `cs_vr_exp2_intro` |
| `sfx_vr_schleuse_oeffnet` | `cs_vr_exp1_outro` |
| `sfx_vr_tropfen` | `cs_vr_exp3_intro` |
| `sfx_vr_ventil_zischen` | `cs_vr_mb_gezeitenwaechter_intro` |
| `sfx_vr_versinken` | `cs_vr_exp2_outro` |
| `sfx_vr_zahnrad_stockt` | `cs_vr_exp1_outro` |
| `sfx_vw_boss_collapse` | `cs_boss_sandverschlinger_death` |
| `sfx_vw_boss_roar` | `cs_boss_sandverschlinger_intro` |
| `sfx_vw_chitin_crack` | `cs_vw_exp2_outro` |
| `sfx_vw_clockwork_halt` | `cs_vw_exp2_intro` |
| `sfx_vw_gate_grind` | `cs_vw_exp1_outro` |
| `sfx_vw_glass_sing` | `cs_vw_sb4_glas` |
| `sfx_vw_glass_tink` | `cs_boss_sandverschlinger_death` |
| `sfx_vw_halberd_ground` | `cs_vw_mb_grabwaechter_intro` |
| `sfx_vw_pages_rustle` | `cs_vw_exp2_outro`, `cs_vw_mb_skarabaeenmutter_intro` |
| `sfx_vw_paper_unfold` | `cs_vw_sb5_vertrag` |
| `sfx_vw_sand_breath` | `cs_boss_sandverschlinger_intro`, `cs_vw_exp3_intro` |
| `sfx_vw_sand_trickle` | `cs_vw_exp1_intro` |
| `sfx_vw_spring_unwind` | `cs_vw_exp1_outro` |
| `sfx_vw_spring_wind` | `cs_vw_mb_grabwaechter_intro` |
| `sfx_vw_swarm_rise` | `cs_vw_mb_skarabaeenmutter_intro` |
| `sfx_vw_ticking` | `cs_vw_exp2_intro`, `cs_vw_mb_grabwaechter_intro` |
| `sfx_vw_wind_gust` | `cs_vw_exp1_intro`, `cs_vw_exp2_outro` |

#### Effekte (`vfx`) (105)

| id | Zwischensequenzen |
|---|---|
| `fx_ash_fall` | `cs_al_exp1_intro`, `cs_al_exp1_outro`, `cs_al_exp2_outro` |
| `fx_ash_of_souls` | `cs_fi_exp1_intro` |
| `fx_black_sun_low` | `cs_fi_exp2_intro` |
| `fx_blood_pulse` | `cs_al_exp3_outro` |
| `fx_bone_collapse` | `cs_fi_exp2_outro` |
| `fx_bone_rise` | `cs_fi_mb_knochenkoloss_intro` |
| `fx_breath_frost` | `cs_fk_exp3_outro` |
| `fx_chain_pulse` | `cs_fi_exp2_intro` |
| `fx_chain_snap` | `cs_boss_letzter_koenig_death` |
| `fx_chain_span` | `cs_boss_nharos_phase3` |
| `fx_chains_bind` | `cs_prolog` |
| `fx_chains_seven_glow` | `cs_ending_siegel` |
| `fx_chorus_merge` | `cs_ending_eins` |
| `fx_corona_flare` | `cs_fi_exp3_intro` |
| `fx_corona_leak` | `cs_boss_waldhueter_death`, `cs_fw_exp3_intro` |
| `fx_darkness_spread` | `cs_ending_eins` |
| `fx_door_still` | `cs_boss_nharos_death` |
| `fx_eclipse` | `cs_ab_exp1_intro`, `cs_ab_exp2_intro`, `cs_ab_exp3_intro`, `cs_boss_stimme_der_leere_intro` |
| `fx_eclipse_corona` | `cs_prolog` |
| `fx_eclipse_flicker` | `cs_ending_siegel` |
| `fx_eclipse_slide` | `cs_ending_morgengrauen` |
| `fx_ember_rise` | `cs_al_exp3_intro`, `cs_al_mb_aschepriester_intro`, `cs_boss_malgrath_death` |
| `fx_fire_burst` | `cs_al_exp1_intro`, `cs_al_exp2_intro`, `cs_al_exp3_intro`, `cs_al_mb_aschepriester_intro` (+3) |
| `fx_floor_fall` | `cs_boss_nharos_schwelle` |
| `fx_footprints_single` | `cs_fk_exp1_intro` |
| `fx_frost_breath` | `cs_fk_mb_frostwyrm_intro` |
| `fx_frost_breath_fade` | `cs_fk_exp1_outro` |
| `fx_frost_creep_inward` | `cs_fk_exp2_outro` |
| `fx_frost_veil` | `cs_boss_ylvara_intro` |
| `fx_frost_visor` | `cs_fk_mb_eisgardist_intro` |
| `fx_fw_breath_mist` | `cs_fw_exp2_intro` |
| `fx_fw_leaf_burst` | `cs_fw_exp2_outro` |
| `fx_fw_leaf_fall` | `cs_boss_waldhueter_death`, `cs_fw_mb_hohler_ritter_intro` |
| `fx_fw_leaf_storm` | `cs_boss_waldhueter_intro` |
| `fx_fw_thornwall_open` | `cs_fw_exp1_outro` |
| `fx_gate_arrival` | `cs_fw_exp1_intro` |
| `fx_geleitlied_motes` | `cs_ending_morgengrauen` |
| `fx_ice_glint` | `cs_boss_ylvara_death`, `cs_boss_ylvara_intro`, `cs_fk_exp2_intro`, `cs_fk_gesicht_im_eis` (+1) |
| `fx_ice_shatter` | `cs_fk_exp2_outro` |
| `fx_lantern_core` | `cs_fi_mb_knochenkoloss_intro` |
| `fx_lantern_flicker` | `cs_fk_exp3_intro` |
| `fx_lantern_glow` | `cs_boss_ylvara_death`, `cs_epilog`, `cs_fw_exp1_intro`, `cs_fw_exp1_outro` (+1) |
| `fx_lantern_release` | `cs_ending_morgengrauen`, `cs_ending_siegel` |
| `fx_light_wave` | `cs_al_exp2_outro`, `cs_al_exp3_outro` |
| `fx_mask_shatter` | `cs_boss_nharos_phase2` |
| `fx_memory_echo` | `cs_fk_galerie`, `cs_fk_wiegenlied`, `cs_vr_rat_der_sieben`, `cs_vw_sb3_lehrsaal` |
| `fx_mural_seven` | `cs_prolog` |
| `fx_procession_souls` | `cs_ending_morgengrauen` |
| `fx_quill_drop` | `cs_fi_exp1_outro` |
| `fx_register_pages` | `cs_fi_mb_seelenrichter_intro` |
| `fx_ring_close_reverse` | `cs_ending_morgengrauen` |
| `fx_ring_glow` | `cs_fk_galerie` |
| `fx_ritual_circle_glow` | `cs_ngplus_intro`, `cs_prolog` |
| `fx_seal_burden_flow` | `cs_ending_siegel` |
| `fx_seal_crack` | `cs_vr_exp3_outro` |
| `fx_seal_frost_pulse` | `cs_fk_exp3_intro` |
| `fx_seal_restore` | `cs_fw_exp3_outro` |
| `fx_shadow_burst` | `cs_ab_exp2_outro`, `cs_ab_mb_risswandler_intro` |
| `fx_silhouette_hooded` | `cs_fw_exp2_outro` |
| `fx_slash_echo` | `cs_ab_mb_spiegelzwilling_intro` |
| `fx_snow_burst` | `cs_fk_exp1_outro`, `cs_fk_mb_frostwyrm_intro` |
| `fx_snow_fall_local` | `cs_fk_exp1_intro` |
| `fx_snow_hanging` | `cs_fk_exp1_intro` |
| `fx_soul_absorb` | `cs_ab_exp1_outro`, `cs_ab_exp3_outro`, `cs_al_exp3_outro`, `cs_boss_stimme_der_leere_death` |
| `fx_soul_bond_scar` | `cs_ending_durchlass` |
| `fx_soul_bond_thread` | `cs_prolog` |
| `fx_soul_explosion` | `cs_boss_stimme_der_leere_death` |
| `fx_soul_flow` | `cs_fk_exp3_outro` |
| `fx_soul_link` | `cs_boss_nharos_death`, `cs_fi_exp1_outro`, `cs_fi_exp3_intro`, `cs_fw_exp3_outro` |
| `fx_soul_link_crimson` | `cs_boss_nharos_phase4` |
| `fx_soul_link_flow` | `cs_vr_exp3_outro` |
| `fx_soul_still` | `cs_boss_letzter_koenig_death` |
| `fx_soul_stream` | `cs_vw_exp3_outro` |
| `fx_souls_flood` | `cs_ending_durchlass` |
| `fx_steam_burst` | `cs_al_exp1_outro`, `cs_al_mb_schlackenbestie_intro` |
| `fx_sun_return_pale` | `cs_ending_durchlass` |
| `fx_thorn_bloom` | `cs_fw_exp1_outro`, `cs_fw_mb_dornenkoenigin_intro` |
| `fx_threshold_stone` | `cs_boss_nharos_schwelle` |
| `fx_threshold_tear` | `cs_ending_durchlass` |
| `fx_torfeuer_flicker` | `cs_fi_exp3_outro` |
| `fx_void_maw` | `cs_boss_nharos_intro` |
| `fx_vr_band_schimmer` | `cs_vr_exp2_outro` |
| `fx_vr_blasen` | `cs_vr_exp2_outro` |
| `fx_vr_caustics` | `cs_vr_exp1_intro`, `cs_vr_exp3_intro` |
| `fx_vr_dampf` | `cs_vr_mb_gezeitenwaechter_intro` |
| `fx_vr_kette_im_boden` | `cs_boss_letzter_koenig_death` |
| `fx_vr_krone_rollt` | `cs_boss_letzter_koenig_death` |
| `fx_vr_licht_steigt` | `cs_boss_letzter_koenig_death` |
| `fx_vr_luftblase` | `cs_vr_exp3_intro` |
| `fx_vr_schleier` | `cs_vr_mb_ertrunkene_hofdame_intro` |
| `fx_vr_schwebeteilchen` | `cs_vr_exp2_intro` |
| `fx_vr_sonnenglas_schimmer` | `cs_vr_exp1_intro` |
| `fx_vr_thronsiegel` | `cs_boss_letzter_koenig_intro` |
| `fx_vr_wasser_sinkt` | `cs_vr_exp1_outro` |
| `fx_vw_clockwork_glow` | `cs_vw_mb_grabwaechter_intro` |
| `fx_vw_clockwork_sparks` | `cs_vw_exp1_outro` |
| `fx_vw_dust_motes` | `cs_vw_exp2_intro`, `cs_vw_mb_skarabaeenmutter_intro` |
| `fx_vw_glass_script` | `cs_vw_exp2_outro`, `cs_vw_mb_skarabaeenmutter_intro`, `cs_vw_sb4_glas` |
| `fx_vw_hourglass_glow` | `cs_vw_exp3_intro` |
| `fx_vw_sand_collapse` | `cs_boss_sandverschlinger_death` |
| `fx_vw_sand_gust` | `cs_boss_sandverschlinger_intro`, `cs_vw_exp1_intro`, `cs_vw_exp1_outro`, `cs_vw_exp2_outro` |
| `fx_vw_sand_settle` | `cs_boss_sandverschlinger_death`, `cs_vw_exp3_outro` |
| `fx_vw_sand_trickle` | `cs_vw_sb5_vertrag` |
| `fx_vw_sand_vortex` | `cs_boss_sandverschlinger_intro` |
| `fx_vw_sand_whisper` | `cs_vw_exp1_intro`, `cs_vw_exp3_intro` |

#### Kamera-/Animations-Tags (7)

| id | Zwischensequenzen |
|---|---|
| `boss` | `cs_ab_exp1_outro`, `cs_ab_exp2_outro`, `cs_ab_mb_risswandler_intro`, `cs_ab_mb_spiegelzwilling_intro` (+39) |
| `center` | `cs_al_exp1_intro`, `cs_al_exp2_intro`, `cs_al_exp3_intro`, `cs_al_exp3_outro` (+52) |
| `exit` | `cs_ab_exp3_outro`, `cs_al_exp1_intro`, `cs_al_exp1_outro`, `cs_al_exp2_intro` (+21) |
| `npc` | `cs_ab_exp3_intro`, `cs_ab_exp3_outro`, `cs_al_exp1_intro`, `cs_al_exp2_intro` (+29) |
| `p1` | `cs_ab_exp1_intro`, `cs_ab_exp2_intro`, `cs_ab_exp3_outro`, `cs_ab_mb_spiegelzwilling_intro` (+32) |
| `p2` | `cs_ab_exp3_outro`, `cs_ab_mb_spiegelzwilling_intro`, `cs_al_exp3_outro`, `cs_al_mb_aschepriester_intro` (+18) |
| `seal` | `cs_ab_exp3_intro`, `cs_ab_exp3_outro`, `cs_al_exp3_outro`, `cs_boss_nharos_death` (+16) |

#### Animationen (`anim`) (17)

| id | Zwischensequenzen |
|---|---|
| `attack_heavy` | `cs_fk_mb_eisgardist_intro`, `cs_vw_mb_grabwaechter_intro` |
| `block` | `cs_fk_mb_eisgardist_intro` |
| `burrow` | `cs_fk_mb_frostwyrm_intro` |
| `cast1` | `cs_al_mb_aschepriester_intro`, `cs_boss_letzter_koenig_intro`, `cs_boss_stimme_der_leere_intro` |
| `channel` | `cs_al_mb_aschepriester_intro`, `cs_ending_durchlass`, `cs_fi_exp1_intro`, `cs_fk_exp3_outro` (+2) |
| `death` | `cs_boss_letzter_koenig_death`, `cs_boss_malgrath_death`, `cs_boss_sandverschlinger_death`, `cs_boss_stimme_der_leere_death` (+5) |
| `defeat` | `cs_boss_letzter_koenig_death` |
| `downed` | `cs_al_exp3_outro`, `cs_boss_malgrath_death`, `cs_boss_waldhueter_death`, `cs_boss_ylvara_death` (+4) |
| `hit` | `cs_ab_exp3_outro` |
| `idle` | `cs_al_exp2_intro`, `cs_boss_nharos_death`, `cs_fk_exp3_intro`, `cs_fw_exp3_outro` (+2) |
| `interact` | `cs_al_exp1_outro`, `cs_fk_exp1_intro`, `cs_vw_sb5_vertrag` |
| `revive` | `cs_al_exp3_outro`, `cs_ngplus_intro`, `cs_prolog` |
| `roar` | `cs_ab_mb_risswandler_intro`, `cs_al_mb_schlackenbestie_intro`, `cs_boss_nharos_intro`, `cs_boss_sandverschlinger_intro` (+4) |
| `spawn` | `cs_ab_mb_risswandler_intro`, `cs_ab_mb_spiegelzwilling_intro`, `cs_al_mb_schlackenbestie_intro`, `cs_boss_sandverschlinger_intro` (+9) |
| `special1` | `cs_ab_mb_spiegelzwilling_intro`, `cs_boss_malgrath_intro`, `cs_boss_nharos_phase2`, `cs_fw_mb_hohler_ritter_intro` (+1) |
| `stunned` | `cs_boss_ylvara_death`, `cs_fk_exp2_outro`, `cs_fk_exp3_outro` |
| `walk` | `cs_boss_malgrath_intro`, `cs_boss_nharos_death`, `cs_boss_ylvara_death`, `cs_fi_exp3_intro` (+1) |


### 4.5 Befunde in fremden Bereichen (gemeldet, nicht geändert)

- **Cutscene-Player (`src/ui/game/cutscene.ts`) spielt `dialog`-Schritte nur als Untertitel ab** und überspringt
  Dialoge ohne Zeilen. Damit gehen alle Entscheidungen verloren, die die Bibel in Zwischensequenzen legt (D1–D6,
  D8, D12 in `cs_boss_*_death` bzw. `cs_vr_exp3_outro`), ebenso die Weichen (`choices` mit `requiresFlag` →
  `next`) und die reinen Weichen-Dialoge `dlg_schluss_*`. Der Player muss `dlg`-Schritte an die Dialog-UI übergeben
  (Wahl inklusive, Weiche mit genau einer sichtbaren Wahl = „Weiter“, keine sichtbare Wahl = Ende) und erst danach
  fortsetzen.
- Fünf Siegelwächter-Gegnerdateien und `boss_nharos.ts` brauchen die Verweise aus §4.1/§4.3.
- `enemies/vergessene_wueste/grabwaechter.ts` beschreibt das Kontobuch der Gruft als leer; Story (`lore_vw_10`,
  `lore_akte_grabwaechter`) sagt: voll, der Wächter behält die Namen. Bitte im Gegnertext angleichen.

### 4.6 Entscheidungen, Wiederholungen und doppelte Flags (verbindlich)

Eine **Entscheidung** ist jeder Dialog, dessen Optionen eigene Flags setzen; das erste Flag einer Option ist ihr
Kennzeichen (`src/data/decisions.ts` leitet das aus den Daten ab). Flags werden nie entfernt: Der Koop-Abgleich ist
eine Vereinigung, ein Spielstand darf also die Flags mehrerer Optionen tragen.

1. **Einmal je Kampagne.** Ist eine Option schon gesetzt, wird nicht mehr abgestimmt. Die Engine meldet „Eure
   Entscheidung steht“ und spielt den Zweig dieser Option weiter, ohne Flag und ohne Belohnung.
2. **Kurze Todesszene.** Ab dem zweiten Sieg spielt statt `cs_boss_<boss>_death` deren Kurzfassung
   `…_death_wieder` (`CutsceneDef.repeatWith`). Wurde die Frage in dieser Kampagne nie gestellt (alte Spielstände),
   spielt die volle Szene samt Abstimmung.
3. **Ausnahmen, in denen neu gefragt wird:** (a) die Schwelle (D12) bei jedem Sieg über Nharos, damit jedes Ende
   erreichbar bleibt; (b) in der Ewigen Finsternis jede Entscheidung, an der noch ein Ende hängt: solange ihr
   `key_*`-Flag fehlt („Der dritte Weg“) und solange der Chor keine Antwort hat (D10, `story_chor_vertraut`,
   „Ein einziger Atem“). Für D10 steht der Raum `sb_ab_1` dann wieder auf der Karte von `ab_exp1`. Die Belohnung
   einer Option gibt es auch dann nur beim ersten Mal.
4. **Welche Option zählt** bei mehreren gesetzten Flags: die Wahl dieses Durchlaufs, sonst die zuletzt gewählte
   (`CampaignState.decisions`), sonst (Spielstände von vor dieser Regel) die erste gesetzte in der Reihenfolge des
   Dialogs. Das steuert nur Weichen und das Ende. Alles, was eine Option freischaltet (NPCs, Ereignisse, Quests,
   Lore), bleibt für **beide** Flags offen: Niemand verliert etwas.
5. **Koop mit verschiedenen Profilen:** Beide behalten alle Flags. Haben beide verschieden entschieden, zählt auf
   beiden Geräten dieselbe Option: die öfter neu getroffene (`CampaignState.decisionRevs`), bei Gleichstand die
   alphabetisch kleinere, bis neu entschieden wird. Was gemeinsam neu entschieden wurde, übersteht so jeden Abgleich.
6. **Abbruch während der Abstimmung:** Wer bleibt, entscheidet allein und ohne Zeitlimit. Kommt der Partner zurück,
   beginnen die 40 Sekunden von vorn. Solange nur die Verbindung hakt, steht das Spiel still und niemand verpasst
   etwas. Nach „Allein fortsetzen“ bekommt der Partner bei der Rückkehr die Flags und die geltende Antwort. Die
   Belohnung gibt es wie bei Quests einmal je Profil: Wer bei der Abstimmung fehlte, erhält sie bei der nächsten
   Ankunft in der Zuflucht (`Profile.decisionClaims`, `src/meta/decisions.ts`). Bricht der Durchlauf nach der Abstimmung ab, bleibt
   die Antwort bestehen (Regel 1).
7. **Bosse erinnern sich:** In der Ewigen Finsternis spielt vor dem Kampf einmal je Boss `dlg_boss_<boss>_pre_ng`
   (vermerkt in `CampaignState.seenEvents`). Die Engine findet den Dialog über die Wahl mit
   `requiresFlag: ngplus_unlocked` in der Auftrittsszene.

## 5. Sprachaufnahmen (Budget)

Gezählt: jede `DialogLine` und jeder `line`-Schritt (jede hat eine eigene `voice`-id). Zeichen = Länge des Textes inkl. Leer- und Satzzeichen.

| Sprecher | Rolle | Zeilen | Zeichen |
|---|---|---:|---:|
| `npc_liora` | Liora | 202 | 12.566 |
| `npc_ilm` | Ilm | 212 | 12.237 |
| `npc_selma` | Selma | 139 | 10.255 |
| `narrator` | Erzähler | 115 | 10.091 |
| `npc_fenn` | Fenn | 130 | 9.015 |
| `npc_orrin` | Orrin | 106 | 7.784 |
| `npc_reva` | Reva | 129 | 7.507 |
| `npc_brannok` | Brannok | 137 | 7.418 |
| `npc_ysolde` | Ysolde | 115 | 7.382 |
| `npc_laternenkind` | Das Laternenkind | 105 | 5.198 |
| `npc_maren` | Maren | 63 | 3.601 |
| `npc_quendel` | Meister Quendel | 37 | 2.981 |
| `npc_emmerich` | Emmerich | 45 | 2.781 |
| `boss_letzter_koenig` | Boss (DB.enemies) | 46 | 2.637 |
| `p1` | Spielerfigur | 133 | 2.292 |
| `boss_sandverschlinger` | Boss (DB.enemies) | 31 | 2.227 |
| `boss_waldhueter` | Boss (DB.enemies) | 30 | 2.052 |
| `boss_ylvara` | Boss (DB.enemies) | 35 | 1.970 |
| `p2` | Spielerfigur | 102 | 1.792 |
| `boss_stimme_der_leere` | Boss (DB.enemies) | 29 | 1.741 |
| `boss_nharos` | Boss (DB.enemies) | 36 | 1.713 |
| `npc_schoessling` | Der Schössling | 23 | 1.224 |
| `npc_chor` | Der Chor | 30 | 1.037 |
| `boss_malgrath` | Boss (DB.enemies) | 33 | 1.003 |
| `al_mb_aschepriester` | Siegelwächter (DB.enemies) | 6 | 400 |
| `fk_mb_eisgardist` | Siegelwächter (DB.enemies) | 6 | 310 |
| `vr_mb_ertrunkene_hofdame` | Siegelwächter (DB.enemies) | 5 | 278 |
| `fi_mb_seelenrichter` | Siegelwächter (DB.enemies) | 6 | 273 |
| `fw_mb_hohler_ritter` | Siegelwächter (DB.enemies) | 6 | 221 |
| `npc_joss` | Joss | 3 | 206 |
| `fw_mb_dornenkoenigin` | Siegelwächter (DB.enemies) | 4 | 197 |
| `ab_mb_risswandler` | Siegelwächter (DB.enemies) | 5 | 163 |
| `ab_mb_spiegelzwilling` | Siegelwächter (DB.enemies) | 2 | 39 |
| `vr_mb_gezeitenwaechter` | Siegelwächter (DB.enemies) | 2 | 19 |
| `vw_mb_grabwaechter` | Siegelwächter (DB.enemies) | 2 | 14 |
| **Summe** | 35 Sprecher | **2.110** | **120.624** |

## 6. Redaktion – was geändert wurde und was offen bleibt

### 6.1 Entscheidungen der Redaktion (verbindlich für Nachträge)

- **Szenen nach dem Boss** (`sb_<k>_6`): Beats lassen sich nach dem Bosstod nicht inszenieren. In allen sieben
  Kapiteln spielt `dlg_sb_<k>_6` deshalb als letzter `dialog`-Schritt von `cs_boss_<boss>_death`, **nach** der
  Entscheidung (fi: vor D12, wie die Bibel es verlangt). Flags setzt der Dialog selbst (`story_liora_erkannt`,
  `story_e1` über `dlg_dec_krone`), die Lore kommt als `reward.lore` der Weichen-Wahl (beide Optionen). Die
  Spoiler-Lore der Szenen (`lore_vr_12`, `lore_fk_12`, `lore_ab_11`) trägt zusätzlich ein `unlockFlag`, damit sie
  kein Zufallsfund vor der Enthüllung wird. `cs_fk_ihr_name` ist in `cs_boss_ylvara_death` aufgegangen.
- **Hub-Reaktionen** `dlg_<npc>_nach_<k>`: verfügbar ab `exp_<k>_exp3_done` (nicht mehr `seal_<n>_restored`, das
  erst die Abgabe der Siegel-Hauptquest setzt), einmalig, bis zur ersten Expedition des nächsten Kapitels
  (`exp_<next>_exp1_done`); `nach_ab` bleibt offen. Damit spielt das `talk`-Ziel jeder `mq_<k>_3` den gemeinten
  Dialog (auch `dlg_ilm_gestaendnis`, jetzt ab `exp_ab_exp3_done`). Einsatzbesprechungen `dlg_ilm_auftrag_<k>`
  enden mit `exp_<k>_exp1_done` (eine Besprechung nach dem Aufbruch käme verkehrt). Das Vergessen der Wüste
  (`dlg_selma_vw_vergessen`, `dlg_fenn_vw_leere_seite`) endet, wenn das Siegel getragen ist (`exp_vw_exp3_done`).
- **Enden:** `dlg_ending_<ende>` erzählt in der Arena nur die Tat; `cs_ending_<ende>` (global) die Folgen in der
  Welt mit den Weichen D4/D8/D9/D11/D1. Doppelte Zeilen zwischen beiden wurden gestrichen; die vier
  Arena-Bilder `cs_fi_ende_*` entfielen (sie wiederholten beides und waren nicht verdrahtbar), ihre stärksten
  Zeilen leben weiter („Eine ist durch. Eine.“ in `dlg_ending_siegel`, „Danke. Für die Tür.“ in
  `cs_ending_morgengrauen`).
- **Wiederholte Bosskämpfe:** Eine Frage, die beantwortet ist, wird nicht noch einmal gestellt. Regeln und Ausnahmen:
  §4.6.
- **Trophäen:** ein Siegel = eine Trophäe (`ach_<k>_siegel`, Bibel §11.1). Die sieben doppelten
  Bosssieg-Trophäen `ach_boss_*` aus `progression/story.ts` wurden entfernt; `ach_fi_siegel` zeigt jetzt Lioras
  Laterne.

### 6.2 Behobene Mängel

| Bereich | Mangel | Behebung |
|---|---|---|
| Ablauf | sieben `sb_<k>_6`-Szenen unerreichbar (Beat nach dem Boss) bzw. `dlg_sb_fi_6` doppelt abgespielt | in die Todes-Zwischensequenzen gefaltet (s. o.) |
| Ablauf | `talk`-Ziele aller `mq_<k>_3` zirkulär (Dialog verlangte das Flag der eigenen Abgabe) | Fenster auf `exp_<k>_exp3_done` (s. o.) |
| Ablauf | Einsatzbesprechung konnte nach dem Kapitel noch kommen; Wüsten-Vergessen bis zur Questabgabe | Fenster an Expeditionsflags |
| Ablauf | Hauptquest-Reihenfolge im Journal: `order` 1–3 je Kapitel | durchgehend 1–21; `mq_fi_1` verlangt zusätzlich `mq_ab_3` |
| Widerspruch | „Der Preis“: `cs_ending_durchlass` ließ Ilm immer zerfallen (Bibel D11: verstoßen → überlebt jedes Ende) | Weiche `dlg_schluss_durchlass_ilm` (`_a` zerfällt an Lioras Hand, `_b` altert und lebt) |
| Widerspruch | Doppelte Erzählung der Enden (Prozession, Schlussring, Zeugin, Band, Maren/Ysolde zweimal) | Arena = Tat, Endsequenz = Folgen |
| Widerspruch | Kalender: `fk` ließ Liora im Ostermond sterben und im Heumond (nach dem Tag der Schwarzen Sonne, Brachmond) beisetzen; `vr`/`al`: Tod 19. Lenzmond, Gussauftrag 9. Lenzmond | `fk` auf Lenzmond/Wonnemond |
| Widerspruch | Brannoks Truhe: 26 Waffen „zurückgekommen“, obwohl Maren ihre trägt und Joss im Eis liegt | 24, davon 2 umgeschmiedet, 22 in der Truhe |
| Doppelung | Bosssieg- und Siegeltrophäe für denselben Moment | `ach_boss_*` entfernt |
| Saat | Ereignis `ev_vr_audienz` erklärte S12 („verkündet, was vor ihm steht“) | Erklärsatz gestrichen |
| Technik | `cs_vr_exp3_intro` endete schwarz vor dem Spiel; `cs_boss_sandverschlinger_death` ließ die Letterbox an | korrigiert |
| Typografie | »…« in sechs Wüsten-Ereignissen | „…“ |
| Ids | VFX-ids ohne `fx_` (global, 20), `lantern_glow` neben `fx_lantern_glow`; Siegel-Geräusch unter drei Namen, Torfeuer unter zwei | vereinheitlicht: `fx_*`, `sfx_seal_restore`, `sfx_hub_torfeuer` |

### 6.3 Offene Punkte

- **Cutscene-Player und Entscheidungen** (§4.5) – ohne die Anpassung sind D1–D6, D8 und D12 im Spiel nicht wählbar.
- **Flüche in Ereignissen:** weiterhin zeitlich begrenzte Buffs statt `EventOutcome.curse` (keine
  `ExpeditionModifierDef` registriert; Entscheid des Leads).
- **Lore-Länge:** die längere Form (≈150–250 Wörter) ist akzeptiert; die Bibel §10 nennt kürzere Richtwerte.
- **Kopfgeldbrett ab Trophäenhalle 3** und **Materialabgabe als Questziel** sind im Vertrag nicht ausdrückbar;
  die Autoren haben Ersatzziele gewählt (`sq_fw_schoessling`, `sq_vr_sonnenglas`).
- **`sq_vr_ausruferrolle`** (Geber `npc_emmerich`) gibt es nur, wenn der Herold in der Zuflucht dient. Für
  **`sq_fk_joss_brief`** steht Maren ab `story_joss_gefunden` am Tor, unabhängig von der Entscheidung über sie.
- **`ev_al_warteschlange`** soll bei *löschen* verschwinden; `EventRoomDef` kennt kein `notFlag`
  (Ersatzoption der Autoren bleibt).
- **Wahltexte:** `al`, `vr` und `fi` setzen gesprochene Wahlen in „…“, die übrigen Pakete nicht. Unschädlich,
  aber vor der Lokalisierung vereinheitlichen.
- **Zahl im Kalender:** der Gussauftrag (9. Lenzmond) liegt zehn Tage **vor** Lioras Tod (19. Lenzmond); die
  Bibel §1.2/§13 erzählt „erst Tod, dann Befehl“. Die Daten folgen der Bibelzeile „Da war ich schon krank“
  (Errata A.4).
