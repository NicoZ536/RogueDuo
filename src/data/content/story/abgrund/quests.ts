/**
 * Chapter VI – quests: main chain mq_ab_1…3, side quests (sq_orrin_glied, sq_ab_erstes_paar, sq_ab_geleitlied),
 * co-op quest cq_ab_spiegel and bounties bq_ab_nachbilder / bq_ab_schlepper.
 * Spec: docs/STORY_BIBLE.md §0.4 (reward frame), §5 (Kapitel VI), §9.1–9.3, §11.2 (cosmetics).
 *
 * Quests activate automatically once requiresFlag / requiresQuest hold (src/meta/quests.ts); objectives are
 * tracked in parallel, not in order.
 */
import { DB } from '../../../registry';
import type { QuestDef } from '../../../types';

const R = 'abgrund' as const;

const list: QuestDef[] = [
  // ── Main chain ────────────────────────────────────────────────────────────
  {
    id: 'mq_ab_1',
    name: 'Der Rand',
    kind: 'main',
    giver: 'npc_ilm',
    region: R,
    order: 16,
    requiresFlag: 'region_abgrund_unlocked',
    desc: 'Hinter dem Tor endet der Boden, und darunter singt jemand, der nie Atem holt. Findet den Abstieg in die Kettengrube – und das, was am Rand auf euch wartet.',
    objectives: [
      { t: 'expedition', expedition: 'ab_exp1', text: 'Schließt die Expedition „Der Rand“ ab' },
      { t: 'kill', enemy: 'ab_mb_risswandler', count: 1, text: 'Bezwingt den Risswandler' },
      { t: 'talk', npc: 'npc_orrin', text: 'Zeigt Orrin, was vom ersten Paar blieb' },
    ],
    rewards: { gold: 1500, xp: 12000, materials: { mat_ab_leerensplitter: 4 } },
  },
  {
    id: 'mq_ab_2',
    name: 'Die Kettengrube',
    kind: 'main',
    giver: 'npc_ilm',
    region: R,
    order: 17,
    requiresQuest: 'mq_ab_1',
    desc: 'Sechs Ketten führen straff in die Tiefe, eine siebte hängt gerissen. Steigt an ihnen hinab bis zur Kanzel und seht nicht zu lange in die Spiegel.',
    objectives: [
      { t: 'expedition', expedition: 'ab_exp2', text: 'Schließt die Expedition „Die Kettengrube“ ab' },
      { t: 'kill', enemy: 'ab_mb_spiegelzwilling', count: 1, text: 'Zerbrecht den Spiegelzwilling' },
      { t: 'talk', npc: 'npc_orrin', text: 'Fragt Orrin nach dem fehlenden Glied' },
    ],
    rewards: { gold: 2000, xp: 15000, materials: { mat_ab_rissgewebe: 4 }, talentPoints: 1 },
  },
  {
    id: 'mq_ab_3',
    name: 'Das Siegel des Wortes',
    kind: 'main',
    giver: 'npc_ilm',
    region: R,
    order: 18,
    requiresQuest: 'mq_ab_2',
    desc: 'Auf der Kanzel über dem Grund singt Sereth seit siebenhundert Jahren das Lied, das alles festhält. Hört sie bis zum Ende an – dann geht zum Tor und fragt den, der dort steht.',
    objectives: [
      { t: 'expedition', expedition: 'ab_exp3', text: 'Schließt die Expedition „Das Siegel des Wortes“ ab' },
      { t: 'boss', boss: 'boss_stimme_der_leere', text: 'Bringt die Stimme der Leere zum Schweigen' },
      { t: 'talk', npc: 'npc_ilm', text: 'Kehrt zum Tor zurück und fragt Ilm' },
    ],
    rewards: {
      gold: 3000,
      xp: 20000,
      materials: { mat_ab_leerensplitter: 4, mat_ab_rissgewebe: 4 },
      characterPoints: 1,
      coopPoints: 1,
      items: [{ rarity: 'legendary' }],
      lore: ['lore_boss_stimme_der_leere'],
      cosmetics: ['cos_glow_leere'],
    },
    completeFlags: ['seal_6_restored', 'region_finsternis_unlocked', 'boss_stimme_der_leere_dead'],
  },

  // ── Side quests ───────────────────────────────────────────────────────────
  {
    id: 'sq_orrin_glied',
    name: 'Das fehlende Glied',
    kind: 'side',
    giver: 'npc_orrin',
    region: R,
    order: 1,
    requiresFlag: 'exp_ab_exp2_done',
    desc: 'Orrin hütet seit vierzig Jahren ein Glied, das im selben Takt glimmt wie das Torfeuer. Bevor er es hergibt, will er es in Rissgewebe schlagen, damit das Tor nicht hört, wohin es wandert.',
    objectives: [
      { t: 'flag', flag: 'story_siebte_kette', text: 'Seht euch die gerissene siebte Kette in der Grube an' },
      { t: 'expedition', region: R, count: 2, text: 'Bringt aus zwei Gängen in den Abgrund Rissgewebe mit' },
      { t: 'talk', npc: 'npc_orrin', text: 'Bringt Orrin das Rissgewebe' },
    ],
    rewards: {
      gold: 1200,
      xp: 9000,
      items: [{ rarity: 'epic', kind: 'artifact', artifact: 'art_glied_der_seelenkette' }],
      cosmetics: ['cos_trail_kettenlicht'],
    },
    completeDialog: 'dlg_orrin_glied_uebergabe',
    completeFlags: ['story_glied_erhalten'],
  },
  {
    id: 'sq_ab_erstes_paar',
    name: 'Hedda und Corvin',
    kind: 'side',
    giver: 'npc_fenn',
    region: R,
    order: 2,
    requiresFlag: 'region_abgrund_unlocked',
    desc: 'Hinter dem Vorhang der Trophäenhalle gibt es ein Fach ohne Namen, älter als alle anderen. Fenn möchte, dass es endlich beschriftet wird – und dafür muss jemand wissen, wie das erste Paar endete.',
    objectives: [
      { t: 'kill', enemy: 'ab_mb_risswandler', count: 1, text: 'Trennt, was am Rand zusammengewachsen ist' },
      { t: 'lore', ids: ['lore_ab_02', 'lore_ab_12'], text: 'Findet Heddas und Corvins letzte Spuren' },
    ],
    rewards: { gold: 900, xp: 7000, soulShards: 60 },
    completeDialog: 'dlg_fenn_erstes_paar',
    completeFlags: ['story_erstes_paar_geehrt'],
  },
  {
    id: 'sq_ab_geleitlied',
    name: 'Das andere Lied',
    kind: 'side',
    giver: 'npc_selma',
    region: R,
    order: 3,
    requiresFlag: 'seal_6_restored',
    desc: 'Selma hat drei Bruchstücke eines Liedes, das älter ist als die Krone, und keines davon ist vollständig. Wer es ganz hören will, muss es dort suchen, wo die Altwesen ihre Toten hinbrachten.',
    objectives: [
      { t: 'lore', ids: ['lore_fw_09', 'lore_ab_08', 'lore_fi_09'], text: 'Tragt alle Strophen des Geleitlieds zusammen' },
    ],
    rewards: { gold: 1500, xp: 10000, soulShards: 80 },
    completeDialog: 'dlg_selma_geleitlied',
  },

  // ── Co-op ─────────────────────────────────────────────────────────────────
  {
    id: 'cq_ab_spiegel',
    name: 'Kein Spiegelbild',
    kind: 'coop',
    giver: 'npc_reva',
    region: R,
    order: 1,
    requiresFlag: 'exp_ab_exp2_done',
    desc: 'Reva hat gehört, was die Spiegelhalle aus zwei macht, die nur halten. Sie will sehen, dass ihr euch gegenseitig loslassen könnt, um schneller zu sein.',
    objectives: [{ t: 'expedition', region: R, underMinutes: 22, text: 'Schließt eine Expedition im Abgrund in unter 22 Minuten ab' }],
    rewards: { gold: 1000, xp: 8000, coopPoints: 1 },
    completeDialog: 'dlg_reva_spiegel',
  },

  // ── Bounties (board in the trophy hall) ───────────────────────────────────
  {
    id: 'bq_ab_nachbilder',
    name: 'Nachbilder',
    kind: 'bounty',
    giver: 'npc_fenn',
    region: R,
    repeatable: true,
    requiresFlag: 'region_abgrund_unlocked',
    desc: 'Im Abgrund schlägt manchmal ein Schatten von dort zu, wo eben noch der Partner stand. Fenn zahlt für jedes zerrissene Nachbild – und will wissen, ob es wirklich so aussieht wie er.',
    objectives: [{ t: 'kill', enemy: 'ab_nachbild', region: R, count: 12 }],
    rewards: { gold: 600, xp: 4000, materials: { mat_ab_rissgewebe: 2 } },
  },
  {
    id: 'bq_ab_schlepper',
    name: 'Kettenschlepper',
    kind: 'bounty',
    giver: 'npc_fenn',
    region: R,
    repeatable: true,
    requiresFlag: 'region_abgrund_unlocked',
    desc: 'Riesen ziehen Stücke der alten Ketten hinter sich her, als hätte man ihnen befohlen, sie irgendwohin zu bringen. Holt drei von ihnen von den Füßen, bevor sie einen weiteren Boden zum Einsturz bringen.',
    objectives: [{ t: 'kill', enemy: 'ab_kettenschlepper', region: R, count: 3 }],
    rewards: { gold: 700, xp: 4500, materials: { mat_ab_leerensplitter: 3 } },
  },
];

DB.quests.addAll(list);
