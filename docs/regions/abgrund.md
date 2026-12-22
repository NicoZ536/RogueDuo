# Der Abgrund (`abgrund`, `ab`) – Gebietsdaten, Engine- und Art-Anforderungen

Kapitel VI · Siegel des Wortes · Gegnerstufen 42–50 · Boss: `boss_stimme_der_leere`.
Vorgaben: `docs/REGION_BRIEFS.md` §6, `docs/STORY_BIBLE.md` §3.6, §3.8, Kapitel VI, §16.3.

| Datei | Inhalt |
|---|---|
| `src/data/content/enemies/abgrund/roster_rand.ts` | Splitterling, Leerenklinge, Kristallhüter, Echoschütze, Implosionskeim (ab Etappe 1) |
| `src/data/content/enemies/abgrund/roster_grube.ts` | Schwerkraftweber, Spaltrufer, Nachbild, Kettenschlepper (ab Etappe 2) + Hilfsgegner `ab_spaltriss`, `ab_resonanzkristall` |
| `src/data/content/enemies/abgrund/wardens.ts` | `ab_mb_risswandler`, `ab_mb_spiegelzwilling` |
| `src/data/content/enemies/abgrund/boss.ts` | `boss_stimme_der_leere` |
| `src/data/content/enemies/abgrund/projectiles_zones.ts` | 11 Geschosse, 5 Zonen |
| `src/data/content/enemies/abgrund/wiring.ts` | Listen aller Skript-ids (Muster, Mechaniken, Arenen, VFX) – der Selbsttest prüft sie gegen die Daten |
| `src/data/content/world/abgrund/*.ts` | RegionDef + 3 Expeditionen, 6 Gefahren, 20 Props, 8 Segen, 2 Modifikatoren |
| `tests/unit/data/regions/abgrund.test.ts` | Selbsttest (21 Tests, prüft auch, dass dieses Dokument jede id und jeden Param nennt) |

Registrierung: `import './abgrund'` in `content/enemies/index.ts` und `content/world/index.ts`, `import './regions/abgrund'` in
`src/sim/index.ts`.

Zählung: 9 reguläre Gegner + 2 Hilfsgegner (`ab_spaltriss`, `ab_resonanzkristall`), 2 Siegelwächter, 1 Hauptboss ·
71 Angriffe (28 Roster, 1 Hilfsgegner, 25 Wächter, 17 Boss) · 22 Bibliotheksmuster, 21 eigene Muster · 7 eigene Bossmechaniken ·
6 Gefahren · 20 Props · 8 Segen · 2 Modifikatoren.

Die Anforderungen sind durchnummeriert (**E-…** Engine, **A-…** Art), damit die Verdrahtung sie abhaken kann.

**Stand der Umsetzung (Engine):** „**Umgesetzt**“ nennt die Datei (relativ zu `src/sim/regions/abgrund/`), „**Abweichung**“
alles, was anders gelöst ist als hier ursprünglich gefordert. Die gemeinsamen Teile (E-10, E-d8, E-d10,
E-d12, E-f8) sind über Datenfelder gelöst und gelten für jedes Gebiet.
Der Art-Teil (A-…) ist nicht Gegenstand dieser Verdrahtung.

### Tests

Unter `tests/unit/sim/regions/abgrund/`:

| Datei | Prüft |
|---|---|
| `patterns.test.ts` | jeder Angriff wird vorher angekündigt und trifft nur in seiner Form; ein vermiedener Treffer stößt nicht |
| `mechanics.test.ts` | Bossmechaniken zu zweit und solo, Vers und Zitate, Segmente, NG+ |
| `hazards.test.ts` | Leerenkante, Schwerewechsel, Zeitblasen, Teleportfelder, Wechselboden, Echozone, bröckelnder Rand |
| `roster.test.ts` | Registrierung aller Skript-ids, KI-Besonderheiten der Gegner |
| `rooms.test.ts` | Lichtbrücken-Rätsel in beiden Varianten (zu zweit, solo), beide Modifikatoren |
| `generator.test.ts` | alle Themen × Raumtypen über viele Seeds, Arenen, Regeln je Thema |
| `bosses.test.ts` | vollständige Bosskämpfe durch Bots, keine unangekündigten Treffer |
| `expeditions.test.ts` | alle drei Expeditionen bis zum Ende. Die Bots sind hier verstärkt: Das prüft Sackgassen, nicht die Schwierigkeit |

### Erweiterungspunkte in gemeinsamen Dateien

- `src/sim/abilities/targeting.ts`: `registerAimBias` – Bosse dürfen die automatische Zielwahl gewichten (Spiegelregel, E-c3).
- `src/sim/enemies/ai.ts`: Beendet ein Windup seinen Angriff selbst (gebrochener Vers, Benommenheit), wird er nicht mehr ausgelöst.
- `src/sim/api.ts`: benutzt die additiven Flags `EntFlag.AltForm` (Weberhälfte vorn) und `EntFlag.Ghost` (Echos, Silhouetten).

### Bosskämpfe – gemessen

Bots auf Gebietsstufe (42 / 46 / 50), Wanderer, echte Regeln, Ausrüstung nach `docs/BALANCE.md`, **ohne** Talente und Segen.

| Boss | Vernichter solo | Arkanistin solo | zu zweit | erlittener Schaden (× max. LP) | größter Treffer |
|---|---|---|---|---|---|
| Risswandler (Seeds 1–4, zu zweit 1–10) | 4/4 · 222–256 s | 4/4 · 100–122 s | 8/10 · 117–217 s | 0,4–3,7 | 17 % |
| Spiegelzwilling (Seeds 1–4, Vernichter 1–8) | 8/8 · 181–208 s | 4/4 · 133–147 s | 4/4 · 113–117 s | 0,7–3,8 | 29 % (Resonanz) |
| Stimme der Leere (Seeds 1–7, Arkanistin 1–5) | 5/7 · 410–427 s | 5/5 · 244–260 s | 7/7 · 207–243 s | 0,3–4,7 | 35 % (vollendeter Vers) |

Die Siegzeiten nennen nur gewonnene Kämpfe. Die vier Niederlagen: Risswandler zu zweit bei 16 % und 0 %, Sereth zweimal bei
6 % Rest-LP. Zu zweit liegt Sereth im Fenster von `docs/BALANCE.md` (Hauptboss 2,5–4 min), die Wächter
liegen darüber (60–90 s); der Vernichter allein braucht noch länger. Menschen zielen und laufen schlechter als diese Bots; das ist nicht gemessen. Auf Albtraum (Stufe 54) verloren
dieselben Bots ohne Talente alle drei Versuche gegen Sereth. Angepasste Werte: LP 5000 / 4200 / 8000, Schaden 14 / 12 / 11.

---

## Engine-Anforderungen

### Allgemeine Konventionen

- **E-01 Zeitachse eines Angriffs.** `t = 0`: Windup beginnt, der Telegraph erscheint und füllt sich bis zum Einschlag.
  `t = windup`: Einschlag bzw. Beginn der aktiven Phase. Danach `recover`. Formen in Metern, Winkel in Grad
  (`angle` ist immer der **volle** Öffnungswinkel), `dmg` × Schadenswert des Gegners. Richtung und Zielpunkt werden bei
  `t = 0` festgelegt und nicht nachgeführt, sofern das Muster nichts anderes sagt. Betäubung/Einfrieren des Angreifers
  während des Windups bricht den Angriff ab (Cooldown läuft trotzdem), außer bei Bossen.
- **E-02 Mechanik-Parameter.** Alle Stellgrößen einer Mechanik stehen in
  `BossPhaseDef.mechanicParams[<mechanik-id>]` der Phase, in der sie aktiv ist (Schlüssel siehe Abschnitt c). Ist eine
  Mechanik in mehreren Phasen aktiv, stehen dort dieselben Werte. `BossDef.ai.params` enthält nur KI-Verhalten (e).
- **E-12 Neue Vertragsfelder.** `EnemyDef.introDialog` (Dialog unmittelbar vor dem Kampf): `dlg_mb_risswandler`,
  `dlg_mb_spiegelzwilling`, `dlg_boss_stimme_der_leere_pre`. `EnemyAttackDef.chain`: `kettenwurf` → `aufschlag`
  (der Folgeangriff startet sofort, mit vollem eigenem Windup und Telegraph, ohne Reichweitenprüfung).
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

**Umgesetzt (E-01 … E-12):** Zeitachse, Parameter, Schwierigkeit und Verkettung sind Teil der gemeinsamen Engine. E-03: Filter
in `risswandler.ts` (`half`), `twins.ts` (`mirror`), `sereth.ts` (`quote`). E-04: Die beiden Hintergrund-Angriffe treibt die
Mechanik `ab_kanzel_kippt` an, sie belegen das Gehirn des Bosses nie. E-06: `sereth.ts` (`beginVerse`). E-11: `enemies.ts`
(`breakSpell`). **Abweichungen:** E-07 – Hilfsgegner sind `passive` und halten so keine Tür zu. E-10 – 25 % XP
(`summonSpoils`), alle Beschworenen eines Rufers zusammen höchstens dessen eigene XP; keine Beute, keine Seelenenergie, kein
Auftragsfortschritt; die zweite Generation des Splitterlings gibt gar nichts. E-12 – statt `introDialog` tragen
alle drei Bosse eine `introCutscene`, in der das Vorgespräch läuft.

### Angriffsübersicht

Aus den Daten erzeugt (maßgeblich sind die Dateien). Schaden = `dmg` × Schadenswert, bei Strahl/Atem/Band je Tick.

**Reguläre Gegner und Hilfsgegner** – 26 Angriffe.

| Gegner | Angriff | Muster | Reichweite | Windup | Schaden | Freigabe |
|---|---|---|---|---|---|---|
| `ab_splitterling` | `stich` | `melee_arc` | 0–1,4 m | 0,45 s | 1 physical | immer |
| `ab_splitterling` | `splittersprung` | `leap` | 2,5–5 m | 0,5 s | 0,9 physical | immer |
| `ab_leerenklinge` | `blinzelhieb` | `ab_blink_slash` | 2,5–6,5 m | 0,6 s | 1,2 shadow | immer |
| `ab_leerenklinge` | `doppelhieb` | `melee_arc` | 0–2,2 m | 0,5 s | 0,8 physical | immer |
| `ab_leerenklinge` | `leerenschnitt` | `shot` | 4–9 m | 0,7 s | 1 shadow | ab Albtraum |
| `ab_kristallhueter` | `faustschlag` | `slam` | 0–2,8 m | 0,8 s | 1,3 physical | immer |
| `ab_kristallhueter` | `splitterstoss` | `thrust` | 2,5–7 m | 0,75 s | 1,1 physical | immer |
| `ab_kristallhueter` | `schutzfacette` | `shield_allies` | 0–12 m | 0,9 s | – | immer |
| `ab_echoschuetze` | `echobolzen` | `ab_echo_shot` | 4–14 m | 0,6 s | 1 arcane | immer |
| `ab_echoschuetze` | `dreifachschuss` | `ab_echo_shot` | 5–13 m | 0,8 s | 0,8 arcane | ab Verdammnis |
| `ab_echoschuetze` | `bogenhieb` | `melee_arc` | 0–1,8 m | 0,45 s | 0,6 physical | immer |
| `ab_implosionskeim` | `implosion` | `ab_implosion` | 0–3 m | 1,1 s | 2 arcane | immer |
| `ab_schwerkraftweber` | `schwerefeld` | `ab_gravity_well` | 3–13 m | 0,9 s | 1,4 arcane | immer |
| `ab_schwerkraftweber` | `umkehr` | `ab_reversal` | 0–5 m | 0,8 s | 0,7 arcane | immer |
| `ab_schwerkraftweber` | `truemmerwurf` | `burst` | 5–13 m | 0,6 s | 0,55 physical | immer |
| `ab_spaltrufer` | `riss_oeffnen` | `summon` | 0–22 m | 1,2 s | – | immer |
| `ab_spaltrufer` | `versetzen` | `ab_rift_step` | 0–4,5 m | 0,5 s | 0,9 shadow | immer |
| `ab_spaltrufer` | `rissgeschoss` | `shot` | 4–14 m | 0,65 s | 1 shadow | immer |
| `ab_nachbild` | `spurschlag` | `ab_trail_strike` | 0–30 m | 0,6 s | 1,2 shadow | immer |
| `ab_nachbild` | `silhouettenstich` | `thrust` | 0–3 m | 0,45 s | 0,9 shadow | immer |
| `ab_nachbild` | `zwillingsspur` | `ab_trail_strike` | 0–30 m | 0,75 s | 1 shadow | ab Verdammnis |
| `ab_kettenschlepper` | `kettenschwung` | `melee_arc` | 0–5,5 m | 1 s | 1,3 physical | immer |
| `ab_kettenschlepper` | `kettenwurf` | `pull` | 5–12 m | 0,8 s | 0,8 physical | immer |
| `ab_kettenschlepper` | `aufschlag` | `ab_fading_slam` | 0–3,6 m | 0,9 s | 1,5 physical | immer |
| `ab_kettenschlepper` | `kettenansturm` | `charge` | 6–12 m | 0,9 s | 1,2 physical | immer |
| `ab_spaltriss` | `splitter_gebaeren` | `summon` | 0–40 m | 0,8 s | – | immer |

**`ab_mb_risswandler`** – 13 Angriffe, Enrage nach 240 s.

| Angriff | Muster | Phasen | Windup | Schaden | Freigabe |
|---|---|---|---|---|---|
| `klingenwirbel` | `melee_arc` | I, II | 0,9 s | 1,2 physical | immer |
| `ausfall` | `charge` | I, II | 0,9 s | 1,3 physical | immer |
| `rissbolzen` | `burst` | I, II | 0,6 s | 0,7 shadow | immer |
| `leerenfeld` | `ground_aoe` | I, II | 0,5 s | 1,1 shadow | immer |
| `risssprung` | `ab_riftfield_jump` | I, II | 1,2 s | 1 shadow | immer |
| `rissbrut` | `ab_rift_brood` | I | 1 s | – | immer |
| `klingensturm` | `sweep` | II | 1 s | 1,2 physical | immer |
| `rissgewitter` | `mortar` | II | 0,8 s | 1 shadow | immer |
| `bandriss` | `ab_bond_line` | II | 1 s | 0,5 soul | immer |
| `leerennova` | `ring` | I, II | 0,9 s | 1 shadow | ab Albtraum |
| `rissfaecher` | `spread` | I, II | 0,7 s | 0,8 shadow | ab Verdammnis |
| `erinnerung` | `summon` | II | 1,2 s | – | nur NG+ |
| `ungeloest` | `enrage` | – | 1,5 s | – | Enrage (E-05) |

**`ab_mb_spiegelzwilling`** – 12 Angriffe, Enrage nach 270 s.

| Angriff | Muster | Phasen | Windup | Schaden | Freigabe |
|---|---|---|---|---|---|
| `spiegelhieb` | `melee_arc` | I, II | 0,5 s | 0,85 shadow | immer |
| `spiegelschuss` | `shot` | I, II | 0,55 s | 0,9 shadow | immer |
| `spiegelschritt` | `ab_mirror_dash` | I, II | 0,45 s | 0,8 shadow | immer |
| `scherbenregen` | `mortar` | I, II | 0,7 s | 1 physical | immer |
| `kreuzschnitt` | `ab_cross_cut` | I, II | 0,9 s | 1,3 shadow | immer |
| `spiegelresonanz` | `ab_mirror_resonance` | II | 3 s | 2,4 soul | immer |
| `splitterfaecher` | `spread` | II | 0,6 s | 0,7 physical | immer |
| `bruchlinie` | `wave` | II | 0,9 s | 1,1 physical | immer |
| `tauschblick` | `teleport_strike` | I, II | 0,65 s | 1,1 shadow | ab Albtraum |
| `splitterspirale` | `spiral` | II | 0,9 s | 0,6 physical | ab Verdammnis |
| `dritter_spiegel` | `summon` | II | 1,2 s | – | nur NG+ |
| `zerrbild` | `enrage` | – | 1,5 s | – | Enrage (E-05) |

**`boss_stimme_der_leere`** – 17 Angriffe, Enrage nach 480 s.

| Angriff | Muster | Phasen | Windup | Schaden | Freigabe |
|---|---|---|---|---|---|
| `silbe` | `burst` | I, II | 0,6 s | 0,42 arcane | immer |
| `versstrahl` | `beam` | I, II, III | 1,2 s | 0,4 arcane | immer |
| `klangring` | `ring` | I, II, III | 1 s | 1 arcane | immer |
| `widerhall` | `ab_widerhall` | I, II, III | 2 s | 0,6 arcane | immer |
| `zitat_wurzel` | `ab_quote_roots` | II, III | 1,1 s | 1 nature | immer |
| `zitat_glut` | `ground_aoe` | II, III | 0,6 s | 1,3 fire | immer |
| `zitat_flut` | `wave` | II, III | 1,3 s | 0,8 physical | immer |
| `zitat_frost` | `breath` | II, III | 1 s | 0,4 frost | immer |
| `zitat_sand` | `ab_gravity_well` | II, III | 1 s | 1,4 physical | immer |
| `schweigen` | `ground_aoe` | III | 0,6 s | 0,6 shadow | immer |
| `leerensturz` | `ab_leerensturz` | III | 2 s | – | immer |
| `schwerkraftwechsel` | `ab_gravity_flip` | III | 3 s | – | immer |
| `schlussvers` | `ab_schlussvers` | I, II, III | 7 s | 3 soul | Schwellen (E-06) |
| `kanon` | `spiral` | I, II | 0,9 s | 0,5 arcane | ab Albtraum |
| `zitat_doppel` | `ab_double_quote` | II, III | 1,4 s | 1 arcane | ab Verdammnis |
| `stimmen_der_spieler` | `ab_player_quotes` | II, III | 1,2 s | 0,6 soul | nur NG+ |
| `endloser_vers` | `enrage` | – | 1,5 s | – | Enrage (E-05) |

### a) Eigene Angriffsmuster (`ab_*`)

**E-a1 `ab_blink_slash`** – Leerenklinge `blinzelhieb`. Params: `blink` (m), `vanish` (s), `standoff` (m),
`radius`, `angle`.
1. `t = 0`: Ziel fixieren. Der Gegner verschwindet für `vanish` s (nicht anvisierbar, VFX `ab_blink` am Start).
2. Er erscheint `blink` m in Richtung Ziel, aber nie näher als `standoff` m am Ziel; Wände/Pits kürzen den Schritt.
   Blickrichtung = Ziel im Moment des Auftauchens.
3. Vom Auftauchen bis `t = windup`: Kegel-Telegraph (`radius`, `angle`) fest in Blickrichtung.
4. `t = windup`: Treffer im Kegel, `dmg`, Status. Trägt der Gegner bei `t = 0` `slow` oder `chill`, wird `blink` mit
   `ai.params.blinkSlowFactor` multipliziert (die Schwäche „Verlangsamung“). Ohne Sichtlinie nicht wählbar.

**Umgesetzt (E-a1):** `patterns.ts`. Keine Abweichung.

**E-a2 `ab_echo_shot`** – Echoschütze `echobolzen`, `dreifachschuss`. Params: `count`, `angle` (Fächer gesamt),
`length`, `width`, `echoDelay`, `echoDmgPct`; `proj`.
1. `t = 0`: `count` Linien-Telegraphs (rect `length` × `width`), gleichmäßig über `angle` gefächert, Mitte aufs Ziel.
2. `t = windup`: je Linie ein Geschoss `proj` ab der Mündungsposition M (Position des Schützen in diesem Moment).
3. Jede Linie bleibt als Echo-Telegraph stehen (rot-orange Fläche mit **Magenta-Kante**; VFX `ab_echo_ghost` zeigt den
   zweiten Schatten an M). `t = windup + echoDelay`: ein zweites Geschoss von M auf identischer Bahn, Schaden ×
   `echoDmgPct`.
4. Das Echo feuert auch, wenn der Schütze sich bewegt hat oder betäubt ist; es entfällt, wenn er tot ist.
   `hz_echo_zone` erzeugt für das Echo kein weiteres Echo.

**Umgesetzt (E-a2):** `patterns.ts`. Keine Abweichung.

**E-a3 `ab_rift_step`** – Spaltrufer `versetzen`. Params: `blink`, `radius`, `delay`; `zone`.
1. Wählbar, sobald ein Spieler innerhalb `range[1]` steht. `t = 0`: Kreis-Telegraph (`radius`) an der Position P.
2. `t = windup`: Der Rufer teleportiert bis zu `blink` m weg. Zielpunkt: begehbar, möglichst ≥ 6 m von allen Spielern,
   bevorzugt innerhalb `ai.params.stayNearRift` m eines eigenen Risses. VFX `teleport_void` an beiden Punkten.
3. Der Telegraph an P bleibt. `t = windup + delay`: Ausbruch an P – `dmg` im Kreis, Status, danach entsteht dort die
   Zone `zone` (`ab_rissnarbe`, 3 s).

**Umgesetzt (E-a3):** `patterns.ts`. `priority` = 1 (Datenparameter): hat Vorrang vor den anderen Angriffen, sobald ein Spieler nah ist.

**E-a4 `ab_trail_strike`** – Nachbild `spurschlag`, `zwillingsspur`. Params: `count`, `trailDelay`, `radius`.
Voraussetzung: Die Sim führt je Spieler einen Positionsverlauf (Ringpuffer ≥ 4 s, 10 Hz genügt).
1. `t = 0`: Ziel T (Assassinen-Wahl), Partner Q = der andere lebende Spieler. Solo oder Partner kampfunfähig: Q = T.
   Aufschlagpunkt S = Position von Q vor `trailDelay` s (nicht begehbar → nächster begehbarer Punkt).
2. Das Nachbild teleportiert sofort nach S (VFX `ab_trail_step`) und blickt zu T. Kreis-Telegraph (`radius`) um S.
3. `t = windup`: Schaden im Kreis.
4. `count = 2`: zusätzlich ein zweiter Kreis an der Spur von T selbst (Position von T vor `trailDelay` s; solo: vor
   2 × `trailDelay` s), ausgelöst von einer reinen VFX-Silhouette, gleiche Zeitachse.

**Umgesetzt (E-a4):** `patterns.ts`, Positionsverlauf (10 Hz, 5 s) in `room.ts`. Keine Abweichung.

**E-a5 `ab_fading_slam`** – Kettenschlepper `aufschlag`. Params: `radius`, `knockback`, `fadeRadius`, `fadeWarn`,
`fadeDuration`.
1. Wie `slam`: Kreis-Telegraph (`radius`) um den Schlepper, `t = windup`: `dmg`, Rückstoß `knockback` vom Zentrum weg.
2. Zusätzlich bei `t = windup`: Alle begehbaren Zellen im Ring zwischen 1,5 m und `fadeRadius` um den Einschlag
   bekommen die Verblassen-Kontur von `hz_shifting_arena` (`fadeWarn` s) und sind danach `fadeDuration` s lang `Pit`.
3. Ausnahmen: Zellen unter Interaktionsobjekten, Ausgängen und Spawnpunkten; kein Verblassen, wenn danach weniger als
   60 % der Raumfläche begehbar wären. Wer nach der Kontur noch darauf steht, stürzt (Regel `hz_void_edge`).

**Umgesetzt (E-a5):** `patterns.ts`, Boden in `floor.ts`. **Abweichung:** Die Ansage des Verblassens ist ein Ring um den Einschlag, keine
Kontur je Zelle.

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

**Umgesetzt (E-a6):** `patterns.ts`, Kettenreaktion in `enemies.ts`. `gravity_resist` und Elite: halber Sog.

**E-a7 `ab_riftfield_jump`** – Risswandler `risssprung`. Params: `radius`, `sink`, `knockback`.
Voraussetzung: Arena mit ≥ 2 `hz_teleport_field`-Instanzen; sonst Rückfall auf `teleport_strike` (3 m neben das Ziel).
1. Der Boss gleitet mit dreifachem Tempo (max. 1 s) zum nächsten Teleportfeld; erst bei Ankunft beginnt das Windup.
2. `t = 0`: Er versinkt binnen `sink` s im Feld (nicht anvisierbar). Ausgangsfeld = das Feld, das dem Ziel am nächsten
   liegt und nicht das Eintrittsfeld ist (Paarbindung gilt für den Boss nicht). Kreis-Telegraph (`radius`) dort.
3. `t = windup`: Er taucht auf, `dmg` im Kreis, Rückstoß `knockback`. In Phase 2 nutzt jede Hälfte den Angriff für
   sich (eigener Cooldown).

**Umgesetzt (E-a7):** `risswandler.ts`. **Abweichung:** Windup 1,2 s statt 0,7 s, damit der Kreis am Ausgangsfeld lang genug steht.

**E-a8 `ab_bond_line`** – Risswandler `bandriss` (nur Phase 2). Params: `width`, `duration`, `tickInterval`,
`minLength`.
1. Nur wählbar, wenn beide Hälften stehen und ≥ `minLength` m auseinander sind. Die Klingenhälfte löst aus, die
   Weberhälfte wird mitgezogen, sobald sie frei ist.
2. `t = 0`: Beide bleiben stehen. Linien-Telegraph zwischen ihren Mittelpunkten, Breite `width`.
3. `t = windup`: Das Band (VFX `ab_bond_beam`) ist `duration` s aktiv. Alle `tickInterval` s: `dmg` + Status an
   Spielern im Rechteck. Die Hälften bewegen sich währenddessen mit halbem Tempo, das Band schwenkt mit.
4. Fällt eine Hälfte, endet das Band sofort.

**Umgesetzt (E-a8):** `risswandler.ts`. Keine Abweichung.

**E-a9 `ab_mirror_dash`** – Spiegelzwilling `spiegelschritt`. Params: `length`, `width`, `speed`.
1. Auslöser: Der gespiegelte Spieler benutzt seinen Dash → `ai.params.mimicDashDelay` s später startet der Zwilling
   diesen Angriff (wenn der Cooldown frei ist). Zusätzlich normal wählbar.
2. `t = 0`: Linien-Telegraph (`length` × `width`) vom Zwilling in Richtung seines Spielers.
3. `t = windup`: Der Zwilling dasht mit `speed` m/s die Linie entlang und trifft jeden Spieler höchstens einmal.
   Endet vor Wänden und Pits.

**Umgesetzt (E-a9):** `twins.ts`. Keine Abweichung.

**E-a10 `ab_cross_cut`** – Spiegelzwilling `kreuzschnitt`. Params: `width`, `maxLength`, `speed`.
1. Koop: beide Zwillinge synchron (der auslösende wartet höchstens 0,5 s auf den anderen). `t = 0`: Beide bleiben
   stehen. Jeder zielt auf den Spieler **des anderen** Zwillings: Rechteck vom Zwilling durch diesen Spieler,
   Länge = min(`maxLength`, Abstand + 4 m), Breite `width`. Die beiden Bahnen kreuzen sich in der Regel.
2. `t = windup`: Beide dashen mit `speed` m/s. Jede Bahn trifft jeden Spieler höchstens einmal: `dmg`, Status.
3. Danach kehren beide zu ihrem Spieler zurück (normales Beschatten). Solo: eine Bahn, das Echo wiederholt sie.

**Umgesetzt (E-a10):** `twins.ts`. Keine Abweichung.

**E-a11 `ab_mirror_resonance`** – Spiegelzwilling `spiegelresonanz` (nur Phase 2). Params: `maxHpCap`, `firstDelay`,
`resonanceWindow`, `resonanceStagger`, `resonanceVulnBonus`, `slabRespawn`, `coverDepth`.
1. Erster Einsatz frühestens `firstDelay` s nach Phasenbeginn. `t = 0`: Die Zwillinge teleportieren zu den Arena-Tags
   `twin_a` / `twin_b` und kanalisieren. Ring-Telegraph über die ganze Halle, füllt sich in 3 s (`windup`).
2. **Konter A – Resonanz:** Lösen beide Spieler während des Windups ihre Seelenakte innerhalb
   `resonanceWindow` s aus, bricht der Angriff ab (VFX `ab_mirror_shatter`). Beide Zwillinge sind
   `resonanceStagger` s betäubt, nehmen +`resonanceVulnBonus` Schaden, und die Über-Kreuz-Regel ist solange aus.
3. **Konter B – Deckung:** Bei `t = windup` gilt ein Spieler als gedeckt, wenn zwischen ihm und dem Arena-Tag `center`
   eine `ab_mirror_slab` steht und er höchstens `coverDepth` m hinter ihr ist. Gedeckte nehmen keinen Schaden. Jede Platte, die
   jemanden gedeckt hat, zerspringt (wird optisch zu `ab_mirror_broken`, deckt nicht mehr, reflektiert nicht mehr) und
   kehrt nach `slabRespawn` s zurück.
4. Ungedeckte: `dmg` × Schadenswert als Seelenschaden, gedeckelt auf `maxHpCap` × MaxLP des Opfers.
5. **Solo:** Konter A = eigener Seelenakt, während ein Seelenecho steht. Das Echo setzt der Spieler durch Interaktion
   mit dem `soul_crystal` am Arena-Tag `echo` (hält 20 s; der Kristall existiert nur im Solo-Spiel).

**Umgesetzt (E-a11):** `twins.ts`. Die gemeinsame Resonanz wird über `PlayerState.lastResonanceT` erkannt.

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

**Umgesetzt (E-a12):** `sereth_attacks.ts`, `sereth.ts` (Aufzeichnung), `ghost.ts`. **Abweichung:** Das Echo ist eine unverwundbare
Silhouette, die denselben Angriff mit demselben Muster noch einmal ausführt; ein zufälliger Drehsinn wird neu bestimmt und
neu angekündigt.

**E-a13 `ab_quote_roots`** – Sereth `zitat_wurzel` (Urdan). Params: `count`, `angle`, `length`, `width`, `stagger`.
1. `t = 0`: Für jeden lebenden Spieler `count` Linien ab der Bossposition: eine auf den Spieler, die übrigen in
   Schritten von ±`angle`°. Rechtecke `length` × `width`. Linien, die weniger als 10° auseinanderliegen, verschmelzen.
2. `t = windup`: Die auf Spieler gezielten Linien brechen aus (Wurzeln aus dem Boden), `stagger` s später die
   Nachbarlinien, wieder `stagger` s später die äußeren. Treffer: `dmg` (Natur) + `root`.

**Umgesetzt (E-a13):** `sereth_attacks.ts`. Keine Abweichung.

**E-a14 `ab_leerensturz`** – Sereth `leerensturz` (Phase III, Hintergrund). Params: `segMin`, `segMax`,
`maxFallenPct`.
1. Wählt N ∈ [`segMin`, `segMax`] stehende Segmente der Arena (Segmentmodell: f, `arena_stimme_der_leere`).
   Vorrang: äußerer Ring. Höchstens **ein** Segment, auf dem gerade ein Spieler steht. Nie das Mittelsegment. Nie
   Segmente mit Resonanzkristall (ab Albtraum wandert der Kristall vorher, c5). Nie über `maxFallenPct` der
   Plattformfläche hinaus – dann weniger Segmente; ist keines möglich, ist der Angriff nicht wählbar.
2. `t = 0`: Kontur der Segmente (Telegraph-Stil `hazard`, Magenta-Kante), 2 s.
3. `t = windup`: Die Segmente fallen (Zellen → `Pit`, dauerhaft; VFX `ab_segment_fall`). Einheiten darauf stürzen
   (Regel `hz_void_edge`), Gegner sterben.

**Umgesetzt (E-a14):** `segments.ts` (`dropSegments`), ausgelöst von `ab_kanzel_kippt`. **Abweichung:** Die Kontur besteht aus mehreren
Kreisen, die den Keil abdecken – einen Keil kennt die Telegraph-Form nicht.

**E-a15 `ab_gravity_flip`** – Sereth `schwerkraftwechsel` (Phase III, Hintergrund). Params: `duration`, `pullSpeed`.
1. `t = 0`: Richtungspfeil über die ganze Plattform (VFX `ab_gravity_arrow`) für 3 s (`windup`). Richtung: eine von
   acht, nie dieselbe wie zuletzt; bevorzugt Richtungen, in denen hinter jedem Spieler noch ≥ 8 m Boden liegen.
2. Danach `duration` s: Alle Einheiten außer dem Boss werden mit `pullSpeed` m/s verschoben (Flag `gravity_resist`:
   halb). Geschosse nicht. Dieselbe Routine wie `hz_gravity_shift`.
3. Cooldown 12 s ergibt den Takt 3 s Ansage – 6 s Zug – 3 s Ruhe.

**Umgesetzt (E-a15):** `gravity.ts`, Richtung in `sereth.ts` (`flipDirection`), ausgelöst von `ab_kanzel_kippt`.

**E-a16 `ab_schlussvers`** – Sereth `schlussvers` (alle Phasen). Params: `t1`, `t2`, `t3` (LP-Schwellen 0,8 / 0,5 /
0,2), `maxHpCap`, `failSegments`, `pulseInterval`, `pulseDmg`, `pulseGaps`.
1. Auslösung: sobald der LP-Anteil eine Schwelle unterschreitet (jede genau einmal), nach dem laufenden Angriff, mit
   Vorrang vor allem. Schaden über die Schwelle hinaus bleibt erhalten, aber während des Wirkens ist Sereth
   `invulnerable`.
2. `t = 0`: Sie schwebt zum Arena-Tag `boss`. Beide Resonanzkristalle laden sich (VFX `ab_verse_charge`), ein
   Vers-Balken (7 s) erscheint im Boss-HUD. Währenddessen sendet sie alle `pulseInterval` s einen einzelnen Klangring
   (Geometrie von `klangring`, aber 1 Ring mit `pulseGaps` Lücken, Schaden `pulseDmg` × Schadenswert).
3. **Erfolg** (Mechanik `ab_zweistimmig`, c5): Der Vers bricht. Sie ist `muteDuration` s stumm (keine
   Angriffe, kein Hintergrund-Angriff startet) und nimmt +`muteVulnBonus` Schaden.
4. **Misserfolg** (`t = windup` = 7 s): `dmg` × Schadenswert als Seelenschaden an allen Spielern, gedeckelt auf
   `maxHpCap` × MaxLP, nicht durch Dash vermeidbar – der Konter ist die Mechanik. Außerdem fallen `failSegments`
   Segmente wie bei `ab_leerensturz` (1 s Kontur), auch in Phase I und II.

**Umgesetzt (E-a16):** `sereth_attacks.ts`. **Abweichungen:** Allein dauert der Vers `soloWindup` = 10 s statt 7 s: In sieben Sekunden ist der Weg
von Kristall zu Kristall durch die Einzelringe nicht zu schaffen. In den letzten 1,4 s glüht die ganze Kanzel – so ist auch der
unausweichliche Schlag angekündigt.

**E-a17 `ab_double_quote`** – Sereth `zitat_doppel` (ab Verdammnis). Params: `quotes`, `stagger`.
1. Wählt `quotes` verschiedene Zitat-Angriffe aus der aktuellen Phase. Nicht kombiniert werden `zitat_flut` +
   `zitat_frost` (Schub zur Kante bei Vereisung) und `zitat_flut` + `zitat_wurzel`.
2. `t = windup` (1,4 s Ansage beider Stimmen, selbst ohne Schaden): Das erste Zitat startet mit eigenem Windup und
   Telegraph, `stagger` s später das zweite. Schaden = Zitat-`dmg` × `dmg` dieses Angriffs. Beide Zitate gehen auf
   Cooldown und gelten in `ab_zitate` als gespielt.

**Umgesetzt (E-a17):** `sereth_attacks.ts`. Beide Zitate singen Silhouetten; sie zielen auf je einen zufälligen Spieler.

**E-a18 `ab_player_quotes`** – Sereth `stimmen_der_spieler` (nur NG+). Params: `powerPct`, `both`.
1. Für jeden Spieler (`both = 1`; solo: zweimal derselbe) dessen ausgerüsteten Seelenakt als gegnerische Kopie
   ausführen: Besitzer = Boss, Stärke × `powerPct`, Ziele vertauscht (Schaden/Kontrolle trifft Spieler,
   Heilung/Schild wirkt auf den Boss). Die Kopien folgen im Abstand von 0,8 s.
2. Telegraph während des Windups: die Fläche des Seelenakts, sonst ein Kreis r 5 m um den betroffenen Spieler.
3. Lässt sich ein Seelenakt nicht sinnvoll umkehren (reine Wiederbelebung/Übertragung): stattdessen eine Ringwelle
   r 8 m um den Boss mit `dmg` 0,6.

**Umgesetzt (E-a18):** `sereth_attacks.ts`. **Abweichung (vereinfacht):** Seelenakt-Skripte lassen keinen gegnerischen Besitzer zu. Jeder
angreifende Seelenakt wird zum Kreis r 5 m um den Partner, jeder gebende (Heilung, Schild, Wiederbelebung) zur Ringwelle
r 8 m mit Schild für Sereth. Der Name des Seelenakts erscheint über ihr. `powerPct` wirkt auf beide Formen.

**E-a19 Effekt-Skript `ab_split`** (onDeath Splitterling). Args: `count`, `hpPct`, `dmgPct`, `scale`, `scatter`.
Erzeugt `count` Instanzen derselben EnemyDef als **Generation 1**: MaxLP = `hpPct` × MaxLP des Originals, Schaden ×
`dmgPct`, Modell und Radius × `scale`, Position ± `scatter` m, 0,4 s Spawn-Animation ohne Angriff. Generation 1 löst
`ab_split` nicht aus, gibt keine XP und keinen Loot und erbt keine Elite-Affixe. Kein Split bei Tod durch Sturz.
„Raum geräumt“ erst, wenn auch Generation 1 tot ist.

**Umgesetzt (E-a19):** `enemies.ts`. **Abweichung:** Die Stufe ist die des Raums, nicht die des Originals.

**E-a20 Effekt-Skript `ab_implosion_fizzle`** (onDeath Implosionskeim). Args: `pullRadius`, `pullDuration`,
`pullSpeed`. Nur wenn der Keim nicht an der eigenen Explosion starb: `pullDuration` s Sog zur Todesposition, kein
Schaden.

**Umgesetzt (E-a20):** `enemies.ts`. Keine Abweichung.

**E-a21 `ab_gravity_well`** – Schwerkraftweber `schwerefeld`, Sereth `zitat_sand`. Params: `radius`, `duration`,
`pullSpeed`, `endRadius`, `lead`, `awayFromEdge`; optional `zone`. Ersetzt den Kreis-Modus von `pull`, den die Bibliothek nicht
kennt: Kreis am Zielpunkt, nach dem Windup `duration` s Sog zur Mitte, am Ende Schaden im `endRadius`. `awayFromEdge` (m)
schiebt den Punkt so weit von der Leerenkante weg. **Umgesetzt:** `patterns.ts`.

**E-a22 `ab_reversal`** – Schwerkraftweber `umkehr`. Params wie `ring`; stößt Freund und Feind nach außen (`hitsEnemies`),
auch über die Kante. **Umgesetzt:** `patterns.ts`, Auswahlregel in `enemies.ts`.

**E-a23 `ab_rift_brood`** – Risswandler `rissbrut`. Params: `count`, `cap`. Splitterlinge kriechen aus den Teleportfeldern der
Arena (`atTeleportFields`). **Umgesetzt:** `risswandler.ts`.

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
| E-b22 | `cross` | vier Bodenlinien durch einen Punkt am Ziel: `length` · `width` · `delay` s bis zum Einschlag; nur `kreuzriss` (NG+) |

**Umgesetzt (E-b1 … E-b21):** Die Daten benutzen die Parameternamen der Bibliothek (`docs/ENEMY_GUIDE.md` §3); wo die Tabelle
oben andere nennt, gelten die Daten. Zusätzlich verwendet: `rings` (Anzahl Ringe einer Ringwelle), `rotateEach` (° Drehung der
Lücken von Ring zu Ring), `zoneDuration` (s Lebensdauer der hinterlassenen Zone), `countCoop` / `spreadCoop` (ersetzen `count` /
`spread`, wenn zwei Spieler leben: `schweigen` legt zu zweit eine Zone je Spieler, solo zwei). Jede Stoßwelle trifft einen Spieler höchstens einmal
(`src/sim/ai/patterns/lib.ts`, `waveStep`). E-b18: `atTeleportFields` ist jetzt `ab_rift_brood`.

#### Neue Angriffe gewöhnlicher Gegner

Nur in der Ewigen Finsternis (`ngPlus`), Muster der Bibliothek (`docs/ENEMY_GUIDE.md` §3).

| Gegner | Angriff | Muster | Was sich ändert |
|---|---|---|---|
| Leerenklinge | `kreuzriss` „Kreuzriss“ | `cross` | schneidet vier Linien durch den Standort des Ziels |
| Kristallhüter | `klirren` „Klirren“ | `wave` | Schockring um sich mit drei Lücken (`gaps`, `gapDeg`, `gapShift`: keine Lücke zeigt auf das Ziel) |
| Schwerkraftweber | `truemmerschauer` „Trümmerschauer“ | `mortar` | vier Trümmer im Takt `stagger` |

`initialCd` = s bis zur ersten Verfügbarkeit nach dem Erscheinen. Alle Ansagen dauern mindestens 0,75 s; geprüft in `tests/unit/sim/ai/ngplus.test.ts`.

### c) Bossmechaniken

**E-c1 `ab_zwei_stimmen`** (Risswandler, Phase 1). `mechanicParams`: `turnInterval`, `turnTime`, `backDamageBonus`.
- Zustand `activeHalf` (Start: 1 = Klinge). Die Front der aktiven Hälfte zeigt zum Ziel; die andere Front zeigt 180°
  entgegengesetzt. Erlaubt sind Angriffe mit `half ∈ {0, activeHalf}`.
- Alle `turnInterval` s – oder sofort, wenn 3 s lang kein Angriff der aktiven Hälfte in Reichweite war – dreht sich der
  Boss in `turnTime` s um 180° (kein Angriff, die Bundringe blitzen auf), `activeHalf` wechselt, neues Ziel = der
  Spieler, der der neuen Front am nächsten steht.
- Treffer von Angreifern im rückwärtigen Halbkreis (Seite der inaktiven Hälfte) zählen × (1 + `backDamageBonus`).
- Solo: unverändert (Flanke in den `recover`-Fenstern).
- Arena-Zustand `ab_riss_ganz`: drei Teleportfeld-Paare aktiv, Platte intakt.

**Umgesetzt (E-c1):** `risswandler.ts`. Keine Abweichung.

**E-c2 `ab_gemeinsam_loesen`** (Risswandler, Phase 2) mit Phasenskript `ab_teilung`. `mechanicParams`:
`splitHpShare`, `splitWindow`, `splitReviveHpPct`, `splitReviveCast`, `splitSoloSharePct`, `splitMinDistance`,
`weaverRangeMin`, `weaverRangeMax`.
- `ab_teilung` (während `onEnter.duration`, unverwundbar): Die Boss-Entität wird zur **Klingenhälfte** (Modellvariante
  1). Eine zweite Instanz derselben BossDef entsteht als **Weberhälfte** (Variante 2) am Arena-Tag `half_b`, die
  Klingenhälfte springt zu `half_a` (≥ `splitMinDistance` m Abstand). Jede Hälfte erhält `splitHpShare` × die
  aktuellen Boss-LP als eigene MaxLP. Der Bossbalken zeigt beide Hälften als zwei Segmente.
- Angriffsfilter: Klinge `half ∈ {0, 1}`, Weber `half ∈ {0, 2}`; Cooldowns je Hälfte. Die Klingenhälfte jagt, die
  Weberhälfte hält `weaverRangeMin`–`weaverRangeMax` m Abstand.
- **Koop „Gemeinsam lösen“:** Fällt eine Hälfte auf 0 LP, stirbt sie nicht, sondern kniet (nicht anvisierbar,
  Countdown-Ring `splitWindow` s). Fällt die andere innerhalb des Fensters, sterben beide → Bosstod. Sonst richtet
  sich die kniende in `splitReviveCast` s mit `splitReviveHpPct` × ihrer MaxLP wieder auf. Beliebig oft; der Enrage
  begrenzt das.
- **Solo:** Schaden an einer Hälfte wird zu `splitSoloSharePct` zusätzlich auf die andere übertragen (ignoriert
  Rüstung/Resistenz, kein Krit, sichtbar als Seelenlinie). Die Fensterregel bleibt bestehen.
- Ist im Koop ein Spieler kampfunfähig, gilt die Solo-Regel, bis er wieder steht.
- Arena-Zustand `ab_riss_geteilt`: Das mittlere Teleportfeld-Paar (Glyphe 2) erlischt. Ein 2 m breiter Streifen
  `Cracked` zieht sich durch die Plattenmitte. Die Leerenlaternen flackern.

**Umgesetzt (E-c2):** `risswandler.ts`. **Abweichungen (Balance, in Bot-Kämpfen gemessen):** `splitWindow` 7 s statt 5 s, `splitReviveHpPct` 0,2
statt 0,3. Die zweite Hälfte ist ein eigener Körper derselben BossDef (`bosses.ts`).

**E-c3 `ab_ueber_kreuz`** (Spiegelzwilling, beide Phasen). `mechanicParams`: `crossDamageTakenPct`,
`crossReflectPct`, `crossReflectCapPct`, `crossReflectInterval`, `soloEchoDelay`, `soloEchoDmgPct`; aus `ai.params`: `shadowDistance`.
- Koop-Start: zwei Instanzen der BossDef, Z1 an Spieler 1 gebunden, Z2 an Spieler 2 (Modellvariante = Klasse des
  gebundenen Spielers). **Ein gemeinsamer LP-Vorrat** (BossDef.hp einmal skaliert); Phasen hängen am Vorrat.
- Jeder Zwilling zielt nur auf seinen Spieler und hält `shadowDistance` m Abstand (er spiegelt dessen seitliche
  Bewegung). Ausnahmen: `kreuzschnitt`, `tauschblick`.
- **Über Kreuz:** Schaden von Spieler i (auch Beschwörungen, DoTs, Zonen) am **eigenen** Zwilling Zi wird mit
  `crossDamageTakenPct` multipliziert, und `crossReflectPct` des ursprünglichen Treffers fällt als Seelenschaden auf
  den Spieler zurück – gedeckelt auf `crossReflectCapPct` × MaxLP je Treffer, höchstens ein Rückwurf je `crossReflectInterval` s, nie
  unter 1 LP. Schaden am Zwilling des Partners zählt voll.
- Lesbarkeit: Jeder Zwilling trägt die Spielerfarbe seines gebundenen Spielers als Bodenring.
- Ist ein Spieler kampfunfähig, verblasst sein Zwilling (kein Rückwurf, nur `spiegelhieb`/`spiegelschuss` mit +50 %
  Cooldown) und beschattet den Überlebenden mit. Nach der Wiederbelebung gilt wieder die Bindung.
- **Solo:** ein Zwilling plus sein **Echo**: Jeder Angriff des Zwillings wird `soloEchoDelay` s später von einer nicht
  anvisierbaren Silhouette am ursprünglichen Ort wiederholt, Schaden × `soloEchoDmgPct`. Kein Rückwurf.

**Umgesetzt (E-c3):** `twins.ts`. **Abweichungen:** Der Rückwurf ist auf 3 % MaxLP je Sekunde begrenzt – bei 0,25 s tötete er schnelle
Klassen. Beschwörungen und Schaden über Zeit am eigenen Zwilling heilen zur Hälfte zurück, ohne Rückwurf. Die Zielhilfe
überspringt das eigene Spiegelbild, solange der andere Zwilling in Reichweite ist (`registerAimBias`).

**E-c4 `ab_plattenbruch`** (Spiegelzwilling, Phase 2; ursprünglich `arena_hazard_cycle`). `mechanicParams`: `interval`, `warn`,
`duration`, `count`, `maxOccupied`, `maxOffPct`, `slabSafeRadius`.
Alle `interval` s bekommen `count` zufällige Bodenplatten der Arena (ihre `hz_shifting_arena`-Instanzen) `warn` s lang
die Kontur und sind dann `duration` s lang `Pit`. Nie Platten im Umkreis `slabSafeRadius` m um eine Spiegelplatte,
höchstens `maxOccupied` Platte mit Spieler darauf, nie mehr als `maxOffPct` der Plattenfläche gleichzeitig.

**Umgesetzt (E-c4):** `twins.ts`, Platten in `floor.ts`. **Abweichung:** eigene Mechanik – `arena_hazard_cycle` legt Explosionen, keine
Lücken. Zwei der 24 Platten liegen unter dem Eingang und schalten nie, es bleiben 22.

**E-c5 `ab_zweistimmig`** (Sereth, alle Phasen; aktiv nur während `schlussvers`). `mechanicParams`:
`crystalWindow`, `muteDuration`, `muteVulnBonus`, `soloEchoHold`, `crystalWanderMinDifficulty`,
`crystalWanderInterval`, `ngSoulPerHit`.
- Zwei `soul_crystal` an den Arena-Tags `crystal_l` / `crystal_r`. Außerhalb des Verses dunkel und inaktiv.
- Während des Verses sind sie geladen und **treffbar** (jeder Schadenstreffer eines Spielers zählt; der Hilfsgegner `ab_resonanzkristall` stirbt nie). Je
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
  2 s). Damit sie bezahlbar ist, gibt jeder Treffer auf einen geladenen Kristall +`ngSoulPerHit` Seelenenergie (1 s interne
  Abklingzeit). Solo-NG+: eigener Seelenakt, während ein Seelenecho an einem Kristall steht.

**Umgesetzt (E-c5):** `sereth.ts`. Keine Abweichung in den Regeln.

**E-c6 `ab_zitate`** (Sereth, Phase II und III). `mechanicParams`: `quoteMinGap`, `quoteAnnounceTime`.
- Die fünf Zitat-Angriffe (`params.quote` 1 Urdan, 2 Malgrath, 3 Oswin, 4 Ylvara, 5 Merek) bilden einen Beutel: jedes
  genau einmal in Zufallsfolge, dann neu mischen. Zwischen zwei Zitaten mindestens `quoteMinGap` s.
- Vor jedem Zitat `quoteAnnounceTime` s lang: Banner mit `EnemyAttackDef.name`, Audio-Stinger, und das Licht aus ihrem
  Riss nimmt die Farbe des zitierten Trägers an (Art-Anforderung A-39). Diese Zeit liegt **vor** dem Windup.
- Das Phasen-Banner der Phase II nutzt `onEnter.announce`. In Phase III gibt es keine Texte, nur Banner ohne Wort
  (Glyphe des Trägers).

**Umgesetzt (E-c6):** `sereth.ts`. Keine Abweichung.

**E-c7 `ab_kanzel_kippt`** (Sereth, Phase III) mit Phasenskript `ab_ketten_reissen`. `mechanicParams`:
`maxFallenPct`, `tiltInterval`, `respawnInvuln`, `minInnerSegments`.
- `ab_ketten_reissen` (während `onEnter.duration`): Die Ketten an den Tags `chain2` und `chain5` reißen
  (VFX `ab_chain_snap`), die Plattform kippt sichtbar (Kamera-Rollwinkel 3°, kein Einfluss auf die Sim).
- Die Mechanik führt Buch über die Segmente (stehend/gefallen, Flächenanteil nach Zellen) und erzwingt
  `maxFallenPct`. Rücksetzpunkt nach einem Sturz: Mittelpunkt des nächsten stehenden Segments, `respawnInvuln` s
  unverwundbar.
- Sie stellt sicher, dass `schwerkraftwechsel` mindestens alle `tiltInterval` s läuft (der Angriff hat Vorrang vor
  der Gewichtung, sobald sein Cooldown frei ist).
- Nach dem Enrage (`endloser_vers`, `segmentInterval`): alle 10 s fällt ein weiteres Segment, auch über
  `maxFallenPct` hinaus, bis nur noch das Mittelsegment und `minInnerSegments` innere Segmente stehen.
- Arena-Zustände der Kanzel:
  - `ab_kanzel_vers`: alle 17 Segmente intakt, sechs Ketten straff, Kristalle dunkel.
  - `ab_kanzel_stimmen`: nur Darstellung – die Segmentfugen beginnen magenta zu glimmen, Trümmer steigen, die
    Orgelpfeifen pulsieren in der Farbe des aktuellen Zitats.
  - `ab_kanzel_schweigen`: zwei Ketten gerissen, Fugen hell, `leerensturz` und `schwerkraftwechsel` freigegeben,
    Ambiente-Ton weg (nur Musik p3), das Licht von unten wird mit jedem gefallenen Segment stärker.

**Umgesetzt (E-c7):** `sereth.ts`, `segments.ts`. Der Kamera-Rollwinkel ist nur ein Ereignis für den Renderer.

### d) Gefahren-Skripte, Props, Welt-Skripte

Alle sechs Gefahren wirken auch auf Gegner (`affectsEnemies: true`). Felder aus `HazardInst`: `r` Radius bzw. halbe
Breite, `h` halbe Höhe, `dir` Richtung, `phase` siehe jeweils.

**E-d1 `ab_distortion`** → `hz_distortion` (Raumverzerrung). Kreis mit `HazardInst.r` zwischen `radiusMin` und
`radiusMax`. **`HazardInst.phase` wählt den Modus: 0 = langsam, 1 = schnell** (der Generator setzt ihn, der Renderer
liest ihn für die Kantenfarbe). Für alles, dessen Mittelpunkt in der Blase liegt, gilt ein Zeitfaktor `slowFactor`
(0,5) bzw. `fastFactor` (1,3): Bewegungstempo und Animationsgeschwindigkeit von Einheiten, Fluggeschwindigkeit von
Geschossen (`affectsProjectiles`), Ablauf von Abklingzeiten, Windup und Recover (`affectsCooldowns`) – von Spielern,
Beschwörungen **und** Gegnern. Status-Laufzeiten bleiben unberührt (`affectsStatusTimers = 0`). Beim Betreten und
Verlassen wird der Faktor über `blendTime` s linear überblendet. Zonen und Telegraphs, deren Zentrum in der Blase
liegt, ticken bzw. füllen sich mit demselben Faktor – die Zeitangabe im Telegraph bleibt damit ehrlich.

**Umgesetzt (E-d1):** `bubbles.ts`. **Abweichung:** Ein laufendes Windup behält sein Tempo – so lügt die Zeitangabe am Boden nie. Zonen
ticken unverändert.

**E-d2 `ab_gravity_shift`** → `hz_gravity_shift` (Schwerewechsel). Eine Instanz gilt für den ganzen Raum. Erster
Wechsel nach `firstDelay` s Kampfzeit, danach alle `intervalMin`–`intervalMax` s (Zufall über die Raum-Rng).
Ablauf: Pfeil am Boden für `warn` s → `duration` s lang werden alle Einheiten mit `pullSpeed` m/s in Pfeilrichtung
verschoben (additiv; Wände halten auf; an `hz_void_edge` trägt der Zug hinaus). Richtung: eine von `directions`
(8), mit Wahrscheinlichkeit `towardEdgeBias` die Richtung zur nächstgelegenen Leerenkante vom Raumschwerpunkt der
Spieler aus, sonst zufällig; nie zweimal dieselbe. Faktoren: fliegende Gegner × `flyingFactor`, Bosse ×
`bossFactor` (0), Spieler mit Flag `gravity_resist` × 0,5. Geschosse nicht (`affectsProjectiles = 0`). Außerhalb des
Kampfes ruht die Gefahr. Wetter `gravity_storm` halbiert das Intervall. Wird ein `ab_gravity_pylon` zerstört: laufender
Zug endet sofort, `pylonSuppress` s kein neuer Wechsel (Skript `ab_pylon_suppress`).

**Umgesetzt (E-d2):** `gravity.ts`. Keine Abweichung.

**E-d3 `teleporter`** (generisch) → `hz_teleport_field`. Zwei Instanzen mit **gleichem ganzzahligem
`HazardInst.phase`** (Glyphenindex 0 bis `glyphs` − 1) bilden ein Paar. Betritt der Mittelpunkt einer Einheit den Kreis
(`radius`), steht sie am Partnerfeld, `exitOffset` m in ihrer Laufrichtung versetzt, Blick und Tempo bleiben
(`keepFacing`). Danach ist das Paar für diese Einheit `lockout` s gesperrt. Gegner benutzen Felder (`enemiesUse`):
Liegt der Weg über ein Paar um ≥ 30 % kürzer, nimmt ein Gegner ihn mit Wahrscheinlichkeit `enemyUseChance`. Geschosse
nicht (`projectiles = 0`). Kanalisierende/verwurzelte Einheiten werden nicht versetzt. Bosse nur über
`ab_riftfield_jump`.

**Umgesetzt (E-d3):** gemeinsames Skript `teleporter` (`src/sim/world/hazard_scripts.ts`), Instanzen in `gen/hazards.ts`. **Abweichung:** Gegner
planen keinen Weg über ein Paar; wer hineinläuft, nimmt es mit `enemyUseChance`.

**E-d4 `ab_shifting_floor`** (ursprünglich `tile_toggle`) → `hz_shifting_arena` (Wechselnder Boden). Jede Instanz ist ein Segment (rect).
Zyklus je Segment, versetzt über `HazardInst.phase`: an für `onMin`–`onMax` s → Kontur `warn` s → aus für
`offMin`–`offMax` s (Zellen werden `offTile` = `Pit`) → `returnWarn` s Schimmer → wieder an. Nie mehr als `maxOffPct`
der Segmentfläche eines Raums gleichzeitig aus; Segmente unter Interaktionsobjekten, Ausgängen und Spawns schalten
nie (`neverUnderInteractables`). Wer beim Ausschalten darauf steht, stürzt (Regel E-d5). Im Bossraum des
Spiegelzwillings steuert `ab_plattenbruch` die Instanzen, ihr Eigenzyklus ist dort aus.

**Umgesetzt (E-d4):** `floor.ts`. **Abweichung:** eigenes Skript, weil `tile_toggle` Sturz, Rückkehr-Schimmer und die Flächengrenze nicht
kennt. In Herausforderungsräumen dürfen 40 % aus sein. Platten, auf denen ein fester Prop steht, entfallen beim Bauen.

**E-d5 `ab_void_edge`** → `hz_void_edge` (Leerenkante). Der Generator legt Instanzen entlang aller `Pit`-Grenzen ohne
Wand. Normale Bewegung endet an der Kante (`forcedOnly = 1` – `Pit` blockiert Laufen wie üblich). **Erzwungene**
Bewegung trägt hinüber: Rückstoß, Sog/Zug, Schwerewechsel, `wave`-Mitnahme, eigener Dash **nicht**. Sturz: Spieler
verlieren `fallDamagePct` × MaxLP (Schatten, nicht tödlich unter 1 LP), erscheinen nach `respawnDelay` s am letzten
sicheren Standpunkt (≥ 2 m von der Kante) und sind `respawnInvuln` s unverwundbar. Gegner sterben
(`enemyFallKills`; XP und Loot normal, Loot erscheint am Kantenpunkt). Elite: `eliteFallDamagePct` × MaxLP und
Rücksetzen statt Tod. Bosse und Siegelwächter sind immun (`bossImmune`), fliegende Gegner ebenfalls
(`flyingImmune`). Der Kettenschlepper ist erst unter `ai.params.edgePushHpBelow` hinausstoßbar. Darstellung: dünne
helle Kantenlinie (`edgeGlowWidth` m).

**Umgesetzt (E-d5):** `void.ts`, Rückstoß über die Kante per `registerPushStopHook`. **Abweichungen:** eine Instanz je Raum statt einer je
Kante. Wer gegen die Kante gezogen wird, rutscht erst nach einer Drittelsekunde ab. Beute treibt auf festen Boden zurück.

**E-d6 `ab_echo_zone`** → `hz_echo_zone` (Echozone). Kreis (`HazardInst.r` zwischen `radiusMin` und `radiusMax`),
Mittelpunkt an einer `ab_echo_bell`. Jeder Angriff,
dessen **Ursprungseinheit beim Auslösen** in der Zone steht – Spielerfähigkeit (Grundangriff, Skill, Ultimate;
`affectsPlayers`) wie Gegnerangriff –, wird `echoDelay` s später als Echo wiederholt: gleiche Position, Richtung und
Geometrie wie beim Original, Schaden × `echoDmgPct`, keine Kosten, kein Cooldown, keine Ressourcen-/Seelenenergie-
Erzeugung. Echos wenden keine Status an (`echoesStatus = 0`) und erzeugen kein weiteres Echo (`echoOfEcho = 0`).
Deckel: `maxEchoesPerUnitPerSec`. Gegner-Echos zeigen ihren Telegraph während der `echoDelay` s (Magenta-Kante).
Bewegungsfähigkeiten und Beschwörungen werden nicht wiederholt.

**Umgesetzt (E-d6):** `bubbles.ts`, `ghost.ts`. **Abweichung:** Gegnerangriffe wiederholt eine Silhouette vollständig. Spielertreffer werden
am Trefferort wiederholt (halber Schaden im kleinen Kreis), nicht als ganze Fähigkeit.

**E-d7 Prop-Eigenschaften.** `PropDef` kann Verhalten nicht ausdrücken; bis der Vertrag ein Feld bekommt (Vorschlag:
`PropDef.tags?: string[]`), steht es in `AB_PROP_TRAITS` (`world/abgrund/props.ts`):
- `ab_mirror_slab` → `reflect_projectiles`: Geschosse **beider** Seiten prallen ab (Einfallswinkel = Ausfallswinkel),
  wechseln dabei nicht die Fraktion, behalten Schaden und Restlebensdauer. `resonance_cover`: zählt als Deckung für
  `ab_mirror_resonance`.
- `ab_chain_bridge` → `walkable_deco`: Radius 0, liegt auf `Bridge`-Zellen.
- `ab_echo_bell` → `marks_echo_zone`: steht im Zentrum jeder `hz_echo_zone`.
- `ab_gravity_pylon` → `gravity_anchor`: nur in Räumen mit `hz_gravity_shift`.
- `ab_void_lantern`, `ab_rift_tear`, `ab_crystal_spire` → Lichtquelle (A-Teil).

**Umgesetzt (E-d7):** `mirrors.ts` (Spiegelplatten), `gen/hazards.ts` (Glocken, Pylone). Keine Abweichung.

**E-d8 Zerstörbare Props.** `onDestroy` von Props mit `explodes: true` trifft **alle Fraktionen** im Radius (Spieler,
Gegner, Beschwörungen); `target: 'aoeSelf'` meint „um das Prop“. `ab_crystal_cluster`: 10 % MaxLP physisch + Blutung,
r 2 m. `ab_song_pipes`: `silence` 2 s, r 3 m. Prop-LP skalieren wie bei generischen Props mit der Raumstufe.

**Umgesetzt (E-d8):** gemeinsame Prop-Engine, Daten in `world/abgrund/props.ts`; die LP wachsen mit der Gegnerstufe des Raums.

**E-d9 Welt-Skripte.**
- `ab_pylon_suppress` (EffectOp-Skript, Args `duration`): siehe E-d2.
- `ab_mod_gravity_storm` (`mod_ab_schwerkraftsturm`; Params `intervalMul`, `pullSpeedMul`, `everyCombatRoom`): Jeder
  Kampf-/Elite-/Herausforderungsraum erhält eine `hz_gravity_shift`-Instanz (falls nicht vorhanden); Intervall ×
  `intervalMul`, Zug × `pullSpeedMul`. In Gebieten ohne Leerenkanten zieht es nur.
- `ab_mod_echo` (`mod_ab_hallende_leere`; Params `echoDelay`, `enemyEchoPct`, `playerEchoPct`, `bossAttacks`): wie
  eine raumweite Echozone, aber mit getrennten Prozentsätzen für Gegner und Spieler; `bossAttacks = 1` schließt
  Bossangriffe ein (außer Arena-Zaubern und Enrage).

**Umgesetzt (E-d9):** `gravity.ts`, `modifiers.ts`, `bubbles.ts`. Keine Abweichung außer E-d6.

**E-d10 Segen.** Zwei Dinge brauchen Engine-Unterstützung: (1) `EffectOp knockback` mit **negativer** `force` zieht zum
Bezugspunkt (`boon_ab_implosion`); (2) Flag `gravity_resist` halbiert erzwungene Bewegung aus `hz_gravity_shift`,
`ab_gravity_flip` und Sog-Mustern (`boon_ab_schwerelos`). `duoWith`: `boon_ab_zweistimmig` ↔ `boon_ab_kanon`.
Segen des Gebiets erscheinen an Schreinen im Abgrund mit doppeltem Gewicht (Tag `abgrund`).

**Umgesetzt (E-d10):** negative `force` und `duoWith` in der gemeinsamen Engine, `gravity_resist` in `gravity.ts` und `patterns.ts`. Das
doppelte Gewicht an Schreinen steht in `RegionDef.shrineBoons` (`rollBoons`).

**E-d11 Zonen-Tag `no_soul_act`.** Wer in einer Zone mit diesem Tag steht (`ab_stillezone`), kann keinen Seelenakt
auslösen; der Knopf ist ausgegraut. Ein Seelenakt des Partners außerhalb der Zone bleibt möglich, eine Resonanz nicht.

**Umgesetzt (E-d11):** `modifiers.ts` (`soulActLock`). Keine Abweichung in der Regel.

**E-d12 Zweite Ambiente-id.** Ist `seal_6_restored` gesetzt, spielt der
Abgrund `ambient_ab_stille` (Export `AB_AMBIENCE_AFTER_SEAL`) statt `ambient_ab`.

**Umgesetzt (E-d12):** `RegionDef.ambienceAfter`; die Expedition meldet die id in `RunState.expedition.ambience` (auch wenn das
Siegel erst im laufenden Lauf gesetzt wird), der Audio-Director spielt sie. Ohne Datei bleibt `ambient_ab`.

### e) KI-Bedarf je Gegner über den Archetyp hinaus

Gemeinsame Params: `aggroRange` (m), `preferredRange` / `fleeRange` (Fernkämpfer halten den ersten Abstand und
weichen unter dem zweiten zurück), `strafe` (1 = seitliches Pendeln zwischen Schüssen).

| # | Gegner | Zusätzlicher Bedarf |
|---|---|---|
| E-e1 | `ab_splitterling` (chaser) | `surround = 1`: verteilt sich im Kreis um das Ziel statt hintereinander anzustehen. `hopRange`: nutzt `splittersprung` nur, wenn das Ziel 2,5–5 m entfernt ist. Generation 1 (nach `ab_split`) hat kleineres Modell und teilt sich nicht. Meidet Leerenkanten nicht – er lässt sich hinausstoßen. |
| E-e2 | `ab_leerenklinge` (chaser) | Eröffnet mit `blinzelhieb`, wenn 2,5–6,5 m entfernt, danach Nahkampf. `blinkSlowFactor` siehe E-a1. |
| E-e3 | `ab_kristallhueter` (guardian) | **Frontspiegel:** Spielergeschosse, die im Frontbogen `reflectArc`° auftreffen, werden zurückgeworfen (Richtung zum Schützen, Tempo × `reflectSpeedMul`, Schaden × `reflectDmgPct`, jetzt gegnerisch, rot markiert). Strahlen, Flächen und Nahkampf nicht. Dreht sich nur mit `turnRate`°/s zum Ziel (Flanken möglich). Hält sich im Umkreis `guardRadius` m um den verletzlichsten Verbündeten (Beschwörer > Magier > Schütze) und stellt sich zwischen ihn und die Spieler. |
| E-e4 | `ab_echoschuetze` (kiter) | Bleibt nach einem Schuss bis zum Echo (`echoDelay`) nicht in der eigenen Bahn stehen und zieht seitlich weg. `bogenhieb` nur als Notwehr unter 1,8 m. |
| E-e5 | `ab_implosionskeim` (bomber) | Schwebt (ignoriert Pits). Tempo × `nearSpeedMul` innerhalb `nearRange`. Stoppt bei `armRange` und beginnt `implosion`; der Puls des Modells wird mit der Nähe schneller (Animationstempo = f(Abstand)). Sucht die Nähe anderer Keime nicht aktiv. |
| E-e6 | `ab_schwerkraftweber` (caster) | Schwebt. **Unterbrechung:** erleidet sie während eines Windups Schaden ≥ `interruptPct` × MaxLP oder harte Kontrolle, bricht der Zauber ab und sie taumelt `interruptStagger` s. Wählt `umkehr`, wenn ein Spieler < 5 m steht **und** eine Leerenkante hinter ihm liegt (sonst halbes Gewicht). Legt `schwerefeld` bevorzugt so, dass der Sog von der Kante weg zieht – der Druckschaden ist die Gefahr, nicht der Sturz. |
| E-e7 | `ab_spaltrufer` (summoner) | Hält sich hinter Verbündeten (`hideBehindAllies`) und in `stayNearRift` m zu seinen Rissen. Höchstens zwei Risse (`cap`). `versetzen` hat Vorrang, sobald ein Spieler < 4,5 m ist. |
| E-e8 | `ab_spaltriss` (turret, Hilfsgegner) | Unbeweglich, nicht verschiebbar, keine Kollision mit Einheiten. Erster Spawn nach `firstSpawnDelay` s. Stirbt sein Rufer, schließt er sich nach `orphanLifetime` s. Zählt nicht für „Raum geräumt“. |
| E-e9 | `ab_nachbild` (assassin) | **Modell = Klassen-Rig des jeweils anderen Spielers** in Magenta-Silhouette (`mimicPartner`; Rückfall: generische Doppelgestalt). Zielwahl wie Assassine. Nach jedem Schlag `fadeAfterStrike` s halb durchsichtig und nicht anvisierbar. **Zerreißen:** Treffen es beide Spieler innerhalb `tearWindow` s, erleidet es `tearDamagePct` × MaxLP (stirbt). Solo: zwei **verschiedene** Fähigkeiten desselben Spielers innerhalb des Fensters. Nutzt den Positionsverlauf aus E-a4. |
| E-e10 | `ab_kettenschlepper` (charger) | Rückstoß gegen ihn × (1 − `knockbackResist`). Über `hz_void_edge` nur unter `edgePushHpBelow` LP stoßbar; endet sein `kettenansturm` dann an einer Kante, taumelt er dort `edgeStagger` s (das Fenster zum Hinausstoßen). Nach `kettenschwung` 2 s offen (`recover`). Kombiniert `kettenwurf` → `aufschlag` über `chain` (E-12), der Aufschlag behält sein volles Windup. |
| E-e11 | `ab_mb_risswandler` (boss) | Modell mit drei Varianten (ganz / Klingenhälfte / Weberhälfte). Mechaniken c1, c2. Nutzt Teleportfelder nur über `risssprung`. |
| E-e12 | `ab_mb_spiegelzwilling` (boss) | Zwei Instanzen, gemeinsamer LP-Vorrat, Modell = Klassen-Rig des gebundenen Spielers. Liest die Grundangriffs-Art (`mirror`) und den Dash des Spielers (E-a9). |
| E-e13 | `boss_stimme_der_leere` (boss) | Schwebt und bleibt innerhalb `hoverRadius` m um das Tag `boss`; läuft nie Spielern nach. Wechselt alle `retargetInterval` s das Hauptziel. Steht für `zitat_frost` zum Ziel gedreht. Nicht verschiebbar, immun gegen Sturz. |

Bibliotheksnamen in den Daten: `aggro` (Aggro-Reichweite, m), `min` / `max` (Abstand, den Fernkämpfer halten),
`protectRadius` (m, Umkreis des Beschützers), `blockArc` / `blockReduce` (° Frontbogen des Hüters und Anteil, den er dort
abfängt), `rushRange` / `rush` (m, Tempofaktor des Keims in der Nähe). Sie ersetzen `aggroRange`, `preferredRange`, `fleeRange`,
`guardRadius`, `nearRange` und `nearSpeedMul`.

**Umgesetzt (E-e1 … E-e13):** `enemies.ts` (Gegner), `mirrors.ts` (Frontspiegel), `risswandler.ts`, `twins.ts`, `sereth.ts` (Bosse).
Obergrenzen (höchstens ein Kettenschlepper und ein Spaltrufer je Welle, fünf Keime, Nachbilder zwei / solo eines gleichzeitig)
stehen in den Gegnerdaten (`EnemyDef.spawnLimit`), höchstens zwei Gegnertypen je Raum auf den Ebenen 1–2 in
`RegionDef.earlyRooms`; „nie als Erster“ des Kristallhüters in `enemies.ts`. **Abweichungen:** Das Puls-Tempo des Keims und die Modellvarianten (E-e9, E-e11, E-e12) sind Sache des Renderers.
Zurückgeworfene Geschosse des Hüters sind gedeckelt. E-e8: Der Riss ist `passive` (zählt nicht, hält keine Tür zu).

### f) Raumgenerator `gen_abgrund`

**E-f1 Grundregeln.** Zellen 1 m. Der Abgrund hat – außer in der Spiegelhalle – **keine Außenwände**: Der Rand jedes
Raums ist `Pit`, die Grenze trägt `hz_void_edge`. Verwendete Kacheln: `Floor` (schwarzer Kristallboden), `FloorAlt`
(Palastpflaster, Kettenstahl, Spiegelplatten), `Pit` (das Nichts), `Bridge` (Kettenbrücken), `Cracked` (bröckelnde
Kanten), `Wall` (nur Spiegelhalle und einzelne Ruinenmauern), `Ice` (nur Spiegelhalle: polierte Spiegelbahnen).
`Water`, `Sand`, `Lava` kommen nicht vor. Jeder Raum: Spawns auf festem Boden ≥ 4 m von jeder Kante; Start und
Ausgang zu Fuß **oder** über höchstens zwei Übergänge (Brücke/Teleportpaar) verbunden; ≥ 55 % der Raumfläche
begehbar; kein begehbarer Bereich schmaler als 3 m (Brücken ≥ 2 m). Gegner erscheinen nie näher als 3 m an einer Kante.

**Umgesetzt (E-f1):** `gen/site.ts`, `gen/build.ts`, `gen/ways.ts`, `gen/hazards.ts`. **Abweichungen:** Inselthemen liegen unter 55 % begehbarer
Fläche – sonst wären es keine Inseln. Gegner erscheinen so weit von der Kante, wie der Raum es zulässt; auf schmalen
Kettengliedern sind das weniger als 3 m.

**E-f2 Themenwahl je Etappe.** Etappe 1: `ab_rand` 60 %, `ab_schwebende_ruinen` 40 %. Etappe 2: `ab_kettengrube` 45 %,
`ab_schwebende_ruinen` 25 %, `ab_spiegelhalle` 30 % (erst ab Ebene 4). Etappe 3: `ab_kanzel` 50 %, `ab_spiegelhalle`
25 %, `ab_kettengrube` 25 %. Freie Expedition: alle außer `ab_kanzel` gleich gewichtet, `ab_kanzel` 10 %.

**Umgesetzt (E-f2):** `gen/themes.ts` (`themeMix`). Vor Ebene 4 teilen sich in Etappe 2 Kettengrube (65) und Ruinen (35) den Anteil der Spiegelhalle.

**E-f3 `ab_rand` – Der Rand.** 36–48 × 24–32. Eine zusammenhängende Bodenmasse (60–70 % der Fläche) an der Süd- und
Westseite, nach Nordosten bricht sie mit gezackter Kante ins `Pit` ab. Zwei bis drei Terrassenbänder aus `FloorAlt`
(Palastpflaster) parallel zur Kante. Entlang der Abbruchkante 5–8 % `Cracked`-Zellen. Ein bis zwei vorgelagerte
Schollen (6–9 m), per `Bridge` (2 × 4–6 m) verbunden – dort liegen Truhen und Schreine. Gefahren: `hz_void_edge`
ringsum; 0–1 `hz_distortion` (immer langsam) ab Ebene 3; **kein** Schwerewechsel in Etappe 1 außer bei Wetter
`gravity_storm`. Props: `ab_crystal_spire`, `ab_crystal_cluster` (2–4), `ab_ruin_wall_tilted`, `ab_stair_fragment`,
`ab_statue_inverted`, `ab_void_lantern` (3–5), `ab_floating_rock` und `ab_debris_drift` jenseits der Kante,
`ab_chain_link_giant` als Hintergrund im Pit.

**Umgesetzt (E-f3):** `gen/rand.ts` mit drei Kompositionen: `abbruch`, `landzunge`, `terrassen`.

**E-f4 `ab_schwebende_ruinen` – Schwebende Ruinen.** 40–52 × 28–40. Drei bis fünf Inseln (unregelmäßige Vielecke,
8–14 m Durchmesser, `Floor` mit `FloorAlt`-Mosaikresten) im `Pit`. Verbindungen: `Bridge` (2–3 m breit, 4–8 m lang,
mit `ab_chain_bridge` belegt) und ein bis drei `hz_teleport_field`-Paare (Felder auf verschiedenen Inseln, ≥ 3 m von
der Kante, gleiche Glyphe). Jede Insel hat mindestens eine Brücke; Teleportpaare sind Abkürzungen, nie der einzige Weg
zum Ausgang. Gefahren zusätzlich: 1–2 `hz_distortion` (60 % langsam, 40 % schnell), ab Etappe 2 ein
`hz_gravity_shift` mit 50 %. Props: `ab_ruin_arch_floating` (auf Inselmitte, hoch), `ab_ruin_wall_tilted`,
`ab_stair_fragment`, `ab_crystal_cluster`, `ab_void_lantern` an Brückenköpfen, `ab_rift_tear` neben Teleportfeldern,
`ab_bundring_pile` (höchstens einer je Raum), `ab_debris_drift`.

**Umgesetzt (E-f4):** `gen/ruinen.ts` mit drei Kompositionen: `archipel`, `prunksaal`, `wendel`.

**E-f5 `ab_kettengrube` – Kettengrube.** 28–36 × 36–40 (hochkant). Begehbar sind **Kettenglieder**: ovale Ringe aus
`FloorAlt` (außen 12 × 7 m, Loch 6 × 2,5 m `Pit` in der Mitte), abwechselnd um 90° gedreht und an den
Überlappungen mit `Bridge` verbunden; an beiden Enden ein **Ankerring** (runde `Floor`-Plattform r 5 m). Zwei
parallele Ketten mit ein bis zwei Querbrücken. Gefahren: `hz_void_edge` überall; **immer** ein `hz_gravity_shift`;
auf Ankerringen 20 % der Fläche als `hz_shifting_arena`-Segmente (Keile); 0–1 `hz_distortion`. Props:
`ab_anchor_ring` (Mitte der Ankerringe), `ab_gravity_pylon` (1–2, auf Ankerringen, gut erreichbar),
`ab_chain_link_giant` (hoch, an den Kettenrändern als Sichtschutz), `ab_void_lantern`, `ab_floating_rock`. Dunkelheit
0,25.

**Umgesetzt (E-f5):** `gen/kette.ts` mit drei Kompositionen: `doppelkette`, `kreuzung`, `schlaufe`.

**E-f6 `ab_spiegelhalle` – Spiegelhalle.** 32–40 × 24–28. Der einzige geschlossene Raumtyp: `Wall` ringsum
(Kristallspiegel). Boden als Raster aus 4 × 4-m-Platten (`FloorAlt`), darunter `Pit`; 30–40 % der Platten sind
`hz_shifting_arena`-Segmente. Ein bis zwei 2 m breite `Ice`-Bahnen (≤ 8 % der Fläche). 4–8 `ab_mirror_slab` frei im
Raum (werfen Geschosse zurück), `ab_mirror_broken` als niedrige Deckung. 1–2 `hz_echo_zone` (r 3,5–5 m) mit
`ab_echo_bell` im Zentrum, nie über Schaltsegmenten. Kein Schwerewechsel, keine Leerenkante außer an ausgeschalteten
Platten. Helligkeit: hellster Raumtyp des Gebiets.

**Umgesetzt (E-f6):** `gen/halle.ts` mit drei Kompositionen: `achse`, `vierung`, `kabinett`. **Abweichung:** Durch Einrichtung und Deckung
schalten in Kampfräumen weniger als 30 % der Platten. `Ice` gibt es auch im Kristallrätsel.

**E-f7 `ab_kanzel` – Die Kanzel.** 30–40 × 30–40, nur Etappe 3. Drei bis vier hängende Rundplattformen (r 6–10 m,
`Floor`, Außenring `FloorAlt`), verbunden durch `Bridge`. `ab_pulpit_rail` deckt 30–40 % der Plattformränder ab
(blockiert Rückstoß über die Kante an dieser Stelle – das Geländer ist die Sicherheit, die der Bossarena fehlt).
`ab_song_pipes` in Gruppen (2–3, zerstörbar), `ab_statue_inverted`, `ab_void_lantern`. Gefahren: `hz_void_edge`,
`hz_gravity_shift` (immer), 1 `hz_echo_zone` oder 1 `hz_distortion` (schnell), auf der größten Plattform
`hz_shifting_arena`-Keile.

**Umgesetzt (E-f7):** `gen/kanzel.ts` mit drei Kompositionen: `chor`, `aufgang`, `gegenchor`.

**E-f8 Licht, Dunkelheit, Wetter.** `RoomLayout.darkness` 0, Kettengrube 0,25. Lichter (`LightInst`): je
`ab_void_lantern` Magenta `0xc04fd0`, Intensität 1,4, Radius 6, `flicker` 0,15; je `ab_rift_tear` Violett `0x7a4fd0`,
0,8, Radius 4; je Teleportfeld `0xc04fd0`, 0,6, Radius 3; Resonanzkristalle Seelencyan `0x6fe3e1` nur geladen.
Wetter: `void_drift` 55 %, `echo_rain` 20 %, `gravity_storm` 15 % (nicht in Etappe 1, Ebenen 1–3; halbiert das
Intervall von `hz_gravity_shift`, fügt in Räumen ohne die Gefahr eine Instanz hinzu), `stillness` 10 % (immer in
Story-, Rast- und Schreinräumen; 40 % nach `seal_6_restored`).

**Umgesetzt (E-f8):** `gen/build.ts` (`WEATHER_AFTER` nach `seal_6_restored`), `gen/themes.ts`.

**E-f9 Staging je Raumtyp.**
- `start`: Terrasse am Rand (Thema `ab_rand` bzw. Ankerring/Plattform), `campfire` + `banner`, kein Gegner, keine Gefahr.
- `combat`: Themenlayout wie oben; Gegnerbudget in zwei bis drei Wellen, Welle 2 über Teleportfelder/Risse (VFX
  `ab_rift_open`), nie aus dem Pit.
- `elite`: runde Hauptinsel r 9–11 m, genau eine Gefahr zusätzlich zur Kante (Etappe 1 Verzerrung, Etappe 2
  Schwerewechsel + `ab_gravity_pylon`, Etappe 3 Echozone).
- `treasure`: kleine Scholle hinter einer Brücke, `chest`/`chest_rich` zwischen zwei `ab_crystal_spire`; 30 %: Brücke
  aus `Cracked`.
- `merchant`: geschützte Ruinennische (drei `ab_ruin_wall_tilted`), `ab_void_lantern`, keine Gefahren.
- `event`: Insel mit `altar` bzw. Objekt des Ereignisses im Zentrum, `ab_statue_inverted` als Rahmen.
- `shrine`: `shrine` auf einem Ankerring, sechs `ab_void_lantern` im Kreis, Wetter `stillness`.
- `secret`: Insel ohne sichtbare Brücke; Zugang über ein Teleportfeld mit eigener Glyphe, das hinter einer
  `secret_wall` (Spiegel) liegt.
- `challenge`: Spiegelhalle-Layout mit dauerhaft laufendem Plattenzyklus (`maxOffPct` 0,4) oder Kettenglied mit
  Schwerewechsel im 12-s-Takt.
- `rest`: `campfire_rest` + `fountain` auf fester Terrasse, Geländer ringsum, keine Kante erreichbar.
- `puzzle` (Seelenrätsel): zwei Inseln, je eine `plate`; die Platten halten gemeinsam eine `Bridge` aus Licht zur
  Truheninsel (Solo: Seelenecho hält eine Platte 20 s). Variante Spiegelhalle: zwei `soul_crystal`, die über
  `ab_mirror_slab`-Reflexion gleichzeitig getroffen werden müssen.
- `story`: siehe E-f10.
- `miniboss` / `boss`: Arenen E-f11 bis E-f13.

**Umgesetzt (E-f9):** `gen/calm.ts`, `gen/elite.ts`, `gen/build.ts`. **Abweichungen:** Ruhige Räume in der Spiegelhalle benutzen das
Ruinen-Bild. Im Rastraum steht `campfire_rest` allein, ohne `fountain`. Die Kristalle des Rätsels werden direkt geschlagen, nicht
über Spiegelplatten. Die Lichtbrücke ist das Tor des Raums: `Pit`-Zellen, die beim Öffnen `Bridge` werden
(`src/sim/expedition/passages.ts`).

**E-f10 Story-Stagings** (`StoryBeatDef.staging` des Story-Pakets).
- `echo_bridge` (`sb_ab_1`): eine einzige lange `Bridge` (3 × 24 m) über dem Pit zwischen zwei Terrassen, darüber eine
  raumlange Echozone (nur Darstellung, kein Kampf), fünf `ab_echo_bell` am Geländer. Tags `beat`, `chor`.
- `floating_ruin` (`sb_ab_2`): eine Insel mit `ab_ruin_arch_floating`, darunter `memory_echo`; `ab_bundring_pile`
  daneben. Tags `beat`, `memory`.
- `chain_pit` (`sb_ab_3`): Ankerring mit Blick in die Grube: sechs straffe `ab_chain_link_giant` im Hintergrund,
  die siebte schlaff, ihr Ende ragt als begehbares Kettenglied in den Raum; `lore_tablet` am Bruch. Tags `beat`,
  `chain7`.
- `mirror_hall` (`sb_ab_4`): Spiegelhalle ohne Gefahren, ein raumhoher Spiegel an der Nordwand (Tag `mirror`),
  `npc_spot` davor (Liora). Tags `beat`, `mirror`.
- `pulpit_void` (`sb_ab_5`): Vorplattform der Kanzel mit Geländer, Kettenbrücke nach Norden zur Arena (gesperrt bis
  zum Ende des Beats), Blick auf die Kanzel. Tags `beat`, `boss_view`.
- `pulpit_void_after` (`sb_ab_6`): die Bossarena im Endzustand (gefallene Segmente bleiben gefallen), Wetter
  `stillness`, kein Ambiente. Tags `beat`, `boss`, `seal`.

**Umgesetzt (E-f10):** `gen/story.ts`, `sb_ab_6` in `gen/arenas.ts`. Dazu vier Bühnen für Ereignisräume.

**E-f11 Arena `arena_risswandler`.** 34 × 30. Schwebende Ruinenplatte: unregelmäßiges Achteck 28 × 24 m aus `Floor`,
ein Mosaikring `FloorAlt` (r 6–7 m um die Mitte), ringsum `Pit` mit `hz_void_edge`. Drei `hz_teleport_field`-Paare
(r 1,2 m): Glyphe 0 West ↔ Ost (je 10 m von der Mitte), Glyphe 1 Nord ↔ Süd (je 8 m), Glyphe 2 Nordwest ↔ Südost
(je 4 m; erlischt in Phase 2). Props: zwei `ab_ruin_arch_floating` am Nordrand (außerhalb der Lauffläche), vier
`ab_void_lantern` an den Diagonalen (10 m), ein `ab_bundring_pile` in der Mitte. Keine Deckung. Tags: `center`,
`boss` (Mitte), `half_a` (5 m westlich), `half_b` (5 m östlich), `tp_0a` … `tp_2b`. Spawns am Südrand.
Zustände: `ab_riss_ganz`, `ab_riss_geteilt` (c1, c2).

**Umgesetzt (E-f11):** `gen/arenas.ts`. **Abweichung:** 36 × 34 statt 34 × 30 (Rand zum Fallen und Platz für die Kulisse).

**E-f12 Arena `arena_spiegelzwilling`.** 36 × 26, Spiegelhalle mit `Wall` ringsum. Boden: Raster aus 6 × 4 Platten zu
5 × 5 m (`FloorAlt`), zwischen Wand und Raster 1 m `Floor`-Umlauf (schaltet nie). Jede Platte ist eine
`hz_shifting_arena`-Instanz (rect, `r` = `h` = 2,5) ohne Eigenzyklus. Vier `ab_mirror_slab` bei (±8, ±5) m um die
Mitte, quer zur Verbindung zur Mitte gestellt. Tags: `center`, `boss`, `twin_a` (Nordmitte, 9 m), `twin_b`
(Südmitte, 9 m), `echo` (`soul_crystal`, nur solo, 3 m östlich der Mitte). Spawns an der Westwand.
Zustände: `ab_spiegel_heil` (Platten fest, Wandspiegel intakt), `ab_spiegel_bruch` (Wandspiegel gesprungen –
Darstellung –, `arena_hazard_cycle` aktiv, Licht flackert).

**Umgesetzt (E-f12):** `gen/arenas.ts`. **Abweichung:** 44 × 34 statt 36 × 26, damit die Halle nicht als leeres Rechteck wirkt:
gestuft gebrochene Ecken, halbrunder Vorraum (West, Spawns) und Chor (Ost, Ausgang), je drei Kapellen in den Längswänden mit
Pfeilern dazwischen, Sonnenmosaik im Boden. Das Plattenraster, die vier Spiegelplatten und alle Abstände zur Mitte sind
unverändert. Alle 24 Platten schalten; Vorraum, Chor und Kapellen schalten nie.

**E-f13 Arena `arena_stimme_der_leere`.** 40 × 40, Mittelpunkt (20, 20). Die Kanzel: achteckige Kristallplattform,
Umkreisradius 17 m, `Floor`; ringsum `Pit` mit `hz_void_edge`, **kein Geländer, keine Deckung**.
- **Segmentmodell (17 Segmente):** Mittelsegment = Achteck r < 5 m (fällt nie). Innerer Ring 5–11 m: acht Keile
  `seg_i0` … `seg_i7` zu je 45°, `seg_i0` beginnt bei 0° (Osten), Zählung gegen den Uhrzeigersinn. Äußerer Ring
  11–17 m: acht Keile `seg_o0` … `seg_o7`, um 22,5° versetzt. Zugehörigkeit einer Zelle über Polarwinkel und Radius
  ihres Mittelpunkts. Fugen als 0,15 m helle Linie.
- **Tags:** `center`; `boss` (6 m nördlich der Mitte); `pipes` (Nordrand, außerhalb der Lauffläche – dort stehen fünf
  `ab_song_pipes` als unerreichbare Kulisse); `crystal_l` (12 m westlich), `crystal_r` (12 m östlich) mit je einem
  `soul_crystal`; `chain1` … `chain6` an sechs der acht Ecken (nicht Nord, nicht Süd); alle 17 Segmentmittelpunkte.
  Spawns 12 m südlich der Mitte, 3 m auseinander.
- **Gefahren-Anker:** keine vorplatzierten Instanzen außer `hz_void_edge`. Schwerewechsel und Segmentsturz kommen
  aus den Angriffen (a14, a15); Stillezonen und Zitat-Flächen sind Zonen.
- **Zustände je Phase:** `ab_kanzel_vers` → `ab_kanzel_stimmen` → `ab_kanzel_schweigen` (c7). Gefallene Segmente
  bleiben für `sb_ab_6` und `cs_boss_stimme_der_leere_death` gefallen.

**Umgesetzt (E-f13):** `gen/arenas.ts`, Segmentmodell in `segments.ts`. Keine Abweichung in Form und Zählung.

### Offene Punkte an Lead und Engine

Erledigt durch die Verdrahtung: E-o4 (bleibt bei `HazardInst.phase`), E-o5, E-o6, E-o7, E-o8 (Rückfall, siehe E-a18), E-o10.
E-o9 (Prop-LP wachsen mit der Raumstufe). Offen: E-o2 und E-o3.

- **E-o1 Stufenbereich.** `REGION_BRIEFS` §0 nennt 40–50, der Auftrag 42–50. Umgesetzt: `RegionDef.levels = [40, 50]`
  (empfohlene Charakterstufe), `enemyLevel` der Expeditionen 42 / 46 / 50.
- **E-o2 Modellvarianten.** Risswandler (ganz/Klinge/Weber), Spiegelzwilling und `ab_nachbild` (Klassen-Rig des
  Spielers) brauchen eine Variante je Entität. `SnapEntity` hat dafür kein Feld; Vorschlag: additives `variant: u8`.
  Rückfall ohne Vertragsänderung: generische Doppelgestalt (A-09, A-12), Hälften mit dem ganzen Modell in Skala 0,7.
- **E-o3 Prop-Tags.** `PropDef.tags?: string[]` fehlt (E-d7); bis dahin `AB_PROP_TRAITS`.
- **E-o4 Modus je Gefahreninstanz.** `hz_distortion` (langsam/schnell) und `hz_teleport_field` (Paar-Glyphe) nutzen
  `HazardInst.phase` als Träger. Sauberer wäre ein additives `HazardInst.variant`.
- **E-o5 Boss-Vorgespräch.** `dlg_boss_stimme_der_leere_pre` ist als `introDialog` gesetzt. Das Story-Paket darf ihn
  dann nicht zusätzlich als Dialogschritt in `cs_boss_stimme_der_leere_intro` einbetten (sonst läuft er doppelt).
- **E-o6 Zwei Boss-Instanzen, ein LP-Vorrat** (Spiegelzwilling) und **zwei Hälften mit Summenbalken** (Risswandler)
  setzen voraus, dass das Boss-Framework mehrere Entitäten an einen Bosskampf binden kann.
- **E-o7 Positionsverlauf der Spieler** (E-a4) und **Aufzeichnung des letzten Bossangriffs** (E-a12) sind neue
  Sim-Zustände; beide müssen deterministisch und im Snapshot unnötig sein (nur Host).
- **E-o8 Gegnerkopien von Seelenakten** (E-a18) hängen davon ab, ob Seelenakt-Skripte einen gegnerischen Besitzer
  zulassen. Sonst gilt überall der Rückfall (Ringwelle).
- **E-o9 Prop-Lebenspunkte.** `destructible.hp` (40/50/60) ist der Wert auf Stufe 1 und wächst wie Gegner-LP mit
  der Raumstufe (`destructible.scaling`).
- **E-o10 Nach-Boss-Szene.** `sb_ab_6` spielt in der Arena im Endzustand (E-f10); dafür muss der Raum nach dem
  Bosstod bestehen bleiben (siehe `STORY_BIBLE` §17.3).
- **E-o11 Wächter-Inszenierung.** Die Wächter tragen `introDialog` (`dlg_mb_*`), aber keine `introCutscene`: Die
  Story-Bibel sieht für den Abgrund keine eigenen Wächter-Zwischensequenzen vor (§16.1 nennt acht je Gebiet).
- **E-o12 Trophäen der Wächter.** `trophy_risswandler` / `trophy_spiegelzwilling` sind Pflichtfelder der BossDef; die
  Story-Bibel sieht nur für den Hauptboss ein Ausstellungsstück vor (Sereths Stimmgabel, `ach_ab_siegel`).
- **E-o13 `BossDef.lore`** ist hier ein kurzer Lesetext; die ausführlichen Akten sind die LoreDefs
  `lore_akte_risswandler`, `lore_akte_spiegelzwilling`, `lore_boss_stimme_der_leere` des Story-Pakets.

---

## Art-Anforderungen

**Materialsprache des Gebiets** (für alle Modelle und Props verbindlich):

| Material | Basis | Hell / Facette | Dunkel / Fuge |
|---|---|---|---|
| Schwarzer Kristall | `#120d1a` | `#2a2038` (Facette), `#4a3a5e` (Kantenlicht) | `#08060c` |
| Geborstener Palaststein | `#6e6878` | `#8f8898` | `#3c3744` |
| Ketten-/Ankerstahl | `#3a3d46` | `#5a5f6e` | `#24262d`, Rostspur `#4a3a36` |
| Ausgeblichenes Hofgewand (Hohle) | `#2b2433` | `#4b4356` | `#17131c` |
| **Emissiv (einziger Akzent je Figur)** | Magenta `#c04fd0` | Kern heller `#e58af0` | – |

Koronagold `#d9b36a` gehört dem Licht von unten und Sereths Orgel, Seelencyan `#6fe3e1` nur den Resonanzkristallen und
dem Seelenecho. Alle Figuren: facettierte Low-Poly-Formen, raue Flächen, Vertexfarben, ein SkinnedMesh.

### Modelle (ModelRecipe je id)

**A-01 `ab_splitterling`** – Archetyp `insectoid`. Länge 0,9 m, flach, sechs spitze Splitterbeine aus je zwei
Segmenten, Körper = eine längliche Scherbe mit Bruchkante oben. Palette: Kristall `#120d1a` / `#2a2038`, Beinspitzen
`#4a3a5e`. Emissiv: Magenta-Kern, der durch einen Längsriss im Rücken scheint. Silhouette: ein nach hinten
hochstehender Scherbendorn (von oben wie ein Pfeil). Generation 1 = dasselbe Rezept, Skala 0,65, Kern heller.
Sonder-Anims: `leap` (Beine falten sich, Körper schnellt), `death` (zerspringt in zwei Hälften, die als Generation 1
weiterlaufen – Übergang ohne Loch), `spawn` (Hälfte richtet sich auf).

**A-02 `ab_leerenklinge`** – `humanoid`, 1,9 m, Ritterproportion mit breitem Schulterstück links. Rüstung der Kronwache
aus Palaststein-Grau `#6e6878`, deren Kanten zu Kristall `#2a2038` auswachsen; **innen leer**: Visier, Halsöffnung und
Armgelenke zeigen nur Schwarz `#08060c`. Klinge „aus Nichts“: schwarzer Kern mit dünner Magenta-Kontur (emissiv, einziger
Akzent). Silhouette: überlange gerade Klinge und der leere Helm mit hohem Kamm. Sonder-Anims: `special1`
(Blinzelschritt: zerfällt in Splitter, setzt sich versetzt neu zusammen, Arm schon ausgeholt), `attack2`
(Doppelhieb, zwei klar getrennte Schwünge), `attack_heavy` (weiter Bogen für den Leerenschnitt).

**A-03 `ab_kristallhueter`** – `construct`, 2,6 m, sehr breit (Schulterbreite 2 m), kurze Beine, Arme bis zum Boden.
Körper aus 12–16 großen Facetten `#120d1a` / `#2a2038`. **Vorderseite: eine einzige glatte Spiegelfläche** (heller,
`#4a3a5e` mit Magenta-Saum, schwach emissiv) von Brust bis Stirn; Rücken zerklüftet mit offenliegendem Magenta-Kern
(emissiv) – die Schwachseite ist von oben lesbar. Silhouette: Trapez mit Spiegelbrust. Sonder-Anims: `attack_heavy`
(beide Fäuste), `attack1` (ein Arm stößt in den Boden, Splitterlinie), `cast1` (Spiegel blitzt, Facettenschilde lösen
sich), `block` (kurzes Aufleuchten beim Zurückwerfen).

**A-04 `ab_echoschuetze`** – `humanoid`, 2,0 m, hager, lange Glieder, vornübergebeugt. Hofgewand `#2b2433`, Kapuze,
Kristallbogen `#2a2038` mit Magenta-Sehne (emissiv). **Zwei Schatten**: ein zweiter, um 0,4 m versetzter, halb
durchsichtiger Umriss (gleiches Mesh, 35 % Alpha, Magenta-Kante), der jede Bewegung 1 s später nachmacht.
Silhouette: der hohe Bogen und der Doppelumriss. Sonder-Anims: `shoot` (lange Zugphase, klarer Lösemoment), Echo-Pose
für den zweiten Schatten (gleicher Clip, zeitversetzt), `attack1` (Bogen als Stock).

**A-05 `ab_implosionskeim`** – `floater`, Durchmesser 0,8 m, schwebt 1,2 m hoch. Spindelförmiger Kristallsamen aus
acht Lamellen `#120d1a`, die sich beim Pulsieren öffnen; innen Magenta-Kern (emissiv). Silhouette: Spindel mit
Lamellenkranz. Puls: Skalierung der Lamellen ±8 %, Frequenz steigt mit der Nähe zum Ziel (1 Hz fern → 4 Hz in
Zündweite). Sonder-Anims: `special1` (Lamellen klappen nach innen, Kern zieht sich zusammen, dann weißes Aufblitzen),
`death` früh = leises Zerbröseln (kein Knall).

**A-06 `ab_schwerkraftweber`** – `floater`, 2,2 m, schwebend. Lange Robe `#2b2433` **ohne Füße**, der Saum löst sich
in Fäden auf; Kapuze leer; zwei schlanke Kristallhände. Drei geneigte Ringe aus Trümmerbrocken (Palaststein
`#6e6878`, je 6–8 Brocken) kreisen in verschiedenen Höhen um die Figur. Emissiv: Magenta-Linie in den Handflächen
und als dünner Faden zwischen den Ringen. Silhouette: die drei Trümmerringe (von oben konzentrische Kreise).
Sonder-Anims: `cast_ground` (Hände nach unten, Ringe ziehen sich zusammen), `cast2` (Arme auseinander, Ringe
schnellen nach außen – Umkehr), `cast1` (ein Ring gibt drei Brocken ab), `stunned` (Ringe fallen zu Boden).

**A-07 `ab_spaltrufer`** – `humanoid`, 1,8 m, stark gekrümmter Rücken, überlange Arme mit je drei Fingern. Gewand
`#2b2433`, über dem Rücken ein Buckel aus Kristall `#2a2038`. Emissiv: Magenta in den Handflächen und als Naht entlang
der Wirbelsäule. Silhouette: Buckel + weit nach vorn gestreckte Hände. Sonder-Anims: `summon` (beide Hände greifen
in die Luft und reißen sie wie einen Vorhang auseinander – 1,2 s, gut lesbar, unterbrechbar), `special1` (fällt
rückwärts in einen Riss und tritt woanders heraus), `cast1`.

**A-08 `ab_spaltriss`** (Hilfsgegner) – `blob`-Rückfall genügt nicht; eigenes Rezept: senkrechte, 2,2 m hohe
Linsenform aus zwei dünnen Kristalllippen `#2a2038`, dazwischen eine Magenta-Fläche (emissiv, pulsierend, Tiefe über
Fresnel). Kein Körper, keine Fortbewegung. Silhouette: stehende Mandel. Anims: `spawn` (Naht geht auf), `special1`
(weitet sich, zwei Splitterlinge fallen heraus), `hit` (flackert), `death` (schließt sich wie ein Reißverschluss).

**A-09 `ab_nachbild`** – **Klassen-Rig des jeweils anderen Spielers** (Rezept und Clips der Klasse), Material ersetzt
durch eine flache Magenta-Silhouette: Körper `#c04fd0` mit 55 % Alpha, innen dunkler `#3a1840`, heller Rand
`#e58af0` (emissiv), keine Details außer dem Umriss von Waffe und Kopfform. Zieht einen 0,5-s-Nachzieheffekt hinter
sich her. Rückfall, wenn das nicht geht: `humanoid`, generische Doppelgestalt mit zwei Köpfen im Umriss. Sonder-Anims:
`special1`/`special2` (steht bereits in Schlagpose da, wo es erscheint – kein Anlauf), `death` = zerreißt in zwei
Hälften nach links und rechts (VFX `ab_tear`).

**A-10 `ab_kettenschlepper`** – `heavy`, 3,4 m, Schultern breiter als hoch (Ankerstahl `#3a3d46`, zwei halbe
Ankerflunken als Schulterstücke), kleiner Kopf zwischen den Schultern, Leib aus Palaststein-Brocken `#6e6878`.
Zieht ein Kettenstück aus fünf Gliedern (je 0,8 m, `#5a5f6e`) hinter sich her, um den rechten Arm gewickelt. Emissiv:
Magenta glüht in den Kettengliedern, heller beim Ausholen. Silhouette: Ankerschultern + nachschleifende Kette.
Sonder-Anims: `spin` (Kette im 200°-Bogen, 1 s Ausholen), `attack2` (Kettenwurf geradeaus, Kette streckt sich auf
12 m), `attack_heavy` (beide Fäuste + Kette auf den Boden), `special1` (Ansturm, Kette schleift Funken), `stunned`
(taumelt an der Kante, rudert mit den Armen – das Signal zum Stoßen).

**A-11 `ab_mb_risswandler`** – eigener Aufbau auf `floater`-Basis, 4,2 m, **drei Varianten in einem Rezept**:
- *Variante 0 (ganz):* zwei Oberkörper Rücken an Rücken verwachsen. Vorn die **Klingenträgerin** (schmal,
  Schulterpanzer aus Palaststein, zwei lange Klingen aus Kristall), hinten der **Rissweber** (weite Ärmel, Hände
  offen, darin Magenta). Unterhalb der Hüften kein Leib: ein senkrechter Riss (Magenta, emissiv) als „Stiel“, 1,5 m.
  Zwischen den Schulterblättern, gut von oben sichtbar: **zwei ineinander verschmolzene Bundringe** (hellster
  emissiver Punkt, Koronagold-Rand erlaubt als einzige Ausnahme, weil Erzähldetail).
- *Variante 1 (Klingenhälfte)* und *Variante 2 (Weberhälfte):* je ein Oberkörper mit halbem Ring im Rücken, aus dem
  ein Magenta-Faden zur anderen Hälfte zeigt.
- Palette: Hofgewand `#2b2433`, Stein `#6e6878`, Kristall `#2a2038`. Silhouette: Doppelgestalt mit vier Armen.
- Sonder-Anims: `spin` (Klingenwirbel), `attack_heavy` (Ausfall), `cast1`/`cast2`/`cast_ground` (Weber), `burrow`
  (versinkt im Teleportfeld / taucht auf), `summon`, `channel` (Band zwischen den Hälften, Arme zueinander gestreckt),
  `roar` (beide Münder, versetzt), `downed` (Hälfte kniet), `revive` (richtet sich auf), Drehung um 180° als Übergang.

**A-12 `ab_mb_spiegelzwilling`** – **Klassen-Rig des gebundenen Spielers** (sechs Varianten = sechs Klassen), Skala
1,5. Material: schwarzer Kristall `#120d1a` mit harten Facetten statt Stoff/Leder, alle Kanten als dünne
Magenta-Linie (emissiv). Gesicht glatt, ohne Züge. Waffe der Klasse aus demselben Kristall. Rückfall: `humanoid` mit
neutraler Waffe. Solo-**Echo**: dasselbe Modell, 40 % Alpha, nur Kantenlinien. Sonder-Anims: Clips der Klasse für
Grundangriff und Dash; zusätzlich `channel` (beide Hände gehoben, synchron in beiden Instanzen), `special1`
(Kreuzschnitt, tiefer Ausfall), `stunned` (Risse laufen durch den Körper).

**A-13 `boss_stimme_der_leere`** – `floater`, 5,6 m (dreimal mannshoch), sehr schmal (Schulterbreite 1,1 m), schwebt
0,6 m über dem Boden. Chorgewand aus **hängendem Kristallstaub**: 5–6 lange, schmale Bahnen (`#2b2433` →
`#4b4356`), deren Saum in Partikel zerfällt. Hoher, steifer Kragen. Arme lang, Hände wie zum Dirigieren. Kopf glatt,
haarlos, Augen geschlossen; **kein Mund – ein senkrechter Riss** von der Nase bis zum Kinn, aus dem Magentalicht
dringt (einziger emissiver Akzent der Figur, pulsiert im Sprechrhythmus; nimmt bei Zitaten die Farbe aus A-39 an).
Hinter ihr, mitschwebend: ein **Halbkreis aus neun Kristallpfeifen** (2–4 m hoch, `#2a2038`, Mündungen in
Koronagold `#d9b36a` – das ist Umgebungslicht, kein Figurenakzent). Silhouette: schmale Säule vor Orgelfächer.
Sonder-Anims: `cast1` (eine Hand schnippt – Silben), `channel` (Arme ausgebreitet, Kopf im Nacken – Versstrahl,
Schlussvers), `cast2` (beide Hände stoßen nach vorn – Klangring, Flut), `cast_ground` (Hände nach unten – Wurzel,
Glut, Sand), `special1` (Hand ans Ohr, lauscht – Widerhall), `special2` (Riss weit offen, Kopf schwenkt – Frost,
Doppelzitat), `special3` (Finger vor den Riss – Schweigen), `special4` (Arme fallen herab, Pfeifen sacken ab –
Leerensturz/Schwerkraft), `spin` (Kanon), `stunned` (stumm: Riss dunkel, Hände am Hals), `death` (Pfeifen verstummen
einzeln, sie sinkt zum ersten Mal auf den Boden).

### Props (visual = id)

| # | id | Form und Größe | Farben | Emissiv / Bewegung |
|---|---|---|---|---|
| A-14 | `ab_crystal_spire` | schiefe Kristallnadel, 4–6 m hoch, Fuß r 0,9 m, 5 Facetten | `#120d1a` / `#2a2038` | feine Magenta-Ader, schwach; statisch |
| A-15 | `ab_crystal_cluster` | Büschel aus 5–7 Kristallen, 1,4 m hoch | `#2a2038`, Spitzen `#4a3a5e` | Kern Magenta, pulsiert langsam; zerspringt in 12 Splitter |
| A-16 | `ab_chain_link_giant` | einzelnes Kettenglied, hochkant, 6 m hoch, 3,2 m breit, Stärke 0,9 m | Stahl `#3a3d46`, Rost `#4a3a36` | keine; schwingt unmerklich (±1°, 8 s) |
| A-17 | `ab_chain_bridge` | Brückenbelag aus kleinen Kettengliedern und Steinplatten, 2–3 m breit, kachelbar | `#5a5f6e`, `#6e6878` | helle Kantenlinie; schwingt beim Betreten leicht |
| A-18 | `ab_ruin_arch_floating` | Palastbogen, 5 m hoch, schwebt 0,3 m über dem Boden, Bruchstücke daneben in der Luft | `#6e6878` / `#8f8898` | keine; hebt und senkt sich (±0,15 m, 6 s) |
| A-19 | `ab_ruin_wall_tilted` | Mauerstück 3 × 4 m, um 15° gekippt, mit Fensterhöhle | `#6e6878`, Fuge `#3c3744` | keine; statisch |
| A-20 | `ab_mirror_slab` | stehende Kristallplatte 2,2 × 3 m, 0,3 m stark, beidseitig poliert | `#2a2038`, Spiegelglanz `#4a3a5e` | Magenta-Rahmenlinie; zeigt verzerrte Schemen; Bruch-Variante bei Resonanz |
| A-21 | `ab_mirror_broken` | Sockel mit Scherbenstumpf, 1 m hoch | wie Spiegel | Bruchkanten glimmen schwach |
| A-22 | `ab_rift_tear` | senkrechter Riss in der Luft, 1,8 m, flach | – | Magenta `#c04fd0` → Violett `#7a4fd0`, atmet (Breite ±20 %, 3 s), Lichtquelle |
| A-23 | `ab_void_lantern` | Laterne auf Kettenständer, 1,6 m; im Käfig schwebt ein dunkler Kern | Stahl `#3a3d46` | Kern Magenta mit dunklem Zentrum („leuchtet nach innen“), Lichtquelle, flackert |
| A-24 | `ab_anchor_ring` | liegender Ankerring, r 1,3 m, 0,8 m hoch, mit Kettenansatz | `#3a3d46`, Abrieb `#5a5f6e` | keine |
| A-25 | `ab_floating_rock` | Trümmerbrocken 1,5–2 m, schwebt 0,5 m hoch | `#6e6878` | keine; dreht sich sehr langsam, hebt/senkt sich |
| A-26 | `ab_pulpit_rail` | Geländerstück 2,4 m, Baluster aus Kristall, Handlauf Stein | `#2a2038`, `#8f8898` | keine |
| A-27 | `ab_song_pipes` | Gruppe aus drei Kristallpfeifen, 2,5–4 m | `#2a2038`, Mündung `#d9b36a` | Mündungen glimmen golden im Takt der Musik; zerspringt mit Ringwelle |
| A-28 | `ab_statue_inverted` | Königsstatue **kopfüber**, Sockel oben, schwebt 0,2 m über dem Boden, 3,5 m | `#8f8898`, `#6e6878` | keine; statisch (das Unbehagen kommt aus der Lage) |
| A-29 | `ab_stair_fragment` | vier Stufen ins Nichts, 2 × 2 m | `#6e6878` | keine |
| A-30 | `ab_bundring_pile` | flacher Haufen aus 20–30 Ringen, r 0,6 m | mattes Bronze `#8a6a3a` | einzelne Ringe glimmen Seelencyan `#6fe3e1`, sehr schwach (Erzähldetail) |
| A-31 | `ab_gravity_pylon` | Obelisk 2 m mit schwebendem Ringgewicht | Stahl `#3a3d46`, Kristallspitze | Magenta-Ring wandert auf und ab; bei Schwerewechsel zeigt der Ring in Zugrichtung; zerstörbar |
| A-32 | `ab_echo_bell` | Glocke ohne Klöppel an einem Kettenbogen, 2,2 m | Bronze `#8a6a3a` dunkel, Stahl | Rand glimmt Magenta, schwingt bei jedem Echo sichtbar aus |
| A-33 | `ab_debris_drift` | Schwarm aus 8–12 kleinen Trümmern, 3 m breit, in 1–3 m Höhe | `#6e6878`, `#2a2038` | keine; treibt langsam **aufwärts** und setzt neu ein |

### Umgebungs-Kit

**A-34 Boden und Wände je Thema.**
- `ab_rand`: Boden = schwarzer Kristall mit großen, ruhigen Facetten (Kontrast gering), Terrassenbänder aus
  Palastpflaster (`FloorAlt`, graue Platten mit ausgewaschenem Wappenmuster). Kante: 0,15 m helle Linie
  (`#e8dfc8`, 60 %), darunter fällt die Kristallwand 6–8 m sichtbar ab und löst sich in Trümmer auf.
- `ab_schwebende_ruinen`: Inseln aus Palastboden (Mosaikreste, `FloorAlt`), Unterseite als hängende Wurzel aus
  Kristall sichtbar. Brücken = `ab_chain_bridge`.
- `ab_kettengrube`: Boden = Kettenstahl mit Schmiedenarben (`FloorAlt`), leicht gewölbt gezeichnet; Ankerringe aus
  dunklem Kristall mit Stahlfassung.
- `ab_spiegelhalle`: polierte Spiegelplatten (`FloorAlt`, zeigen nur Lichtpunkte, keine echte Spiegelung), 5 cm
  Magenta-Fugen; `Ice`-Bahnen heller und glatter. Wände: 5 m hohe Kristallspiegel mit verzerrten Schemen.
- `ab_kanzel`: heller Kristall mit eingelegten goldenen Notenlinien (`FloorAlt` am Außenring), Geländer.
- `Pit` überall gleich: A-36. `Cracked`: Haarrisse mit Magenta-Schimmer, deutlich vom festen Boden unterscheidbar.
  `Bridge`: Kettenbelag.

**A-35 Lichtprofil.** Fast schwarz, **Licht von unten**.
- Key („Finsternislicht“, gerichtet, mit Schatten): Koronagold `#d9b36a`, Intensität 0,9, flach von schräg **unten**
  simuliert (gerichtetes Licht aus niedrigem Winkel + heller Unterrand an allen Kanten), Schatten weich und kurz.
- Rim: Magenta-Violett `#c04fd0`, Intensität 0,7, von oben hinten.
- Ambient: `#1a0f24`, Intensität 0,35; hemisphärisch mit Boden `#3a2c1e` (warm von unten) und Himmel `#120a1c`.
- Punktlichter: Laternen, Risse, Teleportfelder (E-f8).
- Nebel: `#1a0f24`, Dichte 0,028; zusätzlich Höhennebel **unterhalb** der Lauffläche in Koronagold `#d9b36a` (12 %),
  damit das Nichts Tiefe bekommt.
- Grading: Schatten nach Violett, Lichter nach Gold, Sättigung −10 %, leichter Vignettenrand; Bloom nur auf Emissivem.
- Spiegelhalle: Ambient 0,5, Rim kälter (`#9a6be0`). Bossarena: A-38.

**A-36 Hintergrund (Backdrop).** Unter und um jeden Raum: das Nichts als dunkler Verlauf mit fahlgoldenem Schein von
tief unten (die Schwelle). Darin in drei Tiefenebenen: hängende Palasttrümmer (Türme, Brückenbögen, eine Kuppel,
teils kopfüber), und **sechs straffe Ketten, dick wie Türme**, die schräg in die Tiefe führen; eine siebte hängt
schlaff und gerissen. Langsame Parallaxe. Kettenglieder sehr groß und ruhig (kein Flimmern).

**A-37 Wetterpartikel.**
- `void_drift`: Staub und kleine Splitter steigen langsam **aufwärts** (40–60 Partikel, Magenta/Grau, 20 % Alpha).
- `gravity_storm`: Partikel strömen seitwärts in der aktuellen Zugrichtung und drehen mit jedem Wechsel; Trümmer im
  Hintergrund kippen sichtbar.
- `echo_rain`: feine Tropfen fallen **aufwärts**, jeder mit einem zweiten, verzögerten Nachbild (nur Optik).
- `stillness`: keine Partikel, Nebel steht, Emissives pulsiert nicht mehr.

**A-38 Arena-Ausstattung.**
- `arena_risswandler`: Ruinenplatte mit Mosaikring (zwei verschlungene Ringe als Bodenmuster), zwei schwebende Bögen
  am Nordrand, vier Laternen; Teleportfelder als flache Risse mit Glyphe. Phase 2: ein Riss läuft durch das Mosaik.
- `arena_spiegelzwilling`: Halle aus raumhohen Spiegeln, die die Spieler als Schemen zeigen; Bodenplatten mit
  Magenta-Fugen; vier Spiegelplatten. Phase 2: Wandspiegel springen sternförmig, Licht flackert.
- `arena_stimme_der_leere`: achteckige Kristallplattform mit goldenen Notenlinien entlang der Segmentfugen; sechs
  Ketten führen von den Ecken schräg nach oben aus dem Bild; hinter dem Nordrand die große Orgel (fünf
  Pfeifengruppen); unter der Plattform das hellste Gold des Gebiets. Eigene Lichtstimmung: Key Gold 1,2 von unten,
  Rim Magenta 0,9, Ambient 0,3. Phase II: Pfeifen in der Zitatfarbe. Phase III: zwei Ketten hängen schlaff,
  Kamera 3° gekippt, durch jedes gefallene Segment dringt Gold nach oben.

**A-39 Zitatfarben** (Licht aus Sereths Riss und Orgelpfeifen während eines Zitats): Urdan Waldtürkis `#4fd6b0`,
Malgrath Glutorange `#ff6a3c`, Oswin fahles Blau `#9fd6e6`, Ylvara Eisblau
`#a8d8ff`, Merek Wüstentürkis `#3fd0c0`. Telegraphs bleiben rot-orange.

**A-40 Gefahren-Darstellung.**
- `hz_distortion`: Kugelblase mit Linsenverzerrung des Bodens darunter; Kante violett `#7a4fd0` (langsam, Partikel
  kriechen) oder golden `#d9b36a` (schnell, Partikel flirren). Kante immer lesbar, Inneres fast klar.
- `hz_gravity_shift`: großer Bodenpfeil (Telegraph-Stil `hazard`), 3 s pulsierend; während des Zugs Schlieren in
  Zugrichtung, lose Trümmer rutschen mit.
- `hz_teleport_field`: flacher Riss im Boden mit schwebender Glyphe (sechs Glyphen, klar unterscheidbar, auch für
  Farbenblinde über die Form); gesperrt = Glyphe dunkel.
- `hz_shifting_arena`: Magenta-Kontur um das Segment, das Segment wird in 2 s durchsichtig; Rückkehr mit Schimmer.
- `hz_void_edge`: dünne helle Kantenlinie; beim Sturz kurzer Fall nach unten mit Goldschein, Rücksetzen mit
  Seelencyan-Blitz.
- `hz_echo_zone`: konzentrische, langsam nach außen laufende Ringe am Boden (Magenta, 15 % Alpha), Glocke im Zentrum.

**A-41 Telegraph-Sonderfälle.** Echo-Ankündigungen (`ab_echo_shot`, `ab_widerhall`, Echozone, Solo-Echo des
Zwillings) sind rot-orange gefüllt wie alle Gegnerangriffe, tragen aber eine **Magenta-Kante** statt der hellen.
Segmentsturz und Schwerkraftpfeil nutzen den Stil `hazard`.

### VFX jenseits der Grammatik

| # | id | Beschreibung |
|---|---|---|
| A-42 | `ab_split` | Scherbe bricht längs, zwei Hälften springen auseinander, kurzer Magenta-Funke |
| A-43 | `ab_blink` | Figur zerfällt in 8–10 Splitter, die entlang der Bahn zum Zielpunkt schießen und sich dort fügen (0,15 s) |
| A-44 | `ab_echo_ghost` | durchscheinender Magenta-Umriss des Angreifers am Ursprungsort, steht bis zum Echo, löst sich dann nach vorn auf |
| A-45 | `ab_implosion_pull` | Partikel strömen von der Sogkante zur Mitte (1 s), Boden wölbt sich optisch nach innen, dann weißer Kern-Blitz |
| A-46 | `ab_gravity_well` | wie A-45, aber flach am Boden mit rotierenden Trümmerbrocken; am Ende Druckwelle nach unten |
| A-47 | `ab_rift_open` | Luft reißt senkrecht auf (Naht → Mandel), Magenta-Licht fällt heraus; skalierbar |
| A-48 | `ab_rift_close` | Mandel schließt sich von oben nach unten wie ein Reißverschluss, ein letzter Funke |
| A-49 | `ab_trail_step` | am Zielpunkt setzt sich eine Silhouette aus den Fußspuren des Spielers zusammen (0,1 s), Fußabdrücke glimmen kurz |
| A-50 | `ab_tear` | Silhouette reißt mittig, beide Hälften wehen wie Stoff auseinander |
| A-51 | `ab_bond_beam` | gespanntes Band aus zwei verdrillten Fäden (Magenta + Seelencyan) zwischen den Hälften, vibriert bei jedem Tick |
| A-52 | `ab_mirror_resonance` | zwei Ringwellen von den Zwillingen laufen aufeinander zu und füllen die Halle; an gedeckten Stellen sichtbarer „Schatten“ hinter den Platten |
| A-53 | `ab_mirror_shatter` | Spiegelfläche springt sternförmig, Scherben fallen aufwärts |
| A-54 | `ab_segment_fall` | Segment löst sich an den Fugen, sackt mit Staubfahne ab, Gold dringt durch die Lücke |
| A-55 | `ab_gravity_arrow` | bodenfüllender Pfeil aus Notenlinien, zeigt in Zugrichtung, pulsiert 3 s |
| A-56 | `ab_verse_charge` | Resonanzkristalle laden sich: Seelencyan steigt von unten nach oben; über Sereth schließt sich ein Ring aus Schriftzeichen (7 s); Bruch = Ring zerspringt |
| A-57 | `ab_voices_gather` | viele kleine Lichter (Farben der fünf Träger) strömen aus dem Abgrund in ihren Riss |
| A-58 | `ab_chain_snap` | eine Turmkette reißt: Glied bricht, Kettenende peitscht durch das Bild, Plattform ruckt |

**A-59 Geschoss- und Zonenvisuals** folgen der Grammatik (`arrow_arcane`, `blade_shadow`, `shard_physical`,
`orb_shadow`, `bolt_shadow`, `lob_shadow`, `shard_arcane`, `lob_arcane`, `shard_shadow`, `orb_arcane`,
`orb_arcane_small`; `pool_void`, `field_void`, `field_fire`, `field_shadow_still`, `pool_sand`). Wunsch:
`field_shadow_still` als Fläche, in der Partikel **stillstehen** und Farben entsättigt sind (Stillezone);
`orb_arcane` der Silben als kleine Notenzeichen.

**A-60 Audio-ids** (nur Ereignisnamen, keine Dateien): `music_ab_explore`, `music_ab_combat`, `music_ab_elite`,
`ambient_ab`, `ambient_ab_stille`, `music_boss_risswandler_p1/_p2`, `music_boss_spiegelzwilling_p1/_p2`,
`music_boss_stimme_der_leere_p1/_p2/_p3`, je Gegner `sfx_ab_<gegner>_aggro/_death` und je Angriff
`sfx_ab_<gegner>_<angriff>` bzw. `sfx_boss_stimme_<angriff>` (vollständig in den Daten, Feld `audio`).

---

## Begegnungsdesign

### Schwierigkeitskurve über die drei Expeditionen

Leitsatz: **Der Abgrund tötet selten durch Schaden und oft durch Ort.** Jede Etappe nimmt den Spielern ein Stück
Verlass auf den Boden unter ihren Füßen.

| | `ab_exp1` Der Rand (Stufe 42, 9 Ebenen) | `ab_exp2` Die Kettengrube (Stufe 46, 10 Ebenen) | `ab_exp3` Das Siegel des Wortes (Stufe 50, 11 Ebenen) |
|---|---|---|---|
| Gegner | Splitterling, Leerenklinge, Kristallhüter, Echoschütze, Implosionskeim | + Schwerkraftweber, Spaltrufer, Nachbild, Kettenschlepper | alle neun, Budget +25 %, mehr gemischte Gruppen |
| Neue Regel | **Kante und Echo.** Rückstoß ist eine Waffe – für beide Seiten. Schüsse kommen zweimal | **Oben ist verhandelbar.** Schwerewechsel in jedem Kettenraum, Teleportfelder, Nachbilder testen die Abstimmung | **Alles zugleich**, dazu Echozonen und schnelle Verzerrungen; Geländer als letzter Halt |
| Gefahren | Leerenkante immer; langsame Verzerrung ab Ebene 3 | + Schwerewechsel, Teleportfelder, wechselnder Boden, Spiegelhalle ab Ebene 4 | + Echozonen, schnelle Verzerrungen, Kombinationen aus zwei Gefahren |
| Spitze vor dem Finale | Elite: Kristallhüter + 2 Echoschützen auf runder Insel | Elite: Kettenschlepper + Schwerkraftweber auf Ankerring | Elite: Spaltrufer + 2 Nachbilder in der Echozone |
| Finale | Risswandler – lehrt „gleichzeitig“ | Spiegelzwilling – lehrt „über Kreuz“ und die Resonanz | Sereth – prüft beides unter Zeitdruck |
| Erwartete Stürze je Spieler | 1–3 | 3–5 | 2–4 (man hat es gelernt) |

Innerhalb jeder Expedition: Ebenen 1–2 führen ein (höchstens zwei Gegnertypen je Raum, eine Gefahr), die Mitte mischt
drei Typen, die letzten zwei Ebenen vor dem Finale kombinieren zwei Gefahren. Vor dem Finale steht immer Rast oder
Händler. Der Sturz kostet 15 % LP – spürbar, aber nie der Grund für einen Abbruch; der Grund ist der Angriff, den man
beim Zurückkommen nicht mehr sieht.

Die drei Wächter-/Boss-Lektionen bauen aufeinander auf: **gleichzeitig töten** (Risswandler) → **Ziel tauschen und
gemeinsam auslösen** (Spiegelzwilling) → **an zwei Orten gleichzeitig treffen, während der Boden schwindet** (Sereth).

### Gegnerkombinationen mit Koop-Problem

1. **Kristallhüter + Echoschützen.** Der Hüter steht vor den Schützen und wirft Geschosse zurück; die Schützen legen
   Doppelbahnen. Fernkämpfer brauchen den Nahkämpfer, der den Hüter dreht (er wendet nur mit 80°/s) – oder sie
   wechseln die Seite. Wer der Echo-Bahn ausweicht und zurücktritt, lernt es einmal.
2. **Schwerkraftweber + Implosionskeime.** Das Schwerefeld zieht Spieler zusammen, die Keime kommen dazu. Antwort:
   Einer unterbricht die Weberin (schwerer Treffer), der andere schießt die Keime früh ab. Bonus: Ihre `umkehr`
   stößt auch Keime und Splitterlinge – gut gestellt räumt sie ihre eigene Seite über die Kante.
3. **Spaltrufer + Kristallhüter.** Der Hüter schirmt den Rufer und gibt den Splitterlingen Schilde. Zwei Aufgaben
   zugleich: Riss zerstören (steht still, 90 LP Basis) und den Rufer stellen, der sich versetzt. Ein Spieler bindet,
   einer jagt.
4. **Nachbild + beliebige Gruppe.** Das Nachbild steht dort, wo der Partner vor zwei Sekunden war. Laufen beide
   kreuz und quer, schlägt es mitten in die Gruppe; bleiben sie zusammen, kommt es immer aus derselben Richtung.
   Der gemeinsame Treffer binnen einer Sekunde zerreißt es – die erste Gelegenheit, „auf drei“ zu üben.
5. **Kettenschlepper an der Kante.** Sein Aufschlag lässt Boden verblassen, sein Kettenwurf holt einen Spieler
   heran. Unter 30 % LP kehrt sich das um: Einer lockt den Ansturm zur Kante (er taumelt 1,5 s), der andere stößt.
   Das Gebiet belohnt Rückstoß-Fähigkeiten hier ausdrücklich.
6. **Leerenklingen im Schwerewechsel.** Ihr Blinzelschritt ignoriert den Zug, die Spieler nicht. Verlangsamung
   (Frost, Wurzeln) halbiert den Schritt – die Klasse mit Kontrolle schützt die andere.
7. **Splitterlinge + Echozone.** In der Echozone hallt jeder Flächenangriff nach und räumt Generation 1 gleich mit
   ab – aber auch jeder Stich kommt doppelt. Wer die Zone hält, gewinnt; wer hineingezogen wird, verliert.
8. **Echoschützen in schneller Verzerrung.** Bolzen fliegen in der goldenen Blase 30 % schneller, in der violetten
   halb so schnell – die Spieler können Blasen als Deckung oder als Falle für die Schützen nutzen.

Spawn-Regeln dazu: höchstens ein Kettenschlepper und ein Spaltrufer je Welle; höchstens zwei Nachbilder gleichzeitig
(solo: eines); Implosionskeime in Gruppen von zwei bis drei, nie mehr als fünf.

### `ab_mb_risswandler` – wie sich der Kampf anfühlen soll (Ziel laut `docs/BALANCE.md`: 60–90 s; gemessen siehe „Bosskämpfe – gemessen“; Enrage 4:00)

- **0:00–0:10** Das Wesen dreht sich in der Plattenmitte. Die Klingenhälfte eröffnet mit `ausfall` quer über die
  Platte, dann `klingenwirbel`. Die Spieler lernen: vorn gefährlich, hinten offen (+25 % Schaden).
- **0:10–0:25** Alle acht Sekunden die Drehung: Jetzt schaut der Weber. `rissbolzen` und `leerenfeld` drängen vom
  Rand weg – die Felder bleiben fünf Sekunden liegen und teilen die Platte. Erste `rissbrut` aus den Teleportfeldern.
- **0:25–0:45** `risssprung`: Es versinkt und taucht am Feld neben dem ferneren Spieler auf. Die Spieler beginnen,
  die Felder selbst zu benutzen, um den Leerenfeldern zu entgehen. Rhythmus: Einer vorn als Köder, einer im Rücken.
- **50 % – Teilung (ca. 0:45).** Rückstoß, der Riss in der Mitte reißt auf, zwei Stimmen beenden einen Satz. Kurze
  Stille. Das mittlere Feldpaar erlischt.
- **0:45–1:20** Zwei Gegner: Die Klinge jagt (`klingensturm` als Flächensperre), der Weber hält Abstand
  (`rissgewitter`). `bandriss` spannt alle 16 s eine Linie zwischen beiden – wer dazwischen steht, wird langsam.
  Die Spieler teilen sich auf, müssen aber die LP beider Hälften im Blick halten.
- **Finale.** Die erste Hälfte kniet, der Sieben-Sekunden-Ring läuft. Jetzt alles auf die zweite – Ultimates,
  Seelenakt. Gelingt es nicht, steht die erste mit 20 % wieder auf und der Versuch beginnt neu. Der Moment, in dem
  beide gleichzeitig fallen, ist der Lehrsatz des Kapitels: *So endet ein Band, wenn man es gemeinsam löst.*
- **Solo:** Schaden überträgt sich zur Hälfte; der Spieler bleibt an der Klinge und meidet das Band.

### `ab_mb_spiegelzwilling` – (Ziel laut `docs/BALANCE.md`: 60–90 s; gemessen siehe oben; Enrage 4:30)

- **0:00–0:10** Zwei Umrisse treten aus dem Glas, jeder vor „seinen“ Spieler, fünf Meter Abstand, jede seitliche
  Bewegung gespiegelt. Der erste eigene Treffer wirft die Hälfte zurück – der Bodenring in Spielerfarbe erklärt es.
- **0:10–0:30** Die Spieler tauschen die Ziele. Das ist unbequem: Der eigene Zwilling folgt einem weiter und schlägt
  mit einer Kopie des eigenen Grundangriffs, während man den anderen angreift. Wer dasht, wird eine halbe Sekunde
  später nachgedasht (`spiegelschritt`). `kreuzschnitt` zwingt beide, gleichzeitig aus zwei sich kreuzenden Bahnen
  zu gehen; `scherbenregen` hält sie in Bewegung.
- **50 % – Bruch.** Die Wandspiegel springen, die Bodenplatten beginnen zu schalten (alle neun Sekunden drei
  Platten).
- **ca. 0:45 Erste Spiegelresonanz.** Beide Zwillinge heben die Hände – so, wie die Spieler es beim Seelenakt tun.
  Drei Sekunden. Entweder beide Seelenakte binnen zwei Sekunden (dann liegen die Zwillinge fünf Sekunden offen, ohne
  Rückwurf: das große Schadensfenster) oder hinter die Spiegelplatten (die danach zerspringen und zwanzig Sekunden
  fehlen). Die Halle hat vier Platten; wer nur Deckung nutzt, dem gehen sie aus.
- **0:45–1:25** Wechsel aus Schattenkampf, `bruchlinie` (schiebt auf geschaltete Platten zu), `splitterfaecher` und
  der Resonanz alle dreißig Sekunden. Seelenenergie wird zur Ressource des Kampfes: sparen für die Resonanz oder
  jetzt heilen?
- **Gefühl:** ein Tanz mit sich selbst. Der Kampf ist leicht, sobald die beiden einander vertrauen, und zäh, solange
  jeder „seinen“ Gegner erledigen will.
- **Solo:** ein Zwilling und sein Echo – jede Bahn kommt 1,5 s später noch einmal; Resonanz per Seelenakt + Seelenecho.

### `boss_stimme_der_leere` – (Ziel laut `docs/BALANCE.md`: 2,5–4 min; gemessen siehe oben; Enrage 8:00)

- **0:00–0:10 Der Vers.** Sie schwebt vor der Orgel und singt. `silbe` in Vierergruppen, abwechselnd auf beide
  Spieler. Die Plattform ist groß, ganz und ohne Geländer. Ruhe vor allem.
- **0:10–0:45** `klangring`: drei Ringe, die Lücken wandern um 60° – man läuft im Kreis mit. `versstrahl`: zwei
  Strahlen drehen sich fünf Sekunden über die Plattform, die Spieler laufen mit dem Drehsinn. Dann zum ersten Mal
  `widerhall`: Die Ringe kommen noch einmal, von derselben Stelle, während schon die nächsten Silben fliegen.
  Lektion: *Merk dir, wo es war.*
- **80 % – erster Schlussvers (ca. 0:45).** Sieben Sekunden. Beide Kristalle leuchten cyan, links und rechts, 24 m
  auseinander. Die Spieler trennen sich, weichen den Einzelringen aus und treffen binnen zwei Sekunden. Der Vers
  bricht, sie fasst sich an den Hals: sechs Sekunden stumm, +30 % Schaden. Das erste Scheitern kostet 60 % LP und
  ein Segment – niemand vergisst es.
- **65 % – Stimmen (ca. 1:10).** „Neuntausendvierhundertdreizehn. Das wärt ihr gewesen, Rekruten.“ Die Pfeifen
  färben sich. Jetzt zitiert sie die fünf gefallenen Träger, jedes Zitat einmal, bevor eines wiederkehrt – die Spieler
  erkennen die Angriffe aus den früheren Kapiteln wieder: Wurzellinien (Urdan), vier Glutkreise (Malgrath), die
  Flutwand zur Kante (Oswin), der Frostkegel (Ylvara), der Sandsog (Merek). Dazwischen weiter Ringe, Strahlen,
  Widerhall. Ab Veteran hallen auch die Zitate nach.
- **50 % – zweiter Schlussvers (ca. 1:55).** Dieselbe Aufgabe, aber meist liegt noch eine Glutfläche oder ein
  Sandstrudel im Weg. Abstimmung über Entfernung: „Ich links.“
- **30 % – Das Schweigen (ca. 2:35).** Kein Wort mehr. Zwei Ketten reißen, die Plattform ruckt, der Ton fällt aus dem
  Ambiente. Ab jetzt alle zwölf Sekunden ein Pfeil: drei Sekunden Ansage, sechs Sekunden Zug zur Kante.
  `leerensturz` nimmt Außensegmente, zwei bis drei auf einmal, für immer. `schweigen` legt zwei Stillezonen – darin
  kein Seelenakt, keine Fähigkeit. Die Spieler kämpfen auf schrumpfendem Boden gegen den Zug an.
- **20 % – dritter Schlussvers (ca. 3:10).** Der schwerste: Schwerewechsel läuft, der Weg zum Kristall führt
  vielleicht über eine Lücke. Wer es schafft, hat sechs Sekunden für alles, was er hat.
- **Ende (ca. 3:45).** Höchstens 40 % der Plattform fehlen. Der letzte Treffer fällt in Stille; die Pfeifen
  verstummen einzeln, und sie berührt zum ersten Mal den Boden. Danach `sb_ab_6`: ihr einziger eigener Satz.
- **Gefühl je Phase:** I – lernen und mitlaufen (Rhythmusspiel). II – wiedererkennen (ein Rückblick auf fünf Kapitel
  in fünf Angriffen). III – standhalten (der Boden geht, die Sprache geht, es bleibt das Paar).
- **Solo:** Seelenecho am ersten Kristall setzen, zum zweiten laufen und treffen – dafür dauert der Vers allein 10 s, und
  das Echo hält 20 s und darf vor dem Vers vorbereitet werden, sobald man die Schwelle kommen sieht. `schweigen` legt
  auch solo zwei Zonen.
- **Schwierigkeit:** Veteran – Widerhall auf Zitate. Albtraum – `kanon` (Spirale aus vier Armen), Kristalle wandern.
  Verdammnis – `zitat_doppel`. Ewige Finsternis – `stimmen_der_spieler`, und der Vers bricht nur durch eine echte
  Resonanz; Kristalltreffer liefern dafür Seelenenergie.
