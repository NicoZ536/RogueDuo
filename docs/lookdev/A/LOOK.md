# Stil A „Kupferstich": Rezeptbuch

Verbindliche Umsetzung des Stils für Figuren, Requisiten, Boden, Gebiete und Effekte. Technische Schnittstellen:
`docs/RENDER_GUIDE.md`. Entstehung und verworfene Wege: `LOG.md` in diesem Ordner.

## 1. Der Stil in einem Absatz

Das Spiel sieht aus wie ein handkolorierter Kupferstich aus einem verbotenen Buch über das Ende der Sonne: feste
violettschwarze Tuschekonturen, zwei flache Lichtstufen, und dort, wo Licht in Schatten übergeht, graviert ein Stichel
Linien statt eines Verlaufs. Die Grundfarben sind gedämpft wie Aquarell auf altem Papier (Knochen, Umbra, Oliv,
Violettgrau). Nur drei Dinge leuchten: das fahle Gold der Korona, das Türkis der Seelen und der eine Akzent einer Figur.
Licht ist selten und immer eine Form mit Rand, nie ein weicher Schein über allem.

## 2. Eigene Ideen (daran erkennt man das Spiel)

1. **Die Sonne liegt am Boden.** Jede Wasserfläche spiegelt die verfinsterte Sonne: schwarze Scheibe, gezeichnete
   Koronastrahlen. Die Sonne steht im ganzen Spiel an derselben Stelle (Azimut −112°, Höhe 50°). Die Spiegelung liegt
   deshalb immer etwa 4 m links und 1 m oberhalb der Bildmitte und wandert mit der Kamera über Pfützen und Teiche.
2. **Korona-Licht begleitet die Helden.** Um beide Spieler reißt ein ausgefranster Lichtfleck den Schatten auf. Unter
   ihnen liegt ein gezackter Koronaring: Gold unter der eigenen Figur, Türkis unter dem Partner.
3. **Sichelförmige Lichtflecken.** Bei einer Finsternis wirft jedes Blätterloch eine kleine Sichel auf den Stein.
4. **Das Siegel-Medaillon.** Eine schwarze Scheibe mit Strahlenkranz, in Keilsteine gefasst (Radius 3,55 m), markiert
   Startplätze, Tempel und Arenen. Dasselbe Zeichen ist auf die Umhänge der Helden genäht.
5. **Was jagt, trägt eine Knochenmaske.** Die helle Maske ist der Lesepunkt jedes Gegners von oben.
6. **Der Wald hört zu.** Manche alten Stämme haben Gesichter mit schwachen türkisen Augen.
7. **Effekte sind Materie, kein Schein.** Flammen, Eis, Splitter und Blüten sind kleine getuschte Körper mit Kontur.

## 3. Schattierung und Passes

Alle beleuchteten Flächen nutzen **eine** Shader-Vorlage (`src/render/ink/glsl.ts`) in vier Varianten: Figur, Requisite,
hohe Requisite (mit Sichtfenster), Boden. Gemeinsame Werte liegen in `ink/shared.ts` und kommen aus dem Lichtprofil.

| Baustein | Was passiert | Regel |
|---|---|---|
| Lichtstufen | Halbton ab `wrap` 0,43 (Haut 0,50), Licht ab 0,66; Kanten `fwidth`-geglättet | nie weiche Verläufe nachrüsten |
| Schattenton | Schatten ist eine getönte Lasur, nie Schwarz (`uTone.x` 0,6; Figuren mindestens 0,66) | Dunkelheit tragen die Linien |
| Schraffur | Linienabstand etwa 3 Gerätepixel in jeder Zoomstufe, im Objekt- bzw. Weltraum verankert, Strichbreite schwillt und bricht | schwimmt nie; Boden nur am Lichtrand und in losen Flecken |
| Punktierung | Moos, Laub, Stein, Haut | Haut fast ohne Linien |
| Lichtkarte (Cookie) | pro Raum gebacken: R Sonnenlicht samt Baumschatten, G kühles und B warmes Leuchten, A Nässe | beliebig viele statische Lichter ohne Kosten pro Licht |
| Koronakante | dünne fahlgoldene Linie an Konturen, die zur Sonne zeigen; an Fell und Laub nur 30 % | trennt Figur vom Grund |
| Moos | wächst im Shader auf Stein und Rinde, die zum Himmel zeigt (`uMoss`: Farbe und Menge je Gebiet, auch Schnee, Asche, Sand) | nicht modellieren |
| Zurückweichen (`INK_CUT`) | hohe Requisiten südlich eines Helden oder der Bildmitte ziehen sich als Ganzes in ihren Fuß zurück (Stumpf, Bögen in zwei Füße) statt gerastert durchsichtig zu werden; kein `discard`, keine schwarzen Rasterflecken | alles Hohe muss in `RegionLook.tall` stehen; das alte Raster-Fenster (`INK_TALL`) nutzen nur noch Gebäude der Zuflucht und einzelne Großstücke |
| Stumpf einer Säule | gerade, schlanke Stücke mit rundem oder quadratischem Grundriss (`measureShape().column`) schließen sich zu einer Bruchfläche; Mauern sinken nur | das Kapitell darf nie als Platte auf dem Sockel liegen |
| Korn auf Moos | Moospolster und Laub, die zum Himmel zeigen, behalten auch im vollen Licht Punktierung und Tonflecken (`nap`) | sonst werden sie im Heldenlicht zu flachen hellen Scheiben |
| Bodenringe der Figuren | eigener Held Gold, Partner Türkis, jeder gewöhnliche Gegner Glutrot (`RING_ENEMY` in `entities/actors.ts`), Elite und Bosse Runenkreis | dünne Linie, nie gefüllt: gefülltes Rot heißt Gefahr |
| Raumdunkelheit | `RoomLayout.darkness` schraffiert die Ferne zu (`fx/signals/gloom.ts`); `RegionLook.sight` (0–1) dämpft das für Räume, die schon durch Farbe Nacht sind | Dunkelhain 0,15; Dunkelheit aus Modifikatoren zählt voll |
| Kontur kleiner Pflanzen | Farn, Gras, Blumen verlieren ihre Außenkontur, je weniger Bildpunkte sie haben (`aLift`, `uDetail.y`) | automatisch aus der Form gemessen (`measureShape` in `env/ink/chunks.ts`); bei sehr grober Auflösung treten auch Innenkontur und Schraffur zurück (`vCoarse`) |
| Bodenhelligkeit | `RegionLook.groundShade` (0–1): Schattenton des begehbaren Bodens, hebt ihn über seine Umgebung | Flüsterwald .8–.86; 0 = altes Verhalten |
| Kontur | aus dem Tiefenpuffer im Composite-Pass; große Tiefensprünge ergeben kräftigere Linien; Linie liegt außen | keine Hüllen-Geometrie, kein zweiter Zeichenpass |

Ablauf eines Bildes auf `high`:

1. Schattenkarte 2048² (nur bewegte Figuren; statische Schatten sind gebacken).
2. Szene in ein HDR-Ziel mit Tiefentextur: Umgebung, Figuren, Bodenformen, Effektkörper, Atmosphäre.
3. Bloom (Dual-Filter, halbe Auflösung abwärts).
4. **Ein** Composite-Pass: FXAA, Bloom, Tonemapping, Farbkorrektur, Tuschekontur, Vignette.

`low` lässt Schattenkarte, Bloom, FXAA und Kantenlinien weg (Kontur mit 4 statt 8 Nachbarn), rendert mit 0,6-facher
Auflösung und behält den Stil. Vergleiche `02_arena_fight.jpg` und `07_low_preset.jpg`.

## 4. Form- und Proportionsregeln

**Grundsatz:** Die Kamera schaut steil von oben. Kopf, Schultern, Rücken und Waffe tragen 80 % der Erkennbarkeit. Beine
und Gesicht zählen erst im Porträt.

- **Durchgehende Körper statt Bauklötze.** Rümpfe `torso()`, Glieder `arm()` / `leg()`, Füße `boot()`, Hörner, Dornen
  und Klauen `tine()`, Fell, Federn und Laub `tufts()` (alle in `models/anatomy.ts`). Schalen aus `shell`, Stoff aus
  `ribbon` mit Falten. `box` und `sphere` nur für verdeckte Kleinteile.
- **Drei Größenklassen pro Figur:** eine Großform (Umhang, Mantel, Hut), zwei bis drei Mittelformen (Pauldrons, Mähne,
  Maske), wenige Kleinformen. Kleinformen unter 3 cm verschwinden auf dem Handy und kosten nur Dreiecke.
- **Asymmetrie:** jede Figur hat mindestens ein Element nur auf einer Seite oder in Schräglage.
- **Ruhepose** ist Kontrapost: Gewicht auf einem Bein, Waffe quer zur Blickrichtung. Der Schlag endet **vor** der Figur,
  nicht im Boden.
- **Kanten:** Der Glättungswinkel ist 62°. Organisches bleibt weich, Metall und Stein bekommen Fasen (`rbox`, `bevel`),
  weil die Fase die helle Gratlinie erzeugt.
- **Größen:** Held 2,0 bis 2,1 m, Kleingegner um 1,5 m, Wolf 1,5 m, Hexe 2,2 m, Boss 5 bis 7 m. Waffen der Helden sind
  15 bis 25 % größer als plausibel.

Dreiecke (Ziel, harte Grenze im Test, Stand heute):

| Art | Ziel | Testgrenze | Stand |
|---|---|---|---|
| Klasse mit Waffe | ≤ 5 000 | 6 000 | Vernichter 5 632 bis 5 864, Arkanistin 4 706 bis 5 538 |
| Kleingegner | ≤ 1 500 | 6 000 | Dornling 1 572 |
| größere Gegner, Elite | ≤ 3 500 | 6 000 | Moderwolf 3 198, Nebelhexe 3 948 |
| Boss | ≤ 8 000 | 8 500 | Waldhüter 8 118 |
| Baumriese / Baum / toter Baum | ≤ 2 700 / 1 750 / 950 | keine | 2 718 / 1 742 / 946 |
| Säule, Mauer, Bogen | ≤ 1 000 (Bogen 1 700) | keine | 830 bis 978, Bogen 1 720 |
| Busch, Pilzgruppe, Farn, Gras | ≤ 600 / 600 / 100 / 50 | keine | 444 / 576 / 102 / 48 |

## 5. Palette und Licht

### Feste Farben

| Rolle | Wert |
|---|---|
| Tusche (Kontur, Schraffur) | `0x160f24`, im Dunkelhain `0x0b1020` |
| Korona | `0xffd58a`, im Dunkelhain `0xfff0c8` |
| Seelentürkis | `0x44e6cf` |
| Gefahr (Ankündigung) | Rot mit heller Kante und Schraffur, füllt sich bis zum Einschlag |
| Vergoldung (Figuren) | `0xc99a50`, sparsam: Säume, Reifen, Kanten |
| Knochen | `0xe4d8ba` (Helden), `0xe2d8bc` (Waldgegner) |
| Schwarze Scheibe | `0x120d1a` |

**Sättigungsregel:** Umgebung unter 25 % Sättigung, Figuren unter 65 %. Voll gesättigt sind nur leuchtende Teile und
Gefahr. Helligkeit der Grundfarben zwischen 25 und 75 %: Schwarz und Weiß entstehen durch Tusche und Korona.

### Lichtstimmungen

| Szene | Sonne | Schattenton | Lichtinseln | Merksatz |
|---|---|---|---|---|
| Lichtung (`CLEARING`) | `0xffecd0` × 3,5 | Violettblau `0x5f6c98` | 1 große (r 5,8 m) plus 1 kleine je 100 m², warme Laternen | Knochenlicht gegen violette Tusche |
| Dunkelhain (`GROVE`) | `0xd2def2` × 3,0 | Blaupetrol `0x4c7396` | kleine (r 3 m), Pilze und Glühwürmchen | die Sonne sieht man nur im Wasser |
| Tempel und Arena | wie Lichtung | wie Lichtung | Boss: eine Bühne mit r 10 m ums Siegel | wer im Licht steht, kämpft |
| Generisches Gebiet | aus Lichtprofil, auf eine Sonne normiert | leicht zu Violettblau gezogen | wie Lichtung | Übergang bis zum eigenen Gebietslook |

- Azimut und Höhe der Sonne **nie** je Gebiet ändern. Schatten, Spiegelung und Koronakante hängen daran.
- Dunkelanteil im Bild: etwa 50 % Schatten, 35 % Halbton, 15 % Licht. Der dunkelste begehbare Boden muss Figuren noch
  tragen (Lichtkarte für Figuren mindestens 0,62).
- `glowA` ist kühl und biolumineszent, `glowB` warm (Laterne, Glut, Lava). Mehr als zwei Leuchtfarben pro Raum gibt es
  nicht.

## 6. Rezept: Figur

1. **Silhouette in Schwarz** mit einem Satz festlegen („schwarzer Keil, zwei Hörner, blutroter Umhang").
2. Palette: `base` und `metal` dunkel, `secondary` als Flächenfarbe, `bone` als heller Fleck am Kopf, `accent` als
   einziger Leuchtton. Bei Helden liegt der hellste Nicht-Leuchtton an Kopf oder Schultern.
3. Körper mit `torso` / `arm` / `leg`, dann Großform, dann Mittelformen. Die Oberflächenart (`mat`) an **jedem** Teil
   prüfen: Sie bestimmt Glanzkante, Strichrichtung und Punktierung stärker als die Farbe.

   | `mat` | Wirkung | Einsatz |
   |---|---|---|
   | `metal` | dunkler Horizontstreifen, harter Glanzpunkt, helle Kante | Platte, Klingen, Vergoldung |
   | `cloth` | ruhige Stufen, volle Schraffur | Umhang, Robe |
   | `leather` | breiter weicher Glanz | Unterkleidung, Riemen |
   | `bone`, `wood` | Striche folgen der Länge des Teils | Masken, Hörner, Äste |
   | `skin` | warmer Schattenrand, Punkte statt Linien | Gesicht, Hände |
   | `fur`, `foliage` | Kante gezeichnet statt vergoldet; Laub wiegt im Wind (nur Requisiten) | Mähne, Kragen, Blätter |
   | `crystal` | keine Schraffur | Seelensteine |
   | `stone`, `bark` | Punkte, Moos von oben (nur Requisiten) | Ruinen, Stämme |

4. Gegner: Knochenmaske, dunkler Körper, Leuchten **von innen** (Herz, Rippen, Augen), Materialsprache des Gebiets.
5. Leuchtende Fläche höchstens 3 % der Figur, bei Bossen eine große Quelle (Waldhüter: gefangene Sonne im Brustkorb).
6. Bewegung: mindestens eine Federkette (Umhang, Haar, Helmbusch). Angriffsposen mit
   `scene=gallery&model=<id>&anim=attack1&phase=0.4` prüfen.
7. Abnahme: Figur in `stage=lineup` und bei `stage=fight` ansehen. Wer sie bei 25 % Bildgröße nicht in einer Sekunde
   erkennt, geht zurück zu Schritt 1.

## 7. Rezept: Requisite

- Großform mit klarer Verjüngung, eine Störung (Bruch, Neigung, fehlender Stein), dann ein bis zwei erzählende Details
  (eingeritzte Rune, Efeu, umgestürzte Trommel). Nie perfekt symmetrisch, nie genau senkrecht (2 bis 6° Neigung).
- Mauerwerk aus einzelnen Quadern: `rbox` mit `segs: 0` kostet 44 Dreiecke und liefert die Gratlinien.
- Pflanzen aus `env/kits/fluesterwald/growth.ts`: `trunkParts`, `crownParts`, `fernParts`, `grassParts`, `flowerParts`,
  `brambleParts`, `ivyParts`, `rootParts`. Kronen sind Blattkarten auf dunklem Kern; Normalen folgen der Krone, damit
  sie als eine Masse Licht fangen.
- 3 bis 4 `variants`, `castShadow: false`. Der Schatten entsteht im Boden über einen Eintrag in `groundInfo`
  (Kontaktradius, Höhe, Schattenbreite, Wurzeln, Leuchten).
- Hohe Stücke gehören nach Norden, Westen und Osten. Zwischen Kamera und Boden setzt `lowStandIn` niedrigen Ersatz.

## 8. Rezept: Boden

Der Boden wird einmal pro Raum gemalt (`env/inkGround.ts`), nicht gekachelt.

- **Ruhig in der Fläche, reich am Rand.** Fugen und Risse bleiben dünn. Blätter, Büschel und Kiesel häufen sich an
  Kanten, Pfützen und Requisiten.
- `FloorAlt` heißt gebaut: Pflaster oder Platten. `Floor` heißt gewachsen: Erde, Moos, Gras. Wege aus `FloorAlt` führen das Auge zu
  Türen und zum Medaillon.
- `paving: 'crazy'` für verfallene Wege, `'ashlar'` für Tempel, Paläste und Wüste.
- Steine immer zwei Tonwerte heller als die Erde, Fugen in Erdfarbe, nie Schwarz.
- Lichtsicheln (`dapples`) nur auf Stein und nur unter Laub oder Trümmern.
- `sigil` nur an Orten, die etwas bedeuten.

## 9. Rezept: Neues Gebiet

Ein Gebiet ist ein `RegionLook` (`env/ink/inkEnvironment.ts`). Vorlage: `env/kits/fluesterwald/look.ts`. Bis dahin zeichnet
`env/kits/generic.ts` jedes Gebiet in seiner Kachelpalette; das ist eine Zwischenlösung, kein fertiger Look.

1. Lichtprofil mit `deriveLightProfile` (nur Farbe, Stärke, Nebel, Farbkorrektur, `ink`), Sonnenstand unverändert.
2. `GroundStyle` (12 Farben und Dichten), `BankStyle` (Farbe der Böschung statt Wandblöcken).
3. 8 bis 12 eigene Requisiten: ein Riese (Landmarke), zwei bis drei hohe, drei bis vier niedrige, zwei leuchtende.
4. `species`-Tabelle: niedrige Arten am Rand (`from` 0,4 bis 0,7), hohe tiefer (`from` 0,6), Tönung nach hinten dunkler.
5. `growth`: Was legt sich auf alten Stein? `atmosphere`: Was schwebt in der Luft?
6. Eine Form, die es nur hier gibt, und eine eigene Lesart der schwarzen Sonne:

| Gebiet | Bodenidee | Form | Schwarze Sonne |
|---|---|---|---|
| Aschelande | gesprungene Basaltplatten, Glut in den Fugen (`glowB`) | Sechseck-Säulen, Schlote | in Lava als dunkle Kruste mit Glutrand |
| Versunkenes Reich | geflutete Platten, Muschelkies | Rippenbögen, Grünspan-Bronze | größte Wasserflächen im Spiel, doppelter Ring |
| Frostkrone | Eis mit eingeschlossenen Linien, Schneewehen als `growth` | Splitter, Zinnen | im blanken Eis, Strahlen als Eisrisse |
| Vergessene Wüste | versandete Quader (`ashlar`), Sandrippel statt Gras | Obelisken, Stufen | als Schattenuhr im Medaillon |
| Abgrund | Schollen über Leere, Fugen offen | schwebende Kristallkeile | unter dem Boden, durch Risse sichtbar |
| Finsternis | Knochenmosaik, kaum Erde | Rippen, Thronstufen, Ketten | die Arena selbst ist die Scheibe |

## 10. Rezept: Effekte

- Bodenformen über `ctx.decals`, Körper über `ctx.shapes` (`Flame`, `Shard` …), Schein nur als Zugabe über `ctx.glows`.
- **Gefahr:** rot, schraffiert, helle Kante, fast deckend (`cover` 0,9), damit sie auf hellem Stein trägt. **Eigenes:**
  Elementfarbe, dünner Doppelring, `cover` 0,35, der Boden bleibt sichtbar.
- Ein Treffer besteht aus drei Schichten: Form (Hieb, Stern), Materie (Funken, Splitter, Blüten), Spur (Riss, Spritzer).
  Richtwerte: 0,15 bis 0,5 s, Spur bis 1,2 s.
- Effekte überdecken Figuren höchstens 0,2 s. Schadenszahlen: helle Serifenziffern mit Tuscherand.

## 11. Kosten

Gemessen im Harness mit SwiftShader bei 1704 × 786, `high`, sofern nicht anders genannt.

| Szene | Draw Calls | Dreiecke | Programme |
|---|---|---|---|
| Ruhige Lichtung (01) | 66 | 164 k | 22 |
| Kampf, 13 Gegner (02) | 91 | 209 k | 22 |
| Aufstellung (03) | 51 | 173 k | 19 |
| Boss (04) | 50 | 154 k | 19 |
| Dunkelhain (05) | 67 | 171 k | 21 |
| Kampf auf `low` (07) | 58 | 148 k | 15 |
| **30 Gegner, laufende Szene** | **115** | **277 k** | **22** |

Budget: 150 Draw Calls, 300 k Dreiecke, 1 Schattenkarte, 4 Punktlichter, 1 Composite-Pass. Bei Dreiecken bleiben nur
rund 8 % Luft.

Speicher (gerechnet, nicht gemessen): Bodenbild bis 2560 × 1670 mit Mipmaps 22,7 MB, Lichtkarte 1,4 MB, HDR-Ziel 10,7 MB, Tiefe
5,4 MB, Bloom 3,5 MB, Schattenkarte 16 MB, zusammen etwa 60 MB. Auf `low` malt der Boden mit höchstens 1 100 Pixeln Kantenlänge und die
Schattenkarte entfällt.

Raumaufbau: Malen, Pflanzen und Zusammenfügen dauerten auf dem stark ausgelasteten Testrechner 2 bis 3 s in einem Stück.

## 12. Risiken auf dem Handy

**Auf echter Hardware wurde nichts gemessen.** Keine Bildrate, keine GPU-Zeit, kein Test in Safari.

1. **Füllrate:** Schraffur und Boden lesen mehrere Texturen pro Pixel, dazu 9 Tiefenproben im Composite-Pass. Erste Maßnahme:
   `renderScale` 0,8. Zweite: `outline: 'lite'` auch auf `medium` und `high`.
2. **Tiefentextur auf dem HDR-Ziel** verhindert auf Kachel-GPUs, dass Tiefe im Kachelspeicher verworfen wird (mehr Bandbreite).
3. **Präzision:** Der Konturpass linearisiert die 24-Bit-Tiefe. Auf iOS auf Flimmern an fernen Kanten prüfen.
4. **Ladepause beim Raumwechsel:** Der Aufbau läuft auf dem Hauptfaden. Er gehört hinter die Blende oder in Etappen bzw.
   einen Worker (das Malen kann schon `OffscreenCanvas`).
5. **Erstübersetzung** von 22 Programmen kann beim ersten Raum ruckeln; im Ladebildschirm vorwärmen.
6. `discard` (Sichtfenster, Auflösen) schaltet frühe Tiefentests ab. Deshalb weichen hohe Requisiten im Vertex-Shader zurück (`INK_CUT`); nur `INK_TALL` hat noch das Fenster.

## 13. Was ich noch verbessern würde

- Die Tuschelinie auf Handygröße: Bei `low` wirkt sie treppig. Eine Kontur in voller Auflösung über dem kleineren Bild
  wäre sauberer.
- Vernichter, Nebelhexe und Waldhüter liegen über dem Dreiecksziel; eine zweite Detailstufe für Gegner fehlt.
- Der Waldhüter ist aus der Nähe noch kantig, und seine Arme sind die schwächste Form im Satz. Er hat noch keine eigenen Clips.
- Im Kampfbild (02) verdeckt die Flammenexplosion kurz den Einschlagpunkt. Für dichte Kämpfe Zahl und Größe der
  Flammen begrenzen.
- Die Gegner sind auf dunkler Erde nur an Maske und Kontur zu erkennen; dunkle Hexen am Waldrand gehen am ehesten unter.
- Die Spiegelung fehlt, wenn an ihrer festen Bildstelle kein Wasser liegt (04). Bossräume sollten dort gezielt Wasser haben.
- Gebiete 2 bis 7 und die Zuflucht brauchen eigene Looks nach Abschnitt 9.
- Vier weitere Klassen sind noch nicht in diesem Stil modelliert.
