/**
 * Chapter III – quests: main chain mq_vr_1..3, side quests sq_vr_*, co-op quest cq_vr_schleusen and the bounties
 * bq_vr_* (STORY_BIBLE §5, §9.1–9.3). Reward frame per §0.4.
 */
import { DB } from '../../../registry';
import type { QuestDef } from '../../../types';

const R = 'versunkenes_reich' as const;

const Q: QuestDef[] = [
  // ── Main chain ───────────────────────────────────────────────────────────
  {
    id: 'mq_vr_1',
    name: 'Die Glocken unter Wasser',
    kind: 'main',
    giver: 'npc_ilm',
    region: R,
    order: 7,
    requiresFlag: 'region_versunkenes_reich_unlocked',
    desc: 'Tiefenhall, der Krönungssitz am Kronsee, liegt bis zu den Dächern unter stillem Wasser, und unter Wasser läuten Glocken. Öffnet über die Kronschleusen einen Weg in die ertrunkene Residenz.',
    objectives: [
      { t: 'expedition', expedition: 'vr_exp1', text: 'Schließt die Expedition „Die Kronschleusen“ ab' },
      { t: 'kill', enemy: 'vr_mb_gezeitenwaechter', count: 1, text: 'Bringt den Gezeitenwächter zum Stillstand' },
      { t: 'talk', npc: 'npc_orrin', text: 'Berichtet Orrin vom Sonnenglas unter dem See' },
    ],
    rewards: { gold: 900, xp: 2400, materials: { mat_vr_tiefenperle: 4 } },
  },
  {
    id: 'mq_vr_2',
    name: 'Der ertrunkene Hof',
    kind: 'main',
    giver: 'npc_ilm',
    region: R,
    order: 8,
    requiresQuest: 'mq_vr_1',
    desc: 'In den Hofgärten verneigt sich der Hofstaat noch immer in der Strömung, und vor der Thronhalle hält jemand Wache, der niemanden vorlässt. Findet heraus, was der König befohlen hat.',
    objectives: [
      { t: 'expedition', expedition: 'vr_exp2', text: 'Schließt die Expedition „Der ertrunkene Hof“ ab' },
      { t: 'kill', enemy: 'vr_mb_ertrunkene_hofdame', count: 1, text: 'Überwindet Dame Irmeline im Vorsaal' },
      { t: 'lore', ids: ['lore_vr_06'], text: 'Lest den Brief an die Sieben' },
    ],
    rewards: { gold: 1100, xp: 3000, materials: { mat_vr_tiefenperle: 4, mat_vr_korallenstahl: 2 }, talentPoints: 1 },
  },
  {
    id: 'mq_vr_3',
    name: 'Das Siegel der Krone',
    kind: 'main',
    giver: 'npc_ilm',
    region: R,
    order: 9,
    requiresQuest: 'mq_vr_2',
    desc: 'Der König hält Audienz, und das Wasser steht hoch. Tretet vor den Thron von Tiefenhall und tragt das dritte Siegel.',
    objectives: [
      { t: 'expedition', expedition: 'vr_exp3', text: 'Schließt die Expedition „Das Siegel der Krone“ ab' },
      { t: 'boss', boss: 'boss_letzter_koenig', text: 'Beendet die Audienz des letzten Königs' },
      { t: 'talk', npc: 'npc_selma', text: 'Sprecht mit Selma über das, was die Chronik verschweigt' },
    ],
    rewards: {
      gold: 1600,
      xp: 4200,
      materials: { mat_vr_korallenstahl: 4 },
      characterPoints: 1,
      coopPoints: 1,
      items: [{ rarity: 'epic' }],
      lore: ['lore_boss_letzter_koenig'],
      cosmetics: ['cos_title_bittsteller'],
    },
    completeFlags: ['seal_3_restored', 'region_frostkrone_unlocked', 'boss_letzter_koenig_dead'],
  },

  // ── Side quests ──────────────────────────────────────────────────────────
  {
    id: 'sq_vr_ausruferrolle',
    name: 'Der letzte Erlass',
    kind: 'side',
    giver: 'npc_emmerich',
    region: R,
    requiresFlag: 'decision_herold_dienst',
    desc: 'Emmerich hat einen Erlass nie zu Ende gerufen, und es lässt ihn nicht los. Irgendwo in den Kronschleusen liegt seine Ausruferrolle.',
    objectives: [
      { t: 'lore', ids: ['lore_vr_08'], text: 'Findet Emmerichs Ausruferrolle' },
      { t: 'room', roomType: 'event', region: R, count: 2, text: 'Geht im versunkenen Königreich zwei Ereignissen nach – irgendwo hallt der Erlass noch' },
    ],
    rewards: { gold: 500, xp: 1500, materials: { mat_vr_korallenstahl: 2 } },
    completeDialog: 'dlg_emmerich_letzter_erlass',
  },
  {
    id: 'sq_vr_irmelines_gebet',
    name: 'Für das Kind',
    kind: 'side',
    giver: 'npc_selma',
    region: R,
    requiresFlag: 'exp_vr_exp1_done',
    desc: 'Selma will wissen, wer die Frau war, die vor der Thronhalle Wache hält. Eine Amme hinterlässt keine Akten – nur ein Gebetbuch und ein Lied.',
    objectives: [
      { t: 'lore', ids: ['lore_vr_07'], text: 'Findet Irmelines Gebetbuch' },
      { t: 'event', event: 'ev_vr_spieluhr', text: 'Findet die Spieluhr im Kinderzimmer' },
    ],
    rewards: { gold: 500, xp: 1600, items: [{ rarity: 'rare', kind: 'amulet' }] },
    completeDialog: 'dlg_selma_irmeline',
  },
  {
    id: 'sq_vr_sonnenglas',
    name: 'Licht auf Vorrat',
    kind: 'side',
    giver: 'npc_orrin',
    region: R,
    requiresFlag: 'exp_vr_exp1_done',
    desc: 'Orrin will Sonnenglas, und die Laternenquallen tragen es als Glocke. Für die Kammer, sagt er. Nicht für sich.',
    objectives: [
      { t: 'kill', enemy: 'vr_laternenqualle', count: 12, text: 'Erbeutet Sonnenglasglocken von Laternenquallen' },
      { t: 'hub', building: 'artifact', level: 3, text: 'Baut die Artefaktkammer zur Resonanzkammer aus (Tiefenperlen)' },
    ],
    rewards: { gold: 400, xp: 1400, materials: { mat_reliktsplitter: 3, mat_vr_tiefenperle: 3 } },
    completeDialog: 'dlg_orrin_sonnenglas',
  },

  // ── Co-op ────────────────────────────────────────────────────────────────
  {
    id: 'cq_vr_schleusen',
    name: 'Zwei Räder',
    kind: 'coop',
    giver: 'npc_orrin',
    region: R,
    requiresFlag: 'region_versunkenes_reich_unlocked',
    desc: 'Jede Schleuse in Tiefenhall hat zwei Räder, und keines dreht sich allein. Geht einmal durch das versunkene Königreich, ohne dass einer von euch fällt.',
    objectives: [
      { t: 'expedition', region: R, noDowns: true, count: 1, text: 'Schließt eine Expedition im versunkenen Königreich ab, ohne kampfunfähig zu werden' },
    ],
    rewards: { gold: 600, xp: 1500, coopPoints: 1 },
  },

  // ── Bounties ─────────────────────────────────────────────────────────────
  {
    id: 'bq_vr_harpuniere',
    name: 'Harpunen',
    kind: 'bounty',
    giver: 'npc_fenn',
    region: R,
    repeatable: true,
    requiresFlag: 'region_versunkenes_reich_unlocked',
    desc: 'Die Harpuniere ziehen alles zu sich heran, was sich bewegt. Kappt ihre Seile.',
    objectives: [{ t: 'kill', enemy: 'vr_harpunier', count: 20, text: 'Besiegt Harpuniere' }],
    rewards: { gold: 350, xp: 900, materials: { mat_vr_tiefenperle: 3 } },
  },
  {
    id: 'bq_vr_koloss',
    name: 'Korallen',
    kind: 'bounty',
    giver: 'npc_fenn',
    region: R,
    repeatable: true,
    requiresFlag: 'region_versunkenes_reich_unlocked',
    desc: 'Die Bronzestatuen der Hofgärten sind unter den Korallen aufgestanden. Legt sie wieder hin.',
    objectives: [{ t: 'kill', enemy: 'vr_korallenkoloss', count: 3, text: 'Besiegt Korallenkolosse' }],
    rewards: { gold: 450, xp: 1100, materials: { mat_vr_korallenstahl: 3 } },
  },
];

DB.quests.addAll(Q);

export const VR_QUESTS = Q;
