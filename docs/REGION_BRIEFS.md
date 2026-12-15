# REGION BRIEFS – Gebiete 2 bis 7 (Design-Vorgabe für die Gebiets-Engineers)

Erzählerische Grundlage: `docs/STORY_BIBLE.md`. Dieses Dokument legt für jedes weitere Gebiet fest, **was** gebaut
wird: Themen, Gefahren, Gegner, Siegelwächter, Hauptboss, Props, Wetter, Licht, Materialien, Klang.
Zahlenwerte sind Startwerte; ids und Strukturen sind verbindlich. Flüsterwald (Gebiet 1) ist in Produktion –
dort stehen nur Story-Notizen (§1).

## 0. Gemeinsame Regeln

| Gebiet | `RegionId` | Kürzel | Reihenfolge | Stufen | Leitfarbe | Emissiv-Akzent |
|---|---|---|---|---|---|---|
| Aschelande | `aschelande` | `al` | 2 | 8–16 | `#3a2a24` | Glutorange `#ff6a3c` |
| Das versunkene Königreich | `versunkenes_reich` | `vr` | 3 | 16–24 | `#1f3d42` | fahles Blau `#9fd6e6` |
| Frostkrone | `frostkrone` | `fk` | 4 | 24–32 | `#c8dbe6` | Eisblau `#a8d8ff` |
| Die vergessene Wüste | `vergessene_wueste` | `vw` | 5 | 32–40 | `#b08a52` | Türkis `#3fd0c0` |
| Der Abgrund | `abgrund` | `ab` | 6 | 40–50 | `#1a0f24` | Magenta `#c04fd0` |
| Das Reich der Finsternis | `finsternis` | `fi` | 7 | 50–60 | `#120a10` | Karmesin `#c2263a` |

- **Gegnerische Ankündigungen** immer rot-orange (Art Direction). Die Spalte „Telegraph“ nennt die Form
  (`circle`, `cone`, `line`, `ring`, `rect`). Angriffsmuster sind Vorschläge aus der Liste in `EnemyAttackDef.pattern`.
- **Jede Koop-Mechanik hat einen Solo-Ersatz.** Standard: **Seelenecho** (Interaktion setzt ein Echo, das eine
  Platte/einen Hebel/einen Kristall 20 s hält bzw. einmal auslöst). Abweichungen sind genannt.
- **Eisblau ≠ Seelencyan.** Frost-Emissives nutzen `#a8d8ff`, damit `#6fe3e1` dem Seelenband vorbehalten bleibt.
- **Roster-Abdeckung je Gebiet:** swarmer, melee, armored, ranged, caster, summoner, assassin, brute, support oder
  bomber – genau neun reguläre Gegner. `minStage` (früheste Etappe 1–3) steht in der Tabelle.
- **Schwierigkeit/NG+:** Angriffe mit „(V)“ erst ab Verdammnis (`minDifficulty: 3`), mit „(EF)“ nur in der Ewigen
  Finsternis (`ngPlus: true`).
- **Verdrahtung der Story-ids** (Beats, Quests, Zwischensequenzen) je Expedition: `STORY_BIBLE.md` §16.3.
- **Trophäe:** `BossDef.trophy` = `trophy_<bossKurz>`; Ausstellungsstück siehe `STORY_BIBLE.md` §11.1.
- **Audio:** nur Event-ids anlegen (`music_<k>_explore`, `music_<k>_combat`, `music_<k>_elite`,
  `music_boss_<bossKurz>` + `_p2`, `_p3` …, `ambient_<k>`); die Stimmungsnotizen hier sind für die Audiophase.
- **Bestiariumstexte** (`EnemyDef.desc`, `weakness`): deutsch, zwei Sätze, Ton laut `STORY_BIBLE.md` §14. Die Hohlen
  hassen nicht – sie wiederholen. Das gehört in jeden Text über sie.

---

## 1. Flüsterwald – nur Story-Notizen (Roster und ids unverändert laut `CONTENT_IDS.md`)

- **Siegel der Wurzel**, Träger Urdan (`boss_waldhueter`). Arena-id `arena_waldhueter`.
- **Erzählregel für Gegnertexte:** Im Flüsterwald kann nichts sterben; es fault und wächst nach. Gegner „fallen“,
  „zerfallen“, „sinken ins Laub“ – sie „sterben“ nicht (Bestiarium, Todes-VFX: Laub statt Blut).
- `fw_mb_dornenkoenigin`: Urdans erster Schössling. Kein Monster, eine Tochter, die ihren Vater schützt.
  Beim Tod verwelkt nichts – sie wird grün und still.
- `fw_mb_hohler_ritter`: Ritter Aldwin der Kronwache. Die Rüstung ist leer bis auf Laub. Er salutiert, bevor er
  angreift. Beim Tod rollt der Helm; als Prop bleibt er liegen (`sq_fw_aldwins_abloesung`).
- `boss_waldhueter`: nennt die Spieler „Zweiherz“. In der letzten Phase lässt er die Wurzeln los, mit denen er den
  Riss hält – Koronalicht dringt aus dem Boden (Arena-Zustand), das ist kein Angriff, sondern Erschöpfung.
- `fw_irrlicht`: darf **nicht** wie die Laterne des Laternenkinds aussehen (Türkis, nie Gold).
- Umgebungsdetails für Story-Räume: Wandbild der Sieben mit einem herausgekratzten Gesicht (`mural_ruin`);
  erstarrte Jagdgesellschaft in Lindholm; verlassenes Lager mit **zwei** Schlafrollen (`camp_abandoned`).
- Nach `decision_wald_welken`: Herbst-Variante des Lichtprofils für Freie Expeditionen (Laub gold-braun, weniger
  Biolumineszenz, kein Flüstern in `ambient_fw`). Nach `decision_wald_bewahren`: unverändert.
- NG+: Der Hirsch (`fw_alter_hirsch`) greift erst an, wenn man ihn zuerst angreift.

---

## 2. Aschelande (`aschelande`, `al`) – Siegel der Glut

**Bild:** Graue Ebene bis zum Horizont, Reihen von Schwertgriffen in der Asche, darunter schwelende Glut.
Hohle Soldaten stehen in Formation und warten, verbrannt zu werden. Materialsprache: Obsidian, Schlacke, Ruß;
Emissiv Glutorange in Rissen, Klingen und Augen.

### 2.1 Themen (`RegionDef.themes`)

| id | Name | Charakter |
|---|---|---|
| `al_aschefeld` | Aschefeld der Zehntausend | offene Flächen, Schwertreihen als Sichtlinienbrecher, Glutnester |
| `al_lavastrom` | Lavaströme | Basaltufer, Lavaflüsse, einstürzende Brücken, Geysire |
| `al_glutwerke` | Glutwerke | Schmiedehallen, Ambosse, Öfen; enge Gänge, Feuerfelder |
| `al_kettenschmiede` | Kettenschmiede | riesige Gussformen, Kräne, Kettenglieder als Deckung (Finale Etappe 2) |
| `al_scheiterfeste` | Scheiterfeste | Kasernenhöfe, Scheiterhaufen, Mauern mit Hohlen Schützen (Etappe 3) |

### 2.2 Gefahren

| id | Name | Verhalten | Schaden / Status |
|---|---|---|---|
| `hz_lava` | Lava | feste Zonen; betreten = sofort Schaden, danach pro 0,5 s; trifft auch Gegner (außer feuerfeste) | `fire`, `burn` |
| `hz_geyser` | Glutgeysir | Zyklus 3,5 s: 1,2 s Ankündigung (`circle` r 2,2 m), Ausbruch mit Hochschleudern; trifft Gegner | `fire`, kurzer `stun` |
| `hz_collapsing_bridge` | Brechende Brücke | Segmente über Lava: reißen 1,5 s nach Betreten, stürzen ein, erkalten nach 8 s neu; trennt das Paar, wenn es nicht zusammen geht | Sturz = `hz_lava`-Treffer + Rücksetzen |
| `hz_fire_field` | Feuerfeld | brennende Aschefläche, breitet sich langsam von Glutnestern aus; Feuerangriffe entzünden, Frost/`wet` löscht (Synergie-Haken) | `fire` pro Sekunde, `burn` |
| `hz_ember_rain` | Glutregen | an Wetter `ember_rain` gebunden: kleine zufällige Einschläge (`circle` r 1 m, 1 s) | `fire` |

`RegionDef.mechanics`: „Lavazonen“, „Explodierende Geysire“, „Einstürzende Brücken“, „Feuerfelder“.
`enemyMods`: Feuerresistenz +40 %, Frostanfälligkeit +25 %.

### 2.3 Gegner

| id | Name | Kategorie | KI | Aussehen (Low-Poly) | Angriffe (Telegraph) | Schwäche / Resistenz | Etappe |
|---|---|---|---|---|---|---|---|
| `al_aschling` | Aschling | swarmer | chaser | kniehoher Klumpen aus Ascheschollen, zwei Glutpunkte als Augen | Kratzen `melee_arc` (cone, klein) · Sprung `leap` (circle r 1 m) | stirbt an `wet` schneller; resist Feuer | 1 |
| `al_glutsoldat` | Glutsoldat | melee | chaser | Hohler Legionär, verrußter Plattenrock, Klinge mit Glutschneide | Hieb `melee_arc` (cone) · Ausfall `charge` kurz (line) · (V) Doppelhieb | Frost; resist Feuer | 1 |
| `al_schlackenschild` | Schlackenschild | armored | guardian | breiter Hohler hinter mannshohem Schlackeschild, Rücken ungeschützt | Schildstoß `melee_arc` (cone) · Schildwall (deckt Verbündete, kein Telegraph) · Stampfer `slam` (circle) | von hinten; Frost bricht Schild (Rüstung −50 %) | 1 |
| `al_funkenschleuderer` | Funkenschleuderer | ranged | kiter | hagerer Hohler mit Schleuder, Glutkorb am Gürtel | Glutwurf `shot` (line) · Streuwurf `spread` (cone, 3 Geschosse, hinterlässt `hz_fire_field` klein) | Nahkampf; wenig LP | 1 |
| `al_aschenseherin` | Aschenseherin | caster | caster | Gestalt in Ascheschleier, schwebendes Rauchfass | Feuersäule `ground_aoe` (circle r 2,5 m, 1,3 s) · Aschewand `wave` (rect, blendet: `blind`) | Unterbrechung während des Wirkens; resist Feuer/Schatten | 2 |
| `al_glutrufer` | Glutrufer | summoner | summoner | Hohler Trommler mit Glutbecken auf dem Rücken | Ruf: weckt 3 Aschlinge aus `al_slag_heap`-Props oder Aschehaufen `summon` · Trommelschlag `ring` (stößt weg) | zuerst töten; ohne Haufen in der Nähe hilflos | 2 |
| `al_russklinge` | Rußklinge | assassin | assassin | geduckte Gestalt aus Rauch, zwei Obsidiandolche, nur die Klingen glimmen | Rauchschritt hinter das schwächere Ziel `teleport_strike` (circle am Zielort, 0,7 s) · Blutung `melee_arc` (`bleed`) | sichtbar in Feuerfeldern; Flächenschaden | 2 |
| `al_magmakoloss` | Magmakoloss | brute | charger | dreimal mannshoch, Obsidianpanzer über flüssigem Kern, Arme wie Ambosse | Sturmlauf `charge` (line 12 m, reißt Brücken ein) · Faustschlag `slam` (circle r 3 m) · Magmaspeien `breath` (cone, hinterlässt `hz_lava` 6 s) | Frost härtet den Kern (verlangsamt 30 %); Rücken nach Sturmlauf offen | 2 |
| `al_zundertraeger` | Zunderträger | bomber | bomber | Hohler Pionier mit Pulverfass auf den Schultern, Lunte brennt | Anlauf und Sprengung (circle r 3 m, 1,5 s; trifft auch Gegner; hinterlässt `hz_fire_field`) | früh töten: Fass explodiert am Ort; `freeze` löscht die Lunte | 1 |

### 2.4 Siegelwächter

**`al_mb_schlackenbestie` – Die Schlackenbestie** (Finale Etappe 1). Vierbeiniger Brocken aus Gussschlacke,
Kettenglieder ragen aus den Flanken, Glut in den Fugen. Arena: Schlackehalde mit vier Geysiren.
- **Phase 1 „Erstarrt“** (100–50 %): hoch gepanzert. Sturmlauf `charge` (line) · Schlackespucken `mortar` (3× circle,
  hinterlässt `hz_lava` 6 s) · Stampfen `ring`. **Mechanik:** in einen ausbrechenden Geysir gelockt, platzt der
  Panzer für 6 s (Rüstung 0, betäubt 2 s).
- **Phase 2 „Aufgebrochen“** (< 50 %): Panzer ab, +30 % Tempo. Zusätzlich Kettenpeitsche `melee_arc` (cone 160°) ·
  Glutspur `trail` beim Laufen · (V) Kettenwurf `pull` (line).

**`al_mb_aschepriester` – Aschepriester Vorn** (Finale Etappe 2). Hochgewachsener Hohler in Aschegewändern,
Weihrauchfass an langer Kette, brennendes Buch. Arena: Kapelle der Kettenschmiede zwischen zwei Gussformen.
- **Phase 1 „Litanei“** (100–50 %): Feuersäulen `ground_aoe` (circle unter jedem Spieler) · Fassschwung
  `melee_arc` (cone) · ruft Aschlinge aus vier Aschehaufen `summon` (Haufen zerstörbar).
- **Phase 2 „Letzte Ölung“** (< 50 %): zwei rotierende Feuerstrahlen `beam` (line, drehen sich) ·
  **Koop „Geteiltes Mal“**: brandmarkt einen Spieler (circle am Spieler, 4 s) – steht der Partner mit im Kreis,
  wird der Schaden halbiert und geteilt und das Mal erlischt; allein voller Schaden + `burn`.
  **Solo:** Mal erlischt beim Betreten eines Aschehaufens.

### 2.5 Hauptboss: `boss_malgrath` – Malgrath, der Flammenfürst

**Aussehen:** viermal mannshoch, Marschallsrüstung aus Obsidianplatten, Umhang aus hängender Asche, Zählstab in
der Linken, Glutgroßschwert in der Rechten; Glut im Visier. **Arena `arena_malgrath`:** runder Kasernenhof (r 20 m)
um den Großen Scheiterhaufen (Mitte, blockiert), vier Glutbecken, radiale Lavarinnen (zunächst geschlossen), auf
den Mauern Hohle Schützen (nur Kulisse/Angriffsquelle), zwei Löschketten-Winden gegenüber.

| Phase | ab LP | Name | Inhalt |
|---|---|---|---|
| I | 100 % | „Der Marschall“ | diszipliniertes Schwertspiel, er geht nie schneller als Schritt |
| II | 65 % | „Appell“ | er ruft Reihen von Glutsoldaten; Lavarinnen öffnen sich (Arena-Zustand `channels_open`); Salven von den Mauern |
| III | 30 % | „Der Scheiterhaufen“ | er entzündet sich selbst (+25 % Tempo), der Hof schrumpft durch Feuerfelder vom Rand; Scheiterhaufen bricht periodisch aus |

| Angriff | Muster | Telegraph | Phasen | Notiz |
|---|---|---|---|---|
| `hieb` Marschallshieb | `melee_arc` | cone 140° | I–III | Kombination aus zwei Hieben, zweiter verzögert |
| `sturmangriff` | `charge` | line 16 m | I–III | endet in Stampfer `ring` |
| `befehl_feuer` „Feuer!“ | `shot` ×Salve | 3–5 parallele `rect`-Bahnen | II–III | Mauerschützen; Lücken wandern |
| `glutwelle` | `ring` | ring, expandiert | I–III | überspringbar per Dash |
| `kettenwurf` | `pull` | line | II–III | zieht den Getroffenen vor ihn → sofort `hieb` |
| `appell` | `summon` | – | II | 4–6 `al_glutsoldat` in Formation; sie marschieren in Linie |
| `feuersaeulen` | `ground_aoe` | circle ×4 | I–III | je zwei unter jedem Spieler, versetzt |
| `brandmal` | Markierung + `trail` | circle am Spieler | II–III | Markierter zieht 5 s Feuerspur – vom Partner weglaufen |
| `scheiterhaufen` | Arena-Zauber 6 s | ganze Arena, sichere Kegel hinter den Glutbecken | III | **Koop-Mechanik** (siehe unten) |
| `letzter_befehl` | Wutanfall | – | III, nach 8 min (`enrageAfter`) | alle Rinnen offen, Daueremission |
| `die_zehntausend` (EF) | `wave` | 3 `rect`-Wellen quer | NG+ | Geisterlegion marschiert durch die Arena |

- **Koop-Pflichtmechanik „Löschketten“:** Während `scheiterhaufen` wirkt, müssen beide Winden (`lever`) innerhalb
  von 3 s gezogen werden; dann senkt sich die Glocke über den Scheiterhaufen, der Zauber bricht ab und Malgrath ist
  5 s verwundbar (+50 % Schaden). Misslingt es: schwerer Feuerschaden in der ganzen Arena außer hinter den Becken.
  **Solo:** Seelenecho hält eine Winde 20 s.
- **Phasenübergänge:** unverwundbar, `onEnter.announce` in seinem Ton („Antreten.“ / „Ich bin der Letzte in der Reihe.“).
- **Schwierigkeit:** ab Veteran schließt `befehl_feuer` an `kettenwurf` an; ab Albtraum zwei `brandmal` gleichzeitig;
  (V) Glutbecken können erlöschen (weniger sichere Kegel). **NG+:** `die_zehntausend`, Becken entzünden sich nicht
  von selbst neu, in Phase III marschieren die beschworenen Soldaten in den Scheiterhaufen und heilen ihn nicht –
  sie verstärken `scheiterhaufen` (Zauberzeit −1 s je Soldat).

### 2.6 Props (`PropDef.id` = visual)

| id | blockiert | hoch (`tall`) | zerstörbar | Notiz |
|---|---|---|---|---|
| `al_obsidian_spire` | ja | ja | – | |
| `al_basalt_column` | ja | ja | – | |
| `al_basalt_column_broken` | ja | – | – | |
| `al_ash_dune` | – | – | – | Dekor |
| `al_sword_hilt` | – | – | – | Dekor, mit Nummernmarke |
| `al_sword_row` | ja | – | – | Reihe, Sichtlinie frei |
| `al_anvil` | ja | – | – | |
| `al_forge_furnace` | ja | ja | – | emissiv, Lichtquelle |
| `al_chain_mold` | ja | ja | – | groß (r 4 m) |
| `al_chain_link` | ja | – | – | Deckung |
| `al_slag_heap` | ja | – | ja | Aschlinge können daraus geweckt werden |
| `al_ember_brazier` | ja | – | – | emissiv, Lichtquelle |
| `al_war_banner` | – | – | – | Dekor |
| `al_siege_wreck` | ja | ja | – | |
| `al_powder_keg` | ja | – | ja, explodiert | Feuer, r 3 m |
| `al_charred_tree` | ja | ja | – | |
| `al_pyre` | ja | – | – | emissiv |
| `al_cooling_trough` | ja | – | ja | hinterlässt Wasserfläche (`wet`, löscht `hz_fire_field`) |
| `al_tally_stone` | ja | – | – | Zählstein |
| `al_hollow_rank` | ja | – | – | Gruppe wartender Hohler, reglos |
| `al_lava_crust` | – | – | – | Dekor |

Generisch zusätzlich: `urn`, `crate`, `banner`, `bones`, `tent`.

### 2.7 Wetter, Licht, Material, Klang

- **Wetter:** `ash_fall` (Standard), `ember_rain` (löst `hz_ember_rain` aus), `heat_haze` (nur Optik), `smoke_wall`
  (Sichtweite kurz reduziert, zieht als Front durch).
- **Licht:** Finsternislicht entsättigt-ocker von oben; Rim Glutorange von unten; Nebel `#2a1a14`, bodennah dicht;
  Boden dunkelgrau, kontrastarm. Lichtinseln: Öfen, Becken, Lava.
- **Materialien:** `mat_al_obsidiansplitter` (Obsidiansplitter), `mat_al_gluterz` (Gluterz).
- **Klang:** Erkundung – ferne Marschtrommel, tiefe Blechbläser-Liegetöne, Ambossschläge als Puls, eine Männerstimme,
  die Zahlen ruft (nie verständlich). Kampf – Marsch-Ostinato, große Trommeln, Blechstöße. Boss – das Zählmotiv als
  Thema, in Phase III ohne Trommel, nur Stimme und Feuer. Ambiente – Knistern, Hämmern im Takt, Wind über Asche.

---

## 3. Das versunkene Königreich (`versunkenes_reich`, `vr`) – Siegel der Krone

**Bild:** Tiefenhall, die Seeresidenz, steht bis zu den Dächern im stillen Kronsee. Sonnenglas leuchtet unter
Wasser. Der Hof verneigt sich in der Strömung. Materialsprache: Grünspan-Bronze, Muschelkalk, Koralle;
Emissiv fahles Blau.

### 3.1 Themen

| id | Name | Charakter |
|---|---|---|
| `vr_kronschleusen` | Kronschleusen | Dämme, Schleusenräder, Maschinenstege; Strömungen, bewegte Plattformen |
| `vr_ertrunkene_gassen` | Ertrunkene Gassen | kniehoch geflutete Straßen, Brücken, Boote |
| `vr_hofgaerten` | Hofgärten | überwachsene Statuen, Korallenhecken, Teiche |
| `vr_kanalwerk` | Kanalwerk | Sonnenglas-Leitungen, Becken, elektrisiertes Wasser |
| `vr_thronhalle` | Thronhalle | Palastsäle, Säulengänge, der Hofstaat als Kulisse (Etappe 3) |

### 3.2 Gefahren

| id | Name | Verhalten | Schaden / Status |
|---|---|---|---|
| `hz_current` | Strömung | Bahnen, die alle Einheiten mit 3 m/s in Pfeilrichtung schieben; Richtung wechselt mit dem Schleusenzustand | kein Schaden; schiebt in andere Gefahren |
| `hz_flood` | Flutender Raum | Wasserstand wechselt in Zyklen (Ankündigung 3 s): bei Hochwasser Bewegung −30 %, `wet`; manche Wege nur bei Niedrigwasser | `wet` |
| `hz_moving_platform` | Bewegte Plattform | Flöße/Hubböden auf Schienen über Tiefwasser; Tiefwasser ist nicht begehbar | Sturz: Schaden + Rücksetzen an den Rand |
| `hz_electrified_water` | Elektrisiertes Wasser | Leitungen funken: Wasserflächen laden sich in angekündigten Pulsen auf (rect/ganze Becken, 1,5 s) | `lightning`, `shock`; gegen `wet` +50 % |
| `hz_deep_water` | Tiefwasser | Begrenzung; fliegende Gegner ignorieren sie | siehe Plattform |

`RegionDef.mechanics`: „Wasserströmungen“, „Geflutete Räume“, „Bewegliche Plattformen“, „Elektrisiertes Wasser“.
`enemyMods`: Frostresistenz +20 %, Blitzanfälligkeit +25 %.

### 3.3 Gegner

| id | Name | Kategorie | KI | Aussehen | Angriffe (Telegraph) | Schwäche / Resistenz | Etappe |
|---|---|---|---|---|---|---|---|
| `vr_schlickkriecher` | Schlickkriecher | swarmer | chaser | krabbenartiger Schlickklumpen mit Bronzescherben als Panzer | Biss `melee_arc` (cone klein) · Hüpfer `leap` (circle r 1 m) | Blitz; im Trockenen langsam | 1 |
| `vr_ertrunkener_gardist` | Ertrunkener Gardist | melee | chaser | Hohler Hellebardier, Grünspan-Harnisch, Algen am Helm | Schwung `melee_arc` (cone 120°) · Stoß `charge` kurz (line) | Blitz; resist Frost | 1 |
| `vr_muschelritter` | Muschelritter | armored | guardian | Ritter, von Muscheln überwachsen, Turmschild aus einer Riesenmuschel | Schildstoß (cone) · Ankerschlag `slam` (circle r 2,5 m) · Schild deckt frontal | von hinten; Blitz ignoriert 50 % Rüstung | 1 |
| `vr_harpunier` | Harpunier | ranged | kiter | schlanker Hohler mit Harpunenarmbrust, Seilrolle am Rücken | Harpune `pull` (line; zieht Getroffenen 4 m heran) · Netzwurf `mortar` (circle, `root` 1,5 s) | Nahkampf; Seil kann vom Partner durchtrennt werden (Treffer auf Seil) | 1 |
| `vr_gezeitenweberin` | Gezeitenweberin | caster | caster | schwebende Hofmagierin, Wasserkugel zwischen den Händen, Schleppe aus Tang | Wasserfontäne `ground_aoe` (circle ×2) · Woge `wave` (rect, schiebt, `wet`) | Unterbrechung; Frost friert ihre Kugel ein (3 s stumm) | 2 |
| `vr_glockenlaeuter` | Glockenläuter | summoner | summoner | gebeugter Hohler mit Handglocke aus Bronze, emissiver Klöppel | Läuten: ruft 2 Schlickkriecher oder 1 Gardist aus dem Wasser `summon` · Glockenschlag `ring` (`stun` 0,6 s) | zuerst töten; nur neben Wasser wirksam | 2 |
| `vr_aalschatten` | Aalschatten | assassin | burrower | armlanger Schatten im Wasser, taucht als aalartige Gestalt mit Bronzezähnen auf | Auftauchen hinter dem schwächeren Ziel `teleport_strike` (circle, 0,8 s) · Entladung `ring` beim Abtauchen (`shock`) | kann auf trockenem Boden nicht tauchen; angreifbar 2 s nach dem Biss | 2 |
| `vr_korallenkoloss` | Korallenkoloss | brute | charger | von Korallen überwucherte Bronzestatue, ein Arm fehlt, im Brustkorb leuchtet Sonnenglas | Faust `slam` (circle r 3 m) · Brockenwurf `mortar` (circle) · Sturmlauf `charge` (line) | Sonnenglas-Kern von vorn (krit. Zone); Blitz | 2 |
| `vr_laternenqualle` | Laternenqualle | support | support | schwebende Qualle mit Sonnenglas-Glocke, lange Nesselfäden | Heilstrahl auf Verbündeten (sichtbare Verbindung) · Stromstoß `ring` (elektrisiert umgebendes Wasser 3 s) | wenig LP; Fernkampf; stirbt sie über Wasser, entlädt sie sich einmal | 1 |

### 3.4 Siegelwächter

**`vr_mb_gezeitenwaechter` – Der Gezeitenwächter** (Finale Etappe 1). Stundenwerk-Schleusenmeister: Rumpf ein
Schleusenrad, vier Arme mit Ventilen, Kopf eine Bronzeglocke mit Sonnenglas-Auge. Arena: Schleusenkammer mit zwei
Ventilrädern und drei Wasserständen.
- **Phase 1 „Niedrigwasser“** (100–50 %): Armschlag `slam` (circle) · Dampfstrahl `beam` (line, schwenkt) ·
  öffnet Strömungsbahnen (`hz_current`) · Zahnradwurf `shot`.
- **Phase 2 „Fluten“** (< 50 %): flutet die Kammer (Hochwasser), Leitungen elektrisieren das Wasser in Pulsen.
  **Koop „Zwei Räder“:** beide Ventilräder (`lever`) innerhalb von 3 s drehen → Wasser läuft ab, Wächter 6 s
  überhitzt (verwundbar). **Solo:** Seelenecho.

**`vr_mb_ertrunkene_hofdame` – Dame Irmeline** (Finale Etappe 2). Hochgewachsene ertrunkene Hofdame, Schleier, der
im Wasser steht, Klingenfächer, schwebt eine Handbreit über dem Boden. Arena: Vorsaal mit Spiegelwasser.
- **Phase 1 „Etikette“** (100–50 %): Fächerwurf `spread` (cone, 5 Klingen, kehren zurück) · Knicks
  `teleport_strike` (circle) · ruft zwei Gardisten als Ehrenwache `summon` · Schleierpeitsche `melee_arc` (cone).
- **Phase 2 „Schlaflied“** (< 50 %): Stillezonen `ground_aoe` (circle, `silence`) · **Koop „Unter Wasser“:** sie
  ergreift einen Spieler und hält ihn unter (4 s, steigender Schaden) – der Partner befreit durch Treffer auf sie.
  **Solo:** Befreiung durch wiederholtes Ausweichen (3×), kostet 15 % LP.

### 3.5 Hauptboss: `boss_letzter_koenig` – Der letzte König

**Aussehen:** Oswin IV., dreimal mannshoch auf dem Thron, viermal, wenn er steht. Krone aus Grünspan-Bronze mit
Sonnenglas-Zacken (emissiv), durchnässter Hermelin, Zepter; das Gesicht müde, nicht monströs.
**Arena `arena_letzter_koenig`:** rechteckige Thronhalle (36 × 28 m), Wasser knöcheltief; Thronpodest an der
Stirnseite, daneben der kleine Stuhl in einer Luftblase (unverwundbares Prop, nie Ziel von Angriffen – er zielt
nie in dessen Richtung); vier Sonnenglas-Leitungen in den Ecken; zwei Schleusenräder an den Längsseiten; sechs
Plattformen, die bei Hochwasser als einzige trocken bleiben; der Hofstaat an den Wänden.

| Phase | ab LP | Name | Inhalt |
|---|---|---|---|
| I | 100 % | „Audienz“ | er bleibt sitzen, durch ein Thronsiegel geschützt; der Hof kämpft für ihn; Zepterstrahlen |
| II | 75 % | „Der König erhebt sich“ | er steht auf, kämpft mit Zepter und Kronenklingen; Wasser knietief |
| III | 45 % | „Flut“ | Hochwasser, nur Plattformen trocken; Leitungen elektrisieren das Wasser |
| IV | 15 % | „Der Vater“ | er legt die Krone ab; keine Beschwörungen mehr, erratische, weit ausholende Angriffe; er ruft nach Liora |

| Angriff | Muster | Telegraph | Phasen | Notiz |
|---|---|---|---|---|
| `zepterstrahl` | `beam` | line, schwenkt langsam | I–III | |
| `hofknicks` | `summon` | – | I–II | 3–5 `vr_ertrunkener_gardist` / `vr_harpunier` treten aus dem Hofstaat |
| `erlass` | Zonenverbot | 2–3 `rect`-Felder „verboten“ | I–IV | Felder schädigen 6 s; Emmerichs Stimme verkündet |
| `kronenklingen` | `spread` | ring aus 8 Bahnen | II–III | Sonnenglas-Zacken fliegen aus und kehren zurück |
| `flutwelle` | `wave` | rect, quer durch die Halle | II–IV | schiebt; `wet` |
| `strudel` | `pull` | circle r 5 m | II–IV | zieht zur Mitte, danach `slam` |
| `blitzleitung` | Arena-Zauber 5 s | alle Wasserflächen | III | **Koop-Mechanik** (siehe unten); Plattformen sicher |
| `gnadenstoss` | `teleport_strike` | circle am Ziel | II–IV | zielt auf den Spieler mit mehr LP |
| `schleusenbruch` | Arena-Zustand | – | Beginn III | Hochwasser |
| `ruf` „Liora!“ | `ring` ×3 | drei Ringe nacheinander | IV | Lücken wandern |
| `ewige_audienz` (EF) | `summon` + `erlass` | – | NG+ | der Hofstaat formt eine wandernde Gasse, außerhalb gilt „verboten“ |

- **Koop-Pflichtmechaniken:** (a) Phase I „Bittstellermarken“: zwei Platten (`plate`) vor dem Thron – stehen beide
  Spieler 3 s darauf, bricht das Thronsiegel (er wird angreifbar, 12 s; wiederholt sich bis 75 %).
  (b) Phase III „Schleusenräder“: beide Räder innerhalb von 3 s drehen, bevor `blitzleitung` endet → Wasser läuft
  10 s ab, der König ist geerdet (+40 % Schaden). **Solo:** Seelenecho für Platte bzw. Rad.
- **Schwierigkeit:** ab Veteran `erlass` mit drei Feldern; ab Albtraum fahren in III zwei Plattformen ab
  (`hz_moving_platform`); (V) `gnadenstoss` doppelt. **NG+:** `ewige_audienz`; in Phase IV greift er nicht mehr an,
  sobald beide Spieler neben dem kleinen Stuhl stehen – dann endet der Kampf nach 10 s (alternativer Abschluss,
  gleiches `deathCutscene`).

### 3.6 Props

| id | blockiert | hoch | zerstörbar | Notiz |
|---|---|---|---|---|
| `vr_bronze_statue` | ja | ja | – | |
| `vr_statue_coral` | ja | ja | – | |
| `vr_column_verdigris` | ja | ja | – | |
| `vr_column_broken` | ja | – | – | |
| `vr_sunglass_lamp` | ja | – | – | emissiv, Lichtquelle |
| `vr_sluice_wheel` | ja | – | – | Kulisse (interaktiv nur als `lever`) |
| `vr_pipe_conduit` | ja | – | – | emissiv; markiert elektrisierbare Becken |
| `vr_boat_wreck` | ja | – | – | |
| `vr_fountain_dry` | ja | – | – | |
| `vr_bell` | ja | ja | – | |
| `vr_kelp` | – | – | – | Dekor |
| `vr_coral_cluster` | ja | – | ja | |
| `vr_amphora` | ja | – | ja | Beute |
| `vr_treasure_coffer` | ja | – | ja | Beute |
| `vr_bench_court` | ja | – | – | |
| `vr_banner_elar` | – | – | – | Dekor |
| `vr_bridge_rail` | ja | – | – | |
| `vr_hollow_courtier` | ja | – | – | sich verneigender Hohler, reglos |
| `vr_chandelier_fallen` | ja | – | – | |
| `vr_sunglass_capacitor` | ja | – | ja, explodiert | Blitz r 3 m; elektrisiert angrenzendes Wasser 4 s |
| `vr_shell_heap` | – | – | – | Dekor |

### 3.7 Wetter, Licht, Material, Klang

- **Wetter:** `still_rain` (Tropfen, die fast in der Luft stehen), `mist_lake`, `drizzle`, `caustics` (Lichtspiel in
  trockengelegten Zonen).
- **Licht:** blassblau-grün, weich; Rim fahles Blau; Nebel `#0f2a33`; Sonnenglas als warme Inseln (fahlgold).
  Wasserflächen ruhig, damit Telegraphs lesbar bleiben (keine starken Reflexe).
- **Materialien:** `mat_vr_tiefenperle` (Tiefenperle), `mat_vr_korallenstahl` (Korallenstahl).
- **Klang:** Erkundung – gedämpfte Glocken, Glasharmonika, eine höfische Sarabande wie durch Wasser gehört.
  Kampf – die Sarabande beschleunigt, tiefe Streicher, Wassertrommeln. Boss – voller Hoftanz, der zum Trauermarsch
  wird; Phase IV nur noch Gambe solo. Ambiente – Tropfen, Glocken unter Wasser, fernes Gemurmel einer Menge.

---

## 4. Frostkrone (`frostkrone`, `fk`) – Siegel der Stille

**Bild:** Ein Gebirge, in dem der Schnee in der Luft stehen bleibt, wenn niemand hinsieht. Ein Trauerzug, mitten
im Schritt erstarrt. Eine Feste aus dunklem Stahl unter Eis, in der jemand summt. Materialsprache: Eisweiß,
dunkler Stahl, Reif; Emissiv Eisblau.

### 4.1 Themen

| id | Name | Charakter |
|---|---|---|
| `fk_nordpass` | Nordpass | Grat, Klippen, Windschneisen; glatte Flächen |
| `fk_gefrorener_zug` | Der Gefrorene Zug | Höhenweg mit erstarrten Gestalten als Hindernissen und Deckung |
| `fk_gletscherspalte` | Gletscherspalten | dünnes Eis, Eisbrücken, Abgründe |
| `fk_hochfirn` | Feste Hochfirn | Säle aus Stahl und Eis, Feuerschalen, enge Tore |
| `fk_stille_halle` | Die Stille Halle | Gruft, Eissäulen mit Gefrorenen (Etappe 3) |

### 4.2 Gefahren

| id | Name | Verhalten | Schaden / Status |
|---|---|---|---|
| `hz_ice_floor` | Glatteis | Flächen mit Trägheit: Beschleunigung/Bremsen −70 %, Dash trägt 40 % weiter | – |
| `hz_frost_aura` | Kälte | in offenen Räumen steigt ein Kältewert; Wärmequellen (`fk_brazier`, Rastfeuer) senken ihn; **Nähe zum Partner (≤ 5 m) halbiert den Anstieg**; bei vollem Wert `freeze` 1,5 s + Schaden, Wert halbiert | `frost`, `chill` → `freeze` |
| `hz_freeze_zone` | Gefrierfeld | Bodenflächen, die periodisch schockgefrieren (circle/rect, 1,5 s Ankündigung) | `freeze` 2 s, `frost` |
| `hz_collapsing_ice` | Brechendes Eis | dünne Eisplatten reißen unter Last (1,2 s) und stürzen in die Spalte; Eiszapfen fallen von der Decke (circle, 1 s) | Sturz: Schaden + Rücksetzen; Zapfen `physical` |
| `hz_blizzard_gust` | Sturmbö | an Wetter `blizzard` gebunden: schiebt 4 m in Windrichtung (line-Ankündigung über den ganzen Raum) | `chill` |

`RegionDef.mechanics`: „Rutschige Flächen“, „Frostschaden“, „Gefrierende Bereiche“, „Zusammenbrechendes Eis“.
`enemyMods`: Frostresistenz +50 %, Feueranfälligkeit +25 %.

### 4.3 Gegner

| id | Name | Kategorie | KI | Aussehen | Angriffe (Telegraph) | Schwäche / Resistenz | Etappe |
|---|---|---|---|---|---|---|---|
| `fk_frostling` | Frostling | swarmer | chaser | handgroße Eissplitter, die sich zu einem krabbelnden Kobold fügen | Kratzen `melee_arc` (cone klein) · zerspringt beim Tod (circle r 1 m, hinterlässt `hz_ice_floor` klein) | Feuer; ein Treffer | 1 |
| `fk_reifklinge` | Reifklinge | melee | chaser | Hohler der Eisgarde, dunkler Stahlharnisch, bereiftes Schwert | Hieb `melee_arc` (cone, `chill`) · Ausfall `charge` kurz (line) | Feuer; rutscht selbst auf Glatteis | 1 |
| `fk_gletscherschild` | Gletscherschild | armored | guardian | trägt eine mannshohe Gletscherscholle als Schild, dahinter schmal | Schildramme `charge` kurz (line) · Aufstampfen `slam` (circle, Zapfen fallen) · deckt frontal | Feuer schmilzt den Schild (nach 3 Feuertreffern fort); von hinten | 1 |
| `fk_zapfenschuetze` | Zapfenschütze | ranged | kiter | Hohler mit schwerer Armbrust, Köcher voll Eiszapfen | Zapfenschuss `shot` (line, `chill`) · Salve `spread` (cone, 3) | Nahkampf; Geschosse zerbrechen an hohen Props | 1 |
| `fk_schneeweberin` | Schneeweberin | caster | caster | verschleierte Gestalt, Hände weben Schneefäden, schwebt | Schneewirbel `ground_aoe` (circle r 3 m, `slow`) · Eiswand (rect, 6 s, blockiert – trennt das Paar; mit Feuer oder 3 Treffern zerstörbar) | Unterbrechung; Feuer | 2 |
| `fk_klagefrau` | Klagefrau | summoner | summoner | Trauernde aus dem Zug, schwarzer Schleier unter Reif, Laterne ohne Licht | Klage: taut bis zu 2 `fk_frozen_figure` in 8 m auf → `fk_reifklinge` `summon` · Wehschrei `breath` (cone, `fear` 1 s) | ohne Gefrorene in der Nähe wirkungslos; zuerst töten | 2 |
| `fk_firnschleicher` | Firnschleicher | assassin | assassin | weißfelliger, sechsbeiniger Schleicher, im Schnee fast unsichtbar; nur die Augen eisblau | Sprung aus der Tarnung auf das stärker unterkühlte Ziel `leap` (circle, 0,7 s, `bleed`) · Rückzug in Tarnung | wird durch Feuer/Wärmequellen sichtbar; Flächenschaden | 2 |
| `fk_gletscherhauer` | Gletscherhauer | brute | charger | mammutgroßes Tier aus Eis mit Stahlplatten, zwei gebogene Hauer | Sturmlauf `charge` (line 14 m, bricht dünnes Eis) · Hauerschwung `melee_arc` (cone 180°) · Stampfer `ring` (Zapfenregen) | rutscht nach dem Sturmlauf 2 s wehrlos; Feuer | 2 |
| `fk_kaeltelicht` | Kältelicht | support | support | schwebender Kristall in einem Stahlkäfig, wie eine Laterne ohne Träger | Eispanzer für Verbündete (`barrier`) · **löscht Feuerschalen** in 6 m · Kältepuls `ring` (`chill`) | wenig LP; flieht; Priorität | 2 |

### 4.4 Siegelwächter

**`fk_mb_frostwyrm` – Der Frostwyrm** (Finale Etappe 1). Schlangenleib aus Eisschollen-Segmenten, kein Flügel,
Geweih aus Zapfen, im Rachen eisblaues Licht. Arena: Gratplateau vor dem Tor von Hochfirn, zwei Feuerschalen.
- **Phase 1 „Am Grat“** (100–50 %): Frostatem `breath` (cone, hinterlässt `hz_ice_floor`) · Schwanzschlag
  `melee_arc` (cone 200°) · taucht durch den Schnee `burrower`-Auftauchen (circle r 3 m).
- **Phase 2 „Sturm“** (< 50 %): kreist am Arenarand (nicht angreifbar), Schneesturm; Atembahnen quer durch die
  Arena (3 `rect`). **Koop „Zwei Feuerschalen“:** beide Schalen gleichzeitig (3 s Fenster) entzünden → der Wyrm
  stürzt geblendet in die Mitte (8 s verwundbar). **Solo:** Seelenecho entzündet die zweite.

**`fk_mb_eisgardist` – Hauptmann Tjark** (Finale Etappe 2). Hüne in dunklem Stahl, Hellebarde aus Eis, Schild mit
dem Wappen von Hochfirn; Visier zugefroren. Arena: Galerie der Gefrorenen.
- **Phase 1 „Wache“** (100–40 %): Hellebardenfolge `melee_arc` ×3 (cone, cone, line) · Schildsturm `charge`
  (line) · „Ruhe!“ `ring` (`silence` 2 s).
- **Phase 2 „Eisgefängnis“** (< 40 %): **Koop:** friert einen Spieler in einen Block (6 s, danach schwerer
  Schaden) – der Partner zerschlägt den Block (Schaden auf den Block). **Solo:** Block bricht durch dreimaliges
  Ausweichen-Drücken, kostet 20 % LP. Zusätzlich taut er zwei Gefrorene als Wachen auf (`summon`).

### 4.5 Hauptboss: `boss_ylvara` – Ylvara, die Eiskönigin

**Aussehen:** dreieinhalbmal mannshoch, schmal; Krone aus Eiszacken über einem Schleier aus Reif, Kleid aus
übereinanderliegenden Eisschollen, dunkler Stahlharnisch darunter. Sie schwebt. Hände ohne Waffe.
**Arena `arena_ylvara`:** runde Gruft (r 18 m), Boden zur Hälfte `hz_ice_floor`; in der Mitte der Eissarg
(blockiert; sie stellt sich schützend davor – nie Ziel von Spielerangriffen, absorbiert nichts); acht Eissäulen
mit Gefrorenen (zerstörbar, Deckung gegen Blick und Lanzen); vier Feuerschalen am Rand; der Boden besteht aus drei
konzentrischen Ringen, die einzeln brechen können.

| Phase | ab LP | Name | Inhalt |
|---|---|---|---|
| I | 100 % | „Die Königin“ | genaue, sparsame Angriffe; Eiswände ordnen die Arena |
| II | 60 % | „Wiegenlied“ | sie summt: der Kältewert steigt arenaweit; die Gefrorenen erwachen; Feuerschalen sind lebenswichtig |
| III | 25 % | „Die Mutter“ | sie stellt sich vor den Sarg; Eissturm; die äußeren Bodenringe brechen; ihre Präzision zerfällt |

| Angriff | Muster | Telegraph | Phasen | Notiz |
|---|---|---|---|---|
| `eislanze` | `shot` | line | I–III | durchschlägt; bricht an Säulen |
| `splitterfaecher` | `spread` | cone, 7 Splitter | I–III | |
| `frostring` | `ring` | ring, zwei gegenläufig | I–III | |
| `gefrierblick` | `beam` | line, folgt langsam | I–II | 2 s im Strahl = `freeze`; Sichtlinie hinter Säulen brechen |
| `eiswand` | Zonenwand | rect quer durch die Arena | I–III | trennt die Spieler 8 s; mit Feuer oder Fokus zerstörbar |
| `zapfenregen` | `mortar` | circle ×6 | I–III | hinterlässt `hz_ice_floor` |
| `wiegenlied` | Arena-Zauber (kanalisiert) | – | II | **Koop-Mechanik** (siehe unten) |
| `stille` | `ground_aoe` | circle r 5 m | II–III | `silence` 4 s, innerhalb kein Kälteanstieg (Zwickmühle) |
| `erstarrte_garde` | `summon` | – | II | weckt 2–3 Gefrorene aus den Säulen (`fk_reifklinge`) |
| `eisgefaengnis` | Einzelziel | circle am Spieler, 1 s | II–III | wie Tjark: Partner befreit; solo Ausbruch gegen LP |
| `gletschersturz` | Arena-Zustand | Ring-Ankündigung 3 s | III | äußerer, dann mittlerer Bodenring bricht |
| `letzter_winter` (EF) | `wave` + `freeze` | 4 `rect` nacheinander | NG+ | Eiswände wandern durch die Arena |

- **Koop-Pflichtmechanik „Zwei Feuerschalen“:** `wiegenlied` löscht alle Schalen und lässt den Kältewert rasch
  steigen. Zwei gegenüberliegende Schalen müssen innerhalb von 3 s neu entzündet werden (Interaktion 1,5 s, durch
  Schaden unterbrochen) – dann bricht das Lied ab und sie ist 6 s benommen. Bleiben die Spieler dabei getrennt,
  steigt die Kälte doppelt so schnell wie zu zweit: Wege planen. **Solo:** Seelenecho entzündet die zweite Schale.
- **Erzählregel:** Kein Spielerangriff beschädigt den Sarg. Zerstörte Säulen lassen die Gefrorenen unversehrt
  zurück (sie stehen dann frei).
- **Schwierigkeit:** ab Veteran `eiswand` + `gefrierblick` kombiniert; ab Albtraum nur noch drei Schalen;
  (V) `eisgefaengnis` auf beide Spieler nacheinander. **NG+:** `letzter_winter`; `wiegenlied` wird mit Text
  gesungen (`lore_fk_03`), und die Schalen müssen in der Reihenfolge der Strophen entzündet werden (zwei Zeichen
  an den Schalen).

### 4.6 Props

| id | blockiert | hoch | zerstörbar | Notiz |
|---|---|---|---|---|
| `fk_ice_pillar` | ja | ja | – | |
| `fk_ice_pillar_cracked` | ja | ja | ja | |
| `fk_frozen_figure` | ja | – | – | Gefrorener; kann von `fk_klagefrau`/Bossen aufgetaut werden; für Spieler nicht zerstörbar |
| `fk_snow_drift` | – | – | – | Dekor; verbirgt Firnschleicher |
| `fk_rock_frost` | ja | – | – | |
| `fk_pine_frozen` | ja | ja | – | |
| `fk_brazier` | ja | – | – | Wärmequelle (senkt Kälte, r 5 m); entzünd-/löschbar; emissiv warm |
| `fk_steel_gate` | ja | ja | – | |
| `fk_banner_hochfirn` | – | – | – | Dekor |
| `fk_icicle_cluster` | – | – | ja | Decke; fällt bei Treffer (circle r 1,5 m, trifft auch Gegner) |
| `fk_bier_empty` | ja | – | – | leere Bahre |
| `fk_lantern_procession` | ja | – | – | Laterne des Trauerzugs; entzündbar (`ev_fk_gefrorener_zug`) |
| `fk_statue_king` | ja | ja | – | Ahnenstatue |
| `fk_sarcophagus` | ja | – | – | |
| `fk_ice_wall` | ja | ja | ja | Feuer doppelt wirksam |
| `fk_weapon_rack_frozen` | ja | – | ja | Beute |
| `fk_wyrm_bones` | ja | – | – | |
| `fk_frost_crystal` | ja | – | ja | zerspringt: Kältestoß (circle r 2,5 m, `chill`) |
| `fk_sled_wreck` | ja | – | ja | Beute |
| `fk_ice_bridge` | – | – | – | begehbar; Variante von `hz_collapsing_ice` |

### 4.7 Wetter, Licht, Material, Klang

- **Wetter:** `snow_still` (Standard: Flocken hängen, fallen nur nahe den Spielern), `blizzard` (löst
  `hz_blizzard_gust` aus, Kälte +50 %), `clear_cold` (weite Sicht, Kälte +25 %), `diamond_dust` (nur Optik).
- **Licht:** hellstes Gebiet – trotzdem kalt: weißes Finsternislicht, eisblaues Rim, Schatten blauviolett; Nebel
  `#c8e6f0`, in der Ferne dicht. Warme Inseln nur an Feuerschalen (bewusst als Zuflucht lesbar). Boden hell,
  kontrastarm; Telegraphs deshalb mit dunkler Außenkante.
- **Materialien:** `mat_fk_ewigeis` (Ewigeis), `mat_fk_wyrmschuppe` (Frostwyrmschuppe).
- **Klang:** Erkundung – das Wiegenlied als Spieluhr/Celesta-Motiv, eine summende Frauenstimme, lange
  Streicherflächen, Stille als Instrument. Kampf – sprödes Schlagwerk (Eisknacken), Streicher col legno.
  Boss – das Lied in Phase II gesungen, in Phase III bricht die Stimme. Ambiente – Wind, arbeitendes Eis, das Summen.

---

## 5. Die vergessene Wüste (`vergessene_wueste`, `vw`) – Siegel des Vergessens

**Bild:** Ein Land, dessen Wegweiser glattgeschliffen sind. Unter dem Sand die Gelehrtenstadt Sahrem und das
Stundenarchiv, in dem Uhrwerk-Diener leere Regale abstauben. Materialsprache: Sandstein, Gold, Uhrwerk-Messing,
verblichenes Leinen; Emissiv Türkis. **Kein Pharaonen-Vokabular** (keine Pyramiden, Schakalköpfe, Mumienbinden als
Kostüm): Das hier war eine Bibliotheksstadt.

### 5.1 Themen

| id | Name | Charakter |
|---|---|---|
| `vw_duenenmeer` | Dünenmeer | offene Dünen, blanke Wegweiser, Treibsand, Stürme |
| `vw_begrabene_stadt` | Begrabene Stadt | Dächer und Turmspitzen ragen aus dem Sand, Gassen als Gräben |
| `vw_grabkammern` | Archivgrüfte | versiegelte Magazine, Fallen, Druckplatten |
| `vw_stundenarchiv` | Stundenarchiv | Lesesäle, Regale auf Schienen (wandernde Räume), Uhrwerk |
| `vw_glaswueste` | Glaswüste | zu Glas geschmolzener Sand, scharfe Kanten, Spiegelungen |

### 5.2 Gefahren

| id | Name | Verhalten | Schaden / Status |
|---|---|---|---|
| `hz_quicksand` | Treibsand | Zonen: Bewegung −60 %, Sinkwert füllt sich in 3 s → festgesetzt + Schaden; Dash oder **Zug des Partners** (Interaktion, 0,8 s) befreit; leichte Gegner ignorieren ihn | `root`, `physical` |
| `hz_sandstorm` | Sandsturm | an Wetter `sandstorm` gebunden, kommt in Wellen (Ankündigung 4 s): Sichtradius schrumpft, außerhalb des Windschattens hoher Props Schaden pro Sekunde | `sanded`, `physical` |
| `hz_hidden_trap` | Verborgene Falle | unsichtbare Druckplatten (schwacher türkiser Schimmer): Pfeilsalve (line), Pendelklinge (cone), Fallboden (rect); ein Entschärfhebel pro Raum, den ein Spieler halten kann | `physical`, `bleed` / Sturz |
| `hz_shifting_room` | Wandernder Raum | Regale/Wände auf Schienen verschieben sich alle 20 s (Ankündigung: Sandrieseln, Ticken, 3 s); ändert Wege und Sichtlinien, quetscht nicht (schiebt) | – |
| `hz_glass_shards` | Scherbenfeld | Boden der Glaswüste: Dash hindurch verursacht Blutung; Gegner mit Panzer ignorieren es | `bleed` |

`RegionDef.mechanics`: „Treibsand“, „Sandstürme“, „Versteckte Fallen“, „Wandernde Räume“.
`enemyMods`: Feuerresistenz +20 %, Naturanfälligkeit +20 %.

### 5.3 Gegner

| id | Name | Kategorie | KI | Aussehen | Angriffe (Telegraph) | Schwäche / Resistenz | Etappe |
|---|---|---|---|---|---|---|---|
| `vw_buchkaefer` | Buchkäfer | swarmer | chaser | faustgroßer Skarabäus, Flügeldecken wie Buchdeckel, türkise Naht | Biss `melee_arc` (cone klein) · Anflug `leap` (circle r 1 m) | Feuer (Papier); Flächenschaden | 1 |
| `vw_sandlaeufer` | Sandläufer | melee | leaper | Hohler Karawanenwächter in verblichenen Tüchern, zwei Sicheln | Sprung `leap` (circle r 2 m) · Sichelwirbel `melee_arc` (cone 240°) | Verlangsamung; landet im Treibsand fest | 1 |
| `vw_stundenwaechter` | Stundenwächter | armored | guardian | Uhrwerk-Automat, goldene Gesichtsplatte, rotierende Schildplatten, türkiser Kern | Hammerschlag `slam` (circle r 2,5 m) · Plattenrotation (frontal unverwundbar in Fenstern) · **läuft nach drei Angriffen ab**: 2 s Aufziehen, verwundbar | Blitz; im Aufziehen krit. anfällig | 1 |
| `vw_glasschuetze` | Glasschütze | ranged | kiter | Hohler mit Sonnenglas-Linse am Stab | Brennstrahl `beam` (line, 1 s Verzögerung) · Scherbenfächer `spread` (cone, `bleed`) | Nahkampf; Strahl bricht an hohen Props | 1 |
| `vw_sandschreiber` | Sandschreiber | caster | caster | gebeugter Schreiber, Griffel so lang wie ein Speer, schreibt Glyphen in den Sand | Glyphe `ground_aoe` (circle r 2,5 m; `silence` oder `curse`) · **Streichung**: entfernt einem Spieler für 8 s einen Segen (sichtbar durchgestrichen) | Unterbrechung; Glyphen lassen sich durch Darüberlaufen des Partners verwischen (halbe Wirkzeit) | 2 |
| `vw_urnenhueterin` | Urnenhüterin | summoner | summoner | Hohle Archivarin, vier Schriftrollen-Urnen an einer Trage | Urnenwurf `mortar` (circle; daraus 3 Buchkäfer) · stellt Brut-Urne auf (zerstörbar, alle 6 s 2 Käfer) | Urnen zuerst; flieht langsam | 2 |
| `vw_truggestalt` | Truggestalt | assassin | assassin | flirrende Luftspiegelung in Menschenform, goldene Maske | erzeugt 2 Trugbilder · die echte schlägt von hinten `teleport_strike` (circle, 0,7 s) | Trugbilder vergehen bei jedem Treffer; im Sandsturm wirft nur die echte keinen Schatten | 2 |
| `vw_duenenbrecher` | Dünenbrecher | brute | burrower | gepanzertes Sandtier, Kopf wie ein Pflug, Rückenplatten aus Sandstein | Auftauchen `ground_aoe` (circle r 3,5 m, hinterlässt `hz_quicksand` 8 s) · Schwanzfeger `melee_arc` (cone 180°) · Sandwoge `wave` (rect) | 2,5 s nach dem Auftauchen Bauch offen; Frost verfestigt den Sand (kein Abtauchen 4 s) | 2 |
| `vw_namenloser` | Namenloser | support | support | gesichtslose Gestalt in glattem Leinen, trägt ein leeres Buch | „Vergessen“: macht einen Verbündeten 3 s unangreifbar/unsichtbar · reinigt Schwächungen · flieht | wenig LP; `mark` verhindert das Vergessen | 2 |

### 5.4 Siegelwächter

**`vw_mb_grabwaechter` – Der Grabwächter** (Finale Etappe 1). Vier Meter hoher Stundenwerk-Wächter der
Archivgruft: Gesicht eine glatte Kontobuch-Platte, Hellebarde mit Schlüsselbart, im Brustkorb ein sichtbares
Federwerk. Arena: Gruftvorhalle mit vier Fallenbahnen und zwei Schlüsselplatten.
- **Phase 1 „Namensprüfung“** (100–50 %): Hellebardenschwung `melee_arc` (cone 160°) · Stoß (line) · löst
  Fallenbahnen aus (`hz_hidden_trap`, hier sichtbar angekündigt) · Glyphenplatten (`silence`).
- **Phase 2 „Abgelaufen“** (< 50 %): zieht sich schneller auf; Stundenglas-Felder (circle, Zeit −50 % für
  Spieler); Wände wandern. **Koop „Zwei Schlüssel“:** beide Schlüsselplatten (`plate`) gleichzeitig 2 s belasten
  → Federwerk blockiert (8 s verwundbar). **Solo:** Seelenecho.

**`vw_mb_skarabaeenmutter` – Die Skarabäenmutter** (Finale Etappe 2). Wagengroßer Skarabäus, im Panzer stecken
Buchrücken, unter den Flügeldecken leuchtet türkise Schrift. Arena: eingestürzter Lesesaal, sechs Eisäcke.
- **Phase 1 „Brut“** (100–50 %): Sturmlauf `charge` (line) · Seitensturm `breath` (cone, Papierschnitt `bleed`) ·
  Eisäcke schlüpfen (zerstörbar) → Buchkäfer.
- **Phase 2 „Gelesenes“** (< 50 %): gräbt sich ein, taucht auf (circle) · wirkt Glyphen aus gefressenen Büchern
  (zufälliges Element, 3 circle) · **Koop „Beschrieben“:** markiert einen Spieler mit Schrift – Käfer schwärmen
  auf ihn (steigender Schaden); der Partner brennt/schlägt den Schwarm ab (Treffer auf den markierten Bereich
  schaden dem Partner nicht). **Solo:** drei Dashes durch eine Fackelbahn am Arenarand.

### 5.5 Hauptboss: `boss_sandverschlinger` – Der Sandverschlinger

**Aussehen:** Phase I ein wurmartiger Koloss aus Sandsteinplatten, Maul ein Strudel; ab Phase II richtet er sich
auf und der Sand fällt ab: ein Torso aus Schriftrollenhülsen, Goldtafeln und Regalbrettern, zwei lange Arme,
ein Rest von Gesicht hinter einer zersprungenen Lesebrille aus Sonnenglas (emissiv Türkis).
**Arena `arena_sandverschlinger`:** Rotunde des Archivs (r 20 m): Sandboden über einer Glaskuppel; sechs hohe
Regale als Windschatten (zerstörbar durch ihn); vier Stundenglas-Säulen; sechs Silbenplatten im Kreis
(ME · REK · THO · LEN + zwei falsche); der Boden dreht sich in Segmenten (`hz_shifting_room`).

| Phase | ab LP | Name | Inhalt |
|---|---|---|---|
| I | 100 % | „Der Hunger“ | er ist unter dem Sand; taucht auf, saugt, wälzt |
| II | 65 % | „Das Archiv“ | er richtet sich auf, wirkt Glyphen, „vergisst“ den Spielern Fähigkeiten |
| III | 30 % | „Der Name“ | Sandsturm; die Arena wird zum Strudel um sein Maul; Erinnerungsinseln als sichere Flächen |

| Angriff | Muster | Telegraph | Phasen | Notiz |
|---|---|---|---|---|
| `auftauchen` | `ground_aoe` | circle r 4 m | I, III | hinterlässt `hz_quicksand` |
| `schlund` | `pull` + `breath` | cone 60°, 12 m | I–III | zieht; im Maul: `verschlingen` |
| `duenenwalze` | `charge` | line 20 m, breit | I | reißt Regale um |
| `sandwoge` | `wave` | rect, 2 gegenläufig | I–III | |
| `glasregen` | `mortar` | circle ×8 | II–III | hinterlässt `hz_glass_shards` |
| `vergessen` | Fluch | circle am Spieler, 1,5 s | II–III | sperrt 8 s eine zufällige Fähigkeit (`silence` auf einen Slot); beim Partner sichtbar als fehlendes Symbol |
| `stundenglas` | Zonen | 2 circle r 5 m | II–III | Zeit −50 % für Spieler darin, Geschosse ebenso |
| `treibsandfeld` | `ground_aoe` | 3 circle | I–III | |
| `sturm` | Arena-Zauber | Wellen, Windrichtung als Pfeil | III | Windschatten hinter Regalen/Säulen |
| `verschlingen` | Greifen | – (Folge von `schlund`) | I–III | **Koop:** der Verschluckte ist 6 s im Leib (Minikampf gegen „Gelesenes“); der Partner trifft die leuchtende Kehle → Ausspeien. **Solo:** im Leib genug Schaden anrichten |
| `alles_vergessen` (EF) | Fluch | ganze Arena, 3 s | NG+ | sperrt beiden Spielern 5 s die Seelenakte |

- **Koop-Pflichtmechanik „Der Name“:** In Phase II und III leuchten nach jedem `sturm` bzw. alle 40 s die
  Silbenplatten auf. Stehen beide Spieler gleichzeitig auf einem zusammengehörigen Paar (ME + REK, danach
  THO + LEN), zögert er: 6 s benommen, +50 % Schaden; falsche Platten lösen `vergessen` aus. Welche Platten
  richtig sind, ergibt sich aus den Silben – die Spieler kennen den Namen aus `sb_vw_5`. **Solo:** Seelenecho auf
  der ersten Platte, selbst auf die zweite.
- **Schwierigkeit:** ab Veteran wandern die Silbenplatten mit dem Boden; ab Albtraum `vergessen` auf beide;
  (V) nur vier Regale. **NG+:** `alles_vergessen`; die Silben sind verwischt und nur während `stundenglas`-Feldern lesbar.

### 5.6 Props

| id | blockiert | hoch | zerstörbar | Notiz |
|---|---|---|---|---|
| `vw_sandstone_pillar` | ja | ja | – | Windschatten |
| `vw_sandstone_pillar_broken` | ja | – | – | |
| `vw_obelisk_blank` | ja | ja | – | glattgeschliffen |
| `vw_signpost_blank` | ja | – | – | |
| `vw_dune_ridge` | – | – | – | Dekor |
| `vw_roof_buried` | ja | – | – | |
| `vw_tower_top` | ja | ja | – | |
| `vw_bookshelf` | ja | ja | ja | Windschatten; Beute (Schriftreste) |
| `vw_bookshelf_rail` | ja | ja | – | fährt (`hz_shifting_room`) |
| `vw_scroll_heap` | ja | – | ja | Beute |
| `vw_urn_scroll` | ja | – | ja | 30 %: 2 Buchkäfer |
| `vw_hourglass_large` | ja | ja | – | emissiv Türkis |
| `vw_clockwork_servant` | ja | – | – | stillstehender Diener |
| `vw_gear_pile` | ja | – | – | |
| `vw_glass_spire` | ja | ja | ja | zerspringt: `hz_glass_shards` r 2 m |
| `vw_sunglass_lens` | ja | – | ja | emissiv; bündelt Glasschützen-Strahlen (Umlenkung) |
| `vw_statue_scribe` | ja | ja | – | Gesicht glatt |
| `vw_blank_gravestone` | ja | – | – | |
| `vw_awning_tattered` | – | – | – | Dekor |
| `vw_rib_arch` | ja | – | – | Skelett eines Dünenbrechers |
| `vw_gold_tablet` | – | – | – | Dekor, emissiv schwach |
| `vw_lectern` | ja | – | – | |

### 5.7 Wetter, Licht, Material, Klang

- **Wetter:** `still_noon` (Standard: nichts bewegt sich), `heat_shimmer` (Optik; Truggestalten schwerer zu sehen),
  `sandstorm` (löst `hz_sandstorm` aus), `dust_devils` (kleine wandernde Wirbel, schieben).
- **Licht:** ausgebleichtes Ocker; das Finsternislicht macht die Wüste dämmrig statt grell; Rim Türkis; Nebel
  `#c9a56a` als Sanddunst. In Innenräumen dunkel mit türkisen Uhrwerk-Lichtern.
- **Materialien:** `mat_vw_sonnenglas` (Sonnenglas), `mat_vw_skarabaeenpanzer` (Skarabäenpanzer).
- **Klang:** kein Orient-Klischee (keine Duduk-/Oud-Folklore). Erkundung – gestrichenes Glas, tickendes
  Uhrwerk-Schlagwerk, ein Thema, das bei jeder Wiederholung einen Ton **verliert**. Kampf – Rahmentrommeln und
  beschleunigendes Ticken. Boss – das Thema ist erst vollständig, wenn der Name fällt (Musikzustand an die
  Koop-Mechanik koppeln). Ambiente – rieselnder Sand, Ticken, Seitenrascheln, kein Wind bei `still_noon`.

---

## 6. Der Abgrund (`abgrund`, `ab`) – Siegel des Wortes

**Bild:** Der Boden endet. Darunter hängen Ruinen im Nichts; sechs Ketten, dick wie Türme, führen straff in die
Tiefe, eine siebte hängt gerissen. Von unten kommt fahlgoldenes Licht – und Gesang. Materialsprache: schwarzer
Kristall, geborstener Palaststein, Kettenstahl; Emissiv Magenta-Violett. Hier gelten die Regeln der Welt nur noch halb.

### 6.1 Themen

| id | Name | Charakter |
|---|---|---|
| `ab_rand` | Der Rand | letzte feste Terrassen, Abbruchkanten, erste Verzerrungen |
| `ab_schwebende_ruinen` | Schwebende Ruinen | Inseln aus Palasttrümmern, Kettenbrücken, Teleportfelder |
| `ab_kettengrube` | Kettengrube | begehbare Kettenglieder, Ankerringe, Schwerewechsel |
| `ab_spiegelhalle` | Spiegelhalle | Kristallspiegel, Echozonen, wechselnde Böden |
| `ab_kanzel` | Die Kanzel | hängende Plattform über der Schwelle (Etappe 3) |

### 6.2 Gefahren

| id | Name | Verhalten | Schaden / Status |
|---|---|---|---|
| `hz_distortion` | Raumverzerrung | Blasen (r 3–5 m, Linseneffekt): darin läuft alles – Einheiten, Geschosse, Abklingzeiten – 50 % langsamer oder 30 % schneller (Farbe der Kante zeigt, welches) | – |
| `hz_gravity_shift` | Schwerewechsel | alle 18–25 s: Pfeil am Boden (3 s), dann zieht es 6 s alle Einheiten mit 2,5 m/s in diese Richtung; an Kanten gefährlich | Sturz über `hz_void_edge` |
| `hz_teleport_field` | Teleportfeld | gepaarte Rissfelder: Betreten versetzt zum Partnerfeld (1,5 s Sperre); Gegner nutzen sie auch; Paare sind durch gleiche Glyphe markiert | – |
| `hz_shifting_arena` | Wechselnder Boden | Bodensegmente verblassen (Magenta-Kontur, 2 s) und kehren nach 6–10 s zurück | Sturz: Schaden + Rücksetzen |
| `hz_void_edge` | Leerenkante | Begrenzung ohne Wand; Rückstoß kann hinausbefördern (auch Gegner!) | 15 % LP + Rücksetzen |
| `hz_echo_zone` | Echozone | jeder Angriff, der darin ausgelöst wird (Spieler wie Gegner), wiederholt sich 1,5 s später als Echo mit 50 % Schaden | wie der Angriff |

`RegionDef.mechanics`: „Raumverzerrungen“, „Wechselnde Schwerkraft“, „Teleportationsbereiche“, „Wechselnde Arenen“.
`enemyMods`: Schattenresistenz +30 %, Arkanresistenz +20 %, Heilig-Anfälligkeit +25 %.

### 6.3 Gegner

| id | Name | Kategorie | KI | Aussehen | Angriffe (Telegraph) | Schwäche / Resistenz | Etappe |
|---|---|---|---|---|---|---|---|
| `ab_splitterling` | Splitterling | swarmer | chaser | krabbelnde Scherbe aus schwarzem Kristall, Magenta-Kern | Stich `melee_arc` (cone klein) · teilt sich beim Tod einmal in zwei kleinere | Flächenschaden; Heilig | 1 |
| `ab_leerenklinge` | Leerenklinge | melee | chaser | Ritter-Silhouette ohne Inneres, Rüstungskanten aus Kristall, Klinge aus Nichts | Blinzelschritt 3 m + Hieb `melee_arc` (cone, `voidtouched`) · Doppelhieb | Verlangsamung; Heilig | 1 |
| `ab_kristallhueter` | Kristallhüter | armored | guardian | Golem aus Facetten; die Vorderseite spiegelt | **wirft Geschosse von vorn zurück** · Faustschlag `slam` (circle r 2,5 m) · Splitterstoß (line) | von hinten/seitlich; Nahkampf | 1 |
| `ab_echoschuetze` | Echoschütze | ranged | kiter | hagere Gestalt mit Kristallbogen, zwei Schatten | Bolzen `shot` (line) – **jeder Schuss wiederholt sich nach 1 s auf derselben Bahn** · (V) Dreifachschuss | nach dem Schuss nicht zurück in die Bahn; Nahkampf | 1 |
| `ab_schwerkraftweber` | Schwerkraftweber | caster | caster | schwebende Robe ohne Füße, Ringe aus Trümmern kreisen um sie | Schwerefeld `pull` (circle r 4 m, zieht zur Mitte, dann Druckschaden) · Umkehr `ring` (stößt 5 m – zur Kante hin!) | Unterbrechung; ihr eigener Stoß trifft auch Gegner | 2 |
| `ab_spaltrufer` | Spaltrufer | summoner | summoner | gekrümmte Gestalt, reißt mit beiden Händen die Luft auf | öffnet einen Riss (zerstörbar; alle 5 s 2 Splitterlinge) `summon` · versetzt sich bei Annäherung | Riss zuerst; maximal zwei Risse | 2 |
| `ab_nachbild` | Nachbild | assassin | assassin | magentafarbene Silhouette **des jeweils anderen Spielers** | steht dort, wo der Partner vor 2 s stand, und schlägt von da `teleport_strike` (circle, 0,6 s) · Solo: folgt der eigenen Spur | eng beieinander bleiben nimmt ihm den Winkel; ein Treffer von beiden innerhalb 1 s zerreißt es | 2 |
| `ab_kettenschlepper` | Kettenschlepper | brute | charger | Riese, der ein Stück Kette hinter sich herzieht, Schultern aus Ankerstahl | Kettenschwung `melee_arc` (cone 200°, 6 m) · Kettenwurf `pull` (line 12 m) · Aufschlag `slam` (circle r 3,5 m, lässt Bodensegment verblassen) | langsam; nach dem Schwung 2 s offen; kann über die Kante gestoßen werden (ab 30 % LP) | 2 |
| `ab_implosionskeim` | Implosionskeim | bomber | bomber | schwebender Kristallsamen, pulsiert schneller, je näher er ist | Implosion: zieht 1 s (circle r 4 m), dann Explosion (circle r 3 m); Kettenreaktion mit anderen Keimen | früh töten (dann nur Zug, kein Knall); Fernkampf | 1 |

### 6.4 Siegelwächter

**`ab_mb_risswandler` – Der Risswandler** (Finale Etappe 1). Zwei Oberkörper, Rücken an Rücken verwachsen – eine
Klingenträgerin, ein Rissweber –, darunter kein Leib, nur ein Riss. Zwei verschmolzene Bundringe als emissiver
Kern. Arena: schwebende Ruinenplatte mit drei Teleportfeld-Paaren.
- **Phase 1 „Zwei Stimmen“** (100–50 %): dreht sich, die zugewandte Hälfte kämpft: Klingenhälfte – Wirbel
  `melee_arc` (cone), Ausfall (line); Weberhälfte – Rissbolzen `shot`, Leerenfeld `ground_aoe`. Springt durch
  Teleportfelder.
- **Phase 2 „Ein Wesen“** (< 50 %): teilt sich in zwei Hälften mit eigenem LP-Rest. **Koop „Gemeinsam lösen“:**
  beide Hälften müssen innerhalb von 5 s fallen, sonst richtet sich die gefallene mit 30 % wieder auf.
  **Solo:** Schaden an einer Hälfte überträgt sich zu 50 % auf die andere.

**`ab_mb_spiegelzwilling` – Der Spiegelzwilling** (Finale Etappe 2). Zwei Gestalten aus schwarzem Kristall mit den
Silhouetten der Klassen beider Spieler (Modell: Klassen-Rig, Kristallmaterial, Magenta-Kanten). Arena: Spiegelhalle.
- **Phase 1 „Spiegelbild“** (100–50 %): jeder Zwilling beschattet „seinen“ Spieler und benutzt vereinfachte
  Versionen von dessen Grundangriff und Dash. **Koop „Über Kreuz“:** Schaden am eigenen Spiegelbild wird zu 50 %
  zurückgeworfen – jeder muss das Spiegelbild des Partners angreifen.
- **Phase 2 „Bruch“** (< 50 %): die Zwillinge lösen eine eigene „Resonanz“ aus (ring, ganze Halle, 3 s) –
  abzuwehren durch eine eigene Resonanz der Spieler (beide Seelenakte in 2 s) oder durch Deckung hinter
  `ab_mirror_slab`. **Solo:** ein Zwilling + dessen Echo; Zurückwerfen entfällt, Resonanz durch einen Seelenakt
  + Seelenecho.

### 6.5 Hauptboss: `boss_stimme_der_leere` – Die Stimme der Leere

**Aussehen:** Sereth, dreimal mannshoch, schmal, in einem Chorgewand aus hängendem Kristallstaub; kein Mund –
wo er wäre, ein Riss, aus dem Magentalicht und Stimmen dringen; hinter ihr ein Halbkreis aus Kristallpfeifen wie
eine Orgel. Sie berührt den Boden nicht. **Arena `arena_stimme_der_leere`:** die Kanzel – eine achteckige
Kristallplattform (r 17 m) an sechs Ketten über dem Nichts; die Plattform besteht aus Segmenten, die fallen
können; zwei Resonanzkristalle (`soul_crystal`) links und rechts; kein Geländer (`hz_void_edge` ringsum).

| Phase | ab LP | Name | Inhalt |
|---|---|---|---|
| I | 100 % | „Der Vers“ | sie singt das Lied der Sieben Ketten: Klangringe, Versstrahlen |
| II | 65 % | „Stimmen“ | sie spricht mit den Stimmen der gefallenen Träger und zitiert je einen ihrer Angriffe |
| III | 30 % | „Das Schweigen“ | Ketten reißen, die Plattform kippt (Schwerewechsel dauerhaft wechselnd), Segmente fallen; Stillezonen |

| Angriff | Muster | Telegraph | Phasen | Notiz |
|---|---|---|---|---|
| `versstrahl` | `beam` | line ×2, rotierend | I–III | |
| `klangring` | `ring` | 3 Ringe mit versetzten Lücken | I–III | |
| `widerhall` | Wiederholung | wie der letzte Angriff, Magenta-Kontur | I–III | ihr letzter Angriff kehrt nach 2 s als Echo zurück |
| `zitat_wurzel` | `ground_aoe` + `root` | line-Wurzeln aus dem Boden | II–III | Urdan |
| `zitat_glut` | `ground_aoe` | circle ×4 | II–III | Malgrath |
| `zitat_flut` | `wave` | rect, schiebt zur Kante | II–III | Oswin |
| `zitat_frost` | `breath` | cone, `freeze` | II–III | Ylvara |
| `zitat_sand` | `pull` | circle r 6 m | II–III | Merek |
| `schweigen` | `ground_aoe` | circle r 5 m ×2 | III | `silence`; kein Seelenakt darin |
| `leerensturz` | Arena-Zustand | Segment-Kontur 2 s | III | 2–3 Segmente fallen, kehren nicht zurück (max. 40 % der Fläche) |
| `schwerkraftwechsel` | Arena-Zustand | Pfeil 3 s | III | wie `hz_gravity_shift`, alle 12 s |
| `schlussvers` | Arena-Zauber 7 s | ganze Plattform | I–III (bei 80/50/20 %) | **Koop-Mechanik** (siehe unten) |
| `stimmen_der_spieler` (EF) | `zitat` | – | NG+ | sie zitiert die Seelenakte der Spieler (schwächere Kopien) |

- **Koop-Pflichtmechanik „Zweistimmig“:** Während `schlussvers` laden sich beide Resonanzkristalle. Sie müssen
  innerhalb von 2 s **von verschiedenen Spielern** getroffen werden; dann bricht der Vers, sie ist 6 s stumm und
  verwundbar. Gelingt es nicht: schwerer Schaden und ein Segment fällt. **Solo:** Seelenecho trifft den zweiten
  Kristall.
- **Erzählregel:** `onEnter.announce` der Phase II nutzt die Sprechweise der Träger (`STORY_BIBLE.md` §3). In Phase
  III hat sie keine Texte mehr.
- **Schwierigkeit:** ab Veteran `widerhall` auch auf Zitate; ab Albtraum stehen die Kristalle auf fallenden
  Segmenten (wandern); (V) zwei Zitate gleichzeitig. **NG+:** `stimmen_der_spieler`; `schlussvers` verlangt eine
  echte Resonanz (beide Seelenakte) statt Kristalltreffern.

### 6.6 Props

| id | blockiert | hoch | zerstörbar | Notiz |
|---|---|---|---|---|
| `ab_crystal_spire` | ja | ja | – | |
| `ab_crystal_cluster` | ja | – | ja | Splitter (circle r 2 m) |
| `ab_chain_link_giant` | ja | ja | – | |
| `ab_chain_bridge` | – | – | – | begehbar |
| `ab_ruin_arch_floating` | ja | ja | – | |
| `ab_ruin_wall_tilted` | ja | ja | – | |
| `ab_mirror_slab` | ja | ja | – | wirft Geschosse zurück (beide Seiten) |
| `ab_mirror_broken` | ja | – | – | |
| `ab_rift_tear` | – | – | – | Dekor, emissiv |
| `ab_void_lantern` | ja | – | – | emissiv, Lichtquelle |
| `ab_anchor_ring` | ja | – | – | |
| `ab_floating_rock` | ja | – | – | |
| `ab_pulpit_rail` | ja | – | – | |
| `ab_song_pipes` | ja | ja | ja | zerspringt: Klangstoß (`silence` 2 s, r 3 m, trifft alle) |
| `ab_statue_inverted` | ja | ja | – | Statue, kopfüber |
| `ab_stair_fragment` | ja | – | – | |
| `ab_bundring_pile` | – | – | – | Dekor (Erzähldetail) |
| `ab_gravity_pylon` | ja | – | ja | zerstört: 10 s kein Schwerewechsel im Raum |
| `ab_echo_bell` | ja | – | – | markiert `hz_echo_zone` |
| `ab_debris_drift` | – | – | – | Dekor, schwebend |

### 6.7 Wetter, Licht, Material, Klang

- **Wetter:** `void_drift` (Standard: Partikel steigen nach oben), `gravity_storm` (Schwerewechsel doppelt so oft),
  `echo_rain` (Tropfen fallen aufwärts; nur Optik), `stillness`.
- **Licht:** fast schwarz; Rim Magenta-Violett; **Licht von unten** in Koronagold (die Schwelle) statt von oben;
  Nebel `#1a0f24`. Bodenkanten mit dünner heller Linie, damit Abgründe lesbar sind.
- **Materialien:** `mat_ab_leerensplitter` (Leerensplitter), `mat_ab_rissgewebe` (Rissgewebe).
- **Klang:** unter allem ein einzelner gehaltener gesungener Ton (Sereth). Erkundung – rückwärts laufende Klänge,
  Chorcluster. Kampf – ungerade Takte, ein Herzschlag-Puls. Boss – das Lied der Sieben Ketten (`lore_ab_05`);
  Phase II mischt die Bossmotive der Gebiete 1–5 hinein. **Nach `seal_6_restored` ist das Ambiente des Abgrunds
  buchstäblich still** (zweite Ambiente-id `ambient_ab_stille`).

---

## 7. Das Reich der Finsternis (`finsternis`, `fi`) – Siegel des Herzens

**Bild:** Auren, die Sonnenstadt, ist unversehrt. Bäcker kneten Luft, und durch jede Gasse zieht eine Schlange von
Menschen in dieselbe Richtung: zum Sonnenhof, zur Schwelle. Über allem die schwarze Sonne, so tief, dass man sie
berühren könnte. Materialsprache: Knochenweiß, Leereschwarz, altes Gold; Emissiv Karmesin (Feinde, Verderbnis) –
und Koronagold als einziges **sicheres** Licht.

### 7.1 Themen

| id | Name | Charakter |
|---|---|---|
| `fi_auren_gassen` | Gassen von Auren | intakte Straßen, Marktstände, die Anstehenden als lebende Hindernisse |
| `fi_richthof` | Richthof | Gerichtssäle, Registerregale, lange Sichtachsen |
| `fi_knochenfeld` | Knochenfeld | Platz vor dem Palast; Gebeinhaufen, Verderbnisbecken |
| `fi_sonnenhof` | Sonnenhof | Palast, Ritualhof mit Kettenankern, Siegelrisse |
| `fi_schwelle` | Die Schwelle | das Innere der schwarzen Sonne (Etappe 3) |

### 7.2 Gefahren – die Verderbnis-Mechaniken des Gebiets

| id | Name | Verhalten | Schaden / Status |
|---|---|---|---|
| `hz_corruption_pool` | Verderbnis | violett-schwarze Becken; wachsen, wenn Gegner darin fallen; schrumpfen im Licht eines Laternenpfahls | `shadow`, `soulrot` (Heilung −50 %) |
| `hz_eclipse_pulse` | Finsternispuls | alle 25–30 s schließt sich ein Koronaring über den Raum (3 s Ankündigung). **Schaden für jeden Spieler, der nicht ≤ 6 m beim Partner oder im Licht eines `fi_lantern_post` steht.** Solo: Laternenlicht oder das eigene Seelenecho zählt | `shadow`, `voidtouched` |
| `hz_soul_drain` | Seelensog | Zonen, die die geteilte Seelenenergie um 5/s senken und nahe Gegner damit stärken (`enrage`) | – |
| `hz_hollow_queue` | Die Anstehenden | Reihen passiver Bürger; wer sie mit Flächenschaden trifft oder hindurchdasht, reißt 3–5 aus der Reihe (`fi_schemen`). Bestraft unsaubere Flächenangriffe, belohnt Einzelzielspiel | indirekt |
| `hz_seal_fracture` | Siegelriss | goldene Risse laufen als Linien über den Boden und brechen nach 2 s auf (line); Häufigkeit steigt mit der Zahl lebender Gegner | `soul` |

`RegionDef.mechanics`: „Verderbnis“, „Finsternispuls“, „Seelensog“, „Die Anstehenden“, „Siegelrisse“.
`enemyMods`: Schattenresistenz +40 %, Seelenresistenz +20 %, Heilig-Anfälligkeit +25 %.

### 7.3 Gegner

| id | Name | Kategorie | KI | Aussehen | Angriffe (Telegraph) | Schwäche / Resistenz | Etappe |
|---|---|---|---|---|---|---|---|
| `fi_schemen` | Schemen | swarmer | chaser | Schatten eines Bürgers mit Knochenmaske, Karmesin-Augen | Griff `melee_arc` (cone klein, senkt Seelenenergie um 2) | Heilig; Licht der Laternenpfähle verlangsamt sie | 1 |
| `fi_stadtwache` | Hohle Stadtwache | melee | chaser | Wache in knochenweißem Harnisch, Gleve, Wappen der Sonne geschwärzt | Glevenschwung `melee_arc` (cone 150°) · Stoß (line) · salutiert vor dem ersten Angriff (0,5 s Fenster) | Verlangsamung; Heilig | 1 |
| `fi_beinpanzer` | Beinpanzer | armored | guardian | trägt einen Brustkorb als Turmschild, Helm aus einem Becken | Schildstoß (cone) · Rippenkäfig `slam` (circle, `root` 1 s) · deckt frontal | von hinten; stumpfe/physische Wucht bricht den Schild | 1 |
| `fi_rippenschuetze` | Rippenschütze | ranged | kiter | Bogen aus Rippen, Köcher voll Fingerknochen | Knochenpfeil `shot` (line) · Salve `mortar` (circle ×3) | Nahkampf; weicht nicht aus | 1 |
| `fi_finsternispriester` | Finsternispriester | caster | caster | Robe in Leereschwarz, hinter dem Kopf eine kleine schwarze Scheibe mit Karmesin-Korona | Verfinsterung `ground_aoe` (circle r 3 m, `blind` + `shadow`) · gießt ein `hz_corruption_pool` aus (circle, bleibt) | Unterbrechung; Heilig; im Laternenlicht wirkt er halb so schnell | 2 |
| `fi_totenrufer` | Totenrufer | summoner | summoner | Hohler Ausrufer mit Knochenglocke und Liste | ruft 3 Schemen **aus einer nahen Reihe** (`hz_hollow_queue`) oder aus `fi_bone_pile` `summon` · Listenschlag `melee_arc` | ohne Reihe/Haufen hilflos; zuerst töten | 2 |
| `fi_seelenhaescher` | Seelenhäscher | assassin | assassin | hagerer Schatten mit zwei Hakenklingen, eine Karmesin-Naht quer über die Brust | Sprung auf den Spieler mit **weniger LP** `teleport_strike` (circle, 0,6 s) – stiehlt 8 Seelenenergie · Tarnung | sichtbar im Laternenlicht; wird vom Partner in 1 s nach dem Sprung getroffen: betäubt | 2 |
| `fi_gebeinriese` | Gebeinriese | brute | charger | Riese aus verwachsenen Knochen, ein Arm eine Keule aus Schädeln | Keulenschlag `slam` (circle r 3,5 m) · Knochenwurf `mortar` · Sturmlauf `charge` (line, reißt Anstehende aus der Reihe) | Gelenke (Rücken, Knie) als krit. Zonen; Heilig | 2 |
| `fi_klageglocke` | Klageglocke | support | support | schwebende, gesprungene Bronzeglocke mit Knochenklöppel | erster Schlag: Verbündete `haste` + `enrage` 6 s · zweiter Schlag (4 s später, angekündigt): löst einen kleinen Finsternispuls aus (r 10 m) | zwischen den Schlägen töten; **löscht Laternenpfähle in 5 m** | 2 |

### 7.4 Siegelwächter

**`fi_mb_seelenrichter` – Der Seelenrichter** (Finale Etappe 1). Hochrichter Aldous Kren: hagere Gestalt in
Richterrobe, schwebt über einem Pult aus Registerbänden, in der Linken eine Waage, in der Rechten eine Feder aus
Knochen. Arena: Gerichtssaal mit zwei Waagschalen-Platten.
- **Phase 1 „Verhandlung“** (100–50 %): Urteilsstrahl `beam` (line) auf den Spieler mit **mehr** LP-Anteil
  („die Waage“) · ruft zwei Stadtwachen als Büttel `summon` · schreibt einen Namen: Markierung, nach 3 s
  Einschlag (circle am Spieler).
- **Phase 2 „Urteil“** (< 50 %): **Koop „Fürsprache“:** verurteilt einen Spieler „zu gehen“ (Todesmal, 8 s) –
  tritt der Partner 3 s mit in den Kreis, wird das Urteil aufgehoben und der Richter taumelt (6 s verwundbar);
  sonst kampfunfähig. **Solo:** Seelenecho in den Kreis stellen. Zusätzlich beide Waagschalen-Platten: stehen die
  Spieler mit etwa gleichem LP-Anteil (±15 %) darauf, verstummt `urteilsstrahl` für 10 s.

**`fi_mb_knochenkoloss` – Der Knochenkoloss** (Finale Etappe 2). Haushoher Leib aus Tausenden, zwei
Laternenkerne (Koronagold) in den Schultern, kein Kopf. Arena: Knochenfeld vor dem Palasttor, vier Laternenpfähle.
- **Phase 1 „Aufstehen“** (100–50 %): Armfeger `melee_arc` (rect, halbe Arena) · Knochenregen `mortar` (circle
  ×8) · Stampfer `ring` · verwundbar nur an den Laternenkernen (hohe Zonen: nach `armfeger` 4 s in Reichweite).
- **Phase 2 „Zerfall“** (< 50 %): teilt sich in zwei halbe Kolosse; hinterlässt Verderbnisbecken.
  **Koop:** beide Hälften müssen innerhalb von 6 s fallen, sonst setzt sich der Koloss mit 25 % wieder zusammen.
  **Solo:** Fenster 12 s.

### 7.5 Hauptboss: `boss_nharos` – Nharos, der Verschlinger

**Aussehen je Phase:** I – das Ungeheuer der Legende: ein Maul aus Gebein und Leere, fünfmal mannshoch,
Karmesin-Schlund. II – die Maske fällt: eine Wand aus Gesichtern und Händen. III – sieben Ketten, in denen der
Leib hängt. IV – zwei Schattengestalten in den Silhouetten der Spieler, verbunden durch ein Karmesin-Band.
V – eine türförmige Silhouette aus reinem Schwarz mit Koronarand; kein Gesicht.
**Arena `arena_nharos`:** der Sonnenhof (r 22 m) mit sieben Kettenankern im Kreis (sechs gespannt, einer leer);
die schwarze Sonne als Decke. Die Arena verwandelt sich mit jeder Phase.

| Phase | ab LP | Name | Arena-Zustand | Inhalt |
|---|---|---|---|---|
| I | 100 % | „Der Verschlinger“ | `court` – Ritualhof, fester Boden | er spielt die Legende: brüllend, wortlos, groß. Der einzige „klassische“ Bosskampf des Finales |
| II | 80 % | „Der Chor“ | `faces` – der Boden wird stellenweise zu Verderbnis | Wellen, Sog, Schemen aus dem Boden; er beginnt zu sprechen („wir“) |
| III | 60 % | „Sieben Ketten“ | `chains` – die Ketten spannen sich quer durch den Hof | jede Kette zitiert ihren Träger; Kettenanker sind angreifbar |
| IV | 35 % | „Das zerrissene Band“ | `split` – eine Wand aus Finsternis teilt die Arena zeitweise in zwei Hälften | **er benutzt das Seelenband gegen die Spieler** (siehe unten) |
| V | 12 % | „Die Schwelle“ | `corona` – **letzte Verwandlung:** der Boden fällt weg; gekämpft wird auf dem Koronaring, einem 5 m breiten goldenen Ring um die schwarze Scheibe | kein Töten: Halten. Die Tür muss von beiden gehalten werden |

| Angriff | Muster | Telegraph | Phasen | Notiz |
|---|---|---|---|---|
| `schlundhieb` | `melee_arc` | cone 160°, 9 m | I | |
| `leerenatem` | `breath` | cone, schwenkt | I–II | hinterlässt `hz_corruption_pool` |
| `verschlingen` | Greifen | circle am Ziel, 1,2 s | I | Verschluckter verliert LP, bis der Partner den Schlund trifft; **Solo:** Ausbruch durch Schaden |
| `chorwelle` | `ring` | 4 Ringe, Lücken rotieren | II–III | |
| `seelensog` | `pull` | circle r 8 m | II–IV | zieht und senkt Seelenenergie um 15 |
| `tausend_haende` | `ground_aoe` | rect-Felder im Schachbrett | II–III | `root` 1,5 s |
| `aus_der_reihe` | `summon` | – | II | 6–8 `fi_schemen`; jeder Kill gibt +2 Seelenenergie zurück |
| `kettenpeitsche` | `melee_arc`/line | line quer durch die Arena | III | je Kette; die Kette bleibt 4 s als Hindernis liegen |
| `siegelecho` | Zitat | wie Original | III | sechs Varianten: Wurzelgriff (Urdan), Feuersäulen (Malgrath), Flutwelle (Oswin), Gefrierblick (Ylvara), Treibsand (Merek), Klangring (Sereth) – je eine pro zerstörtem Anker weniger |
| `bandriss` | Band-Mechanik | sichtbares Karmesin-Band zwischen den Spielern | IV | abwechselnd „zu weit“ (> 12 m) und „zu nah“ (< 4 m) schädigt beide; Wechsel alle 6 s, 2 s angekündigt |
| `vertauschung` | Band-Mechanik | circle an beiden Spielern, 1,5 s | IV | tauscht die Positionen der Spieler – in laufende Telegraphs hinein |
| `ueberfuellung` | Band-Mechanik | Seelenenergie-Anzeige pulsiert karmesin | IV | er füllt die Seelenenergie rasch auf; **bei 100 detoniert sie** (schwerer Schaden an beiden) – die Spieler müssen sie mit Seelenakten ablassen |
| `falsches_echo` | Band-Mechanik | – | IV | die Finsterniswand trennt die Spieler 15 s; jeder kämpft gegen den **Schatten des Partners** (dessen Grundangriff/Dash, 20 % von dessen LP); **Solo:** gegen das eigene Seelenecho |
| `geliehener_funke` | Band-Mechanik | – | IV | solange das Band karmesin ist, kostet eine Wiederbelebung keinen Funken, heilt aber Nharos um 3 % |
| `finsternispuls` | Arena-Zauber | Koronaring schließt sich, 3 s | II–V | wie `hz_eclipse_pulse`: nur zu zweit (≤ 6 m) oder an einem intakten Kettenanker zu überstehen |
| `heimruf` | Arena-Zauber 8 s | ganze Arena | V | **Koop-Mechanik** der letzten Phase (siehe unten) |
| `nachhall_der_vierzehn` (EF) | `summon` | – | NG+, IV | Schatten der früheren Paare (je zwei, aneinandergekettet) |

- **Phase III – Kettenanker:** Jeder der sechs gespannten Anker hat eigene LP. Fällt ein Anker, entfällt das
  zugehörige `siegelecho`, und Nharos verliert 3 % LP. Hat das Paar für den Träger das Geleit gewählt
  (`STORY_BIBLE.md` §6: `decision_wald_welken`, `decision_glut_loeschen`, `decision_krone_wahrheit`,
  `decision_eis_tauen`, `decision_name_nennen`, `decision_lied_schweigen`), ist dessen Anker von Beginn an gelöst
  (Mechanik-Skript liest die Flags). Der siebte, leere Anker ist der sichere Ort bei `finsternispuls`.
- **Phase IV – das Band als Waffe** ist die Pflichtphase „Seelenband gegen die Spieler“: alle fünf
  Band-Mechaniken oben. Regel für die Lesbarkeit: Das Band ist in dieser Phase **karmesin statt cyan**; jede
  Band-Mechanik kündigt sich am Band selbst an (Pulsieren, Farbe, Knoten), nicht nur am Boden.
- **Koop-Pflichtmechanik Phase V „Die Tür halten“:** Zwei Schwellensteine (`rune_stone`) liegen einander auf dem
  Koronaring gegenüber. Ein Halte-Balken füllt sich nur, solange **beide** Steine gehalten werden (Kanalisieren,
  verwurzelt, Schaden unterbricht nicht, senkt aber den Balken). Nharos greift in dieser Phase nicht mehr gezielt
  an – die Arena tut es (`finsternispuls`, `chorwelle`, Schemen, die zu den Steinen drängen). Die Spieler müssen
  abwechselnd loslassen, um den Partner freizukämpfen. `heimruf` unterbricht beide; danach neu ansetzen. Ist der
  Balken voll, endet der Kampf (`cs_boss_nharos_death`). **Solo:** Seelenecho hält den zweiten Stein jeweils 20 s
  und muss erneuert werden.
- **Phasenübergänge:** `onEnter.announce` in seiner Sprechweise („Wir sind es.“ / „Ihr haltet einander. Wir zeigen
  euch, was Halten ist.“ / „Macht auf.“). Übergang IV→V mit `onEnter.cutscene` (kurz, 8 s: der Boden fällt).
- **Schwierigkeit:** ab Veteran in III zwei `siegelecho` zugleich; ab Albtraum `vertauschung` + `bandriss`
  kombiniert, Phase-V-Balken sinkt schneller; (V) in V erlöschen Abschnitte des Koronarings zeitweise
  (`hz_shifting_arena`). **NG+:** `nachhall_der_vierzehn`; in Phase I fehlt das Brüllen – er spricht von Anfang
  an; Phase V verlangt zusätzlich eine Resonanz (beide Seelenakte) zum Abschluss.
- **Kein `enrageAfter`:** Die letzte Phase ist ein Halten, kein Wettlauf.

### 7.6 Props

| id | blockiert | hoch | zerstörbar | Notiz |
|---|---|---|---|---|
| `fi_bone_pile` | ja | – | ja | Totenrufer wecken daraus Schemen |
| `fi_bone_arch` | ja | ja | – | |
| `fi_lantern_post` | ja | – | – | **sicheres Licht** (r 6 m, Koronagold): schützt vor `hz_eclipse_pulse`, lässt Verderbnis schrumpfen; löschbar durch `fi_klageglocke`, von Spielern neu entzündbar (1,5 s) |
| `fi_market_stall` | ja | – | ja | Beute |
| `fi_statue_sun` | ja | ja | – | Sonnenstatue, Scheibe geschwärzt |
| `fi_statue_headless` | ja | ja | – | |
| `fi_fountain_black` | ja | – | – | |
| `fi_house_front` | ja | ja | – | Kulisse |
| `fi_cart` | ja | – | ja | Beute |
| `fi_hollow_citizen` | ja | – | – | Teil von `hz_hollow_queue`; einzeln als Kulisse |
| `fi_judge_desk` | ja | – | – | |
| `fi_register_shelf` | ja | ja | – | |
| `fi_chain_anchor` | ja | ja | – | emissiv |
| `fi_sun_dial` | ja | – | – | wirft keinen Schatten |
| `fi_banner_black_sun` | – | – | – | Dekor |
| `fi_ritual_brazier` | ja | – | – | emissiv Karmesin |
| `fi_cracked_bell` | ja | – | – | |
| `fi_corona_shard` | ja | – | ja | zerstört: +10 Seelenenergie |
| `fi_bread_stall` | – | – | – | Dekor (Erzähldetail) |
| `fi_gate_palace` | ja | ja | – | |
| `fi_void_growth` | ja | – | ja | zerstört: hinterlässt `hz_corruption_pool` (r 2 m, 8 s) |
| `fi_candle_field` | – | – | – | Dekor, emissiv schwach |

### 7.7 Wetter, Licht, Material, Klang

- **Wetter:** `black_sun` (Standard; die Korona flackert im Takt des Finsternispulses), `ash_of_souls` (fahle
  Flocken steigen auf), `silence` (keine Partikel; vor Bossräumen).
- **Licht:** dunkelstes Gebiet. Einzige gerichtete Quelle: die Korona, senkrecht von oben, fahlgold. Rim
  Karmesin. Nebel `#120a10`. Regel: **Gold = sicher, Karmesin = Gefahr, Violett = Verderbnis.** Spieler und
  Seelenband (Cyan) sind die hellsten Dinge im Bild.
- **Materialien:** `mat_fi_schattenseide` (Schattenseide), `mat_fi_seelenasche` (Seelenasche).
- **Klang:** Erkundung – gesprochener (nicht gesungener) Chor in Clustern, tiefe Orgel, Stadtgeräusche in einer
  Schleife (ein Bäckerrhythmus). Kampf – der Chor wird rhythmisch; zwei Herzschläge, die sich angleichen.
  Boss, je Phase ein Stück: I Monster-Bombast (bewusst „falsch“), II Chor, III Kettenschlagwerk mit den sechs
  Trägermotiven, IV zwei Soloinstrumente gegeneinander, auseinanderlaufend, V nur das Geleitlied, leise
  (`lore_ab_08`). Ambiente – Schritte einer Menge, die nie ankommt.

---

## 8. Übersicht der neuen ids

| Gebiet | Themen | Gefahren | Gegner | Props | Materialien (bereits registriert) |
|---|---|---|---|---|---|
| `al` | 5 | 5 | 9 + 2 Wächter + Boss | 21 | `mat_al_obsidiansplitter`, `mat_al_gluterz` |
| `vr` | 5 | 5 | 9 + 2 + 1 | 21 | `mat_vr_tiefenperle`, `mat_vr_korallenstahl` |
| `fk` | 5 | 5 | 9 + 2 + 1 | 20 | `mat_fk_ewigeis`, `mat_fk_wyrmschuppe` |
| `vw` | 5 | 5 | 9 + 2 + 1 | 22 | `mat_vw_sonnenglas`, `mat_vw_skarabaeenpanzer` |
| `ab` | 5 | 6 | 9 + 2 + 1 | 20 | `mat_ab_leerensplitter`, `mat_ab_rissgewebe` |
| `fi` | 5 | 5 | 9 + 2 + 1 | 22 | `mat_fi_schattenseide`, `mat_fi_seelenasche` |

Arenen: `arena_malgrath`, `arena_letzter_koenig`, `arena_ylvara`, `arena_sandverschlinger`,
`arena_stimme_der_leere`, `arena_nharos` (Flüsterwald: `arena_waldhueter`).

## 9. Offene Punkte für die Umsetzung

1. **Skripte, die es noch nicht gibt** (Hazard-/Mechanik-Skripte in der Sim): Kältewert mit Partnernähe
   (`hz_frost_aura`), Finsternispuls mit Partner-/Lichtprüfung (`hz_eclipse_pulse`), Anstehende
   (`hz_hollow_queue`), Zeitverzerrung (`hz_distortion`), Echozone, Schwerewechsel, Band-Mechaniken von Nharos IV,
   Silbenplatten, flag-abhängige Kettenanker (Nharos III liest `decision_*`-Flags – BossDef kennt keine
   Flag-Bedingungen; das Mechanik-Skript muss sie aus dem Kampagnenstand bekommen).
2. **Spiegelzwilling und `ab_nachbild`** brauchen Zugriff auf Klasse/Position des Partners (Modell = Klassen-Rig
   mit Kristallmaterial). Falls zu aufwendig: generische Doppelgestalt, Mechanik bleibt.
3. **Alternativer Kampfabschluss** des Königs in NG+ (beide Spieler am kleinen Stuhl) ist optional.
4. **Per-Spieler-Zustände** (`vergessen` sperrt einen Fähigkeitsslot; `ueberfuellung` treibt die Seelenenergie)
   sind neue Effektarten – ggf. additiv im Vertrag ergänzen.
5. Die Gefahren-ids `hz_lava` und `hz_geyser` standen als Beispiele in `CONTENT_IDS.md`; alle übrigen `hz_*`,
   Themen-, Prop- und Arena-ids dieses Dokuments sind neu und dort nachzutragen. Die Material-ids sind die bereits
   in `src/data/content/items/materials.ts` registrierten (je zwei pro Gebiet) – nicht neu anlegen.
