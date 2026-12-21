/**
 * German production briefs for the audio catalogue (what each event should sound like).
 * Pure text tables and small formatters; the catalogue combines them with names / descriptions from content.
 */
import type { DamageType } from '../shared/ids';

/** Shorten a description to roughly `max` characters at a word boundary. */
export function clip(text: string | undefined, max = 160): string {
  const t = (text ?? '').replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const space = cut.lastIndexOf(' ');
  return `${cut.slice(0, space > max * 0.6 ? space : max).replace(/[,;:–-]$/, '')} …`;
}

export const DTYPE_NAMES: Record<DamageType, string> = {
  physical: 'Physisch',
  fire: 'Feuer',
  frost: 'Frost',
  lightning: 'Blitz',
  poison: 'Gift',
  shadow: 'Schatten',
  holy: 'Heilig',
  soul: 'Seele',
  arcane: 'Arkan',
  nature: 'Natur',
};

/** Sound character per damage type (used for hits and casts). */
export const DTYPE_SOUND: Record<DamageType, string> = {
  physical: 'trockener Schlag auf Fleisch und Rüstung, kurzer Stahl- oder Holzanteil',
  fire: 'fauchende Stichflamme mit kurzem Knistern',
  frost: 'splitterndes Eis, gläsernes Knacken mit kaltem Hauch',
  lightning: 'scharfer elektrischer Knall mit kurzem Britzeln',
  poison: 'nasses Zischen, blubbernd-ätzend',
  shadow: 'dumpfer, saugender Schlag mit dunklem Flüstern im Ausklang',
  holy: 'heller, glockiger Lichtschlag mit kurzem Chor-Schimmer',
  soul: 'hohles, geisterhaftes Heulen mit gläsernem Nachklang',
  arcane: 'kristallines, summendes Knistern mit kurzem Tonhöhen-Sweep',
  nature: 'peitschende Ranke, Holz und Blätterrascheln',
};

export const STATUS_KIND_BRIEF: Record<string, string> = {
  dot: 'Generischer Einsatz eines Schaden-über-Zeit-Effekts: kurzes, unangenehmes Zischen/Brennen, 0,3 s.',
  debuff: 'Generischer Schwächungseffekt: absteigender, dumpfer Ton mit leichtem Flirren, 0,3 s.',
  cc: 'Generische Kontrollwirkung (Betäubung, Wurzeln, Einfrieren): harter, einrastender Akzent, 0,3 s.',
  buff: 'Generischer Stärkungseffekt: aufsteigender, heller Schimmer, 0,35 s.',
};
export const STATUS_KIND_NAMES: Record<string, string> = {
  dot: 'Schaden über Zeit',
  debuff: 'Schwächung',
  cc: 'Kontrollwirkung',
  buff: 'Stärkung',
};

export const ENEMY_CATEGORY_NAMES: Record<string, string> = {
  swarmer: 'Schwarmgegner',
  melee: 'Nahkämpfer',
  armored: 'Gepanzerter',
  ranged: 'Fernkämpfer',
  caster: 'Zauberwirker',
  summoner: 'Beschwörer',
  assassin: 'Assassine',
  brute: 'große Kreatur',
  support: 'Unterstützer',
  bomber: 'Bomber',
  turret: 'stationärer Gegner',
  miniboss: 'Siegelwächter',
  boss: 'Boss',
};

export const EMOTION_NAMES: Record<string, string> = {
  neutral: 'neutral',
  angry: 'wütend',
  sad: 'traurig',
  afraid: 'ängstlich',
  whisper: 'geflüstert',
  triumphant: 'triumphierend',
  mocking: 'spöttisch',
  solemn: 'feierlich',
};

export const RARITY_LOOT_BRIEF: Record<string, string> = {
  common: 'Schlichtes metallisches Klimpern, sehr kurz und unaufdringlich.',
  uncommon: 'Klimpern mit einem einzelnen hellen Oberton.',
  rare: 'Klarer, blauer Glockenton mit kurzem Schimmer.',
  epic: 'Volltönender Akkord mit violettem Schimmer und kleinem Nachhall.',
  legendary: 'Goldener, strahlender Akkord mit tiefem Fundament und Chor-Hauch — sofort als „besonders“ erkennbar.',
  mythic: 'Überwältigender, leicht unheimlicher Akkord: tiefer Schlag, aufsteigender Chor, gläserner Ausklang.',
};

export const UI_BRIEFS: Record<string, string> = {
  ui_select: 'Standard-Tipp auf eine Schaltfläche: trockenes, leises „Tock“ wie Fingernagel auf Knochen/Holz, 40–70 ms, kein Hall.',
  ui_confirm: 'Bestätigung / Primäraktion: zweistufiger, warmer Metallklang (kleines Siegel wird gesetzt), 120–180 ms.',
  ui_back: 'Zurück / Abbrechen / Schließen: weicher, absteigender Ton, Pergament wird zurückgelegt, 100–150 ms.',
  ui_error: 'Fehler / nicht möglich: dumpfer, kurzer Doppelton, verneinend aber nicht schrill, 150 ms.',
  ui_open: 'Fenster oder Panel öffnet sich: schweres Buch / Lederklappe öffnet, leichter Luftzug, 200–300 ms.',
  ui_close: 'Fenster oder Panel schließt sich: Buch klappt zu, gedämpfter Abschluss, 150–250 ms.',
  ui_tab: 'Reiterwechsel: einzelnes Umblättern einer Pergamentseite, 80–120 ms.',
  ui_equip: 'Gegenstand anlegen: Lederriemen und Metallschnalle rasten ein, 200–300 ms.',
  ui_craft: 'Herstellung / Aufwertung abgeschlossen: Hammerschlag auf Amboss mit Funkenregen und kurzem magischem Schimmer, 400–600 ms.',
  ui_talent: 'Talentpunkt vergeben: Rune glimmt auf, aufsteigender kristalliner Ton mit Seelenfunken, 300–400 ms.',
  ui_toggle: 'Schalter umlegen: kleiner mechanischer Klick, 40 ms.',
  ui_slider: 'Schieberegler einrasten: sehr leises Ticken, 20–30 ms.',
  ui_purchase: 'Kauf beim Händler: Münzen fallen in eine Schale, 250 ms.',
  ui_notify: 'Hinweis / Toast: einzelner weicher Glockenton, 200 ms.',
  ui_ready: 'Bereit melden (Lobby, Portal, Bosstor): fester, zustimmender Zweiklang, 200 ms.',
  ui_unready: 'Bereitschaft zurücknehmen: derselbe Zweiklang rückwärts / absteigend, 180 ms.',
  ui_vote: 'Abstimmung abgegeben (Tür, Ereignis, Dialogwahl): kurzer Steinsiegel-Klick, 100 ms.',
  ui_countdown: 'Countdown-Tick vor Start einer Expedition: trockener Trommelschlag, 80 ms.',
  ui_dialog_open: 'Dialog beginnt: sanftes Aufschlagen eines Buchs mit kurzem Flüstern, 250 ms.',
  ui_dialog_next: 'Nächste Dialogzeile: sehr dezentes Pergament-Tippen, 40 ms.',
  ui_quest_complete: 'Auftrag abgeschlossen: kleine Fanfare aus drei aufsteigenden Tönen, Siegel wird geprägt, 700 ms.',
  ui_achievement: 'Erfolg freigeschaltet: stolzer Glockenakkord mit Schimmer, 800 ms.',
  ui_levelup: 'Stufenaufstieg im HUD-Banner: heller, aufsteigender Akkord mit Seelenflamme, 600–900 ms.',
  ui_ult_ready: 'Ultimative Fähigkeit bereit: aufgeladenes Summen, das in einem hellen Akzent einrastet, 400 ms.',
  ui_partner_joined: 'Partner ist beigetreten / wieder verbunden: zwei Töne finden zu einem Zweiklang zusammen, 400 ms.',
  ui_partner_left: 'Partner hat die Verbindung verloren: Zweiklang zerfällt, ein Ton bleibt allein und verklingt, 500 ms.',
};

export const INTERACT_BRIEFS: Record<string, string> = {
  exit: 'Tür / Durchgang öffnet sich: schweres Steintor schiebt sich auf, Staub rieselt, 0,8–1,2 s.',
  gate: 'Gittertor fährt hoch: Ketten, rasselndes Eisen, schwerer Anschlag, 1 s.',
  chest: 'Truhe wird geöffnet: Schloss schnappt, Holzdeckel knarrt, kurzer Goldschimmer, 0,6–0,9 s.',
  shrine: 'Schrein wird aktiviert: tiefer Glockenton, aufsteigender Seelenchor, 1–1,5 s.',
  portal: 'Portal wird betreten: saugender Wirbel mit hellem Aufblitzen, 1 s.',
  secret_wall: 'Geheimwand entdeckt: Mauerwerk gleitet zur Seite, geheimnisvoller Akzent, 1 s.',
  merchant: 'Händler wird angesprochen: Münzbeutel klimpert, Stoff raschelt, 0,4 s.',
  npc: 'Gespräch mit einer Figur beginnt: kurzes, freundliches Aufmerken (Kleidung raschelt), 0,3 s.',
  lore: 'Schrifttafel / Dokument aufgenommen: Pergament entrollt sich, leises Flüstern, 0,6 s.',
  memory: 'Erinnerungsecho berührt: gläserner, rückwärts klingender Hall mit fernen Stimmen, 1,2 s.',
  fountain: 'Heilbrunnen benutzt: klares Wasser, heilender Schimmer, 0,8 s.',
  plate: 'Druckplatte betreten: Stein senkt sich mit dumpfem Klack, 0,3 s.',
  lever: 'Hebel umgelegt: rostiges Metall, Mechanik rastet ein, 0,5 s.',
  rune: 'Runenstein aktiviert: summender Ton schwillt an und rastet ein, 0,6 s.',
  crystal: 'Seelenkristall aktiviert: reiner, singender Kristallton, 0,7 s.',
  building: 'Hub-Gebäude wird betreten: Tür / Vorhang, warmes Innenraum-Signet, 0,4 s.',
  altar: 'Altar benutzt: tiefes Dröhnen, Kerzen flackern auf, 0,9 s.',
  cage: 'Käfig geöffnet: Schloss bricht, Gitter schwingt auf, 0,7 s.',
  dummy_console: 'Trainingskonsole bedient: hölzerner Mechanismus klackt, 0,2 s.',
};

export const SPAWN_BRIEFS: Record<string, string> = {
  fade: 'Gegner erscheint aus dem Dunkel: kurzer, anschwellender Schattenhauch, 0,4 s.',
  burrow: 'Gegner bricht aus dem Boden: Erde und Geröll platzen auf, 0,5 s.',
  portal: 'Gegner tritt aus einem Riss: reißender, saugender Akzent, 0,5 s.',
  drop: 'Gegner landet von oben: schwerer Aufprall mit Staub, 0,4 s.',
  summon: 'Beschworene Kreatur erscheint: magischer Wirbel, der einrastet, 0,5 s.',
};

export const MISS_BRIEFS: Record<string, string> = {
  dodge: 'Angriff verfehlt (ausgewichen): schneller Luftzug / Stoff, 0,15 s.',
  immune: 'Angriff prallt wirkungslos ab (immun): stumpfes, metallisches „Tink“, 0,15 s.',
  block: 'Angriff geblockt: Schild fängt Schlag ab, fester Metallschlag, 0,2 s.',
};

export const ANNOUNCE_BRIEFS: Record<string, string> = {
  boss: 'Boss-Einblendung: tiefer, bedrohlicher Schlag mit Chor-Akzent, 1,5 s.',
  phase: 'Phasenwechsel-Einblendung: scharfer Riss mit tiefer Trommel, 1 s.',
  region: 'Gebietsname erscheint: weiter, atmosphärischer Akkord, 2 s.',
  objective: 'Neues Ziel: kurzer, klarer Hinweiston, 0,4 s.',
  warning: 'Warnung: zwei dringliche, tiefe Hornstöße, 0,6 s.',
  success: 'Erfolgsmeldung: heller, erleichternder Akkord, 0,8 s.',
};

export const PICKUP_BRIEFS: readonly string[] = [
  'Gold aufgesammelt: wenige Münzen klimpern, hell und kurz, 0,15 s (wird schnell hintereinander gespielt, leichte Tonhöhenvariation).',
  'Seelenscherben aufgesammelt: gläsernes Klirren mit kurzem Seelenhauch, 0,2 s.',
  'Lebenskugel aufgesammelt: warmer, pulsierender Tropfen-Ton, 0,3 s.',
  'Seelenkugel aufgesammelt: heller, hohler Ton, der kurz aufsteigt, 0,3 s.',
  'Ausrüstung aufgehoben: Griff nach Metall und Leder, 0,25 s (die Seltenheit kommt als eigener Akzent dazu).',
  'Material aufgesammelt: Stein / Erz / Kräuter fallen in einen Beutel, 0,2 s.',
  'Verbrauchsgegenstand aufgesammelt: Glasfläschchen klirrt, 0,2 s.',
  'Schlüssel aufgesammelt: kleiner Eisenschlüssel klingt hell, 0,25 s.',
];

export const CUE_BRIEFS: Record<string, string> = {
  sfx_level_up: 'Stufenaufstieg in der Welt: Lichtsäule schießt auf, aufsteigender Akkord mit Chor, 1,2 s.',
  sfx_soul_rank_up: 'Seelenrang-Aufstieg: tiefer Glockenschlag, darüber ein sich öffnender Seelenchor, 1,5 s.',
  sfx_potion_drink: 'Trank getrunken: Korken, zwei Schlucke, heilender Schimmer, 0,6 s.',
  sfx_low_health: 'Wenig Leben: einzelner dumpfer Herzschlag (wird wiederholt ausgelöst), 0,5 s.',
  sfx_boon_pick: 'Segen gewählt: warmer, schimmernder Akkord, der sich um die Figur legt, 0,8 s.',
  sfx_hub_upgrade: 'Hub-Gebäude ausgebaut: Hämmern, Holz und Stein fügen sich, abschließender heller Akzent, 1,5 s.',
  sfx_seal_restore: 'Siegel wiederhergestellt: gewaltiger, reiner Glockenschlag, Ketten spannen sich, Licht breitet sich aus, 3 s.',
};

/** "A, B, C (+2)" — list of users of a shared sound. */
export function listUsers(users: readonly string[], max = 5): string {
  if (users.length <= max) return users.join(', ');
  return `${users.slice(0, max).join(', ')} (+${users.length - max})`;
}
