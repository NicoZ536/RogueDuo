# Der Abgrund (`abgrund`, `ab`) – Gebietsdaten, Engine- und Art-Anforderungen

Kapitel VI · Siegel des Wortes · Gegnerstufen 42–50 · Boss: `boss_stimme_der_leere`.
Vorgaben: `docs/REGION_BRIEFS.md` §6, `docs/STORY_BIBLE.md` §3.6, §3.8, Kapitel VI, §16.3.

| Datei | Inhalt |
|---|---|
| `src/data/content/enemies/abgrund/roster_rand.ts` | Splitterling, Leerenklinge, Kristallhüter, Echoschütze, Implosionskeim (ab Etappe 1) |
| `src/data/content/enemies/abgrund/roster_grube.ts` | Schwerkraftweber, Spaltrufer, Nachbild, Kettenschlepper (ab Etappe 2) + Hilfsgegner `ab_spaltriss` |
| `src/data/content/enemies/abgrund/wardens.ts` | `ab_mb_risswandler`, `ab_mb_spiegelzwilling` |
| `src/data/content/enemies/abgrund/boss.ts` | `boss_stimme_der_leere` |
| `src/data/content/enemies/abgrund/projectiles_zones.ts` | 11 Geschosse, 5 Zonen |
| `src/data/content/enemies/abgrund/wiring.ts` | Listen aller Skript-ids (Muster, Mechaniken, Arenen, VFX) – der Selbsttest prüft sie gegen die Daten |
| `src/data/content/world/abgrund/*.ts` | RegionDef + 3 Expeditionen, 6 Gefahren, 20 Props, 8 Segen, 2 Modifikatoren |
| `tests/unit/data/regions/abgrund.test.ts` | Selbsttest (18 Tests) |

Registrierung: `import './abgrund'` in `content/enemies/index.ts` **und** `content/world/index.ts` (macht der Lead).

Zählung: 9 reguläre Gegner + 1 Hilfsgegner, 2 Siegelwächter, 1 Hauptboss · 68 Angriffe (25 Roster, 1 Hilfsgegner,
25 Wächter, 17 Boss) · 21 Bibliotheksmuster, 18 eigene Muster · 6 eigene + 1 wiederverwendete Bossmechanik ·
6 Gefahren · 20 Props · 8 Segen · 2 Modifikatoren.

Die Anforderungen sind durchnummeriert (**E-…** Engine, **A-…** Art), damit die Verdrahtung sie abhaken kann.

---

## Engine-Anforderungen

### Allgemeine Konventionen

- **E-01 Zeitachse eines Angriffs.** `t = 0`: Windup beginnt, der Telegraph erscheint und füllt sich bis zum Einschlag.
  `t = windup`: Einschlag bzw. Beginn der aktiven Phase. Danach `recover`. Formen in Metern, Winkel in Grad
  (`angle` ist immer der **volle** Öffnungswinkel), `dmg` × Schadenswert des Gegners. Richtung und Zielpunkt werden bei
  `t = 0` festgelegt und nicht nachgeführt, sofern das Muster nichts anderes sagt. Betäubung/Einfrieren des Angreifers
  während des Windups bricht den Angriff ab (Cooldown läuft trotzdem), außer bei Bossen.
- **E-02 Mechanik-Parameter.** `BossPhaseDef.mechanics` trägt nur ids. Alle Stellgrößen der Mechaniken stehen in
  `BossDef.ai.params` (Schlüssel siehe Abschnitt c). Mechanik-Skripte lesen sie von dort.
- **E-03 Angriffsfilter über Params.** Drei numerische Params steuern, **wer** einen Angriff benutzen darf; Muster
  ignorieren sie: `half` (Risswandler: 1 = Klingenhälfte, 2 = Weberhälfte, 0 = beide/ganzes Wesen), `mirror`
  (Spiegelzwilling: 1 = nur wenn der gespiegelte Spieler einen Nahkampf-Grundangriff trägt, 2 = nur bei
  Fernkampf-Grundangriff, 0 = immer; maßgeblich ist das Tag `melee` bzw. `ranged` der ausgerüsteten Grundangriffs-
  Fähigkeit), `quote` (Sereth: 1–5 = Zitat-Angriff, wird von `ab_zitate` verwaltet).
- **E-04 Hintergrund-Angriffe.** `params.background = 1`: Der Angriff belegt keinen Aktions-Slot. Windup und Wirkung
  laufen parallel zu anderen Angriffen des Bosses; die Animation wird nur gespielt, wenn der Boss gerade frei ist.
- **E-05 Enrage-Angriff.** Ein Angriff mit `pattern: 'enrage'` steht in keiner Phasenliste. Das Boss-Framework löst
  ihn genau einmal aus, sobald `enrageAfter` Sekunden Kampfzeit vergangen sind (nach dem laufenden Angriff).
- **E-06 Schwellen-Angriff.** `schlussvers` (`weight: 0`, Cooldown 999) wird nie regulär gewählt, sondern von seinem
  Muster über LP-Schwellen ausgelöst (a16).
- **E-07 Hilfsgegner.** EnemyDefs mit Tag `aux` (`ab_spaltriss`) entstehen nur durch `summon`. Sie stehen in keiner
  Spawn-Tabelle, zählen nicht für „Raum geräumt“, geben kein Kopfgeld-/Quest-Kill-Ereignis der Kategorie.
- **E-08 Resistenzen.** `EnemyDef.resist` gilt **zusätzlich** zu `RegionDef.enemyMods` (+30 % Schatten, +20 % Arkan,
  −25 % Heilig für alle Gegner des Gebiets, auch Wächter und Boss). Kappe 75 % bleibt.
- **E-09 Schwierigkeit.** `minDifficulty` ist die `DifficultyDef.order` mit Wanderer = 0, Veteran = 1, Albtraum = 2,
  Verdammnis = 3, Ewige Finsternis = 4. `ngPlus: true` nur in der Ewigen Finsternis.
- **E-10 Beschworene Gegner** erben Stufe und Schwierigkeit des Beschwörers, geben 25 % XP und keinen Gegenstand.
- **E-11 Unterbrechbare Beschwörung.** `summon` mit `interruptible = 1`: schwerer Treffer (≥ 12 % MaxLP in einem
  Treffer) oder harte Kontrolle während des Windups bricht ab; Cooldown wird halbiert gestartet.

### a) Eigene Angriffsmuster (`ab_*`)

**E-a1 `ab_blink_slash`** – Leerenklinge `blinzelhieb`. Params: `blink` (m), `vanish` (s), `standoff` (m),
`radius`, `angle`.
1. `t = 0`: Ziel fixieren. Der Gegner verschwindet für `vanish` s (nicht anvisierbar, VFX `ab_blink` am Start).
2. Er erscheint `blink` m in Richtung Ziel, aber nie näher als `standoff` m am Ziel; Wände/Pits kürzen den Schritt.
   Blickrichtung = Ziel im Moment des Auftauchens.
3. Vom Auftauchen bis `t = windup`: Kegel-Telegraph (`radius`, `angle`) fest in Blickrichtung.
4. `t = windup`: Treffer im Kegel, `dmg`, Status. Trägt der Gegner bei `t = 0` `slow` oder `chill`, wird `blink` mit
   `ai.params.blinkSlowFactor` multipliziert (die Schwäche „Verlangsamung“). Ohne Sichtlinie nicht wählbar.

**E-a2 `ab_echo_shot`** – Echoschütze `echobolzen`, `dreifachschuss`. Params: `count`, `angle` (Fächer gesamt),
`length`, `width`, `echoDelay`, `echoDmgPct`; `proj`.
1. `t = 0`: `count` Linien-Telegraphs (rect `length` × `width`), gleichmäßig über `angle` gefächert, Mitte aufs Ziel.
2. `t = windup`: je Linie ein Geschoss `proj` ab der Mündungsposition M (Position des Schützen in diesem Moment).
3. Jede Linie bleibt als Echo-Telegraph stehen (rot-orange Fläche mit **Magenta-Kante**; VFX `ab_echo_ghost` zeigt den
   zweiten Schatten an M). `t = windup + echoDelay`: ein zweites Geschoss von M auf identischer Bahn, Schaden ×
   `echoDmgPct`.
4. Das Echo feuert auch, wenn der Schütze sich bewegt hat oder betäubt ist; es entfällt, wenn er tot ist.
   `hz_echo_zone` erzeugt für das Echo kein weiteres Echo.

**E-a3 `ab_rift_step`** – Spaltrufer `versetzen`. Params: `blink`, `radius`, `delay`; `zone`.
1. Wählbar, sobald ein Spieler innerhalb `range[1]` steht. `t = 0`: Kreis-Telegraph (`radius`) an der Position P.
2. `t = windup`: Der Rufer teleportiert bis zu `blink` m weg. Zielpunkt: begehbar, möglichst ≥ 6 m von allen Spielern,
   bevorzugt innerhalb `ai.params.stayNearRift` m eines eigenen Risses. VFX `teleport_void` an beiden Punkten.
3. Der Telegraph an P bleibt. `t = windup + delay`: Ausbruch an P – `dmg` im Kreis, Status, danach entsteht dort die
   Zone `zone` (`ab_rissnarbe`, 3 s).

**E-a4 `ab_trail_strike`** – Nachbild `spurschlag`, `zwillingsspur`. Params: `count`, `trailDelay`, `radius`.
Voraussetzung: Die Sim führt je Spieler einen Positionsverlauf (Ringpuffer ≥ 4 s, 10 Hz genügt).
1. `t = 0`: Ziel T (Assassinen-Wahl), Partner Q = der andere lebende Spieler. Solo oder Partner kampfunfähig: Q = T.
   Aufschlagpunkt S = Position von Q vor `trailDelay` s (nicht begehbar → nächster begehbarer Punkt).
2. Das Nachbild teleportiert sofort nach S (VFX `ab_trail_step`) und blickt zu T. Kreis-Telegraph (`radius`) um S.
3. `t = windup`: Schaden im Kreis.
4. `count = 2`: zusätzlich ein zweiter Kreis an der Spur von T selbst (Position von T vor `trailDelay` s; solo: vor
   2 × `trailDelay` s), ausgelöst von einer reinen VFX-Silhouette, gleiche Zeitachse.

**E-a5 `ab_fading_slam`** – Kettenschlepper `aufschlag`. Params: `radius`, `knockback`, `fadeRadius`, `fadeWarn`,
`fadeDuration`.
1. Wie `slam`: Kreis-Telegraph (`radius`) um den Schlepper, `t = windup`: `dmg`, Rückstoß `knockback` vom Zentrum weg.
2. Zusätzlich bei `t = windup`: Alle begehbaren Zellen im Ring zwischen 1,5 m und `fadeRadius` um den Einschlag
   bekommen die Verblassen-Kontur von `hz_shifting_arena` (`fadeWarn` s) und sind danach `fadeDuration` s lang `Pit`.
3. Ausnahmen: Zellen unter Interaktionsobjekten, Ausgängen und Spawnpunkten; kein Verblassen, wenn danach weniger als
   60 % der Raumfläche begehbar wären. Wer nach der Kontur noch darauf steht, stürzt (Regel `hz_void_edge`).

**E-a6 `ab_implosion`** – Implosionskeim `implosion`. Params: `pullRadius`, `pullDuration`, `pullSpeed`, `radius`,
`chainRadius`, `chainDelay`, `hitsEnemies`, `enemyDmgPct`.
1. `t = 0` (Keim innerhalb `ai.params.armRange`): Keim bleibt stehen. Telegraph: gefüllter Kreis `radius`
   (Explosion) plus äußere Ringlinie `pullRadius` (Sogkante).
2. In den letzten `pullDuration` s des Windups: Alle Spieler im `pullRadius` werden mit `pullSpeed` m/s zur Mitte
   gezogen (additiv zur Eigenbewegung; Dash entkommt). Bei `hitsEnemies = 1` auch Gegner, außer Bossen und Keimen.
3. `t = windup`: Explosion im `radius`: `dmg` an Spielern, `dmg × enemyDmgPct` an Gegnern. Der Keim stirbt daran
   (dann **kein** `ab_implosion_fizzle`).
4. Kettenreaktion: Jeder andere lebende Implosionskeim im Umkreis `chainRadius` beginnt `chainDelay` s nach der
   Explosion seine eigene Implosion (volles Windup).
5. Stirbt der Keim vor `t = windup`: Angriff bricht ab, es läuft nur das onDeath-Skript (E-a20).

**E-a7 `ab_riftfield_jump`** – Risswandler `risssprung`. Params: `radius`, `sink`, `knockback`.
Voraussetzung: Arena mit ≥ 2 `hz_teleport_field`-Instanzen; sonst Rückfall auf `teleport_strike` (3 m neben das Ziel).
1. Der Boss gleitet mit dreifachem Tempo (max. 1 s) zum nächsten Teleportfeld; erst bei Ankunft beginnt das Windup.
2. `t = 0`: Er versinkt binnen `sink` s im Feld (nicht anvisierbar). Ausgangsfeld = das Feld, das dem Ziel am nächsten
   liegt und nicht das Eintrittsfeld ist (Paarbindung gilt für den Boss nicht). Kreis-Telegraph (`radius`) dort.
3. `t = windup`: Er taucht auf, `dmg` im Kreis, Rückstoß `knockback`. Frühestens alle
   `ai.params.fieldJumpMinInterval` s. In Phase 2 nutzt jede Hälfte den Angriff für sich.

**E-a8 `ab_bond_line`** – Risswandler `bandriss` (nur Phase 2). Params: `width`, `duration`, `tickInterval`,
`minLength`.
1. Nur wählbar, wenn beide Hälften stehen und ≥ `minLength` m auseinander sind. Die Klingenhälfte löst aus, die
   Weberhälfte wird mitgezogen, sobald sie frei ist.
2. `t = 0`: Beide bleiben stehen. Linien-Telegraph zwischen ihren Mittelpunkten, Breite `width`.
3. `t = windup`: Das Band (VFX `ab_bond_beam`) ist `duration` s aktiv. Alle `tickInterval` s: `dmg` + Status an
   Spielern im Rechteck. Die Hälften bewegen sich währenddessen mit halbem Tempo, das Band schwenkt mit.
4. Fällt eine Hälfte, endet das Band sofort.

**E-a9 `ab_mirror_dash`** – Spiegelzwilling `spiegelschritt`. Params: `length`, `width`, `speed`.
1. Auslöser: Der gespiegelte Spieler benutzt seinen Dash → `ai.params.mimicDashDelay` s später startet der Zwilling
   diesen Angriff (wenn der Cooldown frei ist). Zusätzlich normal wählbar.
2. `t = 0`: Linien-Telegraph (`length` × `width`) vom Zwilling in Richtung seines Spielers.
3. `t = windup`: Der Zwilling dasht mit `speed` m/s die Linie entlang und trifft jeden Spieler höchstens einmal.
   Endet vor Wänden und Pits.

**E-a10 `ab_cross_cut`** – Spiegelzwilling `kreuzschnitt`. Params: `width`, `maxLength`, `speed`.
1. Koop: beide Zwillinge synchron (der auslösende wartet höchstens 0,5 s auf den anderen). `t = 0`: Beide bleiben
   stehen. Jeder zielt auf den Spieler **des anderen** Zwillings: Rechteck vom Zwilling durch diesen Spieler,
   Länge = min(`maxLength`, Abstand + 4 m), Breite `width`. Die beiden Bahnen kreuzen sich in der Regel.
2. `t = windup`: Beide dashen mit `speed` m/s. Jede Bahn trifft jeden Spieler höchstens einmal: `dmg`, Status.
3. Danach kehren beide zu ihrem Spieler zurück (normales Beschatten). Solo: eine Bahn, das Echo wiederholt sie.

**E-a11 `ab_mirror_resonance`** – Spiegelzwilling `spiegelresonanz` (nur Phase 2). Params: `maxHpCap`, `firstDelay`.
1. Erster Einsatz frühestens `firstDelay` s nach Phasenbeginn. `t = 0`: Die Zwillinge teleportieren zu den Arena-Tags
   `twin_a` / `twin_b` und kanalisieren. Ring-Telegraph über die ganze Halle, füllt sich in 3 s (`windup`).
2. **Konter A – Resonanz:** Lösen beide Spieler während des Windups ihre Seelenakte innerhalb
   `ai.params.resonanceWindow` s aus, bricht der Angriff ab (VFX `ab_mirror_shatter`). Beide Zwillinge sind
   `resonanceStagger` s betäubt, nehmen +`resonanceVulnBonus` Schaden, und die Über-Kreuz-Regel ist solange aus.
3. **Konter B – Deckung:** Bei `t = windup` gilt ein Spieler als gedeckt, wenn zwischen ihm und dem Arena-Tag `center`
   eine `ab_mirror_slab` steht und er höchstens 3 m hinter ihr ist. Gedeckte nehmen keinen Schaden. Jede Platte, die
   jemanden gedeckt hat, zerspringt (wird optisch zu `ab_mirror_broken`, deckt nicht mehr, reflektiert nicht mehr) und
   kehrt nach `ai.params.slabRespawn` s zurück.
4. Ungedeckte: `dmg` × Schadenswert als Seelenschaden, gedeckelt auf `maxHpCap` × MaxLP des Opfers.
5. **Solo:** Konter A = eigener Seelenakt, während ein Seelenecho steht. Das Echo setzt der Spieler durch Interaktion
   mit dem `soul_crystal` am Arena-Tag `echo` (hält 20 s; der Kristall existiert nur im Solo-Spiel).

**E-a12 `ab_widerhall`** – Sereth `widerhall`. Params: `followChance`, `quotesMinDifficulty`.
Voraussetzung: Das Boss-Framework merkt sich den letzten abgeschlossenen **echofähigen** Angriff vollständig
(Ursprung, Richtung, Zielpunkte, Zufallswerte wie Lückenwinkel), sodass er identisch wiederholbar ist.
- Echofähig: `silbe`, `versstrahl`, `klangring`, `kanon`; die fünf Zitate erst ab Schwierigkeit
  `quotesMinDifficulty` (Veteran). Nie: `schlussvers`, `leerensturz`, `schwerkraftwechsel`, `schweigen`, `widerhall`,
  `zitat_doppel`, `stimmen_der_spieler`, Enrage.
- Wahl: nur unmittelbar nach einem echofähigen Angriff, mit Wahrscheinlichkeit `followChance`, wenn der Cooldown frei ist.
1. `t = 0`: Die aufgezeichneten Formen erscheinen an den aufgezeichneten Orten als Telegraph mit Magenta-Kante;
   VFX `ab_echo_ghost` zeigt eine durchscheinende Sereth am aufgezeichneten Ursprung.
2. `t = windup` (2 s – „kehrt nach 2 s zurück“): Der Angriff läuft vom aufgezeichneten Ursprung mit identischer
   Geometrie und Zeitfolge ab, ohne neues Windup. Schaden = Original-`dmg` × `dmg` dieses Angriffs (0,6), Status wie
   im Original.
3. Das Echo läuft im Hintergrund: Sereth beginnt nach `recover` ihren nächsten Angriff. Überlagerung ist gewollt.

**E-a13 `ab_quote_roots`** – Sereth `zitat_wurzel` (Urdan). Params: `count`, `angle`, `length`, `width`, `stagger`.
1. `t = 0`: Für jeden lebenden Spieler `count` Linien ab der Bossposition: eine auf den Spieler, die übrigen in
   Schritten von ±`angle`°. Rechtecke `length` × `width`. Linien, die weniger als 10° auseinanderliegen, verschmelzen.
2. `t = windup`: Die auf Spieler gezielten Linien brechen aus (Wurzeln aus dem Boden), `stagger` s später die
   Nachbarlinien, wieder `stagger` s später die äußeren. Treffer: `dmg` (Natur) + `root`.

**E-a14 `ab_leerensturz`** – Sereth `leerensturz` (Phase III, Hintergrund). Params: `segMin`, `segMax`,
`maxFallenPct`.
1. Wählt N ∈ [`segMin`, `segMax`] stehende Segmente der Arena (Segmentmodell: f, `arena_stimme_der_leere`).
   Vorrang: äußerer Ring. Höchstens **ein** Segment, auf dem gerade ein Spieler steht. Nie das Mittelsegment. Nie
   Segmente mit Resonanzkristall (ab Albtraum wandert der Kristall vorher, c5). Nie über `maxFallenPct` der
   Plattformfläche hinaus – dann weniger Segmente; ist keines möglich, ist der Angriff nicht wählbar.
2. `t = 0`: Kontur der Segmente (Telegraph-Stil `hazard`, Magenta-Kante), 2 s.
3. `t = windup`: Die Segmente fallen (Zellen → `Pit`, dauerhaft; VFX `ab_segment_fall`). Einheiten darauf stürzen
   (Regel `hz_void_edge`), Gegner sterben.

**E-a15 `ab_gravity_flip`** – Sereth `schwerkraftwechsel` (Phase III, Hintergrund). Params: `duration`, `pullSpeed`.
1. `t = 0`: Richtungspfeil über die ganze Plattform (VFX `ab_gravity_arrow`) für 3 s (`windup`). Richtung: eine von
   acht, nie dieselbe wie zuletzt; bevorzugt Richtungen, in denen hinter jedem Spieler noch ≥ 8 m Boden liegen.
2. Danach `duration` s: Alle Einheiten außer dem Boss werden mit `pullSpeed` m/s verschoben (Flag `gravity_resist`:
   halb). Geschosse nicht. Dieselbe Routine wie `hz_gravity_shift`.
3. Cooldown 12 s ergibt den Takt 3 s Ansage – 6 s Zug – 3 s Ruhe.

**E-a16 `ab_schlussvers`** – Sereth `schlussvers` (alle Phasen). Params: `t1`, `t2`, `t3` (LP-Schwellen 0,8 / 0,5 /
0,2), `maxHpCap`, `failSegments`, `pulseInterval`, `pulseDmg`, `pulseGaps`.
1. Auslösung: sobald der LP-Anteil eine Schwelle unterschreitet (jede genau einmal), nach dem laufenden Angriff, mit
   Vorrang vor allem. Schaden über die Schwelle hinaus bleibt erhalten, aber während des Wirkens ist Sereth
   `invulnerable`.
2. `t = 0`: Sie schwebt zum Arena-Tag `boss`. Beide Resonanzkristalle laden sich (VFX `ab_verse_charge`), ein
   Vers-Balken (7 s) erscheint im Boss-HUD. Währenddessen sendet sie alle `pulseInterval` s einen einzelnen Klangring
   (Geometrie von `klangring`, aber 1 Ring mit `pulseGaps` Lücken, Schaden `pulseDmg` × Schadenswert).
3. **Erfolg** (Mechanik `ab_zweistimmig`, c5): Der Vers bricht. Sie ist `ai.params.muteDuration` s stumm (keine
   Angriffe, kein Hintergrund-Angriff startet) und nimmt +`muteVulnBonus` Schaden.
4. **Misserfolg** (`t = windup` = 7 s): `dmg` × Schadenswert als Seelenschaden an allen Spielern, gedeckelt auf
   `maxHpCap` × MaxLP, nicht durch Dash vermeidbar – der Konter ist die Mechanik. Außerdem fallen `failSegments`
   Segmente wie bei `ab_leerensturz` (1 s Kontur), auch in Phase I und II.

**E-a17 `ab_double_quote`** – Sereth `zitat_doppel` (ab Verdammnis). Params: `quotes`, `stagger`.
1. Wählt `quotes` verschiedene Zitat-Angriffe aus der aktuellen Phase. Nicht kombiniert werden `zitat_flut` +
   `zitat_frost` (Schub zur Kante bei Vereisung) und `zitat_flut` + `zitat_wurzel`.
2. `t = windup` (1,4 s Ansage beider Stimmen, selbst ohne Schaden): Das erste Zitat startet mit eigenem Windup und
   Telegraph, `stagger` s später das zweite. Schaden = Zitat-`dmg` × `dmg` dieses Angriffs. Beide Zitate gehen auf
   Cooldown und gelten in `ab_zitate` als gespielt.

**E-a18 `ab_player_quotes`** – Sereth `stimmen_der_spieler` (nur NG+). Params: `powerPct`, `both`.
1. Für jeden Spieler (`both = 1`; solo: zweimal derselbe) dessen ausgerüsteten Seelenakt als gegnerische Kopie
   ausführen: Besitzer = Boss, Stärke × `powerPct`, Ziele vertauscht (Schaden/Kontrolle trifft Spieler,
   Heilung/Schild wirkt auf den Boss). Die Kopien folgen im Abstand von 0,8 s.
2. Telegraph während des Windups: die Fläche des Seelenakts, sonst ein Kreis r 5 m um den betroffenen Spieler.
3. Lässt sich ein Seelenakt nicht sinnvoll umkehren (reine Wiederbelebung/Übertragung): stattdessen eine Ringwelle
   r 8 m um den Boss mit `dmg` 0,6.

**E-a19 Effekt-Skript `ab_split`** (onDeath Splitterling). Args: `count`, `hpPct`, `dmgPct`, `scale`, `scatter`.
Erzeugt `count` Instanzen derselben EnemyDef als **Generation 1**: MaxLP = `hpPct` × MaxLP des Originals, Schaden ×
`dmgPct`, Modell und Radius × `scale`, Position ± `scatter` m, 0,4 s Spawn-Animation ohne Angriff. Generation 1 löst
`ab_split` nicht aus, gibt keine XP und keinen Loot und erbt keine Elite-Affixe. Kein Split bei Tod durch Sturz.
„Raum geräumt“ erst, wenn auch Generation 1 tot ist.

**E-a20 Effekt-Skript `ab_implosion_fizzle`** (onDeath Implosionskeim). Args: `pullRadius`, `pullDuration`,
`pullSpeed`. Nur wenn der Keim nicht an der eigenen Explosion starb: `pullDuration` s Sog zur Todesposition, kein
Schaden.

### b) Verwendete Bibliotheksmuster und ihre Params

| # | Muster | Params, auf die sich die Daten verlassen |
|---|---|---|
| E-b1 | `melee_arc` | `radius` Reichweite ab Mittelpunkt · `angle` voller Kegelwinkel · `hits` Anzahl Schläge (Standard 1) · `hitInterval` s zwischen Schlägen (jeder Schlag neu telegraphiert) · `lunge` m Vorwärtsschritt beim Einschlag · `knockback` m |
| E-b2 | `thrust` | `length`, `width` des Rechtecks ab Mittelpunkt · `lunge` m · `knockback` m |
| E-b3 | `slam` | `radius` · `offset` m vor dem Gegner (0 = auf sich selbst) · `knockback` m vom Zentrum weg |
| E-b4 | `ground_aoe` | `radius` · `count` Marker je Zielpunkt · `perPlayer` 1 = ein Zielpunkt je lebendem Spieler, 0 = nur das Ziel · `minCount` Mindestzahl Marker insgesamt (solo: Rest zufällig im Umkreis 8 m) · `spread` m Streuung (erster Marker exakt) · `lead` 0–1 Vorhalt · `delay` s: Marker erscheinen bei `t = windup`, detonieren bei `windup + delay` · `interval` s zwischen Markern · `duration` s Lebensdauer der Zone `zone`, die nach der Detonation entsteht |
| E-b5 | `charge` | `length` max. Strecke · `width` · `speed` m/s · `knockback` m · `stunSelfOnWall` s Eigenbetäubung bei Wandtreffer (0 = keine). Vor `hz_void_edge` hält der Ansturm an; unter `ai.params.edgePushHpBelow` taumelt der Kettenschlepper dort `edgeStagger` s |
| E-b6 | `leap` | `radius` Landekreis · `airTime` s (Telegraph am Zielpunkt ab `t = 0`, Landung bei `windup + airTime`) |
| E-b7 | `shot` | `lead` 0–1 Vorhalt; `proj` |
| E-b8 | `spread` | `count` Geschosse · `angle` Fächer gesamt; `proj` |
| E-b9 | `burst` | `count` · `interval` s · `jitter` ° Zufallsabweichung · `retarget` 1 = jeder Schuss zielt neu (Bosse wechseln dabei zwischen den Spielern); `proj` |
| E-b10 | `ring` | Ringwelle um den Gegner: `radius` Endradius · `speed` m/s · `width` Ringdicke · `count` Ringe · `interval` s · `gaps` Lücken je Ring · `gapAngle` ° je Lücke · `gapShift` ° Drehung der Lücken von Ring zu Ring (erster Ring zufällig) · `knockback` m nach außen · `hitsEnemies` 1 = trifft und stößt auch andere Gegner |
| E-b11 | `spiral` | `arms` · `count` Schüsse je Arm · `interval` s · `rotSpeed` °/s; `proj` |
| E-b12 | `mortar` | `count` · `radius` Einschlagkreis · `spread` m um das Ziel · `airTime` s (Kreis-Telegraph so lange) · `interval` s · `perPlayer`; `proj` (lobbed) |
| E-b13 | `beam` | `count` Strahlen, gleichmäßig verteilt · `length` · `width` · `duration` s · `tickInterval` s (`dmg` je Tick) · `rotSpeed` °/s (Drehsinn zufällig; Linien-Telegraph zeigt die Startlage, ein Pfeil den Drehsinn) |
| E-b14 | `breath` | `radius` Kegellänge · `angle` · `duration` s · `tickInterval` s · `sweep` ° Schwenk über die Dauer |
| E-b15 | `wave` | Rechteckfront: `width` Frontbreite · `length` Laufstrecke · `speed` m/s · `push` m Mitnahme in Laufrichtung (kann über `hz_void_edge` tragen). Start am Gegner, Richtung aufs Ziel |
| E-b16 | `pull` | Kreis-Modus: `radius` · `duration` s Sog nach dem Windup · `pullSpeed` m/s · `endRadius` Schadenskreis am Ende · `lead`; optional `zone` (entsteht am Ende im Zentrum). Linien-Modus (wenn `length` gesetzt): `length`, `width`, `speed` der Kette, `pullTo` m – der erste getroffene Spieler wird bis auf `pullTo` m herangezogen |
| E-b17 | `teleport_strike` | `radius` · `behind` 1 = hinter das Ziel · `offset` m Abstand · `swapTargets` 1 = die Zwillinge tauschen vorher ihr Ziel (hält 6 s) |
| E-b18 | `summon` | `count` · `cap` max. gleichzeitig lebende Beschworene dieses Beschwörers · `spawnRadius` m · `interruptible` (E-11) · `atTeleportFields` 1 = Spawn an den Teleportfeldern der Arena; `summon` = EnemyDef-id |
| E-b19 | `shield_allies` | `radius` · `shieldPct` Schild in Anteil der MaxLP des Verbündeten · `duration` s · `minAllies` nur wählbar ab so vielen Verbündeten im Radius |
| E-b20 | `sweep` | rotierende Klingenlinie um den Gegner: `radius` Länge · `width` Breite · `angle` überstrichener Winkel · `duration` s; Telegraph: Kreis plus Drehsinn-Pfeil |
| E-b21 | `enrage` | `dmgMul` · `speedMul` · `cdMul` · `duration` (0 = dauerhaft) · `segmentInterval` s (nur Sereth: danach fällt alle so viele Sekunden ein Segment, c7) |

### c) Bossmechaniken

**E-c1 `ab_zwei_stimmen`** (Risswandler, Phase 1). `ai.params`: `turnInterval`, `turnTime`, `backDamageBonus`.
- Zustand `activeHalf` (Start: 1 = Klinge). Die Front der aktiven Hälfte zeigt zum Ziel; die andere Front zeigt 180°
  entgegengesetzt. Erlaubt sind Angriffe mit `half ∈ {0, activeHalf}`.
- Alle `turnInterval` s – oder sofort, wenn 3 s lang kein Angriff der aktiven Hälfte in Reichweite war – dreht sich der
  Boss in `turnTime` s um 180° (kein Angriff, die Bundringe blitzen auf), `activeHalf` wechselt, neues Ziel = der
  Spieler, der der neuen Front am nächsten steht.
- Treffer von Angreifern im rückwärtigen Halbkreis (Seite der inaktiven Hälfte) zählen × (1 + `backDamageBonus`).
- Solo: unverändert (Flanke in den `recover`-Fenstern).
- Arena-Zustand `ab_riss_ganz`: drei Teleportfeld-Paare aktiv, Platte intakt.

**E-c2 `ab_gemeinsam_loesen`** (Risswandler, Phase 2) mit Phasenskript `ab_teilung`. `ai.params`: `splitHpShare`,
`splitWindow`, `splitReviveHpPct`, `splitReviveCast`, `splitSoloSharePct`, `splitMinDistance`.
- `ab_teilung` (während `onEnter.duration`, unverwundbar): Die Boss-Entität wird zur **Klingenhälfte** (Modellvariante
  1). Eine zweite Instanz derselben BossDef entsteht als **Weberhälfte** (Variante 2) am Arena-Tag `half_b`, die
  Klingenhälfte springt zu `half_a` (≥ `splitMinDistance` m Abstand). Jede Hälfte erhält `splitHpShare` × die
  aktuellen Boss-LP als eigene MaxLP. Der Bossbalken zeigt beide Hälften als zwei Segmente.
- Angriffsfilter: Klinge `half ∈ {0, 1}`, Weber `half ∈ {0, 2}`; Cooldowns je Hälfte. Die Klingenhälfte jagt, die
  Weberhälfte hält 8–12 m Abstand.
- **Koop „Gemeinsam lösen“:** Fällt eine Hälfte auf 0 LP, stirbt sie nicht, sondern kniet (nicht anvisierbar,
  Countdown-Ring `splitWindow` s). Fällt die andere innerhalb des Fensters, sterben beide → Bosstod. Sonst richtet
  sich die kniende in `splitReviveCast` s mit `splitReviveHpPct` × ihrer MaxLP wieder auf. Beliebig oft; der Enrage
  begrenzt das.
- **Solo:** Schaden an einer Hälfte wird zu `splitSoloSharePct` zusätzlich auf die andere übertragen (ignoriert
  Rüstung/Resistenz, kein Krit, sichtbar als Seelenlinie). Die Fensterregel bleibt bestehen.
- Ist im Koop ein Spieler kampfunfähig, gilt die Solo-Regel, bis er wieder steht.
- Arena-Zustand `ab_riss_geteilt`: Das mittlere Teleportfeld-Paar (Glyphe 2) erlischt. Ein 2 m breiter Streifen
  `Cracked` zieht sich durch die Plattenmitte. Die Leerenlaternen flackern.

**E-c3 `ab_ueber_kreuz`** (Spiegelzwilling, beide Phasen). `ai.params`: `shadowDistance`, `crossDamageTakenPct`,
`crossReflectPct`, `crossReflectCapPct`, `soloEchoDelay`, `soloEchoDmgPct`.
- Koop-Start: zwei Instanzen der BossDef, Z1 an Spieler 1 gebunden, Z2 an Spieler 2 (Modellvariante = Klasse des
  gebundenen Spielers). **Ein gemeinsamer LP-Vorrat** (BossDef.hp einmal skaliert); Phasen hängen am Vorrat.
- Jeder Zwilling zielt nur auf seinen Spieler und hält `shadowDistance` m Abstand (er spiegelt dessen seitliche
  Bewegung). Ausnahmen: `kreuzschnitt`, `tauschblick`.
- **Über Kreuz:** Schaden von Spieler i (auch Beschwörungen, DoTs, Zonen) am **eigenen** Zwilling Zi wird mit
  `crossDamageTakenPct` multipliziert, und `crossReflectPct` des ursprünglichen Treffers fällt als Seelenschaden auf
  den Spieler zurück – gedeckelt auf `crossReflectCapPct` × MaxLP je Treffer, höchstens ein Rückwurf je 0,25 s, nie
  unter 1 LP. Schaden am Zwilling des Partners zählt voll.
- Lesbarkeit: Jeder Zwilling trägt die Spielerfarbe seines gebundenen Spielers als Bodenring.
- Ist ein Spieler kampfunfähig, verblasst sein Zwilling (kein Rückwurf, nur `spiegelhieb`/`spiegelschuss` mit +50 %
  Cooldown) und beschattet den Überlebenden mit. Nach der Wiederbelebung gilt wieder die Bindung.
- **Solo:** ein Zwilling plus sein **Echo**: Jeder Angriff des Zwillings wird `soloEchoDelay` s später von einer nicht
  anvisierbaren Silhouette am ursprünglichen Ort wiederholt, Schaden × `soloEchoDmgPct`. Kein Rückwurf.

**E-c4 `arena_hazard_cycle`** (wiederverwendet; Spiegelzwilling, Phase 2). `ai.params`: `cycleInterval`, `cycleWarn`,
`cycleDuration`, `cycleSegments`.
Alle `cycleInterval` s bekommen `cycleSegments` zufällige Bodenplatten der Arena (ihre `hz_shifting_arena`-Instanzen)
`cycleWarn` s lang die Kontur und sind dann `cycleDuration` s lang `Pit`. Nie Platten im Umkreis 2 m um eine
Spiegelplatte, höchstens eine Platte mit Spieler darauf, nie mehr als 30 % der Fläche gleichzeitig.

**E-c5 `ab_zweistimmig`** (Sereth, alle Phasen; aktiv nur während `schlussvers`). `ai.params`: `crystalWindow`,
`muteDuration`, `muteVulnBonus`, `soloEchoHold`, `crystalWanderMinDifficulty`, `crystalWanderInterval`.
- Zwei `soul_crystal` an den Arena-Tags `crystal_l` / `crystal_r`. Außerhalb des Verses dunkel und inaktiv.
- Während des Verses sind sie geladen und **treffbar** (jeder Schadenstreffer eines Spielers zählt; keine LP). Je
  Kristall werden Zeitpunkt und Spieler des letzten Treffers gemerkt; der Kristall zeigt dessen Spielerfarbe.
- **Koop-Pflicht:** Erfolg, wenn Kristall L von Spieler A und Kristall R von Spieler B ≠ A getroffen wurden und die
  Treffer höchstens `crystalWindow` s auseinanderliegen. Ein Spieler allein kann im Koop nicht beide bedienen.
- **Solo (und Koop mit kampfunfähigem Partner):** Interaktion (0,5 s halten) an einem Kristall setzt dort ein
  **Seelenecho** (`soloEchoHold` s). Trifft der Spieler danach den anderen Kristall, schlägt das Echo im selben Moment
  zu → Erfolg.
- Erfolg/Misserfolg: a16. Nach dem Vers entladen sich die Kristalle.
- **Ab Albtraum** (`crystalWanderMinDifficulty`): Die Kristalle stehen auf fallfähigen Segmenten. Alle
  `crystalWanderInterval` s außerhalb eines Verses – und immer, wenn ihr Segment fallen soll – gleitet jeder Kristall
  in 1,5 s auf ein zufälliges stehendes Außensegment seiner Plattformhälfte; die Tags wandern mit.
- **NG+:** Kristalltreffer brechen den Vers nicht. Er bricht nur durch eine echte Resonanz (beide Seelenakte binnen
  2 s). Damit sie bezahlbar ist, gibt jeder Treffer auf einen geladenen Kristall +8 Seelenenergie (1 s interne
  Abklingzeit). Solo-NG+: eigener Seelenakt, während ein Seelenecho an einem Kristall steht.

**E-c6 `ab_zitate`** (Sereth, Phase II und III). `ai.params`: `quoteMinGap`, `quoteAnnounceTime`.
- Die fünf Zitat-Angriffe (`params.quote` 1 Urdan, 2 Malgrath, 3 Oswin, 4 Ylvara, 5 Merek) bilden einen Beutel: jedes
  genau einmal in Zufallsfolge, dann neu mischen. Zwischen zwei Zitaten mindestens `quoteMinGap` s.
- Vor jedem Zitat `quoteAnnounceTime` s lang: Banner mit `EnemyAttackDef.name`, Audio-Stinger, und das Licht aus ihrem
  Riss nimmt die Farbe des zitierten Trägers an (Art-Anforderung A-17). Diese Zeit liegt **vor** dem Windup.
- Das Phasen-Banner der Phase II nutzt `onEnter.announce`. In Phase III gibt es keine Texte, nur Banner ohne Wort
  (Glyphe des Trägers).

**E-c7 `ab_kanzel_kippt`** (Sereth, Phase III) mit Phasenskript `ab_ketten_reissen`. `ai.params`: `maxFallenPct`,
`tiltInterval`, `respawnInvuln`.
- `ab_ketten_reissen` (während `onEnter.duration`): Die Ketten an den Tags `chain2` und `chain5` reißen
  (VFX `ab_chain_snap`), die Plattform kippt sichtbar (Kamera-Rollwinkel 3°, kein Einfluss auf die Sim).
- Die Mechanik führt Buch über die Segmente (stehend/gefallen, Flächenanteil nach Zellen) und erzwingt
  `maxFallenPct`. Rücksetzpunkt nach einem Sturz: Mittelpunkt des nächsten stehenden Segments, `respawnInvuln` s
  unverwundbar.
- Sie stellt sicher, dass `schwerkraftwechsel` mindestens alle `tiltInterval` s läuft (der Angriff hat Vorrang vor
  der Gewichtung, sobald sein Cooldown frei ist).
- Nach dem Enrage (`endloser_vers`, `segmentInterval`): alle 10 s fällt ein weiteres Segment, auch über
  `maxFallenPct` hinaus, bis nur noch Mittelsegment und vier innere Segmente stehen.
- Arena-Zustände der Kanzel:
  - `ab_kanzel_vers`: alle 17 Segmente intakt, sechs Ketten straff, Kristalle dunkel.
  - `ab_kanzel_stimmen`: nur Darstellung – die Segmentfugen beginnen magenta zu glimmen, Trümmer steigen, die
    Orgelpfeifen pulsieren in der Farbe des aktuellen Zitats.
  - `ab_kanzel_schweigen`: zwei Ketten gerissen, Fugen hell, `leerensturz` und `schwerkraftwechsel` freigegeben,
    Ambiente-Ton weg (nur Musik p3), das Licht von unten wird mit jedem gefallenen Segment stärker.
