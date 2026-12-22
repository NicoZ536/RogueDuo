/**
 * Chapter V cutscenes: expedition intros/outros, the boss intro/death, both seal wardens' intros and the staging
 * cutscenes of three story beats.
 *
 * Conventions: intro/outro ≤ 45 s, boss intro ≤ 25 s (dialog steps excluded), title cards only at chapter start
 * and for the boss name. Camera tags: 'center', 'boss', 'seal', 'p1', 'p2', 'npc' (Liora), 'exit'.
 * Non-standard env changes used here (renderer must map or ignore): 'weather_still_noon', 'weather_sandstorm',
 * 'weather_heat_shimmer', 'vw_sand_still', 'seal_restore', 'hub_gate'.
 */
import { DB } from '../../../registry';
import { cutscene } from './helpers';

DB.cutscenes.addAll([
  // ───────────────────────────────────────────────────────────── vw_exp1 – Land ohne Namen
  cutscene('cs_vw_exp1_intro', 'Land ohne Namen', [
    { t: 'fade', to: 'black', dur: 0 },
    { t: 'letterbox', on: true },
    { t: 'env', change: 'weather_still_noon' },
    { t: 'music', id: 'music_vw_explore' },
    { t: 'camera', to: { x: 0, y: -16 }, zoom: 0.55, dur: 0 },
    { t: 'fade', to: 'clear', dur: 2.5 },
    // Dunes under the black sun; nothing moves. Slow push towards a smooth signpost.
    { t: 'camera', to: { x: 4, y: -4 }, zoom: 0.7, dur: 6, ease: 'inout' },
    { t: 'sfx', id: 'sfx_vw_sand_trickle' },
    { t: 'wait', dur: 1 },
    // The region name appears and is blown away before it can be read (bible §5, vw_exp1).
    { t: 'title', text: 'Kapitel V –', sub: 'Die vergessene Wüste', dur: 1.4 },
    { t: 'vfx', fx: 'fx_vw_sand_gust', at: { tag: 'center' }, scale: 1.6 },
    { t: 'sfx', id: 'sfx_vw_wind_gust' },
    { t: 'title', text: 'Kapitel V –', dur: 2.6 },
    { t: 'camera', to: { tag: 'npc' }, zoom: 1, dur: 3, ease: 'out' },
    { t: 'line', speaker: 'npc_liora', text: 'Hier gab es Wege. Jeder hatte einen Namen. Der Sand hat sie abgeschliffen.', dur: 4.5 },
    { t: 'line', speaker: 'p1', text: 'Wohin jetzt?', dur: 1.5 },
    { t: 'line', speaker: 'npc_liora', text: 'Nach unten. Unter dem Sand liegt eine Stadt. Sie hieß …', dur: 3.5 },
    { t: 'wait', dur: 1.5 },
    { t: 'line', speaker: 'npc_liora', text: 'Sie liegt unter dem Sand. Das reicht für den Anfang.', dur: 3 },
    { t: 'vfx', fx: 'fx_vw_sand_whisper', at: { tag: 'center' } },
    { t: 'line', speaker: 'npc_chor', text: 'Schreibt uns auf. Ihr vergesst uns auch.', dur: 3 },
    { t: 'camera', to: { tag: 'exit' }, zoom: 0.8, dur: 4, ease: 'inout' },
    { t: 'letterbox', on: false },
  ]),

  cutscene('cs_vw_exp1_outro', 'Genommen', [
    { t: 'letterbox', on: true },
    { t: 'camera', to: { tag: 'boss' }, zoom: 1.2, dur: 2.5, ease: 'out' },
    // The warden's spring runs down; the crypt gate behind it unlocks with the last turn.
    { t: 'vfx', fx: 'fx_vw_clockwork_sparks', at: { tag: 'boss' } },
    { t: 'sfx', id: 'sfx_vw_spring_unwind' },
    { t: 'shake', amount: 0.25, dur: 0.6 },
    { t: 'wait', dur: 1.5 },
    { t: 'sfx', id: 'sfx_vw_gate_grind' },
    { t: 'camera', to: { tag: 'exit' }, zoom: 0.9, dur: 3, ease: 'inout' },
    { t: 'line', speaker: 'npc_liora', text: 'Er hat nichts mehr bewacht. Er hat nur noch genommen.', dur: 3.5 },
    { t: 'camera', to: { tag: 'npc' }, zoom: 1.3, dur: 2, ease: 'out' },
    { t: 'line', speaker: 'npc_liora', text: 'Kommt, ihr zwei. Kommt, …', dur: 2.5 },
    { t: 'wait', dur: 2 },
    { t: 'line', speaker: 'npc_liora', text: 'Eure Namen. Ich wusste sie eben noch.', dur: 3 },
    { t: 'line', speaker: 'p2', text: 'Wir auch.', dur: 1.5 },
    { t: 'wait', dur: 1 },
    { t: 'line', speaker: 'npc_liora', text: 'Dann sage ich: du und du. Das nimmt mir keiner.', dur: 3.5 },
    { t: 'vfx', fx: 'fx_vw_sand_gust', at: { tag: 'center' } },
    { t: 'fade', to: 'black', dur: 2 },
    { t: 'letterbox', on: false },
  ]),

  // ───────────────────────────────────────────────────────────── vw_exp2 – Das Stundenarchiv
  cutscene('cs_vw_exp2_intro', 'Lesesäle', [
    { t: 'fade', to: 'black', dur: 0 },
    { t: 'letterbox', on: true },
    { t: 'music', id: 'music_vw_explore' },
    { t: 'camera', to: { x: -14, y: 0 }, zoom: 1.1, dur: 0 },
    { t: 'sfx', id: 'sfx_vw_ticking' },
    { t: 'fade', to: 'clear', dur: 2.5 },
    // Track along empty shelves; clockwork servants dust boards with nothing on them.
    { t: 'vfx', fx: 'fx_vw_dust_motes', at: { x: -10, y: 0 } },
    { t: 'camera', to: { x: 8, y: 0 }, zoom: 1.1, dur: 9, ease: 'linear' },
    { t: 'line', speaker: 'npc_liora', text: 'Sie stauben ab. Seit siebenhundert Jahren. Es liegt nichts mehr da, das Staub fangen könnte.', dur: 5 },
    { t: 'line', speaker: 'p1', text: 'Wer hat die Bücher genommen?', dur: 2 },
    { t: 'line', speaker: 'npc_liora', text: 'Niemand. Sie sind gegangen. Wie alles hier.', dur: 3.5 },
    // One servant stops and turns its brass face towards the players.
    { t: 'sfx', id: 'sfx_vw_clockwork_halt' },
    { t: 'camera', to: { x: 10, y: 2 }, zoom: 1.5, dur: 1.5, ease: 'out' },
    { t: 'wait', dur: 2 },
    { t: 'sfx', id: 'sfx_vw_ticking' },
    { t: 'line', speaker: 'npc_liora', text: 'Geht leise. Sie wischen alles weg, was nicht ins Regal gehört.', dur: 3.5 },
    { t: 'camera', to: { tag: 'exit' }, zoom: 1, dur: 3, ease: 'inout' },
    { t: 'letterbox', on: false },
  ]),

  cutscene('cs_vw_exp2_outro', 'Eine Zeile frei', [
    { t: 'letterbox', on: true },
    { t: 'camera', to: { tag: 'boss' }, zoom: 1.4, dur: 2, ease: 'out' },
    { t: 'sfx', id: 'sfx_vw_chitin_crack' },
    { t: 'shake', amount: 0.3, dur: 0.8 },
    // Script trickles out of the broken carapace and hangs in the air as glowing glass letters.
    { t: 'vfx', fx: 'fx_vw_glass_script', at: { tag: 'boss' }, scale: 1.4 },
    { t: 'sfx', id: 'sfx_vw_pages_rustle' },
    { t: 'wait', dur: 2.5 },
    { t: 'camera', to: { tag: 'boss' }, zoom: 2, dur: 4, ease: 'inout' },
    { t: 'line', speaker: 'npc_liora', text: 'Hedda und Corvin. Ansgar und Lioba. Rike und Rike …', dur: 4.5 },
    { t: 'line', speaker: 'npc_liora', text: 'Maren und Joss.', dur: 2 },
    { t: 'wait', dur: 1.5 },
    { t: 'line', speaker: 'npc_liora', text: 'Dreizehn. Und darunter eine Zeile frei.', dur: 3 },
    { t: 'line', speaker: 'p1', text: 'Für wen?', dur: 1.5 },
    { t: 'wait', dur: 1.5 },
    { t: 'vfx', fx: 'fx_vw_sand_gust', at: { tag: 'boss' }, scale: 1.4 },
    { t: 'sfx', id: 'sfx_vw_wind_gust' },
    { t: 'line', speaker: 'npc_liora', text: 'Der Sand schreibt schneller, als ich lesen kann.', dur: 3 },
    { t: 'camera', to: { tag: 'npc' }, zoom: 1.2, dur: 2, ease: 'out' },
    { t: 'fade', to: 'black', dur: 2.5 },
    { t: 'letterbox', on: false },
  ]),

  // ───────────────────────────────────────────────────────────── vw_exp3 – Das Siegel des Vergessens
  cutscene('cs_vw_exp3_intro', 'Die Rotunde', [
    { t: 'fade', to: 'black', dur: 0 },
    { t: 'letterbox', on: true },
    { t: 'env', change: 'weather_still_noon' },
    { t: 'camera', to: { x: 0, y: 0 }, zoom: 0.5, dur: 0 },
    { t: 'fade', to: 'clear', dur: 3 },
    // From above: a round hall under a glass dome, filled knee-deep with sand. The floor rises and sinks.
    { t: 'sfx', id: 'sfx_vw_sand_breath' },
    { t: 'shake', amount: 0.08, dur: 3 },
    { t: 'camera', to: { x: 0, y: 6 }, zoom: 0.7, dur: 7, ease: 'inout' },
    { t: 'vfx', fx: 'fx_vw_hourglass_glow', at: { tag: 'seal' } },
    { t: 'line', speaker: 'npc_liora', text: 'Hier hat er gelehrt. Wo jetzt der Sand liegt, saßen dreihundert und schrieben mit.', dur: 5 },
    { t: 'sfx', id: 'sfx_vw_sand_breath' },
    { t: 'shake', amount: 0.1, dur: 3 },
    { t: 'line', speaker: 'p2', text: 'Der Boden bewegt sich.', dur: 2 },
    { t: 'line', speaker: 'npc_liora', text: 'Er atmet. Er schläft nicht mehr gut.', dur: 3 },
    { t: 'wait', dur: 1.5 },
    { t: 'vfx', fx: 'fx_vw_sand_whisper', at: { tag: 'center' } },
    { t: 'line', speaker: 'npc_chor', text: 'Er hat uns vergessen. Erinnert ihr uns.', dur: 3 },
    { t: 'camera', to: { tag: 'exit' }, zoom: 0.9, dur: 4, ease: 'inout' },
    { t: 'letterbox', on: false },
  ]),

  cutscene('cs_vw_exp3_outro', 'Fünf', [
    { t: 'letterbox', on: true },
    { t: 'camera', to: { tag: 'seal' }, zoom: 1, dur: 3, ease: 'inout' },
    { t: 'line', speaker: 'npc_liora', text: 'Jetzt. Ihr müsst nicht hinsehen.', dur: 2.5 },
    { t: 'line', speaker: 'p1', text: 'Wir sehen hin.', dur: 1.5 },
    // The transfer of the burden: cyan light flows from both players into the seal. This time they watch.
    { t: 'env', change: 'seal_restore' },
    { t: 'vfx', fx: 'fx_soul_stream', at: { tag: 'p1' } },
    { t: 'vfx', fx: 'fx_soul_stream', at: { tag: 'p2' } },
    { t: 'sfx', id: 'sfx_seal_restore' },
    { t: 'shake', amount: 0.35, dur: 2 },
    { t: 'anim', tag: 'p1', anim: 'channel' },
    { t: 'anim', tag: 'p2', anim: 'channel' },
    { t: 'camera', to: { tag: 'seal' }, zoom: 1.6, dur: 4, ease: 'inout' },
    { t: 'line', speaker: 'npc_liora', text: 'Es fühlt sich an wie ein Wort, das einem auf der Zunge liegt. Es geht nicht weg.', dur: 4.5 },
    { t: 'vfx', fx: 'fx_vw_sand_settle', at: { tag: 'center' }, scale: 2 },
    { t: 'env', change: 'vw_sand_still' },
    { t: 'wait', dur: 2 },
    { t: 'fade', to: 'white', dur: 1.5 },
    // Return to the hub gate.
    { t: 'env', change: 'hub_gate' },
    { t: 'camera', to: { tag: 'npc' }, zoom: 1.2, dur: 0 },
    { t: 'fade', to: 'clear', dur: 2 },
    { t: 'sfx', id: 'sfx_hub_torfeuer' },
    { t: 'wait', dur: 1.5 },
    { t: 'line', speaker: 'npc_ilm', text: 'Fünf.', dur: 2 },
    { t: 'wait', dur: 2.5 },
    { t: 'line', speaker: 'npc_ilm', text: 'Zwei noch.', dur: 2 },
    { t: 'fade', to: 'black', dur: 2 },
    { t: 'letterbox', on: false },
  ]),

  // ───────────────────────────────────────────────────────────── boss: der Sandverschlinger
  cutscene('cs_boss_sandverschlinger_intro', 'Der Sandverschlinger', [
    { t: 'letterbox', on: true },
    { t: 'music', id: 'music_boss_sandverschlinger' },
    { t: 'camera', to: { tag: 'center' }, zoom: 0.8, dur: 2, ease: 'out' },
    { t: 'sfx', id: 'sfx_vw_sand_breath' },
    { t: 'shake', amount: 0.2, dur: 2 },
    { t: 'vfx', fx: 'fx_vw_sand_vortex', at: { tag: 'boss' }, scale: 1.8 },
    { t: 'wait', dur: 1.5 },
    // Sandstone plates break the surface; a maw like a whirlpool turns towards the players.
    { t: 'shake', amount: 0.6, dur: 1.5 },
    { t: 'anim', tag: 'boss', anim: 'spawn' },
    { t: 'camera', to: { tag: 'boss' }, zoom: 1.1, dur: 2.5, ease: 'inout' },
    { t: 'anim', tag: 'boss', anim: 'roar' },
    { t: 'sfx', id: 'sfx_vw_boss_roar' },
    { t: 'title', text: 'Der Sandverschlinger', sub: 'Siegel des Vergessens', dur: 3.5 },
    { t: 'vfx', fx: 'fx_vw_sand_gust', at: { tag: 'center' } },
    { t: 'dialog', id: 'dlg_boss_sandverschlinger_pre' },
    { t: 'camera', to: { tag: 'center' }, zoom: 0.8, dur: 1.5, ease: 'out' },
    { t: 'letterbox', on: false },
  ]),

  { ...cutscene('cs_boss_sandverschlinger_death', 'Der Rest', [
    { t: 'letterbox', on: true },
    { t: 'camera', to: { tag: 'boss' }, zoom: 1.3, dur: 2, ease: 'out' },
    { t: 'anim', tag: 'boss', anim: 'death' },
    { t: 'sfx', id: 'sfx_vw_boss_collapse' },
    { t: 'shake', amount: 0.5, dur: 1.5 },
    // The sand drains out of him. What is left: scroll cases, gold tablets, a cracked pair of reading glasses.
    { t: 'vfx', fx: 'fx_vw_sand_collapse', at: { tag: 'boss' }, scale: 1.6 },
    { t: 'wait', dur: 2 },
    { t: 'camera', to: { tag: 'boss' }, zoom: 2.2, dur: 3, ease: 'inout' },
    { t: 'sfx', id: 'sfx_vw_glass_tink' },
    { t: 'wait', dur: 1.5 },
    { t: 'dialog', id: 'dlg_dec_name' },
    { t: 'vfx', fx: 'fx_vw_sand_settle', at: { tag: 'center' }, scale: 2 },
    { t: 'env', change: 'vw_sand_still' },
    { t: 'camera', to: { tag: 'seal' }, zoom: 1, dur: 3, ease: 'inout' },
    { t: 'wait', dur: 1.5 },
    // sb_vw_6 "Du wusstest es" (beats cannot follow the boss).
    { t: 'camera', to: { tag: 'npc' }, zoom: 1.3, dur: 2, ease: 'inout' },
    { t: 'dialog', id: 'dlg_sb_vw_6' },
    { t: 'letterbox', on: false },
  ]), repeatWith: 'cs_boss_sandverschlinger_death_wieder' },

  // Every later victory: the question is answered, the short scene says so.
  cutscene('cs_boss_sandverschlinger_death_wieder', 'Das reicht', [
    { t: 'letterbox', on: true },
    { t: 'camera', to: { tag: 'boss' }, zoom: 1.6, dur: 1.5, ease: 'out' },
    { t: 'anim', tag: 'boss', anim: 'death' },
    { t: 'sfx', id: 'sfx_vw_boss_collapse' },
    { t: 'vfx', fx: 'fx_vw_sand_collapse', at: { tag: 'boss' }, scale: 1.6 },
    { t: 'line', speaker: 'boss_sandverschlinger', text: 'Da war eine Antwort. Sie kam von euch. Das … reicht.', dur: 5 },
    { t: 'letterbox', on: false },
  ], false),

  // ───────────────────────────────────────────────────────────── seal wardens
  cutscene('cs_vw_mb_grabwaechter_intro', 'Der Grabwächter', [
    { t: 'letterbox', on: true },
    { t: 'camera', to: { tag: 'boss' }, zoom: 0.9, dur: 2.5, ease: 'out' },
    { t: 'sfx', id: 'sfx_vw_ticking' },
    // A four-metre clockwork guard, its face a smooth ledger plate. The spring in its chest winds up.
    { t: 'vfx', fx: 'fx_vw_clockwork_glow', at: { tag: 'boss' } },
    { t: 'sfx', id: 'sfx_vw_spring_wind' },
    { t: 'anim', tag: 'boss', anim: 'spawn' },
    { t: 'shake', amount: 0.3, dur: 0.8 },
    { t: 'camera', to: { tag: 'boss' }, zoom: 1.4, dur: 2, ease: 'inout' },
    { t: 'dialog', id: 'dlg_mb_grabwaechter' },
    { t: 'anim', tag: 'boss', anim: 'attack_heavy' },
    { t: 'sfx', id: 'sfx_vw_halberd_ground' },
    { t: 'shake', amount: 0.4, dur: 0.6 },
    { t: 'camera', to: { tag: 'center' }, zoom: 0.8, dur: 1.5, ease: 'out' },
    { t: 'letterbox', on: false },
  ]),

  cutscene('cs_vw_mb_skarabaeenmutter_intro', 'Die Skarabäenmutter', [
    { t: 'letterbox', on: true },
    { t: 'camera', to: { tag: 'center' }, zoom: 0.8, dur: 2, ease: 'out' },
    { t: 'sfx', id: 'sfx_vw_pages_rustle' },
    { t: 'vfx', fx: 'fx_vw_dust_motes', at: { tag: 'center' } },
    { t: 'line', speaker: 'npc_liora', text: 'Leise. Sie frisst alles, worauf etwas geschrieben steht.', dur: 3.5 },
    { t: 'line', speaker: 'p2', text: 'Auf uns steht nichts.', dur: 1.8 },
    { t: 'line', speaker: 'npc_liora', text: 'Noch nicht.', dur: 1.8 },
    // The book heap in the middle of the collapsed reading hall rises: a carapace studded with book spines.
    { t: 'shake', amount: 0.45, dur: 1.5 },
    { t: 'anim', tag: 'boss', anim: 'spawn' },
    { t: 'camera', to: { tag: 'boss' }, zoom: 1.2, dur: 2, ease: 'inout' },
    { t: 'vfx', fx: 'fx_vw_glass_script', at: { tag: 'boss' } },
    { t: 'anim', tag: 'boss', anim: 'roar' },
    { t: 'sfx', id: 'sfx_vw_swarm_rise' },
    { t: 'camera', to: { tag: 'center' }, zoom: 0.8, dur: 1.5, ease: 'out' },
    { t: 'letterbox', on: false },
  ]),

  // ───────────────────────────────────────────────────────────── story beat staging (dialog follows the cutscene)
  cutscene('cs_vw_sb3_lehrsaal', 'Der Lehrsaal', [
    { t: 'letterbox', on: true },
    { t: 'camera', to: { x: 0, y: -6 }, zoom: 1, dur: 2.5, ease: 'inout' },
    // Tiered benches under sand; a memory echo lights up: a lectern, a teacher, rows of pupils.
    { t: 'vfx', fx: 'fx_memory_echo', at: { x: 0, y: -8 }, scale: 1.5 },
    { t: 'sfx', id: 'sfx_memory_echo' },
    { t: 'camera', to: { x: 0, y: -8 }, zoom: 1.3, dur: 3, ease: 'out' },
    { t: 'wait', dur: 1 },
    { t: 'letterbox', on: false },
  ], false),

  cutscene('cs_vw_sb4_glas', 'Die Dreizehn', [
    { t: 'letterbox', on: true },
    { t: 'camera', to: { x: 0, y: 4 }, zoom: 0.9, dur: 2, ease: 'out' },
    // Glass tablets catch the corona light; letters surface inside them like salt crystals.
    { t: 'vfx', fx: 'fx_vw_glass_script', at: { x: 0, y: 6 }, scale: 1.2 },
    { t: 'sfx', id: 'sfx_vw_glass_sing' },
    { t: 'camera', to: { x: 3, y: 6 }, zoom: 1.6, dur: 4, ease: 'inout' },
    { t: 'wait', dur: 1 },
    { t: 'letterbox', on: false },
  ], false),

  cutscene('cs_vw_sb5_vertrag', 'Der Vertrag der Sieben', [
    { t: 'letterbox', on: true },
    { t: 'camera', to: { tag: 'npc' }, zoom: 1.2, dur: 2.5, ease: 'inout' },
    // A hand of sand and paper, frozen around a sheet it could not grind. Liora frees the sheet.
    { t: 'anim', tag: 'npc', anim: 'interact' },
    { t: 'sfx', id: 'sfx_vw_paper_unfold' },
    { t: 'vfx', fx: 'fx_vw_sand_trickle', at: { tag: 'npc' } },
    { t: 'wait', dur: 1.5 },
    { t: 'letterbox', on: false },
  ], false),
]);
