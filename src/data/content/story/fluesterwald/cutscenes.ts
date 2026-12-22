/**
 * Flüsterwald cutscenes: intro/outro of fw_exp1..3, boss intro/death of boss_waldhueter and the short intro
 * scenes of both seal wardens (STORY_BIBLE §5, Kapitel I).
 *
 * Staging conventions used here (renderer / engine side, see the package report):
 *  - camera tags: 'center', 'boss', 'seal', 'p1', 'p2', 'npc' (the Laternenkind), 'exit'; raw coordinates for
 *    one-off spots (the deer in Lindholm, Maren's silhouette at the frame edge).
 *  - env changes: 'eclipse_on', 'seal_break', 'seal_restore' (STORY_BIBLE §17.7).
 *  - durations: intro/outro ≤ 45 s, boss intro ≤ 25 s without its dialog step (STORY_BIBLE §14.1).
 */
import { DB } from '../../../registry';
import { CHOR, ILM, LK, NARRATOR, P1, P2, cutscene, say } from './helpers';

// ── fw_exp1 ──────────────────────────────────────────────────────────────────

const exp1Intro = cutscene('cs_fw_exp1_intro', 'Der Saum des Waldes', [
  { t: 'letterbox', on: true },
  { t: 'fade', to: 'black', dur: 0 },
  { t: 'env', change: 'eclipse_on' },
  { t: 'music', id: 'music_fw_explore' },
  { t: 'camera', to: { tag: 'center' }, zoom: 0.55, dur: 0 },
  { t: 'fade', to: 'clear', dur: 2.5 },
  { t: 'sfx', id: 'sfx_gate_release' },
  { t: 'vfx', fx: 'fx_gate_arrival', at: { tag: 'p1' } },
  { t: 'vfx', fx: 'fx_gate_arrival', at: { tag: 'p2' } },
  // The gate lets them out into a twilight of trunks under the black sun.
  { t: 'camera', to: { tag: 'p1' }, zoom: 0.8, dur: 4, ease: 'inout' },
  { t: 'title', text: 'Kapitel I – Der Flüsterwald', sub: 'Was die Blätter sagen', dur: 4.5 },
  // The whispering sets in, still without words.
  { t: 'sfx', id: 'sfx_fw_whisper_swell' },
  { t: 'wait', dur: 1.5 },
  say(P1, 'Hörst du das?', 2.5),
  say(P2, 'Blätter. Nur Blätter.', 2.5),
  // Far ahead, a small light that waits.
  { t: 'camera', to: { tag: 'npc' }, zoom: 1.3, dur: 5, ease: 'inout' },
  { t: 'vfx', fx: 'fx_lantern_glow', at: { tag: 'npc' } },
  { t: 'wait', dur: 2.5 },
  { t: 'camera', to: { tag: 'p1' }, zoom: 1, dur: 3, ease: 'out' },
  { t: 'letterbox', on: false },
]);

const exp1Outro = cutscene('cs_fw_exp1_outro', 'Die Dornen öffnen sich', [
  { t: 'letterbox', on: true },
  // The Thorn Queen does not wither: she turns green and still.
  { t: 'camera', to: { tag: 'boss' }, zoom: 1.4, dur: 2.5, ease: 'inout' },
  { t: 'vfx', fx: 'fx_thorn_bloom', at: { tag: 'boss' }, scale: 1.4 },
  { t: 'wait', dur: 2 },
  { t: 'sfx', id: 'sfx_fw_thorns_creak' },
  { t: 'camera', to: { tag: 'exit' }, zoom: 1.1, dur: 3, ease: 'inout' },
  { t: 'shake', amount: 0.25, dur: 1.5 },
  { t: 'vfx', fx: 'fx_fw_thornwall_open', at: { tag: 'exit' }, scale: 1.6 },
  { t: 'wait', dur: 1.5 },
  // First intelligible word in the whispering.
  { t: 'sfx', id: 'sfx_fw_whisper_swell' },
  say(CHOR, '… auf …', 3),
  { t: 'wait', dur: 1.5 },
  say(P2, 'Es hat ein Wort gesagt.', 2.5),
  { t: 'camera', to: { tag: 'exit' }, zoom: 0.8, dur: 3, ease: 'out' },
  { t: 'vfx', fx: 'fx_lantern_glow', at: { tag: 'exit' } },
  { t: 'wait', dur: 2 },
  { t: 'fade', to: 'black', dur: 1.5 },
  { t: 'letterbox', on: false },
]);

// ── fw_exp2 ──────────────────────────────────────────────────────────────────

const exp2Intro = cutscene('cs_fw_exp2_intro', 'Lindholm', [
  { t: 'letterbox', on: true },
  { t: 'fade', to: 'black', dur: 0 },
  { t: 'music', id: 'music_fw_explore' },
  { t: 'camera', to: { x: -18, y: -12 }, zoom: 0.6, dur: 0 },
  { t: 'fade', to: 'clear', dur: 2 },
  // Slow flight over the roofless halls of the hunting lodge.
  { t: 'camera', to: { x: 6, y: -8 }, zoom: 0.7, dur: 6, ease: 'linear' },
  { t: 'sfx', id: 'sfx_fw_bowstrings_creak' },
  // The hollow hunting party, frozen mid-draw.
  { t: 'camera', to: { tag: 'center' }, zoom: 1.2, dur: 4, ease: 'inout' },
  say(LK, 'Sie warten, dass der Hirsch fällt.', 3),
  // The stag stands unhurt between them.
  { t: 'camera', to: { x: 8, y: 4 }, zoom: 1.5, dur: 3, ease: 'inout' },
  { t: 'vfx', fx: 'fx_fw_breath_mist', at: { x: 8, y: 4 } },
  { t: 'wait', dur: 2 },
  say(LK, 'Er fällt nicht. Hier fällt nichts.', 3),
  say(P1, 'Und die Jäger?', 2),
  say(LK, 'Die auch nicht. Kommt. Leise an ihnen vorbei.', 3.5),
  { t: 'camera', to: { tag: 'p1' }, zoom: 1, dur: 2.5, ease: 'out' },
  { t: 'letterbox', on: false },
]);

const exp2Outro = cutscene('cs_fw_exp2_outro', 'Nur Laub', [
  { t: 'letterbox', on: true },
  { t: 'camera', to: { tag: 'boss' }, zoom: 1.5, dur: 2, ease: 'inout' },
  { t: 'sfx', id: 'sfx_armor_collapse' },
  { t: 'shake', amount: 0.2, dur: 0.6 },
  { t: 'vfx', fx: 'fx_fw_leaf_burst', at: { tag: 'boss' } },
  { t: 'wait', dur: 1.5 },
  // The helmet rolls; inside there is nothing but leaves.
  { t: 'sfx', id: 'sfx_helm_roll' },
  { t: 'camera', to: { tag: 'center' }, zoom: 1.8, dur: 2.5, ease: 'out' },
  { t: 'wait', dur: 1.5 },
  say(P2, 'Nur Laub.', 2),
  say(LK, 'Er hat nur gewartet, dass ihn jemand ablöst.', 4),
  { t: 'wait', dur: 1.5 },
  // At the edge of the frame, in the dark: a hooded figure (Maren) turns away. No text.
  { t: 'camera', to: { x: -20, y: 12 }, zoom: 1.1, dur: 3, ease: 'out' },
  { t: 'vfx', fx: 'fx_silhouette_hooded', at: { x: -20, y: 12 } },
  { t: 'wait', dur: 2.5 },
  { t: 'fade', to: 'black', dur: 2 },
  { t: 'letterbox', on: false },
]);

// ── fw_exp3 ──────────────────────────────────────────────────────────────────

const exp3Intro = cutscene('cs_fw_exp3_intro', 'Der Herzbaum', [
  { t: 'letterbox', on: true },
  { t: 'fade', to: 'black', dur: 0 },
  { t: 'music', id: 'music_fw_explore' },
  { t: 'camera', to: { tag: 'center' }, zoom: 0.5, dur: 0 },
  { t: 'fade', to: 'clear', dur: 2.5 },
  // A trunk like a castle; roots reaching down into a cleft that leaks corona light.
  { t: 'camera', to: { tag: 'seal' }, zoom: 0.45, dur: 6, ease: 'inout' },
  { t: 'vfx', fx: 'fx_corona_leak', at: { tag: 'seal' } },
  { t: 'sfx', id: 'sfx_fw_roots_strain' },
  { t: 'shake', amount: 0.15, dur: 2 },
  say(ILM, 'Ein Siegel bricht nicht von selbst.', 3),
  say(ILM, 'Etwas rüttelt daran.', 2.5),
  { t: 'camera', to: { tag: 'seal' }, zoom: 1.2, dur: 4, ease: 'inout' },
  say(ILM, 'Findet es.', 2),
  { t: 'wait', dur: 1.5 },
  { t: 'camera', to: { tag: 'p1' }, zoom: 1, dur: 2.5, ease: 'out' },
  { t: 'letterbox', on: false },
]);

const exp3Outro = cutscene('cs_fw_exp3_outro', 'Eins', [
  { t: 'letterbox', on: true },
  { t: 'camera', to: { tag: 'seal' }, zoom: 1.1, dur: 2.5, ease: 'inout' },
  // Cyan light flows from both players into the root cleft; it closes.
  { t: 'anim', tag: 'p1', anim: 'channel' },
  { t: 'anim', tag: 'p2', anim: 'channel' },
  { t: 'vfx', fx: 'fx_soul_link', at: { tag: 'p1' } },
  { t: 'vfx', fx: 'fx_soul_link', at: { tag: 'p2' } },
  { t: 'sfx', id: 'sfx_seal_restore' },
  { t: 'vfx', fx: 'fx_seal_restore', at: { tag: 'seal' }, scale: 1.4 },
  { t: 'env', change: 'seal_restore' },
  { t: 'shake', amount: 0.2, dur: 2 },
  { t: 'wait', dur: 2.5 },
  // Both go down on one knee, briefly.
  { t: 'anim', tag: 'p1', anim: 'downed' },
  { t: 'anim', tag: 'p2', anim: 'downed' },
  { t: 'camera', to: { tag: 'center' }, zoom: 1.4, dur: 2, ease: 'inout' },
  say(ILM, 'Eins. Noch sechs.', 3),
  { t: 'wait', dur: 1 },
  say(ILM, 'Das Gewicht? Erschöpfung. Das vergeht.', 3.5),
  { t: 'anim', tag: 'p1', anim: 'idle' },
  { t: 'anim', tag: 'p2', anim: 'idle' },
  { t: 'wait', dur: 2 },
  say(NARRATOR, 'Es vergeht nicht.', 3),
  { t: 'fade', to: 'black', dur: 2.5 },
  { t: 'letterbox', on: false },
]);

// ── Boss: Urdan ──────────────────────────────────────────────────────────────

const bossIntro = cutscene('cs_boss_waldhueter_intro', 'Der uralte Waldhüter', [
  { t: 'letterbox', on: true },
  { t: 'music', id: 'music_boss_waldhueter' },
  { t: 'camera', to: { tag: 'boss' }, zoom: 0.6, dur: 3, ease: 'inout' },
  { t: 'sfx', id: 'sfx_fw_wood_groan' },
  { t: 'shake', amount: 0.3, dur: 2.5 },
  { t: 'anim', tag: 'boss', anim: 'spawn' },
  { t: 'vfx', fx: 'fx_fw_leaf_storm', at: { tag: 'boss' }, scale: 2 },
  { t: 'wait', dur: 2 },
  { t: 'camera', to: { tag: 'boss' }, zoom: 1.3, dur: 2.5, ease: 'inout' },
  { t: 'title', text: 'Urdan', sub: 'Der uralte Waldhüter', dur: 3.5 },
  { t: 'dialog', id: 'dlg_boss_waldhueter_pre' },
  { t: 'camera', to: { tag: 'p1' }, zoom: 1, dur: 1.5, ease: 'out' },
  { t: 'letterbox', on: false },
]);

const bossDeath = cutscene('cs_boss_waldhueter_death', 'Lasst den Wald welken', [
  { t: 'letterbox', on: true },
  { t: 'camera', to: { tag: 'boss' }, zoom: 1.2, dur: 2, ease: 'inout' },
  { t: 'anim', tag: 'boss', anim: 'downed' },
  // He lets go of the roots that hold the cleft shut: exhaustion, not an attack.
  { t: 'sfx', id: 'sfx_fw_roots_release' },
  { t: 'env', change: 'seal_break' },
  { t: 'shake', amount: 0.4, dur: 2 },
  { t: 'vfx', fx: 'fx_corona_leak', at: { tag: 'seal' }, scale: 1.5 },
  { t: 'wait', dur: 1.5 },
  { t: 'camera', to: { tag: 'boss' }, zoom: 1.6, dur: 2, ease: 'inout' },
  { t: 'dialog', id: 'dlg_dec_wald' },
  { t: 'vfx', fx: 'fx_fw_leaf_fall', at: { tag: 'boss' }, scale: 2 },
  // sb_fw_6 "Was übrig bleibt": the after-scene in the seal chamber (beats cannot follow the boss).
  { t: 'camera', to: { tag: 'npc' }, zoom: 1.3, dur: 2, ease: 'inout' },
  { t: 'dialog', id: 'dlg_sb_fw_6' },
  { t: 'camera', to: { tag: 'seal' }, zoom: 0.9, dur: 3, ease: 'out' },
  { t: 'wait', dur: 2 },
  { t: 'fade', to: 'black', dur: 1.5 },
  { t: 'letterbox', on: false },
]);

/** Every later victory: his question is answered, the short scene says so (CutsceneDef.repeatWith). */
const bossDeathRepeat = cutscene('cs_boss_waldhueter_death_wieder', 'Der Wald weiß es noch', [
  { t: 'letterbox', on: true },
  { t: 'camera', to: { tag: 'boss' }, zoom: 1.3, dur: 1.5, ease: 'inout' },
  { t: 'anim', tag: 'boss', anim: 'downed' },
  { t: 'sfx', id: 'sfx_fw_roots_release' },
  { t: 'vfx', fx: 'fx_fw_leaf_fall', at: { tag: 'boss' }, scale: 2 },
  say('boss_waldhueter', 'Zweiherz. Ihr habt schon geantwortet. Der Wald hat es nicht vergessen.', 5),
  { t: 'letterbox', on: false },
]);
bossDeathRepeat.codex = false;
bossDeath.repeatWith = bossDeathRepeat.id;

// ── Seal wardens ─────────────────────────────────────────────────────────────

const dornenIntro = cutscene('cs_fw_mb_dornenkoenigin_intro', 'Die Tochter des Hüters', [
  { t: 'letterbox', on: true },
  { t: 'camera', to: { tag: 'boss' }, zoom: 0.8, dur: 2.5, ease: 'inout' },
  { t: 'sfx', id: 'sfx_fw_thorns_creak' },
  { t: 'vfx', fx: 'fx_thorn_bloom', at: { tag: 'boss' }, scale: 1.6 },
  { t: 'anim', tag: 'boss', anim: 'spawn' },
  { t: 'shake', amount: 0.2, dur: 1.2 },
  { t: 'wait', dur: 1.5 },
  { t: 'camera', to: { tag: 'boss' }, zoom: 1.4, dur: 2, ease: 'inout' },
  { t: 'title', text: 'Die Dornenkönigin', sub: 'Tochter des Hüters', dur: 3 },
  { t: 'dialog', id: 'dlg_mb_dornenkoenigin' },
  { t: 'camera', to: { tag: 'p1' }, zoom: 1, dur: 1.5, ease: 'out' },
  { t: 'letterbox', on: false },
]);

const ritterIntro = cutscene('cs_fw_mb_hohler_ritter_intro', 'Bis zur Ablösung', [
  { t: 'letterbox', on: true },
  { t: 'camera', to: { tag: 'boss' }, zoom: 1, dur: 2.5, ease: 'inout' },
  { t: 'sfx', id: 'sfx_armor_creak' },
  { t: 'vfx', fx: 'fx_fw_leaf_fall', at: { tag: 'boss' } },
  { t: 'wait', dur: 1.5 },
  { t: 'title', text: 'Der Hohle Ritter', sub: 'Aldwin, Kronwache', dur: 3 },
  { t: 'dialog', id: 'dlg_mb_hohler_ritter' },
  // He salutes before he attacks (REGION_BRIEFS §1); 'special1' is the salute clip of his rig.
  { t: 'anim', tag: 'boss', anim: 'special1' },
  { t: 'wait', dur: 1.2 },
  { t: 'sfx', id: 'sfx_sword_draw' },
  { t: 'camera', to: { tag: 'p1' }, zoom: 1, dur: 1.5, ease: 'out' },
  { t: 'letterbox', on: false },
]);

DB.cutscenes.addAll([exp1Intro, exp1Outro, exp2Intro, exp2Outro, exp3Intro, exp3Outro, bossIntro, bossDeath, bossDeathRepeat, dornenIntro, ritterIntro]);
