/**
 * Quests of chapter VII: main quests mq_fi_1..3 (bible §5), side quests sq_fi_* (§9.1), co-op quest
 * cq_fi_zusammen (§9.2) and bounties bq_fi_* (§9.3). Reward frame for main quests: bible §0.4.
 */
import { DB } from '../../../registry';
import type { QuestDef } from '../../../types';

const quests: QuestDef[] = [
  // ── Main quests ────────────────────────────────────────────────────────────
  {
    id: 'mq_fi_1',
    name: 'Die Stadt, die ansteht',
    kind: 'main',
    giver: 'npc_ilm',
    region: 'finsternis',
    requiresFlag: 'story_ilm_gestanden',
    requiresQuest: 'mq_ab_3',
    order: 19,
    desc: 'Auren, die Sonnenstadt, ist unversehrt – und jeder ihrer Bürger steht in einer Reihe, die zum Sonnenhof führt. Geht durch die Stadt zum Richthof und lest, was der Hochrichter über euch aufgeschrieben hat.',
    objectives: [
      { t: 'expedition', expedition: 'fi_exp1', text: 'Die Expedition „Auren“ abschließen' },
      { t: 'kill', enemy: 'fi_mb_seelenrichter', count: 1, text: 'Den Seelenrichter bezwingen' },
      { t: 'lore', ids: ['lore_fi_02'], text: 'Das Buch des Richters lesen' },
    ],
    rewards: {
      gold: 1500,
      xp: 6000,
      materials: { mat_fi_schattenseide: 4 },
      lore: ['lore_akte_seelenrichter'],
    },
  },
  {
    id: 'mq_fi_2',
    name: 'Der Sonnenhof',
    kind: 'main',
    giver: 'npc_ilm',
    region: 'finsternis',
    requiresQuest: 'mq_fi_1',
    order: 20,
    desc: 'Sieben Kettenanker stehen im Hof des Palastes, sechs gespannt, einer leer, und darüber hängt die schwarze Sonne zum Greifen tief. Erreicht den Ritualhof und seht, was am Tag der Schwarzen Sonne wirklich geschah – auch mit euch.',
    objectives: [
      { t: 'expedition', expedition: 'fi_exp2', text: 'Die Expedition „Der Sonnenhof“ abschließen' },
      { t: 'kill', enemy: 'fi_mb_knochenkoloss', count: 1, text: 'Den Knochenkoloss bezwingen' },
      { t: 'lore', ids: ['lore_fi_05'], text: 'Die Erinnerung „Am Saum“ finden' },
    ],
    rewards: {
      gold: 1800,
      xp: 7500,
      materials: { mat_fi_schattenseide: 4 },
      talentPoints: 1,
      lore: ['lore_akte_knochenkoloss'],
    },
  },
  {
    id: 'mq_fi_3',
    name: 'Heimholen',
    kind: 'main',
    giver: 'npc_ilm',
    region: 'finsternis',
    requiresQuest: 'mq_fi_2',
    order: 21,
    desc: 'Hinter dem siebten Anker beginnt die Schwelle, und an ihrem losen Kettenende hält ein müdes Kind alle Toten Elarions zurück. Steigt in die schwarze Sonne und entscheidet zu zweit, was aus der Tür wird.',
    objectives: [
      { t: 'expedition', expedition: 'fi_exp3', text: 'Die Expedition „Das Siegel des Herzens“ abschließen' },
      { t: 'boss', boss: 'boss_nharos', text: 'Nharos an der Schwelle standhalten' },
    ],
    completeFlags: ['seal_7_restored', 'ngplus_unlocked', 'boss_nharos_dead'],
    rewards: {
      gold: 2500,
      xp: 10000,
      materials: { mat_fi_seelenasche: 4 },
      characterPoints: 1,
      coopPoints: 1,
      items: [{ rarity: 'legendary' }],
      lore: ['lore_boss_nharos'],
      cosmetics: ['cos_aura_korona'],
    },
  },

  // ── Side quests ────────────────────────────────────────────────────────────
  {
    id: 'sq_fi_brief_des_koenigs',
    name: 'An meine Tochter',
    kind: 'side',
    giver: 'npc_liora',
    region: 'finsternis',
    requiresFlag: 'exp_fi_exp1_done',
    desc: 'Oswin hat in der Nacht vor der Zügelung einen Brief an seine Tochter geschrieben und nie abgeschickt. Liora weiß, dass es ihn gibt; holen will sie ihn nicht selbst.',
    objectives: [
      { t: 'lore', ids: ['lore_fi_13'], text: 'Den Brief des Königs finden' },
      { t: 'room', roomType: 'story', region: 'finsternis', count: 1, text: 'Einen Storyraum in Auren betreten' },
    ],
    rewards: { xp: 3000, soulShards: 20, items: [{ rarity: 'epic', kind: 'amulet' }] },
  },
  {
    id: 'sq_fi_richterbuch',
    name: 'Zwei Einträge',
    kind: 'side',
    giver: 'npc_reva',
    region: 'finsternis',
    requiresFlag: 'story_e3_buch',
    desc: 'Im Buch des Richters stehen auf derselben Seite wie ihr noch fünf andere. Reva hat gesagt, sie redet, wenn ihr es gelesen habt.',
    objectives: [
      { t: 'flag', flag: 'story_e3_buch', text: 'Das Buch des Richters gelesen' },
      { t: 'talk', npc: 'npc_reva', text: 'Mit Reva in der Trainingshalle sprechen' },
    ],
    completeDialog: 'dlg_reva_richterbuch',
    rewards: { gold: 600, xp: 2500, consumables: { potion_seele: 2 } },
  },
  {
    id: 'sq_fi_baecker',
    name: 'Brot für niemanden',
    kind: 'side',
    giver: 'npc_brannok',
    region: 'finsternis',
    requiresFlag: 'region_finsternis_unlocked',
    desc: 'Brannok will aus Auren nichts, das man schwingen kann – nur ein gewöhnliches Werkzeug, „damit ich weiß, dass da Leute gearbeitet haben“. In einer Backstube am Bäckersteig knetet einer seit siebenhundert Jahren.',
    objectives: [{ t: 'event', event: 'ev_fi_baeckerei', text: 'Dem Bäcker von Auren das Blech abnehmen' }],
    completeDialog: 'dlg_brannok_brot',
    rewards: { gold: 700, xp: 2500, items: [{ rarity: 'epic', kind: 'weapon' }] },
  },

  // ── Co-op quest ────────────────────────────────────────────────────────────
  {
    id: 'cq_fi_zusammen',
    name: 'Hand in Hand',
    kind: 'coop',
    giver: 'npc_liora',
    region: 'finsternis',
    requiresFlag: 'exp_fi_exp1_done',
    desc: 'Liora hat gesehen, wie ihr am Saum gefallen seid: eine Hand an der anderen. Zeigt ihr, dass das kein Zufall war.',
    objectives: [
      { t: 'revive', count: 3, text: 'Einander dreimal von der Schwelle zurückholen' },
      { t: 'soulAct', count: 10, text: 'Zehn Seelenakte wirken' },
      { t: 'expedition', expedition: 'fi_exp2', text: 'Die Expedition „Der Sonnenhof“ abschließen' },
    ],
    rewards: { coopPoints: 1, soulShards: 25, xp: 3000 },
  },

  // ── Bounties (board in the trophy hall) ────────────────────────────────────
  {
    id: 'bq_fi_haescher',
    name: 'Seelenhäscher',
    kind: 'bounty',
    giver: 'npc_fenn',
    region: 'finsternis',
    requiresFlag: 'region_finsternis_unlocked',
    repeatable: true,
    desc: 'Die Häscher springen immer auf den Schwächeren von zweien. Fenn will wissen, ob man ihnen beibringen kann, dass es keinen Schwächeren gibt.',
    objectives: [{ t: 'kill', enemy: 'fi_seelenhaescher', count: 12, text: 'Zwölf Seelenhäscher besiegen' }],
    rewards: { gold: 600, soulShards: 8, materials: { mat_fi_schattenseide: 2 } },
  },
  {
    id: 'bq_fi_gebeinriese',
    name: 'Gebeinriesen',
    kind: 'bounty',
    giver: 'npc_fenn',
    region: 'finsternis',
    requiresFlag: 'region_finsternis_unlocked',
    repeatable: true,
    desc: 'Wenn ein Gebeinriese anläuft, reißt er die Anstehenden aus der Reihe, und sie finden ihren Platz nicht wieder. Haltet sie auf, bevor sie losrennen.',
    objectives: [{ t: 'kill', enemy: 'fi_gebeinriese', count: 3, text: 'Drei Gebeinriesen besiegen' }],
    rewards: { gold: 650, soulShards: 8, materials: { mat_fi_seelenasche: 1 } },
  },
];

DB.quests.addAll(quests);
