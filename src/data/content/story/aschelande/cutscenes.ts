/**
 * Chapter II – Aschelande: expedition intros/outros, seal-warden intros, Malgrath intro/death.
 * Timings follow docs/STORY_BIBLE.md §14.1 (intro/outro ≤ 45 s, boss intro ≤ 25 s; dialog steps not counted).
 *
 * Tags used: 'center', 'boss', 'seal', 'p1', 'p2', 'npc' (the lantern child), 'exit'.
 * Env changes used: 'eclipse_on', 'seal_restore' (bible §17.7).
 * VFX ids: existing fx_fire_burst, fx_steam_burst, fx_soul_absorb, fx_light_wave, fx_blood_pulse, fx_quake;
 * new (render area to provide or alias): fx_ash_fall, fx_ember_rise.
 * Audio event ids (audio area to register): music_al_explore, music_al_elite, music_boss_malgrath, ambient_al,
 * sfx_al_distant_drum, sfx_al_count_call, sfx_al_chain_drag, sfx_al_slag_crack, sfx_al_anvil_beat, sfx_al_censer,
 * sfx_al_mold_cool, sfx_al_pyre_roar, sfx_al_sword_draw, sfx_al_pyre_settle, sfx_seal_restore (shared).
 */
import { DB } from '../../../registry';
import { NB, cutscene, line } from './helpers';

// ── al_exp1 – Das Aschefeld ──────────────────────────────────────────────────

const exp1Intro = cutscene('cs_al_exp1_intro', 'Das Aschefeld der Zehntausend', [
  { t: 'letterbox', on: true },
  { t: 'fade', to: 'black', dur: 0.4 },
  { t: 'music', id: 'music_al_explore' },
  { t: 'env', change: 'eclipse_on' },
  { t: 'camera', to: { x: 0, y: -34 }, zoom: 0.55, dur: 0 },
  { t: 'vfx', fx: 'fx_ash_fall', at: { tag: 'center' }, scale: 2.5 },
  { t: 'fade', to: 'clear', dur: 2.5 },
  // Slow push over the rows of sword hilts, grey to the horizon.
  { t: 'camera', to: { tag: 'center' }, zoom: 0.75, dur: 7, ease: 'inout' },
  { t: 'title', text: 'Kapitel II – Die Aschelande', sub: 'Befehl ist Befehl', dur: 4 },
  { t: 'sfx', id: 'sfx_al_distant_drum' },
  { t: 'camera', to: { tag: 'exit' }, zoom: 0.65, dur: 4, ease: 'inout' },
  { t: 'vfx', fx: 'fx_fire_burst', at: { tag: 'exit' }, scale: 0.35 },
  { t: 'sfx', id: 'sfx_al_count_call' },
  line('boss_malgrath', `9${NB}411.`, 2.5),
  { t: 'wait', dur: 1.2 },
  line('boss_malgrath', `9${NB}411. Lomm, Gerhart. Verbrannt.`, 3.5),
  { t: 'camera', to: { tag: 'npc' }, zoom: 1.15, dur: 2.5, ease: 'out' },
  line('npc_laternenkind', 'Hört ihr ihn? Er ist noch nicht fertig.', 3.5),
  line('p2', 'Womit?', 1.5),
  line('npc_laternenkind', 'Mit allen.', 2),
  { t: 'camera', to: { tag: 'p1' }, zoom: 1, dur: 2, ease: 'inout' },
  { t: 'letterbox', on: false },
]);

const exp1Outro = cutscene('cs_al_exp1_outro', 'Ein Glied', [
  { t: 'letterbox', on: true },
  { t: 'camera', to: { tag: 'boss' }, zoom: 1.3, dur: 2.5, ease: 'out' },
  { t: 'vfx', fx: 'fx_steam_burst', at: { tag: 'boss' }, scale: 1.2 },
  { t: 'sfx', id: 'sfx_al_slag_crack' },
  { t: 'shake', amount: 0.2, dur: 0.6 },
  { t: 'wait', dur: 1.5 },
  // The slag cools. Something round and black lies in it.
  { t: 'camera', to: { tag: 'p1' }, zoom: 1.6, dur: 2, ease: 'inout' },
  { t: 'anim', tag: 'p1', anim: 'interact' },
  { t: 'sfx', id: 'sfx_al_chain_drag' },
  { t: 'wait', dur: 1.5 },
  line('p1', 'Ein Kettenglied.', 2),
  line('p2', 'So groß wie ein Wagenrad.', 2.5),
  { t: 'wait', dur: 1 },
  // Deep under the ash, something pulls back.
  { t: 'shake', amount: 0.12, dur: 2 },
  { t: 'vfx', fx: 'fx_ash_fall', at: { tag: 'p1' }, scale: 1 },
  line('npc_chor', 'Sie ziehen noch.', 3),
  { t: 'camera', to: { tag: 'exit' }, zoom: 0.8, dur: 3.5, ease: 'inout' },
  { t: 'wait', dur: 1 },
  { t: 'fade', to: 'black', dur: 1.5 },
  { t: 'letterbox', on: false },
]);

const schlackenbestieIntro = cutscene('cs_al_mb_schlackenbestie_intro', 'Die Schlackenbestie', [
  { t: 'letterbox', on: true },
  { t: 'camera', to: { tag: 'center' }, zoom: 0.8, dur: 2, ease: 'out' },
  // The four geysers breathe once – the arena shows its own weapon.
  { t: 'vfx', fx: 'fx_steam_burst', at: { x: -9, y: -6 }, scale: 0.8 },
  { t: 'vfx', fx: 'fx_steam_burst', at: { x: 9, y: 6 }, scale: 0.8 },
  { t: 'wait', dur: 1 },
  { t: 'camera', to: { tag: 'boss' }, zoom: 1.4, dur: 1.8, ease: 'inout' },
  { t: 'sfx', id: 'sfx_al_slag_crack' },
  { t: 'shake', amount: 0.3, dur: 0.8 },
  { t: 'anim', tag: 'boss', anim: 'spawn' },
  { t: 'sfx', id: 'sfx_al_chain_drag' },
  { t: 'wait', dur: 1.2 },
  { t: 'camera', to: { tag: 'boss' }, zoom: 1.05, dur: 1.2, ease: 'out' },
  { t: 'anim', tag: 'boss', anim: 'roar' },
  { t: 'vfx', fx: 'fx_fire_burst', at: { tag: 'boss' }, scale: 1.1 },
  { t: 'shake', amount: 0.5, dur: 0.7 },
  { t: 'music', id: 'music_al_elite' },
  { t: 'title', text: 'Die Schlackenbestie', sub: 'Was vom Guss übrig blieb', dur: 3 },
  { t: 'letterbox', on: false },
]);

// ── al_exp2 – Die Kettenschmiede ────────────────────────────────────────────

const exp2Intro = cutscene('cs_al_exp2_intro', 'Die Glutwerke', [
  { t: 'letterbox', on: true },
  { t: 'fade', to: 'black', dur: 0.3 },
  { t: 'camera', to: { x: -22, y: 0 }, zoom: 0.7, dur: 0 },
  { t: 'music', id: 'ambient_al' },
  { t: 'fade', to: 'clear', dur: 2 },
  // One beat. Then the next, exactly as far apart.
  { t: 'sfx', id: 'sfx_al_anvil_beat' },
  { t: 'shake', amount: 0.06, dur: 0.25 },
  { t: 'vfx', fx: 'fx_fire_burst', at: { x: -16, y: 2 }, scale: 0.3 },
  { t: 'camera', to: { x: -8, y: 0 }, zoom: 0.85, dur: 3, ease: 'linear' },
  { t: 'sfx', id: 'sfx_al_anvil_beat' },
  { t: 'shake', amount: 0.06, dur: 0.25 },
  { t: 'vfx', fx: 'fx_fire_burst', at: { x: -6, y: -3 }, scale: 0.3 },
  { t: 'camera', to: { tag: 'center' }, zoom: 1, dur: 3, ease: 'linear' },
  { t: 'sfx', id: 'sfx_al_anvil_beat' },
  { t: 'shake', amount: 0.06, dur: 0.25 },
  { t: 'vfx', fx: 'fx_fire_burst', at: { x: 3, y: 2 }, scale: 0.3 },
  { t: 'anim', tag: 'npc', anim: 'idle' },
  { t: 'camera', to: { tag: 'npc' }, zoom: 1.2, dur: 2, ease: 'out' },
  line('npc_laternenkind', 'Immer derselbe Schlag.', 2.5),
  line('npc_laternenkind', 'Sie schlagen auf nichts. Das Eisen ist lange fort. Nur der Schlag ist geblieben.', 5),
  line('p1', 'Und unten?', 1.5),
  { t: 'camera', to: { tag: 'exit' }, zoom: 0.8, dur: 3, ease: 'inout' },
  { t: 'shake', amount: 0.15, dur: 1.2 },
  { t: 'sfx', id: 'sfx_al_chain_drag' },
  line('npc_laternenkind', 'Unten ist die Kettenschmiede. Da ist es leiser. Das ist schlimmer.', 4.5),
  { t: 'music', id: 'music_al_explore' },
  { t: 'letterbox', on: false },
]);

const aschepriesterIntro = cutscene('cs_al_mb_aschepriester_intro', 'Aschepriester Vorn', [
  { t: 'letterbox', on: true },
  { t: 'camera', to: { tag: 'center' }, zoom: 0.85, dur: 2, ease: 'out' },
  { t: 'sfx', id: 'sfx_al_censer' },
  { t: 'camera', to: { tag: 'boss' }, zoom: 1.3, dur: 2, ease: 'inout' },
  { t: 'anim', tag: 'boss', anim: 'channel' },
  // A hollow soldier kneels before him and burns without a sound.
  { t: 'vfx', fx: 'fx_fire_burst', at: { tag: 'boss' }, scale: 0.6 },
  { t: 'vfx', fx: 'fx_ember_rise', at: { tag: 'boss' }, scale: 0.8 },
  { t: 'wait', dur: 1.5 },
  { t: 'title', text: 'Aschepriester Vorn', sub: 'Feldkaplan der Glutmark', dur: 3 },
  { t: 'dialog', id: 'dlg_mb_aschepriester' },
  { t: 'anim', tag: 'boss', anim: 'cast1' },
  { t: 'vfx', fx: 'fx_fire_burst', at: { tag: 'p1' }, scale: 0.5 },
  { t: 'vfx', fx: 'fx_fire_burst', at: { tag: 'p2' }, scale: 0.5 },
  { t: 'shake', amount: 0.25, dur: 0.5 },
  { t: 'music', id: 'music_al_elite' },
  { t: 'letterbox', on: false },
]);

const exp2Outro = cutscene('cs_al_exp2_outro', 'Sieben Formen', [
  { t: 'letterbox', on: true },
  { t: 'sfx', id: 'sfx_al_mold_cool' },
  // From above: seven empty moulds in a row, like graves nobody was laid in.
  { t: 'camera', to: { x: 0, y: 0 }, zoom: 0.45, dur: 5, ease: 'inout' },
  { t: 'vfx', fx: 'fx_ash_fall', at: { x: 0, y: 0 }, scale: 2 },
  { t: 'wait', dur: 2.5 },
  // Pan to the crown's seal cut into the stone of the casting pit.
  { t: 'camera', to: { x: 0, y: -9 }, zoom: 1.9, dur: 4, ease: 'inout' },
  { t: 'vfx', fx: 'fx_light_wave', at: { x: 0, y: -9 }, scale: 0.4 },
  { t: 'wait', dur: 1 },
  line('p2', 'Das Wappen der Krone.', 2.5),
  { t: 'wait', dur: 1.5 },
  { t: 'camera', to: { tag: 'npc' }, zoom: 1.4, dur: 2, ease: 'out' },
  line('npc_laternenkind', 'Er hat immer selbst gesiegelt. Jeden Brief.', 3.5),
  { t: 'wait', dur: 1.5 },
  { t: 'fade', to: 'black', dur: 2 },
  { t: 'letterbox', on: false },
]);

// ── al_exp3 – Das Siegel der Glut ───────────────────────────────────────────

const exp3Intro = cutscene('cs_al_exp3_intro', 'Die Scheiterfeste', [
  { t: 'letterbox', on: true },
  { t: 'fade', to: 'black', dur: 0.3 },
  { t: 'camera', to: { x: 0, y: 30 }, zoom: 0.5, dur: 0 },
  { t: 'fade', to: 'clear', dur: 2 },
  { t: 'sfx', id: 'sfx_al_pyre_roar' },
  // Over the wall, into the barrack yard. In its middle a pyre that has burned for seven hundred years.
  { t: 'camera', to: { tag: 'center' }, zoom: 0.9, dur: 7, ease: 'inout' },
  { t: 'vfx', fx: 'fx_fire_burst', at: { tag: 'center' }, scale: 1.6 },
  { t: 'vfx', fx: 'fx_ember_rise', at: { tag: 'center' }, scale: 1.5 },
  { t: 'shake', amount: 0.1, dur: 2 },
  line('boss_malgrath', `9${NB}412.`, 2),
  { t: 'wait', dur: 2 },
  line('boss_malgrath', `9${NB}412. Vortreten.`, 2.5),
  { t: 'sfx', id: 'sfx_al_distant_drum' },
  { t: 'camera', to: { tag: 'npc' }, zoom: 1.3, dur: 2, ease: 'out' },
  line('npc_laternenkind', 'Er ruft immer denselben. Der kommt nicht.', 3),
  line('npc_laternenkind', 'Er trommelt noch.', 2.5),
  { t: 'camera', to: { tag: 'exit' }, zoom: 0.9, dur: 2.5, ease: 'inout' },
  { t: 'letterbox', on: false },
]);

const malgrathIntro = cutscene('cs_boss_malgrath_intro', 'Malgrath, der Flammenfürst', [
  { t: 'letterbox', on: true },
  { t: 'music', id: 'music_boss_malgrath' },
  { t: 'camera', to: { tag: 'center' }, zoom: 0.8, dur: 1.5, ease: 'out' },
  { t: 'vfx', fx: 'fx_fire_burst', at: { tag: 'center' }, scale: 1.8 },
  { t: 'shake', amount: 0.25, dur: 0.6 },
  // He turns from the pyre. One step. Not faster.
  { t: 'camera', to: { tag: 'boss' }, zoom: 1, dur: 2, ease: 'inout' },
  { t: 'anim', tag: 'boss', anim: 'walk' },
  { t: 'sfx', id: 'sfx_al_count_call' },
  { t: 'title', text: 'Malgrath', sub: 'Der Flammenfürst – Marschall von Elarion', dur: 3.5 },
  { t: 'camera', to: { tag: 'boss' }, zoom: 1.45, dur: 1.5, ease: 'out' },
  { t: 'dialog', id: 'dlg_boss_malgrath_pre' },
  { t: 'anim', tag: 'boss', anim: 'special1' },
  { t: 'sfx', id: 'sfx_al_sword_draw' },
  { t: 'vfx', fx: 'fx_fire_burst', at: { tag: 'boss' }, scale: 0.9 },
  { t: 'shake', amount: 0.4, dur: 0.5 },
  { t: 'camera', to: { tag: 'center' }, zoom: 0.9, dur: 1.2, ease: 'inout' },
  { t: 'letterbox', on: false },
]);

const malgrathDeath = cutscene('cs_boss_malgrath_death', 'Wer führt die Zählung zu Ende?', [
  { t: 'letterbox', on: true },
  { t: 'shake', amount: 0.6, dur: 1 },
  { t: 'vfx', fx: 'fx_fire_burst', at: { tag: 'boss' }, scale: 1.4 },
  { t: 'anim', tag: 'boss', anim: 'downed' },
  { t: 'camera', to: { tag: 'boss' }, zoom: 1.7, dur: 2.5, ease: 'out' },
  { t: 'sfx', id: 'sfx_al_pyre_settle' },
  { t: 'wait', dur: 2 },
  // The first whole sentence in seven hundred years.
  line('boss_malgrath', 'Ich habe nie gefragt, wofür die Ketten sind.', 4),
  { t: 'wait', dur: 1 },
  line('boss_malgrath', 'Man fragt nicht. Das war der Fehler, und er hat keinen Rang.', 5),
  { t: 'wait', dur: 1.5 },
  { t: 'dialog', id: 'dlg_dec_glut' },
  { t: 'anim', tag: 'boss', anim: 'death' },
  { t: 'vfx', fx: 'fx_ember_rise', at: { tag: 'boss' }, scale: 1.2 },
  // sb_al_6 "Wegtreten": the memory echo of the order, then the pyre after D2 (beats cannot follow the boss).
  { t: 'wait', dur: 1.5 },
  { t: 'dialog', id: 'dlg_sb_al_6' },
  { t: 'camera', to: { tag: 'center' }, zoom: 1, dur: 3, ease: 'inout' },
  { t: 'wait', dur: 1 },
  { t: 'letterbox', on: false },
]);

/** Every later victory: the question is answered, the short scene says so (CutsceneDef.repeatWith). */
const malgrathDeathRepeat = cutscene('cs_boss_malgrath_death_wieder', 'Der Befehl gilt', [
  { t: 'letterbox', on: true },
  { t: 'shake', amount: 0.4, dur: 0.8 },
  { t: 'anim', tag: 'boss', anim: 'downed' },
  { t: 'camera', to: { tag: 'boss' }, zoom: 1.5, dur: 1.5, ease: 'out' },
  { t: 'sfx', id: 'sfx_al_pyre_settle' },
  { t: 'vfx', fx: 'fx_ember_rise', at: { tag: 'boss' }, scale: 1.2 },
  line('boss_malgrath', 'Rekruten. Euer Befehl steht auf der Liste. Er gilt noch.', 4.5),
  { t: 'letterbox', on: false },
], false);
malgrathDeath.repeatWith = malgrathDeathRepeat.id;

const exp3Outro = cutscene('cs_al_exp3_outro', 'Getragen', [
  { t: 'letterbox', on: true },
  { t: 'camera', to: { tag: 'seal' }, zoom: 1.2, dur: 3, ease: 'inout' },
  { t: 'sfx', id: 'sfx_seal_restore' },
  // Cyan light runs from both of them into the seal of the ember.
  { t: 'vfx', fx: 'fx_soul_absorb', at: { tag: 'p1' }, scale: 1 },
  { t: 'vfx', fx: 'fx_soul_absorb', at: { tag: 'p2' }, scale: 1 },
  { t: 'env', change: 'seal_restore' },
  { t: 'vfx', fx: 'fx_light_wave', at: { tag: 'seal' }, scale: 1.4 },
  { t: 'shake', amount: 0.25, dur: 2 },
  { t: 'anim', tag: 'p1', anim: 'downed' },
  { t: 'anim', tag: 'p2', anim: 'downed' },
  { t: 'camera', to: { tag: 'center' }, zoom: 1.6, dur: 2, ease: 'out' },
  // This time it does not feel like weight. It feels like fever.
  { t: 'vfx', fx: 'fx_blood_pulse', at: { tag: 'p1' }, scale: 0.5 },
  { t: 'vfx', fx: 'fx_blood_pulse', at: { tag: 'p2' }, scale: 0.5 },
  { t: 'wait', dur: 2 },
  line('p1', 'Heiß.', 1.5),
  line('p2', 'Von innen.', 2),
  { t: 'wait', dur: 1.5 },
  { t: 'anim', tag: 'p1', anim: 'revive' },
  { t: 'anim', tag: 'p2', anim: 'revive' },
  { t: 'fade', to: 'black', dur: 2 },
  line('npc_ilm', 'Zwei.', 2),
  line('npc_ilm', 'Noch fünf.', 2.5),
  line('npc_ilm', 'Ihr habt es getragen, meine Gebundenen. Kommt heim. Am Tor ist es kühl.', 5),
  { t: 'wait', dur: 1 },
  { t: 'letterbox', on: false },
]);

DB.cutscenes.addAll([
  exp1Intro,
  exp1Outro,
  schlackenbestieIntro,
  exp2Intro,
  aschepriesterIntro,
  exp2Outro,
  exp3Intro,
  malgrathIntro,
  malgrathDeath,
  malgrathDeathRepeat,
  exp3Outro,
]);
