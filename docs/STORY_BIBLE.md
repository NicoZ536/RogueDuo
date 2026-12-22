# STORY BIBLE – ROGUE DUO: ECLIPSE

Einzige verbindliche Quelle für alle Erzählinhalte (Dialoge, Zwischensequenzen, Lore, Quests, Ereignisse, Hub).
Acht Autorinnen/Autoren arbeiten parallel in den Paketen `fluesterwald`, `aschelande`, `versunkenes_reich`,
`frostkrone`, `vergessene_wueste`, `abgrund`, `finsternis`, `global` (jeweils `src/data/content/story/<paket>/`).
Was hier steht, gilt. Was hier fehlt, darf ergänzt werden – aber nie gegen dieses Dokument und nie mit neuen
Namen für Dinge, die hier schon einen Namen haben.

Schwesterdokument: `docs/REGION_BRIEFS.md` (Gebiete 2–7: Gegner, Bosse, Gefahren, Props, Stimmung).

---

## 0. Gebrauchsanweisung

### 0.1 Wer schreibt was (Kurzregel)

| Paket | Besitzt |
|---|---|
| Gebietspaket (`fw`, `al`, `vr`, `fk`, `vw`, `ab`, `fi`) | alles mit dem eigenen Kürzel: `cs_<k>_*`, `sb_<k>_*`, `dlg_sb_<k>_*`, `dlg_mb_<…>`, `dlg_boss_<boss>_*`, `cs_boss_<boss>_*`, die `dlg_dec_*` des Kapitels, `mq_<k>_*`, die dem Gebiet zugeordneten `sq_/cq_/bq_`, `ev_<k>_*`, `lore_<k>_*`, `lore_boss_<boss>`, `lore_akte_<wächter>`, `lore_ng_<k>_*`, `ach_<k>_*`, `cos_<k>_*` – **und** die Hub-Reaktionen auf das eigene Kapitel: `dlg_<npc>_nach_<k>` für alle sieben Hub-NPCs, `dlg_ilm_auftrag_<k>` sowie die in §8 dem Kapitel zugewiesenen Sonderdialoge |
| `global` | Prolog, Enden-Zwischensequenzen, Epilog, NG+-Rahmen; `dlg_<npc>_intro`, `dlg_<npc>_default_1..3`, `dlg_<npc>_ng`; Händlerdialoge `dlg_quendel_*`; Rückfalldialoge der Wanderfiguren; `lore_chronik_*`, `lore_ng_welt_*`; globale `sq_/cq_/bq_`; `ev_any_*`; `ach_*`/`cos_*` ohne Gebietskürzel |

Die vollständige Zuordnung jeder id steht in §16. Niemand registriert eine id, die einem anderen Paket gehört.

### 0.2 id-Schemata (ergänzend zu `docs/CONTENT_IDS.md`)

| Art | Schema | Beispiel |
|---|---|---|
| Expeditions-Zwischensequenz | `cs_<k>_exp<n>_intro` / `_outro` | `cs_al_exp2_outro` |
| Boss-Zwischensequenz | `cs_boss_<bossKurz>_intro` / `_death` | `cs_boss_malgrath_death` |
| Story-Beat | `sb_<k>_<n>` (je Gebiet 1…6 fortlaufend über alle drei Expeditionen) | `sb_vr_4` |
| Beat-Dialog | `dlg_sb_<k>_<n>`; Weichen-Fortsetzungen `…_a`, `…_b` | `dlg_sb_fk_6_a` |
| Wächter-Wortwechsel | `dlg_mb_<wächterKurz>` (ein kurzer Dialog vor dem Kampf) | `dlg_mb_aschepriester` |
| Boss-Dialog | `dlg_boss_<bossKurz>_pre` (vor dem Kampf) | `dlg_boss_ylvara_pre` |
| Entscheidung | `dlg_dec_<name>` | `dlg_dec_krone` |
| Hub-Dialog | `dlg_<npcKurz>_<thema>` | `dlg_selma_nach_vr` |
| Hauptquest | `mq_<k>_<n>` (n = Expedition 1…3) | `mq_ab_3` |
| Lore | `lore_<k>_<nn>`, `lore_chronik_<nn>`, `lore_boss_<bossKurz>`, `lore_akte_<wächterKurz>`, `lore_ng_<k>_<nn>`, `lore_ng_welt_<nn>`, `lore_epilog_<name>` | `lore_vw_07` |
| Ereignisraum | `ev_<k>_<name>`, gebietsfrei `ev_any_<name>` | `ev_fk_erfrorener_bote` |
| Erfolg / Kosmetik | `ach_<…>` / `cos_<…>` | `ach_al_weggetreten` |
| Arena | `arena_<bossKurz>` | `arena_stimme_der_leere` |

`bossKurz`: `waldhueter`, `malgrath`, `letzter_koenig`, `ylvara`, `sandverschlinger`, `stimme_der_leere`, `nharos`.
`wächterKurz` = Teil nach `_mb_` (z. B. `dornenkoenigin`, `eisgardist`).

### 0.3 Sprecher und Stimmen-ids

`DialogLine.speaker` ist eine NpcDef-id, eine Boss-id, eine Siegelwächter-id (Gegner-id, wird wie Boss-ids über
`DB.enemies` aufgelöst), `p1`, `p2` oder `narrator`.

Stimmen-id jeder Zeile: `voice_<sprecherKurz>_<dialogOderCutsceneId>_<nn>` – `<nn>` ist die zweistellige Position
der Zeile **im Dialog bzw. in der Zwischensequenz** (alle Sprecher durchgezählt, beginnend bei `01`).
Beispiel: dritte Zeile von `dlg_ilm_intro`, gesprochen von Ilm → `voice_ilm_dlg_ilm_intro_03`.

| Sprecher-id | `sprecherKurz` | | Sprecher-id | `sprecherKurz` |
|---|---|---|---|---|
| `npc_brannok` | `brannok` | | `npc_laternenkind` | `laternenkind` |
| `npc_ysolde` | `ysolde` | | `npc_liora` | `liora` |
| `npc_orrin` | `orrin` | | `npc_maren` | `maren` |
| `npc_selma` | `selma` | | `npc_joss` | `joss` |
| `npc_reva` | `reva` | | `npc_quendel` | `quendel` |
| `npc_ilm` | `ilm` | | `npc_chor` | `chor` |
| `npc_fenn` | `fenn` | | `npc_emmerich` | `emmerich` |
| `npc_schoessling` | `schoessling` | | `p1` / `p2` / `narrator` | `p1` / `p2` / `narrator` |
| `boss_waldhueter` | `waldhueter` | | `boss_malgrath` | `malgrath` |
| `boss_letzter_koenig` | `koenig` | | `boss_ylvara` | `ylvara` |
| `boss_sandverschlinger` | `sandverschlinger` | | `boss_stimme_der_leere` | `stimme` |
| `boss_nharos` | `nharos` | | Siegelwächter `<k>_mb_<x>` | `<x>` |

**p1 / p2:** höchstens zwei kurze Zeilen pro Dialog, nie mehr als acht Wörter, keine Anrede mit Geschlecht, kein
Klassenbezug, keine Biografie. Sie fragen, bestätigen, schweigen. Was sie fühlen, sagen die anderen über sie.
Gute p-Zeilen: „Wie viele vor uns?“ · „Wir gehen weiter.“ · „Sag es.“ · „Zusammen.“

### 0.4 Datentechnik, die alle kennen müssen

- **Dialogzeilen sind nicht bedingt.** Varianten nach Flags baut man mit der **Weiche**: Der Dialog endet mit
  `choices`, von denen jede `requiresFlag` trägt und per `next` in einen Fortsetzungsdialog führt. Ist nur eine Wahl
  sichtbar, wirkt sie wie ein „Weiter“-Knopf mit Stimmungstext (z. B. „Das Tor bleibt leer.“). `DialogChoice` kennt
  kein `notFlag` – deshalb setzt jede Entscheidung **für jede Option ein eigenes positives Flag**.
- **Zwischensequenzen sind nicht bedingt.** Flag-abhängige Inhalte gehören in einen `{ t: 'dialog' }`-Schritt mit Weiche
  oder in Lore mit `unlockFlag`.
- **Entscheidungen sind unverpassbar zu platzieren:** in Story-Beats, in `cs_boss_*_death` (als `dialog`-Schritt) oder
  in Dialogen, die eine Hauptquest per `talk`-Ziel verlangt.
- **Flags setzen:** `DialogDef.setFlags`, `DialogChoice.setFlags`, `StoryBeatDef.setFlags`, `EventOutcome.setFlags`,
  `QuestDef.completeFlags`, `RewardDef.flags`. `exp_<id>_done` setzt die Expedition selbst (`completeFlag`).
  `seal_<n>_restored`, `region_<id>_unlocked` **und** `boss_<bossKurz>_dead` (z. B. `boss_malgrath_dead`) setzt die
  Hauptquest der Siegel-Expedition über `completeFlags` (die Meta-Schicht führt Bosssiege nur in `bossKills`, nicht als
  Flag). Die `completeFlags`-Angaben in §5 sind um das jeweilige `boss_*_dead` zu ergänzen.
- **NpcDef.dialogs:** der erste passende Eintrag gewinnt; `once`-Einträge werden nach dem Abspielen übersprungen.
  Die Reihenfolge steht fertig in `src/data/content/story/npcs.ts` – dort stehen **alle** Hub-Dialog-ids. Wer einen
  dort gelisteten Dialog besitzt (§8), muss ihn liefern.
- **Belohnungsrahmen Hauptquests** (Richtwerte, Balancing später): `mq_<k>_1` Gold + XP + 4 Gebietsmaterial;
  `mq_<k>_2` zusätzlich `talentPoints: 1`; `mq_<k>_3` zusätzlich `characterPoints: 1`, `coopPoints: 1`, ein Item
  `epic` (ab Kapitel 4 `legendary`), `lore: ['lore_boss_<bossKurz>']`, Kosmetik laut §11.

---

## 1. Die Wahrheit

### 1.1 Was die Welt glaubt (offizielle Legende – Stand Kapitel 1)

Vor siebenhundert Jahren brach Nharos, der Verschlinger, aus der Tiefe unter Elarion hervor. Er fraß die Sonne an
einem einzigen Nachmittag. Städte verschwanden, Wälder verdarben, Heere wurden zu seelenlosen Hüllen. Sieben Heilige
– die **Sieben Träger** – schmiedeten in letzter Not sieben Ketten, banden den Verschlinger und gaben dabei ihr Leben.
Ihre Opfer wurden zu den **Sieben Siegeln**. Der siebte und standhafteste war **Ilmar**, erster Wächter der
Saumwacht. Seitdem hütet die Saumwacht in der Letzten Zuflucht das Tor und wartet.

So steht es in Selmas Chronik, so singt es Fenn, so erzählt es Ilm. **Fast alles daran ist falsch.**

### 1.2 Was wirklich geschah

Unter Elarion lag seit jeher **die Schwelle**: ein uraltes Wesen ohne Willen und ohne Bosheit, der Durchgang, durch
den die Toten die Welt verlassen. Die Altwesen nannten es *Nha-Ros* – in der Alten Zunge „der heimholt“. Elarions
Gelehrte lasen später *ros* als „reißen“ und übersetzten: **der Verschlinger**.

Im Jahr 1284 elarischer Zeitrechnung starb **Liora**, dreizehn Jahre alt, einzige Tochter von König **Oswin IV.**
und Königin **Ylvara**, am Grauen Fieber. Oswin, den sein Volk „den Gütigen“ nannte, ertrug es nicht. Sein
Erzarchivar **Merek Tholen** hatte Jahrzehnte zuvor die Schwelle unter der Hauptstadt Auren gefunden und eine
Theorie aufgeschrieben, wie man sie **zügeln** könne: sieben Ketten, sieben Träger, ein Lied – und die Krone
entscheidet künftig, wer stirbt und wer nicht. Oswin befahl **die Zügelung**. Zuerst für Liora. Dann, so sagte er
dem Rat, für alle.

Drei Monate lang wurde vorbereitet. Marschall **Malgrath** ließ in den Glutwerken die Ketten schmieden und fragte
nicht, wofür. Der Waldhüter **Urdan**, Ältester der Altwesen, gab die Zustimmung des Landes – man hatte ihm gesagt,
die Schwelle sei krank und solle geheilt werden. Ylvara ließ den Leib ihrer Tochter in der Stillen Halle von Hochfirn
in zeitloses Eis legen und stellte eine einzige Bedingung: *Wenn es misslingt, lässt du sie gehen.* Die Hofkantorin
**Sereth** lernte das Lied der Sieben Ketten. Und Mereks Schüler **Ilm**, vierundzwanzig, Lioras Hauslehrer,
bekam die siebte Kette: die des Herzens, im Sonnenhof von Auren, genau über der Schwelle.

Am **Tag der Schwarzen Sonne** – einer Sonnenfinsternis, wenn die Schwelle am dünnsten ist – zogen die Sieben an.
Die Schwelle wehrte sich nicht. Sie hörte nur auf zu nehmen. Einen Atemzug lang starb in ganz Elarion niemand, und
Lioras Seele wurde zurückgezogen, halb. Ilm hörte sie durch die Kette. Sie sagte: **„Lass mich gehen.“**
Ilm ließ los.

Der Kreis riss. Die Schwelle riss mit. Was nun geschah, war kein Angriff: Jeder Mensch in Elarion wurde **mitten im
Übergang** festgehalten – die Seele in die aufgerissene Schwelle gesogen, der Leib blieb stehen. Das sind die
**Hohlen**. Die Finsternis am Himmel endete nicht mehr, weil der Augenblick nicht mehr endete.

Die anderen sechs ließen **nicht** los. Sie halten seit siebenhundert Jahren. Das – und nichts anderes – sind die
Siegel: sechs Menschen und Wesen, die eine Kette nicht aus der Hand geben, und an der siebten Stelle, wo Ilm
stehen sollte, ein totes Kind, dessen halb zurückgerissene Seele sich am losen Kettenende festgeklammert hat.

Ilm floh an den Rand der Finsternis, in die Grenzfeste Hohenwacht. Er gründete die Saumwacht, schrieb die Legende
von den Sieben Heiligen und setzte sich selbst als gefallenen Helden „Ilmar“ hinein. Er altert nicht: Der Stumpf der
siebten Kette endet in seinem Tor. Er hält ihn, ohne zu tragen. „Jeder Torwächter heißt Ilm“, sagt die Zuflucht.
Es war immer derselbe.

### 1.3 Was Nharos ist und will

Die Schwelle hatte keinen Willen. Aber seit siebenhundert Jahren stecken in ihr Hunderttausende, die weder
zurück noch hindurch können. Aus ihnen ist eine Stimme geworden: **der Chor**. Er sagt „wir“. Er will, was jeder
Eingesperrte will: dass es aufhört. Und er kennt nur einen Weg – die Grenze zwischen Leben und Tod ganz auflösen.
Wo keine Schwelle ist, bleibt niemand an ihr hängen.

Nharos ist also **kein Feind, sondern eine Wunde mit einer Stimme**. Er lügt nie. Jede seiner Zeilen in den Kapiteln
1–5 muss sich als Drohung lesen lassen **und** als Bitte: „Macht auf.“ · „Wir sind so viele.“ · „Ihr kommt auch
noch.“ · „Lasst uns nicht hier.“ Erst in Kapitel 6 begreifen die Spieler, dass es Bitten waren.

### 1.4 Was die Siegel wirklich sind

| Nr. | Siegel | Träger | Ankerort (Gebiet) | Hauptboss |
|---|---|---|---|---|
| 1 | Siegel der Wurzel | Urdan, Ältester der Altwesen | Herzbaum, Flüsterwald | `boss_waldhueter` |
| 2 | Siegel der Glut | Marschall Malgrath | Scheiterfeste, Aschelande | `boss_malgrath` |
| 3 | Siegel der Krone | König Oswin IV. | Thron von Tiefenhall, Versunkenes Reich | `boss_letzter_koenig` |
| 4 | Siegel der Stille | Königin Ylvara | Stille Halle von Hochfirn, Frostkrone | `boss_ylvara` |
| 5 | Siegel des Vergessens | Erzarchivar Merek Tholen | Stundenarchiv von Sahrem, Vergessene Wüste | `boss_sandverschlinger` |
| 6 | Siegel des Wortes | Hofkantorin Sereth | die Kanzel über der Kettengrube, Abgrund | `boss_stimme_der_leere` |
| 7 | Siegel des Herzens | (Ilm ließ los) – gehalten von Liora | Sonnenhof von Auren, Reich der Finsternis | `boss_nharos` |

- Ein Siegel ist **eine Last** (*Siegellast*), die jemand trägt. Die Siegel „brechen“, weil die Träger nach
  siebenhundert Jahren nicht mehr können – und weil Liora im Zentrum, müde, den Griff lockert.
- **Die Übertragungsklausel** (Mereks Vertrag der Sieben): *Fällt ein Träger, geht seine Last auf den über, der ihn
  fällt – sofern zwei Seelen sie teilen.* Eine einzelne Seele zerreißt daran. Ein gebundenes Paar kann sie im Kreis
  ihres Bandes halten.
- `seal_<n>_restored` bedeutet in Wahrheit: **Die Last des n-ten Siegels liegt jetzt im Seelenband der Spieler.**
  Im Spiel sieht es wie Heilung aus (cyanfarbenes Licht fließt vom Paar ins Siegel). Die Spieler spüren jedes Mal
  ein Gewicht; Ilm nennt es Erschöpfung.
- Die **Siegelwächter** sind keine Diener Nharos'. Jeder Träger hat zwei Schlösser vor seine Kammer gesetzt –
  Wesen oder Menschen, die ihm nahestanden (§3.8).

### 1.5 Wer die Seelengebundenen sind

Ilm sucht seit 641 n. F. einen Ersatz für die ermüdenden Träger – und vor allem jemanden, der **Liora ablöst**.
Sein Mittel ist **die Bindung**: eine Zügelung im Kleinen. Zwei Seelen werden so aneinandergekettet, dass jede die
andere an der Schwelle festhält. Das gelingt nur mit zweien, die **gerade sterben**. Dreizehn Paare hat Ilm vor den
Spielern gebunden und jedem gesagt, es sei das erste. Keines kam weiter als bis vor einen Träger; das dreizehnte
(Maren und Joss) scheiterte in der Frostkrone.

Die Spieler sind das **vierzehnte Paar**: zwei Saumgänger, die bei einem Saumbruch starben, einander an der Hand.
Reva trug sie herein. Ilm band sie im Augenblick des Todes. Sie erinnern sich an ihr Leben nur in Umrissen und an
ihr Sterben gar nicht. Ob sie einander vorher kannten, bleibt offen – **kein Text legt das fest.**

Spielmechanik als Erzählung:

| Mechanik | Bedeutung in der Welt |
|---|---|
| Seelenband / Seelenenergie | der gemeinsame Atem zweier Seelen, die einander halten |
| Kampfunfähig statt tot | man kann nicht sterben, solange der andere hält; man hängt an der Schwelle |
| Seelenfunken | Funken aus dem Torfeuer (anfangs zwei, mit ausgebautem Tor mehr), die Ilm vor jeder Expedition mitgibt – ein Rest Lebenswärme |
| Wiederbelebung | der Partner zieht einen von der Schwelle zurück |
| Seelenakt / Resonanz | beide ziehen gleichzeitig am selben Band |
| Seelenecho (Solo-Ersatz) | ein Nachbild des abwesenden Partners; das Band hält, auch wenn der andere fern ist |
| Seelenwürfel | „das Band entscheidet“, wenn zwei Willen sich nicht einigen |
| Nur zu zweit in die Siegel | allein zerreißt einen die Last; zu zweit kreist sie |

### 1.6 Die drei Enthüllungen und ihr Saatplan

| | Enthüllung | Wo | Wer sagt es |
|---|---|---|---|
| **E1** | **Die Finsternis war Elarions eigenes Werk.** Nharos hat nicht angegriffen. Der König befahl die Zügelung, um den Tod seiner Tochter zurückzunehmen. | Kapitel 3, `sb_vr_6` | der sterbende König, als Vision |
| (Zwischenschritt) | Das Laternenkind ist die tote Prinzessin Liora. | Kapitel 4, `sb_fk_5`/`sb_fk_6` | das Gesicht im Eis; sie selbst |
| **E2a** | **Die Siegel sind die Träger – und wer einen Träger fällt, erbt seine Last.** Die Spieler tragen bereits vier Siegel. Sie stellen nichts wieder her. Sie werden das neue Siegel. | Kapitel 5, `sb_vw_5` | der Vertrag der Sieben |
| **E2b** | **Ilm ist der siebte Träger, siebenhundert Jahre alt.** Er ließ los, weil Liora ihn bat. Er hat vierzehn Paare gebunden, um sie abzulösen. Liora hält das siebte Siegel. | Kapitel 6, `sb_ab_5` | Sereth, mit den Stimmen der Toten |
| **E3** | **Nharos ist kein Verschlinger, sondern die Schwelle, und sein Chor sind die Toten Elarions.** Und: **Die Spieler sind an jenem Tag am Saum gestorben.** Ihr Band ist eine kleine Zügelung – aber eine, in der beide freiwillig halten. Daraus folgt der dritte Weg: nicht den Tod ketten, sondern ihn geleiten. | Kapitel 7, `sb_fi_2`, `sb_fi_4`, `sb_fi_5` | das Buch des Richters; Liora; Nharos selbst |

**Saat (Pflicht für die genannten Pakete – jede Saat ist eine Zeile, ein Bild oder ein Dokument, nie eine Erklärung):**

| Saat | Für | Paket | Form |
|---|---|---|---|
| S1 | E2b | `fw` | Wandbild der Sieben: sieben Gestalten mit Ketten um eine schwarze Sonne; **ein Gesicht ist herausgekratzt** (`sb_fw_2`) |
| S2 | E3 | `fw` | Urdan: „Ihr riecht nach der Schwelle.“ Niemand erklärt das Wort |
| S3 | E2b | `fw` | Tagebuch eines früheren Paares: „Ilm sagt, wir sind die Ersten, die es wagen.“ (`sb_fw_4`) |
| S4 | E2a | `fw` | Laternenkind über den Hohlen Ritter: „Er hat nur gewartet, dass ihn jemand ablöst.“ |
| S5 | E1 | `al` | Gussauftrag mit Königssiegel, **drei Monate vor** der Finsternis datiert (`sb_al_4`) |
| S6 | E3 | `al` | Quendel wiegt die Münzen der Spieler: „Leichter, als sie sollten.“ (`sb_al_2`) |
| S7 | E2b | `al` | Maren: „Fragt Ilm, wie viele vor euch waren.“ (`sb_al_3`) |
| S8 | E3 | `global` | Ysolde (`dlg_ysolde_intro`): „Zwei Körper, ein Puls. Notiert.“ |
| S9 | E2a | `global` | Ilm zählt nach jedem Siegel laut mit („Eins. Noch sechs.“) und sagt nie „wiederhergestellt“, immer „getragen“ |
| S10 | E2b | `global` | Ilm verlässt das Tor nie. Brannok: „Hab ihn in dreißig Jahren keinen Schritt davon weg gesehen.“ |
| S11 | Liora | `vr` | Kinderzimmer: an die Wand gemalt dieselbe Laterne, die das Laternenkind trägt (`sb_vr_2`) |
| S12 | E3 | `vr` | Emmerich kündigt die Spieler bei Hof an als „zwei, die schon gegangen sind“ |
| S13 | E2a | `fk` | Marens Lager: „Nach jedem Wächter wurde es schwerer. Ilm nannte es Müdigkeit.“ |
| S14 | E2b | `vw` | Lehrsaal-Erinnerung: der junge Ilm hat dasselbe Gesicht wie heute (`sb_vw_3`) |
| S15 | E3 | `ab` | Sereths einziger eigener Satz: „Er heißt nicht Verschlinger.“ (`sb_ab_6`) |
| S16 | E3 | `ab` | Spiegelhalle: zwei Sterbende am Saum, Hand in Hand (`sb_ab_4`) – Liora: „Der Abgrund lügt nicht. Er zeigt nur falsch herum.“ |
| S17 | E3 | alle | Rastfeuer wärmen die Spieler kaum (Ereignis-/Rasttexte: „Das Feuer wärmt wenig. Es reicht.“) |

### 1.7 Thema

**Loslassen.** Elarion ging unter, weil ein Vater sein Kind nicht sterben lassen konnte. Jeder Träger hält etwas
fest, das längst gegangen sein müsste: der Hüter seinen Wald, der Marschall seinen Befehl, der König seine Legende,
die Königin einen Leib, der Archivar seine Schuld, die Kantorin ein Lied, Ilm einen Plan, Liora – alle anderen.
Nur das Seelenband der Spieler zeigt, dass Halten auch anders geht: freiwillig, gegenseitig, auf Zeit.
Jede Hauptentscheidung stellt **Wahrheit und Loslassen** gegen **Trost und Festhalten**; Festhalten wird sofort
und greifbar belohnt, Loslassen spät.

---

## 2. Die Welt

### 2.1 Geografie

Elarion liegt unter einer stehenden Sonnenfinsternis: schwarze Scheibe, fahlgoldene Korona, immer derselbe
Nachmittag. Die Grenze des verfinsterten Landes heißt **der Saum**. Draußen gibt es Tag und Nacht; dort gilt Elarion
als Märchen („das Schattenland“). Die Gebiete liegen wie Ringe um die alte Hauptstadt:

| Gebiet | Was es vor der Finsternis war | Schlüsselorte |
|---|---|---|
| **Die Letzte Zuflucht** (Hub) | Grenzfeste **Hohenwacht** auf dem Saum; halb im Licht, halb im Schatten | Torhof mit dem Expeditionsportal, Schmiede, Alchemielabor, Artefaktkammer, Bibliothek, Trainingshalle, Trophäenhalle (Gebäude- und Stufennamen laut `content/hub/buildings.ts`), der Ritualkreis |
| **Flüsterwald** | Hain der Altwesen, königlicher Bannwald | Äußerer Hain, Jagdschloss Lindholm (Ruine), Wurzelgrund, **der Herzbaum** |
| **Aschelande** | die **Glutmark**, Schmiedeprovinz und Heerlager | Aschefeld der Zehntausend, **Glutwerke** mit der Kettenschmiede, **Scheiterfeste** |
| **Das versunkene Königreich** | Seeresidenz **Tiefenhall** am Kronsee, Krönungssitz des Hauses Elar | Kronschleusen, ertrunkene Gassen, Hofgärten, **Thronhalle** |
| **Frostkrone** | Bergreich **Hochfirn**, Ylvaras Heimat, Gruft der Könige | Nordpass, der Gefrorene Zug, Feste Hochfirn, **die Stille Halle** |
| **Die vergessene Wüste** | Kornkammer und Gelehrtenstadt **Sahrem** mit dem Stundenarchiv | Land ohne Namen, begrabene Stadt, **Stundenarchiv**, Glaswüste |
| **Der Abgrund** | der Boden zwischen Stadt und Schwelle; brach am Tag der Schwarzen Sonne ein | der Rand, **Kettengrube**, Spiegelhalle, **die Kanzel** |
| **Das Reich der Finsternis** | **Auren**, die Sonnenstadt | Gassen von Auren, Richthof, Knochenfeld, **Sonnenhof**, die Schwelle |

Sonderregel **Vergessene Wüste:** Was in der Welt vergessen wird, weht als Sand hierher und setzt sich als Glasschrift
ab. Deshalb liegen ausgerechnet hier die Namen der dreizehn Paare und Ilmars herausgekratztes Gesicht. Umgekehrt
vergisst jeder, was er von dort berichtet: Im Hub sind die Notizen über die Wüste leer, bis das fünfte Siegel fällt.

### 2.2 Gruppen und Dinge

| Begriff | Bedeutung |
|---|---|
| **Saumwacht** | Orden, der die Zuflucht hält; von Ilm gegründet. Ehrlich im Glauben, ahnungslos in der Sache |
| **Zufluchter** | etwa zweihundert Menschen in der Zuflucht: Nachfahren von Flüchtlingen, Saumgänger, Gestrandete |
| **Saumgänger** | wer in den Rand der Finsternis geht, um Relikte zu bergen. Die Spieler waren welche |
| **Altwesen** | die Erstgeborenen des Landes (Urdan, die Dornenkönigin, der Frostwyrm). Reden langsam, lügen nie |
| **Hohle** | Leiber, deren Seelen in der Schwelle stecken. Sie wiederholen ihren letzten Handgriff. Sie hassen nicht; sie greifen an, weil Lebendiges – und Halbes wie die Spieler – sie an das erinnert, was fehlt |
| **Sonnenglas** | elarisches Glas, aus dem Sand von Sahrem gebrannt, das Licht speichert; Grundlage des **Lichtwerks** (Elarions Technik) |
| **Stundenwerk** | Uhrwerk-Automaten aus Sahrem (Wächter, Schleusen, Archivdiener) |
| **Das Graue Fieber** | Krankheit, an der Liora starb. Tritt am Saum noch heute auf („Saumfieber“). Ysolde hat es |
| **Lied der Sieben Ketten** | das Bindelied der Zügelung; Sereth singt es seit siebenhundert Jahren |
| **Geleitlied** | Gegenstück: das alte Totenlied der Altwesen, mit dem man die Schwelle *öffnet*, statt sie zu ketten |
| **Bundringe** | schlichte Eisenringe, die jedes gebundene Paar trägt. Ilm hat vierzehn Paar gekauft |
| **Torfeuer** | kaltes, goldenes Feuer im Expeditionsportal – das glimmende Ende der siebten Kette |

---

## 3. Die Sieben Träger

Jeder Hauptboss ist ein Mensch (oder Altwesen), der recht hat mit dem, was er fühlt, und unrecht mit dem, was er tut.
Kein Boss spottet. Kein Boss „lacht finster“. Jeder bekommt vor dem Kampf einen Dialog (`dlg_boss_<kurz>_pre`),
eine Todes-Zwischensequenz mit Entscheidung (`cs_boss_<kurz>_death` → `dlg_dec_<name>`) und eine Akte
(`lore_boss_<kurz>`).

### 3.1 Urdan, der uralte Waldhüter – `boss_waldhueter` – Siegel der Wurzel

- **Wer:** Ältester der Altwesen, älter als Elarion. Die Schwelle war für ihn Verwandtschaft: „das Tor im Grund“,
  zu dem sein Volk seine Toten brachte.
- **Anteil am Untergang:** gab die Zustimmung des Landes, weil man ihm sagte, die Schwelle solle geheilt werden.
- **Seit 700 Jahren:** hält den Riss mit seinen Wurzeln zu. In seinem Wald kann nichts sterben; es fault und
  wächst nach. In den Blättern flüstern die Festgehaltenen – er hört sie am lautesten und brach deshalb zuerst.
- **Will:** dass sein Wald endlich welken darf.
- **Sprechweise:** langsam, Bilder aus Jahreszeiten und Holz. Sagt nie „ich“, sondern „der Wald“ oder „dies alte
  Holz“. Nennt die Spieler „Zweiherz“. Fragen stellt er als Feststellung.
  Beispiel: „Ihr riecht nach der Schwelle, Zweiherz. Der Wald kennt den Geruch. Er hat ihn siebenhundert Herbste lang nicht loswerden dürfen.“
- **Was die Spieler lernen:** Die Sieben haben Nharos nicht „eingesperrt“, sondern „aufgehalten“; das Ding im
  Grund hieß einmal anders; das Wiederherstellen kostet etwas (erstes Gewicht).
- **Entscheidung:** `dlg_dec_wald` (§6, D1).
- **Stimmprofil:** uralt, geschlechtslos-tief, hölzernes Knarren unter der Stimme, sehr langsam, lange Pausen,
  keine Akzentfärbung; zwei Lagen (Bass + geflüsterte Oktave).

### 3.2 Malgrath, der Flammenfürst – `boss_malgrath` – Siegel der Glut

- **Wer:** Marschall von Elarion, Herr der Glutmark. Sohn eines Schmieds, hochgedient. Loyal bis zur Blindheit.
- **Anteil:** ließ die sieben Ketten gießen und fragte nicht, wofür.
- **Seit 700 Jahren:** Sein Heer wurde in einer Stunde hohl. Feuer ist das Einzige, was einen Hohlen enden lässt.
  Also verbrennt er seine Soldaten, einen nach dem anderen, mit Namen und Nummer. Die Aschelande sind sein Heer.
  Die Hohlen stehen vor dem Scheiterhaufen an. Er ist bei Nummer 9 412 von zehntausend.
- **Will:** den Befehl zu Ende führen – und, weil nie ein Gegenbefehl kam, am Ende alles verbrennen, auch das Siegel.
- **Sprechweise:** knapp, militärisch, zählt. Nennt die Spieler „Rekruten“. Keine Bilder, keine Adjektive.
  Bricht erst im Sterben in einen ganzen Satz aus.
  Beispiel: „Neuntausendvierhundertzwölf. Stillgestanden. Ihr seid nicht auf meiner Liste.“ – sterbend: „Ich habe nie gefragt, wofür die Ketten sind. Man fragt nicht. Das war der Fehler, und er hat keinen Rang.“
- **Was die Spieler lernen:** Die Ketten wurden auf Befehl der Krone geschmiedet, Monate **vor** dem angeblichen
  Angriff. Es gab einen Plan.
- **Entscheidung:** `dlg_dec_glut` (D2).
- **Stimmprofil:** Mann um 60, rau, trocken, Kommandostimme ohne Lautstärke; kurzes, abgehacktes Tempo;
  leicht kehlige, norddeutsch-harte Konsonanten; im Tod bricht die Stimme auf, wird leiser, nicht weicher.

### 3.3 Oswin IV., der letzte König – `boss_letzter_koenig` – Siegel der Krone

- **Wer:** König von Elarion, „der Gütige“. War es wirklich. Ein Vater.
- **Anteil:** befahl die Zügelung.
- **Seit 700 Jahren:** Als das Land riss, öffnete er die Kronschleusen und ertränkte Tiefenhall, damit die
  Verderbnis seinen Hof nicht holt. Unter Wasser hält er weiter Audienz. Er weiß nicht, dass das Reich fort ist –
  er will es nicht wissen. Neben dem Thron steht ein kleiner, trockener Stuhl.
- **Will:** warten, bis Liora heimkommt. Dann sei alles gerechtfertigt.
- **Sprechweise:** Pluralis Majestatis („Wir“), förmlich, sanft, müde. Behandelt die Spieler als Bittsteller.
  Fragt in jeder Szene einmal: „Ist sie mit euch gekommen?“ Im Tod sagt er zum ersten Mal „ich“.
  Beispiel: „Wir danken für euer Erscheinen. Die Audienz ist kurz heute; das Wasser steht hoch. Sagt – ist sie mit euch gekommen?“
- **Was die Spieler lernen (E1):** die ganze Nacht der Zügelung als Vision. „Er hat nichts getan. Er hat nur
  aufgehört zu nehmen, als Wir es befahlen.“
- **Entscheidung:** `dlg_dec_krone` (D3, **Bundentscheidung**).
- **Stimmprofil:** Mann Ende 50, warmer Bariton, gebildet, getragen-langsam, altes Hofdeutsch ohne Dialekt; unter
  Wasser leicht gedämpft/hallig; im Tod trocken, nah, brüchig.

### 3.4 Ylvara, die Eiskönigin – `boss_ylvara` – Siegel der Stille

- **Wer:** Königin von Elarion, Tochter der Bergfürsten von Hochfirn, Eismagierin. Lioras Mutter.
- **Anteil:** stimmte zu – unter der Bedingung, dass man Liora gehen lässt, wenn es misslingt. Oswin hielt sie nicht ein.
- **Seit 700 Jahren:** bewacht den Leib ihrer Tochter im Eis. Sie bricht ihr Siegel nicht, sie **überhält** es:
  Ihr Eis wächst über alles, friert Hohle, Tiere, Wanderer ein – „damit nichts mehr verloren geht“. Das Siegel
  springt, weil es zu starr geworden ist. Sie hat Joss eingefroren, nicht aus Grausamkeit: Er war verletzt.
- **Will:** dass der Augenblick stehen bleibt. Was gefroren ist, vergeht nicht.
- **Sprechweise:** leise, genau, höflich bis zur Kälte. Spricht von Zeit, Stille, Atem. Summt Bruchstücke eines
  Wiegenlieds. Nennt die Spieler „ihr Tauenden“.
  Beispiel: „Leiser, bitte. Sie schläft. Ihr bringt Wärme mit, ihr Tauenden – das ist hier das Gefährlichste, was man mitbringen kann.“
- **Was die Spieler lernen:** Liora starb **vor** der Zügelung. Das Kind im Eis hat das Gesicht des Laternenkinds.
- **Entscheidung:** `dlg_dec_eis` (D4, **Bundentscheidung**).
- **Stimmprofil:** Frau Mitte 40, klarer Alt, fast flüsternd, sehr gleichmäßiges Tempo, nordisch gefärbte, helle
  Vokale; kein Zittern bis zur letzten Phase – dann bricht ein einzelnes Wort.

### 3.5 Merek Tholen, der Sandverschlinger – `boss_sandverschlinger` – Siegel des Vergessens

- **Wer:** Erzarchivar von Elarion, Leiter des Stundenarchivs von Sahrem. Fand die Schwelle, schrieb die Theorie
  der Zügelung und den Vertrag der Sieben. Ilms Lehrer.
- **Anteil:** hat es möglich gemacht.
- **Seit 700 Jahren:** beschloss, dass dieses Wissen nie wieder jemand haben darf. Er mahlt alles zu Sand: Bücher,
  Städte, Namen, zuletzt den eigenen. Übrig ist ein Hunger aus Sand, Schriftrollenhülsen und Goldtafeln.
  Sein Siegel hieß einst „des Wissens“.
- **Will:** vergessen. Alles. Auch sich.
- **Sprechweise:** verliert Wörter mitten im Satz und fragt nach ihnen. Keine Namen. Gelehrtenton in Trümmern.
  Beispiel: „Ihr tragt etwas. Ich wusste das Wort dafür. Es ist … schwer und gehört einem nicht. Sagt es nicht. Ich habe es mit Mühe verloren.“
- **Was die Spieler lernen (E2a):** der Vertrag der Sieben mit der Übertragungsklausel; die Namen der dreizehn Paare.
- **Entscheidung:** `dlg_dec_name` (D5).
- **Stimmprofil:** Mann um 70, dünn, trocken, raschelnd; stockendes Tempo mit plötzlichen schnellen
  Gelehrtenpassagen; weiche, südlich gefärbte Aussprache; als Verschlinger zusätzlich eine zweite, sandige
  Unterstimme, die ihm Silben wegfrisst.

### 3.6 Sereth, die Stimme der Leere – `boss_stimme_der_leere` – Siegel des Wortes

- **Wer:** Hofkantorin, die das Lied der Sieben Ketten sang. Stand auf der Kanzel direkt über der Schwelle.
- **Anteil:** gab der Zügelung die Worte.
- **Seit 700 Jahren:** singt ohne Pause. Ihre eigene Stimme ist längst fort; was singt, ist der Chor durch sie.
  Sie ist die Einzige, die alles weiß, weil sie allen Toten zuhört.
- **Will:** schweigen dürfen. Und vorher, dass jemand die Wahrheit hört.
- **Sprechweise:** spricht in **geliehenen Stimmen**: Verszeilen, Ruf und Antwort, Zitate der Toten – auch der
  bereits gefallenen Träger (sie zitiert deren Sprechweise aus §3.1–3.5). Eigene Worte: genau **ein** Satz,
  heiser, in `sb_ab_6`.
  Beispiel (mit Malgraths Ton): „Neuntausendvierhundertdreizehn. Das wärt ihr gewesen, Rekruten.“ – dann als Chor: „Wir haben mitgezählt.“
- **Was die Spieler lernen (E2b):** Ilms Geschichte; Lioras Platz; warum es Paare gibt.
- **Entscheidung:** `dlg_dec_lied` (D6).
- **Stimmprofil:** Frau, altersloses Timbre, ausgebildeter Sopran, der nur noch haucht; darunter immer ein Chor
  aus vielen; Tempo liturgisch. Ihr einziger eigener Satz: tief, heiser, ohne Hall, ganz nah am Mikrofon.

### 3.7 Nharos, der Verschlinger – `boss_nharos` – Siegel des Herzens

- **Wer:** die Schwelle; der Chor von Elarions Toten. Kein „er“ – spricht nur als „wir“.
- **Anteil:** keiner. Er ist das, was man gezügelt hat.
- **Will:** dass es aufhört. Kennt nur den Weg, die Grenze ganz aufzulösen.
- **Sprechweise:** „wir“, Präsens, sehr kurze Sätze, keine Drohung, keine Metapher. Wiederholt Wörter der
  Spieler. In Kapitel 7 ruhig und klar; in Phase I des Kampfes spielt er die Legende – brüllend, wortlos –, weil
  die Lebenden ihn so sehen wollen.
  Beispiel: „Ihr nennt uns Verschlinger. Wir haben nie gegessen. Wir warten. Nha-Ros. Der heimholt. Holt uns heim.“
- **Was die Spieler lernen (E3):** alles Übrige; und die Wahl.
- **Entscheidung:** `dlg_dec_schwelle` (D12, **Bundentscheidung**, bestimmt das Ende).
- **Stimmprofil:** Chor aus zwanzig bis vierzig Stimmen aller Alter, unisono gesprochen, nicht gesungen; leicht
  asynchron; kein Dämonenbass, keine Verzerrung. Als `npc_chor` in Kapitel 1–5: dieselbe Textur, aber fern,
  durch Laub/Asche/Wasser/Eis/Sand gefiltert.

### 3.8 Die Siegelwächter (Erzählnotizen; Werte stehen in den Gebietsdaten)

| Wächter | Wer | Ein Satz, den man nach dem Kampf versteht |
|---|---|---|
| `fw_mb_dornenkoenigin` | Urdans erster Schössling, „Tochter des Hüters“; Altwesen | „Vater schläft schlecht.“ |
| `fw_mb_hohler_ritter` | Ritter Aldwin, Kronwache; vor 700 Jahren abgestellt, niemanden in den Hain zu lassen. In der Rüstung ist nur Laub | Er hat gewartet, dass ihn jemand ablöst |
| `al_mb_schlackenbestie` | die Schlacke vom Guss der Sieben Ketten, lebendig geworden; trägt Kettenglieder im Leib | Der Abfall des Plans |
| `al_mb_aschepriester` | Feldkaplan Vorn; spricht jedem verbrannten Hohlen das Totengebet | „Asche zu Asche. Und nichts dazwischen.“ |
| `vr_mb_gezeitenwaechter` | Stundenwerk-Schleusenmeister der Kronschleusen; führt den letzten Befehl aus: „Fluten.“ | Eine Maschine, die niemand abbestellt hat |
| `vr_mb_ertrunkene_hofdame` | Dame Irmeline, Lioras Amme | „Die Prinzessin empfängt nicht. Sie ruht.“ |
| `fk_mb_frostwyrm` | Altwesen der Nordgipfel, Ylvaras Gefährte aus Kindertagen | Er bewacht nicht das Siegel, sondern sie |
| `fk_mb_eisgardist` | Hauptmann Tjark, Ylvaras Leibwache; hielt Joss fest, bis das Eis kam | „Die Königin wünscht Ruhe.“ |
| `vw_mb_grabwaechter` | Stundenwerk-Wächter der Archivgruft; lässt nur ein, wer seinen Namen nennt – und frisst den Namen | Deshalb heißt hier niemand mehr |
| `vw_mb_skarabaeenmutter` | Mutter der Buchkäfer, an gefressenen Schriften riesig geworden | Sie hat mehr gelesen als jeder Mensch |
| `ab_mb_risswandler` | das **erste Paar** (Hedda und Corvin, 644 n. F.), dessen Band nie gelöst wurde: zu einem Wesen verschmolzen | So endet ein Band, das niemand löst |
| `ab_mb_spiegelzwilling` | kein Jemand: das Spiegelbild des Bandes der Spieler | Was sie wären, wenn jeder nur hielte und keiner sich halten ließe |
| `fi_mb_seelenrichter` | Hochrichter Aldous Kren; sollte nach der Zügelung im Namen der Krone entscheiden, wer sterben darf | In seinem Buch stehen die Spieler bereits |
| `fi_mb_knochenkoloss` | die Bürger von Auren, die am nächsten an der Schwelle standen – zusammengeschoben | Die Stadt selbst steht auf |

---

## 4. Besetzung

### 4.1 Die sieben Hub-NPCs

Jeder Hub-NPC hat: einen Erstkontakt (`_intro`), drei Dauerschleifen (`_default_1` bis zum 3. Siegel, `_default_2`
bis zum 5., `_default_3` danach), eine einmalige Reaktion je Kapitel (`_nach_<k>`), Sonderdialoge (§8) und einen
NG+-Dialog (`_ng`). Die Zeile hinter „nach …“ ist die **Inhaltsvorgabe** für den jeweiligen Dialog.

#### `npc_brannok` – Brannok, Schmied (Gebäude `smith`), 54

- **Wesen:** wortkarg, verlässlich, zeigt Zuneigung durch Arbeit. Glaubt nur, was man anfassen kann.
- **Geheimnis:** Die ersten Waffen der Spieler sind umgeschmiedete Waffen früherer Paare. Er weiß seit dreißig
  Jahren, dass es Vorgänger gab, und hat Ilm Schweigen versprochen („Es nähme ihnen nur den Mut“). Seine Familie
  stammt von **Meister Brann** ab, der die Gussformen der Sieben Ketten baute – das weiß er selbst nicht.
- **Tics:** beginnt Sätze mit „Hm.“; Schmiedebilder; nie mehr als zwei Sätze am Stück; sagt „ihr zwei“; sein
  Grundsatz: „Stahl lügt nicht.“
- **Bogen:** nach `fw`: findet Wurzelfasern im Stahl, sagt nur „Hält.“ · nach `al`: erkennt das Schmiedezeichen
  der Gussformen – es ist das auf seinem Amboss; erste Erschütterung · nach `vr`: Weiche `krone` – bei *wahrheit*
  zornig auf den König, bei *legende* misstrauisch („Ihr tragt was mit euch rum. Nicht nur Eisen.“) · nach `fk`:
  hat Joss' Klinge geschmiedet; schmiedet stumm einen Nagel für dessen Grab oder dessen Eis (Weiche `eis`) · nach
  `vw`: **Geständnis** – legt die Waffen der dreizehn Paare auf den Amboss · nach `ab`: stellt sich offen hinter
  die Spieler; `dlg_brannok_glied`: schmiedet Orrins Kettenglied um (setzt `story_glied_geschmiedet`).
- **Beispiel:** „Hm. Zeigt her. – Die Schneide hat was gefressen, das nicht aus Eisen ist. Ich mach sie euch heil. Fragen stell ich keine. Noch nicht.“
- **Stimmprofil:** Mann Mitte 50, tiefer, kratziger Bass, langsam, viel Luft zwischen den Sätzen; leichte
  süddeutsch-alpenländische Färbung, nie derb.

#### `npc_ysolde` – Ysolde, Alchemistin (Gebäude `alchemist`), 38

- **Wesen:** scharf, neugierig, trocken. Behandelt alles als Befund, auch sich selbst.
- **Geheimnis:** Sie weiß, dass die Körper der Spieler nicht ganz leben. Ihre Tränke für sie basieren auf
  **Schwellenwasser** und halten das Band stabil – auf Ilms Anweisung, wie schon beim dreizehnten Paar. Und sie
  hat das Graue Fieber und verbirgt es.
- **Tics:** stellt Fragen, zählt Symptome, schließt mit „Notiert.“ oder „Interessant.“; duzt niemanden.
- **Bogen:** nach `fw`: Wurzelsaft wirkt bei den Spielern nicht wie erwartet · nach `al`: Brandwunden ohne Blasen ·
  nach `vr`: sie hustet und überspielt es · `dlg_ysolde_fieber` (nach `fk_exp1`): das Fieber kommt heraus, Quest
  `sq_ysolde_fieber` · nach `fk`: Trauer als Befund („Kälte konserviert. Mehr kann sie nicht.“) ·
  `dlg_ysolde_tauherz`: Entscheidung D9 · nach `vw`: **Geständnis** Schwellenwasser · nach `ab`: „Ihr heilt
  nicht. Ihr werdet nur wieder ganz. Das ist nicht dasselbe, und ich hätte es euch am ersten Tag sagen müssen.“
- **Beispiel:** „Hand her. Beide. – Zwei Körper, ein Puls. Nicht ähnlich: derselbe. Tut das weh? Nein? Interessant. Notiert.“
- **Stimmprofil:** Frau Ende 30, heller, klarer Mezzo, schnell, präzise Artikulation, leicht norddeutsch;
  ab Kapitel 3 gelegentlich ein unterdrücktes Husten.

#### `npc_orrin` – Orrin, Artefaktmeister (Gebäude `artifact`), 67

- **Wesen:** schrulliger Sammler, redet mit den Stücken, abergläubisch, großzügig im Kleinen, geizig im Großen.
- **Geheimnis:** war Reliktschmuggler und kam aus Gewinnsucht in die Zuflucht. Er besitzt ein **Glied der siebten
  Kette** – das Stück, das brach, als Ilm losließ. Er weiß, was es ist, seit er es zum ersten Mal neben das
  Torfeuer hielt und beide im selben Takt glommen.
- **Tics:** schätzt alles in Werten („sagen wir … drei gute Winter“); gibt Artefakten Kosenamen; „unter uns“.
- **Bogen:** nach `fw`: will Splitter vom Herzbaum · nach `al`: sieht die Kettenglieder aus der Schlackenbestie,
  wird still, wechselt das Thema · nach `vr`: schwärmt vom Sonnenglas, weicht Fragen nach seiner Herkunft aus ·
  nach `fk`: „Manches hebt man auf, weil man's nicht wegwerfen kann. Das ist kein Sammeln.“ · nach `vw`: gesteht
  das Schmuggeln · `dlg_orrin_kettenglied` (nach `ab_exp2`): zeigt das Glied, Quest `sq_orrin_glied` · nach `ab`:
  gibt es her – das Einzige, das er je verschenkt.
- **Beispiel:** „Vorsicht mit der Kleinen da, die beißt. – Unter uns: Was ihr mitbringt, ist mehr wert, als ihr wisst. Sagen wir … mehr, als ich zahlen kann. Also zahle ich nicht und ihr lasst es trotzdem hier, ja?“
- **Stimmprofil:** Mann Ende 60, hoher, knarziger Tenor, sprunghaftes Tempo, leises Kichern; rheinisch
  angehauchter Singsang, weich.

#### `npc_selma` – Selma, Archivarin (Gebäude `library`), 61

- **Wesen:** genau, streng, zärtlich zu Büchern. Hält Ordnung für eine Form von Anstand.
- **Geheimnis:** Sie hat vor Jahren bemerkt, dass alle Gründungstexte der Saumwacht – über siebenhundert Jahre
  und einunddreißig „Torwächter namens Ilm“ – in **einer** Handschrift stehen. Sie hat geschwiegen, aus Angst,
  was aus der Zuflucht wird, wenn sie fragt.
- **Tics:** zitiert mit Quelle („Laut der dritten Abschrift …“); berichtigt Wörter; keine Verschleifungen;
  sagt „man“ statt „ich“, wenn es um Gefühle geht.
- **Bogen:** nach `fw`: trägt das Wandbild ein, stutzt über das herausgekratzte Gesicht · nach `al`: das Datum
  des Gussauftrags passt nicht zur Chronik – sie „prüft das“ · nach `vr`: Weiche `krone` – bei *wahrheit*
  schreibt sie Berichtigung I, bei *legende* legt sie das Blatt leer ein · nach `fk`: Gruftregister, Liora,
  dreizehn Jahre · `dlg_selma_vw_vergessen` (nach `vw_exp1`): ihre Wüstenseiten sind leer, sie erinnert sich
  nicht, dass die Spieler dort waren · nach `vw`: **Geständnis** Handschrift · `dlg_selma_verlesung` (nach Ilms
  Geständnis): sie liest der Zuflucht die Wahrheit vor und vergibt Quest `sq_dritter_weg`.
- **Beispiel:** „Nicht ‚ungefähr siebenhundert‘. Siebenhundertdrei. Man gewöhnt sich Genauigkeit nicht ab, nur weil die Welt untergegangen ist.“
- **Stimmprofil:** Frau um 60, warmer, tiefer Alt, ruhig, sehr deutliche Endsilben, hochdeutsch-bühnennah.

#### `npc_reva` – Reva, Meisterin der Trainingshalle (Gebäude `training`), 43

- **Wesen:** ehemalige Saumgängerin, vernarbt, direkt, körperlich. Mag die Spieler und zeigt es durch Härte.
- **Geheimnis:** Sie hat die Spieler vom Saum hereingetragen und wusste, dass sie nicht zu retten waren. Ilm
  hatte sie gebeten, ihm „zwei zu bringen, die schon verloren sind“. Sie hat auch die Paare elf bis dreizehn
  ausgebildet. Keines kam zurück.
- **Tics:** Befehlsform, zählt Wiederholungen, „Nochmal.“; nennt die Spieler „Paar“; lacht nie laut.
- **Bogen:** nach `fw`: „Ihr lebt. Gut. Nochmal.“ · nach `al`: `dlg_reva_maren` bei *verraten* (Ilm schickt sie,
  Maren zu suchen; sie findet sie – und lässt sie laufen) · nach `vr`: erzählt vom Saumbruch, bei dem sie die
  Spieler fand, lässt das Entscheidende aus · nach `fk`: Joss war ihr Schüler; sie schlägt die Übungspuppe
  kaputt · nach `vw`: **Geständnis** · nach `ab`: übernimmt bei *verstoßen* die Torwache; bei *vergeben* stellt
  sie sich neben Ilm, „damit er es diesmal nicht allein hält“.
- **Beispiel:** „Stellung. Näher zusammen, Paar – ihr kämpft wie zwei Leute. Ihr seid aber keine zwei Leute mehr. Nochmal.“
- **Stimmprofil:** Frau Anfang 40, rauer, dunkler Alt, kurzes, hartes Tempo, leicht ostdeutsch-trockene Färbung.

#### `npc_ilm` – Ilm, Torwächter (Gebäude `portal`), wirkt wie 45, ist 727

- **Wesen:** sanft, geduldig, tröstlich. Der freundlichste Mensch der Zuflucht. Lügt nie wörtlich – er lässt aus.
- **Geheimnis:** alles (§1.2, §1.5).
- **Tics:** „noch“ („Noch hält es.“); zählt die Siegel; sagt „getragen“, nie „wiederhergestellt“; nennt die
  Spieler „meine Gebundenen“; spricht nie über das Laternenkind, sieht nie hin, wenn man es erwähnt.
- **Bogen:** `_intro`: weckt die Spieler im Ritualkreis; „Ihr seid die Ersten, die es wagen.“ · `_auftrag_<k>`:
  Einsatzbesprechung am Tor, je Kapitel · nach jedem Siegel zählt er · nach `al`: Weiche `maren` (bei *verraten*
  schickt er Reva; bei *verschweigen* fragt er einmal nach und glaubt die Lüge nicht) · nach `vr`: zum ersten Mal
  ohne Trost: „Er war ein guter König. Das ist das Schlimme.“ · nach `fk`: sehr still; fragt, ob „das Kind“ gut
  aussah, und nimmt die Frage zurück · nach `vw`: verweigert die Erklärung („Fragt die Stimme. Sie hat alles
  gehört. Zwei noch.“) · `dlg_ilm_gestaendnis` nach `ab`: sagt alles, bittet um nichts – Entscheidung D11 ·
  `_auftrag_fi`: Weiche `ilm`.
- **Beispiel:** „Ruhig. Ihr seid in der Zuflucht. Atmet – ja, so. Gemeinsam. Daran gewöhnt ihr euch. Noch seid ihr schwach, meine Gebundenen. Noch.“
- **Stimmprofil:** Mann, mittleres Alter, weicher, heller Bariton, langsam, fast priesterlich, keinerlei
  Dialekt; im Geständnis dieselbe Stimme ohne Atemstütze – flach, schnell, als lese er ein Urteil vor.

#### `npc_fenn` – Fenn, Chronist (Gebäude `trophy`), 22

- **Wesen:** eifrig, linkisch, heldengläubig. Schreibt alles mit. Die einzige helle Farbe der Zuflucht – nie albern.
- **Geheimnis:** Hinter dem Vorhang der Trophäenhalle hat er Fächer mit den Hinterlassenschaften früherer Paare
  gefunden, ohne Namen. Er führt heimlich eine **zweite Chronik**, in die er einträgt, was nicht ins Heldenlied
  passt. Er hat sich nicht getraut, Ilm zu fragen.
- **Tics:** setzt neu an („Also – nein. Anders.“); liest eigene Sätze laut vor und streicht sie; fragt nach
  Schreibweisen.
- **Bogen:** nach `fw`: erste Strophe seines Heldenlieds, zu glatt · nach `al`: die Zählung beschäftigt ihn mehr
  als der Sieg · nach `vr`: Weiche `krone` (bei *wahrheit* zerreißt er drei Strophen) ·
  nach `fk`: schreibt nichts · `dlg_fenn_vw_leere_seite` (nach `vw_exp1`): seine Wüstenseite ist leer, er hält es
  für einen Tintenfehler · nach `vw`: **zeigt die zweite Chronik** und die Fächer; Quest
  `sq_vw_namen_der_dreizehn` · nach `ab`: bittet darum, das Ende schreiben zu dürfen, „egal welches“ ·
  Erzählerstimme des Epilogs.
- **Beispiel:** „‚Und furchtlos schritten sie‘ – nein. Wart ihr furchtlos? Entschuldigt. Ich schreibe ‚Und sie gingen‘. Das stimmt wenigstens.“
- **Stimmprofil:** Mann Anfang 20, heller Tenor, schnell, stolpert über eigene Sätze, hochdeutsch mit leicht
  fränkischem R; wird über die Kampagne langsamer und tiefer.

### 4.2 Wiederkehrende Figuren

| id | Name | Rolle | Wo |
|---|---|---|---|
| `npc_laternenkind` → `npc_liora` | Das Laternenkind / Liora | geisterhafte Führerin; die tote Prinzessin; hält das siebte Siegel | Story-Räume aller Kapitel |
| `npc_maren` | Maren | Überlebende des dreizehnten Paares, „die Halbe“ | `al`, `fk`, `ab`, Finale |
| `npc_joss` | Joss | Marens gebundener Partner, im Eis | Erinnerungen in `fk`; `sb_fk_4` |
| `npc_quendel` | Meister Quendel | wandernder Händler in allen Händlerräumen; ein Hohler, der bei Verstand blieb | alle Gebiete |
| `npc_chor` | Der Chor | Nharos' Stimme, die in Dialoge einbricht | alle Kapitel |
| `npc_emmerich` | Emmerich | Herold des letzten Königs, hohl, verkündet weiter | `fw`, `vr`, optional Hub |
| `npc_schoessling` | Der Schössling | Urdans letzter Same, wächst im Hub (nur bei `decision_wald_welken`) | Hub |

**Das Laternenkind / Liora.** Ein Mädchen von dreizehn mit einer kleinen Sonnenglas-Laterne, barfuß, im
Nachthemd einer Kranken unter einem zu großen Reisemantel. Durchscheinend an den Rändern. Sie führt, indem sie
vorausgeht und wartet. Bis einschließlich `sb_fk_5` ist der Sprecher `npc_laternenkind` (Name im Spiel: „Das
Laternenkind“), ab `sb_fk_6` `npc_liora` („Liora“). Dasselbe Modell.
*Sprechweise:* schlicht, ernst, ohne Kindchenton. Sagt nie „tot“ und nie „sterben“ – sie sagt „gehen“. Sagt „du
und du“ statt „ihr beide“. Beantwortet Fragen oft mit einer Beobachtung. Lügt nicht; verschweigt: „Ich darf nicht
alles sagen. Das Tor hört zu.“ Ilm nennt sie nie beim Namen – bis Kapitel 6 nur „er am Tor“.
*Beispiel:* „Du und du. Gut. Allein hört man sie zu laut.“
*Will:* gehen dürfen – und dass alle anderen vor ihr gehen dürfen. Sie hofft, dass die Spieler einen Weg finden,
den Ilm nie gewagt hat, und sagt es nicht, um sie nicht zu lenken.
*Stimmprofil:* Mädchen, 12–14, klar, leise, sehr ruhig, kein Hall außer einem kaum hörbaren zweiten Einsatz
(wie ein Echo, das zu früh kommt); hochdeutsch.

**Maren.** 34, hager, eine Schulter steif. Wurde mit 25 an Joss gebunden. Trägt zwei Bundringe an einer Schnur.
Seit neun Jahren spürt sie durch das halbe Band seine Kälte. Lebt in der Finsternis, meidet die Zuflucht und Ilm.
*Sprechweise:* kurz, hart, bricht Sätze ab; „Hört zu.“; fasst beim Reden an die Ringe. Kein Selbstmitleid.
*Beispiel:* „Hört zu. Nach jedem Wächter wird es schwerer. Er sagt, das ist Müdigkeit. Fragt ihn, wie viele vor euch müde waren.“
*Stimmprofil:* Frau Mitte 30, heiser, tief, schnell und flach, als spare sie Atem; leichte norddeutsche Kante.

**Joss.** Erscheint nur in Erinnerungen und im Eis. Die einzige unbeschwerte Stimme des Spiels – damit sein Fehlen
wehtut. Freundlich, neckend, nie witzelnd. *Beispiel:* „Du zählst wieder die Vorräte, Maren. Zähl lieber mich. Ich bin noch da. Eins.“
*Stimmprofil:* Mann um 30, warmer Tenor, lächelnd, mittleres Tempo.

**Meister Quendel, Krämer der Krone.** Ein Hohler, der bei Verstand blieb: Wer Schulden im Buch hat, darf nicht
gehen – und Quendels Kontobuch ist nie ausgeglichen worden. Er war Hoflieferant, verkaufte das Sonnenglas für die
Zügelung und, Jahrhunderte später, einem „Herrn I.“ vierzehn Paar Bundringe. Er weiß nicht, wie er reist; er ist
einfach da, wo gehandelt wird.
*Sprechweise:* altmodisch-kaufmännisch, höflich, nie anbiedernd: „werte Kundschaft“, „auf Treu und Waage“,
„macht zusammen …“. Redet über Schuld und Gewicht.
*Beispiel:* „Auf Treu und Waage, werte Kundschaft: Eure Münzen sind echt. Nur leichter, als sie sollten. Ich nehme sie trotzdem. Ich bin nicht in der Lage, wählerisch zu sein.“
*Stimmprofil:* Mann um 60, nasal, trocken, gemessen, wienerisch-höfliche Färbung ohne Schmäh.

**Der Chor.** Kein Körper. Bricht als ein bis zwei Zeilen in fremde Dialoge ein (Sprecher `npc_chor`), nie öfter
als einmal pro Dialog, in Kapitel 1 nur Wortfetzen. Regel aus §1.3: jede Zeile ist Drohung **und** Bitte.
Im Hub spricht der Chor nie – außer einmal, in `dlg_ilm_gestaendnis`.

**Emmerich, Herold der Krone.** Hohler in Wappenrock und mit Heroldsstab. Spricht ausschließlich in
Verkündungsformeln („Höret! Im Namen Oswins des Vierten …“), trägt siebenhundert Jahre alte Erlasse vor leeren
Ruinen vor. Nach dem Tod des Königs fällt er zum ersten Mal aus der Formel: „Höret. – Ich weiß nicht, was.“
*Stimmprofil:* Mann um 40, tragender, heller Bariton, feierlich skandierend; nach Kapitel 3 dieselbe Stimme, leise.

**Der Schössling.** Wächst aus Urdans letztem Samen im Torhof (nur bei `decision_wald_welken`). Spricht nach dem
1. Siegel ein Wort („Erde.“), nach dem 3. kurze Sätze, nach dem 5. wie ein junges Altwesen. Er erinnert sich an
alles, was Urdan wusste, und gibt in Kapitel 6 die **Zustimmung des Landes** zum Geleit.
*Stimmprofil:* kindlich-hölzernes Flüstern, pro Wachstumsstufe etwas tiefer; sehr langsam.

---

## 5. Kapitel und Expeditionen

Aufbau jeder Expedition: `cs_<k>_exp<n>_intro` → Räume (darin die Story-Beats) → Finale → `cs_<k>_exp<n>_outro`.
„Staging“ ist der Hinweis für den Raumgenerator (`StoryBeatDef.staging`). Wenn bei einem Beat „Lore“ steht, gehört
die id in `StoryBeatDef.lore`. Der Lore-Katalog mit allen ids steht in §10.

### Kapitel I – Flüsterwald: „Was die Blätter sagen“ (Siegel der Wurzel)

**Bogen:** Die Spieler lernen die Welt so kennen, wie die Legende sie erzählt – und sammeln drei Dinge, die nicht
passen: ein herausgekratztes Gesicht, ein Tagebuch, ein Wächter, der kein Ungeheuer war.

#### `fw_exp1` – „Der Saum des Waldes“ (Erkundung)

- **Ziel:** den Äußeren Hain erreichen und herausfinden, warum das erste Siegel nachgibt.
- **`cs_fw_exp1_intro`:** Letterbox. Das Tor entlässt die Spieler in ein Zwielicht aus Stämmen unter der schwarzen
  Sonne. Titelkarte „Kapitel I – Der Flüsterwald“. Das Flüstern setzt ein, noch ohne Worte. Weit vorn ein kleines
  Licht, das wartet.
- **Finale:** `fw_mb_dornenkoenigin` (`dlg_mb_dornenkoenigin`: „Vater schläft schlecht. Geht leise oder gar nicht.“).
- **`cs_fw_exp1_outro`:** Die Dornenwand öffnet sich. Im Flüstern ein erstes verständliches Wort (`npc_chor`): „… auf …“.
- **Quest `mq_fw_1` „Was die Blätter sagen“:** `expedition fw_exp1`; `kill fw_mb_dornenkoenigin`; `talk npc_ilm`.
- **Flags:** `exp_fw_exp1_done`, `story_laternenkind_getroffen` (Beat 1).

| Beat | Name | Staging | Inhalt / was enthüllt wird | Lore |
|---|---|---|---|---|
| `sb_fw_1` | Das Licht zwischen den Stämmen | `clearing_lantern` | Erstes Treffen mit dem Laternenkind. Sie zeigt den Weg, nennt keinen Namen. „Du und du. Gut. Allein hört man sie zu laut.“ Sie fragt, wer die Spieler geschickt hat, und sagt zu „Ilm“ nichts. | `lore_fw_01` |
| `sb_fw_2` | Das Wandbild der Sieben | `mural_ruin` | Das Wandbild mit der offiziellen Legende (S1: herausgekratztes Gesicht). Das Laternenkind bleibt draußen. | `lore_fw_03` |

#### `fw_exp2` – „Unter den Wurzeln“ (Tiefe)

- **Ziel:** durch die Ruine von Lindholm in den Wurzelgrund.
- **`cs_fw_exp2_intro`:** Kamerafahrt über das verfallene Jagdschloss; Hohle Jagdgesellschaft, mitten im Anlegen
  erstarrt. Ein Hirsch steht unverletzt zwischen ihnen.
- **Finale:** `fw_mb_hohler_ritter` (`dlg_mb_hohler_ritter`: er verliest stockend seinen Wachbefehl).
- **`cs_fw_exp2_outro`:** Der Helm rollt. Darin nur Laub. Laternenkind: S4. Am Bildrand, im Dunkel: eine
  vermummte Gestalt (Maren), die sich abwendet – ohne Text.
- **Quest `mq_fw_2` „Unter den Wurzeln“:** `expedition fw_exp2`; `kill fw_mb_hohler_ritter`; `lore ids [lore_fw_04]`.
- **Flags:** `exp_fw_exp2_done`, `story_emmerich_getroffen`, `story_paartagebuch_gefunden`.

| Beat | Name | Staging | Inhalt | Lore |
|---|---|---|---|---|
| `sb_fw_3` | Der Herold im Laub | `ruin_courtyard` | Emmerich verkündet vor leeren Bänken den Bannwald-Erlass: „… bis die Zügelung vollbracht ist.“ Erstes Fallen des Wortes **Zügelung**. Die Spieler können ihn ansprechen; er antwortet nur in Formeln. | `lore_fw_02` |
| `sb_fw_4` | Der erste Funke | `camp_abandoned` | Verlassenes Lager: zwei Schlafrollen, ein Bundring, ein Tagebuch (S3). Erinnerungsecho: zwei Stimmen am Feuer, eine sagt „Ilm sagt, wir sind die Ersten.“ | `lore_fw_04` |

#### `fw_exp3` – „Das Siegel der Wurzel“ (Siegel)

- **Ziel:** den Herzbaum erreichen, das Siegel „wiederherstellen“.
- **`cs_fw_exp3_intro`:** Ilm am Tor (Stimme aus dem Off): „Ein Siegel bricht nicht von selbst. Etwas rüttelt
  daran. Findet es.“ Der Herzbaum: ein Stamm wie eine Burg, Wurzeln, die in einen Spalt hinabreichen, aus dem
  Koronalicht dringt.
- **Boss:** `cs_boss_waldhueter_intro` → `dlg_boss_waldhueter_pre` (S2). Tod: `cs_boss_waldhueter_death` →
  `dlg_dec_wald` (D1).
- **`cs_fw_exp3_outro`:** Cyanlicht fließt aus beiden Spielern in den Wurzelspalt; er schließt sich. Beide gehen
  kurz in die Knie. Ilm (Off): „Eins. Noch sechs. – Das Gewicht? Erschöpfung. Das vergeht.“ Es vergeht nicht.
- **Quest `mq_fw_3` „Das Siegel der Wurzel“:** `expedition fw_exp3`; `boss boss_waldhueter`; `talk npc_ilm`.
  `completeFlags: seal_1_restored, region_aschelande_unlocked`.
- **Flags:** `exp_fw_exp3_done`, `boss_waldhueter_dead`, `decision_wald_*`, ggf. `key_geleit`.

| Beat | Name | Staging | Inhalt | Lore |
|---|---|---|---|---|
| `sb_fw_5` | Die Stimmen im Stamm | `heartwood_antechamber` | Im Vorraum wird das Flüstern zum Chor: erste ganze Zeilen („Macht auf. Wir sind so viele.“). Das Laternenkind geht nicht weiter: „Er kennt mich. Es würde ihm wehtun.“ Erinnerungsecho: Merek überredet Urdan („heilen“). | `lore_fw_10` |
| `sb_fw_6` | Was übrig bleibt | `seal_chamber` | Nach dem Kampf, in der Siegelkammer: je nach D1 liegt der Same in der Hand eines Spielers oder das Herzholz glimmt im Stamm (Weiche `wald`). Laternenkind: „Er hat sie nicht eingesperrt. Er hat sie aufgehalten. Das ist ein Unterschied, den ihr noch brauchen werdet.“ | `lore_fw_09` |

### Kapitel II – Aschelande: „Befehl ist Befehl“ (Siegel der Glut)

**Bogen:** Es gab einen Plan, lange vor dem „Angriff“. Und es gab andere vor den Spielern.

#### `al_exp1` – „Das Aschefeld“ (Erkundung)

- **Ziel:** das Aschefeld der Zehntausend überqueren, die Glutwerke finden.
- **`cs_al_exp1_intro`:** Titelkarte „Kapitel II – Die Aschelande“. Grau bis zum Horizont, darin Reihen von
  Schwertgriffen. Fern Feuerschein und eine einzelne Stimme, die Zahlen ruft.
- **Finale:** `al_mb_schlackenbestie` (kein Dialog; nach dem Kampf liegen Kettenglieder in der Schlacke).
- **`cs_al_exp1_outro`:** Ein Spieler hebt ein Kettenglied auf, groß wie ein Wagenrad. Chor: „Sie ziehen noch.“
- **Quest `mq_al_1` „Die Zählung“:** `expedition al_exp1`; `kill al_mb_schlackenbestie`; `talk npc_brannok`.
- **Flags:** `exp_al_exp1_done`.

| Beat | Name | Staging | Inhalt | Lore |
|---|---|---|---|---|
| `sb_al_1` | Die Zählung | `battlefield_ash` | Schwertgriffe in der Asche, jeder mit Nummer und Name. Die jüngste Marke: 9 411. Die Stimme in der Ferne ruft „9 412“. | `lore_al_06`, `lore_al_01` |
| `sb_al_2` | Quendels Waage | `camp_merchant` | Erzählerischer Auftritt Quendels: er wiegt die Münzen der Spieler (S6) und erzählt, dass er „der Krone“ noch Ware schuldet. | `lore_al_04` |

#### `al_exp2` – „Die Kettenschmiede“ (Tiefe)

- **Ziel:** in die Glutwerke hinab bis zur Kettenschmiede.
- **`cs_al_exp2_intro`:** Fahrt in die Hallen: Hohle Schmiede schlagen im Takt auf leere Ambosse.
- **Finale:** `al_mb_aschepriester` (`dlg_mb_aschepriester`: Totengebet; er bietet den Spielern den Segen des
  Feuers an – „Ihr seht aus, als bräuchtet ihr ihn.“).
- **`cs_al_exp2_outro`:** Die sieben leeren Formen von oben, wie Gräber. Schwenk auf das Königssiegel im Stein.
- **Quest `mq_al_2` „Sieben Formen“:** `expedition al_exp2`; `kill al_mb_aschepriester`; `lore ids [lore_al_02]`;
  `talk npc_selma`.
- **Flags:** `exp_al_exp2_done`, `story_maren_getroffen`, `decision_maren_*`, `story_gussauftrag`.

| Beat | Name | Staging | Inhalt | Lore |
|---|---|---|---|---|
| `sb_al_3` | Die Halbe | `camp_hidden` | Maren, verletzt, mit gezogener Klinge. Sie sieht die Bundringe und lässt sie sinken. S7. Sie verlangt, dass Ilm nichts erfährt → **Entscheidung D7** im Beat-Dialog. | `lore_al_08` |
| `sb_al_4` | Sieben Gussformen | `forge_hall` | Sieben Formen, jede groß wie ein Haus. Der Gussauftrag (S5). Laternenkind liest das Datum vor und sagt: „Da war ich schon krank.“ – und nichts weiter. | `lore_al_02`, `lore_al_07` |

#### `al_exp3` – „Das Siegel der Glut“ (Siegel)

- **Ziel:** die Scheiterfeste; Malgrath.
- **`cs_al_exp3_intro`:** Die Feste: ein Kasernenhof um einen Scheiterhaufen, der seit siebenhundert Jahren brennt.
- **Boss:** `dlg_boss_malgrath_pre` (er lässt die Spieler antreten und fragt nach ihrer Nummer). Tod → `dlg_dec_glut` (D2).
- **`cs_al_exp3_outro`:** Lastübernahme; diesmal fühlt es sich an wie Fieber. Ilm: „Zwei. Noch fünf.“
- **Quest `mq_al_3` „Das Siegel der Glut“:** `expedition al_exp3`; `boss boss_malgrath`; `talk npc_ilm`.
  `completeFlags: seal_2_restored, region_versunkenes_reich_unlocked`.
- **Flags:** `exp_al_exp3_done`, `boss_malgrath_dead`, `decision_glut_*`, ggf. `key_geleit`.

| Beat | Name | Staging | Inhalt | Lore |
|---|---|---|---|---|
| `sb_al_5` | Appell | `parade_ground` | Hunderte Hohle in Reih und Glied. Sie greifen nicht an. Sie stehen an. Laternenkind: „Sie warten, dass sie drankommen. Seit siebenhundert Jahren.“ | `lore_al_12` |
| `sb_al_6` | Wegtreten | `pyre_court` | Nach dem Kampf: Erinnerungsecho „Der Befehl“ – Oswin übergibt die Order, Malgrath: „Zu Befehl.“ Weiche `glut`: der Scheiterhaufen erlischt bzw. die Spieler legen das erste Scheit nach. | `lore_al_11` |

### Kapitel III – Das versunkene Königreich: „Audienz“ (Siegel der Krone) – **Enthüllung E1**

**Bogen:** Der König war gut. Er hat es trotzdem getan. Niemand hat Elarion angegriffen.

#### `vr_exp1` – „Die Kronschleusen“ (Erkundung)

- **Ziel:** einen Weg in die ertrunkene Residenz öffnen.
- **`cs_vr_exp1_intro`:** Titelkarte „Kapitel III – Das versunkene Königreich“. Ein See ohne Wellen; darunter
  Dächer, in deren Fenstern Sonnenglas noch leuchtet. Glocken läuten unter Wasser.
- **Finale:** `vr_mb_gezeitenwaechter` (Maschinenstimme, ein Wort: „Fluten.“ – als `dlg_mb_gezeitenwaechter`).
- **`cs_vr_exp1_outro`:** Die Schleuse senkt den Spiegel um eine Stadtetage. Emmerich schreitet trocken durch
  das ablaufende Wasser voraus.
- **Quest `mq_vr_1` „Die Glocken unter Wasser“:** `expedition vr_exp1`; `kill vr_mb_gezeitenwaechter`; `talk npc_orrin`.
- **Flags:** `exp_vr_exp1_done`.

| Beat | Name | Staging | Inhalt | Lore |
|---|---|---|---|---|
| `sb_vr_1` | Die Glocken unter Wasser | `flooded_plaza` | Emmerich meldet die Spieler zur Audienz an – als „zwei, die schon gegangen sind“ (S12). | `lore_vr_01` |
| `sb_vr_2` | Das Kinderzimmer | `nursery_ruin` | Halb geflutetes Zimmer. Spielzeug, ein Krankenblatt, an der Wand eine gemalte Laterne (S11). Das Laternenkind steht lange vor der Zeichnung. „Die ist schief. Ich weiß.“ | `lore_vr_02`, `lore_vr_03` |

#### `vr_exp2` – „Der ertrunkene Hof“ (Tiefe)

- **Ziel:** durch Hofgärten und Vorsäle bis vor die Thronhalle.
- **`cs_vr_exp2_intro`:** Der Hofstaat unter Wasser, in Reihen, verneigt sich in der Strömung.
- **Finale:** `vr_mb_ertrunkene_hofdame` (`dlg_mb_ertrunkene_hofdame`: „Die Prinzessin empfängt nicht. Sie ruht.“).
- **`cs_vr_exp2_outro`:** Irmeline sinkt; ihre Hand öffnet sich um ein Kinderband. Das Laternenkind sieht weg.
- **Quest `mq_vr_2` „Der ertrunkene Hof“:** `expedition vr_exp2`; `kill vr_mb_ertrunkene_hofdame`; `lore ids [lore_vr_06]`.
- **Flags:** `exp_vr_exp2_done`, `story_brief_an_die_sieben`.

| Beat | Name | Staging | Inhalt | Lore |
|---|---|---|---|---|
| `sb_vr_3` | Hofstaat | `throne_antechamber` | Erinnerungsecho: der Rat. Ylvara zu Oswin: „Du bringst sie nicht zurück. Du hältst nur alle anderen fest.“ Malgrath schweigt. Merek erklärt. Ilm, sehr jung, am Rand – Gesicht im Schatten. | `lore_vr_05` |
| `sb_vr_4` | Der Brief an die Sieben | `archive_flooded` | Der königliche Befehl im Wortlaut: sieben Ketten, sieben Träger, „auf dass die Krone künftig entscheide, wer geht“. | `lore_vr_06`, `lore_vr_10` |

#### `vr_exp3` – „Das Siegel der Krone“ (Siegel)

- **Ziel:** Audienz.
- **`cs_vr_exp3_intro`:** Die Thronhalle. Der König sitzt. Neben ihm ein kleiner Stuhl in einer Luftblase, trocken.
- **Boss:** `dlg_boss_letzter_koenig_pre` („Ist sie mit euch gekommen?“ – das Laternenkind steht neben den
  Spielern; er sieht sie nicht). Tod → `dlg_dec_krone` (D3).
- **`cs_vr_exp3_outro`:** Lastübernahme (fühlt sich an wie Wasser in der Lunge). Dann `dlg_dec_herold` (D8) mit
  Emmerich. Ilm: „Drei. Noch vier.“
- **Quest `mq_vr_3` „Das Siegel der Krone“:** `expedition vr_exp3`; `boss boss_letzter_koenig`; `talk npc_selma`.
  `completeFlags: seal_3_restored, region_frostkrone_unlocked`.
- **Flags:** `exp_vr_exp3_done`, `boss_letzter_koenig_dead`, `story_e1`, `decision_krone_*`, `decision_herold_*`, ggf. `key_zeugin`.

| Beat | Name | Staging | Inhalt | Lore |
|---|---|---|---|---|
| `sb_vr_5` | Der leere Stuhl | `throne_hall` | Vor dem Kampf: das Laternenkind vor dem kleinen Stuhl, stumm. p1/p2 dürfen fragen; sie antwortet: „Fragt mich nicht. Noch nicht.“ | `lore_vr_11` |
| `sb_vr_6` | Die letzte Audienz | `vision` | **E1.** Nach dem Kampf, als Vision: die Nacht der Zügelung aus Oswins Sicht. Die Ketten ziehen an. Nichts greift an. „Er hat sich nicht gewehrt.“ Dann reißt es. Sterbend, erstmals „ich“: „Ich wollte nur, dass sie noch einmal zur Tür hereinkommt.“ Setzt `story_e1`. | `lore_vr_12` |

### Kapitel IV – Frostkrone: „Was gefroren ist“ (Siegel der Stille)

**Bogen:** Das Kapitel der Trauer. Die Führerin bekommt einen Namen; das dreizehnte Paar bekommt ein Ende.

#### `fk_exp1` – „Der Nordpass“ (Erkundung)

- **Ziel:** über den Pass zur Feste Hochfirn; Marens Spur folgen.
- **`cs_fk_exp1_intro`:** Titelkarte „Kapitel IV – Die Frostkrone“. Schneefall, der in der Luft stehen bleibt,
  wenn niemand hinsieht. Ein Zug von Gestalten auf dem Grat, reglos.
- **Finale:** `fk_mb_frostwyrm` (kein Dialog; er weicht erst, als er die Bundringe wittert).
- **`cs_fk_exp1_outro`:** Der Wyrm legt sich sterbend vor das Tor von Hochfirn, quer, wie ein Hund vor eine Tür.
- **Quest `mq_fk_1` „Marens Spur“:** `expedition fk_exp1`; `kill fk_mb_frostwyrm`; `talk npc_ysolde`.
- **Flags:** `exp_fk_exp1_done`.

| Beat | Name | Staging | Inhalt | Lore |
|---|---|---|---|---|
| `sb_fk_1` | Marens Spur | `camp_snow` | Das letzte Lager des dreizehnten Paares. Weiche `maren`: bei *verschweigen* sitzt Maren dort und erzählt von Joss (S13); bei *verraten* nur ihr Lagerbuch und eine frische Spur, die von den Spielern wegführt. | `lore_fk_01`, `lore_fk_13` |
| `sb_fk_2` | Der Gefrorene Zug | `frozen_procession` | Der Trauerzug, der Lioras Leib in die Gruft brachte, auf dem Rückweg erstarrt. Träger mit leerer Bahre. Das Laternenkind zählt die Gestalten und kennt jede. | `lore_fk_02` |

#### `fk_exp2` – „Hochfirn“ (Tiefe)

- **Ziel:** durch die Feste zur Galerie der Gefrorenen.
- **`cs_fk_exp2_intro`:** Säle unter Eis. Von sehr weit eine Frauenstimme, die summt.
- **Finale:** `fk_mb_eisgardist` (`dlg_mb_eisgardist`: „Die Königin wünscht Ruhe. Ich wünsche nichts mehr.“).
- **`cs_fk_exp2_outro`:** Tjark zerbricht. Hinter ihm die Tür zur Stillen Halle, zugefroren von innen.
- **Quest `mq_fk_2` „Hochfirn“:** `expedition fk_exp2`; `kill fk_mb_eisgardist`; `lore ids [lore_fk_10]`.
- **Flags:** `exp_fk_exp2_done`, `story_joss_gefunden`.

| Beat | Name | Staging | Inhalt | Lore |
|---|---|---|---|---|
| `sb_fk_3` | Wiegenlied | `frozen_chapel` | Ylvaras Summen durchs Eis. Erinnerungsecho: ihre Bedingung an Oswin („Wenn es misslingt, lässt du sie gehen.“ – „Es misslingt nicht.“). | `lore_fk_04`, `lore_fk_03` |
| `sb_fk_4` | Joss | `ice_gallery` | Die Galerie der Gefrorenen. Joss, mitten im Griff nach vorn, sein Bundring glimmt. Erinnerungsecho mit seiner Stimme. Weiche `maren`: bei *verschweigen* ist Maren da und bittet um nichts; bei *verraten* liegt ihr zweiter Ring vor seinem Eis. | `lore_fk_10`, `lore_fk_06` |

#### `fk_exp3` – „Das Siegel der Stille“ (Siegel)

- **Ziel:** die Stille Halle.
- **`cs_fk_exp3_intro`:** Das Laternenkind bleibt an der Schwelle der Halle stehen: „Ich kann da nicht hinein. Ich
  bin schon dort.“
- **Boss:** `dlg_boss_ylvara_pre`. Tod → `dlg_dec_eis` (D4).
- **`cs_fk_exp3_outro`:** Lastübernahme (Kälte, die nicht friert). Ilm: „Vier. Noch drei.“ – Pause – „Verzeiht.“
  (Er sagt nicht, wofür.)
- **Quest `mq_fk_3` „Das Siegel der Stille“:** `expedition fk_exp3`; `boss boss_ylvara`; `talk npc_ilm`.
  `completeFlags: seal_4_restored, region_vergessene_wueste_unlocked`.
- **Flags:** `exp_fk_exp3_done`, `boss_ylvara_dead`, `story_liora_erkannt`, `decision_eis_*`, ggf. `key_zeugin`, `story_tauherz`.

| Beat | Name | Staging | Inhalt | Lore |
|---|---|---|---|---|
| `sb_fk_5` | Die Stille Halle | `crypt_ice` | Vor dem Kampf: der Eissarg. Das Gesicht darin ist das des Laternenkinds. Kein Wort von ihr (sie ist draußen); p1/p2 je höchstens eine Zeile. | `lore_fk_11`, `lore_fk_08` |
| `sb_fk_6` | Ihr Name | `crypt_ice_after` | Nach dem Kampf tritt sie ein. Ab hier Sprecher `npc_liora`. „Ich war krank. Dann bin ich gegangen. Dann hat mich jemand festgehalten. Ich weiß bis heute nicht, wer zuerst losgelassen hat.“ Weiche `eis`. Setzt `story_liora_erkannt`. | `lore_fk_12` |

### Kapitel V – Die vergessene Wüste: „Der Name des Sandes“ (Siegel des Vergessens) – **Enthüllung E2a**

**Bogen:** Die Spieler finden heraus, was sie sind: nicht Heiler der Siegel, sondern ihr Ersatz.
**Hub-Besonderheit:** Bis `seal_5_restored` vergessen die Zufluchter, was die Spieler aus der Wüste berichten.

#### `vw_exp1` – „Land ohne Namen“ (Erkundung)

- **Ziel:** die begrabene Stadt finden – in einem Land, dessen Karte beim Hinsehen leer wird.
- **`cs_vw_exp1_intro`:** Titelkarte „Kapitel V – “; der Gebietsname erscheint und verweht, bevor man ihn lesen
  kann. Erst nach `seal_5_restored` zeigt die Bibliothek den vollen Titel „Die vergessene Wüste“.
- **Finale:** `vw_mb_grabwaechter` (`dlg_mb_grabwaechter`: „Name.“ – egal was die Spieler antworten: „Genommen.“).
- **`cs_vw_exp1_outro`:** Liora will die Spieler beim Namen rufen und stockt. „Ich wusste sie eben noch.“
- **Quest `mq_vw_1` „Land ohne Namen“:** `expedition vw_exp1`; `kill vw_mb_grabwaechter`; `talk npc_selma`
  (führt in `dlg_selma_vw_vergessen`).
- **Flags:** `exp_vw_exp1_done`, `story_kontobuch`.

| Beat | Name | Staging | Inhalt | Lore |
|---|---|---|---|---|
| `sb_vw_1` | Wegweiser ohne Schrift | `signpost_ruin` | Wegweiser, Grabsteine, Münzen – alles glattgeschliffen. Die Spieler finden einen Stein mit zwei frischen Kerben: jemand hat hier gezählt, um nicht zu vergessen, dass er zu zweit war. | `lore_vw_01` |
| `sb_vw_2` | Quendels Kontobuch | `camp_merchant` | Quendels Buch ist die einzige Schrift, die bleibt („Schulden vergisst der Sand nicht“). Seite 14: vierzehn Paar Bundringe, Käufer „Herr I.“, über sechzig Jahre verteilt. | `lore_vw_02` |

#### `vw_exp2` – „Das Stundenarchiv“ (Tiefe)

- **Ziel:** in das begrabene Archiv hinab.
- **`cs_vw_exp2_intro`:** Unter dem Sand: Lesesäle, in denen Stundenwerk-Diener leere Regale abstauben.
- **Finale:** `vw_mb_skarabaeenmutter` (kein Dialog; in ihrem Panzer stecken Buchrücken).
- **`cs_vw_exp2_outro`:** Aus dem aufgebrochenen Leib rieselt Schrift. Für einen Moment lesbar: dreizehn Namenspaare.
- **Quest `mq_vw_2` „Das Stundenarchiv“:** `expedition vw_exp2`; `kill vw_mb_skarabaeenmutter`; `lore ids [lore_vw_05]`.
- **Flags:** `exp_vw_exp2_done`, `story_register_der_dreizehn`.

| Beat | Name | Staging | Inhalt | Lore |
|---|---|---|---|---|
| `sb_vw_3` | Der Lehrsaal | `lecture_hall_buried` | Erinnerungsecho: Merek lehrt, sein Schüler fragt nach. Der Schüler dreht sich um – es ist Ilm, mit dem Gesicht von heute (S14). Liora: „Ja. Er.“ | `lore_vw_04`, `lore_vw_03` |
| `sb_vw_4` | Die Dreizehn | `vault_glass` | Glastafeln mit allem, was vergessen wurde: dreizehn Namenspaare mit Jahreszahlen; daneben, in Glas geschmolzen, das herausgekratzte Gesicht vom Wandbild – Ilms. | `lore_vw_05`, `lore_vw_12` |

#### `vw_exp3` – „Das Siegel des Vergessens“ (Siegel)

- **Ziel:** die Rotunde des Archivs; der Sandverschlinger.
- **`cs_vw_exp3_intro`:** Die Rotunde. Der Boden atmet.
- **Boss:** `dlg_boss_sandverschlinger_pre`. Tod → `dlg_dec_name` (D5).
- **`cs_vw_exp3_outro`:** Lastübernahme – diesmal wissen die Spieler, was geschieht, und sehen hin. Rückkehr: Ilm
  wartet am Tor, sieht ihre Gesichter und sagt nur: „Fünf. – Zwei noch.“
- **Quest `mq_vw_3` „Das Siegel des Vergessens“:** `expedition vw_exp3`; `boss boss_sandverschlinger`;
  `talk npc_fenn`. `completeFlags: seal_5_restored, region_abgrund_unlocked`.
- **Flags:** `exp_vw_exp3_done`, `boss_sandverschlinger_dead`, `story_e2a`, `decision_name_*`, ggf. `key_vers`.

| Beat | Name | Staging | Inhalt | Lore |
|---|---|---|---|---|
| `sb_vw_5` | Der Vertrag der Sieben | `ritual_archive` | **E2a.** Der Vertrag in Mereks Hand, mit der Übertragungsklausel. Liora liest vor, weil die Spieler es von ihr hören sollen. p1: „Wir tragen vier.“ Liora: „Gleich fünf.“ Setzt `story_e2a`. | `lore_vw_06`, `lore_vw_07` |
| `sb_vw_6` | Du wusstest es | `ritual_archive_after` | Nach dem Kampf: „Du wusstest es.“ – „Ja.“ – Liora erklärt, warum sie schwieg: „Wenn ich es gesagt hätte, wärt ihr umgekehrt. Dann hätte er das nächste Paar gebunden. Du und du seid das erste, das weit genug kam, um zu fragen.“ | `lore_vw_08` |

### Kapitel VI – Der Abgrund: „Was die Stimme weiß“ (Siegel des Wortes) – **Enthüllung E2b**

**Bogen:** Die Wahrheit über Ilm und Liora. Der Chor wird verständlich.

#### `ab_exp1` – „Der Rand“ (Erkundung)

- **Ziel:** den Abstieg in die Kettengrube finden.
- **`cs_ab_exp1_intro`:** Titelkarte „Kapitel VI – Der Abgrund“. Der Boden endet. Darunter hängen Ruinen im
  Nichts; sechs Ketten, dick wie Türme, führen straff in die Tiefe.
- **Finale:** `ab_mb_risswandler` (`dlg_mb_risswandler`: zwei Stimmen, die einander ins Wort fallen und denselben Satz beenden).
- **`cs_ab_exp1_outro`:** Zwei Bundringe, ineinander verschmolzen. Liora: „Niemand hat sie gelöst. Dann löst es sich so.“
- **Quest `mq_ab_1` „Der Rand“:** `expedition ab_exp1`; `kill ab_mb_risswandler`; `talk npc_orrin`.
- **Flags:** `exp_ab_exp1_done`, `decision_chor_*`, ggf. `story_chor_vertraut`.

| Beat | Name | Staging | Inhalt | Lore |
|---|---|---|---|---|
| `sb_ab_1` | Stimmen, die man kennt | `echo_bridge` | Der Chor spricht mit den Stimmen der gefallenen Träger (je eine Zeile in deren Ton, §3). Er fragt die Spieler etwas: „Hört ihr uns?“ → **Entscheidung D10**. | `lore_ab_01` |
| `sb_ab_2` | Das erste Paar | `floating_ruin` | Erinnerungsecho: Hedda und Corvin, 644 n. F., Ilm bindet sie mit denselben Worten wie die Spieler. | `lore_ab_02`, `lore_ab_12` |

#### `ab_exp2` – „Die Kettengrube“ (Tiefe)

- **Ziel:** an den Ketten entlang hinab zur Kanzel.
- **`cs_ab_exp2_intro`:** Die Kamera folgt einer Kette abwärts; oben und unten tauschen einmal den Platz.
- **Finale:** `ab_mb_spiegelzwilling` (kein eigener Text: er wiederholt die letzten p1/p2-Zeilen des Spiels, vertauscht – als `dlg_mb_spiegelzwilling`).
- **`cs_ab_exp2_outro`:** Der Spiegel bricht. Dahinter, hängend: die Kanzel. Darauf eine Gestalt, die singt.
- **Quest `mq_ab_2` „Die Kettengrube“:** `expedition ab_exp2`; `kill ab_mb_spiegelzwilling`; `talk npc_orrin`
  (führt in `dlg_orrin_kettenglied`).
- **Flags:** `exp_ab_exp2_done`, `story_siebte_kette`.

| Beat | Name | Staging | Inhalt | Lore |
|---|---|---|---|---|
| `sb_ab_3` | Die siebte Kette | `chain_pit` | Sechs Ketten straff. Die siebte hängt schlaff und gerissen – ihr oberes Ende führt nicht nach unten, sondern hinaus, Richtung Zuflucht. Im Bruch fehlt ein Glied. | `lore_ab_03`, `lore_ab_09` |
| `sb_ab_4` | Der Spiegel | `mirror_hall` | S16: Die Spieler sehen zwei Sterbende am Saum, Hand in Hand. Liora stellt sich davor. „Später. Wenn ihr es sehen wollt. Nicht so.“ | `lore_ab_04` |

#### `ab_exp3` – „Das Siegel des Wortes“ (Siegel)

- **Ziel:** die Kanzel; Sereth.
- **`cs_ab_exp3_intro`:** Aufstieg zur Kanzel. Das Lied wird Text.
- **Boss:** Der Beat `sb_ab_5` (`dlg_sb_ab_5`) trägt das Vorgespräch; `dlg_boss_stimme_der_leere_pre` in der Boss-Intro ist nur noch ein Verseinsatz (2–3 Zeilen) plus NG+-Weiche. Tod → `dlg_dec_lied` (D6).
- **`cs_ab_exp3_outro`:** Zum ersten Mal seit siebenhundert Jahren Stille im Abgrund. Lastübernahme. Kein Ilm im
  Off. Am Tor steht er, ohne zu zählen.
- **Quest `mq_ab_3` „Das Siegel des Wortes“:** `expedition ab_exp3`; `boss boss_stimme_der_leere`; `talk npc_ilm`
  (führt in `dlg_ilm_gestaendnis`). `completeFlags: seal_6_restored, region_finsternis_unlocked`.
- **Flags:** `exp_ab_exp3_done`, `boss_stimme_der_leere_dead`, `story_e2b`, `decision_lied_*`, ggf. `key_vers`;
  im Hub danach `story_ilm_gestanden`, `decision_ilm_*`.

| Beat | Name | Staging | Inhalt | Lore |
|---|---|---|---|---|
| `sb_ab_5` | Die Kanzel | `pulpit_void` | **E2b.** Sereth erzählt die Nacht mit den Stimmen der Toten: Ilm an der siebten Kette; Liora: „Lass mich gehen.“; er lässt los; der Riss; sechs halten; das Kind greift nach dem losen Ende. Dann: wozu die Paare. Liora steht daneben und widerspricht nicht. Setzt `story_e2b`. | `lore_ab_07`, `lore_ab_10` |
| `sb_ab_6` | Ihr eigener Satz | `pulpit_void_after` | Nach dem Kampf, heiser, ohne Chor: „Er heißt nicht Verschlinger.“ (S15) Weiche `lied`. Liora: „Jetzt wisst ihr, wer mich hält. Fragt ihn selbst, warum.“ | `lore_ab_11`, `lore_ab_08` |

### Kapitel VII – Das Reich der Finsternis: „Heimholen“ (Siegel des Herzens) – **Enthüllung E3**

**Bogen:** Es gibt keinen Feind. Es gibt eine Tür, die klemmt, und zwei, die schon einmal durch sie gegangen sind.
`fi_exp1` verlangt `story_ilm_gestanden` (`StoryExpeditionDef.requiresFlag`).

#### `fi_exp1` – „Auren“ (Erkundung)

- **Ziel:** durch die Sonnenstadt zum Richthof.
- **`cs_fi_exp1_intro`:** Titelkarte „Kapitel VII – Das Reich der Finsternis“. Auren ist unversehrt. Bäcker kneten
  Luft, Wachen grüßen niemanden, und durch jede Gasse zieht eine Schlange von Menschen in dieselbe Richtung.
- **Finale:** `fi_mb_seelenrichter` (`dlg_mb_seelenrichter`: „Namen. – Ihr steht bereits in meinem Buch.“).
- **`cs_fi_exp1_outro`:** Das Buch liegt offen. Zwei Einträge, datiert auf den Tag am Saum. p1/p2 schweigen.
- **Quest `mq_fi_1` „Die Stadt, die ansteht“:** `expedition fi_exp1`; `kill fi_mb_seelenrichter`; `lore ids [lore_fi_02]`.
- **Flags:** `exp_fi_exp1_done`, `story_e3_buch`.

| Beat | Name | Staging | Inhalt | Lore |
|---|---|---|---|---|
| `sb_fi_1` | Die Stadt, die ansteht | `city_square` | Die Bürger stehen an – vor der Schwelle, seit siebenhundert Jahren. Liora kennt den Bäcker beim Namen. Der Chor, erstmals ohne Filter: „Wir sind es. Ihr geht durch uns hindurch.“ | `lore_fi_01`, `lore_fi_06` |
| `sb_fi_2` | Das Buch des Richters | `court_hall` | **E3 (erster Teil).** Das Sterberegister der Krone. Die Spieler finden sich darin. Liora: „Ihr seid an dem Tag gegangen. Er hat euch nur nicht durchgelassen.“ Setzt `story_e3_buch`. | `lore_fi_02`, `lore_fi_03` |

#### `fi_exp2` – „Der Sonnenhof“ (Tiefe)

- **Ziel:** in den Palast, zum Ritualhof.
- **`cs_fi_exp2_intro`:** Der Sonnenhof: sieben Kettenanker im Kreis, sechs gespannt, einer leer. In der Mitte
  hängt die schwarze Sonne so tief, dass man sie berühren könnte.
- **Finale:** `fi_mb_knochenkoloss` (kein Dialog; der Chor schweigt während des ganzen Kampfes – die einzige Stille im Kapitel).
- **`cs_fi_exp2_outro`:** Der Koloss zerfällt in Einzelne, die sich wieder in die Schlange stellen.
- **Quest `mq_fi_2` „Der Sonnenhof“:** `expedition fi_exp2`; `kill fi_mb_knochenkoloss`; `lore ids [lore_fi_05]`.
- **Flags:** `exp_fi_exp2_done`, `story_e3_saum`.

| Beat | Name | Staging | Inhalt | Lore |
|---|---|---|---|---|
| `sb_fi_3` | Die Nacht der Zügelung | `ritual_court` | Dieselbe Nacht zum dritten Mal – jetzt aus Lioras Sicht, von innen: Es war nicht dunkel. Es war ein Weg. Dann ein Ruck. | `lore_fi_04`, `lore_fi_08` |
| `sb_fi_4` | Am Saum | `vision` | **E3 (zweiter Teil).** Liora fragt: „Wollt ihr es sehen?“ (einzige Wahl: „Zeig es uns.“ / „Wir wissen genug.“ – beide führen weiter, nur die Länge der Vision unterscheidet sich; **kein** Entscheidungsflag). Der Saumbruch, zwei Fallende, eine Hand greift die andere. Ilms Stimme: „Haltet einander. Lasst nicht los.“ Setzt `story_e3_saum`. | `lore_fi_05` |

#### `fi_exp3` – „Das Siegel des Herzens“ (Siegel)

- **Ziel:** die Schwelle.
- **`cs_fi_exp3_intro`:** Ende von `dlg_ilm_auftrag_fi` vorausgesetzt. Die Spieler steigen in die schwarze Sonne.
- **Boss:** `sb_fi_5` (`dlg_sb_fi_5`) trägt das Vorgespräch; `dlg_boss_nharos_pre` ist kurz (2–3 Zeilen + NG+-Weiche). Fünf Phasen (siehe `REGION_BRIEFS.md`). Nach Phase V:
  `cs_boss_nharos_death` → `dlg_dec_schwelle` (D12) → `dlg_ending_<name>`.
- **`cs_fi_exp3_outro`:** neutral gehalten (das Tor der Zuflucht, das Torfeuer flackert einmal). Danach spielt die
  Engine `cs_ending_<name>` zum gesetzten `ending_*`-Flag, dann `cs_epilog` (siehe §7 und offene Punkte §17).
- **Quest `mq_fi_3` „Heimholen“:** `expedition fi_exp3`; `boss boss_nharos`.
  `completeFlags: seal_7_restored, ngplus_unlocked`.
- **Flags:** `exp_fi_exp3_done`, `boss_nharos_dead`, `story_e3`, `decision_schwelle_*`, `ending_*`.

| Beat | Name | Staging | Inhalt | Lore |
|---|---|---|---|---|
| `sb_fi_5` | Die Schwelle | `threshold` | **E3 (dritter Teil).** Liora am siebten Anker, sehr müde. Nharos spricht klar (§3.7): Nha-Ros, der heimholt. Weiche `ilm`: bei *vergeben* tritt Ilm zum ersten Mal seit siebenhundert Jahren aus dem Tor und nimmt das Kettenende neben Liora; bei *verstoßen* bleibt das Tor leer und sie hält allein. Setzt `story_e3`. | `lore_fi_10`, `lore_fi_09` |
| `sb_fi_6` | Vor der Wahl | `threshold_open` | Nach Phase V, vor D12: eine Atempause. Weichen für `maren` (bei `decision_eis_tauen` + `decision_maren_verschweigen` steht sie am Rand des Hofs: „Ich bin nur da, damit einer zusieht, der weiß, was es kostet.“) und für jeden vorhandenen `key_*` (eine Zeile der jeweiligen Träger-Echos). | `lore_fi_13` |

---

## 6. Entscheidungen

Alle Dialogentscheidungen werden im Koop von beiden abgestimmt (Uneinigkeit → Seelenwürfel). **Bundentscheidungen**
(D3, D4, D11, D12) werden zusätzlich inszeniert: Letterbox, beide Spieler treten vor, `consequence`-Text sichtbar,
Liora oder der jeweilige Träger sagt ausdrücklich, dass beide gefragt sind.

Jede Option setzt ihr eigenes Flag. Die fett markierte Option ist die des **Geleits** (Wahrheit/Loslassen); sie
setzt zusätzlich den genannten Schlüssel.

| Nr. | Dialog / Ort | Frage | Option → Flags | Sofort | Später |
|---|---|---|---|---|---|
| **D1** | `dlg_dec_wald`, `cs_boss_waldhueter_death` | Urdan bittet: „Lasst den Wald welken.“ | **„Der Wald darf gehen.“** → `decision_wald_welken`, `key_geleit` · „Wir bewahren ihn.“ → `decision_wald_bewahren` | *welken:* Urdans letzter Same (Kosmetik `cos_fw_herbstlaub`). *bewahren:* Artefakt `art_siegelsplitter` („Splitter des ersten Siegels“), + `mat_fw_fluesterholz` | *welken:* `npc_schoessling` wächst im Hub; Flüsterwald-Texte werden herbstlich; Zustimmung des Landes. *bewahren:* der Wald flüstert weiter; `ev_fw_*` bleiben feindselig; kein Schössling |
| **D2** | `dlg_dec_glut` | Malgrath: „Wer führt die Zählung zu Ende?“ | **„Niemand. Wegtreten, Marschall.“** → `decision_glut_loeschen`, `key_geleit` · „Wir hüten das Feuer.“ → `decision_glut_hueten` | *löschen:* Titel `cos_title_abgeloest`, Andenken `art_aschenurne` („Urne der kalten Asche“). *hüten:* Artefakt `art_gluthauch`, `talentPoints: 1`; Brannok hütet einen Ableger der Flamme | *löschen:* die Hohlen der Glutmark stehen still (Texte), Malgraths Echo im Finale. *hüten:* `ev_al_warteschlange` bleibt; Brannok-Dialoge über „die Schuld des Feuers“ |
| **D3** ⚑ | `dlg_dec_krone` | Oswin: „Sagt ihnen nicht, dass es meinetwegen war.“ | **„Sie sollen es wissen.“** → `decision_krone_wahrheit`, `key_zeugin` · „Die Legende bleibt.“ → `decision_krone_legende` | *wahrheit:* `lore_chronik_11` sofort; `coopPoints: 1`. *legende:* die Krone als Reliquie (Trophäe „Oswins Krone“), Artefakt `art_fluch_des_koenigs`, `characterPoints: 1` | *wahrheit:* Selma/Fenn/Brannok reagieren offen; die Zuflucht ist auf Ilms Geständnis vorbereitet; Liora erfährt das Warum und kann vergeben. *legende:* die Spieler tragen das Geheimnis allein; `dlg_selma_verlesung` trifft die Zuflucht unvorbereitet (härtere Texte) |
| **D4** ⚑ | `dlg_dec_eis` | Ylvara: „Lasst sie liegen. Bitte.“ | **„Das Eis darf tauen.“** → `decision_eis_tauen`, `key_zeugin`, `story_tauherz` · „Die Stille bleibt.“ → `decision_eis_bewahren` | *tauen:* Material „Tauherz“ (erzählerisch; Flag `story_tauherz`). *bewahren:* Artefakt `art_ewiger_frostsplitter`, `characterPoints: 1` | *tauen:* Lioras Leib und alle Gefrorenen vergehen; Joss stirbt – bei *verschweigen* in Marens Armen; Maren kommt ins Finale. *bewahren:* Maren bleibt bei Joss' Eis und fehlt im Finale; `story_tauherz` nur teuer bei Quendel (`ev_any_quendels_sonderangebot`) |
| **D5** | `dlg_dec_name` | Der Verschlinger: „Nehmt mir den Rest.“ | **„Du heißt Merek Tholen.“** → `decision_name_nennen`, `key_vers` · „Vergiss.“ → `decision_name_verwehen` | *nennen:* alle `lore_vw_*` freigeschaltet, das Geleitlied in seiner Niederschrift. *verwehen:* Artefakt `art_sanduhr_des_vergessenen` | *nennen:* er stirbt als er selbst, gegen seinen Wunsch – „Jetzt weiß ich wieder, wofür ich mich schäme. Das ist besser.“; Fenns zweite Chronik bekommt alle Namen. *verwehen:* die Namen der Dreizehn sind bis auf drei verloren (`sq_vw_namen_der_dreizehn` endet kleiner) |
| **D6** | `dlg_dec_lied` | Sereth, wortlos: Sie hält den Spielern die letzte Zeile hin. | **„Schweig. Es ist genug.“** → `decision_lied_schweigen`, `key_vers` · „Wir singen weiter.“ → `decision_lied_weitersingen` | *schweigen:* Stille; Titel `cos_title_die_zuhoeren`. *weitersingen:* `coopPoints: 2` (das Bindelied stärkt das Band) | *schweigen:* sie lehrt mit ihrem einen Satz den Anfang des Geleitlieds. *weitersingen:* der Chor ist in Kapitel 7 leiser und ferner – die Spieler haben ihn selbst geknebelt (härtere Nharos-Zeilen in `sb_fi_5`) |
| **D7** | `dlg_sb_al_3` | Maren: „Sagt ihm nicht, dass ich lebe.“ | „Von uns erfährt er nichts.“ → `decision_maren_verschweigen` · „Er muss es wissen.“ → `decision_maren_verraten` | *verschweigen:* Quest `sq_al_marens_bitte`. *verraten:* nichts sofort; in `dlg_ilm_nach_al` (Weiche) dankt Ilm mit `soulShards` | *verschweigen:* Maren vertraut (Beats `fk`, Finale). *verraten:* Reva sucht sie (`dlg_reva_maren`), Revas Geständnis kommt früher und milder; Maren meidet die Spieler bis Kapitel 6 |
| **D8** | `dlg_dec_herold`, `cs_vr_exp3_outro` | Emmerich hat niemanden mehr, in dessen Namen er ruft. | „Dein Dienst ist zu Ende.“ → `decision_herold_entlassen` · „Ruf für die Zuflucht.“ → `decision_herold_dienst` | *entlassen:* er legt den Stab ab (Trophäe). *dienst:* er steht ab jetzt im Torhof | *entlassen:* er reiht sich in Kapitel 7 in die Schlange von Auren ein (`sb_fi_1`, Weiche). *dienst:* Hub-Rufe (`npc_emmerich`-Barks), verkündet in `dlg_selma_verlesung` die Wahrheit „im Namen von niemandem“ |
| **D9** | `dlg_ysolde_tauherz` (verlangt `story_tauherz`) | Das Tauherz heilt Ysolde – oder stärkt das Band. | „Es ist deins.“ → `decision_tauherz_ysolde` · „Wir brauchen es selbst.“ → `decision_tauherz_behalten` | *ysolde:* sie wird gesund; Alchemie-Rabatt (Text), `consumables`. *behalten:* `coopPoints: 1`, `characterPoints: 1` | *ysolde:* sie überlebt auch das Ende „Der Preis“. *behalten:* sie stirbt in „Der Preis“; in den anderen Enden bleibt sie krank |
| **D10** | `dlg_sb_ab_1` | Der Chor: „Hört ihr uns?“ | „Wir hören euch.“ → `decision_chor_antworten`, `story_chor_vertraut` · (schweigen) → `decision_chor_schweigen` | *antworten:* `soulShards` (Text: „Sie drängen sich um euch.“) – rein erzählerisch, Dialoge können keinen Fluch setzen. *schweigen:* nichts | *antworten:* schaltet in D12 die Option „Eins werden“ frei; der Chor nennt die Spieler ab jetzt „ihr, die antworten“ |
| **D11** ⚑ | `dlg_ilm_gestaendnis` (Hub, Pflicht für `fi_exp1`) | Ilm hat alles gesagt und bittet um nichts. | „Du kommst mit bis ans Ende.“ → `decision_ilm_vergeben` · „Du bleibst am Tor. Für immer.“ → `decision_ilm_verstossen`; beide setzen `story_ilm_gestanden` | *vergeben:* `coopPoints: 1`. *verstoßen:* Reva übernimmt die Wache (Texte) | *vergeben:* Ilm nimmt in `sb_fi_5` das Kettenende; in „Morgengrauen“ geht er mit Liora. *verstoßen:* Liora hält allein; Ilm überlebt jedes Ende als sterblicher alter Mann |
| **D12** ⚑ | `dlg_dec_schwelle`, `cs_boss_nharos_death` | Was geschieht mit der Schwelle? | siehe §7 | – | bestimmt das Ende |

⚑ = Bundentscheidung.

**Der dritte Weg** (`sq_dritter_weg`, Paket `global`, Geber `npc_selma`, verlangt `story_ilm_gestanden`):
vier `flag`-Ziele → `completeFlags: ['durchlass_bereit']`.

| Ziel-Flag | Bedeutung | Quelle |
|---|---|---|
| `key_geleit` | die Zustimmung des Landes | D1 *welken* **oder** D2 *löschen* |
| `key_zeugin` | Liora ist frei zu gehen | D3 *wahrheit* **oder** D4 *tauen* |
| `key_vers` | die Worte des Geleitlieds | D5 *nennen* **oder** D6 *schweigen* |
| `story_glied_geschmiedet` | das fehlende Glied, umgeschmiedet zum Schlussring | `sq_orrin_glied` → `dlg_brannok_glied` (immer erreichbar) |

Wer in jedem der drei Entscheidungspaare mindestens einmal das Geleit gewählt hat, kann das beste Ende erreichen.

---

## 7. Enden, Epilog, Ewige Finsternis

### 7.1 Die Wahl (`dlg_dec_schwelle`, Paket `fi`)

Nach Phase V steht Nharos als Tür in der schwarzen Sonne. Liora: „Du und du. Jetzt fragt euch keiner mehr. Ihr fragt euch selbst.“

| Option (Text) | `requiresFlag` | setzt | weiter |
|---|---|---|---|
| „Wir tragen es.“ | – | `decision_schwelle_tragen`, `ending_siegel` | `dlg_ending_siegel` |
| „Wir öffnen sie. Wie man eine Tür öffnet.“ | `durchlass_bereit` | `decision_schwelle_oeffnen`, `ending_morgengrauen` | `dlg_ending_morgengrauen` |
| „Wir reißen sie auf.“ | – | `decision_schwelle_aufreissen`, `ending_durchlass` | `dlg_ending_durchlass` |
| „Wir kommen zu euch.“ | `story_chor_vertraut` | `decision_schwelle_eins`, `ending_eins` | `dlg_ending_eins` |

### 7.2 Die vier Enden

`dlg_ending_*` (Paket `fi`) erzählt das Ende in der Arena in 8–14 Zeilen; `cs_ending_*` (Paket `global`) ist die
Schlusssequenz mit Umgebungswechsel. Varianten nach Flags über Weichen (`ilm`, `maren`, `tauherz`, `herold`, `wald`).

**I – „Das achte Siegel“** (`ending_siegel`, `cs_ending_siegel`, env bleibt `eclipse_on`).
Die Spieler nehmen die siebte Last. Liora ist frei und geht – die erste seit siebenhundert Jahren; die schwarze
Sonne flackert ein einziges Mal. Die Spieler setzen sich im Sonnenhof Rücken an Rücken. Die Welt draußen bleibt
heil, die Zuflucht bleibt, die Toten bleiben, wo sie sind. Es ist Ilms Plan, und er funktioniert.
Letztes Bild: zwei sitzende Gestalten, sieben Ketten, eine Laterne ohne Kind.
Fenn: „Sie tragen es. Noch.“
*Weichen:* `ilm_vergeben` – Ilm sagt der Zuflucht alles und bleibt am Tor; `ilm_verstossen` – er geht in die
Finsternis und setzt sich in Sichtweite. `eis_bewahren` – Schnitt auf Maren vor Joss' Eis: zwei Paare, die warten.

**II a – „Morgengrauen“** (`ending_morgengrauen`, `cs_ending_morgengrauen`, env `dawn`). Das wahre Ende.
Das Geleitlied wird gesungen. Das Land stimmt zu. Liora bezeugt, dass sie gehen will. Der Schlussring schließt
den Kreis – andersherum. Die Spieler stellen sich links und rechts in die Tür: zwei Pfosten einer Schwelle. Dann
gehen die Toten Elarions zwischen ihnen hindurch, siebenhundert Jahre lang an einem Nachmittag: die Zehntausend,
der Hof, die Bürger von Auren, die Träger, die dreizehn Paare. Liora zuletzt. Die schwarze Scheibe gleitet zur
Seite. Zum ersten Mal Schatten, die wandern.
Die Spieler bleiben: Ihr Band hält weiter. Sie sind die letzten zwei an der Schwelle und werden eines Tages
gemeinsam gehen, wenn einer loslässt – freiwillig.
Fenn: „Am ersten Morgen wusste niemand, wohin mit den Händen.“
*Weichen:* `ilm_vergeben` – Ilm geht an Lioras Hand („Diesmal halte ich bis zum Ende.“ – „Diesmal musst du nicht.“);
`ilm_verstossen` – er bleibt, altert in einem Atemzug um das, was ihm zusteht, und lebt. `herold_dienst` –
Emmerich verkündet den Morgen. `wald_welken` – der Schössling wirft zum ersten Mal Schatten.

**II b – „Der Preis“** (`ending_durchlass`, `cs_ending_durchlass`, env `dawn_pale`).
Ohne Lied, ohne Zeugin, ohne Zustimmung, ohne Schlussring – oder schlicht, weil die Spieler es so wählen – wird
die Schwelle aufgerissen. Die Toten kommen frei. Aber alles, was an der Schwelle hängt, geht mit der Flut: die
Hohlen fallen, wo sie stehen; Ilm zerfällt; wer in der Zuflucht das Saumfieber hat, stirbt in derselben Stunde
(Ysolde, außer bei `decision_tauherz_ysolde`); Maren, wenn sie noch an Joss hängt. Das Band der Spieler reißt
beinahe: einer hält den anderen über der Kante, und es bleibt eine Narbe. Die Sonne kommt zurück, blass.
Fenn: „Es ist Morgen. Es fehlen viele.“

**III – „Ein einziger Atem“** (`ending_eins`, `cs_ending_eins`, env `eclipse_total`).
Die Spieler gehen in den Chor. Die Grenze löst sich auf, wie Nharos es wollte: niemand hängt mehr an ihr, weil es
sie nicht mehr gibt. Die Finsternis läuft über den Saum hinaus in die Welt. Niemand stirbt mehr. Niemand wird
mehr geboren. In der Zuflucht hören die Menschen mitten im Satz auf, „ich“ zu sagen. Nicht als Schrecken
inszenieren, sondern als Frieden, der einem den Atem nimmt.
Fenns letzter Eintrag bricht ab und geht in anderer Schrift weiter: „Wir schreiben nicht mehr. Wir wissen es schon.“

### 7.3 Epilog (`cs_epilog`, Paket `global`)

Nach jedem Ende dieselbe Sequenz, drei Bilder:
1. Fenns Chronik, letzte Seite, sein Schlusssatz (über `{ t: 'dialog', id: 'dlg_epilog' }` mit Weiche nach `ending_*`).
2. Der Ritualkreis der Zuflucht, leer. In der Mitte steht Lioras Laterne und brennt. Niemand hat sie angezündet.
3. Erzähler: „Die Schwelle vergisst niemanden, der sie getragen hat. Sie erzählt es noch einmal. Dunkler.“
   Titelkarte: **„Ewige Finsternis“**.

Zusätzlich je Ende ein Lore-Eintrag (`lore_epilog_siegel`, `_morgengrauen`, `_durchlass`, `_eins`, `unlockFlag` =
jeweiliges `ending_*`) und je Geleit-Flag eine Vignette (`lore_epilog_wald`, `_glut`, `_krone`, `_eis`, `_name`,
`_lied`, `unlockFlag` = die Geleit-Option der jeweiligen Entscheidung).

### 7.4 Ewige Finsternis (NG+) – was sie erzählerisch ist

Die Ewige Finsternis ist **das Gedächtnis der Schwelle**: die Finsternis, wie die Toten sie erinnern. Je nach Ende
gehen die Spieler als träumendes Siegel (I), als Geleit, das jeden Toten einzeln heimbringt (II a/b), oder als eine
Stimme unter allen (III) noch einmal durch die sieben Länder. Der Rahmen ist für alle Enden derselbe; nur
`dlg_<npc>_ng` unterscheidet per Weiche.

| Was sich ändert | Wie (datengetrieben) | Paket |
|---|---|---|
| Auftakt | `cs_ngplus_intro`: wieder der Ritualkreis. Ilm setzt zu seinem ersten Satz an – „Ihr seid die Ersten, die …“ – und bricht ab: „Verzeiht. Ich wollte etwas anderes sagen.“ | `global` |
| Neue Fragmente | je Gebiet zwei Erinnerungen **aus Sicht der Toten** (`lore_ng_<k>_01/02`, `ngPlus: true`) + sechs Weltfragmente (`lore_ng_welt_01…06`). Quest `sq_ng_gedaechtnis`: alle finden. Das letzte (`lore_ng_welt_06`) kommt von **jenseits** der Schwelle – Lioras Stimme: „Es ist nicht dunkel hier.“ | Gebiete / `global` |
| Bosse erinnern sich | jedes `dlg_boss_<kurz>_pre` endet mit einer Weiche: Option „Wir kennen dich.“ (`requiresFlag: ngplus_unlocked`) → `dlg_boss_<kurz>_pre_ng`. Vorgaben: Urdan: „Zweiherz. Der Wald hat von euch geträumt.“ · Malgrath: „Neuntausendvierhundertdreizehn. Ihr steht doch auf der Liste.“ · Oswin fragt nicht mehr, ob sie mitgekommen ist – er fragt, ob es ihr gut geht · Ylvara: „Ihr schon. Leise diesmal.“ · Merek erinnert sich an alles und hasst es · Sereth spricht von Anfang an mit eigener Stimme · Nharos: „Ihr erzählt es noch einmal. Wir hören zu.“ | Gebiete |
| Der Chor | spricht in NG+-Ereignissen (`requiresFlag: ngplus_unlocked`) offen und freundlich | Gebiete / `global` |
| Hub | `dlg_<npc>_ng` (einmalig): Jeder Hub-NPC hat das Gefühl, einen Satz schon einmal gesagt zu haben | `global` |
| Laterne statt Kind | in NG+-Ereignisräumen steht Lioras Laterne als Requisit; sie selbst tritt nicht mehr auf | Gebiete |

---

## 8. Hub-Dialoge: Reihenfolge und Eigentum

Die ausführbare Reihenfolge steht in `src/data/content/story/npcs.ts`. Schema für jeden der sieben Hub-NPCs
(`X` = `brannok`, `ysolde`, `orrin`, `selma`, `reva`, `ilm`, `fenn`):

| Dialog | Bedingung | einmalig | Paket |
|---|---|---|---|
| `dlg_X_ng` | `ngplus_unlocked` | ja | `global` |
| `dlg_X_nach_ab` | `seal_6_restored` | ja | `ab` (Ilm: stattdessen `dlg_ilm_gestaendnis`) |
| `dlg_X_nach_vw` | `seal_5_restored`, nicht `seal_6_restored` | ja | `vw` |
| `dlg_X_nach_fk` | `seal_4_restored`, nicht `seal_5_restored` | ja | `fk` |
| `dlg_X_nach_vr` | `seal_3_restored`, nicht `seal_4_restored` | ja | `vr` |
| `dlg_X_nach_al` | `seal_2_restored`, nicht `seal_3_restored` | ja | `al` |
| `dlg_X_nach_fw` | `seal_1_restored`, nicht `seal_2_restored` | ja | `fw` |
| `dlg_X_intro` | – | ja | `global` |
| `dlg_X_default_3` | `seal_5_restored` | nein | `global` |
| `dlg_X_default_2` | `seal_3_restored` | nein | `global` |
| `dlg_X_default_1` | – | nein | `global` |

Inhaltsvorgaben der `_nach_<k>`-Dialoge: §4.1 („Bogen“). Länge: `_intro` 8–12 Zeilen, `_nach_<k>` 6–12 Zeilen,
`_default_*` 3–5 Zeilen (werden oft gehört – keine Enthüllungen, kein Witz, der sich abnutzt), `_ng` 4–6 Zeilen.
`_default_3` muss ohne Kenntnis von D11 funktionieren.

**Sonderdialoge:**

| Dialog | NPC | Bedingung | Inhalt | setzt | Paket |
|---|---|---|---|---|---|
| `dlg_ilm_auftrag_fw` | Ilm | nicht `seal_1_restored`, einmalig | Einsatzbesprechung Kapitel I; gibt die zwei Seelenfunken („aus dem Torfeuer“) | – | `fw` |
| `dlg_ilm_auftrag_al` … `_ab` | Ilm | vorheriges Siegel getragen, eigenes nicht; einmalig | Einsatzbesprechung des Kapitels | – | `al`, `vr`, `fk`, `vw`, `ab` |
| `dlg_ilm_gestaendnis` | Ilm | `seal_6_restored`, nicht `story_ilm_gestanden` | Ilm erzählt alles, ungefragt und ohne Bitte. Einzige Hub-Zeile des Chors. Endet mit **D11**. 16–24 Zeilen | `story_ilm_gestanden`, `decision_ilm_*` | `ab` |
| `dlg_ilm_auftrag_fi` | Ilm | `story_ilm_gestanden`, einmalig | Weiche `ilm`: *vergeben* – er öffnet das Tor und sagt, dass er nachkommt; *verstoßen* – er öffnet es wortlos, Reva steht daneben | – | `fi` |
| `dlg_ilm_default_vergeben` / `_verstossen` | Ilm | jeweiliges `decision_ilm_*` | Dauerschleife nach dem Geständnis | – | `ab` |
| `dlg_reva_maren` | Reva | `decision_maren_verraten`, einmalig | Sie hat Maren gefunden und laufen lassen. Erstes halbes Geständnis | – | `al` |
| `dlg_ysolde_fieber` | Ysolde | `exp_fk_exp1_done`, einmalig | Das Fieber kommt heraus; vergibt `sq_ysolde_fieber` | `story_ysolde_fieber` | `fk` |
| `dlg_ysolde_tauherz` | Ysolde | `story_tauherz`, nicht `story_tauherz_entschieden` | **D9** | `story_tauherz_entschieden`, `decision_tauherz_*` | `fk` |
| `dlg_selma_vw_vergessen` | Selma | `exp_vw_exp1_done`, nicht `seal_5_restored`, einmalig | Ihre Seiten sind leer; sie hat vergessen, dass die Spieler fort waren | – | `vw` |
| `dlg_fenn_vw_leere_seite` | Fenn | wie oben | Leere Seite; er hält es für einen Tintenfehler | – | `vw` |
| `dlg_orrin_kettenglied` | Orrin | `exp_ab_exp2_done`, einmalig | Er zeigt das Glied; vergibt `sq_orrin_glied` | – | `ab` |
| `dlg_orrin_glied_uebergabe` | Orrin | `completeDialog` von `sq_orrin_glied` | Er schenkt es her | (Quest setzt `story_glied_erhalten`) | `ab` |
| `dlg_brannok_glied` | Brannok | `story_glied_erhalten`, nicht `story_glied_geschmiedet` | Er schmiedet das Glied zum Schlussring; erkennt die Arbeit seines Urahns | `story_glied_geschmiedet` | `ab` |
| `dlg_selma_verlesung` | Selma | `story_ilm_gestanden`, einmalig | Sie verliest die Wahrheit im Torhof. Weichen `krone`, `herold`. Vergibt `sq_dritter_weg` | – | `ab` |
| `dlg_schoessling_keim` / `_spross` / `_baum` | Schössling | – / `seal_3_restored` / `seal_5_restored` | Wachstumsstufen (§4.2) | – | `fw` |
| `dlg_schoessling_zeugnis` | Schössling | `story_ilm_gestanden`, einmalig | Er spricht für das Land: „Urdan hat Ja gesagt, als man ihn belog. Ich sage Ja, weil man mich gefragt hat.“ | – | `fw` |
| `dlg_schoessling_ng` | Schössling | `ngplus_unlocked`, einmalig | – | – | `fw` |
| `dlg_emmerich_zuflucht` | Emmerich | `decision_herold_dienst` | Hub-Ausrufer; verkündet Tagesnichtigkeiten mit vollem Ernst | – | `vr` |
| `dlg_emmerich_default` | Emmerich | – | Formelrede in der Wildnis | – | `global` |
| `dlg_quendel_erstkontakt` | Quendel | einmalig | erstes Geschäft | – | `global` |
| `dlg_quendel_nach_e1` / `_nach_e2` / `_ng` / `_default` | Quendel | `seal_3_restored` / `seal_5_restored` / `ngplus_unlocked` / – | Händlergespräche; nach E2a weiß er, an wen er die Ringe verkauft hat | – | `global` |
| `dlg_laternenkind_default`, `dlg_liora_default`, `dlg_maren_default` | – | – | Rückfall, 2–3 Zeilen, falls ein Raum sie außerhalb eines Beats zeigt | – | `global` |
| `dlg_epilog` | (Erzähler/Fenn) | in `cs_epilog` | Fenns Schlusssatz, Weiche nach `ending_*` | – | `global` |

---

## 9. Nebeninhalte

Objektiv-Typen laut `QuestObjective`. „Geber“ = `QuestDef.giver`. Alle Texte deutsch; `desc` zwei Sätze.

### 9.1 Nebenquests (`sq_*`)

| id | Name | Geber | Paket | Ziel (Kurz) | Erzählzweck |
|---|---|---|---|---|---|
| `sq_ankunft` | Die Letzte Zuflucht | `npc_ilm` | `global` | `talk` mit allen sieben Hub-NPCs | Einführung; setzt S8–S10 |
| `sq_fw_tagebuch` | Zwei Schlafrollen | `npc_selma` | `fw` | `lore ids [lore_fw_04, lore_fw_05]` | früheres Paar (S3) |
| `sq_fw_aldwins_abloesung` | Abgelöst | `npc_fenn` | `fw` | `kill fw_mb_hohler_ritter`, `lore ids [lore_fw_08]`, `talk npc_reva` | Aldwins Helm kommt in die Trophäenhalle |
| `sq_fw_schoessling` | Erde, Wasser, Zeit | `npc_schoessling` | `fw` | verlangt `decision_wald_welken`; `expedition` ×3 in beliebigen Gebieten, Materialabgabe (`flag`) | der Schössling wächst |
| `sq_al_marens_bitte` | Was eine Halbe braucht | `npc_maren` | `al` | verlangt `decision_maren_verschweigen`; `craft` ×3, `event ev_al_marens_versteck` | Vertrauen zu Maren |
| `sq_al_heerliste` | Zehntausend Namen | `npc_fenn` | `al` | `lore ids [lore_al_01, lore_al_04, lore_al_12]` | Fenn lernt, was Zahlen sind |
| `sq_al_schmiedezeichen` | Meister Branns Hammer | `npc_brannok` | `al` | `kill` Elite ×5 in den Aschelanden, `lore ids [lore_al_07]` | Brannoks Herkunft |
| `sq_vr_ausruferrolle` | Der letzte Erlass | `npc_emmerich` | `vr` | `lore ids [lore_vr_08]`, `room event` ×2 | Emmerichs unvollendete Verkündung |
| `sq_vr_irmelines_gebet` | Für das Kind | `npc_selma` | `vr` | `lore ids [lore_vr_07]`, `event ev_vr_spieluhr` | die Amme |
| `sq_vr_sonnenglas` | Licht auf Vorrat | `npc_orrin` | `vr` | Material `mat_vr_tiefenperle`-Abgabe (`flag`), `hub artifact 2` | Orrins Sammelwut, Sonnenglas erklärt |
| `sq_ysolde_fieber` | Befund | `npc_ysolde` | `fk` | `flag story_tauherz`, `talk npc_ysolde` | führt zu D9 |
| `sq_fk_joss_brief` | Nicht abgeschickt | `npc_maren` | `fk` | `lore ids [lore_fk_06]`, `talk npc_maren` | Joss' Brief |
| `sq_fk_gefrorener_zug` | Drei Laternen | `npc_reva` | `fk` | `event ev_fk_gefrorener_zug` ×1, `room shrine` ×3 | der Trauerzug bekommt Licht |
| `sq_vw_namen_der_dreizehn` | Die zweite Chronik | `npc_fenn` | `vw` | `lore ids [lore_vw_05]`, `flag story_register_der_dreizehn`, `hub trophy 3` | die Namen an die Wand der Trophäenhalle |
| `sq_vw_quendels_schuld` | Auf Treu und Waage | `npc_quendel` | `vw` | `event ev_vw_quendels_schuldschein`, `loot rare` ×10 | wem Quendel etwas schuldet (Liora: eine Laterne) |
| `sq_vw_leere_seiten` | Leere Seiten | `npc_selma` | `vw` | `lore count 8` aus `lore_vw_*` | Selmas Seiten füllen sich |
| `sq_orrin_glied` | Das fehlende Glied | `npc_orrin` | `ab` | `flag story_siebte_kette`, `expedition region abgrund` ×2 (er braucht Rissgewebe, um das Glied einzuschlagen, „damit das Tor es nicht hört“), `talk npc_orrin` → `completeFlags: story_glied_erhalten`; Belohnung u. a. `art_glied_der_seelenkette` | Schlüssel zum dritten Weg |
| `sq_ab_erstes_paar` | Hedda und Corvin | `npc_fenn` | `ab` | `kill ab_mb_risswandler`, `lore ids [lore_ab_02, lore_ab_12]` | das erste Paar bekommt ein Fach mit Namen |
| `sq_ab_geleitlied` | Das andere Lied | `npc_selma` | `ab` | `lore ids [lore_fw_09, lore_ab_08, lore_fi_09]` | das Geleitlied wird vollständig (Bonus-Lore, kein Schlüssel) |
| `sq_dritter_weg` | Der dritte Weg | `npc_selma` | `global` | vier `flag`-Ziele (§6) → `durchlass_bereit` | Voraussetzung für „Morgengrauen“ |
| `sq_fi_brief_des_koenigs` | An meine Tochter | `npc_liora` | `fi` | `lore ids [lore_fi_13]`, `room event` ×1 | Oswins Brief erreicht sie |
| `sq_fi_richterbuch` | Zwei Einträge | `npc_reva` | `fi` | `flag story_e3_buch`, `talk npc_reva` | Revas letztes Stück Wahrheit |
| `sq_fi_baecker` | Brot für niemanden | `npc_brannok` | `fi` | `event ev_fi_baeckerei` | Alltag in Auren |
| `sq_zuflucht_ausbau` | Mauern, die bleiben | `npc_brannok` | `global` | `hub` alle Gebäude Stufe 3 | Hub-Fortschritt |
| `sq_bibliothek_luecken` | Lücken | `npc_selma` | `global` | `lore count 40` | Sammelanreiz |
| `sq_ng_gedaechtnis` | Das Gedächtnis der Schwelle | `npc_fenn` | `global` | `ngPlus`; `lore ids` alle `lore_ng_*` | NG+-Rahmen |

### 9.2 Koop-Quests (`cq_*`) – erzählen vom Band

| id | Name | Geber | Paket | Ziel |
|---|---|---|---|---|
| `cq_erstes_band` | Derselbe Atem | `npc_reva` | `global` | `soulAct` ×1, `revive` ×1, `synergy` ×3 |
| `cq_resonanz` | Zugleich | `npc_reva` | `global` | `soulAct` ×25 |
| `cq_ohne_funken` | Niemand fällt | `npc_ilm` | `global` | `expedition` ×3 mit `noDowns` |
| `cq_fw_zweiherz` | Zweiherz | `npc_reva` | `fw` | `room puzzle` ×3, `region fluesterwald` |
| `cq_al_loeschkette` | Löschkette | `npc_brannok` | `al` | `synergy` ×15 in den Aschelanden |
| `cq_vr_schleusen` | Zwei Räder | `npc_orrin` | `vr` | `expedition region versunkenes_reich` mit `noDowns` |
| `cq_fk_waermen` | Einander wärmen | `npc_ysolde` | `fk` | `revive` ×5 |
| `cq_vw_gleichschritt` | Zwei Kerben | `npc_selma` | `vw` | `soulAct` ×10, `expedition vw_exp2` |
| `cq_ab_spiegel` | Kein Spiegelbild | `npc_reva` | `ab` | `expedition region abgrund` `underMinutes: 22` |
| `cq_fi_zusammen` | Hand in Hand | `npc_liora` | `fi` | `revive` ×3, `soulAct` ×10, `expedition fi_exp2` |

### 9.3 Kopfgelder (`bq_*`, `repeatable: true`, Geber `npc_fenn` – das Kopfgeldbrett hängt ab Stufe 3 in der Trophäenhalle)

| id | Name | Paket | Ziel |
|---|---|---|---|
| `bq_fw_dornen` · `bq_fw_hirsch` | Dornen jäten · Der alte Hirsch | `fw` | `kill fw_dornling` ×40 · `kill fw_alter_hirsch` ×3 |
| `bq_al_zunder` · `bq_al_koloss` | Zunder · Magma | `al` | `kill al_zundertraeger` ×12 · `kill al_magmakoloss` ×3 |
| `bq_vr_harpuniere` · `bq_vr_koloss` | Harpunen · Korallen | `vr` | `kill vr_harpunier` ×20 · `kill vr_korallenkoloss` ×3 |
| `bq_fk_garde` · `bq_fk_hauer` | Die Eisgarde · Gletscherhauer | `fk` | `kill fk_reifklinge` ×25 · `kill fk_gletscherhauer` ×3 |
| `bq_vw_kaefer` · `bq_vw_duenenbrecher` | Buchkäfer · Dünenbrecher | `vw` | `kill vw_buchkaefer` ×50 · `kill vw_duenenbrecher` ×3 |
| `bq_ab_nachbilder` · `bq_ab_schlepper` | Nachbilder · Kettenschlepper | `ab` | `kill ab_nachbild` ×12 · `kill ab_kettenschlepper` ×3 |
| `bq_fi_haescher` · `bq_fi_gebeinriese` | Seelenhäscher · Gebeinriesen | `fi` | `kill fi_seelenhaescher` ×12 · `kill fi_gebeinriese` ×3 |
| `bq_elitejagd` · `bq_siegelwaechter` · `bq_freie_expedition` | Elitejagd · Wächterjagd · Freie Expedition | `global` | `kill elite` ×10 · `kill category miniboss` ×3 · `expedition` ×1 mit `minModifiers: 2` |

### 9.4 Ereignisräume (`ev_*`)

Jedes Ereignis: 2–4 Sätze `text`, 2–3 Optionen, jede Option mit mindestens zwei gewichteten Ausgängen. Kein
Ereignis erklärt die Handlung; jedes zeigt ein Stück Welt. Der Chor darf in `EventOutcome.text` vorkommen (kursiv
denken, eine Zeile). `once: true` für alle mit Flag-Ausgang.

| id | Name | Staging | Kern |
|---|---|---|---|
| `ev_fw_fluesternder_baum` | Der flüsternde Baum | `whisper_tree` | zuhören (Segen oder Fluch) oder Ohren verschließen |
| `ev_fw_laternenlicht` | Ein Licht abseits des Wegs | `lantern_path` | folgen (Schatz) oder nicht (es ist nicht ihre Laterne → Hinterhalt) |
| `ev_fw_altes_lager` | Ein altes Lager | `camp_abandoned` | Vorräte nehmen oder liegen lassen; eine Schlafrolle ist für zwei |
| `ev_fw_wurzelbrunnen` | Der Wurzelbrunnen | `root_well` | trinken: Heilung oder Gift – der Wald kann nicht sterben und teilt das |
| `ev_fw_hohler_jaeger` | Der Jäger, der anlegt | `frozen_hunter` | seinen Pfeil lösen (er sinkt zusammen, Dank als Beute) oder ihn nehmen |
| `ev_al_warteschlange` | Die Reihe | `queue_pyre` | einen Hohlen vorlassen und anzünden (LP-Kosten, Segen) oder vorbeigehen |
| `ev_al_zaehlstein` | Der Zählstein | `tally_stone` | eine Kerbe hinzufügen / die eigene Nummer suchen (es gibt keine) |
| `ev_al_glutopfer` | Glutopfer | `forge_altar` | Gold ins Feuer: Aufwertung oder Verlust |
| `ev_al_feldpost` | Feldpost | `mail_sack` | Briefe lesen (XP, Lore) oder verbrennen (Segen des Aschepriesters) |
| `ev_al_marens_versteck` | Marens Versteck | `camp_hidden` | verlangt `decision_maren_verschweigen`; Vorräte dalassen |
| `ev_vr_audienz` | Audienz | `herald_post` | Emmerich ruft auf: knien, stehen bleiben oder einen falschen Namen nennen |
| `ev_vr_wunschbrunnen` | Der Brunnen unter dem See | `well_sunken` | Münzen werfen – sie sinken langsamer als sie sollten |
| `ev_vr_spieluhr` | Die Spieluhr | `nursery_ruin` | aufziehen: Erinnerung (Lore) oder die Hofdamen kommen nachsehen |
| `ev_vr_schleusenrad` | Das Schleusenrad | `sluice_wheel` | Raum trockenlegen (Truhe) oder fluten (Abkürzung, Hinterhalt) |
| `ev_vr_bankett` | Das ertrunkene Bankett | `banquet_sunken` | sich setzen (Segen des Hofs, Fluch „nass“) oder ablehnen |
| `ev_fk_erfrorener_bote` | Der erfrorene Bote | `frozen_messenger` | auftauen: Botschaft oder er zerspringt |
| `ev_fk_feuerschale` | Die Feuerschale | `brazier_rest` | das Feuer mit einem Gefrorenen teilen (S17) |
| `ev_fk_eisspiegel` | Der Eisspiegel | `ice_mirror` | hineinsehen: man sieht nur den Partner |
| `ev_fk_wiegenlied` | Das Wiegenlied | `frozen_chapel` | mitsummen (Ruhe: Heilung, aber Kälte) oder weghören |
| `ev_fk_gefrorener_zug` | Drei Laternen | `frozen_procession` | die Laternen des Trauerzugs entzünden (Quest) |
| `ev_vw_namenloser_grabstein` | Der glatte Stein | `blank_grave` | einen Namen einritzen: den eigenen, den des Partners oder keinen |
| `ev_vw_stundenglas` | Das Stundenglas | `hourglass` | umdrehen: Zeit geschenkt oder genommen |
| `ev_vw_fata_morgana` | Die Stadt in der Luft | `mirage` | hingehen (Sahrem, wie es war – Lore) oder nicht |
| `ev_vw_buchkaefer_nest` | Das Nest | `beetle_nest` | ein Buch füttern (Beute) oder das Nest ausräuchern (Kampf) |
| `ev_vw_quendels_schuldschein` | Der Schuldschein | `camp_merchant` | Quendels älteste Schuld einsehen |
| `ev_ab_echo` | Die eigene Stimme | `echo_bridge` | ihr antworten oder nicht; sie weiß, was der Partner gleich sagt |
| `ev_ab_schwebender_altar` | Der schwebende Altar | `floating_altar` | Seelenenergie opfern für einen Segen |
| `ev_ab_falscher_ausgang` | Zwei Türen | `twin_doors` | jeder Spieler sieht eine andere als die richtige (Abstimmung!) |
| `ev_ab_kettenglied` | Ein loses Glied | `chain_pit` | ziehen: etwas zieht zurück |
| `ev_ab_bote_der_toten` | Eine Bitte | `whisper_niche` | ein Toter bittet, einen Satz mitzunehmen (wird in Kapitel 7 eingelöst: Lore) |
| `ev_fi_anstehende` | Die Schlange | `queue_city` | sich einreihen (Fluch, großer Segen) oder vorbeigehen |
| `ev_fi_baeckerei` | Die Bäckerei | `bakery` | dem Bäcker das Blech abnehmen (Quest) |
| `ev_fi_sonnenuhr` | Die Sonnenuhr | `sundial` | sie wirft keinen Schatten; die Spieler auch nicht |
| `ev_fi_richtstuhl` | Der Richtstuhl | `court_hall` | über eine Seele urteilen: gehen lassen / halten / sich weigern |
| `ev_fi_kinderlaterne` | Eine zweite Laterne | `lantern_shop` | Ilm hat Lioras Laterne hier gekauft (Lore) |
| `ev_any_seelenwuerfel` | Der Seelenwürfel | `dice_altar` | würfeln um Scherben |
| `ev_any_quendels_sonderangebot` | Sonderangebot | `camp_merchant` | teure Einzelstücke; bei `decision_eis_bewahren` auch das Tauherz (setzt `story_tauherz`) |
| `ev_any_rastfeuer_fremder` | Ein Fremder am Feuer | `campfire_stranger` | ein Hohler wärmt sich. Das Feuer wärmt ihn nicht. Euch kaum (S17) |
| `ev_any_verfluchte_truhe` | Die verfluchte Truhe | `chest_cursed` | öffnen mit Fluch oder liegen lassen |
| `ev_any_schrein_der_sieben` | Schrein der Sieben | `shrine_seven` | beten wie die Legende es lehrt; mit `story_e2a` zusätzliche Option „Wir tragen euch.“ |

---

## 10. Lore-Katalog

Kategorien laut `LoreDef.category`. Länge: Dokumente 60–140 Wörter, Erinnerungen 40–100, Akten 120–200.
`order` = laufende Nummer. Fundort „Beat“ = über `StoryBeatDef.lore`; sonst `lore_tablet`/`memory_echo` in den
genannten Expeditionen (Zufallsfund) oder Questbelohnung.

### Flüsterwald (`fw`)

| id | Titel | Kategorie | Fundort | Inhalt |
|---|---|---|---|---|
| `lore_fw_01` | Der Hainfrieden | legende | `sb_fw_1` | Pakt zwischen Haus Elar und den Altwesen |
| `lore_fw_02` | Bannwald-Erlass | dokument | `sb_fw_3` | „… bis die Zügelung vollbracht ist“ |
| `lore_fw_03` | Das Wandbild der Sieben | legende | `sb_fw_2` | offizielle Legende im Wortlaut |
| `lore_fw_04` | Tagebuch eines Paares, erste Seite | tagebuch | `sb_fw_4` | Tilda und Bero, neuntes Paar (S3) |
| `lore_fw_05` | Tagebuch eines Paares, letzte Seite | tagebuch | `fw_exp3`, Geheimraum | „Es wird schwerer. Ilm sagt, das vergeht.“ |
| `lore_fw_06` | Was die Blätter sagen | erinnerung | `fw_exp1` | eine Försterin schreibt Wortfetzen mit |
| `lore_fw_07` | Jagdbuch von Lindholm | dokument | `fw_exp2` | letzter Eintrag: „Das Wild bleibt stehen.“ |
| `lore_fw_08` | Aldwins Wachbefehl | dokument | `fw_exp2` | „Bis zur Ablösung.“ |
| `lore_fw_09` | Lied vom Tor im Grund | legende | `sb_fw_6` | Altwesen bringen ihre Toten zum Tor (Saat E3) |
| `lore_fw_10` | Der Hüter und der Archivar | erinnerung | `sb_fw_5` | Merek sagt „heilen“ |
| `lore_fw_11` | Notiz einer Saumgängerin | tagebuch | `fw_exp1` | der Wald wächst über Nacht nach |
| `lore_fw_12` | Die Tochter des Hüters | legende | `fw_exp1` | die Dornenkönigin |
| `lore_akte_dornenkoenigin`, `lore_akte_hohler_ritter` | Wächterakten | bossakte | nach dem Sieg | §3.8 |
| `lore_boss_waldhueter` | Akte: Urdan | bossakte | `mq_fw_3` | §3.1 |
| `lore_ng_fw_01`, `_02` | Was der Hirsch sah · Die Dornenkönigin träumt | erinnerung (NG+) | NG+ | |

### Aschelande (`al`)

| id | Titel | Kategorie | Fundort | Inhalt |
|---|---|---|---|---|
| `lore_al_01` | Heerliste der Glutmark | dokument | `sb_al_1` | zehntausend Namen, Auszug |
| `lore_al_02` | Gussauftrag der Krone | dokument | `sb_al_4` | S5 |
| `lore_al_03` | Feldgebet des Kaplans Vorn | dokument | `al_exp2` | |
| `lore_al_04` | Brief eines Rekruten | tagebuch | `sb_al_2` | Brief nach Hause, Vortag |
| `lore_al_05` | Die erste Stunde | erinnerung | `al_exp1` | Malgrath sieht sein Heer stillstehen |
| `lore_al_06` | Die Zählung | dokument | `sb_al_1` | Malgraths Strichliste |
| `lore_al_07` | Schmiedezeichen | dokument | `sb_al_4` | Meister Branns Zeichen |
| `lore_al_08` | Marens Zettel | tagebuch | `sb_al_3` | S7 |
| `lore_al_09` | Vom Feuer, das ein Ende macht | legende | `al_exp1` | |
| `lore_al_10` | Schlackenprotokoll | dokument | `al_exp2` | „Der Abraum bewegt sich.“ |
| `lore_al_11` | Der Befehl | erinnerung | `sb_al_6` | „Zu Befehl.“ |
| `lore_al_12` | Der Letzte in der Reihe | tagebuch | `sb_al_5` | Kerben eines Wartenden |
| `lore_akte_schlackenbestie`, `lore_akte_aschepriester`, `lore_boss_malgrath` | Akten | bossakte | nach dem Sieg / `mq_al_3` | |
| `lore_ng_al_01`, `_02` | Nummer 9 413 · Vorn betet für sich | erinnerung (NG+) | NG+ | |

### Das versunkene Königreich (`vr`)

| id | Titel | Kategorie | Fundort | Inhalt |
|---|---|---|---|---|
| `lore_vr_01` | Hofordnung von Tiefenhall | dokument | `sb_vr_1` | |
| `lore_vr_02` | Krankenblatt der Prinzessin | dokument | `sb_vr_2` | Graues Fieber, Verlauf |
| `lore_vr_03` | Kinderzeichnung: Die Laterne | erinnerung | `sb_vr_2` | S11 |
| `lore_vr_04` | Schleusenbuch | dokument | `vr_exp1` | „Auf Befehl Seiner Majestät: fluten.“ |
| `lore_vr_05` | Der Rat der Sieben | erinnerung | `sb_vr_3` | |
| `lore_vr_06` | Brief an die Sieben | dokument | `sb_vr_4` | der Befehl |
| `lore_vr_07` | Irmelines Gebetbuch | tagebuch | `vr_exp2` | |
| `lore_vr_08` | Emmerichs Ausruferrolle | dokument | `vr_exp1` | letzter Erlass bricht ab |
| `lore_vr_09` | Der Gütige | legende | `vr_exp1` | warum man Oswin liebte |
| `lore_vr_10` | Ylvaras Bedingung | dokument | `sb_vr_4` | ihr Brief |
| `lore_vr_11` | Der leere Stuhl | erinnerung | `sb_vr_5` | |
| `lore_vr_12` | Die Nacht der Zügelung | erinnerung | `sb_vr_6` | E1 |
| `lore_vr_13` | Lied der Kronschiffer | legende | `vr_exp2` | |
| `lore_akte_gezeitenwaechter`, `lore_akte_ertrunkene_hofdame`, `lore_boss_letzter_koenig` | Akten | bossakte | | |
| `lore_ng_vr_01`, `_02` | Irmeline singt · Was der König dem Stuhl erzählte | erinnerung (NG+) | NG+ | |

### Frostkrone (`fk`)

| id | Titel | Kategorie | Fundort | Inhalt |
|---|---|---|---|---|
| `lore_fk_01` | Marens Lagerbuch | tagebuch | `sb_fk_1` | S13 |
| `lore_fk_02` | Der Gefrorene Zug | erinnerung | `sb_fk_2` | |
| `lore_fk_03` | Wiegenlied von Hochfirn | legende | `sb_fk_3` | zwei Strophen (Text ist Kanon für Ylvaras Summen) |
| `lore_fk_04` | Die Bedingung | erinnerung | `sb_fk_3` | |
| `lore_fk_05` | Tjarks Wachbuch | dokument | `fk_exp2` | |
| `lore_fk_06` | Joss' Brief | tagebuch | `sb_fk_4` | nicht abgeschickt |
| `lore_fk_07` | Vom Wyrm und dem Mädchen | legende | `fk_exp1` | Ylvara als Kind |
| `lore_fk_08` | Gruftregister der Könige | dokument | `sb_fk_5` | letzter Eintrag: Liora, dreizehn |
| `lore_fk_09` | Was gefroren ist | dokument | `fk_exp2` | Ylvaras Notizen zum zeitlosen Eis |
| `lore_fk_10` | Joss | erinnerung | `sb_fk_4` | |
| `lore_fk_11` | Das Gesicht im Eis | erinnerung | `sb_fk_5` | |
| `lore_fk_12` | Ihr Name | erinnerung | `sb_fk_6` | |
| `lore_fk_13` | Auftrag an das dreizehnte Paar | dokument | `sb_fk_1` | in Ilms Hand: „Ihr seid die Ersten …“ |
| `lore_akte_frostwyrm`, `lore_akte_eisgardist`, `lore_boss_ylvara` | Akten | bossakte | | |
| `lore_ng_fk_01`, `_02` | Joss zählt · Der Wyrm erinnert sich | erinnerung (NG+) | NG+ | |

### Die vergessene Wüste (`vw`)

| id | Titel | Kategorie | Fundort | Inhalt |
|---|---|---|---|---|
| `lore_vw_01` | Wegweiser ohne Schrift | erinnerung | `sb_vw_1` | |
| `lore_vw_02` | Quendels Kontobuch, Seite 14 | dokument | `sb_vw_2` | vierzehn Paar Ringe |
| `lore_vw_03` | Vorlesung über das Tor im Grund | dokument | `sb_vw_3` | Mereks Theorie |
| `lore_vw_04` | Der Lehrsaal | erinnerung | `sb_vw_3` | S14 |
| `lore_vw_05` | Register der Dreizehn | dokument | `sb_vw_4` | Namen und Jahre (§12.3) |
| `lore_vw_06` | Der Vertrag der Sieben | dokument | `sb_vw_5` | E2a, Übertragungsklausel im Wortlaut |
| `lore_vw_07` | Randnotiz: nha-ros | dokument | `sb_vw_5` | „*ros*: holen? reißen? Ich wähle reißen. Es klingt dringlicher.“ (Saat E3) |
| `lore_vw_08` | Tagebuch des Archivars, letzte lesbare Seite | tagebuch | `sb_vw_6` | |
| `lore_vw_09` | Die Stadt der tausend Schreiber | legende | `vw_exp1` | Sahrem |
| `lore_vw_10` | Wartungsbuch des Stundenwerks | dokument | `vw_exp2` | |
| `lore_vw_11` | Was der Sand nimmt | legende | `vw_exp1` | |
| `lore_vw_12` | Glasschrift: ein Gesicht | erinnerung | `sb_vw_4` | Ilms Gesicht |
| `lore_vw_13` | Brief des Schülers | dokument | `vw_exp2` | der junge Ilm zweifelt |
| `lore_akte_grabwaechter`, `lore_akte_skarabaeenmutter`, `lore_boss_sandverschlinger` | Akten | bossakte | | |
| `lore_ng_vw_01`, `_02` | Das vierzehnte Paar Ringe · Merek, bevor er Sand war | erinnerung (NG+) | NG+ | |

### Der Abgrund (`ab`)

| id | Titel | Kategorie | Fundort | Inhalt |
|---|---|---|---|---|
| `lore_ab_01` | Stimmen, die man kennt | erinnerung | `sb_ab_1` | |
| `lore_ab_02` | Hedda und Corvin | erinnerung | `sb_ab_2` | das erste Paar |
| `lore_ab_03` | Die siebte Kette | erinnerung | `sb_ab_3` | |
| `lore_ab_04` | Der Spiegel | erinnerung | `sb_ab_4` | S16 |
| `lore_ab_05` | Lied der Sieben Ketten, erste Strophe | legende | `ab_exp1` | Kanon-Text des Bindelieds (4 Zeilen) |
| `lore_ab_06` | Sereths Stimmbuch | tagebuch | `ab_exp2` | „Ich darf nicht aufhören.“ |
| `lore_ab_07` | Was die Stimme weiß | erinnerung | `sb_ab_5` | E2b |
| `lore_ab_08` | Geleitlied der Altwesen | legende | `sb_ab_6` | Kanon-Text (4 Zeilen) |
| `lore_ab_09` | Protokoll der Kettenprobe | dokument | `sb_ab_3` | |
| `lore_ab_10` | Loslassen | erinnerung | `sb_ab_5` | Ilms Sicht |
| `lore_ab_11` | Er heißt nicht Verschlinger | erinnerung | `sb_ab_6` | S15 |
| `lore_ab_12` | Zwei Ringe, verschmolzen | dokument | `sb_ab_2` | |
| `lore_akte_risswandler`, `lore_akte_spiegelzwilling`, `lore_boss_stimme_der_leere` | Akten | bossakte | | |
| `lore_ng_ab_01`, `_02` | Hedda und Corvin, letzter Tag · Die Zeile, die Sereth nie sang | erinnerung (NG+) | NG+ | |

### Das Reich der Finsternis (`fi`)

| id | Titel | Kategorie | Fundort | Inhalt |
|---|---|---|---|---|
| `lore_fi_01` | Die Stadt, die ansteht | erinnerung | `sb_fi_1` | |
| `lore_fi_02` | Das Buch des Richters | dokument | `sb_fi_2` | E3 |
| `lore_fi_03` | Erlass über das Sterben (Entwurf) | dokument | `sb_fi_2` | Tod nur noch mit Erlaubnis der Krone |
| `lore_fi_04` | Die Nacht der Zügelung – von innen | erinnerung | `sb_fi_3` | Lioras Sicht |
| `lore_fi_05` | Am Saum | erinnerung | `sb_fi_4` | E3 |
| `lore_fi_06` | Bäckerbuch von Auren | tagebuch | `sb_fi_1` | ein gewöhnlicher letzter Tag |
| `lore_fi_07` | Predigt zum Tag der Schwarzen Sonne | dokument | `fi_exp1` | |
| `lore_fi_08` | Lioras Schulheft | tagebuch | `sb_fi_3` | „Was ist hinter dem Tod, Meister Ilm?“ – „Ich weiß es nicht, Hoheit.“ |
| `lore_fi_09` | Nha-Ros | legende | `sb_fi_5` | die volle Überlieferung der Altwesen |
| `lore_fi_10` | Die Schwelle | erinnerung | `sb_fi_5` | |
| `lore_fi_11` | Gebeinregister | dokument | `fi_exp2` | |
| `lore_fi_12` | Letzter Eintrag der Sternwarte | dokument | `fi_exp2` | „Erwartete Dauer der Verfinsterung: vier Minuten.“ |
| `lore_fi_13` | Brief des Königs an seine Tochter | dokument | `sb_fi_6` | nie zugestellt |
| `lore_akte_seelenrichter`, `lore_akte_knochenkoloss`, `lore_boss_nharos` | Akten | bossakte | | |
| `lore_ng_fi_01`, `_02` | Der Bäcker von Auren · Zwei am Saum | erinnerung (NG+) | NG+ | |

### Weltchronik und Sonstiges (`global`)

| id | Titel | Kategorie | `unlockFlag` | Inhalt |
|---|---|---|---|---|
| `lore_chronik_01` | Die Gründung Elarions | chronik | – | |
| `lore_chronik_02` | Sonnenglas und Lichtwerk | chronik | – | |
| `lore_chronik_03` | Der Verschlinger | chronik | – | offizielle Fassung |
| `lore_chronik_04` | Die Sieben Heiligen | chronik | – | offizielle Fassung |
| `lore_chronik_05` | Ilmar der Standhafte | chronik | – | offizielle Fassung |
| `lore_chronik_06` | Die Saumwacht | chronik | – | |
| `lore_chronik_07` | Die Letzte Zuflucht | chronik | – | |
| `lore_chronik_08` | Die Siegel brechen | chronik | – | seit 641 n. F. |
| `lore_chronik_09` | Die Seelengebundenen | chronik | – | „das erste Paar“ – so steht es da |
| `lore_chronik_10` | Der Saum und das Draußen | chronik | – | |
| `lore_chronik_11` | Berichtigung I: Die Zügelung | chronik | `decision_krone_wahrheit` (sonst erst `story_ilm_gestanden` als `lore_chronik_11b`) | in Selmas Hand |
| `lore_chronik_12` | Berichtigung II: Die Träger | chronik | `seal_5_restored` | |
| `lore_chronik_13` | Berichtigung III: Der Torwächter | chronik | `story_ilm_gestanden` | |
| `lore_chronik_14` | Berichtigung IV: Der Heimholer | chronik | `seal_7_restored` | |
| `lore_chronik_15` | Die vierzehn Paare | chronik | `story_register_der_dreizehn` | |
| `lore_epilog_siegel`, `_morgengrauen`, `_durchlass`, `_eins` | Fenns letzter Eintrag (je Ende) | chronik | jeweiliges `ending_*` | |
| `lore_epilog_wald`, `_glut`, `_krone`, `_eis`, `_name`, `_lied` | Geleit-Vignetten | erinnerung | Geleit-Option der Entscheidung | ein Bild, was aus dem Träger wurde |
| `lore_ng_welt_01` … `_06` | Vor den Menschen · Ilm, erster Winter · Die Paare zwei bis zwölf · Draußen · Die Laterne · Es ist nicht dunkel hier | erinnerung (NG+) | `ngplus_unlocked` | §7.4 |

**Summe:** 88 Gebietseinträge + 14 Wächterakten + 7 Bossakten + 16 Chronik + 10 Epilog + 14 + 6 NG+ = **155 Lore-Einträge**.

---

## 11. Erfolge, Trophäen, Kosmetik

`AchievementDef.objective` ist ein einzelnes `QuestObjective`; für Story-Erfolge `{ t: 'flag', flag, text }`.
`trophy: true` = Ausstellungsstück in der Trophäenhalle. Versteckte Erfolge (`hidden: true`) für Entscheidungen.

### 11.1 Erfolge (`ach_*`)

| id | Name | Ziel | Trophäe (Ausstellungsstück) | Paket |
|---|---|---|---|---|
| `ach_fw_siegel` | Wurzelträger | `seal_1_restored` | Urdans Borke | `fw` |
| `ach_al_siegel` | Glutträger | `seal_2_restored` | Malgraths Zählstab | `al` |
| `ach_vr_siegel` | Kronenträger | `seal_3_restored` | der kleine Stuhl | `vr` |
| `ach_fk_siegel` | Träger der Stille | `seal_4_restored` | Ylvaras Schleier | `fk` |
| `ach_vw_siegel` | Träger des Vergessens | `seal_5_restored` | Mereks Federkiel | `vw` |
| `ach_ab_siegel` | Wortträger | `seal_6_restored` | Sereths Stimmgabel | `ab` |
| `ach_fi_siegel` | Herzträger | `seal_7_restored` | Lioras Laterne | `fi` |
| `ach_fw_ein_same` | Ein Same | `decision_wald_welken` (versteckt) | – | `fw` |
| `ach_fw_abgeloest` | Bis zur Ablösung | Quest `sq_fw_aldwins_abloesung` (Flag über `completeFlags: story_aldwin_abgeloest`) | Aldwins Helm | `fw` |
| `ach_al_weggetreten` | Wegtreten | `decision_glut_loeschen` (versteckt) | – | `al` |
| `ach_al_heerliste` | Zehntausend | Quest `sq_al_heerliste` (`story_heerliste`) | – | `al` |
| `ach_vr_wahrheit` | Im Namen von niemandem | `decision_krone_wahrheit` (versteckt) | – | `vr` |
| `ach_vr_herold` | Höret | `decision_herold_dienst` (versteckt) | Emmerichs Stab (bei *entlassen* stattdessen über `decision_herold_entlassen`: `ach_vr_stab`) | `vr` |
| `ach_fk_tauwetter` | Tauwetter | `decision_eis_tauen` (versteckt) | – | `fk` |
| `ach_fk_befund` | Befund: geheilt | `decision_tauherz_ysolde` (versteckt) | – | `fk` |
| `ach_vw_merek` | Merek Tholen | `decision_name_nennen` (versteckt) | – | `vw` |
| `ach_vw_dreizehn` | Dreizehn Namen | Quest `sq_vw_namen_der_dreizehn` (`story_namen_an_der_wand`) | Wand der Paare | `vw` |
| `ach_ab_stille` | Es ist genug | `decision_lied_schweigen` (versteckt) | – | `ab` |
| `ach_ab_erstes_paar` | Hedda und Corvin | Quest `sq_ab_erstes_paar` (`story_erstes_paar_geehrt`) | zwei verschmolzene Ringe | `ab` |
| `ach_dritter_weg` | Der dritte Weg | `durchlass_bereit` | der Schlussring | `global` |
| `ach_ilm_vergeben` / `ach_ilm_verstossen` | Bis ans Ende / Am Tor | `decision_ilm_*` (versteckt) | – | `ab` |
| `ach_ending_siegel` | Das achte Siegel | `ending_siegel` | – | `global` |
| `ach_ending_morgengrauen` | Morgengrauen | `ending_morgengrauen` | – | `global` |
| `ach_ending_durchlass` | Der Preis | `ending_durchlass` | – | `global` |
| `ach_ending_eins` | Ein einziger Atem | `ending_eins` | – | `global` |
| `ach_chronik` | Lückenlos | `lore count 100` | – | `global` |
| `ach_ng_gedaechtnis` | Das Gedächtnis der Schwelle | Quest `sq_ng_gedaechtnis` (`story_ng_gedaechtnis`) | die brennende Laterne | `global` |
| `ach_resonanz` | Derselbe Atem | `soulAct` ×100 | – | `global` |
| `ach_zurueckgeholt` | Zurückgeholt | `revive` ×50 | – | `global` |
| `ach_niemand_faellt` | Niemand fällt | `expedition fi_exp3` mit `noDowns` | – | `global` |

### 11.2 Kosmetik (`cos_*`)

| id | Art | Name | Freischaltung | Paket |
|---|---|---|---|---|
| `cos_banner_saumwacht` | banner | Banner der Saumwacht | Start | `global` |
| `cos_title_zweiherz` | title | „Zweiherz“ | `mq_fw_3` | `fw` |
| `cos_fw_herbstlaub` | aura | Herbstlaub | D1 *welken* | `fw` |
| `cos_title_rekrut` | title | „Rekrut Nr. 9 413“ | `mq_al_3` | `al` |
| `cos_title_abgeloest` | title | „Abgelöst“ | D2 *löschen* | `al` |
| `cos_trail_asche` | trail | Aschespur | `sq_al_heerliste` | `al` |
| `cos_title_bittsteller` | title | „Bittsteller der Krone“ | `mq_vr_3` | `vr` |
| `cos_banner_haus_elar` | banner | Banner des Hauses Elar | D3 *legende* | `vr` |
| `cos_title_tauende` | title | „Tauende“ | `mq_fk_3` | `fk` |
| `cos_aura_laternenlicht` | aura | Laternenlicht | `story_liora_erkannt` | `fk` |
| `cos_trail_frostatem` | trail | Frostatem | D4 *bewahren* | `fk` |
| `cos_title_namenlos` | title | „Namenlos“ | `mq_vw_3` | `vw` |
| `cos_title_vierzehnte` | title | „Das vierzehnte Paar“ | `story_e2a` | `vw` |
| `cos_trail_sandschrift` | trail | Sandschrift | `sq_vw_leere_seiten` | `vw` |
| `cos_banner_vierzehn` | banner | Banner der vierzehn Ringe | `sq_vw_namen_der_dreizehn` | `vw` |
| `cos_title_die_zuhoeren` | title | „Die zuhören“ | D6 *schweigen* | `ab` |
| `cos_glow_leere` | weapon_glow | Glanz der Leere | `mq_ab_3` | `ab` |
| `cos_trail_kettenlicht` | trail | Kettenlicht | `sq_orrin_glied` | `ab` |
| `cos_glow_torfeuer` | weapon_glow | Torfeuer | `sq_dritter_weg` | `global` |
| `cos_aura_korona` | aura | Korona | `mq_fi_3` | `fi` |
| `cos_title_achtes_siegel` | title | „Das achte Siegel“ | `ending_siegel` | `global` |
| `cos_title_schwellenhueter` | title | „Schwellenhüter“ | `ending_morgengrauen` | `global` |
| `cos_glow_morgen` | weapon_glow | Erstes Licht | `ending_morgengrauen` | `global` |
| `cos_title_die_blieben` | title | „Die blieben“ | `ending_durchlass` | `global` |
| `cos_title_wir` | title | „Wir“ | `ending_eins` | `global` |
| `cos_tint_hohl` | tint | Hohl | `ending_eins` | `global` |
| `cos_aura_ewige_finsternis` | aura | Ewige Finsternis | `sq_ng_gedaechtnis` | `global` |

---

## 12. Glossar

### 12.1 Namen

| Name | Wer |
|---|---|
| **Aldwin** | Ritter der Kronwache; `fw_mb_hohler_ritter` |
| **Aldous Kren** | Hochrichter von Auren; `fi_mb_seelenrichter` |
| **Brann** (Meister) | Schmied der Gussformen; Brannoks Urahn |
| **Brannok, Ysolde, Orrin, Selma, Reva, Ilm, Fenn** | Hub-NPCs (§4.1) |
| **Emmerich** | Herold der Krone |
| **Hedda und Corvin** | das erste Paar (644 n. F.); `ab_mb_risswandler` |
| **Ilmar der Standhafte** | Legendenname des siebten Trägers – Ilm selbst |
| **Irmeline** (Dame) | Lioras Amme; `vr_mb_ertrunkene_hofdame` |
| **Joss, Maren** | das dreizehnte Paar (694 n. F.) |
| **Liora** | Prinzessin von Elarion, † 1284 E. Z. mit dreizehn; das Laternenkind |
| **Malgrath** | Marschall von Elarion; zweiter Träger |
| **Merek Tholen** | Erzarchivar; fünfter Träger; der Sandverschlinger |
| **Nharos / Nha-Ros** | die Schwelle; „der heimholt“; fälschlich „der Verschlinger“ |
| **Oswin IV.**, „der Gütige“ | letzter König von Elarion, Haus Elar; dritter Träger |
| **Quendel** (Meister) | Krämer der Krone |
| **Sereth** | Hofkantorin; sechste Trägerin; die Stimme der Leere |
| **Tilda und Bero** | das neunte Paar; ihr Tagebuch liegt im Flüsterwald |
| **Tjark** (Hauptmann) | Ylvaras Leibwache; `fk_mb_eisgardist` |
| **Urdan** | Ältester der Altwesen; erster Träger; der Waldhüter |
| **Vorn** (Kaplan) | Feldkaplan der Glutmark; `al_mb_aschepriester` |
| **Ylvara** | Königin von Elarion, aus Hochfirn; vierte Trägerin |

### 12.2 Orte und Begriffe

Auren (Sonnenstadt, Hauptstadt) · Sonnenhof (Palasthof, Ort der siebten Kette) · Hohenwacht (alte Grenzfeste =
die Letzte Zuflucht) · der Saum (Grenze der Finsternis) · Glutmark, Glutwerke, Kettenschmiede, Scheiterfeste,
Aschefeld der Zehntausend · Tiefenhall, Kronsee, Kronschleusen · Hochfirn, Nordpass, die Stille Halle, der
Gefrorene Zug · Sahrem, Stundenarchiv, Glaswüste · Kettengrube, die Kanzel · Lindholm, der Herzbaum.
Begriffe: §2.2. Zusätzlich: **die Zügelung** (das Ritual), **die Bindung** (das Paar-Ritual), **Siegellast**,
**Träger**, **Geleit** (das Gegenteil der Zügelung), **Tag der Schwarzen Sonne**, **Saumbruch** (plötzliches
Vorrücken des Saums), **Tor im Grund** (Altwesen-Name der Schwelle).

Schreibweisen: „Seelengebundene“ (Plural, ohne Artikel bevorzugt), „die Letzte Zuflucht“, „Flüsterwald“,
„Nharos“ (nie „Nharos'“ + Substantiv häufen), Jahreszahlen „n. F.“ (nach der Finsternis) und „E. Z.“.

### 12.3 Die vierzehn Paare (Kanon für `lore_vw_05`)

| Nr. | Jahr n. F. | Namen | Schicksal |
|---|---|---|---|
| 1 | 644 | Hedda und Corvin | in den Abgrund gegangen; zum Risswandler verschmolzen |
| 2 | 648 | Ansgar und Lioba | Flüsterwald; einer ließ los |
| 3 | 652 | Rike und Rike (Schwestern, die sich denselben Namen teilten) | am Saum umgekehrt, Band von Ilm „gelöst“ – beide starben |
| 4 | 657 | Meinolf und Dette | Dornenkönigin |
| 5 | 661 | Sunna und Harro | verschollen |
| 6 | 666 | Tebbe und Wiland | Hohler Ritter |
| 7 | 670 | Ortrun und Faste | verschollen |
| 8 | 675 | Jorik und Alsa | Wurzelgrund |
| 9 | 679 | Tilda und Bero | Flüsterwald; ihr Tagebuch |
| 10 | 683 | Gesa und Immo | kehrten zurück, starben in der Zuflucht an der Last |
| 11 | 687 | Wolter und Hilke | Revas erste Schüler |
| 12 | 690 | Arvid und Madlen | Revas zweite Schüler |
| 13 | 694 | Maren und Joss | Frostkrone |
| 14 | 703 | (die Spieler) | – |

---

## 13. Zeitleiste

| Jahr | Ereignis |
|---|---|
| vor aller Zählung | Altwesen bringen ihre Toten zum Tor im Grund |
| 1 E. Z. | Haus Elar gründet Elarion; Hainfrieden mit den Altwesen |
| um 600 E. Z. | Sonnenglas, Lichtwerk; goldene Zeit |
| 1102 E. Z. | Gründung des Stundenarchivs in Sahrem |
| 1251 E. Z. | Merek Tholen findet die Schwelle unter Auren |
| 1260 E. Z. | Ilm geboren |
| 1262 / 1265 E. Z. | Oswin IV. gekrönt / Heirat mit Ylvara von Hochfirn |
| 1271 E. Z. | Liora geboren |
| 1275 E. Z. | Ilm wird Mereks Schüler; 1282 Lioras Hauslehrer |
| Herbst 1283 E. Z. | das Graue Fieber in Auren |
| Frühjahr 1284 E. Z. | Liora stirbt. Befehl zur Zügelung. Drei Monate Vorbereitung |
| **Sommer 1284 E. Z. = 0 n. F.** | **Tag der Schwarzen Sonne. Ilm lässt los. Elarion fällt in Stunden** |
| 0–3 n. F. | Ilm erreicht Hohenwacht, gründet die Saumwacht, schreibt die Legende |
| um 40 n. F. | „Ilm I. stirbt“; von da an heißt jeder Torwächter Ilm |
| 200–600 n. F. | das Draußen vergisst; Saumgänger handeln mit Relikten |
| 641 n. F. | der Flüsterwald flüstert bis über den Saum; erste Risse; Ilm entwirft die Bindung |
| 644–690 n. F. | Paare 1 bis 12 |
| 694 n. F. | dreizehntes Paar: Maren und Joss gehen zu Fuß nach Norden |
| 697 / 699 n. F. | Ysolde kommt in die Zuflucht / Fenn wird Chronist |
| **703 n. F.** | Saumbruch. Zwei Saumgänger sterben. **Spielbeginn** |

---

## 14. Ton und Stil

### 14.1 Grundsätze

1. **Gesprochen, nicht geschrieben.** Jede Zeile muss sich in einem Atem sprechen lassen. Richtwert: höchstens
   18 Wörter pro Satz, höchstens drei Sätze pro `DialogLine`. Längeres auf mehrere Zeilen verteilen.
2. **Konkret.** Ein Ding, das man sehen oder anfassen kann, schlägt jedes Abstraktum. Nicht „unermessliches Leid“,
   sondern „Er ist bei Nummer 9 412.“
3. **Zurückgenommen.** Niemand benennt das eigene Gefühl. Trauer zeigt sich in dem, was jemand tut oder nicht sagt.
4. **Eine dunkle Sache pro Satz.** Kein Stapeln (ewig + verflucht + finster + Blut).
5. **Kein Gegenwartsdeutsch, keine Ironie nach außen.** Keine Anglizismen, kein „okay“, kein „krass“, kein
   Augenzwinkern zum Publikum, keine Anspielungen auf Spielmechanik („Level“, „Boss“, „Loot“).
6. **Jede Figur hat eine Grammatik** (§3, §4). Im Zweifel den Tic weglassen statt ihn zu übertreiben –
   höchstens einmal pro Dialog.
7. **Anrede:** Alle siezen niemanden; die Welt kennt „du“ und „ihr“. Die Spieler werden als Paar mit „ihr“
   angesprochen. Der König sagt „Wir“/„euch“. Liora sagt „du und du“.
8. **Typografie:** „…“ für wörtliche Rede in Lore, Gedankenstrich „–“ mit Leerzeichen, Auslassung „…“ als ein
   Zeichen, Zahlen bis zwölf ausgeschrieben (außer Malgraths Nummern: Ziffern mit schmalem Leerzeichen, „9 412“).
   Umlaute und ß immer; ids nie.
9. **Emotion-Feld sparsam:** `emotion` nur setzen, wenn es von der Grundhaltung der Figur abweicht.
10. **Zwischensequenzen:** höchstens 45 Sekunden (Intro/Outro), Boss-Intro höchstens 25 Sekunden, alle `skippable`.
    Erst Bild, dann Wort. Titelkarten nur bei Kapitelbeginn (`cs_<k>_exp1_intro`), Bossnamen (`cs_boss_*_intro`)
    und im Epilog.

### 14.2 Gut / schlecht

| Schlecht | Warum | Gut |
|---|---|---|
| „Die uralte Finsternis des Verschlingers hat dieses verfluchte Land in ewige Dunkelheit gestürzt!“ | vier Klischees, kein Bild | „Hier ist seit siebenhundert Jahren Nachmittag.“ |
| „Ich bin so unendlich traurig über den Verlust meiner Tochter.“ | benennt das Gefühl | „Ihr Stuhl ist trocken geblieben. Dafür haben Wir gesorgt.“ |
| „Muahaha! Ihr Narren könnt mich nicht aufhalten!“ | kein Träger spottet | „Ihr seid nicht auf meiner Liste. Tretet zur Seite.“ |
| „Okay, ihr zwei, das war echt knapp.“ | Gegenwartsdeutsch | „Hm. Ihr lebt. Die Klinge auch. Reicht mir.“ |
| „Nharos war in Wahrheit die ganze Zeit die Schwelle zwischen Leben und Tod, versteht ihr?“ | Erklärstück | „Nha-Ros. Sprecht es langsam. Hört ihr, was fehlt? Das Reißen.“ |
| „Wir müssen zusammenhalten, denn unsere Seelen sind verbunden!“ (p1) | Spielerfigur erklärt und fühlt | „Zusammen.“ |
| „Tod … Verderben … Qual … ihr werdet alle sterben …“ (Chor) | nur Drohung | „Macht auf. Wir sind so viele.“ |
| „Als Archivarin der Bibliothek muss ich dir sagen, dass die Chronik lückenhaft ist.“ | Funktionsansage | „Seite vierzig fehlt nicht. Sie ist leer. Das ist schlimmer.“ |

### 14.3 Prüfliste vor der Abgabe (jedes Paket)

- Jede Zeile laut gelesen? Jede `voice`-id nach §0.3 und eindeutig?
- Kein Name erfunden, der in §12 anders steht? Keine id außerhalb des eigenen Pakets registriert?
- Alle Pflicht-Saaten (§1.6) des Pakets gesetzt? Keine Enthüllung früher verraten, als §1.6 erlaubt?
  (Vor `sb_vw_5` sagt **niemand**, dass die Träger noch leben oder dass die Last übergeht. Vor `sb_ab_5` nennt
  niemand Ilm als Träger. Vor `sb_fi_2` sagt niemand, dass die Spieler gestorben sind.)
- Jede Entscheidung setzt für **jede** Option ein Flag aus §15? Jede Weiche deckt beide Flags ab?
- p1/p2-Regel (§0.3) eingehalten?

---

## 15. Master-Flagliste

Jedes Flag, das Erzählinhalte setzen oder lesen. Neue Flags nur nach Rücksprache mit dem Lead; Präfixe:
`story_*` (Erzählzustand), `key_*` (Schlüssel zum dritten Weg), `decision_*`, `ending_*`, dazu die
Konventionen aus `CONTENT_IDS.md`.

### 15.1 Fortschritt

| Flag | gesetzt von | gelesen von |
|---|---|---|
| `exp_<k>_exp<n>_done` (21) | Expedition (`completeFlag`) | nächste Expedition (`requiresFlag`); `dlg_ysolde_fieber` (`exp_fk_exp1_done`), `dlg_selma_vw_vergessen` / `dlg_fenn_vw_leere_seite` (`exp_vw_exp1_done`), `dlg_orrin_kettenglied` (`exp_ab_exp2_done`) |
| `boss_<bossKurz>_dead` (7) | `mq_<k>_3.completeFlags` | derzeit kein Erzählinhalt (Konvention aus `CONTENT_IDS.md`) |
| `seal_1_restored` … `seal_6_restored` | `mq_<k>_3.completeFlags` | alle `dlg_<npc>_nach_*`, `_default_2/3`, Schössling, Quendel, Lore-`unlockFlag`, `ach_<k>_siegel` |
| `seal_7_restored` | `mq_fi_3.completeFlags` | `lore_chronik_14`, `ach_fi_siegel` |
| `region_aschelande_unlocked` … `region_finsternis_unlocked` (6) | `mq_<k>_3.completeFlags` des Vorkapitels | `RegionDef.unlockFlag` |
| `ngplus_unlocked` | `mq_fi_3.completeFlags` | `dlg_<npc>_ng`, NG+-Weichen der Bosse, NG+-Ereignisse, `lore_ng_*`, `sq_ng_gedaechtnis` |

### 15.2 Erzählzustand

| Flag | gesetzt von | gelesen von |
|---|---|---|
| `story_laternenkind_getroffen` | `sb_fw_1` | `dlg_ilm_nach_fw` (Ilm fragt nicht nach ihr – Autor nutzt es nur als Wissensstand) |
| `story_emmerich_getroffen` | `sb_fw_3` | `sb_vr_1` (Weiche: „Ihr schon wieder“ gibt es bei ihm nicht – er verkündet nur förmlicher) |
| `story_paartagebuch_gefunden` | `sb_fw_4` | `sq_fw_tagebuch.requiresFlag` |
| `story_aldwin_abgeloest` | `sq_fw_aldwins_abloesung.completeFlags` | `ach_fw_abgeloest` |
| `story_maren_getroffen` | `sb_al_3` | `sq_al_marens_bitte`, `dlg_maren_default` |
| `story_gussauftrag` | `sb_al_4` | `dlg_selma_nach_al` (Wissensstand) |
| `story_heerliste` | `sq_al_heerliste.completeFlags` | `ach_al_heerliste` |
| `story_brief_an_die_sieben` | `sb_vr_4` | Wissensstand für `vr_exp3` |
| `story_e1` | `sb_vr_6` | `ev_any_schrein_der_sieben` (Zusatztext), Wissensstand |
| `story_joss_gefunden` | `sb_fk_4` | `sq_fk_joss_brief.requiresFlag`, Maren steht am Tor der Zuflucht |
| `story_maren_brief` | `sq_fk_joss_brief` | Maren geht wieder |
| `story_liora_erkannt` | `sb_fk_6` | `cos_aura_laternenlicht`; ab hier Sprecher `npc_liora` |
| `story_ysolde_fieber` | `dlg_ysolde_fieber` | `sq_ysolde_fieber.requiresFlag` |
| `story_tauherz` | `dlg_dec_eis` (*tauen*) oder `ev_any_quendels_sonderangebot` | `dlg_ysolde_tauherz`, `sq_ysolde_fieber` |
| `story_tauherz_entschieden` | `dlg_ysolde_tauherz` (beide Optionen) | `npc_ysolde.dialogs` (`notFlag`) |
| `story_kontobuch` | `sb_vw_2` | `dlg_quendel_nach_e2` (Wissensstand) |
| `story_register_der_dreizehn` | `sb_vw_4` | `sq_vw_namen_der_dreizehn`, `lore_chronik_15` |
| `story_namen_an_der_wand` | `sq_vw_namen_der_dreizehn.completeFlags` | `ach_vw_dreizehn` |
| `story_e2a` | `sb_vw_5` | `ev_any_schrein_der_sieben` (Option), `cos_title_vierzehnte` |
| `story_siebte_kette` | `sb_ab_3` | `sq_orrin_glied` |
| `story_erstes_paar_geehrt` | `sq_ab_erstes_paar.completeFlags` | `ach_ab_erstes_paar` |
| `story_chor_vertraut` | `dlg_sb_ab_1` (*antworten*) | `dlg_dec_schwelle` (Option „Eins“) |
| `story_e2b` | `sb_ab_5` | Wissensstand |
| `story_ilm_gestanden` | `dlg_ilm_gestaendnis` | `fi_exp1.requiresFlag`, `dlg_ilm_auftrag_fi`, `dlg_selma_verlesung`, `dlg_schoessling_zeugnis`, `sq_dritter_weg.requiresFlag`, `lore_chronik_13` |
| `story_glied_erhalten` | `sq_orrin_glied.completeFlags` | `dlg_brannok_glied` |
| `story_glied_geschmiedet` | `dlg_brannok_glied` | `sq_dritter_weg` |
| `story_e3_buch` | `sb_fi_2` | `sq_fi_richterbuch` |
| `story_e3_saum` | `sb_fi_4` | Wissensstand |
| `story_e3` | `sb_fi_5` | Wissensstand |
| `story_ng_gedaechtnis` | `sq_ng_gedaechtnis.completeFlags` | `ach_ng_gedaechtnis` |
| `key_geleit` | `dlg_dec_wald` (*welken*), `dlg_dec_glut` (*löschen*) | `sq_dritter_weg`, `sb_fi_6` |
| `key_zeugin` | `dlg_dec_krone` (*wahrheit*), `dlg_dec_eis` (*tauen*) | `sq_dritter_weg`, `sb_fi_6` |
| `key_vers` | `dlg_dec_name` (*nennen*), `dlg_dec_lied` (*schweigen*) | `sq_dritter_weg`, `sb_fi_6` |
| `durchlass_bereit` | `sq_dritter_weg.completeFlags` | `dlg_dec_schwelle`, `ach_dritter_weg` |

### 15.3 Entscheidungen und Enden

| Flag | gesetzt von | gelesen von (Weichen / Bedingungen) |
|---|---|---|
| `decision_wald_welken` / `_bewahren` | `dlg_dec_wald` | `sb_fw_6`; `npc_schoessling` (nur *welken*), `sq_fw_schoessling`; `lore_epilog_wald`; `cs_ending_*`-Weichen; `fw`-Ereignistexte |
| `decision_glut_loeschen` / `_hueten` | `dlg_dec_glut` | `sb_al_6`; `dlg_brannok_nach_al`; `ev_al_warteschlange` (nur *hüten*); `lore_epilog_glut` |
| `decision_maren_verschweigen` / `_verraten` | `dlg_sb_al_3` | `dlg_ilm_nach_al`, `dlg_reva_maren`, `sq_al_marens_bitte`, `ev_al_marens_versteck`, `sb_fk_1`, `sb_fk_4`, `sb_fi_6` |
| `decision_krone_wahrheit` / `_legende` | `dlg_dec_krone` | `dlg_brannok_nach_vr`, `dlg_selma_nach_vr`, `dlg_fenn_nach_vr`, `dlg_selma_verlesung`, `lore_chronik_11`, `lore_epilog_krone` |
| `decision_herold_entlassen` / `_dienst` | `dlg_dec_herold` | `npc_emmerich` im Hub (*dienst*), `sb_fi_1`, `dlg_selma_verlesung`, `cs_ending_morgengrauen` |
| `decision_eis_tauen` / `_bewahren` | `dlg_dec_eis` | `sb_fk_6`, `dlg_brannok_nach_fk`, `sb_fi_6`, `ev_any_quendels_sonderangebot` (*bewahren*), `lore_epilog_eis`, `cs_ending_siegel` |
| `decision_tauherz_ysolde` / `_behalten` | `dlg_ysolde_tauherz` | `dlg_ysolde_nach_vw`, `dlg_ending_durchlass`, `ach_fk_befund` |
| `decision_name_nennen` / `_verwehen` | `dlg_dec_name` | `sb_vw_6`, `sq_vw_namen_der_dreizehn` (Umfang), `dlg_fenn_nach_vw`, `lore_epilog_name` |
| `decision_chor_antworten` / `_schweigen` | `dlg_sb_ab_1` | Chor-Anrede in `ab`/`fi` |
| `decision_lied_schweigen` / `_weitersingen` | `dlg_dec_lied` | `sb_ab_6`, `sb_fi_5`, `lore_epilog_lied` |
| `decision_ilm_vergeben` / `_verstossen` | `dlg_ilm_gestaendnis` | `dlg_ilm_default_*`, `dlg_ilm_auftrag_fi`, `dlg_reva_nach_ab`, `sb_fi_5`, alle `dlg_ending_*`, `ach_ilm_*` |
| `decision_schwelle_tragen` / `_oeffnen` / `_aufreissen` / `_eins` | `dlg_dec_schwelle` | Statistik, `dlg_<npc>_ng` |
| `ending_siegel` / `ending_morgengrauen` / `ending_durchlass` / `ending_eins` | `dlg_dec_schwelle` | Auswahl von `cs_ending_*`, `dlg_epilog`, `lore_epilog_*`, `ach_ending_*`, `cos_*`, `dlg_<npc>_ng` |

**Summe:** 21 + 7 + 7 + 6 + 1 = 42 Fortschrittsflags, 29 Erzählflags, 4 Schlüsselflags (`key_*`, `durchlass_bereit`), 26 Entscheidungsflags, 4 Endflags.

---

## 16. Paket-Eigentum (vollständig)

### 16.1 Je Gebietspaket (Muster – für `<k>` das eigene Kürzel, für `<boss>` den eigenen Boss einsetzen)

| Kategorie | ids |
|---|---|
| Zwischensequenzen (8) | `cs_<k>_exp1_intro`, `cs_<k>_exp1_outro`, `cs_<k>_exp2_intro`, `cs_<k>_exp2_outro`, `cs_<k>_exp3_intro`, `cs_<k>_exp3_outro`, `cs_boss_<boss>_intro`, `cs_boss_<boss>_death` |
| Story-Beats (6) | `sb_<k>_1` … `sb_<k>_6` mit `dlg_sb_<k>_1` … `_6` (+ Weichen-Fortsetzungen `_a`/`_b`/`_c`) |
| Boss/Wächter-Dialoge | `dlg_boss_<boss>_pre`, `dlg_boss_<boss>_pre_ng`, `dlg_dec_<name>` (+ je Option ein Fortsetzungsdialog `dlg_dec_<name>_<option>`), `dlg_mb_<wächter>` laut Kapiteltext |
| Hauptquests (3) | `mq_<k>_1`, `mq_<k>_2`, `mq_<k>_3` |
| Hub | `dlg_<npc>_nach_<k>` ×7 (`ab`: ×6 + `dlg_ilm_gestaendnis`), `dlg_ilm_auftrag_<k>`, Sonderdialoge laut §8 |
| Neben-/Koop-/Kopfgeldquests | laut §9.1–9.3 (Spalte „Paket“) |
| Ereignisse (5–6) | `ev_<k>_*` laut §9.4 |
| Lore | `lore_<k>_01…`, `lore_akte_<wächter>` ×2, `lore_boss_<boss>`, `lore_ng_<k>_01/02`, die eigene `lore_epilog_<name>`-Vignette |
| Erfolge / Kosmetik | laut §11 (Spalte „Paket“) |

Zusätze je Paket:

| Paket | Zusätzlich |
|---|---|
| `fw` | `npc_schoessling`-Dialoge (`dlg_schoessling_keim`, `_spross`, `_baum`, `_zeugnis`, `_ng`); `lore_epilog_wald` |
| `al` | `dlg_reva_maren`; `ev_al_marens_versteck`; `lore_epilog_glut` |
| `vr` | `dlg_dec_herold` (+ Fortsetzungen), `dlg_emmerich_zuflucht`; `lore_epilog_krone` |
| `fk` | `dlg_ysolde_fieber`, `dlg_ysolde_tauherz`; ab `sb_fk_6` Sprecherwechsel auf `npc_liora`; `lore_epilog_eis` |
| `vw` | `dlg_selma_vw_vergessen`, `dlg_fenn_vw_leere_seite`; `lore_epilog_name` |
| `ab` | `dlg_ilm_gestaendnis`, `dlg_ilm_default_vergeben`, `dlg_ilm_default_verstossen`, `dlg_orrin_kettenglied`, `dlg_orrin_glied_uebergabe`, `dlg_brannok_glied`, `dlg_selma_verlesung`; `lore_epilog_lied`; `ach_ilm_*` |
| `fi` | `dlg_ilm_auftrag_fi`, `dlg_dec_schwelle`, `dlg_ending_siegel`, `dlg_ending_morgengrauen`, `dlg_ending_durchlass`, `dlg_ending_eins`; kein `dlg_<npc>_nach_fi` (das Ende ersetzt sie) |

### 16.2 Paket `global`

| Kategorie | ids |
|---|---|
| Zwischensequenzen | `cs_prolog` (die Legende als Bilderfolge → Erwachen im Ritualkreis), `cs_ending_siegel`, `cs_ending_morgengrauen`, `cs_ending_durchlass`, `cs_ending_eins`, `cs_epilog`, `cs_ngplus_intro` |
| Hub-Dialoge | je Hub-NPC `dlg_<npc>_intro`, `_default_1`, `_default_2`, `_default_3`, `_ng` (35) |
| Wanderfiguren | `dlg_quendel_erstkontakt`, `_nach_e1`, `_nach_e2`, `_ng`, `_default`; `dlg_emmerich_default`; `dlg_laternenkind_default`, `dlg_liora_default`, `dlg_maren_default`; `dlg_epilog` |
| Quests | `sq_ankunft`, `sq_dritter_weg`, `sq_zuflucht_ausbau`, `sq_bibliothek_luecken`, `sq_ng_gedaechtnis`, `cq_erstes_band`, `cq_resonanz`, `cq_ohne_funken`, `bq_elitejagd`, `bq_siegelwaechter`, `bq_freie_expedition` |
| Ereignisse | `ev_any_*` (5) |
| Lore | `lore_chronik_01` … `_15`, `lore_chronik_11b`, `lore_epilog_siegel/_morgengrauen/_durchlass/_eins`, `lore_ng_welt_01` … `_06` |
| Erfolge / Kosmetik | laut §11 |

**`cs_prolog` (Vorgabe):** 40 Sekunden. Erzähler trägt die offizielle Legende vor (§1.1, vier Sätze), dazu das
Wandbild der Sieben als bewegte Tafeln. Schnitt: Schwarz. Zwei Atemzüge, die sich angleichen. Ilms Stimme:
„Ruhig. Ihr seid in der Zuflucht.“ → `dlg_ilm_intro`.

### 16.3 Verdrahtung, die die Gebiets-Engineers brauchen (nicht Sache der Autoren)

| Expedition | `requiresFlag` | `completeFlag` | Intro / Outro | `storyBeats` | `mainQuest` |
|---|---|---|---|---|---|
| `<k>_exp1` | Region frei (für `fi_exp1`: `story_ilm_gestanden`) | `exp_<k>_exp1_done` | `cs_<k>_exp1_intro` / `_outro` | `sb_<k>_1`, `sb_<k>_2` | `mq_<k>_1` |
| `<k>_exp2` | `exp_<k>_exp1_done` | `exp_<k>_exp2_done` | `cs_<k>_exp2_intro` / `_outro` | `sb_<k>_3`, `sb_<k>_4` | `mq_<k>_2` |
| `<k>_exp3` | `exp_<k>_exp2_done` | `exp_<k>_exp3_done` | `cs_<k>_exp3_intro` / `_outro` | `sb_<k>_5`, `sb_<k>_6` | `mq_<k>_3` |

`sb_<k>_5` liegt vor dem Bossraum, `sb_<k>_6` ist die Szene **nach** dem Bosskampf (in der Siegelkammer bzw.
Arena). Boss: `introCutscene: cs_boss_<boss>_intro`, `deathCutscene: cs_boss_<boss>_death`.

---

## 17. Offene Punkte für den Lead

1. **Ende-Zwischensequenz nach Flag:** `cs_ending_<name>` muss nach `cs_fi_exp3_outro` passend zum gesetzten
   `ending_*`-Flag gespielt werden, danach `cs_epilog`, dann `cs_ngplus_intro` beim ersten Hub-Besuch in NG+.
   Dafür gibt es im Vertrag kein Feld. Rein datengetriebener Rückfall existiert (`dlg_ending_*` über
   `DialogChoice.next`), aber ohne Umgebungswechsel.
2. **Bedingte Schritte/Zeilen:** `CutsceneStep` und `DialogLine` kennen keine Bedingungen, `DialogChoice` kein
   `notFlag`. Die Bibel arbeitet mit Weichen (§0.4). Ein additives `ifFlag?`/`notFlag?` an `CutsceneStep`
   (`dialog`/`line`) und `notFlag?` an `DialogChoice` würde viele Fortsetzungsdialoge sparen.
3. **Szene nach dem Boss (`sb_<k>_6`):** braucht einen Story-Beat, der nach dem Bosstod in der Arena ausgelöst
   wird. Falls der Generator das nicht kann: Inhalt als `{ t: 'dialog', id: 'dlg_sb_<k>_6' }` ans Ende von
   `cs_boss_<boss>_death` hängen – die ids bleiben gleich.
4. **`boss_<id>_dead`:** Schreibweise als `boss_<bossKurz>_dead` angenommen (z. B. `boss_malgrath_dead`).
   `src/meta/quests.ts` setzt bei Bosssiegen kein Flag; die Bibel lässt es deshalb von `mq_<k>_3.completeFlags`
   setzen. Kein Erzählinhalt hängt daran (alles liest `seal_<n>_restored`).
5. **Siegelwächter als Sprecher:** Die Bibel erlaubt Gegner-ids (`<k>_mb_<x>`) als `DialogLine.speaker`. Die UI muss
   Sprechernamen über `DB.npcs` **oder** `DB.enemies` auflösen.
6. **`npc_schoessling` und `npc_emmerich` im Hub** erscheinen nur bei `decision_wald_welken` bzw.
   `decision_herold_dienst`. `NpcDef` hat kein Sichtbarkeitsfeld; die Hub-Platzierung muss diese Flags prüfen.
7. **Umgebungswechsel in Zwischensequenzen:** verwendet werden `eclipse_on`, `seal_break`, `seal_restore`, `dawn`,
   `dawn_pale`, `eclipse_total`. Nur die ersten zwei und `dawn` stehen als Beispiele im Vertrag.
8. **Vergessens-Effekt der Wüste:** Titelkarte, die verweht, und leere Bibliotheksseiten bis `seal_5_restored` sind
   Darstellungswünsche; erzählerisch tragen es die Dialoge auch ohne.
9. **Entscheidungsbelohnungen** nutzen vorhandene Artefakt-ids aus `content/items/artifacts.ts`
   (`art_siegelsplitter`, `art_aschenurne`, `art_gluthauch`, `art_fluch_des_koenigs`, `art_ewiger_frostsplitter`,
   `art_sanduhr_des_vergessenen`, `art_glied_der_seelenkette`). Deren Lore-Texte stammen vom Items-Bereich und
   sind nicht gegen diese Bibel geprüft; ebenso die Beschreibung von `mat_fi_seelenasche` („… wenn Nharos mit
   ihr fertig ist“ – stimmt nur als Stimme der Legende).
10. **Zusätzliche id-Präfixe**, die `CONTENT_IDS.md` noch nicht kennt: `sb_`, `ev_`, `ach_`, `cos_`, `arena_`,
    `story_`, `key_`, `ending_`, `durchlass_bereit`.
11. **`once`-Dialoge und NG+:** Ob der `once`-Zustand in NG+ zurückgesetzt wird, ist offen. Die Bibel setzt voraus:
    **nein** – sonst müssten alle `_nach_<k>` zusätzlich `notFlag: ngplus_unlocked` bekommen (geht nicht, da
    `notFlag` schon belegt ist).

---

## Anhang A – Errata der Story-Redaktion (gehen dem Text oben vor)

Vollständiges Änderungsprotokoll und Verdrahtungslisten: `docs/STORY_INDEX.md`.

1. **Szenen nach dem Boss (§5, §16.3, §17.3):** `sb_<k>_6` ist ein reiner Staging-Raum (kein Dialog, keine Flags,
   keine Lore, kein NPC). `dlg_sb_<k>_6` spielt als letzter `dialog`-Schritt von `cs_boss_<boss>_death`, nach der
   Entscheidung des Kapitels (in `fi` vor D12). Flags setzt der Dialog, Lore vergibt die Weichen-Wahl
   (`reward.lore`).
2. **Hub-Fenster (§8):** `dlg_X_nach_<k>` verlangt `exp_<k>_exp3_done` und endet mit `exp_<nächstes>_exp1_done`
   (`nach_ab`: kein Ende), einmalig. `dlg_ilm_auftrag_<k>` endet mit `exp_<k>_exp1_done`.
   `dlg_ilm_gestaendnis` verlangt `exp_ab_exp3_done`. `dlg_selma_vw_vergessen` / `dlg_fenn_vw_leere_seite` enden
   mit `exp_vw_exp3_done`. Grund: `seal_<n>_restored` setzt erst die Abgabe von `mq_<k>_3`, deren `talk`-Ziel den
   Dialog braucht.
3. **`DialogChoice.notFlag`** existiert jetzt (§0.4, §17.2); bestehende Weichen bleiben gültig.
4. **Kalender 1284 E. Z.:** Gussauftrag 9. Lenzmond; Lioras Tod 19. Lenzmond; Beisetzung in der Stillen Halle im
   Wonnemond; Tag der Schwarzen Sonne 15. Brachmond. Der Befehl fiel also in Lioras letzte Krankheitstage
   („Da war ich schon krank.“), nicht nach ihrem Tod (§1.2, §13 entsprechend lesen).
5. **Enden (§7.2):** `dlg_ending_*` erzählt nur die Tat in der Arena, `cs_ending_*` die Folgen (mit den Weichen
   `ilm`, `eis`/`maren`, `tauherz`, `herold`, `wald`). In „Der Preis“ zerfällt Ilm nur bei *vergeben*; bei
   *verstoßen* altert er und lebt (D11). Die Wahl der Endsequenz läuft über `fi_exp3.outroVariants`.
6. **Trophäen (§11.1):** pro Träger genau eine Trophäe, `ach_<k>_siegel`; keine zusätzlichen Bosssieg-Trophäen.
7. **Lore-Länge (§10):** akzeptiert ist die längere Form der Autoren (Dokumente/Erinnerungen ≈150–250 Wörter).
8. **Medien-ids:** Effekte `fx_*`; Siegelübernahme `sfx_seal_restore`; Torfeuer `sfx_hub_torfeuer`; Ambience darf
   in einem `music`-Schritt stehen (`ambient_*`). Kamera-Schnitte und Schwarzblenden mit `dur: 0` sind erlaubt.
9. **Siegelwächter-Intros:** `EnemyDef.introCutscene = cs_<wächterId>_intro` (alle 14 vorhanden, §16.1 ergänzt).
