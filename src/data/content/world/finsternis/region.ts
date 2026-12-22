/**
 * Finsternis (fi) — RegionDef for chapter VII, "Das Reich der Finsternis" (Siegel des Herzens), with its three
 * story expeditions. Story wiring (flags, cutscenes, beats, quests) follows docs/STORY_BIBLE.md §5 / §16.3.
 */
import type { RegionDef, StoryExpeditionDef } from '../../../types';

export const FI_EXPEDITIONS: StoryExpeditionDef[] = [
  {
    id: 'fi_exp1',
    name: 'Auren',
    desc: 'Die Sonnenstadt steht unversehrt. Durch jede Gasse zieht eine Schlange von Menschen in dieselbe Richtung. Geht mit ihr – bis zum Richthof.',
    layers: 9,
    finale: 'miniboss',
    finaleEnemy: 'fi_mb_seelenrichter',
    requiresFlag: 'story_ilm_gestanden',
    completeFlag: 'exp_fi_exp1_done',
    introCutscene: 'cs_fi_exp1_intro',
    outroCutscene: 'cs_fi_exp1_outro',
    storyBeats: ['sb_fi_1', 'sb_fi_2'],
    mainQuest: 'mq_fi_1',
    enemyLevel: 52,
  },
  {
    id: 'fi_exp2',
    name: 'Der Sonnenhof',
    desc: 'Über das Knochenfeld in den Palast, zum Ritualhof. Sieben Kettenanker stehen im Kreis: sechs gespannt, einer leer.',
    layers: 10,
    finale: 'miniboss',
    finaleEnemy: 'fi_mb_knochenkoloss',
    requiresFlag: 'exp_fi_exp1_done',
    completeFlag: 'exp_fi_exp2_done',
    introCutscene: 'cs_fi_exp2_intro',
    outroCutscene: 'cs_fi_exp2_outro',
    storyBeats: ['sb_fi_3', 'sb_fi_4'],
    mainQuest: 'mq_fi_2',
    enemyLevel: 56,
  },
  {
    id: 'fi_exp3',
    name: 'Das Siegel des Herzens',
    desc: 'Die schwarze Sonne hängt so tief, dass man sie berühren kann. Steigt hinein. Dahinter liegt die Schwelle.',
    layers: 11,
    finale: 'boss',
    finaleEnemy: 'boss_nharos',
    requiresFlag: 'exp_fi_exp2_done',
    completeFlag: 'exp_fi_exp3_done',
    introCutscene: 'cs_fi_exp3_intro',
    outroCutscene: 'cs_fi_exp3_outro',
    outroVariants: [
      { flag: 'ending_siegel', cutscene: 'cs_ending_siegel' },
      { flag: 'ending_morgengrauen', cutscene: 'cs_ending_morgengrauen' },
      { flag: 'ending_durchlass', cutscene: 'cs_ending_durchlass' },
      { flag: 'ending_eins', cutscene: 'cs_ending_eins' },
    ],
    epilogueCutscene: 'cs_epilog',
    storyBeats: ['sb_fi_5', 'sb_fi_6'],
    mainQuest: 'mq_fi_3',
    enemyLevel: 60,
  },
];

export const FI_REGION: RegionDef = {
  id: 'finsternis',
  order: 7,
  name: 'Das Reich der Finsternis',
  subtitle: 'Siegel des Herzens',
  desc: 'Auren, die Sonnenstadt, ist unversehrt. Bäcker kneten Luft, Wachen grüßen niemanden, und alle stehen an – seit siebenhundert Jahren, in dieselbe Richtung. Über den Dächern hängt die schwarze Sonne.',
  levels: [50, 60],
  roomGen: 'gen_finsternis',
  themes: ['fi_auren_gassen', 'fi_richthof', 'fi_knochenfeld', 'fi_sonnenhof', 'fi_schwelle'],
  enemies: [
    { id: 'fi_schemen', weight: 24 },
    { id: 'fi_stadtwache', weight: 18 },
    { id: 'fi_rippenschuetze', weight: 13 },
    { id: 'fi_beinpanzer', weight: 9 },
    { id: 'fi_finsternispriester', weight: 9 },
    { id: 'fi_seelenhaescher', weight: 8 },
    { id: 'fi_totenrufer', weight: 7 },
    { id: 'fi_klageglocke', weight: 6 },
    { id: 'fi_gebeinriese', weight: 6 },
  ],
  minibosses: ['fi_mb_seelenrichter', 'fi_mb_knochenkoloss'],
  boss: 'boss_nharos',
  hazards: ['hz_corruption_pool', 'hz_eclipse_pulse', 'hz_soul_drain', 'hz_hollow_queue', 'hz_seal_fracture'],
  weather: ['black_sun', 'ash_of_souls', 'silence'],
  mechanics: [
    'Verderbnis: Violett-schwarze Becken verursachen Schattenschaden und Seelenfäule. Sie wachsen, wenn Gegner darin fallen, und schrumpfen im Licht eines Laternenpfahls.',
    'Finsternispuls: Alle 25 bis 30 Sekunden schließt sich ein Koronaring über dem Raum. Nur wer höchstens 6 m beim Partner oder im Licht eines Laternenpfahls steht, bleibt verschont; allein zählt auch das eigene Seelenecho. Klageglocken löschen Laternenpfähle – entzündet sie neu (1,5 Sekunden halten).',
    'Seelensog: Manche Stellen ziehen an der geteilten Seelenenergie und versetzen nahe Gegner in Raserei. Kämpft nicht dort, wo es zieht.',
    'Die Anstehenden: Reihen wartender Bürger sind keine Gegner. Wer sie mit Flächenschaden trifft oder durch sie hindurchstürmt, reißt drei bis fünf als Schemen aus der Reihe.',
    'Siegelrisse: Goldene Linien laufen über den Boden und brechen nach zwei Sekunden auf. Je mehr Gegner noch stehen, desto öfter reißt es.',
  ],
  music: { explore: 'music_fi_explore', combat: 'music_fi_combat', elite: 'music_fi_elite' },
  ambience: 'ambient_fi',
  unlockFlag: 'region_finsternis_unlocked',
  materials: ['mat_fi_schattenseide', 'mat_fi_seelenasche'],
  enemyMods: [
    { stat: 'res_shadow', op: 'add', value: 0.4 },
    { stat: 'res_soul', op: 'add', value: 0.2 },
    { stat: 'res_holy', op: 'add', value: -0.25 },
  ],
  expeditions: FI_EXPEDITIONS,
  color: '#120a10',
  icon: 'eclipse:#c2263a',
};

/** Themes available per story stage (index 0 = stage 1). The room generator picks from these (see region document). */
export const FI_THEMES_BY_STAGE: readonly (readonly string[])[] = [
  ['fi_auren_gassen', 'fi_richthof'],
  ['fi_auren_gassen', 'fi_knochenfeld', 'fi_sonnenhof'],
  ['fi_knochenfeld', 'fi_sonnenhof', 'fi_schwelle'],
];

/** Arena generator ids of the region's three finale rooms. */
export const FI_ARENAS = {
  fi_mb_seelenrichter: 'arena_seelenrichter',
  fi_mb_knochenkoloss: 'arena_knochenkoloss',
  boss_nharos: 'arena_nharos',
} as const;
