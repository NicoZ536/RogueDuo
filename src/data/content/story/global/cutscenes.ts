/**
 * Global cutscenes: cs_prolog, cs_ending_siegel, cs_ending_morgengrauen, cs_ending_durchlass, cs_ending_eins,
 * cs_epilog, cs_ngplus_intro (docs/STORY_BIBLE.md §7, §16.2).
 *
 * Flag-dependent content runs through { t: 'dialog' } steps with branch dialogs (dlg_schluss_*, dlg_epilog), because
 * cutscene steps are unconditional (§0.4). Camera tags: 'center', 'p1', 'p2', 'npc', 'seal', 'exit'.
 * Environment changes used: eclipse_on, seal_break, seal_restore, dawn, dawn_pale, eclipse_total (§17.7).
 * Audio ids (music_*, sfx_*) are event ids only; files come in the audio phase.
 */
import { DB } from '../../../registry';
import type { CutsceneDef } from '../../../types';
import { cutscene, line } from './helpers';

const list: CutsceneDef[] = [];

// ─────────────────────────────────────────────────────────────────────────────
// Prolog: the legend as moving mural panels → black → two breaths align → Ilm wakes the pair in the ritual circle
// ─────────────────────────────────────────────────────────────────────────────

list.push(
  cutscene('cs_prolog', 'Prolog: Die Legende der Sieben', [
    { t: 'fade', to: 'black', dur: 0 },
    { t: 'letterbox', on: true },
    { t: 'music', id: 'music_prolog' },
    { t: 'env', change: 'eclipse_on' },
    { t: 'wait', dur: 1 },
    { t: 'title', text: 'Elarion', sub: 'Im siebenhundertdritten Jahr nach der Finsternis', dur: 3.5 },
    // Panel 1 – the black sun: the mural is a frieze of seven chained figures around an eclipse.
    { t: 'vfx', fx: 'mural_seven', at: { tag: 'center' }, scale: 1.6 },
    { t: 'camera', to: { x: -7, y: 1 }, zoom: 1.5, dur: 0 },
    { t: 'fade', to: 'clear', dur: 2 },
    { t: 'camera', to: { x: -3, y: 1 }, zoom: 1.4, dur: 7, ease: 'linear' },
    line('narrator', 'Vor siebenhundert Jahren brach Nharos, der Verschlinger, aus der Tiefe unter Elarion hervor. Er fraß die Sonne an einem einzigen Nachmittag.', 6.5),
    { t: 'vfx', fx: 'eclipse_corona', at: { tag: 'center' }, scale: 2 },
    { t: 'shake', amount: 0.25, dur: 1.2 },
    { t: 'sfx', id: 'sfx_prolog_sonne_erlischt' },
    // Panel 2 – cities, forests, armies.
    { t: 'camera', to: { x: 0, y: 0 }, zoom: 1.25, dur: 5, ease: 'inout' },
    line('narrator', 'Städte verschwanden, Wälder verdarben, Heere wurden zu Hüllen ohne Seele.', 4.5),
    // Panel 3 – the seven chains.
    { t: 'vfx', fx: 'chains_bind', at: { tag: 'center' }, scale: 1.4 },
    { t: 'sfx', id: 'sfx_prolog_ketten' },
    { t: 'camera', to: { x: 3, y: 0 }, zoom: 1.35, dur: 5, ease: 'inout' },
    line('narrator', 'Sieben Heilige schmiedeten sieben Ketten, banden den Verschlinger und gaben dafür ihr Leben. Ihre Opfer wurden die Sieben Siegel.', 6.5),
    // Panel 4 – the seventh figure, in counter-light: the face is not readable.
    { t: 'camera', to: { x: 7, y: 1 }, zoom: 1.8, dur: 4, ease: 'out' },
    line('narrator', 'Der siebte und standhafteste war Ilmar. Seine Saumwacht hütet bis heute das Tor.', 5),
    { t: 'wait', dur: 1 },
    { t: 'fade', to: 'black', dur: 1.5 },
    // Black: two breaths that slowly fall into the same rhythm.
    { t: 'music', id: 'music_prolog_stille' },
    { t: 'sfx', id: 'sfx_atem_eins' },
    { t: 'wait', dur: 1.4 },
    { t: 'sfx', id: 'sfx_atem_zwei' },
    { t: 'wait', dur: 1.2 },
    { t: 'sfx', id: 'sfx_atem_gemeinsam' },
    { t: 'vfx', fx: 'soul_bond_thread', at: { tag: 'p1' } },
    { t: 'wait', dur: 0.8 },
    line('ilm', 'Ruhig. Ihr seid in der Zuflucht.', 3),
    // The ritual circle of the Letzte Zuflucht: cold gold gate fire behind Ilm.
    { t: 'camera', to: { tag: 'p1' }, zoom: 2, dur: 0 },
    { t: 'fade', to: 'clear', dur: 2.5 },
    { t: 'vfx', fx: 'ritual_circle_glow', at: { tag: 'center' } },
    { t: 'anim', tag: 'p1', anim: 'revive' },
    { t: 'anim', tag: 'p2', anim: 'revive' },
    { t: 'camera', to: { tag: 'center' }, zoom: 1.4, dur: 2.5, ease: 'out' },
    { t: 'camera', to: { tag: 'npc' }, zoom: 1.5, dur: 1.5, ease: 'inout' },
    { t: 'music', id: 'music_hub' },
    { t: 'letterbox', on: false },
    { t: 'dialog', id: 'dlg_ilm_intro' },
  ]),
);

// ─────────────────────────────────────────────────────────────────────────────
// Ending I – „Das achte Siegel“ (env stays eclipse_on)
// ─────────────────────────────────────────────────────────────────────────────

list.push(
  cutscene('cs_ending_siegel', 'Das achte Siegel', [
    { t: 'letterbox', on: true },
    { t: 'music', id: 'music_ending_siegel' },
    { t: 'env', change: 'eclipse_on' },
    { t: 'camera', to: { tag: 'seal' }, zoom: 1.6, dur: 0 },
    { t: 'vfx', fx: 'seal_burden_flow', at: { tag: 'seal' } },
    { t: 'wait', dur: 1.5 },
    line('narrator', 'Sie nahmen die siebte Last, wie man einen Mantel nimmt, der noch warm ist von dem, der ihn trug.', 5.5),
    { t: 'camera', to: { tag: 'npc' }, zoom: 1.8, dur: 2.5, ease: 'inout' },
    line('liora', 'Du und du. Ich darf gehen. Ich gehe jetzt.', 4),
    { t: 'vfx', fx: 'lantern_release', at: { tag: 'npc' } },
    { t: 'wait', dur: 1.5 },
    { t: 'camera', to: { tag: 'center' }, zoom: 0.9, dur: 3, ease: 'out' },
    { t: 'vfx', fx: 'eclipse_flicker', at: { tag: 'center' }, scale: 2 },
    { t: 'shake', amount: 0.15, dur: 0.6 },
    line('narrator', 'Die schwarze Sonne flackerte. Ein einziges Mal. Dann stand sie wieder.', 4.5),
    { t: 'camera', to: { tag: 'p1' }, zoom: 1.7, dur: 3, ease: 'inout' },
    { t: 'anim', tag: 'p1', anim: 'downed' },
    { t: 'anim', tag: 'p2', anim: 'downed' },
    line('narrator', 'Sie setzten sich im Sonnenhof, Rücken an Rücken. Draußen blieb die Welt heil. Die Toten blieben, wo sie waren.', 6),
    { t: 'fade', to: 'black', dur: 1 },
    { t: 'dialog', id: 'dlg_schluss_siegel_ilm' },
    { t: 'dialog', id: 'dlg_schluss_siegel_eis' },
    { t: 'camera', to: { tag: 'center' }, zoom: 0.8, dur: 0 },
    { t: 'fade', to: 'clear', dur: 2 },
    { t: 'vfx', fx: 'chains_seven_glow', at: { tag: 'center' } },
    { t: 'camera', to: { tag: 'center' }, zoom: 0.6, dur: 6, ease: 'linear' },
    line('narrator', 'Zwei sitzende Gestalten. Sieben Ketten. Eine Laterne ohne Kind.', 5),
    { t: 'wait', dur: 2 },
    { t: 'fade', to: 'black', dur: 2.5 },
    { t: 'letterbox', on: false },
  ]),
);

// ─────────────────────────────────────────────────────────────────────────────
// Ending II a – „Morgengrauen“ (env dawn) – the true ending
// ─────────────────────────────────────────────────────────────────────────────

list.push(
  cutscene('cs_ending_morgengrauen', 'Morgengrauen', [
    { t: 'letterbox', on: true },
    { t: 'music', id: 'music_ending_morgengrauen' },
    { t: 'camera', to: { tag: 'center' }, zoom: 1.2, dur: 0 },
    { t: 'vfx', fx: 'geleitlied_motes', at: { tag: 'center' } },
    line('narrator', 'Das Geleitlied wurde gesungen, zum ersten Mal seit den Altwesen. Das Land stimmte zu.', 5.5),
    { t: 'camera', to: { tag: 'npc' }, zoom: 1.8, dur: 2.5, ease: 'inout' },
    line('liora', 'Ich will gehen. Ich sage es laut, damit es alle hören: Ich will gehen.', 5),
    { t: 'vfx', fx: 'ring_close_reverse', at: { tag: 'seal' }, scale: 1.5 },
    { t: 'sfx', id: 'sfx_schlussring' },
    { t: 'shake', amount: 0.2, dur: 1 },
    line('narrator', 'Der Schlussring schloss den Kreis. Andersherum.', 3.5),
    { t: 'camera', to: { tag: 'p1' }, zoom: 1.6, dur: 2, ease: 'inout' },
    { t: 'camera', to: { tag: 'p2' }, zoom: 1.6, dur: 2, ease: 'inout' },
    line('narrator', 'Sie stellten sich links und rechts in die Tür. Zwei Pfosten einer Schwelle.', 4.5),
    { t: 'camera', to: { tag: 'exit' }, zoom: 1, dur: 3, ease: 'out' },
    { t: 'vfx', fx: 'procession_souls', at: { tag: 'exit' }, scale: 2 },
    line('narrator', 'Dann gingen sie hindurch. Die Zehntausend, ein letztes Mal in Reih und Glied. Der Hof, verneigt.', 6),
    line('narrator', 'Die Bürger von Auren, ohne anzustehen. Die Träger. Die dreizehn Paare, Hand in Hand.', 6),
    line('narrator', 'Siebenhundert Jahre, an einem einzigen Nachmittag.', 3.5),
    { t: 'dialog', id: 'dlg_schluss_morgengrauen_ilm' },
    { t: 'camera', to: { tag: 'npc' }, zoom: 2, dur: 2, ease: 'inout' },
    line('narrator', 'Liora zuletzt.', 2),
    line('liora', 'Du und du. Bis dann.', 3),
    { t: 'vfx', fx: 'lantern_release', at: { tag: 'npc' } },
    { t: 'wait', dur: 1.5 },
    { t: 'camera', to: { tag: 'center' }, zoom: 0.7, dur: 4, ease: 'out' },
    { t: 'env', change: 'dawn' },
    { t: 'vfx', fx: 'eclipse_slide', at: { tag: 'center' }, scale: 2.5 },
    { t: 'shake', amount: 0.1, dur: 2.5 },
    line('narrator', 'Die schwarze Scheibe glitt zur Seite. Zum ersten Mal seit siebenhundert Jahren wanderten Schatten.', 6),
    { t: 'fade', to: 'white', dur: 1.5 },
    { t: 'dialog', id: 'dlg_schluss_morgengrauen_herold' },
    { t: 'dialog', id: 'dlg_schluss_morgengrauen_wald' },
    { t: 'fade', to: 'clear', dur: 2 },
    { t: 'camera', to: { tag: 'p1' }, zoom: 1.4, dur: 3, ease: 'inout' },
    line('narrator', 'Die beiden blieben. Ihr Band hielt weiter. Eines Tages würden sie zusammen gehen, wenn einer losließ – freiwillig.', 7),
    { t: 'wait', dur: 2 },
    { t: 'fade', to: 'black', dur: 3 },
    { t: 'letterbox', on: false },
  ]),
);

// ─────────────────────────────────────────────────────────────────────────────
// Ending II b – „Der Preis“ (env dawn_pale)
// ─────────────────────────────────────────────────────────────────────────────

list.push(
  cutscene('cs_ending_durchlass', 'Der Preis', [
    { t: 'letterbox', on: true },
    { t: 'music', id: 'music_ending_durchlass' },
    { t: 'camera', to: { tag: 'center' }, zoom: 1.3, dur: 0 },
    { t: 'env', change: 'seal_break' },
    { t: 'vfx', fx: 'threshold_tear', at: { tag: 'center' }, scale: 2.5 },
    { t: 'shake', amount: 0.6, dur: 2.5 },
    { t: 'sfx', id: 'sfx_schwelle_reisst' },
    line('narrator', 'Kein Lied. Keine Zeugin. Kein Ring. Nur zwei, die zogen.', 4),
    { t: 'vfx', fx: 'souls_flood', at: { tag: 'exit' }, scale: 3 },
    { t: 'camera', to: { tag: 'exit' }, zoom: 0.9, dur: 3, ease: 'out' },
    line('narrator', 'Die Toten kamen frei. Und alles, was an der Schwelle hing, ging mit der Flut.', 5),
    line('narrator', 'In ganz Elarion fielen die Hohlen, wo sie standen. Mitten im Handgriff.', 4.5),
    { t: 'fade', to: 'black', dur: 1 },
    { t: 'camera', to: { tag: 'npc' }, zoom: 1.6, dur: 0 },
    { t: 'fade', to: 'clear', dur: 1.5 },
    line('ilm', 'Endlich.', 2),
    { t: 'vfx', fx: 'dust_crumble', at: { tag: 'npc' } },
    line('narrator', 'Am Tor der Zuflucht zerfiel ein Mann, der siebenhundert Jahre gewartet hatte. Das Torfeuer ging aus.', 6),
    { t: 'dialog', id: 'dlg_schluss_durchlass_fieber' },
    { t: 'dialog', id: 'dlg_schluss_durchlass_maren' },
    { t: 'camera', to: { tag: 'p1' }, zoom: 1.9, dur: 2, ease: 'inout' },
    { t: 'shake', amount: 0.45, dur: 1.5 },
    { t: 'anim', tag: 'p2', anim: 'downed' },
    { t: 'anim', tag: 'p1', anim: 'channel' },
    line('narrator', 'Ihr Band riss beinahe. Einer hing über der Kante. Der andere hielt.', 4.5),
    line('p1', 'Nicht loslassen.', 2),
    line('p2', 'Nie.', 1.5),
    { t: 'vfx', fx: 'soul_bond_scar', at: { tag: 'p1' } },
    line('narrator', 'Es hielt. Es blieb eine Narbe, quer über das Band, und sie schmerzt, wenn das Wetter umschlägt.', 6),
    { t: 'camera', to: { tag: 'center' }, zoom: 0.7, dur: 4, ease: 'out' },
    { t: 'env', change: 'dawn_pale' },
    { t: 'vfx', fx: 'sun_return_pale', at: { tag: 'center' }, scale: 2.5 },
    line('narrator', 'Dann kam die Sonne zurück. Blass, wie jemand nach langer Krankheit.', 4.5),
    { t: 'wait', dur: 2 },
    { t: 'fade', to: 'black', dur: 3 },
    { t: 'letterbox', on: false },
  ]),
);

// ─────────────────────────────────────────────────────────────────────────────
// Ending III – „Ein einziger Atem“ (env eclipse_total) – peace, not horror
// ─────────────────────────────────────────────────────────────────────────────

list.push(
  cutscene('cs_ending_eins', 'Ein einziger Atem', [
    { t: 'letterbox', on: true },
    { t: 'music', id: 'music_ending_eins' },
    { t: 'camera', to: { tag: 'center' }, zoom: 1.2, dur: 0 },
    line('chor', 'Ihr, die antworten. Kommt.', 3),
    { t: 'camera', to: { tag: 'p1' }, zoom: 1.7, dur: 2.5, ease: 'inout' },
    line('p1', 'Zusammen.', 1.5),
    line('chor', 'Wir.', 1.5),
    { t: 'vfx', fx: 'chorus_merge', at: { tag: 'p1' } },
    { t: 'vfx', fx: 'chorus_merge', at: { tag: 'p2' } },
    line('narrator', 'Sie gingen nicht hindurch. Sie gingen hinein.', 3.5),
    { t: 'env', change: 'eclipse_total' },
    { t: 'camera', to: { tag: 'center' }, zoom: 0.6, dur: 5, ease: 'out' },
    line('narrator', 'Die Grenze löste sich, wie sich ein Knoten löst, an dem zu lange gezogen wurde.', 5),
    { t: 'camera', to: { tag: 'exit' }, zoom: 0.5, dur: 5, ease: 'linear' },
    { t: 'vfx', fx: 'darkness_spread', at: { tag: 'exit' }, scale: 3 },
    line('narrator', 'Die Finsternis lief über den Saum hinaus in die Welt, leise, wie Wasser über eine Türschwelle.', 6),
    line('narrator', 'Niemand starb mehr. Niemand wurde mehr geboren.', 4),
    { t: 'fade', to: 'black', dur: 1.2 },
    { t: 'camera', to: { tag: 'npc' }, zoom: 1.5, dur: 0 },
    { t: 'fade', to: 'clear', dur: 1.5 },
    line('brannok', 'Hm. Ich hab – wir haben die Esse ausgehen lassen. Es ist nicht kalt.', 4.5),
    line('selma', 'Man – wir. Wir wissen es. Es muss nicht mehr aufgeschrieben werden.', 4.5),
    line('narrator', 'In der Zuflucht hörten die Menschen mitten im Satz auf, „ich“ zu sagen. Niemand erschrak.', 5.5),
    { t: 'camera', to: { tag: 'center' }, zoom: 0.5, dur: 6, ease: 'linear' },
    line('chor', 'Es ist still. Wir sind so viele. Und keiner wartet mehr.', 5),
    { t: 'wait', dur: 2.5 },
    { t: 'fade', to: 'black', dur: 3.5 },
    { t: 'letterbox', on: false },
  ]),
);

// ─────────────────────────────────────────────────────────────────────────────
// Epilog (after every ending): Fenn's last page → the empty ritual circle with Liora's lantern → title card
// ─────────────────────────────────────────────────────────────────────────────

list.push(
  cutscene('cs_epilog', 'Epilog', [
    { t: 'fade', to: 'black', dur: 0 },
    { t: 'letterbox', on: true },
    { t: 'music', id: 'music_epilog' },
    { t: 'camera', to: { tag: 'npc' }, zoom: 2.2, dur: 0 },
    { t: 'fade', to: 'clear', dur: 2 },
    { t: 'sfx', id: 'sfx_feder_kratzt' },
    { t: 'dialog', id: 'dlg_epilog' },
    { t: 'wait', dur: 1.5 },
    { t: 'fade', to: 'black', dur: 1.5 },
    // Image 2: the ritual circle, empty. In the middle Liora's lantern burns. Nobody lit it.
    { t: 'camera', to: { tag: 'center' }, zoom: 1.6, dur: 0 },
    { t: 'fade', to: 'clear', dur: 2.5 },
    { t: 'vfx', fx: 'lantern_glow', at: { tag: 'center' } },
    { t: 'camera', to: { tag: 'center' }, zoom: 2.4, dur: 6, ease: 'linear' },
    { t: 'wait', dur: 1 },
    { t: 'fade', to: 'black', dur: 2 },
    // Image 3
    line('narrator', 'Die Schwelle vergisst niemanden, der sie getragen hat. Sie erzählt es noch einmal. Dunkler.', 6.5),
    { t: 'env', change: 'eclipse_total' },
    { t: 'title', text: 'Ewige Finsternis', sub: 'Das Gedächtnis der Schwelle', dur: 5 },
    { t: 'letterbox', on: false },
  ]),
);

// ─────────────────────────────────────────────────────────────────────────────
// NG+ opening: the ritual circle again; Ilm starts his first sentence and stops
// ─────────────────────────────────────────────────────────────────────────────

list.push(
  cutscene('cs_ngplus_intro', 'Noch einmal', [
    { t: 'fade', to: 'black', dur: 0 },
    { t: 'letterbox', on: true },
    { t: 'music', id: 'music_ngplus_intro' },
    { t: 'env', change: 'eclipse_total' },
    { t: 'sfx', id: 'sfx_atem_gemeinsam' },
    { t: 'wait', dur: 1.5 },
    { t: 'camera', to: { tag: 'center' }, zoom: 1.8, dur: 0 },
    { t: 'fade', to: 'clear', dur: 2.5 },
    { t: 'vfx', fx: 'lantern_glow', at: { tag: 'center' } },
    { t: 'vfx', fx: 'ritual_circle_glow', at: { tag: 'center' } },
    { t: 'anim', tag: 'p1', anim: 'revive' },
    { t: 'anim', tag: 'p2', anim: 'revive' },
    { t: 'camera', to: { tag: 'npc' }, zoom: 1.6, dur: 2.5, ease: 'inout' },
    line('ilm', 'Ruhig. Ihr seid in der Zuflucht. Ihr seid die Ersten, die …', 4.5),
    { t: 'wait', dur: 1.5 },
    line('ilm', 'Verzeiht. Ich wollte etwas anderes sagen.', 3.5),
    { t: 'camera', to: { tag: 'center' }, zoom: 1.2, dur: 3, ease: 'out' },
    { t: 'shake', amount: 0.08, dur: 1.5 },
    { t: 'wait', dur: 1.5 },
    { t: 'music', id: 'music_hub' },
    { t: 'letterbox', on: false },
  ]),
);

DB.cutscenes.addAll(list);
