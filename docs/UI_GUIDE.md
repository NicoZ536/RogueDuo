# UI Guide – Designsystem, Komponenten, Screens und Panels

Grundlage für alle, die Menüs, HUD oder Panels bauen. Verbindliche Optik: `docs/ART_DIRECTION.md`.
Technik: Vanilla TypeScript + CSS, kein Framework. Einstieg: `src/ui/index.ts`.

```ts
import { createUi } from '@/ui';

const ui = createUi(ctx, document.getElementById('app')!);   // registriert die eingebauten Screens/Panels
ctx.navigate = (screen, params) => ui.show(screen, params);  // App-Verdrahtung
ctx.toast = ui.toast;
ctx.confirm = ui.confirm;
ui.show('boot');
ui.setLoadProgress(0.4, 'Lade Spielinhalte …');
ui.show('title');
```

## 1. Aufbau

| Pfad | Inhalt |
|---|---|
| `src/ui/styles/` | Tokens (`tokens.css`), Reset (`base.css`), Komponenten (`frames`, `controls`, `content`, `overlays`), Screens (`classes`, `screens`, `lobby`). Einstieg `styles/index.ts` (lädt auch die Fonts) |
| `src/ui/core/` | `dom` (`h()`), `lifecycle` (`Scope`), `view` (`Screen`, `Panel`), `registry`, `ui` (`createUi`, Panel-Stack, Back), `overlays` (Toast, Modal, Bottom-Sheet), `components`, `format`, `gestures`, `emblem`, `icon` |
| `src/ui/screens/` | boot/title, main, lobby (host/join/room), classes, settings, credits, Fallback-`game` |
| `src/ui/harness/` + `ui-harness.html` | Entwicklungs-Harness mit Mock-`AppContext` (nicht Teil des Produkts) |
| `src/pwa/` | Service-Worker-Registrierung, Installations-Prompt, Wake Lock, Fullscreen/Orientation |

Ebenen in der Wurzel (`.rd-root`): Hintergrund → Screens (z 10) → Panels (20) → Bottom-Sheets (30) → Modals (40)
→ Toasts (50) → Hochformat-Hinweis (60). Der Spiel-Canvas liegt **unter** der Wurzel; ein Screen mit
`clear = true` blendet den Hintergrund aus und lässt Eingaben außerhalb seiner Kinder durch.

## 2. Tokens (`src/ui/styles/tokens.css`)

Nie Farben, Abstände oder Zeiten hart codieren — immer Tokens.

| Gruppe | Tokens |
|---|---|
| Palette | `--rd-ink` `--rd-night` `--rd-panel` `--rd-panel-hi` `--rd-bronze` `--rd-gold` `--rd-gold-hi` `--rd-bone` `--rd-bone-dim` `--rd-blood` `--rd-ember` `--rd-soul` `--rd-void` `--rd-good` |
| Linien / Schleier | `--rd-line` `--rd-line-soft` `--rd-line-faint` `--rd-gold-glow` `--rd-gold-wash` `--rd-scrim` |
| Seltenheit | `--rd-rarity-common … --rd-rarity-mythic` (Klassen `.rd-rarity-<r>`, `.rd-badge--<r>`) |
| Schrift | `--rd-font-display` (Cinzel), `--rd-font-body` (Alegreya Sans); `--rd-fs-xs` 12 · `sm` 14 · `md` 16 · `lg` 18 · `xl` 22 · `2xl` 28 · `3xl` 38 |
| Abstände | `--rd-s1` 4 · `s2` 8 · `s3` 12 · `s4` 16 · `s5` 24 · `s6` 32; `--rd-tap` 44 px (Mindest-Touch-Ziel) |
| Radien | `--rd-r1` 2 · `r2` 4 · `r3` 8 · `--rd-round` |
| Ebenen | `--rd-z-screen/panel/sheet/modal/toast/overlay` |
| Bewegung | `--rd-t-fast` 120 ms · `--rd-t` 180 ms · `--rd-t-slow` 250 ms · `--rd-ease` |
| Safe Area | `--rd-safe-t/r/b/l` (aus `env()`), Seitenränder `--rd-pad-t/r/b/l` = max(Grundabstand, Safe Area) |
| Rahmen | `--rd-frame-gold/dark/dark-on/danger/ghost` (Nine-Slice-SVG für Buttons), `--rd-corner-*` (Eckornamente), `--rd-noise` |

Hilfsklassen: `.rd-h1` `.rd-h2` `.rd-eyebrow` `.rd-text` `.rd-text-sm` `.rd-note` `.rd-dim` `.rd-gold` `.rd-soul`
`.rd-good` `.rd-bad` `.rd-num` (Tabellenziffern) · `.rd-row` `.rd-col` `.rd-grow` `.rd-wrap` `.rd-center`
`.rd-ellipsis` · `.rd-divider`.

## 3. DOM-Helfer und Lebenszyklus

```ts
import { h, Scope } from '@/ui';

const row = h('div.rd-row.rd-gap-3', { data: { id: 7 }, onclick: () => {} }, icon('flame:fire', 24), 'Feuerball');
```

`h(selector, attrs?, ...children)`: `class` (String/Array), `style` (String/Objekt, auch `--custom`), `data`,
`aria`, `on<event>`, `html` (**nur** vertrauenswürdiges SVG, nie Nutzertext), sonst DOM-Property bzw. Attribut.

`Scope` sammelt alles, was beim Verlassen aufgeräumt werden muss:

```ts
this.sub(ctx.profile.on('change', () => this.render()));   // Emitter-Abo, endet beim Unmount
this.listen(window, 'resize', () => this.layout());         // DOM-Listener
this.scope.interval(() => this.tick(), 500);                // Timer
this.scope.raf((dt) => portrait.update(dt));                // Animationsschleife
const part = this.scope.child();                            // Teilbereich, früher entsorgbar
```

## 4. Screen registrieren

```ts
import { Screen, registerScreen, topBar, h } from '@/ui';

class BenchmarkScreen extends Screen {
  override backTarget = 'settings' as const;   // Ziel der Zurück-Taste; null = Wurzel
  mount(): void {
    this.el.append(topBar({ title: 'Leistungstest', onBack: () => this.onBack() }), h('div.rd-screen__body', '…'));
  }
}
registerScreen('benchmark', (ctx, params) => new BenchmarkScreen(ctx, params));
```

- `mount()` baut das DOM in `this.el` (`<section class="rd-screen">`, Safe-Area-Ränder inklusive).
- Parameter: `this.param('tab', 'controls')`. Navigation immer über `this.ctx.navigate(...)`.
- `onBack()` überschreiben, wenn „Zurück" etwas anderes tun soll (true = behandelt).
- Den Spielbildschirm registriert `installGameUi(ui)` (`src/ui/game`, siehe §14) mit `clear = true`.

## 5. Panel registrieren (Inventar, Skilltree, Hub-Gebäude …)

```ts
import { Panel, registerPanel, openPanel, scrollArea, listRow } from '@/ui';

class SmithPanel extends Panel {
  override title = 'Schmiede';
  override layout = 'full' as const;            // 'full' | 'window' (zentriert) | 'drawer' (rechts)
  mount(): void {
    const list = scrollArea(this.scope, { class: 'rd-grow' });
    this.el.append(list);
    this.sub(this.ctx.profile.on('change', () => this.render(list)));
    this.render(list);
  }
  override onBack(): boolean { return false; }  // true = intern behandelt (z. B. Unteransicht geschlossen)
}
registerPanel('smith', (ctx, params) => new SmithPanel(ctx, params));

openPanel('smith', { tab: 'upgrade' });         // oder ui.openPanel(...)
```

- Der Stack rahmt `this.el` mit Fenster, Titelzeile und Schließen-Knopf. `headerActions` für Zusatzknöpfe,
  `closable = false` für erzwungene Dialoge, `setTitle()` zum Ändern nach dem Mount.
- Panels stapeln sich; `closePanel()` schließt das oberste, `panel.close()` sich selbst (samt allem darüber).
  Ein Screen-Wechsel schließt alle Panels. `onResume()` kommt, wenn das Panel wieder oben liegt.
- Eingebaut: `settings` (`{ tab }`) und `class_overview` (`{ classId, pick, onPick(classId), confirmLabel }`).

## 6. Komponenten (`src/ui/core/components.ts`)

| Funktion | Ergebnis |
|---|---|
| `button({ label, sub?, icon?, variant, size, block, left, disabled, sfx, onClick })` | `variant`: `primary` (Gold) · `secondary` · `danger` · `ghost`; Zustand `.is-on` |
| `iconButton({ icon, label, variant, onClick })` | runder 44-px-Sockel; `label` ist Pflicht (aria) |
| `panelFrame({ title?, ornate?, variant?, tight?, flush? }, ...children)` | Panel mit Bronze-Haarlinie; `ornate` = Eckornamente (nur Hauptcontainer) |
| `topBar({ title, sub?, onBack?, right? })` | Kopfzeile eines Menü-Screens |
| `tabs({ items, value, vertical?, onChange })` → `{ el, set, value }` | |
| `segmented({ options, value, onChange })` → `{ el, set }` | 2–5 Optionen |
| `toggle({ label, value, onChange })` → `{ el, set }` | Schalter (`role="switch"`) |
| `slider({ label, min, max, step, value, format?, onInput, onChange? })` → `{ el, input, set }` | |
| `textInput({ label, value, onCommit, … })` | Commit bei Blur/Enter |
| `field({ label, hint?, stack? }, ...controls)` · `sectionTitle(text)` | Einstellungszeile / Abschnitt |
| `listRow({ icon?, title, sub?, right?, active?, onClick? })` · `card({ accent?, onClick? }, …)` | |
| `progressBar({ value, max, variant?, thick?, busy? })` → `{ el, set, setBusy }` | `variant`: gold · soul · blood |
| `badge(text, { tone?, rarity?, icon? })` · `chip(text, icon?)` · `pips(n, max)` · `kv(label, value)` | |
| `signalBars(q)` · `spinner(large?)` · `divider()` | |
| `scrollArea(scope, { class? }, ...children)` | Momentum-Scroll, Fade-Kanten, Maus-Drag ohne Fehl-Taps |
| `emblemEl({ size, animated })` | Finsternis-Emblem (Markenzeichen) |
| `icon(id, size, { frame?, rarity?, dim? })` | Icon aus `src/ui/icons`; wirft nie |

```ts
const vol = slider({ label: 'Musik', min: 0, max: 1, step: 0.01, value: s.audio.music, format: fmtPercent,
  onInput: (v) => ctx.profile.updateSettings((st) => { st.audio.music = v; }) });
panel.append(field({ label: 'Musik', hint: 'Lautstärke der Musik' }, vol.el));
```

Jeder Tap auf einen `<button>` spielt `ui_select` (`primary`: `ui_confirm`, Zurück/Schließen: `ui_back`);
abweichend über `sfx`, stumm mit `sfx: 'none'`.

## 7. Muster

**Tooltips sind Bottom-Sheets** — kein Hover. Tap öffnet, Tap daneben / Wischen nach unten / Zurück schließt:

```ts
el.addEventListener('click', () => ui.sheet({
  title: item.name, sub: 'Zweihandwaffe', icon: 'greatsword:legendary', iconFrame: 'item', rarity: 'legendary',
  body: 'Text …', stats: [{ label: 'Schaden', value: '112' }],
  actions: [{ label: 'Anlegen', variant: 'primary', run: () => equip(item) }],
}));
```

Hat das Element schon eine Tap-Aktion: `longPress(el, () => ui.sheet(…))` (der folgende Klick wird geschluckt).

**Rückfragen:** `if (await ctx.confirm({ title, text, ok: 'Zerlegen', danger: true })) …` — Zurück = Abbrechen.
Freiere Dialoge: `ui.modal({ title, body, actions })`.

**Toasts:** `ctx.toast('Gespeichert.', 'good')`; Stile `info` · `good` · `bad` · `loot`. Mit Aktion oder als
ersetzbarer Status: `ui.toast(text, 'info', { key: 'sync', sticky: true, action: { label, run } })`. Höchstens drei sichtbar.
`keep: true` hält eine Meldung auch über offenen Fenstern und beim Wechsel des Bildschirms sichtbar (Verbindung,
Expeditionsvorschlag); nur für Dinge, die der Spieler nicht verpassen darf.
Ist der Anlass vorbei, nimmt `ui.dismissToast('sync')` die Meldung zurück.

**Listen:** `scrollArea` + `listRow`; lange Listen (Inventar) seitenweise oder virtualisiert rendern und bei
`profile.change` nur die betroffenen Zeilen ersetzen. Auswahlzustand über `.is-active`.

**Zahlen und Zeiten** (`core/format.ts`, de-DE): `fmtInt` 12.346 · `fmtNum` 1,25 · `fmtCompact` 12,3 Tsd. ·
`fmtPercent` 26 % · `fmtSignedPercent` +12 % · `fmtClock` 1:05 · `fmtDuration` 3 Std. 12 Min. · `fmtSeconds` ·
`fmtMs` · `fmtMeters` · `fmtBytes` · `fmtDate` · `fmtLobbyCode` ABC-DEF · `fmtDesc(desc, params)` für
`{param}`, `{param%}`, `{param:s}`, `{param:m}`.

**Einstellungen:** `SettingsBinder` (`screens/settings/bindings.ts`) erzeugt Zeilen, die über
`ctx.profile.updateSettings()` schreiben. Lautstärken und Kamera-Zoom wendet die UI sofort selbst an; alles
andere wendet die App an, die auf `profile.on('change')` mit `what === 'settings'` hört. Wertebereiche:
`SETTING_RANGES`.

**Klasse wählen / Charakter anlegen:** Die Menüs rufen `selectClass(ctx, def)`. Wie der Charakter entsteht,
liefert die App über `setClassSelector((profile, def) => void setActiveClass(profile, def.id))`
(`setActiveClass` aus `src/meta/profile.ts`: Startausrüstung, übernommene Bonuspunkte). Ohne diese Zeile legt
ein Fallback einen nackten Stufe-1-Charakter mit Startfähigkeiten an.

**Lobby → Spiel:** Der Host-Knopf ruft `ctx.startHost(session, classId)`; der Gast ruft
`ctx.startClient(session, classId)`, sobald die erste `scene`-Nachricht des Hosts eintrifft. Beides lässt sich
mit `setLobbyStartHooks({ hostStart, isHostStart, clientStart })` überschreiben; `clientStart` bekommt die
auslösende Nachricht als viertes Argument. Die Session wird beim Start **nicht** geschlossen, sonst immer.

## 8. Mobile Regeln

- Touch-Ziele ≥ 44 × 44 px (kleinere Optik per `::after` vergrößern), Abstände ≥ 8 px.
- Fließtext ≥ 14 px, Sekundärtext ≥ 12 px, Buttons 16 px (kompakt 14 px).
- Ränder über `--rd-pad-*`; nichts Wichtiges in Notch oder Home-Indikator.
- Querformat zuerst: 852 × 393 (iPhone 15 Pro) ist das Maß, 667 × 375 muss ohne Überlauf funktionieren.
  Im Hochformat erscheint automatisch „Gerät drehen".
- Scrollen nur in `.rd-scroll`; alles andere ist gegen Gummiband, Pinch- und Doppeltipp-Zoom gesperrt.
  Eigene Touch-Flächen, die `touchmove` brauchen, mit `data-allow-touch` kennzeichnen.
- Übergänge 150–250 ms, weich, ohne Bounce; `prefers-reduced-motion` wird respektiert.

## 9. Do / Don't

| Do | Don't |
|---|---|
| Tokens und Kit-Komponenten verwenden | Farben/Abstände hart codieren, eigene Button-Stile erfinden |
| Abos über `this.sub()` / `this.scope` | Listener ohne Aufräumen, globale Timer |
| Texte deutsch mit ä ö ü ß | Englische Platzhalter im Sichtbaren |
| Tooltip per Tap (Bottom-Sheet) | Hover als einzige Affordanz |
| Echte Zustände aus den Verträgen zeigen | Verbindungen oder Erfolge vortäuschen |
| `ornate` nur am Hauptcontainer | Ornamente auf jeder Karte |
| Im HUD nur geänderte Knoten anfassen | Pro Frame DOM neu aufbauen oder Layout lesen |

## 10. PWA (`src/pwa`)

```ts
import { initPwa } from '@/pwa';
const pwa = initPwa(ui);   // nach createUi()
```

- Registriert den Service Worker (`virtual:pwa-register`, Modus „prompt"): Toast „Neue Version verfügbar –
  jetzt laden" mit Aktion (nie während des Spiels, wird im Menü nachgeholt), Hinweis bei Offline-Bereitschaft.
- Wake Lock, solange der Screen `game` sichtbar ist (wird nach Hintergrund/Vordergrund neu angefordert).
- `installState()`, `promptInstall()`, `isStandalone()`, `requestFullscreen()`, `lockLandscape()`.
- Icons neu erzeugen: `node scripts/gen-icons.mjs` (rendert das Emblem nach `public/icons`).

## 11. Harness und Tests

```bash
npx vite --config src/ui/harness/vite.harness.config.ts --port 5397 --strictPort --bypass-lock
# http://localhost:5397/ui-harness.html?screen=lobby_host&net=pending
```

Parameter: `screen` (alle ScreenIds, zusätzlich `kit` = Komponentengalerie), `panel`, `tab`, `mode`, `classId`,
`offline=1`, `role=client`, `net` (`ok` `partner` `pending` `unreachable` `ice_failed` `expired` `invalid`
`rejected` `slow`), `room` (`ready` `reconnecting` `left` `start`), `camera` (`denied` `none`), `fresh=1`,
`safe=1` (Notch simulieren), `toast=1`, `modal=1`, `sheet=1`, `content=real`.

```bash
npx vitest run tests/unit/ui          # Kern, Formatierer, Back, Panels, Einstellungen, Lobby-Abläufe
node tests/e2e/ui/screens.mjs         # Screenshots aller Screens in 3 Viewports + Audit
```

Das E2E-Skript schlägt fehl bei Konsolenfehlern, Touch-Zielen < 44 px, Text < 12 px oder Buttons außerhalb
des Viewports. Screenshots: `tests/e2e/artifacts/ui/<viewport>/`.

## 12. Eingabe (`src/input`)

```ts
const input = createInput({ root: stage, ctx });
input.onCommand((cmd) => client.command(cmd));      // Fähigkeiten, Ausweichen, Trank, Seelenakt, Interagieren
input.sample(playerInput); client.setInput(playerInput);   // pro Frame: Bewegung, gehaltene Tasten, Zielrichtung
```

- **Eine Größe für alles:** `hudScale(w, h, controls)` (`scale.ts`) = sichtbare Höhe / 393 px (schmale Geräte: Breite / 760),
  begrenzt auf 0,72–1,15, mal „HUD-Größe" (`settings.controls.hudScale`, 0,8–1,25). `buttonScale` und `joystickSize`
  wirken zusätzlich auf ihre Gruppe.
- **Layout** (`layout.ts`): Vorgabe in px bei Skala 1, gemessen von der unteren Ecke der Safe Area; eigene Positionen liegen
  normalisiert und immer rechtshändig in `settings.controls.layout`. Kleinste Zeichnung 34 px, Trefferfläche immer ≥ 44 px
  (unsichtbarer Rand in `input.css`).
- **Joystick:** schwebend = unsichtbar, bis der Daumen aufsetzt; fest = kaum sichtbar im Ruhezustand.
- **Angriff:** Halten greift immer weiter an. Ohne „Dauerangriff" bleibt ein kurzer Tipp (< 240 ms) genau ein Schlag.
- **Fähigkeit ziehen** = manuell zielen, loslassen = auslösen; Abbruch durch das System löst nie aus.
- Tasten ruhen bei `buttonOpacity × 0,95` und sind beim Berühren, kurz nach Ablauf der Abklingzeit (`is-fresh`) und wenn sie
  gebraucht werden wollen (`is-lit`: Ultimate voll, Seelenakt möglich) voll sichtbar.
- Tastatur und Gamepad: Belegung in `keyboard.ts` / `gamepad.ts`. `setPicker(ziel)` gibt einer offenen kurzen Auswahl die
  Zifferntasten sowie Steuerkreuz links/rechts, A und B; `null` gibt sie zurück. Layout-Editor: `openLayoutEditor(ctx)`.

## 13. HUD (`src/ui/hud`)

`Hud.update(dt, client, frame)` läuft pro Frame, liest nie Layout und schreibt nur geänderte Knoten (Zellen in `patch.ts`;
`domStats.writes` zählt mit, ein Test verlangt 0 Schreibzugriffe im Stillstand). Alles aus `RunState` läuft nur bei neuer `rev`.

- **Maße:** nur `calc(<px bei 393> * var(--u))`; `--u` trägt die globale Skala (`--rd-hud`, gesetzt von `GameScreen`).
  Schrift mit `max(12px, …)`. Feste px sind Haarlinien und Trefferflächen vorbehalten.
- **Ränder:** `--rdh-l/r/t/b` = kleiner Eigenrand oder Safe Area, je nachdem, was größer ist.
- **Lesbarkeit:** Jeder freie Text trägt den Tuschrand `--rdh-outline`, jedes freie Symbol `--rdh-outline-icon`; die Zeilen oben
  liegen zusätzlich auf einem weichen dunklen Hauch ohne Kante (`--rdh-wash`). Leise wird Text über die Farbe, nie über `opacity`:
  Das würde auch den Rand ausdünnen. `legible.test.ts` prüft das.
- **Szenen und Gespräche:** `setCinematic` nimmt HUD und Weltbeschriftungen per `visibility` weg, `input.setEnabled(false)` die Tasten.
- **Optik:** Haarlinien statt Rahmen, keine Kästen hinter Text, Symbole ohne Sockel. Was gelesen ist, blendet
  aus (`is-faded`: Raumtitel und Ziel nach 5 s, Bossuntertitel nach 6 s, „Seelenakt bereit" nach 4 s).
- **Freie Mitte:** 55 % × 55 % der Safe Area bleiben im Kampf leer; das prüfen `mapping.test.ts` und das E2E-Skript.
- Dateien: `hud.css` (Aufteilung, oben Mitte/rechts, Beute), `soul.css` (Seelenenergie), `frames.css`, `feedback.css`, `world.css`, `actions.css`,
  `signals.css` und `marks.css` (alles aus der Tabelle unten).

**Signale.** Jedes hat neben der Farbe ein Symbol oder eine Form.

| Signal | Quelle | Anzeige | Datei |
|---|---|---|---|
| Text über Figuren | `float`, `miss` | 8 wiederverwendete Texte; eigene vor nahen vor fernen, gleiche werden zusammengefasst, Fehlschläge höchstens alle 0,6 s je Ziel | `floats.ts` |
| Gesperrte Fähigkeit | `SlotHud.locked` | Schraffur, Strich durchs Symbol, Sekunden am Rand, schließender Ring; geht vor Abklingzeit | `actions.ts` |
| Gesperrter Seelenakt | `soulActLock` | Siegel mit Schloss, „Seelenakt gesperrt n s" | `meters.ts` |
| Entzug | `denied` | kurzer Ruf, Haptik, einmalige Erklärung; beim Partner blitzt dessen Rahmen | `hud.ts`, `feed.ts` |
| Getroffener Segen | `boonStruck`, `boonStruckT` | durchgestrichene Marke mit Restsekunden in der Buffreihe | `buffs.ts` |
| Buffs, Kälte | `buffs`, `fk_cold` | Schwächungen zuerst (Pfeil nach unten), Rest als `+n`; Kälte als eigene Leiste mit Marken bei 50 und 80 | `buffs.ts`, `effects.ts` |
| Partner | `PartnerHud.debuffs/locked/soulActLock/boonStruck` | höchstens 3 Marken unter dem Partnerrahmen | `buffs.ts` |
| Boss | Taumelwert, offenes Fenster | gegliederte Leiste unter dem Leben, „Wehrlos", die Leiste zeigt die Restzeit | `meters.ts` |
| Elite | `affixes` | Name und alle Affixe des zuletzt getroffenen Elitegegners | `elites.ts` |
| Raumgefahr | Ereignisse des Raums | eine Marke oben: Finsternis, Schwerkraft (Pfeil), Sturm (Pfeil), Fallen; verdrängt solange den Bossuntertitel; Marke und Elitezeile verdrängen den Raumtitel, nie das Ziel | `threats.ts` |
| Funde, Zurufe | `revealSecrets`, `emote`, `ping` | Zeichen in der Welt, außerhalb des Bildes am Rand | `markers.ts`, `emotes.ts` |

- **Einmalige Erklärungen** (`lessons.ts`): eine kurze Notiz beim ersten Auftreten, hält das Spiel nicht an und nimmt keine Berührung
  an. Gesehenes steht als `lesson:<id>` in `settings.gameplay.hints`; `hintsOff` schaltet sie ab.
- **Zurufe:** Das Horn oben rechts gibt es nur im Koop. Tastatur: V öffnet die Reihe, 1–6 wählt.
  Gamepad: Steuerkreuz unten öffnet, links/rechts wählt, A sendet, B schließt.
- **Rufe über der Figur:** höchstens zwei zugleich (`MAX_CALLOUTS`), der dritte ersetzt den ältesten.
- **Harness:** `stage=<beat>,<beat>` spielt Signale ab (`src/ui/harness/hud/mockSignals.ts`), `lessons=1` lässt Erklärungen zu.

## 14. Spielbildschirm und Overlays (`src/ui/game`)

```ts
const gameUi = installGameUi(ui);             // registriert Spielbildschirm, 'pause', 'shop', 'hud_options'
gameUi.update(dt, client, frame);             // pro Frame nach client.update()
gameUi.handleEvent(e);                        // jedes SimEvent
```

- **Bildschirm-Anpassung** (`GameScreen.measure`): Die Bühne folgt dem *sichtbaren* Teil der Seite (`visualViewport`), misst
  nach Drehung und Leisten-Animation mehrfach nach und veröffentlicht `--rd-hud`. Maße kommen aus `clientWidth/Height`, nie
  aus `getBoundingClientRect()` (der Bildschirm kann noch in der Übergangs-Animation stecken).
- **Tipps** (`hints.ts`): höchstens eine Marke, eine Zeile, direkt am Bedienelement, 4 s oder bis zur Handlung, nie unter
  Druck, nimmt keine Berührung an. Gesehenes steht in `settings.gameplay.hints` (Fähigkeitsnamen als `ability:<id>`),
  `hintsOff` schaltet alles ab. Neue Marke: Eintrag in `HINTS`, Bedingung in `wants()`, Erledigung in `command()` / `update()`.
- **Dialoge in Zwischensequenzen** (`cutscene.ts`): Zeilen eines `dialog`-Schritts zeigt der Dialogkasten. Vor einer Entscheidung
  meldet der Client `cutsceneDone`, denn erst dann öffnet der Host die Abstimmung; danach laufen die restlichen Schritte weiter.
  Wartet der Host schon mit der nächsten Entscheidung, laufen die Schritte dazwischen gerafft und zeitlich begrenzt. Überspringen
  verwirft Schritte, nie Entscheidungen. Eine einzige offene Antwort (`requiresFlag`-Verzweigung) wird erzählt und bestätigt
  sich selbst.
- Boss-Phasen schicken nur das Ereignis `cutscene` ohne `RunState.cutscene`: Diese Szene läuft neben dem Kampf (Worte, Effekte,
  Ton), ohne Kamera und ohne Eingabesperre.

Harness und Prüfung:

```bash
npx vite --config src/ui/harness/hud/vite.hud.config.ts --port 5437 --strictPort
# http://localhost:5437/ui-harness.html?hud=fight&safe=59,59,21&scale=1.1   (Parameter: src/ui/harness/hud/boot.ts)
node tests/e2e/ui/hud/hud.mjs [--only=734x343]    # alle Zustände in 4 Größen, Passform, Drehung, Multi-Touch
npx vitest run tests/unit/input tests/unit/ui/hud
```
