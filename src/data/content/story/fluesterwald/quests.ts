/**
 * Flüsterwald quests: main quests mq_fw_1..3 (STORY_BIBLE §5), side quests sq_fw_* (§9.1), co-op quest
 * cq_fw_zweiherz (§9.2) and bounties bq_fw_* (§9.3). Reward frame for main quests: §0.4.
 */
import { DB } from '../../../registry';
import type { QuestDef } from '../../../types';

const R = 'fluesterwald' as const;

const quests: QuestDef[] = [
  // ── Main quests ────────────────────────────────────────────────────────────
  {
    id: 'mq_fw_1',
    name: 'Was die Blätter sagen',
    kind: 'main',
    giver: 'npc_ilm',
    region: R,
    order: 1,
    desc: 'Der Flüsterwald flüstert bis über den Saum, und unter seinem ältesten Baum gibt das erste Siegel nach. Geht hinein, so weit der Wald euch lässt, und findet heraus, warum.',
    objectives: [
      { t: 'expedition', expedition: 'fw_exp1', text: 'Schließt die Expedition „Der Saum des Waldes“ ab' },
      { t: 'kill', enemy: 'fw_mb_dornenkoenigin', count: 1, text: 'Besiegt die Dornenkönigin am Rand des Äußeren Hains' },
      { t: 'talk', npc: 'npc_ilm', text: 'Erstattet Ilm am Tor Bericht' },
    ],
    rewards: { gold: 150, xp: 400, materials: { mat_fw_fluesterholz: 4 } },
    completeDialog: 'dlg_ilm_fw_bericht_1',
  },
  {
    id: 'mq_fw_2',
    name: 'Unter den Wurzeln',
    kind: 'main',
    giver: 'npc_ilm',
    region: R,
    order: 2,
    requiresQuest: 'mq_fw_1',
    desc: 'Hinter den Dornen liegt Lindholm, das Jagdschloss der Krone, und darunter der Wurzelgrund. Folgt dem Weg durch die Ruine – irgendwer hält ihn noch immer.',
    objectives: [
      { t: 'expedition', expedition: 'fw_exp2', text: 'Schließt die Expedition „Unter den Wurzeln“ ab' },
      { t: 'kill', enemy: 'fw_mb_hohler_ritter', count: 1, text: 'Besiegt den Hohlen Ritter am Hainweg' },
      { t: 'lore', ids: ['lore_fw_04'], text: 'Findet das Tagebuch im verlassenen Lager' },
    ],
    rewards: { gold: 250, xp: 700, materials: { mat_fw_fluesterholz: 4 }, talentPoints: 1 },
    completeDialog: 'dlg_ilm_fw_bericht_2',
  },
  {
    id: 'mq_fw_3',
    name: 'Das Siegel der Wurzel',
    kind: 'main',
    giver: 'npc_ilm',
    region: R,
    order: 3,
    requiresQuest: 'mq_fw_2',
    desc: 'Ein Siegel bricht nicht von selbst, sagt Ilm – etwas rüttelt daran. Steigt zum Herzbaum hinab und tut, was getan werden muss, damit das erste Siegel hält.',
    objectives: [
      { t: 'expedition', expedition: 'fw_exp3', text: 'Schließt die Expedition „Das Siegel der Wurzel“ ab' },
      { t: 'boss', boss: 'boss_waldhueter', text: 'Stellt euch dem uralten Waldhüter am Herzbaum' },
      { t: 'talk', npc: 'npc_ilm', text: 'Kehrt zu Ilm ans Tor zurück' },
    ],
    rewards: {
      gold: 400,
      xp: 1200,
      materials: { mat_fw_fluesterholz: 4, mat_fw_gluehspore: 2 },
      talentPoints: 1,
      characterPoints: 1,
      coopPoints: 1,
      items: [{ rarity: 'epic' }],
      lore: ['lore_boss_waldhueter'],
      cosmetics: ['cos_title_zweiherz'],
    },
    completeFlags: ['seal_1_restored', 'region_aschelande_unlocked', 'boss_waldhueter_dead'],
  },

  // ── Side quests ────────────────────────────────────────────────────────────
  {
    id: 'sq_fw_tagebuch',
    name: 'Zwei Schlafrollen',
    kind: 'side',
    giver: 'npc_selma',
    region: R,
    order: 10,
    requiresFlag: 'story_paartagebuch_gefunden',
    desc: 'Selma hat die erste Seite des Tagebuchs aus dem verlassenen Lager gelesen und will die letzte sehen. Sie liegt, wenn überhaupt, tiefer im Wald – dort, wohin die beiden zuletzt gegangen sind.',
    objectives: [
      {
        t: 'lore',
        ids: ['lore_fw_04', 'lore_fw_05'],
        text: 'Findet beide Seiten des Tagebuchs (die letzte liegt in einem verborgenen Raum auf dem Weg zum Herzbaum)',
      },
    ],
    rewards: { gold: 200, xp: 500, soulShards: 25, items: [{ rarity: 'rare', kind: 'ring' }] },
    completeDialog: 'dlg_selma_tagebuch',
  },
  {
    id: 'sq_fw_aldwins_abloesung',
    name: 'Abgelöst',
    kind: 'side',
    giver: 'npc_fenn',
    region: R,
    order: 11,
    requiresFlag: 'exp_fw_exp1_done',
    desc: 'Fenn hat vom Ritter am Hainweg gehört, der seit siebenhundert Jahren auf seine Ablösung wartet, und will seinen Helm in der Trophäenhalle aufstellen. Vorher soll jemand tun, was nie getan wurde: ihn ordentlich ablösen.',
    objectives: [
      { t: 'kill', enemy: 'fw_mb_hohler_ritter', count: 1, text: 'Besiegt den Hohlen Ritter und bergt seinen Helm' },
      { t: 'lore', ids: ['lore_fw_08'], text: 'Findet Aldwins Wachbefehl' },
      { t: 'talk', npc: 'npc_reva', text: 'Bittet Reva, die Ablösung zu sprechen' },
    ],
    rewards: { gold: 250, xp: 600, items: [{ rarity: 'rare', kind: 'helm' }] },
    completeDialog: 'dlg_fenn_aldwin_helm',
    completeFlags: ['story_aldwin_abgeloest'],
  },
  {
    id: 'sq_fw_schoessling',
    name: 'Erde, Wasser, Zeit',
    kind: 'side',
    giver: 'npc_schoessling',
    region: R,
    order: 12,
    requiresFlag: 'decision_wald_welken',
    desc: 'Der Schössling im Torhof wächst, aber das Licht am Saum ist dünn und die Erde der Zuflucht karg. Er braucht, was jeder junge Baum braucht – nur von weiter her.',
    objectives: [
      { t: 'room', roomType: 'secret', region: R, count: 1, text: 'Erde: Holt eine Handvoll Walderde aus einem verborgenen Winkel des Flüsterwalds' },
      { t: 'event', event: 'ev_fw_wurzelbrunnen', text: 'Wasser: Schöpft am Wurzelbrunnen im Flüsterwald' },
      { t: 'expedition', count: 3, text: 'Zeit: Schließt drei Expeditionen ab, gleich in welchem Gebiet' },
      { t: 'talk', npc: 'npc_schoessling', text: 'Kehrt zum Schössling zurück' },
    ],
    rewards: {
      xp: 600,
      soulShards: 40,
      materials: { mat_fw_fluesterholz: 6, mat_fw_gluehspore: 3 },
      items: [{ rarity: 'rare', kind: 'amulet' }],
    },
  },

  // ── Co-op quest ────────────────────────────────────────────────────────────
  {
    id: 'cq_fw_zweiherz',
    name: 'Zweiherz',
    kind: 'coop',
    giver: 'npc_reva',
    region: R,
    order: 20,
    requiresFlag: 'exp_fw_exp1_done',
    desc: 'Reva will sehen, ob ihr im selben Takt denkt oder nur im selben Raum steht. Löst im Flüsterwald drei Seelenrätsel – mit zwei Händen, von denen jede weiß, was die andere tut.',
    objectives: [{ t: 'room', roomType: 'puzzle', region: R, count: 3, text: 'Löst drei Seelenrätsel im Flüsterwald' }],
    rewards: { gold: 150, xp: 500, coopPoints: 1 },
  },

  // ── Bounties (board in the trophy hall) ────────────────────────────────────
  {
    id: 'bq_fw_dornen',
    name: 'Dornen jäten',
    kind: 'bounty',
    giver: 'npc_fenn',
    region: R,
    order: 30,
    repeatable: true,
    desc: 'Am Kopfgeldbrett, in Fenns sauberster Schrift: Die Dornlinge am Äußeren Hain wachsen schneller nach, als man sie schneiden kann. Schneidet trotzdem.',
    objectives: [{ t: 'kill', enemy: 'fw_dornling', count: 40, text: 'Schneidet 40 Dornlinge im Flüsterwald nieder' }],
    rewards: { gold: 120, xp: 250, materials: { mat_fw_fluesterholz: 3 } },
  },
  {
    id: 'bq_fw_hirsch',
    name: 'Der alte Hirsch',
    kind: 'bounty',
    giver: 'npc_fenn',
    region: R,
    order: 31,
    repeatable: true,
    desc: 'Alte Hirsche ziehen durch den Wurzelgrund und werfen Saumgänger um wie Laub. Sie sterben nicht, sagt man – sie legen sich nur eine Weile hin. Legt drei von ihnen hin.',
    objectives: [{ t: 'kill', enemy: 'fw_alter_hirsch', count: 3, text: 'Bringt drei alte Hirsche zu Fall' }],
    rewards: { gold: 200, xp: 400, soulShards: 15, materials: { mat_fw_gluehspore: 2 } },
  },
];

DB.quests.addAll(quests);
