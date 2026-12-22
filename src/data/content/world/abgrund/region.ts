/**
 * Der Abgrund — RegionDef (chapter VI, seal of the Word) with its three story expeditions.
 * Story wiring (flags, cutscenes, beats, quests) follows docs/STORY_BIBLE.md §5 (Kapitel VI) and §16.3.
 */
import type { RegionDef, StoryExpeditionDef } from '../../../types';

export const AB_THEMES = ['ab_rand', 'ab_schwebende_ruinen', 'ab_kettengrube', 'ab_spiegelhalle', 'ab_kanzel'] as const;
export const AB_WEATHER = ['void_drift', 'gravity_storm', 'echo_rain', 'stillness'] as const;
/** Second ambience event used once `seal_6_restored` is set (RegionDef.ambienceAfter). */
export const AB_AMBIENCE_AFTER_SEAL = 'ambient_ab_stille';

export const AB_EXPEDITIONS: StoryExpeditionDef[] = [
  {
    id: 'ab_exp1',
    name: 'Der Rand',
    desc: 'Der Boden endet. Darunter hängen Ruinen im Nichts, und sechs Ketten führen straff in die Tiefe. Findet den Abstieg in die Kettengrube.',
    layers: 9,
    finale: 'miniboss',
    finaleEnemy: 'ab_mb_risswandler',
    requiresFlag: 'region_abgrund_unlocked',
    completeFlag: 'exp_ab_exp1_done',
    introCutscene: 'cs_ab_exp1_intro',
    outroCutscene: 'cs_ab_exp1_outro',
    storyBeats: ['sb_ab_1', 'sb_ab_2'],
    mainQuest: 'mq_ab_1',
    enemyLevel: 42,
  },
  {
    id: 'ab_exp2',
    name: 'Die Kettengrube',
    desc: 'An den Ketten entlang hinab. Oben und unten tauschen hier den Platz, und am Grund der Grube wartet ein Spiegel, der euch zu gut kennt.',
    layers: 10,
    finale: 'miniboss',
    finaleEnemy: 'ab_mb_spiegelzwilling',
    requiresFlag: 'exp_ab_exp1_done',
    completeFlag: 'exp_ab_exp2_done',
    introCutscene: 'cs_ab_exp2_intro',
    outroCutscene: 'cs_ab_exp2_outro',
    storyBeats: ['sb_ab_3', 'sb_ab_4'],
    mainQuest: 'mq_ab_2',
    enemyLevel: 46,
  },
  {
    id: 'ab_exp3',
    name: 'Das Siegel des Wortes',
    desc: 'Die Kanzel hängt über der Schwelle, und auf ihr singt jemand seit siebenhundert Jahren. Steigt hinauf und hört zu Ende, was die Stimme weiß.',
    layers: 11,
    finale: 'boss',
    finaleEnemy: 'boss_stimme_der_leere',
    requiresFlag: 'exp_ab_exp2_done',
    completeFlag: 'exp_ab_exp3_done',
    introCutscene: 'cs_ab_exp3_intro',
    outroCutscene: 'cs_ab_exp3_outro',
    storyBeats: ['sb_ab_5', 'sb_ab_6'],
    mainQuest: 'mq_ab_3',
    enemyLevel: 50,
  },
];

export const AB_REGION: RegionDef = {
  id: 'abgrund',
  order: 6,
  name: 'Der Abgrund',
  subtitle: 'Siegel des Wortes',
  desc: 'Unter der alten Hauptstadt endet der Boden. Palasttrümmer hängen im Nichts, sechs Ketten, dick wie Türme, führen straff in die Tiefe, eine siebte hängt gerissen. Von unten kommt fahlgoldenes Licht – und Gesang. Hier gelten die Regeln der Welt nur noch halb.',
  levels: [40, 50],
  roomGen: 'gen_abgrund',
  themes: [...AB_THEMES],
  enemies: [
    { id: 'ab_splitterling', weight: 22 },
    { id: 'ab_leerenklinge', weight: 16 },
    { id: 'ab_echoschuetze', weight: 14 },
    { id: 'ab_implosionskeim', weight: 12 },
    { id: 'ab_schwerkraftweber', weight: 9 },
    { id: 'ab_kristallhueter', weight: 8 },
    { id: 'ab_nachbild', weight: 8 },
    { id: 'ab_spaltrufer', weight: 6 },
    { id: 'ab_kettenschlepper', weight: 5 },
  ],
  earlyRooms: { layers: 2, kinds: 2 },
  minibosses: ['ab_mb_risswandler', 'ab_mb_spiegelzwilling'],
  boss: 'boss_stimme_der_leere',
  hazards: ['hz_distortion', 'hz_gravity_shift', 'hz_teleport_field', 'hz_shifting_arena', 'hz_void_edge', 'hz_echo_zone'],
  weather: [...AB_WEATHER],
  mechanics: [
    'Raumverzerrungen: In schimmernden Blasen läuft die Zeit halb so schnell oder ein Drittel schneller – für Schritte, Geschosse und Abklingzeiten. Die Farbe der Kante verrät, welche Sorte Blase es ist.',
    'Wechselnde Schwerkraft: Ein Pfeil am Boden kündigt drei Sekunden lang an, wohin es gleich zieht. Dann rutscht sechs Sekunden lang alles in diese Richtung – notfalls über die Leerenkante.',
    'Teleportationsbereiche: Rissfelder mit gleicher Glyphe gehören zusammen. Wer eines betritt, steht im anderen; die Hohlen kennen die Wege auch.',
    'Wechselnde Arenen: Bodensegmente mit Magenta-Kontur verblassen und kehren später zurück. Wo keine Wand steht, kann Rückstoß euch – und eure Gegner – in die Leere befördern.',
  ],
  music: { explore: 'music_ab_explore', combat: 'music_ab_combat', elite: 'music_ab_elite' },
  ambience: 'ambient_ab',
  shrineBoons: { tag: 'abgrund', mul: 2 },
  ambienceAfter: { flag: 'seal_6_restored', id: AB_AMBIENCE_AFTER_SEAL },
  unlockFlag: 'region_abgrund_unlocked',
  materials: ['mat_ab_leerensplitter', 'mat_ab_rissgewebe'],
  enemyMods: [
    { stat: 'res_shadow', op: 'add', value: 0.3 },
    { stat: 'res_arcane', op: 'add', value: 0.2 },
    { stat: 'res_holy', op: 'add', value: -0.25 },
  ],
  expeditions: AB_EXPEDITIONS,
  color: '#1a0f24',
  icon: 'chain:#c04fd0',
};
