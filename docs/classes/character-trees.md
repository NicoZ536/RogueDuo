# Charakterbaum und permanente Freischaltungen

Daten: `src/data/content/progression/trees.ts` · Selbsttest: `tests/unit/data/progression-trees.test.ts`
(`npx vitest run tests/unit/data/progression-trees.test.ts`).

Dieses Dokument beschreibt die beiden kontoweiten Bäume – den allgemeinen Charakterbaum `character`
(„Seelenpfad“, 53 Knoten) und den Baum der permanenten Freischaltungen `permanent` („Vermächtnis der Zuflucht“,
28 Knoten) – und listet unter **Engine-Anforderungen** jedes Flag, jedes Skript und jede Konvention auf, die Sim,
Meta und UI umsetzen müssen. Die Knotentabellen sind aus den Daten erzeugt; maßgeblich bleibt `trees.ts`.

## 1. Designabsicht

### 1.1 Charakterbaum `character` (Pool `character`)

- **Für alle sechs Klassen gleich nützlich.** Es gibt keine klassenspezifischen Fähigkeits-ids: nur allgemeine
  Stats, Ability-Mods über `slot:skill` / `slot:dash` und Trigger auf Ereignisse, die jede Klasse auslöst
  (Kill, Krit, Dash, Ultimate, Trank, Seelenakt, Synergie, Wiederbelebung, Raumbeginn, Kugel einsammeln).
  Eigener Zusatzschaden des Baums ist Seelenschaden, damit er zu keiner Klasse „falsch“ aussieht.
- **Vier Flügel, ein Zentrum.** Von der Wurzel (4,0) gehen die Flügel **Körper** (Überleben, Tränke,
  Wiederbelebung), **Geist** (Abklingzeiten, Ressource, Ultimate), **Jagd** (Bewegung, Krit, Beute/Erkundung) und
  **Seele** (Seelenenergie, Statusmeisterschaft) ab. Die Mittelsäule (x 4) ist über ausgegebene Punkte
  freigeschaltet (6 / 15 / 25 / 45) und gehört damit jedem Build; der Abschluss „Ewige Seele“ (4,9) verlangt
  irgendein Schlüsseltalent und führt die Flügel wieder zusammen.
- **Aufbau jedes Flügels (12 Knoten):** Einstieg (5 Ränge, reiner Stat) → zwei Grundknoten → zwei Mechaniken →
  **exklusiver Zweig** (zwei Knoten nebeneinander) → zwei Aufbauknoten → ein Verbindungsknoten → Meisterschaft
  (5 Ränge, ab 20 Punkten) → **Schlüsseltalent** (ab 30 Punkten, kostet 3 Punkte, immer mit Nachteil).
- **Querverbindungen** (immer `requiresAny`, nie Pflicht): Körper↔Geist (`chr_ruhe_vor_dem_sturm` über
  `chr_trankkunde`, `chr_geteilter_schluck` über `chr_wogen_der_macht`), Jagd↔Seele (`chr_seelenmagnet` über
  `chr_plagenkunde`, `chr_zermuerben` über `chr_lauerjaeger`), Zentrum→Geist/Jagd (`chr_zeitdehnung` und
  `chr_trophaeenjagd` über `chr_seelenecho`). Wer breit skillt, überspringt damit einen exklusiven Zweig.
- **Exklusive Zweige (5 Gruppen):** `chr_x_haltung` (Standhaft / Blutzoll: einstecken oder durch Töten heilen),
  `chr_x_fokus` (Wogen der Macht / Geistige Disziplin: schneller oder billiger zaubern), `chr_x_ultimate`
  (Überladung / Sternenstunde: Ultimate als Tempofenster oder häufigeres Ultimate), `chr_x_jagdstil`
  (Hetzjäger / Lauerjäger: zweiter Dash oder Krit-Fenster nach dem Dash), `chr_x_seelenpfad`
  (Seelenbrand / Seelenmantel: Statuseffekte als Flächenschaden oder Seelenakt als Gruppenschutz).
- **Schlüsseltalente:** *Herz des Kolosses* (einmal pro Raum den Tod überleben, dafür −20 % erhaltene Heilung),
  *Zeitschuld* (+1 Aufladung auf allen Fähigkeiten, dafür +30 % Abklingzeit), *Rastloser Jäger* (Schwung durch
  Bewegung, dafür +8 % erlittener Schaden), *Überströmende Seele* (überschüssige Seelenenergie wird
  Ultimate-Ladung, dafür −6 % maximales Leben).
- **Punktebudget:** 137 Ränge, 145 Punkte Gesamtkosten; wegen der exklusiven Gruppen sind höchstens 140 Punkte
  ausgebbar. Bei Seelenrang 100 stehen ≈ 99 Punkte zur Verfügung (≈ 70 %) – etwa zwei komplette Flügel plus
  Zentrum und ein angefangener dritter. Der Baum erzwingt also Entscheidungen, ohne jemanden auszusperren.
- **Stärke:** dauerhafte Stat-Gewinne liegen bei 1–4 % je Punkt; reine Stat-Knoten machen 16 von 53 Knoten aus
  (30 %). Alle übrigen Knoten sind Trigger mit echten `EffectOp`s (29 Knoten), Ability-Mods, Flags oder Zweige.
- **Koop und Solo:** Koop-Knoten haben immer eine Solo-Ersatzwirkung (z. B. `chr_geteilter_schluck`: Schild
  statt Partnerheilung) oder reagieren auch auf den „Letzten Funken“ (`chr_letzter_wille`, `chr_rettende_hand`).

### 1.2 Permanente Freischaltungen `permanent` (Pool `permanent`)

- **Währung:** dauerhafte Seelenscherben (`Profile.soulShards`). `TalentNode.cost` = **Scherben je Rang**. Die
  Kosten fallen entlang einer Voraussetzungskette nie; mehrstufige Ausbauten mit steigendem Preis sind als
  Ketten (I → II → III) modelliert, mehrrangige Knoten kosten je Rang gleich viel.
- **Größenordnung:** 10–300 Scherben je Rang, 2480 Scherben für alles (zum Vergleich: Hub-Gebäudestufen 4/5
  kosten 40–200 Scherben, ein Artefakt-Level 10 × Stufe). Startwerte fürs Balancing.
- **Vier Säulen + Abschluss:** **Vorrat** (Trankladungen, Elixierplatz, Inventar, Trank-Nachfüllung),
  **Überleben** (Seelenfunke, Raumschild, stärkere Rückkehr, Rast, Seelenwacht), **Expedition** (Startscherben,
  Kartensicht, Händlerrabatt und -angebot, Schrein-Neuwurf, Startsegen, vierte Segensoption), **Wissen**
  (Erfahrung, Scherbenumwandlung, Gold, Zier-Freischaltungen). „Ewiger Pakt“ (4,4) verlangt je einen tiefen
  Knoten aus allen vier Säulen.
- **Keine exklusiven Gruppen, keine Punkt-Schwellen:** alles ist auf Dauer kaufbar, die Reihenfolge ist die
  Entscheidung. Reine Stat-Knoten: 4 von 28 (14 %).
- **Abweichung von `docs/GAME_DESIGN.md` §2:** Dort bezahlen Charakterpunkte „allgemeinen Charakterbaum +
  permanente Freischaltungen“. Laut Aufgabenstellung dieses Bereichs wird der Baum `permanent` mit
  Seelenscherben bezahlt; Charakterpunkte gelten nur für `character`. Der Lead sollte §2 entsprechend angleichen.

## 2. Knoten des Charakterbaums

Raster: x 0–8 (Spalte), y 0–9 (Ebene). „Punkte im Baum“ = bereits im Charakterbaum ausgegebene Punkte.

### Zentrum (x 4) — 5 Knoten, 16 Ränge

| Pos | Knoten | Art | Ränge | Wirkung (Rang 1 – Maximalrang) | Voraussetzung |
|---|---|---|---|---|---|
| 4,0 | **Erwachte Seele** `chr_erwachte_seele` | Passiv | 1 | Deine Seele erwacht: +3 % maximales Leben und +3 % Erfahrung. | – |
| 4,3 | **Gefestigtes Band** `chr_gefestigtes_band` | Koop | 1 | Im Kampf heilt dich das Seelenband alle 5 s um 1,5 % deines maximalen Lebens. Steht dein Partner höchstens 8 m entfernt, wird auch er geheilt und ihr erhaltet 1 Seelenenergie. | `chr_erwachte_seele`; 6 Punkte im Baum |
| 4,5 | **Seelenecho** `chr_seelenecho` | Mechanik | 2 | Dein Ultimate gewährt euch 6–12 Seelenenergie. Löst du einen Seelenakt aus, erhältst du 6–12 Ultimate-Ladung. | `chr_gefestigtes_band`; 15 Punkte im Baum |
| 4,7 | **Tänzelnde Seele** `chr_taenzelnde_seele` | Mechanik | 2 | +2–4 % Ausweichchance. Weichst du einem Treffer aus, bewegst du dich 2 s lang 12 % schneller. | `chr_seelenecho`; 25 Punkte im Baum |
| 4,9 | **Ewige Seele** `chr_ewige_seele` | Meisterschaft | 10 | Die Flügel deiner Seele vereinen sich: +1–10 % Schaden und +1–10 % maximales Leben. | `chr_herz_des_kolosses` oder `chr_zeitschuld` oder `chr_rastloser_jaeger` oder `chr_ueberstroemende_seele`; 45 Punkte im Baum |

### Körper (x 0–1) — 12 Knoten, 33 Ränge

| Pos | Knoten | Art | Ränge | Wirkung (Rang 1 – Maximalrang) | Voraussetzung |
|---|---|---|---|---|---|
| 1,1 | **Zähigkeit** `chr_zaehigkeit` | Passiv | 5 | +2–10 % maximales Leben. | `chr_erwachte_seele` |
| 0,2 | **Dicke Haut** `chr_dicke_haut` | Passiv | 3 | +4–12 Rüstung und +1–3 % auf alle Resistenzen. | `chr_zaehigkeit` |
| 1,2 | **Trankkunde** `chr_trankkunde` | Passiv | 3 | Tränke wirken 8–24 % stärker. Auf Rang 3 entfernt ein Trank außerdem 2 negative Effekte. | `chr_zaehigkeit` |
| 0,3 | **Splitterhaut** `chr_splitterhaut` | Mechanik | 3 | Sammelst du eine Lebens- oder Seelenkugel ein, erhältst du 6 s lang einen Schild in Höhe von 2–6 % deines maximalen Lebens. | `chr_dicke_haut` |
| 1,3 | **Zweiter Atem** `chr_zweiter_atem` | Mechanik | 3 | Fällst du unter 30 % Leben, heilst du dich sofort um 6–18 % deines maximalen Lebens (Abklingzeit 45 s). | `chr_trankkunde` |
| 0,4 | **Standhaft** `chr_standhaft` | Zweig | 1 | Erleidest du Schaden, verringert sich dein erlittener Schaden 4 s lang um 10 % (Abklingzeit 10 s). Zusätzlich +3 % maximales Leben. | `chr_splitterhaut` oder `chr_zweiter_atem`; exklusiv: `chr_x_haltung` |
| 1,4 | **Blutzoll** `chr_blutzoll` | Zweig | 1 | +1,5 % Lebensraub. Besiegst du einen Gegner, heilst du dich um 1,5 % deines maximalen Lebens. | `chr_splitterhaut` oder `chr_zweiter_atem`; exklusiv: `chr_x_haltung` |
| 0,5 | **Eiserner Wille** `chr_eiserner_wille` | Passiv | 3 | +8–24 % Widerstand gegen Kontrolleffekte. Auf Rang 3 wirst du unter 30 % Leben 4 s lang unaufhaltsam (Abklingzeit 30 s). | `chr_standhaft` oder `chr_blutzoll` |
| 1,5 | **Geteilter Schluck** `chr_geteilter_schluck` | Koop | 2 | Trinkst du einen Trank, wird dein Partner in 10 m Umkreis um 8–16 % seines maximalen Lebens geheilt. Ist er weiter entfernt oder kämpfst du allein, erhältst du stattdessen 6 s lang einen Schild in Höhe von 5–10 % deines maximalen Lebens. | `chr_standhaft` oder `chr_blutzoll` oder `chr_wogen_der_macht` |
| 1,6 | **Rettende Hand** `chr_rettende_hand` | Koop | 3 | Du belebst 10–30 % schneller wieder, und dein eigenes Ausbluten dauert 5–15 s länger. Nach jeder Wiederbelebung erhaltet ihr beide 5 s lang einen Schild in Höhe von 10 % des maximalen Lebens. | `chr_eiserner_wille` oder `chr_geteilter_schluck` |
| 1,7 | **Lebensquell** `chr_lebensquell` | Meisterschaft | 5 | +2–10 % erhaltene Heilung und +1–5 % maximales Leben. | `chr_rettende_hand`; 20 Punkte im Baum |
| 1,8 | **Herz des Kolosses** `chr_herz_des_kolosses` | Schlüsseltalent | 1 | Einmal pro Raum überlebst du einen tödlichen Treffer mit 1 Leben und bist danach 2 s lang unverwundbar. Dafür ist jede Heilung, die du erhältst, um 20 % verringert. | `chr_lebensquell`; 30 Punkte im Baum; kostet 3 Punkte |

### Geist (x 2–3) — 12 Knoten, 28 Ränge

| Pos | Knoten | Art | Ränge | Wirkung (Rang 1 – Maximalrang) | Voraussetzung |
|---|---|---|---|---|---|
| 3,1 | **Klarer Geist** `chr_klarer_geist` | Passiv | 5 | +1,5–7,5 % Abklingzeitverringerung. | `chr_erwachte_seele` |
| 2,2 | **Innere Quelle** `chr_innere_quelle` | Passiv | 3 | +5–15 % maximale Ressource und +5–15 % Ressourcenregeneration. | `chr_klarer_geist` |
| 3,2 | **Flinke Finger** `chr_flinke_finger` | Passiv | 3 | +3–9 % Wirktempo und +2–6 % Angriffstempo. | `chr_klarer_geist` |
| 2,3 | **Ruhe vor dem Sturm** `chr_ruhe_vor_dem_sturm` | Mechanik | 2 | Zu Beginn jedes Raums erhältst du 15–30 % deiner maximalen Ressource und 4–8 Ultimate-Ladung. | `chr_innere_quelle` oder `chr_trankkunde` |
| 3,3 | **Widerhall** `chr_widerhall` | Modifikation | 3 | Jede 4. Fähigkeit, die du wirkst, verkürzt die laufenden Abklingzeiten deiner Fähigkeiten um 0,5–1,5 s. | `chr_flinke_finger` |
| 2,4 | **Wogen der Macht** `chr_wogen_der_macht` | Zweig | 1 | Die Abklingzeiten deiner Fähigkeiten sind um 10 % kürzer, dafür kosten sie 15 % mehr Ressource. | `chr_ruhe_vor_dem_sturm` oder `chr_widerhall`; exklusiv: `chr_x_fokus` |
| 3,4 | **Geistige Disziplin** `chr_geistige_disziplin` | Zweig | 1 | Deine Fähigkeiten kosten 15 % weniger Ressource, und Grundangriffe erzeugen pro Treffer 1 zusätzliche Ressource. | `chr_ruhe_vor_dem_sturm` oder `chr_widerhall`; exklusiv: `chr_x_fokus` |
| 2,5 | **Überladung** `chr_ueberladung` | Zweig | 1 | Nach deinem Ultimate erhältst du 8 s lang +20 % Angriffs- und Wirktempo und sofort 50 % deiner maximalen Ressource. | `chr_wogen_der_macht` oder `chr_geistige_disziplin`; exklusiv: `chr_x_ultimate` |
| 3,5 | **Sternenstunde** `chr_sternenstunde` | Zweig | 1 | Dein Ultimate lädt 12 % schneller. Besiegst du einen Elitegegner, erhältst du 8 Ultimate-Ladung. | `chr_wogen_der_macht` oder `chr_geistige_disziplin`; exklusiv: `chr_x_ultimate` |
| 3,6 | **Zeitdehnung** `chr_zeitdehnung` | Mechanik | 2 | Dein Ultimate verkürzt die laufenden Abklingzeiten deiner Fähigkeiten um 25–50 %. | `chr_ueberladung` oder `chr_sternenstunde` oder `chr_seelenecho` |
| 3,7 | **Arkane Schärfe** `chr_arkane_schaerfe` | Meisterschaft | 5 | +1,5–7,5 % Fähigkeitsschaden und +3–15 % Ultimate-Schaden. | `chr_zeitdehnung`; 20 Punkte im Baum |
| 3,8 | **Zeitschuld** `chr_zeitschuld` | Schlüsseltalent | 1 | Jede deiner Fähigkeiten erhält 1 zusätzliche Aufladung, ihre Abklingzeiten sind dafür 30 % länger. | `chr_arkane_schaerfe`; 30 Punkte im Baum; kostet 3 Punkte |

### Jagd (x 5–6) — 12 Knoten, 30 Ränge

| Pos | Knoten | Art | Ränge | Wirkung (Rang 1 – Maximalrang) | Voraussetzung |
|---|---|---|---|---|---|
| 5,1 | **Leichtfuß** `chr_leichtfuss` | Passiv | 5 | +1,2–6 % Bewegungstempo. | `chr_erwachte_seele` |
| 5,2 | **Scharfes Auge** `chr_scharfes_auge` | Passiv | 3 | +1–3 % kritische Trefferchance und +3–9 % kritischer Schaden. | `chr_leichtfuss` |
| 6,2 | **Schatzsucher** `chr_schatzsucher` | Passiv | 3 | +6–18 % Goldfund und +3–9 % Fundglück. | `chr_leichtfuss` |
| 5,3 | **Jagdrausch** `chr_jagdrausch` | Mechanik | 3 | Besiegst du einen Gegner, erhältst du 4 s lang +3–9 % Bewegungstempo und +2–6 % Angriffstempo. | `chr_scharfes_auge` |
| 6,3 | **Seelenmagnet** `chr_seelenmagnet` | Mechanik | 2 | +25–50 % Aufsammelradius. Jede eingesammelte Lebens- oder Seelenkugel stellt 6 % deiner maximalen Ressource wieder her. | `chr_schatzsucher` oder `chr_plagenkunde` |
| 5,4 | **Hetzjäger** `chr_hetzjaeger` | Zweig | 1 | Dein Dash erhält 1 zusätzliche Aufladung, seine Abklingzeit ist dafür 20 % länger. | `chr_jagdrausch` oder `chr_seelenmagnet`; exklusiv: `chr_x_jagdstil` |
| 6,4 | **Lauerjäger** `chr_lauerjaeger` | Zweig | 1 | Nach einem Dash hast du 3 s lang +10 % kritische Trefferchance. | `chr_jagdrausch` oder `chr_seelenmagnet`; exklusiv: `chr_x_jagdstil` |
| 5,5 | **Gnadenstoß** `chr_gnadenstoss` | Mechanik | 3 | Kritische Treffer gegen Gegner unter 35 % Leben verursachen zusätzlich 20–60 % deines Angriffsschadens als Seelenschaden (höchstens einmal pro Sekunde). | `chr_hetzjaeger` oder `chr_lauerjaeger` |
| 6,5 | **Beutegespür** `chr_beutegespuer` | Mechanik | 1 | Truhen, Geheimwände und Kugeln des aktuellen Raums werden auf der Minikarte markiert. Zusätzlich +4 % Fundglück. | `chr_hetzjaeger` oder `chr_lauerjaeger` |
| 5,6 | **Trophäenjagd** `chr_trophaeenjagd` | Mechanik | 2 | Besiegst du einen Elitegegner, erhältst du 30 s lang +2–4 % Schaden und +8–16 % Fundglück (bis zu 3-fach stapelbar). | `chr_gnadenstoss` oder `chr_beutegespuer` oder `chr_seelenecho` |
| 5,7 | **Meisterjäger** `chr_meisterjaeger` | Meisterschaft | 5 | +3–15 % kritischer Schaden und +1,5–7,5 % Schaden gegen Elitegegner. | `chr_trophaeenjagd`; 20 Punkte im Baum |
| 5,8 | **Rastloser Jäger** `chr_rastloser_jaeger` | Schlüsseltalent | 1 | Solange du im Kampf in Bewegung bleibst, baust du alle 0,5 s eine Stufe Schwung auf (bis zu 6): je Stufe +2 % Schaden und +1 % Bewegungstempo. Stehst du länger als 1,5 s still, verfällt der Schwung. Dafür erleidest du 8 % mehr Schaden. | `chr_meisterjaeger`; 30 Punkte im Baum; kostet 3 Punkte |

### Seele (x 7–8) — 12 Knoten, 30 Ränge

| Pos | Knoten | Art | Ränge | Wirkung (Rang 1 – Maximalrang) | Voraussetzung |
|---|---|---|---|---|---|
| 7,1 | **Seelendurst** `chr_seelendurst` | Passiv | 5 | +3–15 % erhaltene Seelenenergie. | `chr_erwachte_seele` |
| 7,2 | **Plagenkunde** `chr_plagenkunde` | Passiv | 3 | +3–9 % Statuschance und +4–12 % Statusdauer. | `chr_seelendurst` |
| 8,2 | **Seelenlese** `chr_seelenlese` | Mechanik | 3 | Besiegst du einen Elitegegner, erhaltet ihr 4–12 Seelenenergie. | `chr_seelendurst` |
| 7,3 | **Peiniger** `chr_peiniger` | Passiv | 3 | +2–6 % Schaden gegen Gegner mit negativen Effekten. Auf Rang 3 werden Gegner, die du mit einem Statuseffekt belegst, zusätzlich 3 s lang verwundbar (Abklingzeit 8 s). | `chr_plagenkunde` |
| 8,3 | **Resonanzgespür** `chr_resonanzgespuer` | Koop | 2 | Löst du eine Synergie aus, erhaltet ihr beide 3–6 Ultimate-Ladung und du gewinnst 8–16 % deiner maximalen Ressource zurück. | `chr_seelenlese` |
| 7,4 | **Seelenbrand** `chr_seelenbrand` | Zweig | 1 | Belegst du einen Gegner mit einem Statuseffekt, entlädt sich Seelenfeuer: 35 % deines Angriffsschadens als Seelenschaden an allen Gegnern in 2,5 m Umkreis (Abklingzeit 1,5 s). | `chr_peiniger` oder `chr_resonanzgespuer`; exklusiv: `chr_x_seelenpfad` |
| 8,4 | **Seelenmantel** `chr_seelenmantel` | Zweig | 1 | Löst du einen Seelenakt aus, erhaltet ihr beide 6 s lang einen Schild in Höhe von 12 % des maximalen Lebens und verliert je 1 negativen Effekt. | `chr_peiniger` oder `chr_resonanzgespuer`; exklusiv: `chr_x_seelenpfad` |
| 7,5 | **Zermürben** `chr_zermuerben` | Modifikation | 3 | Treffer deiner Fähigkeiten haben eine Chance von 5–15 %, den Gegner 4 s lang zu schwächen. | `chr_seelenbrand` oder `chr_seelenmantel` oder `chr_lauerjaeger` |
| 8,5 | **Seelenstrom** `chr_seelenstrom` | Mechanik | 2 | Ein Seelenakt verkürzt die laufenden Abklingzeiten deiner Fähigkeiten um 15–30 % und stellt 20–40 % deiner maximalen Ressource wieder her. | `chr_seelenbrand` oder `chr_seelenmantel` |
| 7,6 | **Letzter Wille** `chr_letzter_wille` | Koop | 1 | Geht dein Partner zu Boden, erhaltet ihr 15 Seelenenergie und du bewegst dich 8 s lang 20 % schneller und erleidest 15 % weniger Schaden. Jede Wiederbelebung gewährt euch 10 Seelenenergie. | `chr_zermuerben` oder `chr_seelenstrom` |
| 7,7 | **Seelenmeister** `chr_seelenmeister` | Meisterschaft | 5 | +1–5 % Schaden gegen Gegner mit negativen Effekten und +2–10 % erhaltene Seelenenergie. | `chr_letzter_wille`; 20 Punkte im Baum |
| 7,8 | **Überströmende Seele** `chr_ueberstroemende_seele` | Schlüsseltalent | 1 | Seelenenergie über dem Maximum verfällt nicht mehr: Der Überschuss wird zu 50 % in Ultimate-Ladung für dich umgewandelt. Dafür ist dein maximales Leben um 6 % verringert. | `chr_seelenmeister`; 30 Punkte im Baum; kostet 3 Punkte |

## 3. Knoten der permanenten Freischaltungen

Raster: x 0–8, y 0–5. Kosten in Seelenscherben je Rang.

### Zentrum (x 4) — 2 Knoten, 310 Scherben

| Pos | Knoten | Ränge | Scherben je Rang | Wirkung (Rang 1 – Maximalrang) | Voraussetzung |
|---|---|---|---|---|---|
| 4,0 | **Seelenanker** `prm_seelenanker` | 1 | 10 | Der erste Splitter bindet dich an die Letzte Zuflucht: +2 % Erfahrung. Schaltet den Titel „Scherbensammler“ frei. | – |
| 4,4 | **Ewiger Pakt** `prm_ewiger_pakt` | 1 | 300 | Vorrat, Überleben, Expedition und Wissen sind gemeistert: +3 % maximales Leben und +3 % Schaden. Schaltet das Banner „Ewiger Pakt“ frei. | `prm_trankguertel_2` + `prm_seelenwacht` + `prm_weitsicht_2` + `prm_goldene_haende` |

### Vorrat (x 0–1) — 7 Knoten, 415 Scherben

| Pos | Knoten | Ränge | Scherben je Rang | Wirkung (Rang 1 – Maximalrang) | Voraussetzung |
|---|---|---|---|---|---|
| 1,1 | **Trankgürtel I** `prm_trankguertel_1` | 1 | 20 | +1 Trankladung. | `prm_seelenanker` |
| 0,2 | **Geräumiger Rucksack I** `prm_rucksack_1` | 1 | 20 | Dein Inventar fasst 20 Gegenstände mehr. | `prm_trankguertel_1` |
| 1,2 | **Elixierhalter** `prm_elixierhalter` | 1 | 45 | Du kannst 1 zusätzliches Elixier für die nächste Expedition vorbereiten. | `prm_trankguertel_1` |
| 0,3 | **Geräumiger Rucksack II** `prm_rucksack_2` | 1 | 40 | Dein Inventar fasst weitere 20 Gegenstände. | `prm_rucksack_1` |
| 1,3 | **Trankgürtel II** `prm_trankguertel_2` | 1 | 90 | +1 weitere Trankladung. | `prm_elixierhalter` |
| 0,4 | **Geräumiger Rucksack III** `prm_rucksack_3` | 1 | 80 | Dein Inventar fasst weitere 20 Gegenstände. | `prm_rucksack_2` |
| 1,4 | **Nachfüllung** `prm_nachfuellung` | 1 | 120 | Der erste Elitegegner, der in einem Raum fällt, füllt 1 deiner Trankladungen wieder auf. | `prm_trankguertel_2` |

### Überleben (x 2–3) — 5 Knoten, 315 Scherben

| Pos | Knoten | Ränge | Scherben je Rang | Wirkung (Rang 1 – Maximalrang) | Voraussetzung |
|---|---|---|---|---|---|
| 3,1 | **Zusätzlicher Seelenfunke** `prm_seelenfunke` | 1 | 30 | Ihr beginnt jede Expedition mit 1 zusätzlichen Seelenfunken. | `prm_seelenanker` |
| 2,2 | **Schutz der Schwelle** `prm_schutz_der_schwelle` | 3 | 30 | Zu Beginn jedes Raums erhältst du 12 s lang einen Schild in Höhe von 4–12 % deines maximalen Lebens. | `prm_seelenfunke` |
| 3,2 | **Starke Rückkehr** `prm_starke_rueckkehr` | 2 | 35 | Wirst du wiederbelebt, kehrst du mit zusätzlichen 10–20 % deines maximalen Lebens zurück. | `prm_seelenfunke` |
| 2,3 | **Rastmeister** `prm_rastmeister` | 1 | 45 | Rasträume und Brunnen heilen dich um zusätzliche 15 % deines maximalen Lebens. | `prm_schutz_der_schwelle` |
| 3,3 | **Seelenwacht** `prm_seelenwacht` | 1 | 80 | Geht dein Partner zu Boden oder wird einer von euch wiederbelebt, erhältst du 8 s lang einen Schild in Höhe von 20 % deines maximalen Lebens. | `prm_starke_rueckkehr` |

### Expedition (x 5–6) — 9 Knoten, 1020 Scherben

| Pos | Knoten | Ränge | Scherben je Rang | Wirkung (Rang 1 – Maximalrang) | Voraussetzung |
|---|---|---|---|---|---|
| 5,1 | **Startkapital I** `prm_startkapital_1` | 1 | 15 | Ihr beginnt jede Expedition mit 25 zusätzlichen Seelenscherben. | `prm_seelenanker` |
| 5,2 | **Startkapital II** `prm_startkapital_2` | 1 | 40 | Ihr beginnt jede Expedition mit weiteren 25 Seelenscherben. | `prm_startkapital_1` |
| 6,2 | **Weitsicht I** `prm_weitsicht_1` | 1 | 30 | Die Expeditionskarte zeigt 1 zusätzliche Ebene im Voraus. | `prm_startkapital_1` |
| 5,3 | **Feilscher** `prm_feilscher` | 3 | 45 | Händler verlangen von dir 5–15 % weniger Seelenscherben. | `prm_startkapital_2` |
| 6,3 | **Weitsicht II** `prm_weitsicht_2` | 1 | 90 | Die Expeditionskarte zeigt 1 weitere Ebene im Voraus. | `prm_weitsicht_1` |
| 5,4 | **Erlesene Ware** `prm_erlesene_ware` | 1 | 80 | Händler bieten 1 zusätzliche Ware an. | `prm_feilscher` |
| 6,4 | **Gunst der Schreine** `prm_schreingunst` | 2 | 100 | Du darfst die Segensauswahl an Schreinen 1–2-mal pro Expedition neu auswürfeln. | `prm_weitsicht_2` |
| 5,5 | **Segen des Aufbruchs** `prm_segen_des_aufbruchs` | 1 | 180 | Du beginnst jede Expedition mit 1 zufälligen gewöhnlichen oder ungewöhnlichen Segen. | `prm_erlesene_ware` |
| 6,5 | **Vierte Gabe** `prm_vierte_gabe` | 1 | 250 | Bei jeder Segenswahl steht dir 1 zusätzliche Option zur Auswahl. | `prm_schreingunst` |

### Wissen (x 7–8) — 5 Knoten, 420 Scherben

| Pos | Knoten | Ränge | Scherben je Rang | Wirkung (Rang 1 – Maximalrang) | Voraussetzung |
|---|---|---|---|---|---|
| 7,1 | **Seelenstudium** `prm_seelenstudium` | 5 | 15 | +3–15 % Erfahrung. | `prm_seelenanker` |
| 7,2 | **Scherbenlese** `prm_scherbenlese` | 3 | 40 | Am Ende einer Expedition bleiben dir 10–30 % mehr Seelenscherben dauerhaft erhalten. | `prm_seelenstudium` |
| 8,2 | **Zier: Seelenflamme** `prm_zier_seelenflamme` | 1 | 30 | Schaltet die Aura „Seelenflamme“ frei. | `prm_seelenstudium` |
| 7,3 | **Goldene Hände** `prm_goldene_haende` | 3 | 45 | +5–15 % Goldfund. | `prm_scherbenlese` |
| 8,3 | **Zier: Sternenspur** `prm_zier_sternenspur` | 1 | 60 | Schaltet die Spur „Sternenspur“ frei. | `prm_zier_seelenflamme` |

## 4. Engine-Anforderungen

Maschinenlesbare Quelle: `PROGRESSION_FLAGS` und `PROGRESSION_SCRIPTS` in `trees.ts` (Leser, Koop-Regel,
Zahlen). Der Selbsttest stellt sicher, dass jedes verwendete Flag/Skript dort und in diesem Dokument steht.
Stand der Prüfung gegen die Engine: `src/sim/combat/effects.ts`, `triggers.ts`, `src/sim/build/*.ts`,
`src/sim/coop/revive.ts` zum Zeitpunkt der Abgabe (Sim noch in Arbeit).

**Gesamt: 22 Flags + 1 Effekt-Skript = 23 Engine-Anforderungen**, dazu 9 Konventionen (4.5), von denen 6 in der
aktuellen Engine bereits vollständig und 2 teilweise umgesetzt sind.

### 4.1 Grundlagen (gelten für alle Flags)

- **Woher die Sim die Ränge kennt:** Die App legt `Profile.characterTalents` (Ränge **beider** Bäume) zusammen
  mit den Klassentalenten in `PlayerLoadout.talents`. `compileBuild` verarbeitet sie bereits (nicht-Koop-Bäume
  ohne `classId`). Flags landen in `CompiledBuild.flags`.
- **Zählflags** enden auf `_+<n>`: jede Quelle (× Rang) erhöht den Zähler, Wirkung = `<n>` ×
  `build.flagCount(flag)`. Mehrere Knoten dürfen dasselbe Flag setzen (z. B. drei Rucksack-Knoten).
  Flags ohne Suffix sind Schalter (`build.hasFlag`).
- **Koop-Regel (`scope`):** `player` = wirkt nur für den Besitzer; `team_sum` = Zähler beider Spieler werden
  addiert; `team_max` = der höhere Zähler gilt für den gemeinsamen Run.
- **Meta-Flags** (Leser `meta`) liest die Meta-Schicht direkt aus `Profile.characterTalents` über die
  Baumdefinition (Summe über Knoten: `perRank.flags` × Rang, `atRank1.flags` × 1), nicht über die Sim.

### 4.2 Flags des Charakterbaums

| Flag | Leser | Koop | Exaktes Verhalten |
|---|---|---|---|
| `bleedout_time_+5` | Sim | player | `playerDowned` (coop/revive.ts): Ausblutzeit des **zu Boden gegangenen** Spielers = `BLEED_OUT_TIME` + 5 s × Zähler. Nur im Koop relevant (solo gibt es kein Ausbluten). Quelle: `chr_rettende_hand` (1–3). |
| `cheat_death_per_room` | Sim | player | Schadens-Pipeline: Würde ein Treffer die LP eines Spielers mit diesem Flag auf ≤ 0 senken und ist der Effekt in diesem Raum noch unverbraucht → LP = 1 (`hp`), restlicher Schaden verfällt, 2 s unverwundbar (`invulnerable`, wie `invulnT` nach Wiederbelebung), Effekt als verbraucht markieren, Float-Text „Herz des Kolosses“. Greift **vor** kampfunfähig / „Letzter Funke“. `onLowHp`-Trigger feuern normal. Zurücksetzen bei Raumbeginn und Expeditionsstart. Quelle: `chr_herz_des_kolosses`. |
| `reveal_room_secrets` | Sim + UI | team_max | Hat ein anwesender Spieler das Flag, markiert die Sim beim Betreten eines Raums alle Truhen, Geheimwände (`secret_wall`) und liegenden Lebens-/Seelenkugeln als „aufgedeckt“ (inkl. später erscheinender Kugeln); die UI zeichnet dafür Marker auf der Minikarte beider Spieler. Geheimwände bleiben verschlossen – nur ihre Position wird gezeigt. Falls der Snapshot dafür noch kein Feld hat: additiv ergänzen. Quelle: `chr_beutegespuer`. |
| `soul_overflow_to_ult` | Sim | player | `World.addSoulEnergy`: Bei positivem Zuwachs ist Überschuss = max(0, alt + Betrag − `SOUL_ENERGY_MAX`). Jeder anwesende, stehende Spieler mit dem Flag erhält Überschuss × 0,5 (`ratio`) Ultimate-Ladung (auf 0–100 begrenzt). Haben beide das Flag, erhält jeder die volle Umwandlung. Quelle: `chr_ueberstroemende_seele`. |

### 4.3 Flags des Baums der permanenten Freischaltungen

| Flag | Leser | Koop | Exaktes Verhalten |
|---|---|---|---|
| `inventory_capacity_+20` | Meta | player | Effektive Lagerkapazität = `Profile.inventoryCapacity` (Basis, `ECONOMY.inventoryCapacity`) + 20 × Zähler. Empfehlung: bei jeder Abfrage ableiten statt den gespeicherten Wert zu erhöhen. Quelle: `prm_rucksack_1..3` (Zähler 0–3 → +60). |
| `elixir_slot_+1` | Meta + UI | player | Maximale Länge von `Profile.activeElixirs` = Alchemisten-Leiter (`alchemist.elixirs.<n>`) + 1 × Zähler; die UI zeigt den zusätzlichen Platz. Wirkt nur, wenn Elixiere überhaupt freigeschaltet sind. Quelle: `prm_elixierhalter`. |
| `potion_refill_on_elite` | Sim | player | Stirbt in einem Raum der **erste** Elitegegner / Siegelwächter (einmal pro Raum, `perRoom` 1, egal wer ihn tötet), erhält jeder anwesende Spieler mit dem Flag +1 Trankladung (`charges`), begrenzt auf `potionsMax`. Quelle: `prm_nachfuellung`. |
| `revive_token_+1` | Sim | team_sum | Expeditionsstart: Seelenfunken = Basis (`START_REVIVE_TOKENS` bzw. Hub-Leiter `portal.sparks.<n>`) + 1 × Summe der Zähler beider Spieler (Quellen aus dem Koop-Baum zählen dabei nur einmal – verbindliche Regel der Sim, siehe `docs/SIM_GUIDE.md` „Verbindliche Semantik“). Solo: der Zähler erhöht stattdessen die Anzahl der „Letzten Funken“ pro Run (1 + Zähler; `lastSparkUsed` wird zum Zähler). Quelle: `prm_seelenfunke`. |
| `revive_hp_+10` | Sim | player | `revivePlayer`: LP-Anteil bei der Rückkehr = `REVIVE_HP` + 0,10 × Zähler des **wiederbelebten** Spielers (max. 1,0). Gilt für Partner-Wiederbelebung, „Letzter Funke“ und Seelenakt. Quelle: `prm_starke_rueckkehr` (1–2 → 50 % / 60 %). |
| `rest_heal_+15` | Sim | player | Rasträume (`campfire_rest`) und Brunnen (`fountain`): der Spieler mit dem Flag wird zusätzlich um 15 % seiner maximalen LP × Zähler geheilt (auf maximale LP begrenzt). Quelle: `prm_rastmeister`. |
| `start_shards_+25` | Sim | team_sum | Expeditionsstart: `run.shards` += 25 × (Zähler Spieler 1 + Zähler Spieler 2). **Wichtig:** Dieses Startkapital zählt bei der Umwandlung am Run-Ende nicht mit – umgewandelt wird nur max(0, Restscherben − Startkapital), sonst ließen sich dauerhafte Scherben gratis erzeugen. Quelle: `prm_startkapital_1/2`. |
| `map_reveal_layers_+1` | Sim + UI | team_max | Expeditionskarte: Raumtypen sind bis zur aktuellen Ebene + Basis-Sichtweite + höchster Zähler sichtbar; Knoten dahinter zeigt die UI als unbekannt („?“). Geheimräume (`MapNode.hidden`) bleiben verborgen. Zeigt die Karte bisher alles, muss zuerst die Basis-Sichtweite eingeführt werden (Vorschlag: 2 Ebenen). Quelle: `prm_weitsicht_1/2`. |
| `merchant_discount_+5` | Sim | player | `shopBuy`: Preis für den **kaufenden** Spieler = ⌈Preis × (1 − 0,05 × Zähler)⌉, mindestens 1. Die UI zeigt jedem Spieler seinen eigenen Preis. Quelle: `prm_feilscher` (1–3 → 5–15 %). |
| `merchant_offers_+1` | Sim | team_max | Händlerraum: Anzahl der gewürfelten Angebote + höchster Zähler (zusätzliches Angebot aus derselben Tabelle). Quelle: `prm_erlesene_ware`. |
| `shrine_reroll_+1` | Sim + UI | player | Pro Expedition hat der Spieler `Zähler` Neuwürfe. Ein Neuwurf ersetzt alle Optionen seiner offenen Segenswahl an einem **Schrein** durch neue (ohne die gerade gezeigten). **Vertragslücke:** `InputCmd` kennt keinen Neuwurf – additiv `{ c: 'boonReroll' }` ergänzen und in `boonChoice[i]` die verbleibenden Neuwürfe mitschicken (`rerolls?: number`), damit die UI den Knopf anzeigen kann. Quelle: `prm_schreingunst` (1–2). |
| `start_boon_+1` | Sim | player | Expeditionsstart: der Spieler erhält `Zähler` zufällige Segen der Seltenheit gewöhnlich oder ungewöhnlich (klassenpassend, über den Run-Rng), ohne Auswahl. Quelle: `prm_segen_des_aufbruchs`. |
| `boon_options_+1` | Sim + UI | player | Jede Segenswahl dieses Spielers (Schrein, Ereignis, Raumbelohnung) bietet 3 + Zähler Optionen. Die UI muss 4 Karten darstellen können. Quelle: `prm_vierte_gabe`. |
| `shard_conversion_+10` | Meta | player | Run-Abrechnung: dauerhafte Scherben dieses Spielers = Basisbetrag × (1 + 0,10 × Zähler), abgerundet. Jeder Spieler rechnet mit seinem eigenen Zähler. Quelle: `prm_scherbenlese` (1–3 → +10–30 %). |
| `cosmetic_title_scherbensammler` | Meta | player | Zier-Marker, siehe unten. Quelle: `prm_seelenanker`. |
| `cosmetic_aura_seelenflamme` | Meta | player | Zier-Marker. Quelle: `prm_zier_seelenflamme`. |
| `cosmetic_trail_sternenspur` | Meta | player | Zier-Marker. Quelle: `prm_zier_sternenspur`. |
| `cosmetic_banner_ewiger_pakt` | Meta | player | Zier-Marker. Quelle: `prm_ewiger_pakt`. |

**Zier-Marker:** Flags der Form `cosmetic_<kind>_<name>` (`kind` ∈ aura, trail, tint, title, banner, weapon_glow).
Die Meta-Schicht trägt beim Kauf die `CosmeticDef`-id `cos_<kind>_<name>` (z. B. `cos_aura_seelenflamme`) in
`Profile.cosmetics.owned` ein, sofern `DB.cosmetics` sie kennt; sonst bleibt das Flag ein folgenloser Marker.
Die vier `CosmeticDef`s (`cos_title_scherbensammler`, `cos_aura_seelenflamme`, `cos_trail_sternenspur`,
`cos_banner_ewiger_pakt`) stehen in `src/data/content/progression/story.ts`. Wer die Knoten schon besitzt, erhält sie
beim nächsten Laden. Banner werden nicht getragen, sie hängen in der Trophäenhalle.

### 4.4 Effekt-Skript

| Skript-id | Aufruf | Exaktes Verhalten |
|---|---|---|
| `char_momentum` | `chr_rastloser_jaeger`: Trigger `chr_t_rastlos`, `onInterval` alle 0,5 s (nur im Kampf) | Über `registerEffectScript` registrieren. Argumente: `buff` (Buff-id, hier `chr_schwung`), `maxStacks` (6), `power` (0,02 je Stufe), `moveSpeed` (0,01 je Stufe), `minSpeed` (1 m/s), `idleReset` (1,5 s). Bewegt sich der Besitzer (`c.src`) in diesem Tick schneller als `minSpeed` (Dash zählt): `addBuff(src, buff, 'Schwung', 'wind:gold', [power add, moveSpeed add], idleReset, maxStacks)` – also +1 Stufe und Dauer auffrischen. Bewegt er sich nicht: nichts tun; der Buff läuft `idleReset` Sekunden nach dem letzten Bewegungs-Tick von selbst aus (alle Stufen). Die Stat-Liste muss ein wiederverwendetes Array sein (kein Allokieren pro Tick). |

### 4.5 Konventionen

| # | Konvention | Betroffene Knoten | Stand |
|---|---|---|---|
| 1 | **Rang-Skalierung von Triggern:** Trigger in `perRank` laufen mit `scale = Rang`; skaliert werden `coeff`, `flat`, `pctMaxHp`, `pctTargetMaxHp`, `amount`, `pct`, `seconds` und Buff-Stat-Werte. Nicht skaliert: `chance`, `icd`, `interval`, Bedingungen, `duration`, `radius`, `count`, `maxStacks`. Die `descValues` rechnen genau so. | alle mehrrangigen Trigger-Knoten (z. B. `chr_zweiter_atem`, `chr_jagdrausch`, `chr_zeitdehnung`, `prm_schutz_der_schwelle`) | erfüllt (`effects.ts`) |
| 2 | **`cooldown` ohne `ability`** wirkt auf alle Fähigkeiten im Slot `skill`, die gerade abklingen (nicht Grundangriff, Dash, Ultimate). | `chr_widerhall`, `chr_zeitdehnung`, `chr_seelenstrom` | erfüllt |
| 3 | **Trigger-Schaden ist ein Proc** (`HF.Proc`): löst keine `onHit`/`onCrit`-Trigger aus; `canCrit: false` → kein Krit. | `chr_gnadenstoss`, `chr_seelenbrand` | erfüllt |
| 4 | **`partnerBeyond`** ist auch wahr, wenn es keinen (stehenden) Partner gibt – so bekommen Solo-Spieler die Ersatzwirkung. | `chr_gefestigtes_band`, `chr_geteilter_schluck` | erfüllt (`triggers.ts`) |
| 5 | **Status über Ability-Mod:** Param `st_weaken` (Chance je Treffer) und `st_weaken_dur` (Sekunden) auf `slot:skill`. | `chr_zermuerben` | erfüllt (`build/ability.ts`) |
| 6 | **`onRevive`** feuert für den Wiederbelebten **und** den Wiederbelebenden, auch beim „Letzten Funken“; **`onAllyDowned`** nur im Koop. Haben beide Spieler `chr_rettende_hand`, stapeln sich die Schilde (2 × 10 %). | `chr_rettende_hand`, `chr_letzter_wille`, `prm_seelenwacht` | erfüllt (`coop/revive.ts`) |
| 7 | **Ereignisse, die die Sim feuern muss:** `onPickup` (Lebens-/Seelenkugel eingesammelt), `onPotion` (Trank benutzt), `onRoomStart`, `onDodge`, `onSoulAct`, `onSynergy`, `onEliteKill`, `onUltimate`, `onCast`, `onDash`. Beim Prüfen war nur `onRoomStart` noch nicht verdrahtet (`fireTriggersAll` existiert, der Szenen-Code ruft es noch nicht auf). Hinweis: `onPickup` feuert bei Lebenskugeln nur, wenn sie tatsächlich aufgenommen werden (nicht bei vollen LP). | `chr_ruhe_vor_dem_sturm`, `prm_schutz_der_schwelle` (onRoomStart); übrige Ereignisse: viele Knoten | teilweise |
| 8 | **Stats, die Sim/Meta auswerten müssen.** In der Sim bereits gelesen: `potionCharges`, `potionPower`, `reviveSpeed`, `pickupRadius`, `ultCharge`, `soulGain` (es gilt der höhere Wert beider Spieler – `chr_seelendurst` stapelt im Koop also nicht), `healTaken`, `dashCharges`, `ccResist`, `dodge`, `resourceOnHit`, `goldFind`. Noch nirgends gelesen: `xpGain`, `magicFind` (Run-Abrechnung / Loot-Generator). `healTaken` und `maxHp` mit `more` und negativem Wert sind echte Abzüge (Schlüsseltalente). | viele | teilweise |
| 9 | **Meta-Regeln für die Pools** (siehe 4.6). | beide Bäume | offen |

Buff-ids des Charakterbaums (für HUD-Icons und Tests): `chr_taenzelnd`, `chr_standhaft`, `chr_ueberladung`,
`chr_jagdrausch`, `chr_lauerjaeger`, `chr_trophaee` (bis 3 Stufen), `chr_letzter_wille`, `chr_schwung`
(vom Skript `char_momentum`, bis 6 Stufen).

### 4.6 Meta-Regeln (src/meta, Talent-Verwaltung)

- **Pool `character`:** verfügbare Punkte = Seelenrang − 1 + `Profile.bonusCharacterPoints` (≈ 99 bei Rang 100);
  ausgegeben = Σ Rang × `cost` über die Knoten des Baums `character`. Der Baum `permanent` verbraucht **keine**
  Charakterpunkte.
- **Pool `permanent`:** ein Rang kostet `cost` Seelenscherben aus `Profile.soulShards`; Kauf nur bei erfüllten
  `requires`. Die Ränge stehen wie beim Charakterbaum in `Profile.characterTalents`.
- **`requiredPoints`** = bereits im selben Baum ausgegebene Punkte (Rang × `cost`), ohne den Knoten selbst.
  **`exclusiveGroup`:** höchstens ein Knoten der Gruppe darf Rang ≥ 1 haben. **`requiresAny`:** ein Knoten der
  Liste genügt. Beim Zurücknehmen einzelner Ränge muss der Baum gültig bleiben (Voraussetzungen und Schwellen
  aller übrigen Knoten).
- **Respec:** `character` nach GAME_DESIGN §2 (Gold, erste Rücksetzung gratis). `permanent` ist **nicht**
  zurücksetzbar (sonst ließen sich z. B. Inventarplätze unter den Füllstand senken); falls doch gewünscht, muss
  die Rückgabe an freien Inventarplatz und leere Elixierplätze gebunden werden.
- **UI:** Platzhalter `{v}` / `{v2}` mit `descValues[key][rang − 1]` füllen (bei Rang 0 den Wert für Rang 1,
  beim Vergleich „nächster Rang“ den Folgewert). Prozentwerte stehen bereits als Prozentzahl in `descValues`
  (8 = 8 %), Dezimalzahlen sind mit Komma auszugeben (1,5). Beim Baum `permanent` ist die Kostenanzeige
  „Scherben“ statt „Punkte“.

## 5. Selbsttest

`tests/unit/data/progression-trees.test.ts` prüft: Registrierung und Knotenzahlen; eindeutige, korrekt
präfigierte ids und Namen; Rasterpositionen ohne Kollision; Voraussetzungen existieren und zeigen immer auf eine
höhere Ebene (damit azyklisch); exklusive Zweige liegen nebeneinander und teilen ihre Voraussetzungen; vier
Flügel mit je einem Schlüsseltalent samt Nachteil, Querverbindungen bleiben optional; jeder Knoten ist mit einer
gültigen Verteilung erreichbar (Charakterbaum: innerhalb von 99 Punkten); Scherbenkosten fallen nie entlang
einer Kette; Icons, Stat-ids, Status-ids, Schadenstypen und Trigger-Ereignisse sind gültig; nur generische
Ability-Selektoren; jeder Platzhalterwert und jede Zahl im Beschreibungstext stammt aus den Daten des Knotens;
Flags/Skripte sind deklariert und hier dokumentiert; reine Stat-Knoten ≤ 35 % je Baum; Stärke-Leitplanken.

**Gegenprobe mit der Engine (einmalig, nicht Teil der Testdatei, weil Sim und Klassen noch in Arbeit sind):**
Alle 81 Knoten auf Maximalrang durch `compileBuild` für Nekromant und Paladin geschickt → 0 Warnungen,
36 Trigger, alle 22 Flags mit den erwarteten Zählern; `slot:skill` / `slot:dash`-Mods wirken (z. B. Abklingzeit
6 s × 0,9 × 1,3 = 7,02 s, 2 Aufladungen, Schwäche-Chance 15 % für 4 s); keine doppelten Knoten-ids über alle
306 derzeit vorhandenen Talentknoten.

## 6. Bekannte Lücken

- Die Zahlen sind Startwerte; ohne laufende Sim wurden weder Kampfwirkung noch Scherben-Ökonomie gemessen.
- `CosmeticDef`s für die vier Zier-Marker fehlen noch (4.3).
- Vertragslücken: Neuwurf-Kommando für Schreine (`shrine_reroll_+1`), ggf. Snapshot-Felder für aufgedeckte
  Raumgeheimnisse und für die Kartensichtweite.
- Die Baumdatei hat wegen der beiden Bäume in einer Datei lange Zeilen; bei weiterem Wachstum in
  `trees_character.ts` / `trees_permanent.ts` teilen.
