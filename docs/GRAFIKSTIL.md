# Grafikstil „Kupferstich" – genaue Beschreibung

Stand: 22.12.2026. Diese Datei beschreibt den Stil so, dass ihn jemand ohne Kenntnis des Codes nachzeichnen, bewerten
oder an einen Bildgenerator weitergeben kann. Technische Rezepte: `docs/lookdev/A/LOOK.md`.

## 1. Der Stil in drei Sätzen

ROGUE DUO – ECLIPSE sieht aus wie ein handkolorierter Kupferstich aus einem verbotenen Buch über das Ende der Sonne. Die
Welt ist echtes 3D, wird aber wie eine Druckplatte gezeichnet: dunkle Tuschekonturen, zwei flache Lichtstufen, und wo
Licht in Schatten übergeht, stehen gravierte Linien statt eines Verlaufs. Die Farben sind gedämpft wie Aquarell auf
altem Papier; kräftig leuchten nur Licht, Seelenmagie und Gefahr.

**Stimmung:** düster, feierlich, geheimnisvoll, alt. Nicht niedlich, nicht knallig, nicht fotorealistisch.

## 2. Bildaufbau

| Merkmal | Festlegung |
|---|---|
| Kamera | schräg von oben, 55° Neigung, Bildwinkel 35°, folgt den Helden, dreht sich nie |
| Format | Querformat, ausgelegt auf 852 × 393 Punkte (iPhone 15 Pro) |
| Sonne | immer an derselben Stelle: links oben, 50° hoch; alle Schatten fallen nach rechts unten |
| Bühne | hohe Dinge stehen hinten und seitlich; vor den Helden ist die Bühne offen |
| Sichtfreiheit | Bäume, Säulen und Bögen zwischen Kamera und Held ziehen sich in ihren Fuß zurück, statt durchsichtig zu werden |
| Helligkeit | etwa 50 % Schatten, 35 % Halbton, 15 % Licht; der begehbare Boden ist die hellste und ruhigste Fläche |

## 3. Linie, Licht und Schatten

**Kontur.** Jede Form hat eine Außenlinie aus violettschwarzer Tusche (`#160f24`), nie reines Schwarz. Je größer der
Abstand zum Hintergrund, desto kräftiger die Linie. Innenlinien an Falten und Kanten sind dünner. Kleine Pflanzen
verlieren ihre Kontur, damit das Bild ruhig bleibt.

**Zwei Lichtstufen.** Eine Fläche ist im Licht, im Halbton oder im Schatten, mit klarer Kante dazwischen. Weiche
Verläufe und Hochglanz gibt es nicht.

**Schraffur.** Dunkelheit entsteht durch feine, parallele Stichellinien, in tiefen Schatten durch Kreuzschraffur. Die
Striche schwellen an, brechen ab und haften fest am Gegenstand; sie schwimmen nie über das Bild. Stein, Moos, Laub und
Haut werden eher punktiert als schraffiert.

**Schatten.** Schatten sind eine getönte Lasur, meist violettblau, nie schwarz.

**Koronakante.** Konturen, die zur verfinsterten Sonne zeigen, tragen eine dünne Linie aus fahlem Gold (`#ffd58a`), in
der Frostkrone aus Eisblau. Sie löst jede Figur vom Hintergrund.

**Licht hat eine Form.** Licht erscheint als Fleck mit Rand: Lichtinseln, Laternenkreise, kleine Sicheln unter
Blätterdächern. Kein Nebelschein über dem ganzen Bild.

## 4. Farbe

- Umgebung unter 25 % Sättigung, Figuren unter 65 %. Voll gesättigt sind nur Leuchtendes und Gefahr.
- Höchstens zwei Leuchtfarben je Raum: eine kühle und eine warme.
- Reines Schwarz und reines Weiß kommen als Flächen nicht vor.

| Rolle | Farbe | Bedeutung |
|---|---|---|
| Tusche | `#160f24` | Kontur und Schraffur |
| Koronagold | `#ffd58a` | Sonne, eigener Held, Kostbares |
| Seelentürkis | `#44e6cf` | Partner, Koop, Seelenenergie, Hilfe |
| Gefahrenrot | `#ff2f14` | gegnerische Angriffe, sonst nichts |
| Glut | `#ff6a14` | gefährlicher Boden, Feuer |
| Heilgrün | `#8be05a` | Heilung |
| Knochen | `#e4d8ba` | Masken, Hörner, Papier, Schrift |

## 5. Formen

- **Kopf, Schultern, Rücken und Waffe zählen.** Von schräg oben sieht man vor allem sie, darum tragen sie die Silhouette.
- **Drei Größenstufen je Figur:** eine Großform (Umhang, Mantel, Geweih), zwei bis drei mittlere Formen, wenige Details.
- **Nie ganz symmetrisch, nie ganz gerade.** Jede Figur hat etwas nur auf einer Seite; Ruinen neigen sich, Steine fehlen.
- **Stein aus einzelnen Quadern** mit abgekanteten, hellen Graten; gewachsene Dinge haben weiche, durchgehende Formen.
- **Größen:** Held etwa 2 m, kleine Gegner etwa 1,5 m, Wächter und Bosse meist 5 bis 7 m. Heldenwaffen sind etwas
  größer als glaubwürdig.

## 6. Helden

| Klasse | Silhouette | Farben |
|---|---|---|
| Vernichter | schwarzer Keil: Stahlplatten, große Hörner auf den Schultern, Fellkragen, riesige Waffe | Blaustahl, Ochsenblutrot, Glutorange |
| Arkanistin | schlanke Säule: hoher Flügelkragen, silbernes Haar, schwebende Runen | Mitternachtsblau, Violett, Gold |
| Schatten | gespannte Feder: geduckt, Kapuze, zwei Klingen, lange Schalenden | fast schwarzes Leder, grelles Violett |
| Druidin | der Wald geht: breite Geweihkrone, Kupferzopf, Mantel aus Blättern | Moosgrün bis Herbstgold, Rinde |
| Paladin | Turm mit der Sonne im Rücken: geschlossene Rüstung, Flügelhelm, drehender Strahlenkranz | Elfenbein, Lapisblau, Gold |
| Nekromant | hängende Gestalt: tiefe Kapuze, Knochenmaske, Rippenfächer, zerfetzter Mantel, drei Seelenlichter | Grauschwarz, Knochen, Türkis |

Unter dem eigenen Helden liegt ein gezackter Goldring, unter dem Partner ein türkiser. Umhänge, Haare und Schals
schwingen nach.

## 7. Gegner und Bosse

- Gegner tragen möglichst eine helle Knochenmaske oder einen anderen hellen Lesepunkt am Kopf.
- Der Körper ist dunkel und leuchtet von innen: Augen, Rippen, Risse, Herz.
- Alle Gegner eines Gebiets bestehen aus demselben Material wie ihre Welt.
- Gewöhnliche Gegner haben einen dünnen roten Bodenring, Elite und Bosse einen Runenkreis.
- Bosse haben eine einzige große Lichtquelle als Blickfang und verändern ihre Gestalt sichtbar je Kampfphase.

## 8. Die Welt

Jedes Gebiet hat eigene Baustoffe, eigenes Licht und eine eigene Lesart der schwarzen Sonne.

| Gebiet | Farbwelt | Boden und Formen | Leuchten |
|---|---|---|---|
| Zuflucht „Letztes Licht" | warmes Pflaster, violetter Abend | Lager um ein großes Feuer, Fachwerk, runder Platz | Feuer, Laternen |
| Der flüsternde Wald | Oliv, Umbra, Knochengrau | Moospflaster, alte Bäume mit Gesichtern, Tempelreste | türkise Pilze, Bernsteinlaternen |
| Aschelande | Aschgrau, Basalt, Ziegel, Ocker | gesprungene Platten, Schmieden, Festungsmauern, Schlote | Glutorange |
| Das versunkene Königreich | Kalkgrau, Petrol, Grünspan, Koralle | geflutete Platten, Rippenbögen, Statuen, Tang | Meerblau, Messinglampen |
| Frostkrone | Schneeblau, Stahl, Silber | Schnee, Eisflächen mit Rissen, Zinnen, Königsstatuen | Eisblau, einzelne Feuer |
| Die vergessene Wüste | Sand, Messing, Leinen | Dünen mit Rippeln, versandete Quader, Grüfte, Archive | Türkis und Gold |
| Der Abgrund | Violettgrau, bleicher Palaststein | Schollen über dem Nichts, Ketten, Kristalle; Gold strahlt von unten | Koronagold, Magenta in Rissen |
| Reich der Finsternis | Knochen, Schiefer, Altgold, Weinrot | Gassen, Gericht, Knochenfelder, Thronhof | Koronagold, Karmesin, Violett |

**Boden:** Jeder Raum wird als ein Bild gemalt, nicht aus Kacheln gelegt. In der Mitte ist er ruhig, am Rand reich an
Laub, Geröll, Asche oder Schnee. Pflaster bedeutet Weg, gewachsener Boden bedeutet Fläche.

**Rand:** Räume enden an Böschungen, Mauern, Schluchten oder Wasser. Dahinter geht die Landschaft weiter.

## 9. Wiederkehrende Zeichen

1. **Schwarze Sonne:** schwarze Scheibe mit goldenem Strahlenkranz, als Siegel im Boden, auf Umhängen, in Arenen und in
   der Oberfläche.
2. **Spiegelung:** In Wasser sieht man die verfinsterte Sonne, die sonst außerhalb des Bildes steht. Im Abgrund liegt sie
   unter dem Boden.
3. **Lichtsicheln** auf dem Boden unter Laub und Trümmern.
4. **Knochenmasken** bei allem, was jagt.

## 10. Effekte

- Effekte sind Materie: Flammen, Eissplitter, Blüten und Funken sind kleine gezeichnete Körper mit Kontur.
- **Gegnerische Angriffe:** rote, schraffierte Bodenfläche mit heller Kante, die sich bis zum Einschlag füllt. Gefülltes
  Rot am Boden heißt immer Gefahr.
- **Eigene Fähigkeiten:** Elementfarbe, dünner Doppelring, der Boden bleibt sichtbar.
- Ein Treffer besteht aus Form (Hieb, Stern), Materie (Funken, Splitter) und Spur (Riss, Spritzer) und ist nach Sekunden-
  bruchteilen vorbei. Figuren werden höchstens 0,2 Sekunden verdeckt.
- Schadenszahlen: helle Serifenziffern mit Tuscherand.

## 11. Menüs und Anzeigen

- Dunkle Tafeln in Nachtviolett (`#1d1928`) auf Tinte (`#0b0a10`), feine Goldlinien (`#d9b36a`), verzierte Ecken.
- Überschriften in **Cinzel** (klassische Großbuchstaben-Antiqua), Text in **Alegreya Sans**.
- Einfarbige Symbole. Fähigkeiten liegen in runden Knöpfen, die im Kampf durchscheinen.
- Kurze, weiche Übergänge. Kein Hüpfen, kein Glanz, keine bunten Verläufe.

## 12. Was nicht zum Stil gehört

Fotorealismus und Fototexturen · glänzendes Plastik · weiche Rundum-Schatten · Neonfarben auf großen Flächen · niedliche
Comicproportionen · sichtbare Kacheln und Bauklotzformen · Leuchten auf allem · Nebel, der das Spielfeld verschleiert ·
rote Dekoration, die wie eine Warnfläche aussieht.

## 13. Kurzfassung für Bildgeneratoren

> Dark fantasy action roguelite, 3D scene rendered like a hand-coloured copperplate engraving from a forbidden old book.
> High three-quarter top-down view (55 degree pitch, narrow field of view), landscape format. Bold, slightly irregular
> violet-black ink outlines, flat two-step cel light, shadows drawn as fine engraved hatching and cross-hatching,
> stippling on stone and moss, no soft gradients. Muted aged-paper watercolour palette (bone, umber, olive, violet
> grey); saturated colour only in pale corona gold, soul turquoise and hatched red danger zones. Thin pale-gold rim light
> on edges facing an eclipsed sun at the upper left, tinted violet-blue shadows falling to the lower right. Walkable ground is the
> lightest and calmest area, details gather at the edges. Strong readable silhouettes seen from above, enemies with
> pale bone masks and inner glow, colossal bosses. Recurring motif: black sun disc with a golden ray corona. Solemn,
> ancient, mysterious mood. Not photorealistic, no glossy plastic, no neon, no cute proportions, no visible tiles.

Für ein bestimmtes Gebiet dessen Farbwelt, Boden und Leuchten aus Abschnitt 8 anhängen.
