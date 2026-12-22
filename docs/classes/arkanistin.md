# Arkanistin – Weberin der Elemente

Klasse `arkanistin` (Kürzel `ar`) · Rolle: magischer Fernkampf, Flächenschaden, Kontrolle · Ressource: **Mana** ·
Waffen: Zauberstab, Runenbuch, Magierstab · Komplexität 2/3.

Inhalt: Klassendefinition und Fähigkeiten `src/data/content/classes/arkanistin.ts`, Modifikationsbaum
`src/data/content/classes/arkanistin_mods.ts`, die fünf Talentbäume `src/data/content/classes/arkanistin_trees/**`,
Skripte `src/sim/scripts/arkanistin.ts`. Tests: Daten-Selbsttest `tests/unit/data/classes/arkanistin*.test.ts`,
Verhalten in der Simulation `tests/unit/sim/classes/arkanistin/**`.

**Stand: verdrahtet.** Abschnitt 5 („Engine-Anforderungen") listet alles, was die Bäume von der Simulation erwarten;
jede Anforderung trägt ihren Umsetzungsstand. Der Selbsttest prüft, dass jede dort genannte id in den Daten vorkommt
und umgekehrt. Messwerte: Abschnitt 9.

---

## 1. Klassenfantasie und Spielmuster

Die Arkanistin ist die zerbrechlichste Klasse (170 LP auf Stufe 1) und die mit der größten Reichweite. Sie gewinnt
Kämpfe nicht über Zähigkeit, sondern über **Abstand, Fläche und Reihenfolge**: Gegner bündeln (Frostnova,
Dimensionsriss, Blizzard), dann die Fläche entladen (Feuerball, Meteor, Inferno) – und rechtzeitig mit dem
Flimmerschritt (Teleport, zwei Aufladungen, auch über Abgründe) verschwinden.

**Mana (0–100)** regeneriert schnell (7/s), reicht aber nicht für Dauerfeuer: Feuerball 15, Arkaner Strahl 10 + 8/s,
Meteor 35, Blizzard 40. Grundangriffe geben 2 Mana je Treffer, getötete Gegner 4 (Klassenpassiv). Der Klassenbaum
macht daraus eine echte Entscheidung: **Manaflut** belohnt einen vollen Vorrat (≥ 70 % Mana → +12 % Zauberschaden),
**Manabrand** belohnt das Leerspielen (< 35 % Mana → +20 % Zaubertempo, +3 Mana/s).

**Klassenpassiv „Arkane Aufladung"**: Jede gewirkte Fähigkeit gibt 5 s lang +3 % Zauberschaden (bis 5 Stapel). Wer
ohne Pause wirkt, hält +15 %. Der Knoten *Arkane Entladung* tauscht die fünf Stapel gegen einen kostenlosen Zauber
mit halber Abklingzeit – Rhythmus statt Dauerbonus.

**Elemente und ihre Wechselwirkung** (alles bereits Engine-Verhalten, siehe `content/core/interactions.ts` und
`content/coop/synergies.ts`):

- *Unterkühlung* stapelt bis 5 und wird dann zu *Einfrieren* (2 s, danach 5 s Immunität).
- *Brand* taut Unterkühlung und Eis auf – Feuer und Frost auf demselben Ziel arbeiten gegeneinander, **außer** man
  nutzt den Moment: *Thermoschock* (Klassenbaum) und *Elementarer Einklang* (Modifikationsbaum) belohnen genau den
  Treffer, der das Element wechselt.
- Feuerfeld + Eisfeld → Synergie **Dampfexplosion** (zündet abgeschwächt auch solo – z. B. Meteor-Feuerfeld im eigenen
  Blizzard oder im Eisfeld des Frostsprungs).
- Mit dem Partner: Feuer in Windzone → **Feuersturm**, Feuer auf Gift → **Giftbrand** / **Verpuffung**, Nahkampf auf
  Eingefrorene → **Eisbrecher**, Blitz auf Unterkühlte/Eingefrorene → **Kettenblitz** / **Splitterblitz**, heilige +
  Feuerfähigkeit gleichzeitig → **Heiliges Feuer**.

**Waffen – drei Spielgefühle**

| Waffe | Grundangriff | Tempo / Reichweite | Besonderheit |
|---|---|---|---|
| Zauberstab | Arkaner Funke (`ar_basic_zauberstab`) | sehr schnell (0,26 s), 10 m | jeder dritte Angriff feuert zwei Funken; bester Mana-Erzeuger |
| Runenbuch | Runenentladung (`ar_basic_runenbuch`) | mittel (0,38 s), 9 m | Flächenangriff am Ziel, dritte Rune größer und stärker |
| Magierstab | Arkane Lanze (`ar_basic_magierstab`) | langsam (0,50 s), 11 m | durchschlägt alle Gegner in einer Linie, dritte Lanze aufgeladen |

**Koop-Muster**

- *Bündeln und zünden*: Dimensionsriss oder Frostnova halten Gegner zusammen, der Partner schlägt hinein.
- *Einfrieren für den Nahkämpfer*: Eingefrorene Gegner sind das Ziel der Synergie Eisbrecher; *Ewiger Winter* macht sie
  zusätzlich verwundbar.
- *Barriere im richtigen Moment*: Magische Barriere schützt beide Spieler und wehrt den nächsten Treffer ab;
  *Schutzgeist* und *Zeitschleife* machen daraus einen Kreislauf.
- *Abstand halten ist auch Teamspiel*: *Kreuzfeuer* belohnt die Arkanistin, wenn der Partner vorn kämpft und sie von
  weiter hinten Flächen legt – und den Partner, wenn sie neben ihm steht.
- *Retten*: Jede Spezialisierung reagiert auf einen kampfunfähigen Partner (Letzte Glut, Eisgrab, Seelenanker) und
  räumt den Platz um ihn frei, damit die 3-Sekunden-Wiederbelebung gelingt.

---

## 2. Fähigkeiten

Kit aus `arkanistin.ts` (Zeiten nach `docs/GAME_FEEL.md` §1, Schadenswerte nach Abschnitt 9). Kosten in Mana. Skript = `AbilityDef.script` (ohne Angabe: eigenes
Skript unter der id der Fähigkeit). „Quelle" nennt den Talentknoten, der die Fähigkeit freischaltet.

| id | Name | Slot | Quelle | CD | Kosten | Skript | Kurzbeschreibung |
|---|---|---|---|---|---|---|---|
| `ar_basic_zauberstab` | Arkaner Funke | basic | Waffe Zauberstab | – | 0 | eigenes | schnelle Geschosse 55 %, jeder 3. Angriff zwei Funken |
| `ar_basic_runenbuch` | Runenentladung | basic | Waffe Runenbuch | – | 0 | eigenes | Rune am Ziel 75 % (1,6 m), dritte Rune 125 % (2,4 m) |
| `ar_basic_magierstab` | Arkane Lanze | basic | Waffe Magierstab | – | 0 | `projectile` | durchschlagende Lanze 85 %, dritte 140 % |
| `ar_dash` | Flimmerschritt | dash | Klasse | 6 s, 2 Aufl. | 0 | `blink` | Teleport 6 m, 0,25 s unverwundbar |
| `ar_feuerball` | Feuerball | skill | Start | 3 s | 15 | eigenes | 180 % am Ziel, Explosion 2,2 m; Varianten Meteor / Seelenflamme / Flammenwirbel im Modifikationsbaum (Meteor mit Zauberpose `cast_ground`, Flammenwirbel mit `cast2`) |
| `ar_frostnova` | Frostnova | skill | Start | 9 s | 20 | `nova` | 100 % im Umkreis 4,5 m, Rückstoß, 3 Stapel Unterkühlung |
| `ar_arkaner_strahl` | Arkaner Strahl | skill | Start | 7 s | 10 + 8/s | `beam` | 2 s Kanal, alle 0,2 s 36 % auf einer Linie |
| `ar_meteor` | Meteor | skill | Feuer `arf_meteor` | 12 s | 35 | eigenes | nach 1,1 s 300 % im Umkreis 3,8 m, 2 Stapel Brand, Feuerfeld |
| `ar_flammenwand` | Flammenwand | skill | Feuer `arf_flammenwand` | 14 s | 25 | eigenes | 6 s Wand (8 m lang), 28 % alle 0,5 s |
| `ar_inferno` | Inferno | ultimate | Feuer `arf_inferno` | Ult 100 | 0 | eigenes | 8 Meteore zu je 160 % (3 m) über 5 m Streuung |
| `ar_eislanze` | Eislanze | skill | Frost `arfr_eislanze` | 4 s | 15 | `projectile` | 160 %, durchbohrt 3 Gegner, 2 Stapel Unterkühlung |
| `ar_blizzard` | Blizzard | skill | Frost `arfr_blizzard` | 16 s | 40 | eigenes | 6 s Sturm (5 m), 40 % alle 0,5 s + Unterkühlung |
| `ar_absoluter_nullpunkt` | Absoluter Nullpunkt | ultimate | Frost `arfr_nullpunkt` | Ult 100 | 0 | `nova` | 400 % im Umkreis 9 m, 3 s Einfrieren |
| `ar_magische_barriere` | Magische Barriere | skill | Arkan `ara_magische_barriere` | 18 s | 25 | `ally_heal` | Schild 25 % LP für beide + Barriere (1 Treffer, 6 s) |
| `ar_dimensionsriss` | Dimensionsriss | skill | Arkan `ara_dimensionsriss` | 16 s | 35 | eigenes | 3 s Sog (4 m), 30 % alle 0,5 s, Kollaps 250 % |
| `ar_arkane_singularitaet` | Arkane Singularität | ultimate | Arkan `ara_singularitaet` | Ult 100 | 0 | eigenes | 4 s Sog (6 m), 50 % alle 0,5 s, Detonation 800 % |

Hilfsdefinitionen des Kits: Projektile `ar_basic_zauberstab`, `ar_basic_magierstab`, `ar_feuerball`,
`ar_feuerball_seelenflamme`, `ar_eislanze`, `ar_arkangeschoss`; Zonen `ar_flammenwirbel`, `ar_flammenwand`,
`ar_flammenwand_ring`, `ar_blizzard`,
`ar_dimensionsriss`, `ar_arkane_singularitaet`.

Das Kit deckt alle drei Spezialisierungen ab (je zwei Fähigkeiten und eine ultimative). **Es wird keine neue Fähigkeit
angefordert.** Die Spezialisierungs-Fähigkeiten haben kein `unlockLevel`; ihre Talentknoten verlangen Klassenstufe 4,
8 und 12 (`docs/GAME_DESIGN.md` §2).

---

## 3. Talentbäume

| Baum | id | Knoten | Ränge | reine Wertknoten |
|---|---|---|---|---|
| Klassenbaum „Pfad der Weberin" | `arkanistin_class` | 28 | 52 | 4 |
| Feuer | `ar_feuer` | 20 | 33 | 2 |
| Frost | `ar_frost` | 20 | 33 | 2 |
| Arkan | `ar_arkan` | 20 | 31 | 2 |
| Passive „Disziplinen" | `arkanistin_passives` | 12 | 36 | 5 |
| Modifikationen „Zauberformung" (bestehend) | `arkanistin_mods` | 13 | 29 | 0 |
| **Summe** | | **113** | **214** | **15 (13,3 %)** |

Ein Level-60-Charakter hat etwa 70 Punkte – rund ein Drittel aller Ränge. Punkteschwellen je Reihe: Klassenbaum
0/2/5/8/12/16/20/25/30, Spezialisierungen 0/2/4/7/10/13/16/20, Passive 0/3/8/14.

Datenkonventionen: `perRank` enthält ausschließlich `stats` und `abilityMods` (Werte × Rang); Trigger, Flags und
freigeschaltete Fähigkeiten stehen in `atRank1` (einzelne feste Zusätze in `atMax`) und skalieren nicht. `descValues`
sind Anzeigezahlen (Prozent als ganze Zahl), ein Eintrag je Rang. Knoten-Präfixe: `arc_` Klassenbaum, `arf_` Feuer,
`arfr_` Frost, `ara_` Arkan, `arp_` Passive (`arm_` ist der bestehende Modifikationsbaum).

### 3.1 Klassenbaum `arkanistin_class`

Drei Bahnen: links Elemente und Grundangriffe, Mitte Mana / Aufladung / Arkaner Strahl, rechts Flimmerschritt und
Überleben.

- Reihe 0: `arc_studium` (Zauberschaden, Mana).
- Reihe 1: `arc_kettenfunke` (jeder 4. Grundangriff: springender Funke), `arc_manafluss` (Regeneration, Mana je
  Grundangriffstreffer), `arc_flimmerfokus` (Flimmerschritt: Abklingzeit, Reichweite).
- Reihe 2: `arc_brandbeschleuniger` (Feuerball: Wirkzeit, Kosten), `arc_frostpanzer` (Frostnova gibt Bollwerk),
  `arc_linsenschliff` (Strahl: Reichweite, Breite, Schwenktempo) und die **Form des Flimmerschritts** (Gruppe
  `arc_schritt`): `arc_schritt_glut` (Explosion am Startpunkt) ⟷ `arc_schritt_frost` (Eisfeld am Startpunkt) ⟷
  `arc_schritt_phase` (Barriere nach dem Sprung, längere Abklingzeit).
- Reihe 3: `arc_elementarwechsel` (ein Element stärkt die beiden anderen), der **Mana-Pfad** (Gruppe `arc_pfad`):
  `arc_pfad_manaflut` ⟷ `arc_pfad_manabrand`, dazu `arc_schutzrunen`.
- Reihe 4: `arc_kritische_masse` (Krit gibt Mana), `arc_zauberfluss` (jede 4. Fähigkeit: Abklingzeiten, Mana),
  `arc_manaschild` (Mana gegen Schild).
- Reihe 5: `arc_waffenkunde` (je Waffe eine andere Verstärkung), `arc_resonanzkaskade` (Synergie → Mana und
  Abklingzeiten), `arc_seelenleiter` (Seelenakt → volles Mana, Hast für beide), `arc_zeitkruemmung`.
- Reihe 6: `arc_thermoschock` (Elementwechsel auf einem Ziel explodiert), `arc_entladung` (Arkane Entladung, Flag
  `ar_surge`), `arc_letzte_zuflucht` (Notfall-Barrieren und Flimmerschritt).
- Reihe 7: `arc_elementarmeister`, `arc_grosses_finale` (Ultimate gibt Mana zurück), `arc_geteilte_weisheit` (Nähe
  zum Partner verkürzt Abklingzeiten beider).
- Reihe 8: Schlussstein `arc_zehrende_macht` – 18 % mehr Schaden, dafür 60 % weniger Manaregeneration (Mana kommt
  dann aus Kills, Krits und Grundangriffen).

### 3.2 Feuer `ar_feuer`

- Fähigkeiten: `arf_meteor`, `arf_flammenwand`, ultimativ `arf_inferno`.
- Entscheidungen: Meteor-Form `arf_meteor_komet` (ein gewaltiger, später Einschlag) ⟷ `arf_meteor_schauer` (zwei
  Aufladungen, kleiner und schwächer); Wand-Form `arf_wand_feuerring` (Ring um die Arkanistin, verlangsamt) ⟷
  `arf_wand_schneise` (längere, heißere, kürzer brennende Wand); Pfad `arf_pfad_flaechenbrand` (größere Flächen,
  Schaden über Zeit, Entzündungen legen Feuerfelder) ⟷ `arf_pfad_weissglut` (Krit-Chance, Krits lassen den Brand
  verpuffen).
- Mechaniken: `arf_sengende_hitze` (Feuertreffer entzünden), `arf_lauffeuer` (Brand springt beim Tod über),
  `arf_brandmal` (Brennende erleiden mehr Schaden aus allen Quellen).
- Partner: `arf_kettenreaktion` (Synergie → Feuerfeld + Ultimate-Ladung), `arf_kreuzfeuer` (Abstand oder Nähe zum
  Partner), `arf_letzte_glut` (Partner kampfunfähig → Feuernova um ihn, alle Fähigkeiten bereit).
- Ausbau: `arf_einschlagskrater`, `arf_hoellenregen`, Meisterschaft `arf_meisterin_des_feuers`.
- Schlussstein `arf_weltenbrand`: Alle Zauber werden zu Feuer (+10 % Feuerschaden), dafür +15 % erlittener Schaden.

### 3.3 Frost `ar_frost`

- Fähigkeiten: `arfr_eislanze`, `arfr_blizzard`, ultimativ `arfr_nullpunkt`.
- Entscheidungen: Lanzen-Form `arfr_lanze_faecher` (drei schwächere Lanzen) ⟷ `arfr_lanze_gletscher` (eine teure
  Lanze, die einfriert); Pfad `arfr_pfad_winter` (längere Statuseffekte, Eingefrorene werden verwundbar) ⟷
  `arfr_pfad_splitterfrost` (Krit-Chance, Splitter bei Krits).
- Mechaniken: `arfr_raureif` (Grundangriffe unterkühlen), `arfr_zersplittern` (Treffer auf Eingefrorene sprengen
  Splitter), `arfr_eisige_adern` (Einfrieren → Mana und Eislanze bereit), `arfr_eisblock` (Notfall: unverwundbar,
  Heilung, Unterkühlung im Umkreis).
- Partner: `arfr_kaelteschock` (Synergie → Unterkühlung im Umkreis, Mana), `arfr_frostwacht` (Nähe → beide erleiden
  weniger Schaden), `arfr_eisgrab` (Partner kampfunfähig → Gegner um ihn frieren ein, schnellere Wiederbelebung).
- Ausbau: `arfr_geschliffenes_eis`, `arfr_whiteout`, `arfr_ewiges_eis`, Meisterschaft `arfr_meisterin_des_frosts`.
- Schlussstein `arfr_auge_des_sturms`: Blizzard folgt der Arkanistin, dafür −12 % Bewegungstempo und nur noch eine
  Aufladung des Flimmerschritts.

### 3.4 Arkan `ar_arkan`

- Fähigkeiten: `ara_magische_barriere`, `ara_dimensionsriss`, ultimativ `ara_singularitaet`.
- Entscheidungen: Barrieren-Form `ara_barriere_prisma` (zwei Treffer abwehren, halber Schild) ⟷ `ara_barriere_tempo`
  (Hast für beide, längere Abklingzeit); Pfad `ara_pfad_raumkruemmer` (längerer Riss, Kollaps betäubt) ⟷
  `ara_pfad_kollaps` (früher, stärker, öfter).
- Mechaniken: `ara_arkane_geschosse` (jede 3. Fähigkeit: Geschosssalve), `ara_destabilisieren` (Arkantreffer senken
  Resistenzen), `ara_zeitschleife` (abgewehrte Treffer verkürzen Abklingzeiten), `ara_sternenregen` (Ultimate →
  Geschosskranz).
- Partner: `ara_schutzgeist` (Nähe → Schild für den Partner), `ara_resonanzsalve` (Synergie → Geschosse und
  Seelenenergie), `ara_seelenanker` (Partner kampfunfähig → Gegner werden weggeschleudert; nach der Wiederbelebung
  Barrieren für beide).
- Ausbau: `ara_barrierenkunst`, `ara_ereignishorizont`, `ara_massenanziehung`, Meisterschaft
  `ara_meisterin_des_arkanen`.
- Schlussstein `ara_astralleib`: Jede Fähigkeit gibt einen Schild (6 % LP, 5 s), dafür −25 % maximale LP.

### 3.5 Passive `arkanistin_passives`

Drei Ketten zu je vier Knoten, in jeder eine echte Mechanik:

- Geist: `arp_weiter_geist` → `arp_meditation` (Barriere zu Raumbeginn) → `arp_ueberlauf` (volles Mana lädt die
  Ultimate) → `arp_erleuchtung` (Kosten, Ultimate-Ladung).
- Körper: `arp_zaeher_wille` → `arp_runenhaut` → `arp_verschwimmen` (Ausweichen nach dem Flimmerschritt) →
  `arp_lebensfunke` (Tränke geben Mana).
- Kunst: `arp_zauberkunst` → `arp_brennpunkt` → `arp_nachhall` (Kills verkürzen Abklingzeiten) →
  `arp_grosswildjagd` (Elite-Kills geben Mana und Ultimate-Ladung).

---

## 4. Drei Beispiel-Builds (je 70 Punkte)

### 4.1 „Weltenbrand" – Feuer, Flächenschaden aus der Distanz (Magierstab)

- `arkanistin_class` (18): `arc_studium` 3, `arc_kettenfunke` 1, `arc_manafluss` 3, `arc_flimmerfokus` 1,
  `arc_brandbeschleuniger` 3, `arc_schritt_glut` 1, `arc_pfad_manabrand` 1, `arc_schutzrunen` 3, `arc_zauberfluss` 1,
  `arc_manaschild` 1
- `ar_feuer` (30): `arf_pyromanie` 3, `arf_meteor` 1, `arf_sengende_hitze` 3, `arf_einschlagskrater` 3,
  `arf_flammenwand` 1, `arf_lauffeuer` 2, `arf_meteor_komet` 1, `arf_wand_feuerring` 1, `arf_brandmal` 1,
  `arf_kettenreaktion` 1, `arf_pfad_weissglut` 1, `arf_kreuzfeuer` 1, `arf_inferno` 1, `arf_letzte_glut` 1,
  `arf_hoellenregen` 3, `arf_weltenbrand` 1, `arf_meisterin_des_feuers` 5
- `arkanistin_mods` (12): `arm_fb_meteor` 1, `arm_fb_explosion` 3, `arm_fb_brand` 3, `arm_fb_feuerfeld` 1,
  `arm_feuer_meisterschaft` 4
- `arkanistin_passives` (10): `arp_weiter_geist` 5, `arp_meditation` 3, `arp_zauberkunst` 2

Spielweise: Alles ist Einschlag. Der Feuerball ist selbst ein kleiner Meteor, der Komet ein großer, Inferno der
größte – gezielt wird auf Bodenpunkte, nicht auf Gegner. Weltenbrand macht auch Frostnova, Strahl und Grundangriffe
zu Feuer: Jeder direkte Treffer kann entzünden (Sengende Hitze), jeder Brand setzt das Brandmal, jeder Krit lässt den
Brand verpuffen (Weißglut), und was brennend stirbt, steckt den Rest an (Lauffeuer). Der Feuerring ist die einzige
Verteidigung neben dem Glutsprung – bei +15 % erlittenem Schaden ist Abstand Pflicht. Manabrand passt, weil das Mana
bei diesen Kosten ohnehin meist unten ist.

### 4.2 „Gletscherherz" – Frost, Kontrolle und Schutz im Duo (Zauberstab)

- `arkanistin_class` (22): `arc_studium` 3, `arc_kettenfunke` 3, `arc_manafluss` 2, `arc_flimmerfokus` 1,
  `arc_frostpanzer` 2, `arc_schritt_frost` 1, `arc_elementarwechsel` 1, `arc_pfad_manaflut` 1, `arc_schutzrunen` 3,
  `arc_kritische_masse` 3, `arc_manaschild` 1, `arc_resonanzkaskade` 1
- `ar_frost` (30): `arfr_kaeltekern` 3, `arfr_eislanze` 1, `arfr_raureif` 3, `arfr_geschliffenes_eis` 3,
  `arfr_blizzard` 1, `arfr_lanze_gletscher` 1, `arfr_whiteout` 3, `arfr_zersplittern` 1, `arfr_kaelteschock` 1,
  `arfr_pfad_winter` 1, `arfr_frostwacht` 1, `arfr_eisige_adern` 1, `arfr_nullpunkt` 1, `arfr_eisgrab` 1,
  `arfr_ewiges_eis` 2, `arfr_eisblock` 1, `arfr_auge_des_sturms` 1, `arfr_meisterin_des_frosts` 4
- `arkanistin_mods` (6): `arm_nova_tiefkuehl` 2, `arm_basic_ueberladung` 3, `arm_fb_seelenflamme` 1
- `arkanistin_passives` (12): `arp_zaeher_wille` 5, `arp_runenhaut` 3, `arp_verschwimmen` 1, `arp_weiter_geist` 3

Spielweise: Die Arkanistin steht mitten im eigenen Blizzard (Auge des Sturms) neben ihrem Partner (Frostwacht) und
friert alles ein, was hineinläuft: Sturm und Frostnova stapeln Unterkühlung, der Gletscherspeer friert sofort ein,
Eisige Adern setzt ihn danach zurück. Eingefrorene Gegner sind dank Ewigem Winter verwundbar und zerspringen bei
jedem ihrer Treffer (Zersplittern) – oder beim Nahkampftreffer des Partners (Synergie Eisbrecher, die über
Kälteschock und Resonanzkaskade Mana und Abklingzeiten zurückgibt). Statt Abstand: Frostpanzer, Manaschild, Eisblock
und der Frostsprung, dessen Eisfeld mit eigenen Feuerfeldern nichts zu tun haben will – der Build wirkt bewusst kaum
Feuer. Schaden ist mittelmäßig, Kontrolle maximal.

### 4.3 „Weltenweberin" – Arkan, Raumkontrolle und Tempo (Runenbuch)

- `arkanistin_class` (24): `arc_studium` 3, `arc_manafluss` 3, `arc_flimmerfokus` 3, `arc_linsenschliff` 3,
  `arc_schritt_phase` 1, `arc_pfad_manabrand` 1, `arc_schutzrunen` 2, `arc_zauberfluss` 1, `arc_manaschild` 1,
  `arc_seelenleiter` 1, `arc_zeitkruemmung` 3, `arc_entladung` 1, `arc_letzte_zuflucht` 1
- `ar_arkan` (28): `ara_arkane_macht` 3, `ara_magische_barriere` 1, `ara_arkane_geschosse` 1, `ara_barrierenkunst` 3,
  `ara_dimensionsriss` 1, `ara_barriere_tempo` 1, `ara_ereignishorizont` 3, `ara_destabilisieren` 1,
  `ara_schutzgeist` 1, `ara_pfad_raumkruemmer` 1, `ara_resonanzsalve` 1, `ara_zeitschleife` 1, `ara_singularitaet` 1,
  `ara_seelenanker` 1, `ara_massenanziehung` 2, `ara_sternenregen` 1, `ara_astralleib` 1,
  `ara_meisterin_des_arkanen` 4
- `arkanistin_mods` (6): `arm_strahl_fokus` 3, `arm_basic_ueberladung` 3
- `arkanistin_passives` (12): `arp_weiter_geist` 5, `arp_meditation` 3, `arp_ueberlauf` 1, `arp_zauberkunst` 3

Spielweise: Möglichst viele Zauber in möglichst kurzer Zeit. Jeder Zauber gibt einen Schild (Astralleib), jeder dritte
eine Geschosssalve, jeder vierte Mana und Abklingzeit (Zauberfluss), jeder sechste ist gratis (Arkane Entladung).
Abgewehrte Treffer (Barriere, Phasensprung, Astralleib-Schilde) drehen über die Zeitschleife weiter an den
Abklingzeiten. Der Dimensionsriss hält Gegner 4 s fest und betäubt sie beim Kollaps – genau dort, wo der lange, breite
Strahl ihre Resistenzen senkt (Destabilisieren, auch für den Partner). Das Beschleunigungsfeld macht die Barriere zum
Angriffsknopf für das ganze Duo. Mit −25 % LP stirbt der Build sofort, sobald er aufhört zu wirken.

**Warum sie sich unterscheiden:** Build 1 zielt auf den Boden, spielt auf maximalen Abstand und denkt in Einschlägen
und Brandketten; Build 2 steht im Nahbereich neben dem Partner, verursacht wenig Schaden und entscheidet über
Einfrieren, wer überhaupt angreifen darf; Build 3 hat kaum Einzelschaden, aber die höchste Zauberfrequenz und macht aus
Abwehr Tempo. Dieselben drei Startzauber spielen sich in jedem Build anders: Feuerball als Meteor / als zielsuchende
Seelenflamme / fast ungenutzt, Frostnova als Feuerstoß / als Panzer und Einfrier-Werkzeug / als Notlösung, Arkaner
Strahl als Feuerstrahl / als Lückenfüller / als Hauptwerkzeug.

---

## 5. Engine-Anforderungen

**Umsetzungsstand: vollständig.** Alle fünf Verhaltensweisen (a1, a2, b1, b2, c1) und beide Definitionen (e) stehen in
`src/sim/scripts/arkanistin.ts` bzw. `src/data/content/classes/arkanistin.ts`; die Flags sind über
`registerAbilityFlags` / `registerKnownFlags` angemeldet. Kern-Ergänzung (additiv): `src/sim/combat/hooks.ts` mit
`registerCastTermsHook` (Kosten / Abklingzeit / Kanalkosten eines Wirkens) und `registerPreDeathHook` (Status eines
Sterbenden sind noch lesbar).

Zähler: **A** 16 Annahmen über bestehendes Verhalten (kein neuer Code, aber verbindlich für die Daten) · **(a)** 2
neue AbilityMod-Flags + 2 generische · **(b)** 2 ModBundle-Flags · **(c)** 1 EffectOp-Skript · **(d)** 9 Params, die
Talente auf Fähigkeiten einführen · **(e)** 1 gewünschte Projektil-Definition, 0 neue Fähigkeiten · **(f)** 12 offene
Balance-Fragen.

Alle neuen Flags und das Skript sind in `arkanistin_trees/index.ts` maschinenlesbar aufgeführt
(`ARKANISTIN_NEW_ABILITY_FLAGS`, `ARKANISTIN_BUNDLE_FLAGS`, `ARKANISTIN_EFFECT_SCRIPTS`, `ARKANISTIN_BUFF_IDS`,
`ARKANISTIN_EXTERNAL_DEFS`).

### 5.0 Annahmen über bestehendes Verhalten (A)

Geprüft gegen den Code-Stand von `src/sim` während der Arbeit (die Engine wurde parallel geändert). Wo die Engine
anders entscheidet, müssen die genannten Knoten angepasst werden.

1. **A1 – Rangskalierung.** `perRank` (nur `stats`, `abilityMods`) × Rang; `atRank1` einmal ab Rang 1; `atMax` einmal
   auf dem Höchstrang. Kein Baum legt Trigger oder Flags in `perRank`.
2. **A2 – Fehlende Params starten bei 0** (`build/ability.ts`). Ein Param, den die `AbilityDef` nicht nennt, das
   Skript aber mit einem Standardwert liest, wird durch einen Talent-Mod **ersetzt**, nicht ergänzt. Deshalb setzt
   Splitterfächer `count` auf 3 (nicht +2) und Prismenschild `ally_barrier_stacks` auf 2 (nicht +1). Liste: 5.4.
3. **A3 – Status-Params.** `st_<status>` (+ `_dur`, `_stacks`) wirken bei direkten Treffern, Projektilen,
   verzögerten Einschlägen und bei Zonen, deren Skript `z.statuses` setzt (Blizzard, Flammenwand) – **nicht** bei den
   Riss-Zonen. `self_<status>` / `ally_<status>` wirken nur bei Skripten, die `applySelfStatuses` aufrufen (`nova`,
   `blink`, `zone`, `ally_heal`). Genutzt: `self_fortify` auf Frostnova, `self_barrier` auf Flimmerschritt,
   `ally_haste` / `ally_barrier_stacks` auf Magische Barriere, `st_slow` auf Flammenwand, `st_freeze` auf Eislanze.
4. **A4 – Ressourcen-Bedingungen sind Anteile** des aktuellen Maximums: `resourceAbove: x` gilt bei
   `Mana / Max ≥ x`, `resourceBelow: x` bei `Mana / Max < x` (so im Arbeitsstand von `combat/triggers.ts`). Genutzt:
   Manaflut 0,7 · Manabrand 0,35 · Manaschild 0,15 · Überlauf 0,9. Sollte die Engine bei absoluten Werten bleiben,
   sind die vier Schwellen mit 100 zu multiplizieren.
5. **A5 – `onSkillHit`** feuert je getroffenem Gegner für direkte Treffer von Fähigkeiten in Skill- und
   Ultimate-Slots (auch jeder Tick des Arkanen Strahls, der Einschlag von Meteor/Inferno, der **Kollaps** des
   Dimensionsrisses mit `abilityId` = id der Fähigkeit) – nicht für Zonen-Ticks, DoTs und Trigger-Schaden.
   `cond.dtype` ist die (ggf. umgewandelte) Schadensart des Treffers, `cond.targetStatus` wird **vor** den Status
   dieses Treffers geprüft.
6. **A6 – `onStatusApplied`** feuert für jeden Debuff, den die Spielerin auf einen Gegner aufträgt – auch durch
   Zonen-Ticks, Trigger und Status-Interaktionen (Einfrieren durch den fünften Stapel Unterkühlung zählt für die, die
   den Stapel aufgetragen hat). Ziel = der Gegner. Genutzt von Brandmal, Flächenbrand, Ewiger Winter, Eisige Adern.
7. **A7 – `onKill` kennt die Status des Getöteten nicht** (sie werden vor dem Ereignis gelöscht). Kein Baum nutzt
   `targetStatus` bei `onKill`; „stirbt brennend" ist deshalb das Flag `ar_burn_spread` (b1).
8. **A8 – `onDash`** feuert am Startpunkt, bevor der Teleport ausgeführt wird: `aoeSelf` und `zone at: 'self'`
   liegen am Startpunkt (Glutsprung, Frostsprung); der Buff von Verschwimmen gilt ab dem Start.
9. **A9 – `onSynergy`** feuert für jede beteiligte Spielerin, auch bei solo gezündeten Elementarreaktionen.
   `aoeTarget` und `zone at: 'target'` liegen am Ort der Synergie (Kettenreaktion, Kälteschock).
10. **A10 – `onBlock`** = ein Barriere-Stapel oder Schilde fangen einen direkten Treffer vollständig ab
    (Zeitschleife). `onDamaged` = direkter Treffer, der LP gekostet hat (Manaschild). Die beiden schließen sich aus.
11. **A11 – `onLowHp`** feuert beim Unterschreiten von `cond.hpBelow`, nicht beim tödlichen Treffer (Letzte Zuflucht,
    Eisblock). **`onInterval`** läuft nur im Kampf und nicht, während die Spielerin kampfunfähig ist; die
    Intervall-Buffs halten 1,5 s bei 1 s Takt. **`onAllyDowned`** feuert nur unter den Koop-Regeln
    (`rules.downed: 'coop'`) – in der Trainingshalle (`'auto'`) bleiben Letzte Glut, Eisgrab und Seelenanker stumm.
12. **A12 – EffectOps.** `cooldown` versteht `ability: 'slot:dash'` und Fähigkeits-ids, ohne `ability` alle
    Skill-Slots; `pct: 1` setzt zurück (bei Aufladungen: **eine** Aufladung kommt sofort zurück). `resource` erlaubt
    negative Werte (`pct: -0.15` beim Manaschild) und klemmt bei 0. `shield.pctMaxHp` bezieht sich auf die maximalen
    LP des **Empfängers**, × `shieldPower` der Wirkerin. `buff` mit `target: 'target'` auf einem Gegner ist ein
    Debuff mit eigenen Stapeln (`ara_destabilisiert`, `arf_brandmal`). `status` mit `target: 'self'` gibt der
    Wirkerin Buff-Status (`barrier`, `invulnerable`, `might`); Debuffs auf sich selbst nutzt kein Baum (sie würden
    von `invulnerable` geblockt und mit `statusDuration` der Wirkerin verlängert).
13. **A13 – Trigger-Schaden und Trigger-Geschosse sind Procs**: keine `onHit`-artigen Trigger, kein Mana je
    Treffer, keine Aufladung der Arkanen Aufladung. Sie zählen für Kills und – wenn sie `tags` tragen – als
    Fähigkeitshälfte für Zonen-Synergien (Thermoschock, Glutsprung, Letzte Glut, Zersplittern tragen `fire` bzw.
    `frost`).
14. **A14 – Stat-Arten.** `more` auf Standard-Stats multipliziert die Summe aus Basis und allen `add`-Werten:
    Zehrende Macht (`resourceRegen` more −0,6) kürzt also auch die Regeneration aus Manafluss, Meditation und
    Manabrand. `maxHp` more −0,25 (Astralleib), `moveSpeed` more −0,12 (Auge des Sturms), `power` more +0,18 und
    `damageTaken` more ±x sind echte Multiplikatoren.
15. **A15 – Freischaltung.** Erledigt: Die neun Spezialisierungs-Fähigkeiten tragen kein `unlockLevel` mehr, nur ihre
    Talentknoten gewähren sie (`requiredLevel` 4 / 8 / 12).
16. **A16 – Flimmerschritt-Aufladungen.** `charges` add −1 auf `ar_dash` (Auge des Sturms) ergibt 1 Aufladung
    (Untergrenze 1 in `resolveAbility`).

Alle Annahmen A1–A14 und A16 sind durch die Verhaltenstests bestätigt (`tests/unit/sim/classes/arkanistin/**`);
A4 entspricht der verbindlichen Regel T3.

### 5.1 (a) AbilityMod-Flags

Format: Fähigkeit · Flag – gesetzt von – Verhalten.

**Neu (2)**

1. `ar_flammenwand` · `ring` – `arf_wand_feuerring`. Statt der rechteckigen Wand quer zur Zielrichtung entsteht eine
   **Ring-Zone um die Arkanistin**: Mittelpunkt = ihre Position im Effektmoment (der Zielpunkt wird ignoriert),
   ortsfest (folgt ihr nicht). Außenradius = Param `radius` (4 m, × `areaSize`), Innenradius = Außenradius − 1,4 m.
   Alles andere wie die Wand: Dauer `duration`, alle 0,5 s `tickCoeff` Feuerschaden an Gegnern im Ringband,
   Status aus `st_burn` und `st_slow` je Tick, Zonen-Tags `fire` + `fire_field` (Synergien unverändert). Braucht eine
   `ZoneDef` mit `shape: 'ring'` – Vorschlag `ar_flammenwand_ring` (Werte wie `ar_flammenwand`, `width` = Innenradius
   wird nach dem Spawn gesetzt, `visual: 'wall_fire_ring'`). Gegner im Inneren des Rings nehmen keinen Schaden; wer
   hinein oder hinaus will, muss durch das Band. **Umgesetzt** (Zone `ar_flammenwand_ring`); Wand und Ring lösen beim
   Entstehen zusätzlich Zonen-Synergien aus (Feuersturm in der Windzone des Partners).
2. `ar_blizzard` · `follow` – `arfr_auge_des_sturms`. Der Blizzard entsteht an der Position der Arkanistin statt am
   Zielpunkt (Zielen wird ignoriert, die Fähigkeit ist ohne Ziel in Reichweite wirkbar) und ist an sie geheftet
   (`z.attachId` = ihre Entität): Er bewegt sich mit ihr, auch durch den Flimmerschritt. Radius, Dauer, Ticks und
   Status unverändert (`radius`, `duration`, `tickCoeff`, `st_chill`). Wird sie kampfunfähig, bleibt der Sturm an
   Ort und Stelle stehen und läuft aus. **Umgesetzt** mit eigenem Skript `ar_blizzard`; das Lösen vom kampfunfähigen
   Körper geschieht beim nächsten Zonen-Tick (höchstens 0,5 s später).

**Generisch, bereits von der Engine unterstützt (2)** – kein neuer Code, aber Folgen prüfen:

3. `tag:spell` · `dtype:fire` – `arf_weltenbrand`. Jede Fähigkeit mit dem Tag `spell` (alle Grundangriffe, alle
   Skills und Ultimates, formal auch Flimmerschritt und Barriere) verursacht Feuerschaden. Zonen übernehmen die
   Schadensart der Fähigkeit (Blizzard, Risse).
4. `tag:spell` · `tag:fire` – `arf_weltenbrand`. Dieselben Fähigkeiten tragen zusätzlich das Tag `fire`
   (Trigger-Bedingung `abilityTag: 'fire'`, Zonen-Synergien wie Feuersturm oder Verpuffung auch durch Strahl und
   Frostnova). Erwartete Grenzen: AbilityMod-Selektoren `tag:fire` (Flammenbeherrschung im Modifikationsbaum,
   Weißglut) arbeiten auf den **statischen** Tags der `AbilityDef` und erfassen umgewandelte Zauber **nicht** – das ist
   gewollt. `st_chill` / `st_freeze` der Frostzauber bleiben erhalten; da Brand Unterkühlung auftaut, hebt sich das
   bei Builds mit Sengender Hitze weitgehend selbst auf. VFX- und Audio-ids bleiben die der Frost-/Arkan-Fähigkeit
   (rein optisch; siehe Abschnitt 6).

### 5.2 (b) ModBundle-Flags (2)

1. `ar_burn_spread` (`arf_lauffeuer`) – Stirbt ein Gegner, auf dem zum Zeitpunkt des Todes ein `burn` liegt, den
   diese Spielerin aufgetragen hat (Verursacher des Status), erhalten alle Gegner im Umkreis von 3,5 m um ihn so viele
   Stapel `burn` wie der Tote hatte (höchstens das Status-Maximum 5), mit voller Standarddauer und dieser Spielerin
   als Verursacherin. Auslöser ist jeder Tod (egal durch wen oder was); die Stapel müssen **vor** dem Löschen der
   Status gelesen werden. Die Übertragung zählt als normale Status-Anwendung (`onStatusApplied` feuert, Brandmal und
   Flächenbrand greifen), löst aber selbst keine Status-Interaktionen als „Treffer" aus. Ketten sind erlaubt (ein
   so entzündeter Gegner kann beim Tod wieder überspringen). VFX `burst_fire_small` am Toten. **Umgesetzt**; der
   Brand springt 0,1 s nach dem Tod (erst dann ist der Kill vollständig verbucht), sichtbar durch `chain_fire`.
   Haben beide Spieler zum Brand beigetragen, zählt er für jede Beteiligte mit dem Flag.
2. `ar_surge` (`arc_entladung`) – Im Effektmoment einer Fähigkeit in einem Skill-Slot (nicht Grundangriff, Dash,
   Ultimate): Hat der Buff `ar_arkane_aufladung` (Klassenpassiv) **vor** diesem Wirken 5 Stapel, dann (1) kostet
   diese Fähigkeit kein Mana – auch `costPerSec` des Arkanen Strahls entfällt für diesen Kanal –, (2) startet ihre
   Abklingzeit mit 50 % des Werts, den sie sonst hätte, und (3) wird der Buff vollständig entfernt, bevor der
   `onCast`-Trigger des Passivs läuft (danach steht also wieder 1 Stapel). Fähigkeiten mit Kosten 0 lösen die
   Entladung nicht aus und verbrauchen keine Stapel. VFX `burst_arcane` an der Arkanistin beim Auslösen.
   **Umgesetzt** (`registerCastTermsHook`); die Fähigkeit ist auch ohne Mana wirkbar und im HUD als nutzbar markiert.
   Lädt bereits eine andere Aufladung nach, wird diese um 50 % der Abklingzeit verkürzt. *Offen (UI):* ein eigener
   „bereit"-Zustand des Buff-Symbols bei 5 Stapeln – die Stapelzahl steht im `PlayerHud`.

### 5.3 (c) EffectOp-Skripte (1)

1. `ar_burn_detonate` (`arf_pfad_weissglut`, Trigger `onCrit` mit `dtype: 'fire'`, `targetStatus: 'burn'`,
   0,5 s Sperre) – Args `coeffPerStack` (0,3), `radius` (2,5). **Umgesetzt.** Liest die Stapel `burn` auf dem Ereignisziel (egal,
   wer sie aufgetragen hat), entfernt den Status vollständig und fügt allen Gegnern im Umkreis `radius` um das Ziel
   (das Ziel eingeschlossen) `coeffPerStack × Stapel × Angriffskraft` Feuerschaden zu. Der Schaden ist ein Proc
   (keine `onHit`-Trigger), Flächenschaden (`dmgAoe` gilt), kann **nicht** kritisch treffen und trägt die Tags
   `fire`, `aoe`, `spell`. Ohne Ziel oder ohne Stapel passiert nichts. VFX `explosion_fire_small` am Ziel.
   Hinweis: Entfernt wird über die normale Status-Entfernung; das Flag `ar_burn_spread` greift dabei nicht (kein Tod).

### 5.4 (d) Params, die Talente auf Fähigkeiten einführen (9)

Diese Params stehen nicht in der jeweiligen `AbilityDef`, werden aber vom genannten Baustein schon heute gelesen –
**kein neuer Code**, nur die Bestätigung, dass der Baustein so bleibt (A2, A3).

| Fähigkeit · Param | Knoten | Wert | Gelesen von |
|---|---|---|---|
| `ar_frostnova` · `self_fortify` | `arc_frostpanzer` | +2 s je Rang | `nova` → `applySelfStatuses` |
| `ar_frostnova` · `self_fortify_stacks` | `arc_frostpanzer` (Rang 2) | 2 | Status-Params |
| `ar_dash` · `self_barrier` | `arc_schritt_phase` | 2,5 s | `blink` → `applySelfStatuses` |
| `ar_flammenwand` · `st_slow` | `arf_wand_feuerring` | Chance 1 | Skript setzt `z.statuses` |
| `ar_eislanze` · `count` | `arfr_lanze_faecher` | 3 (ersetzt den Standard 1) | `projectile` → `fireFan` |
| `ar_eislanze` · `st_freeze` | `arfr_lanze_gletscher` | Chance 1 | Projektil-Status |
| `ar_eislanze` · `st_freeze_dur` | `arfr_lanze_gletscher` | 1,5 s | Projektil-Status |
| `ar_magische_barriere` · `ally_barrier_stacks` | `ara_barriere_prisma` | 2 (ersetzt den Standard 1) | `ally_heal` → `applySelfStatuses` |
| `ar_magische_barriere` · `ally_haste` | `ara_barriere_tempo` | 5 s | `ally_heal` → `applySelfStatuses` |

Alle übrigen Mods treffen Params, die in den `AbilityDef`s stehen, oder die Kernfelder `cooldown`, `cost`, `windup`,
`range`, `charges`. Auf Gruppen wirken nur drei Mods: `tag:fire` / `tag:frost` · `critBonus` (Weißglut, Splitterfrost)
und `slot:skill` · `cost` (Erleuchtung).

### 5.5 (e) Definitionen und Buffs

- **Projektil-Definition** `ar_arkangeschoss` (umgesetzt): `speed` 17, `radius` 0,22, `lifetime` 1,2, `pierce` 0,
  `homing` 5, `visual: 'bolt_arcane_small'`, Tags `arcane`, `spell`, `projectile`. Alle drei Geschoss-Trigger
  (`ara_arkane_geschosse`, `ara_resonanzsalve`, `ara_sternenregen`) nutzen sie (`MISSILE_PROJ`).
- **Zonen-Definition** `ar_flammenwand_ring` für das Flag `ring` (umgesetzt, siehe 5.1).
- **Fremde Definitionen**, die die Trigger referenzieren und die geladen sein müssen: Zonen `fire_field`,
  `ice_field` (`content/core/shared.ts`).
- **Buff-ids** (EffectOp `buff`, für HUD-Symbole; jede id hat genau eine Quelle):
  `arc_wechsel_feuer`, `arc_wechsel_frost`, `arc_wechsel_arkan`, `arc_manaflut`, `arc_manabrand`,
  `arc_geteilte_weisheit`, `arf_brandmal` (auf Gegnern), `arf_kreuzfeuer`, `arf_flammenpakt` (auf dem Partner),
  `arfr_frostwacht`, `arfr_eisgrab`, `ara_destabilisiert` (auf Gegnern, bis 5 Stapel), `arp_verschwimmen`.
- **Neue Fähigkeiten:** keine.

### 5.6 (f) Offene Balance-Fragen

1. **Mana-Schwellen** (A4): Manaflut ≥ 70 % ist mit `arc_studium`, `arp_weiter_geist` und +20 aus dem Knoten selbst
   (bis 157 Mana) leicht zu halten; eventuell 80 %. Manabrand < 35 % zusammen mit Zehrender Macht (−60 %
   Regeneration, die auch die +3/s des Manabrands kürzt) nachmessen. `arc_manafluss` gibt +1 Mana je **getroffenem
   Gegner** (Trigger feuern je Treffer), während die Engine-eigene Gutschrift je Angriff nur einmal zählt – die
   durchschlagende Lanze des Magierstabs profitiert überproportional.
2. **Arkaner Strahl als Auslöser**: Er trifft 5-mal je Sekunde und Gegner. `ara_destabilisieren` (5 Stapel in 1 s),
   `arc_thermoschock`, `arfr_zersplittern` und `arf_sengende_hitze` (25 % je Tick unter Weltenbrand) feuern darüber
   sehr zuverlässig. Sperren (1 s) sind gesetzt, die Brand-Chance nicht.
3. **Weltenbrand**: +10 % Feuerschaden auf **alles** plus alle Feuer-Synergien über Strahl und Frostnova gegen +15 %
   erlittenen Schaden. Mit `arc_elementarwechsel` lösen umgewandelte Zauber zwei Wechsel-Buffs zugleich aus (Tags
   `fire` + Ursprungselement) – faktisch dauerhaft +10 % Feuerschaden. Gewollt als Belohnung, aber zu beobachten.
4. **Weißglut** (`ar_burn_detonate`): 30 % je Stapel, bis 150 % Flächenschaden alle 0,5 s, löscht aber den Brand
   (und damit Brandmal-Auffrischung und Lauffeuer). Gegen Flächenbrand (dauerhafte Felder) abwägen.
5. **Lauffeuer** (`ar_burn_spread`): Kettenübertragung mit vollen Stapeln kann Schwarmräume allein leeren. Falls zu
   stark: Stapel beim Überspringen halbieren.
6. **Gletscherspeer**: 1,5 s Einfrieren auf bis zu 3 Gegner alle 7 s, mit Eisigen Adern nach jedem Einfrieren sofort
   wieder bereit (2 s Sperre, 25 Mana). Die 5 s Einfrier-Immunität je Gegner ist die eigentliche Bremse.
7. **Auge des Sturms**: Ein 6,2 m großer, 12 s langer, mitlaufender Blizzard (mit Whiteout) bei 16 s Abklingzeit ist
   fast dauerhaft aktiv. Der Preis (−12 % Tempo, eine Flimmerschritt-Aufladung) trifft die Flucht, nicht den Schaden.
8. **Astralleib**: 6 % LP-Schild je Zauber bei −25 % LP. Schilde addieren sich in den Schild-Slots der Engine; mit
   `ara_arkane_macht` (+12 % Schildstärke) und hoher Zauberfrequenz eventuell dauerhaft > 20 % LP Schild. Obergrenze
   erwägen (z. B. 25 % der maximalen LP).
9. **Arkane Entladung** (`ar_surge`): Tauscht 15 % Zauberschaden gegen einen Gratis-Zauber mit halber Abklingzeit.
   Lohnt sich vor allem für Meteor / Blizzard / Dimensionsriss. Prüfen, ob der Verlust der Stapel als Preis reicht.
10. **Zeitschleife + Prismenschild + Phasensprung**: Jede abgewehrte Attacke gibt 2 s Abklingzeit und 6 Mana zurück
    (1 s Sperre). Mit zwei Barrieren-Stapeln für beide Spieler kann die Barriere sich teilweise selbst nachladen.
11. **Arkangeschosse** sind jetzt zielsuchend; Salven (3 × 50 %, 5 × 60 %, 10 × 80 %) treffen in der Regel vollzählig.
    In Abschnitt 9 bereits enthalten.
12. **Koop-Notfallknoten** (Letzte Glut, Eisgrab, Seelenanker) haben keine Sperre – sie hängen an
    `onAllyDowned`, das pro Partner-Sturz einmal feuert. Eisgrab friert auch Bosse ein (durch `ccResist` verkürzt).

---

## 6. VFX-ids der Trigger

Diese ids stehen in Trigger-Effekten (`damage.vfx`, `heal.vfx`, `vfx`) bzw. werden von den Anforderungen in 5 verlangt.
Grammatik aus `src/render/api.ts`; unbekannte ids fallen auf den Archetyp zurück.

- In den Daten: `chain_arcane`, `explosion_fire`, `explosion_frost`, `nova_fire`, `nova_arcane`, `shatter_frost`,
  `shield_frost`.
- Von den Anforderungen: `burst_fire_small`, `burst_arcane`, `explosion_fire_small`; Zonen-Visual `wall_fire_ring`;
  Projektil-Visual `bolt_arcane_small`.
- Weltenbrand ändert nur Schadensart und Tags. Wer umgewandelte Zauber auch optisch als Feuer zeigen will, braucht
  eine Regel im Renderer (nicht Teil dieser Anforderungen).

## 7. Geprüft und nicht geprüft

**Dauerhaft im Selbsttest** (29 Tests in drei Dateien): Datenkonsistenz, die genutzte Engine-Semantik (welches
Ereignis welchen Kontext trägt, welches Skript welche Params liest), dieses Dokument – und der **echte
Build-Compiler** (`sim/build/compile`): Jeder Knoten wird einzeln kompiliert (keine Warnung, jeder AbilityMod verändert
die aufgelöste Fähigkeit, jeder Trigger / jedes Flag / jede Freischaltung kommt im Build an), und die drei
Beispiel-Builds lösen zu den Werten auf, die Abschnitt 4 beschreibt.

**Verhalten im laufenden Sim** (`tests/unit/sim/classes/arkanistin/`): `abilities.test.ts` (jede Fähigkeit, Zeiten nach
GAME_FEEL, Klassenpassiv), `talents.test.ts` (Klassenbaum, Passive, Modifikationen), `specs.test.ts` (Feuer, Frost,
Arkan mit allen Varianten und Flags), `coop.test.ts` (Synergien mit Partner, Partnerknoten), `builds.test.ts` (drei
Beispiel-Builds auf Stufe 20 und 60 mit Bot), `soak.test.ts` (60 s Zufallsspiel je Ausrüstung, jeder Knoten einzeln auf
Höchstrang, ganze Bäume, alles zugleich; keine Ausnahme, kein NaN, keine übrig gebliebenen Entitäten).

**Nicht geprüft:** Aussehen und Klang (Zonen-Visual `wall_fire_ring` und Projektil `bolt_arcane_small` laufen über den
Archetyp-Rückfall des Renderers), Spielgefühl auf dem Gerät, Kämpfe gegen echte Gebietsbosse, Duo-Balance.

## 8. Abweichungen und bekannte Lücken

Datenänderungen gegenüber dem Entwurf, damit die Beschreibung der Engine entspricht:

- `arf_pfad_flaechenbrand`: 1,5 s Sperre ergänzt. Feuerfelder entzünden selbst; ohne Sperre erzeugten Felder in einer
  Gegnergruppe immer neue Felder (unbegrenztes Wachstum).
- `arm_nova_tiefkuehl`: friert auf Höchstrang direkt ein (`st_freeze`). Fünf Stapel Unterkühlung **auf einmal** lösen
  das Einfrieren im Kern nicht aus, weil die Interaktion ein bereits unterkühltes Ziel verlangt.
- `arm_fb_explosion`: Feuerball trägt zusätzlich das Tag `explosive`. Der Hinweis der Synergie Schattenexplosion
  versprach „Arkanistin mit Sprengtalenten", bisher gab es kein solches Talent.
- `arc_entladung`: Text angepasst (die Stapel werden beim Wirken verbraucht, nicht danach).
- Balance-Zahlen: Abschnitt 9.

Offen:

- „Bereit"-Anzeige der Arkanen Entladung im HUD (5.2).
- Der bestehende Modifikationsbaum erfüllt einzelne strengere Regeln der neuen Bäume nicht (z. B. keine einheitlichen
  Punkteschwellen je Reihe) und ist davon im Daten-Selbsttest ausgenommen.

## 9. Messwerte

Gemessen am 21.12.2026 mit `AR_MEASURE=<datei> npx vitest run tests/unit/sim/classes/arkanistin/measure.test.ts`
(der Kampf-Bot und die Annahmen stehen in `kit.ts`). Die Trefferwirkung im Sim-Kern wurde gleichzeitig überarbeitet;
Werte bei Bedarf neu messen.

**Aufbau.** Waffe nach `docs/BALANCE.md` §3.2. „Ausrüstung" ist eine **angenommene** Durchschnittsausstattung, linear bis
Stufe 60: +30 % Schaden, +8 % Krit-Chance, +30 % Krit-Schaden, +60 % LP, +120 Rüstung, +20 % Resistenzen. Stufe 20 nutzt
die ersten 20 Punkte des Builds (Spezialisierung zuerst; „Gletscherherz" hat dort noch keine ultimative Fähigkeit).
Puppenwerte: 60 s, im Stehen, ein Ziel, 100 % Trefferzeit – echte Kämpfe dauern länger.

**Startfähigkeiten ohne Talente und Ausrüstung** (Vorgabe aus `docs/BALANCE.md` §3.3 in Klammern), SPS:

| Stufe | Zauberstab | Runenbuch | Magierstab |
|---|---|---|---|
| 1 (54) | 58 | 58 | 56 |
| 10 (151) | 161 | 162 | 155 |
| 20 (258) | 276 | 278 | 265 |
| 30 (365) | 390 | 393 | 375 |
| 60 (687) | 734 | 739 | 705 |

**Beispiel-Builds an der Puppe.** Ziele: Elite 12–20 s, Hauptboss 2,5–4 min.

| Build | Stufe | SPS ohne Talente/Ausrüstung | nur Talente | nur Ausrüstung | beides | Elite | Boss | LP | Husk-Treffer bis 0 LP |
|---|---|---|---|---|---|---|---|---|---|
| Weltenbrand | 20 | 418 | 531 | 466 | 569 | 6,8 s | 1,4 min | 519 | 21 |
| Gletscherherz | 20 | 311 | 518 | 343 | 566 | 6,8 s | 1,4 min | 519 | 21 |
| Weltenweberin | 20 | 258 | 347 | 290 | 383 | 10,0 s | 2,1 min | 519 | 21 |
| Weltenbrand | 60 | 1113 | 2541 | 1528 | 3456 | 6,9 s | 1,5 min | 1749 | 26 |
| Gletscherherz | 60 | 843 | 2383 | 1164 | 3040 | 7,8 s | 1,7 min | 1904 | 39 |
| Weltenweberin | 60 | 688 | 1324 | 941 | 1831 | 13,0 s | 2,8 min | 1289 | 21 |

**Bot-Kämpfe** gegen Gegner gleicher Stufe mit KI (Gruppe = 8 Kerngegner, Elite = `core_husk`):

| Build | Stufe | Gruppe | Elite | niedrigster LP-Stand (Gruppe / Elite) |
|---|---|---|---|---|
| Weltenbrand | 20 / 60 | 2,3 s / 1,9 s | 6,9 s / 9,8 s | 93 % / 94 % · 100 % / 95 % |
| Gletscherherz | 20 / 60 | 3,4 s / 4,4 s | 5,6 s / 7,8 s | 93 % / 100 % · 94 % / 100 % |
| Weltenweberin | 20 / 60 | 4,2 s / 6,7 s | 9,8 s / 16,3 s | 100 % / 100 % · 100 % / 100 % |

In keiner Messung war eine bereite Fähigkeit wegen Manamangel gesperrt.

**Angepasst** (Ausgangslage: Weltenbrand 1,1 min, Gletscherherz 1,4 min je Boss auf Stufe 60, also bis Faktor 2,3 zu
schnell; „vorher" = Entwurfswerte):

| Wert | vorher | jetzt |
|---|---|---|
| Zauberstab / Runenbuch / Magierstab (Schritt 1, 3) | 70, 55 / 85, 140 / 115, 190 % | 55, 42 / 75, 125 / 85, 140 % (bei kürzeren Zeiten) |
| Meteor: Einschlag, Feuerfeld | 400 %, 25 % | 300 %, 20 % |
| Flammenwand: Impuls, Brandchance | 45 %, 50 % | 28 %, 35 % |
| Inferno je Meteor · Eislanze | 260 % · 220 % | 160 % · 160 % |
| Verbrannte Erde je Impuls | 25 % | 15 % |
| Kettenfunke · Weißglut je Stapel | 50 % · 45 % | 35 % · 30 % |
| Gletscherspeer · Weltenbrand (Zusatzschaden) | 40 % · 15 % | 15 % · 10 % |

**Verbleibende Bedenken**

1. Weltenbrand und Gletscherherz liegen an der Puppe weiter um Faktor 1,5–1,8 unter der Zielzeit. Gletscherherz tötet auf
   Stufe 20 eine einzelne Elite im Bot-Kampf in 5,6 s (Faktor 2,1): Eröffnung mit allen Fähigkeiten auf ein
   eingefrorenes Ziel. Weitere Kürzungen würden die Eislanze schwächer als den Feuerball machen.
2. Weltenweberin verursacht auf Stufe 60 gut die Hälfte des Schadens von Weltenbrand. Gewollt (Schutz und Tempo), im
   Solospiel zu beobachten.
3. Ultimative Fähigkeiten sind auf Stufe 60 an der Puppe alle 12–20 s bereit statt der vorgesehenen 45–60 s: Die Ladung
   je Treffer (Kernregel) ist an der Obergrenze, und Einschläge der Ultimate laden sie selbst wieder auf. Das betrifft
   vermutlich alle Klassen und gehört in den Kern.
4. Der Bot weicht `core_husk` mühelos aus; die LP-Verluste sagen wenig über das Überleben gegen echte Gebietsgegner.
   Ein Husk-Treffer kostet mit der angenommenen Ausrüstung 2,5–4,8 % LP (Vorgabe ohne Ausrüstung: 7–12 %).
