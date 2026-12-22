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
| Treffer eines normalen Nahkämpfers | 3–5 % der LP des Vernichters, 6–12 % der Arkanistin (nach Rüstung) |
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

| | Vernichter | Arkanistin | Schatten | Druidin | Paladin | Nekromant |
|---|---|---|---|---|---|---|
| LP Stufe 1 / je Stufe | 250 / +25 | 170 / +17 | 205 / +20 | 175 / +17,5 | 240 / +24 | 172 / +17 |
| Rüstung Stufe 1 / je Stufe | 36 / +3 | 12 / +1,2 | 22 / +1,6 | 16 / +1,4 | 34 / +2,6 | 14 / +1,3 |
| LP-Regeneration je s | 1,8 (+0,18) | 1,0 (+0,08) | 1,4 (+0,09) | 0,8 (+0,1) | 1,1 (+0,12) | 0,7 (+0,08) |
| Kritische Trefferchance | 5 % | 7 % | 8 % | 5 % | 5 % | 5 % |
| Besonderes | Rüstungsdurchdringung 25–50 % | Reichweite | 10 % Ausweichen | Heilung | 5 % alle Resistenzen | Diener als Puffer |
| Stufe 60: LP / Rüstung | 1725 / 213 | 1173 / 83 | 1385 / 116 | 1208 / 99 | 1656 / 187 | 1175 / 91 |

Alle Klassen: Angriffskraft ohne Waffe 12 (+1,2), Tempo 6 m/s, 3 Tränke je Expedition (35 % LP, 8 s Abklingzeit, falls der Trank keine
Effekte definiert). Ressourcen und Dashes der ersten beiden Klassen: Wut 0–100, startet leer, +8 je Grundangriffstreffer, +4 bei
erlittenem Treffer, −4/s außerhalb des Kampfes, Dash 5,5 m mit 2 Aufladungen (5 s); Mana 0–100, startet voll, +7/s, +2 je
Grundangriffstreffer, +4 je Kill, Teleport 6 m mit 2 Aufladungen (6 s). Die übrigen stehen in `docs/classes/*.md`. Stufe-60-Werte
(jeweils ohne Ausrüstung und Talente).

### 3.2 Erwartete Waffen und Verstärkungen (Vorgabe für Items/Talente)

Die Gegnerkurve (Abschnitt 4) ist auf folgende Annahmen abgestimmt:

- **Waffe:** implizit `weaponDamage add ≈ 8 + 2,75 × (Itemstufe − 1)` → 8 auf Stufe 1, ≈ 88 auf Stufe 30, ≈ 170 auf
  Stufe 60. Gesamte Angriffskraft damit 20 / 135 / 253.
- **Verstärkungsfaktor M(L)** aus Talenten, Affixen, Krit, Sets, Artefakten: `M ≈ 1 + 0,022 × (L − 1)` →
  ×1,2 auf Stufe 10, ×1,6 auf Stufe 30, ×2,3 auf Stufe 60. Builds dürfen darüber liegen, sollten M aber nicht um
  mehr als etwa das 1,5-Fache übertreffen.
- **Lebenspunkte:** Ausrüstung/Talente bringen bis Stufe 60 etwa +80 % LP und deutlich mehr Rüstung/Resistenzen.

### 3.3 Gemessener Grundschaden (Trainingspuppe, 60 s, Ausrüstung nach 3.2, keine Talente)

Rotation: Grundangriff gehalten, Startfähigkeiten reihum, sobald bereit; Ultimate der ersten Spezialisierung ab Stufe 12. Waffe =
Startwaffe der Klasse **mit** dem Faktor ihrer Familie und dem zweiten Grundwert (`items/bases.ts`). Die Puppe ist ein ungepanzerter
Boss. Schaden pro Sekunde auf ein Ziel / auf fünf Ziele zusammen:

| Stufe | Vernichter | Arkanistin | Schatten | Druidin | Paladin | Nekromant |
|---|---|---|---|---|---|---|
| 1 | 60 / 194 | 57 / 98 | 68 / 102 | 62 / 95 | 57 / 194 | 65 / 154 |
| 10 | 201 / 650 | 184 / 315 | 213 / 324 | 199 / 305 | 193 / 654 | 215 / 513 |
| 18 | 371 / 1230 | 348 / 672 | 379 / 623 | 369 / 687 | 354 / 1219 | 396 / 988 |
| 30 | 673 / 2232 | 630 / 1217 | 716 / 1169 | 664 / 1241 | 647 / 2223 | 724 / 1797 |
| 60 | 1716 / 5685 | 1632 / 3128 | 1809 / 2988 | 1689 / 3174 | 1667 / 5703 | 1912 / 4630 |

Der Vorsprung der Nahkämpfer auf der Puppengruppe verschwindet im echten Kampf: Ein Rudel aus acht kleinen Gegnern räumt jede Klasse
auf Stufe 1, 10 und 18 in 4,6–6,7 s ab, weil Gegner sterben, ausweichen und nicht dicht beieinander stehen.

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
  Portal-Stufe 3 und 5 und die Funken-Talente geben zu zweit wie allein je einen mehr.
- **Kugeln:** Lebenskugel 15 % LP, Aufsammelradius 1,6 m × (1 + `pickupRadius`).

### 3.5 Klassenvergleich (Messung und Band)

**Regel:** Bei gleicher Stufe und Ausrüstung töten alle Klassen einen Boss in derselben Zeit ±15 %. Gesichert durch
`tests/unit/sim/ai/class-balance.test.ts` (Stufe 1 und 18, 4 Seeds; `BALANCE_SEEDS=12` misst die Stufen 1, 10 und 18 und druckt die
Tabelle). Bots: `BossBot` (weicht angesagten Flächen aus, **nicht** Geschossen), runde Arena, Ausrüstung nach 3.2, keine Talente, 12
Seeds. Der Waldhüter kämpft hier **ohne Resistenzen**, weil seine Naturresistenz sonst einzelne Klassen trifft. Zeiten in Sekunden:

| Ziel, Stufe 1 / 10 / 18 | Vernichter | Arkanistin | Schatten | Druidin | Paladin | Nekromant |
|---|---|---|---|---|---|---|
| Elite-Moderwolf | 12 / 11 / 11 | 14 / 12 / 13 | 11 / 10 / 10 | 13 / 12 / 12 | 13 / 10 / 10 | 12 / 11 / 11 |
| Dornenkönigin | 45 / 40 / 40 | 47 / 45 / 39 | 41 / 40 / 39 | 46 / 44 / 41 | 44 / 42 / 41 | 48 / 44 / 44 |
| Hohler Ritter | 84 / 71 / 78 | 60 / 57 / 56 | 81 / 76 / 74 | 73 / 64 / 65 | 87 / 81 / 82 | 106 / 99 / 105 |
| **Waldhüter (Boss)** | **216 / 203 / 204** | **192 / 192 / 170** | **192 / 179 / 194** | **190 / 183 / 180** | **225 / 203 / 198** | **215 / 197 / 194** |
| Abweichung vom Mittel | +5 / +5 / +7 % | −6 / 0 / −11 % | −6 / −7 / +2 % | −7 / −5 / −5 % | +10 / +5 / +4 % | +5 / +2 / +2 % |
| Boss vorher | 281 / 266 / 253 | 195 / 193 / 176 | 192 / 164 / 187 | 191 / 182 / 156 | 210 / 194 / 198 | 213 / 201 / 201 |
| Schaden genommen (LP-Balken) | 3,4 / 3,6 / 3,4 | 5,5 / 6,3 / 5,5 | 4,2 / 3,8 / 4,3 | 5,4 / 6,0 / 5,5 | 4,9 / 4,0 / 4,2 | 4,5 / 4,2 / 3,8 |
| Boss allein gewonnen (höchstens ein Sturz, von 12) | 12 / 11 / 11 | 4 / 0 / 2 | 9 / 8 / 6 | 12 / 11 / 12 | 11 / 12 / 12 | 9 / 12 / 11 |

„Vorher" stammt aus 8 Seeds. Die niedrigen Siegzahlen der Arkanistin (und zum Teil des Schattens) liegen vor allem daran, dass dieser
Bot Geschosse und Giftwolken nicht meidet; mit dem Kampagnen-Bot gewinnt sie (Abschnitt 7). Mit den Talenten der Bots bleibt das Band
auf Stufe 18 bestehen (−14 % Druidin bis +14 % Paladin, 136–180 s: Druidin, Schatten und Arkanistin liegen dann knapp unter 2,5 min).
Ohne Talente: Stufe 30 −11 bis +9 %, Stufe 60 −15 % (Arkanistin) bis +14 % (Vernichter) bei 6 Seeds, also am Rand.

**Zu zweit** gegen denselben Boss (je 8 Seeds, Stufe 1 / 10 / 18; „gewonnen" = höchstens ein Sturz, strenger als die Koop-Regel;
letzte Spalte: Expedition 1 mit den Regeln des Spiels):

| Paar | Zeit in s | gewonnen von 8 | Expedition 1, erster Versuch |
|---|---|---|---|
| Vernichter + Arkanistin | 154 / 143 / 127 | 6 / 4 / 4 | 8 von 8 |
| Vernichter + Druidin | 175 / 160 / 146 | 8 / 8 / 6 | 8 von 8 |
| Paladin + Schatten | 170 / 149 / 159 | 7 / 5 / 8 | 7 von 8 |
| Nekromant + Arkanistin | 148 / 138 / 121 | 4 / 5 / 4 | 8 von 8 |
| Schatten + Druidin | 158 / 153 / 142 | 7 / 7 / 7 | 8 von 8 |
| Paladin + Nekromant | 153 / 130 / 135 | 8 / 8 / 8 | 8 von 8 |

**Erste Expedition allein, vorsichtiger Anfänger** (`BEGINNER` in `campaign-kit.ts`: 0,45 s Reaktion, schaut viermal seltener auf die
Fähigkeiten), 60 frische Seeds, erster Versuch: Vernichter 57, Arkanistin 59, Schatten 55, Druidin 60, Paladin 60, Nekromant 56. Vorher
(12 Seeds): 7, 11, 8, 12, 12, 12. „Anfänger" ist eine Annahme, kein Spieltest mit Menschen.

**Was geändert wurde und warum**

- **Vernichter:** Sein Schaden ist rein physisch, und Rüstung wächst mit der Stufe; mehr Schaden allein hätte Elites zu schnell getötet
  und den Rückstand auf hohen Stufen nicht behoben. Darum **ignorieren seine Waffen Rüstung** (Großschwert 35 %, Hammer 50 %, Axt 25 %,
  Zerschmetterer 40 %, Wirbelsturm 35 %, Weltenspalter 40 %). Großschwert 1 / 1,05 / 1,95, Zerschmetterer 2,8, Wirbelsturm 0,58. Mehr LP,
  Rüstung und Regeneration; Kriegsschrei schwächt 8 statt 5 s. Blutdurst 2,6 → 2,3 und Todesurteil 3 → 2,6, weil der Seelenrichter sonst
  Elites auf Stufe 20 in unter 6 s tötet.
- **Schatten:** Schattenschritt 1,6 → 1,4, Sprengbolzen 1,5 / 0,6 → 1,3 / 0,5, Dolch-Abschluss 0,9 → 0,85; dafür LP 205, Rüstung 22,
  Ausweichen 10 %, Regeneration 1,4.
- **Paladin:** Hammer 0,85 / 1,5 → 0,8 / 1,4. **Druidin:** Samenschuss 0,7 → 0,63, Wolf 0,4 → 0,46, Dornenspeere von Zorn des Waldes
  0,75 → 0,6. **Nekromant:** Sensenhieb 0,5 / 0,9 → 0,53 / 0,98, Seelenraub heilt 6 statt 4 %, LP 172. **Arkanistin:** nur LP und
  Regeneration.

**Offen, weil es an den Gegnern liegt:** Die Dornenkönigin fällt bei jeder Klasse unter 60 s, zu zweit in etwa 33 s. Elite-Wölfe liegen
ab Stufe 10 bei 10–13 s statt 12–20 s. Beim Hohlen Ritter streuen die Klassen um −27 bis +37 %, beim Nekromanten am langsamsten. Die Druidin
leidet im Flüsterwald unter der Naturresistenz des Gebiets.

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

Rohwerte der ersten Messung (nur Vernichter 45–564 und Arkanistin 54–687 SPS, vor dem Klassenabgleich aus 3.5) gegen `LP 70` (trash), `70 × 9` (Elite) und `8000` (Boss), ein Spieler:

| Stufe | trash roh | Elite roh | Boss roh | mit M(L): trash / Elite / Boss |
|---|---|---|---|---|
| 1 | 1,3–1,6 s | 11,6–14,1 s | 2,5–3,0 min | 1,3–1,6 s / 12–14 s / 2,5–3,0 min |
| 10 | 1,4–1,7 s | 12,4–15,1 s | 2,6–3,2 min | 1,2–1,4 s / 10–13 s / 2,2–2,7 min |
| 30 | 2,0–2,5 s | 18,3–22,3 s | 3,9–4,7 min | 1,3–1,6 s / 11–14 s / 2,4–2,9 min |
| 60 | 3,8–4,7 s | 34,6–42,1 s | 7,3–8,9 min | 1,7–2,0 s / 15–18 s / 3,2–3,9 min |

(Spanne: Arkanistin – Vernichter.) Zu zweit steigen die Gegner-LP um 60 %, der Gruppenschaden aber um 100 % plus
Synergien — Kämpfe sind dann etwa 20–25 % kürzer. Einkommender Schaden: ein `melee`-Treffer (11) kostet den
Vernichter auf Stufe 1 ≈ 3,2 % (nach Rüstung), auf Stufe 60 ohne Ausrüstung ≈ 4,5 %; die Arkanistin ≈ 5,8 % bzw.
≈ 11,4 %.

Die Zeile „trash" rechnet mit `hp` ohne den Rang-Faktor 0,86; die gemessenen Zeiten stehen in 4.3.

### 4.3 Gemessene Zeit bis zum Tod, Stufe 1–5 (Startausrüstung)

Bot mit Startausrüstung und gewöhnlicher Waffe der Stufe (keine Talente), Trainingshalle, KI an, Start 6 m entfernt, Mittel aus 5 festen Seeds;
Zeit vom ersten Treffer bis zum Tod / direkte Treffer. Werkzeug: `tests/unit/sim/feel/kit.ts` (`fight`), Grenzen: `feel/tempo.test.ts`.
„Vorher" = Stand vor dem Kampfgefühl-Durchgang. Beide Spalten sind **vor** dem Klassenabgleich (3.5) gemessen; seither ist der Vernichter schneller.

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

### 7.1 Länge der 21 Story-Expeditionen

Zielwert für Menschen: 15 bis 30 Minuten. Messung vom 22.12.2026 mit `tests/integration/expedition-length.test.ts` (nur auf Wunsch,
`EXPEDITION_REPORT=<Datei>`): „Wanderer", Stufe der Expedition, seltene Ausrüstung, alle Talentpunkte vergeben, Dialoge werden gelesen. Die Bots
sterben hier nicht, denn ein verlorener Lauf sagt nichts über die Länge. Allein (Vernichter) Seeds 101, 202, 303; zu zweit (Vernichter und
Arkanistin) Seeds 101, 202. Mittel in Minuten, in Klammern der kürzeste und der längste Lauf.

| Expedition | Räume | allein, vorher | allein, jetzt | zu zweit, vorher | zu zweit, jetzt | Kampf abgebrochen |
|---|---|---|---|---|---|---|
| `fw_exp1` | 10 → 12 | 7,7 | 10,0 (9,3–10,6) | 7,3 | 8,2 (7,7–8,6) | 0 von 5 |
| `fw_exp2` | 11 → 13 | 10,4 | 11,3 (10,8–12,2) | 8,9 | 9,9 (9,1–10,7) | 0 von 5 |
| `fw_exp3` | 12 → 13 | 15,2 | 14,5 (13,2–15,4) | 14,1 | 14,6 (14,1–15,0) | 0 von 5 |
| `al_exp1` | 10 → 12 | 11,0 | 13,1 (12,0–13,8) | 10,6 | 12,6 (10,2–15,0) | 0 von 5 |
| `al_exp2` | 12 | 13,8 | 12,4 (10,2–13,6) | 13,6 | 11,9 (11,3–12,4) | 0 von 5 |
| `al_exp3` | 13 | 19,2 | 18,5 (16,6–21,3) | 20,2 | 19,2 (17,3–21,2) | 1 von 5 |
| `vr_exp1` | 10 → 11 | 12,1 | 13,4 (12,2–14,4) | 10,0 | 12,2 (10,7–13,8) | 1 von 5 |
| `vr_exp2` | 12 | 15,3 | 14,0 (11,9–17,3) | 13,1 | 12,4 (12,2–12,7) | 1 von 5 |
| `vr_exp3` | 13 | 27,4 | 26,7 (23,7–30,2) | 19,0 | 17,9 (17,7–18,0) | 3 von 5 |
| `fk_exp1` | 10 | 16,9 | 16,9 (14,9–18,8) | 13,0 | 13,0 (12,8–13,2) | 3 von 5 |
| `fk_exp2` | 12 | 24,0 | 20,9 (14,8–28,8) | 11,4 | 11,6 (10,4–12,8) | 1 von 5 |
| `fk_exp3` | 13 | 27,1 | 25,5 (25,2–25,9) | 19,9 | 18,1 (18,1–18,1) | 1 von 3 |
| `vw_exp1` | 10 → 11 | 12,9 | 13,8 (11,0–17,2) | 10,1 | 10,8 (10,6–11,1) | 0 von 5 |
| `vw_exp2` | 12 | 16,4 | 14,8 (12,3–18,1) | 12,5 | 12,8 (12,5–13,0) | 1 von 5 |
| `vw_exp3` | 13 | 21,6 | 20,8 (18,9–22,7) | 19,3 | 17,6 (16,6–18,6) | 0 von 5 |
| `ab_exp1` | 10 → 11 | 13,0 | 13,0 (10,5–16,8) | 11,1 | 10,2 (9,9–10,5) | 0 von 5 |
| `ab_exp2` | 12 | 15,8 | 15,5 (13,1–18,6) | 10,7 | 13,6 (12,3–14,9) | 0 von 5 |
| `ab_exp3` | 13 | 21,9 | 21,2 (18,4–23,5) | 15,2 | 14,7 (13,7–15,7) | 1 von 5 |
| `fi_exp1` | 10 → 11 | 14,3 | 14,4 (10,2–16,8) | 10,2 | 11,1 (10,0–12,2) | 2 von 5 |
| `fi_exp2` | 12 | 21,1 | 20,3 (18,6–21,9) | 18,4 | 17,4 (16,7–18,1) | 5 von 5 |
| `fi_exp3` | 13 | 28,8 | 28,0 (21,6–34,6) | 25,7 | 24,9 (24,2–25,7) | 5 von 5 |

„Kampf abgebrochen": Läufe, in denen die Bots ein Finale nach 480 s (oder einen anderen Raum nach 300 s) nicht gelöst hatten; der Raum endete
dann von selbst. In diesen Läufen ist die Dauer eine Mindestangabe. „Vorher" heißt: vor den neuen Ebenen **und** vor der Regel unten, sonst
gleicher Stand bis auf Arbeiten anderer am selben Tag. Drei Läufe vorher und zwei jetzt
fehlen, weil die Bots stecken blieben (jetzt beide in `fk_exp3`: sie waren durch zerstörbare Eiswände in eine Seitenkammer gesprungen und schlugen
sie nicht gezielt ein). `fi_exp1` mit Seed 202 ging in beiden Messungen verloren (Vollstreckung durch den Seelenrichter) und ist mitgezählt.

- **Mehr Ebenen bekamen die kurzen:** Flüsterwald 1 bis 3, Aschelande 1 und die erste Expedition von Versunkenem Reich, Vergessener Wüste, Abgrund und
  Finsternis. Frostkrone und alle übrigen blieben, wie sie waren.
- **Abwechslung statt Füllung:** Kein Weg führt mehr durch drei gewöhnliche Kämpfe nacheinander (`varyFights` in `src/sim/expedition/map.ts`, Test
  `tests/unit/sim/expedition/length.test.ts`). Darum sind Expeditionen mit gleicher Raumzahl im Mittel etwas kürzer als vorher.
- **Menschen brauchen länger als Bots:** Bots bleiben in Schreinen, bei Händlern und an Rastplätzen etwa 5 s. Die Annahme „halb so lang noch einmal"
  ergibt allein 15 bis 42 und zu zweit 12 bis 37 Minuten. Sie ist **nicht mit echten Spielern gemessen**. Danach lägen zu zweit
  Flüsterwald 1 und 2 unter dem Ziel (12 und knapp 15 Minuten). Darüber lägen allein die dritten Expeditionen von Frostkrone, Versunkenem Reich und
  Finsternis (38 bis 42), knapp darüber (bis 32) `fk_exp2`, `fi_exp2`, `vw_exp3` und `ab_exp3`, zu zweit nur `fi_exp3` (37).
- Ist eine Expedition echten Spielern zu kurz oder zu lang, ist `layers` der Hebel, nicht die Zähigkeit der Gegner.

### 7.2 Kampagne im Flüsterwald mit ehrlicher Ausrüstung

Diese Tabelle stammt aus der Zeit **vor** den zusätzlichen Ebenen (10, 11, 12 statt heute 12, 13, 13 Räume). Mit den neuen Karten gewannen am 22.12.2026
(Seed 101) Vernichter, Arkanistin und beide zusammen alle drei Expeditionen: 9,5–12,0 min, 10,6–11,9 min und 12,3–14,9 min; die Arkanistin
brauchte für die dritte zwei Versuche.

Messung: `tests/integration/sim-campaign.test.ts` (Bots aus `campaign-kit.ts`), Schwierigkeit „Wanderer", Start auf Stufe 1, nur Ausrüstung und
Punkte, die die Kampagne selbst hergibt, 0,28 s Reaktionszeit, Dialoge werden gelesen. Vier Seeds (101, 202, 303, 404) je Gruppe;
Dauer und Finale nur aus gewonnenen Versuchen. „LP-Balken" = erlittener Schaden im Finalraum in vollen Lebensbalken, bei zwei Spielern zusammen.

| Gruppe | Expedition | beim 1. Versuch | höchstens Versuche | Dauer | Kampf im Finale | LP-Balken im Finale |
|---|---|---|---|---|---|---|
| Vernichter | 1 | 4 von 4 | 1 | 7,3–9,2 min | 60–102 s | 0,8–1,4 |
| Vernichter | 2 | 4 von 4 | 1 | 8,2–12,7 min | 94–136 s | 0,6–1,0 |
| Vernichter | 3 | 2 von 4 | 4 | 14,5–17,4 min | 234–304 s | 2,9–4,2 |
| Arkanistin | 1 | 4 von 4 | 1 | 6,8–10,9 min | 59–62 s | 0,9–2,1 |
| Arkanistin | 2 | 4 von 4 | 1 | 8,2–9,7 min | 58–69 s | 0,2–0,4 |
| Arkanistin | 3 | 2 von 4 | 2 | 12,2–15,7 min | 153–246 s | 1,9–4,4 |
| Schatten | 1 | 4 von 4 | 1 | 7,1–7,7 min | 57–84 s | 1,7–2,5 |
| Schatten | 2 | 4 von 4 | 1 | 8,1–10,8 min | 76–109 s | 0,2–1,1 |
| Schatten | 3 | 2 von 4 | 2 | 12,9–17,1 min | 215–286 s | 2,8–4,0 |
| Druidin | 1 | 4 von 4 | 1 | 7,1–9,0 min | 71–110 s | 1,1–1,7 |
| Druidin | 2 | 4 von 4 | 1 | 9,8–11,1 min | 92–174 s | 0,6–3,2 |
| Druidin | 3 | 2 von 4 | 2 | 16,6–18,3 min | 225–448 s | 2,5–7,9 |
| Paladin | 1 | 4 von 4 | 1 | 7,9–9,6 min | 84–97 s | 1,4–3,1 |
| Paladin | 2 | 4 von 4 | 1 | 9,4–11,4 min | 108–121 s | 0,6–1,6 |
| Paladin | 3 | 4 von 4 | 1 | 14,0–17,1 min | 237–262 s | 4,1–5,9 |
| Nekromant | 1 | 4 von 4 | 1 | 7,5–8,1 min | 81–97 s | 2,3–3,4 |
| Nekromant | 2 | 4 von 4 | 1 | 9,5–10,6 min | 115–144 s | 0,3–1,3 |
| Nekromant | 3 | 3 von 4 | 2 | 13,2–16,3 min | 234–284 s | 1,8–3,8 |
| beide (vor 3.5) | 1 | 4 von 4 | 1 | 6,8–9,0 min | 54–78 s | 1,6–2,6 |
| beide (vor 3.5) | 2 | 4 von 4 | 1 | 8,2–9,9 min | 65–77 s | 0,4–0,8 |
| beide (vor 3.5) | 3 | 1 von 4 | 2 | 11,0–14,2 min | 134–222 s | 2,2–4,9 |

Die folgende Tabelle stammt aus der Zeit vor dem Klassenabgleich (3.5).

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

- Der Waldhüter dauert allein meist länger als 240 s, am längsten mit der Druidin (bis 448 s, Naturresistenz), und ist mit jeder Klasse außer dem
  Paladin die eigentliche Hürde (2–3 von 4 beim ersten Versuch, der Vernichter brauchte einmal vier Versuche). Zu zweit gewannen die Bots vor dem
  Klassenabgleich 1 von 4 beim ersten Versuch; danach nicht neu gemessen.
