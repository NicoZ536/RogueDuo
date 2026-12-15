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
  coop/    synergy.ts · soul.ts (Seelenenergie, Seelenakte) · revive.ts
  world/   grid.ts (Layout-Baukasten) · hazards.ts · tiles.ts
  scenes/  scene.ts (Scene, registerScene, registerArena) · common.ts · hub.ts · training.ts · benchmark.ts · arena.ts
  scripts/ index.ts · vernichter.ts · arkanistin.ts · soulacts.ts     ← Inhalts-Skripte (hier dürfen ids stehen)
```

**Schritt-Reihenfolge** (`GameSimImpl.step`, 60 Hz): Spatial-Hash neu → Nav → `scene.step` → Spieler → Gegner/
Summons (Status-Ticks, Buffs, Schilde, KI) → Boss-Phasen → Projektile → Zonen → verzögerte Effekte → Gefahren →
Kachel-Effekte → Pickups → Zonen-Synergien → Seelenenergie → Modifikator-Skripte → Aufräumen.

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

Für die UI: `computeStatSheet(loadout, campaign)` und `abilityTooltip(abilityId, loadout, campaign)`.
Im laufenden Spiel: `recompilePlayer(w, p)`, `addBoon(w, p, id)` (`players/player.ts`).

## 4. Fähigkeit hinzufügen

1. **Daten** (`src/data/content/classes/...`): `AbilityDef` mit `params` (alle Zahlen, die Talente ändern können),
   `tags`, `targeting`, `windup`/`recover`/`moveFactor`, `anim`, `vfx`.
2. **Skript** wählen:
   - *reine Daten*: `script: '<generischer Name>'` (Tabelle unten). Projektil-/Zonen-/Summon-Fähigkeiten suchen
     die `ProjectileDef`/`ZoneDef`/`SummonDef` mit **derselben id wie die Fähigkeit**.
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
Folgeeffekte) · `applySelfStatuses(c)`. Alle tragen automatisch Tags, Schadenstyp, Krit-Params, Rückstoß und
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
| `zone` / `trap` | Zone am Zielpunkt bzw. auf sich (`targeting: 'self'`) | `radius`, `duration`, `tickCoeff` (bzw. `coeff`) |
| `summon` | Diener beschwören | `count`, `duration` |
| `self_buff` | Selbstverstärkung | `self_*`, `ally_*`, `shieldPct`, `shieldDur`, `healPct` |
| `ally_heal` | Heilung/Schild auf Verbündeten | `healCoeff`, `healPct`, `shieldPct`, `shieldDur`, `alsoSelf`, `radius`, `ally_*` |
| `chain` | Kettentreffer | `coeff`, `chains`, `chainRange`, `falloff` |
| `pull` | Heranziehen + Treffer | `radius`, `pull`, `coeff` |

Für jeden Treffer gelten zusätzlich: `critBonus`, `critDmgBonus`, `armorPen`, `knockback`.

**Cast-FSM** (`abilities/cast.ts`): Windup → Effekt → (Kanal) → Recover. Kosten, Aufladung und Abklingzeit werden
im **Effektmoment** fällig (unterbrochener Windup kostet nichts). Eingabepuffer 0,25 s. Betäubung/Einfrieren/Furcht
unterbrechen, Stille sperrt Skills + Ultimate, Verwurzelung sperrt Fähigkeiten mit Tag `movement`. Dash bricht
eigene Casts ab. `attackSpeed` beschleunigt Grundangriffe, `castSpeed` alles andere; `cdr` gilt für Skills und
Ultimates, `dashCdr` für den Dash. Ultimates brauchen `ultCost` (Standard 100) Ladung.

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
ausgewichen (`dodge`), von `barrier` geblockt oder bei Blendung verfehlt werden. Danach: Lebensraub, Dornen,
Ressource/Ultimate-Ladung, Trigger, Status-Interaktionen, Synergien, Tod. Hit-Flags `HF` (`combat/flags.ts`):
`Melee Ranged Spell Aoe Basic Skill Ultimate` (aus Tags/Slot), `Dot`, `NoCrit`, `ForceCrit`, `Proc` (keine
onHit-Trigger), `NoLifesteal`, `NoReact` (keine Interaktionen/Synergien), `Unavoidable`, `True`, `Thorns`, `Zone`.
Zusatzwerte für den nächsten Treffer: `hitOpt.critBonus/critDmgBonus/armorPen`; Ergebnis in `lastHit`.

**Status** (`combat/status.ts`, Daten `content/core/statuses.ts`): `applyStatus(w, tgt, idx, stacks, duration, src)`
bzw. `applyStatusId`. Engine-Regeln: Stacking `refresh|stack|independent`; DoT-Tick =
`tickCoeff × Angriffskraft des Verursachers + tickPctMaxHp × maxHp` je Stapel (Bosse 1/10 des %-Anteils);
`kind: 'buff'` mit Tick heilt (Regeneration); `stats` je Stapel; `hardCc` wird von `unstoppable` geblockt (und beim
Erhalt entfernt); `kind: 'cc'` wird um `ccResist` verkürzt; `immunityAfter` nach Ablauf/Reinigung;
`statusDuration`/`duration` des Verursachers verlängern. Fest verdrahtet: `barrier` (Stapel blocken Treffer),
`stealth` (Gegner verlieren das Ziel; erster direkter Treffer kritisch, beendet die Tarnung).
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
- `{ op: 'script', id, args }` → `registerEffectScript(id, (c, args) => …)`; `c` ist der `EffectCtx`
  (`w`, `src`, `tgt`, `x`, `y`, `scale`, `wd`). `effectOrigin` (vor `runEffects` setzen) verlegt `aoeSelf` an einen
  anderen Punkt (Summon-Tod: Werte des Besitzers, Ort des Summons).
- Verschachtelung ist auf Tiefe 6 begrenzt.

**Trigger** (`combat/triggers.ts`): alle `TriggerEvent`s und `TriggerCond`-Felder, `chance`, `icd`, `everyNth`,
`onInterval` (nur im Kampf). `onHit`-artige Ereignisse feuern nur für direkte Treffer des Spielers selbst (nicht
DoTs, Procs, Summons). `onLowHp` feuert beim Unterschreiten der Schwelle (Standard 30 %). `onDash` feuert an der
Startposition. Szenen feuern `onRoomStart`/`onRoomClear` (`loadRoom`, `fireTriggersAll`).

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
  (1 + `minionDamage`) × `damageCoeff`; Obergrenze `cap + minionCount` (ältester wird ersetzt); `onDeath` feuert
  bei Tod und Ablauf (um den Summon zentriert).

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
**Zerstörbare Props:** `PropDef.destructible` (LP, `onDestroy` wirkt neutral auf alle; `coeff` = Vielfache eines
Standard-Gegnertreffers der Raumstufe).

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
Def nicht registriert ist), Felder `usable`, `on`, `highlight`, `hidden`, `state`, `blocked`, `prompt`;
`dropPickup(w, PickupKind, amount, x, y, ownerPlayer?, item?, ref?)`. Grants: `w.emit({ t: 'grant', gid:
w.nextGrantId(), … })`.

## 10. Koop

- **Synergien** (`coop/synergy.ts`, Daten `content/coop/synergies.ts`): `status_hit` (Status von A, Treffer von B
  mit `dtype`/`tag`), `zone_ability` (Fähigkeit/Projektil trifft Zone mit Tag; Tags = Fähigkeit ∪ Projektil-Def ∪
  Tags der auslösenden damage-Op), `status_status`, `zone_zone` (4 Hz), `ability_ability` (Zeitfenster, ≤ 12 m).
  `requiresTwoPlayers: false` zündet auch solo mit `soloPower`. Globale `icd` je Synergie, `consume`,
  `soulEnergy`, Events `synergy` + `progress`, `onSynergy`-Trigger für Beteiligte.
- **Seelenenergie / Seelenakte** (`coop/soul.ts`): Kills (2 / Elite 8 / Siegelwächter 15 / Boss 30, solo ×1,5),
  Synergien, Nähe (0,5/s unter 8 m im Kampf), `soulEnergy`-Ops; alles × (1 + höchstes `soulGain`).
  `registerSoulActScript(script, (c) => …)` mit `c.resonance`, `c.partner`, `c.p()`. Resonanz = Partner hat in den
  letzten 2 s ausgelöst; der zweite Akt kostet die Hälfte.
- **Kampfunfähig / Wiederbelebung** (`coop/revive.ts`): 30 s Ausbluten, Kriechen (25 %), 3 s Kanal in 2 m mit
  gehaltenem `Btn.Interact` (verwurzelt, Schaden setzt zurück), 1 Seelenfunke, 40 % LP + 2 s unverwundbar; alle am
  Boden → `scene.onAllDown`; solo einmal „Letzter Funke". `reviveBy(w, helfer, ziel, hpPct)` für Skripte.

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
`ModBundle.flags` landen in `CompiledBuild.flags` (`hasFlag`, `flagCount`); die Sim selbst liest derzeit keines.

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

- KI: nur `chaser`/`kiter`, Muster `melee_arc`/`shot`; Archetyp `boss` und Elite-Affix-Inhalte fehlen.
- Expedition: `BasicArenaScene` (ein Raum, drei Wellen) statt Karte/Raumtypen; Abstimmungen, Dialoge, Cutscenes,
  Händler, Segen-Wahl sind Sache der Expeditions-Szene. Der `LootService` wird noch nicht aufgerufen.
- Flags der Charakter-/Permanent-/Koop-Bäume (`docs/classes/*.md` § 4) haben noch keine Leser in der Sim.
- `xpGain`/`magicFind` werden von der Sim nicht ausgewertet.
- Die Fähigkeiten der Klassen Schatten, Druidin, Paladin, Nekromant sind noch nicht verdrahtet.
