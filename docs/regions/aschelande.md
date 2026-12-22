# Aschelande (`aschelande`, `al`) – Siegel der Glut

Gebietsdokument zu den Daten unter `src/data/content/enemies/aschelande/**` und `src/data/content/world/aschelande/**`.
Vorgaben: `docs/REGION_BRIEFS.md` §2, `docs/STORY_BIBLE.md` §3.2 / §5 Kapitel II. Selbsttest:
`tests/unit/data/regions/aschelande.test.ts`.

Kapitel II · Reihenfolge 2 · Gegnerstufen 10 / 14 / 18 (Etappe 1 / 2 / 3) · Leitfarbe `#3a2a24` · Emissiv `#ff6a3c`.

| Inhalt | Anzahl | Datei |
|---|---|---|
| reguläre Gegner | 9 | `enemies/aschelande/roster_stage1.ts`, `roster_stage2.ts` |
| Siegelwächter (je 2 Phasen) | 2 | `enemies/aschelande/wardens.ts` |
| Hauptboss (3 Phasen) | 1 | `enemies/aschelande/malgrath.ts` |
| Geschosse / Zonen der Gegner | 6 / 7 | `enemies/aschelande/shared.ts` |
| Gebiet + 3 Expeditionen | 1 | `world/aschelande/region.ts` |
| Gefahren | 5 | `world/aschelande/hazards.ts` |
| Props | 21 | `world/aschelande/props.ts` |
| Zonen für Props / Segen | 4 | `world/aschelande/effects.ts` |
| Segen / Expeditions-Modifikatoren | 8 / 2 | `world/aschelande/boons.ts` |

---

## Umsetzungsstand

Alles unter `src/sim/regions/aschelande/` (Kurzform: `datei.ts`), Tests unter `tests/unit/sim/regions/aschelande/`.
**erledigt** = umgesetzt wie unten beschrieben; **abweichend** = umgesetzt, aber anders (Begründung in der Zeile).
Wo diese Tabelle und die Spezifikation weiter unten sich widersprechen, gilt die Tabelle.

### (a) Muster und Effekt-Skript

| id | Stand | Datei | Anmerkung |
|---|---|---|---|
| `al_asche_wecken` | erledigt | `patterns.ts` | |
| `al_sprengfass` | erledigt | `patterns.ts` | `stun` hält die Lunte an, danach bleiben mindestens 0,6 s |
| `al_fass_explosion` | erledigt | `patterns.ts` | |
| `al_salve` | erledigt | `malgrath_patterns.ts` | |
| `al_brandmal` | abweichend | `malgrath_patterns.ts` | Spur 1,6 m Abstand, 1,1 s bis scharf (Fairness) |
| `al_scheiterhaufen` | abweichend | `malgrath_pyre.ts` | sichere Stellen als Kreise im Stil `soul` statt als Kegel gezeichnet |
| `al_becken_loeschen` | erledigt | `malgrath_pyre.ts` | |
| `al_appell_scheiterhaufen` | erledigt | `malgrath_patterns.ts` | nur NG+ |
| `al_mod_glutregen`, `al_mod_nachruecken` | erledigt | `modifiers.ts` | |

Zusätzlich eigene Fassungen, wo das Bibliotheksmuster die Parameter nicht kannte (nichts Gemeinsames geändert):
`al_feuersaeule` (statt `ground_aoe`), `al_streuwurf` (statt `spread`), `al_letzte_oelung` (statt `beam`) in
`patterns.ts`; `al_marschallsturm` (statt `charge` + `endRing`), `al_kettenzug` (statt `pull`), `al_appell` (statt
`summon`) in `malgrath_patterns.ts`; `al_zehntausend` (statt `wave`) in `malgrath_pyre.ts`.

### (b) Bibliotheksmuster

**erledigt.** Benutzt werden `breath`, `charge`, `enrage`, `leap`, `melee_arc`, `mine`, `mortar`, `pull`, `ring`,
`shield_allies`, `shot`, `slam`, `spiral`, `sweep`, `teleport_strike`, `thrust`, `trail`, `wave`. Folgeangriffe laufen über
`EnemyAttackDef.chain` statt über Indizes (Konvention 8 entfällt). `enrage` öffnet die Nebenrinnen nicht selbst, das tut
`al_kasernenhof`.

### (c) Bossmechaniken

| id | Stand | Datei | Anmerkung |
|---|---|---|---|
| `arena_hazard_cycle` (Bestie) | abweichend | `wardens.ts` | eigene Mechanik `al_geysir_zyklus`: die gemeinsame taktet keine Geysir-Instanzen |
| `al_geysir_panzerbruch` | erledigt | `wardens.ts` | |
| `split_soak` | erledigt | gemeinsame Mechanik + `wardens.ts` | Solo-Ersatz an den Haufen ist die Begleitmechanik `al_mal_anker`; allein ohne Haufen kostet das Mal die Hälfte (`soloMul` 0,5) |
| `al_loeschketten` | erledigt | `malgrath.ts` | zu zweit und solo (Seelenecho) getestet |
| `al_glutbecken` | abweichend | `malgrath.ts`, `yard.ts` | sicher ab r 10,4 statt 11,5 (kleinerer Hof) |
| `rune_channel` | abweichend | `malgrath.ts` | entfällt als eigene Mechanik; das Becken ist ein Interaktionsobjekt (`al_glutbecken`), das man hält |
| `al_schrumpfender_hof` | abweichend | `malgrath.ts` | Ringe aus Lavafeldern, 1 m breit, von r 18 bis r 13 |
| `arena_hazard_cycle` (Malgrath III) | erledigt | gemeinsame Mechanik | |
| Arenazustände | erledigt | `malgrath.ts` (`al_kasernenhof`), `wardens.ts` (`al_halde_aufbruch`, `al_kapelle_ueberlauf`) | nach Malgraths Tod erkaltet der Hof |

### (d) Gefahren

| Gefahr | Stand | Datei | Anmerkung |
|---|---|---|---|
| `hz_lava` | abweichend | `hazards.ts` (`al_lava`) | eigenes Skript statt `periodic_zone`: Betreten + Takt, `fireproof`, brechende Kruste (`Cracked`) |
| `hz_geyser` | abweichend | `hazards.ts` (`al_geysir`) | eigenes Skript statt `eruption`, damit die Bestie ihn takten kann |
| `hz_collapsing_bridge` | abweichend | `hazards.ts` (`al_brechende_bruecke`) | eigenes Skript statt `collapse`: Segmente, Rücksetzen, `heavy` |
| `hz_fire_field` | abweichend | `hazards.ts` (`al_fire_spread`) | wächst in Flecken statt Feld für Feld |
| `hz_ember_rain` | erledigt | gemeinsames `random_strike` | |

### (e) KI

| Gegner | Stand | Anmerkung (alles in `enemies.ts`) |
|---|---|---|
| `al_aschling`, `al_schlackenschild`, `al_zundertraeger`, `al_aschenseherin`, `al_glutrufer`, `al_mb_schlackenbestie` | erledigt | |
| `al_glutsoldat` | abweichend | ab drei Soldaten Linie im Marsch, unter 3,2 m löst sie sich auf; kein eigener Versatz der Angriffe, dafür gelten die Angriffsregeln der gemeinsamen KI |
| `al_funkenschleuderer` | erledigt | steht in `al_scheiterfeste` bevorzugt in den Schützennischen (`generator.ts`, Spawn-Regel) |
| `al_russklinge` | erledigt | unsichtbar über das gemeinsame `stealth`; das automatische Zielen erfasst Getarnte erst ab 4 m |
| `al_magmakoloss` | erledigt | höchstens einer je Raum, zwei in Herausforderungen der Etappe 3 (`EnemyDef.spawnLimit`) |
| `al_mb_aschepriester` | abweichend | hält 4,5–7,5 m Abstand über `style: 1` statt `keepRange` |
| `boss_malgrath` | erledigt | `comboGap` wirkt; im Schritt geht er über `speed` und sein Modell (`run` zeigt den Clip `walk`) |

### (f) Raumgenerator und Arenen

**erledigt**, abweichend in den unten genannten Maßen. `generator.ts` (Themen, Gefahren, Spawn-Regeln), `plans.ts`
(Grundrisse), `features.ts` (Kampfräume), `calm.ts` (ruhige Räume, Story-Inszenierungen), `kit.ts` (Brücken, Reihen,
Kruste), `arenas.ts`. Eigene räumliche Grammatik je Thema:

| Thema | Grundrisse |
|---|---|
| `al_aschefeld` | Gassen aus Schwertreihen · Krater mit Schluchten im Stern · zwei gebrochene Grate mit S-Weg |
| `al_lavastrom` | Gabelung mit drei Ufern · Zwillingsflüsse mit Mittelbank · Mäander mit Halbinseln · Insel (Herausforderung) |
| `al_glutwerke` | Werkstraße mit Ofenbuchten und Dienstgang · Ofenhof (vier Hallen um einen Block) · versetzte Stufenhallen |
| `al_kettenschmiede` | drei ineinandergreifende Ringe um Gussgruben (der Raum ist eine Kette) · Gießhalle mit Seitenschiffen |
| `al_scheiterfeste` | Sternfeste mit Eckbastionen · Zwinger um den inneren Hof · Appellplatz mit Kasernen |

Abweichende Maße: Die Engine begrenzt Räume auf 52×40. `arena_malgrath` ist deshalb ein Kreis r 18 statt 20 auf 46×40;
Becken r 9,5, Winden r 11,7 (rund 23 m auseinander), Hauptrinnen ab r 4,6 mit Platten bei r 7,2–8,8 und 13–14,6,
Nebenrinnen r 11,2–16,6. In der Kapelle des Aschepriesters liegen Apsis, Strebepfeiler und Zählsteine außerhalb des
Rechtecks aus dem Entwurf, damit sie nicht als Rechteck wirkt. Fest erreichbar bleibt jeder Raumteil ohne Brücke.

### (g) Tests und Messwerte

| Datei | Prüft |
|---|---|
| `patterns.test.ts` | jeder Schadensangriff wird ≥ 0,3 s vorher angekündigt und trifft nur in der Ankündigung (42 Angriffe) |
| `mechanics.test.ts` | Mechaniken zu zweit und solo, Arenazustände, NG+-Appell, Wutanfall |
| `roster.test.ts` | KI-Besonderheiten und Gefahren |
| `rooms.test.ts` | 60 Seeds × 5 Themen × 12 Raumtypen, alle Varianten und Inszenierungen, Arenen |
| `modifiers.test.ts` | beide Expeditions-Modifikatoren |
| `bosses.test.ts`, `malgrath.test.ts` | Wächter- und Bosskämpfe durch Bots |
| `expeditions.test.ts` | alle drei Expeditionen bis zum Ende, solo und zu zweit. Die Bots sind hier verstärkt (`tk_bot_boost`): Das prüft Sackgassen, nicht die Schwierigkeit |

Bosskämpfe, Bots auf Gebietsstufe (10 / 14 / 18), echte Regeln (allein ein „Letzter Funke“), Ausrüstung nach
`docs/BALANCE.md`, **ohne** Talente, Resistenzen und Segen, Seeds 101–106:

| Boss | Vernichter solo | Arkanistin solo | zu zweit | erlittener Schaden (× max. LP) |
|---|---|---|---|---|
| Schlackenbestie | 6/6 · 100–115 s | 6/6 · 58–63 s | 6/6 · 53–61 s | 0,1–1,9 |
| Aschepriester | 6/6 · 77–111 s | 6/6 · 72–81 s | 6/6 · 56–71 s | 0,2–2,2 |
| Malgrath | 6/6 · 263–285 s | 5/6 · 196–210 s | 5/6 · 176–194 s | 0,7–4,0 |

Die zwei Niederlagen gegen Malgrath endeten bei 9 % und 22 % seiner LP. In einer früheren Messung mit denselben Seeds,
vor einer Änderung am Marsch der Soldaten, waren es allein 4/6 (Arkanistin) und zu zweit 6/6; die Quote schwankt also.
Kein Treffer kam ohne Ankündigung. Größter Einzeltreffer: 23 % der LP, außer ein Geteiltes Mal, das zu zweit niemand
teilt (50 %). Der Vernichter liegt solo mit bis zu 115 s (Wächter) und 285 s (Malgrath) über den Fenstern aus
`docs/BALANCE.md` (60–90 s, 2,5–4 min).

Werte dafür angepasst: Malgrath LP 8000, Schaden 20, Rüstung 40; Zonenschaden und Brandchance der Feuerzonen gesenkt.

---

## Engine-Anforderungen

### Gemeinsame Konventionen (gelten für alle Listen unten)

1. **Einheiten:** Winkel in Grad, Strecken in Metern, Zeiten in Sekunden. `arc` ist immer der volle Öffnungswinkel.
2. **Schaden eines Angriffs** = `EnemyDef.damage` (skaliert) × `EnemyAttackDef.dmg` × Phasen-`dmgMul`.
   Bei mehrteiligen Angriffen (`hits`, `tick`) gilt `dmg` je Treffer bzw. je Tick.
3. **Zonen-Parameter an Angriffen:** Ist `EnemyAttackDef.zone` gesetzt, hinterlässt das Muster diese Zone.
   `zoneDmg` = Tick-Schaden als Multiplikator des Schadenswerts des Angreifers (nicht von `dmg`),
   `zoneDuration` / `zoneRadius` überschreiben die Werte der `ZoneDef`. Besitzer der Zone ist der Angreifer.
4. **Phasen-Varianten:** Ein Parameter `<name>_p<n>` ersetzt `<name>` ab Bossphase n (1-basiert), z. B. `lanes_p3`.
5. **Koop-Varianten:** `countCoop` ersetzt `count`, wenn zwei lebende Spieler in der Sitzung sind.
6. **Mechanik-Parameterträger:** `BossPhaseDef.mechanics` kennt nur ids. Die Zahlen einer Mechanik stehen deshalb
   in genau einem Angriff desselben Bosses mit `pattern === <Mechanik-id>`, `weight: 0`, id
   `<bossId>_m_<mechanikId>`. Träger stehen **nie** in `phases[].attacks` und werden nie von der Angriffs-KI gewählt.
   `windup`, `dmg`, `status`, `telegraph`, `vfx`, `audio`, `name` des Trägers gehören der Mechanik
   (z. B. Dauer und Schaden des Geteilten Mals).
7. **Zeitgesteuerte Angriffe:** `params.priority: 1` = der Angriff wird gewählt, sobald seine Abklingzeit bereit ist
   (vor allen gewichteten Angriffen). `params.firstDelay` = früheste Nutzung nach Phasenbeginn.
   `weight: 0` ohne `priority` = wird nie zufällig gewählt (nur `enrage` über `BossDef.enrageAfter`).
8. **Folgeangriffe** (überholt, jetzt `EnemyAttackDef.chain`): `params.chainAttack` / `chainAttack2` sind **Indizes in `EnemyDef.attacks`** (Parameter sind
   numerisch). Der Folgeangriff startet `chainDelay` s nach dem auslösenden, ignoriert seine Abklingzeit und
   Reichweite; `chainOnHitOnly: 1` = nur wenn der auslösende Angriff getroffen hat; `chain2MinDifficulty` = ab
   dieser Schwierigkeit folgt zusätzlich `chainAttack2` nach dem ersten Folgeangriff.
9. **Schwierigkeits-Ordnung** für `minDifficulty`: Wanderer 0 · Veteran 1 · Albtraum 2 · Verdammnis 3
   (Ewige Finsternis: `ngPlus: true`).
10. **Tags an Gegnern, die die Engine auswerten muss:** `fireproof` (ignoriert `hz_lava` / `hz_fire_field` und
    Feuerzonen fremder Gegner), `wet_brittle` (siehe KI Aschling), `volatile` (Zunderträger), `stealth`
    (Rußklinge), `hollow` (rein erzählerisch; Hohle sind immun gegen `fear`).
11. **Resistenzen:** `EnemyDef.resist` enthält nur den Eigenanteil. `RegionDef.enemyMods` (`res_fire +0.40`,
    `res_frost −0.25`) kommt additiv dazu; die Summe wird von der Engine bei 0,75 gekappt.
12. **Fairness-Regel:** Jede Ankündigung eines Schadensangriffs ist mindestens `windup` lang sichtbar und füllt
    sich bis zum Einschlag. Folgetreffer (`hits`, Salven, Mörser) bekommen je eine eigene Ankündigung von
    mindestens 0,45 s.

### (a) Eigene Angriffsmuster (`al_*`)

#### `al_asche_wecken` – Aschlinge aus Schlackehaufen wecken
Benutzt von `al_glutrufer_ruf` und `al_mb_aschepriester_aschlinge`. Parameter: `count`, `perSource`,
`searchRadius`, `cap`, `spawnDelay`, `needsSource`; `summon` = Gegner-id.

- **Quellen:** lebende zerstörbare Props `al_slag_heap` im Umkreis `searchRadius` um den Wirker (in der Arena des
  Aschepriesters sind das die Haufen an den Tags `heap1..4`).
- **Verfügbarkeit:** Mit `needsSource: 1` ist der Angriff nicht wählbar, solange keine Quelle in Reichweite ist oder
  bereits `cap` lebende, von diesem Wirker geweckte Gegner existieren.
- **begin:** Wählt die nächstgelegenen `ceil(count / perSource)` Quellen. Jede gewählte Quelle bekommt eine
  nicht schädigende Kreis-Markierung (r 1,2 m, Stil `danger`, Dauer `windup + spawnDelay`) und glimmt auf.
- **fire (nach `windup`):** Nach weiteren `spawnDelay` s erscheinen je Quelle `perSource` Gegner (`summon`,
  Spawn-Art `burrow`), insgesamt höchstens `count` und nie mehr als `cap` lebende. Wird eine Quelle vorher
  zerstört, entfallen ihre Gegner. Quellen werden nicht verbraucht.
- Geweckte Gegner haben die Stufe der Expedition, tragen intern das Kennzeichen „beschworen“ (kein Loot, keine XP)
  und greifen den nächsten Spieler an.

#### `al_sprengfass` – Lunte und Sprengung des Zunderträgers
Benutzt von `al_zundertraeger_sprengung`. Parameter: `radius`, `knockback`, `moveFactor`, `friendlyFire`,
`friendlyMul`, `selfDestruct`, `zoneDuration`, `zoneRadius`, `zoneDmg`.

- **begin:** sobald das Ziel in `range` ist. Kreis-Ankündigung (r = `radius`) folgt dem Träger für `windup` (1,5 s).
  Während der Lunte läuft er mit `moveFactor` × Tempo weiter auf das Ziel zu.
- **fire:** Explosion am eigenen Standort. Spieler im Radius: `dmg` + `status` + `knockback`. Andere Gegner im Radius
  (`friendlyFire: 1`): `dmg × friendlyMul` (Bosse 1/10). Hinterlässt `zone` (`zoneRadius`, `zoneDuration`,
  `zoneDmg`). `selfDestruct: 1`: der Träger stirbt ohne Loot/XP und **ohne** `onDeath` auszulösen.
- **Abbruch:** Erhält er während der Lunte `freeze`, erlischt sie: Angriff abgebrochen, Ankündigung entfernt, Zustand
  „gelöscht“ (siehe KI). `stun` pausiert die Lunte nur.
- **Tod mit brennender Lunte** (vor oder während des Angriffs, nicht „gelöscht“, nicht eingefroren): `onDeath`-Skript
  `al_fass_explosion`.

#### Effekt-Skript `al_fass_explosion` (in `EnemyDef.onDeath`, `{ op: 'script' }`)
Argumente: `radius`, `coeff` (× Schadenswert des Trägers), `friendlyMul`, `zone`, `zoneDuration`, `zoneDmg`,
`delay`, `unlessStatus`. Das Fass fällt am Todesort; Kreis-Ankündigung (r = `radius`) für `delay` (0,6 s), dann
Explosion wie oben (Spieler `coeff`, Gegner `coeff × friendlyMul`, Zone). Entfällt, wenn der Träger mit dem Status
`unlessStatus` starb oder „gelöscht“ war.

#### `al_salve` – „Feuer!“ (Mauerschützen)
Benutzt von `boss_malgrath_befehl_feuer`. Parameter: `lanes` (`lanes_p3`), `laneWidth`, `gapWidth`, `length`,
`volleys`, `volleyInterval`, `shift`, `moveFactor`; `proj` nur als Visual.

- **begin:** Malgrath hebt den Zählstab (bewegt sich mit `moveFactor`). Schussachse = von der Mauer, die am weitesten
  vom Schwerpunkt der Spieler entfernt ist (Tags `wall_n|e|s|w`), quer durch die Arena. Senkrecht zur Achse werden
  `lanes` Bahnen (Breite `laneWidth`) mit sicheren Lücken (`gapWidth`) gelegt, zentriert auf den Schwerpunkt der
  Spieler mit zufälligem Versatz in `[0, laneWidth + gapWidth)`. Je Bahn eine `rect`-Ankündigung
  (Länge `length`, Breite `laneWidth`) für `windup`.
- **fire:** Salve 1: jede Bahn trifft einmal alle Spieler darin (`dmg`, `status`); Pfeile (`proj`) nur Darstellung.
- **Folgesalven:** noch `volleys − 1` Salven im Abstand `volleyInterval`; das Bahnmuster wandert jedes Mal um
  `shift` m senkrecht zur Achse in dieselbe (beim ersten Mal zufällige) Richtung. Jede Salve hat ihre eigene
  Ankündigung über `volleyInterval`.
- Die Salven laufen unabhängig vom Boss weiter; er darf nach `recover` wieder angreifen.

#### `al_brandmal` – Markierung mit Feuerspur
Benutzt von `boss_malgrath_brandmal`. Parameter: `marks`, `marksHard`, `marksHardMinDifficulty`, `burstRadius`,
`duration`, `dropInterval`, `spacing`, `armTime`, `zoneRadius`, `zoneDuration`, `zoneDmg`.

- **begin:** Ziel(e): `marks` zufällige Spieler; ab Schwierigkeit `marksHardMinDifficulty` und bei zwei lebenden
  Spielern `marksHard`. Kreis (r = `burstRadius`) folgt jedem Ziel für `windup`.
- **fire:** Andere Spieler im Kreis eines Markierten erleiden `dmg` + `status` (der Markierte selbst nicht).
  Danach trägt der Markierte `duration` s das Mal (VFX `al_brandmal_mark`, HUD-Hinweis) und lässt alle
  `dropInterval` s eine Zone `zone` (r `zoneRadius`, Dauer `zoneDuration`, Tick `zoneDmg`) fallen, sofern er sich
  seit der letzten ≥ `spacing` bewegt hat.
- Die Spurzonen liegen mindestens `spacing` (1,6 m) auseinander und werden erst `armTime` (1,1 s) nach dem Ablegen
  scharf; dann treffen sie **alle** Spieler. (Mit 1 m / 0,6 s verbrannte der Läufer in seiner eigenen Spur.)
- Spurzonen tragen das Tag `fire_field` und werden wie `hz_fire_field` von Wasserzonen und Frost gelöscht.

#### `al_scheiterhaufen` – Arenazauber
Benutzt von `boss_malgrath_scheiterhaufen`. Parameter: `priority`, `firstDelay`, `moveToTag`, `moveTime`,
`killsSummons`. Zusammenspiel mit den Mechaniken `al_loeschketten` und `al_glutbecken` (Abschnitt c).

- **Ablauf:** erstmals `firstDelay` s nach Beginn von Phase III, danach alle `cooldown` s (gezählt ab Ende des
  Zaubers bzw. der Verwundbarkeit).
- **begin:** `moveToTag: 1`: Malgrath geht bis zu `moveTime` s mit doppeltem Tempo zum Tag `boss` und beginnt dann,
  wo er steht. Ansage (Stil `warning`): Text = `name` des Angriffs, Untertitel = `name` des Trägers
  `al_loeschketten`. Ankündigung für `windup` (6 s): die ganze Arena (Ring vom Scheiterhaufen bis zur Mauer)
  füllt sich rot; die sicheren Kegel hinter brennenden Becken werden im Stil `soul` ausgespart dargestellt.
  Malgrath ist verwurzelt (Anim `channel`) und normal verwundbar.
- **Abbruch:** durch `al_loeschketten` (Erfolg) – kein Schaden, Abklingzeit beginnt neu.
- **fire:** Jeder Spieler außerhalb eines sicheren Kegels erleidet `dmg` (Feuer) + `status`. `killsSummons: 1`:
  alle beschworenen Gegner außerhalb der Kegel sterben. VFX `al_scheiterhaufen_blast`, Kamerawackeln.

#### `al_becken_loeschen` – „Becken löschen!“ (ab Verdammnis)
Benutzt von `boss_malgrath_becken_loeschen`. Parameter: `count`, `minLit`, `relight`.
Wählt `count` zufällige brennende Becken, sodass mindestens `minLit` brennen bleiben. Das Becken zeigt 1 s eine
Warnung (Rauchstoß, `windup`), erlischt dann für `relight` s oder bis Spieler es neu entzünden (Halten am Becken, siehe `al_glutbecken`).
Nicht wählbar, während `al_scheiterhaufen` wirkt oder in weniger als 5 s bereit wird.

#### `al_appell_scheiterhaufen` – Appell der Letzten (nur NG+)
Benutzt von `boss_malgrath_appell_ef`. Parameter: `count`, `cap`, `marchSpeed`, `castCutPerSoldier`, `minCast`,
`spawnAtTag`. Ruft `count` `al_glutsoldat` an den Toren (`gate1..4`, je einer). Sie kämpfen **nicht**, sondern
marschieren mit `marchSpeed` geradlinig zum Scheiterhaufen (Tag `center`); sie sind angreifbar, verlangsam- und
wegstoßbar. Jeder, der den Scheiterhaufen erreicht, verbrennt (ohne Loot) und gibt Malgrath eine Aufladung
„Scheit“: der nächste `al_scheiterhaufen` wirkt je Aufladung `castCutPerSoldier` s kürzer (nie unter `minCast`),
danach verfallen die Aufladungen. Der Scheiterhaufen und Malgrath werden dadurch nicht geheilt.

#### Modifikator-Skripte
- `al_mod_glutregen` (`mod_al_glutregen`): `forceEmberRain: 1` erzwingt Wetter `ember_rain` in jedem Raum (auch in
  Hallen); `strikeIntervalMul` multipliziert `hz_ember_rain.interval`; `fireSpreadMul` teilt
  `hz_fire_field.spreadInterval`.
- `al_mod_nachruecken` (`mod_al_die_zehntausend`): Nach der letzten regulären Welle jedes Kampf-/Eliteraums treten
  `extraWaves` zusätzliche Wellen aus `count` (`countCoop`) `al_glutsoldat` in Linienformation an; mit
  Wahrscheinlichkeit `shieldChance` wird einer davon durch `al_schlackenschild` ersetzt; `delay` s Vorwarnung
  (Ansage „Die Reihen rücken nach.“).

### (b) Benutzte Bibliotheksmuster und die Parameter, auf die sich die Daten verlassen

| Muster | Parameter (Bedeutung) | Benutzt von |
|---|---|---|
| `melee_arc` | `radius` Reichweite ab Mittelpunkt (Engine addiert den eigenen Radius) · `arc` · `knockback` m · `hits` Anzahl Hiebe (Standard 1) · `hitDelay` s zwischen Hieben; Folgehiebe zielen neu (max. 45° Drehung) und zeigen ihre Ankündigung für `hitDelay` · `lunge` m Schritt nach vorn vor jedem Hieb | Aschling, Glutsoldat (×2), Schlackenschild, Rußklinge, Bestie (×2), Priester, Malgrath |
| `thrust` | `length` · `width` · `knockback` | Malgrath `zaehlstab` |
| `slam` | `radius` · `knockback` · `shake` Stärke des Kamerawackelns | Schlackenschild, Magmakoloss |
| `ground_aoe` | `radius` · `count` Marker am Ziel · `perTarget` Marker **je lebendem Spieler** (ersetzt `count`) · `stagger` s Versatz zwischen Markern desselben Ziels · `lead` 0..1 Anteil der Zielbewegung, um den Folgemarker vorausgelegt werden · `track` s, die ein Marker dem Ziel folgt, bevor er liegen bleibt. Marker i erscheint bei `i × stagger` und zündet `windup` s später | Aschenseherin, Priester, Malgrath |
| `charge` | `length` · `width` · `speed` · `knockback` · `wallStun` s Selbstbetäubung bei Aufprall auf Wand / hohe Props · `breaksBridges: 1` überquerte `Bridge`/`Cracked`-Felder stürzen sofort ein · `breaksProps: 1` zerstört zerstörbare Props auf der Bahn · `endRing: 1` + `ringInner`/`ringRadius`/`ringSpeed`/`ringWidth`/`ringDmg` (× Schadenswert): Ring am Endpunkt, angekündigt während des Laufs | Glutsoldat, Magmakoloss, Bestie, Malgrath |
| `leap` | `radius` Landekreis · `airTime` · `maxDist` | Aschling |
| `shot` | `count` · `lockTime` | Funkenschleuderer |
| `spread` | `count` · `spreadDeg` · Zonen-Parameter (Zone am Einschlag jedes Geschosses; gelobbte Geschosse landen in Zielentfernung) | Funkenschleuderer |
| `ring` | `inner` Startradius · `radius` Endradius · `speed` m/s · `width` Ringdicke · `knockback`. Trifft jeden Spieler höchstens einmal; mit Dash (Unverwundbarkeit) durchquerbar | Glutrufer, Bestie, Malgrath |
| `spiral` | `arms` · `count` Schüsse je Arm · `interval` · `turnDeg` Drehung je Schuss | Priester `letzte_seite` (V) |
| `mortar` | `count` · `radius` · `delay` Flugzeit = Dauer der Bodenankündigung · `stagger` · `spread` max. Streuung um das Ziel · Zonen-Parameter | Bestie, Priester |
| `beam` | `count` · `length` · `width` · `duration` · `tick` · `turnRate` °/s · `opposite: 1` Strahlen gleichmäßig verteilt (2 → 180°) · `moveFactor`. Dünne Linien während `windup`; Drehrichtung zufällig und vor Beginn als Pfeil gezeigt; Wände und hohe Props blockieren | Priester |
| `breath` | `radius` Reichweite · `arc` · `duration` · `tick` · Zonen-Parameter (Zone in Kegelform bleibt zurück) | Magmakoloss |
| `wave` | `length` Laufweg · `width` Breite quer zur Laufrichtung · `thickness` · `speed` · `count` · `interval` · `gaps` / `gapWidth` Lücken je Welle (zufällig versetzt) · `acrossArena: 1` startet am Arenarand und quert die ganze Arena, Richtung wechselt je Welle | Aschenseherin, Malgrath `die_zehntausend` (EF) |
| `trail` | `duration` · `interval` m zwischen Ablagen · `speedMul` · `armTime` · Zonen-Parameter | Bestie |
| `pull` | `length` · `width` · `speed` der Kette · `pullTo` Endabstand vor dem Wirker · `stun` · Folgeangriffe (Konvention 8) | Bestie (V), Malgrath |
| `teleport_strike` | `radius` Kreis am Zielort · `behind` Abstand hinter dem Ziel · `fade` Ausblendzeit · `pickWeakest: 1` Ziel = Spieler mit weniger LP-Anteil | Rußklinge |
| `summon` | `count` / `countCoop` · `cap` · `formation: 1` Linie · `spacing` · `spawnAtTag: 1` an Tags `gate1..n` statt um den Wirker · `spawnDelay` | Malgrath `appell` |
| `shield_allies` | `radius` · `shieldPct` Anteil der max. LP des Verbündeten · `duration` · `maxTargets` | Schlackenschild |
| `mine` | `radius` · `armTime` · `duration` · `count` | Rußklinge (ab Albtraum) |
| `sweep` | `radius` · `arc` · `sweepTime` Dauer des Durchziehens · `knockback` | Malgrath `rundschlag` (ab Albtraum) |
| `enrage` | `dmgMul` · `speedMul` · `auraDmg` je `auraTick` an alle Spieler in `auraRadius` · `channelsAll: 1` sendet Arenazustand `channels_all` | Malgrath `letzter_befehl` |

Nicht benutzt: `burst`, `push`, `heal_allies`, `buff_allies`, `tether`.

#### Neue Angriffe gewöhnlicher Gegner und der Siegelwächter

Nur in der Ewigen Finsternis (`ngPlus`), Muster der Bibliothek (`docs/ENEMY_GUIDE.md` §3).

| Gegner | Angriff | Muster | Was sich ändert |
|---|---|---|---|
| Glutsoldat | `al_glutsoldat_glutriss` „Glutriss“ | `line` | zwei glühende Linien durch den eigenen Standort (`atSelf`), `delay` s angekündigt |
| Funkenschleuderer | `al_funkenschleuderer_glutregen` „Glutregen“ | `mortar` | vier Schlackebrocken |
| Aschenseherin | `al_aschenseherin_brandzeichen` „Brandzeichen“ | `mark_target` | ein Kreis folgt dem Spieler und schlägt nach `delay` s ein |
| Schlackenbestie (I, II) | `al_mb_schlackenbestie_schlackenkreuz` „Schlackenkreuz“ | `cross` | vier Risse um sich, danach vier um `rotateEach` 45° gedreht (`waves` 2) |
| Aschepriester (I, II) | `al_mb_aschepriester_kehrvers` „Kehrvers“ | `wave` | zwei Feuerringe, deren Lücken (`gaps`, `gapDeg`) von Ring zu Ring wandern |

`initialCd` = s bis zur ersten Verfügbarkeit nach dem Erscheinen. Alle Ansagen dauern mindestens 0,75 s; geprüft in `tests/unit/sim/ai/ngplus.test.ts`.

### (c) Bossmechaniken

| id | Art | Boss / Phasen | Parameterträger |
|---|---|---|---|
| `arena_hazard_cycle` | wiederverwendet | Schlackenbestie I–II · Malgrath III | `al_mb_schlackenbestie_m_arena_hazard_cycle`, `boss_malgrath_m_arena_hazard_cycle` |
| `al_geysir_panzerbruch` | eigen | Schlackenbestie I–II | `al_mb_schlackenbestie_m_al_geysir_panzerbruch` |
| `split_soak` | wiederverwendet | Aschepriester II | `al_mb_aschepriester_m_split_soak` |
| `al_loeschketten` | eigen, **Koop-Pflicht** | Malgrath III | `boss_malgrath_m_al_loeschketten` |
| `al_glutbecken` | eigen | Malgrath III | `boss_malgrath_m_al_glutbecken` |
| `rune_channel` | wiederverwendet | Malgrath III | `boss_malgrath_m_rune_channel` |
| `al_schrumpfender_hof` | eigen | Malgrath III | `boss_malgrath_m_al_schrumpfender_hof` |

**`arena_hazard_cycle` (Schlackenbestie)** – `anchors` (Anzahl Geysir-Anker), `interval` (`_p2`), `simultaneous` (`_p2`), `clockwise`
(`_p2`), `preGlow`. Die vier `hz_geyser` der Arena (Tags `geyser1..4`) laufen nicht im eigenen Takt, sondern werden
von der Mechanik ausgelöst: alle `interval` s starten `simultaneous` Geysire ihre Warnung (`hz_geyser.warn`) und
brechen aus. `clockwise: 1` = feste Reihenfolge 1→2→3→4 (lernbar), `0` = zufällig ohne direkte Wiederholung.
`preGlow: 1`: der als Nächstes fällige Geysir glimmt schon während des ganzen Intervalls schwach. Solo identisch.

**`al_geysir_panzerbruch`** – `armorBreak`, `stun` (`_p2`), `hitRadius`, `bossDamagePct`, `icd`. Überlappt der Körper
der Bestie einen **ausbrechenden** Geysir (Abstand ≤ `hitRadius` + Bossradius, im `active`-Fenster): Phase I:
Rüstung 0 für `armorBreak` s, Betäubung `stun` s (ignoriert `ccResist`), Schaden `bossDamagePct` der max. LP, VFX
und Audio des Trägers, Hinweis „Panzer gebrochen!“. Ein laufender Sturmlauf bricht ab. Phase II: nur Betäubung
`stun_p2` und der Schaden. Frühestens alle `icd` s. Die Bestie weicht Geysiren nie aus. Keine Koop-Pflicht: ein
Spieler kann sie allein locken; zu zweit lockt einer, der andere nutzt das Fenster.
Arenazustände: `al_halde_ruhig` → `al_halde_aufgewuehlt` (siehe Arena).

**`split_soak` „Geteiltes Mal“ (Aschepriester)** – `interval`, `firstDelay`, `radius`, `sharedMul`, `soloAnchors`,
`soloAnchorRadius`; `windup` (4 s) = Laufzeit, `dmg`, `status` vom Träger.
- Alle `interval` s (erstmals `firstDelay` s nach Phasenbeginn; nie während `feuerstrahlen` – dann verschoben)
  markiert Vorn einen Spieler (bevorzugt den zuletzt nicht markierten). Ein Kreis (r = `radius`) folgt ihm `windup` s.
- **Ablauf zu zweit:** Stehen bei Ablauf n ≥ 2 lebende Spieler im Kreis, erleidet jeder `dmg × sharedMul / n`,
  kein `burn`, das Mal erlischt. Steht der Markierte allein: voller `dmg` + `status` (`burn`).
- **Solo-Ersatz** (ein Spieler in der Sitzung oder Partner kampfunfähig): Die Aschehaufen-Anker (Tags `heap1..4`,
  `soloAnchors` Stück, r = `soloAnchorRadius`) leuchten cyan. Betritt der Markierte einen Anker, erlischt das Mal
  sofort ohne Schaden. Anker gelten auch, wenn der Haufen zerstört wurde (Aschereste bleiben).
- Arenazustand in dieser Phase: `al_kapelle_oelung`.

**`al_loeschketten` (Malgrath, Koop-Pflichtmechanik)** – `window`, `holdTime`, `echoHold`, `vulnerable`, `vulnBonus`,
`levers` (Anzahl Winden, die gleichzeitig „gezogen“ sein müssen).
- Aktiv nur während der Wirkzeit von `al_scheiterhaufen`. Die beiden Winden (Interaktionsobjekt `lever` an den Tags
  `lever1`, `lever2`, 26 m auseinander) werden interagierbar (Aufforderung „Kette ziehen“, Haltezeit `holdTime`).
- Eine gezogene Winde bleibt `window` s (3 s) „gezogen“. Wird die zweite gezogen, solange die erste noch hält:
  **Erfolg.** Sonst fällt die erste zurück und kann erneut gezogen werden.
- **Erfolg:** Umgebungsereignis `bell_down` (die Glocke senkt sich über den Scheiterhaufen), der Zauber bricht ohne
  Schaden ab, Malgrath taumelt `vulnerable` s (Anim `stunned`, keine Angriffe) und erleidet in dieser Zeit
  `vulnBonus` (+50 %) mehr Schaden (Status `vulnerable` als Anzeige). Danach `bell_up`.
- **Misserfolg:** der Zauber endet normal (siehe `al_scheiterhaufen`); Überleben nur in den sicheren Kegeln.
- **Solo-Ersatz:** Seelenecho. Im Solospiel (und wenn der Partner kampfunfähig ist) sind die Winden in Phase III
  dauerhaft interagierbar; die Interaktion setzt ein Echo, das diese Winde `echoHold` s (20 s) „gezogen“ hält. Der
  Spieler zieht während des Zaubers die andere Winde selbst.

**`al_glutbecken`** – `braziers` (Anzahl Becken), `safeArc`, `safeMinRadius`, `selfRelight`, `selfRelightNgPlus`, `usedGoesOutNgPlus`.
Vier Becken (Tags `rune1..4`), anfangs brennend. Sicherer Kegel eines **brennenden** Beckens: alle Punkte, deren
Richtung vom Arenamittelpunkt um höchstens `safeArc / 2` von der Richtung des Beckens abweicht und deren Abstand vom
Mittelpunkt ≥ `safeMinRadius` ist. Erloschene Becken geben keinen Kegel und entzünden sich nach `selfRelight` s
selbst neu (NG+: `selfRelightNgPlus: 0` = nie). NG+ mit `usedGoesOutNgPlus: 1`: nach jedem vollendeten
Scheiterhaufen erlischt jedes Becken, dessen Kegel mindestens einen Spieler geschützt hat. Zustandswechsel senden
`brazier_out_<n>` / `brazier_lit_<n>` als Umgebungsereignis.

**`rune_channel` (Becken neu entzünden)** – `runes` (Anzahl Runensteine = Becken `rune1..4`), `channel`, `range`, `both`, `fireHitRelights`. Ein erloschenes
Becken ist ein Runenstein: Ein Spieler in `range` kanalisiert `channel` s (verwurzelt, Schaden unterbricht);
`both: 0` = ein Spieler genügt (damit solo ohne Ersatz spielbar). `fireHitRelights: 1`: ein Treffer einer
Spielerfähigkeit mit Tag `fire` auf das Becken entzündet es sofort.

**`al_schrumpfender_hof`** – `startRadius`, `endRadius`, `duration`, `step`, `tick`, `zoneDmg`; `windup` des
Trägers = Vorwarnzeit je Ring. Ab Beginn von Phase III entzündet sich vom Rand her alle
`duration / ((startRadius − endRadius) / step)` s (≈ 9 s) ein weiterer Ring der Breite `step`: `ring`-Ankündigung für
`windup` (2 s), danach brennt er dauerhaft (Tick alle `tick` s mit `zoneDmg` × Schadenswert, `status` des Trägers).
Bei `endRadius` (14,5 m) ist Schluss – Winden (r 13) und sichere Kegel (ab r 11,5) bleiben erreichbar.

**`arena_hazard_cycle` (Malgrath III, „Der Scheiterhaufen bricht aus“)** – `interval`, `count` (`countCoop`),
`minRadius`, `maxRadius`, `pauseDuringCast`. Alle `interval` s schleudert der Scheiterhaufen `count` Einschläge mit
den Werten von `hz_ember_rain` (`radius`, `warn`, `dmg`) auf zufällige Punkte im Abstand `minRadius..maxRadius` vom
Mittelpunkt, mindestens einen im Umkreis von 3 m um jeden Spieler. Pausiert während `al_scheiterhaufen`.

**Arenazustände Malgrath** (`BossPhaseDef.arenaState`, als `env`-Ereignis): `channels_closed` (I) →
`channels_open` (II: die vier Hauptrinnen werden nach 2,5 s Warnung zu Lava) → `pyre_ablaze` (III: Scheiterhaufen
lodert, Lichtprofil wechselt, `al_schrumpfender_hof` beginnt) → `channels_all` (Wutanfall: auch die vier
Nebenrinnen). Phasenübergänge: Boss unverwundbar für `onEnter.duration`.

**Schwierigkeit / NG+ bei Malgrath (alles in den Daten):** Veteran: `befehl_feuer` folgt auf `kettenwurf`
(`chain2MinDifficulty: 1`). Albtraum: zwei `brandmal` (`marksHard`), `rundschlag`. Verdammnis: `becken_loeschen`.
NG+: `die_zehntausend` (Phasen II–III), `appell_ef`, Becken ohne Selbstentzündung.

### (d) Gefahren-Skripte

Schadensparameter (`dmg`, `enterDmg`, `fallDmg`) sind Multiplikatoren des **Gefahren-Grundschadens** = Schadenswert
10 (Gegner mit Bedrohung 1), skaliert mit Gegnerstufe und Schwierigkeit der Expedition wie jeder Gegnerschaden.
Gegner erleiden stattdessen `enemyPctMaxHp` ihrer max. LP je Treffer (Bosse 1/10). `statusChance` /
`statusDuration` gelten für `HazardDef.status`. `respectFireproof: 1`: Gegner mit Tag `fireproof` sind ausgenommen.

| Gefahr | Skript | Regeln und Parameter |
|---|---|---|
| `hz_lava` | `periodic_zone` | Feste Zone bzw. alle `Lava`-Felder (`tileBound: 1`). Beim Betreten sofort `enterDmg`, danach alle `tick` s `dmg`; `burn`. Kein Schaden während Dash-Unverwundbarkeit. Trifft Gegner |
| `hz_geyser` | `eruption` | Zyklus `period`: `warn` s Kreis-Ankündigung (r `radius`), dann `active` s Ausbruch: `dmg`, `stun` (`statusDuration`), Hochschleudern `knockup` s (nicht steuerbar). `HazardInst.phase` versetzt den Takt. Trifft Gegner. In `arena_schlackenbestie` von `arena_hazard_cycle` getaktet |
| `hz_collapsing_bridge` | `collapse` | Brücke aus Segmenten der Länge `segment` (`Bridge`-Felder). `delay` s nach dem ersten Betreten eines Segments (Risse + Wackeln als Warnung) stürzt es ein (`Bridge` → `Lava`, `tile`-Ereignis). Wer darauf steht: `fallDmg` + `burn`, `resetToSafe: 1` setzt ihn auf das zuletzt betretene feste Feld zurück, danach `resetInvuln` s unverwundbar. Nach `respawn` s erkaltet das Segment neu (letzte `respawnWarn` s sichtbar). `heavyInstant: 1`: Gegner mit Tag `heavy` und `charge` mit `breaksBridges` lassen es sofort einstürzen. Gegner auf einstürzenden Segmenten erleiden `hz_lava` |
| `hz_fire_field` | `al_fire_spread` (eigen) | Brennende Fläche um ein Glutnest (Anker): Startradius `startRadius`, wächst alle `spreadInterval` s um 1 Feld bis `maxRadius` (nur über `Floor`/`FloorAlt`). In der Fläche alle `tick` s `dmg`, `burn` mit `statusChance`. `igniteByFire: 1`: Feuerschaden eines Spielers oder Gegners auf ein gelöschtes Feld im Umkreis entzündet es neu. `quenchByFrost` / `quenchByWet`: Frostschaden, Frostzonen (`ice_field`) und Wasserzonen (Tag `water`) löschen Felder im Umkreis `quenchRadius`; gelöschte Felder wachsen frühestens nach `regrow` s wieder zu. `revealStealth: 1`: Einheiten mit `stealth` sind in der Fläche sichtbar. Dasselbe Löschen gilt für alle Zonen mit Tag `fire_field` |
| `hz_ember_rain` | `random_strike` | Nur bei Wetter `ember_rain` (`weatherBound: 1`). Alle `interval` s `count` (`countCoop`) Einschläge: Kreis r `radius`, `warn` s Ankündigung, dann `dmg`, `burn` mit `statusChance`. Anteil `nearPlayers` der Einschläge fällt im Umkreis `nearRadius` um einen Spieler, der Rest zufällig im Raum. Trifft keine Gegner |

### (e) KI-Bedarf über den Archetyp hinaus

| Gegner | Archetyp + Parameter | Zusätzliches Verhalten |
|---|---|---|
| `al_aschling` | `chaser` (`aggro`, `surround`, `surroundRadius`) | Umkreist das Ziel statt sich zu stapeln. `wetDamageTaken: 0.5`: mit Status `wet` +50 % erlittener Schaden (Tag `wet_brittle`) |
| `al_glutsoldat` | `chaser` (`aggro`) | `formation: 1`: sind ≥ `formationMin` Glutsoldaten beieinander, rücken sie in Linie mit Abstand `formationSpacing` vor und greifen versetzt an (nie alle im selben Tick). Ohne Formation normaler Verfolger |
| `al_schlackenschild` | `guardian` (`blockArc`, `blockReduce`, `turnRate`, `protectRadius`) | Treffer aus dem Frontbogen `blockArc` um `blockReduce` reduziert; dreht höchstens `turnRate` °/s. `backDamageTaken: 0.5`: +50 % Schaden außerhalb des Frontbogens. Stellt sich zwischen Spieler und den nächsten Fernkämpfer/Zauberer in `protectRadius`. `frostBreak` / `frostBreakDuration`: `chill` oder `freeze` halbiert die Rüstung und schaltet den Block für 6 s ab (Schild-Rissoptik) |
| `al_funkenschleuderer` | `kiter` (`min`, `max`, `fleeBelow`, `strafe`) | weicht aus Feuerfeldern nicht aus (feuerfest), sucht Positionen hinter `al_sword_row` |
| `al_zundertraeger` | `bomber` (`fuseRange`) | Läuft mit brennender Lunte `litSpeedMul` schneller. Zustand „gelöscht“ nach `freeze`: `relightTime` s nur Annäherung, dann Anim `interact` (1,2 s) und Lunte brennt wieder. Meidet andere Zunderträger (≥ 3 m), damit Ketten nicht ungewollt entstehen |
| `al_aschenseherin` | `caster` (`min`, `max`, `fleeBelow`) | `interruptible: 1`: `stun`, `silence`, `freeze` oder Rückstoß während `windup` bricht den Zauber ab (volle Abklingzeit) und lässt sie `interruptStagger` s taumeln (Anim `stunned`) |
| `al_glutrufer` | `summoner` (`min`, `max`, `hideBehindAllies`) | `seekHeaps: 1`: hält sich in `heapRadius` um den nächsten lebenden `al_slag_heap` auf; ohne Haufen nur `trommelschlag` und Flucht |
| `al_russklinge` | `assassin` (`preferWeakest`, `retreatAfterStrike`, `retreatDist`) | `stealthBetween: 1`: zwischen Angriffen Status `stealth` (nur glimmende Klingen sichtbar, nicht anvisierbar, Flächenschaden trifft). `revealInFire: 1`: in `hz_fire_field` und Zonen mit Tag `fire_field` sichtbar und anvisierbar |
| `al_magmakoloss` | `charger` (`chargeMin`, `turnRate`) | Nach `sturmlauf` für `exposeAfterCharge` s kein Drehen; `backDamageTaken: 0.5` aus dem hinteren Halbkreis. `frostSlow` / `frostSlowDuration`: `chill`/`freeze` verlangsamt zusätzlich um 30 % für 5 s (gehärteter Kern, dunklere Optik). Tag `heavy`: Brücken stürzen unter ihm sofort ein; er wird nicht hochgeschleudert |
| `al_mb_schlackenbestie` | `boss` (`turnRate`) | `preferFarTarget: 0.35`: Sturmlauf und Schlackespucken wählen mit 35 % den entfernteren Spieler. Weicht Geysiren nie aus |
| `al_mb_aschepriester` | `boss` (`turnRate`) | `keepRange`: hält ~6 m Abstand, nutzt `fassschwung`, wenn ein Spieler näher kommt. Während `feuerstrahlen` steht er in der Arenamitte (geht vorher zum Tag `center`) |
| `boss_malgrath` | `boss` (`turnRate`) | Bewegt sich außerhalb von `sturmangriff` nur im Schritt: niedriges `speed`, der Clip `run` des Modells ist `walk`. `comboGap`: mindestens 1,2 s zwischen dem Ende eines Angriffs und dem nächsten großen Angriff (`windup` ≥ 0,9). Appell-Soldaten marschieren in Linie (Formation wie `al_glutsoldat`) |

### (f) Raumgenerator `gen_aschelande`

Felder 1 m. Benutzte Feldarten: `Floor` (Asche/Basalt), `FloorAlt` (Wege, Steinplatten, Rinnenroste), `Wall`,
`Lava` (mit `hz_lava`), `Bridge` (Basaltplatten, `hz_collapsing_bridge`), `Cracked` (dünne Kruste über Lava: bricht zu
`Lava`), `Pit` (nur Gussgruben in der Kettenschmiede), `Water` (nur Löschbecken, 2×2). Kein `Ice`, kein `Sand`.

**Themen**

| Thema | Etappen | Grundriss | Gefahren | Props |
|---|---|---|---|---|
| `al_aschefeld` | 1 (Schwerpunkt), 2, 3 | Offene Fläche 36×26 bis 52×40, unregelmäßiger Rand aus `Wall` (Basaltklippen), 0–2 flache Senken. Deckung nur durch Reihen: 3–6 parallele Linien aus `al_sword_row` (je 4–8 Stück, Abstand 1,8 m, Gassen 5–7 m breit) – sie blockieren Bewegung, aber keine Schüsse | 2–4 Glutnester `hz_fire_field` (in Gassenkreuzungen, nie < 6 m vom Spawn); bei `ember_rain` zusätzlich `hz_ember_rain`; 0–1 `hz_geyser` | `al_sword_hilt` und `al_ash_dune` als Streudekor (dicht), `al_tally_stone` an Reihenenden, `al_war_banner`, `al_charred_tree` (2–5, Sichtschutz), `al_siege_wreck` (0–2, große Deckung), `al_hollow_rank` (1–3 am Rand), `al_slag_heap` (2–4), generisch `bones`, `tent` |
| `al_lavastrom` | 1, 2, 3 | 40×28 bis 52×36. Ein bis zwei Lavaflüsse (`Lava`, 4–6 Felder breit, geschwungen) teilen den Raum in 2–3 Basaltufer. Je Fluss 2–3 Übergänge: mindestens **ein fester** (`FloorAlt`, 3 breit) und 1–2 Brücken (`Bridge`, 3 breit, 4–6 lang). Uferkanten teils `Cracked` (1 Feld breit) | `hz_lava` (alle Lavafelder), `hz_collapsing_bridge` (jede Brücke), 2–4 `hz_geyser` auf den Ufern (Phasenversatz verteilt), nie auf Brücken | `al_basalt_column` / `_broken` in Gruppen von 3–5 (Deckung an Brückenköpfen), `al_obsidian_spire`, `al_lava_crust` als Dekor auf der Lava, `al_cooling_trough` (0–1), `al_charred_tree` |
| `al_glutwerke` | 2 (Schwerpunkt), 3 | Hallen 28×20 bis 40×28 aus 2–4 rechteckigen Kammern, verbunden durch Gänge von 3–4 Feldern Breite; Innenwände `Wall`. Boden `FloorAlt` (Steinplatten). Schmale Lavarinnen (`Lava`, 1 breit, überschreitbar per Dash) entlang der Wände | 1–3 `hz_fire_field` vor Öfen, `hz_lava` (Rinnen), kein Glutregen (unter Dach), 0–2 `hz_geyser` als geborstene Essen | `al_forge_furnace` an Wänden (Lichtquellen), `al_anvil` in Reihen (halbhohe Deckung), `al_cooling_trough` (1–2, neben Öfen), `al_powder_keg` (2–4, nie < 4 m vom Spawn), `al_slag_heap` (2–4), `al_ember_brazier` an Durchgängen, generisch `crate`, `urn` |
| `al_kettenschmiede` | 2 (Finale), 3 | Große Halle 44×32. 2–3 `al_chain_mold` (r 4, in Gussgruben: Ring aus `Pit` 1 breit um die halbe Form) gliedern den Raum; dazwischen `al_chain_link` (r 1,2) als verstreute Deckung, quer ein Kranportal (reine Kulisse). Ein Lavabecken (`Lava`, 6×4) mit Gießrinne | `hz_lava`, 1–2 `hz_fire_field`, 0–2 `hz_geyser` | `al_chain_mold`, `al_chain_link` (6–10), `al_anvil`, `al_forge_furnace` (2), `al_slag_heap` (3–5), `al_tally_stone`, `al_powder_keg` (1–2) |
| `al_scheiterfeste` | 3 | Kasernenhöfe 36×28 bis 44×36: rechteckiger Hof mit Mauerring (`Wall`, 2 dick), 1–2 Torhäusern und einem zentralen `al_pyre`. Auf 1–2 Mauerseiten Schützenstände: 2–4 erhöhte Plattformen am Innenrand (als `FloorAlt`-Nischen in der Mauer, 2×2), darin bevorzugt `al_funkenschleuderer` | 2–3 `hz_fire_field` um Scheiterhaufen, `hz_ember_rain` nach Wetter, kurze Lavarinnen (`Lava`, 1–2 breit, radial vom Scheiterhaufen) | `al_pyre` (1–3), `al_ember_brazier` (4–8, Lichtinseln), `al_hollow_rank` (2–5, entlang der Mauern – nie im Laufweg), `al_war_banner`, `al_tally_stone`, `al_powder_keg` (1–3), `al_siege_wreck`, generisch `banner`, `crate`, `tent` |

**Platzierungsregeln (alle Themen):** Spawnpunkte im Abstand 1,5 m, in 6 m Umkreis keine Gefahren und keine Fässer.
Jeder Raumteil ist ohne Brücke erreichbar (fester Übergang) – Brücken sind Abkürzung und Trenngefahr, nie Pflicht.
Hohe Props (`tall`) nie näher als 2,5 m an Engstellen. `al_slag_heap` mindestens 5 m voneinander; in Räumen mit
`al_glutrufer` mindestens zwei Haufen. `al_powder_keg` nie in Kettenreichweite (≥ 4 m Abstand untereinander).
`al_cooling_trough` höchstens 6 m von einem `hz_fire_field` (Löschwerkzeug in Reichweite).

**Licht, Dunkelheit, Wetter:** `darkness` immer 0 (die Aschelande sind fahl, nicht finster). `lights`: je
`al_forge_furnace`, `al_ember_brazier`, `al_pyre` ein Punktlicht (Glutorange, r 7–9), je Lavafläche ein schwaches
Flächenlicht an 1–3 Punkten. Wetter je Raum: Freiluft-Themen (`al_aschefeld`, `al_lavastrom`, `al_scheiterfeste`)
würfeln `ash_fall` 50 % · `ember_rain` 20 % · `heat_haze` 15 % · `smoke_wall` 15 %; Hallen (`al_glutwerke`,
`al_kettenschmiede`) nur `heat_haze` oder `ash_fall` (ohne `hz_ember_rain`). `ember_rain` fügt genau eine
raumweite `hz_ember_rain`-Instanz hinzu. `smoke_wall` und `heat_haze` sind reine Darstellung (kein Sim-Effekt);
siehe offene Fragen. In Boss- und Wächterarenen ist das Wetter fest.

**Raumtypen**

| Typ | Inszenierung |
|---|---|
| `start` | kleiner Lagerplatz im Thema der Etappe: `tent`, `campfire`, ein `al_tally_stone`; keine Gefahren |
| `combat` | wie Thema; 2–3 Wellen. Formationen: Glutsoldaten spawnen als Linie hinter einer Schwertreihe/aus einem Tor |
| `elite` | wie Thema, zusätzlich ein Ring aus 4 `al_ember_brazier`, in dem die Elite wartet; ein `hz_geyser` mehr |
| `challenge` | `al_lavastrom`-Insel (20×20) mit umlaufender Lava und drei Brücken; Wellen kommen über die Brücken |
| `treasure` | Gusskammer: `chest` zwischen zwei `al_anvil`, eine Lavarinne davor, 1 `al_powder_keg` |
| `merchant` / `rest` | windgeschützte Senke im Aschefeld bzw. kalte Esse in den Glutwerken; `campfire_rest`, kein Wetter-Schaden |
| `shrine` | `shrine` auf einem Basaltsockel, umgeben von Schwertgriffen im Kreis |
| `event` / `secret` | nach Ereignis; Geheimräume hinter `secret_wall` in Hallen: Zählkammer mit `al_tally_stone`-Reihen |
| `puzzle` | Doppel-Druckplatten beiderseits eines Lavaflusses; die Platten halten eine Brücke starr (kein Einsturz), solange beide belastet sind; Solo: Seelenecho |
| `story` | Staging-ids der Story-Beats: `battlefield_ash` (`sb_al_1`: weites Aschefeld, Schwertreihen mit Nummernmarken, ein frei stehender `al_tally_stone` als Fundort, keine Gegner) · `camp_merchant` (`sb_al_2`: `tent`, `merchant` unter einem `al_siege_wreck`) · `camp_hidden` (`sb_al_3`: Nische hinter `al_basalt_column`-Gruppe im Lavastrom, `campfire`, ein Schlafplatz) · `forge_hall` (`sb_al_4`: Kettenschmiede mit **sieben** `al_chain_mold` in zwei Reihen, Königssiegel als Tag `seal`) · `parade_ground` (`sb_al_5`: Hof voller `al_hollow_rank` in Reih und Glied, eine Gasse zum Ausgang, keine Gegner) · `pyre_court` (`sb_al_6`: die Bossarena nach dem Kampf) |
| `miniboss` | `arena_schlackenbestie` (Etappe 1), `arena_aschepriester` (Etappe 2) |
| `boss` | `arena_malgrath` |

**`arena_schlackenbestie` – Schlackehalde.** Raster 38×32, spielbar eine Ellipse (Halbachsen 17 × 14 m) um die Mitte
c; Rand `Wall` (aufgeschüttete Schlacke). Boden `Floor`, Flecken `FloorAlt`. Vier `hz_geyser` (r 2,2) an
c + (±7, ±5), Tags `geyser1..4` im Uhrzeigersinn ab Nordost. Zwei Lavatümpel (`Lava`, 3×2) am Ost- und Westrand.
Props: 4 `al_chain_link` halb vergraben nahe dem Rand, 3 `al_basalt_column_broken`, `al_lava_crust` als Dekor; keine
hohen Props (der Sturmlauf braucht freie Bahn). Tags: `center` = c, `boss` = c + (0, −6), Spieler-Spawns
c + (±1,5, +11). Wetter `ash_fall`. Zustände: `al_halde_ruhig` (Start) · `al_halde_aufgewuehlt` (Phase II: beide
Tümpel wachsen nach 2 s Warnung um einen Feldring, Geysire glühen dauerhaft, Wetter wechselt optisch auf Funkenflug).

**`arena_aschepriester` – Kapelle der Kettenschmiede.** Raster 34×24, spielbar ein Rechteck 32×22 um c, Wände `Wall`.
Zwei `al_chain_mold` (r 4, hoch) an c + (0, −10,5) und c + (0, +10,5) ragen ins Schiff und bilden eine Taille von
ca. 13 m – sie blockieren die Feuerstrahlen (Deckung). Vier `al_slag_heap` an c + (±9, ±6), Tags `heap1..4`. Vier
`al_ember_brazier` in den Ecken, `al_war_banner` an den Wänden. Tags: `center`, `boss` = c + (10, 0) (Lesepult),
`mold_n`, `mold_s`, Spawns c + (−13, ±1,5). Wetter `heat_haze`. Zustände: `al_kapelle_litanei` (Start) ·
`al_kapelle_oelung` (Phase II: beide Formen laufen über; nach 2,5 s Warnung entstehen entlang der Nord- und
Südwand je ein 2 Felder breiter Lavastreifen von der Form bis in die Ecken – spielbare Tiefe 18 m; die Haufen bei
±6 bleiben frei). Zerstörte Haufen hinterlassen Aschereste (Dekor) – der Tag bleibt als Solo-Anker gültig.

**`arena_malgrath` – der Kasernenhof.** Raster 46×46, spielbar ein Kreis r 20 um c = (23, 23); außen Mauer (`Wall`).
Winkel 0° = Osten, gegen den Uhrzeigersinn.
- **Mitte:** Großer Scheiterhaufen (`al_pyre`, Maßstab 2,5 → blockiert r 3,5). Tags `center`, `pyre`.
- **Glutbecken:** 4 × `al_ember_brazier` bei r 10,5 und 45° / 135° / 225° / 315° → Tags `rune1..4`.
- **Winden:** 2 × `lever` bei r 13 und 22,5° / 202,5° → Tags `lever1`, `lever2`.
- **Hauptrinnen:** 4 radiale Rinnen bei 0° / 90° / 180° / 270°, von r 5 bis r 19, 2 Felder breit, anfangs
  `FloorAlt` (Rost). Je Rinne zwei feste Steinplatten (r 8–9 und r 15–16), die immer `FloorAlt` bleiben.
- **Nebenrinnen:** 4 Rinnen bei 45° / 135° / 225° / 315°, von r 12,5 bis r 19, 2 breit, anfangs `FloorAlt`.
- **Tore:** Tags `gate1..4` bei r 19 und 67,5° / 157,5° / 247,5° / 337,5° (Spawn der Appell-Soldaten).
- **Mauerschützen:** Tags `wall_e`, `wall_n`, `wall_w`, `wall_s` außerhalb der Mauer (r 22) – nur Kulisse und
  Ursprung der Salven.
- **Weitere Tags:** `boss` = c + (0, −7); Spieler-Spawns c + (±1,5, +16); `seal` = `center`.
- **Zustände:** `channels_closed` · `channels_open` (Hauptrinnen → `Lava` nach 2,5 s `rect`-Warnung je Rinne) ·
  `pyre_ablaze` (Phase III) · `channels_all` (Nebenrinnen → `Lava`) · kurzzeitig `bell_down` / `bell_up`,
  `brazier_out_<n>` / `brazier_lit_<n>`.
- Wetter fest `ash_fall`, ab `pyre_ablaze` `ember_rain` nur optisch (die Einschläge steuert `arena_hazard_cycle`).

---

## Art-Anforderungen

Materialsprache: Obsidian (`#15121a`, leicht glänzend), Schlacke (`#3a3230`, rau), Ruß (`#1c1917`), Asche
(`#8a8580`, matt), verrußtes Eisen (`#4a4038`). **Ein** Emissiv-Akzent je Figur: Glutorange `#ff6a3c` (heißer Kern
`#ffb057`). Seelencyan bleibt Koop-Elementen vorbehalten. Hohle haben leere, dunkle Augenhöhlen – die Glut sitzt nie
in den Augen eines Hohlen, sondern an Waffe oder Ausrüstung (Ausnahme: Malgraths Visier).

### Modelle (prozedurale Low-Poly-`ModelRecipe`, Modell-id = Gegner-id)

| Modell | Archetyp | Proportionen und Teile | Palette | Emissiv-Akzent | Silhouette | Sonderanimationen |
|---|---|---|---|---|---|---|
| `al_aschling` | `blob` | kniehoch (0,5 m), 5–7 gegeneinander verschobene Schollen, zwei Stummelarme, kein Kopf | `#8a8580`, `#5c5753`, `#2a2624` | zwei Glutpunkte als Augen | rutschender Schollenhaufen, zerfällt beim Tod zu Flocken | `leap` (zieht sich zusammen, springt als Klumpen), `spawn` (wächst aus einem Haufen), `death` (zerbröselt) |
| `al_glutsoldat` | `humanoid` | 1,8 m, Plattenrock bis zum Knie, Topfhelm mit Nackenschutz, Kurzschwert, kleiner Schulterschild | `#4a4038`, `#1c1917`, `#6b5a4a` | Schneide der Klinge | aufrecht, exakt, Schwert senkrecht vor der Brust in `idle` | `attack_heavy` (Ausfallschritt), `attack2` (Doppelhieb), `walk` im Gleichschritt |
| `al_schlackenschild` | `heavy` | 1,9 m, sehr breit; Schild 1,8 × 1,1 m aus zusammengebackener Schlacke, Rücken nur Lederriemen | `#3a3230`, `#4a4038`, `#15121a` | Risse im Schild (von hinten keine Glut sichtbar) | wandernde Wand; von oben ein breites Rechteck vor einem kleinen Kreis | `block` (Schild in den Boden), `attack_heavy` (Stampfer); Zustand „Schild gesprungen“ = Risse erkalten zu Grau |
| `al_funkenschleuderer` | `humanoid` | hager, 1,85 m, lange Arme, Schleuder, Glutkorb an der Hüfte, Stirnband statt Helm | `#6b5a4a`, `#1c1917`, `#8a8580` | Glutkorb | einseitige Last, kreisende Schleuder über dem Kopf | `shoot` (Schleuderkreis + Wurf), `attack2` (Griff in den Korb, Fächerwurf) |
| `al_aschenseherin` | `floater` | 1,9 m, kein Unterkörper: Ascheschleier läuft in Fransen aus; Kapuze ohne Gesicht; Rauchfass schwebt an drei Kettchen vor ihr | `#8a8580`, `#5c5753`, `#2a2624` | das Rauchfass | senkrechter Schleier mit vorgelagertem Lichtpunkt | `cast_ground` (Fass senkt sich), `cast2` (Schleier breitet sich zur Wand aus), `stunned` (Fass pendelt wild) |
| `al_glutrufer` | `humanoid` | 1,8 m, gedrungen; große Rahmentrommel vor dem Bauch, Glutbecken auf einem Rückengestell, zwei Schlägel | `#4a4038`, `#6b5a4a`, `#1c1917` | Glutbecken auf dem Rücken | hoher Aufbau hinter dem Kopf – aus der Ferne als „Laterne auf Beinen“ erkennbar | `summon` (Wirbel, Becken flammt auf), `attack_heavy` (beidhändiger Schlag) |
| `al_russklinge` | `humanoid` | geduckt, 1,6 m; Körper aus 6–8 Rauchsegmenten ohne feste Kontur, zwei lange Obsidiandolche | `#1c1917`, `#15121a`, Rauch `#3a3230` halbtransparent | nur die zwei Klingen | zwei glimmende Striche knapp über dem Boden; im `stealth` ist nur das sichtbar | `special1` (löst sich auf / setzt sich hinter dem Ziel zusammen), `attack2` (Doppelstich), `cast1` (Rußwolke) |
| `al_magmakoloss` | `heavy` | 5 m, Oberkörper doppelt so breit wie die Hüfte; Obsidianplatten über orangefarbenem Kern, Unterarme als Ambossblöcke, kleiner Kopf zwischen den Schultern | `#15121a`, `#3a3230` | Kern in den Fugen (pulsiert; unter Frost dunkelrot `#7a2a18`) | Dreieck auf zwei kurzen Beinen, Fäuste schleifen am Boden | `special1` (Sturmlauf, Schulter voran), `special2` (Brust klappt auf, speit), `attack_heavy` (beide Fäuste) |
| `al_zundertraeger` | `humanoid` | 1,8 m, vornübergebeugt; Pulverfass quer auf den Schultern, Lunte nach hinten, Pionierschurz | `#6b5a4a`, `#4a4038`, Fass `#3a2a24` mit Eisenbändern | Lunte (Funke wandert während `special1` sichtbar zum Fass) | T-Form von oben | `special1` (Lunte zischt, Fass leuchtet, er rennt), `interact` (entzündet die Lunte neu), `run` |
| `al_mb_schlackenbestie` | `quadruped` | Schulterhöhe 3 m, Länge 6 m; Körper aus Gussschlacke-Brocken, kein Hals, Maul als Riss; 5–6 wagenradgroße Kettenglieder ragen aus Flanken und Rücken | `#3a3230`, `#4a4038`, `#15121a` | Fugenglut (Phase II: Panzerplatten fallen ab, großflächig glühender Kern) | Buckel mit herausragenden Ringen | `special1` (Sturmlauf), `special2` (würgt Schlacke hoch), `special3` (schleudert ein Kettenglied), `attack2` (Peitschen mit der Rückenkette), `stunned` (Panzer geplatzt, Dampf), `roar` |
| `al_mb_aschepriester` | `humanoid` | 2,9 m, schmal; bodenlange Aschegewänder in Bahnen, hohe Mitra aus Ruß, Weihrauchfass an 3 m langer Kette (rechte Hand), aufgeschlagenes brennendes Buch (linke Hand) | `#8a8580`, `#2a2624`, `#4a4038` | das brennende Buch (das Fass glimmt nur schwach) | lange Senkrechte mit pendelndem Gewicht | `attack_heavy` (Fass im Halbkreis), `cast_ground`, `channel` (Buch hoch, zwei Strahlen), `special1` (zeichnet das Mal), `special3` (Seiten fliegen), `summon` |
| `boss_malgrath` | `heavy` | 7 m; Marschallsrüstung aus großen Obsidianplatten, hoher Kragen, Umhang aus hängenden Aschebahnen (zerfällt ständig zu Flocken), Zählstab mit Kerben links, Glutgroßschwert rechts | `#15121a`, `#2a2624`, `#4a4038`, Umhang `#8a8580` | Visierschlitz und Schwertschneide (Phase III: zusätzlich Flammen aus den Plattenfugen) | sehr gerade Haltung, der Stab steht senkrecht – ein Mann, der zählt | `special1` (Sturmangriff), `special2` (hebt den Stab: „Feuer!“), `special3` (Kettenwurf aus dem Schwertarm), `channel` (beide Arme zum Scheiterhaufen), `spin`, `roar`, `stunned` (kniet, Glocke über ihm), `death` (setzt sich, legt den Stab ab) |

### Props (visual = Prop-id; Maße in Metern)

| Prop | Form und Größe | Farben | Emissiv | Bewegung |
|---|---|---|---|---|
| `al_obsidian_spire` | scharfkantige Nadel, 4–6 hoch, Basis 1,6 | `#15121a`, Kanten `#2a2433` | – | – |
| `al_basalt_column` | sechseckiges Säulenbündel, 3,5 hoch, Ø 1,5 | `#2a2624`, `#3a3230` | – | – |
| `al_basalt_column_broken` | dasselbe, auf 1 m abgebrochen, Trümmer daneben | wie oben | – | – |
| `al_ash_dune` | flache Verwehung 3 × 2, 0,3 hoch | `#8a8580` | – | Flocken wehen ab |
| `al_sword_hilt` | einzelner Schwertgriff in der Asche, 0,5 hoch, Nummernmarke an Draht | `#4a4038`, Marke `#8a6a3a` | – | Marke pendelt leicht |
| `al_sword_row` | 5 Griffe in Reihe auf 1,8 Länge, 1,1 hoch (hüfthoch – blockiert Wege, nicht die Sicht) | wie oben | – | – |
| `al_anvil` | Amboss auf Holzklotz, 1,0 hoch | `#2a2624`, Holz `#3a2a24` | – | – |
| `al_forge_furnace` | gemauerter Ofen 3 × 3 × 3,5 mit Esse, offene Feuerluke | `#3a3230`, `#1c1917` | Luke `#ff6a3c` (Lichtquelle) | Flackern, Funken |
| `al_chain_mold` | Gussform groß wie ein Haus: zweiteiliger Sandsteinblock Ø 8, 4 hoch, Negativ eines Kettenglieds oben, **leer** | `#5c5046`, `#3a3230` | – | – |
| `al_chain_link` | liegendes Kettenglied, 2,4 × 1,6, 0,9 hoch | `#2a2624` | schwache Glutfuge | – |
| `al_slag_heap` | Haufen aus Schlacke und Asche, Ø 2, 1,2 hoch | `#3a3230`, `#8a8580` | 2–3 Glutpunkte (flammen auf, wenn ein Aschling geweckt wird) | sackt beim Wecken nach |
| `al_ember_brazier` | Eisenbecken auf Dreibein, 1,4 hoch | `#2a2624` | Glut (Lichtquelle); Zustand „erloschen“: grau, Rauchfaden | Flackern |
| `al_war_banner` | zerschlissenes Feldzeichen an 3-m-Stange, Glutmark-Wappen (Hammer über Flamme) | `#3a2a24`, `#8a6a3a` | – | weht |
| `al_siege_wreck` | zerbrochener Belagerungsturm / Karren, 4 × 3 × 3 | Holz `#2a2019`, Eisen `#4a4038` | – | – |
| `al_powder_keg` | Fass 0,8 hoch mit rotem Farbring und Lunte | `#3a2a24`, Ring `#b3373f` | – | Explosion: `explosion_fire_big` |
| `al_charred_tree` | verkohlter Stamm mit 2–3 Aststümpfen, 4 hoch | `#1c1917` | vereinzelte Glutadern | – |
| `al_pyre` | geschichteter Holzstoß Ø 2,8, 1,6 hoch, brennend (Arena: Maßstab 2,5) | `#2a2019` | Flammen (Lichtquelle) | Flammen, Funkenflug |
| `al_cooling_trough` | Steintrog 2 × 1, 0,7 hoch, mit Wasser | `#3a3230`, Wasser `#3d5a66` | – | Wasseroberfläche; Bruch: `burst_water` |
| `al_tally_stone` | hüfthoher Stein mit Strichlisten (Fünferbündel) | `#5c5046` | – | – |
| `al_hollow_rank` | 6 Hohle in zwei Dreierreihen, reglos, Blick nach vorn; Ø 3 | wie `al_glutsoldat`, entsättigt | – | kaum merkliches Schwanken; Kopf dreht sich nie zu den Spielern |
| `al_lava_crust` | dunkle Scholle auf der Lava, Ø 1,5 | `#15121a` | Rand glüht | treibt langsam |

### Umgebungskit

| Thema | Boden | Wände | Flüssigkeit |
|---|---|---|---|
| `al_aschefeld` | Aschegrau `#57524e`, feine Windrippel, kontrastarm; `FloorAlt` = festgetretene Pfade `#4a4541` | niedrige Basaltklippen `#2a2624` | – (Glutnester: dunkle Flecken mit Glutadern) |
| `al_lavastrom` | Basalt `#2f2b29`, sechseckige Fugen; `Cracked` = dünne Kruste mit leuchtenden Rissen | Basaltsäulen-Wände | Lava: träge fließend `#ff6a3c` → `#b3371a`, dunkle Schollen, Hitzeflimmern |
| `al_glutwerke` | Steinplatten `#3a3532`, Rußspuren, Schienen | gemauerte Hallenwände `#2a2624` mit Eisenbändern, Deckenbalken als Schatten | Lavarinnen 1 m, heller Kern |
| `al_kettenschmiede` | wie Glutwerke, größere Platten, Gusssand `#5c5046` um die Formen | hohe Pfeiler, Kranportal als Silhouette | Gießbecken; `Pit` = schwarze Gussgrube |
| `al_scheiterfeste` | Hofpflaster `#3a3532` unter Ascheschicht | Festungsmauer `#2a2624` mit Zinnen, Schützenstände | radiale Lavarinnen mit Eisenrosten (`FloorAlt` = Rost geschlossen) |

- **Lichtprofil:** Finsternislicht (Key) entsättigtes Ocker `#b8a27a`, Intensität 0,9, steil von oben; Rim Glutorange
  `#ff6a3c`, 0,6, flach von unten/hinten; Ambient `#2b2422`, 0,35. Hallen: Key 0,5, Punktlichter tragen.
  Arena `arena_malgrath` Phase III: Key 0,5, Rim 1,0, Ambient `#3a1c14`.
- **Nebel:** `#2a1a14`, bodennah dicht (Höhennebel bis 1,2 m, Dichte 0,035), darüber dünn (0,012).
- **Grading:** leicht entsättigt (−15 %), Schatten kühl-violett, Lichter warm; Bloom nur auf Glut.
- **Wetterpartikel:** `ash_fall` (graue Flocken, langsam, schräg) · `ember_rain` (zusätzlich orange Funken mit kurzer
  Spur; Einschlagmarker kommen von der Gefahr) · `heat_haze` (Bildschirm-Flimmern über Lava/Öfen, keine Partikel) ·
  `smoke_wall` (eine 10 m tiefe Rauchfront zieht in ~20 s durch den Raum; in ihr Nebeldichte 0,12).
- **Hintergrund:** graue Ebene bis zum Horizont, ferne Feuersäule der Scheiterfeste, darüber die schwarze Sonne
  hinter Rauch; in Hallen schwarze Tiefe mit einzelnen Ofenlichtern.
- **Bossarena `arena_malgrath`:** Mauerring mit Zinnen, darauf Silhouetten der Hohlen Schützen (reglos, heben nur
  zur Salve die Bögen); vier Tore mit Fallgittern; Glocke an einem Galgenkran über dem Scheiterhaufen, zwei Ketten
  laufen sichtbar zu den Winden; Eisenroste über den Rinnen; außerhalb der Mauer Reihen wartender Hohler bis zum
  Horizont. `arena_schlackenbestie`: Schlackekegel als Wände, halb vergrabene Kettenglieder, dampfende Geysirlöcher.
  `arena_aschepriester`: Kapellenschiff zwischen zwei Gussformen, Lesepult, Ruß-Fresken von Kettengliedern.

### VFX-ids jenseits der Grammatik-Standards

| id | Beschreibung |
|---|---|
| `al_death_ash` | Figur zerfällt zu Ascheflocken, die seitlich verwehen (Aschling, Schlackehaufen) |
| `al_death_magma` | Panzerplatten fallen, Kern läuft als kurzlebige Pfütze aus |
| `al_magma_breath` | zäher, tropfender Magmakegel (kein Flammenstrahl) |
| `al_chain_whip` | Kettenbogen mit Funken am Boden (160°) |
| `al_chain_pull` | Kette schießt als Linie hinaus, strafft sich, zieht ein |
| `al_armor_shatter` | Schlackeplatten platzen radial ab, Dampfstoß |
| `al_censer_swing` | Rauchschweif hinter dem Weihrauchfass |
| `al_split_mark` | Brandzeichen-Kreis mit zwei leeren Hälften, die sich füllen, wenn zwei Spieler darin stehen (Koop-Lesbarkeit, cyanfarbener Innenring) |
| `al_volley_rain` | Pfeilhagel entlang einer Bahn, Einschläge als kurze Flammenzungen |
| `al_brandmal_mark` | brennendes Zeichen über dem Kopf des Markierten + Fußspurglut |
| `al_scheiterhaufen_blast` | Flammenwand vom Scheiterhaufen bis zur Mauer, hinter Becken sichtbar geteilt |
| `al_brazier_out` / `al_brazier_lit` | Becken erlischt mit Rauchstoß / flammt auf |
| `al_bell_drop` | Glocke fällt, Druckwelle aus Asche, Flammen ersticken |
| `al_ghost_legion` | Reihe durchscheinender Soldaten (Seelenfarbe gedämpft, grau-cyan) marschiert als Welle |
| `al_malgrath_ignite` | Flammen schlagen aus den Rüstungsfugen, Umhang verbrennt zur Hälfte |
| `wave_ash` | Aschewand: grauer, undurchsichtiger Vorhang, 7 m breit |
| `field_fire_trail`, `field_fire_brand` | Varianten von `field_fire`: schmale Glutspur bzw. Spur mit Brandzeichen-Muster |
| `explosion_lava`, `ground_crack_lava`, `lob_lava`, `pool_lava` | Element `lava`: zähflüssig, dunkle Kruste, langsamere Partikel als `fire` |
| `slash_fire_big`, `nova_fire_big`, `explosion_fire_big` | `_big`-Varianten für Bossmaßstab |
| `hz_geyser`, `hz_collapsing_bridge`, `hz_ember_rain` | Gefahren-Visuals: Geysirloch mit Vorglühen / Risse und Wackeln der Platte / Einschlagmarker mit fallendem Funken |

Audio: nur Event-ids, Schema `sfx_<gegnerId>_<angriff|aggro|hit|death>`, `music_al_explore|combat|elite`,
`music_boss_<malgrath|schlackenbestie|aschepriester>_p<n>`, `ambient_al`.

---

## Begegnungsdesign

### Schwierigkeitskurve

| Etappe | Stufe | Themen | Roster | Lernziel |
|---|---|---|---|---|
| `al_exp1` Das Aschefeld (10 Ebenen) | 10 | `al_aschefeld`, `al_lavastrom` | Aschling, Glutsoldat, Schlackenschild, Funkenschleuderer, Zunderträger | Feuer am Boden lesen: Glutnester, Geysir-Takt, Brücken gemeinsam überqueren. Finale lehrt „Umgebung als Waffe“ |
| `al_exp2` Die Kettenschmiede (10 Ebenen) | 14 | `al_glutwerke`, `al_kettenschmiede`, `al_lavastrom` | + Aschenseherin, Glutrufer, Rußklinge, Magmakoloss | Prioritäten setzen (Rufer, Seherin), Enge + Fässer, zusammenbleiben gegen die Rußklinge. Finale lehrt „gemeinsam im Kreis stehen“ |
| `al_exp3` Das Siegel der Glut (11 Ebenen) | 18 | `al_scheiterfeste`, `al_aschefeld`, `al_glutwerke` | alles, mehr Formationen und Schützenstände | Alles zusammen unter Beschuss; Finale verlangt getrennte Aufgaben mit Zeitfenster (Löschketten) |

Bedrohungsbudget: Etappe 1 Räume mit 8–14 Bedrohung, Etappe 2 mit 12–20, Etappe 3 mit 16–26; Elite ersetzt einen
Gegner mit Bedrohung ≥ 2. Magmakoloss höchstens einer pro Raum (Etappe 3: zwei in Herausforderungsräumen).

### Kombinationen, die Koop-Probleme erzeugen

- **Schlackenschild + Funkenschleuderer:** Der Schild deckt die Schleuderer. Einer bindet den Schild von vorn, der
  andere geht in den Rücken – oder um ihn herum zu den Schützen. Frost-Klassen brechen den Schild für beide.
- **Glutsoldaten-Linie + Zunderträger:** Die Linie rückt vor, der Träger läuft durch sie hindurch. Wer ihn früh
  tötet, sprengt die Linie; wer zu spät ist, steht im Feuerfeld.
- **Glutrufer + Schlackehaufen + Aschlinge:** Entscheidung zu zweit: Haufen zerschlagen (dauerhaft, aber langsam)
  oder den Rufer jagen (schnell, aber er steht hinten). Löschwasser (Trog, Segen „Löschkette“) macht Aschlinge spröde.
- **Rußklinge + Feuerfelder:** Sie ist nur im Feuerschein sichtbar. Ein Spieler mit Feuerfähigkeiten kann sie
  „beleuchten“; das Paar steht am besten am Rand eines Glutnests, nicht darin.
- **Magmakoloss + Brücken:** Sein Sturmlauf reißt Brücken ein und trennt das Paar. Auf dem Ufer bleiben, ihn in die
  Wand laufen lassen, den offenen Rücken zu zweit nutzen.
- **Aschenseherin + Rußklinge:** Aschewand blendet, die Klinge springt den Geschwächten an. Die Seherin
  unterbrechen (ein Spieler hält ein Unterbrechungswerkzeug zurück), dann gemeinsam drehen.
- **Geysir + alles Schwere:** Geysire treffen Gegner. Rückstoß-Fähigkeiten und Köder machen aus der Gefahr
  Schaden – dieselbe Idee, die die Schlackenbestie verlangt.

### Bosskämpfe im Minutenverlauf

Die Zeitmarken folgen den Zielen aus `docs/BALANCE.md`.

**Die Schlackenbestie (Ziel 60–90 s, gemessen 1–2 Minuten).**
- *0:00–0:10* Sie steht, bis man sie angreift; fast kein Schaden kommt durch (Rüstung 150). Die Geysire brechen im
  Uhrzeigersinn aus – das ist der Hinweis.
- *0:10–0:40* Lernphase: Sturmlauf-Linie lesen, sich so stellen, dass die Linie über den vorglühenden Geysir führt.
  Panzerbruch: 2 s Betäubung, 6 s ohne Rüstung – das Paar entlädt alles. Dazwischen Schlackespucken (Lachen
  schränken die Laufwege ein) und Stampfen (Ring durchdashen).
- *0:40* 50 %: „Die Kruste bricht auf.“ Rückstoß, Panzer bleibt ab, sie wird 30 % schneller.
- *0:40–1:25* Umgekehrte Rollen: jetzt jagt sie. Kettenpeitsche (160° – hinter sie gehen), Glutspur (nicht
  hinterherlaufen), zwei Geysire gleichzeitig. Geysire bleiben nützlich (1 s Betäubung). Gefühl: ein Erdrutsch, den
  man zuerst aufbrechen und dann überleben muss.

**Aschepriester Vorn (Ziel 60–90 s, gemessen 1–2 Minuten).**
- *0:00–0:05* `dlg_mb_aschepriester`, dann Litanei: gleichmäßiger, fast ruhiger Takt – Feuersäule unter jedem
  Spieler, Weihrauch, dazwischen Fassschwung, wenn man zu nah steht.
- *0:05–0:45* Entscheidung: Aschehaufen zerschlagen (weniger Aschlinge) oder Schaden auf Vorn. Weihrauchschwaden
  nehmen Sicht und Platz; die Gussformen geben Deckung.
- *0:45* 50 %: „Asche zu Asche. Und nichts dazwischen.“ Die Formen laufen über, der Raum wird schmaler.
- *0:45–1:25* Letzte Ölung: zwei rotierende Strahlen (mitlaufen oder hinter einer Form warten), alle 16 s das
  Geteilte Mal: der Markierte ruft, der Partner kommt in den Kreis – während der Strahl weiterdreht. Gefühl: ein
  Gottesdienst, dessen Takt man mitgehen muss; der Höhepunkt ist das erste gemeinsam getragene Mal.

**Malgrath, der Flammenfürst (Ziel 2,5–4 Minuten, gemessen 3–5; Wutanfall als Sicherheitsnetz nach 8).**
- *0:00–0:15* `cs_boss_malgrath_intro`, `dlg_boss_malgrath_pre`. „Stillgestanden.“ Er geht im Schritt auf das Paar zu.
- *0:15–1:15 – I „Der Marschall“:* ein Duell. Marschallshieb in zwei Schlägen (der zweite kommt 0,7 s später –
  nicht nach dem ersten zurück in den Kegel), Zählstab-Stoß gegen Fernkämpfer, Glutwelle zum Durchdashen,
  Feuersäulen-Paare. Der Sturmangriff ist der einzige Moment, in dem er schnell ist, und endet im Ring. Die Arena
  ist ruhig, damit man sein Tempo lernt.
- *1:15 – 65 %:* „Antreten.“ Die Rinnen öffnen sich, der Hof zerfällt in Viertel mit Steinplatten als Übergängen.
- *1:15–2:25 – II „Appell“:* Er führt jetzt. Vier bis sechs Glutsoldaten marschieren in Linie aus den Toren;
  „Feuer!“ legt Bahnen quer durch den Hof, deren Lücken wandern; der Kettenwurf zieht einen Spieler vor sein
  Schwert (der Partner kann den Hieb nicht verhindern, aber den Gezogenen aus dem zweiten Schlag holen); das
  Brandmal zwingt den Markierten, vom Partner **weg** zu laufen – das Gegenteil des Geteilten Mals. Aufgabenteilung:
  einer räumt die Linie, einer hält Malgrath.
- *2:25 – 30 %:* „Ich bin der Letzte in der Reihe.“ Er entzündet sich; die Trommel der Musik setzt aus.
- *2:25–3:45 – III „Der Scheiterhaufen“:* Der Hof brennt vom Rand her zu. Nach 8 s der erste Scheiterhaufen:
  sechs Sekunden, in denen sich das Paar trennen muss – je einer zu jeder Winde, drei Sekunden Fenster. Gelingt
  es, fällt die Glocke, Malgrath kniet fünf Sekunden (+50 % Schaden): das ist der Moment des Kampfes. Misslingt
  es, bleibt nur der Kegel hinter einem Becken. Dazwischen alles aus II ohne Appell, schneller. Zwei bis drei
  Scheiterhaufen-Zyklen entscheiden den Kampf.
- *8:00:* „Letzter Befehl“ – alle Rinnen offen, Dauerfeuer; ein paar Sekunden, um es zu Ende zu bringen.
- *Tod:* `cs_boss_malgrath_death` → `dlg_dec_glut`; danach `sb_al_6` im selben Hof.

---

## Offene Fragen und Abweichungen

1. **Stufenbereich:** `REGION_BRIEFS` §0 nennt 8–16, der Auftrag 10–18. Umgesetzt: `levels: [10, 18]`,
   Expeditionen 10 / 14 / 18.
2. **Musik Phase 1:** `REGION_BRIEFS` nennt `music_boss_<kurz>` (+ `_p2`, `_p3`), der Auftrag `music_boss_<kurz>_p<n>`.
   Umgesetzt: `_p1` … `_p3`; für die Wächter `music_boss_schlackenbestie_p1/2`, `music_boss_aschepriester_p1/2`.
3. **Mechanik-Parameter:** `BossPhaseDef.mechanics` hat keine Parameter. Lösung hier: Parameterträger-Angriffe
   (Konvention 6). **Geklärt:** Das Boss-Framework liest die Träger so.
4. **Folgeangriffe:** **geklärt** – der Vertrag kennt inzwischen `EnemyAttackDef.chain`, die Daten benutzen es.
5. **Wächter-Dialog:** `BossDef` hat nur `introCutscene`. `dlg_mb_aschepriester` wird von der Zwischensequenz
   `cs_al_mb_aschepriester_intro` ausgelöst (**geklärt**). Die Schlackenbestie hat laut Bibel keinen Dialog.
6. **Trophäen der Wächter:** `trophy` ist Pflichtfeld; gesetzt `trophy_schlackenbestie`, `trophy_aschepriester`.
7. **`smoke_wall` / `heat_haze`** sind hier reine Darstellung. Soll `smoke_wall` die Sichtweite auch in der Sim
   begrenzen, braucht es eine sechste Gefahr (`cloud`-Skript) – das Brief sieht nur fünf vor.
8. **`blind` auf Spielern** (Aschewand, Weihrauch, Rußwolke): **Geklärt:** Geblendete Spieler zielen automatisch nur bis 4 m
   und treffen so weit auch sicher; weiter entfernte Angriffe gehen zur Hälfte daneben („Verfehlt“ am Ziel, nicht
   „Ausgewichen“). Gegenmittel ist also: herangehen. **Offen** ist nur die Vignette (Darstellung).
9. **Neutrale Besitzer:** Explodierende Props (`explodes: true`) und Prop-Zonen müssen `aoeSelf`, `enemyTick` und
   `allyTick` auf **alle** Akteure im Radius anwenden (Spieler und Gegner). **Geklärt:** `damageProp` löst sie ohne Besitzer aus;
   für das Pulverfass getestet (`roster.test.ts`).
10. **`BossDef.lore`** ist als kurzer Akten-Text gefüllt; die ausführlichen Akten `lore_boss_malgrath`,
    `lore_akte_schlackenbestie`, `lore_akte_aschepriester` gehören dem Story-Paket.
11. **Interaktionsobjekt `lever`** wird für die Winden mit eigener Aufforderung („Kette ziehen“) gebraucht; falls
    `InteractableDef` keinen Text je Instanz erlaubt, wäre ein eigenes Objekt `al_winch` nötig. **Geklärt:** eigenes Objekt `al_winde`
    („Kette ziehen“), dazu `al_glutbecken`.
12. **Generische Props** (`urn`, `crate`, `banner`, `bones`, `tent`, `campfire`) werden vom Generator benutzt, aber
    nicht hier registriert.
13. **Prop-Lebenspunkte** (`destructible.hp`: Fass 12, Trog 40, Haufen 60) sind Werte auf Stufe 1 und sollten wie
    Gegner-LP mit der Gegnerstufe der Expedition skalieren (Fass: ein Treffer, Haufen: drei bis vier). **Geklärt:** Das tut
    jetzt der gemeinsame Raumaufbau (`PropDef.destructible.scaling`).
14. **Loot/XP beschworener Gegner:** `al_asche_wecken`, `summon` und `al_appell_scheiterhaufen` erwarten, dass
    beschworene Gegner weder Loot noch XP geben (sonst lassen sich Rufer und Appell ausnutzen). **Geklärt:** `noSpoils` in
    `enemies.ts`, `xp = 0` beim Beschwören.
15. **Berührende Körper (Engine, nicht geändert):** Überlappen sich Gegner und Spieler, ist der Abstand negativ und
    Angriffe mit Mindestreichweite 0 gelten als „zu nah“ (`src/sim/ai/select.ts`, `src/sim/enemies/ai.ts`). Die Daten
    dieses Gebiets umgehen das mit einer Mindestreichweite von −5 (`T()` in `enemies/aschelande/shared.ts`).
16. **Darstellung:** Eigene Modelle für die Props des Gebiets fehlen noch. Im echten Renderer erscheinen Schwertreihen,
    Ambosse, Säulen und Gussformen fast alle als derselbe dunkle Felsen. Gefahren aus dem Raumlayout zeichnet der
    Renderer nicht eigens.
