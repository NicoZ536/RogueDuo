# Frostkrone (`frostkrone`, `fk`) – Umsetzungsdokument

Kapitel IV, Siegel der Stille. Daten: `src/data/content/enemies/frostkrone/**`, `src/data/content/world/frostkrone/**`.
Vorgaben: `docs/REGION_BRIEFS.md` §4, `docs/STORY_BIBLE.md` §3.4 / §5 / §16.3. Selbsttest:
`tests/unit/data/regions/frostkrone.test.ts` (prüft auch, dass jede hier verlangte id in diesem Dokument steht).

Konventionen dieses Dokuments: Längen in Metern, Zeiten in Sekunden, Winkel in Grad. „Schaden × n“ meint
`EnemyAttackDef.dmg × n` auf den skalierten Schadenswert des Gegners. Schwierigkeits-Ordnungen: Wanderer 0, Veteran 1,
Albtraum 2, Verdammnis 3, Ewige Finsternis 4. Anforderungen sind nummeriert (**E-…** Engine, **A-…** Art), damit die
Verdrahtung sie abhaken kann.

Allgemeine Regeln, die für alle Gegner des Gebiets gelten:

- **E-G1 Angriffsfilter:** Angriffe mit `minDifficulty` > aktuelle Ordnung oder `ngPlus: true` außerhalb der Ewigen
  Finsternis werden aus der Auswahl (und aus `BossPhaseDef.attacks`) entfernt.
- **E-G2 Enrage:** Angriffe mit Muster `enrage` werden nie regulär gewählt. Nach `BossDef.enrageAfter` Sekunden
  Kampfzeit wirkt der Boss seinen `enrage`-Angriff genau einmal (nicht unterbrechbar).
- **E-G3 Träger-Angriffe:** Mechaniken haben im Vertrag keine Parameter. Jede Mechanik liest ihre Zahlen aus dem
  ersten Angriff des Bosses mit dem genannten Muster („Träger-Angriff“).
- **E-G4 `resist`:** `EnemyDef.resist` ist die individuelle Abweichung; `RegionDef.enemyMods` (+50 % Frost, −25 % Feuer)
  kommt additiv dazu, Kappe 75 %.
- **E-G5 Tags:** `ice_sure` (Akteur ignoriert Glatteis-Trägheit; alle Gegner **ohne** dieses Tag rutschen wie Spieler),
  `frontal_shield` (nur Kennzeichnung für UI/Bestiarium), Zonen-Tags `slippery` und `no_cold` (siehe d).
- **E-G6 Flags (Spieler-Build):** `fk_cold_slow_30` (Kältewert steigt 30 % langsamer), `fk_ice_sure` (keine
  Glatteis-Trägheit; der Dash-Bonus bleibt).
- **E-G7 Prop-Lebenspunkte** (`destructible.hp`) sind Stufe-1-Werte und skalieren wie Gegner-LP mit der Gegnerstufe.

---

## Umsetzungsstand

Alles unter `src/sim/regions/frostkrone/` (Kurzform: `datei.ts`), Tests unter `tests/unit/sim/regions/frostkrone/`.
**erledigt** = umgesetzt wie unten beschrieben; **abweichend** = umgesetzt, aber anders (Begründung in der Zeile);
**entfällt** = bewusst nicht gebaut. Wo diese Tabelle und die Spezifikation weiter unten sich widersprechen, gilt die Tabelle.

### Allgemeine Regeln

| id | Stand | Datei | Anmerkung |
|---|---|---|---|
| E-G1, E-G2, E-G4 | erledigt | gemeinsame KI / Boss-Rahmen | `minDifficulty`, `ngPlus`, `enrage`, `resist` |
| E-G3 | erledigt | `patterns_ylvara.ts` | `fk_storm_circle`, `fk_wiegenlied`, `fk_gletschersturz` sind reine Träger |
| E-G5, E-G6 | erledigt | `hazards.ts`, `room.ts` | Flags `fk_ice_sure`, `fk_cold_slow_30` |
| E-G7 | erledigt | gemeinsamer Raumaufbau (`destructible.scaling`) | Eiszapfen bleiben spröde (`fixed`) |

### (a) Muster

| id | Stand | Datei | Anmerkung |
|---|---|---|---|
| E-P1 `fk_icicle_slam` | erledigt | `patterns.ts` | |
| E-P2 `fk_ice_wall` | abweichend | `patterns.ts`, `props.ts` | ein Dash geht wie durch alle Props auch durch Eiswände (gemeinsame Regel der Engine, nicht geändert) |
| E-P3 `fk_thaw_frozen` | erledigt | `patterns.ts` | `priority` 2: sie klagt, sobald sie darf |
| E-P4 `fk_douse_brazier` | erledigt | `patterns.ts` | |
| E-P5 `fk_burrow_emerge` | abweichend | `patterns_boss.ts` | die Flugbahnen der Splitter werden beim Fixieren als Streifen (`shardLane` m) angekündigt – vorher kamen sie ohne Vorwarnung |
| E-P6 `fk_breath_lanes` | erledigt | `patterns_boss.ts` | |
| E-P7 `fk_storm_circle` | erledigt | `wyrm.ts` | |
| E-P8 `fk_halberd_combo` | erledigt | `patterns_boss.ts` | |
| E-P9 `fk_ice_prison_cast` | erledigt | `patterns_boss.ts` | |
| E-P10 `fk_twin_rings` | erledigt | `patterns_ylvara.ts` | |
| E-P11 `fk_gefrierblick` | abweichend | `patterns_ylvara.ts` | wer im Blick erstarrt ist, nimmt nur `frozenMul` (0,3) des Takts: sonst war der erste Fehler tödlich; der Strahl trifft stets die Linie, die einen Takt (0,25 s) vorher markiert wurde, auch wenn die Deckung bricht; die letzten 0,25 s der Ankündigung steht das Ziel fest |
| E-P12 `fk_wiegenlied` | erledigt | `ylvara.ts` | |
| E-P13 `fk_gletschersturz` | abweichend | `ylvara.ts` | die Splitter der Bruchkante zeigen 0,9 s vorher ihre Bahnen |

Zusätzlich eigene Fassungen, wo das Bibliotheksmuster die Parameter nicht kannte (nichts Gemeinsames geändert):
`fk_tail_sweep` (Schwanzschlag: `rearArc`; statt `melee_arc` mit `rear`), `fk_ice_wave` (Zapfenkamm, Frostschneise: statt `wave`),
`fk_storm_push` (Eissturm: statt `push`), `fk_death_light` (Totenlicht: statt `mark_target`; markiert den Kälteren).

### (b) Bibliotheksmuster

| id | Stand | Anmerkung |
|---|---|---|
| E-L1, E-L2, E-L5 – E-L11, E-L14, E-L16, E-L18 | erledigt | |
| E-L3 `charge` | abweichend | `iceOvershoot` ist kein Parameter mehr: der Schwung auf Glatteis trägt weiter (`hazards.ts`, `slideEnemy`); `iceRecover`, `breaksIce`, `exposed` in `enemies.ts` |
| E-L4 `leap` | abweichend | Flugzeit heißt `airTime`; `fromStealthMul` entfällt, ein Sprung aus der Tarnung trifft über die gemeinsame Regel immer kritisch; die Kette läuft über `EnemyAttackDef.chain` |
| E-L5 `shot` | abweichend | der Zielfehler `aimScatterP3` entfällt: eine Lanze neben ihrer Linie wäre unfair |
| E-L7 `burst` | abweichend | Splittersturm mit `track` 0: Kegel und Schüsse bleiben deckungsgleich |
| E-L12 `wave`, E-L13 `push`, E-L17 `mark_target` | erledigt | eigene Fassungen, siehe (a) |
| E-L15 `shield_allies` | abweichend | `fireShieldMul` entfällt (die Schilde der Engine kennen keine Schadensart) |

Namen in den Daten, die von der Spezifikation unten abweichen (gemeinsame Namen der Engine):

| Name in den Daten | in der Spezifikation | Bedeutung |
|---|---|---|
| `blockArc`, `blockReduce`, `protectRadius` | `frontArc`, `frontDamageMul`, `guardRange` | Schild des Gletscherschilds; `blockReduce` = verringerter Anteil |
| `stealth`, `stealthTime`, `orbit`, `strikes`, `retreat` | `stealthAlpha`, –, –, `bitesBeforeRetreat`, `retreatDist` | Firnschleicher (`assassin`): tarnt sich, umkreist in `orbit` m, nach `strikes` Bissen `retreat` s Rückzug |
| `shieldPct` | `shieldPctMaxHp` | Eispanzer des Kältelichts |
| `perTarget` | `split` | Zapfen des Zapfenregens je Spieler |
| `iceSpacing` | fest 2,5 m | Abstand der Glatteisflecken entlang einer Bahn oder Welle (4–5 m: sonst ist bald die ganze Arena Eis) |
| `firstDelay` | – | s nach Phasenbeginn, bevor der Wyrm zum ersten Mal abtaucht |

Ausgewichene, parierte oder von einer Barriere gefangene Treffer hinterlassen auch keinen Status (gemeinsame Regel
`landHit`; gilt ebenso für Frostring, Schlusston und `fk_delayed_burst`).

`zoneDmg` −1 an Mustern, die `fk_zone_glatteis` hinterlassen: Glatteis schadet nicht, es rutscht nur.

### (c) Mechaniken und Skripte

| id | Stand | Datei | Anmerkung |
|---|---|---|---|
| E-M1 `fk_twin_braziers` | erledigt | `fires.ts`, `wyrm.ts`, `ylvara.ts` | zu zweit, solo (Seelenecho), mit gefallenem Partner und NG+-Reihenfolge getestet |
| E-M2 `fk_ice_prison` | erledigt | `prison.ts` | der Block ist ein Gegner-Körper (`fk_eisblock`); was dem Gefangenen selbst gehört, beschädigt ihn nicht |
| E-M3 `fk_stille_halle` | erledigt | `ylvara.ts`, `props.ts` | Mindestabstand 4,5 m statt 7 (sonst jagt man sie nur) |
| E-M4 `fk_ring_collapse` | erledigt | `ylvara.ts` | |
| E-M5 `weak_point` | abweichend | `tjark.ts` | eigene Mechanik `fk_shield_front`: Front und Rücken aus einer Hand, bei Betäubung überall offen |
| E-M6 `arena_hazard_cycle` | abweichend | `arena_state.ts` | eigene Mechanik `fk_arena_state` für alle drei Bosse: schaltet Wetter, Kälte, Böen, Zapfen, Felder je Zustand |
| E-S1, E-S2, E-S3 | erledigt | `wyrm.ts`, `tjark.ts`, `ylvara.ts` | |
| E-S4 `fk_delayed_burst` | erledigt | `collapse.ts` | |
| E-S5 `fk_release_figure` | erledigt | `props.ts` | |
| E-S6 `fk_mod_ewiger_winter` | erledigt | `modifiers.ts` | Sturm nur unter freiem Himmel, nicht in Hochfirn und Stiller Halle |
| E-S7 `fk_mod_duennes_eis` | erledigt | `modifiers.ts` | einzelne Platten im Raster: auch wenn alle brechen, bleibt der Weg offen (Test) |

### (d) Gefahren

| id | Stand | Datei | Anmerkung |
|---|---|---|---|
| E-H1 `hz_ice_floor` | abweichend | `hazards.ts` (`fk_ice_floor`) | eigenes Skript statt `slippery`; für Spieler rechnet die gemeinsame Bewegung (`slip`), Werte dort, nicht `accelMul` / `brakeMul` |
| E-H2 `hz_frost_aura` | abweichend | `hazards.ts` (`fk_frost_aura`) | eigenes Skript statt `freezing`; `soloRiseMul` 0,5 statt 0,65 (allein wie mit Partner). HUD: Effekt „Kälte“ mit Stapelzahl |
| E-H3 `hz_freeze_zone` | erledigt | `hazards.ts` (`fk_freeze_zone`) | eigenes Skript statt `periodic_zone` (Arenazustände schalten Felder) |
| E-H4 `hz_collapsing_ice` | erledigt | `collapse.ts` | Zapfen nur in Instanzen mit `dir` 1 |
| E-H5 `hz_blizzard_gust` | erledigt | `hazards.ts` | |

### (e) KI

| id | Stand | Anmerkung (reguläre Gegner in `enemies.ts`) |
|---|---|---|
| E-K1 `fk_frostling` | abweichend | Umzingeln über das gemeinsame `surround` statt `packSpread` / `flankChance` |
| E-K2 `fk_reifklinge` | erledigt | |
| E-K3 `fk_gletscherschild` | erledigt | |
| E-K4 `fk_zapfenschuetze` | erledigt | gemeinsamer `kiter` |
| E-K5 `fk_schneeweberin` | erledigt | |
| E-K6 `fk_klagefrau` | erledigt | Spawn-Regel eingeschlossen |
| E-K7 `fk_firnschleicher` | abweichend | gemeinsame Tarnung; `stealthAlpha` ist Sache des Renderers |
| E-K8 `fk_gletscherhauer`, E-K9 `fk_kaeltelicht` | erledigt | |
| E-K10 `fk_mb_frostwyrm` | abweichend | `wyrm.ts`; statt `rearAttackArc` hat der Schwanzschlag `rearArc` und `priority` 1 |
| E-K11 `fk_mb_eisgardist` | erledigt | `tjark.ts` |
| E-K12 `boss_ylvara` | abweichend | `ylvara.ts`; `comboGap` / `comboGapP3` statt `globalCooldown` / `globalCooldownP3`, `aimScatterP3` entfällt |

### (f) Raumgenerator und Arenen

**erledigt**, abweichend in den unten genannten Maßen. Dateien unter `gen/`: `build.ts` (Ablauf, Stationen),
`themes.ts`, je Thema eine Datei, `calm.ts` und `story.ts` (E-R6), `arenas.ts` (E-R7 – E-R9), `ways.ts` (sichere Wege).
Eigene räumliche Grammatik je Thema:

| id | Thema | Grundrisse |
|---|---|---|
| E-R1 | `fk_nordpass` | Grat mit Sims darunter · Sattel zwischen zwei Gipfeln mit Ziegenpfad · Hufeisen um den Abgrund mit Sporn |
| E-R2 | `fk_gefrorener_zug` | Höhenweg im S zwischen Fels mit Buchten und Tal · Kehre auf zwei Terrassen mit Stützmauer und zwei Treppen |
| E-R3 | `fk_gletscherspalte` | drei bis vier Schollen um eine Kluft · eine Gletscherzunge, von Spalten zerschnitten (je Paar ein Steg und eine Rippe) |
| E-R4 | `fk_hochfirn` | Torhaus mit Wachgang · Saalflucht mit Seitenschiffen, Rüstkammer, Kapelle · Wehrgang um den Bergfried |
| E-R5 | `fk_stille_halle` | Rundgrab mit Umgang · Oktogon mit vier Kapellen · Doppelgruft aus zwei Kreisen |

Die Arenen tragen das Thema ihrer Umgebung (`fk_nordpass`, `fk_hochfirn`, `fk_stille_halle`), nicht die Arena-id.
Räume sind bis zu 52 × 40 groß (etwas mehr als unten angegeben), damit Umwege Platz haben. Wo ein Pflichtweg über
dünnes Eis führte, liegt fester Boden. Arenen: um 2 m Felsrahmen verschoben; die Schalen der Galerie stehen versetzt
(4,5/9,5 und 41/16,5), damit keine im Laufweg steht. Der Sargraum hinter `crypt_ice` ist betretbar.
`halle_sturm`: Kälte × 1 statt × 1,25, weil der Blizzard schon × 1,5 gibt. Beute eines Kampfs fällt neben das
Wahrzeichen der Raummitte, nie hinein.

### (g) Tests

| Datei | Prüft |
|---|---|
| `patterns.test.ts` | jeder Angriff wird vorher angekündigt und trifft nur in seiner Form (44 Fälle) |
| `mechanics.test.ts` | alle Mechaniken zu zweit und solo, NG+-Reihenfolge, Arenazustände, Wutanfall |
| `hazards.test.ts`, `roster.test.ts`, `puzzle.test.ts` | Gefahren, Eis-Props; KI-Besonderheiten und Registrierung; Seelenrätsel und Modifikatoren |
| `generator.test.ts` | alle Themen × Raumtypen über viele Seeds, Arenen, Regeln je Thema |
| `bosses.test.ts`, `ylvara.test.ts` | Bosskämpfe durch Bots, keine unangekündigten Treffer |
| `expeditions.test.ts` | alle drei Expeditionen bis zum Ende, solo und zu zweit. Die Bots sind hier verstärkt: Das prüft Sackgassen, nicht die Schwierigkeit |

### Bosskämpfe – gemessen

Bots auf Gebietsstufe (26 / 31 / 34), echte Regeln, Ausrüstung nach `docs/BALANCE.md`, **ohne** Talente, Resistenzen
und Segen, Seeds 101–103 (Ylvara dazu 1–4). In allen 39 Kämpfen kein Treffer des Bosses ohne Ankündigung.

| Boss | Vernichter solo | Arkanistin solo | zu zweit | erlittener Schaden (× max. LP) | größter Treffer |
|---|---|---|---|---|---|
| Frostwyrm | 3/3 · 215–225 s | 3/3 · 115–178 s | 3/3 · 96–143 s | 0–0,8 | 11 % |
| Tjark | 3/3 · 275–280 s | 3/3 · 75–87 s | 3/3 · 80–82 s | 0,2–3,0 | 16 % |
| Ylvara | 7/7 · 327–381 s | 7/7 · 137–164 s | 7/7 · 161–209 s | 0,9–4,5 | 20 % |

Zu zweit liegt das nahe an `docs/BALANCE.md` (Wächter 60–90 s, Hauptboss 2,5–4 min); der Vernichter
allein liegt deutlich darüber. Menschen zielen und laufen
schlechter als diese Bots und brauchen länger; das ist nicht gemessen. Allein überschreitet der Vernichter bei Tjark die Wutanfall-Uhr
(270 s) knapp und gewinnt trotzdem. Angepasste Werte: LP 3900 / 3500 / 6700, Schaden 26 / 23 / 15, Wutanfall Ylvara 480 s.

---

## Engine-Anforderungen

### (a) Eigene Angriffsmuster (`fk_…`)

**E-P1 `fk_icicle_slam`** – `fk_gletscherschild_aufstampfen`, `fk_gletscherhauer_stampfer`.
Params: `ring` (0 = Kreis, 1 = wandernder Ring), `radius`, `knockback`, `ringWidth`, `ringSpeed`, `icicles`,
`icicleRadius`, `icicleDelay`, `icicleScatter`, `icicleDmgMul`.
1. Windup: Ankündigung am Gegner – `ring = 0`: Kreis mit `radius`; `ring = 1`: Ring-Ankündigung bis `radius`.
2. Treffer: `ring = 0` trifft alle Spieler im Kreis (Schaden × 1, `knockback`). `ring = 1`: ein Band der Breite
   `ringWidth` läuft mit `ringSpeed` m/s vom Körper bis `radius`; jeder Spieler wird höchstens einmal getroffen, wenn
   das Band ihn überstreicht (Dash-Unverwundbarkeit weicht aus). Status-Wurf pro Treffer.
3. Gleichzeitig werden `icicles` Einschlagpunkte gewählt: zuerst die Position jedes lebenden Spielers, die übrigen
   zufällig im Umkreis `icicleScatter` um den Gegner, Mindestabstand 1,5 m untereinander. Jeder Punkt zeigt
   `icicleDelay` s lang einen Kreis (`icicleRadius`), dann Schaden × `icicleDmgMul` (Schadensart des Angriffs).
   Die Zapfen treffen nur Spieler. Der Gegner darf sich während der Zapfen wieder bewegen (`recover` läuft parallel).

**E-P2 `fk_ice_wall`** – `fk_schneeweberin_eiswand`, `ylvara_eiswand` (und als Vorspann in `fk_gefrierblick`).
Params: `length` (0 = Sehne durch den ganzen Raum), `thickness`, `duration`, `wallHits`, `fireBreaks`, `fireHitMul`,
`betweenPlayers`, `minPlayerGap`, `segmentSpacing`, `pushOut`.
1. Lage (bei Windup-Beginn fixiert, folgt nicht): Leben zwei Spieler mit Abstand ≥ `minPlayerGap` und ist
   `betweenPlayers = 1`, liegt die Mitte auf dem Mittelpunkt zwischen beiden, die Wand steht senkrecht zur
   Verbindungslinie. Sonst (Solo, Partner am Boden, zu nah): Mitte 2,5 m vor dem Ziel in Richtung Wirker, senkrecht
   zur Linie Wirker–Ziel (blockiert Sicht und Weg).
2. Windup: `rect`-Ankündigung (Länge × `thickness`).
3. Treffer: kein Schaden. Akteure im Rechteck werden auf die nähere Längsseite geschoben (`pushOut`). Entlang der
   Linie entstehen alle `segmentSpacing` m Segmente des Props `fk_ice_wall` (hoch: blockiert Bewegung, Geschosse,
   Sichtlinie und Strahlen). Keine Segmente auf `Pit`/`Wall`, näher als 1,2 m an `fk_ice_coffin` oder auf Spielern.
4. Jedes Segment hat einen Trefferzähler `wallHits` statt LP: jeder direkte Treffer zählt 1, Feuertreffer zählen
   `fireHitMul` (Standard 1); bei `fireBreaks = 1` bricht jeder Feuertreffer das Segment sofort. `burn`-Ticks zählen 1.
   Ein gebrochenes Segment öffnet eine Lücke von `segmentSpacing` m – genug zum Durchgehen.
5. Nach `duration` s schmilzt die Wand (0,5 s Ausblenden). Pro Wirker höchstens eine Wand; eine neue ersetzt die alte.

**E-P3 `fk_thaw_frozen`** – `fk_klagefrau_klage`, `fk_eisgardist_garde_wecken`, `ylvara_erstarrte_garde`.
Params: `searchRadius`, `count`, `countHard`, `hardFromDifficulty`, `maxAlive`, `requireFigure`, `fromPillars`,
`nearestToCaster`, `xpMul`.
1. Verfügbar nur, wenn im Umkreis `searchRadius` mindestens ein Prop `fk_frozen_figure` steht (bei `fromPillars = 1`
   zählen auch `fk_ice_pillar_cracked`, die einen Gefrorenen enthalten) und der Wirker weniger als `maxAlive` lebende
   Aufgetaute hat. Mit `requireFigure = 1` ist der Angriff sonst nicht wählbar („ohne Gefrorene wirkungslos“).
2. Windup (kanalisiert, verwurzelt, durch harte Kontrolle, `silence` oder Tod abbrechbar): bis zu `count` Figuren
   (ab Ordnung `hardFromDifficulty`: `countHard`) werden gewählt – bei `nearestToCaster = 1` die dem Wirker nächsten,
   sonst die den Spielern nächsten. Um jede Figur ein Kreis (r 1,2 m). Bei Abbruch bleiben die Figuren stehen.
3. Treffer: jede gewählte Figur verschwindet (Säulen bleiben leer stehen), an ihrer Stelle erscheint ein Gegner
   `summon` (`fk_reifklinge`, Raumstufe, Spawn-Art `summon`, 0,8 s untätig). Er gibt `xpMul` × XP und keine Beute.
4. Stirbt der Wirker, bleiben die Aufgetauten. Am Ende eines Bosskampfs erstarren sie wieder (siehe `fk_stille_halle`).

**E-P4 `fk_douse_brazier`** – `fk_kaeltelicht_loeschen`. Params: `radius`, `relightLock`, `interruptDmgPct`.
Verfügbar, wenn eine brennende `fk_brazier` im Umkreis `radius` steht. Windup = Kanal: Kreis (r 1,2 m, Stil `hazard`)
um die Schale. Abbruch durch harte Kontrolle oder wenn das Kältelicht während des Kanals `interruptDmgPct` seiner
maximalen LP verliert. Treffer: Schale erlischt (keine Wärmequelle mehr), für `relightLock` s nicht entzündbar.

**E-P5 `fk_burrow_emerge`** – `fk_frostwyrm_auftauchen`. Params: `submergeTime`, `travelTime`, `radius`, `trackUntil`,
`knockback`, `shardCount`, `shardDmgMul`.
Ablauf: `submergeTime` s Abtauchen (Anim `burrow`; danach nicht anvisierbar, keine Kollision) → `travelTime` s
Wanderung (Schneewulst zeigt den Weg zum Ziel) → Kreis-Ankündigung `radius` am Ziel für `windup` s; der Kreis folgt
dem Ziel bis `trackUntil` s vor dem Treffer, dann fixiert → Auftauchen: Schaden × 1 im Kreis, `knockback`, dazu
`shardCount` radiale Geschosse `proj` mit Schaden × `shardDmgMul`. Auftauchpunkt wird auf begehbaren Boden geklemmt.
Gesamtzeit bis zum Treffer = `submergeTime` + `travelTime` + `windup`.

**E-P6 `fk_breath_lanes`** – `fk_frostwyrm_atembahnen`, `fk_frostwyrm_gitteratem`. Params: `air`, `lanes`,
`laneWidth`, `laneGap`, `stagger`, `cross`, `iceDuration`.
Nur wählbar, während der Wyrm kreist (`air = 1`). `lanes` Rechtecke der Breite `laneWidth` quer durch die ganze
Arena, parallel zueinander, dazwischen je ein sicherer Streifen von `laneGap`. Die erste Bahn liegt auf der Position
eines zufälligen Spielers, die übrigen abwechselnd links und rechts. Die Achse wechselt von Wirkung zu Wirkung
(lange / kurze Arenaachse). Alle Bahnen werden sofort angekündigt; Bahn *i* trifft nach `windup` + *i* × `stagger`.
Treffer: Schaden × 1 und Status an jedem Spieler in der Bahn (einmal), entlang der Bahn alle 2,5 m eine Zone `zone`
für `iceDuration` s. `cross = 1`: gleichzeitig ein zweiter Satz senkrecht dazu – sicher sind nur die Gitterzellen
(`laneGap` × `laneGap`). Bahnen löschen keine Feuerschalen.

**E-P7 `fk_storm_circle`** – `fk_frostwyrm_sturmkreisen` (Träger-Angriff von `fk_twin_braziers` beim Wyrm).
Params: `circleRadiusPct`, `circleSpeed`, `maxCircleTime`, `selfLandDuration`, `igniteWindow`, `igniteHold`,
`crashStun`, `crashDamageTaken`, `soloEcho`.
Wird von der Mechanik gestartet (Phasenbeginn und nach jedem Bodenfenster), nie von der Angriffsauswahl. `windup` s
Abheben (noch verwundbar), dann Zustand „kreisend“: nicht anvisierbar, unverwundbar, Bewegung auf einer Ellipse
(Arena-Halbachsen × `circleRadiusPct`) mit `circleSpeed` m/s. Beim Abheben erlöschen alle Feuerschalen
(`fk_braziers_extinguish`), Wetter → `blizzard`. Während des Kreisens sind nur Angriffe mit `air = 1` wählbar.
Ende: (a) Mechanik-Erfolg → Absturz; (b) nach `maxCircleTime` s landet er von selbst in der Mitte und bleibt
`selfLandDuration` s am Boden (verwundbar, nutzt Bodenangriffe), dann hebt er wieder ab.

**E-P8 `fk_halberd_combo`** – `fk_eisgardist_hellebardenfolge`. Params: `interval`, `radius`, `arc1`, `arc2`,
`thrustLength`, `thrustWidth`, `thrustDmgMul`, `step`, `retarget`.
Drei Schläge, jeder mit eigener Ankündigung: (1) Kegel `radius`/`arc1` über `windup`; (2) Schritt `step` m zum Ziel,
neu ausrichten (`retarget`), Kegel `arc2` über `interval` s; (3) Schritt, neu ausrichten, `rect` `thrustLength` ×
`thrustWidth` über `interval` s, Schaden × `thrustDmgMul`. `interval` ist nie kleiner als 0,45 s. Ein Spieler kann von
jedem Schlag getroffen werden. Im `recover` dreht er sich nicht (Fenster für den Rücken). Betäubung bricht die Folge ab.

**E-P9 `fk_ice_prison_cast`** – `fk_eisgardist_eisgefaengnis`, `ylvara_eisgefaengnis`, `ylvara_doppelgefaengnis`.
Params: `radius`, `trackUntil`, `prisonDuration`, `blockHpPctBossHp`, `fireDamageMul`, `freeIframes`,
`soloEscapePresses`, `soloEscapeHpCost`, `coldOnRelease`, `chain`, `chainDelay`.
Ziel: zufälliger lebender, nicht gefangener Spieler. Kreis `radius` am Ziel über `windup`; folgt bis `trackUntil` s
vor Schluss, dann fixiert. Steht das Ziel beim Schluss im Kreis und ist nicht unverwundbar (Dash), wird es
gefangen – alles Weitere regelt die Mechanik `fk_ice_prison`. Sonst nur Splitter-VFX, kein Schaden. `chain = 2`:
`chainDelay` s später eine zweite Wirkung (eigene Ankündigung über `windup`) auf den anderen Spieler; solo entfällt sie.
`dmg` ist der Schaden beim Ablauf des Gefängnisses, nicht beim Wirken.

**E-P10 `fk_twin_rings`** – `ylvara_frostring`. Params: `outerRadius`, `ringWidth`, `speedOut`, `speedIn`, `delayIn`.
Windup: Ring-Ankündigung am Boss und dünner Ring bei `outerRadius`. Treffer-Zeitpunkt: Ring A (Bandbreite
`ringWidth`) wächst vom Boss mit `speedOut` m/s bis `outerRadius`; `delayIn` s später schrumpft Ring B von
`outerRadius` mit `speedIn` m/s auf den Boss-Punkt. Beide Bänder sind als wandernde Ankündigung sichtbar. Jeder Ring
trifft jeden Spieler höchstens einmal (Schaden × 1, Status). Hindernisse halten die Ringe nicht auf – Antwort ist der
Dash durch das Band, zweimal. Der Boss darf nach `recover` weiter handeln.

**E-P11 `fk_gefrierblick`** – `ylvara_gefrierblick`, `ylvara_geteilter_blick`. Params: `length`, `width`, `duration`,
`turnRate`, `tickInterval`, `freezeAfter`, `freezeDuration`, `exposureDecay`, `coldPerSec`, `blockedByTall`,
`wallFirst`, `wallThickness`, `wallDuration`, `wallHits`, `wallFireHitMul`, `wallWindup`.
1. `wallFirst = 1`: zuerst eine Eiswand nach E-P2 zwischen den Spielern (`wall*`-Params, Ankündigung `wallWindup`).
2. Windup: Linie (`length` × `width`) vom Boss zum Ziel (der Spieler ohne Deckung, sonst der nähere); die Linie
   folgt mit höchstens `turnRate` °/s.
3. Aktiv für `duration` s: Strahl in Blickrichtung, dreht mit höchstens `turnRate` °/s zum Ziel. Bei
   `blockedByTall = 1` endet er an der ersten `Wall`-Zelle oder am ersten hohen Prop (Säulen, Eiswände); Säulen nehmen
   dadurch keinen Schaden. Alle `tickInterval` s: Spieler im Strahl erleiden Schaden × 1, Exposition += `tickInterval`,
   Kältewert += `coldPerSec` × `tickInterval`. Außerhalb sinkt die Exposition um `exposureDecay` pro Sekunde.
4. Exposition ≥ `freezeAfter` → `freeze` für `freezeDuration` s, Exposition zurück auf 0.
5. Der Boss steht während des Blicks still; der zweite Spieler hat ein Schadensfenster. Kein `status` am Angriff –
   das Einfrieren läuft nur über die Exposition (sonst fröre der fünfte `chill`-Stapel nach 1,25 s ein).
   Richtwert: bei 10 m Abstand wandert der Strahl 4,9 m/s, ein Spieler läuft 6 m/s.

**E-P12 `fk_wiegenlied`** – `ylvara_wiegenlied` (Träger-Angriff von `fk_twin_braziers` bei Ylvara). Params:
`firstAfter`, `songDuration`, `coldMul`, `igniteWindow`, `igniteHold`, `braziers`, `braziersHard`,
`hardFromDifficulty`, `stunDuration`, `stunDamageTaken`, `finalFreeze`, `ngOrdered`, `wrongOrderCold`, `soloEcho`,
`songAttackCooldownMul`, `coldRelief`.
Erste Wirkung `firstAfter` s nach Phasenbeginn, danach nach `cooldown`. Windup: sie hebt die Hände und beginnt zu
summen (Ansage, VFX `fk_song_wave`). Dann bis zu `songDuration` s Lied: alle Feuerschalen erlöschen, der Kältewert
steigt arenaweit × `coldMul`; sie nutzt währenddessen nur `ylvara_eislanze` und `ylvara_zapfenregen` mit Abklingzeit
× `songAttackCooldownMul`. Erfolg/Misserfolg entscheidet die Mechanik (c). Misserfolg: In den letzten 1,5 s kündigt
ein Ring den **Schlusston** an – ein wachsender Ring (12 m/s, Band 2 m) durch die ganze Arena: Schaden × 1 und
`freeze` `finalFreeze` s; mit Dash durchs Band vermeidbar.

**E-P13 `fk_gletschersturz`** – `ylvara_gletschersturz` (von `fk_ring_collapse` ausgelöst, nie gewählt). Params:
`outerAt`, `middleAt`, `middleHpBelow`, `fallDmgPctMaxHp`, `respawnIframes`, `shardCount`.
Ankündigung: der ganze betroffene Bodenring als `ring` (Stil `boss`) über `windup` (3 s), Risse leuchten. Treffer:
Zellen des Rings werden `Pit` (Ausnahme: Säuleninseln, siehe Arena), Props darauf verschwinden, Spieler darauf
stürzen (`fallDmgPctMaxHp`, Rücksetzen auf den nächsten heilen Boden, `respawnIframes` s unverwundbar), Aufgetaute
darauf erstarren und fallen. Von der Bruchkante fliegen `shardCount` Geschosse `proj` nach innen (Schaden × 1).
Der Boss macht nur eine Geste (Anim `special3`, 1 s) und greift weiter an.

### (b) Bibliotheksmuster – verwendete Parameter

| id | Muster | Parameter, auf die sich die Daten stützen |
|---|---|---|
| E-L1 | `melee_arc` | `radius` (Reichweite ab Körperrand), `arc` (Öffnung in Grad), `knockback` (m), `rear` (1 = Bogen auf das Heck zentriert, wenn das Ziel hinten steht) |
| E-L2 | `thrust` | `length`, `width` (Rechteck vor dem Gegner), `lunge` (m Vorwärtsschritt beim Treffer), `knockback` |
| E-L3 | `charge` | `distance`, `speed`, `width`, `knockback`, `wallStun` (s Betäubung bei Aufprall auf Wand/hohes Prop), `breaksProps` (zerstört zerstörbare Props auf der Bahn), `breaksIce` (`Cracked`/`Bridge` unter der Bahn brechen sofort), `iceOvershoot` (m Weiterrutschen auf Glatteis), `iceRecover` (s zusätzliches `recover` auf Glatteis), `exposed` (s wehrlos im `recover`), `exposedDamageTaken` (Zusatzschaden währenddessen) |
| E-L4 | `leap` | `radius` (Landekreis), `speed`, `maxDistance`, `fromStealthMul` (Schadensfaktor aus der Tarnung), `chain` (Anzahl Sprünge), `chainDelay`, `chainOtherTarget` (1 = Folgesprung auf den anderen Spieler); Landepunkt bei Windup-Beginn fixiert |
| E-L5 | `shot` | `count`, `spreadDeg`, `lockTime` (s vor dem Schuss, ab denen nicht mehr nachgeführt wird); Geschoss aus `proj`. In Ylvaras Phase III zusätzlich Zielfehler `aimScatterP3` (KI-Param) |
| E-L6 | `spread` | `count`, `spreadDeg` (Gesamtfächer), `lockTime` |
| E-L7 | `burst` | `count`, `interval` (s zwischen Schüssen), `jitterDeg` (zufällige Abweichung je Schuss), `track` (1 = zielt zwischen den Schüssen nach) |
| E-L8 | `ring` | `radius` (Endradius), `ringWidth`, `speed` (m/s); wachsendes Band, trifft jeden Spieler einmal |
| E-L9 | `spiral` | `arms`, `duration`, `interval` (s zwischen Salven), `rotSpeed` (°/s); Geschoss aus `proj` |
| E-L10 | `mortar` | `count`, `radius`, `delay` (Ankündigung je Einschlag), `interval` (s zwischen Einschlägen), `scatter` (m um das Ziel), `split` (1 = Einschläge abwechselnd auf beide Spieler); `zone` bleibt am Einschlag liegen, `proj` ist nur der Flugkörper |
| E-L11 | `breath` | `length`, `arc`, `duration`, `tickInterval`, `sweepDeg` (Schwenk über die Dauer), `zoneSpacing` (alle n m bleibt `zone` liegen) |
| E-L12 | `wave` | `count`, `interval`, `width` (Spannweite, 0 = ganze Arena), `thickness`, `speed`, `travel` (Laufweite), `gap` (Breite der einen Lücke je Wand, 0 = keine), `rotateEach` (Grad Richtungswechsel je Wand), `iceDuration` (Dauer der hinterlassenen `zone`) |
| E-L13 | `push` | `radius`, `force` (m insgesamt), `duration`, `tickInterval` (Schadenstakt), `losBlocked` (1 = im Windschatten von Wand/hohem Prop wirkungslos), `originTag` (1 = Ursprung ist der Arena-Tag `coffin` statt des Bosses) |
| E-L14 | `ground_aoe` | `radius`, `lead` (0…1 Vorhalt auf die Zielbewegung), `tickMul` (Tick-Schaden der `zone` als Anteil des Einschlags, 0 = keiner); Einschlag am Ende des Windups |
| E-L15 | `shield_allies` | `radius`, `count` (höchstens so viele Verbündete, niedrigste LP zuerst), `shieldPctMaxHp`, `duration`, `fireShieldMul` (Feuerschaden gegen diesen Schild × n); Status `barrier` |
| E-L16 | `buff_allies` | `radius`, `duration`, `unstoppable` (1 = zusätzlich `unstoppable`); Status aus `status` |
| E-L17 | `mark_target` | `duration`, `focusAllies` (1 = Verbündete im Umkreis `alliesRadius` wählen das markierte Ziel); Ziel = Spieler mit dem höheren Kältewert |
| E-L18 | `enrage` | `dmgMul`, `speedMul`, `cooldownMul`, `coldMul` (Ylvara: Kälteanstieg für den Rest des Kampfes) |

Gemeinsam für alle: `EnemyAttackDef.status` wird pro Treffer gewürfelt; `telegraph` überschreibt nur die Form.

#### Neue Angriffe gewöhnlicher Gegner

Nur in der Ewigen Finsternis (`ngPlus`), Muster der Bibliothek (`docs/ENEMY_GUIDE.md` §3).

| Gegner | Angriff | Muster | Was sich ändert |
|---|---|---|---|
| Frostling | `fk_frostling_splitterwurf` „Splitterwurf“ | `shot` | der Schwarm wirft auch aus der Entfernung |
| Reifklinge | `fk_reifklinge_reifwalze` „Reifwalze“ | `wave` | schickt eine wandernde Wand (`length`, `width`, `speed`) voraus |
| Schneeweberin | `fk_schneeweberin_erfrierungsmal` „Erfrierungsmal“ | `mark_target` | ein Kreis folgt dem Spieler und schlägt nach `delay` s ein, `lockTime` s vorher rastet er ein; braucht keine Sicht (`needsLos` 0) |

`initialCd` = s bis zur ersten Verfügbarkeit nach dem Erscheinen. Alle Ansagen dauern mindestens 0,75 s; geprüft in `tests/unit/sim/ai/ngplus.test.ts`.

### (c) Boss-Mechaniken

**E-M1 `fk_twin_braziers`** (eigen; Pflicht-Koop) – Frostwyrm Phase 2, Ylvara Phase II.
Träger-Angriff: das Muster `fk_storm_circle` (Wyrm) bzw. `fk_wiegenlied` (Ylvara).
- Schalen = Arena-Tags `brazier1…N`, Interaktion `fk_brazier` (Halten `igniteHold` s; erlittener Schaden bricht ab,
  `silence` nicht). **Gültiges Paar:** Wyrm (1, 2); Ylvara die gegenüberliegenden (1, 3) und (2, 4).
  Ab Ordnung `hardFromDifficulty` gibt es nur `braziersHard` Schalen: `brazier1` ist zugefroren, gültig bleibt (2, 4).
- Solange der Träger-Angriff läuft, sind alle Schalen aus. Eine entzündete Schale brennt allein `igniteWindow` s und
  erlischt dann wieder. Brennen beide Schalen eines gültigen Paars gleichzeitig → **Erfolg**.
- Erfolg Wyrm: Absturz auf `center` (Kreis r 4 m, 1 s, stößt Spieler 3 m weg, kein Schaden), `crashStun` s betäubt,
  erlittener Schaden + `crashDamageTaken`; Wetter für das Fenster `snow_still`; danach hebt er wieder ab.
- Erfolg Ylvara: das Lied bricht ab, sie ist `stunDuration` s benommen (erlittener Schaden + `stunDamageTaken`),
  beide Spieler verlieren `coldRelief` Kältewert, die Schalen bleiben bis zum nächsten Lied an.
- Misserfolg: Wyrm landet nach `maxCircleTime` selbst (E-P7); Ylvara singt den Schlusston (E-P12).
- **Solo-Ersatz** (`soloEcho = 1`; gilt auch, wenn der Partner am Boden liegt): Das Entzünden einer Schale setzt ein
  Seelenecho an die Partnerschale des Paars; es entzündet sie nach `igniteHold` s.
- Ewige Finsternis (`ngOrdered = 1`): pro Lied wird ein gültiges Paar gewählt, eine Schale trägt das Zeichen „I“, die
  andere „II“ (Strophen aus `lore_fk_03`). „I“ muss zuerst brennen. Falsche Reihenfolge: beide erlöschen, beide
  Spieler + `wrongOrderCold` Kältewert; neuer Versuch erlaubt.
- Getrennte Spieler frieren wegen `hz_frost_aura` doppelt so schnell wie nebeneinander – die Wege sind die Aufgabe.

**E-M2 `fk_ice_prison`** (eigen; Koop) – Tjark Phase 2, Ylvara Phasen II–III. Zahlen: Angriff mit `fk_ice_prison_cast`.
- Gefangener Spieler: handlungsunfähig, VFX `fk_ice_prison`, nicht reinigbar. Um ihn steht ein Block (Radius 1 m,
  LP = `blockHpPctBossHp` × maximale LP des Bosses), den nur der Partner und dessen Beschwörungen beschädigen
  (Feuer × `fireDamageMul`); die automatische Zielwahl des Partners bevorzugt den Block im Umkreis von 8 m.
  Schaden von Boss und Aufgetauten am Gefangenen ist um 80 % verringert.
- Block zerstört → frei, `freeIframes` s unverwundbar, kein Schaden, beide Spieler + 5 Seelenenergie.
- `prisonDuration` abgelaufen → Schaden × 1 (Frost) am Gefangenen, Block fort, + `coldOnRelease` Kältewert (wo kein
  Kältewert existiert, entfällt das).
- **Solo-Ersatz** (allein, Partner am Boden oder selbst gefangen): `soloEscapePresses`-mal Ausweichen drücken → frei,
  kostet `soloEscapeHpCost` der maximalen LP (nie tödlich). Im normalen Koop ist der Ausbruch gesperrt.
- HUD: Zeitbalken über dem Block, Aufforderung für den Partner.

**E-M3 `fk_stille_halle`** (eigen) – Ylvara, alle Phasen. Arena-Regeln:
1. `fk_ice_coffin` nimmt nie Schaden, ist kein Ziel (auch nicht für die automatische Zielwahl), absorbiert keine
   Spielerangriffe (Geschosse und Flächen gehen hindurch) und blockiert nur Bewegung.
2. Die acht `fk_ice_pillar_cracked` enthalten Gefrorene. Spieler können sie zerstören; jede `ylvara_eislanze`, die
   eine Säule trifft, nimmt ihr ein Drittel der LP (Deckung verbraucht sich). Zerstört → `fk_release_figure`.
3. Phasen I–II: sie entfernt sich höchstens `coffinGuardRadius` vom Sarg. Ab Phase `anchorPhase` steht sie
   `anchorRadius` m vor dem Sarg, zwischen ihm und dem nächsten Spieler.
4. Kampfende: alle Aufgetauten erstarren wieder zu `fk_frozen_figure`, alle Gefahren stoppen, `env`-Wechsel
   `halle_nachklang` (für `sb_fk_6`, Staging `crypt_ice_after`).
arenaState: `halle_still` → `halle_wiegenlied` → `halle_sturm` (siehe Arena).

**E-M4 `fk_ring_collapse`** (eigen) – Ylvara Phase III. Liest `ylvara_gletschersturz` (E-P13): `outerAt` s nach
Phasenbeginn bricht `ring_outer`; `ring_middle` bricht nach `middleAt` s oder sobald ihre LP unter `middleHpBelow`
fallen. `env`-Wechsel `halle_ring_outer_broken`, `halle_ring_middle_broken`. Solo identisch.

**E-M5 `weak_point`** (wiederverwendet) – Tjark, beide Phasen. Liest die KI-Params `weakPointArc`, `weakPointMul`,
`frontArc`, `frontDamageMul`, `blocksProjectiles`: Treffer aus dem Heckbogen × `weakPointMul`. Treffer aus dem
Frontbogen × `frontDamageMul`, Geschosse zerbrechen am Schild – aber nur, solange er **nicht** in Windup, Angriff
oder `recover` ist. Betäubt (`wallStun`) zählt jeder Treffer als Schwachpunkt. Solo-Ersatz unnötig: seine eigenen
Angriffe öffnen die Front.

**E-M6 `arena_hazard_cycle`** (wiederverwendet) – Frostwyrm Phasen 1–2, Ylvara Phase III. Die Arena-Spezifikation
(f) nennt je `arenaState`, welche Gefahren-Instanzen aktiv sind; die Mechanik schaltet beim Phasenwechsel um und
lässt periodische Gefahren mit ihren `phase`-Versätzen laufen.

**Phasen-Skripte** (`BossPhaseDef.onEnter.script`):
- **E-S1 `fk_braziers_extinguish`:** alle `fk_brazier` des Raums erlöschen (VFX `fk_brazier_douse`), ohne Sperre.
- **E-S2 `fk_eisgardist_p2_enter`:** nächste Aktion ist `fk_eisgardist_garde_wecken` (Abklingzeit ignoriert);
  `fk_eisgardist_eisgefaengnis` wird 6 s nach Phasenbeginn bereit.
- **E-S3 `fk_ylvara_p3_enter`:** bricht ein laufendes Lied ab, schwebt während des Übergangs an den Ankerpunkt vor
  dem Sarg, startet die Uhr von `fk_ring_collapse`.

**Effekt-Skripte** (`EffectOp { op: 'script' }`):
- **E-S4 `fk_delayed_burst`** – Args: `delay`, `radius`, `coeff` (× skalierter Schaden des Besitzers; Gegner) oder
  `pctMaxHp` / `enemyPctMaxHp` (Anteil der maximalen LP des Opfers; Props; Bosse 1/10), `dtype`, `status`,
  `statusStacks`, `zone` (ZoneDef, bleibt danach liegen), `hitsEnemies`, `vfx`. Zeigt `delay` s einen Kreis, dann der
  Stoß. Verwendet von `fk_frostling` (`onDeath`), `fk_icicle_cluster`, `fk_frost_crystal`.
- **E-S5 `fk_release_figure`** – Args: `prop`. Stellt das Prop an die Stelle des zerstörten, wenn dieses einen
  Gefrorenen enthielt: immer im Thema `fk_stille_halle` und in `arena_ylvara` / `arena_eisgardist`, sonst bei
  `PropInst.variant` < 96. Der Renderer zeigt die Silhouette in der Säule nach derselben Regel.

**Modifikator-Skripte:** **E-S6 `fk_mod_ewiger_winter`** (`forceBlizzard`: Wetter immer `blizzard`; `coldRiseMul`;
`gustIntervalMul` auf `hz_blizzard_gust.interval`), **E-S7 `fk_mod_duennes_eis`** (`crackedShare`: zusätzlicher Anteil
`Cracked` an begehbaren Eiszellen; `icicleIntervalMul`; `dashDistanceMul` ersetzt den Wert von `hz_ice_floor`).

### (d) Gefahren-Skripte

**E-H1 `slippery`** (generisch, kachelbasiert) – `hz_ice_floor`. Auf `Tile.Ice` (`tile`) und in Zonen mit Tag `slippery`:
Beschleunigung × `accelMul`, Bremsen × `brakeMul`, Dash-Weite × `dashDistanceMul`, Rückstoß-Weite × `knockbackMul`.
Gilt für Spieler ohne Flag `fk_ice_sure` und für Gegner ohne Tag `ice_sure`; fliegende Gegner sind ausgenommen.

**E-H2 `freezing`** (generisch) – `hz_frost_aura`. Pro Spieler ein Kältewert 0…`max` (HUD-Leiste).
- Anstieg `risePerSec`, nur solange Gegner leben (`combatOnly`), sonst Abfall `idleFallPerSec`.
- Partner lebend und höchstens `partnerRange` m entfernt: Anstieg × `partnerRiseMul`. Einzelspieler: × `soloRiseMul`.
- Wetter: `blizzard` × `blizzardMul`, `clear_cold` × `clearColdMul`. Flag `fk_cold_slow_30`: × 0,7.
- Wärme: im Umkreis `heatRadius` einer brennenden `fk_brazier`, eines `campfire` oder `campfire_rest` kein Anstieg,
  Abfall `heatFallPerSec`; in Zonen mit Tag `fire_field` Abfall `fireZoneFallPerSec`. In Zonen mit Tag `no_cold` kein Anstieg.
- Ab `chillAt` × `max`: 1 Stapel `chill` (wird gehalten), ab `chill2At`: 2 Stapel.
- Bei `max`: `freeze` `freezeDuration` s, Schaden `freezeDmgPctMaxHp` der maximalen LP, Wert × `afterFreezeFactor`.
- Boss-Angriffe und Mechaniken addieren direkt (`coldPerSec`, `coldOnRelease`, `wrongOrderCold`, `coldAdd`, `coldMul`).

**E-H3 `periodic_zone`** (generisch) – `hz_freeze_zone`. Form `shape` (0 Kreis `radius`, 1 Rechteck `halfWidth` ×
`halfLength`; der Generator setzt die Form je Instanz). Zyklus `period` s, Start um `phase` versetzt (bei
`phaseJitter = 1` zufällig): `warn` s Ankündigung (Stil `hazard`), dann `active` s scharf: `dmgPctMaxHp` und `freeze`
`freezeDuration` s. Trifft auch Gegner, die nicht immun sind. `leavesIce = 1`: die Fläche ist danach `period` s rutschig.

**E-H4 `fk_collapsing_ice`** (eigen = generisches `collapse` + `random_strike` in einer Instanz) – `hz_collapsing_ice`.
- Einsturz: betritt ein nicht fliegender Akteur eine `Cracked`- oder `Bridge`-Zelle der Instanz, reißt sie
  (`collapseDelay` s, sichtbar und hörbar) und wird `Pit`; `restoreAfter` 0 = bleibt so. Gegner lösen aus
  (`enemiesTrigger`), solche mit Radius ≥ 1 m sofort (`largeInstant`). Sturz: Spieler `fallDmgPctMaxHp`, Rücksetzen auf
  den nächsten festen Boden, `respawnIframes` s unverwundbar; Gegner `enemyFallDmgPctMaxHp`, Rücksetzen an den Rand, 2 s betäubt.
- Zapfen: alle `icicleInterval` ± `icicleJitter` s ein Einschlag: Kreis `icicleRadius`, `icicleWarn` s Ankündigung,
  `icicleDmgPctMaxHp` (physisch), trifft auch Gegner. Mit Wahrscheinlichkeit `icicleAimAtPlayer` auf die Position
  eines Spielers, sonst zufällige Zelle. Nur in Räumen mit Decke (Generator setzt die Instanz entsprechend).

**E-H5 `fk_blizzard_gust`** (eigen) – `hz_blizzard_gust`. Nur bei Wetter `blizzard`. Alle `interval` ± `intervalJitter` s:
`line`-Ankündigung (Bahn der Breite `laneWidth` durch den ganzen Raum, Richtung = `HazardInst.dir` ± `dirJitterDeg`)
für `warn` s, dann werden Akteure in der Bahn über `pushTime` s um `push` m in Windrichtung geschoben, erhalten
`chillStacks` × `chill` und + `coldAdd` Kältewert. Wer höchstens `leeDistance` m windabgewandt hinter einer `Wall`-Zelle
oder einem hohen Prop steht, bleibt unberührt. Fliegende Gegner: `push` × `flyingPushMul`. Kein Schaden.

### (e) KI-Bedarf je Gegner (über den Archetyp hinaus)

| id | Gegner | Bedarf |
|---|---|---|
| E-K1 | `fk_frostling` (`chaser`) | `stop`, `packSpread` (Mindestabstand zu anderen Frostlingen → umzingeln), `flankChance`. `onDeath` → `fk_delayed_burst` (0,6 s Kreis, dann Splitter und kleines Glatteis). |
| E-K2 | `fk_reifklinge` (`chaser`) | `circle` (Anteil Umkreisen statt Anlaufen). Kein `ice_sure`: rutscht; `charge` nutzt `iceOvershoot` / `iceRecover`. |
| E-K3 | `fk_gletscherschild` (`guardian`) | Schild: Treffer aus `frontArc` × `frontDamageMul`, frontale Geschosse zerbrechen (`blocksProjectiles`), Drehrate `turnRate`, hält `guardRange` zum geschützten Verbündeten. **Schmelzen:** `shieldMeltHits` Feuertreffer innerhalb `shieldMeltWindow` s → Schild fort (`frontDamageMul` = 1, keine Geschossblockade, Rüstung × `meltedArmorMul`), VFX-Ereignis `fk_shield_melt` mit `ent`. |
| E-K4 | `fk_zapfenschuetze` (`kiter`) | `min`/`max`, `fleeBelow`, `strafe`, `needsLos` (sucht freie Schussbahn; hohe Props brechen seine Zapfen). |
| E-K5 | `fk_schneeweberin` (`caster`) | `min`/`max`, `repositionEvery`, `fleeBelow`, `interruptible` (harte Kontrolle/`silence` bricht Windups). Fliegend: keine Glatteis-Trägheit, löst kein brechendes Eis aus. Eiswand bevorzugt, wenn die Spieler ≥ `minPlayerGap` auseinander stehen. |
| E-K6 | `fk_klagefrau` (`summoner`) | `hideBehindAllies`, `seekPropRange` (geht vor der Klage zur nächsten `fk_frozen_figure`). Spawn-Regel: ≥ 2 Gefrorene im Umkreis von 8 m. |
| E-K7 | `fk_firnschleicher` (`assassin`) | Tarnung `stealthAlpha` (Augen bleiben emissiv); sichtbar im Umkreis `revealRadius` von brennenden Schalen, Rastfeuern, Feuerzonen und brennenden Akteuren sowie `revealOnHit` s nach Schaden; Flächenschaden trifft getarnt. Ziel: höherer Kältewert (`targetColder`). Nach Sprung + `bitesBeforeRetreat` Bissen Rückzug `retreatDist` m, nach `restealthDelay` s wieder getarnt; wartet in `fk_snow_drift` (`hideInDrifts`). |
| E-K8 | `fk_gletscherhauer` (`charger`) | `chargeMinDist`, `turnRate`, `repositionAfterCharge`. Sturmlauf: `breaksProps`, `breaksIce`, im `recover` wehrlos (`exposed`, `exposedDamageTaken`). Fällt er durch brechendes Eis, gilt E-H4. |
| E-K9 | `fk_kaeltelicht` (`support`) | Priorität: Schale in Reichweite löschen > Verbündete ohne `barrier` schützen > Kältepuls, wenn ein Spieler ≤ 6 m > fliehen (`keepFromPlayers`, `followAllies`, `fleeSpeedMul`, `seekBrazierRange`). |
| E-K10 | `fk_mb_frostwyrm` (`boss`) | `preferredRange`, `globalCooldown`, `turnRate`, `rearAttackArc` (Ziel im Heckbogen → Schwanzschlag). Phase 2 als Zustandsautomat kreisend/am Boden (E-P7); `air`-Angriffe nur kreisend. Kollision: ein Kreis am Kopf; der Leib ist Darstellung. |
| E-K11 | `fk_mb_eisgardist` (`boss`) | `salute` (salutiert zu Kampfbeginn, währenddessen unverwundbar und untätig), dreht sich in Windups nicht, `weak_point`-Params, erzwungene Wachablösung (E-S2). Vor dem Kampf Dialog `dlg_mb_eisgardist` (Story-Paket). |
| E-K12 | `boss_ylvara` (`boss`) | `preferredRange`, `globalCooldown` / `globalCooldownP3`, `coffinGuardRadius`, `anchorPhase`, `anchorRadius`, `aimScatterP3`. Schwebt (fliegend): keine Glatteis-Trägheit, löst kein Eis aus. Während des Lieds eingeschränkte Angriffsliste (E-P12). |

### (f) Raumgenerator `gen_frostkrone`

Raster 1 m. `RoomLayout.theme` = Thema, Arena-id oder Story-Staging. Themenanteile je Etappe: `fk_exp1` Nordpass 45 % /
Gefrorener Zug 35 % / Gletscherspalten 20 %; `fk_exp2` Hochfirn 70 % / Gletscherspalten 20 % / Gefrorener Zug 10 %;
`fk_exp3` Stille Halle 65 % / Hochfirn 35 %. Wetter außen: `snow_still` 50 %, `blizzard` 25 %, `clear_cold` 15 %,
`diamond_dust` 10 %. Spawns und Ausgänge liegen immer auf `Floor`/`FloorAlt`, nie auf `Ice`, `Cracked` oder `Bridge`.

**E-R1 `fk_nordpass`** (außen, `darkness` 0). 40–52 × 18–26. Unregelmäßiges Gratband aus `Floor` (Schnee); jenseits
beider Längskanten 2–5 Zellen `Pit` (Klippe), dann `Void`. Felsnasen als `Wall`-Klumpen (3–6 Zellen). `Ice` 15–25 %
in 2–4 Flecken (r 3–5 m). `FloorAlt` als getretener Pfad vom Eingang zum Ausgang. Gefahren: `hz_ice_floor` (ein Kreis
je Eisfleck), `hz_frost_aura` (Rechteck über den Raum), bei `blizzard` `hz_blizzard_gust` (Rechteck über den Raum,
`dir` entlang der langen Achse). Props: `fk_rock_frost` 4–8, `fk_pine_frozen` 3–6 (Windschatten), `fk_snow_drift`
6–10, `fk_brazier` 1 (ab 36 m Breite 2, brennend), `fk_frost_crystal` 1–3, `fk_sled_wreck` 0–2, `fk_wyrm_bones` 0–1,
`fk_banner_hochfirn` 0–2.

**E-R2 `fk_gefrorener_zug`** (außen). 44–52 × 16–22, Höhenweg mit leichter S-Kurve: `Floor` mit 4 m breitem
`FloorAlt`-Band (gepflasterter Weg), eine Längsseite `Pit` (Tal), die andere `Wall` (Fels). `Ice` 5–10 %. Der Zug:
8–14 `fk_frozen_figure` paarweise entlang des Bandes in Marschordnung (Abstand 3–4 m), eine `fk_bier_empty` zwischen
vier Trägern, 2–4 `fk_lantern_procession`. Die Gestalten sind Hindernis und Deckung gegen Nahkämpfer, nicht gegen
Geschosse. Dazu `fk_snow_drift` 6–10, `fk_rock_frost` 2–4, `fk_brazier` 1, `fk_sled_wreck` 1. Gefahren:
`hz_frost_aura`, `hz_freeze_zone` 1–3 (Kreise auf dem Weg, Rechtecke quer darüber), `hz_blizzard_gust` bei `blizzard`.

**E-R3 `fk_gletscherspalte`** (außen oder Höhle). 36–48 × 28–36. Zwei bis vier `Floor`-Inseln (unregelmäßig, r 6–9 m),
getrennt durch 3–5 m breite `Pit`-Spalten. Verbindungen: `Bridge`-Stege (2–3 breit, 4–7 lang, darauf Dekor
`fk_ice_bridge`); **jedes Inselpaar hat zusätzlich eine 3 m breite, nicht brechende `Floor`-Rippe**, damit ein
gebrochener Steg nie einsperrt. `Cracked` 10–18 % der Inselzellen in Flecken von 6–12 Zellen nahe den Rändern.
`Ice` 20–30 %. Gefahren: `hz_collapsing_ice` (Rechtecke über allen `Cracked`/`Bridge`-Flecken; Zapfen nur in der
Höhlenvariante), `hz_ice_floor`, `hz_frost_aura` (nur außen). Höhlenvariante (50 %): `darkness` 0,3, kein Wetter,
`fk_icicle_cluster` 3–6. Props: `fk_frost_crystal` 2–4, `fk_ice_pillar` 2–4, `fk_rock_frost` 3–5, `fk_wyrm_bones` 0–1,
`fk_brazier` 1 auf der größten Insel.

**E-R4 `fk_hochfirn`** (innen, `darkness` 0,25, Wetter `diamond_dust`, 20 % `snow_still` durch ein gebrochenes Dach).
28–44 × 18–28, ein bis drei rechteckige Säle (BSP), verbunden durch 3–4 m breite Tore, flankiert von `fk_steel_gate`.
`Wall` 2 Zellen stark. `Floor` (Stahlplatten), `FloorAlt` als Läufer in der Saalachse, `Ice` 5–15 % als Glasur vor den
Toren, kein `Pit`. Props: `fk_brazier` 2–4 (brennend), `fk_banner_hochfirn` 4–8, `fk_statue_king` 2–4,
`fk_ice_pillar` 2–6, `fk_ice_pillar_cracked` 1–3, `fk_frozen_figure` 2–6 (Wachen auf Posten), `fk_weapon_rack_frozen`
1–3, `fk_icicle_cluster` 2–5, `fk_ice_wall` 0–3 (versperren Abkürzungen und Geheimräume). Gefahren: `hz_freeze_zone`
2–4 (Rechtecke auf Torschwellen – Durchgänge mit Takt), `hz_collapsing_ice` (nur Zapfen; es gibt keine `Cracked`),
`hz_ice_floor`. **Kein** `hz_frost_aura` – drinnen zählen die Schalen für Firnschleicher und Kältelicht.

**E-R5 `fk_stille_halle`** (innen, `darkness` 0,15, Wetter `snow_still`). 30–40 × 30–40, rund oder achteckig
(r 13–18 m). Säulenkranz bei 60 % des Radius: 6–10 `fk_ice_pillar` / `fk_ice_pillar_cracked` (gerissene enthalten
Gefrorene). `fk_sarcophagus` 4–8 radial in Nischen, `fk_statue_king` 2–4, `fk_frozen_figure` 4–8 frei stehend,
`fk_brazier` 2–4 am Rand (die Hälfte zu Beginn aus). Boden: `Floor` (heller Stein), `Ice` 40–50 % als Innenscheibe
oder Ringbänder, `FloorAlt` als eingelegter Siegelring; in 30 % der Räume ein 2 m breiter `Cracked`-Außenring
(Vorahnung des Bosskampfs). Gefahren: `hz_frost_aura` (die Kälte kommt von ihr, trotz Innenraum), `hz_freeze_zone`
2–4 symmetrisch, `hz_ice_floor`, ggf. `hz_collapsing_ice`.

**E-R6 Raumtypen** (Staging):
- `start`: 24 × 16, eine brennende `fk_brazier`, `tent`, keine Gefahren.
- `combat` / `elite`: laut Thema; Elite größer (36–46 × 26–32), zwei Schalen. Spawn-Regeln: Klagefrau nur mit
  ≥ 2 Gefrorenen in 8 m; Firnschleicher in `fk_snow_drift`; Kältelicht ≥ 8 m von den Spielern nahe einer Schale;
  Zapfenschützen jenseits von Eis oder Spalte; Gletscherhauer nur mit ≥ 14 m freier Bahn.
- `treasure`: `chest` / `chest_rich` auf einer Insel hinter `Cracked` (Spalte) oder hinter `fk_ice_wall` (Hochfirn).
- `merchant`: Lager im Windschatten, brennende `fk_brazier`, `tent`, `fk_sled_wreck` als Händlerschlitten; keine Kälte.
- `shrine`: `shrine` in einem Eisring, zwei Schalen; Segen aus dem Gebietspool (`boon_fk_*`).
- `secret`: hinter drei Segmenten `fk_ice_wall` (ersetzen `secret_wall`).
- `challenge`: Schachbrett aus `hz_freeze_zone` mit versetzten Phasen oder Ausdauerprobe im `blizzard`.
- `rest`: `campfire_rest` und `fk_brazier`; setzt den Kältewert auf 0; keine Gefahren.
- `puzzle` (Seelenrätsel „Zwei Feuerschalen“): zwei `fk_brazier`, getrennt durch Spalte oder Eiswand, müssen
  innerhalb von 3 s brennen, dann öffnet sich `gate`. Solo: Seelenecho. Lehrt die Boss-Mechanik.
- `event` nach `EventRoomDef.staging`: `frozen_messenger` (ein Gefrorener mit Botentasche, `fk_brazier` aus),
  `brazier_rest` (Schale, ein Gefrorener daneben), `ice_mirror` (hohe Eisfläche als Wand, `Ice`-Boden),
  `frozen_chapel` (Kapelle: `fk_statue_king`, Bänke als `fk_bier_empty`, Summen), `frozen_procession` (wie E-R2, drei
  `fk_lantern_procession` als Interaktion), `lantern_snow` (kleine Senke im Schnee, 24 × 16, `darkness` 0,3, die
  goldene Laterne des Laternenkinds in der Mitte – Story-Objekt, kein Gebiets-Prop –, ringsum `fk_snow_drift`; keine
  Gefahren, keine Schale).
- `story` nach `StoryBeatDef.staging`: `camp_snow` (`tent`, **zwei** Schlafrollen, erloschenes `campfire`,
  `fk_sled_wreck`), `frozen_procession` (E-R2 ohne Gegner, Bahre in der Mitte), `frozen_chapel`, `ice_gallery`
  (Gang mit `fk_frozen_figure` in Nischen; eine Figur mitten im Griff nach vorn am Tag `joss`), `crypt_ice`
  (Vorraum der Halle, Blick auf `fk_ice_coffin`), `crypt_ice_after` (= `arena_ylvara` im Zustand `halle_nachklang`).

**E-R7 `arena_frostwyrm`** (Siegelwächter 1). 44 × 32. Ovales Plateau (Halbachsen 19 × 13 m) aus `Floor`, `FloorAlt`
als Pfad vom Südeingang zum Tor; außerhalb `Pit`, im Norden `Wall` mit `fk_steel_gate`. Drei `Ice`-Flecken (r 3 m).
Tags: `center` (22, 16), `boss` (22, 11), `gate` (22, 3), `brazier1` (7, 16), `brazier2` (37, 16) – 30 m Abstand,
allein in 3 s nicht zu schaffen. Spawns (20, 28) / (24, 28). Props: `fk_brazier` auf beiden Tags (brennend),
`fk_wyrm_bones` 2, `fk_pine_frozen` 3 und `fk_ice_pillar` 2 (Windschatten), `fk_rock_frost` 4, `fk_snow_drift` 8,
`fk_banner_hochfirn` 2 am Tor. Gefahren: `hz_ice_floor`, `hz_frost_aura`, `hz_blizzard_gust` (`dir` West → Ost).
- `grat_ruhe`: Wetter `snow_still`; Böen mit `interval` × 1,5.
- `grat_sturm`: Wetter `blizzard` (Kälte × `blizzardMul`), Böen im Grundtakt, Schalen aus bis zum Entzünden.

**E-R8 `arena_eisgardist`** (Siegelwächter 2, Galerie der Gefrorenen). 46 × 26, Rechteck, `Wall` 2 stark. `Floor`
(Stahl), `FloorAlt`-Läufer (4 breit) in der Längsachse, `Ice` in zwei 3 m breiten Streifen vor den Längswänden.
Je Längswand sieben `fk_frozen_figure` in Nischen (14 gesamt). Sechs Säulen in zwei Reihen (x = 13 / 23 / 33;
y = 9 / 16), abwechselnd `fk_ice_pillar` (hält den Schildsturm auf, betäubt ihn) und `fk_ice_pillar_cracked` (bricht).
`fk_brazier` bei (4, 13) und (42, 13), `fk_steel_gate` in der Ostwand (Tag `gate`), `fk_banner_hochfirn` 6,
`fk_weapon_rack_frozen` 2. Tags: `center` (23, 13), `boss` (36, 13). Spawns (5, 12) / (5, 14). Kein `hz_frost_aura`.
- `galerie_wache`: nur `hz_ice_floor`.
- `galerie_eis`: zusätzlich vier `hz_freeze_zone` (Rechtecke 1,5 × 4 quer bei x = 10 / 19 / 28 / 37, `phase` 0 /
  1,75 / 3,5 / 5,25 – eine Frostwelle, die durch die Galerie wandert).

**E-R9 `arena_ylvara`** (Hauptboss, Stille Halle). 40 × 40, Kreis r 18 m um (20, 20), außen `Wall`. Drei
konzentrische Bodenringe: `ring_inner` r < 7, `ring_middle` 7 ≤ r < 12,5, `ring_outer` 12,5 ≤ r ≤ 18. Jeder Ring ist
in acht 45°-Sektoren geteilt, `Ice` und `Floor` im Wechsel, von Ring zu Ring versetzt (genau die Hälfte Glatteis);
`FloorAlt` als Siegel-Einlage im Innenring. `fk_ice_coffin` auf `center` = `coffin` (20, 20). `boss` (20, 23),
Spawns (19, 36) / (21, 36), Tag `entry` (20, 38). Acht `fk_ice_pillar_cracked` mit Gefrorenen bei r 10 m
(22,5° + k × 45°; Tags `pillar1…8`). Vier `fk_brazier` bei r 16,5 m im Norden, Osten, Süden, Westen (Tags
`brazier1…4`; gegenüber: 1–3, 2–4; Abstand 33 m). Ab Albtraum ist `brazier1` zugefroren.
Gefahren: `hz_ice_floor`; `hz_frost_aura` über die ganze Arena; vier `hz_freeze_zone` (Kreise r 2,5 m) auf den
Diagonalen bei r 14,5 m und vier auf den Achsen bei r 9,5 m; `hz_collapsing_ice` (nur Zapfen).
- `halle_still`: Schalen brennen, `snow_still`, Kälteanstieg × 0,5, Gefrierfelder und Zapfen ruhen.
- `halle_wiegenlied`: Licht kippt ins Blaue, die Gefrorenen in den Säulen glimmen, Kälteanstieg × 1 (im Lied × `coldMul`).
- `halle_sturm`: Wetter `blizzard`, Kälteanstieg × 1,25, Zapfen aktiv, die Gefrierfelder des Außenrings laufen reihum
  (`phase` 0 / 1,75 / 3,5 / 5,25). Nach `halle_ring_outer_broken` entfallen Außenring, Schalen und dessen Felder;
  die vier Felder des Mittelrings übernehmen. Nach `halle_ring_middle_broken` bleibt die Scheibe r 7 m.
  **Säuleninseln:** Zellen unter Säulen und frei stehenden Gefrorenen (Radius 1 m) brechen nie – sie bleiben als
  Eisnadeln stehen (Erzählregel: den Gefrorenen geschieht nichts).
- `halle_nachklang`: nach dem Kampf; kein Wetter, keine Gefahren, Schnee steht in der Luft.

---

## Art-Anforderungen

Materialsprache: Eisweiß `#e8f2f8`, Gletscherblau `#9cc4dc`, Tiefeis `#4f7d9c`, dunkler Stahl `#2a3038` / `#3a424d`,
Reif `#d4e4ee`. **Ein** emissiver Akzent je Figur: Eisblau `#a8d8ff` – nie Seelencyan `#6fe3e1`. Warmes Licht
(`#ff9a4a`) gibt es ausschließlich an Feuerschalen, Rastfeuern und entzündeten Laternen.

### Modelle (prozedurale Low-Poly-ModelRecipes; Modell-id = Gegner-id)

| id | Modell | Archetyp | Brief |
|---|---|---|---|
| A-M1 | `fk_frostling` | insectoid | Kniehoch (0,5 m), aus 8–10 scharfkantigen Splittern gefügt, vier Splitterbeine, kein Kopf – nur ein Kernsplitter. Palette `#e8f2f8` / `#9cc4dc`. Emissiv: Kern. Silhouette: stachliger Stern, der krabbelt. Anims: Standard + `shoot` (bricht einen Splitter von sich ab und wirft ihn, nur Ewige Finsternis); `death` = Auseinanderfallen in Einzelsplitter. |
| A-M2 | `fk_reifklinge` | humanoid | Mannshoch, schmal, dunkler Stahlharnisch `#2a3038` mit Reifkanten `#d4e4ee`, offener Helm ohne Gesicht (Schwärze), bereiftes Langschwert. Emissiv: Reif auf der Klinge. Silhouette: lange weiße Klinge an dunklem Körper. Anims: `attack1`, `attack2` (Stich), `dash` (Ausfall, rutscht nach). |
| A-M3 | `fk_gletscherschild` | heavy | Schmaler Träger hinter einer mannshohen, unregelmäßigen Gletscherscholle (1,8 × 1,1 m, `#9cc4dc`, halbtransparent wirkend durch helle Kanten). Stahl `#3a424d`. Emissiv: Riss in der Scholle. Silhouette: von oben ein breiter heller Balken vor einem dunklen Punkt. Teil `shield` muss ausblendbar sein (Ereignis `fk_shield_melt`). Anims: `block` (Stoß), `attack_heavy` (Ramme), `special1` (Aufstampfen). |
| A-M4 | `fk_zapfenschuetze` | humanoid | Leichter Harnisch, schwere Armbrust quer vor dem Körper, Rückenköcher mit fünf Zapfen `#e8f2f8`. Emissiv: eingelegter Zapfen. Silhouette: T-Form der Armbrust. Anims: `shoot` (mit sichtbarem Spannen im Windup). |
| A-M5 | `fk_schneeweberin` | floater | Schwebend, kein sichtbarer Unterleib: Schleier `#d4e4ee` läuft in Schneefäden aus; lange Hände mit gespreizten Fingern, zwischen ihnen Fäden. Emissiv: Fäden. Silhouette: Tropfenform mit zwei weit ausgestellten Händen. Anims: `cast1`, `cast2` (Wand hochziehen), `cast_ground`. |
| A-M6 | `fk_klagefrau` | humanoid | Gebeugt, schwarzer Schleier `#14161c` bis zum Boden unter Reifschicht, Laterne ohne Licht am ausgestreckten Arm. Emissiv: keiner im Ruhezustand – nur während `summon` glimmt die Laterne eisblau (bewusste Ausnahme, weiterhin ein Akzent). Silhouette: schwarzes Dreieck mit Laterne. Anims: `summon` (Laterne heben), `roar` (Wehschrei, Schleier weht), `cast1`. |
| A-M7 | `fk_firnschleicher` | insectoid | Sechsbeinig, flach, 1,6 m lang, weißes Fell `#eef0ee` aus gestaffelten Keilen, kurzer Schädel. Emissiv: zwei Augen. Tarnung: Körper-Alpha 0,08, Augen voll sichtbar. Silhouette: flacher Keil mit sechs Beinen. Anims: `leap`, `attack1`; `spawn` = Aufrichten aus einer Schneewehe. |
| A-M8 | `fk_gletscherhauer` | quadruped | Mammutgroß (Schulter 2,6 m), Leib aus Eisblöcken `#9cc4dc` / `#4f7d9c`, genietete Stahlplatten `#2a3038` auf Stirn und Schultern, zwei gebogene Hauer `#e8f2f8` mit Rillen. Emissiv: Fugen zwischen den Eisblöcken. Silhouette: zwei Hauer weit vor dem Körper. Anims: `run` (Sturmlauf), `attack_heavy`, `special1` (Stampfer), `stunned` = Rutschen mit eingeknickten Vorderbeinen. |
| A-M9 | `fk_kaeltelicht` | floater | Schwebender Stahlkäfig (0,7 m, `#3a424d`, sechs Streben, Tragring oben) um einen facettierten Kristall. Emissiv: Kristall. Silhouette: Laterne ohne Träger – **eckig und eisblau, nie rund und golden** (Abgrenzung zur Laterne des Laternenkinds). Anims: `cast1`, `cast2`, `channel` (Kristall dreht sich schnell, zieht Flammenpartikel an). |
| A-M10 | `fk_mb_frostwyrm` | serpent | 14 m Schlangenleib aus zwölf Eisschollen-Segmenten `#9cc4dc` / `#e8f2f8`, flügellos, Kopf keilförmig mit Geweih aus sechs Zapfen, Unterseite Tiefeis `#4f7d9c`. Emissiv: Rachen. Silhouette: Geweih + Wellenlinie. Sonder-Anims: `special1` (Atem, Kopf schwenkt), `spin` (Schwanzschlag), `burrow` (Ab-/Auftauchen), `special2` (Abheben und Kreisen im Sturm – er „schwimmt“ durch den Schnee der Luft), `stunned` (geblendet, Kopf am Boden), `death` (legt sich quer vor das Tor, wie ein Hund vor eine Tür). |
| A-M11 | `fk_mb_eisgardist` | heavy | 2,9 m, breiter dunkler Stahlharnisch `#2a3038`, Visier unter einer glatten Eisschicht, Hellebarde mit Eisblatt (3,5 m), Turmschild mit dem Wappen von Hochfirn (Krone über Gipfel). Emissiv: Hellebardenblatt. Silhouette: lange Stangenwaffe + Rechteckschild. Sonder-Anims: `spawn` (Salut), `attack3` (dreiteilige Folge), `block` (Schildsturm), `roar` („Ruhe!“), `cast_ground` (Eisgefängnis), `summon`, `death` (zerbricht in Platten). |
| A-M12 | `boss_ylvara` | floater | 3,5-fache Mannshöhe, schmal; Krone aus sieben Eiszacken über einem Reifschleier (kein Gesicht sichtbar), Kleid aus überlappenden Eisschollen `#e8f2f8` / `#9cc4dc`, darunter Harnisch `#2a3038`; Hände leer, lang. Emissiv: Krone. Silhouette: hohe Nadel mit Zackenkranz. Sonder-Anims: `cast1`/`cast2` (sparsame Handbewegungen), `channel` (Blick: Kopf ruhig, Hände sinken; Lied: Hände wie um ein Kind), `cast_ground`, `spin` (Kronensplitter), `special1` (Splittersturm, fahrig), `special2` (Eissturm, Arme ausgebreitet vor dem Sarg), `special3` (Gletschersturz, eine Hand senkt sich), `special4` (Letzter Winter), `stunned` (benommen, Schleier hängt), `death` (sinkt vor dem Sarg zusammen, das Kleid wird Schnee). Phase III: Bewegungen verlieren die Symmetrie. |
| A-M13 | `fk_eisblock` | Block | Hilfskörper der Mechanik `fk_ice_prison`: gezackter Eisblock (r 1 m, 2,4 m hoch, `#c8dbe6`, halbdurchsichtig) um den Gefangenen; Risse wachsen mit dem Schaden. |

### Props (PropDef.id = visual)

| id | Prop | Brief |
|---|---|---|
| A-P1 | `fk_ice_pillar` | Sechskantsäule, 1,6 m Durchmesser, 5 m hoch, `#9cc4dc`, helle Kanten; schwaches Innenleuchten. |
| A-P2 | `fk_ice_pillar_cracked` | wie A-P1 mit Rissnetz `#e8f2f8`; je nach Regel E-S5 eine dunkle Menschensilhouette im Inneren. Zerstörung: grobe Brocken. |
| A-P3 | `fk_frozen_figure` | Mensch in Alltags- oder Gardekleidung unter 3 cm Eis, mitten in der Bewegung; 6 Posenvarianten (gehend, tragend, die Hand hebend, kniend). Entsättigt `#8fa6b4`, Reifkappen. Kein Emissiv. |
| A-P4 | `fk_snow_drift` | flacher Schneehügel 2–3 m, `#e8f2f8`, weiche Kante; leichtes Glitzern. |
| A-P5 | `fk_rock_frost` | dunkler Fels `#3a424d`, Luvseite weiß bereift, 1,5–2,5 m. |
| A-P6 | `fk_pine_frozen` | schmale Kiefer, 6 m, Äste als gestaffelte Eiskeile; schwingt nicht (erstarrt), nur bei Böen ein Knacken. |
| A-P7 | `fk_brazier` | Stahlschale auf Dreibein, 1,1 m. Brennend: Flamme und Punktlicht `#ff9a4a` (r 5 m, Flackern), warmer Bodenschein als lesbare Zuflucht. Aus: dunkle Kohlen, dünner Rauch. Zugefroren (Bossarena): Eiskappe. |
| A-P8 | `fk_steel_gate` | zweiflügliges Tor aus dunklem Stahl, 3,2 m breit, 4,5 m hoch, Eisnaht in der Fuge. |
| A-P9 | `fk_banner_hochfirn` | schmales Banner, Tiefblau `#24405a`, Wappen Krone über Gipfel in Weiß, steif gefroren (kein Schwingen). |
| A-P10 | `fk_icicle_cluster` | 5–7 Zapfen an einem Deckenanker (in 3,5 m Höhe gezeichnet) über einem 0,5-m-Stalagmit; fällt als Bündel. |
| A-P11 | `fk_bier_empty` | leere Totenbahre aus dunklem Holz und Stahl, 2,2 × 0,8 m, ein gefaltetes Tuch darauf. |
| A-P12 | `fk_lantern_procession` | Stablaterne, 1,8 m; aus: blindes Glas; entzündet: warmes `#ff9a4a`, r 3 m. |
| A-P13 | `fk_statue_king` | Ahnenstatue eines Bergfürsten, 4 m, Stein `#5a6470`, Reif auf Schultern und Krone. |
| A-P14 | `fk_sarcophagus` | Steinsarkophag 2,4 × 1,1 m, Deckel mit liegender Figur, Eisglasur. |
| A-P15 | `fk_ice_wall` | Wandsegment 1,8 m breit, 3 m hoch, milchiges Eis `#c8dbe6`; wächst in 0,3 s aus dem Boden, schmilzt in 0,5 s. |
| A-P16 | `fk_weapon_rack_frozen` | Waffenständer mit drei Hellebarden unter Eis. |
| A-P17 | `fk_wyrm_bones` | Rippenbogen und Wirbel eines Wyrms, 3 m, Knochen `#d8dcd4`, halb im Schnee. |
| A-P18 | `fk_frost_crystal` | Kristallgruppe 1,2 m, `#a8d8ff` emissiv, pulsiert langsam; zerspringt als Kältestoß. |
| A-P19 | `fk_sled_wreck` | zerbrochener Lastschlitten mit Kisten, 2,5 m, Holz `#4a3f38`, eingeschneit. |
| A-P20 | `fk_ice_bridge` | Steg-Dekor: durchscheinendes Eis mit Rissen über dem Abgrund; Risse leuchten kurz vor dem Bruch. |
| A-P21 | `fk_ice_coffin` | der Eissarg: klarer Block 2,6 × 1,2 × 1 m auf Stufensockel; darin eine kleine, liegende Gestalt, Gesicht des Laternenkinds (nur angedeutet). Sehr schwaches Innenlicht `#a8d8ff`. Nie Trefferfunken, nie Risse. |
| A-P22 | `fk_bedroll` | Schlafrolle aus grauem Filz, 1,8 × 0,7 m, zurückgeschlagen, Reif auf der Kante. |
| A-P23 | `fk_campfire_out` | erloschenes Lagerfeuer: Steinring 0,9 m, verkohlte Scheite, Schnee darauf, kein Licht. |

### Umgebungskit

- **A-U1 Boden/Wand/Abgrund je Thema.** Nordpass: verharschter Schnee `#dfe9ef`, Fels `#3a424d`, Klippe mit
  Nebelgrund. Gefrorener Zug: Pflasterweg unter dünnem Schnee (`FloorAlt` `#b9c6cf`). Gletscherspalten: Blankeis
  `#b4d4e4`, Spalten mit blauem Tiefenverlauf `#4f7d9c` → `#16242f`; `Cracked` mit feinem Rissnetz, `Bridge`
  durchscheinend. Hochfirn: Stahlplatten `#2f353d` mit Nieten, Wände Stahl unter Eispanzer, Läufer `#24405a`.
  Stille Halle: heller Gruftstein `#c9d2d8`, Siegel-Einlage in mattem Silber, Ringfugen als dünne dunkle Linien.
  `Ice` überall: spiegelnd, leicht bläulich, mit Schlittspuren – klar vom Schnee unterscheidbar.
- **A-U2 Lichtprofil.** Hellstes Gebiet, trotzdem kalt. Schlüssel (Finsternislicht) `#eef4ff`, Stärke 1,25; Rim
  `#a8d8ff`, 0,7; Umgebung `#5a6690`, 0,55; Schatten blauviolett `#3a3f6b`. Hochfirn: Schlüssel 0,7, Umgebung 0,35,
  Schalen tragen das Bild. Stille Halle: Schlüssel 0,85 von oben durch Eis, Rim 0,9.
- **A-U3 Nebel und Grading.** Nebel `#c8e6f0`, Dichte 0,018 (innen 0,008), ab 18 m dicht. Grading: leicht entsättigt,
  Schwarz ins Blaue gehoben, Lichter neutral; Bloom nur auf Emissivem und Flammen.
- **A-U4 Telegraphs auf hellem Boden:** rot-orange Füllung mit **dunkler Außenkante** (`#3a0d12`, 2 px), sonst gehen
  sie auf Schnee verloren.
- **A-U5 Wetterpartikel.** `snow_still`: Flocken hängen reglos und fallen nur im Umkreis von 6 m um Spieler.
  `blizzard`: waagerechte Schneestreifen in Windrichtung, Sicht ab 14 m milchig, Böen als dichte Front
  (`fk_blizzard_front`). `clear_cold`: keine Partikel, harte Schatten, Atemwolken an Figuren. `diamond_dust`:
  einzelne funkelnde Kristalle im Gegenlicht.
- **A-U6 Hintergrund.** Außen: Gipfelkette unter der Finsternisscheibe, die Feste als dunkle Kante. Innen: Stahlrippen
  unter Eis. Stille Halle: Kuppel aus Eis, darüber gebrochen die Korona.
- **A-U7 Bossarenen.** `arena_frostwyrm`: Tor von Hochfirn im Norden, Sturmwand ringsum in `grat_sturm`.
  `arena_eisgardist`: zwei Reihen Gefrorener in Nischen, die Tür zur Halle von innen zugefroren (Eisblumen wachsen
  durch die Fuge). `arena_ylvara`: Sarg im Zentrum mit eigenem schwachem Licht; `halle_wiegenlied` kippt ins Blaue,
  Flammen neigen sich von ihr weg; `halle_sturm` mit leuchtenden Bruchlinien, danach echte Kanten und Tiefe;
  `halle_nachklang`: alles steht, auch der Schnee.
- **A-U8 Kältewert-Feedback:** Reif am Bildrand ab `chillAt`, an der Spielfigur Reifkappen; an Schalen taut er sichtbar.

### VFX-ids über die Grammatik hinaus

| id | VFX | Beschreibung |
|---|---|---|
| A-V1 | `fk_wyrm_breath` | breiter Atemkegel bzw. Bahn aus Eisnebel und Kristallnadeln, hinterlässt Glasur |
| A-V2 | `fk_blizzard_front` | Sturmfront: dichte Schneewand in Windrichtung (Böe, Abheben des Wyrms, Eissturm) |
| A-V3 | `fk_ice_prison` | Eisblock wächst in 0,3 s um eine Figur; Risse wachsen mit dem Schaden am Block |
| A-V4 | `fk_thaw` | Eis läuft als Wasser ab und gefriert am Boden neu; Figur tritt heraus |
| A-V5 | `fk_brazier_douse` | Flamme wird zur Seite gezogen und erlischt, Reif kriecht über die Schale |
| A-V6 | `fk_song_wave` | langsame, konzentrische Druckwellen aus Reif um die Königin, im Takt des Lieds |
| A-V7 | `fk_ring_collapse` | Bruchlinien leuchten, Ring sackt in Schollen ab, Eisstaub steigt auf |
| A-V8 | `fk_shield_melt` | Gletscherscholle zerläuft und fällt; blendet das Modellteil `shield` aus |
| A-V9 | `fk_brazier_ignite` | Flamme schlägt hoch, warmer Lichtring breitet sich auf 5 m aus (Schale entzündet, Seelenecho in Cyan) |

Grammatik-ids in Verwendung (kein Sonderbedarf): `slash_frost`, `slash_physical`, `slash_physical_big`, `cast_frost`,
`cast_shadow`, `hit_frost`, `nova_frost`, `nova_frost_big`, `shatter_frost`, `shatter_frost_big`, `pillar_frost`,
`ground_crack_frost`, `beam_frost`, `shield_frost`, `aura_frost`, `aura_shadow`, `rune_frost`, `heal_fire`;
Geschosse `shard_frost`, `shard_frost_small`, `spear_frost`, `orb_frost`, `lob_frost`, `lob_frost_big`; Zonen
`pool_frost`, `storm_frost`, `field_frost`, `rune_frost`. Gefahren-Visuals: `fk_ice_floor`, `fk_frost_aura`
(nur HUD/Bildrand), `fk_freeze_zone` (Bodenrune, die vor dem Auslösen weiß zuläuft), `fk_collapsing_ice`,
`fk_blizzard_gust`.

---

## Begegnungsdesign

### Schwierigkeitskurve

| Etappe | Stufe | Themen | Roster | Lernziel |
|---|---|---|---|---|
| `fk_exp1` Der Nordpass (8 Ebenen) | 26 | Nordpass, Gefrorener Zug, Spalten | Frostling, Reifklinge, Gletscherschild, Zapfenschütze | Glatteis lesen, Kälte gemeinsam niedrig halten, Schalen als Zuflucht; Finale lehrt „zwei Schalen zugleich“ |
| `fk_exp2` Hochfirn (10 Ebenen) | 30 | Hochfirn, Spalten | + Schneeweberin, Klagefrau, Firnschleicher, Gletscherhauer, Kältelicht | Prioritäten (Kältelicht, Klagefrau), getrennt werden und wieder zusammenfinden; Finale lehrt das Eisgefängnis |
| `fk_exp3` Das Siegel der Stille (11 Ebenen) | 34 | Stille Halle, Hochfirn | alle, dichter gemischt | alles zugleich; der Boss prüft beide Koop-Mechaniken und die Deckung hinter Säulen |

Etappe 1 bleibt übersichtlich: höchstens zwei Gefahrenarten je Raum, Kälte als leiser Druck. Etappe 2 dreht an der
Abhängigkeit vom Partner (Eiswand, Sprung auf den Kälteren, gelöschte Schalen). Etappe 3 mischt Gefrierfelder mit
Glatteis und verknappt die Wärme (die Hälfte der Schalen ist aus).

### Kombinationen mit Koop-Aufgabe

- **Gletscherschild + Zapfenschützen:** Der Schild deckt die Schützen. Einer bindet die Front, einer geht in den
  Rücken – oder ein Feuerbuild schmilzt den Schild in drei Treffern.
- **Schneeweberin + Firnschleicher:** Die Eiswand trennt das Paar, der Kältewert des Abgeschnittenen steigt doppelt so
  schnell, und genau den springt der Schleicher an. Antwort: Wand brechen (Feuer oder drei Treffer) statt umlaufen.
- **Klagefrau im Gefrorenen Zug:** Jede Figur ist ein möglicher Gegner. Entweder sie zuerst – oder sie von den
  Gestalten wegziehen, dann ist ihre Klage leer.
- **Kältelicht + Schalen:** Es löscht die Zuflucht und schirmt die anderen. Ein Spieler jagt es, der andere hält die
  Gruppe von der Schale fern; Unterbrechung rettet die Flamme.
- **Gletscherhauer auf dünnem Eis:** Der Sturmlauf bricht Stege und gerissene Platten. Wer ihn über die Spalte lockt,
  lässt ihn stürzen (35 % seiner LP) – verliert aber vielleicht den eigenen Rückweg bis auf die Felsrippe.
- **Reifklingen auf Glatteis:** Sie rutschen nach dem Ausfall weiter. Seitlich ausweichen, im Rücken zuschlagen; neben
  einer Spalte doppelt lohnend.
- **Gefrierfelder + Hohle:** Die Felder frieren auch Reifklingen und Schützen ein. Ziehen statt jagen.
- **Frostlinge + Kälte:** Der Schwarm zwingt zum Laufen, das Laufen trennt, das Trennen kühlt. Zusammen im Schein der
  Schale kämpfen und die Todessplitter aussitzen.

### Der Frostwyrm – Ablauf (Ziel laut `docs/BALANCE.md`: 60–90 s)

- **0:00–0:10** Er hebt den Schnee vor dem Tor. Biss und Frostatem; der Atem glasiert Bahnen, die man fortan meidet.
- **0:10–0:35 „Am Grat“.** Rhythmus: Atem (seitlich raus) – Schwanzschlag bestraft den, der hinter ihm steht –
  Abtauchen: der Kreis folgt, Dash kurz vor dem Schluss. Böen schieben gelegentlich; Kiefern geben Windschatten.
  Die Arena wird rutschiger, je länger es dauert.
- **0:35 Phasenwechsel.** Er steigt in den Sturm, die Schalen erlöschen, der Blizzard beginnt.
- **0:35–1:25 „Sturm“.** Atembahnen quer über das Plateau: zwischen den Bahnen stehen. Gleichzeitig laufen beide zu
  ihren Schalen (30 m auseinander) – getrennt frieren sie schneller, also zügig. Beide entzünden innerhalb von 3 s:
  Der Wyrm stürzt geblendet in die Mitte, 8 s freier Schaden. Zwei bis drei Zyklen. Wer trödelt, bekommt ihn nach
  26 s trotzdem – aber wach und nur 5 s.
- **Gefühl:** kein Hass. Ein altes Tier, das eine Tür bewacht. Der Tod ist leise.

### Hauptmann Tjark – Ablauf (Ziel laut `docs/BALANCE.md`: 60–90 s)

- **0:00** Er salutiert. Dann die Hellebarde.
- **0:00–0:50 „Wache“.** Ein Duell mit Takt: Stoß – dreiteilige Folge (Kegel, weiter Kegel, langer Stich; nach dem
  Stich steht er offen) – Schildsturm (hinter eine Säule stellen: er prallt auf und ist 2 s betäubt; die gerissenen
  Säulen brechen dabei). Der Schild deckt die Front, solange er nicht zuschlägt: Einer zieht den Blick, der andere
  steht im Rücken (× 1,5). „Ruhe!“ ist ein Ring – hindurch oder 2 s ohne Fähigkeiten.
- **0:50 Phasenwechsel (40 %).** „Die Königin wünscht Ruhe.“ Zwei Gefrorene treten aus den Nischen.
- **0:50–1:25 „Eisgefängnis“.** Der Kreis folgt einem Spieler: spät dashen. Wer gefangen ist, hat 6 s – der Partner
  lässt alles fallen und zerschlägt den Block (Feuer doppelt). Dazwischen die Wachen und eine Frostwelle, die durch
  die Galerie wandert. Solo: dreimal Ausweichen, 20 % LP.
- **Gefühl:** Disziplin statt Wut. Jede Bewegung ist ein Befehl von vor siebenhundert Jahren.

### Ylvara – Ablauf (Ziel laut `docs/BALANCE.md`: 2,5–4 min)

- **0:00–1:10 Phase I „Die Königin“.** Lange Pausen, genaue Treffer. Eislanze (Linie, 0,9 s) – hinter Säulen bricht
  sie, aber jede Säule hält nur drei Lanzen. Splitterfächer aus der Nähe, Zapfenregen legt Glatteis, zwei gegenläufige
  Frostringe verlangen zwei Dashes. Die Eiswand teilt die Arena für 8 s: zusammen brechen oder getrennt überstehen.
  Der Gefrierblick ist das Herz der Phase: Der Verfolgte bricht die Sichtlinie hinter einer Säule, der andere hat
  5 s freien Schaden. Ab Veteran kommt der Blick direkt nach der Wand.
- **1:10–2:35 Phase II „Wiegenlied“ (60 %).** Sie summt; die Kälte steigt in der ganzen Halle. Nach 6 s das erste
  Lied: alle Schalen aus, Kälte × 3. Das Paar teilt sich auf zwei gegenüberliegende Schalen (33 m), entzündet
  innerhalb von 3 s – sie ist 6 s benommen, die Wärme kehrt zurück. Zwischen den Liedern: Erstarrte Garde aus den
  Säulen, „Stille“ als Zwickmühle (stumm, aber ohne Kälteanstieg), Eisgefängnis. Die Schalen sind jetzt Sammelpunkt
  und Ziel zugleich. Ab Albtraum bleibt nur ein gültiges Schalenpaar.
- **2:35–3:45 Phase III „Die Mutter“ (25 %).** Sie stellt sich vor den Sarg. Nach 6 s bricht der äußere Ring – mit
  ihm die Schalen. Eissturm schiebt vom Sarg weg zur Kante; Säulen und Eiswände geben Windschatten. Ihr Zielen
  zerfällt: Splittersturm statt Fächer, kürzere Pausen. Bei 12 % (oder nach 45 s) bricht der mittlere Ring; es
  bleibt eine Scheibe von 7 m, der Sarg, sie und ihr beide. Kein Spielerangriff trifft den Sarg, nie.
- **Gefühl:** leise. Sie verteidigt, sie jagt nicht. Der Kampf wird enger und kälter, bis nichts mehr da ist außer
  dem, was sie festhält. Danach `halle_nachklang`: der Schnee bleibt in der Luft stehen.

---

## Offene Punkte

1. **Stufenbereich:** Die Aufgabe nennt Gegnerstufen 26–34, `REGION_BRIEFS.md` §0 nennt 24–32. Umgesetzt: 26 / 30 / 34.
2. **`fk_ice_coffin`** ist ein 21. Prop über die Liste des Briefs hinaus (eigener Sarg der Bossarena).
3. **Interaktionen `fk_brazier`, `fk_lantern_procession`** sind zusätzlich als `InteractableDef` registriert (Art `lever`).
4. **Feuer gegen Eis-Props:** (über `PropEnt.onDamage` gelöst, siehe `props.ts`; der Vorschlag bleibt als Alternative) „Feuer doppelt wirksam“ (`fk_ice_wall`) lässt sich an `PropDef` nicht ausdrücken;
   Vorschlag: additives Feld `destructible.weak?: Partial<Record<DamageType, number>>`. Bis dahin gilt es nur für
   Wände aus `fk_ice_wall`-Angriffen und für den Block des Eisgefängnisses.
5. **Modellteil ausblenden** (`fk_shield_melt`) braucht ein Signal Sim → Renderer, das auch nach einem Resync stimmt.
6. **Zwischensequenzen in Phasenwechseln:** Die Story-Bibel kennt nur `cs_boss_ylvara_intro` / `_death`; die
   Phasen nutzen deshalb nur Ansagen.
7. **Gebietsmaterialien** (`mat_fk_ewigeis`, `mat_fk_wyrmschuppe`) – erledigt: `src/sim/expedition/loot.ts` lässt sie über
   `RegionDef.materials` fallen (Wyrmschuppe zu 30 %), nicht nach einzelnen Gegnern getrennt.
8. **Koop-Segen im Einzelspiel** – erledigt: `boon_fk_zweisam` trägt `needsPartner` und wird allein nicht angeboten. Das Tag
   `coop` allein genügt nicht, weil viele solche Segen auch solo wirken.
9. **Modelle fehlen** für `fk_eisblock`, `fk_bedroll`, `fk_campfire_out` (Art-Tabelle A-M13, A-P…).
10. **Darstellung:** Der Renderer nimmt `env`-Ereignisse entgegen, für Frostkrone fehlen aber noch Lichtprofile
    (`halle_…`, `grat_…`) und die Reaktion auf `weather_…`; gelöschte Schalen behalten ihr festes Raumlicht.
11. **Koop-Vorhersage:** Eiswände und Block entstehen erst im Kampf; der Client sagt Zusammenstöße mit ihnen nicht
    voraus und wird vom Host korrigiert.
