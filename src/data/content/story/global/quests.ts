/**
 * Global side, co-op and bounty quests (docs/STORY_BIBLE.md §9.1–§9.3, package `global`), plus additional global
 * quests for hub building, crafting, difficulty, synergy, revive and soul-act objectives. Building quests carry the
 * NPC's upgrade reaction as completeDialog (played at the giver on turn-in).
 */
import type { HubBuildingId, RegionId } from '../../../../shared/ids';
import { DB } from '../../../registry';
import type { QuestDef, QuestObjective } from '../../../types';

const REGION_CODES: Record<string, RegionId> = {
  fw: 'fluesterwald',
  al: 'aschelande',
  vr: 'versunkenes_reich',
  fk: 'frostkrone',
  vw: 'vergessene_wueste',
  ab: 'abgrund',
  fi: 'finsternis',
};

/** All NG+ fragments: two per region (lore_ng_<k>_01/02) + six world fragments. */
const NG_LORE: string[] = [
  ...Object.keys(REGION_CODES).flatMap((k) => [`lore_ng_${k}_01`, `lore_ng_${k}_02`]),
  'lore_ng_welt_01',
  'lore_ng_welt_02',
  'lore_ng_welt_03',
  'lore_ng_welt_04',
  'lore_ng_welt_05',
  'lore_ng_welt_06',
];

const HUB_NPCS: [string, string][] = [
  ['npc_brannok', 'Sprich mit Brannok in der Schmiede'],
  ['npc_ysolde', 'Sprich mit Ysolde im Alchemielabor'],
  ['npc_orrin', 'Sprich mit Orrin in der Artefaktkammer'],
  ['npc_selma', 'Sprich mit Selma in der Bibliothek'],
  ['npc_reva', 'Sprich mit Reva in der Trainingshalle'],
  ['npc_fenn', 'Sprich mit Fenn in der Trophäenhalle'],
  ['npc_ilm', 'Kehre zu Ilm ans Tor zurück'],
];

const quests: QuestDef[] = [
  // ── Story side quests (bible) ───────────────────────────────────────────────
  {
    id: 'sq_ankunft',
    name: 'Die Letzte Zuflucht',
    kind: 'side',
    giver: 'npc_ilm',
    order: 1,
    desc: 'Ihr seid im Ritualkreis erwacht, mit einem Atem für zwei und einem Ring aus Eisen am Finger. Die Zuflucht soll euch kennenlernen, bevor ihr hinausgeht – und ihr sie.',
    objectives: HUB_NPCS.map(([npc, text]): QuestObjective => ({ t: 'talk', npc, text })),
    rewards: { gold: 150, xp: 300, consumables: { potion_regen: 3 }, cosmetics: ['cos_banner_saumwacht'] },
    completeDialog: 'dlg_ilm_ankunft',
  },
  {
    id: 'sq_zuflucht_ausbau',
    name: 'Mauern, die bleiben',
    kind: 'side',
    giver: 'npc_brannok',
    requiresFlag: 'seal_1_restored',
    order: 40,
    desc: 'Siebenhundert Jahre lang hat die Zuflucht nur geflickt, was gerade hielt. Brannok will einmal erleben, dass etwas gebaut wird, um zu bleiben.',
    objectives: (['smith', 'alchemist', 'artifact', 'library', 'training', 'portal', 'trophy'] as HubBuildingId[]).map(
      (building): QuestObjective => ({ t: 'hub', building, level: 3 }),
    ),
    rewards: { gold: 2000, xp: 2500, characterPoints: 1, items: [{ rarity: 'epic' }], cosmetics: ['cos_tint_zufluchtsbronze'] },
    completeDialog: 'dlg_brannok_mauern',
  },
  {
    id: 'sq_bibliothek_luecken',
    name: 'Lücken',
    kind: 'side',
    giver: 'npc_selma',
    order: 41,
    desc: 'Eine Chronik mit Lücken ist eine Behauptung, sagt Selma. Bringt ihr, was draußen geschrieben, gemalt oder erinnert wurde, bis die Regale nicht mehr nach Staub klingen.',
    objectives: [{ t: 'lore', count: 40, text: 'Findet 40 Aufzeichnungen für die Bibliothek' }],
    rewards: { xp: 3000, talentPoints: 1, consumables: { scroll_erkenntnis: 2 } },
    completeDialog: 'dlg_selma_luecken',
  },
  {
    id: 'sq_dritter_weg',
    name: 'Der dritte Weg',
    kind: 'side',
    giver: 'npc_selma',
    requiresFlag: 'story_ilm_gestanden',
    order: 90,
    desc: 'Siebenhundert Jahre lang hat man die Schwelle gekettet. Selma hat in allem, was ihr gebracht habt, die Bauteile einer anderen Antwort gefunden – nicht ketten, sondern geleiten.',
    objectives: [
      { t: 'flag', flag: 'key_geleit', text: 'Die Zustimmung des Landes: ein Träger, den ihr gehen ließt' },
      { t: 'flag', flag: 'key_zeugin', text: 'Eine Zeugin, die frei ist zu gehen' },
      { t: 'flag', flag: 'key_vers', text: 'Die Worte des Geleitlieds' },
      { t: 'flag', flag: 'story_glied_geschmiedet', text: 'Das fehlende Glied, umgeschmiedet zum Schlussring' },
    ],
    completeFlags: ['durchlass_bereit'],
    rewards: { coopPoints: 1, xp: 6000, cosmetics: ['cos_glow_torfeuer'] },
    completeDialog: 'dlg_selma_dritter_weg',
  },
  {
    id: 'sq_ng_gedaechtnis',
    name: 'Das Gedächtnis der Schwelle',
    kind: 'side',
    giver: 'npc_fenn',
    requiresFlag: 'ngplus_unlocked',
    ngPlus: true,
    order: 100,
    desc: 'Die Länder erzählen sich noch einmal, diesmal aus der Sicht derer, die gewartet haben. Fenn will jedes Bruchstück, und eines, sagt er, kommt von ganz weit drüben.',
    objectives: [{ t: 'lore', ids: NG_LORE, text: 'Findet alle Erinnerungen der Ewigen Finsternis' }],
    completeFlags: ['story_ng_gedaechtnis'],
    rewards: { soulShards: 300, items: [{ rarity: 'legendary' }], cosmetics: ['cos_aura_ewige_finsternis'] },
    completeDialog: 'dlg_fenn_gedaechtnis',
  },

  // ── Building quests: one at level 3, one at level 5 per building ───────────
  ...buildingQuests(),

  // ── Crafting and difficulty ─────────────────────────────────────────────────
  {
    id: 'sq_handwerk',
    name: 'Eigene Arbeit',
    kind: 'side',
    giver: 'npc_brannok',
    requiresFlag: 'exp_fw_exp1_done',
    order: 20,
    desc: 'Bisher habt ihr getragen, was andere geschmiedet haben. Brannok findet, es wird Zeit, dass ihr wisst, was in einer Klinge steckt, bevor ihr sie in etwas hineinsteckt.',
    objectives: [{ t: 'craft', count: 10, text: 'Stellt zehn Gegenstände her' }],
    rewards: { gold: 300, xp: 800, materials: { mat_runenstaub: 10, mat_eisenschrott: 30 } },
    completeDialog: 'dlg_brannok_handwerk',
  },
  {
    id: 'sq_albtraum',
    name: 'Wo die Gegner lernen',
    kind: 'side',
    giver: 'npc_reva',
    requiresFlag: 'seal_3_restored',
    order: 50,
    desc: 'Draußen, sagt Reva, gibt es Gegenden, in denen die Finsternis aufgehört hat, nachsichtig zu sein. Wer dort zurückkommt, hat etwas gelernt, das sie nicht beibringen kann.',
    objectives: [{ t: 'expedition', minDifficulty: 2, text: 'Schließt eine Expedition auf „Albtraum“ oder höher ab' }],
    rewards: { gold: 1500, xp: 4000, items: [{ rarity: 'epic' }] },
    completeDialog: 'dlg_reva_albtraum',
  },
  {
    id: 'sq_verdammnis',
    name: 'Weiter, als ich je war',
    kind: 'side',
    giver: 'npc_reva',
    requiresQuest: 'sq_albtraum',
    order: 51,
    desc: 'Reva war Saumgängerin, zwanzig Jahre lang, und es gibt eine Tiefe, in die sie nie gegangen ist. Sie bittet nicht darum. Sie sagt nur, wo sie liegt.',
    objectives: [{ t: 'expedition', minDifficulty: 3, text: 'Schließt eine Expedition auf „Verdammnis“ oder höher ab' }],
    rewards: { gold: 3000, xp: 8000, characterPoints: 1, items: [{ rarity: 'legendary' }] },
    completeDialog: 'dlg_reva_verdammnis',
  },

  // ── Co-op quests (bible) ────────────────────────────────────────────────────
  {
    id: 'cq_erstes_band',
    name: 'Derselbe Atem',
    kind: 'coop',
    giver: 'npc_reva',
    order: 2,
    desc: 'Reva glaubt nichts, was sie nicht gesehen hat. Zeigt ihr, dass einer den anderen von der Schwelle zurückholen kann – und dass zwei Hände zugleich zuschlagen können.',
    objectives: [
      { t: 'soulAct', count: 1, text: 'Löst gemeinsam einen Seelenakt aus' },
      { t: 'revive', count: 1, text: 'Holt euren Partner einmal zurück' },
      { t: 'synergy', count: 3, text: 'Löst drei Koop-Synergien aus' },
    ],
    rewards: { coopPoints: 1, xp: 400, consumables: { potion_zwilling: 2 } },
    completeDialog: 'dlg_reva_erstes_band',
  },
  {
    id: 'cq_resonanz',
    name: 'Zugleich',
    kind: 'coop',
    giver: 'npc_reva',
    requiresQuest: 'cq_erstes_band',
    order: 3,
    desc: 'Einmal zugleich ist Glück, sagt Reva, zehnmal ist Übung. Erst danach fängt an, was sie ein Band nennt.',
    objectives: [{ t: 'soulAct', count: 25, text: 'Löst 25 Seelenakte aus' }],
    rewards: { coopPoints: 1, soulShards: 60, consumables: { elixir_seelenband: 2 } },
    completeDialog: 'dlg_reva_resonanz',
  },
  {
    id: 'cq_ohne_funken',
    name: 'Niemand fällt',
    kind: 'coop',
    giver: 'npc_ilm',
    requiresFlag: 'seal_1_restored',
    order: 30,
    desc: 'Jeder Seelenfunke, den Ilm euch mitgibt, ist ein Rest Wärme aus dem Torfeuer. Bringt sie ihm zurück, unverbraucht, und er wird euch ansehen, als hättet ihr ihm etwas geschenkt.',
    objectives: [{ t: 'expedition', count: 3, noDowns: true, text: 'Schließt drei Expeditionen ab, ohne dass einer von euch kampfunfähig wird' }],
    rewards: { coopPoints: 1, soulShards: 80, items: [{ rarity: 'epic' }] },
    completeDialog: 'dlg_ilm_ohne_funken',
  },

  // ── Additional co-op quests ─────────────────────────────────────────────────
  {
    id: 'cq_gleichklang',
    name: 'Zwei Hälften',
    kind: 'coop',
    giver: 'npc_fenn',
    requiresQuest: 'cq_erstes_band',
    order: 4,
    desc: 'Fenn will beschreiben, wie ihr kämpft, und findet die Worte nicht, weil er immer nur einen von euch ansieht. Gebt ihm genug Gelegenheit, beide zugleich zu sehen.',
    objectives: [{ t: 'synergy', count: 50, text: 'Löst 50 Koop-Synergien aus' }],
    rewards: { coopPoints: 1, xp: 2000, cosmetics: ['cos_trail_ineinander'] },
  },
  {
    id: 'cq_ueber_die_kante',
    name: 'Über die Kante',
    kind: 'coop',
    giver: 'npc_ysolde',
    requiresFlag: 'exp_fw_exp2_done',
    order: 5,
    desc: 'Ysolde misst nach jeder Rückkehr, was es kostet, einen Partner von der Schwelle zu ziehen. Ihr fehlen noch Werte, und sie verlangt sie mit derselben Ruhe, mit der sie Pulse zählt.',
    objectives: [{ t: 'revive', count: 15, text: 'Holt euch gegenseitig 15-mal zurück' }],
    rewards: { coopPoints: 1, consumables: { potion_regen: 3, potion_seele: 2 } },
  },
  {
    id: 'cq_seelenwuerfel',
    name: 'Das Band entscheidet',
    kind: 'coop',
    giver: 'npc_orrin',
    requiresFlag: 'exp_fw_exp1_done',
    order: 6,
    desc: 'Orrin schwört, dass irgendwo da draußen ein Altar mit einem Würfel aus Knochen steht, der Streit zwischen zwei Seelen schlichtet. Er will wissen, ob der Würfel ehrlich ist – unter uns.',
    objectives: [{ t: 'event', event: 'ev_any_seelenwuerfel', text: 'Findet den Seelenwürfel und würfelt' }],
    rewards: { soulShards: 40, materials: { mat_reliktsplitter: 3 } },
  },

  // ── Bounties (bible): board in the trophy hall from level 3 ─────────────────
  {
    id: 'bq_elitejagd',
    name: 'Elitejagd',
    kind: 'bounty',
    giver: 'npc_fenn',
    requiresFlag: 'seal_2_restored',
    repeatable: true,
    desc: 'Auf dem Brett hängt ein Zettel in Schönschrift: Die Stärksten unter den Hohlen und Bestien haben Namen verdient, sagt Fenn, und jemand muss sie eintragen.',
    objectives: [{ t: 'kill', elite: true, count: 10 }],
    rewards: { gold: 450, soulShards: 15, xp: 600 },
    completeDialog: 'dlg_fenn_kopfgeld',
  },
  {
    id: 'bq_siegelwaechter',
    name: 'Wächterjagd',
    kind: 'bounty',
    giver: 'npc_fenn',
    requiresFlag: 'seal_2_restored',
    repeatable: true,
    desc: 'Vor jedem Siegel stehen zwei Schlösser, und manche schließen sich wieder, wenn man ihnen den Rücken kehrt. Das Brett zahlt für jedes, das ihr noch einmal öffnet.',
    objectives: [{ t: 'kill', category: 'miniboss', count: 3 }],
    rewards: { gold: 700, soulShards: 25, materials: { mat_seelenessenz: 3 } },
    completeDialog: 'dlg_fenn_kopfgeld',
  },
  {
    id: 'bq_freie_expedition',
    name: 'Freie Expedition',
    kind: 'bounty',
    giver: 'npc_fenn',
    requiresFlag: 'seal_2_restored',
    repeatable: true,
    desc: 'Nicht jede Expedition gehört in ein Heldenlied. Diese hier gehört nur in eine Zeile – aber sie muss unter erschwerten Bedingungen geschrieben werden.',
    objectives: [{ t: 'expedition', minModifiers: 2, text: 'Schließt eine Expedition mit mindestens zwei Modifikatoren ab' }],
    rewards: { gold: 600, soulShards: 30, items: [{ rarity: 'rare' }] },
    completeDialog: 'dlg_fenn_kopfgeld',
  },

  // ── Additional bounties ─────────────────────────────────────────────────────
  {
    id: 'bq_hinter_der_wand',
    name: 'Hinter der Wand',
    kind: 'bounty',
    giver: 'npc_fenn',
    requiresFlag: 'seal_2_restored',
    repeatable: true,
    desc: 'Selma hat einen Zettel ans Brett geheftet, in ihrer Hand: Was hinter Mauern liegt, wurde dort hingelegt, und wer etwas versteckt, hatte einen Grund.',
    objectives: [{ t: 'room', roomType: 'secret', count: 2 }],
    rewards: { gold: 400, materials: { mat_reliktsplitter: 2 }, xp: 500 },
    completeDialog: 'dlg_fenn_kopfgeld',
  },
  {
    id: 'bq_reliktjagd',
    name: 'Für Grete',
    kind: 'bounty',
    giver: 'npc_fenn',
    requiresFlag: 'seal_2_restored',
    repeatable: true,
    desc: 'Orrin hat Fenn einen Zettel diktiert und darauf bestanden, dass er „für Grete“ überschrieben wird. Wer wertvolle Stücke aus der Finsternis bringt, wird bezahlt – sagen wir, ordentlich.',
    objectives: [{ t: 'loot', rarity: 'epic', count: 3 }],
    rewards: { gold: 500, soulShards: 20, materials: { mat_reliktsplitter: 4 } },
    completeDialog: 'dlg_fenn_kopfgeld',
  },
];

function buildingQuests(): QuestDef[] {
  // [building, giver, npcShort, lvl3 flag, lvl3 name, lvl3 desc, lvl5 flag, lvl5 name, lvl5 desc]
  const rows: [HubBuildingId, string, string, string, string, string, string, string, string][] = [
    [
      'smith', 'npc_brannok', 'brannok',
      'seal_1_restored', 'Runen im Stahl',
      'Brannok traut Runen nicht, aber er traut noch weniger Stahl, der allein gegen das hält, was ihr da draußen trefft. Baut die Schmiede zur Runenschmiede aus.',
      'seal_5_restored', 'Ein Funke der alten Sonne',
      'Es gibt Feuer, das heißer brennt als jede Esse, und ein Funke davon steckt in dem, was ihr von draußen mitbringt. Baut die Schmiede zur Sonnenesse aus.',
    ],
    [
      'alchemist', 'npc_ysolde', 'ysolde',
      'seal_1_restored', 'Glas, das nicht springt',
      'Ysoldes Labor ist eine Küche mit zu vielen Flaschen. Baut es zum Laboratorium aus, damit sie messen kann, was sie bisher nur vermutet.',
      'seal_5_restored', 'Das Große Werk',
      'Es gibt einen Ort, von dem Ysoldes Lehrerin sprach wie von einem Gerücht. Baut das Labor aus, bis Ysolde dort steht.',
    ],
    [
      'artifact', 'npc_orrin', 'orrin',
      'seal_2_restored', 'Damit sie einander hören',
      'Orrin behauptet, seine Stücke seien einsam. Baut die Artefaktkammer zur Resonanzkammer aus, und er beweist es euch.',
      'seal_6_restored', 'Ein Platz ganz hinten',
      'Orrin will einen Raum, in dem etwas liegen darf, das er nicht behalten wird. Baut die Artefaktkammer zur Kammer der Krone aus.',
    ],
    [
      'library', 'npc_selma', 'selma',
      'seal_1_restored', 'Ein Archiv der Augenblicke',
      'Was ihr gesehen habt, verblasst schneller als das, was ihr gelesen habt. Baut die Bibliothek zum Archiv der Schwächen aus, damit Selma beides aufbewahren kann.',
      'seal_6_restored', 'Der verbotene Flügel',
      'Manche Schriften gehören in einen Raum, den niemand betritt, der nicht muss. Baut Selma den Verbotenen Flügel.',
    ],
    [
      'training', 'npc_reva', 'reva',
      'seal_1_restored', 'Echtes Blut',
      'Strohpuppen fallen nicht zurück, sagt Reva. Baut die Trainingshalle zur Kampfgrube aus, damit ihr gegen etwas übt, das sich wehrt.',
      'seal_5_restored', 'Halle der Echos',
      'Was ihr besiegt habt, lebt in der Halle als Schatten weiter, wenn ihr es zulasst. Baut die Trainingshalle zur Halle der Echos aus.',
    ],
    [
      'portal', 'npc_ilm', 'ilm',
      'seal_2_restored', 'Ein dritter Funke',
      'Das Torfeuer gibt mehr her, wenn man das Tor stärkt. Baut das Expeditionsportal zum Seelentor aus.',
      'ngplus_unlocked', 'Tor der Finsternis',
      'Hinter dem Tor liegt jetzt etwas, das sich erinnert. Baut das Expeditionsportal zum Tor der Finsternis aus.',
    ],
    [
      'trophy', 'npc_fenn', 'fenn',
      'seal_2_restored', 'Ein Brett für Kopfgelder',
      'Fenn will ein Brett, an dem Aufträge hängen, und hat die Zettel schon geschrieben. Baut die Trophäenhalle bis zum Kopfgeldbrett aus.',
      'seal_7_restored', 'Halle der Ewigkeit',
      'Fenn hat einen Namen für die letzte Halle, den Selma ihm ausgeredet hat. Baut die Trophäenhalle zur Halle der Ewigkeit aus.',
    ],
  ];
  const out: QuestDef[] = [];
  rows.forEach(([building, giver, short, f3, n3, d3, f5, n5, d5], i) => {
    out.push({
      id: `sq_ausbau_${building}_3`,
      name: n3,
      kind: 'side',
      giver,
      requiresFlag: f3,
      order: 60 + i * 2,
      desc: d3,
      objectives: [{ t: 'hub', building, level: 3 }],
      rewards: { gold: 600, xp: 1200, soulShards: 20 },
      completeDialog: `dlg_${short}_ausbau_3`,
    });
    const q5: QuestDef = {
      id: `sq_ausbau_${building}_5`,
      name: n5,
      kind: 'side',
      giver,
      requiresFlag: f5,
      order: 61 + i * 2,
      desc: d5,
      objectives: [{ t: 'hub', building, level: 5 }],
      rewards: { gold: 2500, xp: 5000, soulShards: 80, items: [{ rarity: 'legendary' }] },
      completeDialog: `dlg_${short}_ausbau_5`,
      requiresQuest: `sq_ausbau_${building}_3`,
    };
    if (building === 'portal') q5.ngPlus = true;
    out.push(q5);
  });
  return out;
}

DB.quests.addAll(quests);
