/**
 * The finale around boss_nharos: boss intro, phase transition scenes, death scene with decision D12, and the four
 * arena-side ending scenes.
 *
 * Wiring notes (see the package report):
 *  - cs_boss_nharos_intro / _death: BossDef.introCutscene / deathCutscene (bible §16.3).
 *  - cs_boss_nharos_schwelle: phase V onEnter.cutscene (REGION_BRIEFS §7.5, "8 s: der Boden fällt"; the id is the
 *    one enemies/finsternis/boss_nharos.ts references).
 *    cs_boss_nharos_phase2..4 are optional onEnter.cutscene for phases II–IV (they do not repeat the
 *    onEnter.announce texts of the brief).
 *  - cs_boss_nharos_death plays dlg_sb_fi_6 (bible §17.3 fallback for the after-boss beat) and then
 *    dlg_dec_schwelle, whose choices chain into dlg_ending_<name>.
 *  - cs_fi_ende_<name>: the last image inside the Sonnenhof, meant to play between cs_fi_exp3_outro and the
 *    package-global cs_ending_<name>, selected by the ending_* flag (no contract field yet – bible §17.1).
 */
import { DB } from '../../../registry';
import { CHOR, LIORA, N, NHAROS, P1, P2, cutscene, say } from './helpers';

const bossIntro = cutscene('cs_boss_nharos_intro', 'Nharos, der Verschlinger', [
  { t: 'letterbox', on: true },
  { t: 'music', id: 'music_boss_nharos' },
  { t: 'camera', to: { tag: 'boss' }, zoom: 0.5, dur: 2.5, ease: 'inout' },
  { t: 'vfx', fx: 'fx_void_maw', at: { tag: 'boss' }, scale: 3 },
  { t: 'anim', tag: 'boss', anim: 'roar' },
  { t: 'sfx', id: 'sfx_nharos_roar' },
  { t: 'shake', amount: 0.6, dur: 1.5 },
  { t: 'title', text: 'Nharos', sub: 'der Verschlinger', dur: 3 },
  { t: 'dialog', id: 'dlg_boss_nharos_pre' },
  { t: 'anim', tag: 'boss', anim: 'roar' },
  { t: 'shake', amount: 0.4, dur: 0.8 },
  { t: 'camera', to: { tag: 'center' }, zoom: 1, dur: 1.5, ease: 'out' },
  { t: 'letterbox', on: false },
]);

// ── Phase transitions (short; not recorded in the library) ─────────────────────────────────────

/** II „Der Chor“ – the mask falls: a wall of faces and hands. */
const phase2 = cutscene('cs_boss_nharos_phase2', 'Der Chor', [
  { t: 'letterbox', on: true },
  { t: 'camera', to: { tag: 'boss' }, zoom: 0.8, dur: 1, ease: 'out' },
  { t: 'vfx', fx: 'fx_mask_shatter', at: { tag: 'boss' }, scale: 3 },
  { t: 'sfx', id: 'sfx_nharos_mask_fall' },
  { t: 'shake', amount: 0.5, dur: 1 },
  { t: 'anim', tag: 'boss', anim: 'special1' },
  { t: 'music', id: 'music_boss_nharos_p2' },
  say(NHAROS, 'Genug gebrüllt.'),
  say(NHAROS, 'Seht hin. Wir haben Gesichter. Einige davon kennt ihr.'),
  { t: 'letterbox', on: false },
], false);

/** III „Sieben Ketten“ – the chains tighten across the court; loosened anchors are visible. */
const phase3 = cutscene('cs_boss_nharos_phase3', 'Sieben Ketten', [
  { t: 'letterbox', on: true },
  { t: 'music', id: 'music_boss_nharos_p3' },
  { t: 'sfx', id: 'sfx_fi_chains_tighten' },
  { t: 'vfx', fx: 'fx_chain_span', at: { tag: 'seal' }, scale: 3 },
  { t: 'camera', to: { tag: 'seal' }, zoom: 0.7, dur: 1.5, ease: 'inout' },
  { t: 'shake', amount: 0.3, dur: 1 },
  say(NHAROS, 'Jede Kette hat einen Namen. Ihr kennt sie alle.'),
  say(LIORA, 'Wo ihr einen habt gehen lassen, hängt die Kette lose. Seht hin.'),
  { t: 'camera', to: { tag: 'center' }, zoom: 1, dur: 1, ease: 'out' },
  { t: 'letterbox', on: false },
], false);

/** IV „Das zerrissene Band“ – the soul band turns crimson. */
const phase4 = cutscene('cs_boss_nharos_phase4', 'Das zerrissene Band', [
  { t: 'letterbox', on: true },
  { t: 'music', id: 'music_boss_nharos_p4' },
  { t: 'vfx', fx: 'fx_soul_link_crimson', at: { tag: 'p1' } },
  { t: 'sfx', id: 'sfx_nharos_band_pull' },
  { t: 'camera', to: { tag: 'p1' }, zoom: 1.3, dur: 1, ease: 'inout' },
  say(NHAROS, 'Ein Band. Wir kennen Bänder. Wir hängen an sieben.'),
  { t: 'camera', to: { tag: 'p2' }, zoom: 1.3, dur: 1, ease: 'inout' },
  say(LIORA, 'Es ist rot. Lasst euch nicht ziehen. Haltet selbst.'),
  { t: 'letterbox', on: false },
], false);

/** IV → V, 8 s: the floor falls away; the fight continues on the corona ring. */
const phase5 = cutscene('cs_boss_nharos_schwelle', 'Die Schwelle', [
  { t: 'letterbox', on: true },
  { t: 'shake', amount: 0.8, dur: 1.5 },
  { t: 'sfx', id: 'sfx_fi_floor_collapse' },
  { t: 'vfx', fx: 'fx_floor_fall', at: { tag: 'center' }, scale: 4 },
  { t: 'env', change: 'corona_ring' },
  { t: 'camera', to: { tag: 'center' }, zoom: 0.5, dur: 1.5, ease: 'out' },
  { t: 'music', id: 'music_boss_nharos_p5' },
  { t: 'vfx', fx: 'fx_threshold_stone', at: { x: -9, y: 0 } },
  { t: 'vfx', fx: 'fx_threshold_stone', at: { x: 9, y: 0 } },
  say(NHAROS, 'Wir sind jetzt die Tür. Haltet sie. Einer allein schafft es nicht.'),
  { t: 'letterbox', on: false },
], false);

// ── Death: the breather (sb_fi_6) and the choice (D12) ───────────────────────────────────────────

const bossDeath = cutscene('cs_boss_nharos_death', 'Die Wahl', [
  { t: 'letterbox', on: true },
  { t: 'music', id: 'music_fi_geleitlied' },
  { t: 'shake', amount: 0.2, dur: 1 },
  { t: 'camera', to: { tag: 'boss' }, zoom: 0.8, dur: 3, ease: 'inout' },
  { t: 'vfx', fx: 'fx_door_still', at: { tag: 'boss' }, scale: 3 },
  { t: 'anim', tag: 'boss', anim: 'idle' },
  say(NHAROS, 'Ihr habt gehalten. Nicht uns. Einander.'),
  say(NHAROS, 'Wir drücken nicht mehr. Wir warten.'),
  { t: 'camera', to: { tag: 'seal' }, zoom: 1.1, dur: 2, ease: 'inout' },
  { t: 'dialog', id: 'dlg_sb_fi_6' },
  // Bundentscheidung: both step forward, one after the other.
  { t: 'camera', to: { tag: 'p1' }, zoom: 1.4, dur: 1.5, ease: 'inout' },
  { t: 'anim', tag: 'p1', anim: 'walk' },
  { t: 'camera', to: { tag: 'p2' }, zoom: 1.4, dur: 1.5, ease: 'inout' },
  { t: 'anim', tag: 'p2', anim: 'walk' },
  { t: 'vfx', fx: 'fx_soul_link', at: { tag: 'p1' }, scale: 1.5 },
  { t: 'camera', to: { tag: 'center' }, zoom: 1, dur: 1.5, ease: 'out' },
  { t: 'dialog', id: 'dlg_dec_schwelle' },
  { t: 'wait', dur: 1 },
  { t: 'fade', to: 'black', dur: 2 },
  { t: 'letterbox', on: false },
]);

// ── Arena-side ending images (one per ending_* flag) ─────────────────────────────────────────────

const endeSiegel = cutscene('cs_fi_ende_siegel', 'Das achte Siegel – im Sonnenhof', [
  { t: 'letterbox', on: true },
  { t: 'env', change: 'eclipse_on' },
  { t: 'camera', to: { tag: 'seal' }, zoom: 1.2, dur: 0.1 },
  { t: 'fade', to: 'clear', dur: 2 },
  { t: 'sfx', id: 'sfx_fi_chain_strain' },
  { t: 'vfx', fx: 'fx_lantern_glow', at: { tag: 'seal' } },
  { t: 'wait', dur: 1.5 },
  say(N, 'Am siebten Anker steht eine kleine Laterne. Niemand hält sie.'),
  { t: 'camera', to: { tag: 'boss' }, zoom: 0.7, dur: 3, ease: 'inout' },
  { t: 'vfx', fx: 'fx_sun_flicker', at: { tag: 'center' }, scale: 4 },
  { t: 'shake', amount: 0.1, dur: 0.6 },
  say(NHAROS, 'Eine ist durch. Eine.'),
  say(NHAROS, 'Wir zählen jetzt auch. Das haben wir von euch.'),
  { t: 'camera', to: { tag: 'center' }, zoom: 0.55, dur: 4, ease: 'out' },
  { t: 'anim', tag: 'p1', anim: 'idle' },
  { t: 'anim', tag: 'p2', anim: 'idle' },
  { t: 'wait', dur: 2 },
  { t: 'fade', to: 'black', dur: 2.5 },
  { t: 'letterbox', on: false },
]);

const endeMorgengrauen = cutscene('cs_fi_ende_morgengrauen', 'Morgengrauen – im Sonnenhof', [
  { t: 'letterbox', on: true },
  { t: 'camera', to: { tag: 'boss' }, zoom: 0.8, dur: 0.1 },
  { t: 'fade', to: 'clear', dur: 2 },
  { t: 'music', id: 'music_fi_geleitlied' },
  { t: 'vfx', fx: 'fx_procession_light', at: { tag: 'boss' }, scale: 3 },
  { t: 'sfx', id: 'sfx_fi_crowd_steps' },
  say(CHOR, 'Wir gehen. Einer nach dem anderen.'),
  { t: 'camera', to: { tag: 'p1' }, zoom: 1.2, dur: 2.5, ease: 'inout' },
  { t: 'camera', to: { tag: 'p2' }, zoom: 1.2, dur: 2.5, ease: 'inout' },
  say(CHOR, 'Danke. Für die Tür.'),
  { t: 'camera', to: { tag: 'center' }, zoom: 0.5, dur: 4, ease: 'inout' },
  { t: 'env', change: 'dawn' },
  { t: 'vfx', fx: 'fx_sun_slide', at: { tag: 'center' }, scale: 5 },
  { t: 'wait', dur: 2 },
  say(N, 'Über dem Sonnenhof gleitet die schwarze Scheibe zur Seite. Auf den Steinen wandern zwei Schatten.'),
  { t: 'wait', dur: 2 },
  { t: 'fade', to: 'white', dur: 3 },
  { t: 'letterbox', on: false },
]);

const endeDurchlass = cutscene('cs_fi_ende_durchlass', 'Der Preis – im Sonnenhof', [
  { t: 'letterbox', on: true },
  { t: 'camera', to: { tag: 'boss' }, zoom: 0.6, dur: 0.1 },
  { t: 'fade', to: 'clear', dur: 1 },
  { t: 'sfx', id: 'sfx_fi_threshold_tear' },
  { t: 'vfx', fx: 'fx_soul_flood', at: { tag: 'boss' }, scale: 5 },
  { t: 'shake', amount: 0.9, dur: 3 },
  say(CHOR, 'Es hört auf. Es hört endlich auf.'),
  { t: 'camera', to: { tag: 'p1' }, zoom: 1.5, dur: 1.5, ease: 'out' },
  { t: 'vfx', fx: 'fx_soul_link_strain', at: { tag: 'p1' }, scale: 1.5 },
  { t: 'anim', tag: 'p1', anim: 'downed' },
  { t: 'anim', tag: 'p2', anim: 'channel' },
  { t: 'wait', dur: 2 },
  say(P1, 'Nicht loslassen.'),
  say(P2, 'Niemals.'),
  { t: 'camera', to: { tag: 'center' }, zoom: 0.5, dur: 4, ease: 'inout' },
  { t: 'env', change: 'dawn_pale' },
  { t: 'wait', dur: 1.5 },
  say(N, 'Als es still wird, liegen im Sonnenhof Knochen, wo eben noch Menschen anstanden. Das Licht ist blass.'),
  { t: 'wait', dur: 2 },
  { t: 'fade', to: 'black', dur: 2.5 },
  { t: 'letterbox', on: false },
]);

const endeEins = cutscene('cs_fi_ende_eins', 'Ein einziger Atem – im Sonnenhof', [
  { t: 'letterbox', on: true },
  { t: 'camera', to: { tag: 'center' }, zoom: 1.4, dur: 0.1 },
  { t: 'fade', to: 'clear', dur: 2 },
  { t: 'sfx', id: 'sfx_fi_chor_breath' },
  { t: 'vfx', fx: 'fx_chorus_embrace', at: { tag: 'center' }, scale: 3 },
  say(CHOR, 'Atmet ein.'),
  { t: 'wait', dur: 1.5 },
  say(CHOR, 'Atmet aus.'),
  { t: 'camera', to: { tag: 'center' }, zoom: 0.35, dur: 6, ease: 'inout' },
  { t: 'env', change: 'eclipse_total' },
  { t: 'vfx', fx: 'fx_eclipse_spread', at: { tag: 'center' }, scale: 6 },
  say(N, 'Die Finsternis legt sich über den Hof wie eine Decke über Schlafende. Niemand wehrt sich. Es gibt niemanden mehr, der sich wehren müsste.'),
  { t: 'wait', dur: 2 },
  say(CHOR, 'Wir.'),
  { t: 'wait', dur: 2 },
  { t: 'fade', to: 'black', dur: 3 },
  { t: 'letterbox', on: false },
]);

DB.cutscenes.addAll([bossIntro, phase2, phase3, phase4, phase5, bossDeath, endeSiegel, endeMorgengrauen, endeDurchlass, endeEins]);
