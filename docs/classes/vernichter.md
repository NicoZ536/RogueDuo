# Vernichter – Sturm aus Stahl

Klasse `vernichter` (Kürzel `vn`) · Rolle: Nahkampf, hoher Schaden, Widerstandsfähigkeit · Ressource: **Wut** · Waffen:
Großschwert, Kriegshammer, Doppelaxt · Komplexität 1/3.

Dieses Dokument beschreibt die fünf Talentbäume, die den bestehenden Klassenkern ergänzen:

- Klassenkern (vom Sim-Kern-Team, **unverändert**): `src/data/content/classes/vernichter.ts` (ClassDef, 16 Fähigkeiten),
  `src/data/content/classes/vernichter_mods.ts` (Baum `vernichter_mods`), Skripte `src/sim/scripts/vernichter.ts`.
- Neu (Daten): `src/data/content/classes/vernichter_trees/**` — Klassenbaum, drei Spezialisierungen, Passivbaum.
- Selbsttest: `tests/unit/data/classes/vernichter.test.ts` (+ `vernichter.testkit.ts`).

Abschnitt 5 („Engine-Anforderungen") ist die Übergabe an die Verdrahtung: Er listet **alles**, was die neuen Daten
über den heutigen Stand der Simulation hinaus erwarten. Der Selbsttest prüft, dass jedes dort genannte Flag und jeder
neue Parameter in den Daten vorkommt und umgekehrt. Was dort nicht steht, wird von den Daten nicht vorausgesetzt.

---

## 1. Klassenfantasie und Spielmuster

Der Vernichter ist der letzte Schwertmeister der Eisenwacht: ein Frontkämpfer, der Schmerz in Wut verwandelt. Er hat
keine Fernkampfoption und keine Tricks — er geht hinein, bleibt drin und wird dabei stärker.

**Wut (0–100)** entsteht nur durch Kämpfen: +8 je Grundangriffstreffer, +4 je erlittenem Treffer (Klassenpassiv,
höchstens alle 0,5 s) und +30 durch Kriegsschrei. Außerhalb des Kampfes verfällt sie mit 4 pro Sekunde — zwischen
zwei Räumen ist sie in der Regel aufgebraucht. Fähigkeiten kosten 20–35 Wut. Die Bäume lassen den Spieler
entscheiden, **wie** er mit Wut umgeht:

- *Wut halten* — Schwelende Wut (`vnc_wut_schwelend`) belohnt einen Vorrat über 60 mit Schaden und Tempo.
- *Wut verbrennen* — Entfesselte Wut (`vnc_wut_entfesselt`) verkürzt Abklingzeiten, sobald der Vorrat unter 30 fällt.
- *Wut nie verlieren* — der Schlussstein Ewiger Zorn (`vnc_ewiger_zorn`) schaltet den Verfall ab und erhöht das
  Maximum um 50, nimmt dem Kriegsschrei aber die Wuterzeugung und macht den Vernichter verwundbarer.

**Klassenpassiv „Schlachtenzorn"** (im ClassDef): Jeder getötete Gegner gibt 6 s lang +4 % Angriffstempo und +3 %
Bewegungstempo (bis zu 5 Stapel). Gegen Bosse fehlt dieser Motor — Lodernder Zorn (`vnc_lodernder_zorn`) und
Blutsbande (`vnc_blutsbande`) liefern Stapel über Fähigkeitstreffer auf Elite/Boss und über Koop-Synergien nach.

**Waffen – drei Spielgefühle**

| Waffe | Grundangriff | Tempo / Reichweite | Besonderheit | Talente dazu |
|---|---|---|---|---|
| Großschwert | Großschwerthieb (`vn_basic_grossschwert`) | mittel (0,46 s), 2,5 m, 130° | 3. Hieb: Rundschlag 180° | breiterer Bogen, Krit-Chance des 3. Hiebs |
| Kriegshammer | Hammerschlag (`vn_basic_kriegshammer`) | langsam (0,66 s), 2,2 m, 90° | Rückstoß; 3. Schlag: Bodenschlag mit Betäubung | längere Betäubung, größerer Bodenschlag |
| Doppelaxt | Axtwirbel (`vn_basic_doppelaxt`) | schnell (0,30 s), 2,1 m, 80° | 30 % Blutung; 3. Angriff: volle Drehung | höhere Blutungschance, größere Drehung |

**Die sechs Signaturfähigkeiten**

- **Zerschmetterer** (Start) — der Betäubungsschlag. Im Klassenbaum wird er härter und rüstungsbrechend; betäubte
  Gegner werden über Zermalmer verwundbar; die Formen (Sprung/Nachbeben) liegen im bestehenden Mod-Baum.
- **Blutrausch** (Berserker) — 8 s Raserei mit Lebensraub. Zwei Formen: *Todesrausch* (kurz, +3 Macht, öfter) oder
  *Endloser Rausch* (jede Tötung verlängert ihn).
- **Rasende Klinge** (Berserker) — Durchbruch mit Blutungen. *Wiederkehrende Klinge* (hin und zurück, eine Aufladung)
  oder *Zerfleischen* (drei Aufladungen, mehr Blutungen, weniger Schaden).
- **Unaufhaltsam** (Wächter) — CC-Immunität, Bollwerk, Schild. *Fels in der Brandung* (drei Stapel Bollwerk, länger)
  oder *Lebender Rammbock* (Hast, rammt und betäubt alles, was er berührt, halber Schild).
- **Blutdurst** (Seelenbrecher) — schwerer Hieb, der heilt. *Seelenschlag* (Seelenschaden + Seelenfäule, halbe
  Heilung) oder *Weiter Durst* (180°-Bogen, längere Abklingzeit).
- **Todesurteil** (Seelenbrecher) — Hinrichtung mit Todesmal. *Henkersbeil* (Tötung setzt die Abklingzeit zurück)
  oder *Verdammnis* (verwundbar + 2 Stapel Seelenfäule, weniger Schaden).

**Koop-Muster**

- *Wirbelsturm ist eine Windzone* (Zonen-Tag `wind`): Feuer- oder Blitzfähigkeiten des Partners zünden darin die
  Synergien Feuersturm bzw. Gewittersturm. Der Klassenbaum und jede Spezialisierung haben einen `onSynergy`-Knoten,
  der das belohnt (Blutsbande, Schlachtfieber, Bollwerk der Zwei, Seelenecho).
- *Nahkampf im Takt*: Zwei Nahkampffähigkeiten innerhalb von 0,6 s lösen Zwillingsschlag aus — mit einem zweiten
  Nahkämpfer feuern die Synergie-Knoten sehr regelmäßig.
- *Blutung + Fluch* (Blutmond) und *Seelenfäule + Todesmal* (Seelenriss): Beide Synergien verlangen, dass die zwei
  Hälften von verschiedenen Spielern stammen. Der Berserker liefert Blutungen für einen fluchenden Partner; der
  Seelenbrecher liefert wahlweise Todesmal (Todesurteil) oder Seelenfäule (Fäulnis der Seele, Seelenschlag,
  Seelenernte) — die jeweils andere Hälfte muss der Partner beisteuern.
- *Zusammenstehen*: Waffenbrüder, Blutsbrüder, Schutzschwur und Seelenband wirken nur, wenn der Partner beim Wirken
  höchstens 8–10 m entfernt ist; Kriegsschrei und Ehernes Bollwerk wirken ohnehin auf beide.
- *Retten*: Letztes Gefecht, Blutrache, Wacht am Gefallenen und Totenwache drehen einen kampfunfähigen Partner in
  einen Vorteil um (Wut, Raserei, Schadensreduktion, schnellere Wiederbelebung, Flächeneffekte).

---

## 2. Fähigkeiten (bestehender Klassenkern)

Kosten in Wut (negativ = erzeugt). CD = Abklingzeit. Skript = `AbilityDef.script` bzw. eigenes Skript mit der id der
Fähigkeit. „Quelle" nennt den Talentknoten, der die Fähigkeit freischaltet (siehe Anforderung K1 in Abschnitt 5.1).

| id | Name | Slot | Quelle | CD | Kosten | Skript | Parameter (`params`) |
|---|---|---|---|---|---|---|---|
| `vn_basic_grossschwert` | Großschwerthieb | basic | Waffe Großschwert | – | 0 | `melee_arc` | `coeff` 0,9 · `coeff2` 0,95 · `coeff3` 1,5 · `arc` 130 · `arc3` 180 · `radius` 2,5 · `lunge` 0,35 |
| `vn_basic_kriegshammer` | Hammerschlag | basic | Waffe Kriegshammer | – | 0 | eigenes | `coeff` 1,25 · `coeff2` 1,25 · `coeff3` 2 · `arc` 90 · `radius` 2,2 · `slamRadius` 2,6 · `stunDur` 0,6 · `knockback` 3 · `lunge` 0,25 |
| `vn_basic_doppelaxt` | Axtwirbel | basic | Waffe Doppelaxt | – | 0 | eigenes | `coeff` 0,6 · `coeff2` 0,6 · `coeff3` 1,05 · `arc` 80 · `radius` 2,1 · `spinRadius` 2,4 · `st_bleed` 0,3 · `lunge` 0,3 |
| `vn_dash` | Ansturm | dash | Klasse | 5 s, 2 Aufl. | 0 | `dash` | `distance` 5,5 · `duration` 0,22 · `iframes` 0,28 · `coeff` 0,8 · `width` 1,2 |
| `vn_zerschmetterer` | Zerschmetterer | skill | Start | 6 s | 25 | eigenes | `coeff` 2,4 · `radius` 3 · `reach` 1,8 · `st_stun` 1 · `st_stun_dur` 0,8 · `knockback` 2 · `leapTime` 0,4 · `aftershockCoeff` 1,2 · `aftershockDelay` 0,6 |
| `vn_wirbelsturm` | Wirbelsturm | skill | Start | 9 s | 30 | eigenes (`whirl`) | `coeff` 0,5 · `radius` 2,8 · `channel` 2,4 · `tick` 0,3 · `pullDist` 0,6 |
| `vn_kriegsschrei` | Kriegsschrei | skill | Start | 18 s | −30 | eigenes | `radius` 7 · `ally_might` 8 · `st_weaken` 1 · `st_weaken_dur` 5 · `fearDur` 1,5 |
| `vn_blutrausch` | Blutrausch | skill | Berserker `vnb_blutrausch` | 20 s | 0 | eigenes (`selfBuff`) | `self_enrage` 8 · `lifesteal` 0,08 |
| `vn_rasende_klinge` | Rasende Klinge | skill | Berserker `vnb_rasende_klinge` | 7 s, 2 Aufl. | 20 | eigenes | `distance` 7 · `duration` 0,18 · `iframes` 0,2 · `coeff` 1,8 · `width` 1,3 · `st_bleed` 1 · `st_bleed_stacks` 2 |
| `vn_weltenspalter` | Weltenspalter | ultimate | Berserker `vnb_weltenspalter` | Ult 100 | 0 | `thrust` | `coeff` 6 · `length` 12 · `width` 2,2 · `st_bleed` 1 · `st_bleed_stacks` 3 · `knockback` 5 |
| `vn_unaufhaltsam` | Unaufhaltsam | skill | Wächter `vnw_unaufhaltsam` | 22 s | 0 | `self_buff` | `self_unstoppable` 4 · `self_fortify` 6 · `shieldPct` 0,2 · `shieldDur` 6 |
| `vn_erderschuetterung` | Erderschütterung | skill | Wächter `vnw_erderschuetterung` | 10 s | 30 | `thrust` | `coeff` 1,6 · `length` 8 · `width` 1,4 · `st_slow` 1 · `st_slow_dur` 3 · `knockback` 4 |
| `vn_bollwerk` | Ehernes Bollwerk | ultimate | Wächter `vnw_bollwerk` | Ult 100 | 0 | eigenes | `shieldPct` 0,5 · `shieldDur` 8 · `ally_fortify` 8 · `ally_unstoppable` 4 · `radius` 6 · `st_stun` 1 · `st_stun_dur` 1,2 |
| `vn_blutdurst` | Blutdurst | skill | Seelenbrecher `vns_blutdurst` | 8 s | 20 | eigenes | `coeff` 2,6 · `arc` 70 · `radius` 2,6 · `healPct` 0,12 · `lunge` 0,6 |
| `vn_todesurteil` | Todesurteil | skill | Seelenbrecher `vns_todesurteil` | 12 s | 35 | eigenes | `coeff` 3 · `executeBonus` 1 · `executeBelow` 0,35 · `st_mark` 1 · `st_mark_dur` 8 · `lunge` 0,8 · `arc` 60 · `radius` 3 |
| `vn_seelenernte` | Seelenernte | ultimate | Seelenbrecher `vns_seelenernte` | Ult 100 | 0 | eigenes | `coeff` 4 · `radius` 7 · `healPerHit` 0,04 · `st_soulrot` 1 |

Die Talente ändern ausschließlich Parameter aus dieser Tabelle, die Kernfelder `cooldown`, `cost`, `range`, `charges`
und die generischen Parameter der Engine (`armorPen`, `st_<status>…`, `self_<status>…`, `ally_<status>…`,
`finisherCritBonus` des Skripts `melee_arc`). Die acht wirklich neuen Parameter stehen in Abschnitt 5.3.

Bestehende Flags des Mod-Baums (nicht Teil dieses Auftrags, bereits in der Sim): `leap`, `aftershock`
(Zerschmetterer), `pull` (Wirbelsturm), `fear` (Kriegsschrei), `dash_damage` (Ansturm), dazu `dtype:fire` /
`tag:fire` / `tag:movement`.

---

## 3. Talentbäume

| Baum | id | Knoten | Ränge | reine Wertknoten |
|---|---|---|---|---|
| Klassenbaum „Pfad der Eisenwacht" | `vernichter_class` | 27 | 52 | 4 |
| Berserker | `vn_berserker` | 20 | 36 | 2 |
| Wächter | `vn_waechter` | 20 | 35 | 2 |
| Seelenbrecher | `vn_seelenbrecher` | 20 | 34 | 2 |
| Passive „Narben und Stahl" | `vernichter_passives` | 12 | 38 | 5 |
| Modifikationen „Kampftechniken" (bestehend) | `vernichter_mods` | 12 | 22 | 0 |
| **Summe** | | **111** | **217** | **15 (13,5 %)** |

Von den 99 neuen Knoten sind 15 reine Wertknoten (15,2 %). Ein Level-60-Charakter hat etwa 70 Punkte — rund ein
Drittel aller Ränge.

Aufbau:

- **Klassenbaum** (9 Reihen, Punkteschwellen 0/2/5/8/12/16/20/25/30) — drei Bahnen: links Wut und Grundangriffe, Mitte
  die drei Startfähigkeiten, rechts Zähigkeit, Schlachtenzorn und Koop. Zwei Entscheidungen: Form des Ansturms
  (`vnc_ansturm_wutsprung` ⟷ `vnc_ansturm_eisenschritt`) und Umgang mit Wut (`vnc_wut_schwelend` ⟷
  `vnc_wut_entfesselt`). Schlussstein `vnc_ewiger_zorn`.
- **Spezialisierungen** (8 Reihen, Schwellen 0/2/4/7/10/13/16/20) — je zwei Fähigkeitsknoten (Stufe 5 und 8), ein
  Ultimate-Knoten (Stufe 20), je Fähigkeit ein Verstärkungsknoten, je Skill eine Entscheidung zwischen zwei Formen,
  drei Partner-Knoten (Nähe beim Wirken, `onSynergy`, kampfunfähiger Partner), Schlussstein (Stufe 30) und
  fünfstufige Meisterschaft in der letzten Reihe.
- **Passive** (4 Reihen, Schwellen 0/3/8/14) — drei Ketten zu je vier Knoten (Wut, Körper, Waffen); in jeder Kette
  eine echte Mechanik (`vnp_kampftrunk`, `vnp_zweiter_atem`, `vnp_waffenkunde`), der letzte Knoten jeder Kette ist
  nie ein reiner Wertknoten.
- **Modifikationen** — bestehender Baum; die neuen Bäume wiederholen keine seiner Änderungen (per Test geprüft).

Datenkonventionen: `perRank` enthält ausschließlich `stats` und `abilityMods` (Werte × Rang); Trigger, Flags und
freigeschaltete Fähigkeiten stehen in `atRank1` und skalieren nicht; `atMax` wird nicht benutzt. `descValues` sind
Anzeigezahlen (Prozent als ganze Zahl), ein Eintrag je Rang. Trigger-ids = Knoten-id (bzw. Knoten-id + Suffix),
Buff-ids = Knoten-id.

### 3.1 Knotenlisten

Spalte „Reihe": Reihe (Punkteschwelle im Baum). Werte mit Schrägstrich gelten je Rang.

#### `vernichter_class` — Pfad der Eisenwacht

| Reihe | id | Name | Art | Ränge | Voraussetzung | Wirkung (Werte je Rang) |
|---|---|---|---|---|---|---|
| 0 (0) | `vnc_eisenwacht` | Eid der Eisenwacht | Passiv | 3 | – | Maximale LP +3/6/9 %, Nahkampfschaden +2/4/6 %. |
| 1 (2) | `vnc_aufgestaute_wut` | Aufgestaute Wut | Passiv | 3 | `vnc_eisenwacht` | Maximale Wut +5/10/15. Zu Beginn jedes Raums erhältst du 20 Wut. |
| 1 (2) | `vnc_hallender_schrei` | Hallender Schrei | Mod | 3 | `vnc_eisenwacht` | Kriegsschrei: Abklingzeit −8/16/24 %, Radius +0,5/1/1,5 m. |
| 1 (2) | `vnc_narbengewebe` | Narbengewebe | Passiv | 3 | `vnc_eisenwacht` | Rüstung +5/10/15 %, LP-Regeneration +0,6/1,2/1,8 pro Sekunde. |
| 2 (5) | `vnc_ansturm_wutsprung` | Wutsprung | Wahl | 1 | `vnc_aufgestaute_wut` | Ansturm erzeugt 10 Wut und verleiht dir 2 s Hast, seine Abklingzeit ist aber 1 s länger. Schließt Eisenschritt aus. |
| 2 (5) | `vnc_ansturm_eisenschritt` | Eisenschritt | Wahl | 1 | `vnc_aufgestaute_wut` | Ansturm verleiht dir 3 s Bollwerk und macht dich 1 s unaufhaltsam, reicht aber 1,5 m weniger weit. Schließt Wutsprung aus. |
| 2 (5) | `vnc_zertruemmern` | Zertrümmern | Mod | 3 | `vnc_hallender_schrei` | Zerschmetterer: Schaden +8/16/24 % (auch das Nachbeben), Betäubung +0,15/0,3/0,45 s. |
| 2 (5) | `vnc_schmerz_zu_zorn` | Schmerz zu Zorn | Mechanik | 1 | `vnc_narbengewebe` | Erlittene Treffer erzeugen 3 zusätzliche Wut (höchstens alle 0,5 s). Fällst du unter 35 % LP, erhältst du sofort 40 Wut und 2 Stapel Macht (höchstens alle 10 s). |
| 3 (8) | `vnc_waffenmeister` | Waffenmeister | Passiv | 3 | `vnc_ansturm_wutsprung` oder `vnc_ansturm_eisenschritt` | Großschwert: Schwungbogen +10/20/30°. Kriegshammer: Betäubung des Bodenschlags +0,15/0,3/0,45 s. Doppelaxt: Blutungschance +10/20/30 %. |
| 3 (8) | `vnc_klingensturm` | Klingensturm | Mod | 3 | `vnc_zertruemmern` | Wirbelsturm: Schaden +8/16/24 %, Radius +0,2/0,4/0,6 m. |
| 3 (8) | `vnc_lodernder_zorn` | Lodernder Zorn | Mechanik | 1 | `vnc_schmerz_zu_zorn` | Fähigkeitstreffer gegen Elitegegner und Bosse gewähren ebenfalls einen Stapel Schlachtenzorn (höchstens alle 2 s). |
| 4 (12) | `vnc_wut_schwelend` | Schwelende Wut | Wahl | 1 | `vnc_waffenmeister` | Solange du mehr als 60 Wut hast, verursachst du 10 % mehr Schaden und greifst 6 % schneller an. Schließt Entfesselte Wut aus. |
| 4 (12) | `vnc_wut_entfesselt` | Entfesselte Wut | Wahl | 1 | `vnc_waffenmeister` | Hast du nach dem Wirken einer Fähigkeit weniger als 30 Wut, verkürzen sich die laufenden Abklingzeiten deiner Fähigkeiten um 1,5 s (höchstens alle 3 s). Schließt Schwelende Wut aus. |
| 4 (12) | `vnc_schlagfolge` | Schlagfolge | Mechanik | 1 | `vnc_klingensturm` | Zerschmetterer und Wirbelsturm verkürzen beim Wirken die laufende Abklingzeit des jeweils anderen um 2 s. |
| 4 (12) | `vnc_waffenbrueder` | Waffenbrüder | Koop | 1 | `vnc_lodernder_zorn` | Wirkst du Kriegsschrei, während dein Partner höchstens 8 m entfernt ist, erhaltet ihr beide 4 s Hast und werdet um 6 % eurer maximalen LP geheilt. |
| 4 (12) | `vnc_unbeugsam` | Unbeugsam | Passiv | 2 | `vnc_lodernder_zorn` | Kontrolleffekte gegen dich sind 8/16 % kürzer, erlittener Schaden −2/4 %. |
| 5 (16) | `vnc_blutzoll` | Blutzoll | Passiv | 3 | `vnc_wut_schwelend` oder `vnc_wut_entfesselt` | Schaden gegen Ziele mit negativen Effekten +3/6/9 %. Grundangriffstreffer gegen blutende Ziele erzeugen 2 zusätzliche Wut (höchstens alle 0,4 s). |
| 5 (16) | `vnc_markerschuetternd` | Markerschütternd | Mod | 2 | `vnc_schlagfolge` | Kriegsschrei: erzeugt 5/10 zusätzliche Wut, Schwäche hält 1,5/3 s länger an. |
| 5 (16) | `vnc_zermalmer` | Zermalmer | Passiv | 2 | `vnc_schlagfolge` | Fähigkeitsschaden +3/6 %. Treffer gegen betäubte Gegner machen sie 3 s lang verwundbar (höchstens alle 4 s). |
| 5 (16) | `vnc_blutsbande` | Blutsbande | Synergie | 1 | `vnc_waffenbrueder` | Löst du mit deinem Partner eine Synergie aus, erhältst du 25 Wut und einen Stapel Schlachtenzorn (höchstens alle 3 s). |
| 6 (20) | `vnc_wuchtiger_rhythmus` | Wuchtiger Rhythmus | Passiv | 2 | `vnc_blutzoll` | Angriffstempo +3/6 %. Jeder 4. Grundangriffstreffer löst eine Schockwelle aus, die Gegnern im Umkreis von 2,5 m um das Ziel 60 % Angriffskraft als Schaden zufügt. |
| 6 (20) | `vnc_urgewalt` | Urgewalt | Mod | 2 | `vnc_zermalmer` | Zerschmetterer ignoriert 15/30 % der gegnerischen Rüstung und kostet 4/8 Wut weniger. |
| 6 (20) | `vnc_letztes_gefecht` | Letztes Gefecht | Koop | 1 | `vnc_blutsbande` | Wird dein Partner kampfunfähig, erhältst du 50 Wut, 2 Stapel Bollwerk und wirst 3 s unaufhaltsam. Solange er am Boden liegt, belebst du 40 % schneller wieder. |
| 7 (25) | `vnc_schlaechter` | Schlächter | Passiv | 3 | `vnc_wuchtiger_rhythmus` | Schaden gegen Elitegegner +3/6/9 %, gegen Bosse +3/6/9 %. |
| 7 (25) | `vnc_kriegsherr` | Kriegsherr | Mod | 1 | `vnc_urgewalt` | Kriegsschrei verleiht 2 Stapel Macht statt einem und zusätzlich 6 s Bollwerk für dich und deinen Partner. |
| 7 (25) | `vnc_zaeher_hund` | Zäher Hund | Passiv | 3 | `vnc_letztes_gefecht` | Maximale LP +3/6/9 %. Tötest du einen Gegner, während du unter 50 % LP bist, heilst du dich um 3 % deiner maximalen LP (höchstens einmal pro Sekunde). |
| 8 (30) | `vnc_ewiger_zorn` | Ewiger Zorn | Schlussstein | 1 | `vnc_kriegsherr` · Stufe 30 | Deine Wut verfällt außerhalb des Kampfes nicht mehr, und deine maximale Wut steigt um 50. Dafür erzeugt Kriegsschrei keine Wut mehr, und du erleidest 8 % mehr Schaden. |

#### `vn_berserker` — Berserker

| Reihe | id | Name | Art | Ränge | Voraussetzung | Wirkung (Werte je Rang) |
|---|---|---|---|---|---|---|
| 0 (0) | `vnb_kampfrausch` | Kampfrausch | Passiv | 3 | – | Angriffstempo +3/6/9 %, kritische Trefferchance +1/2/3 %. |
| 1 (2) | `vnb_blutrausch` | Blutrausch | Fähigkeit | 1 | `vnb_kampfrausch` · Stufe 5 | Schaltet die Fähigkeit Blutrausch frei: Raserei mit mehr Schaden, Angriffstempo und Lebensraub – du erleidest dabei aber mehr Schaden. |
| 1 (2) | `vnb_offene_wunden` | Offene Wunden | Passiv | 3 | `vnb_kampfrausch` | Schaden über Zeit +5/10/15 %. Kritische Nahkampftreffer verursachen eine Blutung (höchstens alle 0,5 s). |
| 2 (4) | `vnb_blutgier` | Blutgier | Mod | 3 | `vnb_blutrausch` | Blutrausch: Lebensraub +2/4/6 %, Abklingzeit −6/12/18 %. |
| 2 (4) | `vnb_rasende_klinge` | Rasende Klinge | Fähigkeit | 1 | `vnb_kampfrausch` · Stufe 8 | Schaltet die Fähigkeit Rasende Klinge frei: Du schnellst durch die Gegner hindurch und hinterlässt bei allen auf dem Weg Blutungen. |
| 2 (4) | `vnb_blutgeruch` | Blutgeruch | Passiv | 2 | `vnb_offene_wunden` | Bewegungstempo +3/6 %. Grundangriffstreffer gegen blutende Ziele erhöhen dein Angriffstempo 4 s lang um 4 % (stapelt bis zu 5-mal). |
| 3 (7) | `vnb_rausch_todesrausch` | Todesrausch | Wahl | 1 | `vnb_blutgier` | Blutrausch verleiht zusätzlich 3 Stapel Macht, dauert aber 3 s kürzer; seine Abklingzeit sinkt um 5 s. Schließt Endloser Rausch aus. |
| 3 (7) | `vnb_rausch_endlos` | Endloser Rausch | Wahl | 1 | `vnb_blutgier` | Jeder getötete Gegner verlängert einen laufenden Blutrausch um 1 s (insgesamt höchstens +6 s je Blutrausch). Schließt Todesrausch aus. |
| 3 (7) | `vnb_klingentanz` | Klingentanz | Mod | 3 | `vnb_rasende_klinge` | Rasende Klinge: Schaden +10/20/30 %, Wutkosten −2/4/6. |
| 4 (10) | `vnb_blutsbrueder` | Blutsbrüder | Koop | 1 | `vnb_rausch_todesrausch` oder `vnb_rausch_endlos` | Wirkst du Blutrausch, während dein Partner höchstens 10 m entfernt ist, verfällt auch er 5 s lang in Raserei. |
| 4 (10) | `vnb_klinge_wiederkehr` | Wiederkehrende Klinge | Wahl | 1 | `vnb_klingentanz` | Nach 0,4 s schnellst du an den Ausgangspunkt zurück und triffst alle Gegner auf dem Weg erneut für 120 % Angriffskraft. Rasende Klinge hat dafür 1 Aufladung weniger. Schließt Zerfleischen aus. |
| 4 (10) | `vnb_klinge_zerfleischen` | Zerfleischen | Wahl | 1 | `vnb_klingentanz` | Rasende Klinge erhält 1 zusätzliche Aufladung und verursacht 1 Blutung mehr, aber 25 % weniger Schaden. Schließt Wiederkehrende Klinge aus. |
| 4 (10) | `vnb_schlachtfieber` | Schlachtfieber | Synergie | 1 | `vnb_blutgeruch` | Löst du mit deinem Partner eine Synergie aus, erhaltet ihr beide 6 s lang +15 % Angriffstempo und +4 % Lebensraub, und Rasende Klinge erhält sofort eine Aufladung zurück (höchstens alle 4 s). |
| 5 (13) | `vnb_todesverachtung` | Todesverachtung | Passiv | 2 | `vnb_blutsbrueder` | Lebensraub +1/2 %. Solange du unter 50 % LP bist, verursachst du 12 % mehr Schaden und greifst 8 % schneller an. |
| 5 (13) | `vnb_weltenspalter` | Weltenspalter | Ultimate | 1 | `vnb_klinge_wiederkehr` oder `vnb_klinge_zerfleischen` · Stufe 20 | Schaltet die ultimative Fähigkeit Weltenspalter frei: Du spaltest die Erde auf ganzer Länge – schwerer Schaden, Blutungen und Rückstoß für alles auf der Linie. |
| 5 (13) | `vnb_aderlass` | Aderlass | Passiv | 2 | `vnb_schlachtfieber` | Blutungen und andere Statuseffekte halten 8/16 % länger an. Jede Blutung, die du verursachst, erzeugt 2 Wut (höchstens alle 0,25 s). |
| 6 (16) | `vnb_spaltende_wut` | Spaltende Wut | Mod | 2 | `vnb_weltenspalter` | Weltenspalter: Schaden +12/24 %, Breite +0,4/0,8 m. |
| 6 (16) | `vnb_blutrache` | Blutrache | Koop | 1 | `vnb_aderlass` | Wird dein Partner kampfunfähig, verfällst du 10 s lang in Raserei, deine Wut ist sofort voll und du erhältst für dieselbe Zeit 10 % Lebensraub. |
| 7 (20) | `vnb_am_abgrund` | Am Abgrund | Schlussstein | 1 | `vnb_weltenspalter` · Stufe 30 | Du verursachst 20 % mehr Schaden, greifst 15 % schneller an und erhältst 5 % Lebensraub. Dafür kann Heilung deine LP nicht mehr über 60 % deines Maximums anheben. |
| 7 (20) | `vnb_meister_des_gemetzels` | Meister des Gemetzels | Meisterschaft | 5 | `vnb_spaltende_wut` | Nahkampfschaden +2/4/6/8/10 %, Angriffstempo +2/4/6/8/10 %. |

#### `vn_waechter` — Wächter

| Reihe | id | Name | Art | Ränge | Voraussetzung | Wirkung (Werte je Rang) |
|---|---|---|---|---|---|---|
| 0 (0) | `vnw_eisenhaut` | Eisenhaut | Passiv | 3 | – | Rüstung +6/12/18 %, maximale LP +2/4/6 %. |
| 1 (2) | `vnw_unaufhaltsam` | Unaufhaltsam | Fähigkeit | 1 | `vnw_eisenhaut` · Stufe 5 | Schaltet die Fähigkeit Unaufhaltsam frei: Du brichst alle Fesseln, wirst immun gegen Kontrolleffekte und erhältst Bollwerk sowie einen Schild. |
| 1 (2) | `vnw_standfest` | Standfest | Passiv | 3 | `vnw_eisenhaut` | Kontrolleffekte gegen dich sind 6/12/18 % kürzer. Fängt ein Schild einen Treffer vollständig ab, erhältst du 5 Wut (höchstens alle 0,5 s). |
| 2 (4) | `vnw_eiserner_wille` | Eiserner Wille | Mod | 3 | `vnw_unaufhaltsam` | Unaufhaltsam: Schild +4/8/12 % der maximalen LP, Abklingzeit −6/12/18 %. |
| 2 (4) | `vnw_erderschuetterung` | Erderschütterung | Fähigkeit | 1 | `vnw_eisenhaut` · Stufe 8 | Schaltet die Fähigkeit Erderschütterung frei: Eine Schockwelle läuft durch den Boden, verlangsamt Gegner und stößt sie zurück. |
| 2 (4) | `vnw_gegenwehr` | Gegenwehr | Passiv | 2 | `vnw_standfest` | Nahkampfangreifer erleiden 15/30 % deiner Angriffskraft als Dornenschaden. Solange du Bollwerk hast, beantwortest du jeden erlittenen Treffer mit einem Gegenschlag für 40 % Angriffskraft (höchstens alle 0,5 s). |
| 3 (7) | `vnw_haltung_fels` | Fels in der Brandung | Wahl | 1 | `vnw_eiserner_wille` | Unaufhaltsam verleiht 3 Stapel Bollwerk statt einem und hält 2 s länger an, seine Abklingzeit ist aber 6 s länger. Schließt Lebender Rammbock aus. |
| 3 (7) | `vnw_haltung_rammbock` | Lebender Rammbock | Wahl | 1 | `vnw_eiserner_wille` | Unaufhaltsam verleiht 4 s Hast. Solange es wirkt, erleiden Gegner, die du berührst, 80 % Angriffskraft als Schaden, werden zurückgestoßen und 0,5 s betäubt (einmal je Gegner). Der Schild ist dafür 50 % schwächer. Schließt Fels in der Brandung aus. |
| 3 (7) | `vnw_bebende_erde` | Bebende Erde | Mod | 3 | `vnw_erderschuetterung` | Erderschütterung: Länge +1/2/3 m, Verlangsamung +0,5/1/1,5 s. |
| 4 (10) | `vnw_schutzschwur` | Schutzschwur | Koop | 1 | `vnw_haltung_fels` oder `vnw_haltung_rammbock` | Wirkst du Unaufhaltsam, während dein Partner höchstens 10 m entfernt ist, erhält er einen Schild in Höhe von 15 % seiner maximalen LP und 6 s Bollwerk. |
| 4 (10) | `vnw_beben_fessel` | Fesselnde Erde | Wahl | 1 | `vnw_bebende_erde` | Erderschütterung verwurzelt getroffene Gegner 1,5 s lang, stößt sie aber nicht mehr zurück. Schließt Berstende Erde aus. |
| 4 (10) | `vnw_beben_bersten` | Berstende Erde | Wahl | 1 | `vnw_bebende_erde` | Erderschütterung verursacht 40 % mehr Schaden und macht Getroffene 4 s lang verwundbar, kostet aber 10 Wut mehr. Schließt Fesselnde Erde aus. |
| 4 (10) | `vnw_bollwerk_der_zwei` | Bollwerk der Zwei | Synergie | 1 | `vnw_gegenwehr` | Löst du mit deinem Partner eine Synergie aus, erhaltet ihr beide einen Schild in Höhe von 10 % eurer maximalen LP, und die laufende Abklingzeit von Unaufhaltsam sinkt um 3 s (höchstens alle 4 s). |
| 5 (13) | `vnw_herausforderer` | Herausforderer | Mod | 1 | `vnw_schutzschwur` | Kriegsschrei zwingt Gegner im Wirkungsbereich 4 s lang, dich anzugreifen (Bosse ausgenommen), und verleiht dir 5 s Bollwerk. |
| 5 (13) | `vnw_bollwerk` | Ehernes Bollwerk | Ultimate | 1 | `vnw_beben_fessel` oder `vnw_beben_bersten` · Stufe 20 | Schaltet die ultimative Fähigkeit Ehernes Bollwerk frei: ein gewaltiger Schild für dich und deinen Partner, ihr werdet unaufhaltsam, und Gegner um dich werden betäubt. |
| 5 (13) | `vnw_letzte_bastion` | Letzte Bastion | Passiv | 2 | `vnw_bollwerk_der_zwei` | Erlittener Schaden −3/6 %. Fällst du unter 35 % LP, erhältst du einen Schild in Höhe von 20 % deiner maximalen LP und wirst 2 s unaufhaltsam (höchstens alle 45 s). |
| 6 (16) | `vnw_ehernes_herz` | Ehernes Herz | Mod | 2 | `vnw_bollwerk` | Ehernes Bollwerk: Schilddauer +2/4 s, Radius +1/2 m. |
| 6 (16) | `vnw_wacht_am_gefallenen` | Wacht am Gefallenen | Koop | 1 | `vnw_letzte_bastion` | Solange dein Partner kampfunfähig ist, erleidest du 25 % weniger Schaden und belebst 50 % schneller wieder. Nach einer Wiederbelebung erhaltet ihr beide einen Schild in Höhe von 20 % eurer maximalen LP. |
| 7 (20) | `vnw_koloss` | Koloss | Schlussstein | 1 | `vnw_bollwerk` · Stufe 30 | Maximale LP +25 %, erlittener Schaden −10 %, und du kannst weder zurückgestoßen noch herangezogen werden. Dafür bewegst du dich 15 % langsamer, und Ansturm hat 1 Aufladung weniger. |
| 7 (20) | `vnw_meister_der_wacht` | Meister der Wacht | Meisterschaft | 5 | `vnw_ehernes_herz` | Rüstung +4/8/12/16/20 %, maximale LP +2/4/6/8/10 %. |

#### `vn_seelenbrecher` — Seelenbrecher

| Reihe | id | Name | Art | Ränge | Voraussetzung | Wirkung (Werte je Rang) |
|---|---|---|---|---|---|---|
| 0 (0) | `vns_seelenhunger` | Seelenhunger | Passiv | 3 | – | Seelenschaden +4/8/12 %, Fähigkeitsschaden +2/4/6 %. |
| 1 (2) | `vns_blutdurst` | Blutdurst | Fähigkeit | 1 | `vns_seelenhunger` · Stufe 5 | Schaltet die Fähigkeit Blutdurst frei: ein gieriger, schwerer Hieb, der dich heilt, wenn er trifft. |
| 1 (2) | `vns_brechende_hiebe` | Brechende Hiebe | Passiv | 3 | `vns_seelenhunger` | Grundangriffe ignorieren 6/12/18 % der gegnerischen Rüstung. Jeder 3. Grundangriffstreffer schwächt das Ziel 3 s lang. |
| 2 (4) | `vns_seelentrunk` | Seelentrunk | Mod | 3 | `vns_blutdurst` | Blutdurst: Schaden +8/16/24 %, Heilung +2/4/6 % der maximalen LP. |
| 2 (4) | `vns_todesurteil` | Todesurteil | Fähigkeit | 1 | `vns_seelenhunger` · Stufe 8 | Schaltet die Fähigkeit Todesurteil frei: ein Richtschlag aus Seelenschaden, der geschwächte Ziele hinrichtet und ein Todesmal hinterlässt. |
| 2 (4) | `vns_seelenfaeule` | Fäulnis der Seele | Mechanik | 1 | `vns_brechende_hiebe` | Treffer deiner Fähigkeiten, die Seelenschaden verursachen, belegen das Ziel mit Seelenfäule (höchstens alle 0,5 s). |
| 3 (7) | `vns_durst_seelenschlag` | Seelenschlag | Wahl | 1 | `vns_seelentrunk` | Blutdurst verursacht Seelenschaden und belegt das Ziel mit Seelenfäule, heilt dich aber 50 % weniger. Schließt Weiter Durst aus. |
| 3 (7) | `vns_durst_weit` | Weiter Durst | Wahl | 1 | `vns_seelentrunk` | Blutdurst trifft in einem um 110° breiteren Bogen mit 0,6 m mehr Reichweite, seine Abklingzeit ist aber 2 s länger. Schließt Seelenschlag aus. |
| 3 (7) | `vns_richtspruch` | Richtspruch | Mod | 3 | `vns_todesurteil` | Todesurteil: Schaden +8/16/24 %, Hinrichtungsschwelle +3/6/9 % LP. |
| 4 (10) | `vns_seelenband` | Seelenband | Koop | 1 | `vns_durst_seelenschlag` oder `vns_durst_weit` | Trifft Blutdurst, während dein Partner höchstens 8 m entfernt ist, wird auch er um 6 % seiner maximalen LP geheilt. |
| 4 (10) | `vns_urteil_henker` | Henkersbeil | Wahl | 1 | `vns_richtspruch` | Tötet Todesurteil sein Ziel, wird seine Abklingzeit zurückgesetzt und du erhältst 100 % der Wutkosten zurück. Der Hinrichtungsbonus steigt um 50 %. Schließt Verdammnis aus. |
| 4 (10) | `vns_urteil_verdammnis` | Verdammnis | Wahl | 1 | `vns_richtspruch` | Todesurteil macht das Ziel verwundbar und belegt es mit 2 Stapeln Seelenfäule; das Todesmal hält 4 s länger an. Dafür verursacht Todesurteil 15 % weniger Schaden. Schließt Henkersbeil aus. |
| 4 (10) | `vns_seelenecho` | Seelenecho | Synergie | 1 | `vns_seelenfaeule` | Löst du mit deinem Partner eine Synergie aus, erhältst du 20 Wut und 6 Ultimate-Aufladung, und die laufende Abklingzeit von Todesurteil sinkt um 4 s (höchstens alle 4 s). |
| 5 (13) | `vns_seelenfresser` | Seelenfresser | Mechanik | 1 | `vns_seelenband` | Jeder getötete Gegner nährt dich 12 s lang mit seiner Seele: +2 % Schaden je Seele (bis zu 10 Seelen). Getötete Elitegegner und Bosse heilen dich um 8 % deiner maximalen LP. |
| 5 (13) | `vns_seelenernte` | Seelenernte | Ultimate | 1 | `vns_urteil_henker` oder `vns_urteil_verdammnis` · Stufe 20 | Schaltet die ultimative Fähigkeit Seelenernte frei: Du reißt die Seelen aller Gegner in deiner Nähe an dich – Seelenschaden, Seelenfäule und Heilung je getroffenem Gegner. |
| 5 (13) | `vns_wucht_des_richters` | Wucht des Richters | Passiv | 2 | `vns_seelenecho` | Kritischer Schaden +6/12 %. Kritische Treffer gegen Ziele mit Todesmal fügen zusätzlich 80 % Angriffskraft als Seelenschaden zu (höchstens alle 1 s). |
| 6 (16) | `vns_grosse_ernte` | Große Ernte | Mod | 2 | `vns_seelenernte` | Seelenernte: Radius +1/2 m, Heilung je getroffenem Gegner +1/2 % der maximalen LP. |
| 6 (16) | `vns_totenwache` | Totenwache | Koop | 1 | `vns_wucht_des_richters` | Wird dein Partner kampfunfähig, erhalten alle Gegner im Umkreis von 10 m Todesmal und Schwäche. Nach einer Wiederbelebung trifft eine Seelennova Gegner im Umkreis von 6 m für 250 % Angriffskraft und erzeugt 12 Seelenenergie. |
| 7 (20) | `vns_seelenzehrer` | Seelenzehrer | Schlussstein | 1 | `vns_seelenernte` · Stufe 30 | Alle deine Nahkampfangriffe verursachen Seelenschaden, der Rüstung ignoriert, und dein Seelenschaden steigt um 10 %. Dafür erhältst du 40 % weniger Heilung aus allen Quellen. |
| 7 (20) | `vns_meister_der_seelen` | Meister der Seelen | Meisterschaft | 5 | `vns_grosse_ernte` | Seelenschaden +3/6/9/12/15 %, kritischer Schaden +3/6/9/12/15 %. |

#### `vernichter_passives` — Narben und Stahl

| Reihe | id | Name | Art | Ränge | Voraussetzung | Wirkung (Werte je Rang) |
|---|---|---|---|---|---|---|
| 0 (0) | `vnp_zornesader` | Zornesader | Passiv | 5 | – | Jeder Treffer deiner Angriffe und Fähigkeiten erzeugt 0,5/1/1,5/2/2,5 zusätzliche Wut. |
| 0 (0) | `vnp_eisenkonstitution` | Eisenkonstitution | Passiv | 5 | – | Maximale LP +2/4/6/8/10 %. |
| 0 (0) | `vnp_scharfe_schneide` | Scharfe Schneide | Passiv | 5 | – | Kritische Trefferchance +1/2/3/4/5 %. |
| 1 (3) | `vnp_kochendes_blut` | Kochendes Blut | Passiv | 3 | `vnp_zornesader` | Du erzeugst 0,5/1/1,5 Wut pro Sekunde. Jeder getötete Gegner gibt 3 Wut. |
| 1 (3) | `vnp_dickes_fell` | Dickes Fell | Passiv | 5 | `vnp_eisenkonstitution` | Rüstung +3/6/9/12/15 %, alle Resistenzen +1/2/3/4/5 %. |
| 1 (3) | `vnp_schwere_waffen` | Schwere Waffen | Passiv | 3 | `vnp_scharfe_schneide` | Kritischer Schaden +5/10/15 %. |
| 2 (8) | `vnp_kampftrunk` | Kampftrunk | Mechanik | 1 | `vnp_kochendes_blut` | Heiltränke geben dir zusätzlich 40 Wut und versetzen dich 4 s lang in Raserei. |
| 2 (8) | `vnp_zweiter_atem` | Zweiter Atem | Mechanik | 1 | `vnp_dickes_fell` | Fällst du unter 30 % LP, heilst du dich um 15 % deiner maximalen LP und entfernst alle negativen Effekte (höchstens alle 60 s). |
| 2 (8) | `vnp_waffenkunde` | Waffenkunde | Mechanik | 1 | `vnp_schwere_waffen` | Der dritte Schlag jeder Waffe wird gefährlicher – Großschwert: +25 % kritische Trefferchance; Kriegshammer: Radius des Bodenschlags +0,6 m; Doppelaxt: Radius der Drehung +0,5 m. |
| 3 (14) | `vnp_unstillbarer_zorn` | Unstillbarer Zorn | Passiv | 3 | `vnp_kampftrunk` | Ultimate-Aufladung +4/8/12 %. Nach dem Einsatz deiner ultimativen Fähigkeit ist deine Wut sofort voll. |
| 3 (14) | `vnp_kampfnarben` | Kampfnarben | Passiv | 3 | `vnp_zweiter_atem` | Erhaltene Heilung +3/6/9 %. Nach jedem abgeschlossenen Raum heilst du dich um 10 % deiner maximalen LP. |
| 3 (14) | `vnp_schlachtenlenker` | Schlachtenlenker | Passiv | 3 | `vnp_waffenkunde` | Flächenschaden +3/6/9 %. Sind mindestens 4 Gegner im Umkreis von 6 m um dich, verursachst du 8 % mehr Schaden und erleidest 6 % weniger Schaden. |

---

## 4. Drei Beispiel-Builds (je 70 Punkte)

### 4.1 „Blutsturm" – Berserker, Dauerangreifer (Doppelaxt)

- `vn_berserker` (33): `vnb_kampfrausch` 3, `vnb_blutrausch` 1, `vnb_offene_wunden` 3, `vnb_blutgier` 3,
  `vnb_rasende_klinge` 1, `vnb_blutgeruch` 2, `vnb_rausch_endlos` 1, `vnb_klingentanz` 3, `vnb_blutsbrueder` 1,
  `vnb_klinge_zerfleischen` 1, `vnb_schlachtfieber` 1, `vnb_weltenspalter` 1, `vnb_todesverachtung` 2,
  `vnb_aderlass` 2, `vnb_spaltende_wut` 2, `vnb_blutrache` 1, `vnb_am_abgrund` 1, `vnb_meister_des_gemetzels` 4
- `vernichter_class` (19): `vnc_eisenwacht` 3, `vnc_aufgestaute_wut` 3, `vnc_hallender_schrei` 1,
  `vnc_narbengewebe` 1, `vnc_ansturm_wutsprung` 1, `vnc_zertruemmern` 3, `vnc_waffenmeister` 3,
  `vnc_wut_schwelend` 1, `vnc_blutzoll` 3
- `vernichter_mods` (7): `vnm_zs_nachbeben` 1, `vnm_zs_blutung` 2, `vnm_dash_schaden` 1, `vnm_basic_wucht` 3
- `vernichter_passives` (11): `vnp_scharfe_schneide` 5, `vnp_schwere_waffen` 3, `vnp_zornesader` 3

Spielweise: Die Doppelaxt (60 % Blutungschance mit Waffenmeister) hält ständig Blutungen auf den Zielen; Blutgeruch
und Kampfrausch treiben das Angriffstempo, Blutzoll und Aderlass machen aus jeder Blutung Wut. Die Wut wird nicht
ausgegeben, sondern über 60 gehalten (Schwelende Wut); drei Aufladungen Rasende Klinge (Zerfleischen) dienen als
Positionswechsel und Blutungsverteiler. Blutrausch läuft durch Endloser Rausch in Gegnergruppen fast durchgehend.
Am Abgrund deckelt die LP bei 60 % — der Build lebt von 7 % Lebensraub (21 % im Blutrausch) und davon, dass
Todesverachtung unter 50 % noch einmal Schaden und Tempo gibt. Ein Treffer zu viel beendet ihn.

### 4.2 „Eiserne Wacht" – Wächter, Tank und Kontrolle (Kriegshammer)

- `vn_waechter` (32): `vnw_eisenhaut` 3, `vnw_unaufhaltsam` 1, `vnw_standfest` 3, `vnw_eiserner_wille` 3,
  `vnw_erderschuetterung` 1, `vnw_gegenwehr` 2, `vnw_haltung_fels` 1, `vnw_bebende_erde` 3, `vnw_schutzschwur` 1,
  `vnw_beben_fessel` 1, `vnw_bollwerk_der_zwei` 1, `vnw_bollwerk` 1, `vnw_herausforderer` 1,
  `vnw_letzte_bastion` 2, `vnw_ehernes_herz` 2, `vnw_wacht_am_gefallenen` 1, `vnw_koloss` 1,
  `vnw_meister_der_wacht` 4
- `vernichter_class` (21): `vnc_eisenwacht` 3, `vnc_aufgestaute_wut` 1, `vnc_hallender_schrei` 3,
  `vnc_narbengewebe` 3, `vnc_ansturm_eisenschritt` 1, `vnc_zertruemmern` 3, `vnc_schmerz_zu_zorn` 1,
  `vnc_lodernder_zorn` 1, `vnc_waffenbrueder` 1, `vnc_unbeugsam` 2, `vnc_blutsbande` 1, `vnc_letztes_gefecht` 1
- `vernichter_mods` (5): `vnm_schrei_furcht` 1, `vnm_zs_krater` 3, `vnm_wirbel_sog` 1
- `vernichter_passives` (12): `vnp_eisenkonstitution` 5, `vnp_dickes_fell` 5, `vnp_zweiter_atem` 1,
  `vnp_zornesader` 1

Spielweise: Der Wächter steht vorn und bewegt sich kaum (Koloss: −15 % Tempo, eine Ansturm-Aufladung). Kriegsschrei
mit Herausforderer bindet alle Gegner an ihn; Wut kommt vor allem aus erlittenen Treffern (Klassenpassiv, Schmerz zu
Zorn, Standfest). Unaufhaltsam gibt drei Stapel Bollwerk, in denen Gegenwehr jeden Treffer beantwortet, und schützt
über Schutzschwur zugleich den Partner. Erderschütterung verwurzelt eine ganze Linie (Fesselnde Erde), Hammer und
Zerschmetterer betäuben — der Partner darf in Ruhe Schaden machen. Wenig eigener Schaden, dafür fast nicht zu töten.

### 4.3 „Seelenrichter" – Seelenbrecher, Burst und Hinrichtung (Großschwert)

- `vn_seelenbrecher` (31): `vns_seelenhunger` 3, `vns_blutdurst` 1, `vns_brechende_hiebe` 3, `vns_seelentrunk` 3,
  `vns_todesurteil` 1, `vns_seelenfaeule` 1, `vns_durst_seelenschlag` 1, `vns_richtspruch` 3, `vns_seelenband` 1,
  `vns_urteil_henker` 1, `vns_seelenecho` 1, `vns_seelenernte` 1, `vns_seelenfresser` 1,
  `vns_wucht_des_richters` 2, `vns_grosse_ernte` 2, `vns_totenwache` 1, `vns_seelenzehrer` 1,
  `vns_meister_der_seelen` 4
- `vernichter_class` (20): `vnc_eisenwacht` 3, `vnc_aufgestaute_wut` 3, `vnc_hallender_schrei` 3,
  `vnc_ansturm_wutsprung` 1, `vnc_zertruemmern` 3, `vnc_waffenmeister` 1, `vnc_klingensturm` 1,
  `vnc_wut_entfesselt` 1, `vnc_schlagfolge` 1, `vnc_markerschuetternd` 1, `vnc_zermalmer` 2
- `vernichter_mods` (8): `vnm_zs_sprung` 1, `vnm_zs_krater` 3, `vnm_wirbel_sog` 1, `vnm_melee_tempo` 3
- `vernichter_passives` (11): `vnp_scharfe_schneide` 5, `vnp_schwere_waffen` 3, `vnp_waffenkunde` 1,
  `vnp_eisenkonstitution` 2

Spielweise: Ein Rotations-Build. Durch Seelenzehrer ist jeder Nahkampftreffer Seelenschaden, der Rüstung ignoriert
und über Fäulnis der Seele Seelenfäule aufträgt. Sprungschlag betäubt, Zermalmer macht das Ziel verwundbar,
Todesurteil setzt das Todesmal und richtet unter 44 % LP hin; stirbt das Ziel, ist Todesurteil sofort wieder bereit
(Henkersbeil). Wut wird restlos ausgegeben — Entfesselte Wut und Schlagfolge drehen die Abklingzeiten weiter.
Der Preis: −40 % erhaltene Heilung (Blutdurst als Seelenschlag heilt ohnehin nur halb), die Überlebensfähigkeit
hängt an Seelenfresser, Seelenernte und daran, dass Gegner schnell sterben.

**Warum sie sich unterscheiden:** Build 1 hält die Wut hoch, greift pausenlos mit Grundangriffen an und spielt am
LP-Limit; Build 2 erzeugt Wut durch Einstecken, kontrolliert Gegner und schützt den Partner; Build 3 spielt
Fähigkeit auf Fähigkeit in einem festen Ablauf und tötet Einzelziele. Alle drei benutzen dieselben drei
Startfähigkeiten, aber in verschiedenen Rollen (Zerschmetterer als Blutungsverteiler mit Nachbeben – als
Flächenbetäubung – als Sprung-Eröffnung der Hinrichtung) und mit verschiedenen Waffen.

---

## 5. Engine-Anforderungen

Zähler: **K** 3 Änderungen am bestehenden Kit · **F** 5 neue AbilityMod-Flags · **P** 8 neue Parameter (gehören zu
den Flags) · **B** 3 neue ModBundle-Flags · **R** 1 Regelklärung · 0 EffectOp-Skripte · 0 neue Fähigkeiten ·
0 neue Projektile/Zonen/Beschwörungen/Status — zusammen **20 Punkte**. Dazu 20 Annahmen über bestehendes Verhalten
(5.0), die heute schon erfüllt sind, und 12 offene Balance-Fragen (5.7).

Leitlinie beim Entwurf: Alles, was sich mit vorhandenen Parametern, Status, Triggern und EffectOps ausdrücken ließ,
wurde so gebaut. 91 der 99 neuen Knoten brauchen deshalb **kein** neues Sim-Verhalten (die neun Fähigkeitsknoten
davon allerdings K1); nur acht Knoten setzen ein neues Flag — dort, wo ein Verhalten sonst nicht darstellbar ist.

### 5.0 Bestehende Semantik, auf die sich die Daten stützen (A)

Am Code geprüft (`src/sim/build/*`, `combat/triggers.ts`, `combat/effects.ts`, `combat/damage.ts`,
`abilities/cast.ts`, `abilities/prims.ts`, `abilities/lib.ts`). Ändert die Engine einen dieser Punkte, müssen die
genannten Knoten angepasst werden.

1. **A1 – Stat-Arten.** Standard-Stats `(Basis + Σadd) × (1 + Σinc) × Π(1 + more)`: `maxHp`/`armor` prozentual per
   `inc` (Koloss: `maxHp more 0,25`), Bruch-Stats ohne Basis (`critChance`, `critDamage`, `lifesteal`, `ccResist`,
   `resAll`, `thorns`) per `add`. Multiplikator-Stats (`power`, `dmg*`, `attackSpeed`, `moveSpeed`, `healTaken`,
   `ultCharge`, `reviveSpeed` …) per `add`; echte Multiplikatoren per `more` (`damageTaken more −x`,
   `power more 0,2`, `moveSpeed more −0,15`, `healTaken more −0,4`). `more` je Quelle = `1 + Wert × Rang`.
2. **A2 – Rangskalierung.** `perRank` × Rang, `atRank1` einmal ab Rang 1. Die Bäume legen nie Trigger/Flags in
   `perRank`.
3. **A3 – Wut-Bedingungen sind Punkte.** `TriggerCond.resourceAbove` / `resourceBelow` vergleichen mit der absoluten
   Ressource (`p.resource > x`), nicht mit einem Anteil: `vnc_wut_schwelend` (> 60), `vnc_wut_entfesselt` (< 30).
   Mit Ewiger Zorn (Maximum 150) bleiben die Schwellen absolut.
4. **A4 – `onCast`** feuert für Skills und Ultimates im Effektmoment, **nach** dem Bezahlen der Kosten und nach
   `script.fire`, mit id und Tags der Fähigkeit. `vnc_wut_entfesselt` prüft daher die Wut *nach* dem Wirken;
   `vnc_schlagfolge`, `vnc_waffenbrueder`, `vnb_blutsbrueder`, `vnw_schutzschwur` hängen an `cond.abilityId`.
5. **A5 – `onKill` / `onEliteKill`** tragen keine Fähigkeits-id und das Ziel hat keine Status mehr. Die Bäume
   benutzen dort deshalb weder `abilityId` noch `targetStatus` (Grund für das Flag `execute_reset`).
6. **A6 – `onDamaged`**: direkter Treffer am Spieler, Ereignisziel = Angreifer. `vnw_gegenwehr` trifft mit
   `target: 'target'` den Angreifer (auch Fernkämpfer).
7. **A7 – `onBlock`**: ein Schild (oder `barrier`) hat den Treffer vollständig abgefangen (`vnw_standfest`).
8. **A8 – `onLowHp`** feuert beim Unterschreiten von `cond.hpBelow` (`vnc_schmerz_zu_zorn` 0,35, `vnw_letzte_bastion`
   0,35, `vnp_zweiter_atem` 0,3), `icd` begrenzt die Häufigkeit.
9. **A9 – `onInterval`** läuft nur im Kampf bzw. solange Gegner leben. Auren sind `interval: 1` + Buff mit 1,5 s
   Dauer (`vnc_wut_schwelend`, `vnc_letztes_gefecht`, `vnb_todesverachtung`, `vnw_wacht_am_gefallenen`,
   `vnp_schlachtenlenker`): Der Buff gilt, solange die Bedingung erfüllt ist, und fällt bis zu 1,5 s danach ab.
10. **A10 – Partner-Bedingungen.** `partnerWithin: x` = Partner lebt, steht und ist ≤ x m entfernt;
    `partnerDowned: true` = Partner existiert und ist kampfunfähig. Solo sind alle `coop`-Knoten wirkungslos.
11. **A11 – `buff`.** `stats` je Stapel, erneutes Anwenden erneuert die Dauer und fügt bis `maxStacks` einen Stapel
    hinzu. `vnc_lodernder_zorn` und `vnc_blutsbande` wenden den Buff des Klassenpassivs mit **derselben id**
    `vn_schlachtenzorn` und identischen Werten an und speisen so denselben Stapelzähler (Test prüft die Gleichheit).
12. **A12 – `status`-Effekt.** `duration` ersetzt die Standarddauer, `stacks` die Stapelzahl. Verwendete Status:
    `bleed`, `weaken`, `soulrot`, `mark`, `vulnerable`, `stun`, `root`, `slow` (auf Gegnern), `haste`, `fortify`,
    `might`, `enrage`, `unstoppable` (auf Spielern).
13. **A13 – `cooldown`-Effekt** verkürzt die *laufende* Abklingzeit (`seconds` bzw. `pct`; ohne `ability` alle
    Skill-Slots). Bei Fähigkeiten mit Aufladungen gibt `pct: 1` die gerade ladende Aufladung zurück
    (`vnb_schlachtfieber` → eine Aufladung Rasende Klinge).
14. **A14 – `resource`** `amount` = Wut-Punkte, `pct` = Anteil des Maximums; **`ultCharge`** in Punkten (Ultimate
    kostet 100); **`soulEnergy`** in Punkten der geteilten Leiste.
15. **A15 – `heal` / `shield` mit `pctMaxHp`** beziehen sich auf die maximalen LP des Empfängers.
16. **A16 – AbilityMod-Rechnung.** `(Basis + Σadd) × (1 + Σinc) × Π(1 + more)`, fehlende Parameter starten bei 0,
    Zählparameter (`…_stacks`, `charges`) werden gerundet, `charges` nie unter 1. Kriegsschrei hat negative Kosten
    (Erzeugung): per id adressierte Mods wirken (`cost add −5` → −35, `cost more −1` → 0), Selektoren (`slot:`,
    `tag:`) nicht.
17. **A17 – Generische Parameter**, die die Bäume benutzen, obwohl sie nicht in `AbilityDef.params` stehen:
    `armorPen` (jeder Treffer; `vnc_urgewalt`, `vns_brechende_hiebe` über `slot:basic`), `st_<status>` /
    `…_dur` / `…_stacks` (jeder Treffer; `vnw_beben_fessel`, `vnw_beben_bersten`, `vns_durst_seelenschlag`,
    `vns_urteil_verdammnis`), `finisherCritBonus` (Skript `melee_arc`; `vnp_waffenkunde`), sowie
    `self_<status>` / `ally_<status>` (+ `_stacks`) — nur bei Fähigkeiten, deren Skript `applySelfStatuses` aufruft:
    `vn_dash` (`dash`), `vn_unaufhaltsam` (`self_buff`), `vn_blutrausch` (`selfBuff`-Fabrik), `vn_kriegsschrei`,
    `vn_bollwerk`. Fehlt `…_stacks`, ist es 1 Stapel; ein Mod `add 2` auf den fehlenden Parameter ergibt 2 Stapel
    (`vnc_kriegsherr`), `add 3` ergibt 3 (`vnb_rausch_todesrausch`, `vnw_haltung_fels`).
18. **A18 – Generisches Flag `dtype:soul`** (Schadenstyp-Umwandlung der Engine, kein Skript-Flag):
    `vns_durst_seelenschlag` setzt es auf `vn_blutdurst`, `vns_seelenzehrer` über den Selektor `tag:melee` auf alle
    Nahkampffähigkeiten (Grundangriffe, Ansturm, Zerschmetterer, Wirbelsturm, Rasende Klinge, Erderschütterung,
    Weltenspalter, Blutdurst; Todesurteil ist es ohnehin). Seelenschaden wird nicht durch Rüstung gemindert.
19. **A19 – `thorns`** = Anteil der Angriffskraft als Schaden an Nahkampfangreifern (`vnw_gegenwehr`).
20. **A20 – Wut-Fluss.** `resourceOnHit` gilt je direktem Treffer je Gegner (nicht für Procs); `resourceRegen`
    läuft immer und wirkt außerhalb des Kampfes dem Verfall (4/s) entgegen (`vnp_zornesader`,
    `vnp_kochendes_blut`). Beim Raumwechsel wird die Ressource nicht zurückgesetzt; `vnc_aufgestaute_wut` gibt seine
    20 Wut über `onRoomStart` obendrauf.

### 5.1 Änderungen am bestehenden Kit (K)

1. **K1 – `unlockLevel` der neun Spezialisierungsfähigkeiten entfernen.** `vn_blutrausch`, `vn_rasende_klinge`,
   `vn_unaufhaltsam`, `vn_erderschuetterung`, `vn_blutdurst`, `vn_todesurteil` (derzeit Stufe 5 bzw. 8) und
   `vn_weltenspalter`, `vn_bollwerk`, `vn_seelenernte` (derzeit Stufe 10) werden jetzt von den Knoten
   `vnb_blutrausch`, `vnb_rasende_klinge`, `vnw_unaufhaltsam`, `vnw_erderschuetterung`, `vns_blutdurst`,
   `vns_todesurteil`, `vnb_weltenspalter`, `vnw_bollwerk`, `vns_seelenernte` per `grantAbilities` freigeschaltet
   (Stufe 5 / 8 / 20). Solange `unlockLevel` gesetzt ist, gibt `availableSkills` (Meta) die Fähigkeiten auch ohne
   Talent frei und die Knoten sind wirkungslos. Die Startfähigkeiten und der Dash behalten `unlockLevel: 1`.
2. **K2 – Modul registrieren.** `import './vernichter_trees';` in `src/data/content/classes/index.ts` (nach
   `./vernichter_mods`). Das Modul registriert nur die fünf Bäume und importiert die Klassendatei nicht.
3. **K3 – eigenes Skript für `vn_unaufhaltsam`.** Die Fähigkeit läuft heute über `script: 'self_buff'`. Für das Flag
   `ram` (F3) braucht sie ein eigenes Skript (`selfBuff({ after })` + Kontaktprüfung je Tick, solange der Status
   hält) oder einen gleichwertigen Haken. Ohne Flag muss das Verhalten unverändert bleiben (inkl.
   `applySelfStatuses`, `shieldPct`, `shieldDur`).

### 5.2 AbilityMod-Flags (F)

Format: Fähigkeit · Flag – gesetzt von – Verhalten. Zahlen kommen aus den genannten Parametern (5.3), die derselbe
Knoten von 0 auf den Variantenwert setzt. Jedes Flag wird von genau einem Knoten gesetzt.

1. **F1** `vn_blutrausch` · `kill_extends` – `vnb_rausch_endlos`. Solange der von dieser Fähigkeit gewährte Status
   `enrage` **und** der Lebensraub-Buff `vn_blutrausch` laufen: Jede Tötung, die dem Spieler gutgeschrieben wird
   (dieselbe Zurechnung wie `onKill`), verlängert die Restdauer beider um `extendPerKill` Sekunden. Summe der
   Verlängerungen je Wirkung höchstens `extendMax` Sekunden; der Zähler beginnt mit jedem Wirken neu. Ist der
   Blutrausch bereits abgelaufen, passiert nichts. Raserei aus anderen Quellen (`vnb_blutrache`, `vnp_kampftrunk`,
   Partner über `vnb_blutsbrueder`) wird nicht verlängert.
2. **F2** `vn_rasende_klinge` · `return` – `vnb_klinge_wiederkehr`. `returnDelay` Sekunden nach dem Ende des
   Vorwärtssprungs schnellt der Vernichter an den Punkt zurück, an dem er die Fähigkeit gewirkt hat (gleiche
   `duration` und `iframes`, Bahn wird an Wänden gekürzt). Alle Gegner auf der Rückbahn (gleiche `width`) erleiden
   `returnCoeff` × Angriffskraft; der Treffer trägt Tags, Schadenstyp, Krit-Parameter und `st_*`-Status der
   Fähigkeit und zählt als Fähigkeitstreffer von `vn_rasende_klinge` (`onSkillHit`). Keine zusätzlichen Kosten,
   keine zusätzliche Aufladung, kein zweites `onCast`. Die Rückkehr entfällt, wenn der Spieler in diesem Moment
   kampfunfähig oder durch harte Kontrolle (Betäubung, Einfrieren, Furcht, Verwurzelung) gebunden ist; ein
   laufender Grundangriff wird abgebrochen. Der Knoten senkt `charges` um 1 (2 → 1).
3. **F3** `vn_unaufhaltsam` · `ram` – `vnw_haltung_rammbock`. Solange der von dieser Wirkung gewährte Status
   `unstoppable` hält: Jeder Gegner, dessen Kollisionskreis den des Spielers berührt (Abstand ≤ Radien + 0,3 m),
   erleidet **einmal je Wirkung** `ramCoeff` × Angriffskraft als physischen Schaden (Fähigkeitstreffer von
   `vn_unaufhaltsam`, zusätzlich Hit-Flag Nahkampf), wird vom Spieler weggestoßen (Kraft 4; Bosse wie üblich
   immun) und für `ramStun` Sekunden betäubt. Der Knoten gibt außerdem `self_haste` 4 s und halbiert `shieldPct`.
4. **F4** `vn_kriegsschrei` · `taunt` – `vnw_herausforderer`. Alle Gegner im `radius` des Schreis greifen
   `tauntDur` Sekunden lang den Wirker an (Zielwahl der KI überschrieben; Bosse und Siegelwächter ausgenommen;
   endet vorzeitig, wenn der Wirker kampfunfähig wird). Verträgt sich mit `fear` (Mod-Baum): Furcht hat Vorrang,
   danach gilt der Rest der Spott-Dauer. Der Knoten gibt außerdem `self_fortify` 5 s.
5. **F5** `vn_todesurteil` · `execute_reset` – `vns_urteil_henker`. Stirbt das Ziel **durch den Treffer** des
   Todesurteils (im Skript nach `hit(...)` prüfbar; Folgeschaden durch Status, Trigger oder Synergien zählt nicht):
   Die Abklingzeit des Slots wird auf 0 gesetzt und `refundPct` × der tatsächlich bezahlten Wutkosten werden
   gutgeschrieben (begrenzt auf das Wut-Maximum). Der Knoten erhöht außerdem `executeBonus` um 0,5.

### 5.3 Neue Parameter (P)

Diese Parameter stehen nicht in `AbilityDef.params`; sie werden vom Knoten per `add` eingeführt (Basis 0) und nur
vom zugehörigen Flag gelesen. Sollen sie im Tooltip erscheinen, können sie mit Wert 0 in die `params` der Fähigkeit
aufgenommen werden.

| Fähigkeit | Parameter | Wert | Flag | Bedeutung |
|---|---|---|---|---|
| `vn_blutrausch` | `extendPerKill` | 1 | `kill_extends` | Sekunden Verlängerung je Tötung |
| `vn_blutrausch` | `extendMax` | 6 | `kill_extends` | maximale Gesamtverlängerung je Wirkung (s) |
| `vn_rasende_klinge` | `returnDelay` | 0,4 | `return` | Sekunden zwischen Ende des Sprungs und Rückkehr |
| `vn_rasende_klinge` | `returnCoeff` | 1,2 | `return` | Schadenskoeffizient der Rückbahn |
| `vn_unaufhaltsam` | `ramCoeff` | 0,8 | `ram` | Schadenskoeffizient der Berührung |
| `vn_unaufhaltsam` | `ramStun` | 0,5 | `ram` | Betäubungsdauer der Berührung (s) |
| `vn_kriegsschrei` | `tauntDur` | 4 | `taunt` | Dauer des Spotts (s) |
| `vn_todesurteil` | `refundPct` | 1 | `execute_reset` | Anteil der Wutkosten, der bei Tötung zurückkommt |

### 5.4 ModBundle-Flags (B) und EffectOp-Skripte

EffectOp `script`: **keine** — alle Trigger nutzen ausschließlich Standard-EffectOps (`resource`, `status`, `buff`,
`heal`, `shield`, `damage`, `cooldown`, `ultCharge`, `soulEnergy`, `cleanse`).

1. **B1** `vn_rage_no_decay` (`vnc_ewiger_zorn`) – `ResourceDef.decay` wird für diesen Spieler ignoriert: Wut
   verfällt außerhalb des Kampfes nicht. Da `resetPlayerForRoom` die Ressource nicht zurücksetzt (nur auf
   mindestens `startPct` anhebt), bleibt sie damit auch über Raumwechsel einer Expedition erhalten — das ist
   gewollt und soll so bleiben; beim Start einer Expedition gilt weiterhin `startPct`. Der Knoten erhöht zusätzlich
   `resourceMax` um 50, setzt die Wuterzeugung des Kriegsschreis auf 0 und gibt `damageTaken more +0,08` — diese
   drei Teile sind reine Daten.
2. **B2** `vn_heal_cap` (`vnb_am_abgrund`) – Keine Heilung hebt die LP dieses Spielers über 60 % seiner maximalen
   LP: `healActor` begrenzt auf `0,6 × maxHp − hp` (Fähigkeiten, Trigger, Lebensraub, `hpRegen`, Status `regen`,
   Tränke, Heilzonen, Partnerheilung). Liegen die LP beim Betreten eines Raums, beim Start einer Expedition oder
   nach einer Wiederbelebung darüber, werden sie auf 60 % gesetzt. Schilde sind nicht betroffen. HUD: Markierung
   bei 60 % der LP-Leiste. `hpBelow`-Bedingungen rechnen weiter mit dem echten Maximum.
3. **B3** `vn_immovable` (`vnw_koloss`) – Der Spieler wird durch Rückstoß und Heranziehen von Gegnern, Gefahren und
   Bossmechaniken nicht verschoben (wie `unstoppable`, aber nur für Verschiebung; Betäubung, Verwurzelung und
   Furcht wirken normal). Eigene Bewegung (Ansturm, Sprungschlag, Rasende Klinge) bleibt unverändert.

### 5.5 Regelklärung (R)

1. **R1 – Vorrang bei mehreren `dtype:`-Flags.** Hat eine Fähigkeit mehrere Umwandlungen, soll die **direkt per id
   adressierte** vor einer per Selektor (`tag:` / `slot:`) gesetzten gelten. Konkreter Fall: `vnm_wirbel_glut`
   (`vn_wirbelsturm` → `dtype:fire`) zusammen mit `vns_seelenzehrer` (`tag:melee` → `dtype:soul`): Der Glutwirbel
   bleibt Feuer (und damit Feuersturm-fähig), alles andere wird Seelenschaden. Heute entscheidet die
   Einfügereihenfolge der Flags, also die Reihenfolge der Talente im Loadout.

### 5.6 Neue Fähigkeiten, Projektile, Zonen, Beschwörungen

**Keine.** Jede Spezialisierung hat im bestehenden Kit zwei Fähigkeiten und ein Ultimate; die Bäume schalten genau
diese frei. Die einzige erkennbare Lücke — der Wächter hat keinen Spott — wird ohne neue Fähigkeit über das Flag
`taunt` auf dem Kriegsschrei geschlossen (F4).

### 5.7 Offene Balance-Fragen

1. **Wut-Schwellen (A3).** 60 / 30 sind Punkte. Mit Ewiger Zorn (Maximum 150, kein Verfall) ist Schwelende Wut
   praktisch dauerhaft aktiv (+10 % Schaden, +6 % Tempo) — gewollt als Belohnung des Schlusssteins, aber zusammen
   mit `vnc_aufgestaute_wut` (20 Wut je Raum) früh erreichbar. Eventuell Schwelle 70.
2. **`onBasicHit` zählt je getroffenem Gegner.** `everyNth`-Knoten (`vnc_wuchtiger_rhythmus`, `vns_brechende_hiebe`)
   und Blutzoll/Blutgeruch sind mit breiten Waffen (Großschwert 130–160°) in Gruppen deutlich stärker als gegen
   Einzelziele. Alternative: Zähler je Schwung.
3. **Am Abgrund** (+20 % `more`, +15 % Tempo, +5 % Lebensraub gegen LP-Deckel 60 %). Zusammen mit Todesverachtung
   (unter 50 %) und Schwelender Wut entsteht ein dauerhaftes +45 %-Paket; gegen Bosse mit Flächenschaden prüfen, ob
   60 % LP und ein Schild aus Kriegsherr/Partner zum Überleben reichen.
4. **Endloser Rausch** verlängert um bis zu 6 s (8 → 14 s bei 20 s bzw. 16,4 s Abklingzeit mit Blutgier): in
   Gegnergruppen fast lückenlos. Gegen Bosse wirkungslos — dort ist Todesrausch (15 s Abklingzeit, 3 Stapel Macht
   = +30 %) klar besser. So gewollt; die Zahlen brauchen einen Praxistest.
5. **Zerfleischen**: drei Aufladungen mit je 3 Blutungen und Schlachtfieber-Rückgabe — die Blutung ist auf 5 Wunden
   je Ziel begrenzt, die Wuterzeugung über Aderlass (2 je Blutung, 0,25 s Sperre) im Auge behalten.
6. **Koloss**: +25 % LP `more`, −10 % Schaden, dazu Bollwerk (3 Stapel = −36 %), Unbeugsam, Letzte Bastion. Der
   Malus (−15 % Tempo, eine Ansturm-Aufladung) trifft vor allem Bossmechaniken, denen man ausweichen muss; mit
   `vnm_dash_ladung` lässt sich die Aufladung zurückkaufen.
7. **Herausforderer + Schreckensschrei** (Mod-Baum): Furcht lässt Gegner fliehen, Spott zieht sie an. F4 legt den
   Vorrang fest; spielerisch ist die Kombination schwach, aber nicht verboten.
8. **Seelenzehrer**: Seelenschaden ignoriert Rüstung vollständig — gegen gepanzerte Gegner (Borkenwächter,
   Knochenkoloss) ein sehr großer Sprung; dafür greifen `dmgMelee`-Boni weiter, physische Boni aus Items nicht mehr.
   −40 % Heilung ist gegen Lebensraub-lose Seelenbrecher möglicherweise zu milde. Brechende Hiebe (`armorPen`) wird
   mit dem Schlussstein wertlos — bewusst als Übergangsknoten gedacht.
9. **Henkersbeil**: Rücksetzung + volle Kostenerstattung kann in Gruppen schwacher Gegner eine Kette auslösen
   (jede Hinrichtung kostet nur Zeit: 0,8 s Wirkzeit). Eventuell `refundPct` 0,5.
10. **Fäulnis der Seele + Verdammnis + Seelenernte**: Seelenfäule (1 % max. LP je Sekunde und Stapel, Bosse 1/10)
    auf vielen Zielen; mit Seelenzehrer trägt jeder Fähigkeitstreffer sie auf. Stapelgrenze 3 begrenzt das.
11. **Waffenbrüder / Kriegsherr**: Kriegsschrei gibt mit beiden Knoten Hast, 6 % Heilung, 2 Stapel Macht und
    Bollwerk für beide Spieler bei 13,7 s Abklingzeit (Hallender Schrei) — der stärkste Gruppenknopf der Klasse.
12. **Level-Gates**: Fähigkeiten Stufe 5 / 8, Ultimate Stufe 20 (wie Paladin/Druidin), Schlusssteine Stufe 30. Die
    Klassendatei nennt für Ultimates bisher Stufe 10 (K1) — bitte klassenübergreifend vereinheitlichen.

---

## 6. Bekannte Lücken

- Die fünf Bäume sind noch nicht in `src/data/content/classes/index.ts` eingetragen (K2).
- Kein Verhalten der neuen Flags ist in der Simulation umgesetzt oder getestet; der Selbsttest prüft ausschließlich
  die Datenkonsistenz, die Referenzen gegen den bestehenden Klassenkern und die Rechenregeln der AbilityMods.
  Für F1–F5 und B1–B3 sollte die Verdrahtung je einen Verhaltenstest unter `tests/unit/sim` ergänzen.
- Knoten, die nur vorhandene Parameter, Trigger und EffectOps benutzen, sollten nach K2 sofort wirken — auch das
  ist nur am Code nachvollzogen, nicht im laufenden Spiel geprüft.
- VFX-ids in Triggern (`heal_blood`, `heal_soul`, `burst_physical`, `burst_soul`, `nova_soul`, `hit_physical`) folgen
  der Grammatik aus `src/render/api.ts`; ob jede Variante einen eigenen Effekt hat, ist Sache des Renderers
  (unbekannte ids fallen auf den Archetyp zurück).
- Die Beschreibungstexte der neun Spezialisierungsfähigkeiten im ClassDef bleiben unverändert; Talente, die
  Zahlen ändern, wirken über die `{param}`-Platzhalter automatisch auf die Tooltips.
