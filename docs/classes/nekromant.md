# Nekromant — Hüter der letzten Schwelle

Klassen-id `nekromant` · Kürzel `ne` · Rolle: Beschwörungen, Seelenschaden, Flüche · Ressource: **Seelenkraft** ·
Waffen: Knochensense, Seelenstab, Ritualbuch · Komplexität 3/3.

Quellen: `src/data/content/classes/nekromant/` (`class.ts`, `abilities.ts`, `defs.ts`, `trees_*.ts`, `index.ts`),
Selbsttest: `tests/unit/data/classes/nekromant.test.ts`. Der Test prüft unter anderem, dass **jede** in den Daten
verwendete Script-id, jedes Flag, jeder Buff und jeder Talentknoten in diesem Dokument vorkommt.

## 1. Klassenfantasie und Spielgefühl

Der Nekromant ist der letzte Totenwächter von Morvain. Er kämpft nie allein: Skelette halten die Front, Geister
jagen, Flüche zermürben — und er selbst erntet, was dabei stirbt. Er ist zerbrechlich (540 LP auf Stufe 1, +38 pro
Stufe, 18 Rüstung), aber mit Vorbereitung beherrscht er den ganzen Raum.

**Kernschleife:** vorbereiten (Diener rufen, Flüche legen) → Tode ernten (Seelenkraft + Seelenfragmente) →
entladen (Seelenexplosion, Leichenexplosion, Schwarze Ernte) → neu aufbauen.

**Seelenkraft** (0–100, +0,5/s, Raumstart 30 %, kein Verfall) kommt aus drei Quellen:

1. Grundangriffe (+3 pro Treffer),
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
| Knochensense | Sensenhieb (`ne_basic_knochensense`) | Nahkampf, weiter 140°-Bogen, 0,54 s pro Hieb | Jeder 3. Hieb ist ein Ernteschnitt (200°, 1,5×, +3 Seelenkraft pro Ziel) |
| Seelenstab | Seelenbolzen (`ne_basic_seelenstab`) | Fernkampf, schnell (0,4 s), leicht zielsuchend, mobil | Jeder 4. Schuss durchschlägt alles, kehrt zurück und bringt 5 Seelenkraft |
| Ritualbuch | Fluchrune (`ne_basic_ritualbuch`) | Langsam (0,7 s), kleine Flächenexplosion mit 0,35 s Verzögerung | 25 % Chance, Getroffene 3 s zu verfluchen — Zünder für alle Fluch-Talente |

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
Schemen. Über 60/70 % Füllstand laufen Seelenhort und Seelenbund (+15 % Seelenschaden, +12 % Schaden, −10 %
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
| Sensenhieb | `ne_basic_knochensense` | Grundangriff (knochensense) | 0 s | 0 | 0,24 / 0,3 s | 3 m | enemy | physical | `melee_arc` | melee, aoe, physical |
| Seelenbolzen | `ne_basic_seelenstab` | Grundangriff (seelenstab) | 0 s | 0 | 0,16 / 0,24 s | 13 m | enemy | soul | `projectile` | ranged, spell, projectile, soul |
| Fluchrune | `ne_basic_ritualbuch` | Grundangriff (ritualbuch) | 0 s | 0 | 0,3 / 0,4 s | 10 m | ground | shadow | `ground_aoe` | spell, aoe, shadow, curse |
| Grabeswandel | `ne_dash` | Dash (2 Aufl.) | 5 s | 0 | 0 / 0,08 s | 6 m | dir | – | `dash` | movement, shadow |
| Skelettbeschwörung | `ne_skelettbeschwoerung` | Skill · Start | 6 s | 25 | 0,35 / 0,2 s | 6 m | ground | physical | `summon` | spell, summon, physical |
| Seelenraub | `ne_seelenraub` | Skill · Start | 5 s | 0 | 0,2 / 0,25 s | 11 m | enemy | soul | `ne_seelenraub` | spell, ranged, soul, drain |
| Todesfluch | `ne_todesfluch` | Skill · Start | 8 s | 20 | 0,3 / 0,25 s | 11 m | ground | shadow | `ne_todesfluch` | spell, aoe, dot, shadow, curse |
| Knochenpanzer | `ne_knochenpanzer` | Skill · Klassenbaum | 14 s | 20 | 0 / 0,15 s | 0 m | self | physical | `ne_knochenpanzer` | spell, shield, aoe, physical, explosive |
| Opferritual | `ne_opferritual` | Skill · Klassenbaum | 16 s | 0 | 0,25 / 0,15 s | 0 m | self | – | `ne_opferritual` | spell, buff, blood, soul |
| Skelettmagier | `ne_skelettmagier` | Skill · Skelette | 10 s | 30 | 0,4 / 0,2 s | 6 m | ground | shadow | `summon` | spell, summon, shadow |
| Leichenexplosion | `ne_leichenexplosion` | Skill · Skelette | 9 s | 15 | 0,2 / 0,2 s | 12 m | ground | shadow | `ne_leichenexplosion` | spell, aoe, shadow, summon, explosive |
| Knochengolem | `ne_knochengolem` | Ultimate · Skelette | Ladung 100 | 0 | 0,6 / 0,3 s | 7 m | ground | physical | `ne_knochengolem` | spell, summon, aoe, physical, ultimate |
| Seelenexplosion | `ne_seelenexplosion` | Skill · Seelen | 8 s | 35 | 0,35 / 0,25 s | 11 m | ground | soul | `ne_seelenexplosion` | spell, aoe, soul, explosive |
| Seelenschwarm | `ne_seelenschwarm` | Skill · Seelen | 7 s | 25 | 0,25 / 0,2 s | 12 m | enemy | soul | `projectile_fan` | spell, ranged, projectile, soul |
| Geisterarmee | `ne_geisterarmee` | Ultimate · Seelen | Ladung 100 | 0 | 0,5 / 0,3 s | 0 m | self | soul | `ne_geisterarmee` | spell, summon, aoe, soul, ultimate |
| Siechtum | `ne_siechtum` | Skill · Flüche | 10 s | 30 | 0,35 / 0,2 s | 11 m | ground | shadow | `zone` | spell, aoe, zone, dot, shadow, curse |
| Grabesgriff | `ne_grabesgriff` | Skill · Flüche | 12 s | 25 | 0,3 / 0,2 s | 10 m | ground | shadow | `ne_grabesgriff` | spell, aoe, control, shadow, curse |
| Schwarze Ernte | `ne_schwarze_ernte` | Ultimate · Flüche | Ladung 100 | 0 | 0,7 / 0,4 s | 0 m | self | shadow | `ne_schwarze_ernte` | spell, aoe, shadow, soul, curse, ultimate |

### Parameter (Basiswerte aus `AbilityDef.params`)

Parameter mit Basiswert 0 sind inaktiv und werden erst durch einen Talentknoten (Flag + Param-Mod) eingeschaltet.

- `ne_basic_knochensense` (Sensenhieb): coeff 0,9 · arc 140 · reach 3 · comboHits 3 · finisherCoeff 1,5 · finisherArc 200 · finisherResource 3
- `ne_basic_seelenstab` (Seelenbolzen): coeff 0,62 · nth 4 · nthCoeff 0,9 · nthResource 5
- `ne_basic_ritualbuch` (Fluchrune): coeff 1,15 · radius 1,8 · delay 0,35 · curseChance 0,25 · curseDuration 3
- `ne_dash` (Grabeswandel): distance 6 · duration 0,2 · iframes 0,25 · trailCoeff 0 · trailResource 0
- `ne_skelettbeschwoerung` (Skelettbeschwörung): count 2 · cap 4 · duration 40 · dmgMul 1 · hpMul 1 · impactCoeff 0,6 · impactRadius 2 · cleaveRadius 0 · archerRange 0 · explodeCoeff 0 · explodeRadius 0 · hitResource 0
- `ne_seelenraub` (Seelenraub): coeff 1,7 · resourceGain 18 · healPct 0,04 · rotDuration 4 · killMul 2 · chains 0 · chainFalloff 0,8 · channelDuration 0 · tickCoeff 0 · tickResource 0 · slowPct 0 · partnerHealPct 0
- `ne_todesfluch` (Todesfluch): radius 3 · duration 8 · tickCoeff 0,3 · jumps 2 · jumpRange 5 · spreadInterval 0 · spreadRadius 0 · doomDelay 0 · doomCoeff 0 · doomLowHpBonus 0 · sigilRoot 0
- `ne_knochenpanzer` (Knochenpanzer): shieldPct 0,2 · duration 6 · burstCoeff 1,4 · burstRadius 4 · minionShieldPct 0
- `ne_opferritual` (Opferritual): hpCostPct 0,12 · resourceGain 40 · buffPct 0,2 · duration 6
- `ne_skelettmagier` (Skelettmagier): count 1 · cap 2 · duration 40 · dmgMul 1 · hpMul 1 · curseDuration 0
- `ne_leichenexplosion` (Leichenexplosion): maxMinions 2 · pickRadius 5 · radius 3,5 · coeff 2,2 · reviveDelay 3 · reviveHpPct 0,5 · fallbackCoeff 1,1
- `ne_knochengolem` (Knochengolem): duration 25 · slamCoeff 3,5 · slamRadius 5 · stun 1,5 · hpMul 1 · dmgMul 1 · pulseInterval 0
- `ne_seelenexplosion` (Seelenexplosion): coeff 2,4 · radius 4 · delay 0,4 · fragmentCoeff 0,3 · rotBonusPct 0,25 · overflowPct 0
- `ne_seelenschwarm` (Seelenschwarm): count 5 · coeff 0,6 · spreadDeg 70 · rotStacks 1 · rotDuration 4
- `ne_geisterarmee` (Geisterarmee): count 6 · duration 12 · dmgMul 1 · novaCoeff 1,5 · novaRadius 6 · fear 1,5 · endCoeff 0 · endRadius 2,5
- `ne_siechtum` (Siechtum): radius 4 · duration 8 · tickCoeff 0,22
- `ne_grabesgriff` (Grabesgriff): radius 3,5 · delay 0,5 · coeff 1,2 · rootDuration 2 · weakenDuration 5 · silenceDuration 0
- `ne_schwarze_ernte` (Schwarze Ernte): radius 9 · coeff 4 · perDebuffPct 0,2 · maxDebuffs 5 · dotBurstPct 1 · executePct 0,15 · harvestHealPct 0,03 · harvestResource 10

### Projektile, Zonen, Beschwörungen

- Projektil `ne_proj_seelenbolzen`: Tempo 20 m/s, Radius 0,3 m, Lebensdauer 0,7 s, Durchschlag 0, Zielsuche 1,2 rad/s, Visual `orb_soul`
- Projektil `ne_proj_seelenlicht`: Tempo 16 m/s, Radius 0,45 m, Lebensdauer 0,85 s, Durchschlag unbegrenzt, kehrt zurück, Visual `skull_soul`
- Projektil `ne_proj_seelenschwarm`: Tempo 12 m/s, Radius 0,3 m, Lebensdauer 2,4 s, Durchschlag 0, Zielsuche 6 rad/s, Visual `skull_soul_small`
- Projektil `ne_proj_knochenbolzen`: Tempo 14 m/s, Radius 0,3 m, Lebensdauer 1 s, Durchschlag 0, Visual `bolt_shadow`
- Projektil `ne_proj_knochenpfeil`: Tempo 22 m/s, Radius 0,2 m, Lebensdauer 0,6 s, Durchschlag 0, Visual `arrow_physical`
- Projektil `ne_proj_knochensplitter`: Tempo 16 m/s, Radius 0,25 m, Lebensdauer 0,45 s, Durchschlag 1, Visual `shard_physical`
- Zone `ne_zone_siechtum`: circle, Radius 4 m, Dauer 8 s, Tick 0,5 s, Tags curse_field, shadow, Visual `cloud_shadow`
- Zone `ne_zone_grabesgriff`: circle, Radius 3,5 m, Dauer 2 s, Tick 0,5 s, Tags curse_field, shadow, Visual `field_shadow`
- Zone `ne_zone_fluchsiegel`: circle, Radius 3 m, Dauer 20 s, Tick 0,25 s, Tags shadow_trap, curse_field, shadow, Visual `trap_shadow`, Falle (scharf nach 0,6 s)

| id | Name | KI | LP-Anteil | Schadenskoeff. | Tempo | Dauer | Limit | Angriff | Tags |
|---|---|---|---|---|---|---|---|---|---|
| `summon_skelettkrieger` | Skelettkrieger | melee | 0,35 | 0,26 | 5,6 m/s | 40 s | 4 | 1,6 m · alle 1,1 s · physical | summon, skeleton, undead |
| `summon_skelettmagier` | Skelettmagier | ranged | 0,22 | 0,5 | 4,6 m/s | 40 s | 2 | 10 m · alle 1,8 s · shadow · `ne_proj_knochenbolzen` | summon, skeleton, undead, caster |
| `summon_knochengolem` | Knochengolem | tank (Spott) | 1,8 | 1,2 | 3,8 m/s | 25 s | 1 | 2,4 m · alle 2 s · physical · Fläche 2,5 m · slow | summon, skeleton, undead, golem |
| `summon_geist` | Geist | melee | 0,2 | 0,28 | 8 m/s | 10 s | 6 | 1,4 m · alle 0,9 s · soul | summon, spirit, soul, flying, untargetable |
| `summon_knochenlaeufer` | Knochenläufer | kamikaze | 0,12 | 1 | 8,5 m/s | 6 s | 8 | 1 m · alle 0,1 s · physical · Fläche 2,5 m | summon, skeleton, explosive |

Die Zuordnung Fähigkeit → Definition steht typisiert in `NE_ABILITY_DEFS` (`defs.ts`, re-exportiert aus `index.ts`).

## 4. Talentbäume

113 Knoten, 196 Ränge insgesamt (Budget eines Stufe-60-Charakters: ≈ 70 Punkte). 20 Knoten (17,7 %) sind reine
Wertsteigerungen; alle übrigen sind Trigger, Fähigkeits-Mods, Mechaniken oder Zweige. Schwellen
(`requiredPoints`) je Tier — Klassenbaum: 0/2/5/8/11/14/18/22/26/30 · Spezialisierungen: 0/2/4/6/9/11/14/18/20 ·
Riten: 0/1 · Gaben: 0/3/7/12. Ultimates verlangen Stufe 15, Schlüsselknoten Stufe 30, Riten-Varianten Stufe 8.

#### Pfad des Totenwächters — `nekromant_class` (30 Knoten, 50 Ränge)

| Pos (x,y) | Knoten | id | Art | Ränge | Bedingung | Wirkung (bei maximalem Rang) |
|---|---|---|---|---|---|---|
| 1,0 | Knochenmark | `nec_knochenmark` | Passiv | 3 | – | Deine Diener erhalten +18 % Leben. |
| 4,0 | Seelenhunger | `nec_seelenhunger` | Passiv | 3 | – | +24 maximale Seelenkraft. |
| 7,0 | Grabeskälte | `nec_grabeskaelte` | Passiv | 3 | – | +9 % Schatten- und Seelenschaden. |
| 1,1 | Knochenpanzer | `nec_knochenpanzer` | Aktiv | 1 | 2 Pkt. · nach Knochenmark | Schaltet die Fähigkeit Knochenpanzer frei: ein Schild aus Gebein, der beim Zerbrechen in Splittern explodiert. |
| 4,1 | Nachhall des Todes | `nec_nachhall` | Mechanik | 1 | 2 Pkt. · nach Seelenhunger | Jeder 5. Tod in deiner Nähe verkürzt alle deine laufenden Abklingzeiten um 1 s. |
| 7,1 | Fluchzunge | `nec_fluchzunge` | Mechanik | 1 | 2 Pkt. · nach Grabeskälte | Jeder Fluch, den du verhängst, gewährt dir 3 Seelenkraft (höchstens einmal alle 0,5 s). |
| 0,2 | Totenwache | `nec_totenwache` | Passiv | 3 | 5 Pkt. · nach Knochenmark | Deine Diener verursachen +15 % Schaden. |
| 3,2 | Opferritual | `nec_opferritual` | Aktiv | 1 | 5 Pkt. · nach Nachhall des Todes | Schaltet die Fähigkeit Opferritual frei: Du tauschst eigenes Leben gegen Seelenkraft und einen Schadensrausch für dich und deine Diener. |
| 5,2 | Seelenfluss | `nec_seelenfluss` | Passiv | 3 | 5 Pkt. · nach Seelenhunger | +6 % Abklingzeitverringerung. |
| 7,2 | Schwächende Präsenz | `nec_schwaechende_praesenz` | Mechanik | 1 | 5 Pkt. · nach Fluchzunge | Gegner im Umkreis von 5 m um dich sind dauerhaft geschwächt und teilen weniger Schaden aus. |
| 1,3 | Knochensplitter | `nec_knochensplitter` | Mechanik | 1 | 8 Pkt. · nach Totenwache | Fällt einer deiner untoten Diener, zerbirst er: 80 % Waffenschaden im Umkreis von 3 m. |
| 3,3 | Knochenbund | `nec_bund_knochen` | Zweig | 1 | 8 Pkt. · nach Nachhall des Todes · exklusiv `nec_bund` | Bund mit dem Gebein: Für jeden lebenden Diener erleidest du 3 % weniger Schaden (höchstens 5 Diener zählen). |
| 4,3 | Seelenbund | `nec_bund_seele` | Zweig | 1 | 8 Pkt. · nach Nachhall des Todes · exklusiv `nec_bund` | Bund mit der Seele: Solange du über 70 % Seelenkraft hältst, verursachst du 12 % mehr Schaden. |
| 5,3 | Fluchbund | `nec_bund_fluch` | Zweig | 1 | 8 Pkt. · nach Nachhall des Todes · exklusiv `nec_bund` | Bund mit dem Fluch: +8 % Schaden gegen geschwächte Ziele. Tötest du einen verfluchten Gegner, springt sein Fluch für 4 s auf alle Gegner in 4 m über. |
| 7,3 | Lebensentzug | `nec_lebensentzug` | Passiv | 3 | 8 Pkt. · nach Fluchzunge | +3 % Lebensraub. |
| 1,4 | Splitterpanzer | `nec_splitterpanzer` | Mod | 2 | 11 Pkt. · nach Knochenpanzer | Knochenpanzer: +80 % Splitterschaden und +8 Prozentpunkte Schildstärke. Auf Rang 2 erhalten auch deine Diener einen Schild in halber Stärke. |
| 3,4 | Blutzoll | `nec_blutzoll` | Mod | 2 | 11 Pkt. · nach Opferritual | Opferritual: +20 Seelenkraft und 4 Prozentpunkte weniger LP-Kosten. |
| 5,4 | Splitterseele | `nec_splitterseele` | Mechanik | 1 | 11 Pkt. · nach Nachhall des Todes | Jeder Tod in deiner Nähe schärft zusätzlich deinen Blick: +2 % kritische Trefferchance für 10 s, bis zu 5-fach stapelbar. |
| 7,4 | Dunkle Vitalität | `nec_dunkle_vitalitaet` | Passiv | 3 | 11 Pkt. · nach Lebensentzug | +12 % maximale LP. |
| 1,5 | Totenpakt | `nec_totenpakt` | Koop | 1 | 14 Pkt. · nach Totenwache | Geht dein Partner zu Boden, erheben sich 2 Skelettkrieger an seiner Seite (15 s) und du belebst 10 s lang 50 % schneller wieder. |
| 4,5 | Gemeinsame Ernte | `nec_gemeinsame_ernte` | Koop | 1 | 14 Pkt. · nach Nachhall des Todes | Stirbt ein Gegner in deiner Nähe, während dein Partner höchstens 10 m entfernt ist, erhaltet ihr 1 Seelenenergie und dein Partner wird um 1 % seiner maximalen LP geheilt. |
| 7,5 | Verfluchte Eintracht | `nec_fluchsynergie` | Synergie | 1 | 14 Pkt. · nach Schwächende Präsenz | Löst du mit deinem Partner eine Synergie aus, werden alle Gegner in 8 m für 5 s verflucht und du erhältst 10 Seelenkraft. |
| 1,6 | Meister des Grabes | `nec_meister_des_grabes` | Mechanik | 1 | 18 Pkt. · nach Totenwache | +1 maximaler Skelettkrieger. Jede Beschwörung gewährt dir einen Schild in Höhe von 4 % deiner maximalen LP für 4 s. |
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
| 5,0 | Rostige Klingen | `nesk_scharfe_klingen` | Passiv | 3 | – | Deine Diener verursachen +15 % Schaden. |
| 2,1 | Grabesruf | `nesk_grabesruf` | Mod | 2 | 2 Pkt. | Skelettbeschwörung: −1,5 s Abklingzeit und −6 Seelenkraft Kosten. |
| 4,1 | Skelettmagier | `nesk_skelettmagier` | Aktiv | 1 | 2 Pkt. | Schaltet die Fähigkeit Skelettmagier frei: ein Fernkämpfer aus Gebein, der Gegner mit Schattenbolzen beschießt. |
| 6,1 | Angriffsbefehl | `nesk_angriffsbefehl` | Mechanik | 1 | 2 Pkt. | Deine Diener stürzen sich auf das Ziel deines Grundangriffs und greifen 3 s lang 20 % schneller an. |
| 2,2 | Knochenernte | `nesk_knochenernte` | Mechanik | 1 | 4 Pkt. · nach Grabesruf | Fällt einer deiner untoten Diener, erhältst du 8 Seelenkraft und die Abklingzeit von Skelettbeschwörung sinkt um 1,5 s. |
| 4,2 | Leichenexplosion | `nesk_leichenexplosion` | Aktiv | 1 | 4 Pkt. · nach Skelettmagier | Schaltet die Fähigkeit Leichenexplosion frei: Du sprengst deine eigenen Skelette – sie erheben sich kurz darauf erneut. |
| 6,2 | Magierzirkel | `nesk_magierzirkel` | Mod | 2 | 4 Pkt. · nach Skelettmagier | Skelettmagier verursachen +30 % Schaden. Auf Rang 2: +1 Skelettmagier, und ihre Bolzen verfluchen für 3 s. |
| 3,3 | Horde | `nesk_horde` | Zweig | 1 | 6 Pkt. · exklusiv `nesk_trupp` | Masse statt Klasse: +2 maximale Skelettkrieger und +1 pro Beschwörung, aber jedes Skelett hat 25 % weniger Leben und 15 % weniger Schaden. |
| 5,3 | Elitegarde | `nesk_elitegarde` | Zweig | 1 | 6 Pkt. · exklusiv `nesk_trupp` | Klasse statt Masse: Nur noch 2 Skelettkrieger (1 pro Beschwörung) – dafür Grabwächter mit +90 % Leben, +80 % Schaden und Rundumschlägen. |
| 7,3 | Sprengknochen | `nesk_sprengknochen` | Mod | 2 | 6 Pkt. · nach Leichenexplosion | Leichenexplosion: +1 m Radius und +60 % Schaden. Auf Rang 2 erheben sich gesprengte Diener 1,5 s früher. |
| 4,4 | Knochengolem | `nesk_knochengolem` | Ultimate | 1 | 9 Pkt. · Stufe 15 · nach Leichenexplosion | Schaltet die ultimative Fähigkeit Knochengolem frei: ein Koloss aus Gebein, der beim Auftauchen alles betäubt und danach die Front hält. |
| 7,4 | Knochenwache | `nesk_knochenwache` | Koop | 1 | 9 Pkt. | Ist dein Partner höchstens 12 m entfernt, weicht ihm eines deiner Skelette nicht von der Seite und verspottet seine Angreifer. Er erleidet dabei 6 % weniger Schaden. |
| 2,5 | Totentanz | `nesk_totentanz` | Synergie | 1 | 11 Pkt. | Löst du mit deinem Partner eine Synergie aus, geraten deine Diener 6 s in Raserei: +40 % Angriffstempo und +25 % Schaden. |
| 4,5 | Golemherz | `nesk_golemherz` | Mod | 3 | 11 Pkt. · nach Knochengolem | Knochengolem: +9 s Dauer und +120 % Aufschlagschaden. Auf Rang 3 verspottet der Golem alle 6 s sämtliche Gegner in 8 m und härtet dabei kurz aus. |
| 3,6 | Wiederkehr | `nesk_wiederkehr` | Zweig | 1 | 14 Pkt. · exklusiv `nesk_tod` | Fällt einer deiner untoten Diener, erhebt er sich mit 35 % Wahrscheinlichkeit als Skelettkrieger für 20 s erneut. |
| 5,6 | Knochensturm | `nesk_knochensturm` | Zweig | 1 | 14 Pkt. · exklusiv `nesk_tod` | Fällt einer deiner untoten Diener, schleudert er 8 Knochensplitter in alle Richtungen (je 45 % Waffenschaden, durchschlagen einen Gegner). |
| 4,7 | Herr der Legion | `nesk_herr_der_legion` | Schlüssel | 1 | 18 Pkt. · Stufe 30 | +1 maximaler Diener jeder Art und +20 % Dienerschaden. Ein Viertel des Schadens, den du erleidest, tragen deine untoten Diener für dich. Der Preis: Deine eigenen Grundangriffe und Fähigkeiten verursachen 25 % weniger Schaden. |
| 4,8 | Meister der Gebeine | `nesk_meister_der_gebeine` | Meisterschaft | 5 | 20 Pkt. | +15 % Leben und Schaden deiner Diener. Auf Rang 5 ruft Skelettbeschwörung 1 Skelett mehr pro Wirkung. |

#### Seelen — `ne_seelen` (20 Knoten, 32 Ränge)

| Pos (x,y) | Knoten | id | Art | Ränge | Bedingung | Wirkung (bei maximalem Rang) |
|---|---|---|---|---|---|---|
| 3,0 | Seelenfeuer | `nese_seelenfeuer` | Passiv | 3 | – | +15 % Seelenschaden. |
| 5,0 | Weites Gefäß | `nese_weites_gefaess` | Passiv | 3 | – | +30 maximale Seelenkraft und +1,5 Seelenkraft pro Sekunde. |
| 2,1 | Zehrende Seelen | `nese_zehrende_seelen` | Mechanik | 1 | 2 Pkt. | Dein Seelenschaden verursacht mit 30 % Wahrscheinlichkeit 4 s Seelenfäule. |
| 4,1 | Seelenexplosion | `nese_seelenexplosion` | Aktiv | 1 | 2 Pkt. | Schaltet die Fähigkeit Seelenexplosion frei: eine verzögerte Detonation, die deine Seelenfragmente verbraucht. |
| 6,1 | Geisterecho | `nese_geisterecho` | Mechanik | 1 | 2 Pkt. | Tötest du einen Gegner mit Seelenschaden, erhebt sich mit 25 % Wahrscheinlichkeit sein Geist und kämpft 8 s für dich. |
| 2,2 | Nachbeben | `nese_nachbeben` | Mod | 2 | 4 Pkt. · nach Seelenexplosion | Seelenexplosion: +1 m Radius und +20 % Waffenschaden je verbrauchtem Seelenfragment. |
| 4,2 | Seelenschwarm | `nese_seelenschwarm` | Aktiv | 1 | 4 Pkt. · nach Seelenexplosion | Schaltet die Fähigkeit Seelenschwarm frei: suchende Seelen, die sich ihre Ziele selbst wählen und Seelenfäule hinterlassen. |
| 6,2 | Hungrige Geister | `nese_hungrige_geister` | Mechanik | 1 | 4 Pkt. · nach Geisterecho | Jeder Treffer eines deiner Geister gewährt dir 1 Seelenkraft. |
| 3,3 | Seelenbrand | `nese_seelenbrand` | Zweig | 1 | 6 Pkt. · exklusiv `nese_quelle` | Verbrennen: Jede gewirkte Fähigkeit gewährt dir +3 % Schaden für 6 s, bis zu 8-fach stapelbar. |
| 5,3 | Seelenhort | `nese_seelenhort` | Zweig | 1 | 6 Pkt. · exklusiv `nese_quelle` | Horten: Solange du über 60 % Seelenkraft hältst, verursachst du +15 % Seelenschaden und erleidest 10 % weniger Schaden. |
| 7,3 | Schwarmgeist | `nese_schwarmgeist` | Mod | 2 | 6 Pkt. · nach Seelenschwarm | Seelenschwarm: +2 Seelen. Auf Rang 2 hinterlässt jede Seele 1 zusätzlichen Stapel Seelenfäule. |
| 1,4 | Geteilte Seele | `nese_geteilte_seele` | Koop | 1 | 9 Pkt. | Wirkst du eine Seelenfähigkeit, während dein Partner höchstens 10 m entfernt ist, erhält er 5 s lang +8 % Schaden und wird um 2 % seiner maximalen LP geheilt (höchstens alle 4 s). |
| 4,4 | Geisterarmee | `nese_geisterarmee` | Ultimate | 1 | 9 Pkt. · Stufe 15 · nach Seelenschwarm | Schaltet die ultimative Fähigkeit Geisterarmee frei: Du öffnest die Schwelle und ein Schwarm Geister jagt alles Lebende. |
| 2,5 | Widerhall | `nese_widerhall` | Synergie | 1 | 11 Pkt. | Löst du mit deinem Partner eine Synergie aus, ruft ihr Widerhall 2 Geister herbei (8 s) und gewährt dir 15 Seelenkraft. |
| 4,5 | Heerschar | `nese_heerschar` | Mod | 3 | 11 Pkt. · nach Geisterarmee | Geisterarmee: +3 Geister und +3 s Dauer. Auf Rang 3 detonieren die Geister am Ende für je 100 % Waffenschaden. |
| 6,5 | Ätherhaut | `nese_aetherhaut` | Mechanik | 1 | 11 Pkt. | Ein Fünftel jedes Schadens, den du erleidest, trägt stattdessen deine Seelenkraft (1 Seelenkraft je 1 % deiner maximalen LP), solange sie reicht. |
| 3,6 | Rachegeister | `nese_rachegeister` | Zweig | 1 | 14 Pkt. · exklusiv `nese_geister` | Erlischt einer deiner Geister, detoniert er: 80 % Waffenschaden als Seelenschaden im Umkreis von 2,5 m. |
| 5,6 | Seelenchor | `nese_seelenchor` | Zweig | 1 | 14 Pkt. · exklusiv `nese_geister` | Jeder deiner aktiven Geister erhöht deinen Schaden um 3 % (höchstens 6 Geister zählen). |
| 4,7 | Überfließende Seele | `nese_ueberfliessende_seele` | Schlüssel | 1 | 18 Pkt. · Stufe 30 | +50 maximale Seelenkraft. Seelenexplosion verbraucht deine gesamte Seelenkraft und verursacht je zusätzlich verbrauchtem Punkt +1,2 % Schaden. Der Preis: Deine Grundangriffe erzeugen keine Seelenkraft mehr. |
| 4,8 | Meister der Seelen | `nese_meister_der_seelen` | Meisterschaft | 5 | 20 Pkt. | +15 % Seelenschaden und +20 maximale Seelenkraft. Auf Rang 5 erhebt sich aus jedem 8. Tod in deiner Nähe ein Geist. |

#### Flüche — `ne_flueche` (20 Knoten, 32 Ränge)

| Pos (x,y) | Knoten | id | Art | Ränge | Bedingung | Wirkung (bei maximalem Rang) |
|---|---|---|---|---|---|---|
| 3,0 | Bosheit | `nef_bosheit` | Passiv | 3 | – | +15 % Schaden über Zeit. |
| 5,0 | Lange Schatten | `nef_lange_schatten` | Passiv | 3 | – | Deine Statuseffekte halten 18 % länger an. |
| 2,1 | Fluch der Schwäche | `nef_fluch_der_schwaeche` | Mechanik | 1 | 2 Pkt. | Jeder Fluch, den du verhängst, schwächt das Ziel zusätzlich für 4 s. |
| 4,1 | Siechtum | `nef_siechtum` | Aktiv | 1 | 2 Pkt. | Schaltet die Fähigkeit Siechtum frei: verrottender Boden, der Gegner verlangsamt und mit Seelenfäule überzieht. |
| 6,1 | Verderbnis | `nef_verderbnis` | Mechanik | 1 | 2 Pkt. | Grundangriffe gegen verfluchte Ziele verursachen 1 Stapel Seelenfäule für 4 s. |
| 2,2 | Tiefes Siechtum | `nef_tiefes_siechtum` | Mod | 2 | 4 Pkt. · nach Siechtum | Siechtum: +1 m Radius und +3 s Dauer. |
| 4,2 | Grabesgriff | `nef_grabesgriff` | Aktiv | 1 | 4 Pkt. · nach Siechtum | Schaltet die Fähigkeit Grabesgriff frei: Totenhände verwurzeln und schwächen alle Gegner im Zielbereich. |
| 6,2 | Todesangst | `nef_todesangst` | Mechanik | 1 | 4 Pkt. · nach Verderbnis | Tötest du einen verfluchten Gegner, fliehen alle Gegner in 4 m für 1,2 s (höchstens alle 3 s). |
| 3,3 | Lehre der Qual | `nef_lehre_qual` | Zweig | 1 | 6 Pkt. · exklusiv `nef_lehre` | +15 % Schaden über Zeit, und deine Schaden-über-Zeit-Effekte können kritisch treffen. |
| 5,3 | Lehre der Ohnmacht | `nef_lehre_ohnmacht` | Zweig | 1 | 6 Pkt. · exklusiv `nef_lehre` | Jeder Fluch, den du verhängst, verlangsamt das Ziel für 4 s, und Grabesgriff hält 1 s länger fest. |
| 7,3 | Würgegriff | `nef_wuergegriff` | Mod | 2 | 6 Pkt. · nach Grabesgriff | Grabesgriff: +80 % Schaden und +2 s Schwächung. Auf Rang 2 verstummen Getroffene zusätzlich für 2 s. |
| 1,4 | Geteiltes Leid | `nef_geteiltes_leid` | Koop | 1 | 9 Pkt. | Verfluchst du einen Gegner, während dein Partner höchstens 12 m entfernt ist, verursacht er 6 s lang 10 % mehr Schaden gegen geschwächte Ziele. |
| 4,4 | Schwarze Ernte | `nef_schwarze_ernte` | Ultimate | 1 | 9 Pkt. · Stufe 15 · nach Grabesgriff | Schaltet die ultimative Fähigkeit Schwarze Ernte frei: Eine Schattensense erntet alles Leid im weiten Umkreis auf einmal. |
| 2,5 | Zwillingsfluch | `nef_zwillingsfluch` | Synergie | 1 | 11 Pkt. | Löst du mit deinem Partner eine Synergie aus, werden alle Gegner in 8 m verflucht und für 5 s verwundbar – und die Abklingzeit von Todesfluch wird zurückgesetzt. |
| 4,5 | Reiche Ernte | `nef_reiche_ernte` | Mod | 3 | 11 Pkt. · nach Schwarze Ernte | Schwarze Ernte: Hinrichtungsschwelle +6 Prozentpunkte und +9 Prozentpunkte Schaden je Schwächung. Auf Rang 3: +10 Seelenkraft je geernteter Seele. |
| 6,5 | Seelenpein | `nef_seelenpein` | Mechanik | 1 | 11 Pkt. | Jede 6. Seelenfäule, die du verursachst, entlädt sich: 110 % Waffenschaden als Seelenschaden im Umkreis von 3 m. |
| 3,6 | Vollstreckung | `nef_vollstreckung` | Zweig | 1 | 14 Pkt. · exklusiv `nef_ende` | Deine Treffer gegen verfluchte Ziele unter 20 % LP reißen zusätzlich 6 % ihrer maximalen LP heraus (Bosse: ein Zehntel davon). |
| 5,6 | Ewiges Leiden | `nef_ewiges_leiden` | Zweig | 1 | 14 Pkt. · exklusiv `nef_ende` | Fähigkeitstreffer gegen verfluchte Ziele erneuern den Fluch für 5 s und fügen einen Stapel Seelenfäule hinzu. +8 % Schaden gegen Bosse. |
| 4,7 | Fluchfürst | `nef_fluchfuerst` | Schlüssel | 1 | 18 Pkt. · Stufe 30 | +35 % Schaden über Zeit, +40 % Statusdauer, und alle 3 s wird ein zufälliger Gegner in 10 m verflucht. Der Preis: Der Fluch frisst auch an dir – du erleidest 12 % mehr Schaden und erhältst 25 % weniger Heilung. |
| 4,8 | Meister der Flüche | `nef_meister_der_flueche` | Meisterschaft | 5 | 20 Pkt. | +15 % Schaden über Zeit und +15 % Statusdauer. Auf Rang 5 springt Todesfluch auf 1 zusätzlichen Gegner über. |

#### Verbotene Riten — `nekromant_mods` (12 Knoten, 18 Ränge)

| Pos (x,y) | Knoten | id | Art | Ränge | Bedingung | Wirkung (bei maximalem Rang) |
|---|---|---|---|---|---|---|
| 1,0 | Gehärtetes Gebein | `nem_sk_verstaerkung` | Mod | 3 | – | Skelettbeschwörung: +24 % Skelettschaden und +60 % Schaden beim Hervorbrechen. Auf Rang 3: +1 m Radius beim Hervorbrechen. |
| 4,0 | Tiefer Zug | `nem_sr_tiefer_zug` | Mod | 3 | – | Seelenraub: +45 % Schaden und +6 Seelenkraft. Auf Rang 3: −1 s Abklingzeit. |
| 7,0 | Langes Leiden | `nem_tf_langes_leiden` | Mod | 3 | – | Todesfluch: +12 % Waffenschaden pro Sekunde und +3 s Dauer. Auf Rang 3 springt er auf 1 zusätzlichen Gegner über. |
| 0,1 | Knochenschützen | `nem_sk_schuetzen` | Zweig | 1 | 1 Pkt. · Stufe 8 · nach Gehärtetes Gebein · exklusiv `nem_skelett` | Deine Skelettkrieger werden zu Knochenschützen: Sie schießen aus 9 m Entfernung, haben aber 30 % weniger Leben. |
| 1,1 | Opferbrut | `nem_sk_opferbrut` | Zweig | 1 | 1 Pkt. · Stufe 8 · nach Gehärtetes Gebein · exklusiv `nem_skelett` | Statt Kriegern erheben sich 2 zusätzliche Knochenläufer, die auf Gegner zurennen und für 130 % Waffenschaden explodieren. Sie halten nur 6 s, und die Beschwörung kostet 5 Seelenkraft weniger. |
| 2,1 | Seelengebundene | `nem_sk_seelengebunden` | Zweig | 1 | 1 Pkt. · Stufe 8 · nach Gehärtetes Gebein · exklusiv `nem_skelett` | Deine Skelettkrieger werden zu seelengebundenen Schemen: Sie verursachen Seelenschaden, zählen als Geister, und jeder ihrer Treffer gewährt dir 1 Seelenkraft. Ihre Dauer ist halbiert. |
| 3,1 | Seelenkette | `nem_sr_seelenkette` | Zweig | 1 | 1 Pkt. · Stufe 8 · nach Tiefer Zug · exklusiv `nem_seelenraub` | Seelenraub springt auf bis zu 3 weitere Gegner über (je 20 % weniger Schaden) und raubt von jedem Seelenkraft – dafür 8 Seelenkraft weniger pro Ziel. |
| 4,1 | Seelenfessel | `nem_sr_seelenfessel` | Zweig | 1 | 1 Pkt. · Stufe 8 · nach Tiefer Zug · exklusiv `nem_seelenraub` | Seelenraub wird zu einem 2 s langen Kanal: Alle 0,25 s 45 % Waffenschaden, 4 Seelenkraft und eine starke Verlangsamung des Ziels. Du bewegst dich dabei nur langsam. |
| 5,1 | Lebensraub | `nem_sr_lebensraub` | Zweig | 1 | 1 Pkt. · Stufe 8 · nach Tiefer Zug · exklusiv `nem_seelenraub` | Seelenraub stiehlt Leben statt Seelenkraft: Er heilt dich um 6 Prozentpunkte mehr und deinen Partner in 12 m um 5 % seiner maximalen LP – erzeugt aber keine Seelenkraft mehr. |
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

Diese Liste ist vollständig: Alles, was die Daten an Engine-Verhalten voraussetzen, steht hier. Zahlen stehen
grundsätzlich in den Daten (Params, Trigger-Effekte, Script-Argumente); wo ein Flag eine feste Zahl braucht, ist
sie hier genannt.

### 5.0 Allgemeine Annahmen (G)

- **G1 – Rang-Skalierung:** `perRank` enthält in dieser Klasse ausschließlich `stats` und numerische
  `abilityMods`; beide werden mit dem Rang multipliziert. Trigger, Flags und Freischaltungen stehen nur in
  `atRank1` / `atMax` und skalieren nicht.
- **G2 – Param-Mods:** `final = (base + Σ add) × (1 + Σ inc) × Π (1 + more)`. `more −1` setzt einen Wert auf 0.
  Zählwerte (`count`, `cap`, `jumps`, `chains`, `maxMinions`, `charges`) werden nach der Rechnung abgerundet;
  Untergrenzen: `cap ≥ 1`, `count ≥ 1`, `cooldown ≥ 0,5 s`, `cost ≥ 0`, `hpCostPct ≥ 0,02`, `reviveDelay ≥ 0,5 s`.
  `charges` ohne Angabe in der AbilityDef hat den Basiswert 1.
- **G3 – Formatierung der Beschreibungen:** `{param}`-Platzhalter in `AbilityDef.desc`: Params, deren Name auf
  `Pct` oder `Chance` endet, sind Brüche und werden ×100 dargestellt (der Text enthält bereits das %-Zeichen);
  alle anderen werden roh dargestellt (Koeffizienten stehen im Text als „{coeff}× Waffenschaden"). Talentknoten
  nutzen `{v}` / `{v2}` mit fertig formatierten `descValues`.
- **G4 – Bedingungen:** `resourceAbove` / `resourceBelow` sind Brüche des aktuellen Maximums (0,7 = 70 %) und
  werden bei `onCast` **vor** dem Bezahlen der Kosten geprüft. `hpBelow` / `targetHpBelow` sind Brüche.
- **G5 – Ereigniskontext:** Bei `onMinionDeath` und `onSummon` prüft `cond.abilityTag` die **Tags der
  Beschwörung** (`SummonDef.tags` plus durch Flags ergänzte Tags), und `target` / `aoeTarget` / `at: 'target'` /
  Projektil-`aim: 'ring'` beziehen sich auf die Position des betroffenen Dieners. Bei `onAllyDowned` ist `target`
  der gefallene Partner. `onMinionDeath` feuert bei jedem Ende eines Dieners (getötet, geopfert/gesprengt,
  abgelaufen) — **nicht**, wenn er durch Nachbeschwören wegen des Limits lautlos ersetzt wird. `onSummon` feuert
  einmal pro Beschwörungs-Wirkung (Fähigkeit oder `summon`-Effekt), nicht pro Einheit. `onDash` feuert beim
  Start des Dashs.
- **G6 – `cooldown`-Effekt ohne `ability`:** verkürzt alle laufenden Abklingzeiten von Skills und Dash (nicht die
  Ultimate-Ladung). `pct: 1` setzt die Abklingzeit vollständig zurück.
- **G7 – Diener und Trigger:** Treffer und Kills von Dienern feuern **nicht** die `onHit` / `onKill` / `onCrit`-
  Trigger des Besitzers und erzeugen keine Seelenkraft über `ResourceDef.onBasicHit` (Ausnahme: Ernte-Ereignis,
  siehe C1). Status, die ein Diener verursacht (`sm_curse_bolts`), zählen als vom Besitzer verursacht
  (`onStatusApplied` feuert).
- **G8 – Verwendete Status** (definiert im Core, nicht in dieser Klasse): `curse`, `weaken`, `soulrot`, `slow`,
  `root`, `fear`, `silence`, `vulnerable`, `stun`, `mark`, `unstoppable`. Erwartung: `curse` ist eine Schwächung
  (kein eigener Schadenseffekt nötig — den Schaden des Todesfluchs liefert das Script), `soulrot` ein stapelbarer
  Seelen-DoT, `weaken` senkt ausgeteilten Schaden. Weichen die Core-Definitionen ab, bleibt die Klasse
  funktionsfähig; nur die Balance verschiebt sich (siehe E).
- **G9 – Buff-ids:** Erneutes Anwenden derselben Buff-id erneuert die Dauer und erhöht bis `maxStacks` die Stapel.
  Per Trigger vergebene Buffs: `ne_seelenfragment`, `nec_bund_seele`, `nec_splitterseele`, `nec_totenpakt`, `nec_seelenresonanz`, `nesk_knochenwache`, `nese_seelenbrand`, `nese_seelenhort`, `nese_geteilte_seele`, `nef_geteiltes_leid`, `nep_todesnaehe`, `nep_ernteglueck`, `nep_seelenwanderer`. Von Scripts gesetzte Buffs: `nec_bund_knochen`,
  `nese_seelenchor` (beide über `ne_per_minion_buff`) und `ne_opferritual`.

### 5.1 (a) Ability-Scripts

**Palette-Primitive mit den Parametern, die sie für diese Klasse lesen müssen (7):**

- **A1 `melee_arc`** (`ne_basic_knochensense`): Am Ende des Vorlaufs Treffer auf alle Gegner im Kreissektor
  (`arc` Grad Gesamtwinkel, `reach` m) um die Zielrichtung, `coeff` × Angriffsschaden. Kombo-Zähler pro Spieler;
  er verfällt nach 1,5 s ohne Grundangriff. Jeder `comboHits`-te Hieb ist der Ernteschnitt: `finisherCoeff`,
  `finisherArc`, Animation `attack_heavy`, VFX `slash_shadow_big`, und jeder getroffene Gegner gibt zusätzlich
  `finisherResource` Seelenkraft. `onBasicHit` feuert pro getroffenem Gegner.
- **A2 `projectile`** (`ne_basic_seelenstab`): verschießt `ne_proj_seelenbolzen` mit `coeff`. Schusszähler pro
  Spieler; jeder `nth`-te Schuss ist stattdessen `ne_proj_seelenlicht` mit `nthCoeff` (durchschlägt, kehrt zurück,
  trifft jeden Gegner höchstens einmal pro Schuss). Erreicht das zurückkehrende Seelenlicht den Besitzer (oder
  läuft es nach 2 s ab), erhält er einmal `nthResource` Seelenkraft.
- **A3 `ground_aoe`** (`ne_basic_ritualbuch`): Rune am Zielpunkt (Auto-Ziel: Position des besten Gegners am Ende
  des Vorlaufs, auf `range` begrenzt), Telegraph `rune_shadow` für `delay` s, dann `coeff` im Umkreis `radius`.
  Pro getroffenem Gegner: mit `curseChance` Status `curse` für `curseDuration` s. `onBasicHit` pro Gegner.
- **A4 `dash`** (`ne_dash`): `distance` m in `duration` s in Bewegungs-/Zielrichtung; für `iframes` s
  unverwundbar; kollidiert nicht mit Gegnern (Wände blocken), 2 Aufladungen. Liest das Flag `dash_soul_trail`
  (B2).
- **A5 `summon`** (`ne_skelettbeschwoerung`, `ne_skelettmagier`): beschwört `count` Einheiten der in
  `NE_ABILITY_DEFS` genannten SummonDef im 0,8-m-Ring um den Zielpunkt, Lebensdauer `duration`, Leben
  × `hpMul`, Schaden × `dmgMul`. Wirksames Limit dieser Fähigkeit = `cap` + Wert `minionCount`; überzählige
  älteste Einheiten dieser Fähigkeit verschwinden lautlos (kein `onMinionDeath`). Hat die Fähigkeit
  `impactCoeff > 0`: beim Hervorbrechen `impactCoeff` physischer Schaden im Umkreis `impactRadius` um jede neue
  Einheit, jeder Gegner höchstens einmal pro Wirkung. Liest die Flags B4, B9–B11 bzw. B3.
- **A6 `projectile_fan`** (`ne_seelenschwarm`): `count` Projektile `ne_proj_seelenschwarm` gleichmäßig über
  `spreadDeg` Grad, je `coeff`. Jede Seele wählt bevorzugt ein Ziel, das noch keine andere Seele dieses Wurfs
  verfolgt; mehrere dürfen dasselbe Ziel treffen. Treffer: `rotStacks` Stapel `soulrot` für `rotDuration` s.
- **A7 `zone`** (`ne_siechtum`): legt `ne_zone_siechtum` am Zielpunkt mit `radius`, `duration` und `tickCoeff`
  (ersetzt den `coeff` des Schadenseffekts in `enemyTick`). Mehrere Zonen dürfen gleichzeitig liegen; ein Gegner
  erhält pro Besitzer höchstens einen Tick je 0,5 s.

**Eigene Scripts (10):**

- **A8 `ne_seelenraub`** — Ohne gültiges Ziel in `range` (Sichtlinie nötig) wird nicht gewirkt (keine
  Abklingzeit). Am Ende des Vorlaufs Soforttreffer (kein Projektilflug, VFX `beam_soul`): `coeff` Seelenschaden
  (kann kritisch treffen), 1 Stapel `soulrot` für `rotDuration` s. Danach fliegt eine Seelenkugel (rein
  kosmetisch, 18 m/s, `orb_soul`) zum Wirker; bei Ankunft: +`resourceGain` Seelenkraft und Heilung
  `healPct` × max. LP. Stirbt das Ziel durch diesen Treffer, werden beide Werte mit `killMul` multipliziert. Ist
  der Wirker bei Ankunft kampfunfähig, verfällt die Beute. Liest B12–B14.
- **A9 `ne_todesfluch`** — Am Ende des Vorlaufs am Zielpunkt: jeder Gegner im `radius` erhält Status `curse`
  (`duration`, feuert `onStatusApplied`) und eine **Todesfluch-Instanz** (pro Ziel und Besitzer genau eine;
  erneutes Anwenden erneuert die Dauer). Die Instanz tickt jede Sekunde `tickCoeff` × Angriffsschaden als
  Schattenschaden mit Tags `dot`, `curse` (zählt als Schaden über Zeit: `dmgDot`, kein Krit außer mit
  `ne_dot_crit`; Schadenswert beim Anwenden eingefroren; Dauer skaliert mit `statusDuration`). Stirbt ein Träger
  (egal wodurch) mit Restdauer, springt die Instanz auf bis zu `jumps` nächste Gegner ohne Todesfluch innerhalb
  `jumpRange` m um die Leiche: volle Dauer, Status `curse`, VFX `chain_shadow`. Sprung-Generationen sind auf 3
  begrenzt (Original = 0). Liest B15–B17.
- **A10 `ne_knochenpanzer`** — Sofort (kein Vorlauf, in Bewegung wirkbar): Schild `shieldPct` × max. LP
  (× `shieldPower`) für `duration` s. Sobald der Schild durch Schaden aufgebraucht ist, abläuft oder durch
  erneutes Wirken ersetzt wird: genau ein Splitterstoß `burstCoeff` physischer Schaden im Umkreis `burstRadius`
  um den Wirker (Tag `explosive`). Kein Stoß, wenn der Wirker kampfunfähig ist. Liest B1.
- **A11 `ne_opferritual`** — Am Ende des Vorlaufs: verliert `hpCostPct` × **aktuelle** LP (nie tödlich,
  ignoriert Schilde und Rüstung, feuert kein `onDamaged`, kann aber `onLowHp` auslösen), erhält `resourceGain`
  Seelenkraft und den Buff `ne_opferritual` für `duration` s: `power` +`buffPct` für den Wirker und
  +`buffPct` Schaden für alle eigenen Diener (auch solche, die während der Dauer beschworen werden).
- **A12 `ne_leichenexplosion`** — Kandidaten: eigene Diener mit Tag `skeleton` und ohne Tag `golem` innerhalb
  `pickRadius` m um den Zielpunkt; gewählt werden die bis zu `maxMinions` nächsten. Jeder gewählte Diener
  explodiert (zweiter um 0,15 s versetzt) an seiner Position: `coeff` Schattenschaden im Umkreis `radius`; ein
  Gegner kann von mehreren Explosionen getroffen werden. Der Diener wird entfernt (`onMinionDeath` feuert) und
  erhebt sich nach `reviveDelay` s an derselben Stelle mit `reviveHpPct` seines Lebens und seiner Restdauer
  (mindestens 10 s) erneut — ohne `onSummon`, und nur, wenn das Limit dann nicht bereits voll ist.
  `summon_knochenlaeufer` sind gültige Kandidaten, kehren aber nicht zurück. Ohne Kandidaten: eine Explosion
  am Zielpunkt mit `fallbackCoeff` (Knochenhaufen), gleiche Kosten und Abklingzeit.
- **A13 `ne_knochengolem`** — Am Ende des Vorlaufs am Zielpunkt: Aufschlag `slamCoeff` physischer Schaden im
  Umkreis `slamRadius`, Status `stun` für `stun` s. Dann erscheint `summon_knochengolem` für `duration` s
  (Leben × `hpMul`, Schaden × `dmgMul`). Limit fest 1 (`minionCount` zählt nicht); lebt bereits ein Golem,
  stirbt er zuerst (mit Todesexplosion). Am Ende der Dauer oder beim Tod: `SummonDef.onDeath`. Feuert
  `onUltimate` und `onSummon`. Liest B5.
- **A14 `ne_seelenexplosion`** — Zielpunkt wird am Ende des Vorlaufs festgelegt, Telegraph `circle_soul` für
  `delay` s, dann ein Treffer pro Gegner im `radius`: (`coeff` + Fragmente × `fragmentCoeff`) Seelenschaden,
  × (1 + `rotBonusPct`) gegen Ziele mit `soulrot`. „Fragmente" = Stapel des Buffs `ne_seelenfragment` zum
  Zeitpunkt der Detonation; der Buff wird dabei vollständig entfernt (`nec_splitterseele` bleibt). Liest B7.
- **A15 `ne_geisterarmee`** — Am Ende des Vorlaufs: Nova um den Wirker, `novaCoeff` Seelenschaden im Umkreis
  `novaRadius`, Status `fear` für `fear` s. Dann erscheinen `count` × `summon_geist` im 1,5-m-Ring mit
  Lebensdauer `duration` (überschreibt die SummonDef) und Schaden × `dmgMul`. Armee-Geister bilden einen eigenen
  Pool (zählen nicht gegen das Geister-Limit); erneutes Wirken ersetzt verbliebene Armee-Geister lautlos. Liest B6.
- **A16 `ne_grabesgriff`** — Telegraph am Zielpunkt für `delay` s, dann: `coeff` Schattenschaden im `radius`,
  Status `root` für `rootDuration` s und `weaken` für `weakenDuration` s. Zusätzlich liegt
  `ne_zone_grabesgriff` (Radius = `radius`, Dauer = `rootDuration`) am Zielpunkt. Liest B8.
- **A17 `ne_schwarze_ernte`** — Während des Vorlaufs (0,7 s, verwurzelt) hat der Wirker `unstoppable`. Danach
  für jeden Gegner im `radius` (keine Sichtlinie nötig), in dieser Reihenfolge:
  1. n = Anzahl verschiedener Status der Art `dot`, `debuff` oder `cc` auf dem Ziel (egal von wem), höchstens
     `maxDebuffs`. Treffer: `coeff` × (1 + n × `perDebuffPct`) Schattenschaden, kann kritisch treffen.
  2. DoT-Ernte: Für jeden vom Wirker verursachten DoT-Status und seine Todesfluch-Instanz wird der Restschaden
     (verbleibende Ticks × Tickschaden) × `dotBurstPct` als ein Schattentreffer (Tag `dot`, Krit nur mit
     `ne_dot_crit`) sofort verursacht; diese DoTs werden entfernt (der Status `curse` selbst bleibt).
  3. Hinrichtung: Nicht-Boss-Gegner (auch Elite) mit LP-Anteil unter `executePct` sterben.
  4. Für jeden in 1–3 getöteten Gegner (höchstens 10): Heilung `harvestHealPct` × max. LP und
     +`harvestResource` Seelenkraft. Ernte-Ereignisse (C1) feuern normal.

### 5.2 (b) AbilityMod-Flags (17)

| # | Flag | Fähigkeit | Verhalten | Geänderte VFX |
|---|---|---|---|---|
| B1 | `kp_minions` | `ne_knochenpanzer` | Beim Wirken erhält jeder lebende eigene Diener einen Schild in Höhe von `minionShieldPct` × Schildwert des Wirkers für dieselbe Dauer. Diener-Schilde lösen keinen Splitterstoß aus. | `shield_physical` an jedem Diener |
| B2 | `dash_soul_trail` | `ne_dash` | Alle Gegner, deren Trefferkreis die Dash-Strecke (Kapsel, 1,2 m breit) schneidet, erleiden einmal `trailCoeff` Seelenschaden (feuert `onHit`, nicht `onBasicHit` / `onSkillHit`); pro Treffer +`trailResource` Seelenkraft. | Spur `aura_soul` statt `aura_shadow`, Treffer `hit_soul` |
| B3 | `sm_curse_bolts` | `ne_skelettmagier` | Bolzentreffer der Skelettmagier verursachen `curse` für `curseDuration` s (zählt als vom Besitzer verursacht). | Projektil-Visual `skull_shadow` statt `bolt_shadow` |
| B4 | `sk_elite` | `ne_skelettbeschwoerung` | Einheiten heißen „Grabwächter", Skalierung ×1,3. Nahkampfangriffe treffen alle Gegner im Umkreis `cleaveRadius` um das Ziel. Kombiniert mit `sk_archers`: Pfeile durchschlagen 1 Gegner; mit `sk_kamikaze`: `explodeRadius` ×1,3. | Auftauchen `ground_crack_physical_big` |
| B5 | `kg_taunt_pulse` | `ne_knochengolem` | Alle `pulseInterval` s (erstmals `pulseInterval` s nach dem Erscheinen): alle Nicht-Boss-Gegner in 8 m greifen 3 s lang den Golem an; der Golem erleidet 3 s lang 30 % weniger Schaden. | `nova_physical` am Golem |
| B6 | `ga_explode_end` | `ne_geisterarmee` | Läuft ein Armee-Geist ab (nicht beim lautlosen Ersetzen), detoniert er: `endCoeff` Seelenschaden im Umkreis `endRadius`, Tag `explosive`. | `explosion_soul_small` |
| B7 | `se_overflow` | `ne_seelenexplosion` | Beim Wirken wird die **gesamte** aktuelle Seelenkraft verbraucht (mindestens die Kosten). Überschuss = verbraucht − Kosten; Schaden × (1 + Überschuss × `overflowPct`). | ab Überschuss ≥ 50: Einschlag `explosion_soul_big` |
| B8 | `gg_silence` | `ne_grabesgriff` | Getroffene erhalten zusätzlich `silence` für `silenceDuration` s. | – |
| B9 | `sk_archers` | `ne_skelettbeschwoerung` | Einheiten nutzen KI `ranged`, Angriffsreichweite `archerRange` m, Projektil `ne_proj_knochenpfeil`, Angriffsintervall 1,4 s, halten etwa 70 % der Reichweite Abstand. Schadensart bleibt physisch. | Treffer `hit_physical`; Renderer-Hinweis: Bogen statt Klinge |
| B10 | `sk_kamikaze` | `ne_skelettbeschwoerung` | Beschwört `summon_knochenlaeufer` statt Skelettkrieger. Sie rennen zum nächsten Gegner und explodieren bei Kontakt oder am Ende ihrer Dauer: `explodeCoeff` × `dmgMul` physischer Schaden im Umkreis `explodeRadius`, Tag `explosive`. Das Limit (`cap`) gilt für sie nicht. Sie sind nicht `undead` (keine Rückerstattung, kein Knochensplitter). | `explosion_physical` |
| B11 | `sk_soulbound` | `ne_skelettbeschwoerung` | Einheiten verursachen Seelenschaden, erhalten zusätzlich den Tag `spirit` (bleiben `undead` und angreifbar), und jeder ihrer Treffer gibt dem Besitzer `hitResource` Seelenkraft. | Auftauchen `spawn_soul`, Modell durchscheinend in Seelenfarbe |
| B12 | `sr_chain` | `ne_seelenraub` | Nach dem Ersttreffer springt der Effekt auf bis zu `chains` weitere Gegner (jeweils der nächste innerhalb 6 m um das vorige Ziel, jeder Gegner einmal); Schaden je Sprung × `chainFalloff`. Jeder Treffer verursacht `soulrot` und schickt eine eigene Seelenkugel mit `resourceGain` (Tötungsbonus pro Ziel); geheilt wird nur durch die erste Kugel. | `chain_soul` zwischen den Zielen |
| B13 | `sr_channel` | `ne_seelenraub` | Statt des Soforttreffers ein Kanal von `channelDuration` s (Animation `channel`, Bewegungsfaktor 0,3): alle 0,25 s `tickCoeff` × (`coeff` / 1,7) Seelenschaden, +`tickResource` × (`resourceGain` / 18) Seelenkraft und Status `slow` (0,5 s, Stärke `slowPct`). Am Ende einmal Heilung `healPct`, wenn mindestens die Hälfte der Ticks getroffen hat. Endet vorzeitig, wenn das Ziel stirbt, außer Reichweite × 1,2 oder Sichtlinie gerät, der Wirker betäubt wird oder dasht. Abklingzeit startet mit Kanalbeginn. | dauerhafter Strahl `beam_soul` |
| B14 | `sr_lifedrain` | `ne_seelenraub` | Schadensart Schatten statt Seele. Keine Seelenkraft (über Param-Mod bereits 0). Heilt den Wirker um `healPct` und den Partner, wenn er höchstens 12 m entfernt ist, um `partnerHealPct` seiner max. LP (feuert `onHeal`). | Wirken `beam_blood`, Kugel `orb_blood`, Treffer `hit_blood` |
| B15 | `tf_plague` | `ne_todesfluch` | Schadensart Gift (Tag `poison` statt `shadow`). Kein Sprung beim Tod. Stattdessen steckt jeder Träger alle `spreadInterval` s alle Gegner ohne Todesfluch im Umkreis `spreadRadius` an; Angesteckte erhalten die **Restdauer** des Überträgers (die Seuche brennt aus) und `curse` für dieselbe Zeit. | Wirken `cast_poison`, Einschlag `burst_poison`, an Trägern `cloud_poison_small` |
| B16 | `tf_doom` | `ne_todesfluch` | Zielart wird `enemy` (Einzelziel). Das Ziel erhält `curse` und `mark` für `doomDelay` s, keinen DoT. Nach `doomDelay` s (nicht von `statusDuration` beeinflusst): `doomCoeff` Schattenschaden (kann kritisch treffen), × (1 + `doomLowHpBonus`) bei Ziel-LP unter 35 %. Stirbt das Ziel vorher, wandert das Urteil mit Restzeit auf den nächsten Gegner in `jumpRange` (höchstens `jumps`-mal). | Vollstreckung `pillar_shadow_big` |
| B17 | `tf_sigil` | `ne_todesfluch` | Wirken platziert `ne_zone_fluchsiegel` (Radius = `radius`, scharf nach 0,6 s, 20 s Lebensdauer, höchstens 2 Siegel pro Besitzer, das älteste verfällt). Betritt ein Gegner ein scharfes Siegel, erhalten alle Gegner im Radius einen normalen Todesfluch (A9) und `root` für `sigilRoot` s; das Siegel ist verbraucht. `charges` +1. | Zone `trap_shadow`, Auslösen `burst_shadow` |

Die drei Varianten je Zauber schließen sich über Exklusivgruppen aus (`nem_skelett`, `nem_seelenraub`,
`nem_todesfluch`); `sk_elite` (Spezialisierungs-Zweig) ist mit jeder Skelett-Variante kombinierbar.

### 5.3 (c) ModBundle-Flags (6) und Effekt-Scripts (4)

- **C1 `ne_soul_harvest`** (Klassenpassiv) — erzeugt das **Ernte-Ereignis**: Es tritt genau einmal pro
  gestorbenem Gegner ein, wenn (a) der Gegner im Umkreis von 8 m um den Nekromanten stirbt, egal wodurch
  (Partner, Diener, DoT, Zone, Umgebung), oder (b) der Nekromant oder einer seiner Diener/Effekte ihn in
  beliebiger Entfernung tötet. Beim Ernte-Ereignis werden die `onKill`-Trigger (bei Elite, Siegelwächter und
  Boss zusätzlich die `onEliteKill`-Trigger) des Besitzers ausgewertet, die `cond.abilityTag === 'soul_harvest'`
  tragen — und **nur** diese; umgekehrt werden diese Trigger von normalen Kill-Ereignissen nicht ausgelöst.
  Übrige Bedingungen (`partnerWithin`, `everyNth`, `targetStatus` …) gelten mit dem toten Gegner als Ziel.
  Betroffene Trigger: Klassenpassiv, `nec_nachhall`, `nec_splitterseele`, `nec_gemeinsame_ernte`,
  `nese_meister_der_seelen`.
- **C2 `ne_legion_redirect`** (`nesk_herr_der_legion`) — 25 % jeder Schadensinstanz, die der Besitzer erleidet
  (nach Rüstung/Resistenz; nicht selbst zugefügter Schaden wie Opferritual), werden vom Treffer abgezogen und
  gleichmäßig auf seine lebenden Diener mit Tag `undead` verteilt (ungemindert, nicht weiter umleitbar, kann
  Diener töten → `onMinionDeath`). Lebt kein solcher Diener, findet keine Umleitung statt.
- **C3 `ne_ghost_hits_grant_resource`** (`nese_hungrige_geister`) — Jeder Schaden verursachende Angriffstreffer
  eines eigenen Dieners mit Tag `spirit` gibt dem Besitzer 1 Seelenkraft (höchstens 6 pro Sekunde).
- **C4 `ne_soul_shield`** (`nese_aetherhaut`) — 20 % jeder Schadensinstanz (nach Minderung) werden statt von den
  LP von der Seelenkraft getragen: 1 Seelenkraft je 1 % der max. LP an verhindertem Schaden. Reicht die
  Seelenkraft nicht, wird nur der bezahlbare Teil verhindert. Gilt nicht für Opferritual. VFX `shield_soul`
  (höchstens alle 0,5 s). Reihenfolge mit C2: erst Umleitung, dann Seelenschild.
- **C5 `ne_no_basic_resource`** (`nese_ueberfliessende_seele`) — Grundangriffe erzeugen keine Seelenkraft:
  `ResourceDef.onBasicHit` und der Wert `resourceOnHit` gelten für Grundangriffe als 0, ebenso die Reiter
  `finisherResource` (A1) und `nthResource` (A2).
- **C6 `ne_dot_crit`** (`nef_lehre_qual`) — Alle DoT-Ticks des Besitzers (DoT-Status, Todesfluch-Instanz,
  Ticks von `ne_zone_siechtum`, DoT-Ernte der Schwarzen Ernte) würfeln mit seiner kritischen Trefferchance
  und seinem kritischen Schaden; hebt dort `canCrit: false` auf.
- **C7 `ne_per_minion_buff`** (Effekt-Script; `nec_bund_knochen`, `nese_seelenchor`) — Argumente `buff`, `stat`,
  `op`, `perMinion`, `max`, optional `tag`. Zählt die lebenden eigenen Diener (mit `tag`: nur solche mit diesem
  Tag), n = min(Anzahl, `max`). Setzt auf dem Besitzer den Buff `buff` mit genau einem StatMod
  `{stat, op, value: perMinion × n}` für 1,5 s (wird durch den Sekundentakt des Triggers erneuert) und zeigt n
  als Stapelzahl; bei n = 0 wird der Buff entfernt.
- **C8 `ne_minion_command`** (Effekt-Script; `nesk_angriffsbefehl`) — Argumente `haste`, `duration`. Das Ziel
  des auslösenden Grundangriffs wird für `duration` s Fokusziel aller eigenen Diener (außer Knochenläufern);
  ihr Angriffsintervall wird für diese Zeit durch (1 + `haste`) geteilt. Erneutes Auslösen ersetzt Ziel und Dauer.
- **C9 `ne_guard_partner`** (Effekt-Script; `nesk_knochenwache`) — Argumente `guards`, `leash`, `taunt`. Weist
  `guards` eigene Nahkampf-Diener mit Tag `skeleton` (den dem Partner nächsten; Zuweisung bleibt, solange er
  lebt) als Wache zu: Sie bleiben innerhalb `leash` m beim Partner, greifen nur Gegner in 4 m um ihn an und
  verspotten jeden Gegner, der dem Partner Schaden zufügt, für `taunt` s (je Gegner höchstens alle 4 s). Wird
  das Script 3 s lang nicht mehr ausgeführt (Partner zu weit weg/kampfunfähig), kehrt die Wache zum Besitzer zurück.
- **C10 `ne_minion_frenzy`** (Effekt-Script; `nesk_totentanz`) — Argumente `haste`, `dmg`, `duration`. Alle
  eigenen Diener: Angriffsintervall ÷ (1 + `haste`) und Schaden × (1 + `dmg`) für `duration` s; erneutes
  Auslösen erneuert die Dauer (stapelt nicht). VFX `aura_blood` an jedem Diener.

### 5.4 (d) Beschwörungen

Einheiten (Werte siehe Tabelle in Abschnitt 3):

- **D1 `summon_skelettkrieger`** — Nahkämpfer. Greift das dem Besitzer nächste Ziel an (bzw. das Fokusziel aus
  C8), blockiert Gegner körperlich, ist angreifbar. Varianten über B4, B9, B11.
- **D2 `summon_skelettmagier`** — Fernkämpfer, hält 7–10 m Abstand zu seinem Ziel, verschießt
  `ne_proj_knochenbolzen` (Schatten). Flieht nicht aktiv; Variante B3.
- **D3 `summon_knochengolem`** — Tank mit dauerhaftem Spott (`taunt: true`: Nicht-Boss-Gegner in 6 m bevorzugen
  ihn als Ziel), Flächenangriff 2,5 m mit `slow`. Beim Tod oder Ablauf: `onDeath`-Explosion 1,5× im Umkreis 4 m
  an **seiner** Position. Nur über die Ultimate, Limit fest 1.
- **D4 `summon_geist`** — fliegt (ignoriert Bodengefahren und Einheitenkollision), Tag `untargetable`: kann von
  Gegnern weder anvisiert noch getroffen werden und blockiert niemanden; endet nur durch Ablauf seiner Dauer.
  Schneller Nahkämpfer mit Seelenschaden, wechselt nach jedem dritten Treffer das Ziel (bevorzugt Ziele mit
  `soulrot`). Quellen: `ne_geisterarmee`, `nese_geisterecho`, `nese_widerhall`, `nese_meister_der_seelen`.
- **D5 `summon_knochenlaeufer`** — Kamikaze-Einheit der Variante B10; nutzt das Modell `summon_skelettkrieger`
  mit Skalierung 0,7.

Regeln für alle Diener:

- **D6 – Werte:** Leben = `hpPct` × max. LP des Besitzers × (1 + `minionHp`) × `hpMul`; Schaden pro Treffer =
  `damageCoeff` × Angriffsschaden des Besitzers (`weaponDamage` × (1 + `power` + passendes `dmg_<Art>`))
  × (1 + `minionDamage`) × `dmgMul`. Diener erben **nicht** `dmgBasic` / `dmgSkill` / `dmgUltimate`, kritische
  Treffer oder Lebensraub.
- **D7 – Pools und Limits:** Per Fähigkeit beschworene Einheiten zählen gegen das Limit dieser Fähigkeit
  (`cap`-Param + `minionCount`; ohne `cap`-Param: `SummonDef.cap` + `minionCount`). Per `summon`-**Effekt**
  (Trigger) beschworene Einheiten bilden je SummonDef einen eigenen temporären Pool der Größe `SummonDef.cap`
  und ersetzen niemals Einheiten aus Fähigkeiten; ist der Pool voll, verschwindet seine älteste Einheit lautlos.
- **D8 – Dauer:** Jede Einheit endet nach ihrer Dauer (Wert `duration` verlängert sie). Erneutes Beschwören bei
  vollem Limit ersetzt die ältesten.
- **D9 – Verhalten:** Diener folgen dem Besitzer (Leine 12 m, Teleport zum Besitzer ab 18 m oder bei
  Raumwechsel), greifen Gegner in 10 m um den Besitzer an. Beim Raumwechsel bleiben Fähigkeits-Diener mit ihrer
  Restdauer erhalten; temporäre Effekt-Diener verschwinden.
- **D10 – Tags:** `undead` (Skelette, Golem) steuert Rückerstattung und Todes-Talente; `spirit` (Geister,
  seelengebundene Skelette) steuert `nese_rachegeister`, `nese_seelenchor` und C3; `skeleton` steuert A12 und C9.
- **D11 – Kampfunfähigkeit:** Ist der Besitzer kampfunfähig, kämpfen vorhandene Diener bis zu ihrem Ablauf
  weiter (sie schützen den Kriechenden), neue können nicht beschworen werden.

### 5.5 (e) Offene Balance-Fragen

1. **Seelenkraft pro Grundangriff:** `onBasicHit: 3` ist pro Angriff gedacht. Zählt die Engine pro getroffenem
   Gegner, erzeugen Sense und Fluchrune in Gruppen zu viel — dann auf 1,5–2 senken oder pro Angriff deckeln.
2. **Ernte-Radius 8 m und 6 Seelenkraft pro Tod:** In Schwarm-Räumen (20+ Gegner) füllt das die Leiste sehr
   schnell. Option: höchstens 30 Seelenkraft pro Sekunde aus der Ernte.
3. **Diener-Schaden:** 4 Skelettkrieger ohne Talente ≈ 0,95 Koeffizient/s, gut die Hälfte eines
   Grundangriffs-Dauerfeuers. Der voll ausgebaute Horde-Build (8 Skelette + 4 Magier, +80 % Dienerschaden
   inklusive Seelenfragmenten) erreicht rechnerisch ≈ 6,3 Koeffizient/s aus Dienern plus ≈ 1,5/s eigenen Schaden
   — etwa auf Höhe der beiden anderen Builds, aber aus sicherer Entfernung. Gegen Bosse beobachten
   (Diener-Sterblichkeit durch Flächenangriffe ist der Ausgleich); Stellschrauben: `damageCoeff` der
   SummonDefs und die Summe der `minionDamage`-Quellen. Bis zu 12 Diener + Golem auch auf Performance prüfen.
4. **Leichenexplosion-Schleife** (2 × 2,2 Koeffizient alle 9 s, +24 Seelenkraft Rückfluss mit Knochenernte,
   plus Knochensplitter): gewollt als Motor des Skelett-Builds, aber `reviveDelay` und `fallbackCoeff` sind die
   Stellschrauben, falls sie zu sicher ist.
5. **Überfließende Seele:** bis ≈ +227 % Schaden auf Seelenexplosion bei 224 Seelenkraft. Ohne Grundangriffs-
   Erzeugung dauert das Aufladen geschätzt 12–15 s; wenn Opferritual + Seelenfessel das auf unter 8 s drücken,
   `overflowPct` auf 0,008–0,01 senken.
6. **Geisterarmee:** 6–9 unangreifbare Geister × 0,31 Koeffizient/s × 12–15 s ≈ 22–42 Koeffizient Einzelziel-
   schaden plus Nova; mit Rachegeister/Heerschar-Detonation zusätzlich Fläche. Vergleichswert für die anderen
   Klassen-Ultimates nötig.
7. **Schwarze Ernte:** `dotBurstPct: 1` plus bis zu +145 % aus Schwächungen (5 × 29 %) kann mit Fluchfürst sehr
   hohe Einzelwerte erreichen; Hinrichtung bis 21 % auch auf Elite. Bosse sind ausgenommen — reicht das?
8. **`curse` / `soulrot` / `weaken`:** Die Klasse kennt die Core-StatusDefs nicht. Erhöht `curse` selbst bereits
   den erlittenen Schaden stark, sind `nec_bund_fluch`, `nep_peiniger` und `nef_geteiltes_leid` zusammen zu
   viel `dmgVsStatus`. Ist `soulrot` nicht stapelbar, verlieren `nef_verderbnis`, `nese_schwarmgeist` und
   `nef_seelenpein` an Wert.
9. **Dauerschwächung `nec_schwaechende_praesenz`** (alle 2 s `weaken` in 5 m) für einen einzigen Punkt: hängt
   von der Stärke von `weaken` ab; eventuell auf Nicht-Bosse beschränken.
10. **Knochenabbild** (`nec_wandel_gebein`): ein Extra-Skelett alle 4 s durch Dashen — mit Knochensplitter und
    Knochensturm eine zusätzliche Explosionsquelle. Internes Cooldown ggf. auf 6 s.
11. **Seelenfessel** (3,6 Koeffizient in 2 s Kanal + 32 Seelenkraft) gegenüber dem Soforttreffer (1,7 + 18):
    der Kanal muss sich lohnen, darf aber nicht jede andere Aktion in den 2 s schlagen.
12. **Koop-Skalierung der Ernte:** Im Duo sterben mehr Gegner in der Nähe als solo. Solo-Ausgleich (z. B. Ernte
    +50 % solo) wäre eine Engine-/Balance-Entscheidung außerhalb der Klassendaten.

### 5.6 Hinweise an andere Bereiche (keine Engine-Pflicht)

- **Koop-Synergien:** Fähigkeiten tragen die Tags `soul`, `curse`, `summon`, `explosive`; Zonen tragen
  `curse_field` (Siechtum, Grabesgriff) bzw. `shadow_trap` (Fluchsiegel). Naheliegende SynergyDefs:
  `status_hit` mit `curse` + Treffer `holy`/`fire`; `zone_ability` mit `curse_field` + `explosive`;
  `ability_ability` mit `explosive` + `explosive`; `status_status` mit `soulrot` + `burn`.
- **Renderer:** Modell-ids `nekromant`, `summon_skelettkrieger`, `summon_skelettmagier`, `summon_knochengolem`,
  `summon_geist`. Alle VFX-ids folgen der Grammatik aus `src/render/api.ts`.
- **Audio:** Event-ids `sfx_ne_<fähigkeit>_<cast|impact …>` (z. B. `sfx_ne_seelenraub_cast`); sie müssen noch
  ins Audio-Manifest aufgenommen werden.
- **Vertrag:** Keine Vertragsänderung nötig. Zwei additive Erweiterungen würden Sonderregeln ersparen: ein
  TriggerEvent für „Gegner stirbt in der Nähe" (statt C1) und optionale Felder `proj` / `zone` / `summon` an
  `AbilityDef` (statt `NE_ABILITY_DEFS`).
