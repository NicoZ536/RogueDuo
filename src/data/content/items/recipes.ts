/**
 * Crafting recipes for Schmied ('smith'), Alchemistin ('alchemist') and Artefaktmeister ('artifact').
 * `requiresLevel` is the hub building level; the meta layer additionally checks the building's feature keys
 * (see src/data/content/hub/config.ts).
 */
import type { HubBuildingId, ItemKind, Rarity } from '../../../shared/ids';
import { DB } from '../../registry';
import type { RecipeDef } from '../../types';

type Mats = Record<string, number>;
const list: RecipeDef[] = [];
function rc(id: string, name: string, building: HubBuildingId, level: number, gold: number, materials: Mats, output: RecipeDef['output'], desc?: string, requiresFlag?: string): void {
  const def: RecipeDef = { id: `rc_${id}`, name, building, requiresLevel: level, cost: { gold, materials }, output };
  if (desc) def.desc = desc;
  if (requiresFlag) def.requiresFlag = requiresFlag;
  list.push(def);
}

// ── Schmied: equipment by slot and rarity ────────────────────────────────────
const KIND_NAMES: Record<Exclude<ItemKind, 'artifact'>, string> = {
  weapon: 'Waffe', helm: 'Helm', armor: 'Rüstung', gloves: 'Handschuhe', boots: 'Stiefel', amulet: 'Amulett', ring: 'Ring',
};
const RARITY_ADJ: Partial<Record<Rarity, string>> = { uncommon: 'Ungewöhnlich', rare: 'Selten', epic: 'Episch' };
const TIERS: { rarity: Rarity; level: number; gold: number; mats: Mats; jewelry: boolean }[] = [
  { rarity: 'uncommon', level: 1, gold: 120, mats: { mat_eisenschrott: 8 }, jewelry: false },
  { rarity: 'rare', level: 2, gold: 400, mats: { mat_eisenschrott: 12, mat_runenstaub: 6 }, jewelry: true },
  { rarity: 'epic', level: 4, gold: 1500, mats: { mat_runenstaub: 12, mat_seelenessenz: 8, mat_schattenkristall: 1 }, jewelry: true },
];
for (const tier of TIERS) {
  for (const kind of Object.keys(KIND_NAMES) as Exclude<ItemKind, 'artifact'>[]) {
    const isJewelry = kind === 'amulet' || kind === 'ring';
    if (isJewelry && !tier.jewelry) continue;
    const level = isJewelry ? Math.max(tier.level, 3) : tier.level;
    rc(
      `smith_${kind}_${tier.rarity}`,
      `${KIND_NAMES[kind]} schmieden (${RARITY_ADJ[tier.rarity]})`,
      'smith',
      level,
      kind === 'weapon' ? Math.round(tier.gold * 1.5) : tier.gold,
      tier.mats,
      { t: 'item', kind, rarity: tier.rarity },
      `Schmiedet für deine aktive Klasse: ${KIND_NAMES[kind]}, Seltenheit ${RARITY_ADJ[tier.rarity]}, Gegenstandsstufe = Klassenstufe.`,
    );
  }
}
rc('smith_legendary', 'Legendäres Meisterstück', 'smith', 5, 6000, { mat_seelenessenz: 20, mat_schattenkristall: 6, mat_sonnenfunke: 2 }, { t: 'item', rarity: 'legendary' },
  'Brannok schmiedet einen zufälligen legendären Gegenstand für deine aktive Klasse.', 'seal_3_restored');
rc('smith_seelenschneider', 'Seelenschneider neu schmieden', 'smith', 5, 9000, { mat_sonnenfunke: 3, mat_fi_seelenasche: 6, mat_ab_leerensplitter: 8, mat_seelenessenz: 25 }, { t: 'item', rarity: 'legendary', unique: 'uq_seelenschneider' },
  'Aus Seelenasche und Leerensplittern entsteht die Klinge, die Seele von Leib trennt. Nur für den Vernichter.', 'seal_6_restored');
rc('smith_sturmlaeufer', 'Sturmläufer fertigen', 'smith', 5, 7000, { mat_sonnenfunke: 2, mat_fk_wyrmschuppe: 8, mat_vr_korallenstahl: 10 }, { t: 'item', rarity: 'legendary', unique: 'uq_sturmlaeufer' },
  'Stiefel, deren Ausweichschritt wie ein Blitzschlag einschlägt.', 'seal_4_restored');
rc('smith_eisenherz', 'Eisenherz gießen', 'smith', 5, 7000, { mat_sonnenfunke: 2, mat_al_gluterz: 12, mat_eisenschrott: 60 }, { t: 'item', rarity: 'legendary', unique: 'uq_eisenherz' },
  'Ein Harnisch, der dich im letzten Moment mit einem Schild umgibt.', 'seal_2_restored');
// Material refinement
rc('smith_refine_runenstaub', 'Runenstaub mahlen', 'smith', 2, 40, { mat_eisenschrott: 10 }, { t: 'material', id: 'mat_runenstaub', count: 2 }, 'Verarbeitet 10 Eisenschrott zu 2 Runenstaub.');
rc('smith_refine_seelenessenz', 'Seelenessenz binden', 'smith', 3, 120, { mat_runenstaub: 8 }, { t: 'material', id: 'mat_seelenessenz', count: 2 }, 'Verdichtet 8 Runenstaub zu 2 Seelenessenz.');
rc('smith_refine_schattenkristall', 'Schattenkristall züchten', 'smith', 4, 400, { mat_seelenessenz: 8 }, { t: 'material', id: 'mat_schattenkristall', count: 1 }, 'Lässt aus 8 Seelenessenz einen Schattenkristall wachsen.');

// ── Alchemistin ──────────────────────────────────────────────────────────────
function brew(id: string, name: string, level: number, gold: number, mats: Mats, count = 2): void {
  rc(`alch_${id}`, `${name} brauen`, 'alchemist', level, gold, mats, { t: 'consumable', id, count });
}
// potions (the default Heiltrank needs no recipe)
brew('potion_regen', 'Trank der Erneuerung', 1, 60, { mat_heilkraut: 6 }, 3);
brew('potion_laeuterung', 'Läuterungstrank', 1, 80, { mat_heilkraut: 5, mat_fw_gluehspore: 2 }, 3);
brew('potion_steinhaut', 'Steinhauttrank', 2, 100, { mat_heilkraut: 5, mat_eisenschrott: 8 }, 3);
brew('potion_raserei', 'Trank der Raserei', 3, 180, { mat_nachtpilz: 4, mat_al_gluterz: 2 }, 3);
brew('potion_seele', 'Seelentrank', 3, 220, { mat_geisterwasser: 2, mat_heilkraut: 6 }, 3);
brew('potion_zwilling', 'Zwillingstrank', 4, 300, { mat_geisterwasser: 3, mat_seelenessenz: 2 }, 3);
// elixirs
brew('elixir_macht', 'Elixier der Macht', 2, 150, { mat_nachtpilz: 3, mat_heilkraut: 4 });
brew('elixir_eisenhaut', 'Elixier der Eisenhaut', 2, 150, { mat_heilkraut: 4, mat_eisenschrott: 10 });
brew('elixir_schnelligkeit', 'Elixier der Schnelligkeit', 2, 150, { mat_nachtpilz: 3, mat_fw_fluesterholz: 4 });
brew('elixir_weisheit', 'Elixier der Weisheit', 2, 200, { mat_heilkraut: 6, mat_runenstaub: 4 });
brew('elixir_glut', 'Elixier der Glut', 3, 220, { mat_nachtpilz: 3, mat_al_obsidiansplitter: 5 });
brew('elixir_frost', 'Elixier des Frosts', 3, 220, { mat_nachtpilz: 3, mat_fk_ewigeis: 3 });
brew('elixir_scharfsinn', 'Elixier des Scharfsinns', 3, 300, { mat_geisterwasser: 2, mat_nachtpilz: 4 });
brew('elixir_seelenband', 'Elixier des Seelenbands', 3, 300, { mat_geisterwasser: 2, mat_seelenessenz: 2 });
brew('elixir_glueck', 'Elixier des Glücks', 4, 400, { mat_geisterwasser: 2, mat_vw_sonnenglas: 3 });
brew('elixir_vampir', 'Elixier des Vampirs', 4, 400, { mat_geisterwasser: 3, mat_nachtpilz: 5 });
brew('elixir_riese', 'Elixier des Riesen', 4, 400, { mat_heilkraut: 10, mat_vr_tiefenperle: 5 });
brew('elixir_waechter', 'Elixier des Wächters', 4, 450, { mat_geisterwasser: 3, mat_vw_skarabaeenpanzer: 2 });
brew('elixir_berserker', 'Elixier des Berserkers', 5, 700, { mat_geisterwasser: 4, mat_ab_leerensplitter: 2 });
brew('elixir_gewitter', 'Elixier des Gewitters', 5, 700, { mat_geisterwasser: 4, mat_fk_wyrmschuppe: 2 });
// scrolls
brew('scroll_identifikation', 'Schriftrolle der Identifikation', 3, 150, { mat_runenstaub: 6, mat_fw_fluesterholz: 3 }, 1);
brew('scroll_vergessen', 'Schriftrolle des Vergessens', 3, 400, { mat_runenstaub: 10, mat_geisterwasser: 2 }, 1);
brew('scroll_erkenntnis', 'Schriftrolle der Erkenntnis', 4, 800, { mat_seelenessenz: 6, mat_geisterwasser: 3 }, 1);
brew('scroll_neuschmiedung', 'Schriftrolle der Neuschmiedung', 4, 900, { mat_seelenessenz: 8, mat_schattenkristall: 1 }, 1);
brew('scroll_seelenkunde', 'Schriftrolle der Seelenkunde', 5, 1500, { mat_schattenkristall: 2, mat_fi_seelenasche: 2 }, 1);
// transmutation
rc('alch_transmute_heilkraut', 'Heilkraut ziehen', 'alchemist', 4, 60, { mat_fw_fluesterholz: 4 }, { t: 'material', id: 'mat_heilkraut', count: 6 }, 'Auf Flüsterholz gedeiht Heilkraut besonders schnell.');
rc('alch_transmute_nachtpilz', 'Nachtschattenpilze züchten', 'alchemist', 4, 100, { mat_heilkraut: 8, mat_fw_gluehspore: 2 }, { t: 'material', id: 'mat_nachtpilz', count: 4 });
rc('alch_transmute_geisterwasser', 'Geisterwasser destillieren', 'alchemist', 4, 250, { mat_nachtpilz: 6, mat_seelenessenz: 1 }, { t: 'material', id: 'mat_geisterwasser', count: 2 });

// ── Artefaktmeister ──────────────────────────────────────────────────────────
rc('art_random_uncommon', 'Kleines Relikt fügen', 'artifact', 2, 300, { mat_reliktsplitter: 3 }, { t: 'artifact', rarity: 'uncommon' }, 'Orrin fügt aus Reliktsplittern ein zufälliges ungewöhnliches Artefakt.');
rc('art_random_rare', 'Seltenes Relikt fügen', 'artifact', 2, 700, { mat_reliktsplitter: 6, mat_seelenessenz: 3 }, { t: 'artifact', rarity: 'rare' }, 'Ein zufälliges seltenes Artefakt.');
rc('art_random_epic', 'Episches Relikt fügen', 'artifact', 3, 1800, { mat_reliktsplitter: 10, mat_schattenkristall: 2 }, { t: 'artifact', rarity: 'epic' }, 'Ein zufälliges episches Artefakt.');
rc('art_sturmkern', 'Sturmkern verdichten', 'artifact', 3, 1200, { mat_reliktsplitter: 6, mat_fk_ewigeis: 6, mat_runenstaub: 12 }, { t: 'artifact', id: 'art_sturmkern' }, 'Ein Gewitter, in einen Kern gebannt: Dein Ausweichen explodiert.');
rc('art_seelenlaterne', 'Seelenlaterne entzünden', 'artifact', 3, 1200, { mat_reliktsplitter: 6, mat_fw_gluehspore: 8, mat_geisterwasser: 2 }, { t: 'artifact', id: 'art_seelenlaterne' }, 'Lockt Seelen- und Lebenskugeln an und macht daraus Seelenenergie.');
rc('art_zwillingsglocke', 'Zwillingsglocke gießen', 'artifact', 4, 1500, { mat_reliktsplitter: 8, mat_vr_korallenstahl: 6, mat_seelenessenz: 6 }, { t: 'artifact', id: 'art_zwillingsglocke' }, 'Koop-Artefakt: heilt euch, solange ihr zusammenbleibt.');
rc('art_random_legendary', 'Legendäres Relikt fügen', 'artifact', 5, 6000, { mat_reliktsplitter: 20, mat_schattenkristall: 6, mat_sonnenfunke: 2 }, { t: 'artifact', rarity: 'legendary' }, 'Ein zufälliges legendäres Artefakt.', 'seal_4_restored');
rc('art_leere_krone', 'Die Leere Krone schmieden', 'artifact', 5, 12000, { mat_ab_leerensplitter: 20, mat_ab_rissgewebe: 12, mat_finsterniskern: 1, mat_sonnenfunke: 3 }, { t: 'artifact', id: 'art_leere_krone' }, 'Eine Krone ohne Reich. Orrin rät davon ab. Er baut sie trotzdem.', 'seal_6_restored');
rc('art_reliktsplitter', 'Reliktsplitter gewinnen', 'artifact', 1, 100, { mat_seelenessenz: 2, mat_runenstaub: 4 }, { t: 'material', id: 'mat_reliktsplitter', count: 1 }, 'Orrin presst aus Essenz und Staub einen Reliktsplitter.');

DB.recipes.addAll(list);
