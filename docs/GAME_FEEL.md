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
