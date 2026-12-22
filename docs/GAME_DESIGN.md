# Game Design – verbindliche Regeln

Dieses Dokument hält die Systemregeln fest, auf die sich Sim, Meta, UI und Inhalte einigen. Zahlen sind
Startwerte fürs Balancing; Strukturen sind verbindlich.

## 1. Kern

- Sim-Ebene: 2D (x, y) in Metern, 60 Hz. Spieler-Radius 0,45 m, Grundtempo 6 m/s. Räume 24×16 bis 52×40 m.
- Steuerung: linker Stick Bewegung; rechts Angriff (halten = Dauerangriff), 3 Fähigkeiten, Dash, Ultimate, Trank,
  Seelenakt, kontextuelle Interaktion. Alle Fähigkeiten zielen automatisch sinnvoll (nächster Gegner in
  Blickrichtung bevorzugt, AoE auf Gegnerhaufen); optionales manuelles Zielen durch Ziehen des Buttons.
- Schaden: `Grundschaden = weaponDamage × coeff × (1+power+Σ passender dmg_*-Boni) × Π more`; Krit ×(1,5+critDamage);
  Rüstung mindert physisch `100/(100+armor)`, Resistenzen mindern Elemente (Kappe 75 %); `damageTaken` multiplikativ.
- Ressourcen je Klasse: Wut (Vernichter), Mana (Arkanistin), Fokus (Schatten), Essenz (Druidin), Glaube (Paladin),
  Seelenkraft (Nekromant).

## 2. Build-System

Alles, was einen Charakter verändert, ist ein `ModBundle` (Stats, Ability-Mods, Trigger, Flags, freigeschaltete
Fähigkeiten): Klassenpassiv, Talente, Items (implizit, Affixe, legendäre Kraft, Set-Boni, Verzauberung,
Waffenmods), Artefakte (+Resonanzen), Run-Segen, Elixiere, Koop-Talente, Hub-Boni, Expeditions-Modifikatoren.

Punkte-Pools:
- **Klassenpunkte**: 1 pro Klassenlevel (max. Level 60) + Bonus aus Quests/Bossen → Klassenbaum, 3 Spezialisierungs-
  bäume, Modifikationsbaum, Passivbaum der Klasse.
- **Charakterpunkte**: 1 pro Seelenrang (kontoweit) → allgemeiner Charakterbaum.
- **Seelenscherben** (dauerhafte Währung) → permanente Freischaltungen (`permanent`-Baum, Kosten je Rang in Scherben, nicht zurücksetzbar).
- **Paktpunkte**: 1 pro Paktstufe (geteilt) → Koop-Baum.
- **Freischaltstufen (klassenübergreifend verbindlich):** Die beiden Fähigkeitsknoten jeder Spezialisierung verlangen
  Klassenstufe 4 bzw. 8, der Ultimate-Knoten Stufe 12. Spezialisierungsfähigkeiten haben kein `unlockLevel` in der
  Fähigkeitsdefinition – sie kommen ausschließlich über ihre Talentknoten.
- Respec: jederzeit im Hub (nicht im Kampf); kostet Gold, steigend mit ausgegebenen Punkten (`25 × Punkte`),
  erste Rücksetzung je Baum gratis.

## 3. Koop

- **Seelenband**: Beide Spieler teilen **Seelenenergie** (0–100). Quellen: Kills, Synergien, Nähe zum Partner,
  Talente. Senke: **Seelenakt** (je Spieler einer ausgerüstet, eigene Taste). Lösen beide innerhalb von 2 s aus →
  **Resonanz** (verstärkter gemeinsamer Effekt).
- **Synergien** (`SynergyDef`): Status+Treffer, Zone+Fähigkeit, Status+Status, Zone+Zone, Fähigkeit+Fähigkeit.
  Im Koop müssen die Hälften von verschiedenen Spielern stammen; solo zünden „Elementarreaktionen" abgeschwächt.
- **Wiederbelebung**: 0 LP → *kampfunfähig* (30 s Ausbluten, kriechen möglich). Partner kanalisiert 3 s in 2 m
  Reichweite (verwurzelt, Schaden unterbricht). Kostet einen **Seelenfunken** (Start: 2 pro Expedition, geteilt; mehr
  durch Portalstufen und Talente);
  Rückkehr mit 40 % LP und 2 s Unverwundbarkeit. Ohne Funken: nur per Seelenakt „Seelenübertragung" (opfert LP).
  Beide kampfunfähig → Expedition gescheitert (Teilbelohnung bleibt). Solo: ein „Letzter Funke" (Selbstrettung) pro Run,
  jeder zusätzliche Seelenfunke zählt als weiterer.
- **Koop-Rätsel/-Mechaniken**: Doppel-Druckplatten, Barrierenhalter, Boss-Runen, Doppelkristalle. Solo-Ersatz:
  „Seelenecho" (Interaktion setzt ein Echo, das eine Platte 20 s hält).
- **Loot**: Gold/Material/Scherben für beide; Ausrüstung pro Spieler für dessen Klasse gewürfelt.
- **Abstimmungen** (Türen, Ereignisse, Dialogentscheidungen): beide wählen; bei Uneinigkeit entscheidet der
  „Seelenwürfel" des Hosts sichtbar per Zufall. Türen: beide müssen im Türfeld stehen.

## 4. Expeditionen

- Start am Portal im Hub: Gebiet → Expedition (Story-Etappe oder „Freie Expedition") → Schwierigkeit →
  optionale Modifikatoren (Risiko erhöht Belohnungsmultiplikator).
- Karte: geschichteter Graph (9 Ebenen in freien, 10–13 in Story-Expeditionen, 2–3 Knoten je Ebene, nur
  Nachbarverbindungen). Garantien: nie mehr als zwei gewöhnliche Kämpfe nacheinander auf einem Weg, Händler oder
  Rast vor dem Finale, mindestens ein Schrein, Elite-Anzahl nach Schwierigkeit, Story-Räume für offene Story-Beats.
- Raumtypen: Kampf, Elite, Schatz, Händler, Ereignis, Schrein (Segen-Wahl), Geheim, Herausforderung, Rast,
  Seelenrätsel, Story, Siegelwächter (Mini-Boss), Boss.
- Run-Währung **Seelenscherben** (geteilt) für Händler; Rest wird am Ende in dauerhafte Scherben umgewandelt.
- **Segen** (`BoonDef`): temporäre Run-Verstärkungen, jeder Spieler wählt 1 aus 3.
- Dauer: 15–30 Minuten.

## 5. Kampagne

- 7 Gebiete = 7 Kapitel = 7 Siegel. Je Gebiet 3 Story-Expeditionen: **Erkundung** (Finale: Siegelwächter),
  **Tiefe** (Finale: zweiter Siegelwächter), **Siegel** (Finale: Hauptboss). Abschluss schaltet das nächste Gebiet frei.
- Story-Vermittlung: Zwischensequenzen (`CutsceneDef`: Kamerafahrten, Letterbox, Titelkarten, Umgebungswechsel),
  Dialoge mit Entscheidungen, Story-Räume, Dokumente/Erinnerungen (Bibliothek), Boss-Akten, Umgebungsdetails.
- Entscheidungen setzen Flags, die spätere Dialoge, Belohnungen und das Ende beeinflussen.
- Schwierigkeitsgrade: Wanderer → Veteran → Albtraum → Verdammnis; nach dem Finale **Ewige Finsternis** (NG+)
  mit neuen Gegnerfähigkeiten, veränderten Bossphasen, exklusiven Modifikatoren, Items und Lore.

## 6. Hub – Die Letzte Zuflucht

Begehbare 3D-Szene, beide Spieler laufen frei. Gebäude (je 5 Stufen, sichtbar wachsend): Schmied, Alchemist,
Artefaktmeister, Bibliothek, Trainingshalle, Expeditionsportal, Trophäenhalle. Skilltree und Inventar sind im
Hub jederzeit über das Menü erreichbar.

## 7. Items

Seltenheiten: Gewöhnlich (0 Affixe) · Ungewöhnlich (1–2) · Selten (3–4) · Episch (4–5 + stärkere Tiers) ·
Legendär (Unique mit Kraft) · Mythisch (Unique mit Kraft + Zusatzeffekt, nur hohe Schwierigkeit/NG+).
Slots: Waffe, Helm, Rüstung, Handschuhe, Stiefel, Amulett, 2 Ringe, 2 Artefakte. Schmied: Aufwerten (+0…+10),
Verzaubern, Waffenmods, Zerlegen → Materialien, Herstellen. Inventar: sortieren, filtern, vergleichen, sperren.
