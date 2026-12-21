# Art Direction – „Die verfinsterte Welt"

> **Entscheidung des Auftraggebers (21.12.2026): Stil A „Kupferstich" gilt für das gesamte Spiel.** Tuschekonturen,
> gestuftes Shading, schraffierte Schatten, gedämpfte Papier- und Tintentöne, wenige leuchtende Akzentfarben und ein
> fahlgoldener Korona-Rand an jeder Figur. Die technische Umsetzung und die Rezeptregeln stehen nach der Übernahme in
> `docs/lookdev/A/LOOK.md`. Der frühere facettierte Low-Poly-Stil und die Variante B sind verworfen. Wo die Abschnitte
> „Figuren", „Umgebung" und „Effektsprache" unten Formen, Shading oder Materialien beschreiben, geht `LOOK.md` vor;
> Silhouetten-Briefs, Farbcodes, Lesbarkeitsregeln, Leitmotiv und UI bleiben verbindlich.

Verbindliche visuelle Leitlinie für Renderer, VFX und UI. Ziel: eigenständige, düstere 2.5D-Fantasy, die auf
einem Smartphone bei hoher Bildrate lesbar bleibt.

## Leitmotiv

Die **Sonnenfinsternis**: eine schwarze Scheibe mit fahlgoldener Korona. Sie erscheint im Logo, im Ladebildschirm,
als Seelenenergie-Anzeige, in Siegeln und in Boss-Arenen. Licht ist selten und kostbar — warme Lichtinseln
(Glut, Gold, Kerzen) in kalten, blauvioletten Schatten.

## Farbpalette

| Rolle | Farbe |
|---|---|
| Tinte (Hintergrund) | `#0b0a10` |
| Nachtviolett (Flächen) | `#16131f` / Panel `#1d1928` |
| Bronze (Rahmen) | `#8a6a3a` |
| Koronagold (Akzent, Auswahl) | `#d9b36a` |
| Knochen (Text) | `#e8dfc8`, gedämpft `#a79f8c` |
| Blut (Gefahr, Gegner-Telegraphs) | `#b3373f` / Glut `#ff6a3c` |
| Seelencyan (Koop, Seelenenergie) | `#6fe3e1` |
| Finsternisviolett (Verderbnis) | `#7a4fd0` |

Seltenheitsfarben und Elementfarben: `src/shared/ids.ts` (`RARITY_COLORS`) und `src/shared/icons.ts` (`ICON_TINTS`).

## Figuren (Klassen, Gegner, Bosse)

- Stil: **geschnitzte Figuren** — facettierte Low-Poly-Formen, klare Silhouetten, flächige PBR-Materialien
  (rau, wenig Metall), **eine** emissive Akzentfarbe pro Figur. Kein Fotorealismus, keine Texturfotos.
- Jede Klasse hat eine unverwechselbare Silhouette (Top-Down lesbar): Vernichter breit/gehörnte Schultern/riesige
  Waffe; Arkanistin schlank/hoher Kragen/schwebende Runen; Schatten geduckt/Kapuze/zwei Klingen/Schal;
  Druidin Geweihkrone/Blattumhang/Stab; Paladin Schild/Wappenrock/Heiligenschein-Ring; Nekromant Kapuzenmantel/
  Knochenkragen/Sense, schwebende Seelenlichter.
- Gegner je Gebiet teilen eine Materialsprache:
  Flüsterwald Rinde/Moos/biolumineszentes Türkis · Aschelande Obsidian/Glutorange · Versunkenes Reich
  Grünspan-Bronze/fahles Blau · Frostkrone Eisweiß/Cyan/dunkler Stahl · Wüste Sandstein/Gold/Türkis ·
  Abgrund schwarzer Kristall/Magenta-Violett · Finsternis Knochen/Leereschwarz/Karmesin.
- Elite: emissive Kontur + Affix-Farbschimmer; Bosse: 3–5× so groß, eigene Arena-Lichtstimmung.
- Technisch: ein SkinnedMesh pro Figur (starre Bindung), Vertexfarben, prozedurale Clips (siehe `ANIM_IDS`).

## Umgebung

- Jedes Gebiet hat ein eigenes Kit (Bodenshader, Wände, 10+ Props, Lichtprofil, Nebel, Wetter) — keine Umfärbungen.
- Licht: ein gerichtetes „Finsternislicht" mit Schatten, farbiges Gegenlicht (Rim), wenige punktuelle Lichter an
  emissiven Props; Nebel/Höhennebel in Gebietsfarbe; Bloom nur auf Emissivem.
- Boden bleibt ruhig (wenig Kontrast), damit Figuren und Telegraphs lesbar sind.

## Effektsprache

- Gegnerische Ankündigungen: **immer** rot-orange Bodenform mit heller Kante, füllt sich bis zum Einschlag.
- Eigene/verbündete Flächen: Elementfarbe, dünnere Kante; Heilung grün-gold; Koop/Seele cyan.
- Effekte sind kurz, additiv, formklar; Partikel dürfen Gegner nie verdecken (Alpha-Deckel, kleine Lebensdauer).
- Treffer-Feedback: Hit-Flash (weiß, 60 ms), kurzer Hitstop bei schweren Treffern, Schadenszahl, Funken in Elementfarbe.

## UI

- Dunkle, leicht texturierte Panels mit Bronze-Haarlinien und Eckornamenten; Koronagold für Fokus/Auswahl.
- Typografie: Überschriften **Cinzel** (Versal-Serif), Fließtext **Alegreya Sans** (self-hosted via `@fontsource`).
  Mindestgrößen: Fließtext 14 px, Sekundärtext 12 px, Buttons 16 px.
- Icons: einheitliche, einfarbige SVG-Glyphen (`src/shared/icons.ts`) auf radialem Farbgrund (Element/Seltenheit),
  achteckiger Rahmen für Fähigkeiten, runder für Talente, quadratisch mit Seltenheitsrahmen für Items.
- Touch: Ziele ≥ 44 px, Abstände ≥ 8 px, Safe-Area-Insets, alles im Landscape mit Daumenreichweite geplant.
- Übergänge: 150–250 ms, weiches Ein-/Ausblenden, keine verspielten Bounces. Kein generisches Dashboard-Look.
