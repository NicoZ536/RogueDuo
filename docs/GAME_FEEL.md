# Game Feel – verbindliche Zielwerte

Anlass: Erster Gerätetest des Auftraggebers (21.12.2026): „Das Kämpfen fühlt sich noch nicht gut an, alles wirkt
klobig." Dieses Dokument legt fest, woran sich Sim, Renderer und HUD messen lassen. Vorbild für das Gefühl:
schnelle, direkte Action à la Hades — jede Eingabe hat sofort eine sichtbare, kräftige Antwort.

## 1. Reaktionszeit

| Punkt | Ziel |
|---|---|
| Eingabe → sichtbare Reaktion (Animation startet, Figur dreht sich zum Ziel) | im selben Frame |
| Vorlauf (windup) Grundangriff leichte Waffen (Dolche, Zauberstab, Sichel …) | 0,08–0,14 s |
| Vorlauf Grundangriff mittlere Waffen | 0,14–0,20 s |
| Vorlauf Grundangriff schwere Waffen (Kriegshammer, Großschwert) | 0,20–0,30 s, dafür spürbar mehr Wucht |
| Nachlauf (recover) Grundangriff | ≤ Vorlauf × 1,2; Bewegung währenddessen ≥ 60 % |
| Eingabepuffer | 0,25 s (nächster Angriff/Skill wird nahtlos angehängt) |
| Dash | bricht JEDE eigene Aktion sofort ab; 0,2–0,25 s Unverwundbarkeit; Nachbilder |
| Skill nach Treffer-Frame eines Grundangriffs | bricht den Nachlauf ab (Kombos fließen) |

## 2. Trefferwirkung (jede Ebene muss beitragen)

- **Zielmagnet**: Nahkampf-Grundangriffe gleiten bis 1,5 m auf das Ziel zu und drehen die Figur automatisch.
- **Hitstop**: 30–50 ms bei normalen, 60–90 ms bei schweren Treffern und Krits (Angreifer + Getroffener frieren
  kurz ein; Welt läuft weiter). Im Koop nur lokal sichtbar.
- **Gegnerreaktion**: jeder direkte Treffer lässt normale Gegner zusammenzucken (Hit-Flash 60 ms, Flinch-Pose)
  und schiebt sie 0,3–1,2 m zurück (schwere Waffen mehr). Elite/Bosse: kein Rückstoß, aber Flash + Funken und eine
  Taumel-Leiste; ist sie voll, sind sie 1,5 s offen.
- **Kamera**: kleiner Ruck in Schlagrichtung bei schweren Treffern, Erschütterung bei Explosionen/Ultimates,
  kurzer Zoom-Impuls bei Ultimates. Stärke über die Einstellung „Bildschirmwackeln" skalierbar.
- **Effekte**: gerichtete Trefferfunken in Elementfarbe, Schlagspuren an Waffen, Bodenriss/Staub bei Wuchtschlägen,
  Schadenszahlen die aufpoppen (Krit größer, golden).
- **Tod**: Gegner werden in Schlagrichtung weggeschleudert und lösen sich auf; letzter Gegner einer Welle und
  Elite-Kills bekommen 0,15 s Zeitlupe + Lichtblitz.
- **Eigener Schaden**: roter Randimpuls, kurzer Kameraruck, Figur blinkt; bei < 30 % LP pulsierender Rand.

## 3. Gegner und Tempo

- Normale Gegner sterben schnell (Schwarm 1–2 Treffer, Standard 3–4), kommen dafür in größeren, sich überlappenden
  Gruppen. Kampfräume sollen sich wie ein Fluss anfühlen, nicht wie Abarbeiten.
- Jeder Gegnerangriff hat eine lesbare Ausholpose + Boden-Telegraph und danach eine Lücke zum Kontern.
- Gegner erscheinen mit kurzem Auftritt (0,4 s), nie direkt neben einem Spieler.

## 4. Bewegung und Kamera

- Bewegung startet sofort mit voller Geschwindigkeit, stoppt in ≤ 0,08 s; keine träge Beschleunigung außer auf Eis.
- Kamera folgt weich mit leichtem Vorausblick in Laufrichtung; in Kämpfen minimal herausgezoomt.
- Der Spielercharakter ist jederzeit auf einen Blick zu finden (Bodenring, Rim-Licht).

## 5. HUD

- Die Bildmitte (55 % der Fläche) bleibt im Kampf frei. Hinweise sind kleine Marker an den Bedienelementen,
  nie Textkästen über dem Spielfeld.
- Bedienelemente sind im Ruhezustand halbtransparent und reagieren beim Berühren ohne Verzögerung (pointerdown).

## 6. Abnahme

Ein Bot-/Skript-Kampf reicht nicht. Abgenommen wird anhand von Bildfolgen (5–8 Einzelbilder je Aktion: Angriff,
schwerer Treffer, Dash, Gegnertod) aus dem echten Spiel und anhand des Gerätetests des Auftraggebers.

## 7. Umsetzung

Stand: Sim-Kern umgesetzt (`src/sim/combat/{impact,weight}.ts`, `src/sim/abilities/{cast,magnet}.ts`, `src/sim/core/{feel,collision}.ts`,
`src/sim/movement.ts`), Tests unter `tests/unit/sim/feel/`. Die Darstellung (7.3) ist Aufgabe des Renderers.

### 7.1 Was der Kern jetzt garantiert

| Regel | Wert | Code |
|---|---|---|
| Druck → Animation + Blickrichtung | nächster Sim-Tick; Blick folgt dem Ziel während des Vorlaufs | `cast.ts start / stepCast` |
| Eingabepuffer | 0,25 s, auch kurz vor dem Ende einer Betäubung; während des Vorlaufs eines Grundangriffs läuft er nicht ab | `requestCast` |
| Skill / Ultimate nach dem Treffer-Frame | bricht den Nachlauf des Grundangriffs im selben Tick ab | `requestCast` (`flows`) |
| Dash | bricht Vorlauf, Kanal, Nachlauf, Sprünge anderer Fähigkeiten, Wiederbelebungs-Kanal und laufenden Rückstoß ab; mindestens 0,2 s unverwundbar | `start`, `DASH_IFRAMES_MIN` |
| Bewegung im Nachlauf | mindestens 60 % | `RECOVER_MOVE_FACTOR` |
| Laufen | volles Tempo im ersten Tick, Wenden sofort, Stand nach 0,05 s; Eis unverändert träge | `movement.ts` |
| Zielmagnet | Nahkampf-Grundangriffe und Skills mit `lunge`: bis 1,5 m in höchstens 0,16 s, Stand 0,3–0,9 m vor dem Ziel, nie durch Wand / Abgrund / Ziel; Stick weg vom Ziel = kein Sog | `magnet.ts` |
| Wuchtklasse | leicht / mittel / schwer, siehe SIM_GUIDE §16 | `weight.ts` |
| Rückstoß | 0,3 / 0,6 / 1,0 m, 90 % nach 0,12 s, endet an Wänden und Abgründen; Elite, Wächter, Boss: keiner | `collision.ts pushDir` |
| Zusammenzucken | 0,16 / 0,22 / 0,30 s, danach 0,75 s Erholung; bricht Vorläufe bis 0,5 / 0,65 / 0,95 s ab, höchstens alle 2,2 s | `impact.ts flinch` |
| Taumel-Leiste | Elite 18, Wächter 42, Boss 66 Punkte (1 Punkt = 1 × Angriffskraft-Koeffizient, × 0,8 / 1 / 1,3 nach Wucht; zu zweit × 1,6; je Bruch + 25 %) → 1,5 s offen, + 20 % direkter Schaden | `impact.ts` |
| Schildträger | erhobene Deckung bricht nach 3,4 Punkten (≈ 3 schwere Hiebe) und bleibt unten | `guardUp` |

### 7.2 Ereignisse (Vertrag `src/sim/api.ts`, alles additiv)

Reihenfolge innerhalb eines Ticks: `damage` / `death` / `stagger` je Ziel, am Tick-Ende gebündelt `impact` → `hitstop` → `shake`
je Spieler, zuletzt `slowmo`. Ein Hieb durch acht Gegner ist also **ein** `impact`, **ein** `hitstop`, **ein** `shake`.

| Ereignis | Bedeutung |
|---|---|
| `damage.dir`, `damage.weight` | Schlagrichtung (Bogenmaß, 0 = +x, y nach unten) und Wucht 0/1/2. `dir` bei jedem direkten Treffer mit Verursacher, `weight` nur bei eigenen Treffern eines Spielers (keine DoTs, Zonenticks, Procs, Diener) |
| `impact` | Ein Hieb / Schuss / Einschlag hat verbunden: `ent` (Angreifer), `player`, `ability`, `weight`, `dir` (Mittel aller Treffer), `x`/`y` (Kontaktpunkt des schwersten Treffers), `dtype`, `crit`, `hits`, `kills`, `melee` |
| `hitstop` | `ms` (30 / 42 / 70; Krit ≥ 60; Kill + 12; Kappe 90), `ent` = Angreifer (**0 bei Fernkampf**: der Schütze friert nicht ein), `targets` = getroffene Entity-ids (max. 8), `player`. Kanäle senden keinen, außer sie töten. Fehlen `ent`/`targets` (alte Sender): ganze Szene |
| `shake` | zusätzlich `player` (nur dessen Gerät spielt es voll), `dir` (Ruck in Schlagrichtung), `x`/`y`, `hurt` (eigener Schaden → roter Rand). Automatisch bei schweren Treffern (0,26 / Krit oder ≥ 3 Kills 0,34); entfällt in Ticks, in denen ein Skript selbst schüttelt |
| `vfx: hit_<dtype>` | Funken am Kontaktpunkt je Nahkampftreffer (höchstens 5 je Tick), `dir` = Schlagrichtung, `scale` 0,8 / 1 / 1,5 (Krit × 1,3) |
| `death.dir`, `death.force` | Wurfrichtung und -weite in Metern; fehlt bei DoT-Kills und Bossen |
| `stagger` | `fill` (value 0..1 in 5-%-Schritten, auch beim Abklingen), `break` (value 1, `dur` 1,5), `end`. Für den Boss gespiegelt in `RunState.boss.stagger` / `.open` — `special` gehört weiterhin den Kampfmechaniken |
| `slowmo` | `reason` `lastEnemy` (nur in Phase `combat`, wenn kein Gegner mehr lebt und keiner mehr angekündigt ist), `elite`, `boss` (Wächter und Bosse); `dur` 0,15 s (Boss 0,3 s) Echtzeit, `scale` 0,25 |

**Die Simulation hält nie an und wird nie langsamer.** Hitstop und Zeitlupe sind reine Darstellungsanweisungen.

### 7.3 Was der Renderer damit macht — Host, Solo und Client gleich

1. **Hitstop:** nur `ent` und `targets` einfrieren: ihre Animations-Uhr steht für `ms` Echtzeit, alles andere läuft weiter.
   Positionen kommen weiter aus dem Interpolator — das Ziel bleibt für `ms` an der Stelle des Treffers gezeichnet und holt den
   Versatz danach in etwa 80 ms ein (sonst rutscht es während des Einfrierens weg). `player` ≠ eigener Spieler → ignorieren. Mehrere
   Hitstops überlappen als Maximum, nicht als Summe. Hit-Flash (60 ms) läuft in Echtzeit, nicht in der eingefrorenen Uhr.
2. **Kamera:** `dir` → kurzer Versatz in Schlagrichtung (≈ 6–10 cm, Rückfederung 0,12 s), danach das bestehende Zittern mit `amount`.
   `player` gesetzt und fremd → ignorieren; ohne `player` → alle. Alles × „Bildschirmwackeln".
3. **Funken:** `vfx hit_*` gerichtet in `dir` (Kegel ± 35°), Farbe nach Element, Größe nach `scale`; bei `impact.weight` 2 zusätzlich
   Bodenstaub / Riss am Punkt `x`,`y`. Kein eigener Effekt je `damage`, sonst doppelt.
4. **Tod:** die Leiche rutscht bereits **in der Simulation** `force` Meter (Snapshot-Position, beide Geräte gleich). Der Renderer ergänzt nur
   Höhe (Bogen ≈ 0,25 × `force`, 0,3 s) und Drehung in `dir`, dann Auflösen. Keine eigene Verschiebung addieren.
5. **Taumel:** Leiste unter der LP-Leiste (Elite, Wächter, Schildträger) aus `stagger`; Boss-Leiste aus `RunState.boss.stagger`. `break`
   → Lichtblitz + Sterne, 1,5 s Animation `stunned` (setzt die Sim), Leiste blinkt „Offen" bis `end`.
6. **Zeitlupe:** für `dur` Echtzeit Animationen, Partikel und Kamera mit `scale` abspielen + Lichtblitz bei `x`,`y`. Die Sim läuft weiter; die
   Darstellungsuhr holt den Rückstand (≈ 0,11 s) danach mit höchstens 1,5-fachem Tempo ein. Auf dem Host/Solo-Gerät genauso — nie
   `GameSim.step` auslassen, sonst wird der Partner langsam. Eingaben gehen während der Zeitlupe normal durch.
7. **„Effekte reduzieren":** kein Hitstop, keine Zeitlupe, Kameraruck × 0,3.

**Client:** Die Ereignisse kommen gebündelt über den zuverlässigen Kanal (≤ 1 Sendeintervall später) und beziehen sich auf den Host-Tick. Der
Client spielt sie bei Ankunft; Treffer am eigenen Spieler und eigene Hiebe sind an `player === 1` erkennbar. Laufen sagt der Client mit
demselben `stepMovement` voraus (bewiesen in `feel/agreement.test.ts`: Abweichung < 2 cm bei 0, 4 und 8 Ticks Laufzeit). Den **Dash** sagt
`src/app/session/dashPrediction.ts` über `MovePredictor.forceMove` voraus (nur die Bewegung; Schaden, i-Frames und Abklingzeit bleiben beim Host).
Das kurze Heranziehen beim Angriff und die Tempobremse während eines Angriffs kommen beim Client als Korrektur an.

### 7.4 Gemessen (Vernichter, Großschwert, Stufe 10; Ticks der Simulation)

| Punkt | vorher | jetzt |
|---|---|---|
| Druck → Animation + Blick im Snapshot | 1 Tick | 1 Tick |
| Leerlauf-Bilder zwischen gehaltenen Hieben (5 s) | 20 | 0 |
| Skill, gedrückt im Treffer-Frame | nach 233 ms | sofort |
| Skill, gedrückt 33 ms nach Beginn eines Hiebs | **verloren** | direkt nach dem Treffer (200 ms) |
| Dash während eines Sprung-Skills | **verloren** | sofort |
| Volles Lauftempo / Stand | 100 ms / 100 ms (25 cm Nachrutschen) | 17 ms / 50 ms (10 cm) |
| Rückstoß eines Hiebs auf normale Gegner | 0,42 m, 90 % nach 200 ms | 0,98 m, 90 % nach 100 ms |
| 1 m Rückstoß, 90 % des Wegs | 233 ms | 117 ms |
| Hieb auf stehenden Gegner in 3,0 / 3,6 / 4,2 / 4,8 / 5,2 m | trifft bis 3,6 m | trifft bis 4,8 m |

Im Bild kommt ein Tick Interpolation hinzu (Host/Solo): sichtbar ist die Reaktion im zweiten Bild nach dem Druck.
