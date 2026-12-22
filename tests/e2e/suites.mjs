/**
 * Every browser script of the project and how run-all.mjs starts it. tests/unit/e2e/suites.test.ts fails when a script
 * below tests/e2e is neither listed here nor named as a helper.
 *
 * `args` may contain {url} (the served production build), {harness} (a Vite dev server for the *-harness.html pages),
 * {distA} / {distB} (two builds with different build ids). `minutes` is the limit after which a script counts as failed.
 */
export const SUITES = [
  // the finished app
  { name: 'solo-smoke', file: 'app/solo-smoke.cjs', args: ['{url}'], minutes: 5, what: 'Titel → Klasse → Zuflucht → erster Raum' },
  { name: 'first-campaign', file: 'app/first-campaign.cjs', args: ['{url}', '--minutes', '75'], minutes: 80, what: 'neuer Spielstand bis zu den offenen Aschelanden (Kämpfe verkürzt)' },
  { name: 'save-fault', file: 'app/save-fault.cjs', args: ['{url}'], minutes: 5, what: 'Spielstand übersteht eine defekte IndexedDB' },
  { name: 'auto-update', file: 'app/auto-update.cjs', args: ['{distA}', '{distB}'], minutes: 5, what: 'neue Version kommt an, ohne die Sitzung zu stören' },
  { name: 'auto-update-revisit', file: 'app/auto-update.cjs', args: ['{distA}', '{distB}', 'revisit'], minutes: 5, what: 'dasselbe bei einem wiederholten Besuch' },
  { name: 'coop-smoke', file: 'app/coop-smoke.cjs', args: ['{url}'], minutes: 8, what: 'zwei Seiten, WebRTC, gemeinsame Expedition' },
  { name: 'coop-broker', file: 'app/coop-broker.cjs', args: ['{url}'], minutes: 15, what: 'zwei Geräte über den lokalen MQTT-Broker, Wiederbeleben' },
  { name: 'offline-rejoin', file: 'app/offline-rejoin.cjs', args: ['{url}'], minutes: 15, what: 'Verbindung per Code-Austausch, Abbruch, Rückkehr' },
  { name: 'ingame-rejoin', file: 'net/ingame-rejoin.cjs', args: ['{url}'], minutes: 15, what: 'Rückkehr in die laufende Sitzung' },
  { name: 'app-decision', file: 'ui/hud/app-decision.cjs', args: ['{url}'], minutes: 5, what: 'Entscheidung in einer Bosssequenz' },
  { name: 'cutscenes', file: 'app/cutscenes.cjs', args: ['{url}'], minutes: 15, what: 'Figuren spielen in sechs Sequenzen und stehen danach wie zuvor' },
  { name: 'play', file: 'play/play.cjs', args: ['{url}', '--seconds', '240', '--rooms', '3'], minutes: 10, what: 'Bot spielt die ersten Räume' },
  { name: 'tour', file: 'ui/tour.cjs', args: ['{url}'], minutes: 8, what: 'alle Bildschirme und Fenster öffnen' },
  // harness pages; these scripts start their own Vite server
  { name: 'net', file: 'net/run.mjs', args: [], minutes: 15, what: 'Signalisierung, WebRTC, Wiederaufnahme, Scanner, Glätte' },
  { name: 'render', file: 'render/smoke.mjs', args: [], minutes: 15, what: 'Renderer ohne WebGL-Fehler, Budgets, Kontextverlust' },
  { name: 'benchmark', file: 'perf/benchmark.mjs', args: [], minutes: 10, what: 'Leistungstest und Messanzeige' },
  { name: 'ui-screens', file: 'ui/screens.mjs', args: [], minutes: 12, what: 'Menüs an drei Bildschirmgrößen' },
  { name: 'hud', file: 'ui/hud/hud.mjs', args: [], minutes: 20, what: 'HUD an vier Bildschirmgrößen' },
  { name: 'panel-expedition', file: 'ui/panels/expedition.mjs', args: [], minutes: 12, what: 'Portal, Karte, Aufträge, Koop' },
  { name: 'panel-inventory', file: 'ui/panels/inventory.mjs', args: [], minutes: 12, what: 'Inventar und Charakter' },
  { name: 'panel-skilltree', file: 'ui/panels/skilltree.mjs', args: [], minutes: 12, what: 'Talentbäume' },
  { name: 'panel-crafting', file: 'ui/panels/crafting.mjs', args: [], minutes: 12, what: 'Schmied, Alchemie, Artefakte' },
  { name: 'panel-codex', file: 'ui/panels/codex.mjs', args: [], minutes: 12, what: 'Bibliothek, Trophäen, Trainingshalle' },
  { name: 'icons', file: 'ui/icons/shots.cjs', args: ['{harness}'], minutes: 6, what: 'Symbolgalerie' },
];

/** Modules, configurations and tools below tests/e2e that are not tests of their own (path → why). */
export const HELPERS = {
  'run-all.mjs': 'the command itself',
  'suites.mjs': 'this list',
  'serve.mjs': 'static server for a finished build',
  'report.mjs': 'selection, verdict and table of run-all.mjs',
  'app/hands.cjs': 'touch helpers of the app scripts',
  'net/lib.mjs': 'shared by the net scenarios',
  'net/vite.config.mjs': 'dev server of the net scenarios',
  'net/local.mjs': 'scenario (a) of net/run.mjs',
  'net/mqtt.mjs': 'scenario (b) of net/run.mjs',
  'net/manual.mjs': 'scenario (c) of net/run.mjs',
  'net/scanner.mjs': 'scenario (d) of net/run.mjs',
  'net/resume.mjs': 'scenario (e) of net/run.mjs',
  'net/smoothness.mjs': 'scenario (f) of net/run.mjs',
  'perf/vite.config.mjs': 'dev server of the benchmark',
  'render/shot.mjs': 'screenshot tool, checks nothing',
  'ui/audit.mjs': 'touch target rules used by the ui scripts',
};
