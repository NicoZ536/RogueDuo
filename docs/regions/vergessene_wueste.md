# Die vergessene Wüste (`vergessene_wueste`, Kürzel `vw`) – Siegel des Vergessens

Kapitel 5 · Gegnerstufen 34–42 · Leitfarbe `#b08a52` · Emissiv-Akzent Türkis `#3fd0c0`.
Vorgabe: `docs/REGION_BRIEFS.md` §5, `docs/STORY_BIBLE.md` Kapitel V.

Daten: `src/data/content/enemies/vergessene_wueste/**` (9 Gegner, 2 Siegelwächter, Hauptboss, 8 Geschosse, 9 Zonen,
Mechanik-Tabelle `VW_BOSS_MECHANICS`) und `src/data/content/world/vergessene_wueste/**` (Region, 3 Expeditionen,
8 Gefahren, 25 Props, 8 Segen + 1 Zone, 2 Modifikatoren). Selbsttest: `tests/unit/data/regions/vergessene_wueste.test.ts`.
Simulation: `src/sim/regions/vergessene_wueste/**` (Muster, Mechaniken, Gefahren, KI, Generator `gen/`), Tests:
`tests/unit/sim/regions/vergessene_wueste/**`. Registrierung in `enemies/index.ts`, `world/index.ts` und `sim/index.ts`.
**Was umgesetzt ist und wo es abweicht, steht im Abschnitt „Umsetzungsstand“ am Ende.**

Dieses Dokument beschreibt Engine- und Art-Verdrahtung. Alle Zahlen stehen in den Daten (`params`); hier
steht, **was sie bedeuten**. Der Selbsttest prüft, dass jede hier geforderte Skript-id in den Daten vorkommt und umgekehrt.

**Gemeinsame Konventionen der Daten**

- `windup` ist die Dauer der Bodenankündigung; der Schaden fällt am Ende des Windups. Winkel in Grad (voller
  Öffnungswinkel), Längen in Metern, Zeiten in Sekunden. `dmg` multipliziert den Schadenswert des Gegners.
- `trackUntil`: Sekunden ab Windup-Beginn, in denen die Ankündigung dem Ziel folgt; danach steht sie fest.
- `knockback`/`force` stehen in Engine-Einheiten: 9 entspricht 1 m Rückstoß.
- `needsLos: 0`: der Angriff braucht keine freie Sichtlinie (sonst stünde der Boss hinter einem Regal untätig da).
- `cdGroup`: Angriffe desselben Gegners mit gleicher Gruppe teilen sich die Abklingzeit. `supersedes: 1`: ist dieser
  Angriff verfügbar (Schwierigkeit/NG+), fällt die schwächere Variante derselben Gruppe aus der Auswahl.
- `weight: 0`: wird nie zufällig gewählt, sondern nur durch die genannte Regel ausgelöst (`vw_rewind`, `vw_devour`, `enrage`).
- Schwierigkeitsstufen: Wanderer 0 · Veteran 1 · Albtraum 2 · Verdammnis 3; `ngPlus` = Ewige Finsternis.
- Gefahren-Schaden als Anteil der maximalen LP des Opfers (`dmgPctMaxHp`); Bosse/Elite erleiden ein Zehntel.
- Beschworene Gegner (Urnen, Eisäcke, Trugbilder, Leib-Käfer) geben weder XP noch Beute und zählen nicht für Quests.

---

## Engine-Anforderungen

### (a) Eigene Angriffsmuster (18)

**`vw_glyph`** – Glyphe schreiben (Sandschreiber `schweigeglyphe`/`fluchglyphe`, Grabwächter `glyphenplatten`,
Skarabäenmutter `glyphe_brand`/`glyphe_reif`/`glyphe_funke`).
1. Windup-Beginn: `count` Kreis-Ankündigungen mit `radius`. Die ersten `atPlayers` (Standard 1) liegen auf lebenden
   Spielern (Ziel zuerst, dann Partner), die übrigen zufällig im Umkreis `spread` um das Ziel; Mittelpunkte mindestens
   `radius` auseinander. Die Kreise stehen sofort fest (kein Nachführen).
2. Windup-Ende: Spieler im Kreis erleiden `dmg` als `dtype` und `status`. An jeder Stelle entsteht `zone` für
   `zoneDuration` s mit Radius `radius` (überschreibt die ZoneDef).
3. **Verwischen** (Zonen-Tag `smudgeable`): Jede Glyphe merkt sich ihr „Opfer“ (den Spieler, auf den sie gelegt wurde;
   Zufallsglyphen haben keines). Betritt ein **anderer** Spieler den inneren Bereich (Abstand ≤ 0,6 × Radius) oder
   dasht **irgendein** Spieler durch die Glyphe, wird ihre Restdauer einmalig mit `smudge` multipliziert (VFX
   `burst_sand`, Visual-Variante „verwischt“). Der Verwischende ist 1 s gegen die Ticks dieser Zone immun. Solo wirkt
   also der eigene Dash.
4. Unterbrechung: Hat der Wirker `ai.params.interruptible = 1` und erleidet er im Windup einen Treffer ≥ 4 % seiner
   max. LP oder harte Kontrolle, bricht der Zauber ab (halbe Abklingzeit). Bosse sind nie unterbrechbar.

**`vw_strike_boon`** – Streichung (Sandschreiber `streichung`, Grabwächter `namensraub`, NG+ `namensraub_beide`).
1. Windup: eine 0,6 m breite Linien-Ankündigung vom Wirker zum Zielspieler, die dem Ziel folgt (`targets: 2` = je eine
   Linie pro Spieler).
2. Windup-Ende: Besteht Sichtlinie (`needsLineOfSight`: Wände und hohe Props unterbrechen), ist das Ziel höchstens
   Reichweite + 2 m entfernt und nicht in Dash-Unverwundbarkeit, werden `count` zufällige aktive Segen des Ziels für
   `duration` s **gestrichen**: Ihr ModBundle wird aus dem CompiledBuild entfernt und danach wieder eingesetzt.
   Höchstens ein gestrichener Segen je Spieler gleichzeitig (weitere Treffer verfallen). Ohne Segen: `weaken` 4 s.
3. Anzeige: Segen-Symbol bei **beiden** Spielern durchgestrichen (HUD-Ereignis „boonStruck“: Spieler, Segen-id, Dauer).
4. `interruptible: 1` wie bei `vw_glyph`.

**`vw_plate_rotation`** – Plattenrotation (Stundenwächter). Haltung für `duration` s: bewegt und dreht sich weiter
(Drehrate aus der KI), greift nicht an. Abwechselnd `closed` s geschlossen – Treffer, deren Quelle im frontalen Bogen
`frontAngle` liegt, werden vollständig negiert (kein Schaden, kein Status, Text „Blockiert“, `EntFlag.Shielded`) – und
`open` s offen (normaler Schaden). Treffer von hinten zählen immer; bei Flächen/DoTs entscheidet die Position der
Quelle bzw. des Zonenzentrums. `countsAsAttack: 1`: zählt für den Aufzieh-Zähler.

**`vw_rewind`** – Aufziehen (Stundenwächter `aufziehen`, Grabwächter `aufziehen` in Phase 1, `aufziehen_schnell` in
Phase 2). Nie zufällig gewählt. Die Engine zählt abgeschlossene Angriffe (Gewicht > 0 oder `countsAsAttack`) seit dem
letzten Aufziehen; nach `after` Angriffen ist die nächste Aktion erzwungen das Aufziehen: `duration` s Stillstand
(Anim `stunned` als Aufzieh-Pose), kein Frontalblock, erlittener Schaden +`damageTaken` (more), eingehende kritische
Trefferchance +`critTaken` (additiv). Nicht durch Kontrolle verlängerbar. Beim Grabwächter gilt die Variante, die in
der aktuellen Phase gelistet ist.

**`vw_brood_urn`** – Brut-Urne (Urnenhüterin). Windup: Kreis (r 1 m) `placeDist` m vor der Wirkerin auf begehbarem,
gefahrfreiem Boden. Danach steht dort die Prop `vw_brood_urn` als zerstörbare Entität (LP = PropDef × Gegner-LP-
Skalierung der Stufe). Erste Brut nach `firstSpawn` s, dann alle `interval` s `count` × `summon` (0,6 s Spawn-Anim),
solange weniger als `cap` Beschworene dieser Wirkerin leben. Höchstens `maxUrns` Urnen je Wirkerin; bei Maximum ist
das Muster nicht wählbar. Urnen überleben die Wirkerin und brüten weiter; sind sonst keine Gegner mehr im Raum,
zerfallen sie (kein Blockieren des Raumabschlusses).

**`vw_mirage_split`** – Trugbilder (Truggestalt). Windup-Ende: Die Gestalt verschwindet 0,3 s; danach stehen
`count` + 1 gleiche Körper auf einem Kreis mit Radius `spread` um die alte Position (`shuffle`: die echte nimmt einen
zufälligen Platz). Trugbilder sind Instanzen von `summon` (dieselbe EnemyDef) mit Illusions-Kennzeichen: `illusionHp`
Trefferpunkte (jeder Treffer löst sie auf, VFX `teleport_arcane_mirage`), verursachen keinen Schaden (ihre Angriffe
zeigen Ankündigungen, treffen aber nicht), wirken selbst kein `trugbilder`, leben `lifetime` s und vergehen mit der
echten. Darstellung: siehe (e).

**`vw_forget_ally`** – Vergessen (Namenloser). Ziel: verbündeter Gegner (nicht er selbst, kein Boss/Wächter, kein
anderer Namenloser, nicht bereits vergessen, nicht mit `mark`) im Umkreis `allyRange`, bevorzugt niedrigster LP-Anteil
(`preferLowHp`). Windup: sichtbare dünne Linie zum Ziel (Stil „hazard“). Wirkung: Ziel erhält `duration` s `stealth` +
`invulnerable`: nicht anvisierbar, kein Schaden, DoTs pausieren; es **kann in dieser Zeit keine Angriffe beginnen**
und wird für Spieler als 15-%-Umriss gezeichnet. `mark` auf dem Ziel beendet die Wirkung sofort.

**`vw_trap_lanes`** – Fallenbahnen (Grabwächter `fallenbahn`, ab Albtraum `fallensturm`). Die Arena hat `of` Bahnen
(Tags `lane1…`, Rechteck über die ganze Hallenbreite, Breite `width`). Gewählt werden `lanes` verschiedene Bahnen,
bevorzugt solche mit Spielern; **nie alle** – mindestens eine Bahn bleibt frei. Windup-Beginn: alle gewählten Bahnen
zeigen Rechteck-Ankündigungen mit Reihenfolge-Marken. Windup-Ende: Bahn 1 feuert `volleys` Salven im Abstand
`volleyInterval` (Geschoss `proj`, alle 0,8 m über die Breite; je Salve höchstens ein Treffer pro Spieler: `dmg` +
`status`). Jede weitere Bahn feuert `lanePause` s nach der vorigen; ihre Ankündigung füllt sich in dieser Pause.
Bolzen enden an hohen Props (Deckung an den Hallensäulen).

**`vw_burrow_strike`** – Eingraben und Auftauchen (Dünenbrecher `auftauchen`, Skarabäenmutter `eingraben`,
Sandverschlinger `auftauchen`; dort mit `needsLos: 0`).
1. Anim `burrow`; `burrowTime` s unter dem Sand: nicht anvisierbar, unverwundbar (`EntFlag.Burrowed`), bewegt sich
   mit `burrowSpeed` m/s zum Ziel (sichtbare Sandwelle).
2. Danach beginnt `windup`: Kreis `radius` am Ziel, folgt `trackUntil` s, steht dann fest.
3. Einschlag: `dmg`, Rückstoß `knockback` vom Zentrum, `status`; `zone` mit `zoneRadius` für `zoneDuration` s
   (Gegner mit `ignoresQuicksand` und der Wirker ignorieren sie).
4. `exposed` s danach: handlungsunfähig, +`exposedTaken` erlittener Schaden (offener Bauch, Standard +25 %).
5. Sandverschlinger in Phase III (`ai.params.stationaryFromPhase`): Der Leib bleibt im Zentrum; stattdessen bricht
   eine Körperschlinge am Ziel aus dem Boden (gleiche Ankündigung/Wirkung, ohne Schritt 1 und 4).

**`vw_maw`** – Schlund (Sandverschlinger `schlund`). Windup: Kegel (`angle`, `length`) vom Maul; Richtung wird bei
Windup-Beginn festgelegt. Danach `duration` s Sog: Spieler im Kegel werden mit `pullForce` m/s zum Maul gezogen
(Bewegen und Dash bleiben möglich), alle `tickInterval` s `dmg` + `status`. Hohe Props zwischen Spieler und Maul
unterbrechen den Sog (Sichtlinienprüfung). Buchkäfer im Kegel werden eingesogen und sterben. Erreicht ein Spieler den
Kreis `mawRadius` am Maul, löst das **einmal** je Schlund den Folgeangriff `verschlingen` aus. Der Boss steht während
des Sogs still und dreht sich nicht.

**`vw_devour`** – Verschlingen (Sandverschlinger `verschlingen`, nur als Folge von `schlund`: `followUp: 1`). Kreis `radius` am
Maul, Windup 0,6 s (Zuschnappen). Wer am Ende noch im Kreis steht und nicht dasht, erleidet `dmg`; der nächste Spieler
(`maxTargets`) wird verschluckt und die Mechanik `vw_devour` beginnt (siehe c). Ein zweiter Spieler im Kreis wird
6 m weggeschleudert – es wird nie mehr als einer verschluckt.

**`vw_forget_skill`** – Vergessen (Sandverschlinger `vergessen`, ab Albtraum `vergessen_beide`, NG+ `alles_vergessen`).
- Normalfall: je Ziel (`targets`) ein Kreis `radius` am Spieler, folgt `trackUntil` s, steht dann fest. Windup-Ende:
  Spieler im Kreis erleiden `dmg` und **vergessen** `slots` zufällige der drei Fähigkeiten (kein Grundangriff, Dash,
  Ultimate; bevorzugt solche ohne laufende Abklingzeit) für `lockDuration` s: nicht einsetzbar, Abklingzeit läuft
  weiter. Das Symbol erscheint im HUD **beider** Spieler als fehlend (neuer Zustand je Spieler, vgl. REGION_BRIEFS §9.4).
- `arenaWide: 1` (`alles_vergessen`): eine Ring-Ankündigung füllt in `windup` s die ganze Arena. Getroffen wird, wer
  beim Einschlag weder in Dash-Unverwundbarkeit ist noch hinter einem hohen Prop ohne Sichtlinie zum Boss steht
  (`safeBehindTall`). Wirkung `lockSoulAct: 1`: Seelenakt-Taste `lockDuration` s gesperrt (`slots: 0` = keine Fähigkeit).

**`vw_sandstorm_waves`** – Sturm (Sandverschlinger `sturm`, Phase III). Arena-Zauber.
1. Windup (Brüllen), dann `announce` s Ankündigung: Windrichtung als große Pfeil-Decals über dem Boden.
2. `waves` Wellen zu je `waveDuration` s mit `gap` s Pause; jede Welle dreht die Windrichtung um `turnDeg`
   (erste: zufällige Haupthimmelsrichtung; die nächste wird in der Pause angekündigt).
3. In einer Welle: Spieler außerhalb des Windschattens erleiden alle `tickInterval` s `dmg`, werden mit `pushForce`
   m/s in Windrichtung geschoben, `status` mit Chance; Sichtradius schrumpft auf `sightRadius`.
4. **Windschatten**: Rechteck auf der windabgewandten Seite jedes hohen Props, Länge `shadowLength`, Breite =
   Prop-Durchmesser × `shadowWidth` (gleiche Definition wie `hz_sandstorm`). Erinnerungsinseln schützen nicht vor Wind.
5. Der Boss greift währenddessen weiter an (kein `schlund`). Nach der letzten Welle leuchten die Silbenplatten
   (`vw_name_syllables`, refs.afterAttack).
6. Angezeigt werden die **sicheren** Streifen (Stil „soul“, nicht feindlich), nicht die Gefahrenfläche. `needsLos: 0`.

**`vw_urn_throw`** – Urnenwurf (Urnenhüterin). Kreis `radius` am Ziel ab Windup-Beginn, `airTime` s Flug, Einschlag mit
`dmg`; `summonCount` Käfer schlüpfen, solange weniger als `cap` Beschworene der Wirkerin leben.

**`vw_glass_beam`** – Brennstrahl (Glasschütze). Rechteck `length` × `width`, folgt dem Ziel `trackUntil` s; danach
`duration` s Strahl mit Treffern alle `tickInterval` s. `blockedByTall: 1`: endet am ersten hohen Prop. `refract: 1`:
trifft er eine `vw_sunglass_lens`, läuft er von dort zum nächsten Spieler (≤ 10 m); die Ankündigung zeigt den Knick.

**`vw_cross_waves`** – Gegenläufige Sandwogen (Sandverschlinger `sandwoge`, `needsLos: 0`). `count` Rechtecke `length` ×
`width` nebeneinander, seitlicher Versatz `lateralOffset`, `opposite: 1`: die zweite läuft vom anderen Rand entgegen.
Die Front läuft nach dem Windup mit `speed` m/s; je eine Gasse bleibt frei.

**`vw_inscribe`** – Beschrieben (Skarabäenmutter `beschrieben`). Kreis `radius` am Ziel, folgt `trackUntil` s;
`preferFarther: 1` wählt den weiter entfernten Spieler. Treffer hängt den Schwarm an (Mechanik `vw_inscribed`).

**`vw_brood_call`** – Brutruf (Skarabäenmutter `brutruf`). `sacs` Eisäcke beginnen sofort, in `hatchTime` s zu schlüpfen
(`count` Käfer je Sack, Deckel `cap`); steht kein Sack mehr, kommen `fallbackCount` neben ihr aus dem Boden.

### (b) Bibliotheksmuster und die Parameter, auf die sich die Daten verlassen (20)

| Muster | Parameter (Bedeutung) | Verwendet von |
|---|---|---|
| `melee_arc` | `reach` Radius des Bogens ab Angreifermitte · `angle` voller Winkel, Richtung bei Windup-Beginn fest · `hits`/`hitInterval` Mehrfachtreffer (je `dmg`) · `knockback` | Buchkäfer, Sandläufer, Truggestalt, Dünenbrecher, Grabwächter, Skarabäenmutter |
| `thrust` | `length`, `width` Rechteck ab Angreifer · `lunge` m Vorwärtsbewegung im Stoß | Stundenwächter, Grabwächter |
| `slam` | `radius` · `offset` Abstand des Kreiszentrums vor dem Angreifer (0 = um sich) · `knockback` | Stundenwächter, Grabwächter, Sandverschlinger |
| `ground_aoe` | `radius` · `count` Kreise · `perTarget` so viele Kreise je Spieler · `spread` Streuradius der übrigen · `interval` s zwischen den Einschlägen · `zoneDuration`/`zoneRadius` für `zone` an jedem Einschlag · `needsLos` | Grabwächter `stundenglasfeld`, Sandverschlinger `treibsandfeld`, `stundenglas` |
| `leap` | `radius` Landekreis (steht ab Windup-Ende fest) · `maxDist` · `airTime` · `quicksandStuck` s festgesetzt und verwundbar, wenn der Landepunkt in Treibsand liegt | Buchkäfer, Sandläufer |
| `shot` | `count` · `proj` | Namenloser |
| `spread` | `count` Geschosse · `angle` Fächerwinkel | Glasschütze |
| `burst` | `count` · `interval` s zwischen Schüssen · `jitterDeg` Streuung in Grad · `retarget: 1` zielt je Schuss neu | Sandverschlinger `tafelwurf` |
| `ring` | `count` je Ring · `rings` · `ringInterval` · `rotateEach` Verdrehung zwischen Ringen in Grad | Skarabäenmutter `papiersturm` |
| `spiral` | `arms` · `duration` · `interval` s zwischen Schüssen je Arm · `rotSpeed` Grad/s | Sandverschlinger `scherbenspirale` |
| `mortar` | `count` · `radius` Einschlagkreis · `spread` Streuung um das Ziel · `airTime` Flugzeit · `interval` · `zoneDuration` für `zone` · `needsLos` | Sandverschlinger `glasregen` |
| `breath` | `length`, `angle` · `duration` · `tickInterval`; Richtung ab Windup-Ende fest | Skarabäenmutter `seitensturm` |
| `wave` | Wand: `length` Laufstrecke · `width` · `speed` · `count` – Ring: `radius` · `speed` · `count` im Abstand `interval` · `gaps` Lücken von `gapDeg` Grad, je Ring um `rotateEach` Grad gedreht · `initialCd` | Dünenbrecher `sandwoge`, Stundenwächter `drei_schlaege` (NG+) |
| `line` | `arms` Linien durch einen Punkt am Ziel · `length` · `width` · `delay` s Ankündigung · `waves` Durchgänge im Abstand `waveInterval`, je um `rotateEach` Grad gedreht · `initialCd` | Sandschreiber `zeile_um_zeile` (NG+) |
| `charge` | `length`, `width`, `speed` · `knockback` · `wallStun` s Selbstbetäubung bei Aufprall auf eine Wand · `destroysProps: 1` zerstört zerstörbare Props und Arena-Regale in der Bahn · `followUp: 1` = nur als Fortsetzung (`nachsturm` nach `doppelsturm`) · `initialCd` | Sandläufer `sandfegen` (NG+), Skarabäenmutter, Sandverschlinger `duenenwalze` |
| `push` | `reach`, `angle` · `force` Rückstoß in m | Urnenhüterin |
| `sweep` | `reach` · `angle` überstrichener Bogen · `sweepTime` s für den Bogen (Treffer, wenn die Linie passiert) · `knockback` · `alternate: 1` wechselt die Startseite | Grabwächter `pendelhieb`, Sandverschlinger `armfeger` |
| `teleport_strike` | `radius` Kreis am Ankunftspunkt (ab Windup-Beginn sichtbar) · `behind` m hinter dem Ziel | Truggestalt |
| `buff_allies` | `radius` · `cleanse` Anzahl entfernter Schwächungen je Verbündetem · `duration` (0 = kein Buff) | Namenloser `tilgen` |
| `enrage` | `dmgMul`, `speedMul`, `cooldownMul`; ausgelöst nur durch `enrageAfter` · `permanentStorm: 1` (Sandverschlinger): `vw_sandstorm_waves` läuft danach ohne Pausen | beide Wächter, Sandverschlinger (`raserei`) |

#### Neue Angriffe gewöhnlicher Gegner

Nur in der Ewigen Finsternis (`ngPlus`), Muster der Bibliothek (`docs/ENEMY_GUIDE.md` §3).

| Gegner | Angriff | Muster | Was sich ändert |
|---|---|---|---|
| Sandläufer | `sandfegen` „Sandfegen“ | `charge` | fegt auf einer Bahn durch das Ziel |
| Stundenwächter | `drei_schlaege` „Drei Schläge“ | `wave` | drei Schockringe, deren Lücken wie Zeiger weiterrücken |
| Sandschreiber | `zeile_um_zeile` „Zeile um Zeile“ | `line` | drei Paar Linien nacheinander, jedes um 60° gedreht |

`initialCd` = s bis zur ersten Verfügbarkeit nach dem Erscheinen. Alle Ansagen dauern mindestens 0,75 s; geprüft in `tests/unit/sim/ai/ngplus.test.ts`.

### (c) Boss-Mechaniken

Zahlen und Verweise: `VW_BOSS_MECHANICS` in `enemies/vergessene_wueste/mechanics.ts`; die Phasen tragen sie als
`BossPhaseDef.mechanicParams`.

**`vw_key_plates`** – Grabwächter Phase 2, „Zwei Schlüssel“. `anchors` Platten (Interaktionsobjekt
`plate`, Tags `key1`, `key2`) leuchten `firstDelay` s nach Phasenbeginn auf. Stehen **gleichzeitig** Spieler auf allen
Platten und halten das `hold` s, blockiert das Federwerk: Boss `stun` s handlungsunfähig (Skript-Zustand, ignoriert
Statusimmunität), +`damageTaken` erlittener Schaden, laufende Angriffe brechen ab. Danach sind die Platten `rearm` s
dunkel. Verlässt jemand die Platte vor Ablauf, beginnt das Halten neu. **Solo:** Wer kurz auf der ersten Platte steht,
lässt dort ein Seelenecho zurück, das sie `soloEcho` s belastet; der Spieler läuft zur zweiten.

**`vw_shifting_walls`** – Grabwächter Phase 2. Zwei Schienenwände (`rail1`, `rail2`) wechseln alle `interval` s
(erstmals nach `firstDelay`) zwischen zwei Stellungen und verlegen den direkten Weg zwischen den Schlüsselplatten;
Vorwarnung, Fahrt und Schieben wie `hz_shifting_room`.

**`vw_turning_ring`** – Sandverschlinger Phase I–III. Der äußere Bodenring (r 10–18 m, sechs Segmente) dreht sich alle
`interval` s (erstmals nach `firstDelay`) nach `announce` s Vorwarnung in `moveTime` s um `stepDeg`; alles darauf
(Spieler, Gegner, Regale, Treibsand- und Scherbenzonen) fährt mit. Die Silbenplatten fahren erst ab Schwierigkeit
`platesRideMinDifficulty` mit; darunter bleiben sie ortsfest.

**`vw_egg_sacs`** – Skarabäenmutter, Eisäcke (Prop `vw_egg_sac`, Tags `egg1…6`)
stehen von Beginn an. Alle `interval` s (erstmals nach `firstDelay`) beginnt ein zufälliger stehender Sack zu schlüpfen: `hatchTime` s
Kreis-Ankündigung (r 1,5 m, Stil „hazard“) und Pulsieren; wird er in dieser Zeit zerstört, schlüpft nichts, sonst
platzt er und entlässt `count` × `refs.enemy` (solange weniger als `cap` leben). Phase 2: langsamerer Takt, und
zerstörte/geplatzte Säcke wachsen nach `respawnDelay` s nach (`respawn: 1`). Der Sturmlauf der Mutter zerstört Säcke
in seiner Bahn (`destroysProps`). Kein Solo-Unterschied.

**`vw_inscribed`** – Skarabäenmutter Phase 2, „Beschrieben“ (Koop). Ausgelöst durch einen Treffer von `beschrieben`.
Der Markierte trägt die angehängte Zone `vw_zone_inscribed_swarm` für `duration` s; ihr Tick-Schaden steigt je
Sekunde um `rampPerSecond`. **Abschlagen:** Treffer des Partners, deren Fläche/Geschoss den Markierten berührt, treffen
den Schwarm statt den Partner (`partnerDamageToMarked: 0`); `hitsToClear` Treffer lösen ihn auf, Feuertreffer zählen
`fireHitWeight`-fach. Aufgelöst: Schwarm stirbt, die Mutter taumelt `clearStagger` s. Läuft die Dauer ab: Stoß von
`expireDmgPctMaxHp` der max. LP auf den Markierten, Schwarm vergeht. **Solo:** Die Fackelbahn (Kohlebecken `vw_brazier`
an den Tags `torch1…5`) brennt in Phase 2; `soloDashes` Dashes durch die Bahn innerhalb von `soloLaneWindow` s
brennen den Schwarm ab. Die Fackelbahn funktioniert auch im Koop als zweite Lösung.

**`vw_devour`** – Sandverschlinger, alle Phasen, „Verschlingen“ (Koop). Der Verschluckte wird in die Leibkammer
(Tag `belly`) versetzt; dort greifen ihn `bellyAdds` × `refs.enemy` an („Gelesenes“), und alle `bellyTickInterval` s
erleidet er den Schaden von `verschlingen` als Mahl-Tick. Am
Boss leuchtet die Kehle (`refs.weakPointVfx`) als Schwachpunkt mit `throatHpPct` der Boss-max.-LP. **Koop:** Der
Partner trifft die Kehle (Treffer von vorn zählen doppelt) → Ausspeien. **Solo** (oder Partner kampfunfähig): Der Verschluckte richtet im Leib
`soloBellyHpPct` der Boss-max.-LP Schaden an (jeder Treffer im Leib zählt) oder tötet alles „Gelesene“ → Ausspeien. Ausspeien:
Spieler landet 6 m vor dem Maul, Boss taumelt `spitStagger` s und erleidet +`spitDamageTaken`. Nach `bellyDuration` s
ohne Befreiung: `failDmgPctMaxHp` Schaden, Ausspeien ohne Taumeln. Danach ist dieser Spieler `immunityAfter` s nicht
erneut verschlingbar. Im Leib erlittener Schaden kann den Spieler kampfunfähig machen; er wird dann ausgespien.

**`vw_name_syllables`** – Sandverschlinger Phase II und III, „Der Name“ (**Koop-Pflichtmechanik**). Sechs
Silbenplatten (`plate`, Tags `syl1…6`) tragen die Silben `ME, REK, THO, LEN, SAH, REM` (Zuordnung je Kampf zufällig;
zusammengehörige Silben liegen mindestens 120° auseinander). Sie leuchten nach jedem `sturm` und sonst alle
`interval` s (erstmals nach `firstDelay`) für `glow` s (allein `soloGlow` s). Stehen beide Spieler `hold` s gleichzeitig auf **ME + REK**,
erlischt dieses Paar und **THO + LEN** ist gefordert (innerhalb desselben Leuchtens oder beim nächsten). Jedes richtige
Paar: Boss „zögert“ `stun` s (benommen, Angriffe brechen ab) und erleidet +`damageTaken` Schaden. Nach THO + LEN
beginnt die Folge von vorn. Steht ein Spieler länger als 0,35 s auf einer falschen Platte (SAH, REM oder die zweite Hälfte vor der ersten),
trifft ihn sofort `vergessen` (`wrongLock` s, ohne Ankündigung, kein Schaden) und das Leuchten endet. Leuchtende
Platten sind in Phase III sicherer Boden (kein Sog). **Solo:** Wer kurz auf der ersten Platte steht, lässt ein Seelenecho
zurück (`soloEcho` s) und stellt sich auf die zweite. **Schwierigkeit:** ab Veteran (`platesRideMinDifficulty`) fahren die Platten mit dem
Bodenring; ab Albtraum ersetzt `vergessen_beide` das einfache `vergessen`; ab Verdammnis stehen nur vier Regale.
**NG+** (`ngBlurred`): Die Silben sind verwischt und nur lesbar, solange ein `vw_zone_hourglass`-Feld die Platte
überdeckt oder der Betrachter in einem steht. **Musik:** Bei jedem richtigen Paar spielt `refs.music` eine weitere
Stimme des Themas ein (Audio-Zustand an die Mechanik koppeln).

**`vw_maelstrom`** – Sandverschlinger Phase III. Die Arena wird zum Strudel: Außerhalb der Erinnerungsinseln zieht es
alle Spieler mit `pull` m/s zum Zentrum und setzt alle `sandedEvery` s einen Stapel `sanded`. Im Kern (`coreRadius`
um `center`, dauerhaft markiert, scharf nach 2 s) zusätzlich `coreDmgPctMaxHp` Schaden je Sekunde. Von den sechs Inselankern (`island1…6`, ortsfest) sind
`activeIslands` aktiv (Kreis `islandRadius`, kein Sog, kein `sanded`); alle `swapInterval` s versinkt eine Insel und
eine andere steigt auf (`swapAnnounce` s Vorwarnung: die sinkende bröckelt, die neue schimmert). Treibsand- und
Scherbenzonen entstehen weiterhin, auch auf Inseln. Kein Solo-Unterschied.

**Phasenwechsel-Skripte (`onEnter.script`)** – jeweils während `onEnter.duration` unverwundbar:
- `vw_gw_overwind` (Grabwächter 2): dreht das Federwerk hörbar über; setzt den Aufzieh-Zähler zurück, schaltet die
  Schlüsselplatten frei.
- `vw_sm_open_wings` (Skarabäenmutter 2): Flügeldecken klappen auf (Modellzustand „offen“, Schrift emissiv), die
  Kohlebecken der Fackelbahn entzünden sich.
- `vw_sv_rise` (Sandverschlinger II): taucht im Zentrum auf, richtet sich auf, Sand fällt ab (Modellwechsel
  Wurm → Torso), legt die Silbenplatten frei.
- `vw_sv_maelstrom` (Sandverschlinger III): sinkt im Zentrum zum Maul zusammen (ortsfest ab hier), startet
  Dauer-Sandsturm-Optik und `vw_maelstrom`; der erste `sturm` folgt nach 6 s.

**`arenaState`-ids** (Ereignis `env`): `vw_gw_p1_sealed` (Bahnen scharf, Platten dunkel) · `vw_gw_p2_walls`
(Schienenwände aktiv, Platten leuchten) · `vw_sm_p1_brood` (sechs Eisäcke, Kohlebecken kalt) · `vw_sm_p2_torches`
(Fackelbahn brennt) · `vw_sv_p1_buried` (Sanddecke geschlossen, Platten verborgen, 6 Regale / 4 ab Verdammnis) ·
`vw_sv_p2_archive` (Glaskuppel im Zentrum sichtbar, Platten frei) · `vw_sv_p3_maelstrom` (Strudel, Inseln, Sturm).

**Raserei:** `enrageAfter` (Wächter 300 s, Boss 660 s) löst den Angriff `raserei` (Muster `enrage`) aus.

### (d) Gefahren-Skripte

| Skript | Gefahr(en) | Regeln und Parameter |
|---|---|---|
| `vw_quicksand` | `hz_quicksand`, Zonen mit Tag `quicksand` | Im Feld: Bewegung −`slow`. Ein Sinkwert je Einheit füllt sich in `sinkTime` s (außerhalb baut er sich mit `sinkDecay`/s ab). Voll: `root` bis zur Befreiung, einmalig `dmgPctMaxHp`, langsamer Zug zum Zentrum (`pullToCentre` m/s). Befreiung: eigener Dash, **Zug des Partners** (Interaktion „Herausziehen“, `pullHold` s halten, Reichweite `pullRange`) oder nach `rootMax` s von selbst. Gegner mit Bedrohung ≤ `lightThreatMax`, Tag `light` oder `ai.params.ignoresQuicksand` ignorieren das Feld; andere Gegner sinken ebenso ein (Sandläufer: `quicksandStuck`). |
| `vw_sandstorm` | `hz_sandstorm` | Nur bei Wetter `sandstorm`. Wellen alle `interval` s (erste nach `firstDelay`), je `announce` s Ankündigung (Windpfeile, Ton, HUD-Hinweis), dann `waveDuration` s Sturm aus einer Richtung (je Welle neu, in der Ankündigung sichtbar). Im Sturm: Sichtradius `sightRadius`; außerhalb des Windschattens alle `tickInterval` s `dmgPctMaxHp` und alle `sandedEvery` s ein Stapel `sanded`. Windschatten: auf der windabgewandten Seite jedes hohen Props ein Rechteck der Länge `shadowLength` und der Breite Prop-Durchmesser × `shadowWidth`. Gegner sind nicht betroffen; Truggestalt: nur die echte wirft einen Schatten. |
| `vw_hidden_trap` | `hz_hidden_trap` (`kind` 0), `hz_hidden_trap_blade` (1), `hz_hidden_trap_floor` (2) | Unsichtbare Druckplatte (`plateRadius`) an der HazardInst-Position, Darstellung nur als Schimmer mit Deckkraft `shimmer`. Betritt eine nicht fliegende Einheit die Platte, läuft `delay` s eine normale rot-orange Ankündigung, dann: **0 Pfeilsalve** – Rechteck `length` × `width` in `dir`, `volleys` Salven im Abstand `volleyInterval`, je `dmgPctMaxHp` + `bleed` (Chance `bleedChance`); **1 Pendelklinge** – Kegel `radius`/`angle` in `dir`, `swings` Schwünge im Abstand `swingInterval`; **2 Fallboden** – Rechteck der Instanz (`r` × `h`) wird für `openTime` s zu Pit; wer darauf steht, stürzt (`dmgPctMaxHp`) und erscheint am nächsten Rand. Danach `rearm` s inaktiv. **Entschärfhebel:** Solange ein Spieler den `lever` mit Tag `disarm` hält (oder ein Seelenecho ihn 20 s hält), sind alle Fallen des Raums inaktiv und sichtbar. Gegner lösen Fallen aus und werden getroffen. |
| `vw_shifting_room` | `hz_shifting_room` | Die Instanz (Rechteck) beschreibt eine Schiene; alle Props `vw_bookshelf_rail` (bzw. Arena-Segmente) darin gehören zur Gruppe. Alle `interval` s (+ `phase` der Instanz): `announce` s Vorwarnung (Sandrieseln-Partikel, Ticken, Bodenlinie der Zielstellung), dann fährt die Gruppe in `moveTime` s zur nächsten von `positions` Stellungen entlang `dir`. Einheiten im Weg werden mit `pushSpeed` m/s **geschoben**, nie gequetscht (steht eine Wand dahinter, hält die Gruppe an und versucht es 1 s später erneut). Kollision und Sichtlinien folgen der neuen Stellung. |
| `vw_glass_shards` | `hz_glass_shards`, Zonen mit Tag `glass_shards` | Gehen ist folgenlos. Durchquert eine Einheit das Feld per Dash/Ansturm/Sprung (`dashOnly`), erleidet sie `dmgPctMaxHp` und `bleedStacks` Stapel `bleed` für `bleedDuration` s (höchstens alle `icd` s). Einheiten mit Rüstung ≥ `armorIgnore` ignorieren das Feld. |
| `vw_dust_devil` | `hz_dust_devil` | Nur bei Wetter `dust_devils` (2–3 je Raum). Kreis `radius`, wandert mit `speed` m/s, ändert die Richtung zufällig um bis zu `turnDeg`/s, prallt an Wänden ab. Berührt er eine Einheit: Stoß `pushForce` m in seine Laufrichtung und `sandedStacks` Stapel `sanded` (höchstens alle `icd` s je Einheit). Kein Schaden. |

### (e) KI-Sonderwünsche je Gegner

Allgemeine Archetyp-Parameter, die die Daten setzen: `aggro` (m, ab hier wird das Ziel verfolgt), `min`/`max`
(Wunschabstand), `orbit` (m, Umkreisen zwischen Sprüngen/Stichen), `retreat` (s Rückzug nach dem Stich), `protectRadius`
(m um bewachte Verbündete), `blockArc`/`blockReduce` (Schildbogen in Grad, Schadensanteil), `turnRate` (Grad/s),
`comboGap` (s Pause zwischen Boss-Angriffen), `ignoresQuicksand: 1` (kein Einsinken, keine Bremse).

| Gegner | Archetyp | Über den Archetyp hinaus |
|---|---|---|
| `vw_buchkaefer` | `chaser` | `surround`: umkreist das Ziel statt Schlange zu stehen; ignoriert Treibsand. Wird vom `schlund` eingesogen. Geschlüpfte Käfer geben keine Beute. |
| `vw_sandlaeufer` | `leaper` | Verlangsamungen (`slow`, `chill`, `sanded`) halten `slowDurationMul`-fach; landet er in Treibsand: `quicksandStuck` s festgesetzt und verwundbar. |
| `vw_stundenwaechter` | `guardian` | Dreht sich mit `turnRate` Grad/s (umlaufbar); stellt sich zwischen Spieler und Verbündete (`protectRadius`); zieht sich nach `vw_rewind.after` Angriffen auf. |
| `vw_glasschuetze` | `kiter` | Ein Nahkampftreffer (Tag `melee`) im Windup/Kanal des `brennstrahl` bricht ihn ab (`interruptOnMeleeHit`). Stellt sich bevorzugt so, dass eine `vw_sunglass_lens` zwischen ihm und dem Ziel liegt. |
| `vw_sandschreiber` | `caster` | `interruptible` (siehe `vw_glyph`). Wählt `streichung` nur, wenn das Ziel mindestens einen Segen hat. |
| `vw_urnenhueterin` | `summoner` | `hideBehindAllies`: hält Verbündete zwischen sich und den Spielern; Gesamtdeckel `cap` der Muster; `onDeath` entlässt zwei Käfer (Effekt-Skript `vw_spawn_enemies`). |
| `vw_truggestalt` | `assassin` | Nach dem Stich `retreat` s Rückzug auf `orbit`. Trugbilder tragen `EntFlag.Illusion` (Snapshot); Schatten im Sandsturm und Deckkraft bei `heat_shimmer` leitet der Renderer daraus ab. |
| `vw_duenenbrecher` | `chaser` | Läuft oben und taucht mit `auftauchen` (`vw_burrow_strike`) ab; danach offener Bauch: +`exposedTaken` erlittener Schaden, keine Aktion. Frostschaden oder `chill`/`freeze`: `frostLock` s kein Abtauchen. Ignoriert Treibsand. |
| `vw_namenloser` | `support` | Hält den Abstand `min`–`max` und bleibt bei seinen Verbündeten; `vergessen` nie auf markierte oder unverletzte Ziele; greift nur mit `leere_seite` an, wenn kein Verbündeter Hilfe braucht. |
| `vw_mb_grabwaechter` | `boss` | `meleeBias`: Anteil Nahkampfangriffe, wenn ein Spieler in Reichweite ist; `comboGap` s Pause zwischen Angriffen; bleibt nach `fallenbahn` stehen, bis die erste Bahn gefeuert hat. Der Wortwechsel `dlg_mb_grabwaechter` läuft in `cs_vw_mb_grabwaechter_intro`. |
| `vw_mb_skarabaeenmutter` | `boss` | Sturmlauf bevorzugt Bahnen, in denen ein Spieler vor einer Wand steht; meidet eigene Eisäcke **nicht** (Spieler können sie ködern). |
| `boss_sandverschlinger` | `boss` | `burrowedInPhase: 1`: in Phase I außerhalb seiner Angriffe unter dem Sand (nicht anvisierbar, sichtbare Sandwelle), nach jedem Angriff `recover` lang oben und verwundbar. Phase II: aufgerichtet, bewegt sich langsam. `stationaryFromPhase: 3`: ab Phase III ortsfest im Zentrum (dreht sich nur). |

### (f) Raumgenerator `gen_vergessene_wueste`

Verwendete Kachelarten: `Floor`, `FloorAlt`, `Wall`, `Pit`, `Sand`, `Bridge`, `Cracked`, `Ice` (nur Glaswüste);
**nicht** verwendet: `Water`, `Lava`. `Sand`-Kacheln sind immer von einer `hz_quicksand`-Instanz gleicher Form
überdeckt (dekorativer Sand ist `Floor`/`FloorAlt`).

Themen je Expedition: `vw_exp1` Dünenmeer → Begrabene Stadt (letzte zwei Ebenen Archivgrüfte) · `vw_exp2`
Archivgrüfte → Stundenarchiv · `vw_exp3` Glaswüste (Ebenen 1–5) → Stundenarchiv (6–10) → Rotunde.

| Thema | Grundriss | Kacheln | Gefahren | Props | Licht / Wetter |
|---|---|---|---|---|---|
| `vw_duenenmeer` | offen, 40–52 × 28–40 m, organischer Umriss (Rauschblase), keine Innenwände | `Floor` Sand; `FloorAlt` festgetretener Karawanenpfad zwischen den Ausgängen; `Wall` nur Dünenkämme/Fels am Rand und 2–4 Felsinseln; `Sand` 2–4 Flecken r 2,5–4 m abseits des Pfads | `hz_quicksand` auf jedem Sandfleck; `hz_sandstorm` bei Wetter `sandstorm`; 2–3 `hz_dust_devil` bei `dust_devils` | `vw_dune_ridge` (Dekor, viel), `vw_signpost_blank` an Pfadgabeln, `vw_obelisk_blank`/`vw_sandstone_pillar` (hoch), `vw_sandstone_pillar_broken`, `vw_rib_arch`, `vw_blank_gravestone` in Gruppen, `vw_awning_tattered` | Dämmerlicht außen; Wetter: `still_noon` 40 %, `heat_shimmer` 20 %, `sandstorm` 25 %, `dust_devils` 15 %. **Windschatten-Regel:** bei `sandstorm` mindestens ein hohes Prop je 12 × 12 m |
| `vw_begrabene_stadt` | 36–48 × 24–36 m; Gassen als Gräben: Raster aus Wandblöcken (begrabene Häuser) mit 4–6 m breiten Gassen und 1–2 Plätzen 10 × 10 m | `Floor` Sand; `FloorAlt` freigewehtes Pflaster; `Wall` Hausblöcke; `Sand` in Sackgassen; `Pit` 1–2 eingestürzte Keller 3 × 3 m; `Bridge` Planke über einen Keller; `Cracked` Dachziegel-Abkürzung über einen Block (stürzt zu `Pit`) | `hz_quicksand` in Sackgassen; `hz_sandstorm` bei `sandstorm` (Gassen quer zum Wind sind Windschatten) | `vw_roof_buried`, `vw_tower_top` (hoch), `vw_awning_tattered`, `vw_signpost_blank`, `vw_urn_scroll`, `vw_scroll_heap`, `vw_statue_scribe` auf Plätzen, `vw_clockwork_servant` | wie Dünenmeer, `sandstorm` 20 % |
| `vw_grabkammern` | innen, 24–36 × 16–28 m; 2–4 rechteckige Kammern (BSP) mit 3 m breiten Gängen | `Floor` Stein; `FloorAlt` eingelegte Bahnen (Hinweis auf Fallenrichtung); `Wall`; `Pit` nur unter ausgelösten Fallböden | 3–6 verborgene Fallen je Raum (50 % `hz_hidden_trap`, 30 % `hz_hidden_trap_blade`, 20 % `hz_hidden_trap_floor`) in Gängen, Türdurchgängen und um Truhen; **ein** `lever` (Tag `disarm`) je Raum, ohne Falle erreichbar, ≥ 10 m vom Ausgang | `vw_urn_scroll` in Reihen, `vw_scroll_heap`, `vw_lectern`, `vw_statue_scribe` (hoch), `vw_sandstone_pillar`, `vw_gold_tablet` (Dekor), `vw_clockwork_servant`, `vw_brazier` (Licht) | `darkness` 0,5; türkise Punktlichter an Tafeln, warme an Kohlebecken; kein Wetter (`still_noon`) |
| `vw_stundenarchiv` | innen, 32–44 × 24–32 m; ein großer Lesesaal mit Mittelgang, quer dazu 3–5 Schienen | `Floor` Steinparkett; `FloorAlt` Schienenstreifen; `Wall`; optional 1–2 Getriebeschächte (`Pit` 2 × 4 m) mit `Bridge` | je Schiene eine `hz_shifting_room`-Instanz (Rechteck über die Schiene, `dir` = Achse, `phase` versetzt, sodass nie alle zugleich fahren) | `vw_bookshelf_rail` (2–3 je Schiene), `vw_bookshelf` (zerstörbar, Zusatzdeckung), `vw_hourglass_large`, `vw_lectern`, `vw_clockwork_servant` (Staubwedel-Pose), `vw_gear_pile`, `vw_gold_tablet`, `vw_scroll_heap`; 2 `vw_sunglass_lens`, wenn Glasschützen im Raum sind | `darkness` 0,4; türkise Lichter (`0x3fd0c0`) an Stundengläsern und Schienenköpfen; kein Wetter |
| `vw_glaswueste` | offen, 36–48 × 28–36 m, kantiger Umriss | `Floor` verglaster Sand; `FloorAlt` klare Glasplatten (spiegelnd); `Wall` Glasgrate am Rand; `Ice` 1–2 Spiegelglas-Flächen (rutschig); `Pit` schmale Glasspalten; `Cracked` dünnes Glas über einer Spalte | 4–7 `hz_glass_shards` (Kreise r 2–3,5 m oder Bänder) **auf den direkten Linien zwischen Deckungen**, sodass Dash-Wege Blut kosten | `vw_glass_spire` in Gruppen (hoch, zerstörbar → neues Scherbenfeld), `vw_sunglass_lens`, `vw_obelisk_blank`, `vw_sandstone_pillar_broken`, `vw_gold_tablet`, `vw_rib_arch` | Außenlicht mit starken türkisen Reflexen; Wetter: `heat_shimmer` 50 %, `still_noon` 35 %, `sandstorm` 15 % |

**Staging je Raumtyp**
- `start`: kleines Lager (`vw_awning_tattered`, `campfire`, `tent`), kein Wetter, keine Gefahren.
- `combat`: Thema wie oben; Gegner erscheinen aus dem Sand (Anim `spawn`) bzw. hinter Regalen.
- `elite`: runder Platz 26 × 26 m im Thema mit vier hohen Props im Quadrat (Deckung/Windschatten), keine Fallen.
- `treasure`: Grüfte-Kammer; die Truhe steht in einem Ring aus drei verborgenen Fallen, Hebel in Sichtweite.
- `merchant`: Staging `camp_merchant` – Quendels Lager unter einem `vw_tower_top`, windstill.
- `event`: Stagings laut Story-Bibel §9.4: `blank_grave` (ein `vw_blank_gravestone` auf leerem Dünenkamm), `hourglass`
  (ein `vw_hourglass_large` in einer Nische, `altar`), `mirage` (leere Düne, Luftflimmern, Stadt-Silhouette als
  Backdrop), `beetle_nest` (Kreis aus `vw_urn_scroll` und `vw_scroll_heap`), `camp_merchant`, `lantern_dune` (NG+:
  einzelner Dünenkamm, eine brennende Sonnenglas-Laterne als `altar`, unberührter Sand, windstill).
- `shrine`: Lesepult (`vw_lectern`) mit `shrine` zwischen zwei `vw_statue_scribe`.
- `secret`: hinter einem `vw_bookshelf_rail`, das als `secret_wall` zur Seite fährt.
- `challenge`: „Windschatten“ – Dünenmeer-Arena mit Dauersturm; sechs `vw_bookshelf` als einzige Deckung, Gegnerwellen
  zerstören sie nach und nach.
- `rest`: `campfire_rest` unter einem `vw_tower_top`; `still_noon`.
- `puzzle` (Seelenrätsel): Stundenarchiv-Saal mit zwei `plate` beiderseits einer Schiene; beide müssen belastet sein,
  während das Regal zwischen ihnen wandert (Solo: Seelenecho).
- `story`: `signpost_ruin` (`sb_vw_1`: Kreis aus `vw_signpost_blank` und Grabsteinen, ein Stein mit zwei Kerben als
  `memory_echo`), `camp_merchant` (`sb_vw_2`), `lecture_hall_buried` (`sb_vw_3`: halb verschütteter Hörsaal, Stufenränge
  aus `FloorAlt`, `vw_lectern` vorn), `vault_glass` (`sb_vw_4`: Gewölbe mit Glastafeln, `vw_gold_tablet`,
  `vw_sunglass_lens`, kaltes Türkislicht), `ritual_archive` (`sb_vw_5`: Vorraum der Rotunde, ein Pult mit dem Vertrag),
  `ritual_archive_after` (`sb_vw_6`: die Arena nach dem Kampf, Sand ruht, Glaskuppel frei).

**`arena_grabwaechter`** (Gruftvorhalle, Raumtyp `miniboss`, 36 × 29 im Raster): Halle mit abgetreppten Seitenkammern,
Pfeilerreihe und versiegeltem Tor im Norden. Tags: `boss`, `center`, `seal`, `lane1…4` (West-Ost-Fallenbahnen, je
2,4 m breit, `FloorAlt`), `key1`/`key2` (Schlüsselplatten in den Seitenkammern, rund 20 m auseinander), `rail1`, `rail2`
(Schienenwände aus `vw_bookshelf_rail`, fahren Nord–Süd). Vier hohe Säulen als Deckung gegen Bolzen und `namensraub`.
Zustände: `vw_gw_p1_sealed`, `vw_gw_p2_walls` (siehe c).

**`arena_skarabaeenmutter`** (eingestürzter Lesesaal, `miniboss`, 41 × 33): unregelmäßiges Oval mit Schuttkegeln und
Nischen. Tags: `boss`/`center`, `egg1…6` (je drei vor Nord- und Südwand – ein Sturmlauf gegen die Wand zermalmt sie),
`torch1…5` (die Fackelbahn am Ostrand; die `vw_brazier` stehen 1,7 m **neben** der Bahn, damit man hindurchdashen kann).
Säulenstümpfe und Regale als Hindernisse. Zustände: `vw_sm_p1_brood`, `vw_sm_p2_torches`.

**`arena_sandverschlinger`** (Rotunde, `boss`, 52 × 40): Rund r ≈ 18 m mit vier Pfeilern an den Segmentgrenzen und sechs
Lesenischen, Ringfugen aus `FloorAlt`, Glaskuppel in der Mitte. Tags: `center` = `boss` = `seal`; `segment1…6`; `shelf1…6`
(`vw_bookshelf` bei r 12,4; ab Verdammnis nur vier); `glass1…4` (`vw_hourglass_large` bei r 8 auf den Diagonalen);
`syl1…6` (Silbenplatten bei r 15,6); `island1…6` (Inselanker bei r 11, um 30° versetzt); `belly` (Leibkammer mit
Rippenbögen im Osten, von Wand umschlossen, nur per Mechanik erreichbar). Spawns am Südrand.
Zustände: `vw_sv_p1_buried` → `vw_sv_p2_archive` → `vw_sv_p3_maelstrom` (siehe c).

**Tags für Zwischensequenzen** (vom Story-Paket benutzt): alle drei Arenen brauchen `boss`, `center` und `exit`; die
Rotunde zusätzlich `seal` (Siegelstelle unter der Glaskuppel, = `center`) und `npc` (Lioras Platz am Südrand).
Story-Räume setzen `npc`, `exit` und `center`. Umgebungswechsel aus den Zwischensequenzen, die der Renderer kennen
muss: `vw_sand_still` (Strudel und Sturm enden, Sand ruht, Glaskuppel frei), `weather_still_noon`, `seal_restore`.

### (g) Weitere Skripte, Tags und Vertragslücken

- **Effekt-Skripte** (`EffectOp { op: 'script' }`): `vw_spawn_enemies` (args `enemy`, `count`, `chance`, `radius`:
  mit Wahrscheinlichkeit `chance` erscheinen `count` Gegner im Umkreis `radius` der Quelle; Stufe = Raumstufe) ·
  `vw_spawn_hazard` (args `hazard`, `radius`, `duration`: temporäre kreisförmige Gefahreninstanz an der Quelle).
- **Zonen-Tags**: `quicksand` (Regeln von `hz_quicksand`), `glass_shards` (Regeln von `hz_glass_shards`), `smudgeable`
  (siehe `vw_glyph`), `time_slow` (Spieler-Geschosse innerhalb fliegen mit halbem Tempo; der Buff `vw_time_slow` der
  Zone halbiert Bewegung, Angriffs- und Wirktempo), `swarm`/`burnable` (siehe `vw_inscribed`).
- **Prop-Explosion**: `destructible.explodes` + `onDestroy` mit Ziel `aoeSelf` trifft **alle** Einheiten im Radius um
  das Prop (Spieler und Gegner).
- **Modifikator-Skripte**: `vw_mod_sandstorm` (erzwingt in jedem Kampfraum `hz_sandstorm` mit den Modifikator-`params`
  statt der Gefahren-`params`; in Innenräumen bläst er durch die Türen) · `vw_mod_strike_boons` (bei Raumbeginn sind
  `count` zufällige Segen je Spieler für `duration` s gestrichen, Anzeige wie `vw_strike_boon`).
- **Segen**: `tag:projectile` + Param `pierce`, `slot:dash`/`tag:movement` + `cooldown`; `EffectOp cooldown` ohne
  `ability` verkürzt alle laufenden Abklingzeiten. Zone `vw_zone_boon_treibsand` gehört dem Spieler.
- **Frühere Vertragslücken:** (1) Mechanik-Parameter → `BossPhaseDef.mechanicParams`; (2) „Fähigkeit vergessen“, „Segen
  gestrichen“, „Seelenakt gesperrt“ → `src/sim/players/denials.ts`, `SlotHud.locked`, `PlayerHud.boonStruck`,
  `PlayerHud.soulActLock`, Ereignis `denied`; (3) Illusionen → `EntFlag.Illusion`; (4) `HazardInst` ohne Variante → drei
  HazardDefs für die verborgene Falle; (5) fahrende Props → `PropEnt.facing`, Ereignis `propMove`.

---

## Art-Anforderungen

Materialsprache: Sandstein `#b08a52` (hell `#c9a56a`, dunkel `#7a5c36`), Gold `#d9b36a`, Uhrwerk-Messing `#9c7a3c`,
verblichenes Leinen `#cfc3a4` (Schatten `#8f866f`), Sonnenglas `#e8c878`, Tinte/Schattenstoff `#3a2f26`.
**Ein** emissiver Akzent je Figur: Türkis `#3fd0c0`. Kein Pharaonen-Vokabular – das war eine Bibliotheksstadt.

### Modelle (prozedurale Low-Poly-ModelRecipes; Modell-id = Gegner-id)

| Modell | Archetyp | Proportionen und Teile | Palette | Emissiv | Silhouette | Sonder-Anims |
|---|---|---|---|---|---|---|
| `vw_buchkaefer` | insectoid | 0,5 m lang, flacher ovaler Leib, sechs kurze Beine, zwei Flügeldecken als Buchdeckel mit Rücken-Scharnier | Deckel `#7a5c36`, Leib `#3a2f26`, Seitenkanten `#cfc3a4` | türkise Naht zwischen den Deckeln | aufklappendes „Buch“ beim Angriff | `leap` (Deckel auf, Papierflügel), `spawn` (aus dem Sand) |
| `vw_sandlaeufer` | humanoid | 1,8 m, schlank, vorgebeugt; Kopf- und Gesichtstuch, lose Tuchbahnen an Armen, zwei Sicheln | Tücher `#cfc3a4`/`#8f866f`, Haut `#3a2f26`, Sicheln `#9c7a3c` | türkiser Schlitz, wo Augen wären | wehende Tuchenden, gekreuzte Sicheln | `leap`, `spin` |
| `vw_stundenwaechter` | construct | 2,2 m, tonnenförmiger Rumpf auf kurzen Beinen, goldene Gesichtsplatte ohne Züge, drei gebogene Schildplatten auf einem Ring um die Brust, Hammerarm | Messing `#9c7a3c`, Gold `#d9b36a`, Sandsteinsockel `#b08a52` | türkiser Kern hinter den Platten (sichtbar, wenn sie offen sind) | rotierender Plattenring | `block` (Ring dreht schnell), `stunned` (Aufzieh-Pose: Schlüssel im Rücken dreht), `attack_heavy` |
| `vw_glasschuetze` | humanoid | 1,8 m, aufrecht, schmaler Mantel; langer Stab mit faustgroßer Linse an einem Bügel | Mantel `#8f866f`, Stab `#7a5c36`, Linse `#e8c878` | Linse glüht Türkis beim Zielen | Stab mit Scheibe über dem Kopf | `channel` (Stab gesenkt, Linse im Licht), `shoot` |
| `vw_sandschreiber` | humanoid | 1,6 m, tief gebeugt, Buckel aus Schriftrollen, überlanger Griffel (2,4 m) wie ein Speer | Leinen `#cfc3a4`, Rollen `#b08a52`, Griffel `#3a2f26` | türkise Griffelspitze | Buckel + Diagonale des Griffels | `cast_ground` (zieht einen Kreis in den Sand), `cast2` (Durchstreich-Geste) |
| `vw_urnenhueterin` | humanoid | 1,9 m, breit durch die Schultertrage mit vier Urnen (zwei je Seite), langer Rock | Leinen `#8f866f`, Urnen `#b08a52` mit Golddeckel `#d9b36a` | türkises Siegel auf jeder Urne (erlischt, wenn geworfen) | Joch mit vier Gefäßen | `summon` (stellt Urne ab), `attack_heavy` (Wurf) |
| `vw_truggestalt` | humanoid (ohne Beine, Übergang zum floater) | 1,8 m, Umriss aus drei versetzten halbtransparenten Hüllen, nach unten in Flimmern auslaufend, feste goldene Maske | Hüllen `#c9a56a` mit 40–60 % Alpha, Maske `#d9b36a` | türkise Augenschlitze der Maske | Maske schwebt über flirrendem Körper | `special1` (Auflösen → Erscheinen), `cast1` (teilt sich) |
| `vw_duenenbrecher` | quadruped | 3,5 m lang, 1,6 m hoch, keilförmiger Pflugkopf, sechs überlappende Rückenplatten, heller Bauch, Schaufelschwanz | Platten `#b08a52`/`#7a5c36`, Bauch `#cfc3a4`, Pflugkante `#9c7a3c` | türkise Fugen zwischen den Platten (heller beim Auftauchen) | Pflugkeil vorn, gezackter Rücken | `burrow` (ab- und auftauchen), Pose „Bauch offen“ (auf der Seite, in `stunned`), `spin` |
| `vw_namenloser` | humanoid | 1,7 m, glatte Röhrenform ohne Gesicht, Arme vor der Brust um ein offenes leeres Buch | Leinen `#e8dfc8`, Buchdeckel `#7a5c36` | türkiser Schein aus den leeren Seiten | glatter Kopf-Oval, Buch als heller Fleck | `cast1` (Buch auf, Ziel verblasst), `cast2` (Blättern) |
| `vw_mb_grabwaechter` | construct (heavy) | 4 m, breiter Brustkorb mit offenem Federwerk (Zahnräder, Spiralfeder), Gesicht = glatte Kontobuch-Platte mit Linien, Hellebarde mit Schlüsselbart, großer Aufziehschlüssel im Rücken | Messing `#9c7a3c`, Gold `#d9b36a`, Sandstein `#7a5c36`, Platte `#cfc3a4` | türkise Feder im Brustkorb (pulsiert schneller in Phase 2) | Schlüssel im Rücken + Hellebarde | `special1` (stößt den Schlüsselbart in eine Bodenfassung), `stunned` (Feder blockiert, Schlüssel ruckt), `spin`, `roar` (Federwerk überdreht) |
| `vw_mb_skarabaeenmutter` | insectoid (heavy) | 5 m lang, 2,2 m hoch, gewölbter Panzer mit eingewachsenen Buchrücken, Zangen, zwei Flügeldecken; Zustand „offen“ zeigt Schriftflächen darunter | Panzer `#3a2f26`/`#7a5c36`, Buchrücken `#b08a52`/`#d9b36a`, Papier `#e8dfc8` | türkise Schrift unter den Flügeldecken (Phase 2 dauerhaft sichtbar) | Buckel voller Buchrücken | `special2` (Sturmlauf), `special1` (Flügel schlagen, Seitensturm), `burrow`, `roar`, `special3` (Papiersturm) |
| `boss_sandverschlinger` | serpent (Phase I) → heavy/humanoider Torso (ab Phase II) | **I:** Wurm aus Sandsteinplatten, 14 m, Maul als Strudel aus Platten. **II:** 7 m hoher Torso aus Schriftrollenhülsen, Goldtafeln und Regalbrettern, zwei überlange Arme (je 8 m), Gesichtsrest hinter zersprungener Lesebrille; Unterleib bleibt Sandstrom. **III:** Torso halb versunken, Maul am Boden | Sandstein `#b08a52`, Hülsen `#7a5c36`, Tafeln `#d9b36a`, Bretter `#3a2f26` | Brille aus Sonnenglas, türkis glühend; in Phase I glüht stattdessen die Kehle | Phase I: Strudelmaul; ab II: Brillengläser über langen Armen | `burrow`, `special1` (Schlund auf, Kehle sichtbar), `special2` (Zuschnappen), `special3` (Walze), `roar`, `stunned` („zögert“: Hände an der Brille), Modellwechsel in `vw_sv_rise` |

Trugbilder nutzen das Modell `vw_truggestalt`. Elite-Kontur und Affix-Schimmer nach Art Direction.

### Props (PropDef.id = visual)

| Prop | Form und Größe | Farben | Emissiv | Bewegung |
|---|---|---|---|---|
| `vw_sandstone_pillar` | runde Säule, 4 m hoch, r 0,9 m, glattgeschliffene Kannelur | `#b08a52`, Sockel `#7a5c36` | – | – |
| `vw_sandstone_pillar_broken` | Säulenstumpf 1,2 m mit Trommel daneben | wie oben | – | – |
| `vw_obelisk_blank` | Vierkant-Obelisk 5 m, alle Flächen glatt | `#c9a56a` | – | – |
| `vw_signpost_blank` | Holzpfahl 2 m mit drei leeren Brettern | `#7a5c36`, Bretter `#cfc3a4` | – | Bretter schwingen leicht |
| `vw_dune_ridge` | flacher Sandkamm 6 × 1,5 m, 0,4 m hoch | `#c9a56a` | – | Sandfahne bei Wind |
| `vw_roof_buried` | Flachdach-Ecke 4 × 4 m, schräg aus dem Sand | `#b08a52`, Ziegel `#7a5c36` | – | – |
| `vw_tower_top` | Turmspitze mit Bogenfenstern, 5 m über Sand | `#b08a52`, Kuppel `#d9b36a` | – | – |
| `vw_bookshelf` | Regal 2,4 × 0,8 × 3,2 m, leere Fächer, wenige Buchreste | `#3a2f26`, Reste `#cfc3a4` | – | zerbricht in Bretter |
| `vw_bookshelf_rail` | wie Regal, auf Messing-Fahrgestell mit Rädern | `#3a2f26`, Messing `#9c7a3c` | türkise Lampe am Fahrgestell | fährt; Lampe blinkt in der Vorwarnung |
| `vw_scroll_heap` | Haufen Schriftrollen, r 0,7 m, 0,6 m hoch | `#cfc3a4`, `#b08a52` | – | einzelne Seiten flattern |
| `vw_urn_scroll` | Tonurne 0,9 m mit Golddeckel | `#b08a52`, `#d9b36a` | – | wackelt, wenn Käfer darin sind |
| `vw_hourglass_large` | Stundenglas-Säule 4 m, Messingrahmen, Sand rieselt | `#9c7a3c`, Glas `#e8c878` | türkiser Sandstrom | rieselnder Sand |
| `vw_clockwork_servant` | stillstehender Diener 1,6 m mit Staubwedel | `#9c7a3c`, Tuch `#cfc3a4` | schwaches Türkis im Auge | Kopf ruckt selten |
| `vw_gear_pile` | Haufen Zahnräder, r 0,8 m | `#9c7a3c`, `#7a5c36` | – | – |
| `vw_glass_spire` | kantige Glasnadel 3,5 m | `#e8c878` halbtransparent | türkise Innenkante | zerspringt |
| `vw_sunglass_lens` | Linse (r 0,5 m) auf Dreibein, 1,4 m | Messing `#9c7a3c`, Glas `#e8c878` | Linse Türkis | dreht sich zum Strahl |
| `vw_statue_scribe` | sitzender Schreiber 3 m, Gesicht glatt | `#b08a52` | – | – |
| `vw_blank_gravestone` | Stele 1 m, leer | `#c9a56a` | – | – |
| `vw_awning_tattered` | zerfetzte Markise auf zwei Stangen, 3 × 2 m | `#cfc3a4`, `#8f866f` | – | weht |
| `vw_rib_arch` | Rippenbogen eines Dünenbrechers, 3 m hoch | `#e8dfc8` | – | – |
| `vw_gold_tablet` | Goldtafel 0,6 m, flach im Sand | `#d9b36a` | schwaches Türkis in den Zeilen | – |
| `vw_lectern` | Lesepult 1,3 m | `#3a2f26`, Beschlag `#9c7a3c` | – | – |
| `vw_brood_urn` | bauchige Urne 1,1 m, Risse, Käferbeine am Rand | `#7a5c36`, `#3a2f26` | türkiser Schein aus den Rissen | pulsiert vor jeder Brut |
| `vw_egg_sac` | Papierkokon 1,6 m aus verklebten Seiten | `#e8dfc8`, `#cfc3a4` | türkise Adern | pulsiert, stärker beim Schlüpfen |
| `vw_brazier` | Kohlebecken auf Dreifuß, 1 m | `#9c7a3c` | warmes Glutlicht `#ff6a3c` (einzige warme Quelle) | Flamme, wenn entzündet |

### Umgebungs-Kit

| Thema | Boden | Wände | „Flüssigkeit“ | Besonderes |
|---|---|---|---|---|
| `vw_duenenmeer` | feiner Sand `#c9a56a`, ruhige Rippelmuster; Pfad dunkler `#b08a52` | Dünenkämme und Sandsteinrippen | Treibsand: dunklerer, langsam kreisender Sand `#9a7a48` | Backdrop: Dünen bis zum Horizont, schwarze Sonne mit fahlgoldener Korona |
| `vw_begrabene_stadt` | Sand über Pflaster `#8f7650` | Hauswände aus Sandsteinquadern, oben Dachkanten | Treibsand wie oben | Backdrop: Turmspitzen im Dunst |
| `vw_grabkammern` | glatte Steinplatten `#6b5a44`, eingelegte Messingbahnen | Magazinwände mit leeren Fächern | – (Fallboden: schwarzer Schacht) | Staub in Lichtkegeln |
| `vw_stundenarchiv` | Steinparkett `#5c4c3a`, Messingschienen | Regalwände bis ins Dunkel, Galerien | – | Backdrop: Räderwerk hinter Gittern, langsam drehend |
| `vw_glaswueste` | verglaster Sand `#a89060` mit klaren Platten `#e8c878` | Glasgrate, scharfkantig | Scherbenfeld: glitzernde Splitter; Spiegelglas: blank | Spiegelungen der Figuren (billig: abgedunkelte Blob-Reflexe) |

- **Lichtprofil außen:** Key (Finsternislicht) `#d8c090`, Intensität 0,9, flacher Winkel; Rim `#3fd0c0`, 0,5; Ambient
  `#6b5a48`, 0,55. Nebel `#c9a56a`, Dichte 0,018 (Sanddunst); im Sandsturm 0,07 und Sichtradius laut Gefahr.
- **Lichtprofil innen:** Key `#8f866f`, 0,45; Rim `#3fd0c0`, 0,7; Ambient `#2a241e`, 0,4; Nebel `#3a3026`, 0,03;
  türkise Punktlichter (Intensität 1,2, r 6 m) an Stundengläsern, Tafeln, Schienenköpfen.
- **Grading:** ausgebleichtes Ocker, Sättigung −15 %, Schatten leicht ins Blauviolett; Bloom nur auf Türkis und Glut.
- **Wetterpartikel:** `still_noon` – nichts bewegt sich (auch Tuch-Props stehen still); `heat_shimmer` –
  Bildschirm-Flimmern über dem Boden, schwach; `sandstorm` – horizontale Sandfahnen in Windrichtung, Bodenpfeile in
  der Ankündigung, Windschatten als ruhigere, hellere Bodenfläche lesbar; `dust_devils` – kleine Wirbelsäulen.
- **Boss-Arena `arena_sandverschlinger`:** Rotunde mit Galerieringen leerer Regale als Backdrop; Boden Sand, in Phase II
  rutscht er vom Zentrum und legt die Glaskuppel frei (darunter Tiefe und türkises Leuchten); Silbenplatten als runde
  Goldtafeln mit eingelegter Silbe (türkis, wenn aktiv); Phase III: Boden-Shader als Spirale zum Zentrum,
  Erinnerungsinseln als ruhige Steinparkett-Flächen mit warmem Lichtkegel (Kontrast zum Türkis), Finsternis-Korona
  durch das Oberlicht.
- **Wächter-Arenen:** Gruftvorhalle – versiegeltes Tor mit Kontobuch-Relief, Schlüsselplatten als Messingscheiben mit
  Schlüsselloch-Motiv, Fallenschlitze in den Seitenwänden. Lesesaal – eingestürzte Decke, Papier-Kokons, Schuttkegel.

### VFX-ids über die Grammatik-Standards hinaus

Alle ids folgen `<art>_<element>[_<variante>]`; die Variante braucht eine eigene Ausprägung:
`beam_fire_sunglass` (gebündelter Lichtstrahl, knickt an Linsen) · `burst_arcane_glyph`, `burst_shadow_glyph`,
`burst_fire_glyph`, `burst_frost_glyph`, `burst_lightning_glyph` (Glyphe leuchtet auf) · `chain_arcane_strike`
(Durchstreich-Linie) · `shield_arcane_plates` · `aura_arcane_rewind` (Aufziehen: kreisende Zeiger) ·
`teleport_arcane_mirage` · `cast_arcane_forget`, `burst_arcane_forget`, `nova_arcane_forget_big` · `nova_arcane_blank` ·
`cast_arcane_hourglass` · `shatter_sand_urn`, `spawn_sand_urn` · `explosion_sand_big`, `burst_sand_wave`,
`burst_sand_charge`, `burst_sand_swallow`, `ground_crack_sand` · `aura_sand_maw` (Sogkegel), `aura_sand_storm`,
`aura_sand_maelstrom`, `aura_soul_throat` (leuchtende Kehle, Seelencyan – Koop-Signal) · `burst_physical_pages`,
`nova_physical_pages` · `shatter_fire_glass`, `shatter_physical_glass`, `shatter_holy_glass`, `nova_physical_glass` ·
`cast_nature_inscribe`, `burst_nature_sac`, `nova_nature_call` · `burst_arcane_jam` (Federwerk blockiert) ·
`ground_crack_physical_gold`, `cast_physical_gold`, `cast_physical_trap`.
Zonen-/Gefahren-Visuals: `pool_sand`, `field_physical_glass`, `rune_arcane_silence`, `rune_shadow_curse`,
`rune_fire_read`, `rune_frost_read`, `rune_lightning_read`, `field_arcane_hourglass` (langsam rieselnder Sand in der
Luft), `cloud_nature_beetles`, `storm_sand`, `storm_sand_small`, `trap_physical_arrows`, `trap_physical_blade`,
`trap_physical_floor`, `wall_arcane_rail`. Geschoss-Visuals: `shard_physical_glass`, `shard_physical_glass_big`,
`lob_sand_urn`, `lob_fire_glass`, `blade_arcane_page`, `blade_physical_page`, `blade_physical_gold`,
`arrow_physical_brass`.

---

## Begegnungsdesign

### Schwierigkeitskurve über die drei Expeditionen

- **`vw_exp1` „Land ohne Namen“ (9 Ebenen, Stufe 34):** nur die vier Etappe-1-Gegner. Lernziele: Treibsand lesen
  (und den Partner herausziehen), Windschatten suchen, den Aufzieh-Moment des Stundenwächters abwarten, dem
  Brennstrahl hinter Säulen ausweichen. Die letzten zwei Ebenen führen in die Archivgrüfte und stellen Fallen und
  Entschärfhebel vor. Finale: Grabwächter – prüft genau diese Dinge (Deckung, Aufziehen, Platten).
- **`vw_exp2` „Das Stundenarchiv“ (10 Ebenen, Stufe 38):** alle neun Gegner. Die Räume werden eng und beweglich
  (wandernde Regale), die Gegner greifen den **Build** an (Streichung, Schweigen, Vergessen von Verbündeten). Ab der
  Mitte treten Dünenbrecher in Sälen mit Schienen auf. Finale: Skarabäenmutter – Add-Kontrolle und Partnerhilfe.
- **`vw_exp3` „Das Siegel des Vergessens“ (11 Ebenen, Stufe 42):** Glaswüste zuerst (Dash kostet Blut – ausgerechnet
  dort, wo Truggestalten und Glasschützen zum Dashen zwingen), dann tiefes Archiv mit vollen Gruppen. Elite-Räume
  kombinieren zwei Unterstützer. Finale: Sandverschlinger – alles zusammen, plus der Name.

### Gegnerkombinationen mit Koop-Problem

| Kombination | Problem | Lösung zu zweit |
|---|---|---|
| Urnenhüterin + Stundenwächter | Der Wächter deckt die Urnen frontal; der Käferstrom reißt nicht ab | Einer bindet den Wächter und dreht ihn weg, der andere zerschlägt die Urnen von hinten |
| Sandschreiber + Truggestalt | Schweigeglyphe unter dem Spieler, während der Rückenstich kommt | Partner verwischt die Glyphe im Durchlaufen; Flächenschaden entlarvt die Trugbilder |
| Namenloser + Dünenbrecher | Der Dünenbrecher wird im offenen Bauch-Fenster „vergessen“ | Vorher markieren oder den Namenlosen zuerst jagen (er flieht – einer treibt, einer schneidet ab) |
| Glasschütze + `vw_sunglass_lens` | Der Strahl knickt um die Deckung | Linse zerstören oder die Säule dahinter nutzen; im Nahkampf unterbrechen |
| Sandläufer + Treibsand | Sprünge treiben Spieler in den Sand | Sprung in den Treibsand ködern (er steckt fest); Partner zieht den Eingesunkenen heraus |
| Buchkäfer + Sandsturm | Schwarm im engen Windschatten | Zusammen im selben Schatten stehen und Flächenschaden bündeln – der Schatten wird zur Falle für die Käfer |
| Dünenbrecher + wandernde Regale | Auftauchkreis und Regalfahrt schneiden Fluchtwege | Ansagen: einer beobachtet die Schienenlampen, der andere den Sandwulst |
| Sandschreiber ×2 + Namenloser (Elite) | Zwei Streichungen, vergessene Schreiber | Sichtlinie an Regalen brechen; Kontrolle wechselweise einsetzen |

### Der Grabwächter – Ablauf (Ziel laut `docs/BALANCE.md`: 60–90 s)

- **0:00–0:10** „Name.“ – Er schreitet langsam vor. Hellebardenschwung und Schlüsselstoß sind groß angekündigt; die
  Spieler lernen den Abstand.
- **0:10–0:35** Erste Fallenbahn: zwei von vier Bahnen, die Säulen sind die Deckung. Glyphenplatten trennen die
  Spieler kurz; wer verwischt, verkürzt das Schweigen. Nach je fünf Angriffen zieht er sich auf – das Schadensfenster,
  auf das beide warten. Einmal fällt „Namensraub“: Sichtlinie an einer Säule brechen.
- **0:35** 50 %: „Genommen. – Frist abgelaufen.“ Rückstoß, das Federwerk überdreht.
- **0:35–1:25** Er ist schneller, die Aufzieh-Fenster sind kurz. Stundenglas-Felder liegen auf den Spielern (raus da,
  bevor der Federschlag kommt). Die Wände wandern alle 20 s. Jetzt leuchten die Schlüsselplatten: 20 m auseinander,
  beide zwei Sekunden halten – acht Sekunden blockiertes Federwerk mit +50 % Schaden. Der Kampf wird zum Rhythmus:
  ausweichen, Platten ansagen, zuschlagen. Ab Albtraum zwingt der Fallensturm (drei Bahnen) beide in dieselbe Gasse.
- **Gefühl:** ein Amtsvorgang mit Klinge. Kein Zorn, nur Takt – und die Spieler lernen, den Takt zu stören.

### Die Skarabäenmutter – Ablauf (Ziel laut `docs/BALANCE.md`: 60–90 s)

- **0:00–0:10** Seitenrascheln, dann der erste Sturmlauf quer durch den Saal. Wer an der Wand steht, sieht sie
  aufprallen und taumeln.
- **0:10–0:40** Alle 14 s pulsiert ein Eisack. Einer zerstört Säcke, einer hält die Mutter – oder beide ködern den
  Sturmlauf durch die Säcke. Der Seitensturm bestraft Stehen in der Front; der Brutruf erzwingt zwei Säcke auf einmal.
- **0:40** 50 %: Die Flügeldecken klappen auf, die Fackelbahn entzündet sich.
- **0:40–1:25** Sie gräbt sich ein und bricht unter den Spielern hervor (Treibsand bleibt). Gelesene Glyphen in drei
  Elementen legen Flächen, die der Partner verwischt. Dann „Beschrieben“: Schrift auf einem Spieler, der Schwarm
  frisst sich hoch. Der Partner schlägt ihn ab – seine Treffer schaden dem Markierten nicht –, oder der Markierte
  rennt durch die Fackelbahn. Gelingt es, taumelt die Mutter: das große Schadensfenster.
- **Gefühl:** Ungeziefer-Panik, die in Vertrauen umschlägt – der Moment, in dem man den Partner bittet, auf einen
  einzuschlagen.

### Der Sandverschlinger – Ablauf (Ziel laut `docs/BALANCE.md`: 2,5–4 min)

- **Phase I „Der Hunger“ (0:00–1:05).** Leere Rotunde, der Boden atmet. Ein Sandwulst wandert; `auftauchen` reißt
  Krater und lässt Treibsand zurück. Die `duenenwalze` pflügt durch die Arena und reißt Regale um – die Spieler
  merken erst später, dass das ihr Windschatten war. Gegenläufige Sandwogen lassen je eine Gasse. Dann der erste
  `schlund`: Sog, Regale brechen ihn; wer das Maul erreicht, wird nach 0,6 s verschlungen. Der Partner sieht die
  Kehle in Seelencyan leuchten und schlägt zu; innen kämpft der andere gegen „Gelesenes“. Ausspeien, drei Sekunden
  Taumeln. Der Boden dreht sich alle 20 s um ein Segment.
- **Phase II „Das Archiv“ (65 %, 1:05–2:25).** Er richtet sich auf, der Sand fällt ab: Hülsen, Tafeln, Bretter, eine
  zersprungene Brille. „Ich hatte … Hände.“ Die langen Arme fegen (`armfeger`), Tafeln schlagen und fliegen.
  `glasregen` übersät den Boden mit Scherbenfeldern – ab jetzt kostet jeder unbedachte Dash Blut. `vergessen` nimmt
  einem Spieler eine Fähigkeit; der Partner sieht im HUD, welche fehlt, und deckt die Lücke. `stundenglas`-Felder
  dehnen die Zeit. Nach 15 s leuchten zum ersten Mal die Silbenplatten: sechs Silben, zwei falsche. Wer `sb_vw_5`
  gelesen hat, kennt die Reihenfolge – ME + REK, dann THO + LEN. Jedes Paar lässt ihn sechs Sekunden zögern, die
  Hände an der Brille, und das Musikthema gewinnt eine Stimme zurück.
- **Phase III „Der Name“ (30 %, 2:25–3:45).** „Sagt es nicht. Ich habe es mit Mühe verloren.“ Er sinkt zum Maul
  zusammen, die Arena wird zum Strudel. Drei Erinnerungsinseln sind ruhiger Boden, eine versinkt alle 20 s. Der
  `sturm` kommt in drei Wellen mit drehendem Wind: Inseln schützen vor dem Sog, aber nur Regale und
  Stundenglas-Säulen vor dem Wind – die Spieler müssen sich zwischen beidem entscheiden und ansagen. Nach jedem Sturm
  leuchten die Platten; leuchtende Platten sind sicherer Boden. Der Kampf endet meist in einem Zögern nach THO + LEN:
  Der Name ist ausgesprochen, das Thema vollständig.
- **Raserei (11:00):** Dauersturm ohne Pausen – ein klares „jetzt oder nie“.
- **Gefühl:** erst Naturgewalt, dann ein alter Mann, der sich wehrt, erinnert zu werden. Die Spieler gewinnen nicht
  durch Schaden allein, sondern indem sie gemeinsam aussprechen, was er vergessen wollte.

---

## Offene Punkte

1. **Stufenbereich:** Auftrag 34–42, `REGION_BRIEFS` §0 nennt 32–40. Die Daten folgen dem Auftrag
   (`levels: [34, 42]`, Expeditionen 34/38/42).
2. **Art:** Für die Wüste gibt es im Renderer noch keine eigenen Prop- und Bodenmodelle (Platzhalterformen). Trugbild-
   Schatten, Hitzeflimmern, durchgestrichene Segen und gesperrte Fähigkeiten liegen als Daten an und müssen in Renderer
   und HUD gezeichnet werden.
3. **Boss-Werte** weichen von `BALANCE.md` §1 ab (siehe „Umsetzungsstand“).
4. **`BossDef.lore`** ist als kurzer Akten-Text gefüllt; die langen Akten `lore_akte_grabwaechter`,
   `lore_akte_skarabaeenmutter`, `lore_boss_sandverschlinger` gehören dem Story-Paket.
5. **Musik-ids:** `music_boss_<kurz>_p1…` laut Auftrag (Brief: ohne `_p1`); zusätzlich `music_boss_sandverschlinger_name`
   für die an den Namen gekoppelte Themenstimme.
6. **Silben der falschen Platten** (`SAH`, `REM`) sind ein Vorschlag (der Stadtname als Ablenkung); die Story-Autoren
   können sie ersetzen – nur `refs.syllables` ändern.
7. **Wächter-Zwischensequenzen:** Das Story-Paket liefert `cs_vw_mb_grabwaechter_intro` und
   `cs_vw_mb_skarabaeenmutter_intro` (als `introCutscene` verdrahtet); Todes-Sequenzen gibt es für die Wächter nicht.
8. **Boss-Musik in `cs_boss_sandverschlinger_intro`:** Die Zwischensequenz startet `music_boss_sandverschlinger`
   (ohne `_p1`), die Phasen nutzen `music_boss_sandverschlinger_p1…p3` – im Audio-Manifest zusammenführen.

---

## Umsetzungsstand

Pfade ohne Präfix liegen in `src/sim/regions/vergessene_wueste/`.

| Anforderung | Stand | Datei | Test (`tests/unit/sim/regions/vergessene_wueste/`) |
|---|---|---|---|
| (a) `vw_glyph`, `vw_strike_boon`, `vw_plate_rotation`, `vw_rewind`, `vw_brood_urn`, `vw_urn_throw`, `vw_mirage_split`, `vw_forget_ally`, `vw_glass_beam` | erledigt | `patterns.ts`, Zustände in `marks.ts`, `state.ts` | `patterns.test.ts`, `enemies.test.ts` |
| (a) `vw_trap_lanes`, `vw_burrow_strike`, `vw_maw`, `vw_devour`, `vw_forget_skill` | erledigt | `patterns_boss.ts` | `patterns.test.ts`, `mechanics.test.ts` |
| (a) `vw_sandstorm_waves`, `vw_cross_waves`, `vw_inscribe`, `vw_brood_call` | erledigt | `patterns_arena.ts` | `patterns.test.ts`, `mechanics.test.ts` |
| (b) Bibliotheksparameter | erledigt | Daten auf die Parameternamen der Bibliothek umgestellt | `patterns.test.ts` |
| (c) `vw_key_plates`, `vw_shifting_walls`, `vw_gw_overwind` | erledigt | `tombguard.ts` | `mechanics.test.ts`, `wardens.test.ts` |
| (c) `vw_egg_sacs`, `vw_inscribed`, `vw_sm_open_wings` | erledigt | `mother.ts` | `mechanics.test.ts`, `wardens.test.ts` |
| (c) `vw_turning_ring`, `vw_devour`, `vw_maelstrom`, `vw_sv_rise`, `vw_sv_maelstrom` | erledigt | `devourer.ts` | `mechanics.test.ts`, `sandverschlinger.test.ts` |
| (c) `vw_name_syllables` | erledigt | `name.ts` | `mechanics.test.ts`, `sandverschlinger.test.ts` |
| (d) `vw_quicksand`, `vw_glass_shards` | erledigt | `ground.ts` | `hazards.test.ts` |
| (d) `vw_sandstorm`, `vw_dust_devil` | erledigt | `storm.ts` | `hazards.test.ts` |
| (d) `vw_hidden_trap`, `vw_shifting_room` | erledigt | `traps.ts` | `hazards.test.ts` |
| (e) KI-Sonderwünsche | erledigt | `enemies.ts`, Bosse `brains.ts` | `enemies.test.ts` |
| (f) Generator, fünf Themen, alle Raumtypen und Stagings | erledigt | `gen/**` | `generator.test.ts`, `expeditions.test.ts` |
| (f) drei Arenen mit Zustandswechseln | erledigt | `gen/arenas.ts` | `generator.test.ts`, `mechanics.test.ts` |
| (g) Effekt- und Modifikator-Skripte | erledigt | `effects.ts` | `hazards.test.ts` |

### Abweichungen

- **Eigene Mechanik-ids** statt der wiederverwendeten: Die gemeinsamen Varianten kennen weder Echo durch Stehen noch
  Eisäcke als Props oder einen drehenden Boden.
- **Seelenecho durch Stehen** statt durch Interaktion: eine Hand bleibt fürs Kämpfen frei, die Platte verhält sich
  allein und zu zweit gleich.
- **Falsche Silbe erst nach 0,35 s**: Überqueren einer Platte im Ausweichen ist kein Fehler. Allein leuchten die Platten
  22 statt 14 s, und nach dem ersten Paar bleiben mindestens 12 (Koop 4) s über das Zögern hinaus für das zweite.
- **Rotunde** r ≈ 18 im 52 × 40-Raster (Obergrenze der Raumgröße) statt r 20 in 44 × 44; der Ring dreht über die Mechanik,
  ohne `hz_shifting_room`-Instanz; Kernradius 3,6 m; der Sog endet am Leib des Bosses.
- **Kehle**: Treffer von vorn zählen doppelt (statt eines eigenen Treffpunkts).
- **Sturm** zeigt die sicheren Streifen statt der Gefahrenfläche.
- **Dünenbrecher** nutzt den Archetyp `chaser` mit `vw_burrow_strike` statt `burrower` (Abtauchen als lesbarer Angriff).
- **Truggestalt** erscheint ohne Ausblendzeit; Schatten und Flimmern sind Sache des Renderers (`EntFlag.Illusion`).
- **Grundrisse**: Die Grüfte sind Hallen mit Umgängen statt BSP-Kammern, Kämme im Dünenmeer sind auch innen Wände,
  Elite-Plätze innen kleiner als 26 × 26 m, der Geheimraum liegt hinter der allgemeinen `secret_wall` zwischen zwei Regalen.
- **Werte nach Bot-Kämpfen**: Grabwächter 4000 LP/50 Rüstung; Skarabäenmutter 4000 LP/40 Rüstung/21 Schaden;
  Sandverschlinger 6200 LP/20 Rüstung/23 Schaden, Raserei nach 660 s, `sturm` alle 48 s mit 0,25 je Tick. `BALANCE.md` §1
  nennt für Hauptbosse 8000–10000 LP; damit lag der Einzelkampf des Vernichters nahe an der Raserei.

### Gemessene Kampfzeiten

Regelgetreue Bots (Ankündigungen, Platten, Windschatten, Inseln; nur Eingaben), gleiche Stufe, Ausrüstung nach
`BALANCE.md` §3.2, ohne Talente. Menschen brauchen erfahrungsgemäß das 1,5- bis 2-Fache.

| Kampf | Vernichter allein | Arkanistin allein | Zu zweit | Größter Einzeltreffer |
|---|---|---|---|---|
| Grabwächter (Stufe 34) | 176–188 s | 99–100 s | 89–114 s | 22 % der LP |
| Skarabäenmutter (Stufe 38) | 160–174 s | 98–120 s (4 von 5 gewonnen) | 99–101 s | < 35 % der LP |
| Sandverschlinger (Stufe 42) | 339–537 s | 243–298 s (4 von 5 gewonnen) | 224–227 s | 21 % der LP |
