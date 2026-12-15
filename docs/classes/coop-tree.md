# Koop-Talentbaum – „Pakt der zwei Seelen“

Daten: `src/data/content/progression/coop_tree.ts` (Baum-id `coop`, Pool `coop`, Art `coop`) ·
Selbsttest: `tests/unit/data/coop-tree.test.ts` · Regeln: `docs/GAME_DESIGN.md` §2 und §3.

Beide Spieler teilen sich den Baum. Jede Paktstufe gibt einen Paktpunkt (bis ≈ 49); der Baum kostet voll
ausgebaut **70 Punkte** (40 Knoten, zwei Ausschluss-Paare), ein Pakt muss sich also entscheiden. Alle Bundles
wirken auf **beide** Spieler (`compileBuild` legt Koop-Talente in beide Builds).

## 1. Designabsicht

- **Der Baum belohnt gemeinsames Handeln, nicht bloße Anwesenheit.** Nur ein Knoten ist ein reiner Wertknoten
  (Helfende Hand, 2,5 %). Alles andere sind Auslöser auf Koop-Ereignisse (`onSynergy`, `onSoulAct`, `onRevive`,
  `onAllyDowned`), Bedingungen auf den Partner (`partnerWithin`, `partnerBeyond`, `partnerDowned`) oder Mechaniken,
  die erst durch zwei Spieler entstehen (Seelenstrang, Schadensumleitung, Doppel-Ultimate).
- **Drei Äste, drei Fragen an das Duo:**
  - **Band** (x 0–2): *Wie stehen wir zueinander?* Nähe-Auren, das Ausschluss-Paar Schulterschluss ↔ Zangenangriff
    (eng zusammen oder bewusst getrennt), der Seelenstrang als sichtbare Leine, die Gegner zerschneidet.
  - **Opfer** (x 3–5): *Was geben wir füreinander?* Wiederbelebung, Kampfunfähigkeit, geteilte Heilung, das
    Ausschluss-Paar Märtyrer ↔ Phönixpakt (Stürze verhindern oder aus Stürzen Kraft ziehen), Seelenfunken.
  - **Einklang** (x 6–8): *Wie spielen wir zusammen?* Synergien, Seelenenergie-Wirtschaft, die fünf
    freischaltbaren Seelenakte und ihre Aufwertungen.
- **Abschlussreihe** (y 6): je Ast ein Schlussstein (3 Punkte, verlangt 14–16 ausgegebene Punkte). Darunter der
  gemeinsame Schlussstein **Verschmolzene Seelen** (kombinierte Ultimates, verlangt 30 Punkte und einen Ast-Schlussstein).
- **Solo bleibt spielbar:** Abstandstalente gelten auch ohne Partner (`partnerBeyond` ist ohne Partner erfüllt),
  Einklang funktioniert fast vollständig allein, und einzelne Knoten haben ausdrückliche Solo-Regeln (§ 4.7).
- **Machtniveau:** Dauerhafte Rang-1-Werte liegen bei 2–4 %; größere Zahlen sind an Bedingungen (Nähe, Sturz,
  Synergie, Abklingzeit) oder an Kosten gebunden (Lebenspfand senkt die maximalen LP um 6 %).

## 2. Aufbau

Spalte = x, Zeile = y (Stufe). Voraussetzungen zeigen immer nach oben; `⇄` markiert Ausschluss-Paare.

| y | x0 | x1 | x2 | x3 | x4 | x5 | x6 | x7 | x8 |
|---|---|---|---|---|---|---|---|---|---|
| 0 | | | | | Seelenpakt | | | | |
| 1 | | Seelenband | | | Helfende Hand | | | Seelenresonanz | |
| 2 | Gemeinsame Kraft | Wiedervereinigung | Rücken an Rücken | Geteilte Heilung | Letzter Atemzug | Schutzinstinkt | Seelenlese | Seelenbarriere ★ | Sogwirkung |
| 3 | Schulterschluss ⇄ | ⇄ Zangenangriff | Doppelte Vergeltung | Lebensbund | Funke der Hoffnung | Zäher Lebenswille | Elementarer Einklang | Synchronschlag ★ | Läuternde Barriere |
| 4 | Deckung | Kreuzfeuer | Gemeinsame Barriere | Märtyrer ⇄ | ⇄ Phönixpakt | Seelenübertragung ★ | Synchronisierte Vernichtung | Doppelte Explosion ★ | Gezeichnete Beute |
| 5 | | Seelenstrang | | | Auferstehungswelle | Seelenbrücke | Kettenreaktion | Seelenkelch | |
| 6 | | **Unzerbrechliches Band** | | | **Lebenspfand** | | | **Vereinte Macht** ★ | |
| 7 | | | | | **Verschmolzene Seelen** | | | | |

★ = schaltet einen Seelenakt frei.

### Knotenliste

R = Ränge, K = Kosten je Rang, „←“ = Voraussetzung („/“ = eine davon genügt), P = bereits ausgegebene Punkte.

**Wurzel**

| Talent | id | R | K | Wirkung |
|---|---|---|---|---|
| Seelenpakt | `coop_seelenpakt` | 1 | 1 | Raumbeginn: jeder +3 Seelenenergie. Synergie: jeder Beteiligte 4 s +6 % Tempo. |

**Band**

| Talent | id | R | K | ← | Wirkung |
|---|---|---|---|---|---|
| Seelenband | `coop_seelenband` | 1 | 1 | Seelenpakt | Partner ≤ 8 m: +4 % Tempo, alle 6 s +1 Seelenenergie je Spieler. Solo: Seelenecho +10 s. |
| Gemeinsame Kraft | `coop_gemeinsame_kraft` | 3 | 1 | Seelenband | Partner ≤ 8 m: +2/4/6 % Schaden. |
| Wiedervereinigung | `coop_wiedervereinigung` | 1 | 1 | Seelenband | ≥ 3 s über 10 m getrennt, dann auf 4 m zusammen: 5 s +15 % Angriffs-/Zaubertempo, je +4 Seelenenergie (15 s Abklingzeit). |
| Rücken an Rücken | `coop_ruecken_an_ruecken` | 3 | 1 | Seelenband | Partner ≤ 5 m: 2/4/6 % weniger Schaden. |
| Schulterschluss ⇄ | `coop_schulterschluss` | 1 | 1 | Gemeinsame Kraft | Partner ≤ 6 m: +5 % Krit-Chance, +10 % erhaltene Heilung. |
| Zangenangriff ⇄ | `coop_zangenangriff` | 1 | 1 | Wiedervereinigung | Partner > 8 m (oder solo): +6 % Schaden, +5 % Tempo. |
| Doppelte Vergeltung | `coop_doppelte_vergeltung` | 1 | 1 | Rücken an Rücken | Wird einer getroffen: nächster Treffer des Partners binnen 3 s +30 %. |
| Deckung | `coop_deckung` | 1 | 1 | Schulterschluss | Getroffen bei Partner ≤ 6 m: Partner 4 s lang 12 % weniger Schaden (8 s Abklingzeit je Spieler). |
| Kreuzfeuer | `coop_kreuzfeuer` | 1 | 1 | Zangenangriff | Treffer bei Partner > 8 m markieren das Ziel 5 s (6 s Abklingzeit je Spieler). |
| Gemeinsame Barriere | `coop_gemeinsame_barriere` | 3 | 1 | Doppelte Vergeltung | Einer fällt unter 35 % LP bei Partner ≤ 10 m: beide 6 s Schild über 8/16/24 % LP (30 s je Spieler). |
| Seelenstrang | `coop_seelenstrang` | 1 | 1 | Deckung / Kreuzfeuer / Gemeinsame Barriere | Strang zwischen den Spielern (≤ 14 m): Gegner darauf erleiden alle 0,5 s je Spieler 15 % Angriffsschaden. |
| Unzerbrechliches Band | `coop_unzerbrechliches_band` | 1 | 3 | Seelenstrang, 14 P | Strang +6 m und verwurzelt 1 s (6 s je Gegner); solange er besteht: 6 % weniger Schaden. |

**Opfer**

| Talent | id | R | K | ← | Wirkung |
|---|---|---|---|---|---|
| Helfende Hand | `coop_helfende_hand` | 3 | 1 | Seelenpakt | +15/30/45 % Wiederbelebungstempo. |
| Geteilte Heilung | `coop_geteilte_heilung` | 1 | 1 | Helfende Hand | 30 % erhaltener Heilung fließen zusätzlich dem Partner zu (≤ 8 m). |
| Letzter Atemzug | `coop_letzter_atemzug` | 1 | 1 | Helfende Hand | Kampfunfähig weiter Grundangriff (50 % Schaden); ein Kill richtet mit 20 % LP wieder auf (1× je Raum). |
| Schutzinstinkt | `coop_schutzinstinkt` | 2 | 1 | Helfende Hand | Partner fällt: 8 s lang 10/20 % weniger Schaden und +10/20 % Tempo. |
| Lebensbund | `coop_lebensbund` | 2 | 1 | Geteilte Heilung | Partner ≤ 8 m: jeder heilt alle 5 s den Verwundeteren um 1/2 % LP. |
| Funke der Hoffnung | `coop_seelenfunke` | 1 | 2 | Letzter Atemzug | +1 Seelenfunke je Expedition. |
| Zäher Lebenswille | `coop_zaeher_lebenswille` | 2 | 1 | Schutzinstinkt | Ausbluten +5/10 s, Kriechen +50 %; Partner kampfunfähig: 1/2 % LP je Sekunde. |
| Märtyrer ⇄ | `coop_maertyrer` | 1 | 1 | Lebensbund | 20 % des Schadens am Verwundeteren gehen halbiert auf den Partner (≤ 10 m), nie tödlich. |
| Phönixpakt ⇄ | `coop_phoenixpakt` | 1 | 1 | Funke der Hoffnung | Wiederbelebte +30 Prozentpunkte LP; nach Wiederbelebung beide 6 s Schild (15 % LP) und 8 s +15 % Schaden. |
| Seelenübertragung ★ | `coop_seelenuebertragung` | 1 | 2 | Zäher Lebenswille | Schaltet den Seelenakt „Seelenübertragung“ frei. |
| Auferstehungswelle | `coop_auferstehungswelle` | 1 | 1 | Märtyrer / Phönixpakt | Partner fällt oder Wiederbelebung: Seelenwelle 150 % Angriffsschaden, 1,5 s Betäubung, 6 m. |
| Seelenbrücke | `coop_seelenbruecke` | 1 | 1 | Seelenübertragung | Seelenübertragung kostet halb so viele LP, Empfänger 5 s Schild über 15 % LP. |
| Lebenspfand | `coop_lebenspfand` | 1 | 3 | Auferstehungswelle / Seelenbrücke, 14 P | Tödlicher Schaden: Partner (> 50 % LP) opfert 30 % LP, Getroffener überlebt mit 30 % (60 s). −6 % max. LP. |

**Einklang**

| Talent | id | R | K | ← | Wirkung |
|---|---|---|---|---|---|
| Seelenresonanz | `coop_seelenresonanz` | 2 | 1 | Seelenpakt | Resonanzfenster +1/2 s; Seelenakt: +3/6 Ultimate-Ladung. Solo: volle Energie ⇒ Resonanz. |
| Seelenlese | `coop_seelenlese` | 3 | 1 | Seelenresonanz | Elite-Kill +4/8/12 Seelenenergie, Kugel +1/2/3. |
| Seelenbarriere ★ | `coop_seelenbarriere` | 1 | 2 | Seelenresonanz | Schaltet den Seelenakt „Seelenbarriere“ frei. |
| Sogwirkung | `coop_sogwirkung` | 1 | 1 | Seelenresonanz | Seelenstoß zieht Gegner (8 m) zuerst 4 m heran und verlangsamt 2 s. |
| Elementarer Einklang | `coop_elementarer_einklang` | 3 | 1 | Seelenlese | Synergie: je Beteiligtem +1/2/3 Seelenenergie und 5 s +2/4/6 % Schaden. |
| Synchronschlag ★ | `coop_synchronschlag` | 1 | 2 | Seelenbarriere | Schaltet den Seelenakt „Synchronschlag“ frei. |
| Läuternde Barriere | `coop_laeuternde_barriere` | 1 | 1 | Seelenbarriere | Seelenbarriere reinigt und macht 2 s immun gegen Kontrolleffekte. |
| Synchronisierte Vernichtung | `coop_synchronisierte_vernichtung` | 1 | 1 | Elementarer Einklang | Beide treffen denselben Gegner binnen 1 s: Detonation 100 % Angriffsschaden, 3 m (5 s je Gegner). |
| Doppelte Explosion ★ | `coop_doppelte_explosion` | 1 | 2 | Synchronschlag | Schaltet den Seelenakt „Doppelte Explosion“ frei. |
| Gezeichnete Beute | `coop_gezeichnete_beute` | 1 | 1 | Synchronschlag | Synchronschlag markiert 6 s und erstattet bei einem Kill 15 Seelenenergie. |
| Kettenreaktion | `coop_kettenreaktion` | 2 | 1 | Synchronisierte Vernichtung | Synergie: Fähigkeits-Abklingzeiten der Beteiligten −1/2 s (4 s Abklingzeit je Spieler). |
| Seelenkelch | `coop_seelenkelch` | 2 | 2 | Doppelte Explosion / Synchronisierte Vernichtung | Maximale Seelenenergie +25/50. |
| Vereinte Macht ★ | `coop_vereinte_macht` | 1 | 3 | Kettenreaktion / Seelenkelch, 16 P | Schaltet den Seelenakt „Vereinte Macht“ frei. |

**Gemeinsamer Schlussstein**

| Talent | id | R | K | ← | Wirkung |
|---|---|---|---|---|---|
| Verschmolzene Seelen | `coop_verschmolzene_seelen` | 1 | 3 | ein Ast-Schlussstein, 30 P | Ultimate bei Partner ≤ 12 m: Partner +15 Ladung. Beide Ultimates binnen 3 s: Seelennova (400 %, 6 m) bei beiden, 8 s +20 % Schaden, je +15 Seelenenergie. |

## 3. Beispiel-Pakte

Die Kaufreihenfolgen sind maschinenlesbar (`id:Rang`) und werden vom Test auf Legalität und Punktsumme geprüft.

### Unzertrennlich (Nahkampf-Duo, z. B. Vernichter + Paladin)

Beide kleben aneinander: Gemeinsame Kraft, Rücken an Rücken und Schulterschluss laufen dauerhaft, Deckung und
Gemeinsame Barriere fangen Spitzen ab, Märtyrer verteilt den Schaden, Lebenspfand rettet vor dem Sturz. Der
kurze Seelenstrang zerschneidet alles, was zwischen die beiden gerät.

Kaufreihenfolge (49 Punkte): `coop_seelenpakt:1, coop_seelenband:1, coop_gemeinsame_kraft:3, coop_ruecken_an_ruecken:3, coop_schulterschluss:1, coop_deckung:1, coop_doppelte_vergeltung:1, coop_gemeinsame_barriere:3, coop_seelenstrang:1, coop_unzerbrechliches_band:1, coop_helfende_hand:1, coop_geteilte_heilung:1, coop_lebensbund:2, coop_maertyrer:1, coop_letzter_atemzug:1, coop_seelenfunke:1, coop_auferstehungswelle:1, coop_lebenspfand:1, coop_seelenresonanz:2, coop_seelenbarriere:1, coop_laeuternde_barriere:1, coop_seelenlese:3, coop_elementarer_einklang:3, coop_synchronisierte_vernichtung:1, coop_verschmolzene_seelen:1, coop_helfende_hand:3, coop_schutzinstinkt:2`

### Zange und Resonanz (Fernkampf + Flankierer, z. B. Arkanistin + Schatten)

Die beiden halten 9–20 m Abstand: Zangenangriff und Kreuzfeuer sind dauerhaft aktiv, der lange Seelenstrang
(Unzerbrechliches Band) wird wie ein Schneidedraht durch die Gegner gezogen und verwurzelt sie. Der Rest fließt
in Einklang: alle Seelenakte, großer Seelenkelch, Kettenreaktion für Synergie-Ketten, zum Schluss das Doppel-Ultimate.

Kaufreihenfolge (49 Punkte): `coop_seelenpakt:1, coop_seelenband:1, coop_wiedervereinigung:1, coop_zangenangriff:1, coop_kreuzfeuer:1, coop_seelenstrang:1, coop_seelenresonanz:2, coop_seelenlese:3, coop_elementarer_einklang:3, coop_synchronisierte_vernichtung:1, coop_kettenreaktion:2, coop_unzerbrechliches_band:1, coop_seelenbarriere:1, coop_sogwirkung:1, coop_synchronschlag:1, coop_gezeichnete_beute:1, coop_doppelte_explosion:1, coop_seelenkelch:2, coop_vereinte_macht:1, coop_verschmolzene_seelen:1, coop_laeuternde_barriere:1, coop_helfende_hand:1, coop_letzter_atemzug:1, coop_seelenfunke:1, coop_geteilte_heilung:1, coop_schutzinstinkt:2, coop_zaeher_lebenswille:2, coop_helfende_hand:2`

### Schutzengel (ein Spieler trägt, einer stützt, z. B. Druidin + Nekromant)

Opfer vollständig: geteilte Heilung, Lebensbund, vier Seelenfunken-Quellen (Funke der Hoffnung, Letzter Atemzug,
Seelenübertragung, Lebenspfand) und Phönixpakt, der jede Wiederbelebung in ein Machtfenster verwandelt.
Band liefert die defensive Nähe, Einklang nur Seelenbarriere mit Läuterung.

Kaufreihenfolge (49 Punkte): `coop_seelenpakt:1, coop_helfende_hand:3, coop_geteilte_heilung:1, coop_letzter_atemzug:1, coop_schutzinstinkt:2, coop_lebensbund:2, coop_seelenfunke:1, coop_zaeher_lebenswille:2, coop_phoenixpakt:1, coop_seelenuebertragung:1, coop_auferstehungswelle:1, coop_seelenbruecke:1, coop_lebenspfand:1, coop_seelenband:1, coop_gemeinsame_kraft:3, coop_schulterschluss:1, coop_deckung:1, coop_ruecken_an_ruecken:3, coop_doppelte_vergeltung:1, coop_gemeinsame_barriere:3, coop_seelenresonanz:2, coop_seelenbarriere:1, coop_laeuternde_barriere:1, coop_sogwirkung:1, coop_verschmolzene_seelen:1, coop_seelenlese:3, coop_seelenstrang:1, coop_elementarer_einklang:1`

### Einsamer Wanderer (Solo, 30 Punkte)

Nur Knoten, die allein wirken: Zangenangriff und Kreuzfeuer sind ohne Partner immer aktiv, Seelenresonanz erlaubt
Solo-Resonanz bei voller Energie, der Seelenkelch macht „voll“ wertvoller, Synchronisierte Vernichtung zündet solo
mit halber Stärke. Wiedervereinigung ist hier nur Durchgangsknoten.

Kaufreihenfolge (30 Punkte): `coop_seelenpakt:1, coop_seelenband:1, coop_wiedervereinigung:1, coop_zangenangriff:1, coop_kreuzfeuer:1, coop_seelenresonanz:2, coop_seelenlese:3, coop_sogwirkung:1, coop_seelenbarriere:1, coop_laeuternde_barriere:1, coop_synchronschlag:1, coop_gezeichnete_beute:1, coop_doppelte_explosion:1, coop_seelenkelch:2, coop_elementarer_einklang:3, coop_synchronisierte_vernichtung:1, coop_vereinte_macht:1`

### Die ersten zwölf Stufen (Einstieg)

Früh spürbar: Nähe-Boni, der erste zusätzliche Seelenakt und ein Sicherheitsnetz.

Kaufreihenfolge (12 Punkte): `coop_seelenpakt:1, coop_seelenband:1, coop_gemeinsame_kraft:2, coop_helfende_hand:1, coop_letzter_atemzug:1, coop_geteilte_heilung:1, coop_seelenresonanz:1, coop_seelenbarriere:1, coop_ruecken_an_ruecken:2`

## 4. Engine-Anforderungen

Die Daten nutzen ausschließlich den Vertrag aus `src/data/types.ts` (keine Vertragsänderung nötig). Alles, was die
Sim zusätzlich können muss, steht hier und – maschinenlesbar – in drei Exporten des Datenmoduls:
`COOP_ENGINE_FLAGS` (Flags + Zahlen), `COOP_EFFECT_SCRIPTS` (Skripte + Argumentnamen), `COOP_SOUL_ACT_UNLOCKS`
(Seelenakt → Knoten). Der Test stellt sicher, dass Baum, Exporte und dieses Dokument übereinstimmen.

### 4.1 Grundregeln

1. **Beide Builds.** Jedes Bundle des Baums liegt in beiden `CompiledBuild`s (ist in `compileBuild` umgesetzt).
   Daraus folgt die Autorenregel des Baums: Ereignisse, die für *beide* Spieler feuern (`onRoomStart`, `onSynergy`,
   `onRevive`, `onInterval`, `onSoulAct` bei Resonanz), wirken nur auf `self`/eigene Umgebung; Seelenenergie-Beträge
   dort gelten „je Spieler“. Einseitige Ereignisse (`onDamaged`, `onLowHp`, `onHit`, `onUltimate`, `onAllyDowned`)
   dürfen `partner`/`allies` treffen.
2. **Rang-Skalierung.** Trigger in `perRank` laufen mit `scale = Rang`; skaliert werden nur Wirkungsgrößen
   (coeff, flat, pct*, amount, seconds, Buff-Statwerte), nie Dauer, Radius, Chance, `icd`, `interval`, Bedingungen
   (entspricht `runEffects`). `descValues` enthalten die skalierten Werte je Rang.
3. **Zählregel für Flags.** `flagCount(flag)` = Anzahl der Nennungen × Rang (`perRank`) bzw. Anzahl der Nennungen
   (`atRank1`). Für geteilten Run-Zustand gilt je nach `scope` in `COOP_ENGINE_FLAGS`:
   - `team_max`: `max` über beide Builds.
   - `team_sum`: Summe über beide Builds, **aber Quellen aus diesem Baum nur einmal zählen**, weil sie in beiden
     Builds stecken: `wert = Σ_Spieler flagCount − (Spielerzahl − 1) × koopAnteil`, wobei `koopAnteil` die Zählung
     nur über `campaign.coopTalents` ist. Betrifft `revive_token_+1` (auch vom Permanent-Baum gesetzt).
   - `player`: Regel des Spielers, dessen Build das Flag trägt.
4. **Buffs** sind über ihre id am Empfänger eindeutig (erneutes Anwenden frischt auf) – so umgesetzt in `addBuff`.
5. **Nähe-Auren** sind `onInterval`-Trigger (1 s) mit 1,5 s Buff-Dauer und wirken daher nur im Kampf.

### 4.2 Ereignisse, die das Koop-System feuern muss

| Ereignis | Verlangtes Verhalten |
|---|---|
| `onSynergy` | Einmal je beteiligtem Spieler pro ausgelöster `SynergyDef` (Duo: beide; Solo-Reaktion: der eine Spieler), mit `synergyId`; Ziel = Gegner im Zentrum der Synergie, falls vorhanden. |
| `onSoulAct` | Für den Spieler, der einen Seelenakt auslöst, nach Abzug der Kosten. Bei Resonanz für beide je einmal. |
| `onRevive` | Je einmal für den Helfer und den Wiederbelebten, nachdem der Wiederbelebte wieder steht (auch bei Seelenübertragung). Bei Selbstrettung (`coop_last_stand`, Letzter Funke) nur für den Geretteten. |
| `onAllyDowned` | Für den noch stehenden Spieler in dem Moment, in dem der Partner kampfunfähig wird. Nicht, wenn dadurch beide am Boden sind. |

### 4.3 Flags

Zahlen stehen in `COOP_ENGINE_FLAGS[flag].params`. „Direkter Treffer“ = Schadensinstanz ohne `HF.Proc` und ohne
`HF.Dot` mit Schaden > 0.

| Flag | Gesetzt von | Scope | Verlangtes Verhalten |
|---|---|---|---|
| `soul_energy_max_+25` | Seelenkelch (je Rang) | team_max | Maximale Seelenenergie = 100 + 25 je Zählung. `World.addSoulEnergy` und `RunState.soulEnergyMax` müssen den Wert statt der Konstante nutzen; Kosten der Seelenakte bleiben gleich. |
| `revive_token_+1` | Funke der Hoffnung | team_sum | +1 Seelenfunke je Zählung zu Expeditionsbeginn (Grundwert 2). Zählregel 4.1.3 beachten. |
| `resonance_window_+1` | Seelenresonanz (je Rang) | team_max | Resonanzfenster = 2 s + 1 s je Zählung. |
| `soul_echo_duration_+10` | Seelenband | team_max | Das Seelenecho (Solo-Ersatz an Platten usw.) hält 20 s + 10 s je Zählung. |
| `coop_tether_range_+6` | Unzerbrechliches Band | team_max | Reichweite des Seelenstrangs +6 m je Zählung (14 m → 20 m). |
| `revive_hp_+10` | Phönixpakt (3 Nennungen = +30) | player (Wiederbelebter) | Rückkehr-LP bei Wiederbelebung = 40 % + 10 Prozentpunkte je Zählung (0,1 der maximalen LP). Gleiches Flag wie im Permanent-Baum. Gilt nicht für `coop_last_stand`. |
| `bleedout_time_+5` | Zäher Lebenswille (je Rang) | player (Gestürzter) | Ausbluten dauert 30 s + 5 s je Zählung. Gleiches Flag wie im Charakterbaum. |
| `downed_crawl_speed_+50` | Zäher Lebenswille | player (Gestürzter) | Kriechtempo im kampfunfähigen Zustand × (1 + 0,5 je Zählung), also +50 %. |
| `resonance_solo_full_energy` | Seelenresonanz | player | Nur wenn genau ein Spieler im Run ist: Wird ein Seelenakt bei Seelenenergie = Maximum ausgelöst, läuft er als Resonanz (`resonance: true`) und verbraucht die gesamte Energie statt der normalen Kosten. |
| `coop_shared_heal_30` | Geteilte Heilung | player (Geheilter) | Jede Heilung, die ein Spieler erhält (Rohbetrag nach healPower/healTaken, vor dem Abschneiden am Maximum; Fähigkeiten, Tränke, Lebensraub, Trigger – nicht der Stat `hpRegen` und nicht die Rückkehr-LP), wird zu 30 % auf den Partner kopiert, wenn dieser lebt, nicht kampfunfähig und höchstens 8 m entfernt ist. Die Kopie skaliert nicht erneut, feuert kein `onHeal` und wird nie weiterkopiert. |
| `coop_double_retaliation` | Doppelte Vergeltung | player (Getroffener) | Erleidet Spieler A einen gegnerischen Treffer (auch wenn ein Schild ihn schluckt; nicht DoT, nicht umgeleiteter/geopferter Schaden), wird Partner B für 3 s „bereit“ (auffrischend, HUD-Buff „Vergeltung“, Icon `slash:blood`). Bs nächster direkter Treffer erhält ×1,3 Schaden (als `more`, Bonus 30 %) und verbraucht die Bereitschaft. |
| `coop_sync_kill` | Synchronisierte Vernichtung | team_max | Je Gegner Zeit und Spieler des letzten direkten Treffers merken. Trifft der andere Spieler denselben Gegner innerhalb von 1 s direkt und ist die Detonation dieses Gegners bereit (5 s je Gegner): Detonation am Gegner, Koeffizient 1 (100 % Angriffsschaden des zweiten Treffenden) als Seelenschaden an allen Gegnern im Radius 3 m, `HF.Proc | HF.Aoe`, VFX `fx_soul_explosion`. Solo (ein Spieler im Run): zwei direkte Treffer mit verschiedenen Fähigkeits-ids innerhalb 1 s zählen, Stärke × 0,5. Feuert kein `onSynergy`. |
| `coop_tether` | Seelenstrang | team_max | Der Strang besteht, solange beide Spieler leben, nicht kampfunfähig und höchstens 14 m (+ `coop_tether_range_+6`) voneinander entfernt sind. Alle 0,5 s (nur im Kampf): jeder Gegner, dessen Kreis die Strecke Spieler–Spieler mit halber Breite 0,6 m schneidet, erleidet zwei Schadensinstanzen – je Spieler Koeffizient 0,15 (15 % seines Angriffsschadens), Seelenschaden, `HF.Proc | HF.Aoe | HF.NoCrit`. Renderer: sichtbare Verbindung zwischen den Spielern, solange der Strang besteht (Vorschlag: VFX-id `fx_soul_tether`, Stil `soul`). |
| `coop_tether_root` | Unzerbrechliches Band | team_max | Strang-Ticks wenden zusätzlich `root` für 1 s an; je Gegner höchstens alle 6 s. Übliche CC-Regeln (Bosse, `unstoppable`) gelten. |
| `coop_last_stand` | Letzter Atemzug | player (Gestürzter) | Ein kampfunfähiger Spieler darf seinen Grundangriff benutzen (keine Fähigkeiten, Dash, Ultimate, Trank, Seelenakt), Schaden × 0,5 (`more`). Tötet er dabei einen Gegner und steht der Partner noch (nicht kampfunfähig), richtet er sich sofort ohne Seelenfunken auf: LP = 20 % der maximalen LP (0,2), übliche 2 s Unverwundbarkeit, `onRevive` nur für ihn. 1 Nutzung je Raum und Spieler. HUD: Hinweis im Kampfunfähig-Overlay. |
| `coop_damage_share_20` | Märtyrer | player (Getroffener) | Erleidet Spieler A Schaden D (nach eigener Minderung, vor Schilden) und ist Partner B lebendig, nicht kampfunfähig, höchstens 10 m entfernt und prozentual gesünder als A: A erleidet 0,8 D; 20 % (0,2 D) werden umgeleitet und mit 0,5 multipliziert, B erleidet also 0,1 D als wahren Schaden (erst Schild, dann LP), der B nie unter 1 LP bringt und keinerlei Trigger, Vergeltung oder erneute Umleitung auslöst. |
| `coop_life_pledge` | Lebenspfand | player (Getroffener) | Würde Spieler A sterben/kampfunfähig werden (nach Schilden und nach eigenen Todesschutz-Flags anderer Bäume) und hat Partner B mehr als 50 % LP (0,5) und ist das gemeinsame Pfand bereit (ein Timer je Run, 60 s): Der Treffer wird annulliert, B verliert 30 % seiner maximalen LP (0,3; direkter LP-Verlust, keine Trigger), A wird auf 30 % seiner maximalen LP gesetzt und ist 1 s unverwundbar. Der LP-Malus des Knotens ist ein normaler Stat (`maxHp inc −0,06`). |
| `soulact_seelenstoss_pull` | Sogwirkung | player (Auslöser) | Vor der Stoßwelle von `seelenstoss`: Gegner im Radius 8 m um den Auslöser werden 4 m zu ihm gezogen (nicht über ihn hinaus; Bosse/`unstoppable` immun). Danach normale Wirkung; jeder von der Welle Getroffene erhält `slow` für 2 s. |
| `soulact_seelenbarriere_cleanse` | Läuternde Barriere | player (Auslöser) | Jeder Spieler, der die Barriere von `seelenbarriere` erhält, wird zusätzlich von allen Debuffs gereinigt und erhält `unstoppable` für 2 s. |
| `soulact_synchronschlag_mark` | Gezeichnete Beute | player (Auslöser) | Von `synchronschlag` getroffene Gegner erhalten `mark` für 6 s. Tötet die Aktivierung mindestens einen Gegner, werden 15 Seelenenergie erstattet (einmal je Aktivierung und Spieler). |
| `soulact_seelenuebertragung_lifebond` | Seelenbrücke | player (Auslöser) | LP-Kosten von `seelenuebertragung` × 0,5 (übertragene Wirkung unverändert). Der Empfänger erhält einen Schild über 15 % seiner maximalen LP (0,15) für 5 s – auch wenn der Akt wiederbelebt. |
| `soulact_unlock_seelenbarriere` | Seelenbarriere | team_max | Kein eigenes Verhalten; Marker „Akt freigeschaltet“ (redundant zu `unlockNode`, nutzbar für Skripte/UI). |
| `soulact_unlock_synchronschlag` | Synchronschlag | team_max | wie oben |
| `soulact_unlock_seelenuebertragung` | Seelenübertragung | team_max | wie oben |
| `soulact_unlock_doppelte_explosion` | Doppelte Explosion | team_max | wie oben |
| `soulact_unlock_vereinte_macht` | Vereinte Macht | team_max | wie oben |

**Reihenfolge bei tödlichem Schaden:** Schilde → eigene Todesschutz-Flags anderer Bäume (z. B.
`cheat_death_per_room`) → `coop_life_pledge` → kampfunfähig (danach steht `coop_last_stand` zur Verfügung).
**Reihenfolge bei erlittenem Schaden:** eigene Minderung → `coop_damage_share_20` → Schilde → LP.

### 4.4 Effekt-Skripte (`registerEffectScript`)

Beide Skripte werden über normale Trigger aufgerufen (`{ op: 'script', id, args }`), laufen also je Spieler mit
dessen Actor als Quelle. Zustände je Spieler sind im Spielerzustand zu halten (keine Allokation pro Aufruf).

**`coop_reunion`** (Wiedervereinigung; `onInterval` 0,5 s) – Argumente `apartDist` 10, `apartTime` 3, `nearDist` 4,
`haste` 0,15, `duration` 5, `soulEnergy` 4, `icd` 15:

1. Partner fehlt, ist tot oder kampfunfähig → Zustand zurücksetzen, Ende.
2. Abstand > `apartDist`: Beginn der Trennung merken (falls noch nicht gesetzt). Dauert die Trennung ≥ `apartTime`,
   ist der Spieler „geladen“. Abstand ≤ `apartDist` und nicht geladen → Trennungsbeginn verwerfen.
3. Geladen, Abstand ≤ `nearDist` und `icd` abgelaufen: Buff `coop_wiedervereinigung` („Wiedervereinigung“, Icon
   `teleport:soul`) auf sich selbst mit `attackSpeed add haste` und `castSpeed add haste` für `duration` Sekunden,
   `World.addSoulEnergy(soulEnergy)`, `icd` starten, Zustand zurücksetzen. Da beide Spieler das Skript ausführen,
   entstehen insgesamt 2 × `soulEnergy`.

**`coop_combined_ultimate`** (Verschmolzene Seelen; `onUltimate`) – Argumente `window` 3, `coeff` 4, `radius` 6,
`power` 0,2, `duration` 8, `soulEnergy` 15:

1. Zeitpunkt des eigenen Ultimates merken.
2. Hat der Partner (lebendig, nicht kampfunfähig) sein Ultimate höchstens `window` Sekunden zuvor gezündet und wurde
   dessen Zeitstempel noch nicht für eine Verschmelzung verbraucht: Für **beide** Spieler jeweils an ihrer Position
   `coeff` × eigener Angriffsschaden als Seelenschaden an allen Gegnern im `radius` (`HF.Proc | HF.Aoe`, VFX
   `fx_soul_explosion`), Buff `coop_verschmolzene_seelen` („Verschmolzene Seelen“, Icon `duo:legendary`) mit
   `power add power` für `duration` Sekunden und insgesamt 2 × `soulEnergy` Seelenenergie. Beide Zeitstempel verbrauchen.
3. Solo: kein Effekt.

### 4.5 Seelenakte: `unlockNode`

`seelenstoss` bleibt ohne `unlockNode` (von Beginn an verfügbar). Für die übrigen fünf `SoulActDef`s:

| SoulActDef | `unlockNode` |
|---|---|
| `seelenbarriere` | `coop_seelenbarriere` |
| `synchronschlag` | `coop_synchronschlag` |
| `seelenuebertragung` | `coop_seelenuebertragung` |
| `doppelte_explosion` | `coop_doppelte_explosion` |
| `vereinte_macht` | `coop_vereinte_macht` |

Ein Akt ist verfügbar, wenn `campaign.coopTalents[unlockNode] >= 1`. Die Knotentexte beschreiben die Akte bewusst
nur grob; maßgeblich sind `SoulActDef.desc`/`resonanceDesc`. Die Aufwertungs-Flags aus 4.3 setzen nur voraus, dass
`seelenstoss` eine Stoßwelle um den Auslöser ist, `seelenbarriere` Spielern eine Barriere gibt, `synchronschlag`
Gegner trifft und `seelenuebertragung` eigene LP kostet.

### 4.6 Bereits erfüllte Voraussetzungen (Stand der Sim beim Schreiben)

`partnerWithin` / `partnerBeyond` / `partnerDowned` (`combat/triggers.ts`), Ziel `lowestAlly`/`allies`/`partner`,
`shield`/`heal` mit `pctMaxHp` des Empfängers, `cooldown` ohne `ability` (= alle Fähigkeits-Slots), Rang-Skalierung
und Buff-Auffrischung (`combat/effects.ts`, `combat/buffs.ts`). `partnerBeyond` ist ohne (lebenden) Partner erfüllt –
das ist die Grundlage der Solo-Tauglichkeit von Zangenangriff und Kreuzfeuer und so beabsichtigt.

### 4.7 Solo-Verhalten

| Talent | Solo |
|---|---|
| Seelenpakt, Seelenlese, Seelenkelch, alle Seelenakte und Akt-Aufwertungen | voll wirksam |
| Seelenband | nur der Seelenecho-Bonus (`soul_echo_duration_+10`) |
| Zangenangriff, Kreuzfeuer | dauerhaft aktiv (kein Partner = „weiter als 8 m“) |
| Seelenresonanz | Fenster egal; dafür `resonance_solo_full_energy` |
| Elementarer Einklang, Kettenreaktion | wirken auf Solo-Elementarreaktionen (`onSynergy` feuert auch dort) |
| Synchronisierte Vernichtung | zwei verschiedene Fähigkeiten binnen 1 s, halbe Stärke |
| Auferstehungswelle, Phönixpakt | nur über den Letzten Funken (`onRevive`) |
| übrige Band-/Opfer-Knoten, Verschmolzene Seelen | ohne Wirkung (brauchen den Partner) |

### 4.8 Balancing-Notizen

- Maximale dauerhafte Nähe-Boni (alles gleichzeitig, ≤ 5 m): +6 % Schaden, +5 % Krit, 1 − 0,94 · 0,94 ≈ 11,6 %
  weniger Schaden, mit Deckung kurzzeitig ≈ 22 %.
- Lebensbund heilt im Duo bis zu 0,8 % LP/s (Rang 2), nur im Kampf und nur den Verwundeteren.
- Seelenenergie aus dem Baum (Duo, ohne Synergien): Seelenband 0,33/s in der Nähe, Seelenpakt 6 je Raum.
- Der Seelenstrang verursacht im Duo 0,6 × Angriffsschaden je Sekunde und Gegner – bewusst unter einem
  Grundangriff; sein Wert liegt in der Fläche und (mit Unzerbrechlichem Band) in der Verwurzelung.
