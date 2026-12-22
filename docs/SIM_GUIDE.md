# Sim-Guide – Arbeiten mit der Simulation (`src/sim`)

Praktische Anleitung für Agenten, die Inhalte (Fähigkeiten, Talente, Gegner, Bosse, Gefahren) oder Engine-Teile
(Welt-Generatoren, Expeditions-Szene, KI) auf dem Sim-Kern aufbauen. Maßgeblich ist immer der Code; dieses Dokument
beschreibt den Stand der Dateien, auf die es verweist. Verträge: `src/sim/api.ts`, `src/data/types.ts`.

Bezeichner und Code-Kommentare sind Englisch, spielersichtbare Texte Deutsch.

---

## 1. Architektur-Karte

```
src/sim/
  index.ts            Einstieg: createGameSim + alle Registries; importiert Primitive, KI, Szenen, scripts/
  sim.ts              GameSimImpl (Fassade aus api.ts): Schritt-Reihenfolge, Kommandos, Spieler-/Szenenverwaltung
  snapshot.ts hud.ts  Snapshot-Schreiber (gepoolte SnapEntity), PlayerHud (objektstabil)
  interact.ts         Interaktionsobjekte + Pickups (Gold, Kugeln, Items), grant-Events
  core/    stats.ts (Stat-Index S, StatBlock, Kappen) · actor.ts (Actor, StatusInst, AiState, CC-Flags)
           entities.ts (Projectile, Zone, Pickup, Interactable, PropEnt, Delayed) · world.ts (World: Pools,
           ids 1..65535, Events, RunState, Rng-Forks, Queries) · spatial.ts · collision.ts · nav.ts (FlowField)
  build/   compile.ts (Loadout → CompiledBuild) · ability.ts (AbilityDef + Mods → ResolvedAbility)
           sheet.ts (computeStatSheet, abilityTooltip)
  combat/  damage.ts (Schadens-Pipeline, Heilung, Schilde, Tod) · status.ts · effects.ts (EffectOp-Executor)
           triggers.ts · buffs.ts · flags.ts (HF Hit-Flags) · hits.ts
  abilities/ cast.ts (Cast-FSM) · targeting.ts · registry.ts · types.ts (CastCtx, AbilityScript)
           prims.ts (Treffer-/Projektil-/Zonen-Bausteine) · lib.ts (Skript-Fabriken + generische Skriptnamen)
           projectiles.ts · zones.ts · summons.ts
  players/ player.ts (PlayerState, applyBuild) · control.ts (Eingabe → Aktionen, Bewegung, Trank)
  enemies/ types.ts (AiCtx, AttackCtx) · ai.ts (Angriffs-FSM, Helfer, Registries) · archetypes.ts (chaser, kiter)
           patterns.ts (melee_arc, shot + Helfer) · spawn.ts · scaling.ts · elite.ts · boss.ts · modifiers.ts
  coop/    synergy.ts · soul.ts (Seelenenergie, Seelenakte) · revive.ts · teamflags.ts (Flag-Zählung im Team)
           pact.ts (Flags in der Schadens-/Heil-Pipeline) · tether.ts (Seelenstrang) · runflags.ts (Run-Start,
           Händler/Schrein/Karten-Helfer)
  rewards.ts          xpGain / goldFind / magicFind in Grants und Loot-Würfen
  world/   grid.ts (Layout-Baukasten) · hazards.ts · tiles.ts
  scenes/  scene.ts (Scene, registerScene, registerArena) · common.ts · hub.ts · training.ts · benchmark.ts · arena.ts ·
           consent.ts (RunConsent: Abbruch / Rückkehr der Gruppe für Expedition und Arena)
  scripts/ index.ts · vernichter.ts · arkanistin.ts · soulacts.ts · progression.ts (Effekt-Skripte der geteilten
           Bäume und Items)                                           ← Inhalts-Skripte (hier dürfen ids stehen)
```

**Schritt-Reihenfolge** (`GameSimImpl.step`, 60 Hz): Spatial-Hash neu → Nav → `scene.step` → Spieler → Gegner/
Summons (Status-Ticks, Buffs, Schilde, KI) → Boss-Phasen → Projektile → Zonen → verzögerte Effekte → Gefahren →
Kachel-Effekte → Pickups → Zonen-Synergien → Seelenstrang → Seelenenergie → Modifikator-Skripte → Aufräumen.

**Grundsätze:** kein `Math.random`/`Date.now`/DOM; Zufall nur über `w.rng.{combat,ai,spawn,loot,world,misc}`.
Im Tick nicht allozieren: Entitäten kommen aus Pools (`w.spawnProjectile()` …), Abfragen schreiben in
wiederverwendete Arrays, Kontextobjekte (`CastCtx`, `AiCtx`, `AttackCtx`, `EffectCtx`) sind geteilt — **nie über den
Aufruf hinaus behalten**. Events (`w.emit`) sind die einzige geplante Allokation.

## 2. Stats

`core/stats.ts`: jeder Actor hat `stats` (Endwerte, Index `S.<stat>`), `statAdd`, `statMul`. Zwei Arten:

| Art | Formel | Stats |
|---|---|---|
| Standard | `(Basis + Σadd) × (1 + Σinc) × Π(1 + more)` | maxHp, hpRegen, armor, resAll, res_*, weaponDamage, critChance, critDamage, cdr, dashCdr, resourceMax/Regen/OnHit, dashCharges, lifesteal, projCount, minionCount, thorns, dodge, ccResist, potionCharges |
| Multiplikator | `(1 + Σadd + Σinc) × Π(1 + more) − 1` (add und inc sind gleichwertig) | power, dmg_*, dmgMelee/Ranged/Spell/Aoe/Dot/Basic/Skill/Ultimate, dmgVsElite/Boss/Status, attackSpeed, castSpeed, moveSpeed, healPower, healTaken, shieldPower, statusChance, statusDuration, areaSize, projSpeed, range, duration, minionDamage, minionHp, damageTaken, xpGain, goldFind, magicFind, soulGain, ultCharge, potionPower, reviveSpeed, pickupRadius |

Autorenregel (deckt sich mit den Klassen-Dokumenten): Bruch-Stats mit Basis 0 per `add`; `maxHp`/`armor`
prozentual per `inc`; echte multiplikative Effekte per `more` (z. B. `moveSpeed more −0.35` = 35 % langsamer,
`damageTaken more −0.12` = 12 % weniger Schaden). `inc` auf einen Standard-Stat ohne Basis (z. B. `dodge`) bewirkt
nichts. `more` wird je Quelle als `1 + Wert × Rang/Stapel` gerechnet (Untergrenze 0,05).
Kappen: `cdr`/`dashCdr` ≤ 0,6 · `dodge` ≤ 0,5 · jede Resistenz (inkl. `resAll`) ≤ 0,75 · `ccResist` ≤ 0,9.

Stats ändern sich träge: `a.statsDirty = true` setzen bzw. `refreshStats(a)` / `ensureStats(a)`
(`combat/status.ts`) aufrufen, bevor `a.stats[...]` direkt gelesen wird.

## 3. Build-Kompilierung

`compileBuild(loadout, campaign, extras?)` (`build/compile.ts`) sammelt alle `ModBundle`s: Klassenbasis +
`perLevel × (Level − 1)`, Klassenpassiv, Talente (`perRank × Rang`, `atRank1`, `atMax`), Items (implizit ×
`(1 + 0,08 × upgrade)`, Affixe, legendäre Kraft, Verzauberung, Waffenmods, Set-Boni nach Stückzahl), Artefakte
(`bundle`, `perLevel × artifactLevel`, Resonanz bei beiden ausgerüsteten), Elixiere, Koop-Talente
(`campaign.coopTalents`, Baum `coop`), Hub-Stufen, Segen (`extras.boons`), Modifikator-`playerBundle`
(`extras.modifiers`). Unbekannte ids werden übersprungen und in `build.warnings` gesammelt — nur eine unbekannte
Klasse wirft (`[sim] unknown class "…"`). Die Waffenfamilie des ausgerüsteten Waffen-Items bestimmt den Grundangriff.

Jede Klasse hat mindestens 3 Trankladungen (`DEFAULT_POTION_CHARGES`). Verbindliche Regeln zu Rängen, Rundung,
Kosten und Tooltips: §14.1.

Für die UI: `computeStatSheet(loadout, campaign)` und `abilityTooltip(abilityId, loadout, campaign)`.
Im laufenden Spiel: `recompilePlayer(w, p)`, `addBoon(w, p, id)` (`players/player.ts`).

## 4. Fähigkeit hinzufügen

1. **Daten** (`src/data/content/classes/...`): `AbilityDef` mit `params` (alle Zahlen, die Talente ändern können),
   `tags`, `targeting`, `windup`/`recover`/`moveFactor`, `anim`, `vfx`.
2. **Skript** wählen:
   - *reine Daten*: `script: '<generischer Name>'` (Tabelle unten). Projektil-/Zonen-/Summon-Fähigkeiten suchen
     `<abilityId>_proj` / `<abilityId>_zone` / `<abilityId>_summon`, sonst die Def mit **derselben id wie die
     Fähigkeit** (§14.4 A2).
   - *eigenes Skript*: `registerAbilityScript('<ability id>', impl)` in `src/sim/scripts/<klasse>.ts`, Datei in
     `scripts/index.ts` importieren. Meist eine Fabrik aus `abilities/lib.ts` mit Optionen
     (`projectile({ proj })`, `whirl({ zone })`, `groundAoe({ zone })`, `selfBuff({ after })` …) oder wenige Zeilen
     mit den Bausteinen aus `abilities/prims.ts`.
3. Slot: `PlayerLoadout.skills` / `ultimate`; Grundangriff über `ClassDef.basicAttacks[Waffenfamilie]`, Dash über
   `ClassDef.dash`.

**AbilityScript** (`abilities/types.ts`): `begin?(c)` (Windup beginnt) · `fire(c)` (Effektmoment) · `tick?(c, dt)`
(vorhanden ⇒ Kanalisierung für `params.channel` s; `false` beendet) · `end?(c, interrupted)`.

**CastCtx `c`:** `w`, `actor`, `player`, `ab` (ResolvedAbility), `dir`, `tx`/`ty` (Zielpunkt), `target`, `manual`,
`step` (Kombo-Schritt), `scale`, `cast` (Scratch `n0..n3`, `acc`), `c.p(name, default)`, `c.flag(name)`, `c.wd`
(Angriffskraft), `c.area(r)`, `c.dur(s)`.

**Bausteine (`prims.ts`):** `hit(c, ziel, coeff)` · `hitCircle` · `hitArc` · `hitLine` · `rayLength` ·
`shoot(c, projDef, dir, coeff)` / `shootAt` · `zoneAt(c, zoneDef, x, y, radius, dauer, tickCoeff)` ·
`scheduleBlast(c, delay, x, y, r, coeff, vfx)` (Telegraph + verzögerter Flächentreffer; `d.ref`/`d.ops` für
Folgeeffekte) · `applySelfStatuses(c)` · `applyZoneParams(c, z)` (tickInterval / healPct / healCoeff aus den
Params) · `zoneTicksAsHits(z)` (Zonenticks als direkte Treffer, §14.2 T9) · `castAnim(c, anim)`. Alle tragen automatisch Tags, Schadenstyp, Krit-Params, Rückstoß und
`st_*`-Status der Fähigkeit und prüfen Zonen-Synergien.

**Generische Skriptnamen und ihre Params** (`lib.ts`; alle optional, Defaults im Code):

| `script` | Verhalten | Params |
|---|---|---|
| `melee_arc` | Hieb im Kegel | `coeff` (`coeff2`,`coeff3` oder `finisherCoeff`), `radius` (= range), `arc`\|`arcDeg`, `arc3`\|`finisherArcDeg`, `lunge`, `comboHits`, `comboWindow`, `finisherCritBonus`, `finisherBleedStacks`, `bleedDuration` |
| `thrust` | Linie | `coeff`, `length` (= range), `width`, `lunge` |
| `whirl` | Rundschlag, mit `channel` kanalisiert | `coeff`, `radius`, `channel`, `tick`; Flag `pull` (+ `pullDist`) |
| `projectile` / `fan` / `projectile_fan` | 1..n Projektile | `coeff`, `count` (+ Stat `projCount`), `spreadDeg` |
| `nova` | Stoß um den Wirker | `coeff`, `radius` |
| `ground_aoe` | Telegraph + Einschlag am Zielpunkt | `coeff`, `radius`, `delay` |
| `beam` | kanalisierter Strahl | `coeff`, `tick`, `channel`, `width`, `turnRate`, `costPerSec`, `hold` |
| `dash` | Sprint mit Unverwundbarkeit | `distance`, `duration`, `iframes`; Flag `dash_damage` (+ `coeff`, `width`) |
| `blink` | Teleport (über Abgründe) | `distance`, `iframes` |
| `leap_slam` | Sprung + Einschlag | `leapTime`, `radius`, `coeff` |
| `zone` / `trap` | Zone am Zielpunkt bzw. auf sich (`targeting: 'self'`) | `radius`, `duration`, `tickInterval`, `tickCoeff` (bzw. `coeff`), `healPct`, `healCoeff` |
| `summon` | Diener beschwören (`onSummon` einmal je Wirkung) | `count`, `duration`, `hpPct`, `damageCoeff`, `cap` |
| `self_buff` | Selbstverstärkung | `self_*`, `ally_*`, `shieldPct`, `shieldDur`, `healPct` |
| `ally_heal` | Heilung/Schild auf Verbündeten | `healCoeff`, `healPct`, `shieldPct`, `shieldDur`, `alsoSelf`, `radius`, `ally_*` |
| `chain` | Kettentreffer | `coeff`, `chains`, `chainRange`, `falloff` |
| `pull` | Heranziehen + Treffer | `radius`, `pull`, `coeff` |

Für jeden Treffer gelten zusätzlich: `critBonus`, `critDmgBonus`, `armorPen`, `knockback`; für das Kampfgefühl `weight`,
`finisherWeight`, `magnet` (§16).

**Cast-FSM** (`abilities/cast.ts`): Windup → Effekt → (Kanal) → Recover. Kosten, Aufladung und Abklingzeit werden
im **Effektmoment** fällig (unterbrochener Windup kostet nichts). Eingabepuffer 0,25 s. Betäubung/Einfrieren/Furcht
unterbrechen, Stille sperrt Skills + Ultimate, Verwurzelung sperrt Fähigkeiten mit Tag `movement`. Dash bricht
eigene Casts ab. `attackSpeed` beschleunigt Grundangriffe, `castSpeed` alles andere; `cdr` gilt für Skills und
Ultimates, `dashCdr` für den Dash. Ultimates brauchen `ultCost` (Standard 100) Ladung. Abbruchregeln, Zielmagnet und
Wuchtklasse: §16.

**Zielen** (`abilities/targeting.ts`): `enemy` = bester Gegner (Nähe + Blick-/Laufrichtung, Fernkampf bevorzugt
Sichtlinie), `ground` = dichtester Gegnerhaufen im Radius `params.radius`, `ally` = Partner in Reichweite sonst
selbst, `dir`/`self`. Manuelles Zielen (`cast`-Kommando mit `ax`/`ay`, `ground: true` = Versatz in Metern) hat
immer Vorrang.

## 5. Wie Talente Fähigkeiten verändern

`AbilityMod.ability`: Fähigkeits-id, `tag:<tag>` (alle Fähigkeiten mit dem Tag in `AbilityDef.tags`) oder
`slot:basic|skill|dash|ultimate`.

- **Params** (`param`, `op`, `value`): `(Basis + Σadd) × (1 + Σinc) × Π(1 + more)`; `more −1` ergibt 0.
  Kernfelder `cooldown`, `cost`, `windup`, `recover`, `range`, `charges` liegen auf der Def; alles andere in
  `params` (fehlende Einträge starten bei 0 — Talente können also neue Params einführen). `perRank`-Werte × Rang.
- **Flags** (`flag`): fragt das Skript mit `c.flag('…')` ab. Sonderformen: `tag:<tag>` fügt der aufgelösten
  Fähigkeit ein Tag hinzu, `dtype:<typ>` wandelt den Schadenstyp um.
- **Status per Param:** `st_<status>` (Chance 0..1 je Treffer), `st_<status>_dur`, `st_<status>_stacks`;
  `self_<status>` (Dauer in s, auf den Wirker), `ally_<status>` (Wirker + Partner in `allyRange`, Standard 12 m).

Beispiel (siehe `arkanistin_mods.ts`, `scripts/arkanistin.ts`): Feuerball-Flags `meteor` / `homing` /
`flame_vortex` / `leaves_fire` / `elemental`, Params `explodeRadius`, `count`, `st_burn`, `critBonus`.
`exclusiveGroup` wird von der Meta-Schicht erzwungen, nicht von der Sim.

## 6. Schaden, Status, Effekte, Trigger

**Schaden** (`combat/damage.ts`): `dealDamage(w, src, tgt, base, dtIndex, hf, abilityId, tags)` mit
`base = Angriffskraft × coeff`. Quelle: `(1 + power + passende dmg_*) × Π more`, Krit × `(1,5 + critDamage)`;
Ziel: Rüstung `100/(100+armor)` (physisch), Resistenz, `damageTaken`; Schilde zuerst. Direkte Treffer können
ausgewichen (`dodge`), von `barrier` geblockt oder bei Blendung verfehlt werden (50 %; geblendete Spieler treffen bis `BLIND_SIGHT` =
4 m sicher und zielen nur so weit automatisch, getarnte Gegner erfasst das Zielen erst ab `STEALTH_NOTICE` = 4 m). Danach: Lebensraub, Dornen,
Ressource/Ultimate-Ladung, Trigger, Status-Interaktionen, Synergien, Tod. Hit-Flags `HF` (`combat/flags.ts`):
`Melee Ranged Spell Aoe Basic Skill Ultimate` (aus Tags/Slot), `Dot`, `NoCrit`, `ForceCrit`, `Proc` (keine
onHit-Trigger), `NoLifesteal`, `NoReact` (keine Interaktionen/Synergien), `Unavoidable`, `True`, `Thorns`, `Zone`.
Zusatzwerte für den nächsten Treffer: `hitOpt.critBonus/critDmgBonus/armorPen`; Ergebnis in `lastHit` (beschreibt immer
den eigenen Treffer, nie dessen Folgeschaden). Ein abgewehrter Treffer (`lastHit.avoided`: ausgewichen, pariert,
Barriere-Stapel, immun) landet mit nichts: Status und Rückstoß immer über `landHit` (`combat/hits.ts`) direkt nach
`dealDamage` anwenden. `Projectile.onHitFn` läuft auch dann und bekommt `avoided` als letztes Argument. Ein Schuss
trifft jede zerstörbare Requisite wie jeden Akteur nur einmal je Flug.

**Status** (`combat/status.ts`, Daten `content/core/statuses.ts`): `applyStatus(w, tgt, idx, stacks, duration, src)`
bzw. `applyStatusId`. Engine-Regeln: Stacking `refresh|stack|independent`; DoT-Tick =
`tickCoeff × Angriffskraft des Verursachers + tickPctMaxHp × maxHp` je Stapel (Bosse 1/10 des %-Anteils);
`kind: 'buff'` mit Tick heilt (Regeneration); `stats` je Stapel; `hardCc` wird von `unstoppable` geblockt (und beim
Erhalt entfernt); `kind: 'cc'` wird um `ccResist` verkürzt; `immunityAfter` nach Ablauf/Reinigung;
`statusDuration`/`duration` des Verursachers verlängern. Fest verdrahtet: `barrier` (Stapel blocken Treffer),
`stealth` (Gegner verlieren das Ziel; erster direkter Treffer kritisch, beendet die Tarnung — aber erst nach seinen
eigenen `onHit`/`onCrit`-Auslösern, damit `selfStatus: 'stealth'` greift; deren Folgeschaden ist kein weiterer
Eröffnungstreffer; Zonenticks und Procs nutzen und beenden sie nie). `silence` auf Gegnern lässt nur den Angriff mit der kürzesten Abklingzeit zu.
Erreichen genug Stapel auf einmal die Schwelle einer Selbst-Interaktion (5 × `chill`), löst sie auch auf einem frischen
Ziel aus. Kann das Ziel den Folgestatus gerade nicht bekommen (Immunität gegen `freeze`), bleiben die Stapel stehen.
Ein DoT-/HoT-Tick, der mit dem Ende des Status zusammenfällt, zählt noch (Brennen 4 s = 8 Ticks).
**Interaktionen** (`StatusInteractionDef`): mit `incomingStatus` beim Auftragen, sonst bei Treffern
(`incomingDtype` oder jeder Treffer); Felder `minStacks`, `consume`, `blockIncoming`, `damageMul`, `effects`,
`icd` (je Ziel) sowie die additiven Vertragsfelder `minHitPct` (Treffer ≥ Anteil der max. LP) und `requiresCrit`.
Effekte einer Interaktion lösen keine weiteren Interaktionen aus.

**EffectOps** (`combat/effects.ts`, `runEffects(w, ops, src, tgt, x, y, scale?, hf?, abilityId?, baseAmount?, wd?, team?)`):
alle Ops des Vertrags sind umgesetzt. Regeln:
- `scale` multipliziert Wirkungsgrößen (`coeff`, `flat`, `pct*`, `amount`, `seconds`, Buff-Statwerte) — nicht
  Dauer, Radius, Chance, Anzahl. Trigger aus `perRank` laufen mit `scale = Rang`.
- Effektschaden ist immer `HF.Proc`. „Gegner" = gegnerisches Team der Quelle; ohne Quelle (Props, Gefahren)
  wirken Effekte neutral auf alle Teams.
- Ohne Zielakteur (Fallen, Zonen-/Fähigkeits-Synergien, Tod-Effekte) ist `aoeTarget` / `at: 'target'` um die
  Ereignisposition zentriert; `target: 'target'` trifft dann nichts.
- `cooldown` ohne `ability` = alle Skill-Slots; `zone.coeff` ersetzt den `coeff` der Schadens-Ops der Zone.
- `allies` = beide Spieler (`heal` / `status` zusätzlich die eigenen Beschwörungen); `soulEnergy` ist ein Gewinn
  (× `soulGain`); `summon` erzeugt Zusatz-Einheiten in einem eigenen Pool. Alle Regeln: §14.3.
- `{ op: 'script', id, args }` → `registerEffectScript(id, (c, args) => …)`; `c` ist der `EffectCtx`
  (`w`, `src`, `tgt`, `x`, `y`, `scale`, `wd`). `effectOrigin` (vor `runEffects` setzen) verlegt `aoeSelf` an einen
  anderen Punkt (Summon-Tod: Werte des Besitzers, Ort des Summons).
- Verschachtelung ist auf Tiefe 6 begrenzt.

**Trigger** (`combat/triggers.ts`): alle `TriggerEvent`s und `TriggerCond`-Felder, `chance`, `icd`, `everyNth`,
`onInterval` (nur im Kampf). `onHit`-artige Ereignisse feuern nur für direkte Treffer des Spielers selbst (nicht
DoTs, Procs, Summons). `onLowHp` feuert beim Unterschreiten der Schwelle (Standard 30 %). `onDash` feuert an der
Startposition. Szenen feuern `onRoomStart`/`onRoomClear` (`loadRoom`, `fireTriggersAll`). Die vollständigen,
verbindlichen Regeln je Ereignis und Bedingung stehen in §14.2.

## 7. Projektile, Zonen, Summons

- `spawnProjectile(w, def, owner, x, y, dir, amount, dtype)` (`abilities/projectiles.ts`): gerade, `homing`,
  `lobbed` (+ `aimLobbed`), `pierce`, `bounces`, `returns`, `explodeRadius` (+ Instanzfeld `explodeMul`),
  `hitsWalls`. Instanzfelder dürfen nach dem Spawn überschrieben werden; Hooks `onHitFn`/`onEnd` sind
  Modul-Funktionen (keine Closures pro Schuss), Scratch `n0..n3`.
- `spawnZone(w, def, owner, x, y, radius?, duration?)` (`abilities/zones.ts`): Formen circle/ring/rect/cone,
  `enemyTick`/`allyTick` laufen je Akteur in der Zone mit diesem als `target`; `attached`, `trap` (scharf nach
  `armTime`, einmaliger Auslöser ohne Ziel, zentriert), Instanzfelder `amount` (ersetzt die Tick-Koeffizienten),
  `pull`, `spin`, `statuses`, `onTick`/`onEnd`. `ZoneDef.tags` sind die Zonen-Hälfte der Synergien.
- `spawnSummon(w, def, owner, x, y, duration?)` (`abilities/summons.ts`): KI `melee|ranged|tank|healer|turret|
  kamikaze|decoy`; LP = Besitzer-LP × `hpPct` × (1 + `minionHp`), Angriff = Besitzer-Angriffskraft ×
  (1 + `minionDamage`) × `damageCoeff`; Obergrenze `cap + minionCount` (ältester wird still ersetzt); `onDeath`
  feuert bei Tod und Ablauf (um den Summon zentriert). Optionale Parameter: `extra` (Effekt-Beschwörung, eigener
  Pool), `hpPct`, `damageCoeff`, `cap`. `spawnSummon` feuert **kein** `onSummon` — der Aufrufer meldet die Gruppe
  einmal mit `notifySummoned(w, owner, einheit)`.

## 8. Gegner, KI, Angriffsmuster, Elite, Boss

**Gegner hinzufügen:** `EnemyDef` registrieren, `spawnEnemy(w, id, x, y, opts)` (`enemies/spawn.ts`) skaliert nach
`enemies/scaling.ts` (Level, Schwierigkeit, ×1,6 LP bei zwei Spielern, Elite ×9 LP / ×1,25 Schaden), wendet
`RegionDef.enemyMods`, Modifikatoren und Elite-Affixe an. `opts`: `level`, `elite`, `affixes`, `spawnDelay`,
`how`, `passive`, `noAi`, `hpMul`, `dmgMul`, `spawnedBy`.

**KI-Archetyp:** `registerAiArchetype(id, { init?, think, pickTarget?, onDamaged? })`. `think(c)` läuft, solange
der Gegner frei ist; es setzt die Bewegungsabsicht über die Helfer `aiApproach`, `aiKeepDistance`, `aiMoveTo`,
`aiStrafe`, `aiStop` und startet Angriffe mit `aiTryAttack(c)` (gewichtete Wahl nach Reichweite, Abklingzeit,
Sichtlinie, Boss-Phase, Schwierigkeit) oder `aiStartAttack(c, index)`. `AiCtx`: `w`, `e`, `def`, `ai` (Scratch
`ai.n[0..7]`, `ai.data`), `target`, `dist`, `dir`, `los`, `c.p(name, default)` aus `EnemyDef.ai.params`.
Bewegung nutzt die direkte Linie, sonst das FlowField zum anvisierten Spieler (`w.nav`). Vorhanden: `chaser`,
`kiter`. Fehlt ein Archetyp, warnt die Sim einmal und nimmt `chaser`.

**Angriffsmuster:** `registerAttackPattern(id, { begin?, windup?, fire, active?, end? })`. Die Engine steuert
idle → windup → fire → [active] → recover, Abklingzeiten, Unterbrechung durch harte CC und räumt Telegraphs ab.
`AttackCtx`: `e`, `atk`, `ai` (`aimX/aimY/aimDir`, `teleId`), `target`, `amount` (= Gegnerschaden × `atk.dmg`),
`c.p()`. Helfer (`enemies/patterns.ts`): `enemyStrike`, `enemyHitCircle`, `enemyHitArc`, `enemyHitLine`,
`enemyShoot`, `enemyZone`, `enemyTelegraph`, `enemyTrackTarget`. Vorhanden: `melee_arc`, `shot`.

**Elite-Affix:** Daten `EliteAffixDef` (Stats, `hpMul`, `dmgMul`, `speedMul` wirken generisch) +
`registerEliteAffixScript(script, { onSpawn?, tick?, onHit?, onDamaged?, onDeath? })`.

**Boss:** `BossDef.phases` wird generisch ausgewertet (`enemies/boss.ts`): Phasenwechsel nach `hpBelow`,
`bossPhase`-Event, `announce`, Übergangs-Unverwundbarkeit (`onEnter.duration`), `onEnter.effects`,
`speedMul`/`dmgMul`, Musik, `arenaState` (als `env`-Event), `RunState.boss`, Angriffe nur aus `phase.attacks`.
**Was bleibt, bekommt `hold`:** Ändert ein `env`-Event den Raum auf Dauer, trägt es den Namen der Sache, um die es geht
(`{ t: 'env', change: 'ab_slab_broken_2', hold: 'slab_2' }`); `World.emit` merkt es sich im Layout (`core/room_state.ts`),
eine spätere Änderung mit demselben `hold` ersetzt es und rückt ans Ende, die Reihenfolge ist also die, in der es geschah. Was sich
nicht ablöst, braucht verschiedene Namen: `fight` (Kampf beginnt), `arena` (Phase), `outcome` (Kampf ist aus). Kräfte im ganzen Raum
geben `dir` mit. Ohne `hold` erfährt ein Spieler, der später beitritt, nichts davon.
Mechaniken: `registerBossMechanic(id, { onEnter?, tick?, onLeave? })`; Phasen-Skripte:
`registerBossPhaseScript(id, fn)`. Der Archetyp `boss` selbst ist noch nicht implementiert.

**Expeditions-Modifikator:** Daten wirken generisch; `registerModifierScript(id, { onStart?, onRoomStart?, tick?,
onEnemySpawn? })`, aktiviert über `setModifiers(w, ids)` (`scenes/common.ts`).

## 9. Welt: Layouts, Gefahren, Kacheln, Szenen

**Layout-Baukasten** (`world/grid.ts`): `createLayout`, `simpleRoom`, `fillRect`/`carveRect`, `fillCircle`/
`carveCircle`, `fillEllipse`/`carveEllipse`, `borderWalls`, `outline`, `carveCorridor`, `floodFill`,
`isConnected`, `ensureConnected`, `reachableFraction`, `randomFreeCell(s)` (Abstand, Rand, `avoid`, Maske),
`addProp`, `scatterProps`, `addLight`, `addHazard`, `setTag`, `setSpawns`, `layoutToAscii`.

**Raum laden:** `loadRoom(w, layout)` (`scenes/common.ts`) = `w.setLayout` (Entitäten leeren, zerstörbare Props
als Entitäten, Schuss-Blocker-Gitter, `room`-Event) + Gefahren + Spieler-Reset + `onRoomStart`.
`w.setTile(cx, cy, tile)` ändert Kacheln zur Laufzeit (`tile`-Event).

**Gefahr:** `HazardDef.script` → `registerHazardScript(id, { init?, step })` (`world/hazards.ts`), Helfer
`hazardContains`, `actorsInHazard`, `hazardHit`. Eingebaut: `damage_zone`, `periodic` (warn → on → off mit
`hazard`-Events). **Kacheln** (`world/tiles.ts`): Wasser → `wet`, Lava → Brand + Schaden, `Cracked` stürzt ein.
**Zerstörbare Props:** `PropDef.destructible` (LP auf Gegnerstufe 1, wachsen wie Gegner-LP; `scaling: 'fixed'` = immer ein paar
Schläge; `onDestroy` wirkt neutral auf alle; `coeff` = Vielfache eines Standard-Gegnertreffers der Raumstufe). Wände, die
Treffer zählen, setzen ihre LP selbst.

**Szene:** `Scene` (`scenes/scene.ts`): `enter`, `step(dt)`, `command?`, `leave?`, `onActorDeath?`,
`onPropDestroyed?`, `onAllDown?`, `onInteract?`, `onPlayerJoined?`. Registrierung:
`registerScene('hub'|'training'|'benchmark'|'expedition', (host, arg) => scene)` — spätere Registrierung ersetzt
die frühere (so tauscht der World-Agent `BasicArenaScene`/`HubScene` aus). `host`: `w`, `enterHub()`,
`startExpedition(setup)`, `enterTraining()`. Helfer: `beginScene(w, rules)`, `setModifiers`, `resetPlayersForRun`,
`buildSummary`, `rewardMultiplier`, `basicDrops`. Regeln in `w.rules`: `downed: 'coop'|'auto'`, `aiEnabled`,
`combat`, `godmode`, `loadoutChange`. RunState über `w.setPhase`, `w.setObjective`, `w.setWave`, `w.setSummary`,
`w.touchRun()` pflegen (`rev` zählt mit). Arena-Layouts für `BossDef.arena`: `registerArena(id, builder)`.
`w.damageHook` (von der Szene gesetzt, in `leave` wieder leeren) beobachtet jede Schadensinstanz (DPS-Anzeige).

**Interaktion / Pickups** (`interact.ts`): `spawnInteractable(w, defId, x, y, onUse, tag)` (liefert `null`, wenn die
Def nicht registriert ist), Felder `usable`, `on`, `highlight`, `hidden`, `state`, `blocked`, `prompt`, `lock` (Grund,
warum bloßes Berühren nichts bewirkt, z. B. „Braucht Nahkampf"; steht rot neben dem Prompt);
`dropPickup(w, PickupKind, amount, x, y, ownerPlayer?, item?, ref?)`. Grants: `w.emit({ t: 'grant', gid:
w.nextGrantId(), … })`.

## 10. Koop

- **Synergien** (`coop/synergy.ts`, Daten `content/coop/synergies.ts`): `status_hit` (Status von A, Treffer von B
  mit `dtype`/`tag`), `zone_ability` (Fähigkeit/Projektil trifft Zone mit Tag; Tags = Fähigkeit ∪ Projektil-Def ∪
  Tags der auslösenden damage-Op), `status_status`, `zone_zone` (4 Hz), `ability_ability` (Zeitfenster, ≤ 12 m).
  `requiresTwoPlayers: false` zündet auch solo mit `soloPower`. Globale `icd` je Synergie, `consume`,
  `soulEnergy`, Events `synergy` + `progress`, `onSynergy`-Trigger für Beteiligte. Zonen des Partners gehen eigenen vor;
  ein tödlicher Treffer zählt mit den Status, mit denen das Ziel starb. Ohne lebenden Gegner laufen Effekte und
  Trigger, aber es gibt keine Seelenenergie und keinen Auftragsfortschritt.
- **Seelenenergie / Seelenakte** (`coop/soul.ts`): Kills (2 / Elite 8 / Siegelwächter 15 / Boss 30, solo ×1,5; Beschworene 0),
  Synergien, Nähe (0,5/s unter 8 m im Kampf), `soulEnergy`-Ops, Kugeln; alles × (1 + höchstes `soulGain`)
  über `w.gainSoulEnergy`. Maximum `w.soulEnergyMax` (100 + Koop-Talent).
  `registerSoulActScript(script, (c) => …)` mit `c.resonance`, `c.partner`, `c.p()`. Resonanz = Partner hat im
  Resonanzfenster (2 s + Talent) ausgelöst; der zweite Akt kostet die Hälfte. Gesperrte Akte
  (`SoulActDef.unlockNode`) fallen auf den Startakt zurück.
- **Kampfunfähig / Wiederbelebung** (`coop/revive.ts`): 30 s Ausbluten, Kriechen (25 %), 3 s Kanal in 2 m mit
  gehaltenem `Btn.Interact` (verwurzelt, Schaden setzt zurück), 1 Seelenfunke, 40 % LP + 2 s unverwundbar; alle am
  Boden → `scene.onAllDown`; solo „Letzter Funke" (`w.soloSparks` = 1 + Portalstufen + `revive_token_+1` − „Schwindende Funken“). `reviveBy(w, helfer, ziel, hpPct)` für
  Skripte.
- **Geteilte Flags** der Charakter-, Permanent- und Koop-Bäume: §15 (Zählregeln `coop/teamflags.ts`,
  Pipeline-Mechaniken `coop/pact.ts`, Seelenstrang `coop/tether.ts`, Run-Helfer `coop/runflags.ts`).

## 11. Tags und Flags, die die Engine heute versteht

**Fähigkeits-Tags:** `melee`, `ranged`, `spell`, `aoe` (→ dmgMelee/dmgRanged/dmgSpell/dmgAoe; `melee` auch:
keine `range`-Stat-Verlängerung, Dornen), `movement` (durch Verwurzelung gesperrt). Alle weiteren Tags sind frei
und dienen Talenten (`tag:<x>`), Triggern (`abilityTag`) und Synergien — verwendet werden derzeit: `fire`, `frost`,
`lightning`, `arcane`, `wind`, `explosive`, `holy`, `holy_lance`, `projectile`, `channel`, `shield`, `heal`,
`summon`, `trap`, `buff`, `shout`. **Zonen-Tags:** `wind`, `fire_field`, `ice_field`, `poison_cloud`,
`heal_circle`, `holy_ground`, `shadow_trap`, `water`, `thorns`, `rift`.

**Generische Flags:** `tag:<tag>`, `dtype:<typ>`, `pull` (whirl), `dash_damage` (dash).
**Skript-Flags:** `ar_feuerball`: `meteor`, `homing`, `flame_vortex`, `leaves_fire`, `elemental` ·
`vn_zerschmetterer`: `leap`, `aftershock` · `vn_kriegsschrei`: `fear`.
`ModBundle.flags` landen in `CompiledBuild.flags` (`hasFlag`, `flagCount`; Anteil des Koop-Baums in
`coopFlags`). Jedes gelesene Flag steht im Register `KNOWN_FLAGS` / `KNOWN_ABILITY_FLAGS` (§15.1); die Flags der
geteilten Bäume und der Items sind umgesetzt (§15.2).

## 12. Tests

```bash
npx tsc --noEmit -p tsconfig.sim.json
npx vitest run tests/unit/sim tests/unit/data
```

`tests/unit/sim/helpers.ts`: `mkSim(loadouts)`, `mkLab(loadouts)` (Trainingshalle ohne Puppen, KI aus),
`loadout(classId, overrides)`, `target(w, x, y, defId)`, `place(sim, player, x, y)`, `stepSec`, `drain`,
`stateHash`. Tests registrieren eigene Test-Defs direkt in `DB` (Präfix `t_`/`tk_`). Eigene Inhalte bitte mit einem
Daten-Selbsttest (Referenzen, Skripte vorhanden) und mindestens einem Verhaltenstest je neuer Mechanik absichern.

## 13. Bekannte Lücken (Stand dieses Dokuments)

- Ausbalanciert und mit Bots durchgespielt ist nur der Flüsterwald auf „Wanderer" (`docs/BALANCE.md` §7). LP von Wächtern und Bossen der
  Gebiete 2–7, die höheren Schwierigkeiten und New Game Plus sind nicht nachgemessen.
- `BasicArenaScene` (`scenes/arena.ts`) ist nur noch der einfache Ein-Raum-Aufbau für Tests; Expeditionen laufen über `expedition/scene.ts`.

## 14. Verbindliche Semantik

Entscheidungen zu **allen** allgemeinen Annahmen der Klassen-, Baum- und Item-Dokumente (`docs/classes/*.md`,
`docs/PROGRESSION_GUIDE.md` §4.4). Diese Tabelle ist maßgeblich; wo ein Klassendokument abweicht, werden die
**Daten bzw. das Klassenskript** angepasst, nicht der Kern. Status: **war so** = Engine verhielt sich bereits so ·
**neu** = in diesem Durchgang umgesetzt · **abweichend** = die Engine-Regel widerspricht mindestens einem
Klassendokument (dort steht, was anzupassen ist). Tests: `tests/unit/sim/semantics.test.ts`,
`shared-flags.test.ts`, `item-mechanics.test.ts`.

### 14.1 Build und AbilityMods

| # | Thema | Verbindliche Regel | Status |
|---|---|---|---|
| B1 | Rangskalierung | `perRank`: Stat-Werte und `AbilityMod.value` × Rang, Flags zählen × Rang, Trigger laufen mit `scale = Rang` (skaliert nur Wirkungsgrößen, siehe §6). `atRank1` einmal ab Rang 1, `atMax` zusätzlich bei Maximalrang — beide unskaliert. Ränge über `maxRank` werden gekappt. | war so |
| B2 | AbilityMod-Formel | `(Basis + Σadd) × (1 + Σinc) × Π(1 + more)` für jeden Param **und** die Kernfelder `cooldown`, `cost`, `windup`, `recover`, `range`, `charges`. Fehlende Params starten bei 0. | war so |
| B3 | Ganzzahl-Params | Zählwerte werden nach der Formel **kaufmännisch gerundet** (x,5 → auf): `count`, `charges`, `chains`, `jumps`, `hits`, `cap`, `pierce`, `bounces`, `everyNth`, `nth`, `comboHits`, `stacks`, `maxStacks`, `maxTraps`, `maxMinions`, `maxDebuffs` und jeder Name mit Endung `Count`, `Stacks`, `_stacks`, `Hits`, `Ticks`, `Targets`, `Jumps`, `Charges` (`isIntegerParam`). | neu · **abweichend** von Nekromant G2 („abgerundet“): Mods so wählen, dass Zwischenwerte gewollt runden |
| B4 | `more −1` | ergibt 0 (Faktor `max(0, 1 + more)`). | war so |
| B5 | Untergrenzen | Engine: `cooldown`, `cost`, `windup`, `recover`, `range` ≥ 0, `charges` ≥ 1. Alles andere (`everyNth ≥ 2`, `cap ≥ 1`, `hpCostPct ≥ 0,02` …) sichert das lesende Skript ab; die generischen Skripte erzwingen `count ≥ 1` und ein Diener-Limit ≥ 1. | war so · **abweichend** von Nekromant G2 (`cooldown ≥ 0,5 s` gilt nicht engine-weit) |
| B6 | Negative Kosten | Negative Basiskosten sind **Erzeugung**: Mods über Gruppen-Selektoren (`slot:` / `tag:`) berühren sie nie; Mods auf die Fähigkeits-id wirken, das Ergebnis bleibt ≤ 0. Gutschrift im Effektmoment (nach dem Windup). Positive Kosten nehmen jeden Mod und fallen nie unter 0. | neu |
| B7 | `charges` | Fähigkeiten ohne `charges` haben 1; `add` erhöht; jede Aufladung lädt einzeln mit `cooldown` nach; `dashCharges` kommt beim Dash dazu. | war so |
| B8 | Trankladungen | Jede Klasse hat mindestens `DEFAULT_POTION_CHARGES` = 3 (Engine-Grundwert, `ClassDef.baseStats.potionCharges` kann nur erhöhen). | neu |
| B9 | Tooltip-Platzhalter | `{param%}` → Bruch als Prozent („25 %“). `{param}` roh mit Dezimalkomma — außer Namen auf `Pct` / `Chance`: ×100 mit „ %“; ein im Text folgendes %-Zeichen wird nicht verdoppelt. Eingebaut: `cooldown`, `cost` (Betrag), `range`, `charges`. Unbekannte Namen bleiben stehen. Talentknoten: `{v}` / `{v2}` aus `descValues` (UI). | neu |
| B10 | Stat-Operatoren | wie §2 (Bruch-Stats `add`, `maxHp`/`armor` `inc`, echte Multiplikatoren `more`). `thorns add x` = x × Waffenschaden an Nahkampfangreifer. | war so |
| B11 | Hub-Bundles, Loot | Hub-Stufen wirken kumulativ (alle erreichten Stufen). `DifficultyDef.lootQuality` ist ein Bonus (0 = neutral); gewürfelt wird mit `(1 + Bonus) × (1 + Σ Modifikator-Risiko)` (`lootQualityOf`), `minDifficulty` vergleicht gegen die 0-basierte `DifficultyDef.order`. | war so / neu (`lootRollOptions`) |

### 14.2 Trigger

| # | Thema | Verbindliche Regel | Status |
|---|---|---|---|
| T1 | `cond.abilityTag` | erfüllt, wenn das Tag in den **Treffer-Tags** steht (Fähigkeits-Tags ∪ `ProjectileDef.tags` ∪ `tags` der auslösenden damage-Op) **oder** in den aufgelösten Tags der Fähigkeit mit der `abilityId` des Ereignisses (so sehen Zonenticks die Tags ihrer Fähigkeit). `onSummon` / `onMinionDeath`: `SummonDef.tags`. | neu |
| T2 | `onKill` / `onEliteKill` | tragen `abilityId`, Tags und Schadenstyp des tödlichen Treffers (`cond.abilityId` / `abilityTag` / `dtype` funktionieren). Es zählt **jeder** dem Spieler gutgeschriebene Kill: eigene Treffer, Procs, Zonen, DoTs und Beschwörungen. | neu · **abweichend** von Nekromant G7 (Diener-Kills zählten dort nicht): Trigger per `cond` eingrenzen oder ins Skript verlegen |
| T3 | `resourceAbove` / `resourceBelow` | Anteile des aktuellen Maximums: above = `Ressource / Max ≥ x`, below = `< x`. Bei `onCast` / `onUltimate` zählt der Stand **vor** dem Bezahlen der Kosten. | neu (vorher absolut) |
| T4 | `onCast` | feuert im **Effektmoment** (Ende des Windups; abgebrochene Casts feuern nicht) für Fähigkeiten in Skill-Slots und das Ultimate (dieses zusätzlich `onUltimate`); nie für Grundangriff und Dash. | war so · **abweichend** von Paladin G13 („beim Drücken“) — die Ressourcenbedingung verhält sich trotzdem wie dort gewünscht (T3) |
| T5 | `onDamaged` / `onBlock` | schließen sich aus: `onDamaged` = direkter Treffer, der LP gekostet hat; `onBlock` = direkter Treffer, den Schilde vollständig geschluckt haben, oder ein `barrier`-Stapel. DoT-Ticks feuern keines von beiden. | neu |
| T6 | `onShieldBreak` | **Ein** Schild auf dem Besitzer durch einen Treffer aufgebraucht (nicht Ablauf), auch wenn weitere Schilde noch halten; höchstens 1× je Treffer. | geändert (vorher erst beim letzten Schild) |
| T7 | `onHeal` | je Heilungsinstanz, die der **Spieler-Akteur** selbst verursacht (Fähigkeiten, Projektil-`onHit`, Zonenticks) — auch wenn das Ziel schon volle LP hat (`lastHeal.overheal`). Zonenticks höchstens 1×/s je geheiltem Ziel. **Kein** `onHeal`: Heilungen aus Trigger-Effekten (`HF.Quiet`), Tränke, Lebensraub, `hpRegen`, Status `regen`, Heilungen von Beschwörungen. | neu · **abweichend** von Paladin G12 (Trigger-Heilungen) und Druidin Trigger 2 (Naturgeist) |
| T8 | Proc-Regel | Schaden aus Trigger-Effekten, Synergien, Projektil-`onHit`-Ops und Zonenticks ist `HF.Proc`: löst kein `onHit` / `onBasicHit` / `onSkillHit` / `onCrit` aus, erzeugt keine Ressource — zählt aber für `onKill`. Trigger-Verschachtelung endet bei Tiefe 3. | war so |
| T9 | Zonenticks als Treffer | Standard: Proc (T8). **Opt-in je Zone** durch das Klassenskript: `zoneTicksAsHits(z)` (`abilities/prims.ts`) — dann zählen Schadensticks als direkte Treffer der erzeugenden Fähigkeit (`onHit`/`onSkillHit`, Ressource, Ultimate-Ladung). Erster Tick ≤ 0,15 s nach dem Erscheinen. | neu · **abweichend** von Druidin 5.0.6 / Trigger 3 (dort Standard): Druidin-Skripte rufen das Opt-in auf |
| T10 | Diener | Treffer von Beschwörungen sind nie Treffer des Besitzers (kein `onHit`/`onCrit`, keine Ressource) — Ausnahme Bundle-Flag `minions_inherit_onhit` (`onHit` + `onCrit`). Von Dienern verursachte Debuffs feuern `onStatusApplied` des Besitzers. | war so / neu (Status) |
| T11 | `onStatusApplied` | Debuff auf einem Gegner durch den Spieler (direkt, Zonentick, Trigger-Effekt) oder dessen Diener; `cond.status` filtert. | neu (Diener) |
| T12 | `onMinionDeath` | feuert, wenn ein Diener **getötet oder geopfert/gesprengt** wird (`killActor`), `target` = der Diener. **Nicht** bei Ablauf oder stillem Ersetzen. `SummonDef.onDeath` läuft dagegen bei Tod **und** Ablauf (um den Diener zentriert, Werte des Besitzers). | war so · **abweichend** von Nekromant G5 (auch Ablauf): Ablauf-Effekte in `SummonDef.onDeath` legen oder im Skript `killActor` rufen |
| T13 | `onSummon` | einmal je beschwörender Wirkung (Fähigkeit oder `summon`-Op), nicht je Einheit (`notifySummoned`). | neu |
| T14 | `onDash` | beim Start des Dashs, `aoeSelf`/`at:'self'` an der Startposition. Teleport-Skills in Skill-Slots feuern `onCast`. | war so |
| T15 | `onSynergy` | einmal je beteiligtem, stehendem Spieler (Solo-Reaktionen: der eine); `target` = Gegner im Zentrum (falls vorhanden), `at:'target'` / `aoeTarget` = Ort der Synergie. | war so |
| T16 | `onSoulAct` | für den Auslöser nach Abzug der Kosten; bei Resonanz für beide. | war so |
| T17 | `onRevive` / `onAllyDowned` | `onRevive`: je einmal für Wiederbelebten und Helfer; Selbstrettungen (Letzter Funke, `coop_last_stand`) nur für den Geretteten. `onAllyDowned`: für den noch stehenden Partner, `target` = der Gestürzte (nicht, wenn danach beide am Boden sind). `zone at:'partner'` nimmt auch die Position eines kampfunfähigen Partners. | war so (+ Positionsregel neu) |
| T18 | `onRoomStart` / `onRoomClear` | `loadRoom` feuert `onRoomStart` für jeden stehenden Spieler; die Szene feuert `onRoomClear` (`fireTriggersAll`). | war so (Expedition: §15.3) |
| T19 | `onInterval` | nur im Kampf (letzter eigener Schaden < 4 s oder Gegner im Raum), auch während der Partner kampfunfähig ist. `everyNth`-Zähler und `icd` bleiben über Räume erhalten (Reset bei Expeditionsstart). | war so |
| T20 | Treffer-Ressource | `onBasicHit` feuert je getroffenem Gegner; `ResourceDef.onBasicHit` und der Stat `resourceOnHit` werden **einmal je Fähigkeit und Tick** gutgeschrieben (ein Schwung durch fünf Gegner zahlt einmal). | neu |
| T21 | Sonstige | `onLowHp` beim Unterschreiten der Schwelle (Standard 30 %); `partnerBeyond` gilt auch ohne stehenden Partner; `hp*`-Bedingungen sind Anteile; `onPickup` nur bei tatsächlich aufgenommenen Kugeln; `onPotion` beim Trinken. | war so |

### 14.3 Effekte

| # | Thema | Verbindliche Regel | Status |
|---|---|---|---|
| E1 | `cooldown` | `seconds` zieht von der Restzeit ab, danach verkürzt `pct` den Rest anteilig (1 = bereit). Ohne `ability`: die **drei Skill-Slots** (nicht Grundangriff, Dash, Ultimate). Bei Aufladungen wirkt es auf die gerade ladende. `ability` darf id, `tag:<tag>` oder `slot:<slot>` sein. | war so · **abweichend** von Nekromant G6 (auch Dash): zweite Op mit `ability: 'slot:dash'` |
| E2 | `resource` / `ultCharge` | `amount` = Punkte, `pct` = Anteil des Maximums, Ziel standardmäßig `self`; Ultimate kostet 100 Punkte. | war so |
| E3 | `heal` / `shield` | `pctMaxHp` bezieht sich auf den **Empfänger**; `coeff` × Angriffskraft des Wirkers; `healPower` (Wirker), `healTaken` (Empfänger), `shieldPower` (Wirker). Kampfunfähige werden nicht geheilt. | war so |
| E4 | `allies` | beide stehenden Spieler. `heal` und `status` erreichen zusätzlich die eigenen Beschwörungen des Wirkers im Umkreis von 12 m; `shield`, `buff`, `resource`, `ultCharge`, `cleanse` nur die Spieler. | neu (Diener-Anteil) |
| E5 | `buff` | gleiche id am Empfänger: Dauer auffrischen, +1 Stapel bis `maxStacks` (ohne `maxStacks` nur auffrischen); `stats` gelten je Stapel. | war so |
| E6 | `soulEnergy` | positive Beträge sind Gewinne: × (1 + höheres `soulGain` der beiden Spieler); negative sind Kosten. In beidseitig feuernden Triggern gelten Beträge „je Spieler“. | neu |
| E7 | `zone` (aus Triggern) | es gelten die Zahlen der `ZoneDef`; `duration` / `radius` überschreiben, `coeff` ersetzt den `coeff` der Schadens-Ops, `dtype` den Schadenstyp. Heilticks nutzen die Def-Werte. | war so |
| E8 | `summon` (aus Triggern) | Zusatz-Einheiten mit den Zahlen der `SummonDef` (`duration` überschreibt) in einem **eigenen Pool** je Besitzer und Def der Größe `SummonDef.cap` (ohne `minionCount`); sie verdrängen nie Diener aus Fähigkeiten und werden von diesen nie verdrängt. | neu · gewählt zwischen Schatten K9 / Druidin 8 („ignorieren die Obergrenze“) und Nekromant 5.4 („eigener Pool“) |
| E9 | `projectile` (aus Triggern) | Lebensdauer = `ProjectileDef.lifetime`. | war so |
| E10 | Ziele ohne Akteur | In `trap.trigger`, Synergien und Tod-Effekten ist `aoeTarget` / `at:'target'` um die Ereignisposition zentriert; in `enemyTick` / `allyTick` ist `target` die gerade getickte Einheit. | war so |

### 14.4 Fähigkeiten

| # | Thema | Verbindliche Regel | Status |
|---|---|---|---|
| A1 | Vorrang der Params | Platziert eine **Fähigkeit** eine Zone / einen Diener, überschreiben ihre (gemoddeten) Params die Def-Zahlen. Zone: `radius`, `duration`, `tickInterval`, `tickCoeff` \| `coeff` (Schadensticks), `healPct` / `healCoeff` (Heilticks; `applyZoneParams`). Diener: `count`, `duration`, `hpPct`, `damageCoeff`, `cap`. Die Def liefert Form, Tags, Visual, Effektliste und Basiszahlen. Eigene Skripte, die `zoneAt` / `spawnSummon` direkt nutzen, reichen die Params selbst durch. | neu |
| A2 | Id-Konvention | Generische Skripte (`projectile`, `zone`, `trap`, `summon`) suchen `<abilityId>_proj` / `<abilityId>_zone` / `<abilityId>_summon`, sonst die Def mit der id der Fähigkeit (`conventionId`). Andere Namen brauchen ein registriertes Skript mit `PrimOpts` (eine Zeile). | neu |
| A3 | Projektil-Reichweite | Projektile aus Fähigkeiten fliegen `range` Meter (inkl. `range`-Mods und Stat `range` bei Nicht-Nahkampf): Lebensdauer = `range / speed`; `returns` kehrt am Ende der Reichweite um, `homing` hat 50 % Reserve, `lobbed` landet am Zielpunkt. Fähigkeiten mit `range 0` behalten `ProjectileDef.lifetime`. | neu |
| A4 | Grundangriffs-Animationen | `AbilityDef.anim: 'attack1'` ⇒ Kombo-Schritt 0/1/2+ spielt `attack1`/`attack2`/`attack3`; jede andere `anim` gilt für alle Schritte. Abweichende Schritt-Animationen (schwerer Abschluss, Schildstoß) setzt das Skript in `begin` mit `castAnim(c, anim)`. | war so (+ Helfer) |
| A5 | Stats | `areaSize` → Radien (`c.area`), `duration` → Zonen-/Diener-/Buff-Dauer, `range` → Reichweite (nicht Nahkampf), `statusDuration`, `castSpeed` (Skills), `attackSpeed` (Grundangriff: Windup + Recover), `cdr` (Skills + Ultimate), `dashCdr`. | war so |
| A6 | Tarnung | `stealth`: Gegner verlieren das Ziel; der **erste direkte Treffer** ist kritisch und beendet die Tarnung (nicht schon der Start der Fähigkeit). | war so · leicht **abweichend** von Schatten K11 |
| A7 | Kosten / Kombo | Kosten, Aufladung und Abklingzeit werden im Effektmoment fällig; `comboHits` / `comboWindow` steuern die Grundangriffskette. | war so |

### 14.5 Koop und Belohnungen

| # | Thema | Verbindliche Regel | Status |
|---|---|---|---|
| K1 | `soulGain` | Es gilt der **höhere** Wert der beiden Spieler (kein Addieren) — für alle Gewinne über `World.gainSoulEnergy` (Kills, Synergien, Nähe, Kugeln, `soulEnergy`-Ops, Skripte). Kosten und Erstattungen (`addSoulEnergy`) skalieren nicht. | war so / neu (Ops, Kugeln) |
| K2 | Seelenenergie-Maximum | `World.soulEnergyMax` = 100 + 25 je `soul_energy_max_+25` (team_max), gespiegelt in `RunState.soulEnergyMax`. | neu |
| K3 | Flag-Zählung | `player` = Build des betroffenen Spielers · `team_max` = höherer Zähler · `team_sum` = Summe beider Builds, wobei der Anteil aus dem Koop-Baum (liegt in beiden Builds) nur einmal zählt (`coop/teamflags.ts`). `revive_token_+1` ist **team_sum** (Charakterbaum-Dokument und `PROGRESSION_FLAGS` wurden von team_max darauf angeglichen). | neu |
| K4 | Tödlicher Schaden | Schilde → `cheat_death_per_room` → `coop_life_pledge` → kampfunfähig (danach `coop_last_stand`). Erlittener Schaden: eigene Minderung → `coop_damage_share_20` → Schilde → LP. | neu |
| K5 | `xpGain` / `goldFind` / `magicFind` | XP: jeder Spieler erhält `Basis × (1 + eigenes xpGain)` als eigenen Grant (`grantXp`). Gold vom Boden: `goldFind` des Aufsammlers, geht an beide; Gold aus Truhen/Ereignissen/Abrechnung: je Empfänger (`grantGold`). Loot: `magicFind` des Spielers, für den gewürfelt wird, zum Zeitpunkt des Wurfs (Buffs zählen; `lootRollOptions`). | neu (Helfer; Aufrufe der Expedition: §15.3) |
| K6 | Seelenakte | `SoulActDef.unlockNode` entscheidet über die Verfügbarkeit (`campaign.coopTalents[node] ≥ 1`); ein gesperrter ausgerüsteter Akt fällt auf den ersten freien Akt zurück (`applyBuild`, Build-Warnung). Resonanzfenster 2 s + 1 s je `resonance_window_+1`. | neu |

## 15. Geteilte Flags, Skripte und offene Aufrufstellen

### 15.1 Register bekannter Flags

`src/sim/combat/flags.ts`: `KNOWN_FLAGS` (Bundle-Flags mit Leser-Präfix `[sim]`, `[meta]`, `[sim+ui]` … und
einer Zeile Beschreibung; Schlüssel mit `:` am Ende sind Präfixe) und `KNOWN_ABILITY_FLAGS`
(`<Skript-id>:<Flag>`, `*:<Flag>` für generische Primitive). Erweitern:

```ts
registerKnownFlags({ dr_alpha: '[sim] Bestien treffen im Umkreis (scripts/druidin)' });
registerAbilityFlags('dr_dornenwuchs', { wall: 'Dornenwall statt Feld' });   // neben registerAbilityScript
```

`tests/unit/sim/talent-effects.test.ts` prüft **jeden** Talentknoten aller registrierten Bäume: Rang 1 und
Maximalrang müssen gegenüber dem Build ohne den Knoten etwas Beobachtbares ändern (Stats, Flags, Trigger,
gewährte Fähigkeiten, aufgelöste Fähigkeitswerte), jeder zusätzliche Rang muss etwas ändern, jedes Flag braucht
einen Registereintrag, jeder Ability-Selektor muss eine Fähigkeit mit Skript erreichen, jedes Effekt-Skript und
jede referenzierte Def muss existieren. Schlägt der Test für eine Klasse fehl: Leser bauen und registrieren —
den Test nicht abschwächen.

### 15.2 Umgesetzte Flags und Skripte (Charakter-, Permanent-, Koop-Baum, Items)

| Flag / Skript | Scope | Umsetzung |
|---|---|---|
| `bleedout_time_+5`, `revive_hp_+10`, `downed_crawl_speed_+50`, `coop_last_stand` | player | `coop/revive.ts`, `players/control.ts`, `abilities/cast.ts` (Grundangriff am Boden, `PlayerHud.lastStand`) |
| `cheat_death_per_room`, `coop_life_pledge`, `coop_damage_share_20`, `coop_shared_heal_30`, `coop_double_retaliation` (HUD-Buff `coop_vergeltung`), `coop_sync_kill`, `potion_refill_on_elite` | player / team | `coop/pact.ts`, eingehängt in `combat/damage.ts` |
| `coop_tether`, `coop_tether_range_+6`, `coop_tether_root` | team_max | `coop/tether.ts`: alle 0,5 s `vfx`-Event `fx_soul_tether` (`x`,`y` → `x2`,`y2`, `dur`), Schaden nur im Kampf |
| `soul_energy_max_+25`, `resonance_window_+1`, `resonance_solo_full_energy`, `soul_overflow_to_ult`, `reveal_room_secrets` | team / player | `coop/teamflags.ts` (`syncTeamState`), `coop/soul.ts`, `core/world.ts`; `RunState.soulEnergyMax`, `RunState.revealSecrets` |
| `soulact_seelenstoss_pull`, `soulact_seelenbarriere_cleanse`, `soulact_synchronschlag_mark`, `soulact_seelenuebertragung_lifebond` | Auslöser | `scripts/soulacts.ts` |
| `soulact_unlock_*` | – | Marker; maßgeblich ist `SoulActDef.unlockNode` (in `content/coop/soulacts.ts` gesetzt) |
| `revive_token_+1`, `start_shards_+25`, `start_boon_+1`, `shrine_reroll_+1`, `map_reveal_layers_+1` | team / player | `coop/runflags.ts` `ensureRunInit` (einmal je Expedition, `GameSim.startExpedition` ruft es nach `scene.enter()`) |
| `boon_options_+1`, `merchant_discount_+5`, `merchant_offers_+1`, `rest_heal_+15`, `soul_echo_duration_+10` | player / team | Helfer in `coop/runflags.ts` (Aufrufstellen §15.3) |
| `consume_buff_on_attack:<buffId>` | player | `combat/damage.ts` markiert die Buffs beim nächsten direkten, schädigenden Treffer; `players/control.ts` entfernt sie beim nächsten Spielerschritt (Mehrfachtreffer desselben Ticks profitieren alle) |
| `minions_inherit_onhit`, `minions_root_on_hit` | player | `combat/damage.ts` (direkte Treffer der eigenen Beschwörungen; 20 % Verwurzelung) |
| AbilityMod-Flag `meteor` auf `tag:fire` | – | Selektor `tag:` trägt Flags bereits; `ar_feuerball` liest es (weitere Feuer-Fähigkeiten brauchen eine eigene Meteor-Variante im Skript) |
| Skripte `char_momentum`, `coop_reunion`, `coop_combined_ultimate`, `item_spawn_soul_fragment`, `item_pull` | – | `scripts/progression.ts` (Fragmente = besitzergebundene Seelenkugel mit 1 Energie, `onPickup` feuert) |

Nur von Meta/UI gelesen (für den Lead, im Register als `[meta]` geführt): `inventory_capacity_+20`,
`elixir_slot_+1`, `shard_conversion_+10`, `cosmetic_*` (alle bereits in `src/meta/flags.ts`). UI-Anteile der
`sim+ui`-Flags: vierte Segen-Karte (`boonChoice[i].options.length`), Neuwurf-Knopf (`boonChoice[i].rerolls > 0`
→ Kommando `{ c: 'boonReroll' }`), Kartensicht (`expedition.revealLayers`), Minikarten-Marker
(`RunState.revealSecrets`), Hinweis im Kampfunfähig-Overlay (`PlayerHud.lastStand`), Händlerpreis je Spieler
(`merchantPrice`; die UI kennt den Rabatt über `accountFlagCount(profile, 'merchant_discount_+5')` der
Meta-Schicht), Renderer: Verbindungslinie für `fx_soul_tether`.

### 15.3 Für die Expeditions-Laufzeit

Der Kern stellt die Regeln bereit; diese Aufrufe gehören in `src/sim/expedition` / die Expeditions-Szene
(alle Funktionen aus `src/sim/index.ts`):

1. **Run-Start:** `ensureRunInit(w)` direkt nach dem Anlegen von `w.run.expedition`, dem Setzen der
   Basis-Seelenfunken (`w.reviveTokens`) und dem letzten `resetPlayersForRun(w, true)` (das die Segen leert),
   aber **vor** dem ersten `loadRoom` — sonst greifen Start-Segen und ihre `onRoomStart`-Trigger erst ab Raum 2.
   Der Kern ruft es als Rückfall nach `scene.enter()`; der Aufruf ist idempotent je Expedition.
2. **Raumabschluss:** `fireTriggersAll(w, TE.onRoomClear)` zusammen mit dem `roomClear`-Event; `loadRoom` feuert
   `onRoomStart` und setzt die Einmal-pro-Raum-Effekte zurück.
3. **Run-Ende:** dauerhafte Scherben aus `convertibleShards(w)` (Startkapital zählt nicht), nicht aus
   `expedition.shards`. XP über `grantXp(w, basis, 'run_end')` (ein Grant je Spieler mit dessen `xpGain`) statt
   eines gemeinsamen Grants mit `player: -1`.
4. **Loot:** `loot.rollItem(rng, { ...lootRollOptions(w, spieler, ilvl, gewichte), kind?, minRarity?, … })`.
   Gold aus Truhen / Ereignissen: `grantGold(w, basis, quelle)`.
5. **Händler:** Angebotszahl `merchantOfferCount(w, basis)`; in `shopBuy` den Preis des Käufers mit
   `merchantPrice(w, spieler, offer.price)` berechnen und abbuchen.
6. **Schrein / Segen:** `openBoonChoice(w, spieler, 'shrine' | 'event' | 'reward')` öffnet die Wahl (3 +
   `boon_options_+1` Optionen, Neuwürfe nur am Schrein). Segen mit `needsPartner` gibt es allein nicht; `RegionDef.shrineBoons`
   gewichtet die eigenen Segen eines Gebiets an seinen Schreinen. `boonReroll` und `boonPick` behandelt der Kern
   (`rerollBoonChoice`, `pickBoon`), solange die Szene die Kommandos nicht selbst konsumiert; die Szene räumt
   `run.boonChoice[i]` ab, sobald `picked ≥ 0`.
7. **Rast / Brunnen:** `restHeal(w, p, basisAnteil)`.
8. **Karte:** `expedition.revealLayers` ist gesetzt (`mapRevealLayers(w)`); die UI blendet Raumtypen jenseits
   von `Ebene des aktuellen Knotens + revealLayers` aus.
9. **Seelenecho (Solo-Platten):** Dauer `soulEchoDuration(w)`.
10. **Geheimnisse:** bei `w.run.revealSecrets` Truhen, Geheimwände (`hidden` bleibt gesetzt) und Kugeln im
    Snapshot belassen — die UI markiert sie.
11. **Siegelwächter / Elite:** nichts zu tun — `potion_refill_on_elite` hängt an `killActor`
    (`elite` / `miniboss` / `boss`).
12. Eigene Abfragen: `teamFlagMax`, `teamFlagSum`, `teamHasFlag`, `accountFlagCount(w, spieler, flag)`.

### 15.4 Vertragsergänzungen (additiv)

`PlayerCommand { c: 'boonReroll' }` · `RunState.boonChoice[i].rerolls?` · `RunState.revealSecrets?` ·
`RunState.expedition.revealLayers?` / `.startShards?` · `PlayerHud.lastStand?` · `RunState.players[i].soulAct`
wird jetzt vom Kern gefüllt. Sim-intern: `HF.Quiet`, `HF.TickHit`, `lastHeal`.

## 16. Kampfgefühl (Zielwerte und Messungen: `docs/GAME_FEEL.md`)

Der Kern liefert Wucht, Rückstoß, Zusammenzucken, Taumeln und alle Darstellungs-Ereignisse **automatisch** für jeden direkten Treffer, der
über `dealDamage` läuft (`hit*`, `shoot`, `scheduleBlast` …). Klassen- und Inhaltsskripte müssen nichts aufrufen und sollten weder eigene
`hitstop`-Ereignisse senden noch Ziele von Hand zurückschieben.

**Params, die Fähigkeiten setzen dürfen** (alle optional):

| Param | Wirkung | Standard |
|---|---|---|
| `weight` | Wuchtklasse 1 leicht / 2 mittel / 3 schwer | Grundangriff nach `windup` (≤ 0,14 / ≤ 0,20 / darüber; Fernkampf höchstens mittel), Ultimate schwer, Dash mittel, Kanäle leicht, sonst `coeff` ≥ 2 oder `anim: 'attack_heavy'` schwer, ≥ 1 mittel |
| `finisherWeight` | Klasse des letzten Kombo-Schritts | eine Klasse schwerer, wenn `coeff3` / `finisherCoeff` ≥ 1,3 × `coeff` |
| `knockback` | Kraft; Meter = Wert / 9. Hebt den Standard an, senkt ihn nie; `0` schaltet ihn ab | 0,3 / 0,6 / 1,0 m nach Wucht; keiner bei Kanälen und `pull` |
| `magnet` | Meter, die der Spieler im Vorlauf zum Ziel gleitet; `0` = aus | 1,5 bei Nahkampf + `targeting: 'enemy'`, wenn Grundangriff oder `lunge` > 0 |
| `lunge` | Schritt nach vorn ohne Ziel; mit Ziel schließt `lunge(c)` nur noch den Rest (Gleiten + `lunge` ≤ `magnet`) | 0 |

Gegner: `EnemyDef.ai.params.staggerMax` (Größe der Taumel-Leiste in Angriffskoeffizienten, 0 = keine), `EnemyAttackDef.params.unstoppable`
(Angriff wird weder durch Zusammenzucken noch durch Taumeln abgebrochen — das Taumeln wartet, bis er vorbei ist).

**Für eigene Skripte:** `dealDamage` direkt aufgerufen leitet Wucht aus `abilityId` und die Richtung aus Quelle → Ziel ab; genauer geht es mit
`hitOpt.weight` / `hitOpt.dirX` / `hitOpt.dirY` unmittelbar davor. Procs, DoTs, Zonenticks und Diener wirken bewusst ohne Wucht. Ein
Projektil oder `Delayed`, das `shoot` / `scheduleBlast` nicht benutzt, setzt `weight` selbst. `shake` in einem Skript ersetzt den
automatischen Ruck dieses Ticks. Wer einen Actor schiebt, nimmt `pushDir` / `knockback` (`core/collision.ts`); beide lassen Elite, Wächter und
Bosse stehen, solange deren Leiste nicht gebrochen ist.

**Cast-FSM, Ergänzungen zu §4:** Skills und Ultimates beenden den Nachlauf eines Grundangriffs sofort (der Treffer ist dann schon gefallen);
gepufferte Eingaben überleben den Vorlauf eines Grundangriffs; ein Dash beendet auch Bewegungen anderer Fähigkeiten (`PlayerState.dashSlot`) —
geplante Einschläge (`slamBlast`) fallen trotzdem und zwar dort, wo der Spieler dann steht. `castMoveFactor` ist im Nachlauf ≥ 0,6.

**Zustand:** `Actor.flinchT / stagger / staggerT`, `stepReaction` läuft in `stepEnemy` vor der KI; solange es `true` liefert, denkt der Gegner
nicht. `World.feel` sammelt je Tick, `flushFeel` (letzter Schritt von `GameSimImpl.step`) macht daraus Ereignisse.

## 17. Regeln aus der Härtungsprüfung

**Uhr:** `beginScene` setzt `w.time` auf 0, die Spieler-Actors bleiben bestehen. Jeder Zeitstempel an Actor, PlayerState oder in Klassen-Zuständen muss
deshalb in `resetPlayerForRun` zurückgesetzt werden, sonst liegt er in der Zukunft und sperrt, was er steuert. Jede Szene ruft
`resetPlayersForRun` auf, auch der Benchmark.

**Beute:** Nur Kugeln (Leben, Seelen) verfallen. `collectRemaining(w)` (`interact.ts`) sammelt alles Übrige beim Raumwechsel und vor der Abrechnung ein.

**Partner weg:** Verlässt der Partner das Spiel oder verliert die Verbindung, gelten am Boden, im Rätsel und bei der Seelenfessel die Solo-Regeln
(`coop/revive.ts` `downedAlone`, `expedition/puzzle.ts` `activePlayers`, `bosses/mechanics.ts`). Neue Mechaniken für zwei Spieler brauchen denselben Rückfall.

**Karte:** `StoryExpeditionDef.layers` = Ebenen zwischen Start und Finale. Abschluss: Outro → Outro-Variante → Epilog-Zwischensequenz (nur beim ersten Mal).

**Räume:** `sealedPockets(layout)` (`world/validate.ts`) findet Bodenflächen, die nur durch Zierwerk abgeschnitten sind; die Reparatur des `RoomBuilder`
öffnet sie. `tests/unit/sim/world/pockets.test.ts` prüft alle Gebiete.

**KI:** Ohne Sichtlinie wird nicht umkreist, sondern zum Ziel gelaufen (`steerOrbit`). Unterstützer ohne Kämpfer in der Nähe greifen selbst an; andere
Unterstützer zählen nicht als Kämpfer. `getBossPhaseScript(id)` liefert das registrierte Phasenskript (für die Datenprüfung).

**Tests:** `tests/unit/data/validation.test.ts` (alle Register, tote Verweise), `tests/integration/sim-campaign.test.ts` (Kampagne mit ehrlicher
Ausrüstung), `tests/integration/sim-soak.test.ts` (20 Minuten Zufallseingaben über alle Szenen).
