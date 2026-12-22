# Nekromant — Hüter der letzten Schwelle

Klassen-id `nekromant` · Kürzel `ne` · Rolle: Beschwörungen, Seelenschaden, Flüche · Ressource: **Seelenkraft** ·
Waffen: Knochensense, Seelenstab, Ritualbuch · Komplexität 3/3.

Quellen: `src/data/content/classes/nekromant/` (`class.ts`, `abilities.ts`, `defs.ts`, `trees_*.ts`, `index.ts`),
Selbsttest: `tests/unit/data/classes/nekromant.test.ts`. Der Test prüft unter anderem, dass **jede** in den Daten
verwendete Script-id, jedes Flag, jeder Buff und jeder Talentknoten in diesem Dokument vorkommt.

## 1. Klassenfantasie und Spielgefühl

Der Nekromant ist der letzte Totenwächter von Morvain. Er kämpft nie allein: Skelette halten die Front, Geister
jagen, Flüche zermürben — und er selbst erntet, was dabei stirbt. Er ist zerbrechlich (172 LP auf Stufe 1, +17 pro
Stufe, 14 Rüstung), aber mit Vorbereitung beherrscht er den ganzen Raum.

**Kernschleife:** vorbereiten (Diener rufen, Flüche legen) → Tode ernten (Seelenkraft + Seelenfragmente) →
entladen (Seelenexplosion, Leichenexplosion, Schwarze Ernte) → neu aufbauen.

**Seelenkraft** (0–100, +0,5/s, Raumstart 30 %, kein Verfall) kommt aus drei Quellen:

1. Grundangriffe (+3 pro Angriff, egal wie viele Gegner er trifft),
2. **Seelenraub** (+18, doppelt bei Tötung),
3. dem Klassenpassiv **Seelenernte**: Jeder Gegner, der im Umkreis von 8 m stirbt — egal ob durch den Nekromanten,
   seine Diener, einen Schaden-über-Zeit-Effekt oder den Partner — gibt 6 Seelenkraft (Elite/Boss +12) und ein
   **Seelenfragment** (+3 % Seelen-, Schatten- und Dienerschaden, 10 s, bis 5 Stapel). Fällt ein untoter Diener,
   gibt es 4 Seelenkraft zurück.

Das Passiv macht den Nekromanten zu einem natürlichen Koop-Partner: Er profitiert von jedem Kill des Partners,
solange er nah dran bleibt, und mehrere Talente (`nec_gemeinsame_ernte`, `nese_geteilte_seele`, `nef_geteiltes_leid`,
`nesk_knochenwache`) geben dem Partner dafür etwas zurück.

### Die drei Waffen

| Waffe | Grundangriff | Gefühl | Besonderheit |
|---|---|---|---|
| Knochensense | Sensenhieb (`ne_basic_knochensense`) | Nahkampf, weiter 140°-Bogen, 0,38 s pro Hieb | Jeder 3. Hieb ist ein Ernteschnitt (200°, 0,98×, +3 Seelenkraft pro Ziel, höchstens 4) |
| Seelenstab | Seelenbolzen (`ne_basic_seelenstab`) | Fernkampf, schnell (0,26 s), leicht zielsuchend, mobil | Jeder 4. Schuss durchschlägt alles, trifft auf dem Rückweg erneut und bringt 5 Seelenkraft |
| Ritualbuch | Fluchrune (`ne_basic_ritualbuch`) | Mittel (0,38 s), kleine Flächenexplosion mit 0,22 s Verzögerung | 25 % Chance, Getroffene 3 s zu verfluchen — Zünder für alle Fluch-Talente |

### Die drei Spezialisierungen

- **Skelette (`ne_skelette`)** — dauerhafte Diener als zweite Lebensleiste und Schadensquelle. Skelettkrieger
  (Nahkampf), Skelettmagier (Fernkampf), **Leichenexplosion** (eigene Diener sprengen, sie stehen wieder auf),
  Ultimate **Knochengolem** (Tank mit Spott). Entscheidungen: viele schwache oder wenige starke Skelette; fallende
  Diener kehren zurück oder verschießen Splitter; der Schlüsselknoten macht die Diener zum Schadensträger und
  -schwamm, kostet aber eigenen Schaden.
- **Seelen (`ne_seelen`)** — Seelenkraft ist Munition. **Seelenexplosion** verbraucht Fragmente, **Seelenschwarm**
  verteilt Seelenfäule, Geister sind kurzlebige, unangreifbare „lebende DoTs", Ultimate **Geisterarmee**.
  Entscheidungen: Seelenkraft verbrennen oder horten; Geister detonieren oder verstärken dich; der Schlüsselknoten
  macht Seelenexplosion zur Alles-oder-nichts-Entladung.
- **Flüche (`ne_flueche`)** — Schwächungen, Schaden über Zeit, Kontrolle. **Siechtum** (Bodenzone), **Grabesgriff**
  (Verwurzelung), Ultimate **Schwarze Ernte** (erntet alle Schwächungen und DoTs auf einmal). Entscheidungen:
  DoT-Schaden oder Kontrolle; Hinrichten oder Flüche ewig verlängern; der Schlüsselknoten macht dich zum
  Fluchfürsten, der selbst verflucht ist.

## 2. Drei Beispiel-Builds (je 70 Klassenpunkte, Stufe 60)

Die Verteilungen sind im Selbsttest hinterlegt und werden dort auf Gültigkeit geprüft (Voraussetzungen,
Punkt-Schwellen, Exklusivgruppen, Summe 70).

### A — „Knochenfürst" (Skelette, Knochensense): Die Armee spielt, du dirigierst

- **Skelette (30):** alles außer `nesk_elitegarde` und `nesk_knochensturm` — also **Horde**, **Wiederkehr**,
  **Herr der Legion**, Meisterschaft 5/5.
- **Klassenbaum (21):** Knochenmark 3, Knochenpanzer, Totenwache 3, Knochensplitter, Splitterpanzer 2, Totenpakt,
  Meister des Grabes, Seelenhunger 3, Nachhall des Todes, **Knochenbund**, Opferritual, Blutzoll 2, **Knochenabbild**.
- **Verbotene Riten (6):** Gehärtetes Gebein 3 + **Knochenschützen**, Tiefer Zug 1 + **Seelenkette**.
- **Gaben (13):** Zähigkeit 5, Knochenhaut 3, Seelenwächter, Totenruhe, Dunkle Macht 3.

Spielweise: Bis zu 8 Skelettschützen (4 + 2 Horde + 1 Meister des Grabes + 1 Herr der Legion) plus bis zu
4 Skelettmagier (2 + 1 Magierzirkel + 1 Herr der Legion) stehen hinter dir und schießen; du gehst mit der Sense vor, markierst per Grundangriff
das Fokusziel (`nesk_angriffsbefehl`) und sprengst mit Leichenexplosion gezielt zwei Skelette — jede Sprengung gibt
über Knochenernte und das Passiv 24 Seelenkraft zurück, löst Knochensplitter aus und lässt die Diener mit 35 %
Chance zusätzlich doppelt zurückkehren. Dein eigener Schaden ist um 25 % gesenkt, dafür tragen die Diener ein
Viertel deines erlittenen Schadens und Knochenbund gibt bis zu 15 % Schadensreduktion. Stark gegen Einzelziele und
Bosse (konstanter Schaden aus vielen Quellen), schwächer, wenn Flächenschaden die Horde wegfegt.

### B — „Seelenbrenner" (Seelen, Seelenstab): Eine einzige riesige Explosion alle acht Sekunden

- **Seelen (30):** alles außer `nese_seelenbrand` und `nese_rachegeister` — also **Seelenhort**, **Seelenchor**,
  **Überfließende Seele**, Meisterschaft 5/5.
- **Klassenbaum (23):** Seelenhunger 3, Nachhall des Todes, Seelenfluss 3, **Seelenbund**, Splitterseele,
  Gemeinsame Ernte, Grabeskälte 3, Fluchzunge, Lebensentzug 3, Opferritual, Blutzoll 2, **Seelenriss**,
  Seelenresonanz, Seelenüberladung.
- **Verbotene Riten (6):** Tiefer Zug 3 + **Seelenfessel**, Gehärtetes Gebein 1 + **Seelengebundene**.
- **Gaben (11):** Dunkle Macht 5, Todesnähe, Ernteglück, Seelenfokus 4.

Spielweise: Maximale Seelenkraft 224 (100 + 24 + 30 + 20 + 50). Grundangriffe erzeugen keine Seelenkraft mehr —
sie kommt aus Seelenfessel (Kanal), Opferritual (+60), Seelenernte, Seelenriss-Dash und den seelengebundenen
Schemen. Über 60/70 % Füllstand laufen Seelenhort und Seelenbund (+12 % Seelenschaden, +10 % Schaden, −10 %
erlittener Schaden); dann entlädt Seelenexplosion alles auf einmal: bis zu +227 % Schaden aus dem Überschuss plus
Fragmentbonus. Danach bist du leer, verlierst die Hort-Boni und musst neu aufbauen — ein klarer Rhythmus aus
Aufladen und Entladen. Glaskanone: außer Ätherhaut und dem Seelenhort-Bonus kaum Verteidigung.

### C — „Seuchenprediger" (Flüche, Ritualbuch): Alles stirbt langsam, dann alles auf einmal

- **Flüche (30):** alles außer `nef_lehre_ohnmacht` und `nef_vollstreckung` — also **Lehre der Qual**,
  **Ewiges Leiden**, **Fluchfürst**, Meisterschaft 5/5.
- **Klassenbaum (20):** Grabeskälte 3, Fluchzunge, Schwächende Präsenz, Lebensentzug 3, Dunkle Vitalität 3,
  Verfluchte Eintracht, Seelenhunger 3, Nachhall des Todes, Seelenfluss 1, **Fluchbund**, **Schreckensschritt**,
  Seelenresonanz.
- **Verbotene Riten (6):** Langes Leiden 3 + **Seuchenfluch**, Tiefer Zug 1 + **Lebensraub**.
- **Gaben (14):** Zähigkeit 5, Knochenhaut 3, Seelenfokus 5, Grabesstille 1.

Spielweise: Die Fluchrune des Ritualbuchs verflucht, Fluchzunge macht daraus Seelenkraft, Fluch der Schwäche und
Schwächende Präsenz senken den Gegnerschaden. Seuchenfluch steckt ganze Gruppen an, Siechtum hält sie im
verrottenden Boden fest, Ewiges Leiden erneuert Flüche bei jedem Fähigkeitstreffer. Wenn alles mit 4–5
Schwächungen belegt ist, erntet Schwarze Ernte den gesamten Rest-DoT sofort (+20–29 % Schaden pro Schwächung,
Hinrichtung unter 21 % LP). Kaum Burst außerhalb der Ultimate, dafür die beste Flächenkontrolle der Klasse; der
Fluchfürst-Malus (+12 % erlittener Schaden, −25 % Heilung) wird über Lebensraub-Variante, Zähigkeit und Knochenhaut
abgefedert.

**Warum sie sich unterschiedlich spielen:** A steht mitten in seiner Armee und verwaltet Körper auf dem Feld
(Positionierung der Diener, Sprengen, Nachrufen); B hält Abstand, beobachtet die Ressourcenleiste und sucht den
einen perfekten Moment; C spielt um Dauer und Fläche, wechselt ständig Ziele und bereitet die Ultimate vor.

## 3. Fähigkeiten

| Fähigkeit | id | Slot | AZ | Kosten | Vorlauf / Nachlauf | Reichweite | Zielart | Schadensart | Script | Tags |
|---|---|---|---|---|---|---|---|---|---|---|
| Sensenhieb | `ne_basic_knochensense` | Grundangriff (knochensense) | 0 s | 0 | 0,18 / 0,2 s | 3 m | enemy | physical | `ne_basic_knochensense` | melee, aoe, physical |
| Seelenbolzen | `ne_basic_seelenstab` | Grundangriff (seelenstab) | 0 s | 0 | 0,12 / 0,14 s | 13 m | enemy | soul | `ne_basic_seelenstab` | ranged, spell, projectile, soul |
| Fluchrune | `ne_basic_ritualbuch` | Grundangriff (ritualbuch) | 0 s | 0 | 0,18 / 0,2 s | 10 m | ground | shadow | `ground_aoe` | spell, aoe, shadow, curse |
| Grabeswandel | `ne_dash` | Dash (2 Aufl.) | 5 s | 0 | 0 / 0,05 s | 6 m | dir | – | `ne_dash` | movement, shadow |
| Skelettbeschwörung | `ne_skelettbeschwoerung` | Skill · Start | 6 s | 25 | 0,22 / 0,16 s | 6 m | ground | physical | `ne_skelettbeschwoerung` | spell, summon, physical |
| Seelenraub | `ne_seelenraub` | Skill · Start | 5 s | 0 | 0,14 / 0,16 s | 11 m | enemy | soul | `ne_seelenraub` | spell, ranged, soul, drain |
| Todesfluch | `ne_todesfluch` | Skill · Start | 8 s | 20 | 0,2 / 0,16 s | 11 m | ground | shadow | `ne_todesfluch` | spell, aoe, dot, shadow, curse |
| Knochenpanzer | `ne_knochenpanzer` | Skill · Klassenbaum | 14 s | 20 | 0 / 0,1 s | 0 m | self | physical | `ne_knochenpanzer` | spell, shield, aoe, physical, explosive |
| Opferritual | `ne_opferritual` | Skill · Klassenbaum | 16 s | 0 | 0,16 / 0,12 s | 0 m | self | – | `ne_opferritual` | spell, buff, blood, soul |
| Skelettmagier | `ne_skelettmagier` | Skill · Skelette | 10 s | 30 | 0,24 / 0,16 s | 6 m | ground | shadow | `ne_skelettmagier` | spell, summon, shadow |
| Leichenexplosion | `ne_leichenexplosion` | Skill · Skelette | 9 s | 15 | 0,14 / 0,16 s | 12 m | ground | shadow | `ne_leichenexplosion` | spell, aoe, shadow, summon, explosive |
| Knochengolem | `ne_knochengolem` | Ultimate · Skelette | Ladung 100 | 0 | 0,42 / 0,25 s | 7 m | ground | physical | `ne_knochengolem` | spell, summon, aoe, physical, ultimate |
| Seelenexplosion | `ne_seelenexplosion` | Skill · Seelen | 8 s | 35 | 0,22 / 0,18 s | 11 m | ground | soul | `ne_seelenexplosion` | spell, aoe, soul, explosive |
| Seelenschwarm | `ne_seelenschwarm` | Skill · Seelen | 7 s | 25 | 0,16 / 0,16 s | 12 m | enemy | soul | `ne_seelenschwarm` | spell, ranged, projectile, soul |
| Geisterarmee | `ne_geisterarmee` | Ultimate · Seelen | Ladung 100 | 0 | 0,38 / 0,25 s | 0 m | self | soul | `ne_geisterarmee` | spell, summon, aoe, soul, ultimate |
| Siechtum | `ne_siechtum` | Skill · Flüche | 10 s | 30 | 0,22 / 0,16 s | 11 m | ground | shadow | `ne_siechtum` | spell, aoe, zone, dot, shadow, curse |
| Grabesgriff | `ne_grabesgriff` | Skill · Flüche | 12 s | 25 | 0,2 / 0,16 s | 10 m | ground | shadow | `ne_grabesgriff` | spell, aoe, control, shadow, curse |
| Schwarze Ernte | `ne_schwarze_ernte` | Ultimate · Flüche | Ladung 100 | 0 | 0,45 / 0,3 s | 0 m | self | shadow | `ne_schwarze_ernte` | spell, aoe, shadow, soul, curse, ultimate |

### Parameter (Basiswerte aus `AbilityDef.params`)

Parameter mit Basiswert 0 sind inaktiv und werden erst durch einen Talentknoten (Flag + Param-Mod) eingeschaltet.

- `ne_basic_knochensense` (Sensenhieb): coeff 0,53 · arc 140 · comboHits 3 · comboWindow 1,2 · finisherCoeff 0,98 · finisherArc 200 · finisherResource 3 · finisherMaxTargets 4 · lunge 0,6 · knockback 4 · finisherKnockback 7
- `ne_basic_seelenstab` (Seelenbolzen): coeff 0,36 · comboHits 4 · comboWindow 2 · finisherCoeff 0,35 · finisherResource 5 · knockback 2
- `ne_basic_ritualbuch` (Fluchrune): coeff 0,52 · radius 1,8 · delay 0,22 · st_curse 0,25 · st_curse_dur 3 · knockback 3
- `ne_dash` (Grabeswandel): distance 6 · duration 0,2 · iframes 0,25 · trailCoeff 0 · trailResource 0
- `ne_skelettbeschwoerung` (Skelettbeschwörung): count 2 · cap 4 · duration 40 · dmgMul 1 · hpMul 1 · impactCoeff 0,6 · impactRadius 2 · cleaveRadius 0 · archerRange 0 · explodeCoeff 0 · explodeRadius 0 · hitResource 0
- `ne_seelenraub` (Seelenraub): coeff 1,5 · resourceGain 18 · healPct 0,06 · rotDuration 4 · killMul 2 · chains 0 · chainRange 6 · chainFalloff 0,8 · channel 0 · tick 0,25 · tickCoeff 0 · tickResource 0 · partnerRange 12 · partnerHealPct 0
- `ne_todesfluch` (Todesfluch): radius 3 · duration 8 · tickCoeff 0,24 · jumps 2 · jumpRange 5 · maxJumpGeneration 3 · spreadInterval 0 · spreadRadius 0 · doomDelay 0 · doomCoeff 0 · doomLowHpBonus 0 · sigilRoot 0 · maxSigils 2
- `ne_knochenpanzer` (Knochenpanzer): shieldPct 0,2 · duration 6 · burstCoeff 1,4 · burstRadius 4 · minionShieldPct 0
- `ne_opferritual` (Opferritual): hpCostPct 0,12 · resourceGain 40 · buffPct 0,2 · duration 6
- `ne_skelettmagier` (Skelettmagier): count 1 · cap 2 · duration 40 · dmgMul 1 · hpMul 1 · curseDuration 0
- `ne_leichenexplosion` (Leichenexplosion): maxMinions 2 · pickRadius 5 · radius 3,5 · coeff 2,2 · stagger 0,15 · reviveDelay 3 · reviveHpPct 0,5 · fallbackCoeff 1,1 · knockback 5
- `ne_knochengolem` (Knochengolem): duration 25 · slamCoeff 3,5 · slamRadius 5 · stun 1,5 · hpMul 1 · dmgMul 1 · pulseInterval 0 · pulseRadius 8 · knockback 6
- `ne_seelenexplosion` (Seelenexplosion): coeff 2,4 · radius 4 · delay 0,35 · fragmentCoeff 0,3 · rotBonusPct 0,25 · overflowPct 0 · knockback 5
- `ne_seelenschwarm` (Seelenschwarm): count 5 · coeff 0,6 · spreadDeg 70 · rotStacks 1 · rotDuration 4
- `ne_geisterarmee` (Geisterarmee): count 6 · duration 12 · dmgMul 1 · novaCoeff 1,5 · novaRadius 6 · fear 1,5 · endCoeff 0 · endRadius 2,5
- `ne_siechtum` (Siechtum): radius 4 · duration 8 · tickInterval 0,5 · tickCoeff 0,18 · rotInterval 1 · rotDuration 3 · slowDuration 1
- `ne_grabesgriff` (Grabesgriff): radius 3,5 · delay 0,4 · coeff 1,2 · rootDuration 2 · weakenDuration 5 · silenceDuration 0
- `ne_schwarze_ernte` (Schwarze Ernte): radius 9 · coeff 4 · perDebuffPct 0,2 · maxDebuffs 5 · dotBurstPct 1 · executePct 0,15 · harvestHealPct 0,03 · harvestResource 10 · maxHarvest 10

### Projektile, Zonen, Beschwörungen

- Projektil `ne_proj_seelenbolzen`: Tempo 20 m/s, Radius 0,3 m, Lebensdauer 0,7 s, Durchschlag 0, Zielsuche 1,2 rad/s, Visual `orb_soul`
- Projektil `ne_proj_seelenlicht`: Tempo 16 m/s, Radius 0,45 m, Lebensdauer 0,85 s, Durchschlag unbegrenzt, kehrt zurück, Visual `skull_soul`
- Projektil `ne_proj_seelenschwarm`: Tempo 12 m/s, Radius 0,3 m, Lebensdauer 2,4 s, Durchschlag 0, Zielsuche 6 rad/s, Visual `skull_soul_small`
- Projektil `ne_proj_knochenbolzen`: Tempo 14 m/s, Radius 0,3 m, Lebensdauer 1 s, Durchschlag 0, Visual `bolt_shadow`
- Projektil `ne_proj_knochenpfeil`: Tempo 22 m/s, Radius 0,2 m, Lebensdauer 0,6 s, Durchschlag 0, Visual `arrow_physical`
- Projektil `ne_proj_grabpfeil`: Tempo 22 m/s, Radius 0,28 m, Lebensdauer 0,6 s, Durchschlag 1, Visual `spear_physical`
- Projektil `ne_proj_fluchbolzen`: Tempo 14 m/s, Radius 0,35 m, Lebensdauer 1 s, Durchschlag 0, Visual `skull_shadow`
- Projektil `ne_proj_seelenkugel`: Tempo 18 m/s, Radius 0,2 m, Lebensdauer 3 s, Durchschlag unbegrenzt, kehrt zurück, Visual `orb_soul`
- Projektil `ne_proj_blutkugel`: Tempo 18 m/s, Radius 0,2 m, Lebensdauer 3 s, Durchschlag unbegrenzt, kehrt zurück, Visual `orb_blood`
- Projektil `ne_proj_knochensplitter`: Tempo 16 m/s, Radius 0,25 m, Lebensdauer 0,45 s, Durchschlag 1, Visual `shard_physical`
- Zone `ne_zone_siechtum`: circle, Radius 4 m, Dauer 8 s, Tick 0,5 s, Tags curse_field, shadow, Visual `cloud_shadow`
- Zone `ne_zone_grabesgriff`: circle, Radius 3,5 m, Dauer 2 s, Tick 0,5 s, Tags curse_field, shadow, Visual `field_shadow`
- Zone `ne_zone_fluchsiegel`: circle, Radius 3 m, Dauer 20 s, Tick 0,25 s, Tags shadow_trap, curse_field, shadow, Visual `trap_shadow`, Falle (scharf nach 0,6 s)

| id | Name | KI | LP-Anteil | Schadenskoeff. | Tempo | Dauer | Limit | Angriff | Tags |
|---|---|---|---|---|---|---|---|---|---|
| `summon_skelettkrieger` | Skelettkrieger | melee | 0,35 | 0,2 | 5,6 m/s | 40 s | 4 | 1,6 m · alle 1,4 s · physical | summon, skeleton, undead |
| `summon_skelettmagier` | Skelettmagier | ranged | 0,22 | 0,42 | 4,6 m/s | 40 s | 2 | 10 m · alle 2,25 s · shadow · `ne_proj_knochenbolzen` | summon, skeleton, undead, caster |
| `summon_knochengolem` | Knochengolem | tank (Spott) | 1,8 | 1,2 | 3,8 m/s | 25 s | 1 | 2,4 m · alle 2,6 s · physical · Fläche 2,5 m · slow | summon, skeleton, undead, golem |
| `summon_geist` | Geist | melee | 0,2 | 0,24 | 8 m/s | 10 s | 6 | 1,4 m · alle 1,1 s · soul | summon, spirit, soul, flying, untargetable |
| `summon_knochenlaeufer` | Knochenläufer | kamikaze | 0,12 | 1 | 8,5 m/s | 6 s | 8 | 1 m · alle 0,25 s · physical · Fläche 2,5 m | summon, skeleton, explosive |

Die Zuordnung Fähigkeit → Definition steht typisiert in `NE_ABILITY_DEFS` (`defs.ts`, re-exportiert aus `index.ts`).

## 4. Talentbäume

113 Knoten, 196 Ränge insgesamt (Budget eines Stufe-60-Charakters: ≈ 70 Punkte). 20 Knoten (17,7 %) sind reine
Wertsteigerungen; alle übrigen sind Trigger, Fähigkeits-Mods, Mechaniken oder Zweige. Schwellen
(`requiredPoints`) je Tier — Klassenbaum: 0/2/5/8/11/14/18/22/26/30 · Spezialisierungen: 0/2/4/6/9/11/14/18/20 ·
Riten: 0/1 · Gaben: 0/3/7/12. Die Fähigkeitsknoten der Spezialisierungen verlangen Stufe 4 und 8, Ultimates Stufe 12, Schlüsselknoten Stufe 30, Riten-Varianten Stufe 8.

#### Pfad des Totenwächters — `nekromant_class` (30 Knoten, 50 Ränge)

| Pos (x,y) | Knoten | id | Art | Ränge | Bedingung | Wirkung (bei maximalem Rang) |
|---|---|---|---|---|---|---|
| 1,0 | Knochenmark | `nec_knochenmark` | Passiv | 3 | – | Deine Diener erhalten +18 % Leben. |
| 4,0 | Seelenhunger | `nec_seelenhunger` | Passiv | 3 | – | +24 maximale Seelenkraft. |
| 7,0 | Grabeskälte | `nec_grabeskaelte` | Passiv | 3 | – | +9 % Schatten- und Seelenschaden. |
| 1,1 | Knochenpanzer | `nec_knochenpanzer` | Aktiv | 1 | 2 Pkt. · nach Knochenmark | Schaltet die Fähigkeit Knochenpanzer frei: ein Schild aus Gebein, der beim Zerbrechen in Splittern explodiert. |
| 4,1 | Nachhall des Todes | `nec_nachhall` | Mechanik | 1 | 2 Pkt. · nach Seelenhunger | Jeder 5. Tod in deiner Nähe verkürzt alle deine laufenden Abklingzeiten um 1 s. |
| 7,1 | Fluchzunge | `nec_fluchzunge` | Mechanik | 1 | 2 Pkt. · nach Grabeskälte | Jeder Fluch, den du verhängst, gewährt dir 3 Seelenkraft (höchstens einmal alle 0,5 s). |
| 0,2 | Totenwache | `nec_totenwache` | Passiv | 3 | 5 Pkt. · nach Knochenmark | Deine Diener verursachen +12 % Schaden. |
| 3,2 | Opferritual | `nec_opferritual` | Aktiv | 1 | 5 Pkt. · nach Nachhall des Todes | Schaltet die Fähigkeit Opferritual frei: Du tauschst eigenes Leben gegen Seelenkraft und einen Schadensrausch für dich und deine Diener. |
| 5,2 | Seelenfluss | `nec_seelenfluss` | Passiv | 3 | 5 Pkt. · nach Seelenhunger | +6 % Abklingzeitverringerung. |
| 7,2 | Schwächende Präsenz | `nec_schwaechende_praesenz` | Mechanik | 1 | 5 Pkt. · nach Fluchzunge | Gegner im Umkreis von 5 m um dich sind dauerhaft geschwächt und teilen weniger Schaden aus. |
| 1,3 | Knochensplitter | `nec_knochensplitter` | Mechanik | 1 | 8 Pkt. · nach Totenwache | Fällt einer deiner untoten Diener, zerbirst er: 80 % Waffenschaden im Umkreis von 3 m. |
| 3,3 | Knochenbund | `nec_bund_knochen` | Zweig | 1 | 8 Pkt. · nach Nachhall des Todes · exklusiv `nec_bund` | Bund mit dem Gebein: Für jeden lebenden Diener erleidest du 3 % weniger Schaden (höchstens 5 Diener zählen). |
| 4,3 | Seelenbund | `nec_bund_seele` | Zweig | 1 | 8 Pkt. · nach Nachhall des Todes · exklusiv `nec_bund` | Bund mit der Seele: Solange du über 70 % Seelenkraft hältst, verursachst du 10 % mehr Schaden. |
| 5,3 | Fluchbund | `nec_bund_fluch` | Zweig | 1 | 8 Pkt. · nach Nachhall des Todes · exklusiv `nec_bund` | Bund mit dem Fluch: +6 % Schaden gegen geschwächte Ziele. Tötest du einen verfluchten Gegner, springt sein Fluch für 4 s auf alle Gegner in 4 m über. |
| 7,3 | Lebensentzug | `nec_lebensentzug` | Passiv | 3 | 8 Pkt. · nach Fluchzunge | +3 % Lebensraub. |
| 1,4 | Splitterpanzer | `nec_splitterpanzer` | Mod | 2 | 11 Pkt. · nach Knochenpanzer | Knochenpanzer: +80 % Splitterschaden und +8 Prozentpunkte Schildstärke. Auf Rang 2 erhalten auch deine Diener einen Schild in halber Stärke. |
| 3,4 | Blutzoll | `nec_blutzoll` | Mod | 2 | 11 Pkt. · nach Opferritual | Opferritual: +20 Seelenkraft und 4 Prozentpunkte weniger LP-Kosten. |
| 5,4 | Splitterseele | `nec_splitterseele` | Mechanik | 1 | 11 Pkt. · nach Nachhall des Todes | Jeder Tod in deiner Nähe schärft zusätzlich deinen Blick: +2 % kritische Trefferchance für 10 s, bis zu 5-fach stapelbar. |
| 7,4 | Dunkle Vitalität | `nec_dunkle_vitalitaet` | Passiv | 3 | 11 Pkt. · nach Lebensentzug | +12 % maximale LP. |
| 1,5 | Totenpakt | `nec_totenpakt` | Koop | 1 | 14 Pkt. · nach Totenwache | Geht dein Partner zu Boden, erheben sich 2 Skelettkrieger an seiner Seite (15 s) und du belebst 10 s lang 50 % schneller wieder. |
| 4,5 | Gemeinsame Ernte | `nec_gemeinsame_ernte` | Koop | 1 | 14 Pkt. · nach Nachhall des Todes | Stirbt ein Gegner in deiner Nähe, während dein Partner höchstens 10 m entfernt ist, erhaltet ihr 1 Seelenenergie und dein Partner wird um 1 % seiner maximalen LP geheilt (höchstens alle 0,5 s). |
| 7,5 | Verfluchte Eintracht | `nec_fluchsynergie` | Synergie | 1 | 14 Pkt. · nach Schwächende Präsenz | Löst du mit deinem Partner eine Synergie aus, werden alle Gegner in 8 m für 5 s verflucht und du erhältst 10 Seelenkraft. |
| 1,6 | Meister des Grabes | `nec_meister_des_grabes` | Mechanik | 1 | 18 Pkt. · nach Totenwache | +1 maximaler Skelettkrieger. Jede Beschwörung gewährt dir einen Schild in Höhe von 4 % deiner maximalen LP für 4 s (höchstens alle 3 s). |
| 3,6 | Knochenabbild | `nec_wandel_gebein` | Zweig | 1 | 18 Pkt. · exklusiv `nec_wandel` | Grabeswandel hinterlässt einen Skelettkrieger, der 8 s für dich kämpft (höchstens alle 4 s). |
| 4,6 | Seelenriss | `nec_wandel_seelenriss` | Zweig | 1 | 18 Pkt. · exklusiv `nec_wandel` | Grabeswandel fügt allen durchquerten Gegnern 110 % Waffenschaden als Seelenschaden zu und gewährt 3 Seelenkraft pro Treffer. |
| 5,6 | Schreckensschritt | `nec_wandel_schrecken` | Zweig | 1 | 18 Pkt. · exklusiv `nec_wandel` | Grabeswandel versetzt Gegner in 3,5 m um dich für 1,2 s in Furcht (höchstens alle 6 s). |
| 7,6 | Seelenresonanz | `nec_seelenresonanz` | Synergie | 1 | 18 Pkt. | Dein Seelenakt füllt 50 % deiner Seelenkraft auf und gewährt euch beiden 8 s lang 15 % mehr Schaden. |
| 4,7 | Seelenüberladung | `nec_seelenueberladung` | Mechanik | 1 | 22 Pkt. | Wirkst du eine Fähigkeit, während du über 90 % Seelenkraft hältst, entlädt sich eine Seelennova: 150 % Waffenschaden im Umkreis von 4,5 m (höchstens alle 3 s). |
| 4,8 | Seelengefäß | `nec_seelengefaess` | Mechanik | 1 | 26 Pkt. · nach Seelenüberladung | Fällst du unter 30 % LP, zerbricht ein Seelengefäß: Es heilt dich um 20 % deiner maximalen LP, gewährt 5 s lang einen Schild von 15 % und versetzt Gegner in 5 m in Furcht. Einmal alle 90 s. |
| 4,9 | Herr der Schwelle | `nec_herr_der_schwelle` | Meisterschaft | 5 | 30 Pkt. · Stufe 25 · nach Seelengefäß | +10 % Seelen-, Schatten- und Dienerschaden. Auf Rang 5 beginnst du jeden Raum mit 50 % zusätzlicher Seelenkraft. |

#### Skelette — `ne_skelette` (19 Knoten, 32 Ränge)

| Pos (x,y) | Knoten | id | Art | Ränge | Bedingung | Wirkung (bei maximalem Rang) |
|---|---|---|---|---|---|---|
| 3,0 | Knochenhandwerk | `nesk_knochenhandwerk` | Passiv | 3 | – | Deine Diener erhalten +24 % Leben. |
| 5,0 | Rostige Klingen | `nesk_scharfe_klingen` | Passiv | 3 | – | Deine Diener verursachen +12 % Schaden. |
| 2,1 | Grabesruf | `nesk_grabesruf` | Mod | 2 | 2 Pkt. | Skelettbeschwörung: −1,5 s Abklingzeit und −6 Seelenkraft Kosten. |
| 4,1 | Skelettmagier | `nesk_skelettmagier` | Aktiv | 1 | 2 Pkt. · Stufe 4 | Schaltet die Fähigkeit Skelettmagier frei: ein Fernkämpfer aus Gebein, der Gegner mit Schattenbolzen beschießt. |
| 6,1 | Angriffsbefehl | `nesk_angriffsbefehl` | Mechanik | 1 | 2 Pkt. | Deine Diener stürzen sich auf das Ziel deines Grundangriffs und greifen 3 s lang 20 % schneller an. |
| 2,2 | Knochenernte | `nesk_knochenernte` | Mechanik | 1 | 4 Pkt. · nach Grabesruf | Fällt einer deiner untoten Diener, erhältst du 8 Seelenkraft und die Abklingzeit von Skelettbeschwörung sinkt um 1,5 s. |
| 4,2 | Leichenexplosion | `nesk_leichenexplosion` | Aktiv | 1 | 4 Pkt. · Stufe 8 · nach Skelettmagier | Schaltet die Fähigkeit Leichenexplosion frei: Du sprengst deine eigenen Skelette – sie erheben sich kurz darauf erneut. |
| 6,2 | Magierzirkel | `nesk_magierzirkel` | Mod | 2 | 4 Pkt. · nach Skelettmagier | Skelettmagier verursachen +30 % Schaden. Auf Rang 2: +1 Skelettmagier, und ihre Bolzen verfluchen für 3 s. |
| 3,3 | Horde | `nesk_horde` | Zweig | 1 | 6 Pkt. · exklusiv `nesk_trupp` | Masse statt Klasse: +2 maximale Skelettkrieger und +1 pro Beschwörung, aber jedes Skelett hat 25 % weniger Leben und 15 % weniger Schaden. |
| 5,3 | Elitegarde | `nesk_elitegarde` | Zweig | 1 | 6 Pkt. · exklusiv `nesk_trupp` | Klasse statt Masse: Nur noch 2 Skelettkrieger (1 pro Beschwörung) – dafür Grabwächter mit +90 % Leben, +80 % Schaden und Rundumschlägen. |
| 7,3 | Sprengknochen | `nesk_sprengknochen` | Mod | 2 | 6 Pkt. · nach Leichenexplosion | Leichenexplosion: +1 m Radius und +60 % Schaden. Auf Rang 2 erheben sich gesprengte Diener 1,5 s früher. |
| 4,4 | Knochengolem | `nesk_knochengolem` | Ultimate | 1 | 9 Pkt. · Stufe 12 · nach Leichenexplosion | Schaltet die ultimative Fähigkeit Knochengolem frei: ein Koloss aus Gebein, der beim Auftauchen alles betäubt und danach die Front hält. |
| 7,4 | Knochenwache | `nesk_knochenwache` | Koop | 1 | 9 Pkt. | Ist dein Partner höchstens 12 m entfernt, weicht ihm eines deiner Skelette nicht von der Seite und verspottet seine Angreifer. Er erleidet dabei 6 % weniger Schaden. |
| 2,5 | Totentanz | `nesk_totentanz` | Synergie | 1 | 11 Pkt. | Löst du mit deinem Partner eine Synergie aus, geraten deine Diener 6 s in Raserei: +40 % Angriffstempo und +25 % Schaden. |
| 4,5 | Golemherz | `nesk_golemherz` | Mod | 3 | 11 Pkt. · nach Knochengolem | Knochengolem: +9 s Dauer und +120 % Aufschlagschaden. Auf Rang 3 verspottet der Golem alle 6 s sämtliche Gegner in 8 m und härtet dabei kurz aus. |
| 3,6 | Wiederkehr | `nesk_wiederkehr` | Zweig | 1 | 14 Pkt. · exklusiv `nesk_tod` | Fällt einer deiner untoten Diener, erhebt er sich mit 35 % Wahrscheinlichkeit als Skelettkrieger für 20 s erneut. |
| 5,6 | Knochensturm | `nesk_knochensturm` | Zweig | 1 | 14 Pkt. · exklusiv `nesk_tod` | Fällt einer deiner untoten Diener, schleudert er 8 Knochensplitter in alle Richtungen (je 45 % Waffenschaden, durchschlagen einen Gegner). |
| 4,7 | Herr der Legion | `nesk_herr_der_legion` | Schlüssel | 1 | 18 Pkt. · Stufe 30 | +1 maximaler Skelettkrieger, +1 maximaler Skelettmagier und +20 % Dienerschaden. Ein Viertel des Schadens, den du erleidest, tragen deine untoten Diener für dich. Der Preis: Deine eigenen Grundangriffe und Fähigkeiten verursachen 25 % weniger Schaden. |
| 4,8 | Meister der Gebeine | `nesk_meister_der_gebeine` | Meisterschaft | 5 | 20 Pkt. | +10 % Leben und Schaden deiner Diener. Auf Rang 5 ruft Skelettbeschwörung 1 Skelett mehr pro Wirkung. |

#### Seelen — `ne_seelen` (20 Knoten, 32 Ränge)

| Pos (x,y) | Knoten | id | Art | Ränge | Bedingung | Wirkung (bei maximalem Rang) |
|---|---|---|---|---|---|---|
| 3,0 | Seelenfeuer | `nese_seelenfeuer` | Passiv | 3 | – | +12 % Seelenschaden. |
| 5,0 | Weites Gefäß | `nese_weites_gefaess` | Passiv | 3 | – | +30 maximale Seelenkraft und +1,5 Seelenkraft pro Sekunde. |
| 2,1 | Zehrende Seelen | `nese_zehrende_seelen` | Mechanik | 1 | 2 Pkt. | Dein Seelenschaden verursacht mit 20 % Wahrscheinlichkeit 3 s Seelenfäule. |
| 4,1 | Seelenexplosion | `nese_seelenexplosion` | Aktiv | 1 | 2 Pkt. · Stufe 4 | Schaltet die Fähigkeit Seelenexplosion frei: eine verzögerte Detonation, die deine Seelenfragmente verbraucht. |
| 6,1 | Geisterecho | `nese_geisterecho` | Mechanik | 1 | 2 Pkt. | Tötest du einen Gegner mit Seelenschaden, erhebt sich mit 25 % Wahrscheinlichkeit sein Geist und kämpft 8 s für dich. |
| 2,2 | Nachbeben | `nese_nachbeben` | Mod | 2 | 4 Pkt. · nach Seelenexplosion | Seelenexplosion: +1 m Radius und +20 % Waffenschaden je verbrauchtem Seelenfragment. |
| 4,2 | Seelenschwarm | `nese_seelenschwarm` | Aktiv | 1 | 4 Pkt. · Stufe 8 · nach Seelenexplosion | Schaltet die Fähigkeit Seelenschwarm frei: suchende Seelen, die sich ihre Ziele selbst wählen und Seelenfäule hinterlassen. |
| 6,2 | Hungrige Geister | `nese_hungrige_geister` | Mechanik | 1 | 4 Pkt. · nach Geisterecho | Jeder Treffer eines deiner Geister gewährt dir 1 Seelenkraft (höchstens 6 pro Sekunde). |
| 3,3 | Seelenbrand | `nese_seelenbrand` | Zweig | 1 | 6 Pkt. · exklusiv `nese_quelle` | Verbrennen: Jede gewirkte Fähigkeit gewährt dir +3 % Schaden für 6 s, bis zu 8-fach stapelbar. |
| 5,3 | Seelenhort | `nese_seelenhort` | Zweig | 1 | 6 Pkt. · exklusiv `nese_quelle` | Horten: Solange du über 60 % Seelenkraft hältst, verursachst du +12 % Seelenschaden und erleidest 10 % weniger Schaden. |
| 7,3 | Schwarmgeist | `nese_schwarmgeist` | Mod | 2 | 6 Pkt. · nach Seelenschwarm | Seelenschwarm: +2 Seelen. Auf Rang 2 hinterlässt jede Seele 1 zusätzlichen Stapel Seelenfäule. |
| 1,4 | Geteilte Seele | `nese_geteilte_seele` | Koop | 1 | 9 Pkt. | Wirkst du eine Seelenfähigkeit, während dein Partner höchstens 10 m entfernt ist, erhält er 5 s lang +8 % Schaden und wird um 2 % seiner maximalen LP geheilt (höchstens alle 4 s). |
| 4,4 | Geisterarmee | `nese_geisterarmee` | Ultimate | 1 | 9 Pkt. · Stufe 12 · nach Seelenschwarm | Schaltet die ultimative Fähigkeit Geisterarmee frei: Du öffnest die Schwelle und ein Schwarm Geister jagt alles Lebende. |
| 2,5 | Widerhall | `nese_widerhall` | Synergie | 1 | 11 Pkt. | Löst du mit deinem Partner eine Synergie aus, ruft ihr Widerhall 2 Geister herbei (8 s) und gewährt dir 15 Seelenkraft. |
| 4,5 | Heerschar | `nese_heerschar` | Mod | 3 | 11 Pkt. · nach Geisterarmee | Geisterarmee: +3 Geister und +3 s Dauer. Auf Rang 3 detonieren die Geister am Ende für je 100 % Waffenschaden. |
| 6,5 | Ätherhaut | `nese_aetherhaut` | Mechanik | 1 | 11 Pkt. | Ein Fünftel jedes Schadens, den du erleidest, trägt stattdessen deine Seelenkraft (1 Seelenkraft je 1 % deiner maximalen LP), solange sie reicht. |
| 3,6 | Rachegeister | `nese_rachegeister` | Zweig | 1 | 14 Pkt. · exklusiv `nese_geister` | Erlischt einer deiner Geister, detoniert er: 80 % Waffenschaden als Seelenschaden im Umkreis von 2,5 m. |
| 5,6 | Seelenchor | `nese_seelenchor` | Zweig | 1 | 14 Pkt. · exklusiv `nese_geister` | Jeder deiner aktiven Geister erhöht deinen Schaden um 2 % (höchstens 6 Geister zählen). |
| 4,7 | Überfließende Seele | `nese_ueberfliessende_seele` | Schlüssel | 1 | 18 Pkt. · Stufe 30 | +50 maximale Seelenkraft. Seelenexplosion verbraucht deine gesamte Seelenkraft und verursacht je zusätzlich verbrauchtem Punkt +1,2 % Schaden. Der Preis: Deine Grundangriffe erzeugen keine Seelenkraft mehr. |
| 4,8 | Meister der Seelen | `nese_meister_der_seelen` | Meisterschaft | 5 | 20 Pkt. | +10 % Seelenschaden und +20 maximale Seelenkraft. Auf Rang 5 erhebt sich aus jedem 8. Tod in deiner Nähe ein Geist. |

#### Flüche — `ne_flueche` (20 Knoten, 32 Ränge)

| Pos (x,y) | Knoten | id | Art | Ränge | Bedingung | Wirkung (bei maximalem Rang) |
|---|---|---|---|---|---|---|
| 3,0 | Bosheit | `nef_bosheit` | Passiv | 3 | – | +9 % Schaden über Zeit. |
| 5,0 | Lange Schatten | `nef_lange_schatten` | Passiv | 3 | – | Deine Statuseffekte halten 18 % länger an. |
| 2,1 | Fluch der Schwäche | `nef_fluch_der_schwaeche` | Mechanik | 1 | 2 Pkt. | Jeder Fluch, den du verhängst, schwächt das Ziel zusätzlich für 4 s. |
| 4,1 | Siechtum | `nef_siechtum` | Aktiv | 1 | 2 Pkt. · Stufe 4 | Schaltet die Fähigkeit Siechtum frei: verrottender Boden, der Gegner verlangsamt und mit Seelenfäule überzieht. |
| 6,1 | Verderbnis | `nef_verderbnis` | Mechanik | 1 | 2 Pkt. | Grundangriffe gegen verfluchte Ziele verursachen 1 Stapel Seelenfäule für 3 s (höchstens einmal pro Sekunde). |
| 2,2 | Tiefes Siechtum | `nef_tiefes_siechtum` | Mod | 2 | 4 Pkt. · nach Siechtum | Siechtum: +1 m Radius und +3 s Dauer. |
| 4,2 | Grabesgriff | `nef_grabesgriff` | Aktiv | 1 | 4 Pkt. · Stufe 8 · nach Siechtum | Schaltet die Fähigkeit Grabesgriff frei: Totenhände verwurzeln und schwächen alle Gegner im Zielbereich. |
| 6,2 | Todesangst | `nef_todesangst` | Mechanik | 1 | 4 Pkt. · nach Verderbnis | Tötest du einen verfluchten Gegner, fliehen alle Gegner in 4 m für 1,2 s (höchstens alle 3 s). |
| 3,3 | Lehre der Qual | `nef_lehre_qual` | Zweig | 1 | 6 Pkt. · exklusiv `nef_lehre` | +10 % Schaden über Zeit, und deine Schaden-über-Zeit-Effekte können kritisch treffen. |
| 5,3 | Lehre der Ohnmacht | `nef_lehre_ohnmacht` | Zweig | 1 | 6 Pkt. · exklusiv `nef_lehre` | Jeder Fluch, den du verhängst, verlangsamt das Ziel für 4 s, und Grabesgriff hält 1 s länger fest. |
| 7,3 | Würgegriff | `nef_wuergegriff` | Mod | 2 | 6 Pkt. · nach Grabesgriff | Grabesgriff: +80 % Schaden und +2 s Schwächung. Auf Rang 2 verstummen Getroffene zusätzlich für 2 s. |
| 1,4 | Geteiltes Leid | `nef_geteiltes_leid` | Koop | 1 | 9 Pkt. | Verfluchst du einen Gegner, während dein Partner höchstens 12 m entfernt ist, verursacht er 6 s lang 10 % mehr Schaden gegen geschwächte Ziele. |
| 4,4 | Schwarze Ernte | `nef_schwarze_ernte` | Ultimate | 1 | 9 Pkt. · Stufe 12 · nach Grabesgriff | Schaltet die ultimative Fähigkeit Schwarze Ernte frei: Eine Schattensense erntet alles Leid im weiten Umkreis auf einmal. |
| 2,5 | Zwillingsfluch | `nef_zwillingsfluch` | Synergie | 1 | 11 Pkt. | Löst du mit deinem Partner eine Synergie aus, werden alle Gegner in 8 m verflucht und für 5 s verwundbar – und die Abklingzeit von Todesfluch wird zurückgesetzt. |
| 4,5 | Reiche Ernte | `nef_reiche_ernte` | Mod | 3 | 11 Pkt. · nach Schwarze Ernte | Schwarze Ernte: Hinrichtungsschwelle +6 Prozentpunkte und +9 Prozentpunkte Schaden je Schwächung. Auf Rang 3: +10 Seelenkraft je geernteter Seele. |
| 6,5 | Seelenpein | `nef_seelenpein` | Mechanik | 1 | 11 Pkt. | Jede 6. Seelenfäule, die du verursachst, entlädt sich: 80 % Waffenschaden als Seelenschaden im Umkreis von 3 m (höchstens alle 0,5 s). |
| 3,6 | Vollstreckung | `nef_vollstreckung` | Zweig | 1 | 14 Pkt. · exklusiv `nef_ende` | Deine Treffer gegen verfluchte Ziele unter 20 % LP reißen zusätzlich 6 % ihrer maximalen LP heraus (Bosse: ein Zehntel davon). |
| 5,6 | Ewiges Leiden | `nef_ewiges_leiden` | Zweig | 1 | 14 Pkt. · exklusiv `nef_ende` | Fähigkeitstreffer gegen verfluchte Ziele erneuern den Fluch für 4 s und fügen einen Stapel Seelenfäule hinzu. +5 % Schaden gegen Bosse. |
| 4,7 | Fluchfürst | `nef_fluchfuerst` | Schlüssel | 1 | 18 Pkt. · Stufe 30 | +15 % Schaden über Zeit, +40 % Statusdauer, und alle 3 s wird ein zufälliger Gegner in 10 m verflucht. Der Preis: Der Fluch frisst auch an dir – du erleidest 12 % mehr Schaden und erhältst 25 % weniger Heilung. |
| 4,8 | Meister der Flüche | `nef_meister_der_flueche` | Meisterschaft | 5 | 20 Pkt. | +10 % Schaden über Zeit und Statusdauer. Auf Rang 5 springt Todesfluch auf 1 zusätzlichen Gegner über. |

#### Verbotene Riten — `nekromant_mods` (12 Knoten, 18 Ränge)

| Pos (x,y) | Knoten | id | Art | Ränge | Bedingung | Wirkung (bei maximalem Rang) |
|---|---|---|---|---|---|---|
| 1,0 | Gehärtetes Gebein | `nem_sk_verstaerkung` | Mod | 3 | – | Skelettbeschwörung: +24 % Skelettschaden und +60 % Schaden beim Hervorbrechen. Auf Rang 3: +1 m Radius beim Hervorbrechen. |
| 0,1 | Knochenschützen | `nem_sk_schuetzen` | Zweig | 1 | 1 Pkt. · Stufe 8 · nach Gehärtetes Gebein · exklusiv `nem_skelett` | Deine Skelettkrieger werden zu Knochenschützen: Sie schießen aus 9 m Entfernung, haben aber 30 % weniger Leben. |
| 1,1 | Opferbrut | `nem_sk_opferbrut` | Zweig | 1 | 1 Pkt. · Stufe 8 · nach Gehärtetes Gebein · exklusiv `nem_skelett` | Statt Kriegern erheben sich 2 zusätzliche Knochenläufer, die auf Gegner zurennen und für 130 % Waffenschaden explodieren. Sie halten nur 6 s, und die Beschwörung kostet 5 Seelenkraft weniger. |
| 2,1 | Seelengebundene | `nem_sk_seelengebunden` | Zweig | 1 | 1 Pkt. · Stufe 8 · nach Gehärtetes Gebein · exklusiv `nem_skelett` | Deine Skelettkrieger werden zu seelengebundenen Schemen: Sie verursachen Seelenschaden, zählen als Geister, und jeder ihrer Treffer gewährt dir 1 Seelenkraft. Ihre Dauer ist halbiert. |
| 4,0 | Tiefer Zug | `nem_sr_tiefer_zug` | Mod | 3 | – | Seelenraub: +45 % Schaden und +6 Seelenkraft. Auf Rang 3: −1 s Abklingzeit. |
| 3,1 | Seelenkette | `nem_sr_seelenkette` | Zweig | 1 | 1 Pkt. · Stufe 8 · nach Tiefer Zug · exklusiv `nem_seelenraub` | Seelenraub springt auf bis zu 3 weitere Gegner über (je 20 % weniger Schaden) und raubt von jedem Seelenkraft – dafür 8 Seelenkraft weniger pro Ziel. |
| 4,1 | Seelenfessel | `nem_sr_seelenfessel` | Zweig | 1 | 1 Pkt. · Stufe 8 · nach Tiefer Zug · exklusiv `nem_seelenraub` | Seelenraub wird zu einem 2 s langen Kanal: Alle 0,25 s 36 % Waffenschaden und 4 Seelenkraft, dazu wird das Ziel verlangsamt. Du bewegst dich dabei nur langsam. |
| 5,1 | Lebensraub | `nem_sr_lebensraub` | Zweig | 1 | 1 Pkt. · Stufe 8 · nach Tiefer Zug · exklusiv `nem_seelenraub` | Seelenraub stiehlt Leben statt Seelenkraft: Er heilt dich um 6 Prozentpunkte mehr und deinen Partner in 12 m um 5 % seiner maximalen LP – erzeugt aber keine Seelenkraft mehr. |
| 7,0 | Langes Leiden | `nem_tf_langes_leiden` | Mod | 3 | – | Todesfluch: +9 % Waffenschaden pro Sekunde und +3 s Dauer. Auf Rang 3 springt er auf 1 zusätzlichen Gegner über. |
| 6,1 | Seuchenfluch | `nem_tf_seuche` | Zweig | 1 | 1 Pkt. · Stufe 8 · nach Langes Leiden · exklusiv `nem_todesfluch` | Der Fluch wird zur Seuche und verursacht Giftschaden. Statt beim Tod überzuspringen, steckt jeder Verfluchte alle 2 s Gegner in 2,5 m um sich an. |
| 7,1 | Todesurteil | `nem_tf_todesurteil` | Zweig | 1 | 1 Pkt. · Stufe 8 · nach Langes Leiden · exklusiv `nem_todesfluch` | Der Fluch trifft nur noch ein Ziel und verursacht keinen Schaden über Zeit. Dafür vollstreckt er sich nach 4 s mit 600 % Waffenschaden (+50 % gegen Ziele unter 35 % LP). |
| 8,1 | Fluchsiegel | `nem_tf_fluchsiegel` | Zweig | 1 | 1 Pkt. · Stufe 8 · nach Langes Leiden · exklusiv `nem_todesfluch` | Todesfluch wird als Siegel am Boden platziert und erhält 1 zusätzliche Aufladung. Das Siegel löst aus, sobald ein Gegner es betritt, verflucht alle im Wirkungsbereich und verwurzelt sie für 1,2 s. |

#### Gaben der Schwelle — `nekromant_passives` (12 Knoten, 32 Ränge)

| Pos (x,y) | Knoten | id | Art | Ränge | Bedingung | Wirkung (bei maximalem Rang) |
|---|---|---|---|---|---|---|
| 1,0 | Zähigkeit der Toten | `nep_zaehigkeit` | Passiv | 5 | – | +15 % maximale LP. |
| 4,0 | Dunkle Macht | `nep_dunkle_macht` | Passiv | 5 | – | +7,5 % Schaden. |
| 7,0 | Seelenfokus | `nep_seelenfokus` | Passiv | 5 | – | +6 % Abklingzeitverringerung. |
| 1,1 | Knochenhaut | `nep_knochenhaut` | Passiv | 3 | 3 Pkt. · nach Zähigkeit der Toten | +36 Rüstung und +6 % auf alle Resistenzen. |
| 4,1 | Todesnähe | `nep_todesnaehe` | Mechanik | 1 | 3 Pkt. · nach Dunkle Macht | Fällst du unter 30 % LP, erhältst du 6 s lang 10 % Lebensraub (einmal alle 30 s). |
| 7,1 | Grabesstille | `nep_grabesstille` | Passiv | 3 | 3 Pkt. · nach Seelenfokus | Grabeswandel lädt 15 % schneller auf, und du bewegst dich 4,5 % schneller. |
| 1,2 | Seelenwächter | `nep_seelenwaechter` | Koop | 1 | 7 Pkt. · nach Knochenhaut | Nach jeder Wiederbelebung – ob du rettest oder gerettet wirst – erhaltet ihr beide 5 s lang einen Schild in Höhe von 15 % der maximalen LP. |
| 4,2 | Ernteglück | `nep_ernteglueck` | Mechanik | 1 | 7 Pkt. · nach Todesnähe | Sammelst du eine Lebens- oder Seelenkugel ein, erhältst du 10 Seelenkraft und bewegst dich 4 s lang 12 % schneller. |
| 7,2 | Peiniger | `nep_peiniger` | Passiv | 3 | 7 Pkt. · nach Grabesstille | +9 % Schaden gegen Ziele mit mindestens einer Schwächung. |
| 1,3 | Totenruhe | `nep_totenruhe` | Mechanik | 1 | 12 Pkt. · nach Seelenwächter | Ist ein Raum geklärt, werdet ihr beide um 6 % der maximalen LP geheilt und du erhältst 25 % deiner Seelenkraft. |
| 4,3 | Letzter Atem | `nep_letzter_atem` | Passiv | 3 | 12 Pkt. · nach Ernteglück | Deine ultimative Fähigkeit lädt 12 % schneller auf. |
| 7,3 | Seelenwanderer | `nep_seelenwanderer` | Mechanik | 1 | 12 Pkt. · nach Peiniger | Nach Grabeswandel bewegst du dich 2,5 s lang 15 % schneller und wirkst Fähigkeiten 20 % schneller. |

## 5. Engine-Anforderungen

Stand 21.12.2026: **alle Anforderungen sind umgesetzt.** Code: `src/sim/scripts/nekromant/` (`basics.ts`, `minions.ts`,
`summoning.ts`, `souls.ts`, `curses.ts`, `passives.ts`, `state.ts`), Tests: `tests/unit/sim/classes/nekromant/`
(`abilities`, `variants`, `talents`, `coop`, `builds`, `soak`). Feste Zahlen der Mechaniken stehen in `NE_TUNING`
(`defs.ts`), alles andere in Params, Triggern und Script-Argumenten. „Abweichung" nennt jeden Punkt, an dem Entwurf und
Umsetzung auseinandergehen; Beschreibungen und Zahlen in den Daten entsprechen immer der Umsetzung.

### 5.0 Allgemeine Annahmen (G) und verbindliche Engine-Semantik

| # | Ergebnis |
|---|---|
| G1 Rangskalierung | wie Engine-Regel B1; `perRank` enthält nur Zahlen. |
| G2 Param-Mods | Regel B2/B3: Zählwerte werden **gerundet**, nicht abgerundet (alle Mods dieser Klasse ergeben ganze Zahlen). Untergrenzen sichern die Skripte: `cap`/`count` ≥ 1, `hpCostPct` ≥ 0,02, `reviveDelay` ≥ 0,5 s. Eine Untergrenze für Abklingzeiten gibt es nicht. |
| G3 Formatierung | Regel B9. `st_curse` der Fluchrune steht als `{st_curse%}` im Text. |
| G4 Bedingungen | Regel T3 (Bruchteile, bei `onCast` vor dem Bezahlen). |
| G5 Ereigniskontext | `onMinionDeath` feuert nur bei Tod und Opferung (T12), nicht bei Ablauf. Ausnahme: Erlischt ein Diener mit Tag `spirit`, feuern genau die Trigger, die ausdrücklich `abilityTag: 'spirit'` verlangen (`nese_rachegeister`) — siehe `spiritFades` in `minions.ts`. |
| G6 `cooldown` ohne `ability` | nur die drei Skill-Slots (E1); `nec_nachhall` hat deshalb eine zweite Op für `ne_dash`. |
| G7 Diener und Trigger | Diener-Treffer lösen keine `onHit`-Trigger aus. Diener-**Kills** zählen für `onKill` (T2): `nec_bund_fluch`, `nef_todesangst`, `nese_geisterecho` reagieren also auch auf sie. Vom Skelettmagier verursachte Flüche gelten als vom Besitzer verursacht. |
| G8 Verwendete Status | `curse`, `weaken`, `soulrot`, `slow`, `root`, `fear`, `silence`, `vulnerable`, `stun`, `mark`, `unstoppable` — Kerndefinitionen (Fluch: +12 % erlittener Schaden). |
| G9 Buff-ids | Per Trigger: `ne_seelenfragment`, `nec_bund_seele`, `nec_splitterseele`, `nec_totenpakt`, `nec_seelenresonanz`, `nesk_knochenwache`, `nese_seelenbrand`, `nese_seelenhort`, `nese_geteilte_seele`, `nef_geteiltes_leid`, `nep_todesnaehe`, `nep_ernteglueck`, `nep_seelenwanderer`. Von Skripten: `nec_bund_knochen`, `nese_seelenchor`, `ne_opferritual`; auf Dienern `nesk_angriffsbefehl`, `nesk_totentanz`, `ne_golem_haerte`. |

Freischaltstufen nach `docs/GAME_DESIGN.md` §2: Fähigkeitsknoten der Spezialisierungen Stufe 4 und 8, Ultimates Stufe 12.
Vor- und Nachlaufzeiten nach `docs/GAME_FEEL.md` §1 (Seelenstab leicht 0,12 s, Sense und Buch mittel 0,18 s, Nachlauf ≤ 1,2 ×,
Bewegung ≥ 60 %).

### 5.1 (a) Ability-Scripts — 17 von 17 umgesetzt

| # | Script / Fähigkeit | Umsetzung | Abweichung vom Entwurf |
|---|---|---|---|
| A1 | `ne_basic_knochensense` (`melee_arc`-Bausteine) | `basics.ts` | Eigenes Skript wegen Ernteschnitt: `finisherResource` je Ziel, höchstens `finisherMaxTargets`. Animation `attack_heavy`, Effekt `slash_shadow_big`. Kurzer Ausfallschritt (`lunge`) und Rückstoß. |
| A2 | `ne_basic_seelenstab` (`projectile`) | `basics.ts` | Schusszähler = Kombo-Kette (`comboHits` 4, `comboWindow` 2 s). Das Seelenlicht trifft auf Hin- **und** Rückweg (Engine-Regel für `returns`), dafür geringerer Koeffizient. Manuell gezielte Bolzen suchen nur Ziele nahe der Ziellinie. |
| A3 | `ne_basic_ritualbuch` | generisches `ground_aoe`, reine Daten | Fluch über `st_curse` / `st_curse_dur`. |
| A4 | `ne_dash` (`dash`) | `basics.ts` | – |
| A5 | `ne_skelettbeschwoerung`, `ne_skelettmagier` (`summon`) | `summoning.ts`, Varianten-Defs in `minions.ts` | Ring 0,9 m. Ein Neukompilieren des Builds mitten im Lauf (Segen) überführt vorhandene Skelette in die neue Variante, damit das Limit gilt. |
| A6 | `ne_seelenschwarm` (`projectile_fan`) | `souls.ts` | – |
| A7 | `ne_siechtum` (`zone`) | `curses.ts` (`Zone.onTick`) | Ticks sind echter Schaden über Zeit (`dmgDot`). Seelenfäule jede Sekunde (`rotInterval`) statt bei jedem Tick. Überlappende Felder: nur das älteste wirkt. |
| A8 | `ne_seelenraub` | `souls.ts` | Seelenkugel ist ein echtes Projektil ohne Schaden (`ne_proj_seelenkugel` / `ne_proj_blutkugel`). Ohne Ziel wird der Wurf erstattet; `onCast`-Trigger laufen dabei trotzdem. |
| A9 | `ne_todesfluch` | `curses.ts` | Eine Instanz je Opfer als Welt-Timer (verschwindet mit dem Raum). |
| A10 | `ne_knochenpanzer` | `souls.ts` | benannter Schild (`addShield` mit Schlüssel). |
| A11 | `ne_opferritual` | `souls.ts` | Diener profitieren, weil sie den aktuellen Werten des Besitzers folgen (D6). |
| A12 | `ne_leichenexplosion` | `summoning.ts` | Auch Effekt-Skelette sind Kandidaten und kehren in ihren eigenen Pool zurück. |
| A13 | `ne_knochengolem` | `summoning.ts` | – |
| A14 | `ne_seelenexplosion` | `souls.ts` | – |
| A15 | `ne_geisterarmee` | `summoning.ts` | – |
| A16 | `ne_grabesgriff` | `curses.ts` | Die Zone liegt schon während des Telegraphs. |
| A17 | `ne_schwarze_ernte` | `curses.ts` | Siegelwächter sind wie Bosse vor der Hinrichtung sicher. Hinrichtungsschaden zählt nur die Rest-LP. |

### 5.2 (b) AbilityMod-Flags — 17 von 17 umgesetzt

| # | Flag | Fähigkeit | Umsetzung / Abweichung |
|---|---|---|---|
| B1 | `kp_minions` | `ne_knochenpanzer` | `souls.ts` |
| B2 | `dash_soul_trail` | `ne_dash` | `basics.ts`, Spur als `aura_soul` |
| B3 | `sm_curse_bolts` | `ne_skelettmagier` | `minions.ts`; eigenes Projektil `ne_proj_fluchbolzen` |
| B4 | `sk_elite` | `ne_skelettbeschwoerung` | `minions.ts`; mit Bögen Projektil `ne_proj_grabpfeil` (durchschlägt 1 Gegner), mit Läufern Radius ×1,3 |
| B5 | `kg_taunt_pulse` | `ne_knochengolem` | `minions.ts`; Spott über `tauntEnemy` (Bosse und Siegelwächter immun) |
| B6 | `ga_explode_end` | `ne_geisterarmee` | `minions.ts` (`SummonDef.onDeath` der Variante) |
| B7 | `se_overflow` | `ne_seelenexplosion` | `souls.ts` |
| B8 | `gg_silence` | `ne_grabesgriff` | `curses.ts` |
| B9 | `sk_archers` | `ne_skelettbeschwoerung` | `minions.ts`; halten Abstand erst unter 40 % der Reichweite (Engine-KI `ranged`) |
| B10 | `sk_kamikaze` | `ne_skelettbeschwoerung` | `minions.ts` / `summoning.ts`; Limit = `SummonDef.cap` (8) |
| B11 | `sk_soulbound` | `ne_skelettbeschwoerung` | `minions.ts` |
| B12 | `sr_chain` | `ne_seelenraub` | `souls.ts` |
| B13 | `sr_channel` | `ne_seelenraub` | `souls.ts`; Verlangsamung hat die feste Stärke des Status `slow` (35 %), ein Param dafür entfiel. Zusätzlich 1 Stapel Seelenfäule nach 1 s. |
| B14 | `sr_lifedrain` | `ne_seelenraub` | `souls.ts`; Schadensart über `dtype:shadow` |
| B15 | `tf_plague` | `ne_todesfluch` | `curses.ts`; Schadensart über `dtype:poison`, Tag über `tag:poison` (das Tag `shadow` bleibt) |
| B16 | `tf_doom` | `ne_todesfluch` | `curses.ts` |
| B17 | `tf_sigil` | `ne_todesfluch` | `curses.ts` (`Zone.onTrigger`); höchstens `maxSigils` |

`Actor.extra` der Skelettkrieger trägt die Variante für den Renderer: 1 = Bogen, 2 = seelengebunden, 4 = Grabwächter.

### 5.3 (c) ModBundle-Flags (6) und Effekt-Scripts (6) — alle umgesetzt

| # | Id | Umsetzung / Abweichung |
|---|---|---|
| C1 | `ne_soul_harvest` | `passives.ts` über den Pre-Death-Hook und `fireTaggedTriggers`; das Ereignis folgt einen Tick nach dem Tod. |
| C2 | `ne_legion_redirect` | `passives.ts`; tödlich getroffene Diener fallen am Ende des Ticks. |
| C3 | `ne_ghost_hits_grant_resource` | `minions.ts` |
| C4 | `ne_soul_shield` | `passives.ts` |
| C5 | `ne_no_basic_resource` | `combat/damage.ts` (`PlayerState.noBasicResource`), `basics.ts` |
| C6 | `ne_dot_crit` | `combat/damage.ts` (`PlayerState.dotCrit`) |
| C7 | `ne_per_minion_buff` | `minions.ts`; zusätzliche Argumente `name`, `icon` für die Buff-Anzeige |
| C8 | `ne_minion_command` | `minions.ts` |
| C9 | `ne_guard_partner` | `minions.ts`; das Argument `leash` entfiel (die Diener-KI folgt ihrem Schützling ab 3 m). Verspottet wird, wer den Partner **anvisiert** (6 m), nicht erst nach einem Treffer; je Wache alle 4 s. |
| C10 | `ne_minion_frenzy` | `minions.ts` |
| C11 | `ne_bone_storm` (neu, `nesk_knochensturm`) | `minions.ts`; ersetzt die `projectile`-Op, die immer beim Spieler startet, durch Splitter am Ort des gefallenen Dieners. |
| C12 | `ne_undead_march` (neu, Klassenpassiv) | `minions.ts`; setzt D9 um: Räume leeren alle Einheiten, das Skript stellt untote Diener mit Restdauer und LP wieder auf (nicht in der Zuflucht, nicht im nächsten Lauf). Gesprengte Diener, deren Wiederkehr noch aussteht, erheben sich im neuen Raum. |

### 5.4 (d) Beschwörungen

- **D1–D5** umgesetzt über `registerSummonHooks` (`minions.ts`). Skelettkrieger wählen den nächsten Gegner im Umkreis der
  Engine (12 m) statt des dem Besitzer nächsten; `NE_TUNING.warriorTaunt` lässt Gegner sie dem etwa gleich nahen
  Nekromanten vorziehen. Geister sind nicht anvisierbar, fliegen und wechseln nach drei Treffern das Ziel. Knochenläufer
  explodieren auch bei Ablauf.
- **D6 – Werte:** nach Engine-Regel; Diener übernehmen außerdem Krit-Chance und Krit-Schaden. Neu: Diener dieser Klasse
  folgen den **aktuellen** Angriffswerten des Besitzers (Seelenfragmente, Opferritual, Buffs), nicht denen beim Rufen.
- **D7 / D8** nach E8 und A1. **D9:** Leine 16 m (Engine-Wert); zurück zum Besitzer führt das Wegfeld um Hindernisse.
  Raumwechsel: C12; auch Effekt-Skelette wandern mit ihrer Restdauer mit, Geister nicht.
- **D10 / D11** umgesetzt.

### 5.5 (e) Offene Balance-Fragen des Entwurfs

1. Grundangriffs-Ressource: Regel T20 (einmal je Hieb) — erledigt. 2. Ernte in Schwarmräumen: unbegrenzt, beobachten.
3. Diener-Schaden: siehe Messwerte. 4. Leichenexplosion: 8–17 % des Schadens, unauffällig. 5. Überfließende Seele: Zündung
etwa alle 10 s, `overflowPct` unverändert. 6./7. Ultimates: 4–11 % des Schadens. 8. Gesenkt: `nec_bund_fluch` 8 → 6 %.
10. Knochenabbild: unverändert 4 s. 11. Seelenfessel: 2,9 Koeffizient in 2 s gegen 1,5 sofort. 9./12. offen.

### 5.6 Koop-Synergien und Hinweise an andere Bereiche

- **Nachgewiesen im Test mit Partner:** Blutmond (Blutung + Fluch, auch durch Fluchbolzen der Magier), Seelenriss
  (Seelenfäule + Todesmal), Läuterung (Fluch + heiliger Treffer), Schattenexplosion (Schattenfalle des Partners +
  Seelenexplosion / Leichenexplosion / Knochenpanzer; Fluchsiegel + explosive Fähigkeit des Partners).
- Die Zonen von Siechtum und Grabesgriff tragen `curse_field`; dafür gibt es noch keine SynergyDef.
- **Renderer:** Für `summon_skelettkrieger`, `summon_skelettmagier`, `summon_knochengolem`, `summon_geist` gibt es noch
  keine eigenen Modelle (Rückfall auf das Präfix-Modell).
- **Audio:** Event-ids `sfx_ne_<fähigkeit>_<cast|impact …>`.

## 6. Messwerte

Gemessen am 21.12.2026: `NE_REPORT=1 npx vitest run tests/unit/sim/classes/nekromant/builds.test.ts --silent=false`.
Waffe nach `docs/BALANCE.md` §3.2, angenommene Durchschnittsausstattung wie bei den anderen Klassen (`kit.ts`), Stufe 20 nutzt
die ersten 20 Punkte des Builds. Puppe: 60 s, Boss-LP, ohne Rüstung. „×" = Vielfaches von Rohwert (§3.3) × M(L).
Bot-Kämpfe solo gegen gleichstufige Gegner mit KI; der Bot weicht Angriffen nicht gezielt aus.

| Build | Stufe | SPS ein Ziel (×) | SPS drei Ziele | Gruppe (6 Gegner), je Gegner | Elite (Ziel 12–20 s) | Boss (Ziel 2,5–4 min) | niedrigster LP-Stand Gruppe / Elite / Boss | wartet auf Seelenkraft | Diener max. |
|---|---|---|---|---|---|---|---|---|---|
| Knochenfürst | 20 | 482 (1,45×) | 1125 | 0,8 s | 12,1 s | 2,0 min | 100 / 87 / 33 % (1 Trank) | 3 % | 10 |
| Knochenfürst | 60 | 2632 (1,83×) | 5286 | 1,1 s | 16,7 s | 2,6 min | 98 / 100 / 74 % | 2 % | 16 |
| Seelenbrenner | 20 | 530 (1,59×) | 624 | 0,4 s | 9,2 s | 1,7 min | 88 / 88 / 87 % | 0 % | 7 |
| Seelenbrenner | 60 | 3316 (2,30×) | 4271 | 0,6 s | 10,6 s | 1,6 min | 89 / 92 / 90 % | 0 % | 9 |
| Seuchenprediger | 20 | 477 (1,43×) | 1488 | 0,7 s | 10,5 s | 1,6 min | 100 / 100 / 88 % | 9 % | 0 |
| Seuchenprediger | 60 | 3494 (2,43×) | 12621 | 0,8 s | 9,8 s | 1,4 min | 100 / 100 / 95 % | 3 % | 0 |

**Startfähigkeiten ohne Talente und Ausrüstung** (Vorgabe Arkanistin 54 / 258 / 687), SPS auf Stufe 1 / 20 / 60:
Knochensense 66 / 322 / 1002 · Seelenstab 65 / 317 / 987 · Ritualbuch 60 / 295 / 930.

**Angepasst** (Entwurf → jetzt): LP 540 (+38) → 160 (+16), Rüstung 18 (+1,1) → 14 (+1,3), fehlende Angriffskraft 12 (+1,2)
ergänzt · Sensenhieb 0,9 / 1,5 → 0,5 / 0,9 (0,54 → 0,38 s) · Seelenbolzen 0,62 / 0,9 → 0,36 / 0,35 (0,4 → 0,26 s) ·
Fluchrune 1,15 → 0,52 (0,7 → 0,38 s) · Seelenraub 1,7 → 1,5 · Todesfluch 0,3 → 0,24 · Siechtum 0,22 → 0,18 ·
Skelettkrieger 0,26 → 0,2 · Skelettmagier 0,5 → 0,42 · Geist 0,28 → 0,24 · Talente für Schaden über Zeit zusammen
80 → 44 % · Seelenpein 110 → 80 % mit 0,5 s Pause · Seelen-, Diener- und Bundtalente um je etwa ein Fünftel.

**Verbleibende Bedenken**

1. **Seelenfäule auf Bossen:** Der Anteil an den maximalen LP (0,1 % je Stapel und Sekunde) wird von allen Schadensboni
   des Verursachers multipliziert. Auf Stufe 60 macht das über die Hälfte des Schadens von Seelenbrenner und
   Seuchenprediger aus und ist der Grund, warum beide Bosse schneller als vorgesehen töten. Kernregel (`combat/status.ts`);
   Vorschlag: Prozentanteile nicht mit Schadensboni verrechnen. Danach neu messen.
2. Alle Builds liegen an der Boss-Zielzeit (2,5–4 min) um höchstens Faktor 1,8 daneben, Seuchenprediger auf drei Zielen am
   stärksten.
3. Knochenfürst ist als Nahkämpfer auf Stufe 20 gegen einen Boss gefährdet (33 % LP trotz Trank), wenn man Schläge
   stehend nimmt.
4. Bis zu 16 Diener gleichzeitig auf Stufe 60: Leistung auf dem Gerät prüfen.
