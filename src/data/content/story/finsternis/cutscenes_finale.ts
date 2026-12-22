/**
 * The finale around boss_nharos: boss intro, phase transition scenes, death scene with decision D12.
 *
 * Wiring notes (see the package report):
 *  - cs_boss_nharos_intro / _death: BossDef.introCutscene / deathCutscene (bible §16.3).
 *  - cs_boss_nharos_schwelle: phase V onEnter.cutscene (REGION_BRIEFS §7.5, "8 s: der Boden fällt"; the id is the
 *    one enemies/finsternis/boss_nharos.ts references).
 *    cs_boss_nharos_phase2..4 are optional onEnter.cutscene for phases II–IV (they do not repeat the
 *    onEnter.announce texts of the brief).
 *  - cs_boss_nharos_death plays dlg_sb_fi_6 (bible §17.3 fallback for the after-boss beat) and then
 *    dlg_dec_schwelle, whose choices chain into dlg_ending_<name>.
 *  - cs_boss_nharos_death_wieder replaces it on repeats (CutsceneDef.repeatWith) and asks D12 again.
 *  - The ending itself: dlg_ending_<name> (in the arena, the act) → cs_fi_exp3_outro → package-global
 *    cs_ending_<name> via fi_exp3.outroVariants (the consequences in the world) → cs_epilog. The former arena
 *    images cs_fi_ende_* were removed by the story edit: they repeated both (docs/STORY_INDEX.md).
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

/** Every later victory: no breather any more, but the threshold asks again — each ending can be reached. */
const bossDeathRepeat = cutscene('cs_boss_nharos_death_wieder', 'Die Wahl, noch einmal', [
  { t: 'letterbox', on: true },
  { t: 'music', id: 'music_fi_geleitlied' },
  { t: 'camera', to: { tag: 'boss' }, zoom: 0.8, dur: 2, ease: 'inout' },
  { t: 'vfx', fx: 'fx_door_still', at: { tag: 'boss' }, scale: 3 },
  { t: 'anim', tag: 'boss', anim: 'idle' },
  say(NHAROS, 'Ihr steht wieder hier. Die Frage ist dieselbe. Ihr dürft anders antworten.', 5),
  { t: 'camera', to: { tag: 'center' }, zoom: 1, dur: 1.5, ease: 'out' },
  { t: 'dialog', id: 'dlg_dec_schwelle' },
  { t: 'letterbox', on: false },
], false);
bossDeath.repeatWith = bossDeathRepeat.id;

DB.cutscenes.addAll([bossIntro, phase2, phase3, phase4, phase5, bossDeath, bossDeathRepeat]);
