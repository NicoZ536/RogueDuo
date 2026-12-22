# Schatten — Klinge der Finsternis

Klassen-id `schatten`, Kürzel `sc`. Daten: `src/data/content/classes/schatten/**`, Selbsttest:
`tests/unit/data/classes/schatten.test.ts`. Stand: **vollständig verdrahtet** — Skripte in
`src/sim/scripts/schatten/**`, Verhaltenstests in `tests/unit/sim/classes/schatten/**`. Abschnitt 6 beschreibt das
umgesetzte Verhalten (Umsetzungsstand und Abweichungen in 6.0a), Abschnitt 7 die Messwerte. Für Spieler sichtbar wird
die Klasse erst mit der Freigabe in `src/data/playable.ts` (Lead).

## 1. Klassenfantasie und Spielmuster

Der Schatten gewinnt Kämpfe über Position und Timing: hinein, zuschlagen, verschwinden. Er hält wenig aus
(205 LP auf Stufe 1, +20 pro Stufe, 22 Rüstung +1,6, 1,4 LP/s; Angriffskraft 12 +1,2 wie alle Klassen), hat dafür 8 % kritische
Trefferchance, 10 % Ausweichen, zwei Dash-Aufladungen und eine Ressource, die aus Zeit **und** Treffern kommt.

- **Ressource Fokus:** 100 Maximum, 6 pro Sekunde, +2 pro Grundangriff mit Treffer, +12 pro Hinterhalt, startet
  jeden Raum voll, kein Verfall. Wer zuschlägt, hält seine Rotation durch; wer nur Fähigkeiten drückt, läuft leer. Fokus ist nie lange leer — die Frage ist nicht „habe ich Fokus", sondern „wofür gebe ich ihn *jetzt* aus".
- **Klassenpassiv Hinterhalt:** Nach einem Dash, beim Verlassen der Tarnung und mit Schattenschritt ist der nächste
  direkte Treffer innerhalb von 3 s ein *Hinterhalt*: garantiert kritisch, +20 % Schaden, +12 Fokus. Der Rhythmus der
  Klasse ist deshalb: **Dash/Tarnung → dicker Treffer → Kombo → wieder Dash**. Fast jeder Baum greift in diesen
  Rhythmus ein (stärker, häufiger, mit Zusatzeffekten).
- **Waffen** (Grundangriffe fühlen sich bewusst verschieden an):
  - *Dolche — Zwillingsstiche:* sehr schnell, 1,9 m, schmale Dreierkombo; der Abschlussstich lässt bluten.
  - *Katanas — Mondsichel:* langsamer, 2,7 m, 150°-Bogen trifft Gruppen; dritter Hieb ist ein Rundumschnitt mit
    +15 % kritischer Trefferchance.
  - *Armbrust — Bolzenschuss:* 13 m, durchschlägt einen Gegner; jeder 4. Schuss ist ein Explosionsbolzen
    (Synergie-Tag `explosive`).
- **Koop-Rolle:** Der Schatten liefert drei Synergie-Hälften: die Zone `shadow_trap` (Schattenfalle und ihr
  Schattenfeld), das Fähigkeits-Tag `explosive` (Sprengbolzen, Explosionsbolzen der Armbrust → *Schattenexplosion*)
  und die Zone `poison_cloud` (Giftwolke, Seuchensturm → *Giftbrand* mit Feuer des Partners). Dazu kommen
  Ablenkung (Doppelgänger), Blenden/Verwurzeln und kleine Partner-Schilde.

## 2. Fähigkeiten (18)

Zahlen = Basiswerte; Koeffizienten sind Vielfache des Waffenschadens. AZ = Abklingzeit, „Skript" = `AbilityDef.script`.

| id | Name | Slot | Quelle | AZ / Kosten | Skript | Kurzbeschreibung |
|---|---|---|---|---|---|---|
| `sc_basic_dolche` | Zwillingsstiche | Grundangriff | Dolche | – / 0 | `sc_basic_dolche` | 0,5 / 0,5 / 0,85; Abschluss: 1 Blutungsstapel (4 s) |
| `sc_basic_katanas` | Mondsichel | Grundangriff | Katanas | – / 0 | `sc_basic_katanas` | 0,8 / 0,8 / 1,25 im 150°-Bogen; Abschluss 300° und +15 % Krit |
| `sc_basic_armbrust` | Bolzenschuss | Grundangriff | Armbrust | – / 0 | `sc_basic_armbrust` | 0,95, Durchschlag 1; jeder 4. Schuss explodiert (1,3 Schatten, 2,2 m) |
| `sc_dash` | Schemenlauf | Dash | Stufe 1 | 5 s, 2 Aufladungen | `dash` | 5,5 m, 0,25 s unverwundbar, bereitet Hinterhalt vor |
| `sc_schattenschritt` | Schattenschritt | Skill | Start | 7 s / 25 | `sc_schattenschritt` | Teleport hinter das Ziel (9 m), 1,4 Schatten, immer Hinterhalt |
| `sc_sprengbolzen` | Sprengbolzen | Skill | Start | 6 s / 30 | `sc_sprengbolzen` | 0,5 direkt + Explosion 1,3 Schatten in 2,8 m; Tag `explosive` |
| `sc_schattenfalle` | Schattenfalle | Skill | Start | 12 s / 25 | `sc_schattenfalle` | Falle: 1,2 Schatten, 1,8 s Verwurzeln in 2,5 m, danach 4 s Schattenfeld; Zone `shadow_trap` |
| `sc_klingenfaecher` | Klingenfächer | Skill | Klassenbaum | 5 s / 25 | `sc_klingenfaecher` | 5 Wurfmesser (50°), je 0,6, Durchschlag 1 |
| `sc_verschwinden` | Verschwinden | Skill | Klassenbaum | 16 s / 0 | `sc_verschwinden` | 3 s Tarnung, +30 % Tempo, 2 Debuffs entfernt, Hinterhalt |
| `sc_todeszeichen` | Todeszeichen | Skill | Assassine | 14 s / 30 | `sc_todeszeichen` | 6 s Todesmal; speichert 25 % deines Schadens, entlädt ihn am Ende |
| `sc_hinrichtung` | Hinrichtung | Skill | Assassine | 10 s / 40 | `sc_hinrichtung` | 2,6 physisch, +100 % unter 30 % LP, 60 % AZ zurück bei Tötung |
| `sc_todestanz` | Todestanz | Ultimate | Assassine | 100 Ladung | `sc_todestanz` | 8 Schläge à 0,9 + Finale 2,5 in 3 m, unverwundbar |
| `sc_doppelgaenger` | Doppelgänger | Skill | Trickster | 18 s / 35 | `sc_doppelgaenger` | Köder 6 s (Spott 8 m), 1,5 s Tarnung, Explosion 1,8 in 3 m |
| `sc_rauchbombe` | Rauchbombe | Skill | Trickster | 15 s / 30 | `sc_rauchbombe` | 5 s Rauch 3,5 m: Blenden, 25 % Ausweichen für Verbündete, 1,5 s Tarnung |
| `sc_maskenball` | Maskenball | Ultimate | Trickster | 100 Ladung | `sc_maskenball` | 3 Klone 10 s (je 55 % Schaden), 2,5 s Verwirrung in 8 m, Explosionen 2,0 |
| `sc_giftklingen` | Giftklingen | Skill | Giftmeister | 14 s / 25 | `sc_giftklingen` | 8 s: Treffer +0,15 Gift und 1 Giftstapel (Fähigkeiten 2) |
| `sc_giftwolke` | Giftwolke | Skill | Giftmeister | 11 s / 35 | `sc_giftwolke` | 0,5 Aufprall, 6 s Wolke 3,2 m: 0,12 pro 0,5 s, Gift + Schwäche; Zone `poison_cloud` |
| `sc_seuchensturm` | Seuchensturm | Ultimate | Giftmeister | 100 Ladung | `sc_seuchensturm` | 8 s mitwandernder Sturm 5,5 m, am Ende 0,5 pro Giftstapel |

Taktung (GAME_FEEL §1, Vorlauf / Nachlauf / Bewegung): Dolche 0,11 / 0,12 / 85 %, Katanas 0,18 / 0,20 / 75 %,
Armbrust 0,20 / 0,24 / 65 %; Dash 0,18 s Flug, 0,25 s unverwundbar.

Zuordnung Fähigkeit → Projektil/Zone/Summon steht typisiert in `SCHATTEN_ABILITY_DEFS` (abilities.ts), weil
`AbilityDef` dafür kein Feld hat.

## 3. Talentbäume (111 Knoten, 209 Ränge, 13 reine Wertknoten = 11,7 %)

| Baum | id | Knoten | Ränge | reine Werte | Inhalt |
|---|---|---|---|---|---|
| Pfad des Schattens | `schatten_class` | 29 | 55 | 4 | Hinterhalt, Krit, Fokus, Waffenstil (exklusiv), Klingenfächer, Verschwinden, 4 Koop-Knoten, Schlüsseltalent *Tanz auf Messers Schneide* |
| Assassine | `sc_assassine` | 19 | 33 | 1 | Todeszeichen, Hinrichtung, Todestanz; Zweige *Jagdstil* (3) und *Zeichen* (2); Schlüsseltalent *Klinge der Geduld* |
| Trickster | `sc_trickster` | 20 | 32 | 1 | Doppelgänger, Rauchbombe, Maskenball; Zweige *Täuschung* (3) und *Kontrolle* (2); Schlüsseltalent *Herr der Masken* |
| Giftmeister | `sc_giftmeister` | 19 | 31 | 1 | Giftklingen, Giftwolke, Seuchensturm; Zweige *Giftart* (3) und *Ausbruch* (2); Schlüsseltalent *Pestträger* |
| Schattenkünste | `schatten_mods` | 12 | 15 | 0 | Varianten: Schattenschritt (3), Sprengbolzen (2), Schattenfalle (2) + Ausbaustufen |
| Instinkte | `schatten_passives` | 12 | 43 | 6 | Schaden, Leben, Ausweichen, Fokus, Resistenzen, Seelenband |

Punktetore je Tier (`requiredPoints`): Klassenbaum 0/3/6/10/14/18/22/27/32/38, Spezialisierungen 0/2/4/7/9/12/15/18,
Schattenkünste 0/2/3, Instinkte 0/4/9/15. Klassenstufen (GAME_DESIGN §2): erste Spezialisierungsfähigkeit 4, zweite 8,
Ultimate 12, Schlüsseltalente 30.

Autorenkonvention aller Bäume: `perRank` enthält nur Stats und numerische Fähigkeits-Mods (Wert × Rang). Trigger,
Flags und Freischaltungen stehen ausschließlich in `atRank1` / `atMax` mit festen Zahlen.

## 4. Drei Beispiel-Builds (je 70 Punkte, vom Selbsttest auf Gültigkeit geprüft)

### 4.1 „Nachtklinge" — Assassine mit Dolchen (Burst auf ein Ziel)

- `schatten_class` (24): Scharfe Klingen 5, Hinterhältig 3, Leichtfüßig 3, Nachsetzen 1, Schattenmantel 3,
  Präzision 5, Dolchtanz 1, Blutgier 1, Doppelsprung 1, Schwachpunkt 1
- `sc_assassine` (29): Großwildjäger 3, Lauern 3, Todeszeichen 1, Kehlenschnitt 1, Gezeichnet 3, Hinrichtung 1,
  Einzelgänger 1, Gnadenlos 3, Blutspur 1, Zeichen des Todes 1, Meuchelmord 3, Todestanz 1, Seelenernte 1,
  Meisterassassine 5, Klinge der Geduld 1
- `schatten_mods` (4): Weiter Schritt 2, Kettenschritt 1, Nachhall 1
- `schatten_passives` (13): Klingenhärtung 5, Schattenaffinität 2, Reflexe 3, Nachtsicht 3

Spielweise: Alles dreht sich um den nächsten Hinterhalt (+20 % Basis, +18 % Hinterhältig, +15 % Lauern, +45 % Klinge
der Geduld = +98 %). Todeszeichen setzen, Dash, Schattenschritt (Hinterhalt, Kettenschritt springt weiter),
Hinrichtung als Finisher; jede Tötung bereitet per Blutspur den nächsten Hinterhalt vor und Nachsetzen lädt den Dash.
Grundangriffe sind nur Füllmaterial (−25 %). Hohes Risiko, höchster Einzelzielschaden.

### 4.2 „Maskenspieler" — Trickster mit Katanas (Kontrolle und Partnerschutz)

- `schatten_class` (24): Leichtfüßig 3, Fokussiert 3, Fokusfluss 1, Nachsetzen 1, Scharfe Klingen 2, Verschwinden 1,
  Schattenmantel 3, Klingenwirbel 1, Schattenschleier 2, Gemeinsame Jagd 3, Doppelsprung 1, Gezinkte Karten 1,
  Rückendeckung 1, Fluchtinstinkt 1
- `sc_trickster` (29): Verschlagenheit 3, Fallensteller 3, Doppelgänger 1, Schattenwechsel 1, Desorientierung 1,
  Lebensechte Kopie 3, Rauchbombe 1, Lockvogel 1, Nebelwand 3, Komplize 1, Trickreich 1, Puppenspieler 1,
  Seelentausch 1, Maskenball 1, Fluchtkünstler 1, Großmeister der Täuschung 5, Herr der Masken 1
- `schatten_mods` (7): Fallenkunde 2, Sogfalle 1, Weiter Schritt 2, Phantomschritt 1, Nachhall 1
- `schatten_passives` (10): Ausdauer 5, Narbengewebe 3, Fokusreserve 2

Spielweise: Der eigene Schaden ist zweitrangig (−10 %). Zwei Lockvögel binden Gegner, Sogfallen ziehen Gruppen
zusammen und machen sie per Puppenspieler verwundbar — die perfekte Vorlage für die Flächenfähigkeiten des Partners
und für `shadow_trap`-Synergien (Trickreich lädt die Falle danach sofort neu). Phantomschritt ist hier ein
Positionswerkzeug mit zwei Aufladungen, auch zum Partner hin. Spielt sich wie ein Dirigent, nicht wie ein Meuchler.

### 4.3 „Seuchenschütze" — Giftmeister mit Armbrust (Schaden über Zeit, Zonen)

- `schatten_class` (20): Fokussiert 3, Fokusfluss 1, Leichtfüßig 3, Nachsetzen 1, Scharfe Klingen 2,
  Klingenfächer 1, Schattenmantel 3, Scharfschütze 1, Klingenregen 2, Gemeinsame Jagd 1, Gezinkte Karten 1,
  Doppelsprung 1
- `sc_giftmeister` (28): Toxikologie 3, Kontaktgift 3, Giftklingen 1, Schwächendes Gift 1, Tiefe Wunden 3,
  Giftwolke 1, Ansteckung 1, Nervengift 1, Gegengift 1, Dichte Schwaden 3, Brandbeschleuniger 1,
  Toxische Detonation 1, Miasma 1, Seuchensturm 1, Seuchenfürst 5, Pestträger 1
- `schatten_mods` (7): Sprengladung 2, Streubolzen 1, Kettenreaktion 1, Fallenkunde 2, Giftfalle 1
- `schatten_passives` (15): Ausdauer 5, Fokusreserve 3, Reflexe 1, Schnelle Hände 3, Opportunist 3

Spielweise: Kritische Treffer sind egal (Pestträger: −50 Prozentpunkte kritischer Schaden), dafür vergiftet jeder
Treffer. Aus der Distanz Giftklingen + Klingenfächer/Bolzen zum Stapeln, Giftwolke und Giftfalle legen
`poison_cloud`-Zonen für den Giftbrand des Partners, Streubolzen und Toxische Detonation liefern `explosive`.
Der Schaden kommt verzögert und flächig; der Spieler kitet und hält Zonen aufrecht, statt Burst-Fenster zu suchen.

## 5. Datenmodell-Hinweise

- **Hinterhalt-Zahlen** liegen als Params auf `sc_dash` (`ambushBonus` 0,2, `ambushWindow` 3), damit Talente sie mit
  normalen `AbilityMod`s rang-skalierbar verändern können (Hinterhältig, Lauern, Klinge der Geduld).
- **Varianten-Params** (z. B. `chainCount`, `fuse`, `pullRadius`, `partnerStorePct`, `executeBelow`, `recallWindow`,
  `refundPct`, `mirrorCoeff`) stehen mit neutralem Wert (0) in den Basis-Params; ein Wert > 0 schaltet das Verhalten ein.
- **Platzhalter in Fähigkeitsbeschreibungen** folgen SIM_GUIDE B9: Brüche stehen als `{param%}` (0,25 → „25 %"),
  Namen auf `Pct` formatiert der Tooltip selbst als Prozent, alles andere sind Sekunden, Meter, Grad oder Stückzahlen.
  Der Selbsttest prüft das.
- **Talent-`descValues`** sind Anzeigezahlen: Prozentwerte bereits × 100 (Text enthält „%"), sonst Rohwerte.

## 6. Engine-Anforderungen

Zählung: **17** Fähigkeitsskripte (der Dash nutzt das generische `dash`), **10** `AbilityMod`-Flags (+ 8 reine
Param-Varianten), **1** `ModBundle`-Flag, **1** Effekt-Skript, **1** Treffer-Tag, **2** Beschwörungen.

### 6.0a Umsetzungsstand

Alle Punkte sind umgesetzt und getestet. „Test" = Datei unter `tests/unit/sim/classes/schatten/`.

| Anforderung | Umsetzung (`src/sim/scripts/schatten/`) | Test |
|---|---|---|
| 6.a Primitive 1 (Dolche, Katanas), eigenes Skript 1 (Armbrust) | `basics.ts` | `abilities` |
| 6.a Primitive 2 (Dash) | generisch `dash`, Hinterhalt über den `onDash`-Trigger | `abilities` |
| 6.a Primitive 3 (Klingenfächer), Skripte 2, 5 (Schattenschritt, Verschwinden) | `mobility.ts` | `abilities`, `flags` |
| 6.a Primitive 4, Skripte 10, 12, 13 (Giftwolke, Rauchbombe, Giftklingen, Seuchensturm) | `giftmeister.ts`, Beschichtung je Treffer in `ambush.ts` | `abilities` |
| 6.a Skripte 3, 4 (Sprengbolzen, Schattenfalle) | `devices.ts` | `abilities`, `flags` |
| 6.a Skripte 6, 7, 8 (Todeszeichen, Hinrichtung, Todestanz) | `assassine.ts` | `abilities`, `flags` |
| 6.a Skripte 9, 11 und 6.d (Doppelgänger, Maskenball, beide Diener) | `decoys.ts` | `abilities`, `flags` |
| 6.b alle zehn Flags und acht Param-Varianten | in den Dateien der jeweiligen Fähigkeit, registriert mit `registerAbilityFlags` | `flags` |
| 6.c `sc_ambush`, Treffer-Tag `ambush`, Effekt-Skript `sc_hinterhalt` | `ambush.ts` (Hook in `combat/hitHooks.ts`) | `abilities`, `triggers` |
| Trigger der Bäume, Koop-Knoten, Synergien | Daten; Kern | `triggers` |
| Beispiel-Builds, 60-s-Dauerlauf, jedes Talent maximal | – | `builds`, `soak` |

**Abweichungen von der ursprünglichen Vorgabe** (der Rest von Abschnitt 6 ist entsprechend zu lesen):

1. **K11 / Tarnung:** Es gilt die Engine-Regel A6 — die Tarnung endet mit dem ersten direkten *Treffer*, nicht mit dem
   Start der Fähigkeit. Eigene Procs, Zonenticks, Fallen, Haftladungen und Explosionen von Dienern beenden sie nicht und
   werden durch sie auch nicht kritisch.
2. **Hinterhalt-Buff** trägt keinen Stat mehr (`critChance +1` hätte Procs, Zonen und frisch beschworene Klone
   mitgezogen); den Krit setzt der Treffer selbst. Vergeben wird er vom Effekt-Skript `sc_hinterhalt`, das die Dauer aus
   `sc_dash.ambushWindow` liest.
3. **Todeszeichen:** Der Core-Status `mark` (Todesmal, +8 % Schaden) wird vom ersten kritischen Treffer für +40 %
   verbraucht. Der Schadensspeicher läuft deshalb unabhängig vom Status über die volle Dauer. Schaden eigener Diener
   zählt mit. Ohne Ziel kostet der Einsatz nichts. Der Sofort-Tod nimmt Bosse **und** Siegelwächter aus.
4. **Kehlenschnitt:** Stille hat auf Gegner keine Wirkung (die KI kennt sie nicht) → stattdessen 4 s Schwäche.
5. **Pestträger** hat keine interne Abklingzeit mehr (sonst hätte ein Rundumschlag nur einen Gegner vergiftet);
   **Seuchenfürst** erzeugt höchstens alle 2 s eine Wolke (Wolken vergiften und hätten sich selbst vermehrt).
6. **Herr der Masken / Klinge der Geduld / Messers Schneide:** Nachteile sind echte Multiplikatoren (`more`). Der
   Malus von Herr der Masken liegt auf Grundangriff/Fähigkeit/Ultimate, weil Diener `power` des Besitzers erben.
7. **Beschwörungen aus Talenten** liegen nach Engine-Regel E8 in einem eigenen Pool (Größe 2, `SummonDef.cap`); die
   Fähigkeit selbst hält `cap` (1) + `minionCount`. Alle Doppelgänger verspotten, auch die aus Talenten.
8. **Scharfe Falle:** Die Zone ist so groß wie ihr Auslöseradius (1,2 m); die Giftfalle hat dafür eine eigene Def
   `sc_giftfalle`. Explosionsradius und Schaden werden beim Auslösen aus der Fähigkeit gelesen.
9. **Seuchensturm und „Verpuffung":** Die Synergie verbraucht Giftwolken. Damit Feuer des Partners das Ultimate nicht
   löscht, sammelt sich der Sturm für seine Restdauer neu (die Synergie hat 3 s eigene Abklingzeit).
10. **Schattenwechsel:** Tastendrücke in den ersten 0,25 s werden verschluckt (Doppeltipp auf dem Touchscreen).
11. **Schattenschritt** erreicht keine Gegner, zu denen es keinen Weg gibt (Sichtlinie oder begehbarer Pfad), damit
    man sich nicht in versiegelte Bereiche teleportiert. Die Kette bricht bei einem Dash ab.
12. **Seelenenergie-Boni** (Gemeinsame Jagd, Gestähltes Seelenband): es zählt der höhere Wert der beiden Spieler (K1).
13. **Schaden über Zeit** (`dmgDot`) meint Gift, Blutung und Brennen; Ticks von Wolken und Feldern sind Fähigkeitsschaden.

### 6.0 Allgemeine Konventionen (K1–K12), auf die sich die Daten verlassen

- **K1 perRank:** Stat-Werte und `AbilityMod.value` × Rang. `atRank1` einmal ab Rang 1, `atMax` zusätzlich bei Maximalrang.
- **K2 AbilityMod auf Params:** `final = (basis + Σadd) × (1 + Σinc) × Π(1 + more)`; gilt auch für `cooldown`, `cost`,
  `windup`, `recover`, `range`, `charges`. Ganzzahlige Params (`count`, `charges`, `everyNth`, `maxTraps`, `hits`,
  `chainCount`, `poisonStacks`, `comboHits`, `finisherBleedStacks`) werden gerundet. `more −1` ergibt 0
  (z. B. Kosten 0, keine Explosion, keine Verwurzelung). Untergrenzen: `everyNth ≥ 2`, `cost ≥ 0`, `cooldown ≥ 0`.
- **K3 Stat-Operatoren:** Bruch-Stats mit Basis 0 immer `add` (auch negative Nachteile wie `power −0,15`,
  `dmgBasic −0,25`, `critDamage −0,5`, `healTaken −0,3`); `maxHp`/`armor` prozentual per `inc`.
- **K4 Vorrang der Fähigkeits-Params:** Platziert ein Fähigkeitsskript eine Zone / ein Projektil / einen Summon,
  überschreiben die (gemoddeten) Params der Fähigkeit die Zahlen der Def (`radius`, `duration`, `tickInterval`,
  Schadens-`coeff` der Tick-/Trigger-Liste, `explodeRadius`, `hpPct` …). Die Def liefert Form, Tags, Visual,
  Effektliste und die Basiszahlen. Spawnt ein Talent-Trigger die Def per EffectOp, gelten die Def-Zahlen;
  `EffectOp.duration` / `radius` überschreiben, `EffectOp.coeff` ersetzt den `coeff` der Schadens-Ops.
- **K5 Ziele in Zonenlisten:** In `enemyTick` / `allyTick` ist `target: 'target'` die gerade getickte Einheit. In
  `trap.trigger` ist `aoeTarget` um das Fallenzentrum zentriert und `at: 'target'` das Fallenzentrum.
- **K6 Synergie-Tags:** Die Fähigkeitshälfte einer Synergie prüft `AbilityDef.tags ∪ ProjectileDef.tags ∪ tags der
  auslösenden damage-EffectOp`; die Zonenhälfte prüft `ZoneDef.tags`. Quellen:
  `shadow_trap` = Zonen `sc_schattenfalle` (scharfe Falle) und `sc_schattenfeld`;
  `poison_cloud` = Zonen `sc_giftwolke` und `sc_seuchensturm`;
  `explosive` = Fähigkeit `sc_sprengbolzen`, Projektil `sc_bolzen_explosiv` (nur der N-te Armbrustschuss — die
  Fähigkeit `sc_basic_armbrust` trägt das Tag absichtlich nicht), Doppelgänger-Explosion mit Flag `volatile`,
  damage-Op von `scg_toxische_detonation`.
- **K7 EffectOp `cooldown`:** `seconds` verkürzt die Restabklingzeit um so viele Sekunden, `pct` um diesen Anteil der
  Restzeit (1 = sofort bereit). Ohne `ability`: alle drei Skill-Slots (nicht Dash, nicht Ultimate). Bei Aufladungen
  wirkt es auf die gerade ladende Aufladung.
- **K8 `onDash`:** feuert beim Start des Dash (`sc_dash`), `aoeSelf` wird an der Startposition ausgewertet.
  Schattenschritt ist kein Dash (feuert `onCast`, nicht `onDash`).
- **K9 Summons:** `SummonDef.onDeath` feuert bei Tod **und** Ablauf; `aoeSelf` ist dort um den Summon zentriert, der
  Schaden rechnet mit den Werten des Besitzers. Summon-Schaden löst keine `onHit`-Trigger des Besitzers aus.
  `EffectOp summon.duration` überschreibt `SummonDef.duration`; per EffectOp beschworene Doppelgänger ignorieren die
  Obergrenze (`cap`) und nutzen die Basis-Def ohne Varianten-Flags.
- **K10 `onSynergy`:** `at: 'target'` / `target: 'target'` = Ort bzw. Ziel der Synergie.
- **K11 Tarnung:** Status `stealth` auf einem Spieler lässt Gegner das Ziel verlieren (sie wechseln auf Partner,
  Summons oder brechen ab) und endet vorzeitig mit dem ersten direkten Treffer des Spielers (Abweichung 1).
- **K12 Verzögerte Treffer** (Fallenauslösung, Haftladungs-Detonation, Todeszeichen-Entladung, Summon-Explosionen,
  Zonen-Ticks, damage-Ops aus Triggern) verbrauchen keinen Hinterhalt und sind nie Hinterhalt-Treffer.

### 6.a Fähigkeitsskripte

Reihenfolge je Aktivierung: Tastendruck → `windup` (Bewegung × `moveFactor`) → Effekt → `recover`.

**Genutzte Primitive und ihre Param-Konventionen**

1. `melee_arc` (`sc_basic_dolche`, `sc_basic_katanas`) — Kombozähler je Spieler. Schlag 1 … `comboHits − 1`: alle
   Gegner im Bogen `arcDeg` bis `range` erleiden `coeff`. Schlag `comboHits` (Abschluss): `finisherCoeff`, Bogen
   `finisherArcDeg` (falls vorhanden, sonst `arcDeg`), kritische Trefferchance + `finisherCritBonus` (falls
   vorhanden), jedes getroffene Ziel erhält `finisherBleedStacks` Stapel `bleed` für `bleedDuration` s (falls
   vorhanden). Vor jedem Schlag ein Schritt von `lunge` m in Zielrichtung (stoppt bei Kontakt/Wand). Der Zähler fällt
   nach `comboWindow` s ohne Angriff oder nach dem Abschluss auf 0. Animation Schlag 1/2/3 = `attack1`/`attack2`/
   `attack3`. `windup`/`recover` skalieren mit `attackSpeed`.
2. `dash` (`sc_dash`) — `distance` m in `duration` s in Stick- bzw. Blickrichtung, keine Kollision mit Gegnern,
   Stopp an Wänden; unverwundbar für `iframes` s ab Start; `charges` Aufladungen laden nacheinander je `cooldown` s.
   `ambushBonus` / `ambushWindow` liest nicht das Dash-Skript, sondern das Flag `sc_ambush` (6.c).
3. `projectile_fan` (`sc_klingenfaecher`) — `count` Projektile `sc_wurfmesser` gleichmäßig über `spreadDeg` um die
   Zielrichtung, je `coeff`, Flugweite = `range`. Trifft mehr als ein Projektil derselben Aktivierung dasselbe Ziel,
   verursacht jedes weitere nur `multiHitMul` des Schadens.
4. `zone` (`sc_giftwolke`) — wirft das Lob-Projektil `sc_giftflasche` auf den Bodenpunkt; bei der Landung
   `impactCoeff` Giftschaden (direkter Fähigkeitstreffer) an allen Gegnern in `radius`, dann Zone `sc_giftwolke` mit
   `radius`, `duration`, `tickInterval`; je Tick `tickCoeff` Giftschaden, 1 Giftstapel, `weaken` für
   `weakenDuration` s.

**Eigene Skripte (13)**

1. **`sc_basic_armbrust`** — Schusszähler je Spieler (Reset bei Raumstart). Normalschuss: Projektil `sc_bolzen`,
   `coeff` physisch, Durchschlag 1, Flugweite = `range`. Jeder `everyNth`-te Schuss stattdessen
   `sc_bolzen_explosiv`: explodiert beim ersten Gegner-/Wandkontakt oder am Ende der Flugweite und verursacht
   `explosiveCoeff` Schattenschaden an allen Gegnern in `explosiveRadius` (kein zusätzlicher Direkttreffer). Dieser
   Treffer trägt zusätzlich die Tags `explosive` und `aoe`. VFX `explosion_shadow`, Audio `sfx_bolt_explode`.
   Beide Varianten zählen als Grundangriffstreffer (`onBasicHit`, Fokus pro Treffer).
2. **`sc_schattenschritt`** — Auto-Ziel: Gegner in `range`.
   - *Mit Ziel:* nach `windup` Teleport auf den Punkt `behindDist` m hinter dem Ziel (Rückseite relativ zu dessen
     Blickrichtung; ist der Punkt blockiert: nächster freier Punkt im Umkreis von 1,5 m um das Ziel, sonst vor dem
     Ziel). Spieler blickt zum Ziel und ist `iframes` s unverwundbar. Danach wird der Buff `sc_hinterhalt` gesetzt
     und sofort zugeschlagen: `coeff` Schattenschaden am Ziel und an allen Gegnern innerhalb von `hitRadius` um das
     Ziel (alle im selben Tick → alle Hinterhalt-Treffer).
   - *Ohne Ziel:* Teleport `fallbackDist` m in Ziel-/Blickrichtung (an Wänden gekappt), kein Schlag, Buff
     `sc_hinterhalt` wird trotzdem gesetzt. Kosten und Abklingzeit fallen an.
   - *`recallWindow` > 0* (Talent Schattenwechsel): Am Ausgangspunkt bleibt `recallWindow` s lang eine Marke
     (VFX `aura_shadow`). In dieser Zeit teleportiert ein erneuter Tastendruck sofort dorthin zurück (keine Kosten,
     kein `windup`, kein `onCast`, VFX `teleport_shadow`); die Abklingzeit läuft ab dem ersten Einsatz.
   - VFX `teleport_shadow` an Start und Ziel, `slash_shadow` am Treffer. Flags siehe 6.b.
3. **`sc_sprengbolzen`** — feuert `count` Projektile `sc_sprengbolzen` gleichmäßig über `spreadDeg` (bei 1: gerade).
   Erster Gegnerkontakt: `directCoeff` Schattenschaden an diesem Gegner, dann Explosion am Kontaktpunkt (auch bei
   Wandkontakt / Ende der Flugweite): `coeff` Schattenschaden an allen Gegnern in `radius`, der direkt Getroffene
   eingeschlossen. Mehrere Explosionen derselben Aktivierung treffen denselben Gegner jeweils voll.
   `refundPct` > 0: Wurden durch diese Aktivierung insgesamt mindestens `refundMinTargets` verschiedene Gegner
   beschädigt, wird einmalig `refundPct` × volle Abklingzeit erstattet (ausgewertet nach der letzten Explosion).
4. **`sc_schattenfalle`** — platziert Zone `sc_schattenfalle` am Bodenpunkt (Auto: dichtester Gegnerpulk in `range`,
   sonst 3 m vor dem Spieler). Scharf nach `armTime` s, Lebensdauer `duration` s, für die Gegner-KI unsichtbar.
   Höchstens `maxTraps` Fallen je Besitzer; die älteste verschwindet ohne Auslösung. Auslösung, sobald das Zentrum
   eines Gegners innerhalb von `triggerRadius` liegt: (1) falls `pullRadius` > 0 → siehe Flag `vortex`; (2) `coeff`
   Schattenschaden an allen Gegnern in `radius` (direkter Fähigkeitstreffer, kann kritisch treffen); (3)
   `rootDuration` s `root` auf alle Getroffenen (entfällt bei 0); (4) Folgezone `sc_schattenfeld` für
   `fieldDuration` s mit Radius `radius` und Tickschaden `fieldTickCoeff` pro 0,5 s + `slow`; (5) Falle wird
   entfernt. Konsumiert eine Synergie die Fallenzone, verschwindet sie ohne Auslösung.
5. **`sc_verschwinden`** — sofort: bis zu `cleanse` Debuffs entfernen, `stealth` für `duration` s, Buff
   `sc_verschwinden` (+`moveSpeed` Bewegungstempo) mit derselben Dauer; der Tempo-Buff endet mit der Tarnung. Der
   erste Treffer aus der Tarnung ist ein Hinterhalt (über 6.c Punkt 3).
6. **`sc_todeszeichen`** — setzt Status `mark` für `duration` s auf das Ziel und legt einen Speicher an (einer je
   Wirker; ein neues Zeichen entlädt das alte sofort). Solange aktiv: Speicher += `storePct` × jeder Endschaden des
   Wirkers an diesem Ziel (Treffer, DoTs, Trigger-Schaden) + `partnerStorePct` × Endschaden des Partners. Deckel:
   `maxCoeff` × Angriffsschaden des Wirkers (nicht kritisch). `executeBelow` > 0: Liegt das Leben eines markierten
   Ziels, das weder Boss noch Siegelwächter ist, nach einem direkten Treffer des Wirkers unter `executeBelow`,
   stirbt es sofort (Tötung zählt für den Wirker). Entladung bei Ablauf/Entfernung des Status: Speicher als fester
   Schattenschaden am Ziel (keine erneute Skalierung, kein Krit, Resistenz wirkt, keine `onHit`-Trigger, füllt
   keinen Speicher). Stirbt das Ziel markiert: dieselbe Entladung an allen Gegnern in `radius` um den Todesort.
   VFX Entladung `burst_shadow`, Audio `sfx_deathmark_burst`.
7. **`sc_hinrichtung`** — während `windup` springt der Spieler bis zu `lunge` m zum Ziel (stoppt 1,2 m davor).
   Trifft nur, wenn das Ziel danach höchstens 2,2 m entfernt ist (sonst Fehlschlag, Abklingzeit und Kosten bleiben
   verbraucht). Schaden `coeff` physisch; lag das Leben des Ziels vor dem Treffer unter `executeThreshold`:
   × (1 + `executeBonus`). Tötet der Treffer: `killRefundPct` × volle Abklingzeit wird erstattet.
8. **`sc_todestanz`** — nach `windup`: Spieler unverwundbar, nicht anvisierbar und unsichtbar (nur Schweif) bis nach
   dem Finalschlag. `hits` Schläge im Abstand `interval`: Ziel = Gegner in `radius` um den Startpunkt, bevorzugt
   einer, der in dieser Aktivierung noch nicht getroffen wurde (nächster zum letzten Ziel); sind alle getroffen,
   beginnt eine neue Runde (ein einzelner Boss erhält also alle Schläge). Je Schlag Teleport hinter das Ziel und
   `coeff` Schattenschaden. Ohne Gegner in Reichweite entfallen die restlichen Schläge. Finale: `finalCoeff` an
   allen Gegnern in `finalRadius` um die aktuelle Position (VFX `nova_shadow_big`). Nur der erste Schlag kann ein
   Hinterhalt sein.
9. **`sc_doppelgaenger`** — beschwört `summon_doppelgaenger` an der eigenen Position mit `duration`, `hpPct`,
   Spottradius `tauntRadius`, Explosion `explodeCoeff` / `explodeRadius`; der Wirker erhält `stealth` für
   `stealthDuration` s. Obergrenze 1 (+ `minionCount`); bei Überschreitung läuft der älteste ab (und explodiert).
   `fuse` > 0: Selbstzerstörung nach `fuse` s. `explodeCoeff` ≤ 0: keine Explosion (VFX `death_shadow`).
   `mirrorCoeff` > 0: siehe Flag `mirror`. Verhalten des Summons: 6.d.
10. **`sc_rauchbombe`** — der Wirker erhält beim Wurf `stealth` für `stealthDuration` s; Lob-Projektil
    `sc_rauchbombe` zum Bodenpunkt; bei der Landung Zone `sc_rauchwolke` (`radius`, `duration`): alle 0,5 s
    `tickCoeff` Schattenschaden + `blind` für `blindDuration` s an Gegnern; Verbündete in der Zone erhalten den Buff
    `sc_rauch_deckung` (+`allyDodge` Ausweichen, 0,75 s, wird je Tick erneuert).
11. **`sc_maskenball`** — beschwört `count` × `summon_schattenklon` im Kreis (1,5 m) um den Wirker für `duration` s;
    jeder Klonangriff verursacht `cloneCoeff` × Angriffsschaden des Besitzers. Gleichzeitig `confuse` für
    `confuseDuration` s auf alle Nicht-Boss-Gegner in `confuseRadius` und `stealth` für `stealthDuration` s auf den
    Wirker. Stirbt ein Klon oder läuft er ab: Explosion `explodeCoeff` in `explodeRadius`. Die Klone zählen nicht
    gegen die Doppelgänger-Obergrenze. Erneuter Einsatz, solange Klone leben: die alten explodieren zuerst.
12. **`sc_giftklingen`** — Buff `sc_giftklingen` für `duration` s (VFX `aura_poison_trail` an den Waffen). Solange
    aktiv, bewirkt jeder direkte Treffer des Wirkers (Grundangriff, Skill, Ultimate; keine DoT-/Zonen-Ticks, kein
    Trigger-Schaden, keine Summons) höchstens einmal je Ziel und Aktivierung: eine zusätzliche Schadensinstanz
    `bonusCoeff` × Angriffsschaden als Gift (kein eigener Krit, keine `onHit`-Trigger) und `stacksPerHit`
    Giftstapel (bei Skill-/Ultimate-Treffern `skillStacks`).
13. **`sc_seuchensturm`** — nach `windup` Zone `sc_seuchensturm` am Wirker befestigt für `duration` s (`radius`);
    alle `tickInterval` s: `tickCoeff` Giftschaden, 1 Giftstapel, `weaken` 1,5 s. Der Wirker kann währenddessen frei
    handeln. Bei regulärem Ende: jeder Gegner in `radius` erleidet `burstCoeffPerStack` × min(Giftstapel des
    Gegners, `burstMaxStacks`) × Angriffsschaden als Gift (kann kritisch treffen, Stapel bleiben erhalten; VFX
    `explosion_poison` je Gegner). Wird der Wirker kampfunfähig, endet der Sturm ohne Ausbruch.

### 6.b AbilityMod-Flags (10) und reine Param-Varianten

| Fähigkeit | Flag | Knoten | Verhaltensänderung | Geänderte VFX |
|---|---|---|---|---|
| `sc_schattenschritt` | `chain` | `scm_kettenschritt` | Nach dem ersten Schlag bis zu `chainCount` weitere Sprünge im Abstand von 0,12 s: jeweils nächster noch nicht getroffener Gegner in `chainRange` um die aktuelle Position, Teleport hinter ihn, Schlag mit `coeff × chainCoeffMul`. Jeder Gegner höchstens einmal je Aktivierung. Spieler während der Kette unverwundbar. Nur der erste Schlag ist ein Hinterhalt. | `chain_shadow` zwischen den Positionen, `teleport_shadow_small` je Sprung |
| `sc_schattenschritt` | `rift_line` | `scm_schattenriss` | Ersetzt den Teleport hinter das Ziel: Zielart wird Richtung (Auto: zum Ziel). Der Spieler versetzt sich sofort um `lineLength + (range − 9)` m (an Wänden gekappt); alle Gegner innerhalb von `lineWidth / 2` um die Strecke erleiden `coeff` (alle im selben Tick → alle Hinterhalt-Treffer). Kein `hitRadius`-Schlag. | Cast `slash_shadow_line` (Start→Ende) statt `teleport_shadow`; Treffer `hit_shadow` |
| `sc_schattenschritt` | `phantom` | `scm_phantomschritt` | Zusätzliche Ziele: freier Bodenpunkt in `range` (manuelles Zielen) und der Partner (Teleport 1,2 m neben ihn). Auto-Ziel bleibt ein Gegner, falls vorhanden; dann erfolgt der Schlag normal (mit dem reduzierten `coeff`). Nach Teleport/Schlag `stealth` für `stealthDuration` s. | Cast `teleport_shadow_soft` |
| `sc_schattenschritt` | `leaves_field` | `scm_nachhall` | Beim Einsatz entsteht am Ausgangspunkt Zone `sc_schattenfeld` für `fieldDuration` s (zählt als `shadow_trap`). Gilt für alle Varianten. | Zone `field_shadow` |
| `sc_sprengbolzen` | `sticky` | `scm_haftladung` | Der Bolzen bleibt am ersten getroffenen Gegner haften (folgt ihm; `directCoeff` sofort) bzw. am Boden bei Wand/Ende der Flugweite. Explosion erst nach `fuse` s — oder sofort, wenn der Träger stirbt — an der Position des Trägers. Der Träger hat bis dahin `slow`. | `aura_shadow_fuse` am Träger; Explosion `explosion_shadow_big`; Audio-Impact bei Detonation |
| `sc_schattenfalle` | `vortex` | `scm_sogfalle` | Vor dem Schaden werden alle Gegner in `pullRadius`, die weder Boss noch `unstoppable` sind, binnen 0,25 s bis auf 0,8 m an das Fallenzentrum gezogen; Schaden und Verwurzelung folgen danach. | zusätzlich `nova_shadow_pull` |
| `sc_schattenfalle` | `poison` | `scm_giftfalle` | Schadensart Gift; statt `root` (per Mod 0) erhalten Getroffene `poisonStacks` Giftstapel; Folgezone ist `sc_giftwolke` (Def-Zahlen, Radius `radius`, Dauer `fieldDuration`) statt `sc_schattenfeld`. Die scharfe Falle bleibt `shadow_trap`, die Folgezone ist `poison_cloud`. | Zone `trap_poison`, Auslösung `explosion_poison`, Folgezone `cloud_poison` |
| `sc_doppelgaenger` | `volatile` | `sct_sprengkopie` | Selbstzerstörung nach `fuse` s; die Explosion trägt zusätzlich das Tag `explosive` (Fähigkeitshälfte von Synergien). | `aura_shadow_fuse` am Summon; Explosion `explosion_shadow_big` |
| `sc_doppelgaenger` | `mirror` | `sct_spiegelbild` | Kein Spott. Bei jedem Schlag/Schuss eines Grundangriffs des Besitzers führt der Doppelgänger dieselbe Angriffsform von seiner Position auf seinen nächsten Gegner (bis 1,5 × Grundangriffsreichweite) aus, mit `mirrorCoeff` × dem Koeffizienten dieses Schlags und den Werten des Besitzers. Zählt als Summon-Schaden (keine `onBasicHit`-Trigger, kein Fokus). | Klonangriff `slash_shadow` |
| `sc_doppelgaenger` | `bulwark` | `sct_lockvogel` | Gegner, die den Doppelgänger treffen, erhalten 3 s `weaken`. Mehr Leben/Spottradius und die abgeschaltete Explosion kommen aus den Param-Mods. | `shield_shadow` am Summon; Ende `death_shadow` statt Explosion |

Reine Param-Varianten ohne Flag (das Skript reagiert auf den Wert): `recallWindow` (`sct_schattenwechsel`),
`count`/`spreadDeg` (`scm_streubolzen`), `refundPct` (`scm_kettenreaktion`), `partnerStorePct`
(`sca_zeichen_der_beute`), `executeBelow` (`sca_zeichen_des_todes`), `maxTraps` (`sct_fallensteller`),
`everyNth` (`scc_stil_armbrust`), `ambushBonus`/`ambushWindow` auf `sc_dash` (`scc_hinterhaeltig`, `sca_lauern`,
`sca_klinge_der_geduld`).

### 6.c ModBundle-Flags, Treffer-Tag, EffectOp-Skripte

**Flag `sc_ambush`** (Klassenpassiv) — die Mechanik „Hinterhalt":

1. *Buff:* `sc_hinterhalt` (ohne Stats, 1 Stapel; vergeben durch das gleichnamige Effekt-Skript). Quellen: Passiv-Trigger `onDash`,
   Talente (`sca_blutspur`, `sca_seelenernte`), Skript `sc_schattenschritt` und Punkt 3. Hat der Besitzer das Flag,
   ist die Dauer des Buffs immer `sc_dash.params.ambushWindow` (gemoddet) — unabhängig von der Dauer in der EffectOp.
2. *Verbrauch:* Verursacht eine Fähigkeitsaktivierung des Besitzers einen **direkten Treffer** (dieselbe Definition
   wie `onHit`; Ausnahmen siehe K12), während der Buff aktiv ist, sind alle Treffer dieser Aktivierung im selben
   Sim-Tick wie der erste Treffer *Hinterhalt-Treffer*: garantiert kritisch, Schaden × (1 + `sc_dash.params.
   ambushBonus`) als eigener Multiplikator, und der Treffer trägt das Tag **`ambush`**. Am Ende dieses Ticks wird
   der Buff entfernt. Spätere Treffer derselben Aktivierung sind normal.
3. *Tarnung:* Trifft der Besitzer aus `stealth` heraus, ist dieser Treffer ein Hinterhalt; die Tarnung endet damit.
4. *Tag-Abfrage:* `TriggerCond.abilityTag` muss gegen `AbilityDef.tags ∪ Treffer-Tags` prüfen, damit
   `abilityTag: 'ambush'` bei `onHit` greift (Passiv: +12 Fokus; `sca_kehlenschnitt`, `sca_meisterassassine`,
   `sca_klinge_der_geduld`).

**EffectOp `script`:** `sc_hinterhalt` (bereitet den Hinterhalt vor). **Weitere ModBundle-Flags:** keine.

### 6.d Beschwörungen

- **`summon_doppelgaenger`** (KI `decoy`, Modell `summon_doppelgaenger` = Schattenabbild des Spielers): steht still
  (`speed` 0), 50 % des Besitzer-Lebens, Dauer 6 s. Spott: beim Erscheinen und danach jede Sekunde wechseln Gegner
  in `tauntRadius` (Basis 8 m), die weder Boss noch Siegelwächter sind, ihr Ziel auf den Doppelgänger. Er führt
  Scheinangriffe aus (15 % Angriffsschaden, 1,8 m, alle 1,4 s). Bei Tod oder Ablauf: Explosion 1,8 Schatten in 3 m
  (K9). Varianten über 6.b; Zahlen über die Params von `sc_doppelgaenger` (K4).
- **`summon_schattenklon`** (KI `melee`, gleiches Modell): Tempo 7 m/s, 40 % Leben, greift den nächsten Gegner an
  (bevorzugt das aktuelle Ziel des Besitzers; 2 m, alle 0,8 s, Schattenschaden), folgt dem Besitzer, wenn kein Gegner
  in 12 m ist. Kein Spott. Bei Tod oder Ablauf: Explosion 2,0 Schatten in 3 m. Nur durch `sc_maskenball` beschworen.

### 6.e Balance-Fragen

Geklärt: Fokus-Ökonomie (Regeneration 12 → 6, Treffer 4 → 2, Kosten +5) · Nachteile sind `more` · `statusDuration` wirkt
nur auf Schwächungen und Kontrolle, nicht auf eigene Buffs · Gift stapelt bis 10 · Klinge der Geduld +60 → +45 %.

Offen:

1. **Tarnung im Koop:** Jede Tarnung schiebt die Aggro auf den Partner. Verschwinden, Doppelgänger, Rauchbombe und
   Fluchtinstinkt zusammen ergeben viel Tarnzeit; braucht ggf. eine Aggro-Regel.
2. **Todeszeichen-Deckel** (`maxCoeff` 6): bewusst hart begrenzt; das Zeichen bringt der Nachtklinge nur rund 5–7 % ihres
   Schadens.
3. **Spott gegen Bosse** ist wirkungslos (Engine-Regel).
4. **Klingenfächer aus nächster Nähe:** 1,8 auf ein Ziel, mit Klingenregen 2,4 — im Auge behalten.

## 7. Messwerte

Bot im Trainingsraum (`tests/unit/sim/classes/schatten/kit.ts`): Grundangriff gehalten, Fähigkeiten reihum, Dash alle
paar Sekunden, **kein** Ausweichen von Angriffen. Waffe und Ausrüstung nach BALANCE §3.2 (Familienfaktor Dolche 0,8 /
Katanas 0,9 / Armbrust 1,0). Referenz = 2,6 × Angriffskraft × M(Stufe) → 350 (Stufe 20) bzw. 1512 (Stufe 60) SPS.
Kampfzeiten sind Mittel aus drei Läufen gegen gleichstufige Gegner (5 Kleine: 3 `core_husk` + 2 `core_spitter`;
Elite: `core_husk`; Siegelwächter 3000 LP; Boss 8000 LP Basis).

| Stufe | Build | SPS ohne Talente/Ausrüstung | SPS voll (× Referenz) | SPS auf 3 Ziele | 5 Kleine | Elite | Siegelwächter | Boss | min. LP Siegelwächter / Boss |
|---|---|---|---|---|---|---|---|---|---|
| 20 | Nachtklinge | 365 | 511 (1,46) | 827 | 4,3 s | 8,2 s | 49 s | 130 s | 44 % / 1 × gefallen je Lauf |
| 20 | Maskenspieler | 324 | 380 (1,08) | 987 | 5,5 s | 13,7 s | 66 s | 174 s | 33 % / 1 × gefallen je Lauf |
| 20 | Seuchenschütze | 375 | 480 (1,37) | 1029 | 2,8 s | 10,3 s | 46 s | 120 s | 82 % / 69 % |
| 60 | Nachtklinge | 964 | 2991 (1,98) | 5637 | 3,4 s | 9,1 s | 56 s | 154 s | 88 % / 46 % |
| 60 | Maskenspieler | 860 | 1786 (1,18) | 4622 | 4,3 s | 22,8 s | 107 s | 268 s | 66 % / 31 % |
| 60 | Seuchenschütze | 998 | 1839 (1,22) | 4729 | 3,0 s | 15,2 s | 74 s | 182 s | 91 % / 60 % |

Zum Vergleich der Vernichter mit seinem eigenen Bot und Kit am selben Tag: Stufe 20 voll 291–525 SPS, Boss 130–211 s;
Stufe 60 voll 1337–3669 SPS, Boss 111–325 s.

Einordnung: Kein Wert liegt mehr als Faktor 2 neben den Zielzeiten aus BALANCE §1. Auffällig bleiben: Elitegegner fallen
der Nachtklinge schneller als 12–20 s (8–9 s); die Nachtklinge liegt auf Stufe 60 am oberen Rand (1,98 × Referenz); auf
Stufe 20 geht der Bot mit den beiden Nahkampf-Builds gegen einen Boss trotz dreier Tränke einmal je Lauf zu Boden, weil er
keinem Angriff ausweicht; der Maskenspieler braucht allein für einen Boss auf Stufe 60 etwas länger als 4 Minuten (seine
Kontrolle und der Partnerschutz sind in SPS nicht enthalten). Fokus war dem Bot, der durchgehend zuschlägt, nie zu knapp.
Die Zahlen hängen vom gemeinsamen Kampfgefühl im Kern ab (Zielmagnet, Nachlauf-Abbruch) und sollten nach dessen Abschluss
neu gemessen werden.
