# Balance – Startwerte und Formeln

Verbindliche Ausgangszahlen der Simulation. Strukturen stehen in `docs/GAME_DESIGN.md`; hier stehen die Werte, mit
denen Sim, Items, Talente und Gegner zusammenpassen. Alle Konstanten sind im Code benannt (Fundstelle jeweils
angegeben) — bei Änderungen bitte Code und dieses Dokument gemeinsam anpassen.

## 1. Zielwerte (bei gleicher Stufe, Schwierigkeit „Wanderer")

| Ziel | Wert |
|---|---|
| Kleiner Gegner (trash) | 1–3 s |
| Elite | 12–20 s |
| Siegelwächter | 60–90 s |
| Hauptboss | 2,5–4 min |
| Treffer eines normalen Nahkämpfers | 4–7 % der LP des Vernichters, 7–12 % der Arkanistin (nach Rüstung) |
| Ultimate | etwa alle 45–60 s Kampfzeit |
| Expedition | 15–30 min |

## 2. Schadensformel (`src/sim/combat/damage.ts`)

```
Treffer  = Angriffskraft × coeff                      Angriffskraft = Stat weaponDamage
         × (1 + power + Σ passende dmg_*)             passend: Schadenstyp, melee/ranged/spell/aoe, basic/skill/
         × Π more                                               ultimate, dot, vsElite, vsBoss, vsStatus
         × (1,5 + critDamage)        bei Krit
         × Status-Interaktionen      (z. B. Zersplittern ×1,5, Todesstoß ×1,4, Leitfähig ×1,3)
         × 100 / (100 + armor)       nur physisch
         × (1 − Resistenz)           Kappe 75 %
         × damageTaken               (1 + Σadd/inc) × Π more, Untergrenze 5 %
```

Kappen: Abklingzeitreduktion 60 %, Ausweichen 50 %, Resistenzen 75 %, Kontrollresistenz 90 %.

## 3. Spieler

### 3.1 Klassenwerte (`src/data/content/classes/*.ts`)

| | Vernichter | Arkanistin |
|---|---|---|
| LP Stufe 1 / je Stufe | 220 / +22 | 150 / +15 |
| Rüstung Stufe 1 / je Stufe | 30 / +2,5 | 12 / +1,2 |
| Angriffskraft (ohne Waffe) | 12 / +1,2 | 12 / +1,2 |
| Kritische Trefferchance | 5 % | 7 % |
| LP-Regeneration | 1,0/s (+0,12) | 0,6/s (+0,08) |
| Ressource | Wut 0–100, startet leer, +8 je Grundangriffstreffer, +4 bei erlittenem Treffer, −4/s außerhalb des Kampfes | Mana 0–100, startet voll, +7/s, +2 je Grundangriffstreffer, +4 je Kill |
| Tempo | 6 m/s | 6 m/s |
| Dash | 5,5 m, 2 Aufladungen, 5 s | Teleport 6 m, 2 Aufladungen, 6 s |
| Tränke | 3 je Expedition, 35 % LP, 8 s Abklingzeit (Standard, falls der Trank keine Effekte definiert) | wie links |

Stufe 60: Vernichter 1518 LP / 177 Rüstung / 83 Angriffskraft, Arkanistin 1035 LP / 83 Rüstung / 83 Angriffskraft
(jeweils ohne Ausrüstung und Talente).

### 3.2 Erwartete Waffen und Verstärkungen (Vorgabe für Items/Talente)

Die Gegnerkurve (Abschnitt 4) ist auf folgende Annahmen abgestimmt:

- **Waffe:** implizit `weaponDamage add ≈ 8 + 2,75 × (Itemstufe − 1)` → 8 auf Stufe 1, ≈ 88 auf Stufe 30, ≈ 170 auf
  Stufe 60. Gesamte Angriffskraft damit 20 / 135 / 253.
- **Verstärkungsfaktor M(L)** aus Talenten, Affixen, Krit, Sets, Artefakten: `M ≈ 1 + 0,022 × (L − 1)` →
  ×1,2 auf Stufe 10, ×1,6 auf Stufe 30, ×2,3 auf Stufe 60. Builds dürfen darüber liegen, sollten M aber nicht um
  mehr als etwa das 1,5-Fache übertreffen.
- **Lebenspunkte:** Ausrüstung/Talente bringen bis Stufe 60 etwa +80 % LP und deutlich mehr Rüstung/Resistenzen.

### 3.3 Gemessener Grundschaden (Trainingspuppe, 40 s, nur Waffe nach 3.2, keine Talente)

Rotation: Grundangriff gehalten, Fähigkeiten reihum, sobald bereit.

| Stufe | Vernichter (Großschwert) | Arkanistin (Zauberstab) |
|---|---|---|
| 1 | 45 SPS | 54 SPS |
| 10 | 124 | 151 |
| 20 | 212 | 258 |
| 30 | 300 | 365 |
| 45 | 432 | 526 |
| 60 | 564 | 687 |

Grundangriffe liegen bei ≈ 2,3–2,4 × Angriffskraft pro Sekunde (Großschwert 0,9 / 0,95 / 1,5 in 0,46 s je Hieb;
Zauberstab 0,7 in 0,30 s; Hammer langsamer und wuchtiger, Doppelaxt schneller mit Blutung; Runenbuch Fläche,
Magierstab durchschlagend). Der Vernichter trifft dabei meist mehrere Gegner.

### 3.4 Ultimate, Seelenenergie, Wiederbelebung

- **Ultimate-Ladung** (0–100): je direktem Treffer `0,8 × min(3, Schaden / Angriffskraft)`, je erlittenem Schaden
  `25 × (LP-Verlust / max. LP)`; beides × (1 + `ultCharge`). Kosten 100. Treffer laden zusammen höchstens 2 Punkte je
  Sekunde (bis zu 8 Punkte sammeln sich zwischen Treffern an), damit viele Ziele das Ultimate nicht vervielfachen:
  Dauerkampf füllt die Leiste in 45–60 s. Treffer des Ultimates selbst laden nicht.
- **Prozentschaden** (`tickPctMaxHp`): wächst nicht mit den Boni des Angreifers; Wächter nehmen ¼, Bosse ⅒.
- **Beschwörungen** bleiben beim Raumwechsel zurück (außer mit „Marsch der Untoten“); ihre Fähigkeiten sind im neuen
  Raum sofort bereit.
- **Seelenenergie** (0–100, geteilt): Kill 2 · Elite 8 · Siegelwächter 15 · Boss 30 (solo ×1,5) · Synergie laut
  `SynergyDef.soulEnergy` (4–8) · Nähe 0,5/s (beide im Kampf, ≤ 8 m) · Seelenkugel 5. Alles × (1 + höchstes
  `soulGain`). Seelenakte kosten 30–80, Resonanz-Fenster 2 s, der zweite Akt kostet die Hälfte.
- **Wiederbelebung:** 30 s Ausbluten, Kriechen 25 % Tempo, Kanal 3 s (÷ (1 + `reviveSpeed`)) in 2 m, 2 Seelenfunken
  je Expedition, Rückkehr mit 40 % LP und 2 s Unverwundbarkeit. Solo: ein „Letzter Funke" (1,5 s) je Run.
- **Kugeln:** Lebenskugel 15 % LP, Aufsammelradius 1,6 m × (1 + `pickupRadius`).

## 4. Gegner-Skalierung (`src/sim/enemies/scaling.ts`)

`EnemyDef.hp` / `damage` sind Werte auf Gegnerstufe 1.

```
LP      = hp     × (1 + 0,16 × (L − 1)) × 1,022^(L − 1) × Schwierigkeit.enemyHp  × (2 Spieler: 1,6) × Rang
          Rang: Elite 9 · Wächter / Boss 1 · normale Gegner 0,86 (NORMAL_HP_MUL)
Schaden = damage × (1 + 0,10 × (L − 1)) × 1,02^(L − 1)  × Schwierigkeit.enemyDmg × (Elite: 1,25)
Rüstung = armor  × (1 + 0,02 × (L − 1))
EP      = xp     × (1 + 0,12 × (L − 1)) × Schwierigkeit.xpMul × (Elite: 4)
L       = Expeditionsstufe + Schwierigkeit.enemyLevelBonus
```

| Stufe | LP-Faktor | Schadens-Faktor |
|---|---|---|
| 1 | 1,0 | 1,0 |
| 10 | 3,0 | 2,3 |
| 20 | 6,1 | 4,2 |
| 30 | 10,6 | 6,9 |
| 45 | 20,9 | 12,9 |
| 60 | 37,7 | 22,2 |

Elite-Affixe (`hpMul`, `dmgMul`, `speedMul`) und Expeditions-Modifikatoren (`enemyHpMul` …) multiplizieren
zusätzlich. Standard-Kontrollresistenz: Boss 60 %, Siegelwächter 40 %, Elite 20 %.

### 4.1 Empfohlene Basiswerte je Kategorie (Stufe 1)

| Kategorie | LP | Schaden je Treffer | Tempo | Rüstung |
|---|---|---|---|---|
| swarmer | 30–40 | 6–8 | 4,5–5,5 | 0 |
| melee | 60–80 | 10–12 | 3,4–4 | 10 |
| ranged | 45–55 | 8–10 | 3–3,5 | 0 |
| caster | 50–60 | 12–16 (Fläche, gut angesagt) | 3 | 0 |
| armored | 100–120 | 12–14 | 2,8–3,2 | 60 |
| assassin | 55–65 | 14–18 | 5–6 | 0 |
| brute | 150–200 | 18–24 | 2,6–3 | 20 |
| summoner / support | 60–70 | 6–8 | 3 | 0 |
| bomber | 35–45 | 20–26 (Explosion) | 4,5 | 0 |
| miniboss (Siegelwächter) | 2000–2800 | 16–28 | 3–4 | 20–40 |
| boss | 6500–8000 | 20–40 | 2,5–4 | 20–50 |

Die Werte für Siegelwächter und Boss sind an der Flüsterwald-Kampagne gemessen (Abschnitt 7: Dornenkönigin 2000, Hohler Ritter 2300,
Waldhüter 6800). Die späteren Gebiete stehen noch auf den alten Richtwerten (2800–4500 / 8000–12000) und sind nicht nachgemessen.

Prozent-Heilung durch Gegner (`heal_allies`): normale Gegner voller Anteil, Elite 15 % davon, Siegelwächter und Boss 10 % davon — sonst
heilt ein einziges Irrlicht einen Elite-Gegner schneller, als ein Spieler auf Stufe 1 Schaden macht.

Referenzgegner im Kern: `core_husk` (70 LP, 11 Schaden, Hieb mit 0,5 s Ansage), `core_spitter` (50 LP, 9 Schaden,
Schuss mit 0,6 s Ansage, Projektil 11 m/s).

### 4.2 Kontrolle der Zielwerte

Rohwerte aus 3.3 gegen `LP 70` (trash), `70 × 9` (Elite) und `8000` (Boss), ein Spieler:

| Stufe | trash roh | Elite roh | Boss roh | mit M(L): trash / Elite / Boss |
|---|---|---|---|---|
| 1 | 1,3–1,6 s | 11,6–14,1 s | 2,5–3,0 min | 1,3–1,6 s / 12–14 s / 2,5–3,0 min |
| 10 | 1,4–1,7 s | 12,4–15,1 s | 2,6–3,2 min | 1,2–1,4 s / 10–13 s / 2,2–2,7 min |
| 30 | 2,0–2,5 s | 18,3–22,3 s | 3,9–4,7 min | 1,3–1,6 s / 11–14 s / 2,4–2,9 min |
| 60 | 3,8–4,7 s | 34,6–42,1 s | 7,3–8,9 min | 1,7–2,0 s / 15–18 s / 3,2–3,9 min |

(Spanne: Arkanistin – Vernichter.) Zu zweit steigen die Gegner-LP um 60 %, der Gruppenschaden aber um 100 % plus
Synergien — Kämpfe sind dann etwa 20–25 % kürzer. Einkommender Schaden: ein `melee`-Treffer (11) kostet den
Vernichter auf Stufe 1 ≈ 3,8 % (nach Rüstung), auf Stufe 60 ohne Ausrüstung ≈ 5,8 %; die Arkanistin ≈ 6,5 % bzw.
≈ 12,9 %.

Die Zeile „trash" rechnet mit `hp` ohne den Rang-Faktor 0,86; die gemessenen Zeiten stehen in 4.3.

### 4.3 Gemessene Zeit bis zum Tod, Stufe 1–5 (Startausrüstung)

Bot mit Startausrüstung und gewöhnlicher Waffe der Stufe (keine Talente), Trainingshalle, KI an, Start 6 m entfernt, Mittel aus 5 festen Seeds;
Zeit vom ersten Treffer bis zum Tod / direkte Treffer. Werkzeug: `tests/unit/sim/feel/kit.ts` (`fight`), Grenzen: `feel/tempo.test.ts`.
„Vorher" = Stand vor dem Kampfgefühl-Durchgang.

| Gegner (nur Grundangriff) | Vernichter St. 1 vorher → jetzt | St. 5 vorher → jetzt | Arkanistin St. 1 vorher → jetzt | St. 5 vorher → jetzt |
|---|---|---|---|---|
| Dornling (swarmer) | 0,47 s / 2,0 → 0,47 s / 2,0 | 0,47 / 2,0 → 0,47 / 2,0 | 0,57 / 3,0 → 0,59 / 3,0 | 0,57 / 3,8 → 0,59 / 3,8 |
| Moderwolf (melee) | 1,31 / 3,8 → **0,93 / 3,0** | 1,31 / 3,8 → 1,31 / 3,8 | 1,69 / 6,2 → 1,94 / 6,8 | 2,03 / 7,2 → 2,16 / 8,0 |
| Sporenschütze (ranged) | 0,93 / 3,0 → 0,93 / 3,0 | 0,93 / 3,0 → 0,93 / 3,0 | 0,78 / 4,8 → 0,79 / 4,8 | 0,83 / 5,0 → 0,85 / 5,0 |
| Borkenwächter (armored, Deckung) | 12,4 / 27,6 → **3,7 / 9,0** | 14,6 / 32,2 → **4,6 / 10,8** | 6,2 / 30,2 → **3,1 / 15,0** | 7,3 / 35,8 → **3,3 / 16,6** |
| Rudel 4 Dornlinge + 2 Wölfe | 2,66 → 2,02 s | 2,66 → 2,70 s | 5,03 → 5,23 s | 5,69 → 6,22 s |
| dasselbe Rudel mit Skills | 2,62 → 2,55 s | 3,01 → 2,85 s | 2,07 → 1,91 s | 2,74 → 2,22 s |
| Elite-Moderwolf, mit Skills | 12,7 → 12,2 s | 14,4 → 13,7 s | 10,3 → 10,6 s | 11,8 → 12,4 s |
| Elite-Moderwolf, zu zweit | 10,1 → 9,1 s | 11,3 → 9,8 s | 9,1 → 8,5 s | 10,9 → 9,6 s |

Dornenkönigin (Siegelwächter), Stufe 5, mit Skills: Vernichter 79 → 82 s, Arkanistin 62 → 71 s.

Was sich geändert hat: `NORMAL_HP_MUL` 0,86 und die brechbare Deckung der Schildträger. Zwischen beiden Messungen hat die Klassenarbeit
auch die Werte der Fähigkeiten verändert (Arkanistin: Zauberstab 0,66 → 0,55 je Geschoss, also 17 % weniger) — die längeren Zeiten der Arkanistin mit
Grundangriffen kommen daher, nicht aus dem Kern. „3–4 Treffer" gilt für mittlere und schwere Waffen; leichte Waffen brauchen mehr, dafür
schnellere Treffer. Weil einzelne Gegner schneller fallen, muss das Tempo der Räume über größere, überlappende Gruppen kommen
(`src/sim/expedition/encounter.ts`).

## 5. Status-Richtwerte (`src/data/content/core/statuses.ts`)

| Status | Wirkung |
|---|---|
| Brennen | 0,10 × Angriffskraft je 0,5 s und Stapel, 4 s, max. 5 |
| Gift | 0,09 × Angriffskraft je 1 s und Stapel, 6 s, max. 10 |
| Blutung | 0,09 × Angriffskraft je 0,5 s und Wunde, 5 s je Wunde, max. 5 |
| Seelenfäule | 1 % max. LP + 0,04 × Angriffskraft je 1 s, −25 % Heilung je Stapel, max. 3 |
| Leerenberührt | 0,6 % max. LP je 1 s, −5 % alle Resistenzen je Stapel, max. 5 |
| Unterkühlung | −8 % Tempo, −6 % Angriffstempo je Stapel; 5. Stapel friert ein |
| Einfrieren / Betäubung / Verwurzelung / Furcht | 2 s / 1,5 s / 2 s / 2 s; danach 5 / 3 / 2 / 5 s immun |
| Fluch / Verwundbar / Todesmal | +12 % / +20 % / +8 % erlittener Schaden |
| Schwäche | −25 % verursachter Schaden |
| Hast / Macht / Raserei | +25 % Tempo, +20 % Angriffs-/Zaubertempo / +10 % Schaden je Stapel (3) / ×1,25 Schaden, +20 % Angriffstempo, +10 % erlittener Schaden |
| Bollwerk | −12 % erlittener Schaden und +15 % Rüstung je Stapel (3) |
| Regeneration | 2,5 % max. LP je 1 s, 6 s |
| Barriere | blockt 1 direkten Treffer je Stapel (3) |
| Dornen | 0,6 × Angriffskraft an Nahkampfangreifer |

DoTs von Prozentanteilen wirken bei Bossen nur zu einem Zehntel. Kontrollresistenz verkürzt Kontrolleffekte.

## 6. Synergien und Seelenakte

Synergien verursachen 1,2–3,5 × Angriffskraft Flächenschaden bei 1,5–8 s interner Abklingzeit und geben 4–8
Seelenenergie; Solo-Reaktionen wirken mit 50–60 %. Seelenakte: Seelenstoß 2,5 × (Resonanz: beide, doppelt,
1,5 s Betäubung), Synchronschlag 4 × je Spieler, Doppelte Explosion 3 × je Position, Seelenbarriere 30 % LP-Schild,
Vereinte Macht +30 % Schaden für 10 s, Seelenübertragung 30 % eigene LP für eine Wiederbelebung ohne Funken.

## 7. Expeditionen: Raumbudget und gemessene Kampagne

Wellen (`src/sim/expedition/encounter.ts`, `rooms.ts`): Grundbudget je Welle `min(64, 25 + 3 × Ebene)`; Kampfräume 3 Wellen, ab Ebene 4
vier; Elite-Räume 3; Hinterhalt an der Schatztruhe 2. `StoryExpeditionDef.layers` zählt die Ebenen **zwischen** Start und Finale, eine
Expedition hat also `layers + 2` Räume. Die Gegnerstufe steigt innerhalb einer Expedition in drei Schritten um höchstens 2
(`RUN_LEVEL_STEPS`), unabhängig von der Länge der Karte.

Messung: `tests/integration/sim-campaign.test.ts` (Bots aus `campaign-kit.ts`), Schwierigkeit „Wanderer", Start auf Stufe 1, nur Ausrüstung und
Punkte, die die Kampagne selbst hergibt, 0,28 s Reaktionszeit, Dialoge werden gelesen. Vier Seeds (101, 202, 303, 404) je Gruppe;
Dauer und Finale nur aus gewonnenen Versuchen. „LP-Balken" = erlittener Schaden im Finalraum in vollen Lebensbalken, bei zwei Spielern zusammen.

| Gruppe | Expedition | beim 1. Versuch | höchstens Versuche | Dauer | Kampf im Finale | LP-Balken im Finale |
|---|---|---|---|---|---|---|
| Vernichter | 1 | 2 von 4 | 2 | 7,6–8,6 min | 63–113 s | 0,9–2,6 |
| Vernichter | 2 | 4 von 4 | 1 | 8,3–10,7 min | 83–135 s | 0,4–1,3 |
| Vernichter | 3 | 2 von 4 | 3 | 12,0–18,1 min | 231–333 s | 2,6–4,4 |
| Arkanistin | 1 | 4 von 4 | 1 | 6,9–8,3 min | 54–62 s | 1,5–2,0 |
| Arkanistin | 2 | 4 von 4 | 1 | 8,1–10,3 min | 67–73 s | 0,4–0,7 |
| Arkanistin | 3 | 2 von 4 | 4 | 13,0–16,7 min | 154–216 s | 1,6–3,6 |
| beide | 1 | 4 von 4 | 1 | 6,8–9,0 min | 54–78 s | 1,6–2,6 |
| beide | 2 | 4 von 4 | 1 | 8,2–9,9 min | 65–77 s | 0,4–0,8 |
| beide | 3 | 1 von 4 | 2 | 11,0–14,2 min | 134–222 s | 2,2–4,9 |

| Raumtyp (Mittel) | Vernichter: Zeit / LP-Balken | Arkanistin | beide (je Spieler) |
|---|---|---|---|
| combat | 63 s / 0,22 | 62 s / 0,17 | 63 s / 0,16 |
| elite | 90 s / 0,29 | 91 s / 0,26 | 68 s / 0,10 |
| challenge | 53 s / 0,12 | 57 s / 0,55 | 47 s / 0,06 |
| treasure | 9 s / 0,03 | 10 s / 0,01 | 9 s / 0,01 |
| miniboss (mit Zwischensequenzen) | 154 s / 1,67 | 121 s / 1,17 | 124 s / 0,68 |
| boss (mit Zwischensequenzen) | 414 s / 3,92 | 313 s / 3,16 | 337 s / 2,54 |
| story | 58 s | 58 s | 53 s |
| start | 32 s | 32 s | 32 s |
| shrine, merchant, rest, event | 4–7 s | 5–7 s | 5–7 s |

Was daraus folgt:

- **Die Expeditionen 1 und 2 sind für Bots kürzer als der Zielwert** (7–11 statt 15–30 min), nur Expedition 3 liegt nahe daran. Die Bots verbringen
  in Schreinen, bei Händlern und an Rastplätzen nur Sekunden und laufen immer den kürzesten Weg. Wie lange echte Spieler brauchen, ist
  **nicht gemessen**. Reicht es ihnen nicht, sind mehr Ebenen (`layers`) der richtige Hebel, nicht zähere Gegner.
- Der Waldhüter ist mit dem Vernichter allein am längsten (bis 333 s statt höchstens 240 s) und zu zweit die größte Hürde (1 von 4 beim ersten Versuch).
