# Paladin – Eidträger des letzten Lichts

Klasse `paladin` (Kürzel `pa`) · Rolle: Schutz, Unterstützung, Vergeltung · Ressource: **Glaube** · Waffen: Hammer,
Schwert und Schild, Morgenstern · Komplexität 2/3.

Inhalt: `src/data/content/classes/paladin/**` (Daten), Selbsttest `tests/unit/data/classes/paladin.test.ts`.
**Stand: vollständig in der Simulation verdrahtet** (`src/sim/scripts/paladin/**`, Tests
`tests/unit/sim/classes/paladin/**`). Abschnitt 5 („Engine-Anforderungen") ist die Spezifikation, Abschnitt 5.6 der
Umsetzungsstand mit Fundstellen und allen Abweichungen, Abschnitt 8 die Messwerte. Freigabe für Spieler:
`src/data/playable.ts` (Lead).

---

## 1. Klassenfantasie und Spielmuster

Der Paladin steht vorn. Er ist langsamer als die anderen Klassen, aber fast alles, was er tut, wirkt gleichzeitig auf
Gegner **und** Verbündete: Die Lichtlanze durchbohrt Feinde und heilt den Partner, durch den sie fliegt; der Heilige
Schild schützt beide Spieler und explodiert, wenn er bricht; die Weihe ist Heilkreis und Schadensfeld zugleich.

**Glaube (0–100)** regeneriert nicht von selbst. Er entsteht durch Grundangriffe (+3 je Schwung), durch erlittene oder vom
Schild abgefangene Treffer (+5, Klassenpassiv) und durch einzelne Fähigkeiten (Vergeltungsschlag, Schildansturm,
Hammer des Zorns, Richtspruch). Außerhalb des Kampfes verfällt er langsam (1,5/s).

**Klassenpassiv „Inbrunst"** – die Signaturmechanik: Solange der Glaube bei **mindestens 50 %** liegt, verursachen
Grundangriffe zusätzlich 15 % Waffenschaden als Heiligschaden und heilen einmal pro Sekunde den am schwersten
verwundeten Verbündeten um 1 % LP. Daraus entsteht die zentrale Entscheidung der Klasse: *Glaube ausgeben* (Schilde,
Lanzen, Heilung) oder *Glaube halten* (inbrünstige Grundangriffe). Talente verschieben dieses Gleichgewicht in beide
Richtungen (Lodernde Inbrunst, die beiden Eide, Glaubenssturm, Erleuchtung, Opfergabe, Sonnenkern, Gefäß des Lichts).

**Waffen – drei Spielgefühle**

| Waffe | Grundangriff | Tempo / Reichweite | Besonderheit |
|---|---|---|---|
| Hammer | Hammerschlag (`pa_basic_hammer`) | langsam (0,54 s), 2,8 m, 110° | jeder 3. Schlag: Erdstoß (Flächenschaden + Betäubung) |
| Schwert und Schild | Klinge und Schild (`pa_basic_schwert_schild`) | schnell (0,30 s), 2,2 m, 85° | jeder 3. Angriff: Schildstoß (Rückstoß + eigener Schild) |
| Morgenstern | Kettenschwung (`pa_basic_morgenstern`) | mittel (0,38 s), 3,4 m, 200° | Stachelkugel am Rand trifft härter und lässt bluten; Schwung beschleunigt Folgeschwünge |

**Koop-Muster**

- *Lichtlanze durch den Partner in den Feind* – heilt und schadet in einem Wurf.
- *Lichtlanze in einen Heilkreis des Partners* (Druidin oder zweiter Paladin; die eigene Weihe zählt nicht) → Synergie **Göttliche Nova**
  (Tag `holy_lance` trifft Zonen-Tag `heal_circle`).
- *Heiliger Schild kurz vor dem Einschlag* – der Schild des Partners bricht und sprengt die Gegner um ihn herum.
- *Zusammenstehen*: Wächtereid, Zwillingslicht, Schutzgelübde, Schildbrüder und Göttlicher Schutz belohnen Nähe.
- *Retten*: Erlösung belebt ohne Seelenfunken; Schutzengel, Letzte Ölung, Rächer und Segen der Rückkehr drehen einen
  kampfunfähigen Partner in einen Vorteil um.

---

## 2. Fähigkeiten

Kosten in Glaube (negativ = erzeugt). Skript = `AbilityDef.script`. Alle Zahlen stehen in `params`.

| id | Name | Slot | Quelle | CD | Kosten | Skript | Kurzbeschreibung |
|---|---|---|---|---|---|---|---|
| `pa_basic_hammer` | Hammerschlag | basic | Waffe Hammer | – | 0 | `pa_basic_hammer` | 3er-Kombo, Erdstoß mit Betäubung |
| `pa_basic_schwert_schild` | Klinge und Schild | basic | Waffe Schwert/Schild | – | 0 | `pa_basic_schwert_schild` | 3er-Kombo, Schildstoß gibt Schild |
| `pa_basic_morgenstern` | Kettenschwung | basic | Waffe Morgenstern | – | 0 | `pa_basic_morgenstern` | weite Schwünge, Randtreffer, Schwung-Stapel |
| `pa_dash` | Schildansturm | dash | Klasse | 4,5 s | 0 | `pa_dash` | Ansturm mit Schaden, Stoß, +6 Glaube |
| `pa_heiliger_schild` | Heiliger Schild | skill | Start | 12 s | 25 | `pa_heiliger_schild` | Schild für beide Spieler, Lichtstoß beim Brechen |
| `pa_lichtlanze` | Lichtlanze | skill | Start | 6 s | 20 | `pa_lichtlanze` | durchbohrende Lanze, heilt durchflogene Verbündete |
| `pa_vergeltungsschlag` | Vergeltungsschlag | skill | Start | 7 s | −12 | `pa_vergeltungsschlag` | Hieb, entlädt erlittenen Schaden, Konter-Krit |
| `pa_richtspruch` | Richtspruch | skill | Klassenbaum `pac_richtspruch` | 14 s | 15 | `pa_richtspruch` | Flächen-Spott + Markierung |
| `pa_weihe` | Weihe | skill | Licht `pal_weihe` | 14 s | 30 | `pa_weihe` | Heilkreis/Schadensfeld unter dir |
| `pa_lichtsegen` | Lichtsegen | skill | Licht `pal_lichtsegen` | 9 s | 25 | `pa_lichtsegen` | Fernheilung + Lichtexplosion am Ziel |
| `pa_erloesung` | Erlösung | ultimate | Licht `pal_erloesung` | Ult 100 | 0 | `pa_erloesung` | Gruppenheilung, Wiederbelebung, Flächenschaden |
| `pa_schildwurf` | Schildwurf | skill | Schutz `pas_schildwurf` | 8 s | 20 | `pa_schildwurf` | springender Schild, schwächt, gibt Schild |
| `pa_lichtwaechter` | Lichtwächter | skill | Schutz `pas_lichtwaechter` | 24 s | 35 | `pa_lichtwaechter` | verspottender Wächter mit Schildimpulsen |
| `pa_goettlicher_schutz` | Göttlicher Schutz | ultimate | Schutz `pas_goettlicher_schutz` | Ult 100 | 0 | `pa_goettlicher_schutz` | Kuppel: Unverwundbarkeit, −60 % Schaden |
| `pa_hammer_des_zorns` | Hammer des Zorns | skill | Vergeltung `pav_hammer_des_zorns` | 10 s | 25 | `pa_hammer_des_zorns` | Sprung mit Einschlag, Betäubung im Zentrum |
| `pa_aura_der_vergeltung` | Aura der Vergeltung | skill | Vergeltung `pav_aura_der_vergeltung` | 16 s | 30 | `pa_aura_der_vergeltung` | Gegenschläge bei jedem Treffer, Schlussentladung |
| `pa_heiliger_sturm` | Heiliger Sturm | ultimate | Vergeltung `pav_heiliger_sturm` | Ult 100 | 0 | `pa_heiliger_sturm` | beweglicher Wirbel, Lichtblitz zum Abschluss |

Synergie-Tags: `holy_lance` nur auf `pa_lichtlanze` (und ihrem Projektil); `shield` auf Schildansturm, Klinge und
Schild, Heiliger Schild, Schildwurf, Lichtwächter, Göttlicher Schutz; `holy` auf allen Lichtfähigkeiten;
`lightning` auf der Lichtlanze mit dem Talent „Gewitterlanze" (→ Kettenblitz, Splitterblitz, Gewittersturm).
Zonen-Tag `heal_circle` auf `pa_weihe_zone` und `pa_geweihter_boden`.

Hilfsdefinitionen (`defs.ts`): Projektile `pa_lichtlanze_proj`, `pa_lichtlanze_sonnenspeer`, `pa_lichtlanze_splitter`,
`pa_gewitterlanze_proj`, `pa_gewitterlanze_sonnenspeer`, `pa_gewitterlanze_splitter`, `pa_schildwurf_proj`, `pa_schildwurf_richter`, `pa_richthammer_proj`, `pa_lichtfunke`; Zonen `pa_weihe_zone`,
`pa_weihe_sonnenfeuer_zone`, `pa_weihe_zuflucht_zone`, `pa_geweihter_boden`, `pa_goettlicher_schutz_zone`;
Beschwörung `summon_lichtwaechter`.

---

## 3. Talentbäume

| Baum | id | Knoten | Ränge | reine Wertknoten |
|---|---|---|---|---|
| Klassenbaum „Eid des Paladins" | `paladin_class` | 29 | 53 | 5 |
| Licht | `pa_licht` | 20 | 35 | 2 |
| Schutz | `pa_schutz` | 20 | 35 | 3 |
| Vergeltung | `pa_vergeltung` | 20 | 36 | 3 |
| Modifikationen „Formen des Lichts" | `paladin_mods` | 12 | 18 | 0 |
| Passive „Tugenden" | `paladin_passives` | 12 | 39 | 4 |
| **Summe** | | **113** | **216** | **17 (15,0 %)** |

Ein Level-60-Charakter hat etwa 70 Punkte – rund ein Drittel aller Ränge.

Aufbau:

- **Klassenbaum** – drei Bahnen (links heiliger Angriff/Lichtlanze, Mitte Glaube/Richtspruch/Vergeltungsschlag, rechts
  Schilde/Zähigkeit). Zwei Entscheidungen: Form des Ausweichschritts (`pac_dash_rammbock` ⟷ `pac_dash_lichtschritt`)
  und der Eid (`pac_eid_des_richters` ⟷ `pac_eid_des_hueters`). Schlussstein `pac_gefaess_des_lichts`.
- **Spezialisierungen** – je zwei Fähigkeitsknoten (Klassenstufe 4 und 8), ein Ultimate-Knoten (Stufe 12), zwei Entscheidungen, drei Partner-Knoten
  (synergy/coop), Schlussstein und fünfstufige Meisterschaft in der letzten Reihe.
- **Modifikationen** – je Startfähigkeit ein Verstärkungsknoten (3 Ränge) und drei sich ausschließende Varianten.
- **Passive** – drei Ketten zu je vier Knoten (Glaube, Körper, Waffen); in jeder Kette eine echte Mechanik
  (`pap_opfergabe`, `pap_letzter_eid`, `pap_waffenmeister`).

Datenkonventionen der Bäume: `perRank` enthält ausschließlich `stats` und `abilityMods` (Werte × Rang); Trigger,
Flags und freigeschaltete Fähigkeiten stehen in `atRank1` und skalieren nicht. `descValues` sind Anzeigezahlen
(Prozent als ganze Zahl), ein Eintrag je Rang.

---

## 4. Drei Beispiel-Builds (je 70 Punkte)

### 4.1 „Sonnenpriester" – Licht, Heiler/Unterstützer (Schwert und Schild)

- `paladin_class` (22): `pac_eidschwur` 3, `pac_gerechter_zorn` 3, `pac_glaubenskraft` 3, `pac_dash_lichtschritt` 1,
  `pac_lanzenmeister` 3, `pac_lodernde_inbrunst` 1, `pac_heilende_hand` 2, `pac_lichtfunken` 2, `pac_gegenschlag` 1,
  `pac_eid_des_hueters` 1, `pac_blendendes_licht` 1, `pac_seelenlicht` 1
- `pa_licht` (30): `pal_lichtbringer` 3, `pal_weihe` 1, `pal_strahlende_schlaege` 3, `pal_weite_weihe` 3,
  `pal_lichtsegen` 1, `pal_sengendes_licht` 2, `pal_weihe_zuflucht` 1, `pal_segensfluss` 2, `pal_heilende_lanze` 2,
  `pal_goettliche_resonanz` 1, `pal_pfad_der_gnade` 1, `pal_zwillingslicht` 1, `pal_nachgluehen` 2, `pal_erloesung` 1,
  `pal_letzte_oelung` 1, `pal_gnadenflut` 2, `pal_meister_des_lichts` 3
- `paladin_mods` (6): `pam_lanze_fokus` 3, `pam_lanze_strahl` 1, `pam_schild_segen` 1, `pam_schild_aegis` 1
- `paladin_passives` (12): `pap_tiefer_glaube` 3, `pap_stilles_gebet` 3, `pap_zaehigkeit` 5, `pap_opfergabe` 1

Spielweise: Der schnelle Grundangriff hält die Inbrunst-Heilung und die Schlagheilungen (Heilende Hand, Strahlende
Schläge) am Laufen. Weihe mit Zuflucht ist der Ankerpunkt, in dem das Duo kämpft; der Läuternde Strahl wird durch den
Partner hindurch kanalisiert und heilt ihn sechsmal. Überheilung wird durch den Pfad der Gnade zu Schilden. Glaube ist
knapp – Stilles Gebet und Opfergabe erlauben Notfallheilungen auf Kosten eigener LP.

### 4.2 „Bollwerk des Morgens" – Schutz, Tank (Schwert und Schild)

- `paladin_class` (25): `pac_eidschwur` 3, `pac_glaubenskraft` 3, `pac_schildhand` 3, `pac_gerechter_zorn` 1,
  `pac_dash_rammbock` 1, `pac_richtspruch` 1, `pac_unbeugsam` 2, `pac_schildmeister` 3, `pac_kettenurteil` 1,
  `pac_waechtereid` 1, `pac_schildbrecher` 2, `pac_fels` 3, `pac_schutzengel` 1
- `pa_schutz` (30): `pas_bollwerk` 3, `pas_schildwurf` 1, `pas_eiserner_wille` 3, `pas_wurfkunst` 3,
  `pas_lichtwaechter` 1, `pas_schildreflex` 2, `pas_wurf_hueter` 1, `pas_wachsamer_waechter` 2,
  `pas_ruestung_des_glaubens` 3, `pas_schildbrueder` 1, `pas_waechter_racheengel` 1, `pas_herausforderung` 1,
  `pas_schutzgeluebde` 1, `pas_goettlicher_schutz` 1, `pas_gesegnete_einheit` 1, `pas_heilige_zuflucht` 2,
  `pas_unzerbrechlich` 1, `pas_meister_des_schutzes` 2
- `paladin_mods` (5): `pam_schild_segen` 3, `pam_schild_aegis` 1, `pam_schlag_zorn` 1
- `paladin_passives` (10): `pap_zaehigkeit` 5, `pap_gesegnete_panzerung` 5

Spielweise: Richtspruch und Herausforderung ziehen die Gegner auf den Paladin, der Rammbock betäubt beim Einstieg.
Fast jede Aktion erzeugt Schilde (Schildstoß, Schildwurf, Lichtwächter, Heiliger Schild); mit Unzerbrechlich verfallen
sie nicht mehr, dafür sinkt der eigene Schaden um 20 %. Geteilte Ägis, Schutzgelübde und der Racheengel leiten
Partnerschaden auf den Paladin um – der Partner darf glaskanonig spielen. Abgefangene Treffer speisen über Eisernen
Willen den Glauben und über Schildreflex Gegenschaden.

### 4.3 „Hammer der Vergeltung" – Vergeltung, Konter-Nahkämpfer (Hammer, solo-tauglich)

- `paladin_class` (17): `pac_eidschwur` 3, `pac_gerechter_zorn` 3, `pac_glaubenskraft` 3, `pac_dash_rammbock` 1,
  `pac_richtspruch` 1, `pac_lodernde_inbrunst` 1, `pac_kettenurteil` 1, `pac_gegenschlag` 3, `pac_eid_des_richters` 1
- `pa_vergeltung` (32): `pav_zornesglut` 3, `pav_hammer_des_zorns` 1, `pav_auge_um_auge` 3, `pav_hammerwucht` 3,
  `pav_aura_der_vergeltung` 1, `pav_gerechte_strafe` 2, `pav_hammer_zwilling` 1, `pav_lodernde_aura` 2,
  `pav_hexenjaeger` 3, `pav_gemeinsamer_zorn` 1, `pav_haltung_maertyrer` 1, `pav_raecher` 1, `pav_zuendfunke` 1,
  `pav_heiliger_sturm` 1, `pav_zorn_der_gerechten` 2, `pav_sturmbrecher` 2, `pav_fleischgewordener_zorn` 1,
  `pav_meister_der_vergeltung` 3
- `paladin_mods` (7): `pam_schlag_zorn` 3, `pam_schlag_parade` 1, `pam_schild_segen` 3
- `paladin_passives` (14): `pap_waffenweihe` 5, `pap_wucht` 3, `pap_waffenmeister` 2, `pap_zaehigkeit` 4

Spielweise: Der Paladin *will* getroffen werden. Richtspruch zieht Gegner heran, die Aura der Vergeltung beantwortet
jeden Treffer, Auge um Auge und die Märtyrerhaltung machen ihn mit sinkenden LP stärker, und die Parade verwandelt den
Vergeltungsschlag in einen Timing-Konter mit Betäubung. Fleischgewordener Zorn verbietet Schilde – der Heilige Schild
wird dadurch zu einem 8-Sekunden-Schadensbuff (und schützt weiterhin den Partner). Zwillingshammer liefert Mobilität
und Glaube. Ohne Schilde und mit Märtyrerhaltung ist der Build riskant; Zorn der Gerechten ist die Notbremse.

**Warum sie sich unterscheiden:** Build 1 gibt Glaube laufend für Heilung aus und spielt um einen Kreis herum;
Build 2 hält Gegner fest, stapelt dauerhafte Schilde und verursacht wenig Schaden; Build 3 verzichtet vollständig auf
Schilde, sucht Treffer und wandelt sie in Burst um. Alle drei benutzen dieselben drei Startfähigkeiten, aber in
verschiedenen Varianten (Strahl/Ägis – Ägis/Standard – Parade/Schadensbuff).

---

## 5. Engine-Anforderungen

Zähler: **G** 22 allgemeine Annahmen · **(a)** 17 Fähigkeitsskripte (ursprünglich 14 eigene + 3 aus der Palette, jetzt alle eigen) ·
**(b)** 21 AbilityMod-Flags · **(c)** 9 ModBundle-Flags, 0 EffectOp-Skripte · **(d)** 1 Beschwörung mit 3
Verhaltensformen · **(e)** 12 offene Balance-Fragen.

Die Abschnitte 5.0–5.5 sind die ursprüngliche Spezifikation. Wo Zahlen oder Regeln inzwischen anders sind, gelten die
Daten und **Abschnitt 5.6**.

### 5.0 Allgemeine Annahmen (G)

Diese Semantik setzen die Paladin-Daten voraus. Wo die Engine anders entscheidet, müssen die Daten angepasst werden.

1. **G1 – Ressourcen-Bedingungen sind Anteile.** `TriggerCond.resourceAbove` / `resourceBelow` sind Anteile der
   maximalen Ressource (0,5 = 50 %), analog zu `hpBelow`. `resourceAbove: x` gilt bei `Ressource / Max ≥ x`.
2. **G2 – Rangskalierung.** `perRank` (nur `stats`, `abilityMods`) wird mit dem Rang multipliziert. `atRank1` gilt
   einmal ab Rang 1. Die Paladin-Daten legen nie Trigger/Flags in `perRank`.
3. **G3 – Kostenmodifikatoren.** `inc`/`more` auf `cost` wirken nur auf positive Kosten. Negative Kosten
   (Vergeltungsschlag −12) sind Erzeugung, werden beim Wirkzeitpunkt (nach `windup`) gutgeschrieben und von
   `slot:skill`-Kostenänderungen nicht berührt.
4. **G4 – `charges`.** Fähigkeiten ohne `charges` haben 1 Aufladung; `AbilityMod {param:'charges', op:'add'}` erhöht
   sie. Jede Aufladung lädt einzeln mit `cooldown` nach.
5. **G5 – `range`-Mods.** Skripte mit Projektil berechnen dessen Flugzeit als `range / speed` (nicht aus
   `ProjectileDef.lifetime`), damit `range`-Mods wirken.
6. **G6 – EffectOp `resource`.** `amount` = Punkte, `pct` = Anteil des Maximums; Ziel standardmäßig `self`.
7. **G7 – EffectOp `cooldown`.** Verkürzt die *verbleibende* Abklingzeit um `pct` (1 = zurücksetzen) bzw. `seconds`.
   Ohne `ability`: alle Fähigkeiten in Skill-Slots (nicht Dash, nicht Ultimate).
8. **G8 – EffectOp `ultCharge`.** `amount` in Punkten der Aufladung (Ultimate kostet 100).
9. **G9 – `heal` / `shield` mit `pctMaxHp`.** Bezug sind die maximalen LP des **Empfängers**. `healPower`
   (Wirker), `healTaken` (Empfänger) und `shieldPower` (Wirker) werden angewendet.
10. **G10 – `onDamaged` vs. `onBlock`.** `onDamaged`: direkter Treffer, der LP gekostet hat (keine DoT-Ticks).
    `onBlock`: direkter Treffer, den ein Schild vollständig abgefangen hat. Die beiden Ereignisse schließen sich
    aus. (Das Klassenpassiv hat deshalb zwei Trigger mit je 5 Glaube.)
11. **G11 – `onShieldBreak`.** Feuert beim Besitzer, wenn ein Schild **auf ihm** durch Schaden aufgebraucht wird
    (nicht beim Auslaufen).
12. **G12 – `onHeal`.** Feuert je Heilungsinstanz, die der Besitzer durch Fähigkeiten, Trigger oder Zonen-Ticks an
    einem Verbündeten (auch sich selbst) verursacht; Ereignisziel = Geheilter. Nicht bei Lebensraub, `hpRegen`,
    Status `regen`, Tränken.
13. **G13 – `onCast`.** Feuert für Fähigkeiten in Skill-Slots beim Drücken, Bedingungen (`resourceAbove`) werden
    **vor** dem Bezahlen der Kosten geprüft. `cond.abilityTag` prüft die Tags der gewirkten Fähigkeit.
14. **G14 – `onCrit` / `onSkillHit`-Bedingungen.** `cond.dtype` = Schadensart des Treffers, `cond.abilityTag` =
    Tags der auslösenden Fähigkeit (bzw. die `tags` des geänderten Treffers, siehe Richthammer).
15. **G15 – Trigger-Schaden rekursiert nicht.** `damage`-Effekte aus Triggern und Zonen-Ticks lösen keine
    `onHit`/`onBasicHit`/`onSkillHit`/`onCrit`-Trigger aus, zählen aber für `onKill`.
16. **G16 – `onBasicHit` je getroffenem Gegner**, Glaube aus `ResourceDef.onBasicHit` jedoch höchstens einmal je
    Schwung. `everyNth` zählt qualifizierende Ereignisse je Trigger-id und bleibt über Räume erhalten.
17. **G17 – `onInterval`.** Die Paladin-Trigger nutzen `interval: 1` mit einem 1,5-s-`buff`: Der Buff gilt, solange
    die Bedingung erfüllt ist, und fällt spätestens 1,5 s danach ab. `onInterval` muss auch laufen, während der
    Partner kampfunfähig ist (`partnerDowned`).
18. **G18 – `buff` mit `maxStacks`.** Erneutes Anwenden fügt einen Stapel hinzu (bis Maximum) und erneuert die
    Dauer; `stats` gelten je Stapel. Ohne `maxStacks`: nur Dauer erneuern.
19. **G19 – `zone`-Effekt und Fähigkeitszonen.** `at:'self'` = Position des Besitzers beim Auslösen; `onDash` feuert
    beim **Start** des Dashs. `at:'target'` bei `onSynergy` = Ort der Synergie. Skript `zone` und eigene Skripte
    spawnen `<abilityId>_zone` und überschreiben aus den (modifizierten) `params`: `radius`, `duration`,
    `tickInterval`, `coeff` → `coeff` der `damage`-Ticks, `healPct` → `pctMaxHp` der `heal`-Ticks.
20. **G20 – Status.** Verwendete Status: `stun`, `slow`, `bleed`, `blind`, `weaken`, `mark`, `vulnerable`,
    `fortify`, `regen`, `haste`, `blessed`, `unstoppable`, `invulnerable`. Die Paladin-Texte nennen sie „betäubt,
    verlangsamt, bluten, geblendet, geschwächt, markiert, verwundbar, gefestigt, Regeneration, Hast, gesegnet,
    unaufhaltsam, unverwundbar" – an die Namen der `StatusDef`s angleichen. Dauerangaben in den Daten
    überschreiben die Standarddauer.
21. **G21 – Synergie.** Die `SynergyDef` „Göttliche Nova" (`zone_ability`, `zoneTag: 'heal_circle'`,
    `abilityTag: 'holy_lance'`) gehört zum Koop-Inhalt und ist hier **nicht** definiert. Erwartet wird: Das
    Lanzenprojektil (Tag `holy_lance`) bzw. der Strahl löst sie aus, wenn es eine Zone mit Tag `heal_circle`
    durchquert.
22. **G22 – Stat-Konventionen.** `weaponDamage` mit `more` −0,2 = 20 % weniger Angriffsschaden (Schlussstein
    Unzerbrechlich). `thorns` `add` 0,15 = 15 % Waffenschaden an Nahkampfangreifer. `resourceOnHit` = zusätzlicher
    Glaube je Treffer (Grundangriff je Schwung, Fähigkeit je Wirkung einmal). `SummonDef.onDeath`: `aoeSelf` =
    um die Beschwörung, `allies` = beide Spieler; Schaden zählt für den Besitzer.

### 5.1 (a) Fähigkeitsskripte

„Angriffsschaden" = Schaden eines Treffers mit `coeff` 1 nach der Formel aus GAME_DESIGN §1. Alle Flächen prüfen
gegen den Gegnerradius. Kombos: `attackSpeed` verkürzt `windup` und `recover` der Grundangriffe.

**Eigene Skripte (14)**

1. `pa_basic_hammer` – 3-Schritt-Kombo.
   - Schritt 1 und 2: nach `windup` Bogen `arcDeg` um die Zielrichtung, Reichweite `reach`, `coeff` physisch je
     Gegner; danach `recover`. Animation `attack1` / `attack2`.
   - Schritt 3 (Erdstoß): `windup` = `finisherWindup`; Kreis mit `finisherRadius`, Mittelpunkt 1,6 m vor dem
     Paladin; `finisherCoeff` physisch, Status `stun` für `stunDuration`. Animation `attack_heavy`, VFX
     `ground_crack_holy` am Einschlag, Audio `sfx_hammer_slam`.
   - Kombo fällt auf Schritt 1 zurück, wenn `comboReset` Sekunden nach Ende von `recover` kein Grundangriff
     beginnt. Fähigkeiten und Dash setzen die Kombo nicht zurück.
2. `pa_basic_schwert_schild` – 3-Schritt-Kombo.
   - Schritt 1 und 2: Bogen `arcDeg`, `reach`, `coeff` physisch (`attack1` / `attack2`).
   - Schritt 3 (Schildstoß): Bogen `bashArcDeg`, `reach`, `bashCoeff` physisch, Rückstoß `bashKnockback` m (Bosse
     immun). Trifft er mindestens einen Gegner: Schild `bashShieldPct` × eigene max. LP für `bashShieldDuration`
     (eigene Schildquelle `pa_bash_shield`; addiert sich bis `bashShieldCap` × max. LP, Dauer wird erneuert).
     Animation `block`, VFX `burst_holy_small`, Audio `sfx_shield_bash`.
   - Rücksetzung wie beim Hammer (`comboReset`).
3. `pa_basic_morgenstern` – Einzelschwünge, abwechselnd links/rechts (`attack2` / `attack3`).
   - Bogen `arcDeg`, Reichweite `reach`. Gegner, deren Mittelpunkt mindestens `reach − tipBand` entfernt ist,
     werden von der Kugel getroffen: `tipCoeff` und mit Chance `bleedChance` (× `statusChance`) 1 Stapel `bleed`.
     Nähere Gegner: `coeff`.
   - Schwung: Jeder Schwung, der höchstens `momentumReset` Sekunden nach dem vorigen beginnt, gibt 1 Stapel (max.
     `momentumMax`); je Stapel +`momentumPerSwing` Angriffstempo für diesen Grundangriff. Beginnt länger kein
     Schwung, verfallen alle Stapel. Anzeige als Buff `pa_schwung`.
4. `pa_heiliger_schild`
   - Nach `windup`: Schild auf dem Paladin = `shieldPct` × eigene max. LP; Partner (lebend, höchstens `partnerRange`
     entfernt) erhält `partnerPct` davon. Dauer `duration`. Erneutes Wirken ersetzt beide Schilde.
   - Wird einer dieser Schilde durch Schaden aufgebraucht: Lichtstoß am Träger, `burstCoeff` Heiligschaden
     (Besitzer Paladin, Tags `holy`, `aoe`, `shield`) im Radius `burstRadius`, VFX `burst_holy`, Audio
     `audio.impact`. Läuft der Schild aus: kein Lichtstoß.
   - Solo: nur der eigene Schild.
5. `pa_lichtlanze`
   - Nach `windup` fliegt `pa_lichtlanze_proj` in Zielrichtung (Flugzeit nach G5), durchbohrt alle Gegner, endet an
     Wänden.
   - Schaden des i-ten getroffenen Gegners (i ab 0): i = 0 → `coeff × (1 + firstHitBonus)`; i ≥ 1 →
     `coeff × max(minDamagePct, 1 − falloff × i)`.
   - Verbündete (Partner, eigene Beschwörungen; nicht der Paladin), die das Projektil berührt, werden einmal um
     `allyHealPct` ihrer max. LP geheilt (Heilung des Paladins → `onHeal`).
6. `pa_vergeltungsschlag`
   - Die Engine führt je Paladin ein Schadensprotokoll: Summe des in den letzten `storeWindow` Sekunden erlittenen
     Schadens (nach Rüstung/Resistenz; LP-Schaden **und** von Schilden abgefangener Schaden) und den Zeitpunkt des
     letzten Treffers.
   - Nach `windup`: Bogen `arcDeg`, Reichweite `reach`, `coeff` Heiligschaden je Gegner.
   - Bonus `B = min(storePct × Protokollsumme, storeCapCoeff × Angriffsschaden)`: voll auf das Hauptziel (dem
     Zielpunkt am nächsten), 50 % auf alle weiteren Ziele. Danach wird das Protokoll geleert.
   - Konter: Liegt der letzte erlittene Treffer beim Drücken höchstens `counterWindow` zurück, sind alle Treffer
     kritisch und die Abklingzeit startet um `counterCdRefund` verkürzt.
   - Die Glaubenserzeugung (Kosten −12) erfolgt beim Schlag, auch ohne Treffer.
7. `pa_richtspruch`
   - Nach `windup` sofort: Zielgegner und alle Gegner im `radius` um ihn erleiden `coeff` Heiligschaden, erhalten
     `mark` für `markDuration` und sind `tauntDuration` lang gezwungen, den Paladin anzugreifen (Bosse: Markierung
     und Schaden, kein Spott). VFX `pillar_holy_small` je Ziel.
   - Glaube: `faithPerTarget` je getroffenem Gegner, höchstens `faithCap`.
8. `pa_lichtsegen`
   - Zielwahl: Paladin oder lebender Partner in `range` – der mit dem niedrigeren LP-Anteil (Gleichstand: Partner;
     bei manuellem Zielen der Verbündete, der der Zielrichtung am nächsten ist). Kampfunfähige sind kein Ziel.
   - Nach `windup` ohne Flugzeit: Heilung `healPct` × max. LP des Ziels, `blessed` für `blessedDuration`, danach
     Lichtexplosion am Ziel: `burstCoeff` Heiligschaden im Radius `burstRadius`.
9. `pa_erloesung`
   - Vom Drücken bis zum Effekt (`windup` 0,6 s, verwurzelt) ist der Paladin unverwundbar.
   - Effekt im `radius` um den Paladin – Verbündete (Spieler, eigene Beschwörungen): alle negativen Status entfernen,
     Heilung `healPct` × max. LP, `blessed` für `blessedDuration`, `invulnerable` für `invulnDuration`.
   - Kampfunfähiger Partner im Radius: sofortige Wiederbelebung mit `reviveHpPct` × max. LP, **ohne** Seelenfunken;
     `onRevive` feuert für beide Spieler.
   - Gegner im Radius: `coeff` Heiligschaden, `blind` für `blindDuration`.
10. `pa_schildwurf`
    - Nach `windup` fliegt `pa_schildwurf_proj` zum Zielgegner. Jeder Treffer: `coeff` Heiligschaden, `weaken` für
      `weakenDuration`, und der Paladin erhält `shieldPctPerHit` × eigene max. LP als Schild für `shieldDuration`
      (eine Schildquelle `pa_schildwurf`, addierend, Dauer wird erneuert, höchstens 20 % der max. LP).
    - Danach springt der Schild zum nächsten Gegner innerhalb `bounceRange`, der nicht der zuletzt getroffene ist
      und in diesem Wurf am seltensten getroffen wurde. Gibt es keinen anderen Gegner, prallt er vom Boden ab und
      trifft denselben Gegner erneut – das kostet 2 Sprünge. Maximal `bounces` Sprünge, danach Rückflug zum Paladin
      ohne Schaden.
11. `pa_lichtwaechter`
    - Nach `windup`: `summon_lichtwaechter` erscheint am Zielpunkt (auf `range` und begehbaren Boden begrenzt) und
      verursacht `spawnCoeff` Heiligschaden im Radius `spawnRadius`. Lebensdauer = `duration` (statt
      `SummonDef.duration`). Erneutes Wirken ersetzt den alten Wächter (ohne `onDeath`).
    - Verhalten des Wächters und Bedeutung der übrigen Parameter: Abschnitt 5.4.
12. `pa_goettlicher_schutz`
    - Während `windup` ist der Paladin unaufhaltsam. Danach entsteht `pa_goettlicher_schutz_zone` an seiner Position
      mit `radius` und `duration`; der Zonen-Buff nutzt `damageReduction` (statt des Standardwerts −0,6).
    - Beim Erscheinen: Gegner in der Kuppel erleiden `coeff` Heiligschaden und werden radial um `knockback` m,
      mindestens bis zum Kuppelrand, hinausgestoßen (Bosse: nur Schaden). Verbündete in der Kuppel:
      `invulnerable` für `invulnDuration`.
    - Während der Dauer: Feindliche Geschosse, die von außen in die Kuppel eintreten, werden zerstört (VFX
      `vfx.impact`, Audio `audio.impact` am Eintrittspunkt). Gegner können hineinlaufen. Verbündete in der Kuppel
      behalten Buff und `unstoppable` (Zonen-Tick 0,25 s, Nachlauf 0,5 s). Eine Kuppel je Paladin.
13. `pa_aura_der_vergeltung`
    - Nach `windup`: Buff `pa_aura_der_vergeltung` für `duration` (`damageTaken` more −`damageReduction`), VFX
      `vfx.cast` am Paladin angeheftet.
    - Solange aktiv: Jeder direkte Treffer gegen den Paladin (LP- oder Schildschaden, keine DoT-Ticks) löst, wenn
      `counterIcd` abgelaufen ist, einen Gegenschlag aus: `counterCoeff` Heiligschaden am Angreifer (falls höchstens
      12 m entfernt) und an allen Gegnern im Radius `counterRadius` um den Paladin, jeder Gegner höchstens einmal.
      Tags `holy`, `aoe`, `counter`; kann kritisch treffen. Zähler +1.
    - Beim Auslaufen (nicht, wenn der Paladin kampfunfähig wird): Entladung
      `finalCoeff + finalPerCounter × min(Zähler, finalMaxCounters)` Heiligschaden im Radius `finalRadius`, VFX
      `vfx.impact`. Erneutes Wirken während der Laufzeit entlädt zuerst die alte Aura.
14. `pa_heiliger_sturm`
    - Nach `windup`: Kanal über `duration`, Bewegung mit `moveFactor`, Animation `spin` als Schleife. Andere
      Fähigkeiten sind gesperrt, der Dash ist erlaubt und bricht den Sturm nicht ab. Währenddessen `unstoppable`
      und `damageTaken` more −`damageReduction`.
    - Alle `tickInterval` Sekunden (insgesamt `floor(duration / tickInterval)` Ticks): `coeff` Heiligschaden an
      allen Gegnern im `radius`; Gegner (keine Bosse) werden mit `pullForce` m/s zum Paladin gezogen.
    - Am Ende: Lichtblitz an der Position des Paladins, `finalCoeff` Heiligschaden im Radius `finalRadius`, VFX
      `vfx.impact`. Wird der Paladin kampfunfähig, endet der Sturm ohne Lichtblitz.

**Palettenskripte mit dem erwarteten Parametervertrag (3)**

15. `dash` (für `pa_dash`) – Parameter `distance`, `duration`, `iframes`, `coeff`, `width`, `knockback`,
    `stunDuration`, `faithOnHit`.
    - Bewegung `distance` m in Ziel-/Laufrichtung über `duration`, endet an Wänden, durchquert Gegner. Unverwundbar
      für `iframes` ab Start.
    - Gegner, die die überstrichene Bahn (Breite `width`) schneidet, erleiden einmal `coeff` physisch und werden um
      `knockback` m seitlich weggestoßen; bei `stunDuration > 0` zusätzlich `stun`.
    - Trifft der Ansturm mindestens einen Gegner: einmalig `faithOnHit` Glaube.
16. `leap_slam` (für `pa_hammer_des_zorns`) – Parameter `coeff`, `radius`, `leapTime`, `centerRadius`,
    `centerBonus`, `stunDuration`, `slowDuration`, `faithPerHit`, `faithCap`.
    - Nach `windup` Sprung zum Zielpunkt (auf `range` und begehbaren Boden begrenzt; über Gegner und Gefahren
      hinweg, nicht durch Wände) in `leapTime`; währenddessen `unstoppable`, aber treffbar.
    - Landung: Kreis `radius`. Gegner innerhalb `centerRadius`: `coeff × (1 + centerBonus)` und `stun` für
      `stunDuration`; übrige: `coeff` und `slow` für `slowDuration`.
    - Glaube: `faithPerHit` je getroffenem Gegner, höchstens `faithCap`.
17. `zone` (für `pa_weihe`) – Parameter `radius`, `duration`, `tickInterval`, `healPct`, `coeff`, `blindChance`,
    `allyDr`.
    - Nach `windup` entsteht `pa_weihe_zone` an der Position des Paladins mit den Überschreibungen aus G19.
      Höchstens eine Weihe je Paladin (erneutes Wirken ersetzt sie).

### 5.2 (b) AbilityMod-Flags

Format: Fähigkeit · Flag – gesetzt von – Verhalten. Zahlen kommen aus den genannten `params` (per AbilityMod von 0
bzw. 1 auf den Variantenwert gesetzt). Varianten derselben Fähigkeit schließen sich über `exclusiveGroup` aus.

1. `pa_dash` · `rammbock` – `pac_dash_rammbock`. Der Ansturm endet 0,3 m vor dem ersten Elitegegner oder Boss auf
   der Bahn. Normale Gegner werden nach vorn statt zur Seite gestoßen. Alle Getroffenen: `stun` für `stunDuration`.
   VFX beim Stopp an Elite/Boss `ground_crack_physical`, Audio `sfx_shield_bash_heavy`.
2. `pa_dash` · `lichtschritt` – `pac_dash_lichtschritt`. Teleport statt Lauf: 0,05 s nach dem Drücken steht der
   Paladin am Punkt `distance` m voraus (auf begehbaren Boden begrenzt; überquert Gegner, Abgründe und Gefahren,
   keine Wände). Kein Schaden, kein Rückstoß, kein Glaube. `iframes` unverändert. VFX `teleport_holy` an Start und
   Ziel statt `vfx.trail`, Audio `sfx_paladin_blink`. (Der Geweihte Boden am Start kommt vom Trigger des Knotens.)
3. `pa_heiliger_schild` · `spiegel` – `pam_schild_spiegel`. Solange ein Schild dieser Fähigkeit hält: Feindliche
   Geschosse, die den Träger treffen, werden negiert und zum Schützen zurückgeworfen (`reflectCoeff` Heiligschaden,
   Besitzer Paladin). Nahkampfangreifer, die den Träger treffen, erleiden `thornsCoeff` Heiligschaden (höchstens
   alle 0,3 s je Angreifer). Schild-VFX `shield_holy_mirror`, Reflexion `hit_holy`, Audio
   `sfx_holy_shield_reflect`.
4. `pa_heiliger_schild` · `aegis` – `pam_schild_aegis`. Solange beide Schilde halten, werden `redirectPct` jedes
   Schadens am Partner (nach dessen Minderung) vom Partner genommen und dem **Schild** des Paladins zugefügt (nie
   seinen LP; bricht der Schild dadurch, normaler Lichtstoß). Sichtbare Verbindung `chain_holy` zwischen den
   Spielern. Solo ohne Wirkung (außer `partnerRange`).
5. `pa_heiliger_schild` · `zornesschild` – `pam_schild_zorn`. Solange der eigene Schild hält, löst erneutes Drücken
   (frühestens 0,3 s nach dem Wirken, keine Kosten, keine neue Abklingzeit) die Sprengung aller Schilde dieses
   Wurfs aus: Lichtstoß wie beim Brechen plus `detonateShieldDmg` × verbliebener Schildwert als fester
   Heiligschaden an jedem Gegner im Radius (höchstens 300 % Angriffsschaden). VFX `explosion_holy`, Audio
   `sfx_holy_shield_detonate`. Der Slot zeigt währenddessen den Zustand „Sprengen".
6. `pa_lichtlanze` · `segnend` – `pal_heilende_lanze`. Von der Lanze (oder dem Strahl) geheilte Verbündete erhalten
   `blessed` für `blessDuration`.
7. `pa_lichtlanze` · `sonnenspeer` – `pam_lanze_sonnenspeer`. Das Projektil durchbohrt nicht. Beim ersten Gegner,
   an einer Wand oder am Ende der Flugbahn: Explosion im Radius `explodeRadius`; jeder Gegner erleidet `coeff`
   (der direkt getroffene zusätzlich `firstHitBonus`, kein `falloff`) und `blind` für `blindDuration`. Verbündete
   werden auf der Flugbahn **und** im Explosionsradius geheilt (je einmal). Projektil-Visual `spear_holy_big`,
   Einschlag `explosion_holy`, Audio `sfx_light_lance_explode`.
8. `pa_lichtlanze` · `prisma` – `pam_lanze_prisma`. Beim ersten getroffenen Gegner entstehen `splitCount` ×
   `pa_lichtlanze_splitter` am Trefferpunkt, gleichmäßig über 40° um die Flugrichtung gefächert, je `splitCoeff`
   Heiligschaden; sie treffen den Ursprungsgegner nicht, heilen nicht und tragen kein `holy_lance`. Die Hauptlanze
   fliegt weiter. VFX `burst_holy_small` am Spaltpunkt.
9. `pa_lichtlanze` · `strahl` – `pam_lanze_strahl`. Kein Projektil. Nach `windup` Kanal über `beamDuration`
   (Bewegung mit Faktor 0,3, Zielrichtung dreht mit höchstens 90°/s, Dash bricht ab): Strahl der Länge `range`,
   Breite 1 m. `beamTicks` Impulse in gleichen Abständen (erster sofort): jeder Gegner im Strahl `beamTickCoeff`
   Heiligschaden (ohne `firstHitBonus`/`falloff`), jeder Verbündete im Strahl Heilung `allyHealPct`. Jeder Impuls
   zählt für die Synergie als `holy_lance`. Animation `channel`, VFX `beam_holy`, Treffer `hit_holy_small`, Audio
   `sfx_light_beam_loop`.
10. `pa_vergeltungsschlag` · `parade` – `pam_schlag_parade`. Statt `windup`: Paradehaltung für `parryWindow`
    (Animation `block`, verwurzelt). Treffer aus den vorderen 180° werden negiert, zählen als `onBlock` und gehen
    mit ihrem vollen Wert ins Schadensprotokoll. Der Schlag folgt 0,1 s nach dem ersten abgewehrten Treffer, sonst
    am Ende des Fensters. Mit Abwehr: Schaden × (1 + `parryBonus`), kritisch, `stun` für `stunDuration`. Ohne
    Abwehr: Schaden × `whiffFactor`. Audio der Abwehr `sfx_parry`.
11. `pa_vergeltungsschlag` · `richthammer` – `pam_schlag_richthammer`. Statt des Bogens fliegt
    `pa_richthammer_proj` (Flugzeit nach G5) und kehrt zurück. Hinweg: `coeff` je Gegner; Rückweg: 50 % `coeff`
    (jeder Gegner je Weg einmal). Der Bonus `B` trifft nur den ersten Gegner. Die Treffer tragen `ranged` und
    `projectile` statt `melee`. Animation `shoot`, Audio `sfx_retribution_throw`.
12. `pa_vergeltungsschlag` · `erschuetterung` – `pam_schlag_erschuetterung`. Statt des Bogens Kreis mit
    `quakeRadius` um den Paladin; alle Gegner erleiden `coeff` + 50 % von `B` und `slow` für `slowDuration`. Am
    Paladin entsteht `pa_geweihter_boden` (Standarddauer 4 s). VFX `ground_crack_holy`.
13. `pa_richtspruch` · `kettenurteil` – `pac_kettenurteil`. Stirbt ein Gegner mit der Richtspruch-Markierung dieses
    Paladins, springt sie mit der Restdauer (mindestens 2 s) auf den nächsten unmarkierten Gegner innerhalb 8 m
    (kein Schaden, kein Spott). VFX `chain_holy`.
14. `pa_weihe` · `sonnenfeuer` – `pal_weihe_sonnenfeuer`. Jeder Schadenstick wendet zusätzlich mit Chance
    `blindChance` `blind` (1,5 s) an. Zonen-Visual `circle_holy_fire`, Tick-VFX `hit_holy`.
15. `pa_weihe` · `zuflucht` – `pal_weihe_zuflucht`. Verbündete in der Weihe erhalten je Tick den Buff
    `pa_weihe_zuflucht` (`damageTaken` more −`allyDr`, Dauer `tickInterval` + 0,5 s); bei jedem zweiten Tick wird
    je Verbündetem 1 negativer Status entfernt. Zonen-Visual `circle_holy_sanctuary`.
16. `pa_schildwurf` · `richter` – `pas_wurf_richter`. Keine Sprünge (der Knoten setzt `bounces` auf 0). Der Schild
    durchbohrt alle Gegner in gerader Linie bis `range` und fliegt dann gerade zur aktuellen Position des Paladins
    zurück; jeder Gegner wird je Weg einmal getroffen (Schaden, `weaken`, Schild für den Paladin). Der erste auf dem
    Hinweg getroffene Gegner: `stun` für `stunDuration`. Projektil-Visual `blade_holy_big`.
17. `pa_schildwurf` · `hueter` – `pas_wurf_hueter`. Nach dem ersten und nach dem letzten Gegnertreffer fliegt der
    Schild zusätzlich zum Partner und zum eigenen Lichtwächter (falls innerhalb `bounceRange`; je Wurf höchstens
    einmal je Verbündetem; kein Sprung) und gewährt `allyShieldPct` × max. LP des Paladins als Schild für
    `shieldDuration`. Solo ohne Lichtwächter erhält der Paladin diesen Schild einmal. VFX `shield_holy_small`.
18. `pa_lichtwaechter` · `banner` – `pas_waechter_banner`. Siehe 5.4 (Banner).
19. `pa_lichtwaechter` · `racheengel` – `pas_waechter_racheengel`. Siehe 5.4 (Racheengel).
20. `pa_hammer_des_zorns` · `himmelssturz` – `pav_hammer_himmelssturz`. Während des (verlängerten) `leapTime` ist
    der Paladin nicht anvisierbar und unverwundbar; am Zielpunkt liegt für Verbündete sichtbar ein Zielkreis. Der
    Landepunkt lässt sich mit dem Bewegungsstick um bis zu 3 m nachführen. VFX Start `pillar_holy_small`, Landung
    `explosion_holy_big` zusätzlich zu `vfx.impact`.
21. `pa_hammer_des_zorns` · `zwilling` – `pav_hammer_zwilling`. Nach einem Sprung kostet der nächste Sprung
    innerhalb von 4 s keinen Glauben. (Die zweite Aufladung kommt vom `charges`-Mod des Knotens, G4.)

### 5.3 (c) ModBundle-Flags und EffectOp-Skripte

EffectOp `script`: **keine** – alle Trigger nutzen ausschließlich Standard-EffectOps.

ModBundle-Flags (9):

1. `pa_fervor_always` (`pac_gefaess_des_lichts`) – Jede `resourceAbove`-Bedingung in Triggern dieses Spielers gilt
   als erfüllt (unabhängig vom Schwellwert). `resourceBelow` bleibt unverändert. HUD: Glaubensleiste dauerhaft
   leuchtend.
2. `pa_overdraw` (`pap_opfergabe`) – Fähigkeiten sind auch mit zu wenig Glaube wirkbar. Bezahlt wird der vorhandene
   Glaube; jeder fehlende Punkt kostet 0,4 % der max. LP als LP-Verlust (ignoriert Schilde und Minderung, löst kein
   `onDamaged` aus, senkt die LP nie unter 1). Der Slot wird nicht ausgegraut.
3. `pa_cheat_death` (`pap_letzter_eid`) – Einmal pro Raum (Rücksetzung bei `onRoomStart`): Schaden, der die LP auf 0
   brächte, setzt sie auf 1, gewährt `invulnerable` für 2 s und setzt den Glauben auf 0. Greift vor dem Zustand
   „kampfunfähig". VFX `shield_holy_big`, Audio `sfx_last_oath`.
4. `pa_overheal_shield` (`pal_pfad_der_gnade`) – Heilungen des Paladins durch Fähigkeiten, Trigger und Zonen: Der
   Teil, der die fehlenden LP des Ziels übersteigt, wird zu einem Schild auf dem Ziel (Quelle `pa_overheal`, 6 s,
   Dauer wird erneuert, höchstens 10 % der max. LP des Ziels). Nicht für Lebensraub, Regeneration, Tränke.
5. `pa_sonnenkern` (`pal_sonnenkern`) – Fähigkeiten in Skill-Slots mit Tag `holy` und positiven Kosten kosten 0
   Glaube und stattdessen 6 % der max. LP (LP-Verlust wie bei `pa_overdraw`; bei jedem LP-Stand wirkbar, minimal 1
   LP). Negative Kosten und Ultimates bleiben unverändert.
6. `pa_guard_link` (`pas_schutzgeluebde`) – Solange der Partner lebt und höchstens 6 m entfernt ist: 15 % jedes
   Schadens am Partner (nach dessen Minderung, vor dessen Schilden) werden ihm abgezogen und dem Paladin zugefügt
   (zuerst Schild, dann LP; nur `damageTaken`-Multiplikatoren, keine Rüstung; nie unter 1 LP). Löst beim Paladin
   kein `onDamaged`/`onBlock` aus, zählt aber ins Schadensprotokoll des Vergeltungsschlags. Dünne Verbindung
   `chain_holy`.
7. `pa_threat_up` (`pas_herausforderung`) – Bedrohung des Paladins ×2 bei der Zielwahl der Gegner (geskriptete
   Boss-Zielwahl ausgenommen).
8. `pa_shields_persist` (`pas_unzerbrechlich`) – Schilde, die der Paladin (Fähigkeiten, Trigger, Lichtwächter)
   gewährt, haben auf jedem Träger keine Zeitbegrenzung; sie bleiben bis zum Aufbrauchen, auch über Raumwechsel.
   Summe dieser Schilde je Träger höchstens 40 % seiner max. LP. Lichtstoß beim Brechen und Sprengung
   funktionieren unverändert.
9. `pa_shield_to_wrath` (`pav_fleischgewordener_zorn`) – Der Paladin kann von keiner Quelle Schilde erhalten. Jeder
   Schild mit Wert S, den er erhielte, erhöht stattdessen den Buff `pa_zorn`: `power` add + S / max. LP (1 % je
   1 % max. LP), insgesamt höchstens +0,40; Dauer 8 s, bei jedem Zuwachs erneuert; beim Auslaufen fällt der gesamte
   Wert weg. Folgen: Für den Paladin feuern weder `onBlock` noch `onShieldBreak`, sein eigener Heiliger Schild
   erzeugt keinen Lichtstoß (der des Partners schon).

### 5.4 (d) Beschwörung `summon_lichtwaechter`

Werte aus der `SummonDef`: LP = 70 % der max. LP des Paladins (× `minionHp`), Schaden 55 % Angriffsschaden
(× `minionDamage`), Tempo 4,6 m/s, Nahkampf 2,2 m, Rundschlag-Radius 2 m, alle 1,5 s, Heiligschaden, Obergrenze 1.

**Standard (KI `tank`)**
- Verspottet Gegner im Umkreis von 7 m (Standardverhalten von `taunt: true`), greift das nächste Ziel an.
- Folgt dem Paladin, wenn er mehr als 10 m entfernt ist; teleportiert sich bei mehr als 18 m zu ihm.
- Schildimpuls: alle `pulseInterval` Sekunden (erstmals nach `pulseInterval`) erhalten beide Spieler im Umkreis
  `pulseRadius` um den Wächter einen Schild von `guardShieldPct` × max. LP des Paladins für `guardShieldDuration`.
  VFX `nova_holy_small` am Wächter, `shield_holy_small` an den Empfängern.
- Tod durch Schaden: `SummonDef.onDeath` (Nova 80 % Angriffsschaden im Radius 3 m, Schild 5 % für beide Spieler).
  Ablauf der Lebensdauer oder Ersetzen: verschwindet mit VFX `death_holy`, ohne `onDeath`.

**Banner** (`pa_lichtwaechter` · `banner`)
- Steht fest am Erscheinungsort, greift nicht an, verspottet nicht, ist nicht anvisierbar und unverwundbar.
- Aura im Umkreis `pulseRadius`: Verbündete erhalten jede Sekunde den Buff `pa_banner` (`damageTaken` more
  −`bannerDr`, 1,5 s) und werden um `bannerHealPct` ihrer max. LP geheilt (Heilung des Paladins → `onHeal`).
- Schildimpulse wie im Standard. Kein `onDeath`. Darstellung: dasselbe Modell als Standarte (Fallback erlaubt).

**Racheengel** (`pa_lichtwaechter` · `racheengel`)
- Kein Spott. Schützling = Partner, falls er lebt, sonst der Paladin. Der Wächter bleibt höchstens 2,5 m vom
  Schützling entfernt und greift Gegner im Umkreis von 5 m um ihn an – bevorzugt den, der den Schützling zuletzt
  getroffen hat.
- `redirectPct` jedes Schadens am Schützling (nach dessen Minderung) trifft stattdessen die LP des Wächters.
- Schaden des Wächters × (1 + `guardDamageBonus`). Schildimpulse und `onDeath` wie im Standard.

### 5.5 (e) Offene Balance-Fragen

1. **G1/G10 sind Annahmen.** Entscheidet die Engine anders (absolute Ressourcenwerte, `onDamaged` auch bei
   abgefangenen Treffern), müssen Schwellwerte (0,5 / 0,8 / 0,9) bzw. der zweite Passiv-Trigger angepasst werden.
2. **`onBasicHit` je Gegner** (G16) macht breite Waffen (Morgenstern 200°) bei `everyNth`-Triggern und beim
   Inbrunst-Zusatzschaden deutlich stärker als Schwert und Schild. Eventuell `tipCoeff`/`coeff` des Morgensterns
   senken oder Zähler je Schwung führen.
3. **Gefäß des Lichts** macht alle Glaubens-Schwellen dauerhaft erfüllt (Lodernde Inbrunst, Eide, Erleuchtung,
   Glaubenssturm). +35 % Kosten sind möglicherweise zu billig; Alternative: maximaler Glaube −30.
4. **Sonnenkern + Gefäß des Lichts / Opfergabe**: LP als Währung bei gleichzeitig starker Selbstheilung (Weihe,
   Inbrunst). 6 % LP je Fähigkeit beobachten.
5. **Unzerbrechlich**: dauerhafte Schilde bis 40 % max. LP je Träger für beide Spieler – der Malus (−20 %
   Waffenschaden) trifft nur den Paladin.
6. **Fleischgewordener Zorn**: Der Heilige Schild (16 % + Gesegneter Stahl) ergibt allein rund +20 % Schaden für
   8 s; Obergrenze 40 % und Zusammenspiel mit Schildwurf-freien Builds prüfen.
7. **Vergeltungsschlag-Speicher**: Obergrenze `storeCapCoeff` 2,5 (mit Aufgestautem Zorn 80 % Entladung) gegen
   Bosse mit Dauerschaden; Parade (+80 %, Krit) kann zusammen sehr hohe Einzelschläge erzeugen.
8. **Erlösung** belebt ohne Seelenfunken – bewusst stark, aber an 100 Ultimate-Aufladung gebunden. Hingabe (+15 %)
   und Segen der Rückkehr (+20 Aufladung) verkürzen den Zyklus.
9. **Göttlicher Schutz**: 1,5 s Unverwundbarkeit + 60 % Reduktion für beide Spieler; mit Heiliger Zuflucht 8 s.
   Gegen Bossmechaniken, die Bewegung erzwingen, absichtlich ortsfest.
10. **Glaubensökonomie**: +6 je Grundangriffsschwung, +5 je erlittenem Treffer (0,4 s Sperre), Kosten 15–35. Ziel:
    eine Fähigkeit alle 3–4 s bei Nahkampfkontakt. Mit `pac_glaubenskraft` (+3 je Treffer) nachmessen.
11. **Läuternder Strahl**: sechs Impulse zu 45 % (270 % gesamt gegenüber 190 % + Durchschlag) und bis zu 9,6 %
    Partnerheilung; verlangt Stillstand. Prüfen, ob die Synergie-Sperre der Göttlichen Nova Mehrfachauslösung
    verhindert.
12. **Basiswerte**: 680 LP (+48/Level), 45 Rüstung (+2,5/Level), 10 % CC-Widerstand, 15 % Heiligresistenz – als
    zäheste Klasse gedacht; mit den anderen Klassen abgleichen. Kein `power`-Wachstum je Level (Schaden kommt aus
    der Waffe).

---

### 5.6 Umsetzungsstand

Alle Punkte aus 5.1–5.4 sind umgesetzt: **17/17** Fähigkeitsskripte, **21/21** AbilityMod-Flags (dazu die Engine-Flags der Gewitterlanze), **9/9** Bundle-Flags,
**1/1** Beschwörung mit drei Formen, 0 EffectOp-Skripte. Alle 113 Talentknoten bestehen
`tests/unit/sim/talent-effects.test.ts`. Dateien relativ zu `src/sim/scripts/paladin/`.

| Anforderung | Datei | Anmerkung |
|---|---|---|
| `pa_basic_hammer`, `pa_basic_schwert_schild`, `pa_basic_morgenstern` | `basics.ts` | Kombofenster = Engine-Param `comboWindow` (statt `comboReset`); Schwung = Buff `pa_schwung` |
| `pa_dash` · `rammbock` / `lichtschritt` | `basics.ts` | eigenes Skript `pa_dash` statt Palette `dash` |
| `pa_heiliger_schild` · `spiegel` / `aegis` / `zornesschild` | `shield.ts` | „Sprengen" über `AbilityScript.recast` |
| `pa_lichtlanze` · `segnend` / `sonnenspeer` / `prisma` / `strahl` | `lance.ts` | Strahl: Param `channel` statt `beamDuration` |
| `pa_lichtlanze` · `dtype:lightning` und `pa_lichtlanze` · `tag:lightning` (`pac_gewitterlanze`) | `lance.ts` | Engine-Flags: alle Formen folgen `ab.dtype` (Projektile `pa_gewitterlanze_*`, VFX `*_lightning`); Schockchance über `st_shock` |
| `pa_vergeltungsschlag` · `parade` / `richthammer` / `erschuetterung` | `retribution.ts` | Schadensprotokoll in `state.ts` |
| `pa_richtspruch` · `kettenurteil` | `retribution.ts` | Spott über `tauntEnemy` (Bosse und Siegelwächter immun) |
| `pa_weihe` · `sonnenfeuer` / `zuflucht` | `light.ts` | eigenes Skript `pa_weihe` statt Palette `zone` |
| `pa_lichtsegen`, `pa_erloesung` | `light.ts` | Wiederbelebung über `reviveBy` (kein Funke, `onRevive` für beide) |
| `pa_schildwurf` · `richter` / `hueter` | `protection.ts` | |
| `pa_goettlicher_schutz` | `protection.ts` | Geschosse werden jeden Tick geprüft (`domeStep`) |
| `pa_lichtwaechter` · `banner` / `racheengel`, `summon_lichtwaechter` | `guardian.ts` | eigenes Verhalten über `registerSummonBrain` |
| `pa_hammer_des_zorns` · `himmelssturz` / `zwilling` | `wrath.ts` | eigenes Skript statt Palette `leap_slam` |
| `pa_aura_der_vergeltung`, `pa_heiliger_sturm` | `wrath.ts` | laufen neben der Cast-FSM im Klassen-Schritt |
| `pa_fervor_always`, `pa_threat_up` | `guard.ts` (`applied`) | `PlayerState.resourceAlways`, `Actor.taunt` |
| `pa_overdraw`, `pa_sonnenkern`, Gratis-Sprung | `guard.ts` | `registerCastTermsHook` |
| `pa_cheat_death`, `pa_guard_link`, `pa_shields_persist`, `pa_shield_to_wrath` | `guard.ts` | Klassen-Guard (`src/sim/combat/guards.ts`) |
| `pa_overheal_shield` | `guard.ts` | `registerHealHook` |

**Abweichungen von der Spezifikation** (Engine-Regeln aus `docs/SIM_GUIDE.md` §14 gehen vor; Daten und Texte sind angepasst):

1. **Heilungen aus Triggern lösen kein `onHeal` aus** (T7). Pfad des Lichtzorns, Nachglühen und Überheilung (Pfad der
   Gnade) wirken deshalb nur bei Heilungen durch Fähigkeiten (Lanze, Weihe, Lichtsegen, Erlösung, Banner, Boden der
   Erschütterung) – so steht es jetzt auch in den Texten. Inbrunst- und Schlagheilungen zählen nicht.
2. **`onCast` feuert im Effektmoment** (T4); die Glaubensschwelle zählt vor dem Bezahlen (T3), also wie gewünscht.
3. **Erleuchtung** kürzt Abklingzeiten beim Einsatz (`cdr`), sie beschleunigt keine laufenden – Text angepasst.
4. **Lichtwächter:** `onDeath` (Nova + Schild) läuft auch beim Ablauf (T12), nur nicht beim Ersetzen und nicht beim
   Banner. Der Schildimpuls belegt eine eigene Schildquelle (höchstens zwei Impulse gleichzeitig).
5. **Schild des Hüters:** Der Schild springt für Verbündete nicht sichtbar um, sie erhalten ihren Schild sofort beim
   ersten bzw. letzten Gegnertreffer (Lichtkette vom Geschoss zum Verbündeten).
6. **Läuternder Strahl / Parade:** Der Bewegungsfaktor ist der der Fähigkeit (0,6 bzw. 0,5) statt 0,3 bzw. verwurzelt –
   Vorgabe „flüssige Steuerung" aus `docs/GAME_FEEL.md`. Bodenfelder lassen sich nicht parieren.
7. **Heiliger Sturm:** Der Dash beendet den Sturm nicht (bewusste Ausnahme von „Dash bricht jede eigene Aktion ab": der
   Sturm ist ein Zustand, keine gesperrte Aktion). Ein Dash **bricht** dagegen den Sprung von Hammer des Zorns ab.
8. **Göttliche Nova** verlangt zwei Spieler (`SynergyDef`): Eigene Lanze + eigene Weihe zünden nicht. Texte angepasst.
9. **Bedrohung ×2** gilt für Bibliotheks-Gegner (`threatPick`); die einfache Zielwahl des Kerns (`chaser`, `kiter`)
   rechnet mit ×1,5.
10. **Rückstöße** in Metern heißen `bashKnockback` / `pushDist`; `knockback` ist engineweit eine Geschwindigkeit.
11. **Darstellungsvarianten** (Sonnenspeer, Schild des Richters, Sonnenfeuer, Zuflucht) sind eigene Projektil-/Zonen-Defs,
    weil Snapshots nur den Def-Index übertragen.
12. **Grundwerte** an `docs/BALANCE.md` §3.1 angeglichen (240 LP +24, 34 Rüstung +2,6, 12 Angriffskraft +1,2). Die
    Annahmen aus 5.5 Punkt 12 (680 LP, keine eigene Angriffskraft) passten nicht zur Gegnerkurve.
13. **Reaktionszeiten** nach `docs/GAME_FEEL.md` §1: Vorlauf Schwert 0,14 s, Morgenstern 0,18 s, Hammer 0,26 s (Erdstoß
    0,30 s), Fähigkeiten höchstens 0,25 s; Dash 0,25 s unverwundbar, 4,5 s Abklingzeit.
14. **Freischaltstufen** 4 / 8 / 12; die Punkteschwellen der Spezialisierungsbäume sind auf 0/2/4/6/8/10/14/18 gesenkt,
    damit die ultimative Fähigkeit auf Stufe 12 tatsächlich erreichbar ist.

## 6. Zusätzliche VFX- und Audio-ids der Varianten

Diese ids stehen nicht in `AbilityDef.vfx`/`audio`, werden aber von Flags und Skripten verlangt (Grammatik aus
`src/render/api.ts`; unbekannte ids fallen auf den Archetyp zurück):

- VFX: `ground_crack_holy`, `ground_crack_physical`, `burst_holy`, `burst_holy_small`, `teleport_holy`,
  `shield_holy_mirror`, `shield_holy_small`, `shield_holy_big`, `chain_holy`, `explosion_holy`,
  `explosion_holy_big`, `beam_holy`, `hit_holy`, `hit_holy_small`, `pillar_holy_small`, `nova_holy_small`,
  `death_holy`.
- Projektil-/Zonen-Visuals: `spear_holy_big`, `blade_holy_big`, `circle_holy_fire`, `circle_holy_sanctuary`.
- Audio: `sfx_hammer_slam`, `sfx_shield_bash`, `sfx_shield_bash_heavy`, `sfx_paladin_blink`,
  `sfx_holy_shield_reflect`, `sfx_holy_shield_detonate`, `sfx_light_lance_explode`, `sfx_light_beam_loop`,
  `sfx_parry`, `sfx_retribution_throw`, `sfx_last_oath`.

## 7. Bekannte Lücken

- Die Zusatz-VFX- und Audio-ids aus Abschnitt 6 werden von der Simulation gesendet; ihre Darstellung ist Sache des
  Renderers bzw. der Audio-Phase (unbekannte ids fallen auf den Archetyp zurück).
- Das Spielgefühl ist nur per Skript und Bot geprüft, nicht im Browser oder auf dem Gerät (`docs/GAME_FEEL.md` §6).
- Ein kampfunfähiger Paladin verliert Aura und Sturm ohne Schlussschlag; seine Weihe und Kuppel laufen weiter.

## 8. Messwerte

Gemessen am 21.12.2026 mit
`PA_MEASURE=<datei> npx vitest run tests/unit/sim/classes/paladin/balance.test.ts` (Bot und Annahmen: `kit.ts`). Die
gemeinsame Trefferwirkung im Sim-Kern (Zielmagnet, Taumeln) wurde gleichzeitig überarbeitet: Zwischen zwei Messungen am
selben Abend sanken die Boss-Zeiten dadurch um 10–15 %. Nach Abschluss dieser Arbeiten neu messen.

**Aufbau.** Waffe nach `docs/BALANCE.md` §3.2; Ausrüstung wie bei der Arkanistin angenommen (linear bis Stufe 60: +30 %
Schaden, +8 % Krit-Chance, +30 % Krit-Schaden, +60 % LP, +120 Rüstung, +20 % Resistenzen). Stufe 20 = die ersten 20
Punkte des Builds, Spezialisierung zuerst. Der Bot läuft auf den nächsten Gegner zu, hält Angriff und **weicht nie aus**.

**Grundschaden ohne Talente und Ausrüstung** (Puppe, 40 s, Startfähigkeiten), SPS. Mit demselben Bot gemessen:
Vernichter 51 / 243 / 646 (Großschwert), Arkanistin 58 / 275 / 733 (Zauberstab) auf Stufe 1 / 20 / 60.

| Stufe | Hammer | Schwert und Schild | Morgenstern | Vorgabe Vernichter / Arkanistin |
|---|---|---|---|---|
| 1 | 55 | 55 | 47 | 45 / 54 |
| 10 | 152 | 153 | 131 | 124 / 151 |
| 20 | 259 | 261 | 225 | 212 / 258 |
| 60 | 690 | 695 | 598 | 564 / 687 |

Der Morgenstern liegt am Einzelziel bewusst niedriger: Er trifft in einem 200°-Bogen.

**Beispiel-Builds** (Zeit / niedrigster LP-Stand). Ziele: Elite 12–20 s, Hauptboss 2,5–4 min. Gruppe = 4 Nahkämpfer + 2
Fernkämpfer; Boss = Stellvertreter mit 8000 LP auf Stufe 1, 2,4-fachem Schaden und ohne Heiligschwäche (ein
langsames Angriffsmuster, kein echter Boss); Schwarm = 8 Nahkämpfer mit 5-fachen LP. Kampfunfähig war der Bot nie.

| Build | Stufe | LP | SPS Puppe | Gruppe | Elite | Boss | Schwarm |
|---|---|---|---|---|---|---|---|
| Sonnenpriester | 20 | 830 | 291 | 5,3 s / 100 % | 12,3 s / 100 % | 2,2 min / 100 % | 13,2 s / 100 % |
| Sonnenpriester | 60 | 2915 | 1320 | 7,4 s / 95 % | 18,2 s / 98 % | 3,5 min / 96 % | 12,0 s / 98 % |
| Bollwerk des Morgens | 20 | 830 | 323 | 3,6 s / 100 % | 10,7 s / 100 % | 2,1 min / 100 % | 17,0 s / 100 % |
| Bollwerk des Morgens | 60 | 3130 | 1018 | 9,1 s / 100 % | 19,3 s / 100 % | 4,2 min / 100 % | 21,1 s / 100 % |
| Hammer der Vergeltung | 20 | 830 | 352 | 0,6 s / 100 % | 7,7 s / 95 % | 1,4 min / 35 %, 1 Trank | 7,2 s / 95 % |
| Hammer der Vergeltung | 60 | 2881 | 1842 | 2,1 s / 96 % | 8,9 s / 97 % | 1,8 min / 76 % | 7,5 s / 97 % |

Glaube im Bosskampf: 0–3 % der Zeit war eine bereite Fähigkeit zu teuer.

**Vorgenommene Anpassungen:** Koeffizienten der Grundangriffe um 30–45 % gesenkt (bei kürzerem Vor- und Nachlauf), Inbrunst-Zusatzschaden 25 → 15 %
(Eid des Richters ebenso), Glaube je Schwung 6 → 3, Glaubenskraft 1 → 0,5 je Rang, Schildstoß 2 → 1 % LP (Obergrenze
10 → 5 %), Waffenmeister entsprechend. Vorher lag der Grundschaden rund 30 % über den anderen Klassen, und der
Schildstoß allein hob den Schaden eines einzelnen Angreifers dauerhaft auf.

**Offene Punkte**

1. **Hammer der Vergeltung ist zu schnell** gegen Elite und Boss (bis Faktor 1,8 unter der Untergrenze des Ziels), weil
   der Bot jeden Treffer nimmt und damit Auge um Auge, Aura und Schadensspeicher voll nutzt. Innerhalb der Toleranz (2×),
   aber mit echten Bossen nachprüfen.
2. **Inbrunst ist in langen Kämpfen fast immer aktiv** (86–98 % der Zeit). Die Entscheidung „ausgeben oder halten" zählt
   vor allem am Kampfbeginn. Mit 2 statt 3 Glaube je Schwung kippt es ins Gegenteil (0 % Inbrunst ohne Talente).
3. **Überleben ist kaum gefordert:** Die Kerngegner werden durch das Zurückzucken oft unterbrochen. Erst echte Regionen
   und Bosse zeigen, ob die Schildmenge des Bollwerks passt.
4. **Ultimate-Takt** 18–44 s im Bosskampf (Ziel 45–60 s). Ursache ist die gemeinsame Ladeformel, die mit dem Schaden
   wächst – nicht klassenspezifisch.

