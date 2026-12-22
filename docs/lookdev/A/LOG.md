# Protokoll: Stil A „Kupferstich"

Jeder Schritt: Bild ansehen, Mangel benennen, ändern, erneut ansehen. Ausgangspunkt war ein unterbrochener
Zwischenstand mit funktionierendem Tusche-Shader, Kontur aus der Tiefe und ersten Fassungen von Boden und Klassen.

| # | Was am Bild nicht stimmte | Was ich geändert habe | Ergebnis |
|---|---|---|---|
| 1 | Überladene Fläche ohne Blickführung, Helden gingen unter | Schauraum komponiert: Weg, Medaillon, Teich, Portal, Hain und Ruine als eigene Bereiche; Korona-Lichtfleck um die Helden | Auge findet zuerst die Helden, dann das Medaillon |
| 2 | Pflastersteine wie Kartoffeln, Siegel wie ein Loch | eingepasste Voronoi-Platten mit Fugen, Medaillon aus Keilsteinen mit Strahlenkranz | Boden liest sich als gebaut |
| 3 | Bäume und Ruinen aus Grundkörpern, Sonnenspiegelung als riesiger Fleck | Generatoren für Stämme, Kronen, Farne, Efeu; Quader mit Fasen; gezeichnete Koronastrahlen statt Schein | Requisiten tragen auch groß, Spiegelung wird Blickfang |
| 4 | Senfgelber Gesamtstich, flache petrolfarbene Stämme, eckiges Moos | neue Farbdramaturgie (Knochen gegen Violett), Leuchten fällt mit der Höhe ab, Moos wächst im Shader | warm und kalt getrennt |
| 5 | Vernichter wirkte wie weißes Plastik, Arkanistin mit Pilzkragen | brünierter Stahl, Fellmantel, Helmbusch, Umhang mit Siegel; silbernes Haar, Kragenflügel; alle sechs Waffen neu | beide Klassen von oben eindeutig |
| 6 | Gegner waren noch Bauklötze | Dornling, Moderwolf und Nebelhexe neu mit Knochenmaske; Boss Waldhüter mit gefangener Sonne im Brustkorb | gemeinsame Gebietssprache |
| 7 | Effekte waren flache Leuchtscheiben | schraffierte Ankündigungen, getuschte Flammen und Eiszapfen, Beute als Körper, neue Balken und Zahlen | Kampf wirkt gezeichnet statt überblendet |
| 8 | Verpixelte Spritzer, Gegner verschwanden im Schatten, Dunkelhain zu schwarz | Interpolationsfehler im Bodenformen-Shader behoben, Mindestlicht für Figuren, Hain aufgehellt | Hain bleibt dunkel, aber spielbar |
| 9 | Echte Räume des Generators: Lichtflecken wie Kaffeeränder, schwarze Kugeln in Büschen, grüne Wurzeln | Sicheln statt Ringe und nur auf Stein, Kronen neu aufgebaut, gelegte Platten für Tempel | hält auch ohne komponierten Schauraum |
| 10 | Zuflucht und andere Gebiete sahen aus wie das alte Spiel, Aschelande grell | generisches Tusche-Kit für alle Szenen, eine Sonne überall, Profile normiert | kein Stilbruch mehr, aber noch kein Eigencharakter |
| 11 | Erde gleichförmig schraffiert, Bossarena ohne Bühne, Bäume verdeckten die Kamera | Schraffur sammelt sich am Lichtrand, großer Lichtkreis ums Siegel, niedriger Ersatz auf der Kameraseite | Boden ruhig, Boss steht im Licht |
| 12 | Hiebe hart abgeschnitten, Schadenszahlen zu matt, 30 Gegner knapp unter dem Dreieckslimit | auslaufende Hiebspitzen, hellere Ziffern, Wurzeln, Pilze und Büsche ausgedünnt | 277 k Dreiecke mit 30 Gegnern, vorher bis zu 292 k |

## Bewusst nicht gewählt

Nur die Linien auf dem ganzen Boden waren gebaut und wurden wieder entfernt (Schritt 11), der Rest ist Abwägung.

- **Kontur als umgestülpte Hülle:** verdoppelt Dreiecke und Draw Calls der Figuren.
- **Schraffur im Bildraum:** schwimmt bei Kamerabewegung.
- **Linien auf dem gesamten Boden:** hübsch im Standbild, unruhig unter Figuren und Ankündigungen.
- **Eigene Sonnenrichtung je Gebiet:** Spiegelung, Schatten und Koronakante verlieren ihren festen Ort.

## Geprüft

Alle Bilder stammen aus dem Harness (SwiftShader, Standbild bei 1,6 s). Zusätzlich angesehen: fünf echte Raumlayouts des
Generators, vier generische Szenen, Porträts, Galerie und Posenfolgen für Angriff, Zauber, Ruhe und Lauf. Nicht geprüft:
echte Geräte, Bildrate, Safari.
