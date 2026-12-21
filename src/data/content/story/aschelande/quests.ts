/**
 * Chapter II – Aschelande: main quests mq_al_1..3, side quests sq_al_*, co-op quest cq_al_loeschkette and the
 * bounties bq_al_* (docs/STORY_BIBLE.md §5, §9). Enemy ids from docs/REGION_BRIEFS.md §2.3/2.4.
 */
import { DB } from '../../../registry';
import type { QuestDef } from '../../../types';

const quests: QuestDef[] = [
  // ── Main ──────────────────────────────────────────────────────────────────
  {
    id: 'mq_al_1',
    name: 'Die Zählung',
    kind: 'main',
    giver: 'npc_brannok',
    region: 'aschelande',
    order: 4,
    requiresFlag: 'region_aschelande_unlocked',
    desc: 'Hinter dem Saum der Glutmark liegt ein graues Feld, auf dem Schwertgriffe stehen wie Saat. Irgendwo dort ruft eine Stimme Zahlen, und das zweite Siegel glimmt unruhig.',
    objectives: [
      { t: 'expedition', expedition: 'al_exp1', text: 'Überquert das Aschefeld der Zehntausend (Expedition „Das Aschefeld“).' },
      { t: 'kill', enemy: 'al_mb_schlackenbestie', count: 1, text: 'Bezwingt die Schlackenbestie auf Halde Ost.' },
      { t: 'talk', npc: 'npc_brannok', text: 'Bringt Brannok das Kettenglied aus der Schlacke.' },
    ],
    rewards: { gold: 450, xp: 1600, materials: { mat_al_gluterz: 4 } },
    completeDialog: 'dlg_brannok_al_kettenglied',
  },
  {
    id: 'mq_al_2',
    name: 'Sieben Formen',
    kind: 'main',
    giver: 'npc_selma',
    region: 'aschelande',
    order: 5,
    requiresQuest: 'mq_al_1',
    desc: 'Kette schmiedet man, sagt Brannok – wer sie gießt, braucht Formen, so groß wie ein Haus. Unter den Glutwerken liegt die Kettenschmiede, und irgendwer hat dort ein Blatt unter Glas zurückgelassen.',
    objectives: [
      { t: 'expedition', expedition: 'al_exp2', text: 'Steigt durch die Glutwerke hinab bis zur Kettenschmiede (Expedition „Die Kettenschmiede“).' },
      { t: 'kill', enemy: 'al_mb_aschepriester', count: 1, text: 'Bezwingt Aschepriester Vorn in der Kapelle der Kettenschmiede.' },
      { t: 'lore', ids: ['lore_al_02'], text: 'Lest den Gussauftrag der Krone.' },
      { t: 'talk', npc: 'npc_selma', text: 'Bringt Selma eine Abschrift des Gussauftrags.' },
    ],
    rewards: { gold: 600, xp: 2200, materials: { mat_al_gluterz: 2, mat_al_obsidiansplitter: 2 }, talentPoints: 1 },
    completeDialog: 'dlg_selma_al_gussauftrag',
  },
  {
    id: 'mq_al_3',
    name: 'Das Siegel der Glut',
    kind: 'main',
    giver: 'npc_ilm',
    region: 'aschelande',
    order: 6,
    requiresQuest: 'mq_al_2',
    desc: 'In der Scheiterfeste brennt seit siebenhundert Jahren ein Feuer, und davor steht ein Heer an. Der Mann, der die Nummern ruft, steht zwischen euch und dem Siegel der Glut – und hat keinen Befehl, aufzuhören.',
    objectives: [
      { t: 'expedition', expedition: 'al_exp3', text: 'Dringt in die Scheiterfeste ein (Expedition „Das Siegel der Glut“).' },
      { t: 'boss', boss: 'boss_malgrath', text: 'Stellt Malgrath, den Flammenfürsten.' },
      { t: 'talk', npc: 'npc_ilm', text: 'Kehrt zu Ilm ans Tor zurück.' },
    ],
    rewards: {
      gold: 900,
      xp: 3000,
      materials: { mat_al_obsidiansplitter: 4 },
      characterPoints: 1,
      coopPoints: 1,
      items: [{ rarity: 'epic', kind: 'weapon' }],
      lore: ['lore_boss_malgrath'],
      cosmetics: ['cos_title_rekrut'],
    },
    completeFlags: ['seal_2_restored', 'region_versunkenes_reich_unlocked', 'boss_malgrath_dead'],
  },

  // ── Side ──────────────────────────────────────────────────────────────────
  {
    id: 'sq_al_marens_bitte',
    name: 'Was eine Halbe braucht',
    kind: 'side',
    giver: 'npc_maren',
    region: 'aschelande',
    order: 10,
    requiresFlag: 'decision_maren_verschweigen',
    desc: 'Maren fragt nicht zweimal, also tut sie es auch kein erstes Mal richtig. Bei den Kühltrögen östlich der Glutwerke hat sie ein Lager, und dort fehlt alles, was man zum Weitergehen braucht.',
    objectives: [
      { t: 'craft', count: 3, text: 'Stellt in der Zuflucht drei Dinge her, die man im Feld brauchen kann.' },
      { t: 'event', event: 'ev_al_marens_versteck', text: 'Findet Marens Versteck in den Aschelanden.' },
    ],
    rewards: { gold: 300, xp: 1400, soulShards: 30, consumables: { potion_regen: 2 } },
  },
  {
    id: 'sq_al_heerliste',
    name: 'Zehntausend Namen',
    kind: 'side',
    giver: 'npc_fenn',
    region: 'aschelande',
    order: 11,
    requiresFlag: 'exp_al_exp1_done',
    desc: 'Fenn will über die Glutmark schreiben und kommt über die erste Zeile nicht hinaus, weil vor jedem Sieg neuntausend Namen stehen. Bringt ihm die Namen – nicht alle, aber die, an denen man nicht vorbeikommt.',
    objectives: [
      { t: 'lore', ids: ['lore_al_01', 'lore_al_04', 'lore_al_12'], text: 'Findet die Heerliste, den Brief des Trommlers und die Ritzungen der Letzten in der Reihe.' },
    ],
    rewards: { gold: 250, xp: 1500, cosmetics: ['cos_trail_asche'] },
    completeDialog: 'dlg_fenn_al_heerliste',
    completeFlags: ['story_heerliste'],
  },
  {
    id: 'sq_al_schmiedezeichen',
    name: 'Meister Branns Hammer',
    kind: 'side',
    giver: 'npc_brannok',
    region: 'aschelande',
    order: 12,
    requiresFlag: 'seal_2_restored',
    desc: 'Hammer im Ring, drei Kerben: Das Zeichen auf Brannoks Amboss steht auch in den Gussformen der Sieben Ketten. Er will wissen, wessen Hand es eingeschlagen hat, und fragt nicht, ob er die Antwort haben will.',
    objectives: [
      { t: 'kill', elite: true, region: 'aschelande', count: 5, text: 'Besiegt fünf Elitegegner in den Aschelanden – sie tragen Werkzeug aus den Glutwerken.' },
      { t: 'lore', ids: ['lore_al_07'], text: 'Findet die Zunftrolle der Glutwerke mit den Meisterzeichen.' },
    ],
    rewards: { gold: 500, xp: 2000, materials: { mat_al_gluterz: 6 }, items: [{ rarity: 'rare', kind: 'weapon' }] },
    completeDialog: 'dlg_brannok_al_schmiedezeichen',
  },

  // ── Co-op ─────────────────────────────────────────────────────────────────
  {
    id: 'cq_al_loeschkette',
    name: 'Löschkette',
    kind: 'coop',
    giver: 'npc_brannok',
    region: 'aschelande',
    order: 20,
    requiresFlag: 'region_aschelande_unlocked',
    desc: 'Eine Löschkette hält nur, solange keiner den Eimer fallen lässt, sagt Brannok. In der Glutmark lernt man das schnell oder gar nicht.',
    objectives: [{ t: 'synergy', count: 15, text: 'Löst gemeinsam 15 Koop-Synergien aus, am besten dort, wo es brennt: in den Aschelanden.' }],
    rewards: { xp: 1500, coopPoints: 1, materials: { mat_al_obsidiansplitter: 5 } },
  },

  // ── Bounties (Fenn's board, repeatable) ───────────────────────────────────
  {
    id: 'bq_al_zunder',
    name: 'Zunder',
    kind: 'bounty',
    giver: 'npc_fenn',
    region: 'aschelande',
    order: 30,
    repeatable: true,
    desc: 'Die Zunderträger laufen mit brennender Lunte auf alles zu, was sich bewegt – ihr letzter Handgriff, siebenhundert Jahre lang wiederholt. Je weniger von ihnen laufen, desto weniger Feuer muss man austreten.',
    objectives: [{ t: 'kill', enemy: 'al_zundertraeger', region: 'aschelande', count: 12, text: 'Besiegt 12 Zunderträger.' }],
    rewards: { gold: 250, xp: 800, materials: { mat_al_gluterz: 2 } },
  },
  {
    id: 'bq_al_koloss',
    name: 'Magma',
    kind: 'bounty',
    giver: 'npc_fenn',
    region: 'aschelande',
    order: 31,
    repeatable: true,
    desc: 'Magmakolosse reißen Brücken ein und hinterlassen Lava, wo vorher Weg war. Die Saumgänger zahlen für jeden, der nicht mehr steht.',
    objectives: [{ t: 'kill', enemy: 'al_magmakoloss', region: 'aschelande', count: 3, text: 'Besiegt 3 Magmakolosse.' }],
    rewards: { gold: 400, xp: 1200, materials: { mat_al_obsidiansplitter: 3 } },
  },
];

DB.quests.addAll(quests);
