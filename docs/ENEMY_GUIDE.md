# Gegner-Guide – KI, Angriffsmuster, Elite-Affixe, Bosse

Wie man Gegner, Angriffe, Muster, Affixe, Bosse und Boss-Mechaniken hinzufügt. Maßgeblich ist der Code; Grundlagen
der Simulation stehen in `docs/SIM_GUIDE.md`, Zahlenbänder in `docs/BALANCE.md` §4, Gefühl und Tempo in
`docs/GAME_FEEL.md`.

```
src/sim/enemies/        Kern: Angriffs-FSM (ai.ts), Spawn + Skalierung, Phasenmaschine der Bosse (boss.ts)
src/sim/ai/
  brain.ts              Hirn je Gegner: Bedrohung, Aggro, Leine, Poise, Festhäng-Schutz, gestaffeltes Denken
  nav.ts                Flussfelder (Boden / Luft / breite Körper), clearPath, standsFree
  steer.ts              Steuerung: steerTo, steerApproach, steerSurround, steerAway, steerOrbit, steerBand, steerHide
  select.ts             Angriffswahl (Gewicht, Priorität, Bedingungen) · director.ts  Angriffs-Regie für Gruppen
  archetypes/           alle 13 AiArchetypes · patterns/  alle Angriffsmuster (lib.ts = Bausteine)
  affixes.ts            Elite-Affix-Skripte und rollEliteAffixes
src/sim/bosses/         framework.ts (Übergänge, Raserei, Parameter) · mechanics.ts (Koop-Mechaniken)
src/data/content/enemies/   Daten: affixes.ts, je Gebiet ein Ordner
tests/unit/sim/ai/      Tests; kit.ts (Räume, Recorder), bot.ts (Boss-Bot)
```

---

## 1. Gegner hinzufügen

1. `EnemyDef` in `src/data/content/enemies/<gebiet>/` anlegen und registrieren (`DB.enemies.add`). `model` = `id`,
   ids nach `docs/CONTENT_IDS.md`, `hp`/`damage` sind Werte auf Stufe 1 (Bänder: BALANCE §4.1).
2. Im `RegionDef.enemies` des Gebiets mit Gewicht eintragen (World-Bereich).
3. `desc` ist atmosphärisch, `weakness` nennt einen Hinweis, mit dem man wirklich etwas anfangen kann.
4. Test: `tests/unit/sim/ai/content.test.ts` prüft Verweise, Texte und Wertebänder des Flüsterwalds – für neue
   Gebiete die Def-Listen dort ergänzen.

`threat` ist der Preis im Wellenbudget, `minStage` die früheste Story-Expedition. `ccResist ≥ 0,5` macht immun gegen
Poise-Taumeln.

### 1.1 Archetypen und ihre `ai.params`

Alle Archetypen verstehen:

| Param | Standard | Wirkung |
|---|---|---|
| `aggro` | 60 | Radius, in dem der Gegner von selbst angreift (geblendet × 0,35) |
| `huntAfter` | 2 | Sekunden nach dem Auftritt, ab denen er während eines Kampfes (`RunState.phase === 'combat'`) im ganzen Raum jagt; `< 0` = nie |
| `aggroNgPlus` | – | ersetzt `aggro` in NG+; solche Gegner jagen dort nicht von selbst (wehren sich nur) |
| `leash` | 0 | > 0: entfernt sich nie weiter vom Spawnpunkt; schaltet `huntAfter` ab |
| `poise` | 0,2 | Anteil der LP, der binnen 1,5 s ankommen muss, damit ein normaler Gegner taumelt; 0 = nie |
| `alert` | 8 | Radius, in dem Verbündete mit aufgeweckt werden |
| `staggerMax` | – | eigene Größe der Taumel-Leiste (`combat/impact.ts`) |

| Archetyp | Verhalten | Eigene Params (Standard) |
|---|---|---|
| `chaser` | läuft hin, schlägt zu, umkreist bei Abklingzeit | `stop` 0,35 · `surround` 0 · `surroundRadius` · `circle` 1 |
| `charger` | hält Abstand, bis der Sturm bereit ist | `min` 4,5 · `max` 9 · `stop` |
| `kiter` | hält ein Abstandsband, schießt | `min` 5 · `max` 9 |
| `caster` | steht im Band still, wechselt nach jedem Zauber den Platz | `min` 6 · `max` 11 |
| `summoner` | versteckt sich hinter dem Rudel | `min` 8 · `max` 13 · `hideBehindAllies` 1 |
| `assassin` | umschleicht das schwächere / einzeln stehende Ziel, schlägt zu, zieht sich zurück | `orbit` 6,5 · `strikes` 2 · `retreat` 1,6 · `patience` 2,5 · `stealth` 0 · `stealthTime` 6 |
| `guardian` | Frontalschild, stellt sich vor Fernkämpfer / Unterstützer | `blockArc` 120 · `blockReduce` 0,7 · `turnRate` 120 · `protectRadius` 8 |
| `leaper` | umkreist, bis der Sprung bereit ist | `orbit` 5,5 |
| `bomber` | rennt hinein, zündet | `rush` 1,25 · `rushRange` 7 |
| `turret` | steht, dreht sich | `turnRate` 90 |
| `burrower` | taucht ab, unterläuft, bricht auf (Angriffe mit `emerge: 1`) | `surface` 5 · `dive` 0,6 · `under` 4 · `tunnelSpeed` 1,8 · `emergeDist` 1,4 · `startBurrowed` 0 |
| `support` | heilt / stärkt, flieht; allein kämpft er | `min` 7 · `max` 12 · `lastStand` 1 |
| `boss` | siehe §5 | `style` 0 Nahkampf, 1 Abstandsband, 2 ortsfest · `stop` · `orbit` · `min` · `max` · `turnRate` 240 · `comboGap` 0,5 · `walk` 1 |

Neuer Archetyp: `registerAiArchetype(id, { ...BASE, think(c) { … } })` (`ai/archetypes/basic.ts` als Vorlage).
Muster je Tick: `aiBegin(c)` → `null`? Ende · `replan(c, b)` → `false`? Ende (die letzte Bewegung läuft weiter) ·
`pickAttack(c)` → Erfolg: `hold(c, b)` · sonst Bewegung setzen und `commit(c, b)`.

### 1.2 Wegfindung

- Je Spieler ein Flussfeld, von allen Gegnern geteilt, höchstens alle 0,25 s neu. Fliegende ignorieren Abgründe.
- Eine Zelle gilt als frei, wenn ein 0,45-m-Körper neben den Props Platz hat – dieselbe Regel, mit der die
  Raumgeneratoren Erreichbarkeit prüfen (`world/validate.ts`).
- Körper ab 0,7 m Radius bevorzugen ein Feld mit einer Zelle Abstand zu Wänden. Stecken sie trotzdem 1,5 s fest,
  schrumpft ihr Kollisionsradius, bis sie wieder frei stehen.
- Flussfelder führen nur zu Spielern. Andere Ziele (Versteck, Schützling) vorher mit `clearPath` prüfen.
- `tests/unit/sim/ai/rooms.test.ts` lässt den ganzen Flüsterwald-Kader in echten Generator-Räumen jagen.

### 1.3 Angriffs-Regie (`ai/director.ts`)

Damit große Gruppen lesbar bleiben, greifen je Spieler höchstens 3 Nah- und 3 Fernkämpfer gleichzeitig an (+1 je zwei
Schwierigkeitsstufen, +1 ab zehn Gegnern im Raum), und zwei Angriffe beginnen nie im Abstand von weniger als 0,12 s.
Alle anderen bleiben in Bewegung. Ausgenommen: Elite, Siegelwächter, Bosse, Ketten, Angriffe ohne Schaden sowie
`noToken: 1` und `suicide: 1`.

## 2. Angriff hinzufügen (`EnemyAttackDef`)

`pattern` wählt das Muster, `params` seine Zahlen. Ablauf: Ansage (`windup`) → Treffer → [aktive Phase] → `recover`.
Schadenshöhe = Gegnerschaden × `dmg`. `range` misst Rand zu Rand. Ansagen unter 0,4 s sind verboten (Test).

Diese Params wertet die **Angriffswahl** aus:

| Param | Wirkung |
|---|---|
| `initialCd` / `firstDelay` | erste Verfügbarkeit nach dem Spawn; `firstDelay` startet bei Bossen mit jeder Phase neu |
| `priority` | > 0: Zeitangriff – kommt, sobald er bereit ist, vor allen gewichteten |
| `needsLos` | Sichtlinie nötig (Standard: ja ab 4 m Reichweite) |
| `hpBelow` / `hpAbove` / `targetHpBelow` | LP-Anteile als Bedingung |
| `minAllies` | Verbündete im Umkreis von 12 m |
| `unstoppable` | Ansage lässt sich nicht durch Taumeln unterbrechen |

`weight: 0` ohne `priority` wird nie gewählt (Kettenglieder, Mechanik-Parameter). `chain` startet nach dem Nachlauf
sofort den Folgeangriff.

**Varianten:** `<name>_p2`, `<name>_p3` … ersetzen `<name>` ab Boss-Phase n (ab 1 gezählt), `<name>Coop` ersetzt ihn, solange zwei
Spieler stehen – z. B. `{ count: 3, countCoop: 5, count_p3: 4 }`.

**Lehre aus den Bot-Kämpfen:** Ein Angriff mit Mindestreichweite wird von einem Boss, der am Ziel klebt, nie
benutzt. Angriffe, von denen eine Mechanik lebt (Sturm → `weak_point`), brauchen `range: [0, …]` und `priority`.

## 3. Muster und ihre Params

Winkel in Grad (immer voller Öffnungswinkel), Strecken in Metern, Zeiten in Sekunden. In Klammern der Standard,
`a|b` = gleichwertige Namen. Gemeinsam: `knockback` (0); mit `EnemyAttackDef.zone` außerdem `zoneDmg|tickMul` (0,3 ×
Gegnerschaden je Tick), `zoneDuration`, `zoneRadius` (0 = Werte der ZoneDef).

### Nahkampf

| Muster | Beschreibung | Params |
|---|---|---|
| `melee_arc` | Hieb im Kegel, auch als Folge | `radius\|reach` (Reichweite + 0,6) · `arc\|angle` (100) · `lunge` (0) · `hits` (1) · `hitDelay\|hitInterval` (0,45) |
| `thrust` | Stich auf einer Linie | `length` (Reichweite + 1,2) · `width` (1,2) · `lunge` (0) |
| `slam` | Stampfer um sich, vor sich oder am Ziel | `radius` (3) · `inner` (0, sichere Mitte) · `offset` (0) · `atTarget` (0) · `moveFactor` (0, läuft mit brennender Lunte weiter) · `suicide\|selfDestruct` (0) · `shake` (0) |
| `sweep` | Klinge streicht über einen Bogen | `radius\|reach` (Reichweite + 1) · `arc\|angle` (180) · `sweepTime\|duration` (0,5) · `direction\|dir` (0 = abwechselnd) |
| `line` / `cross` | 2 bzw. 4 Bodenlinien durch einen Punkt | `arms` · `length` (9) · `width` (1,4) · `delay` (0,8) · `atSelf` (0) · `waves` (1) · `waveInterval\|interval` (0,9) · `rotateDeg` (0) · `rotateEach` (180 / Arme) |

### Fläche und Verdrängung

| Muster | Beschreibung | Params |
|---|---|---|
| `ground_aoe` | verzögerte Kreise am (vorausberechneten) Ziel | `count` (1) · `perTarget\|perPlayer` (0) · `radius` (2,5) · `delay` · `lead` (0,35) · `spread` (3) · `stagger\|interval` (0,25) · `waves` (1) · `waveInterval` (1) |
| `wave` | Schockring – durchdashen oder Lücke nutzen; mit `length` eine wandernde Wand | Ring: `radius` (10) · `inner` · `speed` (8) · `gaps` (0) · `gapDeg\|gapAngle` (50) · `gapShift` (0) · Wand: `length` · `width` (6) · `gapWidth\|gap` (2) · beide: `count` (1) · `interval` (1,2) · `rotateEach` (0) |
| `trail` | rennt und lässt Zonen zurück (`zone` nötig) | `duration` (3) · `speedMul` (1,4) · `interval` (1,2 m) · `maxZones\|max` (12) · `armTime` (0,6) |
| `mine` / `trap` | legt Minen (`zone` nötig) | `count` (1) · `maxZones\|max` (6) · `radius` (1,6) · `triggerRadius` · `spread` (3) · `atTarget` (0) · `armTime` (1) · `fuse` (0,5) · `duration` (12) |
| `mark_target` | Kreis folgt dem Spieler, rastet ein, schlägt zu | `delay\|duration` (2,5) · `lockTime` (0,6) · `radius` (2,5) · `allPlayers` (0) |
| `pull` | Haken (`length`), Ruck oder Sog (`duration`) | `length` · `width` (1,4) · `pullTo` (2) · `radius` (8) · `pull\|pullDistance` (4) · `duration` (0) · `pullSpeed\|force` (3) · `endRadius\|innerRadius` (0) · `tick` (0,5) |
| `push` | Stoß im Kreis oder Kegel | `radius\|reach` (5) · `angle\|arc` (360) · `force\|push` (14) |

### Fernkampf (`proj` = ProjectileDef)

| Muster | Beschreibung | Params |
|---|---|---|
| `shot` | Schuss; die Bahn rastet kurz vorher ein | `lockTime` (0,3) · `lead` (0) · `count` (1) · `spreadDeg` |
| `spread` | Fächer | `count` (3) · `spreadDeg\|angle` (40) · `lockTime` (0,35) |
| `burst` | Salve, jeder Schuss neu gezielt | `count` (3) · `interval` (0,2) · `jitterDeg\|jitter` (4) · `retarget\|track` (1) |
| `ring` | Projektilkranz; ohne `proj` ein Schockring | `count` (12) · `gaps` (0) · `gapDeg\|gapAngle` (40) · `rings\|waves` (1) · `interval\|ringInterval` (0,8) · `rotateDeg` (0) · `rotateEach` (0) · Schockring: `radius` (10), `inner`, `speed` (8) |
| `spiral` | rotierende Arme | `arms` (2) · `count\|shots` (12) oder `duration` · `interval` (0,12) · `turnDeg\|rotateDeg` (14) oder `rotSpeed` · `mirror` (0) |
| `mortar` | Wurfgeschosse auf Bodenkreise | `count` (3) · `perTarget\|perPlayer` (0) · `radius` (2) · `airTime\|delay` (1) · `stagger\|interval` (0,3) · `spread\|scatter` (3,5) · `lead` (0,4) |
| `beam` | Strahl, folgt dem Ziel oder schwenkt | `count\|beams` (1) · `length` (12) · `width` (1,2) · `duration` (2,5) · `tick` (0,25) · `turnRate\|rotSpeed` (40) oder `sweepDeg\|sweep` · `blockedByTall` (1) |
| `breath` | Kegel über Zeit | `radius\|length` (7) · `arc\|angle` (60) · `duration` (2) · `tick` (0,3) · `sweepDeg\|sweep` (0) · `zoneInterval` (2) · `zoneDistance` |

### Bewegung

| Muster | Beschreibung | Params |
|---|---|---|
| `charge` | Sturm auf angesagter Bahn; verfehlt und gegen Wand / Säule → benommen | `length\|distance` (Reichweite + 2) · `width` (1,6) · `speed` (14) · `lockTime` (0,4) · `wallStun\|stunSelfOnWall` (0) · `stunAlways` (0) · `breaksProps` (0) |
| `leap` | Sprung auf den Zielpunkt | `radius` (2,2) · `airTime` (0,5) · `maxDist` · `height` (1,6) |
| `teleport_strike` | erscheint hinter dem Ziel | `radius` (2,2) · `behind\|offset` (1,2) · `repeats` (1) · `repeatDelay` (0,6) · `pickWeakest\|targetLowestHp` (0) |

### Verbündete und Selbst

| Muster | Beschreibung | Params |
|---|---|---|
| `summon` | ruft `EnemyAttackDef.summon`; nie näher als 2,5 m an einem Spieler, Zusätze geben keine EP | `count` (2) · `cap\|max` (4) · `spawnRadius` (2,5) · `spawnDelay` (0,6) · `hpMul` (1) · `dmgMul` (1) |
| `heal_allies` | heilt den am stärksten Verletzten | `heal\|healPct` (0,08) · `radius\|range` (8) · `targets` (1) · `threshold` (0,9) · `includeSelf` (0) · `duration` (0) · `tick` (0,5) |
| `buff_allies` | `status` und / oder Flags auf Verbündete | `radius` (8) · `duration` (6) · `haste` · `enrage` · `might` · `unstoppable` · `cleanse` · `includeSelf` · `minAllies` (1) |
| `shield_allies` | Absorptionsschilde | `shieldPct` (0,15) · `duration` (6) · `radius` (8) · `maxTargets\|count` (alle) · `minAllies` (1) |
| `tether` | bindet das Ziel, Flucht oder Deckung reißt das Band | `duration` (5) · `tick` (0,5) · `breakRange\|range` (Reichweite + 3) |
| `enrage` | einmalige Raserei | `dmgMul` (1,5) · `speedMul` (1,3) · `cdMul\|cooldownMul` (0,7) · `duration` (0 = bis zum Ende) |

Heilung und Schilde wirken auf Siegelwächter und Bosse nur zu einem Zehntel.

### 3.1 Neues Muster

`registerAttackPattern(id, { begin?, windup?, fire, active?, end? })` in `src/sim/ai/patterns/`. Regeln:

- **Ansage vor Schaden**, Form = Trefferform: `enemyTelegraph` (eine, wird automatisch beendet), `teleExtra` +
  `telesEnd` (mehrere), `scheduleBlast` / `scheduleLines` / `startWave` (unabhängig von der Angriffs-FSM).
- **Die Ansage wandert mit:** Wird der Treffer von `e.x`/`e.y` aus berechnet, bekommt die Ansage `follow = true` (Flöße,
  Strömung, Sog und Rückstoß bewegen Figuren auch in der Ausholzeit). Steht der Ort fest, wird er in `begin` gespeichert
  und auch getroffen. Laufende Strahlen treffen die Linie, die mindestens 0,2 s vorher markiert wurde. Linien enden im
  gezeichneten Streifen (`enemyHitLine`, `scheduleLines`). Geprüft für alle Bosse, Wächter und Gegner in
  `tests/unit/sim/fairness` (voller Umfang: `FAIRNESS=full npx vitest run --maxWorkers=1 tests/unit/sim/fairness`).
- `end(c, interrupted)` räumt auf – auch bei Betäubung, Taumeln und Tod.
- Zahlen über `P(c, name, standard)` / `pp(c, name, alias, standard)` lesen (Phasen- und Koop-Varianten).
- Keine Closures oder Arrays je Tick; Zwischenwerte in `ai.n[0..7]`, Trefferlisten über `hitsClear` / `hitOnce`.
- Situative Muster melden `registerPatternCondition(id, fn)` an (z. B. „jemand ist verletzt").
- Testfall in `patterns.test.ts` ergänzen (`CASES`): prüft Ansage vor Schaden und Treffer nur in der angesagten Form.

## 4. Elite-Affix hinzufügen

1. `EliteAffixDef` in `src/data/content/enemies/affixes.ts`: `stats`, `hpMul`, `dmgMul`, `speedMul` wirken ohne Code.
   `excludes` gilt in beide Richtungen; `minDifficulty` (0 Wanderer … 4 Ewige Finsternis) und `ngPlus` sperren.
2. Verhalten: `registerEliteAffixScript(def.script, { onSpawn?, tick?, onHit?, onDamaged?, onDeath? })` in
   `src/sim/ai/affixes.ts`. Zustand in `AffixState` (Nebentabelle je Akteur), nicht in Closures.
3. Ausgewürfelt wird mit `rollEliteAffixes(w, rng, anzahl, out)`.

Vorhanden: brennend, vergiftend, gepanzert, schnell, explosiv, vampirisch, beschwoerend, seelengebunden · ab Albtraum
spiegelnd, zeitverzerrt · ab Verdammnis leerenberuehrt · nur NG+ unsterblich (Totem). Höchstens 31 Affixe (Bitmaske im
Snapshot).

## 5. Boss hinzufügen

`BossDef` = `EnemyDef` + `phases`, `arena`, `title`, `lore`, `trophy` … mit `category: 'boss'` (Siegelwächter:
`'miniboss'`) und `ai.archetype: 'boss'`. Vorlage: `fluesterwald/boss.ts`.

- **Phasen:** `hpBelow` absteigend, erste = 1. Phasen gehen nie zurück (Heilung). `attacks` ist die Angriffsliste der
  Phase; gesperrte Angriffe (`minDifficulty`, `ngPlus`) einfach mit aufführen.
- **Übergang:** `onEnter.duration` Sekunden unverwundbar, laufender Angriff bricht ab, kein neuer beginnt; dazu
  `announce`, `effects`, `script` (`registerBossPhaseScript`), `cutscene`, `music`, `arenaState` (→ `env`-Event).
- **Raserei:** `enrageAfter` Sekunden im Kampf, Vorwarnung 15 s vorher. Zahlen und Name kommen aus einem eigenen
  Angriff mit `pattern: 'enrage'`, `weight: 0`.
- **Balkenanzeige:** `RunState.boss.special`. Mechaniken setzen sie mit `setBossSpecial(w, 0..1, label)` und geben sie
  mit `-1` frei; ist sie frei, zeigt `combat/impact.ts` dort die Taumel-Leiste.
- **Kampftest:** in `bossfight.test.ts` ergänzen. Der Bot prüft Kampfdauer, Phasen, Mechanik und dass kein Treffer
  unangesagt kommt. Testwaffen brauchen eine registrierte `ItemBaseDef`, sonst werden sie stillschweigend ignoriert
  (`build.warnings`).

### 5.1 Mechaniken

In `phase.mechanics` eintragen. Zahlen kommen aus `phase.mechanicParams[id]`, sonst aus dem **Parameterträger**:
einem Angriff des Bosses mit `pattern: '<mechanik-id>'` und `weight: 0` (Helfer `mechanic(…)`); von ihm stammen auch
Name, `dmg`, `dtype`, `status`, `zone`, `summon`, `vfx`.

| Mechanik | Ablauf | Params (Standard) |
|---|---|---|
| `rune_channel` | Schild, der nur bricht, solange beide Spieler verschiedene Runen halten; solo eine Rune, länger | `runes` (2) · `hold` (3) · `soloHold` (hold × 1,6) · `radius` (1,7) · `firstDelay` (6) · `interval` (32) · `shieldTime` (22) · `decay` (0,5) · `stun` (5) · `vuln` (0,3) · `failPct` (0,35) · `failHeal` (0,03) · `ringRadius` (7) · nur Ewige Finsternis: `ngRounds` (1) – nach jeder Runde außer der letzten leuchten andere Runen („Die Runen wandern!“), `ngShieldTime` (= `shieldTime`) |
| `soul_tether` | zusammenbleiben (`mode` 0) oder trennen (1); solo ein Seelenanker | `dist` (8) · `warn` (2) · `duration` (8) · `tick` (0,5) · `dps` (0,08 der LP) · `firstDelay` (10) · `interval` (24) |
| `split_soak` | Kreis auf einem Spieler, Schaden wird geteilt; solo trägt das Seelenecho die Hälfte | `radius` (3) · `delay` (3,5) · `dmg` (5) · `sharedMul` (1) · `soloMul` (0,5) · `firstDelay` (8) · `interval` (20) |
| `add_waves` | Verstärkung (`summon`), an Tags `add1..4` oder um den Boss | `count` (3) · `cap` (6) · `waves` (0 = endlos) · `radius` (6) · `spawnDelay` (0,9) · `hpMul` (1) · `firstDelay` (6) · `interval` (25) |
| `arena_hazard_cycle` | angesagte Einschläge in der Arena, wahlweise mit Zone | `count` (3) · `radius` (2,5) · `warn` (1,5) · `nearPlayers` (1) · `nearRadius` (1,5) · `minRadius` (2) · `maxRadius` (10) · `zoneDmg` · `zoneDuration` · `firstDelay` (5) · `interval` (10) |
| `weak_point` | gepanzert, bis ein ausgewichener `charge` mit `wallStun` an Wand oder Säule endet | `guard` (0,5) · `vuln` (0,6) |

`rune_channel` nutzt die Arena-Tags `rune1..rune4`, sonst einen Ring um `center`.

Neue Mechanik: `registerBossMechanic(id, { onEnter?, tick?, onLeave? })`. Zahlen über `mp(c, id, name, standard)`,
Zustand über `mechState(boss, id)` (in `onEnter` zurücksetzen), Aufräumen in `onLeave` (läuft auch beim Tod). Jede
Koop-Mechanik braucht eine Solo-Form.

## 6. Leistung

Ziel: 60 aktive Gegner < 1,5 ms je Schritt. Gemessen (CPU-Zeit, `perf.test.ts`): rund 0,5 ms bei 75 Gegnern. Dafür
sorgen gestaffeltes Denken (alle 0,1 s je Gegner), geteilte Flussfelder und zwischengespeicherte Rudelabfragen. In
`think`, `windup`, `active` und `tick` nichts allozieren.
