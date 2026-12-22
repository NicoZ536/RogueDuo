# Druidin — Hüterin des Flüsterwalds

Klassen-id `druidin`, Kürzel `dr`. Rolle: Heilung · Naturmagie · Beschwörung. Ressource: **Essenz** (max. 100,
+4/s, +2 pro Grundangriffstreffer, Raumstart 60 %, kein Verfall). Waffen: Naturstab, Sichel, Dornenzepter.

Dateien: `src/data/content/classes/druidin/` — `class.ts`, `abilities.ts`, `defs.ts`, `trees_class.ts`,
`trees_natur.ts`, `trees_bestien.ts`, `trees_heilung.ts`, `trees_mods.ts`, `trees_passives.ts`, `builds.ts`,
`engine.ts` (maschinenlesbares Manifest der Engine-Anforderungen), `helpers.ts`, `index.ts` (registriert alles beim
Import). Selbsttest: `tests/unit/data/classes/druidin.test.ts` (Hilfsmodul `druidin.testkit.ts`).

> **Status:** In der Simulation verdrahtet (`src/sim/scripts/druidin/`) und getestet
> (`tests/unit/sim/classes/druidin/`: `abilities`, `variants`, `builds`). Umsetzungsstand: § 5.5,
> Abweichungen: § 5.6, Messwerte: § 6. Für Spieler gesperrt, bis der Lead die Klasse in `src/data/playable.ts`
> freigibt. **Nicht** geprüft: Darstellung im Renderer, Klang, Gefühl auf dem Gerät.

Skript-Dateien: `basics.ts` (Grundangriffe, Dash) · `natur.ts` (Heilkreis, Dornenwuchs, Natur-Baum) · `beasts.ts`
(Verhalten der Begleiter) · `bestien.ts` (Bestienruf, Bestien-Baum) · `heilung.ts` (Heilung-Baum) · `passive.ts`
(Klassenpassiv, Effekt-Skripte, Bundle-Flags) · `common.ts` (Helfer).

**Grundwerte:** 175 LP (+17,5 je Stufe), 16 Rüstung (+1,4), 12 Angriffskraft (+1,2), 0,8 LP/s (+0,1), 5 % Krit.

---

## 1. Klassenfantasie und Spielmuster

Die Druidin ist die Gärtnerin des Kampfplatzes. Sie verursacht wenig Schaden „aus der Hand", dafür gehört ihr der
Boden: Heilkreise, Dornenfelder, Wurzeln, Wind — und ein Rudel, das für sie beißt. Im Duo ist sie der Grund, warum
der Partner aggressiv spielen darf.

**Klassenpassiv – Kreislauf des Lebens.** Treffer mit Fähigkeiten geben *Lebenstau* (+3 % Heilung je Stapel),
Heilungen geben *Dornensaft* (+3 % Schaden je Stapel), jeweils bis 5 Stapel für 8 s. Sind beide voll, ist die
Druidin im **Einklang** und regeneriert +3 Essenz/s. Die Klasse will also *abwechselnd* heilen und Schaden machen;
wer nur eines tut, verliert die Hälfte seiner Boni und den Essenz-Motor.

**Spielmuster**

- **Rotation statt Spam:** Heilkreis (14 s), Dornenwuchs (7 s) und Bestienruf (16 s) sind der Kern jeder Skillung.
  „Kreislauf der Jahreszeiten" (Klassenbaum, Tier 8) verkürzt beim Wirken einer der drei die beiden anderen.
- **Positionsspiel:** Der Heilkreis wächst zu den eigenen Füßen — die Druidin muss dorthin, wo der Partner kämpft
  (oder mit „Wandernder Hain" selbst der Kreis sein). „Fotosynthese" belohnt das Stehen in eigenen Zonen.
- **Waffe = Spielstil:** Naturstab (11 m, heilt bei Treffer den Schwächsten) für die Stütze aus der zweiten Reihe;
  Sichel (schnelle 3er-Kombo, Blutung, viel Essenz durch viele Treffer) für die Nahkampf-Druidin im Rudel;
  Dornenzepter (Fächer aus 3 durchschlagenden Giftdornen auf 8 m) für Flächen- und DoT-Builds.
- **Koop-Synergien:** Heilkreis-Zonen tragen `heal_circle` (→ Göttliche Nova mit Lichtlanze), die Windzone der
  Sturmböe trägt `wind` (→ Feuersturm mit Feuer, Gewittersturm mit Blitz), mit dem Talent „Gewitterfront" ist Sturmböe
  selbst eine Blitzfähigkeit (→ Kettenblitz, Splitterblitz, Gewittersturm im Wind des Partners), die Variante „Giftsporen" trägt `poison_cloud`. Fast alle Fähigkeiten
  tragen `nature`. Jeder Spezialisierungsbaum hat eigene `onSynergy`-/Partner-Knoten.

---

## 2. Fähigkeiten

AD = Angriffsschaden des Besitzers (`weaponDamage × …`). Heilungen: `healCoeff × weaponDamage × (1 + healPower)`.

| id | Name | Slot | CD / Kosten | Windup / Recover | Reichw. | Skript | Kurz |
|---|---|---|---|---|---|---|---|
| `dr_basic_naturstab` | Samenschuss | Basic (Naturstab) | – / 0 | 0,16 / 0,19 | 11 m | `dr_basic_naturstab` | 0,63× Natur; Treffer heilt den schwächsten Verbündeten (0,06×) |
| `dr_basic_sichel` | Mondsichel | Basic (Sichel) | – / 0 | 0,12 / 0,14 | 2,4 m | `dr_basic_sichel` | 0,38× im 110°-Bogen; jeder 3. Hieb 0,75× in 180° + Blutung |
| `dr_basic_dornenzepter` | Dornensalve | Basic (Dornenzepter) | – / 0 | 0,20 / 0,24 | 8 m | `dr_basic_dornenzepter` | 3 Dornen je 0,3×, Durchschlag 1, 20 % Gift |
| `dr_dash` | Blätterwirbel | Dash | 6 s, 2 Ladungen | 0 / 0,05 | 5,5 m | `dr_dash` | 0,25 s unverwundbar |
| `dr_heilkreis` | Heilkreis | Skill (Start) | 14 s / 30 | 0,18 / 0,12 | selbst | `dr_heilkreis` | 4,5 m, 8 s, pro Sekunde 0,2× + 1,2 % max. LP |
| `dr_dornenwuchs` | Dornenwuchs | Skill (Start) | 7 s / 20 | 0,16 / 0,14 | 10 m | `dr_dornenwuchs` | Ausbruch 1,1× (3,2 m), danach 5 s Dornenfeld 0,14×/0,5 s + Verlangsamung |
| `dr_bestienruf` | Bestienruf | Skill (Start) | 16 s / 35 | 0,22 / 0,14 | – | `dr_bestienruf` | Geisterwolf 30 s (max. 2), Ansprung 0,9× |
| `dr_wurzelgefaengnis` | Wurzelgefängnis | Skill (Natur) | 13 s / 30 | 0,18 / 0,14 | 10 m | `dr_wurzelgefaengnis` | 0,8× + 2,5 s Verwurzelung (3,5 m), am Ende 0,9× Zerquetschen |
| `dr_sturmboee` | Sturmböe | Skill (Natur) | 11 s / 25 | 0,16 / 0,16 | 7 m | `dr_sturmboee` | Kegel 0,9× + Rückstoß, 6 s Windzone (`wind`) |
| `dr_zorn_des_waldes` | Zorn des Waldes | Ultimate (Natur) | 100 Ult | 0,45 / 0,25 | selbst | `dr_zorn_des_waldes` | 9 m: 2,2× + 2 s Verwurzelung, 10 s Urwald mit Dornenspeeren |
| `dr_naturgeist` | Naturgeist | Skill (Bestien) | 24 s / 40 | 0,22 / 0,14 | – | `dr_naturgeist` | Geist 25 s, schießt und heilt alle 4 s um 0,35× |
| `dr_jagdbefehl` | Jagdbefehl | Skill (Bestien) | 10 s / 20 | 0,12 / 0,12 | 12 m | `dr_jagdbefehl` | Biss 1,4× + Markierung, Bestien springen an (0,8×) und rasen 6 s |
| `dr_wilde_jagd` | Wilde Jagd | Ultimate (Bestien) | 100 Ult | 0,40 / 0,20 | selbst | `dr_wilde_jagd` | Heulen 1,2× + Furcht, 14 s: +2 Wölfe, +1 Bär, +2 Raben, Rudel gestärkt |
| `dr_lebensbluete` | Lebensblüte | Skill (Heilung) | 9 s / 25 | 0,14 / 0,12 | 12 m | `dr_lebensbluete` | HoT 0,12×/s für 6 s, dann Erblühen 0,9× in 4 m |
| `dr_rindenhaut` | Rindenhaut | Skill (Heilung) | 15 s / 30 | 0,14 / 0,12 | 12 m | `dr_rindenhaut` | Schild 1,0× + 10 % max. LP für 6 s, Dornen; Hälfte für die Druidin |
| `dr_weltenbaum` | Segen des Weltenbaums | Ultimate (Heilung) | 100 Ult | 0,40 / 0,20 | selbst | `dr_weltenbaum` | 7 m: 30 % LP + Reinigung, 8 s lang 4 % LP/s, Schutz, doppeltes Wiederbeleben |

Start-Fähigkeiten haben `unlockLevel: 1`. Spezialisierungs-Fähigkeiten und Ultimates werden ausschließlich durch die
`active`-/`ultimate`-Knoten ihres Baums freigeschaltet (Level 4 / 8 / 12).

Projektile: `dr_samenschuss`, `dr_dorn`, `dr_geistfunke`, `dr_rabenfeder`, `dr_ranken_dorn`.
Zonen: `dr_heilkreis_zone`, `dr_heilkreis_wanderhain`, `dr_heilkreis_dornenring`, `dr_dornenfeld`, `dr_dornenwall`,
`dr_giftsporen`, `dr_sturmboee_zone`, `dr_sturmboee_sog`, `dr_sturmboee_gewitter`, `dr_lebensbluete_zone`, `dr_lebensbluete_ewig`, `dr_urwald`, `dr_weltenbaum_zone`, `dr_bluetenspur`, `dr_dornenspur`.
Beschwörungen: `summon_wolf`, `summon_baer`, `summon_rabe`, `summon_naturgeist`, `summon_dornenranke`.
Die Zuordnung Fähigkeit → Defs (auch je Flag) steht maschinenlesbar in `engine.ts` (`DRUIDIN_WIRING`).

---

## 3. Talentbäume (Überblick)

| Baum | id | Knoten | Ränge | reine Stat-Knoten |
|---|---|---|---|---|
| Pfade der Hüterin (Klasse) | `druidin_class` (`drc_`) | 30 | 50 | 8 |
| Natur | `dr_natur` (`drn_`) | 20 | 32 | 3 |
| Bestien | `dr_bestien` (`drb_`) | 19 | 30 | 3 |
| Heilung | `dr_heilung` (`drh_`) | 19 | 32 | 3 |
| Wandel der Gaben (Mods) | `druidin_mods` (`drm_`) | 12 | 18 | 0 |
| Gaben des Waldes (Passive) | `druidin_passives` (`drp_`) | 12 | 34 | 7 |
| **Summe** | | **112** | **196** | **24 (21,4 %)** |

Wegen der exklusiven Zweige sind in einem Durchgang höchstens 181 der 196 Ränge kaufbar; ein Level-60-Charakter hat
≈ 70 Punkte.

- **Klassenbaum:** Tier y verlangt 3·y Punkte. Links Dornen/Schaden, Mitte Rudel/Kreislauf, rechts Heilung.
  Exklusiv: `drc_spur` (Blütenspur ↔ Dornenspur am Dash) und `drc_pfad` (Pfad der Dornen ↔ des Rudels ↔ der Blüte).
- **Spezialisierungsbäume:** Tier y verlangt 2·y Punkte. Je zwei `active`-Knoten (Level 4, 8), ein `ultimate`-Knoten
  (Level 12; Punktgrenzen 7 bzw. 11, damit die Stufen auch erreichbar sind), zwei exklusive Zweig-Paare (Tier 3 und 6), ein `synergy`- und ein `coop`-Knoten, auf Tier 9 ein
  Keystone (Level 30, mit Malus) und eine 5-Rang-Meisterschaft.
- **Modifikationsbaum:** je Start-Fähigkeit eine 3-Rang-Ausbaurichtung (Tier 0) und drei sich ausschließende
  Verhaltensvarianten (Tier 1, ab Level 8):
  - Heilkreis → **Wandernder Hain** (folgt der Druidin) / **Dornenring** (schadet Gegnern) / **Blütenregen** (Sofortheilung)
  - Dornenwuchs → **Dornenranken** (Geschütz-Pflanzen) / **Dornenwall** (Blockade) / **Giftsporen** (Giftwolke, `poison_cloud`)
  - Bestienruf → **Wolfsrudel** (mehr, schwächere Wölfe) / **Höhlenbär** (Tank mit Spott) / **Rabenschwarm** (Fernkampf)
- **Passivbaum:** Tier y verlangt 3·y Punkte; 7 Stat-Knoten, 5 Mechaniken (u. a. Zweite Blüte, Seelenwurzeln).

**Konvention dieser Klasse:** `perRank` enthält ausschließlich `stats` und numerische `abilityMods` (eindeutige
Rang-Skalierung: Wert × Rang). Trigger, Flags und Freischaltungen stehen immer in `atRank1` oder `atMax`.

---

## 4. Drei Beispiel-Builds (je genau 70 Punkte, Daten in `builds.ts`, vom Selbsttest validiert)

### 4.1 Dornendickicht — Natur, Dornenzepter
*Flächenkontrolle und Schaden über Zeit.* Klassenbaum 19 · Natur 27 · Mods 8 · Passive 16.

- **Klasse:** Dornensaat 3, Essenzernte 3, Wilder Wuchs, Stechende Ranken 2, Blutdornen, Nesselgift, Fotosynthese,
  Borkenpanzer 3, **Pfad der Dornen**, Seelengarten, Tiefer Einklang, Überfluss.
- **Natur:** alles bis auf den jeweils anderen Zweig und Gewitterfront — **Wandernde Wurzeln**, **Dornenherz**, Auge des Orkans 2 (Sog),
  Pollensturm, Uralter Hain 2, Keystone **Herrin des Dickichts**, Meisterschaft 3.
- **Mods:** Dornenwuchs → **Giftsporen** (+ Wucherung 3 = zweite Aufladung), Heilkreis → **Dornenring**.
- **Warum es sich anders spielt:** Die Druidin legt Schichten aus Zonen übereinander (Giftsporen, Sturmböe-Sog mit
  Pollen, Dornenring, Urwald) und hält Gegner mit Wurzelgefängnis darin fest. Jede Verlangsamung/Verwurzelung blutet
  („Dornen im Fleisch"), Flächentreffer bluten zusätzlich („Dornenherz"), tote verwurzelte Gegner verwurzeln ihre
  Nachbarn. Der Keystone macht Zonen 30 % länger, 20 % größer und 15 % schneller, halbiert aber den
  Grundangriffsschaden: Grundangriffe sind nur noch Essenz-Generator und Gift-Auftrag. Stehen in eigenen Zonen
  (Fotosynthese) finanziert die hohe Zauberfrequenz.

### 4.2 Rudelmutter — Bestien, Sichel
*Das Rudel macht den Schaden.* Klassenbaum 22 · Bestien 27 · Mods 8 · Passive 13.

- **Klasse:** Instinkt 3, Essenzernte 3, Rudelführerin 2, Windläuferin 2 + **Dornenspur**, Borkenpanzer 3,
  **Pfad des Rudels**, Gemeinsame Wurzeln, Tiefer Einklang, Gezeiten 2, Zähe Wurzeln, Nachhall der Wildnis.
- **Bestien:** **Schwarmjagd**, **Opferbund**, Geisterband 2, Reißzähne 2, Meutenrausch, Ruf der Gefallenen,
  Ruf der Seelenjagd, Treuer Wächter, Ewige Jagd 2, Keystone **Eins mit dem Rudel**, Meisterschaft 5.
- **Mods:** Bestienruf → **Wolfsrudel** (Leitwolf 3: Heulen gibt Macht), Dornenwuchs → **Dornenranken**,
  Heilkreis → **Wandernder Hain**.
- **Warum es sich anders spielt:** Bis zu 8 Wölfe (2 Basis + 2 Wolfsrudel + 1 Pfad des Rudels + 1 Schwarmjagd + 2 Keystone),
  dazu Naturgeist und Dornenranken. Die Druidin selbst verliert 36 % Schaden und kämpft mit der Sichel im Rudel:
  schnelle Treffer liefern Essenz und halten Meutenrausch oben, der Wandernde Hain heilt das Rudel um sie herum.
  Sterbende Wölfe sind eine Ressource (Opferbund-Explosion, Ruf der Gefallenen verkürzt den nächsten Ruf).
  Jagdbefehl ist der Fokus-Knopf für Elite und Boss; Wilde Jagd + Nachhall setzt alle Abklingzeiten zurück.

### 4.3 Lebensquell — Heilung, Naturstab
*Reine Unterstützung.* Klassenbaum 23 · Heilung 26 · Mods 8 · Passive 13.

- **Klasse:** Tauperlen 3, Quell des Lebens 3, Schützender Hain, Windläuferin 2 + **Blütenspur**, Fotosynthese,
  **Pfad der Blüte** (Überheilung → Schild), Seelengarten, Gemeinsame Wurzeln, Tiefer Einklang, Gezeiten 2,
  Wiedergeburt, Nachhall der Wildnis.
- **Heilung:** Doppelblüte, **Ewige Blüte**, Eisenrinde 3, **Lebensspenderin** (kritische Heilungen), Seelenpflege,
  Letzter Frühling, Ewiger Frühling 2, Keystone **Hüterin des Lebens**, Meisterschaft 5.
- **Mods:** Heilkreis → **Blütenregen** (Tiefe Wurzeln 3), Bestienruf → **Höhlenbär** (Tank), Dornenwuchs → **Dornenwall**.
- **Warum es sich anders spielt:** Die Druidin verursacht 31 % weniger Schaden und gibt ihn stattdessen dem Partner:
  jede Heilung verleiht Macht (Keystone), Überheilung wird Schild, die Ewige Blüte läuft dauerhaft, solange weiter
  geheilt wird (Samenschuss-Treffer heilen und setzen sie zurück). Blütenregen ist eine Notfall-Sofortheilung statt
  einer Zone, Bär und Dornenwall halten Gegner vom Duo fern. Der Kreislauf bleibt trotzdem wichtig: ohne
  Fähigkeitstreffer kein Lebenstau.

---

## 5. Engine-Anforderungen

**Spezifikation der Klasse; umgesetzt, wo § 5.6 nichts anderes sagt (§ 5.6 geht vor).** Die Listen sind in
`engine.ts` gespiegelt (`DRUIDIN_ABILITY_SCRIPTS`, `DRUIDIN_WIRING`, `DRUIDIN_BUNDLE_FLAGS`, `DRUIDIN_EFFECT_SCRIPTS`,
`DRUIDIN_BUFF_IDS`); der Selbsttest stellt sicher, dass Daten und Manifest übereinstimmen.

### 5.0 Allgemeine Regeln (gelten für alle Skripte dieser Klasse)

1. **Params sind maßgeblich.** Skripte lesen Radius, Dauer, Koeffizienten usw. aus den (durch `AbilityMod`
   veränderten) `AbilityDef.params`, nicht aus den ZoneDefs. ZoneDefs liefern Form, Tags, Visual und die Art der
   Tick-Effekte; ihre Zahlen sind nur die Standardwerte (der Selbsttest hält sie mit den Params synchron).
2. **Param-Rechnung:** `final = (basis + Σ add) × (1 + Σ inc) × Π(1 + more)`. Eingebaute Namen: `cooldown`, `cost`,
   `windup`, `recover`, `range`, `charges` (Basis von `charges` = `AbilityDef.charges ?? 1`).
3. **Talent-Hooks:** Params mit Standardwert 0 beschreiben ein Verhalten, das erst aktiv wird, wenn ein Talent den Wert
   über 0 hebt (Liste in 5.2 b). Das Skript prüft `param > 0`.
4. **Stats:** `areaSize` skaliert alle Radien/Längen, `duration` alle Zonen- und Beschwörungsdauern, `range` die
   Reichweite, `statusDuration` Status-Dauern, `castSpeed` die Windups von Skills, `attackSpeed` Windup+Recover der
   Grundangriffe.
5. **Heilung:** `healCoeff × weaponDamage × (1 + healPower)` (keine Schadensboni), `*Pct × maxHp des Ziels`
   (ebenfalls × (1 + healPower)). Kampfunfähige Spieler werden nicht geheilt.
6. **Zonenticks** zählen als Treffer/Heilung der Fähigkeit, die die Zone erzeugt hat (gleiche `abilityId`, gleiche Tags):
   Schadensticks lösen `onHit`/`onSkillHit` aus, Heilticks `onHeal`. Der erste Tick erfolgt beim Erscheinen der Zone.

### 5.1 (a) Fähigkeits-Skripte

**Dünne Hüllen um Primitive (3)** — eigene Skript-ids `dr_basic_naturstab`, `dr_basic_dornenzepter`, `dr_dash`

| Skript | Fähigkeit | Erwartetes Verhalten |
|---|---|---|
| `projectile` | `dr_basic_naturstab` | Nach dem Windup `count` Projektil(e) `dr_samenschuss` auf das Ziel (Auto-Aim, sonst Blickrichtung), Schaden `coeff`. `ProjectileDef.onHit` läuft im Kontext des Besitzers (`lowestAlly` schließt die Druidin ein) und zählt als `onHeal`. |
| `projectile_fan` | `dr_basic_dornenzepter` | `count` Projektile `dr_dorn`, gleichmäßig über `spreadDeg` (Gesamtwinkel) verteilt, je `coeff`. Ein Gegner kann von mehreren Dornen getroffen werden. `onHit`: 30 % Gift (1 Stapel). |
| `dash` | `dr_dash` | Strecke `distance` in `duration`, unverwundbar für `iframes`, 2 Aufladungen mit je 6 s. **Spur-Hook:** ist `trailDuration > 0`, wird am Startpunkt und danach alle 1,4 m entlang der Strecke ein Zonensegment erzeugt (Zone je nach Flag, siehe 5.2), Dauer `trailDuration`, Tick 0,5 s, Tick-Wert `trailHealCoeff` (Heilung) bzw. `trailCoeff` (Schaden). |

**Eigene Skripte (13)**

1. **`dr_basic_sichel`** (Mondsichel) — Kombo-Zähler pro Spieler, Reset nach 1,2 s ohne Hieb.
   Hieb 1 und 2: Nahkampfbogen, Radius = `range` (2,4 m), Öffnung `arcDeg` (110°) um die Zielrichtung, `coeff`,
   Animation `attack1` / `attack2`. Hieb `comboHits` (3.): Animation `attack3`, während des Windups Ausfallschritt
   `finisherLunge` (0,8 m) Richtung Ziel (stoppt an Wänden/Gegnern), Bogen `finisherArcDeg` (180°),
   `finisherCoeff`, jeder Getroffene erhält `bleedStacks` Stapel `bleed`; VFX `slash_nature_big` statt `slash_nature`.
   Jeder getroffene Gegner zählt als `onBasicHit` (Essenz pro getroffenem Gegner höchstens einmal pro Hieb).

2. **`dr_heilkreis`** (Heilkreis) — Nach dem Windup Zone `dr_heilkreis_zone` an der Position der Druidin
   (`radius`, `duration`, `tickInterval`). Verbündeten-Tick: `healCoeff`-Heilung + `healPct × maxHp`.
   `allyDamageReduction > 0`: Verbündete in der Zone erhalten pro Tick einen 1,5 s haltenden Buff `dr_schutzhain`
   (`damageTaken` more −`allyDamageReduction`). Flags `wanderhain`, `dornenring`, `bluetenregen`: siehe 5.2.
   Kanten: Mehrere Kreise derselben Druidin heilen nicht doppelt (pro Ziel und Tick nur der stärkste). Die Zone trägt
   den Tag `heal_circle`.

3. **`dr_dornenwuchs`** (Dornenwuchs) — Bodenziel (auf `range` begrenzt), Telegraph-Kreis `radius`. Nach Windup +
   `delay`: Ausbruch, `coeff` Naturschaden an allen Gegnern im Radius; falls `bleedStacks > 0` / `poisonStacks > 0`
   entsprechend viele Stapel `bleed` / `poison`. Danach Zone `dr_dornenfeld` (`radius`, `duration`, `tickInterval`):
   Gegner-Tick `tickCoeff` Naturschaden + `slow` für `slowDuration`. Flags `dornenranke`, `dornenwall`,
   `giftsporen`: siehe 5.2. `charges` kann durch Talent 2 werden.

4. **`dr_bestienruf`** (Bestienruf) — Nach dem Windup `count` Beschwörungen (Standard `summon_wolf`; Flags `baer` /
   `raben` tauschen den Typ, siehe 5.2) in 1,5 m um die Druidin. Lebensdauer `duration`, Leben und Schaden ×`power`.
   Obergrenze je Typ: `max(1, SummonDef.cap + capBonus + minionCount)`; darüber verschwindet die älteste Bestie
   desselben Typs (ohne `onMinionDeath`). Beim Erscheinen springt jede Bestie den nächsten Gegner innerhalb
   `leapRange` an (0,35 s, `leapCoeff × AD` physisch als Dienerschaden; Raben: ihr erster Schuss verursacht
   stattdessen `leapCoeff`). Ohne Gegner in Reichweite kein Ansprung. `mightDuration > 0`: beim Wirken erhalten alle
   Verbündeten (Spieler und Beschwörungen) `might` für `mightDuration`. `onSummon` feuert einmal pro Wirken.

5. **`dr_wurzelgefaengnis`** (Wurzelgefängnis) — Bodenziel, Telegraph `radius`. Nach Windup + `delay`: `coeff`
   Naturschaden und `root` für `rootDuration` an allen Gegnern im Radius. Endet diese Verwurzelung an einem lebenden
   Opfer (Ablauf oder Entfernung), erleidet es `crushCoeff × AD` Naturschaden (Einzelziel, zählt als `onSkillHit`).
   Kann ein Gegner nicht verwurzelt werden (immun / Immunitätsfenster), erfolgt das Zerquetschen sofort.

6. **`dr_sturmboee`** (Sturmböe) — Kegel ab der Druidin in Zielrichtung, Länge `range`, Gesamtwinkel `coneDeg`:
   `coeff` Naturschaden + Rückstoß `knockback` (von der Druidin weg; Bosse werden nicht verschoben). Danach Zone
   `dr_sturmboee_zone` mit Mittelpunkt `zoneOffset` Meter vor der Druidin (auf begehbaren Boden geklemmt), `radius`,
   `duration`, `tickInterval`: Gegner-Tick `tickCoeff` Naturschaden + `slow` 1,2 s, Verbündeten-Tick `haste` 1,5 s.
   `poisonStacks > 0`: Gegner-Tick zusätzlich so viele Stapel `poison`. Flags `sog` und `gewitter`: siehe 5.2. Die Zone trägt `wind`.

7. **`dr_zorn_des_waldes`** (Ultimate) — Während des Windups `unstoppable`. Wirkung: alle Gegner im `radius` um die
   Druidin erleiden `coeff` Naturschaden und `root` für `rootDuration`. Zone `dr_urwald` (ortsfest, `radius`,
   `duration`, `tickInterval`): Gegner-Tick `slow`, Verbündeten-Tick `fortify`. Zusätzlich wählt das Skript pro Tick bis
   zu `spearCount` verschiedene zufällige Gegner in der Zone (Sim-`Rng`); nach 0,35 s Telegraph bricht an deren
   Position zum Zeitpunkt der Auswahl ein Dornenspeer hervor: `spearCoeff` Naturschaden im Radius `spearRadius`
   (VFX `pillar_nature_thorns`).

8. **`dr_naturgeist`** (Naturgeist) — `count` × `summon_naturgeist`, Lebensdauer `duration`, Obergrenze
   `SummonDef.cap + capBonus` (**ohne** `minionCount`). Der erste Geist folgt der Druidin (3 m), ein zweiter
   (Zwillingsgeist) dem Partner (solo: ebenfalls der Druidin). Verhalten: siehe 5.4. Alle `healInterval` Sekunden
   heilt jeder Geist den Spieler mit dem niedrigsten LP-Anteil innerhalb `healRange` um `healCoeff` (mit dem
   `healPower` der Druidin; zählt als ihr `onHeal`).

9. **`dr_jagdbefehl`** (Jagdbefehl) — Sofortiger Biss auf das Ziel: `coeff × AD` physisch (direkter Treffer der
   Druidin, `onSkillHit`) + `mark` für `markDuration`. Jede lebende Beschwörung der Druidin mit Tag `beast` in 20 m
   springt in 0,4 s zum Ziel (`minionLeapCoeff × AD` physisch, Dienerschaden), greift es bevorzugt an, solange es lebt
   und markiert ist, und erhält für `frenzyDuration` +`frenzyAttackSpeed` Angriffstempo (Angriffs-Cooldown ÷ 1,4).
   Naturgeister wechseln nur das Ziel. Ohne Bestien bleibt es beim Biss und der Markierung.

10. **`dr_wilde_jagd`** (Ultimate) — Heulen: `howlCoeff × AD` physisch an allen Gegnern in `howlRadius` + `fear` für
    `fearDuration`. Ruft `wolves` × `summon_wolf`, `bears` × `summon_baer`, `ravens` × `summon_rabe` als
    **Jagd-Einheiten**: zählen nicht gegen Obergrenzen, ersetzen nichts, Leben/Schaden ×`power`, Lebensdauer
    `duration`, verschwinden am Ende ohne `onMinionDeath`. Für `duration` haben alle Bestien der Druidin (Jagd- und
    normale) `haste` und `might`. `onSummon` feuert einmal.

11. **`dr_lebensbluete`** (Lebensblüte) — Ziel: Partner in Reichweite, sonst die Druidin. Setzt eine Blüte auf das Ziel
    (eine pro Ziel; erneutes Wirken ersetzt sie): alle `tickInterval` Heilung `hotCoeff`. Nach `duration` **erblüht**
    sie: `bloomHealCoeff`-Heilung für alle Verbündeten im `bloomRadius` um das Ziel (VFX `burst_nature_bloom`).
    Fällt das Ziel unter `earlyBloomHp` (30 %) LP, erblüht sie sofort (restliche HoT verfällt). `selfShare > 0`: wird
    sie auf den Partner gewirkt, entsteht eine zweite Blüte auf der Druidin mit allen Heilwerten × `selfShare`.
    `bloomCoeff > 0`: das Erblühen fügt Gegnern im `bloomRadius` `bloomCoeff × AD` Naturschaden zu;
    `rootDuration > 0`: und verwurzelt sie so lange (VFX dann `burst_nature_thorns`). Flag `ewige_bluete`: siehe 5.2.

12. **`dr_rindenhaut`** (Rindenhaut) — Ziel: Partner, sonst die Druidin. Schild
    `(shieldCoeff × weaponDamage + shieldPct × maxHp des Ziels) × (1 + shieldPower)` für `duration`. Solange der
    Schild besteht, hat der Träger den Status `thorns`; Nahkampfangreifer erleiden `thornsCoeff × AD` Naturschaden
    (max. einmal pro 0,5 s je Angreifer). Wurde auf den Partner gewirkt, erhält die Druidin einen Schild mit
    `selfShare` × Wert (solo: voller Schild). `splinterCoeff > 0`: bricht ein solcher Schild oder läuft er aus,
    erleiden Gegner im `splinterRadius` um den Träger `splinterCoeff × AD` Naturschaden und `slow` 2 s
    (VFX `shatter_nature`). Die Fähigkeit trägt den Tag `shield`.

13. **`dr_weltenbaum`** (Ultimate) — Während des Windups `unstoppable`. Wirkung: Verbündete im `radius` werden um
    `burstHealPct × maxHp` geheilt und von allen Debuffs gereinigt. Zone `dr_weltenbaum_zone` (ortsfest, `radius`,
    `duration`, `tickInterval`): Verbündeten-Tick `tickHealPct × maxHp` + `fortify` 1,5 s. Steht ein Spieler, der
    eine Wiederbelebung kanalisiert, in der Zone, gilt für ihn `reviveSpeed` +`reviveSpeedBonus`. Die Zone trägt
    `heal_circle`.

### 5.2 (b) AbilityMod-Flags (14) und Param-Hooks (20)

**Flags** — jede Variante ist ein Flag plus normale Param-Mods am selben Knoten (die Zahlen stehen in den Params).

| Fähigkeit / Flag | Knoten | Verhaltensänderung | Defs / VFX |
|---|---|---|---|
| `dr_heilkreis` / `wanderhain` | `drm_hk_wanderhain` | Die Zone ist an die Druidin gebunden (`attached`) und folgt ihr. | Zone `dr_heilkreis_wanderhain`, Zonen-VFX `aura_nature` |
| `dr_heilkreis` / `dornenring` | `drm_hk_dornenring` | Zusätzlicher Gegner-Tick: `ringCoeff × AD` Naturschaden + `slow` 1,5 s. | Zone `dr_heilkreis_dornenring`, Zonen-VFX `circle_nature_thorns`, Treffer `hit_nature_thorns` |
| `dr_heilkreis` / `bluetenregen` | `drm_hk_bluetenregen` | Beim Wirken sofortige Heilung aller Verbündeten im Radius um `burstShare × burstTicks` Pulse (Puls = `healCoeff` + `healPct`). Die Zone entsteht danach normal mit der (per Param verkürzten) Dauer. | Zone `dr_heilkreis_zone`; Cast `burst_nature_bloom`, Treffer `heal_nature_big` |
| `dr_dornenwuchs` / `dornenranke` | `drm_dw_dornenranke` | Kein Dornenfeld. Nach dem Ausbruch wachsen `ranken` × `summon_dornenranke` an zufälligen Punkten innerhalb 0,6 × `radius` um den Zielpunkt (Mindestabstand 1,5 m). Lebensdauer = `SummonDef.duration` (12 s), Obergrenze `SummonDef.cap` (3, ohne `minionCount`), älteste wird ersetzt. | Summon `summon_dornenranke`; Treffer `spawn_nature` |
| `dr_dornenwuchs` / `dornenwall` | `drm_dw_dornenwall` | Statt des Felds eine Rechteck-Zone quer zur Linie Druidin→Ziel: halbe Länge `wallLength / 2`, halbe Dicke 0,6 m, Dauer `duration`. Blockiert die Bewegung von Gegnern (nicht von Spielern, Beschwörungen und Projektilen; Bosse und Kategorie `brute` laufen hindurch, werden aber getickt). Tick für Gegner in Berührung (Dicke + 0,3 m): `tickCoeff` Naturschaden + `wallBleed` Stapel `bleed`. Der Ausbruch (Kreis) findet weiterhin statt. | Zone `dr_dornenwall`, Zonen-VFX `wall_nature` |
| `dr_dornenwuchs` / `giftsporen` | `drm_dw_giftsporen` | Statt des Felds eine Giftwolke: Tick `tickCoeff` als **Gift**schaden, 50 % Chance auf 1 Stapel `poison` pro Tick, keine Verlangsamung. Zone trägt `poison_cloud`. | Zone `dr_giftsporen`; Treffer `explosion_poison`, Zonen-VFX `cloud_poison` |
| `dr_bestienruf` / `rudel` | `drm_br_rudel` | Nur Darstellung: Wölfe mit Modell-Skalierung 0,85. (Anzahl, Obergrenze und Stärke kommen aus `count`, `capBonus`, `power`.) | Summon `summon_wolf` |
| `dr_bestienruf` / `baer` | `drm_br_baer` | Ruft `summon_baer` statt `summon_wolf`. Vorhandene Wölfe aus Bestienruf bleiben bis zum Ablauf bestehen. | Summon `summon_baer`; Treffer `spawn_nature_big` |
| `dr_bestienruf` / `raben` | `drm_br_raben` | Ruft `summon_rabe` statt `summon_wolf` (`count` = 3). | Summon `summon_rabe`; Treffer `spawn_shadow` |
| `dr_dash` / `bluetenspur` | `drc_bluetenspur` | Spur-Segmente heilen Verbündete (`trailHealCoeff` pro 0,5 s). | Zone `dr_bluetenspur`; Trail `aura_nature_bloom` |
| `dr_dash` / `dornenspur` | `drc_dornenspur` | Spur-Segmente schaden Gegnern (`trailCoeff` pro 0,5 s) + `slow` 1 s. | Zone `dr_dornenspur`; Trail `aura_nature_thorns` |
| `dr_sturmboee` / `sog` | `drn_orkanauge` (Rang 2) | Jeder Zonentick zieht Gegner in der Zone Richtung Mittelpunkt (wie Rückstoß mit Kraft 3 zur Mitte; Bosse nicht). | Zone `dr_sturmboee_zone`, Zonen-VFX `storm_nature_vortex` |
| `dr_sturmboee` / `gewitter` | `drn_gewitterfront` | Zusammen mit den Engine-Flags `dtype:lightning` und `tag:lightning`: Böe und Zonenticks verursachen Blitzschaden, gleiche Koeffizienten. Die Zone behält `wind`; `sog` und Pollen wirken weiter. | Zone `dr_sturmboee_gewitter`; Cast `burst_lightning_wind`, Treffer `hit_lightning`, Zonen-VFX `storm_lightning` |
| `dr_lebensbluete` / `ewige_bluete` | `drh_ewige_bluete` | Die Blüte erblüht nie (weder nach Ablauf noch vorzeitig). Jede andere Heilung der Druidin auf den Träger (nicht die eigenen HoT-Ticks der Blüte) setzt die Restdauer auf die volle Dauer zurück. | Trail `aura_nature_bloom_big` |

**Param-Hooks** (Standard 0 = inaktiv; Verhalten steht beim jeweiligen Skript in 5.1):

| Fähigkeit | Hook-Params | gesetzt durch |
|---|---|---|
| `dr_dash` | `trailDuration`, `trailHealCoeff`, `trailCoeff` | `drc_bluetenspur`, `drc_dornenspur` |
| `dr_heilkreis` | `allyDamageReduction`, `ringCoeff`, `burstShare` | `drc_schuetzender_hain`, `drm_hk_dornenring`, `drm_hk_bluetenregen` |
| `dr_dornenwuchs` | `bleedStacks`, `poisonStacks`, `ranken`, `wallLength`, `wallBleed` | `drc_blutdornen`, `drm_dw_giftsporen`, `drm_dw_dornenranke`, `drm_dw_dornenwall` |
| `dr_bestienruf` | `capBonus`, `mightDuration` | `drm_br_rudel`, `drm_br_leitwolf` (Rang 3) |
| `dr_sturmboee` | `poisonStacks`, `st_shock` | `drn_pollensturm`, `drn_gewitterfront` |
| `dr_naturgeist` | `capBonus` | `drb_zwillingsgeist` |
| `dr_lebensbluete` | `selfShare`, `bloomCoeff`, `rootDuration` | `drh_doppelbluete`, `drh_dornenbluete` |
| `dr_rindenhaut` | `splinterCoeff` | `drh_splitternde_rinde` |

Außerdem nutzt der Keystone `drn_herrin_des_dickichts` die Tag-Form `tag:zone` auf `tickInterval` (alle Fähigkeiten
mit Tag `zone` haben diesen Param: Heilkreis, Dornenwuchs, Sturmböe, Zorn des Waldes, Weltenbaum).

### 5.3 (c) ModBundle-Flags (4), Effekt-Skripte (4) und Trigger-Annahmen

**`ModBundle.flags`**

| Flag | Knoten | Verhalten |
|---|---|---|
| `dr_overheal_shield` | `drc_pfad_der_bluete` | Übersteigt eine Heilung der Druidin die fehlenden LP des Ziels, werden 30 % des Überschusses zu einem Schild auf dem Ziel. Der Schild aus dieser Quelle ist auf 15 % der maximalen LP des Ziels begrenzt, hält 6 s und wird bei jeder weiteren Überheilung aufgefrischt. |
| `dr_alpha` | `drb_alpha` | Nahkampfangriffe der `beast`-Beschwörungen der Druidin treffen alle Gegner im Umkreis von 1,5 m um das Primärziel mit vollem Schaden. Bestien-Modelle ×1,2. |
| `dr_pack_shares_damage` | `drb_eins_mit_dem_rudel` | 20 % des Schadens, den die Druidin nach Abzügen erleidet, werden gleichmäßig auf ihre lebenden `beast`-Beschwörungen in 15 m verteilt (als nicht reduzierbarer Schaden) und ihr selbst erspart. Ohne Bestien keine Umleitung. |
| `dr_heal_crit` | `drh_lebensspenderin` | Heilungen der Druidin (direkt und Zonenticks) können mit ihrer `critChance` kritisch wirken: ×1,5 (kein `critDamage`). Löst kein `onCrit` aus. |

**`EffectOp { op: 'script' }`**

| Skript-id | Quelle | Args | Verhalten |
|---|---|---|---|
| `dr_einklang` | Klassenpassiv (`onInterval` 1 s) | `buffA`, `buffB`, `stacks`, `resource` | Hat der Besitzer von beiden Buffs mindestens `stacks` Stapel, ist er bis zur nächsten Auswertung **im Einklang**: +`resource` Essenz. HUD-Hinweis (Icon `spiral:nature`), VFX `aura_nature` am Charakter. |
| `dr_einklang_bonus` | `drc_tiefer_einklang` (`onInterval` 1 s) | `cdr`, `moveSpeed`, `duration` | Ist der Besitzer im Einklang (gleiche Bedingung wie oben), wird der Buff `dr_einklang_bonus` (`cdr` add, `moveSpeed` add) für `duration` Sekunden gesetzt/aufgefrischt. |
| `dr_geisterbund` | `drb_geisterbund` (`onMinionDeath`, Tag `beast`) | `duration`, `damage` | An der Stelle der toten Bestie kämpft 6 s lang eine Geisterkopie: unverwundbar, nicht anvisierbar, 50 % Schaden, ohne Obergrenze, ohne eigenes `onMinionDeath`. |
| `dr_fotosynthese` | `drc_fotosynthese` (`onInterval` 1 s) | `resource` | Steht der Besitzer innerhalb mindestens einer Zone, die ihm gehört, erhält er +`resource` Essenz. |

Buff-ids aus `op: 'buff'` (für HUD-Icons): `dr_lebenstau`, `dr_dornensaft`, `dr_einklang_bonus`, `drc_rudelruf`,
`drc_ueberfluss`, `drn_garten`, `drb_schwarm`, `drb_meutenrausch`, `drh_letzter_fruehling`, `drp_langer_atem`
(+ intern `dr_schutzhain` aus dem Heilkreis-Skript).

**Ursprüngliche Annahmen über Trigger-Semantik (15)** — verbindlich ist SIM_GUIDE § 14, Unterschiede: § 5.6

1. `perRank`: `stats`- und `abilityMods`-Werte × Rang. (Trigger/Flags stehen nie in `perRank`.)
2. `onHeal`: jede von der Druidin verursachte Heilung (Fähigkeiten, Zonenticks, Projektil-`onHit`, Naturgeist);
   `target` = geheilter Verbündeter. Heilungen aus Trigger-Effekten lösen kein weiteres `onHeal` aus.
3. `onHit` / `onSkillHit`: direkte Treffer und Zonenticks der Druidin (mit Tags/`abilityId` der erzeugenden
   Fähigkeit). Schaden aus Trigger-Effekten und DoT-Ticks löst sie nicht aus. Treffer von Beschwörungen lösen
   `onHit`/`onBasicHit`/`onSkillHit`/`onCrit` der Druidin **nicht** aus.
4. `onStatusApplied`: auch für Status aus Zonenticks, Trigger-Effekten und Beschwörungs-Angriffen der Druidin
   (`cond.status` filtert). Die Ketten in den Daten sind endlich (slow/root → bleed; root → weaken).
5. `onKill`: auch Kills durch Beschwörungen, Zonen und DoTs der Druidin; `target` = getöteter Gegner, dessen
   Position für `aoeTarget` und `zone at: 'target'` gültig bleibt. `cond.targetStatus` wird zum Todeszeitpunkt geprüft.
6. `onMinionDeath`: nur bei Tod durch Schaden (nicht Ablauf, Ersetzen, Ende der Wilden Jagd); `target` = die tote
   Beschwörung (Position für `aoeTarget`).
7. `onSummon`: einmal pro beschwörender Fähigkeit bzw. pro `op: 'summon'`-Effekt (nicht pro Einheit).
8. `op: 'summon'` aus Triggern (`drb_seelenjagd`, `drb_treuer_waechter`) erzeugt **Zusatz-Einheiten** außerhalb der
   Obergrenzen mit der angegebenen Dauer.
9. `onAllyDowned`: `target` = der kampfunfähige Partner; `at: 'target'` und `at: 'partner'` = seine Position.
10. `onSynergy`: feuert für die Druidin, wenn eine Synergie zündet, zu der sie eine Hälfte beigetragen hat (auch
    abgeschwächte Solo-Reaktionen). `aoeSelf` = um die Druidin.
11. `onRevive`: die Druidin hat wiederbelebt oder wurde wiederbelebt; `allies` = beide Spieler.
12. `cond.resourceAbove` ist ein Anteil des Maximums (0,8 = 80 %), `cond.hpBelow` ein LP-Anteil.
13. `op: 'zone'` aus Triggern: `duration`/`radius` überschreiben die ZoneDef; `coeff`/`dtype` überschreiben den
    ersten `damage`-Effekt in `enemyTick`. Heilticks nutzen die Werte der ZoneDef mit dem `healPower` der Druidin.
14. `target: 'allies'`: beide Spieler; bei `status` (`might`, `haste`, `fortify`) und `heal` zusätzlich die
    Beschwörungen der Druidin. `op: 'resource'` mit `allies` gibt jedem Spieler seine eigene Klassenressource.
15. `op: 'cooldown'` ohne `ability` wirkt auf alle laufenden Abklingzeiten (ohne Dash-Aufladungen und Ultimate);
    `seconds` zieht ab, `pct` verkürzt die Restzeit anteilig.

### 5.4 (d) Beschwörungen

Allgemein: Leben = `hpPct × maxHp der Druidin × (1 + minionHp) × power`; Schaden je Angriff =
`damageCoeff × AD × (1 + minionDamage) × power`; keine kritischen Treffer; `attack.status` wird bei jedem Treffer
angewendet (1 Stapel, Standarddauer, gilt als von der Druidin verursacht). Entfernt sich eine bewegliche
Beschwörung mehr als 14 m von der Druidin, teleportiert sie zu ihr. `minionCount` erhöht nur die Obergrenzen der
`beast`-Typen (Wolf, Bär, Rabe), je Typ: `max(1, cap + capBonus + minionCount)`. Naturgeist und Dornenranke
ignorieren `minionCount`. Stirbt die Druidin (kampfunfähig), bleiben Beschwörungen bis zum Ablauf bestehen.

| id | Name | KI | Werte | Verhalten |
|---|---|---|---|---|
| `summon_wolf` | Geisterwolf | `melee` | 40 % LP, 0,46× pro Biss (1,0 s), Tempo 7,5, 30 s, max. 2 | Greift den nächsten Gegner zur Druidin an (bevorzugt `mark`-Ziele), Biss verursacht `bleed`. Ansprung beim Erscheinen (Bestienruf) und bei Jagdbefehl. |
| `summon_baer` | Höhlenbär | `tank` | 110 % LP, 0,7× (1,8 s, Bogen 2,2 m), Tempo 5, 30 s, max. 1 | `taunt`: Gegner in 6 m greifen bevorzugt ihn an (Bosse nicht). Prankenhieb trifft alle Gegner im Radius 2,2 m vor ihm und verursacht `weaken`. Bleibt zwischen Druidin und Gegnern. |
| `summon_rabe` | Sturmrabe | `ranged` | 18 % LP, 0,28× pro Feder (1,2 s), Tempo 9, 30 s, max. 3 | Fliegt (ignoriert Bodengefahren und Gruben), hält 5–8 m Abstand, schießt `dr_rabenfeder`. Ist kein gültiges Nahkampfziel für Bodengegner ohne Fernangriff (Tag `flying`). |
| `summon_naturgeist` | Naturgeist | `healer` | 30 % LP, 0,25× pro Funke (1,4 s), Tempo 6,5, 25 s, max. 1 | Folgt seinem Spieler in 3 m, schießt zielsuchende `dr_geistfunke` auf Gegner in 9 m, heilt periodisch (Params von `dr_naturgeist`). Bei Tod **und** Ablauf: heilt beide Spieler um 5 % max. LP (`onDeath`). Für Beschwörungen aus fremden Quellen (Items) gelten die Standardwerte von `dr_naturgeist`. |
| `summon_dornenranke` | Dornenranke | `turret` | 35 % LP, 0,32× pro Dorn (1,1 s), ortsfest, 12 s, max. 3 | Schießt `dr_ranken_dorn` auf den nächsten Gegner in 7 m, Treffer verursacht `poison`. Kann angegriffen werden, blockiert keine Bewegung. |

### 5.5 Umsetzungsstand

Alle 16 Fähigkeiten, 13 AbilityMod-Flags, 19 Param-Hooks, 4 Bundle-Flags und 4 Effekt-Skripte sind umgesetzt; der
generische Wächter `tests/unit/sim/talent-effects.test.ts` ist für alle 112 Knoten grün.

| Anforderung | Umsetzung |
|---|---|
| 5.1 Grundangriffe, Dash (+ Spur-Hook) | `basics.ts` |
| 5.1 Nr. 2, 3, 5, 6, 7 (Heilkreis, Dornenwuchs, Wurzelgefängnis, Sturmböe, Zorn des Waldes) samt Flags | `natur.ts` |
| 5.1 Nr. 4, 8, 9, 10 (Bestienruf, Naturgeist, Jagdbefehl, Wilde Jagd) samt Flags | `bestien.ts` |
| 5.1 Nr. 11, 12, 13 (Lebensblüte, Rindenhaut, Weltenbaum) samt Flag | `heilung.ts` |
| 5.3 Flags `dr_overheal_shield`, `dr_heal_crit`, `dr_pack_shares_damage`; Skripte `dr_einklang`, `dr_einklang_bonus`, `dr_fotosynthese`, `dr_geisterbund` | `passive.ts` |
| 5.3 Flag `dr_alpha`, 5.4 Wolf, Bär, Rabe, Naturgeist (Ansprung, Fokus, Raserei, Obergrenzen) | `beasts.ts` |
| 5.4 Dornenranke | generische Turm-KI; Erscheinen und Obergrenze in `natur.ts` |

### 5.6 Abweichungen von der Spezifikation

1. **Heilkreis:** ein neuer Kreis ersetzt den alten (statt „pro Tick heilt nur der stärkste"). Kreise aus Triggern
   (Seelengarten, Letzter Frühling) sind davon ausgenommen und können zusätzlich heilen.
2. **Zonenticks** sind nach Regel T9 Opt-in-Treffer; Heilticks lösen `onHeal` höchstens 1×/s je Ziel aus (T7).
3. **Naturgeist-Heilungen** lösen kein `onHeal` aus (T7) — kein Dornensaft, keine Macht durch „Hüterin des Lebens".
4. **Geisterbund** ist kein Flag mehr, sondern Trigger `onMinionDeath` + Skript `dr_geisterbund`. Ruf der Gefallenen,
   Opferbund und Geisterbund gelten nur für Beschwörungen mit Tag `beast`.
5. **„Eigener Schaden"** (Pfad des Rudels, Pfad der Blüte, Eins mit dem Rudel, Hüterin des Lebens) senkt `dmgBasic`,
   `dmgSkill`, `dmgUltimate` und `dmgDot` statt `power`: `power` erben die Bestien. Trigger-Schaden ist nicht betroffen.
6. **Bestien** kritten mit den Werten der Druidin (Engine-Regel) und spüren ihre laufenden Buffs. **Wölfe** verursachen
   Blutung nur beim Ansprung, nicht mit jedem Biss.
7. **Trigger-Beschwörungen** (Seelenjagd, Treuer Wächter) haben nach E8 einen eigenen Vorrat in Höhe von
   `SummonDef.cap`; die Zusatz-Einheiten der Wilden Jagd haben keine Obergrenze und springen beim Erscheinen (0,6×) an.
8. **Bär:** Bosse lassen sich wie von jedem Diener mit Spott-Gewicht anziehen. **Raben** sind schwer anvisierbar statt
   ganz ungültig.
9. **Dash-Spur** ist eine einzige Rechteck-Zone über den Weg (statt überlappender Kreise, die mehrfach wirkten).
10. **Sturmböe** zielt automatisch auf Gegner (`enemy` statt `dir`); der Sog wirkt gleichmäßig (2,2 m/s) statt je Tick.
11. **Rindenhaut:** Dornen als Buff `dr_rindenhaut` über den Stat `thorns` — physischer Schaden, je Nahkampftreffer, ohne
    0,5-s-Sperre; der Engine-Status `thorns` (0,6×) wird nicht zusätzlich gesetzt. Bei zwei Druidinnen hat jede ihre
    eigene Rinde samt Dornen; Rinde und Splittern überstehen einen Raumwechsel.
12. **Lebensblüte** ist technisch eine Zone am Träger; wird er kampfunfähig, verwelkt sie ohne Erblühen.
13. **Dornenwall** lässt auch Siegelwächter und fliegende Gegner durch.
14. **Nachhall der Wildnis** verkürzt nur die drei Skill-Slots (E1). Einklang und Fotosynthese wirken nur im Kampf (T19).
15. **Dornenspeere** laden das Ultimate nicht auf (`HF.NoCharge`), sonst finanziert der Urwald den nächsten.

**Ergänzungen im Sim-Kern** (alle additiv): `combat/hooks.ts` Heil- und Schadenshooks · `summons.ts`
`registerSummonBrain` · `HF.NoCharge` · `ShieldInst.key` · `Actor.deathStatusMask`: `onKill` / `onEliteKill` mit
`cond.targetStatus` prüft jetzt die Status zum Todeszeitpunkt. Vorher traf diese Bedingung nie zu — auch nicht bei
Segen, Artefakten und Unikaten, die sie benutzen.

---

## 6. Messwerte

Skriptkampf in der Trainingshalle, Bot ohne Ausweichlogik für Angriffe, ein Spieler, Schwierigkeit „Wanderer",
Gegner auf Spielerstufe. Waffe nach BALANCE § 3.2, übrige Ausrüstung linear bis Stufe 60: +30 % Schaden, +8 % Krit,
+30 % Krit-Schaden, +60 % LP, +120 Rüstung, +20 % Resistenzen. Stufe 20 = die ersten 20 Punkte des Builds (Fähigkeiten
zuerst), Stufe 60 = alle 70. Elite = `core_husk` Elite, Siegelwächter 3000 LP, Boss 8000 LP (Basiswerte).

**Ohne Talente und Ausrüstung** (Puppe, 40 s, Start-Fähigkeiten, ohne Ultimate; SPS auf Stufe 1 / 20 / 60; Referenz
Vernichter 45 / 212 / 564, Arkanistin 54 / 258 / 687): Naturstab 66 / 313 / 834 · Sichel 77 / 368 / 979 ·
Dornenzepter 45 / 214 / 570 (auf Abstand; aus der Nähe treffen mehr Dornen).

| Build | Stufe | LP | SPS Puppe | trash | 5er-Gruppe | Elite | Wächter | Boss | min. LP Boss |
|---|---|---|---|---|---|---|---|---|---|
| *Ziel (BALANCE § 1)* | | | | *1–3 s* | | *12–20 s* | *60–90 s* | *150–240 s* | |
| Dornendickicht | 20 | 606 | 343 | 1,7–2,2 s | 2 s | 11 s | 43 s | 96 s | 92 % |
| | 60 | 2077 | ≈ 1850 | 1,5 s | 1,5 s | 13 s | 50 s | 121 s | 94 % |
| Rudelmutter | 20 | 606 | 426 | 1–2 s | 5–6 s | 12 s | 55 s | 135 s | < 1 %, 3 Tränke |
| | 60 | 2125 | 2066 | 2,1–2,5 s | 9–10 s | 17 s | 74 s | 174 s | 84 % |
| Lebensquell | 20 | 606 | 222 | 2,6–3 s | 10 s | 18 s | 84 s | 220 s | 91 % |
| | 60 | 2029 | 606 | 5–5,4 s | 22 s | 39 s | 185 s | 500 s | 100 % |
| Lebensquell solo (Dornenwuchs statt Rindenhaut) | 20 | 606 | 266 | 1,6–2 s | 5–6 s | 16 s | 72 s | 189 s | 91 % |
| | 60 | 2029 | 1022 | 4,9 s | 10 s | 29 s | 145 s | 363 s | 100 % |

- **Essenz:** eine bereite Fähigkeit ist in 0–7 % der Zeit unbezahlbar.
- **Ultimate:** alle 40–60 s; auf Stufe 60 im Bosskampf Dornendickicht ≈ 24 s und Lebensquell ≈ 35 s (Ziel 45–60 s).

**Korrekturen aus der Messung:** LP 560 → 175 und eigene Angriffskraft (die Entwurfswerte lagen auf einer anderen
Skala als die fertigen Klassen) · Essenz je Treffer 4 → 2, Essenzernte 1 → 0,4 je Rang · Sichel 0,5 / 0,95 →
0,38 / 0,75 · Zepter 0,45 → 0,3 je Dorn · Dornenfeld 0,18 → 0,14 · Windzone 0,2 → 0,16 · Dornenspeer 0,9 → 0,75 · Wilder
Wuchs höchstens 1×/s · Herrin des Dickichts 40 / 20 % → 30 / 15 % · Hüterin des Lebens −35 % → −25 %.

**Offen**

1. **Dornendickicht** tötet Bosse etwa 1,2–1,6-mal so schnell wie das untere Ziel: Gift (10) und Blutung (5) liegen
   dauerhaft voll an. Weitere Kürzung am ehesten an Pollensturm oder Dornen im Fleisch.
2. **Lebensquell** mit reiner Heilbelegung braucht solo auf Stufe 60 gut doppelt so lange wie das obere Ziel. Gewollt
   (Duo-Build); allein ist die Belegung mit Dornenwuchs vorgesehen.
3. **Rudelmutter** auf Stufe 20 überlebt den Boss im Nahkampf nur mit allen Tränken — der Bot weicht nicht aus.
4. **Überlappende Dornenfelder** schaden mehrfach (kein „nur das stärkste Feld"). Bei zwei Aufladungen unauffällig.
5. **Rudelgröße:** bis 8 Wölfe plus Jagd-Einheiten; im Dauertest unter 60 Akteure, auf dem Zielgerät nicht gemessen.
6. Zu zweit wurde nur die Heilleistung geprüft (Partner von 15 % auf über 80 % LP in 12 s), nicht die Kampfdauer.
