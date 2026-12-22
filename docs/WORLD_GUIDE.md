# World Guide – Räume, Arenen, Hub, Expedition

Leitfaden für alles unter `src/sim/world`, `src/sim/expedition`, `src/sim/scenes` und `src/data/content/world`.
Grundlagen der Simulation: `docs/SIM_GUIDE.md`. Zielwerte fürs Gefühl: `docs/GAME_FEEL.md`.

**Leitsatz (Auftraggeber, 21.12.2026):** Ein Raum darf nie als leeres Rechteck lesbar sein. Jeder Kampfraum hat einen
unregelmäßigen Umriss, mehrere verbundene Teilbereiche, ein Wahrzeichen, Deckung, eine Engstelle *und* einen Weg darum
herum, dichte Ränder bei lesbarer Mitte und etwas abseits des Hauptwegs.

## 1. Ablauf der Raumerzeugung

`generateRoom(req)` (`world/roomgen.ts`) → Generator (`RegionDef.roomGen`) oder Arena (`BossDef.arena`) → `RoomLayout`.
Zusatzdaten für die Szene stehen in `roomMeta(layout)` (Ausgänge, Gegner-Startpunkte, Interaktionsobjekte, Tore,
Geheimwände, Anker). Alles ist pro `req.seed` deterministisch, Zufall kommt nur aus `Rng` / `Noise`.

```
Größe (ROOM_SIZES) → Plan (blueprints.ts) → Kacheln (compose.ts) → versiegelte Kammern (RoomBuilder.pocket)
→ Startplatz und Türen → Inszenierung des Raumtyps (staging.ts) → Funde in Nischen
→ Wahrzeichen, Szenen, Deckung → Gegner-Startpunkte → Bewuchs, Kulisse, Lampen, Gefahren (dressing.ts)
→ Prüfung + Reparatur (RoomBuilder.finish, validate.ts)
```

| Datei | Inhalt |
|---|---|
| `compose.ts` | `RoomPlan`: Bereiche (`entry heart glade nook exit`), Verbindungen, Massen, Bänder (Schlucht/Fluss), Mauerzüge; `carvePlan` |
| `blueprints.ts` | die Kompositionen: `ring twin ravine fork crescent courtyard halls trail isles`, ruhig: `grove cloister duo` |
| `dressing.ts` | `Cluster` (komponierte Prop-Gruppen), Kulisse, Randbewuchs, Pfad, Deckung, Lampen, Gefahrenregeln |
| `regiongen.ts` | `ThemeLook` (Daten eines Themas) und die gemeinsame Pipeline `buildRoom` / `makeRegionGen` |
| `gen_fluesterwald.ts` | die fünf Themen des Flüsterwalds |
| `region_looks.ts` / `gen_generic.ts` | Themen der übrigen sechs Gebiete, Ableitung für unbekannte Gebiete |
| `arenas.ts` | Boss- und Wächterarenen |
| `hub_layout.ts` | Die Letzte Zuflucht |
| `toolkit.ts`, `grid.ts` | ältere Bausteine (Zellautomat, Hallen, Inseln, Säulen, Streuung, Flutfüllung), weiter nutzbar |

**Gültigkeit (für jeden Seed, `validateRoom`):** 24×16 bis 52×40 m; Startplätze, Türen, Interaktionsobjekte und
Gegner-Startpunkte sind für einen Kreis von 0,45 m verbunden (`early: false` = erst nach Tor, Geheimwand oder
Zerschlagen); kein festes Prop vor einer Tür; Gegner ≥ 6 m vom Start; keine Gefahr auf dem Start. Findet die
Reparatur einen versperrten Punkt, entfernt sie genau die Props auf dem billigsten Weg dorthin und schreibt
`repair: …` in `meta.warnings`; `unreachable: …` darf nie vorkommen (Test).

**Kamera:** Sie steht im Süden. Hohe Props gehören an den Nord-, Ost- und Westrand; `backdrop` setzt südlich von
begehbarem Boden nur niedrige. Breite Props (Mauer, Bogen, Banner) bekommen `rot: FRONT` (π/2), dann zeigen sie zur
Kamera und laufen West–Ost.

## 2. Neues Gebiet / neues Thema

Ein Thema ist ein `ThemeLook` — reine Daten:

```ts
const HAIN: ThemeLook = {
  id: 'xy_hain',                       // Eintrag aus RegionDef.themes
  style: { light, accent, pillar: 'xy_saeule', statue, lantern, clutter: ['urn'], decor: ['xy_gras'] },
  shapes: [['ring', 3], ['ravine', 2]], // gewichtete Kompositionen der Kampfräume
  sea: Tile.Pit,                        // Seen, Schluchten, Abgrund (Lava, Water, Pit)
  square: false, rough: 1.7,            // gebaut oder gewachsen; Randunruhe in Metern
  patches: 0.25, pools: { tile: Tile.Water, count: [2, 4], size: [2, 3] },
  backdrop: { tall: [...], low: [...] }, fringe: { soft: [...], solid: [...], density: 1 },
  cover: [ROCKS, WALL_CORNER], landmarks: [STATUE], vignettes: [CAMP, GRAVES],
  lamp: 'xy_laterne', lampColor: 0xffc27a, glow: 'xy_pilz', glowColor: 0x7af0c0,
  breakables: ['urn', 'crate'], explosive: { def: 'xy_fass', max: 3 },
  hazards: [{ def: 'hz_xy', count: [1, 2], radius: [1.5, 2], where: 'choke' }],
  extra: (b, calm) => { /* eigene Handgriffe */ },
};
```

- Ohne eigenen Generator reicht ein Eintrag in `REGION_LOOKS` (`region_looks.ts`); `gen_generic` nimmt ihn automatisch.
- Eigener Generator: `registerRoomGen('gen_xy', makeRegionGen(LOOKS, pick))` in `world/gen_xy.ts`, Import in
  `world/index.ts`. `pick(req)` wählt das Thema nach Raumtyp oder `req.staging`.
- `Cluster` = Teile mit Versatz in Metern (x Ost, y Süd), `r` = reservierter Radius, `spin` = frei drehbar (sonst nur
  gespiegelt), `floor`, `light`, `w` = Gewicht. `circle(def, n, radius)` legt Kreise. Feste Teile, die nicht passen,
  entfallen einzeln.
- Neue Komposition: Funktion in `blueprints.ts` + Eintrag in `FIGHT_BLUEPRINTS`. Pflicht: mindestens ein `heart`, zwei
  Wege darum herum, ein `nook`, `ends(…)` für Start und Türen.
- `where`: `choke` = auf Verbindungen ≤ 4,5 m, `pool` = in den `pools`, sonst freie Fläche. Abstand zu Start, Türen und
  Stationen: `margin` (Standard 2,5 m) zusätzlich zum Radius.
- `crumble` macht Kanten an Löchern brüchig (`Tile.Cracked`) und wird zurückgenommen, wenn ein Einsturz den Raum teilen würde.

## 3. Arenen

`registerArena('arena_xy', (req) => …)`. Reihenfolge der Auflösung: `BossDef.arena` → `arena_<regionId>` →
`arena_generic`. Bausteine: `arenaFrame(req, w, h, theme, opts)` (offene Mitte, unregelmäßiger Rand mit Buchten, Start
Süd, ein Ausgang Nord, Anker `boss`/`seal`), `ringClusters`, `dressArena`, `ringLights`, `finishArena`.
Pflicht-Tags: `center`, `boss`, `seal`, `exit0`. Zusätzliche Mechanikpunkte über `b.anchor(tag, x, y, pad)` oder
`b.station(def, tag, …)`; sie landen in `layout.tags`. `arena_waldhueter` liefert `rune1..rune4` und `root1..root8`.
Vorhanden: `arena_generic`, `arena_<jedes Gebiet>`, `arena_dornenkoenigin`, `arena_hohler_ritter`, `arena_waldhueter`.
Die übrigen in den Boss-Definitionen genannten Arenen fallen auf die Gebietsarena zurück.

## 4. Raumtypen: Inszenierung und Logik

Orte (`world/staging.ts`): `preStage` (versiegelte Kammern) und `stageRoom` (Stationen). Verhalten
(`expedition/rooms.ts`, `services.ts`, `puzzle.ts`): ein `RoomLogic` je Raumtyp, Zuordnung über den Tag des Objekts.

| Typ | Tags | Varianten |
|---|---|---|
| start | Anker `portal` | – |
| elite | Anker `elite` | – |
| treasure | `chest` | `plain rich cursed` |
| merchant / shrine / event | `merchant` / `shrine` / `altar` | Ereignis: `EventRoomDef.staging` |
| rest | `rest` | `fountain campfire` |
| secret | `chest`, `lore0` | – |
| challenge | `altar`, Anker `chest` | `timed survive nohit` |
| puzzle | `gate`, `chest`, `plate1/2`, `lever` + `barrier`, `crystal1/2` | `plates barrier crystals` (zu zweit wird etwa jeder zweite Kristallraum ein „Zweiklang": je Kristall eine eigene Trefferart, keine Fähigkeit deckt beide ab, `expedition/chord.ts`) |
| story | `story`, `lore0`, `lore1` | `npc echo`, `StoryBeatDef.staging` |
| miniboss / boss | Arena-Tags | – |
| alle Kampfräume | `nook_chest* nook_cage* nook_lore*` | Funde in Nischen, benutzbar sobald die Türen offen sind |
| beliebig | `secret_wall*`, `secret_chest`, `exit_secret` | Geheimkammer / Geheimausgang |

Neuer Raumtyp oder andere Logik: Stationen in `stageRoom` ergänzen, `registerRoomLogic(type, logic)` aufrufen, Größe in
`ROOM_SIZES` eintragen. Raumlogik hat keine Closures pro Tick; Zustand liegt in `s.rt.state` / `s.rt.n`.

## 5. Expedition

`ExpeditionScene` (`expedition/scene.ts`; Start in `setup.ts`, Raumwechsel in `entry.ts`, Türen in `doors.ts`): Karte (`map.ts`) → Raum: `intro` → Logik → `cleared` → `choice` → Tür (alle
verbundenen Spieler 1 s im selben Feld) → nächster Raum → Finale → `results` / `failed` → beide `ready` → Hub.

- **Karte:** geschichteter Graph; Garantien siehe `validateMap` (Händler/Rast vor dem Finale, Schrein auf jedem Weg,
  Elite-Zahl = 1 + Schwierigkeitsstufe, je offenem Story-Beat eine Ebene, höchstens ein verborgener Knoten).
- **Kämpfe:** `encounter.ts`. Budget = (13 + 2,2·Ebene, höchstens 40) × Typfaktor × Schwierigkeit × 1,5 zu zweit ×
  Modifikatoren. Jede Welle kommt als zwei bis drei Rudel aus verschiedenen Richtungen; die nächste beginnt, sobald
  nur noch ein Viertel (höchstens drei) steht. Startpunkte ≥ 6 m von jedem Spieler, Ankündigungskreis 0,8 s vorher.
- **Loot:** `loot.ts`. Gold, Scherben, Material teilen sich beide; Ausrüstung wird je Spieler gewürfelt. Fehlende
  Tabellen nutzen eingebaute Vorgaben und stehen in `scene.warnings`. Die Beutequalität ist
  `(1 + Schwierigkeitsbonus) × (1 + Σ Modifikator-Risiko)`. Tränke, Elixiere und Rollen fallen nach `ConsumableDef.drop`
  (Gegnerstufe, Gewicht, Heimatgebiete); der unbegrenzte Heiltrank fällt nie.
- **Story:** `story.ts`. Dialoge und Zwischensequenzen laufen über `RunState`; jeder Schritt hat ein Zeitlimit, ein
  fehlender Client blockiert den Lauf nie. Nicht registrierte Story-Definitionen werden übersprungen.
- **Stimmung:** `env`-Events `boss` (Auftritt), danach `normal` bzw. `seal_restored` (dazu `BossPhaseDef.arenaState`).
  Der Renderer blendet auf das Lichtprofil `<szene>:<change>`, falls registriert, sonst passiert nichts; die Tonregie spielt bei jedem `env` einen Akzent, also sparsam einsetzen.
- **Türen, Tore, Geheimwände, Funde:** `passages.ts`. **Abschluss, Zusammenfassung:** `finale.ts`.

## 6. Gefahren

`HazardDef.script` + `params`; neue Gefahren sind meist nur Daten (`content/world/<gebiet>/hazards.ts`).
Gemeinsame Parameter: `dmgPctMaxHp`, `dmg` (Vielfaches eines Standardtreffers), `flat`, `enemyPctMaxHp`,
`statusDuration/Stacks/Chance`, `tick`, `period/warn/active`.

| Skript | Wirkung | eigene Parameter |
|---|---|---|
| `damage_zone`, `periodic` | Dauerfläche / an-aus | `interval`, `off warn on` |
| `periodic_zone` | Dauerfläche, mit `period` pulsierend | `tick enterDmg` |
| `eruption` | Ausbruch mit Ankündigung | `period warn active tick` |
| `current` | Strömung in `HazardInst.dir` | `speed dashImmune` |
| `quicksand` | bremst, zieht, versinken | `pull slow sinkTime rootMax lightThreatMax coreRadius` |
| `snare` | greift, wer nach dem Zucken noch steht | `delay rearm` |
| `darkness` / `cloud` | Fernreichweite sinkt / treibende Wolke | `rangeCut sight` / `drift driftRadius` |
| `collapse` | `Cracked`/`Bridge` brechen nach Betreten | `delay respawn` |
| `tile_toggle`, `shifting_walls`, `freezing` | Kacheln wechseln im Takt | `onMin onMax offMin offMax offTile`, `period shift`, `frozen` |
| `teleporter` | Paare in Layout-Reihenfolge | `radius lockout enemiesUse` |
| `gravity_well` | zieht (+) oder stößt (−) | `force coreRadius` |
| `electrified_water` | Stromstöße nur auf `Water` | `wetBonus` |
| `random_strike` | Einschläge, `shape: 1` = Riss | `interval count radius length width nearPlayers minInterval` |
| `slippery` | malt `Ice` | `paint` |

Neues Skript: `registerHazardScript(id, { init, step })` in `hazard_scripts.ts` (wirkt auf Figuren) oder
`hazard_tiles.ts` (ändert Boden, immer über `World.setTile`). In `step` nichts allozieren; Eigendaten in `h.data`.
Gebietseigene Skripte (`al_* vr_* …`) liegen in `src/sim/regions/<gebiet>/hazards.ts`. Ist ein Skript nicht
registriert, bleibt die Gefahr wirkungslos (kein Absturz).

## 7. Ereignisse, Modifikatoren, Segen

- **Ereignis:** `EventRoomDef` in `content/world/shared/events.ts` oder im Story-Paket. Ergebnis = gewichtete
  `outcomes` mit `reward`, `boon`, `effects`, `hpCostPct`, `goldCost`, `ambush`, `curse` (Modifikator-id), `setFlags`.
  Mindestens eine Option ohne `requiresFlag`. Optionen, die eine Person nicht bezahlen kann, lehnt die Sim ab; der Grund steht je
  Option in `RunState.event.locked` (Anzeigetext oder `null`).
  Ändern sich Gold oder Gruppe während der Abstimmung, werden Gründe und Stimmen neu geprüft. Stimmt niemand ab, gilt die erste
  offene Option ohne Kosten.
- **Beschworene Gegner** (`spawnedBy ≠ 0`) geben 25 % XP (`summonSpoils`) und sonst nichts: keine Beute, keine Seelenenergie, keinen
  Auftragsfortschritt.
- **Obergrenzen:** `EnemyDef.spawnLimit` (`perWave`, `perRoom`, `perRoomLateChallenge`, `alive`, `aliveSolo`) begrenzt, was Wellen
  schicken; `RegionDef.earlyRooms` die Zahl der Gegnertypen auf den ersten Ebenen. Von Skripten gerufene Gegner zählen nicht.
- **Nach dem Siegel:** `RegionDef.ambienceAfter` (Klang) und `RoomRequest.flags` (Generatoren kennen die Story-Flags).
- **Modifikator:** `ExpeditionModifierDef` in `shared/modifiers.ts`; `playerBundle` / `enemyMods` reichen oft. Verhalten:
  `registerModifierScript(id, hooks)` in `expedition/modifiers.ts`. Regionale ids `mod_<kürzel>_*` gelten nur im eigenen
  Gebiet: Portal und Host lassen sie anderswo weg (`data/modifiers.ts`), außer sie bringen ihre Gefahr mit (`params.allRegions`).
  `mod_entsiegelte_macht` (Skript `mod_boss_gate`: `levels`, `attackSpeed`) öffnet Bossen und Siegelwächtern die Angriffe
  (`minDifficulty`) der nächsten Schwierigkeit, auf der sie etwas dazulernen (`levels` = Zahl dieser Schritte); geprüft wird nur in `aiAttackAllowed` (`enemies/ai.ts`), auch eigene Boss-Skripte fragen dort.
- **Länge und Abwechslung:** `StoryExpeditionDef.layers` + 2 = Räume (Story-Expeditionen 10–13). `varyFights` (`expedition/map.ts`) macht aus
  jedem gewöhnlichen Kampf, der auf einem Weg der dritte in Folge wäre, ein Ereignis, einen Schatz, eine Herausforderung oder ein Rätsel.
  Gemessene Dauer: `docs/BALANCE.md` § 7.
- **Segen:** `BoonDef` in `shared/boons.ts`, immer ein echtes `ModBundle`. Duo-Segen paarweise mit `duoWith`,
  `maxStacks: 2`; der zweite Stapel kommt, sobald der Partner die andere Hälfte trägt (`refreshDuoBoons`).

## 8. Hub

`buildHubLayout(levels)`: sieben Höfe um den Feuerplatz, Terrasse mit Portal im Norden, Gedenkecke und Ausblick im
Süden. Wächst von 40×28 auf 48×36 m. Ausstattung je Gebäude und Stufe: Tabelle `YARDS` (`min`/`max` = Stufe).
Tags: `center portal memorial overlook`, jede `hub_*`- und `npc_*`-id.

Die Trainingshalle (`training_layout.ts`) bleibt absichtlich ein offenes Rechteck von 26×18 m: Messplatz für
Fähigkeiten und Grundlage vieler Sim-Tests. Feste Props dort nur im äußersten Meter.

## 9. Tests

`npx vitest run tests/unit/sim/world tests/unit/sim/expedition`. Neue Themen und Arenen laufen automatisch durch die
Prüfung über viele Seeds (`roomgen.test.ts`); Kompositionsregeln (kein Rechteck, Wahrzeichen, Umwege) stehen in
`composition.test.ts`.
