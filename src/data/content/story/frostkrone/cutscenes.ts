/**
 * Chapter IV – Frostkrone: expedition intros/outros, seal warden intros, boss intro/death and beat stagings.
 *
 * Env changes used here (renderer must map them, see report): 'snow_still', 'blizzard', 'clear_cold',
 * 'diamond_dust' (region weather ids), 'memory_echo' / 'memory_end' (memory tint on/off), 'seal_break',
 * 'seal_restore', 'thaw', 'frost_spread'.
 * Timing budget (STORY_BIBLE §14.1/10): intro/outro ≤ 45 s, boss intro ≤ 25 s (without player-paced dialogs).
 */
import { DB } from '../../../registry';
import type { CutsceneDef } from '../../../types';
import { S, cutscene, say } from './helpers';

const defs: CutsceneDef[] = [];

// ─────────────────────────────────────────────────────────────────────────────
// fk_exp1 – Der Nordpass
// ─────────────────────────────────────────────────────────────────────────────

defs.push(
  cutscene('cs_fk_exp1_intro', 'Kapitel IV – Die Frostkrone', [
    { t: 'fade', to: 'black', dur: 0 },
    { t: 'letterbox', on: true },
    { t: 'env', change: 'snow_still' },
    { t: 'music', id: 'music_fk_explore' },
    { t: 'camera', to: { x: 0, y: -16 }, zoom: 0.55, dur: 0 },
    { t: 'fade', to: 'clear', dur: 2.5 },
    { t: 'vfx', fx: 'fx_snow_hanging', at: { tag: 'center' }, scale: 2 },
    { t: 'sfx', id: 'sfx_fk_wind_far' },
    { t: 'camera', to: { x: 0, y: -6 }, zoom: 0.7, dur: 5, ease: 'inout' },
    { t: 'title', text: 'Kapitel IV – Die Frostkrone', sub: 'Was gefroren ist', dur: 4 },
    { t: 'camera', to: { tag: 'p1' }, zoom: 1.1, dur: 2.5, ease: 'out' },
    say(S.p1, 'Der Schnee fällt nicht.', 2.5),
    { t: 'anim', tag: 'p2', anim: 'interact' },
    { t: 'vfx', fx: 'fx_snow_fall_local', at: { tag: 'p2' } },
    { t: 'wait', dur: 1.5 },
    { t: 'camera', to: { x: 12, y: -12 }, zoom: 0.8, dur: 4, ease: 'inout' },
    { t: 'wait', dur: 1.5 },
    say(S.chor, 'Hier bleibt alles stehen. Ihr auch. Bleibt bei uns.', 4),
    { t: 'camera', to: { x: 4, y: 2 }, zoom: 1.2, dur: 3, ease: 'inout' },
    { t: 'vfx', fx: 'fx_footprints_single', at: { x: 4, y: 2 } },
    say(S.p2, 'Eine Spur. Nur eine.', 2.5),
    { t: 'camera', to: { tag: 'exit' }, zoom: 0.9, dur: 3, ease: 'inout' },
    { t: 'letterbox', on: false },
  ]),

  cutscene('cs_fk_mb_frostwyrm_intro', 'Der Frostwyrm', [
    { t: 'letterbox', on: true },
    { t: 'camera', to: { tag: 'center' }, zoom: 0.75, dur: 2, ease: 'inout' },
    { t: 'sfx', id: 'sfx_fk_ice_groan' },
    { t: 'shake', amount: 0.25, dur: 1.5 },
    { t: 'vfx', fx: 'fx_snow_burst', at: { tag: 'boss' }, scale: 2.5 },
    { t: 'anim', tag: 'boss', anim: 'burrow' },
    { t: 'camera', to: { tag: 'boss' }, zoom: 1.1, dur: 1.5, ease: 'out' },
    { t: 'anim', tag: 'boss', anim: 'roar' },
    { t: 'shake', amount: 0.45, dur: 1 },
    { t: 'vfx', fx: 'fx_frost_breath', at: { tag: 'boss' }, scale: 1.5 },
    { t: 'wait', dur: 1 },
    say(S.laternenkind, 'Er riecht euch. Bleibt bei den Schalen. Er mag kein Feuer.', 3.5),
    { t: 'music', id: 'music_fk_elite' },
    { t: 'letterbox', on: false },
  ]),

  cutscene('cs_fk_exp1_outro', 'Vor dem Tor von Hochfirn', [
    { t: 'letterbox', on: true },
    { t: 'camera', to: { tag: 'boss' }, zoom: 1.1, dur: 2, ease: 'inout' },
    { t: 'anim', tag: 'boss', anim: 'death' },
    { t: 'shake', amount: 0.3, dur: 1.2 },
    { t: 'sfx', id: 'sfx_fk_ice_slide' },
    { t: 'vfx', fx: 'fx_snow_burst', at: { tag: 'exit' }, scale: 2 },
    { t: 'camera', to: { tag: 'exit' }, zoom: 0.85, dur: 3, ease: 'inout' },
    { t: 'wait', dur: 1.5 },
    say(S.p1, 'Er bewacht etwas.', 2),
    say(S.laternenkind, 'Jemanden.', 1.5),
    { t: 'wait', dur: 1 },
    say(S.laternenkind, 'Er legt sich vor die Tür. Das hat er immer getan.', 3.5),
    { t: 'vfx', fx: 'fx_frost_breath_fade', at: { tag: 'boss' } },
    { t: 'env', change: 'clear_cold' },
    { t: 'camera', to: { x: 0, y: -20 }, zoom: 0.5, dur: 5, ease: 'inout' },
    { t: 'wait', dur: 1.5 },
    { t: 'fade', to: 'black', dur: 2 },
    { t: 'letterbox', on: false },
  ]),
);

// ─────────────────────────────────────────────────────────────────────────────
// fk_exp2 – Hochfirn
// ─────────────────────────────────────────────────────────────────────────────

defs.push(
  cutscene('cs_fk_exp2_intro', 'Säle unter Eis', [
    { t: 'fade', to: 'black', dur: 0 },
    { t: 'letterbox', on: true },
    { t: 'env', change: 'diamond_dust' },
    { t: 'camera', to: { x: -10, y: -8 }, zoom: 0.7, dur: 0 },
    { t: 'fade', to: 'clear', dur: 2 },
    { t: 'sfx', id: 'sfx_fk_ice_work' },
    { t: 'camera', to: { x: 0, y: -4 }, zoom: 0.8, dur: 6, ease: 'linear' },
    { t: 'vfx', fx: 'fx_ice_glint', at: { x: -4, y: -6 } },
    { t: 'wait', dur: 1.5 },
    { t: 'sfx', id: 'sfx_fk_humming_far' },
    { t: 'wait', dur: 3 },
    { t: 'camera', to: { tag: 'p2' }, zoom: 1.15, dur: 2, ease: 'out' },
    say(S.p2, 'Jemand summt.', 2),
    { t: 'camera', to: { tag: 'npc' }, zoom: 1.2, dur: 1.5, ease: 'out' },
    say(S.laternenkind, 'Sie hat nie aufgehört.', 2.5),
    { t: 'music', id: 'music_fk_explore' },
    { t: 'camera', to: { tag: 'exit' }, zoom: 0.9, dur: 3, ease: 'inout' },
    { t: 'letterbox', on: false },
  ]),

  cutscene('cs_fk_mb_eisgardist_intro', 'Hauptmann Tjark', [
    { t: 'letterbox', on: true },
    { t: 'camera', to: { x: 0, y: 8 }, zoom: 0.8, dur: 0 },
    { t: 'camera', to: { tag: 'boss' }, zoom: 1, dur: 4, ease: 'inout' },
    { t: 'sfx', id: 'sfx_fk_steel_step' },
    { t: 'anim', tag: 'boss', anim: 'block' },
    { t: 'vfx', fx: 'fx_frost_visor', at: { tag: 'boss' } },
    { t: 'shake', amount: 0.2, dur: 0.6 },
    { t: 'dialog', id: 'dlg_mb_eisgardist' },
    { t: 'anim', tag: 'boss', anim: 'attack_heavy' },
    { t: 'shake', amount: 0.4, dur: 0.8 },
    { t: 'music', id: 'music_fk_elite' },
    { t: 'letterbox', on: false },
  ]),

  cutscene('cs_fk_exp2_outro', 'Von innen verschlossen', [
    { t: 'letterbox', on: true },
    { t: 'camera', to: { tag: 'boss' }, zoom: 1.25, dur: 1.5, ease: 'out' },
    { t: 'anim', tag: 'boss', anim: 'stunned' },
    { t: 'sfx', id: 'sfx_fk_ice_crack' },
    say(S.tjark, 'Einer blutete. Ich habe ihn festgehalten. Sie sagte, das Eis hilft.', 4),
    say(S.tjark, 'Die andere ließ ich laufen. Das war … nicht befohlen.', 3.5),
    { t: 'anim', tag: 'boss', anim: 'death' },
    { t: 'vfx', fx: 'fx_ice_shatter', at: { tag: 'boss' }, scale: 1.8 },
    { t: 'shake', amount: 0.5, dur: 0.8 },
    { t: 'wait', dur: 1.5 },
    { t: 'camera', to: { tag: 'exit' }, zoom: 1, dur: 3.5, ease: 'inout' },
    { t: 'vfx', fx: 'fx_frost_creep_inward', at: { tag: 'exit' }, scale: 1.5 },
    { t: 'sfx', id: 'sfx_fk_ice_work' },
    say(S.p1, 'Von innen verschlossen.', 2),
    { t: 'wait', dur: 1 },
    say(S.laternenkind, 'Da drin ist es leise. Schon sehr lange.', 3),
    { t: 'fade', to: 'black', dur: 2.5 },
    { t: 'letterbox', on: false },
  ]),
);

// ─────────────────────────────────────────────────────────────────────────────
// fk_exp3 – Das Siegel der Stille
// ─────────────────────────────────────────────────────────────────────────────

defs.push(
  cutscene('cs_fk_exp3_intro', 'An der Schwelle der Halle', [
    { t: 'fade', to: 'black', dur: 0 },
    { t: 'letterbox', on: true },
    { t: 'env', change: 'snow_still' },
    { t: 'camera', to: { tag: 'exit' }, zoom: 0.7, dur: 0 },
    { t: 'fade', to: 'clear', dur: 2.5 },
    { t: 'sfx', id: 'sfx_fk_humming_near' },
    { t: 'camera', to: { tag: 'npc' }, zoom: 1.2, dur: 4, ease: 'inout' },
    { t: 'anim', tag: 'npc', anim: 'idle' },
    { t: 'vfx', fx: 'fx_lantern_flicker', at: { tag: 'npc' } },
    { t: 'wait', dur: 1.5 },
    say(S.laternenkind, 'Ich kann da nicht hinein.', 2.5),
    { t: 'wait', dur: 1.2 },
    say(S.laternenkind, 'Ich bin schon dort.', 2.5),
    { t: 'camera', to: { tag: 'p1' }, zoom: 1.1, dur: 2, ease: 'out' },
    say(S.p1, 'Wir kommen wieder heraus.', 2),
    { t: 'camera', to: { tag: 'npc' }, zoom: 1.3, dur: 1.5, ease: 'out' },
    say(S.laternenkind, 'Ich weiß. Ich warte hier.', 2.5),
    { t: 'camera', to: { tag: 'seal' }, zoom: 0.75, dur: 5, ease: 'inout' },
    { t: 'vfx', fx: 'fx_seal_frost_pulse', at: { tag: 'seal' }, scale: 1.5 },
    { t: 'wait', dur: 1.5 },
    { t: 'letterbox', on: false },
  ]),

  cutscene('cs_boss_ylvara_intro', 'Ylvara, die Eiskönigin', [
    { t: 'letterbox', on: true },
    { t: 'music', id: 'music_boss_ylvara_hum' },
    { t: 'camera', to: { tag: 'seal' }, zoom: 1.2, dur: 0 },
    { t: 'vfx', fx: 'fx_ice_glint', at: { tag: 'seal' } },
    { t: 'camera', to: { tag: 'boss' }, zoom: 0.9, dur: 4, ease: 'inout' },
    { t: 'anim', tag: 'boss', anim: 'spawn' },
    { t: 'vfx', fx: 'fx_frost_veil', at: { tag: 'boss' }, scale: 2 },
    { t: 'wait', dur: 1 },
    { t: 'dialog', id: 'dlg_boss_ylvara_pre' },
    { t: 'env', change: 'frost_spread' },
    { t: 'shake', amount: 0.35, dur: 1.2 },
    { t: 'title', text: 'Ylvara', sub: 'Die Eiskönigin', dur: 3 },
    { t: 'music', id: 'music_boss_ylvara' },
    { t: 'camera', to: { tag: 'center' }, zoom: 0.7, dur: 1.5, ease: 'out' },
    { t: 'letterbox', on: false },
  ]),

  cutscene('cs_boss_ylvara_death', 'Die Stille bricht', [
    { t: 'letterbox', on: true },
    { t: 'music', id: 'music_boss_ylvara_end' },
    { t: 'anim', tag: 'boss', anim: 'stunned' },
    { t: 'shake', amount: 0.5, dur: 1.5 },
    { t: 'sfx', id: 'sfx_fk_ice_crack' },
    { t: 'camera', to: { tag: 'boss' }, zoom: 1.3, dur: 2.5, ease: 'inout' },
    { t: 'env', change: 'seal_break' },
    say(S.ylvara, 'Ich habe sie hochgehoben, als sie ging. Sie war so … leicht.', 5),
    { t: 'wait', dur: 1.5 },
    { t: 'anim', tag: 'boss', anim: 'downed' },
    { t: 'camera', to: { tag: 'seal' }, zoom: 1.2, dur: 2.5, ease: 'inout' },
    { t: 'vfx', fx: 'fx_ice_glint', at: { tag: 'seal' } },
    { t: 'wait', dur: 1 },
    { t: 'camera', to: { tag: 'p1' }, zoom: 1.2, dur: 1.5, ease: 'out' },
    { t: 'anim', tag: 'p1', anim: 'walk' },
    { t: 'camera', to: { tag: 'p2' }, zoom: 1.2, dur: 1.5, ease: 'out' },
    { t: 'anim', tag: 'p2', anim: 'walk' },
    { t: 'camera', to: { tag: 'center' }, zoom: 1, dur: 2, ease: 'inout' },
    { t: 'dialog', id: 'dlg_dec_eis' },
    { t: 'fade', to: 'white', dur: 1.5 },
    { t: 'wait', dur: 1 },
    { t: 'fade', to: 'clear', dur: 2 },
    // sb_fk_6 "Ihr Name": now she comes in (beats cannot follow the boss); from here the speaker is npc_liora.
    { t: 'camera', to: { tag: 'exit' }, zoom: 1.1, dur: 2, ease: 'inout' },
    { t: 'vfx', fx: 'fx_lantern_glow', at: { tag: 'exit' } },
    { t: 'anim', tag: 'npc', anim: 'walk' },
    { t: 'camera', to: { tag: 'npc' }, zoom: 1.2, dur: 4, ease: 'inout' },
    { t: 'wait', dur: 1 },
    { t: 'camera', to: { tag: 'seal' }, zoom: 1.4, dur: 3, ease: 'inout' },
    { t: 'dialog', id: 'dlg_sb_fk_6' },
    { t: 'letterbox', on: false },
  ]),

  cutscene('cs_fk_exp3_outro', 'Vier', [
    { t: 'letterbox', on: true },
    { t: 'camera', to: { tag: 'seal' }, zoom: 1, dur: 3, ease: 'inout' },
    { t: 'anim', tag: 'p1', anim: 'channel' },
    { t: 'anim', tag: 'p2', anim: 'channel' },
    { t: 'vfx', fx: 'fx_soul_flow', at: { tag: 'p1' } },
    { t: 'vfx', fx: 'fx_soul_flow', at: { tag: 'p2' } },
    { t: 'env', change: 'seal_restore' },
    { t: 'sfx', id: 'sfx_seal_restore' },
    { t: 'wait', dur: 3 },
    { t: 'shake', amount: 0.15, dur: 2.5 },
    { t: 'anim', tag: 'p1', anim: 'stunned' },
    { t: 'anim', tag: 'p2', anim: 'stunned' },
    { t: 'camera', to: { tag: 'p2' }, zoom: 1.35, dur: 2, ease: 'out' },
    { t: 'vfx', fx: 'fx_breath_frost', at: { tag: 'p2' } },
    say(S.p2, 'Kalt. Aber es friert nicht.', 2.5),
    { t: 'wait', dur: 1.5 },
    { t: 'fade', to: 'black', dur: 2 },
    { t: 'sfx', id: 'sfx_hub_torfeuer' },
    say(S.ilm, 'Vier. Noch drei.', 3),
    { t: 'wait', dur: 2.5 },
    say(S.ilm, 'Verzeiht.', 2),
    { t: 'wait', dur: 2 },
    { t: 'letterbox', on: false },
  ]),
);

// ─────────────────────────────────────────────────────────────────────────────
// Beat stagings (visual only; the beat's dialog plays afterwards)
// ─────────────────────────────────────────────────────────────────────────────

defs.push(
  cutscene('cs_fk_wiegenlied', 'Wiegenlied', [
    { t: 'letterbox', on: true },
    { t: 'camera', to: { tag: 'center' }, zoom: 0.9, dur: 3, ease: 'inout' },
    { t: 'sfx', id: 'sfx_fk_humming_near' },
    { t: 'vfx', fx: 'fx_ice_glint', at: { tag: 'center' } },
    { t: 'wait', dur: 2 },
    { t: 'env', change: 'memory_echo' },
    { t: 'vfx', fx: 'fx_memory_echo', at: { tag: 'center' }, scale: 1.5 },
    { t: 'wait', dur: 1 },
    { t: 'letterbox', on: false },
  ]),

  cutscene('cs_fk_galerie', 'Die Galerie der Gefrorenen', [
    { t: 'letterbox', on: true },
    { t: 'camera', to: { x: -8, y: 0 }, zoom: 0.8, dur: 0 },
    { t: 'camera', to: { tag: 'npc' }, zoom: 1.1, dur: 6, ease: 'linear' },
    { t: 'vfx', fx: 'fx_ring_glow', at: { tag: 'npc' } },
    { t: 'sfx', id: 'sfx_fk_ring_hum' },
    { t: 'wait', dur: 1.5 },
    { t: 'env', change: 'memory_echo' },
    { t: 'vfx', fx: 'fx_memory_echo', at: { tag: 'npc' } },
    { t: 'letterbox', on: false },
  ]),

  cutscene('cs_fk_gesicht_im_eis', 'Das Gesicht im Eis', [
    { t: 'letterbox', on: true },
    { t: 'music', id: 'music_fk_silence' },
    { t: 'camera', to: { tag: 'seal' }, zoom: 0.8, dur: 0 },
    { t: 'camera', to: { tag: 'seal' }, zoom: 1.6, dur: 7, ease: 'linear' },
    { t: 'vfx', fx: 'fx_ice_glint', at: { tag: 'seal' } },
    { t: 'wait', dur: 2 },
    { t: 'sfx', id: 'sfx_fk_humming_near' },
    { t: 'wait', dur: 1.5 },
    { t: 'letterbox', on: false },
  ]),

);

/** Every later victory: the question is answered, the short scene says so (CutsceneDef.repeatWith). */
const deathRepeat = cutscene('cs_boss_ylvara_death_wieder', 'Leise', [
  { t: 'letterbox', on: true },
  { t: 'music', id: 'music_boss_ylvara_end' },
  { t: 'anim', tag: 'boss', anim: 'downed' },
  { t: 'sfx', id: 'sfx_fk_ice_crack' },
  { t: 'camera', to: { tag: 'boss' }, zoom: 1.4, dur: 1.5, ease: 'inout' },
  { t: 'vfx', fx: 'fx_ice_glint', at: { tag: 'seal' } },
  say(S.ylvara, 'Ihr habt schon geantwortet. Zu zweit. Fragt mich nicht noch einmal.', 5),
  { t: 'letterbox', on: false },
], false);
for (const c of defs) if (c.id === 'cs_boss_ylvara_death') c.repeatWith = deathRepeat.id;
defs.push(deathRepeat);

DB.cutscenes.addAll(defs);

export const FK_CUTSCENE_IDS: readonly string[] = defs.map((d) => d.id);
