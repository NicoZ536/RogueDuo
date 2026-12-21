/**
 * Chapter V quests: main quests mq_vw_1..3 and the side / co-op / bounty quests assigned to this package
 * (bible §9.1–9.3). Reward values are starting points for balancing (region levels 32–40).
 */
import { DB } from '../../../registry';
import type { QuestDef } from '../../../types';
import { VW_LORE_IDS } from './helpers';

const R = 'vergessene_wueste' as const;

const quests: QuestDef[] = [
  // ───────────────────────────────────────────── main
  {
    id: 'mq_vw_1',
    name: 'Land ohne Namen',
    kind: 'main',
    giver: 'npc_ilm',
    region: R,
    order: 13,
    requiresFlag: 'region_vergessene_wueste_unlocked',
    desc:
      'Südlich des Saums liegt ein Land, dessen Karte leer wird, sobald man hinsieht. Irgendwo unter dem Sand liegt eine Stadt der Schreiber – und eine Gruft, die nur öffnet, wer seinen Namen hergibt.',
    objectives: [
      { t: 'expedition', expedition: 'vw_exp1', text: 'Schließt die Expedition „Land ohne Namen“ ab.' },
      { t: 'kill', enemy: 'vw_mb_grabwaechter', count: 1, text: 'Bezwingt den Grabwächter.' },
      { t: 'talk', npc: 'npc_selma', text: 'Berichtet Selma in der Bibliothek.' },
    ],
    rewards: { gold: 1200, xp: 9000, materials: { mat_vw_sonnenglas: 4 } },
  },
  {
    id: 'mq_vw_2',
    name: 'Das Stundenarchiv',
    kind: 'main',
    giver: 'npc_ilm',
    region: R,
    order: 14,
    requiresQuest: 'mq_vw_1',
    desc:
      'Unter den Dünen stehen die Lesesäle noch, und Diener aus Messing stauben Regale ab, auf denen nichts mehr liegt. Was die Welt vergessen hat, setzt sich hier als Glas ab – auch Namen, die jemand loswerden wollte.',
    objectives: [
      { t: 'expedition', expedition: 'vw_exp2', text: 'Schließt die Expedition „Das Stundenarchiv“ ab.' },
      { t: 'kill', enemy: 'vw_mb_skarabaeenmutter', count: 1, text: 'Bezwingt die Skarabäenmutter.' },
      { t: 'lore', ids: ['lore_vw_05'], text: 'Lest das Register der Dreizehn.' },
    ],
    rewards: { gold: 1500, xp: 11000, talentPoints: 1, materials: { mat_vw_sonnenglas: 3, mat_vw_skarabaeenpanzer: 1 } },
  },
  {
    id: 'mq_vw_3',
    name: 'Das Siegel des Vergessens',
    kind: 'main',
    giver: 'npc_ilm',
    region: R,
    order: 15,
    requiresQuest: 'mq_vw_2',
    desc:
      'In der Rotunde des Archivs atmet der Boden. Wer dort unten wartet, hat alles zu Sand gemahlen, was er wusste – bis auf ein einziges Blatt.',
    objectives: [
      { t: 'expedition', expedition: 'vw_exp3', text: 'Schließt die Expedition „Das Siegel des Vergessens“ ab.' },
      { t: 'boss', boss: 'boss_sandverschlinger', text: 'Bezwingt den Sandverschlinger.' },
      { t: 'talk', npc: 'npc_fenn', text: 'Sprecht mit Fenn in der Trophäenhalle.' },
    ],
    rewards: {
      gold: 2200,
      xp: 15000,
      characterPoints: 1,
      coopPoints: 1,
      materials: { mat_vw_sonnenglas: 4, mat_vw_skarabaeenpanzer: 2 },
      items: [{ rarity: 'legendary' }],
      lore: ['lore_boss_sandverschlinger'],
      cosmetics: ['cos_title_namenlos'],
    },
    completeFlags: ['seal_5_restored', 'region_abgrund_unlocked', 'boss_sandverschlinger_dead'],
  },

  // ───────────────────────────────────────────── side
  {
    id: 'sq_vw_namen_der_dreizehn',
    name: 'Die zweite Chronik',
    kind: 'side',
    giver: 'npc_fenn',
    region: R,
    order: 10,
    requiresFlag: 'seal_5_restored',
    desc:
      'Hinter dem Vorhang der Trophäenhalle stehen dreizehn Fächer ohne Namen. Fenn will die Namen an die Wand bringen, die ihr im Glas gelesen habt – so viele, wie euch geblieben sind.',
    objectives: [
      { t: 'lore', ids: ['lore_vw_05'], text: 'Bringt Fenn das Register der Dreizehn.' },
      { t: 'flag', flag: 'story_register_der_dreizehn', text: 'Ihr habt die Glastafeln im Stundenarchiv gesehen.' },
      { t: 'hub', building: 'trophy', level: 3, text: 'Baut die Trophäenhalle auf Stufe 3 aus.' },
    ],
    rewards: { gold: 800, xp: 6000, soulShards: 40, cosmetics: ['cos_banner_vierzehn'] },
    completeDialog: 'dlg_sq_vw_namen_der_dreizehn_ende',
    completeFlags: ['story_namen_an_der_wand'],
  },
  {
    id: 'sq_vw_quendels_schuld',
    name: 'Auf Treu und Waage',
    kind: 'side',
    giver: 'npc_quendel',
    region: R,
    order: 11,
    requiresFlag: 'story_kontobuch',
    desc:
      'Quendels Kontobuch ist nie ausgeglichen worden, und solange es offen ist, darf er nicht gehen. Seine älteste Schuld steht auf Seite eins: eine kleine Laterne aus Sonnenglas, bezahlt im Jahr 1284, nie geliefert.',
    objectives: [
      { t: 'event', event: 'ev_vw_quendels_schuldschein', text: 'Seht euch Quendels ältesten Schuldschein an.' },
      { t: 'loot', rarity: 'rare', count: 10, text: 'Findet zehn seltene Gegenstände, mit denen Quendel handeln kann.' },
    ],
    rewards: { gold: 1500, xp: 5000, items: [{ rarity: 'epic', kind: 'amulet' }] },
  },
  {
    id: 'sq_vw_leere_seiten',
    name: 'Leere Seiten',
    kind: 'side',
    giver: 'npc_selma',
    region: R,
    order: 12,
    requiresFlag: 'exp_vw_exp1_done',
    desc:
      'Selmas Seiten über die Wüste bleiben leer, wie oft sie auch die Feder ansetzt. Vielleicht füllen sie sich, wenn genug von dem, was dort liegt, den Weg in die Bibliothek findet.',
    objectives: [{ t: 'lore', count: 8, ids: [...VW_LORE_IDS], text: 'Findet acht Schriftstücke und Erinnerungen aus der vergessenen Wüste.' }],
    rewards: { gold: 900, xp: 7000, consumables: { scroll_erkenntnis: 1 }, cosmetics: ['cos_trail_sandschrift'] },
  },

  // ───────────────────────────────────────────── co-op
  {
    id: 'cq_vw_gleichschritt',
    name: 'Zwei Kerben',
    kind: 'coop',
    giver: 'npc_selma',
    region: R,
    order: 20,
    requiresFlag: 'exp_vw_exp1_done',
    desc:
      'Im Land ohne Namen hat jemand zwei Kerben in einen Stein geschnitten, um nicht zu vergessen, dass er zu zweit war. Selma meint, man könne sich auch anders daran erinnern: indem man im selben Atemzug handelt.',
    objectives: [
      { t: 'soulAct', count: 10, text: 'Löst zehnmal einen Seelenakt aus.' },
      { t: 'expedition', expedition: 'vw_exp2', text: 'Schließt „Das Stundenarchiv“ gemeinsam ab.' },
    ],
    rewards: { gold: 1000, xp: 6000, coopPoints: 1 },
  },

  // ───────────────────────────────────────────── bounties (board in the trophy hall)
  {
    id: 'bq_vw_kaefer',
    name: 'Buchkäfer',
    kind: 'bounty',
    giver: 'npc_fenn',
    region: R,
    order: 30,
    repeatable: true,
    requiresFlag: 'region_vergessene_wueste_unlocked',
    desc:
      'Die Buchkäfer fressen, was in der Wüste noch geschrieben steht, und ihre Schwärme werden dichter. Fenn zahlt für jeden Schwarm, der kleiner wird.',
    objectives: [{ t: 'kill', enemy: 'vw_buchkaefer', count: 50, text: 'Tötet 50 Buchkäfer.' }],
    rewards: { gold: 600, xp: 3000, materials: { mat_vw_skarabaeenpanzer: 1 } },
  },
  {
    id: 'bq_vw_duenenbrecher',
    name: 'Dünenbrecher',
    kind: 'bounty',
    giver: 'npc_fenn',
    region: R,
    order: 31,
    repeatable: true,
    requiresFlag: 'region_vergessene_wueste_unlocked',
    desc:
      'Die Dünenbrecher pflügen die begrabene Stadt um und hinterlassen Treibsand, wo gestern noch ein Weg war. Drei von ihnen weniger, und die Wege halten eine Weile.',
    objectives: [{ t: 'kill', enemy: 'vw_duenenbrecher', count: 3, text: 'Tötet drei Dünenbrecher.' }],
    rewards: { gold: 700, xp: 3500, materials: { mat_vw_sonnenglas: 2 } },
  },
];

DB.quests.addAll(quests);
