# Inhalts-ids und Namenskonventionen (verbindlich)

Damit parallel arbeitende Agenten dieselben ids verwenden. ids sind ASCII `lower_snake`.

## Präfixe

| Bereich | Schema | Beispiele |
|---|---|---|
| Klassen | `vernichter`, `arkanistin`, `schatten`, `druidin`, `paladin`, `nekromant` | |
| Spezialisierungen | `<kürzel>_<spec>` | `vn_berserker`, `vn_waechter`, `vn_seelenbrecher`, `ar_feuer`, `ar_frost`, `ar_arkan`, `sc_assassine`, `sc_trickster`, `sc_giftmeister`, `dr_natur`, `dr_bestien`, `dr_heilung`, `pa_licht`, `pa_schutz`, `pa_vergeltung`, `ne_skelette`, `ne_seelen`, `ne_flueche` |
| Fähigkeiten | `<kürzel>_<name>` | `vn_blutrausch`, `ar_feuerball`, `sc_schattenschritt`, `dr_heilkreis`, `pa_lichtlanze`, `ne_seelenraub` |
| Grundangriffe | `<kürzel>_basic_<waffenfamilie>` | `vn_basic_grossschwert` |
| Dash | `<kürzel>_dash` | `ar_dash` |
| Talentbäume | `<klasse>_class`, `<spec-id>`, `<klasse>_mods`, `<klasse>_passives`, `character`, `permanent`, `coop` | `vernichter_class`, `ar_feuer` |
| Talentknoten | `<baum-kürzel>_<name>` (global eindeutig) | `vnc_zerschmetterer`, `arf_meteor` |
| Gegner | `<gebiet>_<name>`; Mini-Boss `<gebiet>_mb_<name>`; Boss `boss_<name>` | `fw_dornling`, `fw_mb_dornenkoenigin`, `boss_waldhueter` |
| Gebiets-Kürzel | `fw` Flüsterwald · `al` Aschelande · `vr` Versunkenes Reich · `fk` Frostkrone · `vw` Vergessene Wüste · `ab` Abgrund · `fi` Finsternis | |
| Modelle | Modell-id = Gegner-/Klassen-/NPC-id (sofern nicht geteilt); Beschwörungen `summon_<name>` | |
| Props | `<gebiet>_<name>`, generisch ohne Präfix | `fw_tree_giant`, `urn`, `crate` |
| Gefahren | `hz_<name>` | `hz_poison_plant`, `hz_lava`, `hz_geyser` |
| Interaktionsobjekte | siehe Liste unten | |
| Loot-Tabellen | `loot_<gegnerkategorie>`, `loot_elite`, `loot_miniboss`, `loot_boss`, `loot_chest`, `loot_chest_rich`, `loot_prop`, `loot_secret` | |
| Schwierigkeiten | `wanderer`, `veteran`, `albtraum`, `verdammnis`, `ewige_finsternis` | |
| Story-Expeditionen | `<gebiet>_exp1..3` | `fw_exp1` |
| Flags | `region_<regionId>_unlocked`, `exp_<id>_done`, `boss_<id>_dead`, `seal_<1..7>_restored`, `decision_<name>_<option>`, `ngplus_unlocked` | |
| Quests | `mq_<gebiet>_<n>` (Haupt), `sq_<name>` (Neben), `cq_<name>` (Koop), `bq_<name>` (Kopfgeld) | |
| Dialoge / Cutscenes / Lore | `dlg_<…>`, `cs_<…>`, `lore_<…>` | |
| Hub-NPCs | `npc_brannok` (Schmied), `npc_ysolde` (Alchemistin), `npc_orrin` (Artefaktmeister), `npc_selma` (Archivarin), `npc_reva` (Trainingshalle), `npc_ilm` (Torwächter), `npc_fenn` (Chronist, Trophäenhalle) | |
| Audio-Events | `music_*`, `ambient_*`, `sfx_*`, `ui_*`, `voice_<sprecher>_<zeile>` | |

## Bosse und Siegelwächter

| Gebiet | Siegelwächter 1 | Siegelwächter 2 | Hauptboss |
|---|---|---|---|
| Flüsterwald | `fw_mb_dornenkoenigin` | `fw_mb_hohler_ritter` | `boss_waldhueter` (Der uralte Waldhüter) |
| Aschelande | `al_mb_schlackenbestie` | `al_mb_aschepriester` | `boss_malgrath` (Malgrath, der Flammenfürst) |
| Versunkenes Reich | `vr_mb_gezeitenwaechter` | `vr_mb_ertrunkene_hofdame` | `boss_letzter_koenig` (Der letzte König) |
| Frostkrone | `fk_mb_frostwyrm` | `fk_mb_eisgardist` | `boss_ylvara` (Ylvara, die Eiskönigin) |
| Vergessene Wüste | `vw_mb_grabwaechter` | `vw_mb_skarabaeenmutter` | `boss_sandverschlinger` (Der Sandverschlinger) |
| Abgrund | `ab_mb_risswandler` | `ab_mb_spiegelzwilling` | `boss_stimme_der_leere` (Die Stimme der Leere) |
| Finsternis | `fi_mb_seelenrichter` | `fi_mb_knochenkoloss` | `boss_nharos` (Nharos, der Verschlinger) |

## Flüsterwald (Vertical Slice) — feste ids

Gegner: `fw_dornling` (Schwarm), `fw_moderwolf` (Springer/Nahkampf, Vierbeiner), `fw_borkenwaechter` (gepanzert),
`fw_sporenschuetze` (Fernkampf), `fw_nebelhexe` (Magierin, schwebend), `fw_wurzelmutter` (Beschwörerin),
`fw_schattenpirscher` (Assassine), `fw_alter_hirsch` (große Kreatur), `fw_irrlicht` (Unterstützer/Bomber).

Props (PropDef.id = visual): `fw_tree_giant`, `fw_tree`, `fw_tree_dead`, `fw_stump`, `fw_rock`, `fw_rock_mossy`,
`fw_ruin_pillar`, `fw_ruin_pillar_broken`, `fw_ruin_wall`, `fw_ruin_arch`, `fw_statue`, `fw_glowshroom`,
`fw_glowflower`, `fw_fern`, `fw_bush`, `fw_roots`, `fw_log`, `fw_lantern`, `fw_bramble`, `fw_sporepod`
(zerstörbar, explodiert), generisch: `urn`, `crate` (zerstörbar), `campfire`, `banner`, `bones`, `tent`.

Gefahren: `hz_poison_plant`, `hz_grasping_roots`, `hz_dark_zone`, `hz_spore_cloud`.

## Interaktionsobjekte (InteractableDef.id = visual)

`exit_door`, `exit_portal`, `chest`, `chest_rich`, `chest_cursed`, `shrine`, `merchant`, `fountain`, `plate`, `lever`,
`rune_stone`, `soul_crystal`, `gate`, `lore_tablet`, `memory_echo`, `altar`, `cage`, `secret_wall`, `campfire_rest`,
`hub_smith`, `hub_alchemist`, `hub_artifact`, `hub_library`, `hub_training`, `hub_portal`, `hub_trophy`,
`training_console`, `npc_spot`.

## Beschwörungen

`summon_skelettkrieger`, `summon_skelettmagier`, `summon_knochengolem`, `summon_geist`, `summon_wolf`, `summon_baer`,
`summon_rabe`, `summon_naturgeist`, `summon_dornenranke`, `summon_doppelgaenger`, `summon_lichtwaechter`.
