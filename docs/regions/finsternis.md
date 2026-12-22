# Das Reich der Finsternis (`finsternis`, `fi`) – Umsetzungsdokument

Kapitel VII, Siegel des Herzens, Gegnerstufen 50–60. Design-Vorgabe: `docs/REGION_BRIEFS.md` §7, Erzählung:
`docs/STORY_BIBLE.md` §3.7, §3.8, §5 (Kapitel VII). Dieses Dokument beschreibt, was Engine und Art liefern müssen,
damit die Daten dieses Gebiets spielbar werden. Die Zahlen stehen in den Daten; hier steht, was sie bedeuten.

| Datei | Inhalt |
|---|---|
| `src/data/content/enemies/finsternis/defs.ts` | 10 `ProjectileDef`, 8 `ZoneDef` |
| `…/regular_a.ts`, `…/regular_b.ts` | die neun regulären Gegner |
| `…/wardens.ts` | `fi_mb_seelenrichter`, `fi_mb_knochenkoloss` |
| `…/boss_nharos.ts`, `…/nharos_attacks.ts`, `…/nharos_attacks_late.ts` | `boss_nharos` (5 Phasen, 30 Angriffe) |
| `…/mechanics.ts` | `FI_MECHANICS` (Zahlen der Mechanik-Skripte), Muster-, Skript- und VFX-Vokabular |
| `src/data/content/world/finsternis/*.ts` | Region, 3 Expeditionen, 5 Gefahren, 22 Props, 8 Segen, 2 Modifikatoren |
| `…/enemies/finsternis/helpers.ts` | Körper, die es nur im Bosskampf gibt (Hälften, Kerne, Schatten, Anker) |
| `tests/unit/data/regions/finsternis.test.ts` | Selbstprüfung der Daten |

Registrierung: `import './finsternis'` in `content/enemies/index.ts` **und** `content/world/index.ts` (Lead).

**Begriffe, die überall gelten**

- **Licht** = Abstand ≤ `lightRadius` (6 m) zu einem **brennenden** `fi_lantern_post`. Gleichwertig: ein Spieler mit
  Bundle-Flag `fi_own_light` (4 m um ihn); in Nharos V ein **gehaltener** Schwellenstein (3 m); beim Bossangriff
  `finsternispuls` zusätzlich jeder intakte Kettenanker und der leere siebte Anker (6 m).
- **Seelenecho** (Solo-Ersatz): ein stehendes Abbild des Solo-Spielers, 20 s haltbar. Es zählt als „Partner“ für
  Platten, Kreise, Steine und die Partnerprüfung des Finsternispulses (≤ 6 m).
- **Farbregel:** Gold = sicher, Karmesin = Gefahr, Violett = Verderbnis. Gegnerische Ankündigungen bleiben rot-orange.
- `EnemyAttackDef.dmg` ist immer ein Faktor auf `EnemyDef.damage`. Wo ein Muster über Zeit trifft (`beam`, `breath`,
  `pull`, Band-Mechaniken), gilt `dmg` **je Tick** (`tickInterval`).
- `params.background = 1`: Der Angriff läuft **neben** der normalen Rotation (eigener Cooldown, keine
  Animationssperre, kein globaler Cooldown). Der Boss spielt `anim` nur als Geste an.
- Gebietsmods (`RegionDef.enemyMods`) addieren `res_shadow +0,40`, `res_soul +0,20`, `res_holy −0,25` auf jeden
  Gegner; die `resist`-Karten der Gegner kommen **dazu**.

---

## Umsetzungsstand

Alles unter `src/sim/regions/finsternis/` (Kurzform: `datei.ts`), Tests unter `tests/unit/sim/regions/finsternis/`.
**erledigt** = umgesetzt wie unten beschrieben; **abweichend** = umgesetzt, aber anders (Begründung in der Zeile).
Wo diese Tabellen und die Spezifikation weiter unten sich widersprechen, gelten die Tabellen; Zahlen stehen in den Daten.
Bilanz: 93 Anforderungen, davon 59 erledigt, 34 abweichend, 0 offen.

### (a) Eigene Angriffsmuster

| id | Stand | Datei | Anmerkung |
|---|---|---|---|
| E-A01 `fi_salute` | erledigt | `patterns.ts` | |
| E-A02 `fi_roll_call` | erledigt | `patterns.ts`, `queue.ts` | Reichweite 45 m: die Quelle muss nah sein, nicht der Spieler |
| E-A03 `fi_cloak` | erledigt | `patterns.ts`, `enemies.ts` | |
| E-A04 `fi_toll_pulse` | erledigt | `patterns.ts` | |
| E-A05 `fi_verdict` | erledigt | `richter.ts` | |
| E-A06 `fi_snuff_lantern` | erledigt | `patterns_boss.ts` | |
| E-A07 `fi_devour` | abweichend | `nharos_patterns.ts` | `breakPct` 0,008, `soloBreakPct` 0,006, 2,5 % je Tick; allein nimmt der Schlund nie die letzten 30 % der LP |
| E-A08 `fi_eclipse_pulse` | erledigt | `nharos.ts` | |
| E-A09 `fi_chain_lash` | erledigt | `nharos_patterns.ts` | |
| E-A10 `fi_double_echo` | erledigt | `nharos_echoes.ts` | |
| E-A11 `fi_twin_strike` | erledigt | `nharos_patterns.ts` | |
| E-A12 `fi_bond_strain` | erledigt | `nharos_bond.ts` | Soll-Bereich als Text am Zusatzbalken der Bossleiste und als Kreis bzw. Ring um jeden Spieler |
| E-A13 `fi_swap` | erledigt | `nharos_bond.ts` | |
| E-A14 `fi_overfill` | abweichend | `nharos_bond.ts` | **ein** Seelenakt entlädt das Band ganz („Entladen“): nur den Balken zu senken ließ sich im Kampf nicht lesen; ab 80 % Kreis auf beiden Spielern, mindestens 1,5 s vor dem Bersten |
| E-A15 `fi_false_echo` | abweichend | `nharos_bond.ts`, `helpers.ts` | der Schatten nutzt eigene Angriffe (Hieb, Schritt) statt der Klassenfähigkeiten; die Klasse steht für das Modell in `Actor.extra` |
| E-A16 `fi_bond_knot` | erledigt | `nharos_bond.ts` | |
| E-A17 `fi_heimruf` | abweichend | `nharos_gate.ts` | 6 s statt 8, Balken −4 % statt −8 %; der Rand gibt nach, wer an ihn gezogen wird, fällt |
| E-A18 `fi_ring_collapse` | abweichend | `nharos_gate.ts` | liegen beide dunklen Stücke auf verschiedenen Seiten der Steine, fällt nur eins: ein Weg zwischen den Steinen bleibt immer |

Zusätzlich eigene Fassungen, wo das Bibliotheksmuster die Regel nicht kannte (nichts Gemeinsames geändert):
`fi_mark` (Namen verlesen), `fi_judgement_beam` (Urteilsstrahl: `beam` mit Zielwahl), `fi_name_mark` (`mark_target` im Wechsel),
`fi_cross_beam` (Kreuzverhör statt `sweep`), `fi_arm_sweep` (Armfeger statt `melee_arc`), `fi_summon` (Grenze je Angriff,
Koop-Zahl, Seelenenergie), `fi_soul_pull` (Seelensog statt `pull`), `fi_thousand_hands` (Schachbrett statt `ground_aoe`),
`fi_seal_echo` (alle sechs Siegelechos).

### (b) Bibliotheksmuster

| id | Stand | Anmerkung |
|---|---|---|
| E-B02, E-B03, E-B06, E-B07, E-B16, E-B19, E-B20, E-B23 | erledigt | |
| E-B01 `melee_arc` | abweichend | Rechteck-Variante ist `fi_arm_sweep`; `soulDrain` liest `enemies.ts` |
| E-B04 `ground_aoe` | abweichend | Schachbrett ist `fi_thousand_hands` (nur Felder ≤ 11 m um die Spieler werden angekündigt und treffen), Marsch und Anker stecken in `fi_seal_echo` |
| E-B05 `charge` | erledigt | `pullsQueue` über das Gegnerskript des Gebeinriesen (`crossQueues`) |
| E-B08 `ring` | abweichend | Namen der Engine: `rings`, `rotateEach`; der Klangring (Sereth) kündigt jede Bahn 0,5 s vorher an |
| E-B09 `spiral`, E-B10 `mortar` | abweichend | Tempo kommt aus der `ProjectileDef`; `lead` statt `aimedShots` |
| E-B11 `beam` | abweichend | nur noch über `fi_judgement_beam`; der Gefrierblick schlägt in angekündigten Abschnitten von 0,3 s |
| E-B12 `breath` | abweichend | eine Lache je Atem statt vier (`zoneInterval` 4): vier machten Phase II unbegehbar |
| E-B13 `wave` | abweichend | Flutwelle in `fi_seal_echo`: beide Hälften der Front werden markiert, die Lücke bleibt frei |
| E-B14 `trail` | abweichend | `interval` 3,2 s statt 0,9: sonst ist der Platz nach zwei Spuren voll |
| E-B15 `pull` | abweichend | Hakenvariante der Bibliothek (`pullTo`), Flächenvariante `fi_soul_pull` |
| E-B17 `teleport_strike` | erledigt | Strafe des Partners und `soulSteal` in `enemies.ts` |
| E-B18 `summon` | abweichend | `fi_summon` |
| E-B21 `mark_target` | abweichend | ohne Schaden `fi_mark`, im Wechsel `fi_name_mark`, beide zugleich das Bibliotheksmuster |
| E-B22 `sweep` | abweichend | `fi_cross_beam`: der ganze Halbkreis wird angekündigt, dann jeder Abschnitt 0,2 s vorher |

Namen in den Daten, die von der Spezifikation abweichen (gemeinsame Namen der Engine): `stop` statt `attackRange`, `min`/`max` statt
`preferredRange`, `retreat` statt `retreatRange`, `blockArc`/`blockReduce`/`protectRadius` statt `blockAngle`/`frontalBlock`/`guardRadius`,
`comboGap` statt `globalCooldown`. `turnRate` von Bossen und Beinpanzer in Grad/s, beim Gebeinriesen in rad/s.

### (c) Boss-Mechaniken

| id | Stand | Datei | Anmerkung |
|---|---|---|---|
| E-C01 `fi_fuersprache` | erledigt | `richter.ts` | zu zweit und allein getestet; das Echo wartet 6 m entfernt, der Verurteilte trägt den Kreis zu ihm |
| E-C02 `fi_waagschalen` | erledigt | `richter.ts` | allein: je 1 s auf jeder Schale |
| E-C03 `weak_point` | abweichend | `koloss.ts` | eigene id `fi_laternenkerne`: das gemeinsame `weak_point` öffnet sich durch Wandtreffer. Die Kerne sind eigene Trefferkörper; während sie liegen, steht er |
| E-C04 `arena_hazard_cycle` | abweichend | `koloss.ts` | eigene id `fi_finsterniszyklus` |
| E-C05 `fi_koloss_split` | erledigt | `koloss.ts`, `helpers.ts` | die Hälften sind eigene Gegner (`fi_koloss_haelfte`), der Boss bleibt als unsichtbarer Träger der Leiste; das Becken in der Mitte wird 2,5 s vorher angekündigt |
| E-C06 `fi_legende` | abweichend | `nharos.ts` | eigene Ansage „Ihr kennt uns schon.“; `dlg_boss_nharos_pre_ng` startet die Erzählung, nicht die Mechanik |
| E-C07 `fi_draengen` | abweichend | `nharos.ts` | nach 600 s statt 480: allein im Nahkampf fiel sie sonst mitten in Phase IV |
| E-C08 `arena_hazard_cycle` | abweichend | `nharos.ts` | eigene id `fi_becken_zyklus`; 2 Becken alle 14 s, höchstens 4 |
| E-C09 `fi_kettenanker` | erledigt | `nharos.ts`, `nharos_echoes.ts` | Trefferkörper `fi_kettenanker`; Flags aus `CampaignView.flags` |
| E-C10 `soul_tether` | abweichend | `nharos.ts`, `nharos_bond.ts` | eigene id `fi_seelenband` |
| E-C11 `fi_geliehener_funke` | erledigt | `nharos_bond.ts` | ist kein Funke mehr da, leiht die Phase genau einen |
| E-C12 `rune_channel` | abweichend | `nharos_gate.ts` | eigene id `fi_schwellensteine`; `anchor7` bleibt auch in V sicher |
| E-C13 `fi_tuer_halten` | abweichend | `nharos_gate.ts` | 30 s statt 45 und **vier Riegel**: bei 25/50/75 % rastet der Balken ein und fällt nicht mehr dahinter; Verfall und Verlust je Treffer gesenkt. Vorher pendelten Bots minutenlang zwischen Erfolg und Verlust |
| E-C14 `enrageAfter` | erledigt | `koloss.ts`, gemeinsamer Boss-Rahmen | 480 s statt 360 (Richter) |
| E-C15 Phasen-Skripte | erledigt | `koloss.ts`, `nharos.ts` | jeder Übergang bei Nharos reinigt, heilt 50 % und gibt 2 (allein 3) Tränke zurück |

### (d) Gefahren, Prop-Rollen, Tags, Flags

| id | Stand | Datei | Anmerkung |
|---|---|---|---|
| E-D01 `fi_corruption_pool` | erledigt | `hazards.ts` | |
| E-D02 `fi_eclipse_pulse` | abweichend | `hazards.ts`, `room.ts` | allein entsteht das Seelenecho von selbst dort, wo der Spieler 3 s vor der Ankündigung stand; liegt der Partner am Boden, gilt dasselbe für den anderen |
| E-D03 `fi_soul_drain` | erledigt | `hazards.ts` | |
| E-D04 `fi_hollow_queue` | abweichend | `queue.ts` | jeder Bürger ist ein passives Prop auf festem Platz; das Vorrücken einer vollen Reihe ist Sache des Bildes, nach einem Verlust rückt die Reihe wirklich auf |
| E-D05 `random_strike` | erledigt | gemeinsames Skript | Linie über `shape` 1; keine Maximalzahl außer den sechs Plätzen des Skripts, bei 3,5 s Mindestabstand und 2 s Vorwarnung nie mehr als eine |
| E-D06 `fi_lantern_post` | erledigt | `room.ts` | Interaktionsobjekt `fi_lantern`, `on` = brennt (im Snapshot) |
| E-D07 `fi_bone_pile` | erledigt | `queue.ts`, `patterns.ts` | |
| E-D08 `fi_chain_anchor` | erledigt | `nharos.ts` | |
| E-D09 – E-D11 | erledigt | `hazards.ts` | nur Zonen mit `fi_`-id tragen diese Bedeutung |
| E-D12 `coop_soak` | erledigt | `richter.ts` | |
| E-D13 `fi_own_light` | erledigt | `room.ts` | |
| E-D14 `fi_mod_deep_sun` | abweichend | `modifiers.ts` | die Pfähle stehen alle, aber nur die Hälfte brennt: so bleibt jeder Punkt mit einem Handgriff zu sichern |
| E-D15 `fi_mod_hungry_threshold` | erledigt | `modifiers.ts` | |
| E-D16 Prop-Effekte | erledigt | gemeinsame Prop-Effekte | |

### (e) KI

| id | Stand | Anmerkung (reguläre Gegner in `enemies.ts`) |
|---|---|---|
| E-E01, E-E02, E-E04 – E-E07, E-E09 | erledigt | |
| E-E03 `fi_beinpanzer` | erledigt | auch der Schildbruch durch die gemeinsame Taumel-Leiste heilt nach 6 s |
| E-E08 `fi_gebeinriese` | erledigt | bleibt zum Drehen stehen, bevor er angreift |
| E-E10 `fi_mb_seelenrichter` | erledigt | gemeinsamer `boss`-Archetyp + `richter.ts` |
| E-E11 `fi_mb_knochenkoloss` | erledigt | `koloss.ts` |
| E-E12 `boss_nharos` | abweichend | `nharos.ts`; in IV steht **ein** Körper, die zwei Gestalten sind Ursprung der beiden Hiebe; allein bleibt er ≤ 16 m an der Mitte |

Für alle großen Körper: `unstick.ts` setzt, wer zwei Sekunden lang laufen will und nicht vom Fleck kommt, auf den nächsten freien Boden.

### (f) Raumgenerator und Arenen

Dateien unter `gen/`: `build.ts` (Ablauf, Stationen), `board.ts` (Zeichenbrett), `themes.ts`, `hazards.ts`, `dress.ts`, je Thema eine
Datei, `calm.ts` und `story.ts` (E-F06), `arenas.ts` (E-F07 – E-F09). Leitidee: In jedem Raum führt etwas vom Eingang zur Tür – ein
Pflasterband, eine Reihe Wartender, ein Pfad zwischen Haufen.

| id | Stand | Grundrisse |
|---|---|---|
| E-F01 `fi_auren_gassen` | erledigt | `zeilen` drei Gassen, zwei Durchgänge auf versetzter Höhe, Hinterhöfe · `markt` Platz mit schwarzem Brunnen, Standreihen als Gassen · `knick` eine Gasse, zweimal gefaltet, mit Abkürzungen |
| E-F02 `fi_richthof` | abweichend | `halle` Pfeilerhalle mit Apsis · `zweischiff` · `registratur` versetzte Aktenwände. Deckung und Umwege brauchen 21–24 m Tiefe |
| E-F03 `fi_knochenfeld` | abweichend | `gruben` zwei Gruben, Damm und Rippenstege · `wirbel` ein gewundener Grat mit Gruben in den Biegungen · `kessel` um einen Gebeinhügel; Räume ab 44 × 34 |
| E-F04 `fi_sonnenhof` | abweichend | `ritualhof` mit Kapellen und Umgang · `galerie` mit zwei Spiegelbecken · `vorhof` drei Terrassen, die zum Palast hin enger werden (neu); 4–6 Laternen, damit jeder Punkt ≤ 14 m hat |
| E-F05 `fi_schwelle` | erledigt | `bahn` drei Bögen eines Rings um die leere Mitte · `saat` Scherben entlang einer Diagonale · `waage` zwei gleiche Inseln, ein Balken, zwei Umwege |
| E-F06 Raumtypen | abweichend | alle 13; ruhige Räume sind größer als angegeben (Start 27–30 × 18–20, Geheimraum 28–30 × 20–23), damit auch sie keine Kiste sind |
| E-F07 `arena_seelenrichter` | erledigt | um 2 m Rahmen verschoben, mit Apsis, Vorhalle und Aktengalerien |
| E-F08 `arena_knochenkoloss` | erledigt | dazu vier Talmündungen im Wall |
| E-F09 `arena_nharos` | erledigt | der Boden fällt von der Mitte aus in 2,5 s; Kacheln und Props über `tile`- und `death`-Ereignisse beim Client |

### (g) Tests

| Datei | Prüft |
|---|---|
| `patterns.test.ts` | jeder Angriff wird vorher angekündigt und trifft nur in seiner Form (57 Angriffe) |
| `mechanics.test.ts`, `nharos_mechanics.test.ts`, `threshold.test.ts` | alle Mechaniken zu zweit und allein, NG+-Regeln, Übergänge |
| `hazards.test.ts`, `roster.test.ts`, `rooms.test.ts` | Gefahren, Laternen, Zonen-Tags, Modifikatoren; KI-Besonderheiten und Registrierung; Seelenrätsel, Auftrittsregeln |
| `generator.test.ts` | jedes Thema, jeder Raumtyp, jede Inszenierung über viele Seeds; Gefahren, Reihen, Laternenabstände |
| `bosses.test.ts`, `nharos.test.ts` | ganze Kämpfe regelgetreuer Bots |
| `expeditions.test.ts` | alle drei Expeditionen vom Start bis zum Ergebnis, zu zweit und allein |

### Bosskämpfe – gemessen

Bots auf Gebietsstufe (52 / 56 / 60), echte Regeln, Ausrüstung nach `docs/BALANCE.md`, **ohne** Talente und Segen;
Seeds 1–7 und 11, Nharos dazu 14. Alle gewerteten Kämpfe gewonnen.

| Boss | Vernichter solo | Arkanistin solo | zu zweit | erlittener Schaden (× max. LP, je Spieler) | Niederschläge |
|---|---|---|---|---|---|
| Seelenrichter | 8/8 · 181–358 s | 8/8 · 128–162 s | 8/8 · 103–139 s | 0,2–3,0 | 0 |
| Knochenkoloss | 8/8 · 145–194 s | 8/8 · 124–192 s | 8/8 · 119–203 s | 0–1,3 | 0 |
| Nharos | 9/9 · 680–729 s | 9/9 · 353–425 s | 8/8 · 451–526 s | 2,3–7,5 | 6 (nur allein, je durch den Letzten Funken gerettet) |

- Nharos zu zweit, Seed 11: Der Messlauf brach am Zeitlimit des Rechners ab und fehlt in der Tabelle; derselbe Kampf
  steht in `nharos.test.ts` und wird dort gewonnen (519 s).
- Die Nharos-Zeilen sind **vor** der letzten Änderung gemessen (Überfüllung markiert die Spieler jetzt immer mindestens
  1,5 s vor dem Bersten). Danach liefen nur die drei Kämpfe aus `nharos.test.ts` noch einmal, alle gewonnen.
- Dass kein Treffer ohne Ankündigung fällt, prüfen `bosses.test.ts` und `nharos.test.ts` nur für ihre eigenen Seeds
  und `patterns.test.ts` je Angriff.
- **Länger als das Ziel** aus `docs/BALANCE.md` §1 (Wächter 60–90 s, Hauptboss 2,5–4 min), Nharos am deutlichsten. Menschen zielen und laufen schlechter als
  diese Bots und brauchen länger; Talente und Segen verkürzen. Beides ist nicht gemessen.
- Während der Abstimmung gab es Niederlagen (Richter und Nharos gegen den Vernichter allein, Koloss gegen die
  Arkanistin allein). Daraufhin geändert: Schaden von Urteilsstrahl, Namen schreiben, Seelensog und Zwillingshieb;
  `fi_draengen` nach 600 statt 480 s; das Becken der Teilung liegt in der Arenamitte und wird 2,5 s vorher
  angekündigt, statt unter dem Koloss zu entstehen.
- Werte jetzt: LP 4300 / 3900 / 12500, Schaden 17 / 34 / 16.

---

## Engine-Anforderungen

Nummerierung `E-…` zum Abhaken: 18 eigene Angriffsmuster (E-A), 25 Bibliotheksmuster (E-B), 15 Mechanik- und
Phasenregeln (E-C; 12 Mechanik-ids in 13 Konfigurationen, Wächter-Raserei, 5 Phasen-Skripte), 16 Regeln für
Gefahren, Prop-Rollen, Zonen-Tags, Flags und Modifikator-Skripte (E-D), 12 KI-Einträge (E-E), 9 Generator-Einträge
(E-F; 5 Themen, Raumtypen, 3 Arenen) = **93 Anforderungen**.

### (a) Eigene Angriffsmuster

**E-A01 `fi_salute`** — `fi_stadtwache.salut`. Einmal pro Wache, als allererste Aktion nach dem Aggro
(`ai.params.saluteOnAggro`). Ablauf: Wache bleibt stehen, spielt `special1`, `windup` (0,5 s) lang erleidet sie
Schaden × `damageTakenMul`; kein eigener Schaden, kein Telegraph. Danach ist der Angriff für diese Instanz
verbraucht (`once`). Von einer Unterbrechung (Stun) wird der Salut **nicht** wiederholt.

**E-A02 `fi_roll_call`** — `fi_totenrufer.aufrufen`. Sucht innerhalb `searchRadius` die nächste Quelle: zuerst ein
`hz_hollow_queue` mit mehr als `minRemaining` Bürgern, sonst ein intaktes `fi_bone_pile`. Keine Quelle → der Angriff
wird nicht gewählt (KI läuft zur nächsten Quelle, `ai.params.seekSource`); ist gar keine im Raum, bleibt nur
`listenschlag`/`namen_verlesen`. Ablauf: `windup` Glockenläuten, Telegraph `circle` (r 1,5 m) **an der Quelle** plus
VFX `fi_roll_call_thread` (Faden Rufer → Quelle). Bei 100 %: `count` × `summon` erscheinen an der Quelle
(`spawnDelay` s `spawn`-Animation, in der sie verwundbar sind). Reihe: `count` Bürger werden entfernt. Haufen:
verliert `pileDamagePct` seiner LP (zerfällt beim dritten Ruf). Nie mehr als `maxAlive` lebende Schemen dieses
Rufers. Stirbt der Rufer während des Windups, verfällt der Ruf.

**E-A03 `fi_cloak`** — `fi_seelenhaescher.tarnung`. Status `stealth` für `duration` s, Tempo × `speedMul`. Bricht bei
erlittenem Treffer (`breakOnHit`) und beim eigenen Angriff. `revealInLight`: Im Licht (siehe oben) wird die Tarnung
unterdrückt, solange er dort steht – er bleibt sichtbar und anvisierbar. Getarnt wählt die KI als Nächstes immer
`hakensprung`.

**E-A04 `fi_toll_pulse`** — `fi_klageglocke.zweiter_schlag`. Wird **nur** als Folge von `erster_schlag` ausgelöst
(`chained`; `weight 0`, nie aus der Rotation): `chainAttackDelay` (4 s) nach dem ersten Schlag beginnt der `windup`
(1,5 s). Telegraph: Ring, der sich von `radius` (10 m) auf die Glocke zusammenzieht (`fi_corona_ring_close`,
Stil `hazard`). Einschlag: jeder Spieler innerhalb `radius`, der **nicht** ≤ `partnerRadius` beim Partner/Seelenecho
und **nicht** im Licht (`lightRadius`) steht, erleidet `dmg` + `voidtouched`. Stirbt die Glocke vorher, entfällt der
Puls. Dash-Unverwundbarkeit schützt nicht (Raumzauber) – die Antwort ist Nähe oder Licht.

**E-A05 `fi_verdict`** — `fi_mb_seelenrichter.fuersprache` (Koop-Pflichtmechanik, siehe E-C01). `windup`: Der Richter
zeigt mit der Feder auf den Spieler mit dem **geringeren** LP-Anteil (bei Gleichstand abwechselnd). Dann entsteht
um den Verurteilten die Zone `fi_richtkreis` (r `radius`), die ihm `duration` s folgt; er trägt `mark`. Der Richter
greift währenddessen normal weiter an, `urteilsstrahl` ist für die Dauer gesperrt.

**E-A06 `fi_snuff_lantern`** — `fi_mb_knochenkoloss.laternenraub` (nur NG+). Wählt `count` brennende Laternenpfähle
(den dem Koloss nächsten), aber nur, wenn danach noch `minLit` brennen. `windup`: Telegraph `circle` r 2 m am Pfahl.
Danach ist der Pfahl `duration` s erloschen und **nicht** neu entzündbar; anschließend entzündet er sich selbst.

**E-A07 `fi_devour`** — `boss_nharos.verschlingen` (Phase I). Telegraph `circle` r `radius` am Ziel; folgt dem Ziel bis
`lockTime` s vor Ende des `windup`, dann steht er. Treffer: Der Spieler wird verschluckt (unsichtbar, keine
Eingaben außer Angriffen/Fähigkeiten, die den Schlund treffen; unverwundbar gegen alles andere). Solange verschluckt:
alle `tickInterval` s `dmg` + `pctMaxHpPerTick` seiner max. LP. Nharos bleibt stehen, Schlund offen (`special2`
gehalten), erleidet × `mawDamageTaken` Schaden. **Koop:** Der Partner muss `breakPct` × Boss-max-LP Schaden am Boss
anrichten → Ausspucken. **Solo** – und im Koop, wenn der Partner kampfunfähig ist: Der Verschluckte bricht mit eigenem Schaden aus
(`soloBreakPct`). Spätestens nach
`maxDuration` s wird ausgespuckt. Ausspucken: `spitDistance` m vor den Boss, 1 s unverwundbar. Verfehlt der Griff,
folgt nur `recover`. Kann einen kampfunfähigen Spieler nicht wählen; sinken die LP des Verschluckten auf 0, wird er
kampfunfähig ausgespuckt.

**E-A08 `fi_eclipse_pulse`** — `boss_nharos.finsternispuls` (Phasen II–V, `background`). Alle `cooldown` s: 3 s
Ankündigung – ein Koronaring schließt sich von `radius` auf die Arenamitte (`fi_corona_ring_close`, Stil `boss`),
die Korona der Decke flackert. Einschlag: jeder Spieler erleidet `dmg` + 2 × `voidtouched`, außer er steht
≤ `partnerRadius` beim Partner/Seelenecho, ≤ `anchorRadius` an einem intakten Kettenanker (Tags `anchor1…6`) oder
am leeren Anker (`anchor7`, immer sicher), oder – Phase V – ≤ `stoneRadius` an einem **gehaltenen** Schwellenstein.
In Phase V senkt jeder getroffene Spieler den Halte-Balken um `fi_tuer_halten.lossPerHit`. Pausiert während
`falsches_echo` und während Phasenübergängen (Timer läuft nicht weiter).

**E-A09 `fi_chain_lash`** — `boss_nharos.kettenpeitsche`. Telegraph `rect` (`length` × `width`) entlang der Linie
Boss → Ziel, über die ganze Arena verlängert (beidseitig bis zum Rand). Einschlag nach `windup`: `dmg` + Rückstoß
`knockback`. Danach bleibt an derselben Stelle die Zone `fi_kette` (`lingerDuration` s) als Hindernis liegen
(Tag `obstacle`, E-D10). Höchstens `maxLingering` Ketten gleichzeitig; die älteste verschwindet. Spieler, die beim
Erscheinen in der Kette stehen, werden zur näheren Seite hinausgeschoben (nie eingesperrt).

**E-A10 `fi_double_echo`** — `boss_nharos.siegelecho_doppelt` (ab Veteran). Wählt `count` verschiedene
`siegelecho_*`-Angriffe, deren Anker noch steht (weniger als `minAnchors` stehende Anker → Angriff nicht wählbar),
und führt beide mit deren eigenen Daten aus; der zweite beginnt `offset` s später. Eigener Schaden: keiner
(`dmg` ist nur Platzhalter für die Gewichtung). Setzt die Cooldowns der beiden Einzel-Echos mit.

**E-A11 `fi_twin_strike`** — `boss_nharos.zwillingshieb` (Phase IV). Nharos besteht aus zwei Schattengestalten
(Silhouetten der Spieler). Jede schlägt gleichzeitig nach „ihrem“ Spieler: je ein Kegel (`radius`, `angle`), dessen
Ursprung `originDistance` m vor dem jeweiligen Spieler auf der Linie Boss → Spieler liegt, Richtung Spieler.
Solo: ein Kegel auf den Spieler, einer auf das Seelenecho (harmlos).

**E-A12 `fi_bond_strain`** — `boss_nharos.bandriss` (`background`). Zustandsautomat am Seelenband (E-C10):
`windup` (2 s) Ankündigung des **nächsten** Modus am Band selbst – „zu weit“: Band strafft sich, pulsiert an den
Enden; „zu nah“: Band wirft Schlaufen, ein Knoten wandert zur Mitte. Dann `modeDuration` s aktiv: im Modus
*zu weit* erleiden **beide** alle `tickInterval` s `dmg`, solange ihr Abstand > `farDistance`; im Modus *zu nah*,
solange er < `nearDistance` ist. Modi wechseln bei jedem Auslösen. HUD: Bandanzeige zeigt Soll-Bereich.
Solo (`soloEcho`): Partner = Spiegelpunkt des Spielers an der Arenamitte (E-C10).

**E-A13 `fi_swap`** — `boss_nharos.vertauschung` (`background`). Telegraph `circle` r `radius` an **beiden** Spielern
(folgt ihnen, Stil `boss`, Farbe Karmesin) für `windup` s, dazu ein Knoten am Band, der zur Mitte läuft. Dann
tauschen die Spieler die Positionen (Teleport, kein Kollisionstest nötig – Zielpunkt ist immer begehbar, weil dort
eben noch ein Spieler stand). `grace` s danach erleiden beide keinen Schaden aus bereits laufenden Telegraphs.
Kein Tausch, wenn ein Spieler kampfunfähig oder verschluckt/abgetrennt ist. Solo: Tausch mit dem Spiegelpunkt.

**E-A14 `fi_overfill`** — `boss_nharos.ueberfuellung` (`background`). `windup`: Seelenenergie-Anzeige pulsiert
karmesin. Dann steigt die geteilte Seelenenergie `duration` s lang um `fillPerSec` je Sekunde (zusätzlich zu
normalen Quellen). Erreicht sie `detonateAt`: Detonation an beiden Spielern (`dmg`, 2 × `soulrot`), Energie fällt
auf `resetTo`, der Angriff endet. Jeder Seelenakt senkt die Energie wie üblich – das ist die Antwort. Endet die
Dauer ohne Detonation, bleibt die Energie, wo sie ist (Belohnung: ein voller Balken für eine Resonanz).

**E-A15 `fi_false_echo`** — `boss_nharos.falsches_echo`. `windup` (2 s): Telegraph `rect` über die ganze Arena
durch die Mitte, senkrecht zur Verbindungslinie der Spieler (stehen sie < 3 m auseinander: senkrecht zur
Blickrichtung des Bosses). Spieler auf der Linie werden zur Seite ihres größeren Abstands geschoben – stehen beide
auf derselben Seite, wird der dem Rand nähere auf die andere Seite versetzt. Dann steht `fi_finsterniswand`
`duration` s (Hindernis, blockt Projektile und Sicht; Band läuft sichtbar hindurch). Auf jeder Seite erscheint der
**Schatten des Partners**: dessen Klassenmodell in Schattenmaterial, nutzt dessen Grundangriff und Dash
(KI `assassin`-artig), LP = `shadowHpPct` × max. LP des Partners, Schaden × `shadowDmgMul` des Partners.
Nharos ist währenddessen nicht angreifbar (`bossDamageTaken 0`) und greift nicht an; `finsternispuls` pausiert.
Ende: Wand fällt nach `duration` s oder sobald beide Schatten besiegt sind. Jeder dann noch lebende Schatten
vergeht und kostet seinen Gegenspieler `survivorPenaltyPct` der max. LP. **Solo:** keine Wand nötig – der Spieler
kämpft gegen das eigene Seelenecho (gleiche Werte).

**E-A16 `fi_bond_knot`** — `boss_nharos.bandknoten` (ab Albtraum, `background`). Wie `fi_swap`, aber zeitlich an
`bandriss` gekoppelt (`syncWithStrain`): Der Tausch erfolgt exakt in dem Tick, in dem der nächste Bandmodus aktiv
wird. Löst nur aus, wenn `bandriss` gerade in seiner Ankündigung ist; sonst wartet der Cooldown.

**E-A17 `fi_heimruf`** — `boss_nharos.heimruf` (Phase V, `background`). `windup` 2 s: Ring-Telegraph auf dem ganzen
Koronaring, beide Schwellensteine flackern. Start: beide Kanalisierungen werden abgebrochen, Steine sind
`duration` s gesperrt, Balken −`barLoss`. `duration` s lang zieht ein Sog jeden Spieler mit `pullForce` m/s zur
Arenamitte (Bewegung dagegen möglich, Dash versetzt normal). Wer in die schwarze Scheibe (Pit) gerät: `dmg`,
verschwindet `discRespawnDelay` s und erscheint am nächsten freien Punkt des Rings (1 s unverwundbar). Schemen
werden nicht gezogen.

**E-A18 `fi_ring_collapse`** — `boss_nharos.ringbruch` (nur Verdammnis, `background`). Der Koronaring ist in
`segments` gleich große Bogenstücke geteilt. `windup`: `count` zufällige Stücke blinken (Telegraph als Bogen aus
`rect`-Stücken, Stil `hazard`). Dann erlöschen sie `duration` s: Fläche zählt als Pit; wer darauf steht, erleidet
`dmg` und wird zum nächsten leuchtenden Stück versetzt. Die beiden Stücke mit Schwellensteinen fallen nie
(`spareStoneSegments`); nie zwei benachbarte Stücke zugleich (der Ring bleibt begehbar zusammenhängend zwischen
den Steinen auf mindestens einer Seite). Entspricht in der Wirkung `hz_shifting_arena` des Abgrunds.

### (b) Bibliotheksmuster – Parameter, auf die sich die Daten verlassen

Allgemein: Telegraph in der Form `EnemyAttackDef.telegraph` füllt sich über `windup`; Schaden bei 100 %. Winkel in
Grad (voller Öffnungswinkel), Längen in Metern.

| Nr. | Muster | Verwendet von | Parameter und Bedeutung |
|---|---|---|---|
| E-B01 | `melee_arc` | Schemen, Stadtwache, Totenrufer, Seelenhäscher, Seelenrichter, Koloss, Nharos | `radius`, `angle`. `hits`/`hitInterval`: Mehrfachtreffer im selben Kegel. `soulDrain`: Treffer senkt die geteilte Seelenenergie um n. **Rechteck-Variante** (`telegraph: 'rect'`, `armfeger`): statt Kegel ein Rechteck `length` (entlang der Blickachse, je zur Hälfte vor und hinter dem Boss) × `width` (seitlich ab der Blickachse), auf der Seite `side` (−1 links, 1 rechts, 0 = abwechselnd, beginnend mit der Seite des Ziels); `knockback`; `exposeDuration` liest `weak_point` (E-C03) |
| E-B02 | `thrust` | Schemen, Stadtwache | `length`, `width` der Linie; `lunge`: Meter, die der Angreifer beim Stoß nach vorn rückt |
| E-B03 | `slam` | Beinpanzer, Gebeinriese, Koloss, Nharos | `radius` um den Angreifer; `atTarget = 1`: Kreis an der Zielposition bei Windup-Beginn (Nharos `gebeinsturz`) |
| E-B04 | `ground_aoe` | Priester, Nharos | `radius`, `count` Kreise, `delay` Sekunden zwischen aufeinanderfolgenden Einschlägen (0 = alle bei Windup-Ende), `spacing` Abstand der Kreise in Marschrichtung, `spread` Streuradius zufälliger Kreise, `atPlayers` n Kreise direkt unter Spielern, `march = 1` Reihe wandert vom Ursprung zum Ziel. Mit `zone`: jeder Einschlag hinterlässt die Zone (`duration` überschreibt, `maxZones` je Wirker). `anchor = n`: Ursprung ist Arena-Tag `anchor<n>`. **Schachbrett** (`checker = 1`, `tausend_haende`): Arena in Zellen `cell` × `cell` (bis `radius` um die Mitte); `waves` Wellen im Abstand `waveInterval`, Welle 1 trifft die „schwarzen“, Welle 2 die „weißen“ Felder; Telegraph `rect` je Feld |
| E-B05 | `charge` | Stadtwache (NG+), Gebeinriese, Koloss-Hälften | `length`, `width`, `speed`, `knockback`, `wallStun` (Sekunden `stun` des Angreifers bei Wandtreffer), `pullsQueue = 1`: jede gekreuzte `hz_hollow_queue` löst wie ein Dash aus |
| E-B06 | `shot` | Rippenschütze, Priester | `proj`; `speed` (überschreibt ProjectileDef nicht, dient dem Telegraph), `length`/`width` der Ziellinie |
| E-B07 | `spread` | Rippenschütze, Seelenrichter | `count` Projektile gleichmäßig über `spreadDeg`, `speed` |
| E-B08 | `ring` | Gebeinriese, Koloss, Nharos | **expandierende Ringwelle**, kein Projektilkranz: wächst von 0 auf `radius` mit `speed` m/s, Trefferbreite `width`; `count` Ringe im Abstand `interval`; `gaps` Lücken von je `gapDeg` Grad, je Ring um `rotateDeg` weitergedreht; `fromAnchor = 1` + `anchor = n`: Ursprung ist `anchor<n>`. Jeder Spieler wird je Ring höchstens einmal getroffen; Dash-Unverwundbarkeit lässt durch |
| E-B09 | `spiral` | Seelenrichter, Koloss, Nharos | `arms` Arme, je Arm `count` Projektile im Takt `interval`, Drehung `rotateDeg` je Schuss, `speed`, Gesamtdauer `duration` (Wirker steht) |
| E-B10 | `mortar` | Rippenschütze, Gebeinriese, Koloss | `count` Einschläge mit `radius`, Flugzeit `delay` (Telegraph `circle` ab Abschuss), `interval` zwischen Schüssen, `spread` Streuung um das Ziel, `aimedShots` n Schüsse exakt auf Spielerpositionen |
| E-B11 | `beam` | Seelenrichter, Nharos | `length`, `width`, `duration`, `tickInterval`; `turnRate` rad/s Nachführung (0 = starr); `targetHighestHpPct = 1`: zielt auf den Spieler mit dem höheren LP-Anteil; `sweepDeg`: schwenkt gleichmäßig über diesen Winkel; `fromAnchor`/`anchor` |
| E-B12 | `breath` | Nharos | Kegel `radius`/`angle`, `duration`, `tickInterval`, `sweepDeg` (Schwenk über die Dauer, beginnt auf der Seite des Ziels); mit `zone`: alle `zoneInterval` s eine Zone auf der Kegelachse in `zoneDistance` m |
| E-B13 | `wave` | Nharos | Wand der Breite `width` und Tiefe `depth`, läuft `length` m mit `speed`; `knockback` in Laufrichtung; `gaps` Lücken von `gapWidth` m (zufällig, nie am Rand); Start an der Arenaseite von `anchor<n>` |
| E-B14 | `trail` | Koloss-Hälften | Wirker bewegt sich `duration` s mit `speedMul` auf das Ziel zu und legt alle `interval` s die `zone` (r `radius`) ab; `maxZones`; Kontaktschaden `dmg` je Zone beim Entstehen |
| E-B15 | `pull` | Seelenhäscher, Nharos | **Hakenvariante** (mit `proj`): Projektil auf Linie `length`/`width`, Treffer zieht das Opfer `pullDistance` m zum Wirker. **Flächenvariante** (`seelensog`): Kreis `radius` (bei `atTarget = 1` am Ziel), zieht `duration` s mit `force` m/s zur Mitte, Tickschaden im `innerRadius`, einmalig `soulDrain` Seelenenergie beim Start |
| E-B16 | `push` | Beinpanzer, Nharos | Kegel `radius`/`angle` (360 = Rundum), Rückstoß `force`; `notNgPlus = 1`: in der Ewigen Finsternis nicht wählbar (E-C06) |
| E-B17 | `teleport_strike` | Seelenhäscher | Verschwindet bei Windup-Beginn, Telegraph `circle` `radius` am Ziel (`targetLowestHp = 1`: Spieler mit geringerem LP-Anteil), erscheint bei 100 % und trifft. `soulSteal` Seelenenergie bei Treffer. `punishWindow`/`punishStun`: Trifft ihn binnen `punishWindow` s nach der Landung der **andere** Spieler (solo: irgendein Treffer), ist er `punishStun` s betäubt |
| E-B18 | `summon` | Seelenrichter, Nharos | `summon` = EnemyDef-id; `count` (im Koop `countCoop`), nie mehr als `maxAlive` aus diesem Angriff, Erscheinen im Ring `spawnRadius` um den Wirker (0 = auf dem begehbaren Ring der Arena), `spawnDelay` mit Telegraph `circle`. `soulOnKill`: jeder so beschworene Gegner gibt beim Tod n Seelenenergie. `tethered = 1`: je zwei werden mit Kette (`tetherLength`) verbunden, die Kette schadet bei Berührung mit `tetherDmg`; `pairRevive` s nach dem Tod des ersten steht er wieder auf, wenn der zweite noch lebt. `targetStones = 1`: Ziel der Beschworenen ist der nächste kanalisierende Spieler |
| E-B19 | `buff_allies` | Klageglocke | Verbündete in `radius`: `haste = 1`, `enrage = 1` für `duration` s; `chainAttackDelay`: danach folgt verpflichtend `zweiter_schlag` (E-A04) |
| E-B20 | `shield_allies` | Beinpanzer | Verbündete in `radius` erhalten Schild über `shieldPct` ihrer max. LP für `duration` s; `includeSelf` |
| E-B21 | `mark_target` | Totenrufer, Seelenrichter | Markiert einen Spieler (`status` = `mark`). Mit `delay`/`radius`: Marker-Kreis folgt dem Spieler, rastet `lockTime` s vor dem Einschlag ein, Einschlag nach `delay` s (`dmg`). `alternateTarget`: wechselt das Ziel je Einsatz; `allPlayers`: beide zugleich. `focusTag = 1` (ohne Schaden): alle Gegner mit Tag `queue_spawn` bevorzugen `duration` s das markierte Ziel |
| E-B22 | `sweep` | Seelenrichter | rotierender Strahl `length` × `width`, überstreicht `arcDeg` in `duration` s; `direction` 0 = zufällig, 1/−1 = im/gegen den Uhrzeigersinn; Start 90° neben dem Ziel; Telegraph zeigt die Startlinie und einen Richtungspfeil |
| E-B23 | `enrage` | Wächter, Nharos | dauerhafter Selbst-Buff: Schaden × `dmgMul`, Tempo × `speedMul`, Cooldowns × `cooldownMul`. Wird nie aus der Rotation gewählt, sondern von `enrageAfter` bzw. `fi_draengen` ausgelöst (E-C13, E-C14) |
| E-B24 | `burst` | Rippenschütze (NG+) | `count` Schüsse im Takt `interval`, `jitter` Grad Streuung, `retarget = 1`: jeder zielt neu |
| E-B25 | `line` | Gebeinriese (NG+) | `arms` Linien der Länge `length` und Breite `width`, `delay` s angekündigt; `waves` Durchgänge im Abstand `waveInterval`, je um `rotateEach` Grad gedreht |

#### Neue Angriffe gewöhnlicher Gegner

Nur in der Ewigen Finsternis (`ngPlus`), Muster der Bibliothek (`docs/ENEMY_GUIDE.md` §3).

| Gegner | Angriff | Muster | Was sich ändert |
|---|---|---|---|
| Hohle Stadtwache | `wachwechsel` „Wachwechsel“ | `charge` | stürmt aus der Formation |
| Rippenschütze | `pfeilkette` „Pfeilkette“ | `burst` | vier Pfeile nacheinander (`interval` s, `jitter` Grad Streuung, `retarget` = jeder zielt neu) |
| Gebeinriese | `grabreihe` „Grabreihe“ | `line` | zwei Bodenlinien, dann zwei quer dazu (`arms`, `waves`, `waveInterval`, `rotateEach`, `delay`) |

`initialCd` = s bis zur ersten Verfügbarkeit nach dem Erscheinen. Alle Ansagen dauern mindestens 0,75 s; geprüft in `tests/unit/sim/ai/ngplus.test.ts`.

### (c) Boss-Mechaniken

Zahlen: `FI_MECHANICS` in `mechanics.ts` (Schlüssel Boss + Mechanik); steht dort ein `attack`, gelten zusätzlich
dessen `params`.

**E-C01 `fi_fuersprache`** (Seelenrichter, Phase 2; Angriff `fuersprache`, Muster E-A05). Der Verurteilte steht im
Richtkreis, über ihm läuft ein 8-s-Zähler. **Koop:** Steht der Partner insgesamt `standTime` s (nicht am Stück)
mit im Kreis, ist das Urteil aufgehoben: `mark` entfernt (`successCleansesMark`), Richter taumelt `staggerDuration` s (`stunned`, erleidet
+`staggerDamageTaken` Schaden, alle Angriffe abgebrochen). Läuft der Zähler ab: der Verurteilte wird
**kampfunfähig** (`failDowns`; kein Soforttod – Wiederbelebung normal möglich). **Solo:** ein Seelenecho im Kreis
zählt als Partner (`echoStandTime`). Frühestens alle `minInterval` s. arenaState: keiner.

**E-C02 `fi_waagschalen`** (Seelenrichter, Phase 2). Mit `arenaState: 'verdict'` werden `plates` (2) Platten (`plate`, Tags
`plate1`/`plate2`, r `plateRadius`) aktiv. Stehen beide Spieler `holdTime` s je auf einer Platte **und** liegen ihre
LP-Anteile höchstens `hpTolerance` auseinander, ist `urteilsstrahl` für `silenceDuration` s gesperrt (läuft er
gerade, bricht er ab); Platten sinken und sind `rearmDelay` s inaktiv. **Solo:** Seelenecho auf der zweiten Platte
(das Echo hat den LP-Anteil des Spielers zum Zeitpunkt des Setzens).

**E-C03 `weak_point`** (Knochenkoloss, Phase 1; wiederverwendet). Grundzustand: Koloss erleidet nur
× `damageTakenClosed` Schaden (Kerne außer Reichweite, Trefferzahl grau). Nach jedem `armfeger` liegen die
`points` Laternenkerne (Trefferkreise r `pointRadius` an den Schultern, links/rechts der Blickachse) für
`armfeger.params.exposeDuration` s am Boden: Schaden, dessen Trefferpunkt/-fläche einen Kern berührt,
× `damageTakenOpen`; Nahkämpfer erreichen sie aus ≤ `reach` m. HUD: Kerne leuchten koronagold, Bossleiste zeigt
„verwundbar“. Kein Koop-Zwang.

**E-C04 `arena_hazard_cycle`** (Knochenkoloss, beide Phasen; wiederverwendet). Löst in der Arena alle `period` s
(erstmals nach `firstDelay`) die Gefahr `refs.hazard` (`hz_eclipse_pulse`) mit `warn` s Vorwarnung aus – sicher
≤ 6 m beim Partner oder im Licht der vier Laternenpfähle. **Solo:** Laterne oder Seelenecho.

**E-C05 `fi_koloss_split`** (Knochenkoloss, Phase 2). Beim Phasenwechsel (`fi_koloss_split_enter`, E-C15) wird der
Koloss durch `halves` Hälften ersetzt: gleiche BossDef, Maßstab × `halfScale`, Radius `halfRadius`, je die Hälfte
der verbleibenden LP, Erscheinen `spawnDistance` m links/rechts (Tags `half1`/`half2`); in der Mitte bleibt
`fi_verderbnis_gross`. Jede Hälfte hat eigene Cooldowns; die Bossleiste zeigt zwei Balken. Fällt eine Hälfte, liegt
sie als Gebeinhaufen; ein Zähler läuft: **Koop** `killWindowCoop` s, **Solo** `killWindowSolo` s. Fällt die zweite
rechtzeitig → Sieg. Sonst: Zusammensetzen (`reassembleTime` s, beide unverwundbar, Rückstoß
`reassembleKnockback`, neues Becken), danach stehen wieder zwei Hälften mit zusammen `reassembleHpPct` der
max. LP. Beliebig oft wiederholbar. `enrageAfter` läuft weiter.

**E-C06 `fi_legende`** (Nharos I). Erzählregel: In Phase I spricht er nicht. In der Ewigen Finsternis
(`suppressRoarInNgPlus`) ist `bruellen` nicht wählbar (siehe `notNgPlus`), stattdessen erscheint zu Kampfbeginn die
Zeile aus `dlg_boss_nharos_pre_ng`; das Musikstück bleibt.

**E-C07 `fi_draengen`** (Nharos I–IV, weiche Raserei). Summiert die Kampfzeit der Phasen 1 bis `lastPhase`
(Übergänge zählen nicht: `pauseInTransitions`). Nach `after` s führt Nharos einmal `draengen` aus (Muster `enrage`). Mit Eintritt in
Phase V erlischt der Buff – dort gibt es keine Raserei (Vorgabe: Halten, kein Wettlauf).

**E-C08 `arena_hazard_cycle`** (Nharos II; wiederverwendet). `arenaState: 'faces'`: alle `period` s kündigen sich
`count` Flecken an (`warn` s, Telegraph `circle` r 3,2 m, Stil `hazard`), dann entsteht dort je eine Zone
`fi_verderbnis_gross`. Höchstens `maxActive` gleichzeitig; nie näher als `minDistanceToAnchor` an einem Anker-Tag
(der Fluchtpunkt beim Finsternispuls bleibt frei); bevorzugt unter Spielern (1 von `count`).

**E-C09 `fi_kettenanker`** (Nharos III). Mit `arenaState: 'chains'` werden die `anchors` (6) Props `fi_chain_anchor` an
`anchor1…6` angreifbar: LP je `anchorHpPct` × Boss-max-LP (skaliert wie der Boss), Radius `anchorRadius`,
Ziel für Auto-Zielen wie ein Gegner. Tabelle `NHAROS_ANCHORS`: Anker n ↔ `siegelecho_*` ↔ Entscheidungsflag.
Die sechs Echos (Daten in `nharos_attacks.ts`; Ursprung ist jeweils der Anker `params.anchor`):

| Anker | Träger | Angriff | Muster | Besonderheit |
|---|---|---|---|---|
| 1 | Urdan | `siegelecho_urdan` (Wurzelgriff) | `ground_aoe` | fünf Kreise, zwei unter den Spielern, `root` |
| 2 | Malgrath | `siegelecho_malgrath` (Feuersäulen) | `ground_aoe` + Zone `fi_echo_feuersaeule` | Reihe marschiert vom Anker zum Ziel, `burn` |
| 3 | Oswin | `siegelecho_oswin` (Flutwelle) | `wave` | Wand von der Ankerseite, eine Lücke, `wet` |
| 4 | Ylvara | `siegelecho_ylvara` (Gefrierblick) | `beam` | schwenkt 70° vom Anker aus, `chill` je Tick |
| 5 | Merek | `siegelecho_merek` (Treibsand) | `ground_aoe` + Zone `fi_echo_treibsand` | zwei Felder unter den Spielern, Tag `quicksand` |
| 6 | Sereth | `siegelecho_sereth` (Klangring) | `ring` | zwei geschlossene Ringe vom Anker, `silence` |

Regeln: (1) Ein `siegelecho_*` ist nur wählbar, solange sein Anker steht. (2) Fällt ein Anker: Kette reißt,
Nharos verliert `bossHpLossPct` seiner max. LP, das Echo entfällt, der Anker ist danach **kein** sicherer Ort mehr.
(3) Ist das Flag `freedByFlag` im Kampagnenstand gesetzt, ist der Anker von Beginn an gelöst – er zählt als
gefallen (`preFreedCountsAsBroken`: der LP-Abzug erfolgt beim Eintritt in Phase III). Das Skript braucht dafür die Flags des Hosts (BossDef kennt keine Bedingungen).
(4) `anchor7` (leer, `emptyAnchor`) ist unzerstörbar und beim Finsternispuls immer sicher (`safeRadius`). (5) Sind alle sechs
gelöst, bleiben in III nur `chorwelle`, `seelensog`, `tausend_haende`, `kettenpeitsche`.

**E-C10 `soul_tether`** (Nharos IV; wiederverwendet). Das Seelenband zwischen den Spielern (`betweenPlayers`) wird für die ganze
Phase sichtbar und **karmesin statt cyan** (`crimson`); es ist Träger aller Band-Ankündigungen (E-A12 bis E-A16).
Eigenschaden macht die Mechanik nicht – den steuert `bandriss`. **Solo** (`soloEcho`): Das Band führt zu einem
Seelenecho, das stets am **Spiegelpunkt** des Spielers bezogen auf die Arenamitte steht (Abstand = 2 × Abstand zur
Mitte); alle Bandregeln gelten gegen diesen Punkt.

**E-C11 `fi_geliehener_funke`** (Nharos IV). Solange das Band karmesin ist, kostet eine Wiederbelebung
`sparkCost` Seelenfunken (also keinen), heilt Nharos aber um `healBossPct` seiner max. LP (nie über `healCapPct`, die Schwelle der Phase).
Solo (`soloLastSpark`): gilt für den „Letzten Funken“ – er wird nicht verbraucht, heilt Nharos aber ebenso.

**E-C12 `rune_channel`** (Nharos V; wiederverwendet) **+ E-C13 `fi_tuer_halten`** – Koop-Pflichtmechanik „Die Tür
halten“. `arenaState: 'corona'`: `stones` (2) Schwellensteine (`rune_stone`, Tags `rune1`/`rune2`) liegen einander auf dem
Koronaring gegenüber. Kanalisieren: Interaktion halten, verwurzelt (`rooted`); Schaden unterbricht **nicht**
(`damageInterrupts 0`). Der Halte-Balken (Bossleiste wird zum Balken 0–100 %) füllt sich nur, solange **beide**
Steine gehalten werden (`needsBoth`) – voll nach `holdTime` s reiner Haltezeit. Sonst sinkt er um `decayPerSec` (ab Albtraum
`decayPerSecAlbtraum`). Jeder Treffer auf einen Kanalisierenden senkt ihn um `lossPerHit` (höchstens
`maxLossPerSec`). Ein gehaltener Stein ist Licht (`stoneLightRadius`). Nharos ist unverwundbar (`bossInvulnerable`) und greift nicht
gezielt an; `heimruf` unterbricht beide. Balken voll → Kampfende, `cs_boss_nharos_death`. **Solo:** Seelenecho
hält den zweiten Stein je `soloEchoDuration` s und muss erneuert werden. **NG+** (`ngPlusResonance`): Bei vollem
Balken bleibt er stehen, bis beide innerhalb `resonanceWindow` s ihren Seelenakt auslösen (Resonanz); solo genügt
der eigene Seelenakt.

**E-C14 `enrageAfter` der Wächter.** Nach `enrageAfter` s führt der Wächter seinen Angriff mit Muster `enrage` aus
(`vertagt` bzw. `aufbaeumen`); beim Koloss erhalten ihn beide Hälften.

**E-C15 Phasen-Skripte** (`onEnter.script`, laufen während der unverwundbaren Übergangszeit `onEnter.duration`):

| Skript | Wirkung |
|---|---|
| `fi_koloss_split_enter` | Koloss sackt zusammen, wird entfernt, zwei Hälften entstehen (E-C05) |
| `fi_nharos_mask_falls` | Modellform II (Wand aus Gesichtern); alle Zonen der Phase I bleiben |
| `fi_nharos_chains_taut` | Modellform III; Nharos wird in die Arenamitte gezogen und ist dort **ortsfest**; Ketten zu den Ankern erscheinen; vorab gelöste Anker fallen sichtbar |
| `fi_nharos_take_shapes` | Modellform IV (zwei Schattengestalten in den Silhouetten der Spieler); alle Ketten und Verderbniszonen verschwinden; Band wird karmesin |
| `fi_nharos_floor_falls` | nach `cs_boss_nharos_schwelle`: Kacheln mit Mittelpunktabstand < 17 m werden Pit, Anker verschwinden, Spieler stehen bei `anchor7` auf dem Ring, Schwellensteine erscheinen; Modellform V (Tür) über der Scheibe; alle Schemen und Zonen entfernt |

Die Kachel- und Modellwechsel müssen als Ereignis beim Client ankommen (`RoomLayout` ist statisch).

### (d) Gefahren-Skripte, Prop-Rollen, Tags, Flags

**E-D01 `fi_corruption_pool`** (`hz_corruption_pool`). Kreis mit Startradius `radius`. Alle `tickInterval` s:
Spieler im Becken erleiden `dmgPctMaxHp` ihrer max. LP als `shadow` und `statusStacks` × `soulrot`
(`statusDuration`; aus dieser Quelle nie mehr als 2 Stapel = Heilung −50 %). Stirbt ein Gegner im Becken:
Radius +`growPerDeath` bis `maxRadius`. Liegt der Mittelpunkt im Licht (`lightRadius`): Radius −`shrinkPerSec`/s
bis `minRadius`; mit `vanishBelowMin` verschwindet es dann. Zonen mit Tag `corruption` wachsen und schrumpfen genauso (E-D09); Schaden und Status
kommen dort aus dem `enemyTick` der Zone.

**E-D02 `fi_eclipse_pulse`** (`hz_eclipse_pulse`, raumweit, keine eigene Fläche). Erster Puls nach `firstDelay` s
Kampf, danach alle `periodMin`–`periodMax` s (Rng). `warn` s Ankündigung: Koronaring schließt sich über den Raum,
Wetter `black_sun` flackert im Takt, Audio-Ansage. Einschlag: jeder Spieler erleidet `dmgPctMaxHp` seiner max. LP
+ `statusStacks` × `voidtouched`, außer er steht ≤ `partnerRadius` beim (lebenden, nicht kampfunfähigen) Partner
oder im Licht (`lightRadius`). Ist der Partner kampfunfähig, zählt er **nicht**. Solo: `soloEchoCounts` – das eigene
Seelenecho zählt als Partner. `pauseWhenCleared`: kein Puls in geräumten Räumen.

**E-D03 `fi_soul_drain`** (`hz_soul_drain`). Kreis `radius`. Je Spieler darin sinkt die geteilte Seelenenergie um
`drainPerSec`/s (nicht unter `minEnergy`). Solange mindestens ein Spieler darin steht **und** dabei Energie
abfließt, erhalten Gegner in `enemyBuffRadius` um den Mittelpunkt `enrage` (alle `tickInterval` s für
`enrageDuration` s aufgefrischt). Ohne Energie kein Buff.

**E-D04 `fi_hollow_queue`** (`hz_hollow_queue`, `HazardInst.shape: 'rect'`, `dir` = Laufrichtung). Entlang der
Längsachse stehen Bürger (`fi_hollow_citizen`) im Abstand `spacing`; sie rücken mit `shuffleSpeed` m/s vor und
werden am Ende hinten wieder angefügt (Endlosschleife). Sie blocken Bewegung (r `citizenRadius`), nehmen keinen
Schaden, sind keine Ziele. Auslöser: (a) `triggerAoe` – ein Spielertreffer mit Tag `aoe`, dessen Fläche mindestens
einen Bürger enthält; (b) `triggerDash` – ein Spieler-Dash kreuzt die Reihe; (c) `charge` mit `pullsQueue`;
(d) `fi_roll_call`. Folge bei (a)–(c): `pullMin`–`pullMax` Bürger nahe dem Auslösepunkt werden nach `spawnDelay` s
zu `fi_schemen` (Stufe des Raums, zählen **nicht** zum Raumabschluss-Budget, geben halbe XP). Danach
`triggerCooldown` s Sperre. Die Reihe schrumpft nie unter `minRemaining`. Einzelziel-Treffer und Projektile ohne
`aoe` gehen wirkungslos hindurch.

**E-D05 `random_strike`** (`hz_seal_fracture`; generisches Skript). `shape = 1`: Linie `length` × `width` mit
zufälliger Richtung; mit `aimAtPlayerChance` läuft sie durch die Position eines Spielers. Intervall =
max(`minInterval`, `interval` + `intervalPerEnemy` × lebende Gegner). `warn` s goldene Risslinie (Telegraph `rect`,
Stil `hazard`), dann Aufbruch: `dmgPctMaxHp` als `soul`. Höchstens `maxSimultaneous` zugleich. Trifft keine Gegner.

**E-D06 Prop-Rolle `fi_lantern_post`.** Zustand brennt/erloschen (`FI_PROP_RULES.lantern`, startet brennend).
Brennend: `LightInst` Koronagold, Licht für alle Regeln oben. Löschen: `fi_klageglocke` (Aura
`extinguishRadius`, nach `extinguishDelay` s in Reichweite), `laternenraub`. Neu entzünden: Spieler-Interaktion,
`relightHoldTime` s halten, Reichweite `relightRange` (Schaden unterbricht). Der Zustand muss im Snapshot stehen.

**E-D07 Prop-Rolle `fi_bone_pile`.** Quelle für `fi_roll_call`; jeder Ruf kostet `callDamagePct` seiner LP.

**E-D08 Prop-Rolle `fi_chain_anchor`.** In normalen Räumen Kulisse; in `arena_nharos` siehe E-C09.

**E-D09 Zonen-Tag `corruption`** – wie E-D01 (schrumpft im Licht, wächst bei Gegnertod darin, Laufzeit bleibt).
**E-D10 Tag `obstacle`** – blockt Bewegung von Spielern und Gegnern, solange die Zone existiert; mit
`blocks_projectiles` auch Projektile und Sicht. **E-D11 Tag `quicksand`** – zieht wie `Tile.Sand` zur Mitte
(1,5 m/s). **E-D12 Tag `coop_soak`** – reine Geometrie für Mechaniken (kein Tick).

**E-D13 Bundle-Flag `fi_own_light`** (`boon_fi_eigenes_licht`): Träger ist eine Lichtquelle mit 4 m Radius.
**E-D14 `fi_mod_deep_sun`** (`mod_fi_tiefe_sonne`): `hz_eclipse_pulse` in jedem Kampfraum jeder Region
(`allRegions`), Periode × `periodMul`; Laternenpfahl-Dichte × `lanternDensityMul`, aber mindestens
`guaranteedLanterns` je Kampfraum (außerhalb der Finsternis wird `fi_lantern_post` dafür eingestreut). Stehenbleiben
genügt nicht: Allein erscheint das Seelenecho `soloEchoDist` (9) m entfernt am Ende eines freien Weges statt dort, wo
der Spieler stand, und jeder Laternenpfahl, in dessen
Reichweite jemand verschont wurde, bleibt `spentLanternTime` (26) s dunkel (alle, sonst wäre die Mitte zwischen zweien sicher).
**E-D15 `fi_mod_hungry_threshold`** (`mod_fi_hungrige_schwelle`): im Kampf Seelenenergie −`drainPerSec`/s; steht
sie auf 0 (`enrageAtZero`), erhalten alle Gegner im Raum `enrage` für `enrageDuration` s, erneute Prüfung alle `recheckInterval` s.

**E-D16 Prop-Effekte.** `fi_corona_shard`: `soulEnergy +10` beim Zerstören. `fi_void_growth`: hinterlässt
`fi_verderbnis_rest` (r 2 m, 8 s). `EffectOp` auf Props hat keinen Besitzer – `zone`-Schaden skaliert dort mit
dem Gegnerschaden der Raumstufe.

### (e) KI – Zusätze je Gegner (über den Archetyp hinaus)

Für alle: `aggroRange` = Entfernung, ab der der Gegner ein Ziel aufnimmt; `attackRange` = Abstand, den Nahkämpfer
zum Ziel suchen. Alles Weitere steht je Gegner in der Tabelle.

| Nr. | Gegner | Archetyp | `ai.params` und Sonderverhalten |
|---|---|---|---|
| E-E01 | `fi_schemen` | chaser | `surround`: verteilen sich um das Ziel. Im Licht (`lanternRadius`) Tempo × (1 − `lanternSlow`). Tag `queue_spawn`: folgt `namen_verlesen`. Treffer von `griff` senkt Seelenenergie (`soulDrain`) |
| E-E02 | `fi_stadtwache` | chaser | `saluteOnAggro`: `salut` vor dem ersten Angriff. `slowVulnerability`: Dauer von `slow`/`chill` auf ihr +50 % |
| E-E03 | `fi_beinpanzer` | guardian | hält sich ≤ `guardRadius` beim nächsten Fernkämpfer/Beschwörer. Dreht mit `turnRate` rad/s. Treffer aus dem Frontkegel `blockAngle` × (1 − `frontalBlock`). Schildbruch: physischer Schaden ≥ `shieldBreakPct` seiner max. LP binnen `shieldBreakWindow` s in den Frontkegel → Block für `shieldBrokenDuration` s aus, Schild-Mesh ausgeblendet |
| E-E04 | `fi_rippenschuetze` | kiter | `preferredRange`; weicht erst unter `retreatRange` und nur mit `retreatSpeedMul`; `strafe 0`, `dodge 0` – weicht Projektilen nie aus |
| E-E05 | `fi_finsternispriester` | caster | `interruptible`: Stun/Rückstoß/Stille brechen den Windup ab (Cooldown läuft). Im Licht Windups × `lanternCastMul`. Höchstens `maxZones` eigene Becken |
| E-E06 | `fi_totenrufer` | summoner | `seekSource`: läuft in `sourceSearchRadius` an die nächste Reihe/den nächsten Haufen, sonst `hideDistance` hinter Verbündeten. Ohne Quelle im Raum: flieht (`retreatRange`) und nutzt nur Nahkampf/Markierung |
| E-E07 | `fi_seelenhaescher` | assassin | Ziel immer der Spieler mit geringerem LP-Anteil (`targetLowestHp`). `openFromStealth`: beginnt getarnt. Nach `hakensprung` + einem `doppelschnitt` löst er sich `disengageTime` s auf `disengageRange`. `lanternReveal`: im Licht nie getarnt |
| E-E08 | `fi_gebeinriese` | charger | `sturmlauf` erst ab `chargeMinRange`; `turnRate` begrenzt (nach dem Sturmlauf 1,4 s Rücken frei). Treffer in den Rückenkegel `backAngle` × `backCritMul` (kritische Zone, eigene Trefferzahl-Farbe) |
| E-E09 | `fi_klageglocke` | support | schwebt (`flying`), hält `keepDistance` zu Spielern, bleibt bei Verbündeten (`followAllies`). Löscht Laternenpfähle (`extinguishRadius`, `extinguishDelay`) und steuert sie gezielt an, wenn kein Spieler ≤ 8 m ist. Reihenfolge fest: `erster_schlag` → 4 s → `zweiter_schlag` |
| E-E10 | `fi_mb_seelenrichter` | boss | schwebt (`hover`), hält `preferredRange`; kehrt nach `federhieb` auf Distanz zurück. `globalCooldown` zwischen Angriffen. Während `fuersprache` läuft: kein `urteilsstrahl`, kein `kreuzverhoer` |
| E-E11 | `fi_mb_knochenkoloss` | boss | Phase 1 fast ortsfest (`speed 2`), dreht mit `turnRate`; `armfeger` spätestens jeder `armfegerEvery`-te Angriff (sonst kein Schadensfenster). Hälften: je eigene KI-Instanz, bevorzugen verschiedene Spieler |
| E-E12 | `boss_nharos` | boss | I: verfolgt; `verschlingen` im Solo nie auf einen Spieler unter `devourMinHpSolo` LP-Anteil. II: zieht sich nach `leerenatem` zur Mitte. III: ortsfest in der Mitte. IV: die zwei Gestalten sind **eine** Entität (ein LP-Balken); Position = Mittelpunkt, je Gestalt 4 m Richtung „ihres“ Spielers versetzt. V: kein Ziel, unverwundbar |

### (f) Raumgenerator `gen_finsternis`

Grundregeln für alle Themen: Kachel 1 m; Räume 36×24 bis 52×40. Themen je Etappe: `FI_THEMES_BY_STAGE`
(Etappe 1: Gassen, Richthof · 2: Gassen, Knochenfeld, Sonnenhof · 3: Knochenfeld, Sonnenhof, Schwelle).
Gefahren je Kampfraum: 1–2 aus der Themenliste, ab Etappe 2 bis zu 3. Wo `hz_eclipse_pulse` aktiv ist, steht von
**jedem** begehbaren Punkt aus ein `fi_lantern_post` in ≤ 14 m (Etappe 3: ≤ 18 m). Reihen (`hz_hollow_queue`)
zeigen mit `dir` immer zur Ausgangstür – die Schlange weist den Weg. `darkness` 0,35 als Grundwert (dunkelstes
Gebiet), `LightInst` an Laternen (0xd9b36a, Intensität 1,4, r 6, flicker 0,1), Kohlebecken (0xc2263a, 0,8, r 4),
Kerzenfeldern (0xd9b36a, 0,4, r 2). Wetter: `black_sun` (Standard), `ash_of_souls` (Knochenfeld, Schwelle),
`silence` (Rast/Händler vor dem Finale, Wächter- und Bossraum vor Kampfbeginn).

**E-F01 `fi_auren_gassen`** (44–52 × 24–32). Grammatik: 2–3 parallele Gassen (Breite 5–7, `Floor`), verbunden durch
1–3 Quergassen (Breite 4); dazwischen Häuserblöcke als `Wall` (6–12 m), Fassaden als `fi_house_front` an den
Blockkanten. Hauptgasse mit `FloorAlt` (Pflasterband) vom Eingang zum Ausgang. Variante „Markt“ (30 %): elliptischer
Platz 20×14 in der Mitte mit `fi_fountain_black`. Keine Pits, kein Wasser. Gefahren: `hz_hollow_queue` (1–2, Länge
8–14 m, auf der Hauptgasse, lässt 2,5 m Durchgang), `hz_eclipse_pulse`, ab Etappe 2 `hz_soul_drain` an
Kreuzungen. Props: `fi_market_stall`, `fi_cart`, `fi_bread_stall` (genau einer je Raum, mit einzelnem
`fi_hollow_citizen` dahinter), `fi_banner_black_sun`, `fi_candle_field`, `fi_lantern_post` an Kreuzungen,
`fi_statue_headless`, `fi_sun_dial` (Markt). Gegner erscheinen aus Quergassen, nie hinter einer Reihe.

**E-F02 `fi_richthof`** (48–52 × 18–24). Grammatik: lange Halle, Achse Eingang → Ausgang; zwei Säulenreihen
(`Wall`-Pfeiler 2×2 alle 8 m), `FloorAlt`-Läufer auf der Achse; 30 % zweischiffig mit Trennwand und drei
Durchgängen. `fi_register_shelf` (hoch) bildet quer stehende Gassen mit versetzten Lücken – lange Sichtachsen
längs, Deckung quer. Kopfende: `fi_judge_desk`. `Cracked`: einzelne Felder vor Regalen (darunter Pit,
Aktenkeller, max. 6 je Raum). Gefahren: `hz_seal_fracture` (Linien bevorzugt längs der Achse), kurze
`hz_hollow_queue` (6–8 m) „vor dem Schalter“, `hz_eclipse_pulse` (Laternen an den Pfeilern). Props:
`fi_statue_sun`, `fi_cracked_bell`, `fi_banner_black_sun`, `fi_candle_field`.

**E-F03 `fi_knochenfeld`** (40–48 × 32–40). Grammatik: offener Platz mit unregelmäßigem Rand (Rauschen, `Wall` =
Gebeinwälle); 2–4 Gebeingruben als `Pit` (3–6 m, organisch), darüber 0–2 `Bridge` (Rippenstege, Breite 2) und
Ränder aus `Cracked`; `FloorAlt` = festgetretene Pfade zwischen Haufen. Gefahren: `hz_corruption_pool` (2–4, nie
auf Spawns, mind. 5 m voneinander), `hz_soul_drain` (1–2, gern zwischen Becken), `hz_eclipse_pulse` mit nur
2 Laternen (bewusst knapp), `hz_seal_fracture` ab Etappe 3. Props: `fi_bone_pile` (4–8, in Gruppen – Quellen für
Totenrufer), `fi_bone_arch`, `fi_void_growth` (an Beckenrändern), `fi_corona_shard` (1–2), `fi_cracked_bell`,
`fi_statue_headless`. Wetter `ash_of_souls`.

**E-F04 `fi_sonnenhof`** (40×40 oder 48×32). Grammatik: streng symmetrisch. Variante A „Ritualhof“: Achteck/Kreis
r 15–18, Ring aus `FloorAlt` (Goldeinlage) bei r 10–12, außen `Wall`; 7 `fi_chain_anchor` als Kulisse auf dem Ring
(einer ohne Kette). Variante B „Galerie“: Rechteck mit zwei schwarzen Spiegelbecken (`Water`, 4×10, macht `wet`)
und Kolonnaden. An den Rändern 1–3 Siegelrisse als schmale `Pit`-Streifen (Breite 1, Länge 6–10) – einzige Abgründe.
Gefahren: `hz_seal_fracture` (Standard), `hz_eclipse_pulse` (4 Laternen symmetrisch), `hz_hollow_queue` (eine Reihe
quer durch den Hof zur Tür), `hz_corruption_pool` (0–2). Props: `fi_ritual_brazier`, `fi_statue_sun`,
`fi_sun_dial`, `fi_gate_palace` (hinter dem Ausgang), `fi_banner_black_sun`, `fi_corona_shard`.

**E-F05 `fi_schwelle`** (nur Etappe 3; 36–48 × 28–36). Grammatik: keine Wände – Inseln aus `FloorAlt`
(Koronabahnen, 8–14 m) über `Pit` (Leere), verbunden durch `Bridge` (Lichtstege, Breite 3; je Raum höchstens zwei
davon als `Cracked`-Stege, nie der einzige Weg). Raumrand = `Pit`. Hauptinsel mind. 16×12 für den Kampf. Gefahren:
alle fünf möglich, höchstens 3 je Raum; `hz_hollow_queue` läuft über einen Steg auf eine türförmige Silhouette am
Raumrand zu; `hz_corruption_pool` nur auf Inseln ≥ 10 m. Props sparsam: `fi_lantern_post` (je Insel einer),
`fi_corona_shard`, `fi_chain_anchor` (im Leeren treibend, Kulisse), `fi_candle_field`, `fi_void_growth`.
`darkness` 0,5; Wetter `ash_of_souls`. Gegner erscheinen aus dem Boden (`spawn`), nie auf Stegen.

**E-F06 Raumtypen – besondere Inszenierung**

| Raumtyp | Inszenierung |
|---|---|
| `start` | kleines Stück Gasse/Steg (24×16), ein `fi_lantern_post`, keine Gefahr; eine Reihe zieht am Rand vorbei |
| `combat` | wie Thema; 2–3 Wellen; Totenrufer nur in Räumen mit Reihe oder ≥ 2 Gebeinhaufen; Klageglocke nur in Räumen mit Laternen |
| `elite` | Thema + garantiert `hz_eclipse_pulse`; Elite steht am `fi_sun_dial` bzw. `fi_ritual_brazier` |
| `treasure` | Truhe am Ende einer Reihe – wer hindurchdasht, weckt Schemen; `fi_corona_shard` ×2 |
| `merchant` | Marktplatz ohne Gefahren, Wetter `silence`; Händler steht an einem **echten** Stand zwischen `fi_bread_stall`s |
| `event` | Thema ohne Gegner; `altar`/`npc_spot` im Laternenlicht |
| `shrine` | Sonnenstatue (`fi_statue_sun`), Schrein davor, vier Kerzenfelder |
| `secret` | Aktenkeller (Richthof) bzw. Hinterhof (Gassen), 16×12, hinter `secret_wall` |
| `challenge` | runder Hof r 14, Finsternispuls mit **einer** Laterne in der Mitte, Wellen von außen |
| `rest` | `campfire_rest` als Laternenkreis (drei Pfähle), keine Finsternis-Effekte, Wetter `silence` |
| `puzzle` | Doppel-Druckplatten links/rechts einer Reihe: beide Platten halten, ohne die Reihe zu stören; Solo: Seelenecho |
| `story` | Staging laut Bibel: `city_square` (Gassen-Markt, Bäckerstand im Zentrum), `court_hall` (Richthof, offenes Buch auf `fi_judge_desk`), `ritual_court` (Sonnenhof A), `vision` (Schwelle, leer, `darkness` 0), `threshold` (Sonnenhof A, Tag `anchor7` mit `npc_spot`), `threshold_open` = `arena_nharos` im Zustand `corona` nach dem Kampf |
| `miniboss` / `boss` | Arenen unten; davor immer `rest` oder `merchant` |

**E-F07 `arena_seelenrichter`** (36×26, Rechteck; Thema Richthof). Wände ringsum, `fi_register_shelf` an den
Längswänden (hoch, nur Kulisse am Rand), vier Pfeiler (`Wall` 2×2) im Rechteck 16×10 um die Mitte als Deckung
gegen `urteilsstrahl`. Tags: `center` (18,13), `boss` (18,6) vor dem `fi_judge_desk` am Nordende, `plate1` (9,13),
`plate2` (27,13), Spawns (16,22)/(20,22). Zwei `fi_lantern_post` in den Südecken (machen `vollstrecker`
sichtbar). Zustände: `session` – Läufer (`FloorAlt`) auf der Achse, Platten liegen flach und dunkel; `verdict` –
Platten heben sich und leuchten gold (`plate` aktiv), Läufer wird zu Siegellinien (kosmetisch), Rim-Licht Karmesin
+30 %. Musik `music_boss_seelenrichter_p1/_p2`. Vor dem Kampf `dlg_mb_seelenrichter`.

**E-F08 `arena_knochenkoloss`** (40×34, Oval; Thema Knochenfeld vor dem Palasttor). Rand aus Gebeinwällen (`Wall`),
`fi_gate_palace` im Norden (Kulisse). Keine Pits. Tags: `center` (20,17), `boss` (20,14), `lantern1…4` (Diagonalen,
11 m von der Mitte) mit je einem `fi_lantern_post`, `half1` (13,17), `half2` (27,17), Spawns (18,30)/(22,30).
8 `fi_bone_pile` am Rand (zerstörbar, Deckung gegen `knochenregen` gibt es bewusst nicht). Zustände: `rising` –
Normalzustand; `split` – in der Mitte bleibt `fi_verderbnis_gross`, das Palasttor öffnet sich einen Spalt
(Koronalicht fällt als goldener Streifen bis zur Mitte: kosmetisch). Kein Dialog, **keine Chorstimme** im ganzen
Kampf. Musik `_p1/_p2`.

**E-F09 `arena_nharos`** (48×48, Kreis r 22 um (24,24); außerhalb `Void`). Der Sonnenhof; die schwarze Sonne ist
die Decke. Tags: `center`/`boss` (24,24); `anchor1…anchor7` auf r 18, gleichmäßig (360°/7), `anchor7` (der leere)
im Süden beim Eingang, `anchor1…6` im Uhrzeigersinn ab dort in der Reihenfolge der Kapitel; `rune1` (4,5 | 24),
`rune2` (43,5 | 24) auf r 19,5; Spawns (22,43)/(26,43). Props: 7 × `fi_chain_anchor`, 4 × `fi_ritual_brazier`
zwischen den Ankern (r 20). Zustände:

| arenaState | Phase | Änderung |
|---|---|---|
| `court` | I | fester Boden (`Floor`), `FloorAlt`-Goldring bei r 12; sechs Ketten hängen locker nach oben |
| `faces` | II | Boden zeigt Gesichter (kosmetische Bodenvariante, ca. 30 % in Flecken); `arena_hazard_cycle` setzt Becken |
| `chains` | III | Ketten spannen sich von den Ankern zum Boss quer durch den Hof (Sichtbar, kein Hindernis); Anker angreifbar; Becken aus II bleiben bis zum Ablauf |
| `split` | IV | Ketten und Becken fort; die Ankersockel bleiben stehen (intakte Anker und `anchor7` sind weiter sichere Orte); Band karmesin; zeitweise `fi_finsterniswand` durch die Mitte |
| `corona` | V | Kacheln < 17 m von der Mitte → `Pit` (schwarze Scheibe); Ring 17–22 m → `FloorAlt` (Koronagold, 5 m breit); Anker fort; `rune_stone` an `rune1`/`rune2`; Schemen erscheinen auf dem Ring |

Laternenpfähle gibt es hier nicht – sicher sind nur der Partner, die Anker und in V die gehaltenen Steine.

### Offene Punkte für Vertrag und Verdrahtung

1. **Enrage bei Nharos:** Die Aufgabenstellung verlangt eine Raserei, das Brief verbietet `enrageAfter`. Gelöst
   über `fi_draengen` (nur Phasen I–IV, 600 s). Falls auch das unerwünscht ist: Mechanik aus den Phasen streichen.
2. **`cs_boss_nharos_schwelle`** (Übergang IV → V) steht nicht in `STORY_BIBLE.md` §16.1, ist aber im Story-Paket `fi`
   vorhanden (`content/story/finsternis/cutscenes_finale.ts`); die Bibel sollte die id nachtragen.
3. **Seelenecho frei setzbar:** Solo-Regeln (Puls, Fürsprache, Waage, Schwellenstein) setzen voraus, dass ein
   Solo-Spieler das Echo überall setzen kann, nicht nur auf Platten.
4. **Kachel- und Formwechsel im laufenden Raum** (`corona`, Nharos-Formen, Koloss-Hälften, Laternenzustand)
   brauchen Ereignisse/Snapshot-Felder, die der Vertrag bisher nicht kennt.
5. **Entscheidungsflags im Bosskampf** (`fi_kettenanker`) müssen vom Kampagnenstand in die Sim gelangen.
6. **Vorab gelöste Anker ziehen je 3 % ab** (bis zu 18 %): eigene Auslegung des Briefs, als Belohnung für das Geleit.
7. **Fürsprache-Fehlschlag** macht kampfunfähig statt zu töten (Brief: „kampfunfähig“); in Solo bedeutet das den
   „Letzten Funken“ – ggf. Solo stattdessen 60 % LP Schaden.
8. **`fi_hollow_citizen`** ist laut Brief blockierend, die Reihe aber Teil einer Gefahr: Die Bürger sollten als
   Instanzen der Gefahr gerendert werden, nicht als 14 einzelne Props je Reihe.
9. **Mechanik-Zahlen** liegen in `FI_MECHANICS` (reine Daten, nicht in der Registry), weil
   `BossPhaseDef.mechanics` nur ids trägt. Ein additives `mechanicParams?` am Vertrag würde das ersetzen.
10. **`BossDef.lore`** ist hier die Lore-id (`lore_boss_nharos`, `lore_akte_*`), `voiceProfile` eine Beschreibung
    wie bei `NpcDef`; der Knochenkoloss hat keins (er schweigt).

---

## Art-Anforderungen

Materialsprache: Knochenweiß `#e8dfc8` / `#cfc6ad` / Schatten `#8f8770`, Leereschwarz `#0b0a10` / `#16131f`,
altes Gold `#8a6a3a` / `#d9b36a`. **Ein** Emissiv-Akzent je Figur: Karmesin `#c2263a` – Ausnahmen nur, wo Gold
Bedeutung trägt (Laternenkerne des Kolosses, Nharos V). Summe: 12 Modelle, 22 Props, 15 Kit-Punkte,
19 VFX/Visuals = **68 Anforderungen**.

### Modelle (ModelRecipe, Modell-id = Gegner-id)

| Nr. | Modell | Archetyp | Proportionen, Teile, Palette | Emissiv | Silhouette | Sonder-Anims |
|---|---|---|---|---|---|---|
| A-M01 | `fi_schemen` | humanoid | 1,6 m, schmal, vornübergebeugt, Beine laufen in Rauchfahne aus; Körper `#16131f` halbtransparent (0,8), Maske `#e8dfc8` | Augenschlitze `#c2263a` | flache Knochenmaske ohne Mund, überlange Arme | `attack1` Griff beidhändig, `attack2` Ausfallschritt, `spawn` tritt aus einer Reihe |
| A-M02 | `fi_stadtwache` | humanoid | 1,9 m, aufrecht; Harnisch `#e8dfc8`, Untergewand `#16131f`, Gleve Schaft `#8a6a3a`, Blatt `#cfc6ad`; Brustwappen: Sonnenscheibe `#0b0a10` | Wappenrand `#c2263a` | Gleve doppelt mannshoch, Kammhelm | `special1` Salut (Gleve senkrecht, Faust zur Brust, 0,5 s), `attack1` Schwung, `attack2` Stoß, `dash` Dreischritt (NG+) |
| A-M03 | `fi_beinpanzer` | heavy | 2,1 m, breit, kurze Beine; Turmschild = Brustkorb (Rippen als Rahmen, `#cfc6ad`), Helm = Becken, Körper `#16131f` | Glimmen zwischen den Rippen `#c2263a` | Rippenschild verdeckt von vorn den ganzen Leib | `block` Schild aufsetzen, `attack1` Schildstoß, `attack_heavy` Schild in den Boden rammen (Rippen schließen sich um das Ziel); Zustand „Schild gebrochen“: Schild-Teil ausgeblendet |
| A-M04 | `fi_rippenschuetze` | humanoid | 1,8 m, drahtig, steht breitbeinig; Bogen aus zwei Rippen `#e8dfc8`, Köcher am Oberschenkel, Kapuze `#16131f` | Sehne `#c2263a` | Bogen größer als der Schütze, asymmetrisch | `shoot`, `cast1` Salve steil nach oben |
| A-M05 | `fi_finsternispriester` | humanoid | 2,0 m, Robe bodenlang `#0b0a10`, Stola `#8a6a3a`; Hände `#e8dfc8`, immer erhoben; hinter dem Kopf eine schwarze Scheibe (0,5 m) | Korona der Scheibe `#c2263a` | Scheibe als Heiligenschein-Ersatz | `cast_ground` Hände senken, `cast2` Ausgießen (Schale kippen), `cast1`, `channel` (Predigt, Arme breit) |
| A-M06 | `fi_totenrufer` | humanoid | 1,9 m, gebeugt; Mantel `#16131f` mit Goldborte `#8a6a3a`, Knochenglocke in der Rechten, Schriftrolle bis zum Boden in der Linken (`#e8dfc8`) | Schrift auf der Liste `#c2263a` | Liste als langer heller Streifen, Glocke am ausgestreckten Arm | `summon` Glocke schwingen und Liste entrollen, `attack1` Schlag mit der Rolle, `cast1` auf einen Spieler zeigen |
| A-M07 | `fi_seelenhaescher` | humanoid | 1,9 m, sehr hager, geduckt, lange Gliedmaßen; Körper `#0b0a10`, Klingen `#cfc6ad` | Naht quer über die Brust `#c2263a` | zwei sichelförmige Hakenklingen, nach hinten gehalten | `leap` Sprung aus dem Nichts, `attack2` Doppelschnitt, `special2` Einhüllen (Tarnung), `shoot` Hakenwurf, `stunned` hängt an den eigenen Haken |
| A-M08 | `fi_gebeinriese` | heavy | 3,6 m, Oberkörper übergroß, rechter Arm = Keule aus Schädeln (bis zum Boden), linker Arm normal; Knochen `#e8dfc8`/`#8f8770`, Fugen `#16131f`; offene Gelenke an Rücken und Knien | Glut in den Schädeln der Keule `#c2263a` | einseitige Riesenkeule, schiefe Schultern | `attack_heavy` Keule, `special1` Schädel werfen, `special2` Sturmlauf (Keule schleift), `special3` Stampfen |
| A-M09 | `fi_klageglocke` | floater | Bronzeglocke 1,4 m hoch, schwebt 1,6 m; `#8a6a3a` mit Grünspan `#5a6a52`, Riss von Rand bis Krone, Klöppel = Oberschenkelknochen `#e8dfc8`; zerrissenes Glockenseil hängt herab | Riss leuchtet `#c2263a` | schiefe Glocke mit hängendem Seil | `special1` erster Schlag (schwingt links), `special2` zweiter Schlag (schwingt rechts, Riss gleißt), `hit` taumelt klingend |
| A-M10 | `fi_mb_seelenrichter` | floater | 3,2 m mit Pult; hagere Gestalt in Richterrobe `#16131f`, Kragen `#e8dfc8`, schwebt über einem Pult aus gestapelten Registerbänden (`#8a6a3a`/`#3a2a24`), das mitfliegt; links Waage (`#d9b36a`, Schalen pendeln nach LP-Verhältnis der Spieler), rechts Knochenfeder (1,2 m) | Tinte an der Feder und Schrift `#c2263a` | Waage weit ausgestreckt, Pult als Sockel | `channel` Strahl aus der Waage, `special1` Schreiben in die Luft, `special2` Urteil (Feder senkrecht nach unten), `special3` Kreuzverhör (Arm schwenkt), `spin` Aktenwirbel, `attack1/2` Federhieb/-wurf, `summon` Hammerschlag aufs Pult, `stunned` Waage kippt, `roar` Buch zuschlagen |
| A-M11 | `fi_mb_knochenkoloss` | heavy | 6 m, kein Kopf; Leib aus Hunderten kleiner Figuren und Knochen (facettiert, `#e8dfc8`/`#cfc6ad`/`#8f8770`), Arme bodenlang; in jeder Schulter ein Laternenkern (Kugel 0,7 m). Hälften: derselbe Rig, Maßstab 0,62, je **ein** Arm und **ein** Kern | Laternenkerne Koronagold `#d9b36a` (Ausnahme: Gold = verwundbar) | kopflos, zwei leuchtende Schultern | `attack_heavy` Armfeger (Arm bleibt 4 s liegen, Schulter gesenkt), `attack1` Faust, `special1` Stampfer, `cast2` Knochen in die Luft schleudern, `attack2`/`dash`/`special2`/`spin` für die Hälften, `special3` Faust um eine Laterne, `roar` ohne Laut; `death` zerfällt in Einzelne |
| A-M12 | `boss_nharos` | construct (fünf Formen in einem Recipe, Wechsel durch die Phasen-Skripte) | **I** Maul aus Gebein und Leere, 9 m, Rippenbögen als Kiefer, Schlund; **II** die Maske fällt: Wand aus Gesichtern und Händen (`#cfc6ad` auf `#0b0a10`), 8 m breit; **III** ein Leib, der in sieben Ketten hängt (sechs gespannt, eine lose), 7 m; **IV** zwei Schattengestalten (3 m) in den Silhouetten der Klassen beider Spieler, durch ein Band verbunden; **V** türförmige Silhouette, reines Schwarz, 6 m, kein Gesicht | I–IV Karmesin `#c2263a` (Schlund, Augenhöhlen, Kettenglieder, Band); **V** Koronarand `#d9b36a` | I Kiefer · II Händewand · III Stern aus Ketten · IV Zwillinge · V Tür | I: `attack1`, `special1` Atem, `special2` Schlund offen (haltbar), `attack_heavy`, `roar`; II: `cast2`, `channel`, `cast_ground`, `summon`, `spin`; III: `attack2` Kettenhieb, `cast1`, `special4`; IV: `attack3` Doppelhieb, `special1`–`3` Bandgesten; V: `channel` (Tür atmet), `special4`; `special3` = Finsternispuls in allen Formen |

### Props (PropDef.id = visual)

| Nr. | Prop | Form und Maße | Farben | Emissiv | Bewegung |
|---|---|---|---|---|---|
| A-P01 | `fi_bone_pile` | Haufen aus Schädeln und Langknochen, ⌀ 2,2 m, 1,2 m hoch; 3 Schadensstufen | `#e8dfc8`, `#8f8770` | – | zerfällt beim Zerstören |
| A-P02 | `fi_bone_arch` | Bogen aus zwei Rippenpaaren, 4 m hoch, 2,6 m breit | `#cfc6ad` | – | – |
| A-P03 | `fi_lantern_post` | schmiedeeiserner Pfahl 3,2 m, Laterne mit vier Scheiben; zwei Zustände | `#16131f`, Glas `#d9b36a` | brennend Koronagold `#d9b36a` (stark, Lichtkegel r 6 m als Bodendecal); erloschen: aus, dünner Rauch | Flamme flackert 0,1 |
| A-P04 | `fi_market_stall` | Holzstand 2,8×1,6 m mit Stoffdach; Auslage leer | Holz `#3a2a24`, Stoff `#8a6a3a` verblichen | – | Stoffdach schwingt leicht |
| A-P05 | `fi_statue_sun` | Figur 3,5 m, hält Sonnenscheibe über den Kopf; Scheibe geschwärzt | Stein `#a79f8c`, Scheibe `#0b0a10` | – | – |
| A-P06 | `fi_statue_headless` | Würdenträger 2,8 m, Kopf fehlt, liegt daneben | `#a79f8c` | – | – |
| A-P07 | `fi_fountain_black` | rundes Becken ⌀ 4,4 m, Mittelsäule; Wasser steht reglos, spiegelt nichts | Stein `#a79f8c`, Wasser `#0b0a10` | – | keine Wasserbewegung (bewusst) |
| A-P08 | `fi_house_front` | Fassade 6 m breit, 7 m hoch, Fenster dunkel, Tür offen | Putz `#cfc6ad`, Fachwerk `#3a2a24`, Dach `#16131f` | ein Fenster je drei Häuser schwach gold | – |
| A-P09 | `fi_cart` | Handkarren 2,4 m, ein Rad gebrochen, Säcke | `#3a2a24`, `#a79f8c` | – | – |
| A-P10 | `fi_hollow_citizen` | Bürger 1,7 m, steht gebeugt, 6 Varianten (Kleidung, Größe, Kind/Greis); Gesicht glatt | Kleidung gedeckt `#5a5348`, `#3a2a24`, Haut `#cfc6ad` | – | wiegt sich, macht alle 4 s einen halben Schritt |
| A-P11 | `fi_judge_desk` | erhöhtes Pult 3×1,5 m, 1,8 m hoch, aufgeschlagenes Buch | `#3a2a24`, Buch `#e8dfc8` | – | Seiten blättern langsam von selbst |
| A-P12 | `fi_register_shelf` | Regal 3,2×0,8 m, 3,6 m hoch, voll Folianten | `#3a2a24`, Rücken `#8a6a3a` | – | – |
| A-P13 | `fi_chain_anchor` | Steinsockel ⌀ 2,4 m, Eisenring, Kette steil nach oben; Variante „leer“ (Ring ohne Kette), Variante „gefallen“ | Stein `#a79f8c`, Kette `#16131f` | Kettenglieder `#c2263a`; leerer Anker: Ring `#d9b36a` | Kette schwingt träge; gespannt: zittert |
| A-P14 | `fi_sun_dial` | Sonnenuhr ⌀ 2,6 m, Zeiger 1,5 m; **wirft keinen Schatten** (Prop vom Schattenwurf ausnehmen) | `#a79f8c`, Ziffern `#8a6a3a` | – | – |
| A-P15 | `fi_banner_black_sun` | Wandbanner 1,2×3 m, schwarze Sonne auf Altgold | `#8a6a3a`, `#0b0a10` | – | schwingt |
| A-P16 | `fi_ritual_brazier` | Dreibein-Kohlebecken 1,4 m | Eisen `#16131f` | Flamme Karmesin `#c2263a` | Flamme, Funken |
| A-P17 | `fi_cracked_bell` | herabgestürzte Glocke ⌀ 2,2 m, halb im Boden | `#8a6a3a`, Grünspan | – | – |
| A-P18 | `fi_corona_shard` | Kristallsplitter 1,2 m, schwebt 0,3 m über dem Boden | `#d9b36a` | Koronagold, pulsierend | dreht sich langsam |
| A-P19 | `fi_bread_stall` | Bäckerstand 2,4 m, Trog, Brettchen – **leer**; Teigschüssel ohne Teig | `#3a2a24`, Tuch `#e8dfc8` | – | – (der Bürger dahinter knetet Luft: Variante von A-P10) |
| A-P20 | `fi_gate_palace` | Doppeltor 7 m breit, 8 m hoch, Sonnenrelief | Stein `#a79f8c`, Beschlag `#8a6a3a` | Spalt Koronagold (nur Zustand `split` der Koloss-Arena) | – |
| A-P21 | `fi_void_growth` | Geschwulst ⌀ 1,6 m aus schwarzen Blasen | `#16131f`, Glanz `#7a4fd0` | Adern Violett `#7a4fd0` | pulsiert; platzt beim Zerstören |
| A-P22 | `fi_candle_field` | 12–20 Kerzen am Boden, ⌀ 2 m | Wachs `#e8dfc8` | Flammen `#d9b36a` schwach | Flackern |

### Umgebungs-Kit

- **A-K01 Gassen:** Boden Kopfsteinpflaster `#2a2530`, `FloorAlt` helleres Band `#3a3440`; Wände = Hausblöcke
  (Putz `#cfc6ad` stark abgedunkelt, Dachkanten `#16131f`).
- **A-K02 Richthof:** Boden Steinplatten `#241f2a` mit Fugenraster, `FloorAlt` Läufer in stumpfem Karmesin
  `#4a1820`; Wände getäfelt `#3a2a24`; `Cracked` = gesprungene Platte.
- **A-K03 Knochenfeld:** Boden festgetretene Asche `#2b2726` mit eingedrückten Knochen (kontrastarm), `FloorAlt`
  Pfad `#383230`; Wände = Gebeinwälle `#8f8770`; `Pit` = Grube mit Gebein in der Tiefe; `Bridge` = Rippensteg.
- **A-K04 Sonnenhof:** Boden polierter dunkler Marmor `#1d1928`, `FloorAlt` Goldeinlage `#8a6a3a` (matt, nicht
  emissiv); Wände Palastmauer `#a79f8c` abgedunkelt; `Water` = schwarzes Spiegelbecken, reglos; `Pit` = Siegelriss
  mit Koronaglimmen in der Tiefe.
- **A-K05 Schwelle:** `FloorAlt` = Koronabahn, fahlgold `#d9b36a` bei 25 % Emissiv; `Bridge` = Lichtsteg (heller);
  `Pit` = reines Schwarz ohne Tiefe; keine Wände.
- **A-K06 Verderbnis** (`pool_void`, Gefahr und Zonen): schwarz-violette, zähe Fläche `#16131f` → `#7a4fd0` am
  Rand, langsame Blasen; Rand wandert sichtbar beim Wachsen/Schrumpfen; im Laternenlicht dampft sie.
- **A-K07 Lichtprofil:** Key = Korona senkrecht von oben, fahlgold `#d9b36a`, Intensität 0,55, weiche Schatten
  direkt unter den Figuren; Rim Karmesin `#c2263a`, 0,35, tief von hinten; Ambient `#16131f`, 0,25. Punktlichter
  nur an Laternen, Kohlebecken, Kerzen. Spieler und Seelenband (Cyan) sind die hellsten Dinge im Bild.
- **A-K08 Nebel:** `#120a10`, Dichte 0,045 (Schwelle 0,06), Höhennebel bis 1,2 m.
- **A-K09 Grading:** entsättigt (−25 %), Schatten leicht violett, Lichter warm; Vignette stark. Gold bleibt gesättigt.
- **A-K10 Wetter `black_sun`:** keine Partikel am Boden; die Korona am Himmel flackert – Helligkeit des Key-Lichts
  schwingt ±8 % im 28-s-Takt und bricht in den 3 s vor einem Finsternispuls sichtbar ein.
- **A-K11 Wetter `ash_of_souls`:** fahle Flocken `#e8dfc8`, steigen **auf** (0,4 m/s), spärlich, Alpha ≤ 0,5.
- **A-K12 Wetter `silence`:** keine Partikel, kein Flackern, Nebel steht.
- **A-K13 Hintergrund:** die schwarze Sonne als Scheibe über allem (Decke), so tief, dass ihr Rand im Bild liegt;
  in der Stadt Dachsilhouetten und in jeder Sichtachse eine Reihe Wartender; in der Schwelle nur Schwarz mit
  Koronarand.
- **A-K14 Arenen der Wächter:** Seelenrichter – Gerichtssaal, hohes Fenster hinter dem Pult mit schwarzer Sonne,
  Waagschalen-Platten ⌀ 3,2 m (dunkel → gold); Knochenkoloss – Platz vor dem Palasttor, vier Laternenpfähle als
  einzige warme Inseln, Boden heller als sonst (Kontrast zum Koloss).
- **A-K15 Arena `arena_nharos`:** fünf Zustände (E-F09). `court` Ritualhof mit Goldring; `faces` Bodenvariante mit
  flachen Gesichtsreliefs, die den Spielern nachsehen (langsame Normal-Animation, kontrastarm); `chains` sechs
  Ketten als gespannte Linien in Karmesin über Kopfhöhe; `split` Hof leer, Licht fast aus, Band dominiert;
  `corona` schwarze Scheibe, Koronaring als einzige Fläche (stark emissiv gold, Rand flackert), Schwellensteine
  ⌀ 1,6 m mit Handabdruck, darüber die Tür.

### VFX und Visuals jenseits der Grammatik

| Nr. | id | Beschreibung |
|---|---|---|
| A-V01 | `fi_roll_call_thread` | dünner karmesinroter Faden von der Glocke des Rufers zur Quelle, zieht sich straff |
| A-V02 | `fi_bell_toll` | sichtbare Schallringe (zwei konzentrische, bronze → Karmesin), r 10 m |
| A-V03 | `fi_corona_ring_close` | goldener Koronaring mit Karmesin-Innenkante, zieht sich über die Vorwarnzeit zusammen; sichere Zonen (Partnerkreis, Licht) bleiben als cyan bzw. goldene Scheiben ausgespart sichtbar |
| A-V04 | `fi_verdict_seal` | Siegelkreis r 3 m mit Schriftband und 8-s-Zähler als sich schließender Rand; zweiter Ring füllt sich, während der Partner darin steht |
| A-V05 | `fi_lantern_snuff` | Knochenfaust schließt sich um die Laterne, Licht kollabiert nach innen |
| A-V06 | `fi_devour_maw` | Kiefer aus Rippen schnappen aus dem Boden zu; solange verschluckt: Karmesin-Puls im Schlund mit Silhouette des Spielers |
| A-V07 | `fi_hands_field` | Hände brechen feldweise aus dem Boden (Schachbrett), greifen, sinken zurück |
| A-V08 | `fi_chain_lash` | Kette schlägt als Linie ein, Funken; bleibt als liegende Kette (Zone `wall_physical`) |
| A-V09 | `fi_chains_taut` | sechs Ketten straffen sich zugleich, Staub von den Ankern |
| A-V10 | `fi_bond_crimson` | Seelenband-Variante: Karmesin, dicker; Zustände „straff“ (pulsierende Enden), „Schlaufen“ (Knoten zur Mitte), „überfüllt“ (Perlen laufen zu den Spielern) |
| A-V11 | `fi_swap_flash` | beide Spieler lösen sich in Karmesin-Rauch auf und erscheinen am Ort des anderen; Nachbild 0,4 s |
| A-V12 | `fi_overfill_burst` | Seelenenergie-Detonation: Cyan schlägt in Karmesin um, Ring an beiden Spielern |
| A-V13 | `fi_darkness_wall` | Wand aus Finsternis, 6 m hoch, lichtschluckend, Rand aus aufsteigendem Rauch; Band läuft sichtbar hindurch |
| A-V14 | `fi_heimruf` | der Koronaring neigt sich optisch zur Mitte, Lichtfäden ziehen von den Spielern zur Tür |
| A-V15 | `fi_ring_collapse` | Bogenstück des Koronarings blinkt, erlischt (wird schwarz), glimmt beim Wiederkehren auf |
| A-V16 | `fi_eclipse_pulse` (Gefahr) | raumweite Fassung von A-V03 + kurzes Abdunkeln des ganzen Bildes beim Einschlag |
| A-V17 | `fi_soul_drain` (Gefahr) | flacher Sog am Boden, cyanfarbene Fäden lösen sich von Spielern darin und laufen zur Mitte; Gegner in Reichweite bekommen Karmesin-Saum |
| A-V18 | `fi_hollow_queue` (Gefahr) | Darstellung der Reihe aus A-P10-Instanzen + schwache Bodenspur; Herausreißen: Bürger verliert Farbe, wird zum Schemen (0,8 s) |
| A-V19 | `fi_seal_fracture` (Gefahr) | goldene Haarlinie, die über 2 s aufreißt; Aufbruch als heller Spalt nach oben |

Todes-VFX der Hohlen: kein Blut – sie sinken zusammen und stellen sich (Schemen) als blasser Umriss wieder in
Richtung der nächsten Reihe, bevor sie verblassen.

---

## Begegnungsdesign

### Schwierigkeitskurve

- **`fi_exp1` „Auren“ (Stufe 52, 9 Ebenen)** – Gassen und Richthof, nur die vier Etappe-1-Gegner. Gelernt wird die
  Grundregel des Gebiets: zusammenbleiben oder ins Licht (Finsternispuls ab dem zweiten Kampfraum, großzügig mit
  Laternen), und Flächenschaden mit Bedacht (Reihen). Der Richthof bringt Sichtachsen (Rippenschützen) und
  Siegelrisse. Finale Seelenrichter: prüft genau diese beiden Dinge – Nähe (Fürsprache) und Gleichgewicht (Waage).
- **`fi_exp2` „Der Sonnenhof“ (Stufe 56, 10 Ebenen)** – alle neun Gegner. Die Laterne wird umkämpft: Klageglocken
  löschen sie, Priester wirken in ihrem Licht langsam, Häscher werden darin sichtbar, Becken schrumpfen. Das
  Knochenfeld hat bewusst wenige Laternen und viele Haufen (Totenrufer). Der Seelensog bestraft das Stehenbleiben.
  Finale Knochenkoloss: Schadensfenster lesen, dann eine Abstimmungsaufgabe (beide Hälften zugleich).
- **`fi_exp3` „Das Siegel des Herzens“ (Stufe 60, 11 Ebenen)** – Knochenfeld, Sonnenhof, Schwelle. Bis zu drei
  Gefahren je Raum, Abgründe in der Schwelle, weitere Laternenabstände. Vor dem Boss `sb_fi_5`, Rast, Stille.
  Nharos fragt jede Lektion des Spiels noch einmal ab und dreht in Phase IV die wichtigste um.

Druckkurve je Expedition: zwei ruhige Räume, Anstieg bis zur Elite um Ebene 5–6, Atempause (Händler/Rast) direkt
vor dem Finale.

### Gegnerkombinationen als Koop-Aufgaben

- **Klageglocke + Schemenrudel:** Nach dem ersten Schlag rasen die Schemen; vier Sekunden später kommt der kleine
  Puls. Einer bindet das Rudel, der andere bringt die Glocke zu Fall – oder beide gehen ins Licht, das die Glocke
  gerade löscht.
- **Totenrufer + Reihe + Flächenklasse:** Jeder unsaubere Flächenzauber füttert den Kampf. Der Einzelziel-Spieler
  nimmt den Rufer, der Flächen-Spieler hält Abstand zur Reihe oder zieht die Gegner von ihr weg.
- **Beinpanzer + Rippenschützen:** Der Panzer deckt die Schützen frontal und gibt ihnen Schilde. Zange: einer vorn,
  einer im Rücken – oder der Wuchtige bricht den Schild.
- **Seelenhäscher + Finsternispuls:** Der Häscher springt den Schwächeren an; die Antwort (Partner trifft ihn
  binnen einer Sekunde) verlangt Nähe, die der Puls ohnehin verlangt. Wer sich trennt, verliert beides.
- **Priester + Gebeinriese:** Becken engen den Raum ein, der Riese stürmt hindurch. Ihn in eine Wand laufen lassen
  (Betäubung) und im Rücken treffen; Priester zuerst unterbrechen, sonst fehlt der Platz dafür.
- **Seelensog + Schemen:** Schemen stehlen Seelenenergie, der Sog auch – und macht sie dabei rasend. Kämpfe aus dem
  Sog herausziehen; kein Seelenakt ohne Energie.
- **Stadtwachen + Siegelrisse:** viele lebende Wachen = häufige Risse. Erst ausdünnen, dann die Schützen.

### `fi_mb_seelenrichter` – Verlauf (Ziel laut `docs/BALANCE.md`: 60–90 s)

- **0:00–0:10** Er schwebt auf Abstand. `namen_schreiben` (drei Sekunden hinauslaufen), `paragraphen`.
- **0:10–0:35** `urteilsstrahl` trifft, wer mehr Leben hat: Das Paar merkt, dass der Verletzte verschont bleibt
  und der Gesunde die Pfeiler braucht. Zwei Büttel binden einen Spieler; der Richter weicht Nahkämpfern aus und
  antwortet mit `federhieb`.
- **0:35 (50 %)** „Das Urteil ergeht.“ Rückstoß, die Waagschalen heben sich.
- **0:35–1:25** Alle 30 s `fuersprache`: Acht Sekunden, der Partner muss drei davon mit in den Kreis – während
  `aktenwirbel` oder `namen_schreiben` laufen. Erfolg = sechs Sekunden Schadensfenster (der Höhepunkt jeder
  Runde). Zwischendurch die Platten: gleiche LP-Anteile abwarten, Strahl für zehn Sekunden stumm.
- **Gefühl:** ein Verfahren, kein Gemetzel. Ruhig, präzise, jede Ansage hat eine richtige Antwort. Nach dem Kampf
  liegt das Buch offen.

### `fi_mb_knochenkoloss` – Verlauf (Ziel laut `docs/BALANCE.md`: 60–90 s)

- **0:00–0:05** Stille. Der Koloss steht auf; keine Stimme, nur Knochen.
- **0:05–0:45** Rhythmus aus drei Takten: ausweichen (`stampfer` durchdashen, `knochenregen` verlassen), Seite
  lesen (`armfeger` trifft eine Arenahälfte), zuschlagen (vier Sekunden Laternenkerne). Dazwischen alle 28 s der
  Finsternispuls: zurück zu einer der vier Laternen oder zueinander.
- **0:45 (50 %)** Er bricht entzwei. Becken in der Mitte.
- **0:45–1:25** Zwei schnelle Hälften, je eine pro Spieler. Die Aufgabe ist Absprache: beide gleichmäßig
  herunterspielen, dann innerhalb von sechs Sekunden beenden. Wer eine Hälfte zu früh fällt, sieht sie sich wieder
  zusammensetzen – so, wie die Hohlen alles wiederholen.
- **Gefühl:** Wucht und Geduld; am Ende kein Triumph, sondern Einzelne, die sich wieder in die Schlange stellen.

### `boss_nharos` – Verlauf (Ziel laut `docs/BALANCE.md`: 2,5–4 min)

- **I „Der Verschlinger“ (100–80 %, ~35 s)** – bewusst der klassische Bosskampf: große Kegel, ein Atem, der
  Becken hinterlässt, ein Brüllen. Einziger Koop-Moment: `verschlingen` – der Partner schlägt den Schlund frei.
  Musik bombastisch und „falsch“.
- **II „Der Chor“ (80–60 %, ~40 s)** – die Maske fällt, „Wir sind es.“ Der Boden wird zum Problem
  (Becken, Schachbrett der Hände), `chorwelle` verlangt Dashs durch rotierende Lücken, `seelensog` nimmt
  Seelenenergie, die Schemen geben sie zurück. Erster `finsternispuls`: zueinander oder zum leeren Anker.
- **III „Sieben Ketten“ (60–35 %, ~50 s)** – er hängt ortsfest in der Mitte. Die Spieler entscheiden: Boss
  schlagen oder Anker brechen (je −3 % und ein Echo weniger – aber auch ein sicherer Ort weniger). Jedes Echo ist
  ein Wiedersehen mit einem früheren Boss; wer den Trägern das Geleit gab, findet deren Anker schon gelöst.
  Liegende Ketten zerschneiden den Hof.
- **IV „Das zerrissene Band“ (35–12 %, ~1 min)** – die Umkehrung. Das Band wird karmesin; Nähe ist nicht mehr
  einfach gut. `bandriss` verlangt abwechselnd Abstand und Nähe, `vertauschung` wirft jeden in den Telegraph des
  anderen, `ueberfuellung` zwingt zu Seelenakten, `falsches_echo` trennt das Paar für 15 Sekunden – die einzigen
  im Spiel, in denen man den Partner nicht sieht. Der Finsternispuls verlangt weiterhin Nähe: Die Phase lebt
  davon, dass sich diese Forderungen überlagern.
- **Übergang (12 %)** – „Macht auf.“ Acht Sekunden: Der Boden fällt.
- **V „Die Schwelle“ (~40 s)** – kein Lebensbalken mehr, nur der Halte-Balken. Beide halten ihren Stein;
  Schemen drängen heran, Wellen laufen über den Ring, der Puls kommt. Abwechselnd lässt einer los, kämpft den
  anderen frei und kehrt zurück. `heimruf` reißt beide los. Die Musik ist nur noch das Geleitlied.
  Wenn der Balken voll ist, hört alles auf.
- **Gefühl:** vier Phasen lang wird gekämpft, in der fünften gehalten. Der letzte Tastendruck des Spiels ist kein
  Schlag.
