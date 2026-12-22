/**
 * Chapter IV – Frostkrone: main quests mq_fk_1..3 and the region's side / co-op / bounty quests
 * (STORY_BIBLE §5, §9.1–9.3). Reward frame: STORY_BIBLE §0.4 (values are balancing placeholders; class xp curve
 * at level ~28 is ≈ 10 700 xp per level).
 */
import { DB } from '../../../registry';
import type { QuestDef } from '../../../types';

const R = 'frostkrone' as const;

const defs: QuestDef[] = [
  // ── Main quests ────────────────────────────────────────────────────────────
  {
    id: 'mq_fk_1',
    name: 'Marens Spur',
    kind: 'main',
    giver: 'npc_ilm',
    region: R,
    order: 10,
    requiresFlag: 'region_frostkrone_unlocked',
    desc: 'Über den Nordpass führt eine einzelne Spur nach Hochfirn, und der Schnee darüber bleibt in der Luft stehen. Folgt ihr bis vor das Tor der Feste und findet heraus, wer dort Wache liegt.',
    objectives: [
      { t: 'expedition', expedition: 'fk_exp1', text: 'Schließt die Expedition „Der Nordpass“ ab.' },
      { t: 'kill', enemy: 'fk_mb_frostwyrm', count: 1, text: 'Bezwingt den Frostwyrm vor dem Tor von Hochfirn.' },
      { t: 'talk', npc: 'npc_ysolde', text: 'Lasst euch von Ysolde untersuchen.' },
    ],
    rewards: {
      gold: 1200,
      xp: 5000,
      materials: { mat_fk_ewigeis: 4 },
      lore: ['lore_akte_frostwyrm'],
    },
  },
  {
    id: 'mq_fk_2',
    name: 'Hochfirn',
    kind: 'main',
    giver: 'npc_ilm',
    region: R,
    order: 11,
    requiresQuest: 'mq_fk_1',
    desc: 'In den Sälen der Feste summt jemand, seit siebenhundert Jahren dieselben zwei Strophen. Geht durch Hochfirn bis in die Galerie der Gefrorenen und an ihrer Wache vorbei.',
    objectives: [
      { t: 'expedition', expedition: 'fk_exp2', text: 'Schließt die Expedition „Hochfirn“ ab.' },
      { t: 'kill', enemy: 'fk_mb_eisgardist', count: 1, text: 'Bezwingt Hauptmann Tjark in der Galerie der Gefrorenen.' },
      { t: 'lore', ids: ['lore_fk_10'], text: 'Findet die Erinnerung an Joss.' },
    ],
    rewards: {
      gold: 1600,
      xp: 6500,
      materials: { mat_fk_ewigeis: 4, mat_fk_wyrmschuppe: 1 },
      talentPoints: 1,
      lore: ['lore_akte_eisgardist'],
    },
  },
  {
    id: 'mq_fk_3',
    name: 'Das Siegel der Stille',
    kind: 'main',
    giver: 'npc_ilm',
    region: R,
    order: 12,
    requiresQuest: 'mq_fk_2',
    desc: 'Hinter der Tür, die von innen zugefroren ist, hält eine Königin den Atem der Welt an. Betretet die Stille Halle und tragt das vierte Siegel nach Hause.',
    objectives: [
      { t: 'expedition', expedition: 'fk_exp3', text: 'Schließt die Expedition „Das Siegel der Stille“ ab.' },
      { t: 'boss', boss: 'boss_ylvara', text: 'Stellt euch Ylvara in der Stillen Halle.' },
      { t: 'talk', npc: 'npc_ilm', text: 'Kehrt zu Ilm ans Tor zurück.' },
    ],
    rewards: {
      gold: 2600,
      xp: 9000,
      materials: { mat_fk_ewigeis: 6, mat_fk_wyrmschuppe: 2 },
      talentPoints: 1,
      characterPoints: 1,
      coopPoints: 1,
      items: [{ rarity: 'legendary' }],
      lore: ['lore_boss_ylvara'],
      cosmetics: ['cos_title_tauende'],
    },
    completeFlags: ['seal_4_restored', 'region_vergessene_wueste_unlocked', 'boss_ylvara_dead'],
  },

  // ── Side quests ───────────────────────────────────────────────────────────
  {
    id: 'sq_ysolde_fieber',
    name: 'Befund',
    kind: 'side',
    giver: 'npc_ysolde',
    region: R,
    requiresFlag: 'story_ysolde_fieber',
    desc: 'Ysolde hat das Graue Fieber und schreibt ihren eigenen Verlauf mit. Sie bittet um etwas aus der Frostkrone, das seit siebenhundert Jahren nicht vergangen ist.',
    objectives: [
      { t: 'flag', flag: 'story_tauherz', text: 'Findet etwas, das nicht vergeht.' },
      { t: 'talk', npc: 'npc_ysolde', text: 'Bringt es Ysolde.' },
    ],
    rewards: { gold: 600, xp: 3500, consumables: { potion_regen: 2 } },
  },
  {
    id: 'sq_fk_joss_brief',
    name: 'Nicht abgeschickt',
    kind: 'side',
    giver: 'npc_maren',
    region: R,
    requiresFlag: 'story_joss_gefunden',
    desc: 'Joss hat Maren einen Brief geschrieben und nie abgeschickt; er steckt noch irgendwo in der Galerie der Gefrorenen. Sie hat nie danach gesucht, und sie wird es auch nicht. Aber sie steht jetzt vor dem Tor der Zuflucht und wartet.',
    objectives: [
      { t: 'lore', ids: ['lore_fk_06'], text: 'Findet Joss’ Brief in Hochfirn.' },
      { t: 'talk', npc: 'npc_maren', text: 'Sprecht mit Maren vor dem Tor der Zuflucht.' },
    ],
    rewards: { gold: 500, xp: 3500, soulShards: 25 },
    completeDialog: 'dlg_maren_brief',
    completeFlags: ['story_maren_brief'],
  },
  {
    id: 'sq_fk_gefrorener_zug',
    name: 'Drei Laternen',
    kind: 'side',
    giver: 'npc_reva',
    region: R,
    requiresFlag: 'exp_fk_exp1_done',
    desc: 'Der Trauerzug auf dem Höhenweg steht seit siebenhundert Jahren im Dunkeln, und Reva findet, das ist lange genug. Entzündet seine Laternen und sammelt an den Schreinen der Frostkrone genug Licht für den Rückweg.',
    objectives: [
      { t: 'event', event: 'ev_fk_gefrorener_zug', text: 'Entzündet die drei Laternen des Gefrorenen Zugs.' },
      { t: 'room', roomType: 'shrine', region: R, count: 3, text: 'Sucht drei Schreine in der Frostkrone auf.' },
    ],
    rewards: { gold: 700, xp: 4000, materials: { mat_fk_ewigeis: 3 }, items: [{ rarity: 'rare' }] },
  },

  // ── Co-op quest ───────────────────────────────────────────────────────────
  {
    id: 'cq_fk_waermen',
    name: 'Einander wärmen',
    kind: 'coop',
    giver: 'npc_ysolde',
    region: R,
    requiresFlag: 'region_frostkrone_unlocked',
    desc: 'Ysolde hat gemessen: Wer einen Gefallenen zurückholt, gibt ihm von der eigenen Wärme ab, und beide sind danach gleich kalt. Sie will wissen, ob das Band dabei dünner wird oder dichter.',
    objectives: [{ t: 'revive', count: 5, text: 'Holt einander fünfmal zurück.' }],
    rewards: { xp: 3000, soulShards: 30, coopPoints: 1, consumables: { potion_zwilling: 2 } },
  },

  // ── Bounties (board in the trophy hall) ───────────────────────────────────
  {
    id: 'bq_fk_garde',
    name: 'Die Eisgarde',
    kind: 'bounty',
    giver: 'npc_fenn',
    region: R,
    repeatable: true,
    requiresFlag: 'region_frostkrone_unlocked',
    desc: 'Die Hohlen der Hochfirner Garde gehen noch immer Streife, mit bereiften Schwertern und ohne Ablösung. Fenn hat für jede abgelöste Wache einen Strich vorgesehen.',
    objectives: [{ t: 'kill', enemy: 'fk_reifklinge', count: 25, text: 'Besiegt 25 Reifklingen.' }],
    rewards: { gold: 700, xp: 2500, materials: { mat_fk_ewigeis: 2 } },
  },
  {
    id: 'bq_fk_hauer',
    name: 'Gletscherhauer',
    kind: 'bounty',
    giver: 'npc_fenn',
    region: R,
    repeatable: true,
    requiresFlag: 'region_frostkrone_unlocked',
    desc: 'Auf den Gletschern laufen Tiere aus Eis und Stahl, groß wie Häuser, und brechen den Weg unter sich weg. Drei davon, sagt Fenn, und die Passstraße ist für eine Weile wieder eine Straße.',
    objectives: [{ t: 'kill', enemy: 'fk_gletscherhauer', count: 3, text: 'Besiegt drei Gletscherhauer.' }],
    rewards: { gold: 900, xp: 3000, materials: { mat_fk_wyrmschuppe: 1 }, items: [{ rarity: 'rare' }] },
  },
];

DB.quests.addAll(defs);

export const FK_QUEST_IDS: readonly string[] = defs.map((d) => d.id);
