/**
 * Chapter VI – Der Abgrund: expedition intros/outros, seal warden intros, boss intro and death.
 * Spec: docs/STORY_BIBLE.md §5 (Kapitel VI), §3.6 (Sereth), §14.1 rule 10 (lengths, title cards).
 *
 * Env changes used here: 'eclipse_on', 'seal_break', 'seal_restore' (contract examples) plus 'gravity_flip' and
 * 'stillness' (new, region-specific; listed as open points in the package report).
 */
import { DB } from '../../../registry';
import type { CutsceneDef } from '../../../types';
import { cam, cs, say } from './helpers';

const LIORA = 'npc_liora';
const CHOR = 'npc_chor';
const SERETH = 'boss_stimme_der_leere';

/** Far below the playable floor: where the chains vanish and the threshold light comes up. */
const DEPTH = { x: 0, y: 30 };
/** The hanging pulpit as seen from the mirror hall. */
const PULPIT_FAR = { x: 0, y: -26 };

const list: CutsceneDef[] = [
  // ── ab_exp1 – Der Rand ────────────────────────────────────────────────────
  cs('cs_ab_exp1_intro', 'Der Rand', [
    { t: 'fade', to: 'black', dur: 0 },
    { t: 'letterbox', on: true },
    { t: 'music', id: 'ambient_ab' },
    { t: 'camera', to: { x: 0, y: -10 }, zoom: 0.55, dur: 0 },
    { t: 'fade', to: 'clear', dur: 2.5 },
    { t: 'sfx', id: 'sfx_ab_held_note' },
    // The ground simply stops. Slow push out over the edge.
    { t: 'camera', to: { x: 0, y: 10 }, zoom: 0.45, dur: 6, ease: 'inout' },
    { t: 'vfx', fx: 'fx_eclipse', at: DEPTH, scale: 3 },
    { t: 'wait', dur: 1.5 },
    { t: 'title', text: 'Kapitel VI – Der Abgrund', sub: 'Was die Stimme weiß', dur: 4.5 },
    { t: 'camera', to: { x: -6, y: 22 }, zoom: 0.4, dur: 4, ease: 'linear' },
    { t: 'sfx', id: 'sfx_ab_chain_strain' },
    { t: 'wait', dur: 1 },
    cam('p1', 3, 1.1),
    say(LIORA, 'Hier hört der Boden auf.', 3),
    say(LIORA, 'Die Ketten nicht. Sechs gehen nach unten, straff wie Saiten.', 4),
    say('p1', 'Wer singt da?', 2),
    say(LIORA, 'Hört zu. Ganz. Dafür seid ihr hier.', 3.5),
    say(LIORA, 'Du und du – bleibt nah beieinander. Hier unten wird geantwortet.', 4),
    { t: 'music', id: 'music_ab_explore' },
    { t: 'letterbox', on: false },
  ]),

  cs('cs_ab_mb_risswandler_intro', 'Der Risswandler', [
    { t: 'letterbox', on: true },
    cam('boss', 2, 1.2),
    { t: 'anim', tag: 'boss', anim: 'spawn' },
    { t: 'sfx', id: 'sfx_ab_rift_open' },
    { t: 'vfx', fx: 'fx_shadow_burst', at: { tag: 'boss' }, scale: 1.4 },
    { t: 'shake', amount: 0.3, dur: 0.6 },
    { t: 'dialog', id: 'dlg_mb_risswandler' },
    { t: 'anim', tag: 'boss', anim: 'roar' },
    { t: 'letterbox', on: false },
  ]),

  cs('cs_ab_exp1_outro', 'Zwei Ringe', [
    { t: 'letterbox', on: true },
    { t: 'music', id: 'ambient_ab' },
    cam('boss', 2.5, 1.7),
    { t: 'wait', dur: 1 },
    { t: 'vfx', fx: 'fx_soul_absorb', at: { tag: 'boss' }, scale: 0.4 },
    { t: 'sfx', id: 'sfx_ab_ring_cool' },
    { t: 'wait', dur: 1.5 },
    say(LIORA, 'Zwei Ringe. Ineinandergeflossen, als wären sie nie zwei gewesen.', 4),
    say(LIORA, 'Niemand hat sie gelöst. Dann löst es sich so.', 4),
    say('p2', 'Wer waren sie?', 2),
    say(LIORA, 'Die Ersten. Wirklich die Ersten.', 3),
    // Pull back: the rings in a palm-sized glow, the six chains behind.
    { t: 'camera', to: { x: 0, y: 12 }, zoom: 0.6, dur: 4, ease: 'inout' },
    say(CHOR, 'Sie haben uns gehört. Am Ende nur noch uns.', 4),
    { t: 'fade', to: 'black', dur: 2 },
    { t: 'letterbox', on: false },
  ]),

  // ── ab_exp2 – Die Kettengrube ─────────────────────────────────────────────
  cs('cs_ab_exp2_intro', 'Die Kettengrube', [
    { t: 'fade', to: 'black', dur: 0 },
    { t: 'letterbox', on: true },
    { t: 'music', id: 'ambient_ab' },
    { t: 'camera', to: { x: 4, y: -18 }, zoom: 0.8, dur: 0 },
    { t: 'fade', to: 'clear', dur: 2 },
    { t: 'sfx', id: 'sfx_ab_chain_strain' },
    // Follow one chain link by link into the depth.
    { t: 'camera', to: { x: 4, y: 2 }, zoom: 0.7, dur: 6, ease: 'linear' },
    { t: 'env', change: 'gravity_flip' },
    { t: 'shake', amount: 0.25, dur: 1.2 },
    { t: 'sfx', id: 'sfx_ab_gravity_turn' },
    { t: 'camera', to: { x: 4, y: 16 }, zoom: 0.6, dur: 5, ease: 'inout' },
    { t: 'vfx', fx: 'fx_eclipse', at: DEPTH, scale: 2 },
    cam('p1', 2.5, 1.1),
    say('p1', 'Oben ist unten.', 2),
    say(LIORA, 'Nur kurz. Haltet euch an der Kette, nicht an dem, was ihr seht.', 4),
    say(CHOR, '… tiefer … wir sind tiefer …', 3),
    { t: 'env', change: 'gravity_flip' },
    { t: 'music', id: 'music_ab_explore' },
    { t: 'letterbox', on: false },
  ]),

  cs('cs_ab_mb_spiegelzwilling_intro', 'Der Spiegelzwilling', [
    { t: 'letterbox', on: true },
    cam('p1', 1.5, 1.3),
    { t: 'wait', dur: 0.6 },
    cam('p2', 1.5, 1.3),
    { t: 'wait', dur: 0.6 },
    { t: 'sfx', id: 'sfx_ab_mirror_ring' },
    cam('boss', 2, 1),
    { t: 'anim', tag: 'boss', anim: 'spawn' },
    { t: 'vfx', fx: 'fx_slash_echo', at: { tag: 'boss' }, scale: 1.2 },
    { t: 'dialog', id: 'dlg_mb_spiegelzwilling' },
    { t: 'anim', tag: 'boss', anim: 'special1' },
    { t: 'letterbox', on: false },
  ]),

  cs('cs_ab_exp2_outro', 'Die Kanzel', [
    { t: 'letterbox', on: true },
    cam('boss', 1.5, 1.2),
    { t: 'sfx', id: 'sfx_ab_mirror_break' },
    { t: 'vfx', fx: 'fx_shadow_burst', at: { tag: 'boss' }, scale: 2.2 },
    { t: 'shake', amount: 0.5, dur: 0.8 },
    { t: 'wait', dur: 1 },
    // Behind the broken mirror: the pulpit, hanging on six chains, far away.
    { t: 'camera', to: PULPIT_FAR, zoom: 0.5, dur: 6, ease: 'inout' },
    { t: 'sfx', id: 'sfx_ab_held_note' },
    say(SERETH, 'Halte, Wurzel. Halte, Glut. Halte, Krone …', 5),
    say(LIORA, 'Sie singt seit jenem Tag. Sie hat nicht einmal Atem geholt.', 4),
    say('p2', 'Hört sie uns?', 2),
    say(LIORA, 'Sie hört alle. Das ist ihre Last.', 3.5),
    { t: 'fade', to: 'black', dur: 2.5 },
    { t: 'letterbox', on: false },
  ]),

  // ── ab_exp3 – Das Siegel des Wortes ───────────────────────────────────────
  cs('cs_ab_exp3_intro', 'Aufstieg zur Kanzel', [
    { t: 'fade', to: 'black', dur: 0 },
    { t: 'letterbox', on: true },
    { t: 'camera', to: { x: 0, y: 14 }, zoom: 0.6, dur: 0 },
    { t: 'fade', to: 'clear', dur: 2 },
    { t: 'sfx', id: 'sfx_ab_held_note' },
    // The ascent: the song gets closer and turns into words.
    { t: 'camera', to: { x: 0, y: -4 }, zoom: 0.7, dur: 7, ease: 'linear' },
    say(SERETH, 'Sieben Hände, sieben Ketten, eine Krone über dem Grund.', 5),
    { t: 'camera', to: { x: 0, y: -14 }, zoom: 0.8, dur: 5, ease: 'inout' },
    say(SERETH, 'Was gehen will, das bleibe. Was bleibt, das gehorche.', 5),
    { t: 'vfx', fx: 'fx_eclipse', at: { tag: 'seal' }, scale: 1.5 },
    cam('npc', 2, 1.2),
    say(LIORA, 'Gleich hört ihr, was sie weiß. Ich bleibe neben euch. Diesmal höre ich mit.', 5),
    { t: 'letterbox', on: false },
  ]),

  cs('cs_boss_stimme_der_leere_intro', 'Die Stimme der Leere', [
    { t: 'letterbox', on: true },
    { t: 'camera', to: { tag: 'center' }, zoom: 0.55, dur: 0 },
    { t: 'sfx', id: 'sfx_ab_pipes_breathe' },
    cam('boss', 3, 0.85),
    { t: 'anim', tag: 'boss', anim: 'spawn' },
    { t: 'vfx', fx: 'fx_eclipse', at: { tag: 'boss' }, scale: 2.5 },
    { t: 'music', id: 'music_boss_stimme_der_leere' },
    { t: 'title', text: 'Sereth', sub: 'Die Stimme der Leere', dur: 3.5 },
    { t: 'dialog', id: 'dlg_boss_stimme_der_leere_pre' },
    { t: 'anim', tag: 'boss', anim: 'cast1' },
    { t: 'shake', amount: 0.35, dur: 0.8 },
    { t: 'letterbox', on: false },
  ]),

  cs('cs_boss_stimme_der_leere_death', 'Die letzte Zeile', [
    { t: 'letterbox', on: true },
    { t: 'sfx', id: 'sfx_ab_chain_snap' },
    { t: 'shake', amount: 0.7, dur: 1.2 },
    cam('boss', 2, 1.1),
    { t: 'anim', tag: 'boss', anim: 'death' },
    { t: 'vfx', fx: 'fx_soul_explosion', at: { tag: 'boss' }, scale: 1.6 },
    { t: 'music', id: 'ambient_ab' },
    { t: 'wait', dur: 1.5 },
    // The pipes fall silent one by one; one thread of light stays and reaches toward the pair.
    { t: 'sfx', id: 'sfx_ab_pipes_fade' },
    { t: 'vfx', fx: 'fx_soul_absorb', at: { tag: 'boss' }, scale: 0.6 },
    cam('center', 2.5, 1.3),
    { t: 'dialog', id: 'dlg_dec_lied' },
    // sb_ab_6 "Ihr eigener Satz" (beats cannot follow the boss).
    cam('boss', 2, 1.4),
    { t: 'dialog', id: 'dlg_sb_ab_6' },
    { t: 'letterbox', on: false },
  ]),

  cs('cs_ab_exp3_outro', 'Stille', [
    { t: 'letterbox', on: true },
    { t: 'music', id: 'ambient_ab_stille' },
    cam('seal', 2.5, 1),
    { t: 'env', change: 'stillness' },
    { t: 'wait', dur: 2.5 },
    { t: 'vfx', fx: 'fx_soul_absorb', at: { tag: 'p1' }, scale: 1 },
    { t: 'vfx', fx: 'fx_soul_absorb', at: { tag: 'p2' }, scale: 1 },
    { t: 'env', change: 'seal_restore' },
    { t: 'shake', amount: 0.4, dur: 1.5 },
    { t: 'anim', tag: 'p1', anim: 'hit' },
    { t: 'anim', tag: 'p2', anim: 'hit' },
    { t: 'wait', dur: 2 },
    cam('p1', 2, 1.3),
    say('p1', 'Sechs.', 2),
    say('p2', 'Noch eins.', 2.5),
    { t: 'fade', to: 'black', dur: 2 },
    // The gate of the refuge: he is there and does not count.
    { t: 'camera', to: { tag: 'exit' }, zoom: 1.2, dur: 0 },
    { t: 'fade', to: 'clear', dur: 2 },
    cam('npc', 4, 1.4, 'linear'),
    { t: 'wait', dur: 3 },
    { t: 'fade', to: 'black', dur: 2 },
    { t: 'letterbox', on: false },
  ]),
];

/** Every later victory: the question is answered, the short scene says so (CutsceneDef.repeatWith). */
const deathRepeat = cs('cs_boss_stimme_der_leere_death_wieder', 'Der letzte Vers', [
  { t: 'letterbox', on: true },
  { t: 'sfx', id: 'sfx_ab_chain_snap' },
  { t: 'shake', amount: 0.5, dur: 0.8 },
  { t: 'anim', tag: 'boss', anim: 'death' },
  cam('boss', 1.5, 1.2),
  { t: 'sfx', id: 'sfx_ab_pipes_fade' },
  { t: 'vfx', fx: 'fx_soul_absorb', at: { tag: 'boss' }, scale: 0.6 },
  say('boss_stimme_der_leere', 'Den letzten Vers habt ihr schon entschieden. Hört ihr ihn?', 5),
  { t: 'letterbox', on: false },
], false);
for (const c of list) if (c.id === 'cs_boss_stimme_der_leere_death') c.repeatWith = deathRepeat.id;
list.push(deathRepeat);

DB.cutscenes.addAll(list);
