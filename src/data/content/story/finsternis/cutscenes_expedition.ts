/**
 * Expedition intro/outro cutscenes of chapter VII and the two seal wardens' intro scenes.
 *
 * Ids: cs_fi_exp<n>_intro / _outro (bible §5, Kapitel VII), cs_fi_mb_<warden>_intro (package-local addition,
 * wired via the wardens' introCutscene). Camera tags: 'center', 'boss', 'seal', 'p1', 'p2', 'npc', 'exit'.
 */
import { DB } from '../../../registry';
import { CHOR, LIORA, N, P1, P2, cutscene, say } from './helpers';

// ── fi_exp1 – „Auren“ ────────────────────────────────────────────────────────

const exp1Intro = cutscene('cs_fi_exp1_intro', 'Auren', [
  { t: 'letterbox', on: true },
  { t: 'fade', to: 'black', dur: 0.4 },
  { t: 'env', change: 'eclipse_on' },
  { t: 'music', id: 'music_fi_explore' },
  { t: 'camera', to: { tag: 'center' }, zoom: 0.55, dur: 0.1 },
  { t: 'fade', to: 'clear', dur: 2.5 },
  { t: 'vfx', fx: 'fx_ash_of_souls', at: { tag: 'center' }, scale: 2.5 },
  // Rooftops, intact, under a sun that hangs too low.
  { t: 'camera', to: { x: 10, y: -6 }, zoom: 0.7, dur: 5, ease: 'inout' },
  { t: 'title', text: 'Kapitel VII – Das Reich der Finsternis', sub: 'Heimholen', dur: 4 },
  // The baker kneads air.
  { t: 'camera', to: { tag: 'npc' }, zoom: 1.35, dur: 3, ease: 'inout' },
  { t: 'anim', tag: 'npc', anim: 'channel' },
  { t: 'sfx', id: 'sfx_fi_baeckerrhythmus' },
  say(LIORA, 'Hier hat es jeden Tag nach Brot gerochen. Um genau diese Stunde.'),
  // A guard salutes nobody.
  { t: 'camera', to: { x: -7, y: 3 }, zoom: 1.1, dur: 2.5, ease: 'inout' },
  { t: 'wait', dur: 1.5 },
  // Every lane feeds the same queue.
  { t: 'camera', to: { tag: 'exit' }, zoom: 0.65, dur: 4, ease: 'inout' },
  { t: 'sfx', id: 'sfx_fi_crowd_steps' },
  say(P1, 'Wohin gehen sie alle?'),
  say(LIORA, 'Wohin alle gehen. Sie kommen nur nicht an.'),
  { t: 'camera', to: { tag: 'p1' }, zoom: 1, dur: 2, ease: 'out' },
  say(LIORA, 'Bleibt dicht beieinander. In Auren gibt es nichts mehr, was sie dämpft.'),
  { t: 'letterbox', on: false },
]);

const seelenrichterIntro = cutscene('cs_fi_mb_seelenrichter_intro', 'Der Seelenrichter', [
  { t: 'letterbox', on: true },
  { t: 'music', id: 'music_fi_elite' },
  { t: 'camera', to: { tag: 'boss' }, zoom: 0.85, dur: 2.5, ease: 'inout' },
  { t: 'vfx', fx: 'fx_register_pages', at: { tag: 'boss' }, scale: 2 },
  { t: 'anim', tag: 'boss', anim: 'spawn' },
  { t: 'sfx', id: 'sfx_fi_gavel' },
  { t: 'title', text: 'Aldous Kren', sub: 'Der Seelenrichter', dur: 3 },
  { t: 'dialog', id: 'dlg_mb_seelenrichter' },
  { t: 'sfx', id: 'sfx_fi_gavel' },
  { t: 'shake', amount: 0.2, dur: 0.4 },
  { t: 'camera', to: { tag: 'center' }, zoom: 1, dur: 1.2, ease: 'out' },
  { t: 'letterbox', on: false },
]);

const exp1Outro = cutscene('cs_fi_exp1_outro', 'Zwei Einträge', [
  { t: 'letterbox', on: true },
  { t: 'music', id: 'music_fi_explore' },
  { t: 'camera', to: { tag: 'boss' }, zoom: 1.5, dur: 3, ease: 'inout' },
  { t: 'vfx', fx: 'fx_quill_drop', at: { tag: 'boss' } },
  { t: 'sfx', id: 'sfx_fi_page_turn' },
  { t: 'wait', dur: 1 },
  say(N, 'Das Register liegt offen. Zwei Einträge, Jahr siebenhundertdrei, der Saum westlich von Hohenwacht.'),
  say(N, 'Darunter, in derselben Hand, ein Nachtrag: „Die beiden sind vor Gericht erschienen. Das Urteil bleibt ausgesetzt.“'),
  // Neither of them speaks.
  { t: 'camera', to: { tag: 'p1' }, zoom: 1.3, dur: 2, ease: 'inout' },
  { t: 'wait', dur: 1.5 },
  { t: 'camera', to: { tag: 'p2' }, zoom: 1.3, dur: 2, ease: 'inout' },
  { t: 'wait', dur: 1.5 },
  { t: 'vfx', fx: 'fx_soul_link', at: { tag: 'p1' } },
  { t: 'camera', to: { tag: 'center' }, zoom: 0.8, dur: 3, ease: 'out' },
  { t: 'fade', to: 'black', dur: 1.5 },
  { t: 'letterbox', on: false },
  { t: 'fade', to: 'clear', dur: 0.5 },
]);

// ── fi_exp2 – „Der Sonnenhof“ ───────────────────────────────────────────────

const exp2Intro = cutscene('cs_fi_exp2_intro', 'Der Sonnenhof', [
  { t: 'letterbox', on: true },
  { t: 'fade', to: 'black', dur: 0.4 },
  { t: 'env', change: 'eclipse_on' },
  { t: 'camera', to: { tag: 'center' }, zoom: 0.5, dur: 0.1 },
  { t: 'fade', to: 'clear', dur: 2 },
  { t: 'vfx', fx: 'fx_black_sun_low', at: { tag: 'center' }, scale: 3 },
  { t: 'sfx', id: 'sfx_fi_chain_strain' },
  // Around the ring of anchors: six taut, one slack.
  { t: 'camera', to: { tag: 'seal' }, zoom: 0.75, dur: 5, ease: 'inout' },
  { t: 'vfx', fx: 'fx_chain_pulse', at: { tag: 'seal' }, scale: 2 },
  { t: 'shake', amount: 0.15, dur: 1.5 },
  say(LIORA, 'Sechs halten. Seit siebenhundert Jahren ziehen sie in dieselbe Richtung.'),
  { t: 'camera', to: { x: 0, y: -9 }, zoom: 1.2, dur: 3, ease: 'inout' },
  { t: 'wait', dur: 1 },
  say(LIORA, 'Der siebte Platz ist leer. Fast.'),
  say(P2, 'Fast?'),
  say(LIORA, 'Geht weiter. Ihr seht es, wenn ihr dort seid.'),
  { t: 'camera', to: { tag: 'p1' }, zoom: 1, dur: 2, ease: 'out' },
  { t: 'letterbox', on: false },
]);

const knochenkolossIntro = cutscene('cs_fi_mb_knochenkoloss_intro', 'Der Knochenkoloss', [
  { t: 'letterbox', on: true },
  { t: 'camera', to: { tag: 'boss' }, zoom: 0.7, dur: 2, ease: 'inout' },
  { t: 'sfx', id: 'sfx_fi_bones_shift' },
  { t: 'shake', amount: 0.3, dur: 2 },
  { t: 'vfx', fx: 'fx_bone_rise', at: { tag: 'boss' }, scale: 2.5 },
  { t: 'anim', tag: 'boss', anim: 'spawn' },
  { t: 'vfx', fx: 'fx_lantern_core', at: { tag: 'boss' }, scale: 1.5 },
  { t: 'title', text: 'Der Knochenkoloss', sub: 'Die Bürger von Auren', dur: 3 },
  say(LIORA, 'Das sind die, die ganz vorn standen. Am nächsten an der Tür.'),
  // The choir falls silent for the whole fight – the only silence of the chapter.
  { t: 'sfx', id: 'sfx_fi_chor_verstummt' },
  { t: 'music', id: 'music_fi_elite' },
  { t: 'wait', dur: 1.5 },
  say(LIORA, 'Hört ihr das? Sie schweigen. Das haben sie noch nie getan.'),
  { t: 'anim', tag: 'boss', anim: 'roar' },
  { t: 'camera', to: { tag: 'center' }, zoom: 1, dur: 1.2, ease: 'out' },
  { t: 'letterbox', on: false },
]);

const exp2Outro = cutscene('cs_fi_exp2_outro', 'Wieder in der Reihe', [
  { t: 'letterbox', on: true },
  { t: 'camera', to: { tag: 'boss' }, zoom: 0.9, dur: 1.5, ease: 'inout' },
  { t: 'anim', tag: 'boss', anim: 'death' },
  { t: 'vfx', fx: 'fx_bone_collapse', at: { tag: 'boss' }, scale: 2.5 },
  { t: 'shake', amount: 0.4, dur: 1.2 },
  { t: 'wait', dur: 1 },
  // The colossus falls apart into people, who walk back and queue up again.
  { t: 'camera', to: { tag: 'exit' }, zoom: 0.75, dur: 4, ease: 'inout' },
  { t: 'sfx', id: 'sfx_fi_crowd_steps' },
  say(LIORA, 'Seht. Sie stellen sich wieder an. Hinten. Keiner drängt vor.'),
  say(CHOR, 'Wir stehen wieder. Wir stehen immer wieder.'),
  say(P1, 'Wie lange noch?'),
  say(LIORA, 'Das fragt ihr bald nicht mehr mich.'),
  { t: 'camera', to: { tag: 'center' }, zoom: 0.6, dur: 3, ease: 'out' },
  { t: 'fade', to: 'black', dur: 1.5 },
  { t: 'letterbox', on: false },
  { t: 'fade', to: 'clear', dur: 0.5 },
]);

// ── fi_exp3 – „Das Siegel des Herzens“ ──────────────────────────────────────

const exp3Intro = cutscene('cs_fi_exp3_intro', 'In die schwarze Sonne', [
  { t: 'letterbox', on: true },
  { t: 'music', id: 'music_fi_schwelle' },
  { t: 'camera', to: { tag: 'p1' }, zoom: 1.2, dur: 2, ease: 'inout' },
  // Looking straight up into the disc.
  { t: 'camera', to: { tag: 'center' }, zoom: 0.45, dur: 5, ease: 'inout' },
  { t: 'env', change: 'eclipse_total' },
  { t: 'vfx', fx: 'fx_corona_flare', at: { tag: 'center' }, scale: 4 },
  { t: 'sfx', id: 'sfx_fi_heartbeat_two' },
  say(LIORA, 'Von hier an gibt es kein Draußen mehr. Nur noch innen.'),
  say(LIORA, 'Gebt mir nicht die Hände. Gebt sie einander.'),
  say(P2, 'Zusammen.'),
  { t: 'anim', tag: 'p1', anim: 'walk' },
  { t: 'anim', tag: 'p2', anim: 'walk' },
  { t: 'vfx', fx: 'fx_soul_link', at: { tag: 'p2' } },
  { t: 'camera', to: { tag: 'center' }, zoom: 2, dur: 3, ease: 'inout' },
  { t: 'shake', amount: 0.25, dur: 2 },
  say(CHOR, 'Kommt. Wir haben Platz gemacht.'),
  { t: 'fade', to: 'white', dur: 1.5 },
  { t: 'wait', dur: 0.5 },
  { t: 'fade', to: 'black', dur: 1 },
  { t: 'letterbox', on: false },
  { t: 'fade', to: 'clear', dur: 1 },
]);

/** Neutral on purpose (bible §5): the ending-specific scenes follow via the ending flag. */
const exp3Outro = cutscene('cs_fi_exp3_outro', 'Das Torfeuer', [
  { t: 'letterbox', on: true },
  { t: 'fade', to: 'black', dur: 0.5 },
  { t: 'camera', to: { tag: 'center' }, zoom: 1.3, dur: 0.1 },
  { t: 'fade', to: 'clear', dur: 2.5 },
  { t: 'sfx', id: 'sfx_hub_torfeuer' },
  { t: 'wait', dur: 2 },
  { t: 'vfx', fx: 'fx_torfeuer_flicker', at: { tag: 'center' }, scale: 1.5 },
  { t: 'sfx', id: 'sfx_hub_torfeuer_flicker' },
  say(N, 'In der Letzten Zuflucht flackert das Torfeuer. Einmal.'),
  { t: 'wait', dur: 2.5 },
  { t: 'camera', to: { tag: 'center' }, zoom: 0.8, dur: 3, ease: 'out' },
  { t: 'fade', to: 'black', dur: 2 },
  { t: 'letterbox', on: false },
]);

DB.cutscenes.addAll([
  exp1Intro,
  seelenrichterIntro,
  exp1Outro,
  exp2Intro,
  knochenkolossIntro,
  exp2Outro,
  exp3Intro,
  exp3Outro,
]);
