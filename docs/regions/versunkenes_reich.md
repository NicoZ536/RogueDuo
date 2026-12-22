# Das versunkene Königreich (`versunkenes_reich`, `vr`) – Übergabe an Engine und Art

Kapitel III · Siegel der Krone · Reihenfolge 3 · Gegnerstufen 18–26 · Hauptboss `boss_letzter_koenig`.
Vorgaben: `docs/REGION_BRIEFS.md` §3, `docs/STORY_BIBLE.md` §3.3, §3.8, §5 (Kapitel III).

| Bereich | Dateien |
|---|---|
| Gegner, Wächter, Boss, Projektile, Zonen | `src/data/content/enemies/versunkenes_reich/` (`enemies_stage1.ts`, `enemies_stage2.ts`, `wardens.ts`, `boss.ts`, `projectiles.ts`, `index.ts`) |
| Gebiet, Expeditionen, Gefahren, Props, Segen, Modifikatoren | `src/data/content/world/versunkenes_reich/` (`region.ts`, `hazards.ts`, `props.ts`, `boons.ts`, `index.ts`) |
| Simulation (Muster, Mechaniken, Gefahren, KI, Generator, Arenen) | `src/sim/regions/versunkenes_reich/` (Import in `src/sim/index.ts`) |
| Selbsttest der Daten | `tests/unit/data/regions/versunkenes_reich.test.ts` |
| Tests der Simulation | `tests/unit/sim/regions/versunkenes_reich/` (`patterns`, `hazards`, `enemies`, `mechanics`, `puzzle`, `bosses`, `generator`, `expeditions`) |

Registrierung: Der Lead trägt `import './versunkenes_reich';` in `src/data/content/enemies/index.ts` und
`src/data/content/world/index.ts` ein. Ein Import registriert alles über `DB`.

Umfang: 9 reguläre Gegner, 2 Siegelwächter, 1 Hauptboss, 61 Angriffe (24 reguläre, 10 + 10 der Wächter, 17 des
Königs) aus 18 Bibliotheksmustern und 12 eigenen Mustern, 8 eigene Boss-Mechaniken,
5 Phasenskripte, 5 Gefahren, 21 Props, 8 Segen, 2 Modifikatoren, 10 Projektile, 5 Zonen.

Jede Anforderung trägt eine Kennung (`E-…` Engine, `A-…` Art), damit die Verdrahtung sie einzeln abhaken kann.

**Stand der Umsetzung (Engine):** alle `E-…` sind umgesetzt. „**Umgesetzt**“ nennt die Datei (relativ zu
`src/sim/regions/versunkenes_reich/`), „**Abweichung**“ alles, was anders gelöst ist als hier ursprünglich
gefordert. Wo Beschreibung und Daten sich widersprachen, sind die Zahlen in diesem Dokument nachgezogen.

---

## Engine-Anforderungen

### Allgemeine Konventionen (gelten für alle Daten dieses Gebiets)

- **E-K1 Einheiten.** Längen in Metern, Zeiten in Sekunden, **alle Winkel in `params` in Grad**. `dmg` ist ein
  Faktor auf `EnemyDef.damage` (stufen- und schwierigkeitsskaliert).
- **E-K2 Telegraph und Fairness.** Jeder Angriff mit `dmg > 0` zeigt während des gesamten `windup` einen
  Telegraph der Form `telegraph` (Stil `danger`, bei Wächtern/Boss `boss`), der sich bis zum Einschlag füllt.
  Die Geometrie wird bei Beginn des Windups eingefroren, außer das Muster nennt `trackTime`. Der Treffer wird
  am Ende des Windups aufgelöst; Dash-Unverwundbarkeit weicht jedem Treffer aus. Mehrteilige Muster (Ringe,
  Marker, Wiederholungen) telegraphieren jeden Teil einzeln mit voller Vorwarnzeit.
- **E-K3 Dauerschaden.** Bei kontinuierlichen Mustern (`beam`, `vr_decree`, `vr_arena_lightning`,
  `vr_eternal_audience`, `vr_hold_under`) ist `dmg` der Faktor **pro Tick** (`params.tick`).
  Erzeugt ein Angriff eine `zone`, nutzt der direkte Treffer `dmg` und die Zone tickt mit `params.zoneDmg`
  (Faktor pro Zonentick; fehlt er, mit `dmg`). Schadens-Ops ohne `coeff` in einer ZoneDef übernehmen diesen Wert.
- **E-K4 Schwierigkeit.** `minDifficulty` wird gegen `DifficultyDef.order` geprüft; angenommen ist
  Wanderer 0, Veteran 1, Albtraum 2, Verdammnis 3. `ngPlus: true` = nur Ewige Finsternis.
- **E-K5 Enrage.** Ein Angriff mit Muster `enrage` und `weight: 0` wird nie regulär gewählt. Läuft
  `BossDef.enrageAfter` ab, führt das Boss-Framework ihn einmal aus (siehe `enrage` in Abschnitt b).
- **E-K6 Mechanik-Parameter.** `BossPhaseDef.mechanics` kennt keine Parameter. Jedes Mechanik-Skript liest seine
  Zahlen aus `BossDef.ai.params` mit festem Präfix (`weak_`, `hazardCycle_`, `raeder_`, `unterWasser_`,
  `siegel_`, `plattform_`, `stuhl_`, `chair_`).
- **E-K7 Resistenzen.** `EnemyDef.resist` und `RegionDef.enemyMods` (`res_frost +0,20`, `res_lightning −0,25`)
  addieren sich; Kappe 0,75. Beispiel: Aalschatten Blitz 0,50 − 0,25 = 0,25; Gardist Blitz −0,15 − 0,25 = −0,40.
- **E-K8 „Wasser“.** Für `needsWater`, `water_only`, `waterOnly`, `seekWater`, `hoverOverWater` und die
  Entladungen gilt als Wasser: `Tile.Water` sowie jede Zelle, die durch `hz_flood` (Hochwasser) oder einen
  Arena-Zustand gerade geflutet ist. „Trocken“ ist alles andere Begehbare.
- **E-K9 Sturzregel.** `Tile.Pit` ist in diesem Gebiet Tiefwasser. Freiwillige Bewegung wird geblockt;
  erzwungene Verschiebung (Rückstoß, Strömung, Woge, Sog) und abfahrende Plattformen können eine Einheit über
  Pit bringen → Regel von `vr_deep_water` (Abschnitt d).
- **E-K10 Besitzerlose Effekte.** `PropDef.destructible.onDestroy` hat keinen Besitzer mit Angriffswert:
  `aoeSelf` trifft **Spieler und Gegner** im Radius um das Prop; Schaden über `pctTargetMaxHp`; ein `zone`-Op
  nutzt `coeff` × Gefahren-Schadenseinheit (siehe d).

**Umgesetzt (E-K1 … E-K10):** `water.ts` (Wasserbegriff E-K8, Sturzregel E-K9), `hazards.ts` (`hazardUnit` =
Gefahren-Einheit), `util.ts`, Effekte der Props über die gemeinsame Prop-Logik (E-K10).
**Abweichung:** `knockback` und `push` stehen in den Daten in Krafteinheiten der Engine (9 = 1 m, siehe
`docs/ENEMY_GUIDE.md`), nicht in Metern.

### (a) Eigene Angriffsmuster

#### E-A1 `vr_open_currents` – Gezeitenwächter `stroemung_oeffnen`

Params: `lanes` (Anzahl gleichzeitig geöffneter Bahnen), `duration`, `speed` (m/s), `laneWidth` (m, nur zur
Kontrolle – die Bahnen liegen in der Arena fest), `warn` (= `windup`).

1. t = 0: Animation `special1` (er dreht zwei Ventile an den eigenen Armen). Wahl von `lanes` der vier
   vordefinierten Strömungsbahnen der Arena (`lane1…lane4`, HazardInst `hz_current`, anfangs inaktiv). Bevorzugt
   werden Bahnen, in denen gerade ein Spieler steht; nie zwei Bahnen, die denselben Spieler in entgegengesetzte
   Richtungen schieben würden.
2. Windup (`warn`): Rechteck-Telegraph im Stil `hazard` über jeder gewählten Bahn, Pfeile in Fließrichtung.
3. Danach sind die Bahnen `duration` s aktiv und schieben nach den Regeln von `current` (Abschnitt d) mit
   `speed`. Kein Schaden. Danach 0,5 s Ausblenden.
4. Nicht unterbrechbar. In Phase 2 dürfen Bahnen in Becken schieben, die gerade vorwarnen – nie in ein Becken,
   das in weniger als 0,5 s zuschlägt (sonst Bahn 0,5 s später öffnen).

**Umgesetzt:** `patterns_wardens.ts`. **Abweichung:** Jede Bahn besteht aus mehreren Streifen (`hz_current`), damit
sie Stege und Becken nicht überdeckt; das Muster öffnet immer alle Streifen einer Bahn zugleich.

#### E-A2 `vr_hold_under` – Dame Irmeline `unter_wasser`

Params: `length`, `width` (Ausfall-Rechteck), `speed` (m/s des Ausfalls), `holdTime`, `tick`, `ramp`
(Zuwachs je Tick), `finalDmg` (Faktor des Schlusstreffers). `dmg` = Faktor des ersten Ticks.

1. Windup 1,1 s: Linien-Telegraph (`length` × `width`) von ihr zum Ziel, Animation `special2` (offene Arme).
2. Ausfall über `length` mit `speed`. Der **erste berührte Spieler** wird ergriffen. Trifft sie niemanden,
   bleibt sie für `recover` reglos stehen (Strafe für sie, Schadensfenster für die Spieler).
3. Griff: Das Opfer kann sich weder bewegen noch handeln (eigener Zustand „Unter Wasser“, kein `stun` – das
   HUD zeigt die Befreiungsanzeige), steht 1 m vor ihr; sie kniet (`channel`), ist verwurzelt, dreht sich nicht.
4. Alle `tick` s für `holdTime`: Frostschaden `dmg × (1 + ramp × n)` (n = 0, 1, 2 …) und `wet` auf das Opfer.
5. Freigabe: Regeln der Mechanik `vr_unter_wasser` (E-C4).
6. Läuft `holdTime` ohne Befreiung ab: Schlusstreffer `finalDmg`, 4 m Rückstoß, Freigabe, danach `recover`.

**Umgesetzt:** `patterns_wardens.ts`. **Abweichung:** Der Griff ist kein eigener Status, sondern `root` + `silence`
als reine Bewegungs-/Handlungssperre; die Befreiungsanzeige läuft über den Spezialbalken des Bosses
(„Unter Wasser“) und eine Ansage mit Anweisung (Partner schlägt / allein ausweichen).

#### E-A3 `vr_decree` – Der letzte König `erlass`

Params: `count` (Felder), `countHard` + `hardFrom` (ab dieser Schwierigkeits-`order` gilt `countHard`),
`halfLength`, `halfWidth` (Halbmaße, achsparallel zur Halle; Feld = 10 × 7 m), `duration`, `tick`,
`coverPlayers`, `minFree`. Zone: `vr_decree_field`.

1. t = 0: Audio `sfx_vr_koenig_decree` (Emmerichs Stimme: „Höret!“), König `special2` (hebt die Hand).
   Feldanzahl N = `count`, ab `order ≥ hardFrom` N = `countHard`.
2. Platzierung: Bei `coverPlayers = 1` liegt je ein Feld mittig auf jedem lebenden Spieler (Position bei t = 0),
   die übrigen zufällig. Bedingungen: kein Feld berührt die Luftblase des kleinen Stuhls
   (`chair_avoidRadius + 1` m), das Thronpodest, in Phase I mehr als eine Bittstellermarke, in Phase III ein
   Schleusenrad oder mehr als drei Plattformen; mindestens `minFree` (40 %) der begehbaren Fläche bleibt frei;
   von jedem Spieler aus liegt ein freier Punkt höchstens 6 m entfernt.
3. Windup 1,5 s: Rechteck-Telegraphs (Stil `boss`) füllen sich.
4. Danach `duration` s lang Zonen `vr_decree_field`: alle `tick` s `dmg` × Schaden (arkan) auf Spieler im Feld.
   Beschworene Gegner sind nicht betroffen.
5. Der König ist nur für `recover` gebunden und greift weiter an, während die Felder liegen. Nie zwei Erlasse
   gleichzeitig (auch nicht mit `vr_eternal_audience`).

**Umgesetzt:** `patterns_boss.ts`. Keine Abweichung.

#### E-A4 `vr_maelstrom` – Der letzte König `strudel`

Params: `radius`, `pullSpeed` (m/s), `pullTime`, `slamRadius`, `slamDelay`, `knockback`. Zone: `vr_whirlpool`.

1. Zielpunkt = Position eines zufälligen lebenden Spielers bei t = 0 (außerhalb der Stuhl-Sperrzone).
2. Windup 1,0 s: Kreis-Telegraph mit `radius`.
3. `pullTime` s Sog: Zone `vr_whirlpool` am Punkt; Spieler im Radius werden mit `pullSpeed` zur Mitte gezogen
   (addiert sich zur eigenen Bewegung – mit 6 m/s Grundtempo entkommt man, ein Dash ebenfalls) und sind `wet`.
4. `slamDelay` s vor Ende des Sogs: zweiter Kreis-Telegraph (`slamRadius`) in der Mitte; der König (bis dahin
   `cast_ground`: Zepter im Boden) setzt in die Mitte um und schlägt bei Sogende mit `attack_heavy` zu:
   `dmg` × Schaden (physisch), Rückstoß `knockback` nach außen.

**Umgesetzt:** `patterns_boss.ts`. Keine Abweichung.

#### E-A5 `vr_arena_lightning` – Der letzte König `blitzleitung`

Params: `duration`, `tick`, `wetBonus`. Nur im Arena-Zustand `lk_flut` wählbar.

1. Windup 2,2 s: Die vier Leitungen (`conduit1…4`) funken, **alle Wasserflächen** flackern (Telegraph im Stil
   `hazard` auf jeder Wasserzelle; Plattformen, Podest und Radstege bleiben unmarkiert). König `channel`.
   Mit Beginn des Windups sind die Schleusenräder scharf (E-C6).
2. `duration` s lang alle `tick` s: jeder Spieler auf einer Wasserzelle erleidet `dmg` × Schaden (Blitz),
   × (1 + `wetBonus`), wenn er `wet` ist; `shock` laut `status`. Beschworene Gegner im Wasser erleiden die
   Hälfte. Die Quelle trägt das Tag `hazard`: Die Status-Interaktion `wet_lightning` zündet dafür **nicht**
   zusätzlich und verbraucht `wet` nicht.
3. Erfolg der Räder beendet das Muster sofort.

**Umgesetzt:** `patterns_boss.ts`. **Abweichung:** Vorwarnung 2,2 s statt 1,5 s und `dmg` 0,4 statt 0,5: Aus der Mitte
der Halle ist bei −30 % Tempo keine Plattform in 1,5 s erreichbar. In Phase III hat der Angriff Vorrang, sobald er
bereit ist; der erste kommt spätestens `raeder_firstStorm` (9 s) nach dem Schleusenbruch.

#### E-A6 `vr_eternal_audience` – Der letzte König `ewige_audienz` (nur NG+)

Params: `corridorWidth`, `duration`, `driftSpeed` (m/s), `tick`, `courtiers`, `turnInterval`.

1. Windup 2 s: `courtiers` Hohle (reine Darstellungs-Einheiten mit dem Modell `vr_hollow_courtier`, nicht
   anvisierbar, ohne Kollision) treten von den `court`-Ankern in zwei parallelen Reihen an und bilden eine Gasse
   der Breite `corridorWidth` quer durch die Hallenmitte (zufällige Achse, nie durch die Stuhl-Sperrzone).
   Beide Flächen außerhalb der Gasse werden als Rechteck-Telegraph markiert.
2. `duration` s lang wandert die Gasse seitlich mit `driftSpeed`, Richtungswechsel alle `turnInterval` s
   (mindestens 4 m Abstand zur Wand). Außerhalb der Gasse gilt „verboten“: alle `tick` s `dmg` × Schaden (arkan).
3. Der König greift währenddessen weiter an, aber ohne `erlass` und ohne Beschwörungen.
4. Ende: Die Hohlen verneigen sich und sinken ins Wasser.

**Umgesetzt:** `patterns_boss.ts` (`stepAudience` läuft über den Tick des Königs). **Abweichung:** Die Höflinge sind keine
Einheiten, sondern VFX-Ereignisse `court_row` an den Rändern der Gasse; die Gasse öffnet sich dort, wo die Spieler
stehen, und wandert höchstens bis 3 m vor den Stuhl.

#### E-A7 Weitere eigene Muster (`patterns.ts`, `patterns_boss.ts`)

Beim Verdrahten zeigte sich, dass sechs „Bibliotheksmuster“ Regeln dieses Gebiets brauchen. Um das gemeinsame
Verhalten nicht zu ändern, sind sie eigene Muster:

| Muster | Statt | Zusätzliche Parameter und Regeln |
|---|---|---|
| `vr_harpoon` | `pull` (E-B15) | `length`, `width`, `lockTime` s vor dem Schuss rastet die Linie ein, `reelDelay`, `reelTime`, `pull` m, `pullTo` Mindestabstand, `cuttable`, `cutStagger`. Über Tiefwasser gezogen → Sturzregel |
| `vr_discharge` | `ring` (E-B10) | `radius`, `speed`, `zoneDuration`, `zoneRadius`, `zoneDmg`, `submergeAfter`; expandierender Ring aus Strom |
| `vr_rise` | `teleport_strike` (E-B16) | `radius`, `behind`, `offset`, `trackTime`, `targetLowestHp`, `targetHighestHp`, `needsWater`, `repeats`, `repeatDelay`, `alternateTargets`; hält die Stuhl-Sperrzone frei |
| `vr_summon` | `summon` (E-B17) | `count`, `max`, `countSolo`/`maxSolo` (nur ein handlungsfähiger Spieler), `needsWater`, `waterRange`, `fromAnchors`, `spawnDelay`, `hpMul`, `dmgMul` |
| `vr_crown_ring` | `spread` 360° (E-B8) | `count`, `randomOffset`; jede Bahn wird einzeln markiert |
| `vr_tide_wave` | `wave` mit `fromEdge` (E-B14) | `length`, `width`, `speed`, `knockback`; startet an der dem Ziel abgewandten Längswand, lässt den Stuhl aus |

### (b) Verwendete Bibliotheksmuster und ihre Parameter

**Umgesetzt:** Die Daten nutzen jetzt die Parameternamen der Bibliothek (`docs/ENEMY_GUIDE.md` §3); die Tabelle
beschreibt weiter die Absicht. Umbenannt bzw. ergänzt: `ground_aoe`/`mortar` `perPlayer` = Marker je Spieler,
`perPlayerCoop` = dasselbe zu zweit, Zonen über `zoneDuration`/`zoneDmg`; `ring` `rings`, `gaps`, `gapAngle`,
`rotateEach` (statt `gapShift`); `sweep` `arc`, `sweepTime`, `direction`; `heal_allies` `threshold` (Heilgrenze) und
`range`; `charge` `breaksProps`; `melee_arc` `dryOnly` wird von der KI des Aals ausgewertet. E-B8 (Ring), E-B10
(Entladung), E-B14 (Flutwelle), E-B15, E-B16 und E-B17 sind eigene Muster (E-A7).

| Kennung | Muster | Parameter, auf die sich die Daten verlassen |
|---|---|---|
| E-B1 | `melee_arc` | `radius` Reichweite ab Mittelpunkt · `angle` voller Öffnungswinkel, mittig auf der Blickrichtung · `knockback` m (optional) · `dryOnly` 1 = nur wählbar, wenn der Angreifer auf trockenem Boden steht (Aalschatten `schnappen`) |
| E-B2 | `push` | Kegel `radius`/`angle`; Treffer schiebt `push` m vom Angreifer weg (0,25 s, stoppt an Wänden; in Pit → Sturzregel) |
| E-B3 | `slam` | `radius` Kreis · `offset` Abstand des Kreismittelpunkts vor dem Angreifer · `knockback` m radial |
| E-B4 | `ground_aoe` | `radius` · `count` Marker · `spread` größter Abstand weiterer Marker vom Hauptziel · `interval` s zwischen dem Erscheinen der Marker (jeder mit vollem Windup) · `perPlayer` 1 = die ersten Marker werden auf die lebenden Spieler verteilt · `duration` Lebensdauer der `zone` · `zoneDmg` (E-K3) |
| E-B5 | `charge` | `length` · `width` · `speed` m/s · `knockback` m · `wallStun` s Benommenheit, wenn der Lauf an Wand oder Prop endet (0 = keine) |
| E-B6 | `leap` | `radius` Landekreis · `airTime` s · `maxRange` |
| E-B7 | `shot` | `count` · `lead` 0…1 Vorhalt auf die Zielgeschwindigkeit; Tempo und Rückkehr aus der ProjectileDef |
| E-B8 | `spread` | `count` · `angle` Gesamtfächer (360 = Ring) · `randomOffset` 1 = Fächer/Ring pro Wurf zufällig gedreht |
| E-B9 | `burst` | `count` · `interval` s · `jitter` ± Grad · `retarget` 1 = jeder Schuss zielt neu |
| E-B10 | `ring` | expandierender Ring ab dem Wirker: `radius` Endradius · `width` Bandstärke · `speed` m/s · `count` Ringe · `interval` s zwischen Ringen · `gaps` Lücken je Ring · `gapAngle` Grad je Lücke · `gapShift` Grad, um die die Lücken von Ring zu Ring wandern. Zusätze: `zoneDuration`/`zoneRadius`/`zoneDmg` (Laternenqualle: danach `zone` am Wirker) · `submergeAfter` 1 (Aalschatten: danach abgetaucht) |
| E-B11 | `spiral` | `arms` · `shots` je Arm · `interval` s zwischen Schüssen · `rotSpeed` Grad/s |
| E-B12 | `mortar` | `count` · `radius` Einschlag · `airTime` s · `spread` Streuung um das Ziel · `perPlayer` wie E-B4 |
| E-B13 | `beam` | `length` · `width` · `duration` · `sweep` Gesamtschwenk in Grad über die Dauer · `tick` · `beams` Anzahl gleichmäßig verteilter Strahlen (Standard 1). Der Strahl endet an Wänden und an `tall`-Props (Deckung) |
| E-B14 | `wave` | `length` Laufweite · `width` Breite quer zur Laufrichtung · `thickness` Tiefe der Front (durch-dashbar) · `speed` · `push` m · `fromEdge` 1 = startet an der Hallenlängswand, die dem Ziel abgewandt ist, und läuft quer durch die Halle |
| E-B15 | `pull` | Linienschuss mit `proj`: `length` · `width` · `pull` m Heranziehen · `reelDelay` s, die das Seil gespannt bleibt, bevor eingeholt wird · `reelTime` s Dauer des Einholens · `cuttable` 1 = Seil ist während `reelDelay` ein treffbares Liniensegment (0,5 m breit); **ein Treffer des Partners** (solo: eigener Dash) kappt es → kein Zug · `cutStagger` s Benommenheit des Harpuniers nach dem Kappen |
| E-B16 | `teleport_strike` | `radius` · `behind` 1 = erscheint hinter dem Ziel · `offset` Abstand vom Ziel · `trackTime` s, die der Marker dem Ziel folgt, bevor er einrastet · `targetLowestHp` / `targetHighestHp` Zielwahl · `needsWater` 1 = Zielpunkt muss Wasser sein · `repeats` · `repeatDelay` s · `alternateTargets` 1 = Wiederholung trifft den anderen Spieler |
| E-B17 | `summon` | `summon` = EnemyDef-id · `count` · `max` gleichzeitig lebende Beschworene dieses Besitzers · `spawnRadius` · `needsWater`/`waterRange` (Spawn nur auf Wasser innerhalb `waterRange`; ohne Wasser ist der Angriff nicht wählbar) · `fromAnchors` 1 = Spawn an den Arena-Ankern (`court1…8`, `guard1/2`) · `spawnDelay` s Vorwarnung am Spawnpunkt (`spawn_water`) |
| E-B18 | `heal_allies` | `heal` Anteil der max. LP des Ziels je Tick · `tick` · `duration` · `range` · `breakRange` (Verbindung reißt) · `targets`; sichtbare Verbindung `beam_heal_tether`; Unterbrechung durch Betäubung/Tod der Qualle |
| E-B19 | `sweep` | rotierender Kegel: `radius` · `angle` Kegelbreite · `sweep` überstrichener Winkel · `duration` s · `dir` 1/−1/0 (zufällig) · `knockback` |
| E-B20 | `enrage` | `dmgMul` · `speedMul` · `cdMul` (dauerhaft bis Kampfende), Status `enrage` als Anzeige |

#### Neue Angriffe gewöhnlicher Gegner und des Gezeitenwächters

Nur in der Ewigen Finsternis (`ngPlus`), Muster der Bibliothek (`docs/ENEMY_GUIDE.md` §3).

| Gegner | Angriff | Muster | Was sich ändert |
|---|---|---|---|
| Ertrunkener Gardist | `wachabloesung` „Wachablösung“ | `sweep` | die Hellebarde streicht fast im Vollkreis herum |
| Harpunier | `hakenfaecher` „Hakenfächer“ | `spread` | drei Harpunen im Fächer (`spreadDeg`, `lockTime` s vor dem Schuss rastet die Richtung ein), ohne Seil |
| Gezeitenweberin | `kreuzsee` „Kreuzsee“ | `cross` | zwei Wellen (`waves` im Abstand `waveInterval`) aus vier Linien, `delay` s angekündigt, um `rotateEach` Grad gedreht |
| Der Gezeitenwächter (Siegelwächter, beide Phasen) | `springflut` „Springflut“ | `wave` | `count` Ringe im Abstand `interval` laufen mit `speed` m/s bis `radius` m; durch je `gaps` Lücken von `gapDeg` Grad kommt man hindurch, beim zweiten Ring um `rotateEach` Grad versetzt; `firstDelay` s Schonfrist je Phase |

`initialCd` = s bis zur ersten Verfügbarkeit nach dem Erscheinen. Alle Ansagen dauern mindestens 0,75 s; geprüft in `tests/unit/sim/ai/ngplus.test.ts`.

### (c) Boss-Mechaniken, Phasenskripte, Arena-Zustände

#### E-C1 `vr_rueckenventile` (früher `weak_point`) – Gezeitenwächter, beide Phasen

Params `weak_arc` (100°), `weak_dir` (180° = Rücken), `weak_mul` (1,35). Treffer, deren Angreifer im Bogen
`weak_arc` um (Blickrichtung + `weak_dir`) steht, werden mit `weak_mul` multipliziert (Anzeige „Schwachstelle“,
VFX `hit_fire_steam`). Solo identisch: `turnRate` 110°/s lässt Umlaufen in den Recover-Fenstern zu. Kein
Arena-Wechsel.

**Umgesetzt:** `mechanics.ts`; die Trefferzone selbst ist ein kleiner additiver Haken im gemeinsamen Schadenscode
(`AiState.weakHalf/weakDir/weakMul`), den auch der Korallenkoloss nutzt. VFX `weak_hit` statt `hit_fire_steam`.

#### E-C2 `vr_becken_zyklus` (früher `arena_hazard_cycle`) – Gezeitenwächter, Phase 2

Params `hazardCycle_period` (7 s), `hazardCycle_warn` (1,5 s), `hazardCycle_active` (1 s), `hazardCycle_coeff`
(0,9; ersetzt `coeff` der HazardDef). Alle `period` s wird **eines** der drei Becken (`basin1…3`,
HazardInst `hz_electrified_water`) nach den Regeln von `electrified_water` ausgelöst: reihum, jedes zweite Mal
das Becken mit den meisten Spielern. Im Zustand `gw_abgelassen` ruht der Zyklus. Solo identisch.

**Umgesetzt:** `mechanics.ts`. Keine Abweichung (eigene id, damit das gemeinsame Skript unverändert bleibt).

#### E-C3 `vr_zwei_raeder` – Gezeitenwächter, Phase 2 (Koop-Pflichtmechanik)

Params `raeder_window` (3 s), `raeder_vulnerable` (6 s), `raeder_damageTaken` (+60 %), `raeder_cooled` (−30 % bei Hochwasser), `raeder_cooldown` (14 s),
`raeder_echoTime` (20 s).

- Zwei `lever` an `wheel1`/`wheel2` (diagonal gegenüber auf den trockenen Stegen, Darstellung `vr_sluice_wheel`).
- Wird ein Rad gedreht, leuchtet es `raeder_window` s. Wird das zweite in dieser Zeit gedreht → **Erfolg**:
  Arena-Zustand `gw_abgelassen` für `raeder_vulnerable` s (Wasser läuft ab, Becken leer, keine Pulse); der
  Wächter überhitzt: Animation `stunned`, handlungsunfähig, `damageTaken` + `raeder_damageTaken`.
  Danach 2 s Vorwarnung, zurück zu `gw_hochwasser`, Räder `raeder_cooldown` s gesperrt.
- Fehlversuch: Das Rad springt zurück, keine Strafe.
- **Solo-Ersatz (Seelenecho):** Ist nur ein Spieler am Leben oder im Spiel, hinterlässt das Drehen ein Echo,
  das dieses Rad `raeder_echoTime` s gedreht hält; das zweite Rad in dieser Zeit = Erfolg.

**Umgesetzt:** `mechanics.ts`. **Abweichung:** Solange das Hochwasser steht, kühlt es ihn (`raeder_cooled`: Buff „Vom
Wasser gekühlt“, 30 % weniger Schaden). Ohne diesen Zusatz lohnte sich der Weg zu den Rädern in Messungen nicht.
Der Kampf bleibt ohne Räder gewinnbar, dauert aber länger.

#### E-C4 `vr_unter_wasser` – Dame Irmeline, Phase 2 (Koop-Pflichtmechanik)

Params `unterWasser_freeHits` (5), `unterWasser_freeDamagePct` (1,2 % ihrer max. LP), `unterWasser_soloDashes`
(3), `unterWasser_soloCostPct` (15 % max. LP), `unterWasser_stagger` (2,5 s), `unterWasser_maxInterval` (30 s).

- Verwaltet den Griff, den das Muster `vr_hold_under` beginnt. Wurde `unter_wasser` in Phase 2 seit
  `unterWasser_maxInterval` s nicht eingesetzt, ist es der nächste Angriff.
- **Befreiung im Koop:** Der Partner landet `unterWasser_freeHits` direkte Treffer auf Irmeline **oder**
  verursacht während des Griffs `unterWasser_freeDamagePct` ihrer max. LP – was zuerst eintritt. Das Opfer ist
  frei (1 s unverwundbar), Irmeline `unterWasser_stagger` s benommen (`stunned`, Schadensfenster).
- **Solo-Ersatz:** Ist kein handlungsfähiger Partner da (Solo oder Partner kampfunfähig), befreit sich das
  Opfer durch `unterWasser_soloDashes`-maliges Drücken der Ausweichtaste (Fortschritt im HUD); das kostet
  `unterWasser_soloCostPct` der max. LP (nicht tödlich, mindestens 1 LP bleibt). Benommenheit dann 60 %.
- Kein Arena-Wechsel (bleibt `hd_schlaflied`).

**Umgesetzt:** `mechanics.ts` (Taktung), `patterns_wardens.ts` und `boss_ai.ts` (Befreiung). Keine Abweichung.

#### E-C5 `vr_bittstellermarken` – Der letzte König, Phase I (Koop-Pflichtmechanik)

Params `siegel_holdTime` (3 s), `siegel_openTime` (12 s), `siegel_relockWarn` (2 s), `siegel_echoTime` (20 s),
`siegel_damageTaken` (+60 % im offenen Fenster), `seatedPhases` (1).

- Der König sitzt (`seatedPhases`: in Phase 1 bewegt er sich nicht) und ist durch das **Thronsiegel**
  unverwundbar (Status `invulnerable`, Kuppel-VFX `shield_holy_seal`).
- Zwei `plate` an `plate1`/`plate2` vor dem Podest. Stehen auf **beiden** Platten `siegel_holdTime` s lang
  ununterbrochen Spieler (Fortschrittsring auf beiden; Verlassen setzt zurück) → Siegel bricht:
  `siegel_openTime` s angreifbar, König 1,5 s `stunned`, danach greift er vom Thron aus weiter an.
  `siegel_relockWarn` s vor Ablauf flackert die Kuppel, dann schließt sie sich. Wiederholt sich, bis Phase II
  beginnt (≤ 75 % LP); dann erlöschen Siegel und Platten.
- Nur Spieler zählen auf den Platten. `erlass` deckt nie beide Platten (E-A3).
- **Solo-Ersatz (Seelenecho):** Wer 1 s auf einer Platte steht, hinterlässt ein Echo, das sie
  `siegel_echoTime` s hält; danach 3 s auf der anderen stehen.

**Umgesetzt:** `mechanics.ts`. **Abweichung:** Im offenen Fenster nimmt er `siegel_damageTaken` mehr Schaden (sonst
zog sich Phase I in den Messungen zu lange hin). Allein erklärt nach 5 s eine Ansage das Seelenecho.

#### E-C6 `vr_schleusenraeder` – Der letzte König, Phase III (Koop-Pflichtmechanik)

Params `raeder_window` (3 s), `raeder_drainTime` (10 s), `raeder_groundedDamageTaken` (+40 %),
`raeder_echoTime` (20 s).

- Zwei `lever` an `wheelN`/`wheelS` (Mitte der Längsseiten, je auf einem trockenen Steg). Scharf nur, solange
  `blitzleitung` vorwarnt oder läuft (Räder leuchten).
- Beide innerhalb von `raeder_window` s gedreht, bevor `blitzleitung` endet → **Erfolg**: `blitzleitung` endet
  sofort, Arena-Zustand `lk_abgelassen` für `raeder_drainTime` s; der König ist **geerdet**: 2 s `stunned`,
  `damageTaken` + `raeder_groundedDamageTaken`; in dieser Zeit nur `zepterhieb`, `kronenklingen`, `gnadenstoss`.
  Danach 3 s Vorwarnung und zurück zu `lk_flut`.
- Kein Erfolg: `blitzleitung` läuft voll durch; sonst keine Strafe.
- **Solo-Ersatz (Seelenecho):** Ein Rad kann in Phase III jederzeit vorgedreht werden; das Echo hält
  `raeder_echoTime` s. Das zweite Rad während `blitzleitung` = Erfolg.

**Umgesetzt:** `mechanics.ts`, Angriffsauswahl in `boss_ai.ts`. Keine Abweichung.

#### E-C7 `vr_plattformen` – Der letzte König, Phase III

Params `plattform_count` (6), `plattform_leaving` (2), `plattform_leaveFromDifficulty` (2 = Albtraum),
`plattform_speed` (1,5 m/s).

- Sechs Plattformen (`plat1…6`, je 5 × 5 m) bleiben in `lk_flut` trocken. Wer darauf steht, ist vor
  `blitzleitung` sicher, aber nicht vor den übrigen Angriffen.
- Ab `order ≥ plattform_leaveFromDifficulty` werden `plattform_leaving` Plattformen (`plat3`, `plat4`) zu Flößen
  (`hz_moving_platform`): alle 12 s fahren sie mit `plattform_speed` zwischen zwei Haltepunkten (1 s Vorwarnung),
  auch während `blitzleitung`. Das Wasser der Halle ist kein Tiefwasser – wer herunterfällt, steht im Wasser.
- Solo unverändert.

**Umgesetzt:** `mechanics.ts`, `gen/arenas.ts`. **Abweichung:** Die Flöße pendeln 3 m nach Westen und 4 m nach Osten um
ihren Platz (Takt 12 s).

#### E-C8 `vr_kleiner_stuhl` – Der letzte König, Phase IV (nur NG+, optional laut Brief §9.3)

Params `stuhl_radius` (3,5 m), `stuhl_holdTime` (10 s). Außerhalb der Ewigen Finsternis inaktiv.

- Stehen alle lebenden Spieler im Umkreis `stuhl_radius` um `chair` und greifen nicht an, hört der König auf
  anzugreifen (`idle`, geht langsam zum Thron); Fortschrittsring am Stuhl. Nach `stuhl_holdTime` s endet der
  Kampf als Sieg (gleiche `deathCutscene`, Beute, Flags). Ein Angriff oder Verlassen setzt zurück; nach 1 s
  kämpft er weiter.
- **Immer gültig (alle Schwierigkeiten):** Der kleine Stuhl ist ein unverwundbares Prop in einer trockenen
  Luftblase. Kein Angriff des Königs zielt auf ihn oder durch ihn: Zielpunkte liegen mindestens
  `chair_avoidRadius` m entfernt, Strahl- und Laufrichtungen halten `chair_avoidArc` Grad Abstand zur Richtung
  des Stuhls (sonst anderes Ziel oder anderer Angriff).

**Umgesetzt:** `mechanics.ts` (alternatives Ende, Umgebungsereignis `lk_stuhl_ende`), Sperrregel in `util.ts`
(`clearOfChair`), `patterns*.ts` und `boss_ai.ts`. **Abweichung:** `kronenregen` streut mit dem gemeinsamen Muster
`mortar` und kennt die Sperrzone nicht; der Stuhl ist unverwundbar, es bleibt eine rein optische Lücke.

#### Phasenskripte (`BossPhaseDef.onEnter.script`)

| Kennung | Skript | Ablauf (Boss währenddessen unverwundbar, Dauer = `onEnter.duration`) |
|---|---|---|
| E-C9 | `vr_flood_arena` | Wächter läutet (`roar`), Wasser steigt in 3 s von `gw_niedrigwasser` auf `gw_hochwasser`; Räder werden aktiv |
| E-C10 | `vr_schlaflied_beginn` | Irmeline sinkt ins Spiegelwasser und taucht in der Mitte auf; lebende Ehrenwachen verneigen sich und versinken (ohne Beute); Licht dimmt auf `hd_schlaflied` |
| E-C11 | `vr_koenig_erhebt_sich` | Thronsiegel zerspringt, Platten versinken, der König steht auf (ab jetzt beweglich), Wasser steigt auf Kniehöhe (`lk_knietief`) |
| E-C12 | `vr_schleusenbruch` | Die Schleusentore an beiden Längsseiten brechen; Hochwasser (`lk_flut`) in 4 s; alle Beschworenen werden fortgespült (ohne Beute); Plattformen werden hervorgehoben |
| E-C13 | `vr_krone_ablegen` | Er nimmt die Krone ab und legt sie auf den Thron (Modellvariante ohne Krone); Wasser sinkt auf Knöchelhöhe (`lk_vater`); Licht bis auf das Sonnenglas am kleinen Stuhl gedimmt |

**Umgesetzt:** `mechanics.ts` (E-C9 … E-C13).

#### E-C14 Arena-Zustände

| Zustand | Arena | Wirkung |
|---|---|---|
| `gw_niedrigwasser` | `arena_gezeitenwaechter` | Kammerboden trocken (`FloorAlt`), drei flache Becken (`Water`, nur `wet`), Bahnen inaktiv |
| `gw_hochwasser` | 〃 | gesamter Kammerboden gilt als Wasser (−30 % Tempo, `wet`), Becken elektrisierbar, Stege trocken |
| `gw_abgelassen` | 〃 | alles trocken, Becken leer, kein Zyklus (6 s, nur über E-C3) |
| `hd_spiegelwasser` | `arena_ertrunkene_hofdame` | Spiegelwasser in der Mitte (`Water`, ohne Verlangsamung), Rand trocken, hell |
| `hd_schlaflied` | 〃 | der ganze Saal knöcheltief (`Water`), Dunkelheit 0,35, Lampen auf 40 % |
| `lk_audienz` | `arena_letzter_koenig` | Wasser knöcheltief (`Water`, `wet`, kein Tempoverlust), Siegel aktiv, Platten aktiv |
| `lk_knietief` | 〃 | Wasser knietief: −10 % Tempo auf Wasserzellen; Plattformen ragen sichtbar heraus |
| `lk_flut` | 〃 | Hochwasser: −30 % Tempo, `wet`; nur Plattformen, Podest, Radstege, Stuhlblase trocken; Räder vorhanden |
| `lk_abgelassen` | 〃 | 10 s: alle Wasserzellen verhalten sich wie `Floor` (kein `wet`, kein Tempoverlust, kein Strom) |
| `lk_vater` | 〃 | wie `lk_audienz`, gedimmt, Krone liegt auf dem Thron, Plattformen bündig |

**Umgesetzt:** `arena_water.ts` (Flächen, Pegel, Tempo, Dunkelheit; Umgebungsereignis `env` mit der Zustands-id).
Das Wasser breitet sich ringweise aus, statt auf einmal umzuspringen.

### (d) Gefahren-, Effekt- und Modifikator-Skripte

Gefahren-Schadenseinheit: der stufenskalierte Basiswert der Sim für Umgebungsschaden (Vorschlag: `damage` eines
Standard-Nahkämpfers der Raumstufe). `coeff` multipliziert diese Einheit; `*Pct` sind Anteile der max. LP.

| Kennung | HazardDef | Skript | Regeln und Parameter |
|---|---|---|---|
| E-D1 | `hz_current` | `vr_current` | HazardInst = Rechteck (`r`/`h`/`rot`), `dir` = Fließrichtung. Alle Einheiten am Boden, deren Mittelpunkt in der Bahn liegt, erhalten `speed` m/s in `dir` zusätzlich. `flyingImmune` 1: Fliegende ausgenommen. `dashImmune` 1: während des Dashs kein Schub. Geschosse unberührt. `flipWithSluice` 1: Dreht jemand das `lever` des Raums (Schleusenrad), kehren alle Bahnen nach `flipWarn` s Vorwarnung (Pfeile blinken) die Richtung um. Schub in Pit → Sturzregel. Trifft Gegner |
| E-D2 | `hz_flood` | `vr_flood` | Eine Instanz je Raum; ihr Rechteck ist der flutbare Bereich. Zyklus `period` s, davon `highTime` s Hochwasser; `warn` s vor jedem Wechsel Pegelglocken (`sfx_vr_flood_bell`) und Wasserlinien-Telegraph (Stil `hazard`); `startHigh` 1 = beginnt mit Hochwasser. Bei Hochwasser gilt im Bereich: `FloorAlt` (= Tiefgrund) wirkt wie Wasser mit `slow` (−30 % Tempo) und `wet` (`wetDuration`); `Bridge` (= Furt) ist überspült und unpassierbar – wer darauf steht, wird beim Wechsel ohne Schaden auf die nächste trockene Zelle geschoben. Gegner werden nicht gebremst (`affectsEnemies: false`), nutzen das Hochwasser aber als Wasser (E-K8). Der Renderer erhält den Pegel als Umgebungsereignis |
| E-D3 | `hz_moving_platform` | `vr_moving_platform` | HazardInst: `x`/`y` = erster Haltepunkt, `r` = halbe Kantenlänge (sonst `halfSize`), `dir` = Schienenrichtung, `h` = Schienenlänge, `phase` = Versatz. Ablauf: `dockTime` s halten → mit `speed` fahren → `dockTime` s halten → zurück; `departWarn` s vor Abfahrt blinken die Schienenlampen. Die Plattform ist begehbar (wie `Bridge`) und trägt Einheiten mit. Wer über Pit ohne Plattform gerät: Sturzregel mit `fallDamagePct`, `resetInvuln`. Bodengegner betreten Plattformen nicht |
| E-D4 | `hz_electrified_water` | `vr_electrified_water` | HazardInst deckt ein Becken aus Wasserzellen. Zyklus `period` s (Versatz `phase`): Ruhe → `warn` s Vorwarnung (Telegraph `hazard` auf den Wasserzellen, `vr_pipe_conduit` funkt) → `active` s aktiv: alle `tick` s Blitzschaden `coeff` × Einheit auf alle im Becken stehenden Einheiten, × (1 + `wetBonus`) bei `wet`; `shock` mit `shockChance` für `shockDuration` s. Quelle trägt Tag `hazard` (keine zusätzliche `wet_lightning`-Interaktion). Trifft Gegner. Nie sind alle Becken eines Raums gleichzeitig aktiv (Generator versetzt `phase`) |
| E-D5 | `hz_deep_water` | `vr_deep_water` | Eine Instanz je Raum mit Pit-Zellen; legt die **Sturzregel** fest: Eine nicht fliegende Einheit über Pit ohne Plattform verschwindet `resetDelay` s (Platscher), verliert `fallDamagePct` der max. LP (Spieler; nicht tödlich, mindestens 1 LP) bzw. `enemyDamagePct` (Gegner; Wächter/Boss immun und nicht hineinschiebbar), erscheint auf der nächsten begehbaren Zelle mit mindestens 1,5 m Randabstand und ist `resetInvuln` s unverwundbar. Fliegende ignorieren Pit |

| Kennung | Skript | Art | Regeln |
|---|---|---|---|
| E-D6 | `vr_discharge_if_water` | Effekt (`onDeath` der Laternenqualle) | Args `zone`, `radius`, `duration`, `delay`, `coeff`. Stirbt die Qualle über Wasser (E-K8), erscheint `delay` s lang ein Kreis-Telegraph (`radius`), danach die Zone `zone` (`duration` s, Tick mit `coeff`) – einmalig. Über trockenem Boden passiert nichts |
| E-D7 | Zonen-Tag `water_only` | Zonenregel (`vr_charged_water`) | Die Zone wirkt nur auf Einheiten, die auf Wasser stehen (E-K8); ihre Darstellung wird auf Wasserzellen beschnitten. Sie trifft **beide Seiten** (Spieler und Gegner), wenn sie von einem Prop oder einer Gefahr stammt, sonst nur die Gegner des Besitzers |
| E-D8 | `vr_mod_spring_tide` | Modifikator `mod_vr_springflut` | `forceFlood` 1: jeder Kampf-/Eliteraum erhält eine `hz_flood`-Instanz; `floodPeriodMul` × `period`; `highTimeMul` × `highTime`; `extraCurrentLanes` zusätzliche `hz_current`-Bahnen je Raum mit Wasser. Dazu `enemySpeedMul` 1,1 aus den Daten |
| E-D7b | `vr_charged_tick` | Effekt (Zonen-Tick von `vr_charged_water`) | Setzt E-D7 um: `side` `foe` trifft die Gegner des Besitzers, `own` die eigene Seite, solange die Zone keinen Besitzer hat; beide nur auf Wasser. `shockChance` |
| E-D9 | `vr_mod_live_wires` | Modifikator `mod_vr_blanke_leitungen` | `pulsePeriodMul` × `period` aller `hz_electrified_water`; `extraBasins` zusätzliche elektrisierte Becken je Raum mit Wasser; jeder Gegner entlädt sich beim Tod mit Wahrscheinlichkeit `deathDischargeChance`: Kreis-Telegraph `deathDischargeDelay` s, Radius `deathDischargeRadius`, Blitzschaden `deathDischargeCoeff` × Gegnerschaden. Dazu `res_lightning +0,25` für Gegner aus den Daten |

**Umgesetzt:** `hazards.ts` + `water.ts` (E-D1 … E-D5), `effects.ts` (E-D6 … E-D9). **Abweichungen:**
Strömung und Strom sind eigene Skripte, weil die gemeinsamen weder Schleusenrad, Sturzregel noch Beckentakt kennen.
Das Schleusenrad ist nur im Kampf bedienbar. Bodengegner laufen auf Flöße, wenn sie anlegen, und werden mitgetragen.
Reguläre Gegner verlieren durch Strom mindestens 8 % ihrer max. LP (die Einheit ist auf Spieler geeicht). Hochwasser
bremst **insgesamt** 30 % (Engine-Wasser 18 % eingerechnet).

### (e) KI-Bedarf je Gegner (über den Archetyp hinaus)

Gemeinsame `ai.params` (Namen der Archetypen): `aggro` (m), `min`/`max` (Distanzhalter), `turnRate` (Grad/s).
In der Tabelle stehen teils noch die ursprünglichen Namen; umgesetzt sind sie als `protectRadius`, `blockArc`,
`blockReduce` (Muschelritter), `min`/`max` (Harpunier, Qualle, Weberin, Läuter, Koloss), `threshold` am Heilstrahl und
`max` an den Läuten-Angriffen (`maxMinions`).

| Kennung | Gegner | Archetyp | Zusätzlicher Bedarf |
|---|---|---|---|
| E-E1 | `vr_schlickkriecher` | `chaser` | `surround` 1: verteilt sich um das Ziel statt Schlange zu stehen. `drySpeedMul` 0,7: auf trockenem Boden 30 % langsamer. `retreatAfterHit` s: weicht nach dem Biss kurz zurück |
| E-E2 | `vr_ertrunkener_gardist` | `chaser` | `holdFormation` 1: mehrere Gardisten rücken in Linie vor (seitlicher Abstand 2 m) und decken Fernkämpfer hinter sich |
| E-E3 | `vr_muschelritter` | `guardian` | Frontalschild: Treffer aus dem Bogen `shieldArc` vor ihm werden um `frontalReduction` gemindert (Abpraller-VFX), auch Geschosse. Dreht sich mit `turnRate` – Umlaufen muss möglich bleiben. `guardRadius`/`protectAllies`: stellt sich zwischen Spieler und den nächsten Verbündeten der Kategorien ranged/caster/summoner/support. `lightningArmorPierce` 0,5: Blitzschaden ignoriert 50 % seiner Rüstung (der Schild mindert Blitz von vorn trotzdem) |
| E-E4 | `vr_harpunier` | `kiter` | `strafe`, `repositionCd`: wechselt nach jedem Schuss die Stellung, bevorzugt Stege und Brücken jenseits von Wasser. Kein Nahkampf: unter `fleeRange` flieht er nur. Seil kappen: E-B15 |
| E-E5 | `vr_laternenqualle` | `support` | `flying`. `followAllies`: bleibt 4–7 m hinter dem verwundetsten Verbündeten; heilt nur Ziele unter `healThreshold`. `hoverOverWater` 1: parkt bevorzugt über Wasser/Tiefwasser, aber nie weiter als 3 m von einer begehbaren Zelle (Nahkämpfer erreichen sie am Rand). `onDeath`: E-D6 |
| E-E6 | `vr_gezeitenweberin` | `caster` | `interruptible` 1: ein Treffer ≥ 5 % ihrer max. LP während eines Windups bricht den Zauber ab, `interruptStagger` s Benommenheit. `frostSilence`/`frostSilenceIcd` (Tag `orb_freezes`): ein Frosttreffer oder `chill` belegt sie `frostSilence` s mit `silence`, höchstens alle `frostSilenceIcd` s; Darstellung: Kugel gefroren |
| E-E7 | `vr_glockenlaeuter` | `summoner` | `hideBehindAllies`. `seekWater`/`waterRange`: sucht eine Stellung, von der Wasser in `waterRange` liegt; ohne Wasser bleiben ihm nur `glockenschlag` und Flucht. `maxMinions`: Obergrenze über beide Läuten-Angriffe. Beschworene geben keine Beute und 25 % XP |
| E-E8 | `vr_aalschatten` | `burrower` | Zustände: *abgetaucht* (nicht anvisierbar, nur Schatten-Decal `vr_eel_shadow`, Tempo × `submergedSpeedMul`, höchstens `submergeTime` s) → `auftauchen` (Ziel: Spieler mit dem geringeren LP-Anteil, `targetWeaker`) → *offen* für `exposedTime` s (= `recover`, verwundbar, greift nicht an) → `entladung` beim Abtauchen (`submergeAfter`). `waterOnly` 1: abtauchen nur auf Wasser; auf trockenem Boden bleibt er oben und nutzt `schnappen` (`dryOnly`) |
| E-E9 | `vr_korallenkoloss` | `charger` | `chargeMinRange`. Kritische Zone: Treffer aus dem Bogen `weakArc` **vor** ihm zählen mit `weakMul` (Sonnenglas-Kern, Tag `weak_front`). `wallStun` nach `sturmlauf` (E-B5); der Sturmlauf zerstört zerstörbare Props auf dem Weg |
| E-E10 | `vr_mb_gezeitenwaechter` | `boss` | bleibt im Kammerboden (betritt die Stege nicht); Angriffe mit Reichweite erreichen die Stege. Während `gw_abgelassen` handlungsunfähig |
| E-E11 | `vr_mb_ertrunkene_hofdame` | `boss` | schwebt (rein optisch, `flying` ist aus); `preferredRange` 6: hält mittlere Distanz, kommt für `schleierpeitsche` heran. Rückkehrende Fächerklingen fliegen zu ihrer **aktuellen** Position |
| E-E12 | `boss_letzter_koenig` | `boss` | `seatedPhases` 1; Stuhl-Sperrregel (E-C8, `chair_*`); `gnadenstoss` wählt den Spieler mit **mehr** LP; in Phase IV keine Beschwörungen, Zielwechsel alle 2 Angriffe („erratisch“); geerdet/abgelassen: nur die in E-C6 genannten Angriffe |

**Umgesetzt:** `enemies.ts` (E-E1 … E-E9), `boss_ai.ts` (E-E10 … E-E12), gebunden über
`src/sim/enemies/scripts.ts`. **Abweichungen:**

- E-E3: `lightningArmorPierce` entfällt – Blitz ignoriert Rüstung in der Engine ohnehin.
- E-E4: Stellungswechsel macht der Archetyp `kiter`; „jenseits von Wasser“ gilt für den Eintrittspunkt (E-F7).
- E-E6: Die Stille ist eine Angriffssperre (`gcd`), kein sichtbarer Status `silence`; Text „Kugel gefroren!“.
- E-E7: Beschworene geben 25 % XP (gemeinsame Regel für alle Beschwörer, zusammen höchstens die XP des Rufers).
- E-E11: „hält 6 m Distanz“ über `min`/`max` der Boss-KI.

### (f) Raumgenerator `gen_versunkenes_reich`

Zellgröße 1 m. Tile-Arten: `Floor` (Muschelkalk-Pflaster, Stege), `FloorAlt` (Tiefgrund/Läufer/Gitterrost –
flutbar, siehe E-D2), `Wall`, `Pit` (Tiefwasser), `Water` (seichtes Wasser, `wet`), `Bridge` (Brücken, Furten,
Plattformen). `Ice`, `Sand`, `Lava`, `Cracked` kommen nicht vor. Jeder Raum mit Pit erhält eine
`hz_deep_water`-Instanz. Alle Ausgänge sind auf trockenem Weg oder durch seichtes Wasser erreichbar – nie nur
über eine Plattform (Plattformen führen zu Abkürzungen, Truhen und Flanken).

**E-F1 Themenwahl.** `vr_exp1`: `vr_kronschleusen` 60 %, `vr_ertrunkene_gassen` 40 %. `vr_exp2`:
`vr_ertrunkene_gassen` 25 %, `vr_hofgaerten` 45 %, `vr_kanalwerk` 30 %. `vr_exp3`: `vr_kanalwerk` 30 %,
`vr_hofgaerten` 15 %, `vr_thronhalle` 55 % (die letzten drei Ebenen immer `vr_thronhalle`).
Freie Expeditionen: alle fünf gleich gewichtet.

| Kennung | Thema | Layout-Grammatik | Gefahren | Props | Licht / Wetter |
|---|---|---|---|---|---|
| E-F2 | `vr_kronschleusen` | langgestreckte Räume 44–52 × 20–28. Zwei bis drei parallele Stege (`Floor`, 4–6 m breit), dazwischen Kanäle: seicht (`Water`, 3–5 m) oder tief (`Pit`, 6–10 m). Über jeden Kanal 1–2 `Bridge` (2–3 m breit). `FloorAlt` als Gitterrost-Streifen. Dammwände mit Strebepfeilern (`Wall`) | `hz_current` in 60 % der seichten Kanäle (Rechteck = Kanal, `dir` längs); ein `lever` (Schleusenrad) je Raum mit Strömung; `hz_moving_platform` über Tiefkanälen: 0–1 (`vr_exp1`), bis 2 (`vr_exp3`) | `vr_sluice_wheel` an Wänden neben Strömungen, `vr_pipe_conduit`, `vr_bridge_rail` an Brückenkanten, `vr_sunglass_lamp` alle 8–10 m, eine `vr_bell` (Pegelglocke), `vr_amphora`, `vr_kelp` an Kanalrändern | `drizzle` oder `mist_lake`; Dunkelheit 0 |
| E-F3 | `vr_ertrunkene_gassen` | Straßenraster 32–44 × 24–32: 2–3 Gassen (`Water`, 5–6 m breit) zwischen Häuserblöcken (`Wall`, 6–10 m); Kais (`Floor`, 2 m) an einer Gassenseite; ein breiter Kanal (`Pit`) mit 1–2 `Bridge` in 40 % der Räume | `hz_flood` in 50 % (Gassen als `FloorAlt`-Tiefgrund statt `Water`); `hz_current` in einer Gasse (30 %) | `vr_boat_wreck` 2–4 als Deckung im Wasser, `vr_bridge_rail`, `vr_sunglass_lamp`, `vr_amphora`-Gruppen, `vr_treasure_coffer` in jedem vierten Raum, `vr_hollow_courtier` 2–5 an Hauswänden, `vr_banner_elar`, `vr_shell_heap`, `vr_kelp` | `still_rain` oder `drizzle`; Dunkelheit 0 |
| E-F4 | `vr_hofgaerten` | organisch, 36–48 × 28–36: Wege (`Floor`) zwischen Rasenflächen (`FloorAlt`), 2–4 Teiche (`Water`, Radius 3–6 m), optional ein tiefer Teich (`Pit`) mit `Bridge`. Korallenhecken als Reihen von `vr_coral_cluster` (zerstörbar) und kurze `Wall`-Stücke | `hz_flood` in 40 % (Rasen = Tiefgrund); ab `vr_exp2` ein Teich als `hz_electrified_water` in 25 % | `vr_statue_coral` 3–6, `vr_bronze_statue` 1–3, `vr_coral_cluster` 6–12, ein `vr_fountain_dry` im Zentrum, `vr_bench_court` 2–4, `vr_kelp`, `vr_shell_heap`, `vr_sunglass_lamp` | `caustics` oder `mist_lake`; Dunkelheit 0 |
| E-F5 | `vr_kanalwerk` | rechtwinklig, 28–40 × 20–28: Laufstege (`Floor`), 2–4 Becken (`Water`, 6 × 6 bis 10 × 8), Verbindungskanäle (`Pit`) mit `Bridge`. In `vr_exp1/2` verbindet ein beckenfreier Weg alle Ausgänge; in `vr_exp3` darf ein Becken auf dem Weg liegen | jedes Becken eine `hz_electrified_water`-Instanz mit versetzter `phase`; `hz_current` in Verbindungskanälen (seichte Variante); optional ein Hubboden (`hz_moving_platform`) | `vr_pipe_conduit` an jeder Beckenecke (markiert elektrisierbare Becken), `vr_sunglass_capacitor` 2–4 an Beckenrändern, `vr_sluice_wheel`, `vr_sunglass_lamp`, `vr_bridge_rail` | kein Regen, `caustics`; Dunkelheit 0,3 (Sichtradius 11 m) |
| E-F6 | `vr_thronhalle` | symmetrische Palastsäle 36–48 × 24–30: Mittelachse mit Läufer (`FloorAlt`), Seitenschiffe hinter Säulenreihen, 30–50 % des Bodens knöcheltief (`Water`). Nur in `vr_exp3` | `hz_flood` in 60 % (Läufer und Mittelschiff = Tiefgrund); Seitenbecken als `hz_electrified_water` in 30 % | `vr_column_verdigris` alle 6 m in zwei Reihen (davon 20 % `vr_column_broken`), `vr_hollow_courtier` 10–20 in Reihen an den Wänden, `vr_chandelier_fallen` 1–2 in der Achse, `vr_bench_court`, `vr_banner_elar`, `vr_bell`, `vr_treasure_coffer` selten | `still_rain` (Tropfen von der Decke) oder `caustics`; Dunkelheit 0,15 |

**E-F7 Spawn-Regeln.** `vr_aalschatten` nur in Räumen mit ≥ 15 % Wasserzellen (flutbarer Tiefgrund zählt mit).
`vr_glockenlaeuter` startet höchstens 6 m von Wasser entfernt. `vr_korallenkoloss` nur in Räumen ≥ 32 × 24 und
nie in `vr_kanalwerk`-Räumen unter 34 m Länge. `vr_laternenqualle` nie allein (mindestens zwei andere Gegner).
`vr_harpunier` bevorzugt Positionen jenseits eines Kanals. `minStage` aus den Daten beachten.

**Umgesetzt (E-F1 … E-F7):** `gen/build.ts` (Generator, Themenwahl), `gen/themes.ts` (Quoten, Licht, Wetter),
`gen/kronschleusen.ts`, `gen/gassen.ts`, `gen/hofgaerten.ts`, `gen/kanalwerk.ts`, `gen/thronhalle.ts` (Grundrisse),
`gen/site.ts` (Ränder, Zusammenhang), `gen/dress.ts` (Ausstattung), `gen/hazards.ts`, Spawn-Regeln in `enemies.ts`.
**Abweichungen:** Räume sind größer als in der Tabelle (bis etwa 52 × 36), weil die Vorgabe „keine leeren
Rechtecke“ Nebenräume, Nischen und Flankenwege verlangt; deshalb gilt für den Aal 15 % statt 25 % Wasser. Die
Ebenen 1 und 2 jeder Expedition haben keine Gefahren außer Tiefwasser. Jeder Kampfraum hat einen Blickpunkt, eine
unregelmäßige Außenkante, zerstörbare Gruppen und meist einen Fund.

**E-F8 Staging nach Raumtyp.**

| Raumtyp | Staging |
|---|---|
| `start` | Bootssteg: 24 × 16, `Floor`-Steg in seichtem Wasser, ein `vr_boat_wreck`, zwei `vr_sunglass_lamp`; keine Gefahren |
| `combat` | Thema laut E-F2…F6; Gefahrenquote wie dort |
| `elite` | wie `combat`, mindestens 36 × 24, genau eine Gefahr mehr als die Themenquote, ein `vr_sunglass_capacitor` in Reichweite der Mitte |
| `treasure` | trockengelegte Kammer mit `caustics`; Truhe auf einer Insel, die nur bei Niedrigwasser (`hz_flood`, beginnt hoch) oder über einen Hubboden erreichbar ist; `vr_treasure_coffer` × 2, `vr_amphora` × 4 |
| `merchant` | Quendels Kahn: `vr_boat_wreck`-Variante am Kai, zwei Lampen, keine Gefahren, kein Regen |
| `event` | laut `EventRoomDef.staging` des Story-Pakets: `herald_post` (Heroldspodest auf einem Platz, leere Bänke aus `vr_bench_court`), `well_sunken` (`vr_fountain_dry` in einem Teich, trockengelegt mit `caustics`), `nursery_ruin` (siehe `story`), `sluice_wheel` (Steg mit einem `vr_sluice_wheel` als `lever`, daneben ein Kanal mit `hz_current`), `banquet_sunken` (lange Tafel aus `vr_bench_court`, sitzende `vr_hollow_courtier`, `vr_chandelier_fallen`), `lantern_quay` (Kai mit einer einzelnen `vr_sunglass_lamp`, sonst dunkel: Dunkelheit 0,4); neutral: kleiner Platz mit `vr_fountain_dry` |
| `shrine` | runde Kapelle 24 × 24, Schrein auf trockenem Podest in einem flachen Teich, vier `vr_bell` |
| `secret` | hinter `secret_wall` in Hauswand/Dammwand: überflutete Schatzkammer, `vr_treasure_coffer`, ein `vr_sunglass_capacitor` als Falle |
| `challenge` | Kanalwerk-Arena 32 × 24 mit vier Becken im Wechseltakt (`phase` 0 / 1,5 / 3 / 4,5) und Wellen von Gegnern |
| `rest` | trockene Wachstube: `campfire_rest`, zwei `vr_bench_court`, `vr_banner_elar`; durch ein Fenster der See |
| `puzzle` | Doppel-Schleuse: zwei `lever` (Schleusenräder) auf gegenüberliegenden Stegen kehren zwei `hz_current`-Bahnen um; nur wenn beide innerhalb von 3 s gedreht werden, trägt die Strömung ein Floß (`hz_moving_platform`) zur Truhe. Solo: Seelenecho (20 s) |
| `story` | Stagings des Story-Pakets: `flooded_plaza` (Platz mit Pegelglocken, Heroldspodest), `nursery_ruin` (halb geflutetes Zimmer 24 × 16, Wandzeichnung an der Nordwand, kein Kampf), `throne_antechamber` (Säulensaal, Hofstaat als `vr_hollow_courtier`), `archive_flooded` (Regalreihen als `Wall`, Lesepult trocken), `throne_hall` (= `arena_letzter_koenig` ohne Kampf, Tag `chair`), `vision` (leere, helle Variante der Thronhalle ohne Wasser) |
| `miniboss` | `arena_gezeitenwaechter` bzw. `arena_ertrunkene_hofdame` |
| `boss` | `arena_letzter_koenig` |

**Umgesetzt (E-F8):** `gen/calm.ts` (Start, Schatz, Händler, Schrein, Herausforderung, Rast, Rätsel), `gen/story.ts`
(Ereignis- und Story-Stagings), Rätsellogik `puzzle.ts` (Variante `sluice`). **Abweichung:** Beim Rätsel steht die
Truhe hinter einem Tor, das sich mit den Rädern öffnet; das Floß führt zu einer Insel mit Kronkassetten. So
bleibt die Belohnung ohne Floßfahrt erreichbar. Zu zweit wächst das Zeitfenster mit jedem Fehlversuch um 3 s
(höchstens 15 s), damit sich niemand festspielt.

**Kamera-Tags für die Zwischensequenzen des Story-Pakets** (in jeder Arena und jedem Story-Raum zu setzen):
`boss`, `center`, `exit` (Ausgang bzw. Blick in die Tiefe des Raums), `npc` (Standplatz von Emmerich bzw. dem
Laternenkind, 3 m neben `center`, in `arena_letzter_koenig` 2 m vor `chair`), `p1`, `p2` (= Spawns), `seal`
(nur `arena_letzter_koenig`: Fuß des Thronpodests, 26 | 14).

**E-F9 `arena_gezeitenwaechter`** – Schleusenkammer 30 × 24 (x nach Osten, y nach Süden, Außenwand 1 Zelle).

- Trockene Stege (`Floor`): Nordsteg y 1–4, Südsteg y 19–22, je volle Breite.
- Kammerboden (`FloorAlt`, flutbar): y 5–18. Darin drei Becken (`Water`, je 6 × 6): `basin1` x 5–10,
  `basin2` x 12–17, `basin3` x 19–24, jeweils y 9–14; je eine HazardInst `hz_electrified_water`
  (durch E-C2 gesteuert, sonst inaktiv), `vr_pipe_conduit` an den Beckenecken. Der Wächter ist gegen die
  Gefahren seiner Arena immun.
- Vier Strömungsbahnen (`hz_current`, inaktiv bis E-A1): `lane1` y 5–8 nach Osten, `lane2` y 15–18 nach
  Westen, `lane3` x 1–4 (y 5–18) nach Süden, `lane4` x 25–28 (y 5–18) nach Norden.
- `lever` + `vr_sluice_wheel`: `wheel1` (2,5 | 2,5), `wheel2` (27,5 | 21,5).
- Tags: `boss` und `center` (15 | 12), `wheel1`, `wheel2`, `basin1…3`, `lane1…4`, `exit` (15 | 1), `npc` (18 | 20).
  Spawns/`p1`, `p2` (13 | 21), (17 | 21).
- Dekor: sechs `vr_sunglass_lamp` auf den Stegen, zwei `vr_bell` an der Ostwand, `vr_bridge_rail` an den
  Stegkanten (mit je drei 3 m breiten Durchgängen).
- Zustände: E-C14. Wetter `drizzle` (offene Kammer), Dunkelheit 0.

**E-F10 `arena_ertrunkene_hofdame`** – Vorsaal 28 × 22, Ecken 4 m abgeschrägt.

- Rand (`Floor`, 3 m breit) trocken; Mitte Spiegelwasser (`Water`-Ellipse 20 × 14, ohne Verlangsamung).
- Sechs `vr_column_verdigris` (`tall`) auf einer Ellipse (Halbachsen 8 × 5) – Deckung gegen `wiegenlied`
  (`vr_lullaby_blade` prallt an Wänden und `tall`-Props ab; die rückkehrenden Klingen `vr_fan_blade` nicht).
- Tags: `boss` (14 | 8), `center` (14 | 11), `guard1` (4 | 11), `guard2` (24 | 11) (Türnischen der Ehrenwache),
  `door` (14 | 21), `exit` (14 | 1), `npc` (17 | 18). Spawns/`p1`, `p2` (12 | 19), (16 | 19).
- Dekor: acht `vr_hollow_courtier` an den Wänden, vier `vr_banner_elar`, vier `vr_sunglass_lamp`, zwei
  `vr_bench_court`. Wetter `caustics`.
- Zustände: E-C14.

**E-F11 `arena_letzter_koenig`** – Thronhalle 36 × 28 (x nach Osten = Thronseite).

- Thronpodest (`Floor`, erhöht): x 27–34, y 9–18; Thron/`boss` (32 | 14). `center` (17 | 14).
- Kleiner Stuhl: `chair` (31 | 21) in trockener Luftblase (Radius 2, `Floor`), unverwundbares Prop
  (Darstellung als Teil der Arena-Kulisse, siehe A-E7).
- Bittstellermarken (`plate`): `plate1` (22 | 10), `plate2` (22 | 18).
- Leitungen: `conduit1` (2 | 2), `conduit2` (34 | 2), `conduit3` (2 | 26), `conduit4` (34 | 26), je `vr_pipe_conduit`.
- Schleusenräder (`lever` + `vr_sluice_wheel`): `wheelN` (18 | 1,5), `wheelS` (18 | 26,5), je auf einem
  trockenen Steg 3 × 2 (`Floor`).
- Sechs Plattformen 5 × 5 (`FloorAlt`, Mittelpunkte): `plat1` (7 | 9), `plat2` (7 | 19), `plat3` (15 | 9),
  `plat4` (15 | 19), `plat5` (23 | 6), `plat6` (23 | 22). Flöße ab Albtraum: `plat3`, `plat4` pendeln in x
  zwischen 12 und 19.
- Übriger Boden: `Water` (Verhalten je Zustand, E-C14).
- Säulen (`vr_column_verdigris`, `tall`, Deckung gegen `zepterstrahl`): y 4 und y 24 bei x 5, 11, 19, 30.
- Hofstaat: je zwölf `vr_hollow_courtier` an Nord- und Südwand; Anker `court1…8` (x 6, 12, 24, 30 an beiden
  Längswänden) für `summon` mit `fromAnchors` und für E-A6.
- Eingang/`door` (1 | 14), `exit` = `door`, `npc` (29 | 21), `seal` (26 | 14). Spawns/`p1`, `p2` (4 | 12), (4 | 16).
- Wetter `still_rain`; Dunkelheit je Phase 0 / 0 / 0,2 / 0,4.

**Umgesetzt (E-F9 … E-F11):** `gen/arenas.ts`. **Abweichungen:** Alle Arenen sind um je 4 Zellen gewachsen (34 × 28,
32 × 26, 40 × 32) und um (+2 | +2) verschoben: Ringsum liegen Nischen, Pfeiler und Kapellen, damit keine Wand eine
gerade Linie ist. In den Koordinaten dieses Abschnitts: `plate1`/`plate2` (21,5 | 11) und (21,5 | 17), `wheel1`
(3,5 | 3,2), `wheel2` (26,5 | 20,8), `wheelN` (18 | 2,2), `wheelS` (18 | 25,8), `boss` des Königs (31 | 14).

---

## Art-Anforderungen

### Materialsprache und Palette

Grünspan-Bronze, Muschelkalk, Koralle; **eine** emissive Akzentfarbe je Figur. Zwei Emissivtöne im Gebiet:
fahles Blau für alles Wasser- und Hohlenhafte, Sonnenglas-Fahlgold nur dort, wo eine Figur tatsächlich
Sonnenglas trägt (Koloss, Qualle, Wächter, König).

| Rolle | Hex |
|---|---|
| Leitfarbe / Schatten | `#1f3d42` |
| Grünspan hell / mittel | `#7fb8a4` / `#4f7f73` |
| Dunkle Bronze / Rostrot | `#5a4a32` / `#8a4a32` |
| Muschelkalk hell / Schatten | `#cfc8b4` / `#9a927f` |
| Koralle / blasse Koralle | `#c46a5a` / `#e0a090` |
| Schlick / Tang | `#2b3a36` / `#2f5a45` |
| Nasser Hermelin / Schleierweiß | `#b9b4a6` / `#dfe6e4` |
| Schattenleib (Aal) | `#16262b` |
| Emissiv fahles Blau | `#9fd6e6` |
| Emissiv Sonnenglas (Fahlgold) | `#f0d48a` |
| Nebel | `#0f2a33` |

### Modelle (prozedurale Low-Poly-ModelRecipes, Modell-id = Gegner-id)

| Kennung | Modell | Archetyp | Proportionen und Teile | Palette | Emissiv-Akzent | Silhouetten-Merkmal | Besondere Animationen |
|---|---|---|---|---|---|---|---|
| A-M1 | `vr_schlickkriecher` | insectoid | flacher, breiter Klumpen 0,9 m breit, 0,35 m hoch; acht kurze Beine, das vordere Paar als kleine Scheren; vier bis fünf Bronzescherben als unregelmäßiger Rückenpanzer | Schlick `#2b3a36`, Scherben `#4f7f73`/`#5a4a32` | zwei Augenpunkte und die Naht unter den Scherben `#9fd6e6` | schiefer, gezackter Scherbenkamm | `walk` (seitliches Krabbeln), `attack1` (Scherenschnapp), `leap`, `spawn` (steigt aus dem Wasser), `death` (zerfließt zur Lache) |
| A-M2 | `vr_ertrunkener_gardist` | humanoid | 1,9 m, steif-aufrecht; Morion-Helm mit herabhängendem Algenbusch, Kürass, zerschlissener Wappenrock mit dem Wappen Elars, Hellebarde 2,6 m | Harnisch `#4f7f73`, Stoff `#9a927f`, Algen `#2f5a45`, Schaft `#5a4a32` | Sehschlitz `#9fd6e6` | Hellebarde und Algenbusch | `attack1` (weiter Schwung), `attack_heavy` (Ausfallstoß), `walk` (Waten), `spawn` (tritt aus der Reihe / aus dem Wasser), `death` (kniet, verneigt sich) |
| A-M3 | `vr_muschelritter` | heavy | 2,2 m, breit, vorgebeugt; linker Arm trägt eine halbe Riesenmuschel als Turmschild (1,6 m hoch, gerippt); rechter Arm einen Anker an kurzer Kette; Rüstung voller Seepocken | Muschel `#cfc8b4`/`#9a927f`, Rüstung `#4f7f73`, Anker `#5a4a32` | Innenrand der Muschel und Visier `#9fd6e6` | der gerippte Muschelschild | `block` (Schild-Haltung als Schleife und Schildstoß), `attack_heavy` (Anker über Kopf), `walk` (schwer), `stunned` |
| A-M4 | `vr_harpunier` | humanoid | 1,8 m, hager; Harpunenarmbrust zweihändig, große runde Seiltrommel auf dem Rücken, Südwester mit breiter Krempe | Ölzeug `#2b3a36`, Trommel/Armbrust `#5a4a32`, Beschläge `#7fb8a4` | Harpunenspitze `#9fd6e6` (das Seil selbst ist VFX `chain_physical_rope`) | Seiltrommel als Rucksackscheibe | `shoot`, `attack2` (Netzwurf über Kopf), `run` (rückwärts ausweichend), `stunned` (Seil gekappt: taumelt) |
| A-M5 | `vr_gezeitenweberin` | floater | 1,9 m, schwebt 0,3 m, keine Beine sichtbar; langes Gewand mit Schleppe aus Tangstreifen (schwingt nach), hoher Korallenkragen, zwischen den Händen eine Wasserkugel (0,5 m) | Gewand `#1f3d42`/`#4f7f73`, Kragen `#c46a5a`, Tang `#2f5a45` | die Wasserkugel `#9fd6e6` | Kugel und Tangschleppe | `cast_ground`, `cast2`, `stunned` (Kugel gefroren: Material wechselt auf Eisweiß, kein Leuchten), `death` (Kugel platzt, Gewand sinkt) |
| A-M6 | `vr_glockenlaeuter` | humanoid | 1,6 m, tief gebeugt; lange Kutte, in der Rechten eine übergroße Handglocke (0,5 m), die Linke am Ohr | Kutte `#9a927f`, Glocke `#5a4a32` mit Grünspan `#7fb8a4` | der Klöppel `#9fd6e6` | übergroße Glocke am ausgestreckten Arm | `summon` (drei Schwünge über Kopf), `attack_heavy` (Glocke auf den Boden), `walk` (Schlurfen) |
| A-M7 | `vr_aalschatten` | serpent | bandförmiger Leib 1,6 m, flach; aufgerichtet 1,1 m hoch; Kiefer mit sichtbaren Bronzezähnen, niedrige Rückenflosse | Leib `#16262b`, Zähne `#7fb8a4`/`#5a4a32` | Seitenlinie aus Punkten `#9fd6e6` | aufgerichtetes Maul mit Bronzezähnen | `burrow` (abtauchen), `spawn` (auftauchen), `attack_heavy` (Biss aus dem Wasser), `attack1`, `idle` (wiegend). Abgetaucht: nur Boden-Decal `vr_eel_shadow` mit Punktspur |
| A-M8 | `vr_korallenkoloss` | construct | 3,6 m (Skalierung 1,9), Bronzestatue in heroischer Pose; linker Arm fehlt (zackiger Stumpf mit Korallenwuchs), rechte Faust übergroß und verkrustet; offener Brustkorb mit Sonnenglas-Kern; Korallenäste auf Schultern und Kopf | Bronze `#4f7f73`/`#5a4a32`, Koralle `#c46a5a`/`#e0a090` | Kern in der Brust `#f0d48a` (zugleich die kritische Zone) | einarmig, leuchtende Brust, Korallengeweih | `attack_heavy` (Faust), `attack2` (bricht Korallenbrocken von der Schulter, wirft), `dash` (Sturmlauf, vorgebeugt), `stunned` (nach Wandtreffer), `walk` |
| A-M9 | `vr_laternenqualle` | floater | Glocke 0,9 m aus Sonnenglas, sechs bis acht Nesselfäden 1,5 m (schwingen nach), Schwebehöhe 1,2 m | Glocke transluzent `#dfe6e4`, Fäden `#7fb8a4` | Kern in der Glocke `#f0d48a` – **Glockenform, kein Laternengehäuse** (darf nicht wie die Laterne des Laternenkinds wirken) | pulsierende Glocke mit langen Fäden | `channel` (Glocke pulsiert, ein Faden zeigt zum Ziel), `cast1` (Zusammenziehen vor dem Stromstoß), `death` (Glocke springt, fällt) |
| A-M10 | `vr_mb_gezeitenwaechter` | construct | 4,2 m; Rumpf ein senkrecht stehendes Schleusenrad (2,4 m, Speichen, dreht langsam), vier Arme mit Ventilrädern/Kolben, Kopf eine Bronzeglocke mit einem Sonnenglas-Auge, Rücken voller Druckventile und Rohre (Schwachstelle), gedrungenes Dreibein | Grünspan `#4f7f73`, dunkle Bronze `#5a4a32`, Rost `#8a4a32` | das Auge `#f0d48a` | Rad als Rumpf, Glockenkopf, vier Arme | `attack_heavy` (zwei Arme), `spin` (Rumpfrad dreht, Arme gestreckt), `channel` (Dampfstrahl aus der Glocke), `shoot` (Zahnradwurf), `special1` (dreht Ventile an den eigenen Armen), `roar` (Glockenschlag), `stunned` (überhitzt: Arme hängen, Dampf aus allen Ventilen), `death` (Rad bleibt stehen, Glocke fällt) |
| A-M11 | `vr_mb_ertrunkene_hofdame` | floater | 2,9 m (Skalierung 1,6), sehr schlank, schwebt eine Handbreit; Hofkleid mit weiten Hüftpolstern; Schleier, der wie unter Wasser **nach oben** steht (1 m über dem Kopf); Klingenfächer in der Rechten, in der Linken ein Kinderband; Gesicht verschleiert | Kleid `#1f3d42`/`#4f7f73`, Schleier `#dfe6e4`, Fächerklingen `#7fb8a4` | Saum des Schleiers `#9fd6e6` | senkrecht stehender Schleier | `attack2` (Fächerwurf), `special1` (Knicks, versinkt), `attack1` (Schleier als Peitsche), `cast_ground`, `special2` (Ausfall mit offenen Armen), `channel` (kniet, Arme im Wasser; auch Wiegenlied), `summon` (Fächer klappt zu), `stunned`, `death` (sinkt, die Hand öffnet sich um das Band) |
| A-M12 | `boss_letzter_koenig` | humanoid (Riese) | sitzend 5,5 m, stehend 7 m (Skalierung 3,5); Krone aus Grünspan-Bronze mit acht Sonnenglas-Zacken, durchnässter Hermelinmantel (schwer, am Saum dunkel), Zepter 4 m mit Sonnenglas-Kopf, langer Bart, der in der Strömung steht; Gesicht müde, nicht monströs | Krone `#4f7f73`, Hermelin `#b9b4a6`, Gewand `#1f3d42`, Haut `#9a927f` | Kronenzacken und Zepterkopf `#f0d48a`; Variante ohne Krone für Phase IV (nur der Zepterkopf, gedimmt) | Krone mit acht Zacken; im Sitzen eins mit dem Thron | `idle` sitzend und stehend (Zustand über die Phase), `cast1` (Zepterstrahl), `summon` (Handwink), `special2` (hebt die Hand: Erlass), `special1` (Zepter tief durchs Wasser: Flutwelle), `cast2` (Zacken lösen sich), `cast_ground` (Zepter in den Boden: Strudel), `special3` (versinkt, erscheint mit Zepterstoß), `channel` (Blitzleitung), `attack_heavy`, `spin` (weiter Hieb), `dash` (taumelnder Ansturm), `roar` (ruft, Kopf im Nacken, Arme offen – nicht drohend), `special4` (breitet beide Arme aus), `stunned` (geerdet: ein Knie), `death` (setzt sich auf die Stufen, Hand zum kleinen Stuhl) |

### Props (PropDef.id = visual)

| Kennung | Prop | Form und Größe | Farben | Emissiv | Bewegung |
|---|---|---|---|---|---|
| A-P1 | `vr_bronze_statue` | Standbild eines Königs auf Sockel, 3,2 m | `#4f7f73`, Sockel `#9a927f` | – | – |
| A-P2 | `vr_statue_coral` | wie A-P1, zur Hälfte von Korallenästen überwachsen, 3,4 m | `#4f7f73`, `#c46a5a` | – | – |
| A-P3 | `vr_column_verdigris` | kannelierte Säule mit Bronzekapitell, 5 m, Ø 1,2 m | `#cfc8b4`, Kapitell `#7fb8a4` | – | – |
| A-P4 | `vr_column_broken` | Säulenstumpf 1,2 m mit zwei liegenden Trommeln | `#cfc8b4`/`#9a927f` | – | – |
| A-P5 | `vr_sunglass_lamp` | Laternenpfahl 2,4 m mit Sonnenglas-Kugel | Pfahl `#5a4a32` | Kugel `#f0d48a`, Punktlicht Radius 7 m | leichtes Flackern 5 % |
| A-P6 | `vr_sluice_wheel` | Speichenrad Ø 2 m auf Bock, an Wand oder Stegkante | `#4f7f73`, Bock `#5a4a32` | – | dreht bei Interaktion eine Vierteldrehung |
| A-P7 | `vr_pipe_conduit` | kniehohes Rohrknie mit Glaseinsatz, 1 m | Rohr `#5a4a32` | Glaseinsatz `#9fd6e6`, pulsiert in der Vorwarnzeit des Beckens | Funken vor Entladung |
| A-P8 | `vr_boat_wreck` | halb versunkener Kahn 3 × 1,4 m, Bug ragt schräg heraus | Holz `#5a4a32`, Algen `#2f5a45` | – | wiegt 2° |
| A-P9 | `vr_fountain_dry` | rundes Brunnenbecken Ø 3 m mit Mittelsäule, mit Muscheln gefüllt | `#cfc8b4` | – | – |
| A-P10 | `vr_bell` | Bronzeglocke Ø 1,6 m im Joch (3 m hoch) | `#5a4a32`, Grünspan `#7fb8a4` | – | schwingt bei Flutwarnung |
| A-P11 | `vr_kelp` | Tangbüschel aus drei bis fünf Bändern, 0,8–1,6 m | `#2f5a45` | – | langsames Wogen (Wind-Shader) |
| A-P12 | `vr_coral_cluster` | Korallenstock, kniehoch bis hüfthoch, verzweigt | `#c46a5a`/`#e0a090` | – | – ; zerbricht in Splitter (`shatter_nature_coral`) |
| A-P13 | `vr_amphora` | Tonamphore 0,9 m, gern zu dritt angelehnt | `#9a927f`, Seepocken `#cfc8b4` | – | – |
| A-P14 | `vr_treasure_coffer` | beschlagene Hoftruhe 1,1 × 0,7 m, halb im Schlick | Holz `#5a4a32`, Beschlag `#7fb8a4` | schmaler Spalt `#f0d48a` | – |
| A-P15 | `vr_bench_court` | steinerne Hofbank 1,6 m | `#cfc8b4` | – | – |
| A-P16 | `vr_banner_elar` | Wandbanner 3 m mit dem Wappen Elars, vom Wasser gebleicht | `#1f3d42`, Wappen `#d9b36a` verblasst | – | wogt wie unter Wasser (langsam, aufwärts) |
| A-P17 | `vr_bridge_rail` | Brückengeländer-Segment 2 m, Baluster | `#cfc8b4`, Handlauf `#4f7f73` | – | – |
| A-P18 | `vr_hollow_courtier` | sich verneigender Hohler in Hofkleidung, 1,7 m, reglos; drei Varianten (Herr, Dame, Page) | Stoff `#4f7f73`/`#9a927f` | – (bewusst ohne Augenleuchten: Kulisse, kein Gegner) | wiegt minimal in der Strömung |
| A-P19 | `vr_chandelier_fallen` | herabgestürzter Kronleuchter Ø 2,4 m, Ketten | Bronze `#5a4a32` | zwei noch glimmende Sonnenglas-Tropfen `#f0d48a` | – |
| A-P20 | `vr_sunglass_capacitor` | Glaszylinder 1,2 m in Bronzefassung auf Rohrsockel | Fassung `#5a4a32` | Zylinder `#9fd6e6`, hell und unruhig (klar als „gefährlich“ lesbar) | Lichtbögen im Glas; Explosion `explosion_lightning` |
| A-P21 | `vr_shell_heap` | flacher Muschelhaufen Ø 1,2 m | `#cfc8b4`/`#e0a090` | – | – |

### Umgebungs-Kit

| Kennung | Thema | Boden | Wand | Flüssigkeit |
|---|---|---|---|---|
| A-E1 | `vr_kronschleusen` | Muschelkalk-Quader mit Bronze-Gitterrosten (`FloorAlt`), nasse Kanten | Dammmauer mit Strebepfeilern, Rohrbündel | Kanäle mit sichtbarer Fließrichtung (`vr_current`: gestreckte Schaumstreifen und Pfeilkräuselung) |
| A-E2 | `vr_ertrunkene_gassen` | Kopfsteinpflaster unter knöchelhohem Wasser, Kais heller | Hausfassaden mit blinden Sonnenglas-Fenstern (einzelne leuchten warm) | stilles Wasser, kaum Reflexe |
| A-E3 | `vr_hofgaerten` | Kalksteinwege, „Rasen“ aus Seegras (`FloorAlt`) | Korallenhecken, niedrige Balustraden | Teiche mit Seerosenblättern aus Bronze |
| A-E4 | `vr_kanalwerk` | Metallstege, genietete Platten | Rohrwände, Sonnenglas-Leitungen als leuchtende Linien | Becken (`vr_electrified_water`: in der Vorwarnzeit Flackern und Funkenläufe, aktiv gleißend hellblau) |
| A-E5 | `vr_thronhalle` | Marmor mit Läufer (`FloorAlt`, verblichenes Blau-Gold) | hohe Wände mit Blendarkaden, Banner | knöcheltiefer Spiegel |

- **A-E6 Lichtprofil und Atmosphäre.** Finsternislicht (Key) `#a9c9c4`, Intensität 1,0, weich; Rim fahles Blau
  `#9fd6e6`, 0,6; Ambient `#1f3d42`, 0,55; Sonnenglas-Punktlichter `#f0d48a`, 1,4, Radius 6–8 m als warme Inseln.
  Nebel `#0f2a33`, Dichte 0,028 (Kanalwerk 0,04), Höhennebel über Wasserflächen. Grading: Schatten ins Petrol,
  Mitten entsättigt, warm nur am Sonnenglas. Wasserflächen matt und ruhig (keine harten Reflexe), damit
  Telegraphs lesbar bleiben; Wasserstand (`vr_flood`) als animierte Ebene mit heller Wasserlinie an Wänden;
  Tiefwasser (`vr_deep_water`) deutlich dunkler mit Tiefenverlauf. Wetter: `still_rain` (Tropfen, die fast in der
  Luft stehen: sehr langsame, lange Partikel), `mist_lake` (bodennahe Schwaden), `drizzle` (feiner Regen),
  `caustics` (wanderndes Lichtnetz auf dem Boden trockengelegter Zonen). Hintergrund: der Kronsee mit Dächern
  und Türmen, in deren Fenstern Sonnenglas glimmt; Flöße (`vr_raft`: Bohlenfloß 3 × 3 m auf Schienenlampen).
- **A-E7 Boss-Arenen.** `arena_letzter_koenig`: Thron aus Muschelkalk und Bronze (6 m), daneben der kleine
  Stuhl in einer Luftblase (sichtbare Blasenhaut, innen trockener Boden, ein warmes Sonnenglas-Licht – der
  einzige durchgehend warme Punkt der Halle); Hofstaat in Reihen; Thronsiegel als goldene Kuppel
  (`shield_holy_seal`); Phase III: steigender Pegel, Schleusentore brechen sichtbar; Phase IV: nur noch das
  Licht am Stuhl und der Zepterkopf. `arena_gezeitenwaechter`: offene Schleusenkammer, drei Pegelmarken an der
  Wand, Dampf aus Rohren. `arena_ertrunkene_hofdame`: Spiegelwasser mit klarer Spiegelung der Säulen
  (einzige Stelle mit starker Reflexion), in Phase 2 gedimmt.

### A-V VFX- und Visual-ids über die Grammatik-Standards hinaus

Alle ids folgen der Grammatik `<art>_<element>[_<variante>]` und lösen notfalls auf den Standard auf; gewünscht
sind eigene Varianten für:

- **Angriffe:** `chain_physical_rope` (Harpunenseil, gespannt, kappbar), `burst_physical_net`, `beam_heal_tether`,
  `nova_physical_bell`, `nova_lightning_small`, `pillar_water`, `pillar_water_still`, `wave_water`,
  `wave_water_big`, `burst_water`, `burst_water_big`, `burst_water_shadow`, `ground_crack_water`,
  `spawn_water`, `teleport_water`, `nova_water_big`, `explosion_physical_coral`, `beam_fire_steam`,
  `explosion_fire_steam`, `aura_fire_steam`, `hit_fire_steam`, `beam_holy_scepter`, `slash_holy_wide`,
  `slash_frost_wide`, `slash_physical_wide`, `slash_physical_thrust`, `nova_soul_big`, `nova_frost_big`,
  `burst_holy_big`, `shield_holy_seal`, `shatter_nature_coral`.
- **Zonen:** `field_lightning_water`, `pool_water_still`, `pool_water_whirl`, `pool_water`, `rune_holy_decree`
  (rechteckiges Feld mit Siegelrand und dem Wort „Verboten“ als Glyphenband).
- **Projektile:** `spear_physical_harpoon`, `lob_physical_net`, `lob_physical_coral`, `blade_physical_cog`,
  `lob_fire_steam`, `blade_frost_fan`, `blade_frost`, `shard_holy_crown`, `lob_holy_sunglass`, `shard_holy`.
- **Gefahren/Decals:** `vr_current`, `vr_flood`, `vr_raft`, `vr_electrified_water`, `vr_deep_water`, `vr_eel_shadow`.
- **Ohne eigene Variante verwendet (Grammatik-Standard genügt):** `slash_physical`, `burst_physical`,
  `cast_physical`, `cast_water`, `cast_frost`, `cast_holy`, `nova_lightning`, `chain_lightning`, `explosion_holy`,
  `explosion_lightning`, `aura_frost`, `aura_holy`, `shield_holy`.

---

## Begegnungsdesign

### Schwierigkeitskurve über die drei Expeditionen

| Expedition | Stufe | Roster | Gefahren | Lernziel |
|---|---|---|---|---|
| `vr_exp1` Die Kronschleusen (9 Ebenen) | 18 | Schlickkriecher, Gardist, Muschelritter, Harpunier, Laternenqualle | Strömung, wenige Plattformen, Flut in den Gassen | Wasser lesen: `wet` + Blitz, Strömung als Werkzeug (Gegner in Kanäle schieben), Seil kappen, Schild umlaufen |
| `vr_exp2` Der ertrunkene Hof (10 Ebenen) | 22 | + Gezeitenweberin, Glockenläuter, Aalschatten, Korallenkoloss | Flut, erste elektrisierte Teiche und Becken | Prioritäten: Läuter und Qualle zuerst; trockenen Boden suchen (Aal); Zauber unterbrechen |
| `vr_exp3` Das Siegel der Krone (11 Ebenen) | 26 | volles Roster, dichtere Gruppen, mehr Elite | Becken im Wechseltakt, Flut in den Sälen | alles zusammen unter Zeitdruck; die letzten drei Räume proben die Bossmechaniken (Platten, Räder, Plattformen) im Kleinen |

Spawn-Budget (Richtwert je Kampfraum, `threat`): `vr_exp1` 10–16, `vr_exp2` 14–22, `vr_exp3` 18–28; Elite + 40 %.
Die ersten zwei Räume jeder Expedition bleiben ohne Gefahrenskript.

### Bosskämpfe – gemessen

Bots im echten Raum unter echten Regeln (`bosses.test.ts`): Stufe des Kampfes, Waffe und Rüstung nach
`docs/BALANCE.md` §3.2, keine Talente, keine Segen, drei zusätzliche Tränke. Sie treffen fast ohne
Pause; angenommen (nicht gemessen) ist, dass Menschen etwa 60 % dieser Wirkzeit erreichen.

| Kampf | Vernichter allein | Arkanistin allein | zu zweit | Zusammenbrüche |
|---|---|---|---|---|
| Der Gezeitenwächter (Stufe 18) | 208–219 s | 107–113 s | 84–91 s | 0 |
| Dame Irmeline (Stufe 22) | 119–124 s | 82–96 s | 79–125 s | 0–1 |
| Der letzte König (Stufe 26) | 343–357 s | 230–312 s | 209–276 s | 0–1 |

Vom König verloren die Bots 2 von 15 Kämpfen, beide allein. Mit dieser Annahme liegen die Wächter für Menschen bei
etwa 2,5–6 Minuten und der König bei 6–10 Minuten, also **über** den verbindlichen Zielen aus `docs/BALANCE.md` §1
(Wächter 60–90 s, Boss 2,5–4 min); schon die Bots liegen meist darüber. Werte: Wächter 4500 LP
(statt 3000/3200), König 10000 LP (statt 8500) bei 26 Schaden (statt 32) und 20 Rüstung (statt 50), Gezeitenwächter
40 Rüstung (statt 60), Irmeline 25 Schaden (statt 28).

### Kombinationen, die Koop-Probleme stellen

1. **Muschelritter + Harpunier.** Der Ritter deckt den Schützen frontal; die Harpune zieht einen Spieler vor
   den Schild. Lösung: einer bindet den Ritter, der andere kappt das Seil und flankiert.
2. **Glockenläuter + Laternenqualle am Wasser.** Nachschub und Heilung zugleich. Fernkämpfer holt die Qualle
   über dem Tiefwasser, Nahkämpfer drängt den Läuter vom Wasser weg – ohne Wasser verstummt die Glocke.
3. **Gezeitenweberin + Strömung/Becken.** Ihre Woge schiebt in elektrisierte Becken oder Bahnen. Einer
   unterbricht sie (Treffer im Windup, Frost), der andere hält die Position am Beckenrand.
4. **Aalschatten ×2 + Gardisten bei Flut.** Bei Hochwasser kann der Aal überall tauchen und sucht den
   Schwächeren. Zusammenstehen auf trockenem Grund; wer gebissen wird, markiert das 2-s-Fenster für den Partner.
5. **Korallenkoloss + Schlickkriecher.** Der Schwarm zwingt zum Ausweichen, der Koloss bestraft gerade Linien.
   Einer zieht den Sturmlauf an eine Wand (2 s Benommenheit), der andere trifft den Kern von vorn.
6. **Harpunier + Tiefwasser.** Der Zug über eine Kante löst die Sturzregel aus. Der Partner steht am Seil.
7. **Laternenqualle über Wasser + Blitz-Build.** Ihre Todesentladung trifft auch Gegner im Wasser: bewusst über
   einer Gegnergruppe töten.

### Der Gezeitenwächter – Ablauf (Ziel laut `docs/BALANCE.md`: 60–90 s)

- **0:00–0:15** Kammer trocken, er rollt in die Mitte. Armschlag und Zahnradwurf lehren die beiden Ausweichfenster
  (das Rad kehrt zurück). Wer hinter ihn kommt, sieht „Schwachstelle“.
- **0:15–0:40** Ventilwirbel hält Nahkämpfer in Bewegung, der Dampfstrahl schwenkt durch die Kammer. Er öffnet
  zwei Strömungsbahnen: Die Spieler lernen, mit der Strömung zu laufen und hinter ihn getragen zu werden.
- **≈ 0:40 (50 %)** Ein Wort: „Fluten.“ Das Wasser steigt, die Stege bleiben trocken. Die Räder leuchten auf.
- **0:40–1:20** Becken laden sich reihum auf, Druckwellen in zwei Ringen, Zahnradsalven. Die Kammer ist langsam
  (−30 %), deshalb ist der Weg zu den Rädern eine Entscheidung: Wer geht, wer hält ihn fest? Beide Räder in
  3 s → 6 s Trockenheit, er überhitzt – das Schadensfenster. Zwei bis drei solcher Fenster entscheiden den Kampf.
- **Gefühl:** eine Maschine, die niemand abbestellt hat. Keine Wut, nur Takt. Der Kampf ist ein Arbeitsablauf,
  den die Spieler gemeinsam unterbrechen.

### Dame Irmeline – Ablauf (Ziel laut `docs/BALANCE.md`: 60–90 s)

- **0:00–0:15** Sie knickst, bevor sie angreift. Fächerwurf (hin und zurück), Schleierpeitsche auf Nahdistanz.
  Der Kampf ist leise und präzise.
- **0:15–0:40** Die Ehrenwache tritt aus den Nischen: zwei Gardisten. Knicks hinter den Spieler mit Abstand zum
  Partner – die Spieler lernen, beieinander zu bleiben, ohne im selben Kegel zu stehen.
- **≈ 0:40 (50 %)** „Still jetzt. Die Prinzessin ruht.“ Das Licht dimmt, das Wasser deckt den ganzen Saal,
  die Wachen versinken.
- **0:40–1:25** Stilles Wasser nimmt Fähigkeiten, das Wiegenlied treibt Klingen in Spiralen – die Säulen sind
  Deckung. Dann der Ausfall: Wer ergriffen wird, ist ausgeliefert; der Partner muss **jetzt** auf sie schlagen
  (fünf Treffer). Danach ist sie 2,5 s benommen – das große Fenster. Der Griff kommt spätestens alle 30 s.
- **Gefühl:** Sie will niemanden töten, sie will, dass es still ist. Der Moment unter Wasser soll eng sein
  (steigender Schaden, 4 s), aber immer lösbar – auch allein (dreimal ausweichen, 15 % LP).

### Der letzte König – Ablauf (Ziel laut `docs/BALANCE.md`: 2,5–4 min)

- **0:00–0:10** Intro. Er sitzt. Emmerich verkündet. Die Kuppel des Thronsiegels steht.
- **Phase I „Audienz“ (0:10–1:00, 100 → 75 %).** Gardisten und Harpuniere treten aus dem Hofstaat. Der
  Zepterstrahl schwenkt langsam durch die Halle (Säulen geben Deckung), Erlasse sperren Felder. Der Boss ist
  unverwundbar, bis beide auf den Marken stehen: 3 s halten, während Harpunen ziehen und ein Erlass droht –
  dann 12 s Schaden. Zwei bis drei Zyklen. Lernziel: gemeinsam stehen, obwohl alles dagegen arbeitet.
- **Phase II „Der König erhebt sich“ (1:00–2:00, 75 → 45 %).** Er steht auf – erst jetzt wird seine Größe
  sichtbar. Zepterhieb im Nahbereich, Kronenklingen als Ring aus acht Bahnen (hin und zurück), Flutwelle quer
  durch die Halle, Strudel mit Schlag in die Mitte, Gnadenstoß auf den Gesünderen. Der Hof kämpft noch mit.
  Tempo mittel, viel Raum; die Plattformen ragen schon aus dem Wasser und bieten trockenen Stand.
- **Phase III „Flut“ (2:00–3:10, 45 → 15 %).** Schleusenbruch: Hochwasser, nur sechs Plattformen sind trocken,
  der Hof ist fortgespült. Alle 24 s Blitzleitung: 2,2 s Vorwarnung, dann 5 s Strom in allem Wasser. Entweder
  beide retten sich auf Plattformen – oder beide laufen zu den Rädern und drehen sie innerhalb von 3 s:
  10 s Ebbe, der König ist geerdet (+40 % Schaden). Das ist das Herz des Kampfes: Sicherheit oder Risiko,
  gemeinsam entschieden. Ab Albtraum fahren zwei Plattformen ab.
- **Phase IV „Der Vater“ (3:10–3:50, 15 → 0 %).** Er legt die Krone ab. Keine Beschwörungen, keine Maschinen
  mehr. Weite, schwere Hiebe mit langen Erholungszeiten, ein taumelnder Ansturm, und dreimal der Ruf nach
  seiner Tochter als Ringe mit wandernden Lücken. Er ist gefährlicher und zugleich wehrloser als zuvor; die
  Musik ist nur noch eine Gambe. Die Spieler sollen gewinnen wollen und es nicht genießen.
- **NG+:** `ewige_audienz` zwingt beide in eine wandernde Gasse. In Phase IV endet der Kampf auch, wenn beide
  10 s lang neben dem kleinen Stuhl stehen und nichts tun.
- **Enrage** nach 9 Minuten (`audienz_beendet`): Sicherheitsnetz, kein Teil des geplanten Ablaufs.

---

## Offene Punkte

1. **Stufenbereich.** `REGION_BRIEFS.md` §0 nennt 16–24, der Auftrag 18–26. Umgesetzt ist 18–26
   (`RegionDef.levels`, Expeditionen 18 / 22 / 26) – lückenlos anschließend an Aschelande (10–18) und
   Frostkrone (26–34).
2. **`BossDef.lore`** ist – wie in den Nachbargebieten – ein kurzer Fließtext; die ausführlichen Akten
   (`lore_boss_letzter_koenig`, `lore_akte_<wächter>`) liefert das Story-Paket. Die Wächter verweisen über das
   neue Feld `EnemyDef.introCutscene` auf `cs_vr_mb_gezeitenwaechter_intro` / `cs_vr_mb_ertrunkene_hofdame_intro`.
3. **`BossDef.trophy` der Wächter** (`trophy_gezeitenwaechter`, `trophy_ertrunkene_hofdame`): Das Feld ist
   Pflicht; die Story-Bibel kennt Ausstellungsstücke nur für Hauptbosse.
4. **Mechanik-Parameter in `ai.params`** (E-K6): mangels Parameterfeld an `BossPhaseDef`. Ein additives
   `mechanicParams?: Record<string, Record<string, number>>` an `BossDef` wäre sauberer.
5. **Per-Schwierigkeit-Varianten** (`erlass` mit drei Feldern ab Veteran, abfahrende Plattformen ab Albtraum)
   stecken in Parametern (`countHard`/`hardFrom`, `plattform_leaveFromDifficulty`), weil `minDifficulty` nur
   Angriffe hinzufügen, nicht ersetzen kann.
6. **Zustand „Unter Wasser“** (E-A2) ist ohne StatusId umgesetzt (Sperren `root` + `silence`, Anzeige über den
   Spezialbalken des Bosses). Ein eigenes HUD-Element am Opfer wäre deutlicher.
7. **Musik-ids:** je Phase `music_boss_<kurz>_p<n>` (auch `_p1`); der Brief nennt für Phase 1 die id ohne Suffix.
8. **Prop-LP** (`destructible.hp`) sind Stufe-1-Werte; der Raumaufbau skaliert sie mit der Gegnerstufe.
9. **Alternativer Abschluss** `vr_kleiner_stuhl` (Brief §9.3, optional) ist umgesetzt.
10. **Neue ids** für `CONTENT_IDS.md`: `arena_gezeitenwaechter`, `arena_ertrunkene_hofdame`, die fünf `hz_*`,
    21 Props, Themen, `boon_vr_*`, `mod_vr_*`, Arena-Zustände `gw_*`, `hd_*`, `lk_*`.
11. **Darstellung.** Der Renderer muss die neuen Ereignisse noch zeigen: `env` (Pegel und Arena-Zustände), `hazard` mit
    `dir` (Fließrichtung), VFX `court_row`, `weak_hit`, `chain_break`, `soul_echo`, `shield_holy_seal`. Ohne sie bleibt
    alles spielbar, weil Telegraphen, Kacheln und Ansagen aus der Simulation kommen.
12. **Bewährung durch Menschen.** Alle Kampfzeiten stammen von Bots; ein Spieltest auf dem Gerät steht aus.
