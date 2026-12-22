/**
 * Consumables.
 *  - potion: equipped per character (CharacterSave.potion); `effects` fire on use, `cooldown` between uses.
 *    'potion_heal' is the default potion every character owns without limit — it never drops and is never a reward;
 *    other potions use up one unit per expedition.
 *  - elixir: queued at the Alchemist for the next expedition (Profile.activeElixirs); `bundle` is active for the
 *    whole expedition.
 *  - scroll: used in the hub. Their effects are `script` ops handled by the meta layer (src/meta/crafting.ts),
 *    ids `meta_*`.
 * What chests and strong enemies leave behind, from which enemy level on and where: DROPS at the end of the file.
 */
import type { Rarity, RegionId } from '../../../shared/ids';
import { DB } from '../../registry';
import type { ConsumableDef, EffectOp, ModBundle } from '../../types';
import { add, inc, more, trig } from './helpers';

const list: ConsumableDef[] = [];
function potion(id: string, name: string, rarity: Rarity, icon: string, cooldown: number, desc: string, effects: EffectOp[]): void {
  list.push({ id: `potion_${id}`, name, desc, kind: 'potion', icon, effects, cooldown, rarity });
}
function elixir(id: string, name: string, rarity: Rarity, icon: string, desc: string, bundle: ModBundle): void {
  list.push({ id: `elixir_${id}`, name, desc, kind: 'elixir', icon, bundle, rarity });
}
function scroll(id: string, name: string, rarity: Rarity, desc: string, script: string, args?: Record<string, number | string | boolean>): void {
  list.push({ id: `scroll_${id}`, name, desc, kind: 'scroll', icon: 'scroll', effects: [{ op: 'script', id: script, args }], rarity });
}

// ── Potions ──────────────────────────────────────────────────────────────────
potion('heal', 'Heiltrank', 'common', 'potion:blood', 12, 'Stellt 35 % deines maximalen Lebens wieder her.', [{ op: 'heal', pctMaxHp: 0.35, target: 'self', vfx: 'fx_potion_heal' }]);
potion('regen', 'Trank der Erneuerung', 'uncommon', 'potion:nature', 14, 'Stellt 15 % Leben wieder her und gewährt 8 s lang Regeneration.', [
  { op: 'heal', pctMaxHp: 0.15, target: 'self' },
  { op: 'status', status: 'regen', duration: 8, target: 'self' },
]);
potion('steinhaut', 'Steinhauttrank', 'uncommon', 'potion:physical', 16, 'Stellt 15 % Leben wieder her und gewährt 6 s lang einen Schild (25 % Leben) und Festigung.', [
  { op: 'heal', pctMaxHp: 0.15, target: 'self' },
  { op: 'shield', pctMaxHp: 0.25, duration: 6, target: 'self' },
  { op: 'status', status: 'fortify', duration: 6, target: 'self' },
]);
potion('raserei', 'Trank der Raserei', 'rare', 'potion:fire', 16, 'Stellt 15 % Leben wieder her und gewährt 6 s lang Macht und Hast.', [
  { op: 'heal', pctMaxHp: 0.15, target: 'self' },
  { op: 'status', status: 'might', duration: 6, target: 'self' },
  { op: 'status', status: 'haste', duration: 6, target: 'self' },
]);
potion('seele', 'Seelentrank', 'rare', 'potion:soul', 16, 'Stellt 20 % Leben und 40 % deiner Ressource wieder her und erzeugt 12 Seelenenergie.', [
  { op: 'heal', pctMaxHp: 0.2, target: 'self' },
  { op: 'resource', pct: 0.4, target: 'self' },
  { op: 'soulEnergy', amount: 12 },
]);
potion('laeuterung', 'Läuterungstrank', 'uncommon', 'potion:holy', 14, 'Stellt 25 % Leben wieder her, entfernt alle negativen Effekte und macht dich 3 s unaufhaltsam.', [
  { op: 'heal', pctMaxHp: 0.25, target: 'self' },
  { op: 'cleanse', target: 'self' },
  { op: 'status', status: 'unstoppable', duration: 3, target: 'self' },
]);
potion('zwilling', 'Zwillingstrank', 'rare', 'potion:arcane', 15, 'Stellt bei dir und deinem Partner je 22 % Leben wieder her – egal, wie weit ihr voneinander entfernt seid.', [
  { op: 'heal', pctMaxHp: 0.22, target: 'allies', vfx: 'fx_potion_heal' },
]);

// ── Elixirs (whole expedition) ───────────────────────────────────────────────
elixir('macht', 'Elixier der Macht', 'uncommon', 'elixir:fire', '+10 % Schaden.', { stats: [add('power', 0.1)] });
elixir('eisenhaut', 'Elixier der Eisenhaut', 'uncommon', 'elixir:physical', '+15 % Rüstung und +8 % maximales Leben.', { stats: [inc('armor', 0.15), inc('maxHp', 0.08)] });
elixir('schnelligkeit', 'Elixier der Schnelligkeit', 'uncommon', 'elixir:lightning', '+6 % Lauftempo und +8 % Angriffs- und Zaubertempo.', { stats: [add('moveSpeed', 0.06), add('attackSpeed', 0.08), add('castSpeed', 0.08)] });
elixir('scharfsinn', 'Elixier des Scharfsinns', 'rare', 'elixir:arcane', '+6 % kritische Trefferchance und +15 % kritischer Schaden.', { stats: [add('critChance', 0.06), add('critDamage', 0.15)] });
elixir('weisheit', 'Elixier der Weisheit', 'uncommon', 'elixir:holy', '+20 % Erfahrung.', { stats: [add('xpGain', 0.2)] });
elixir('glueck', 'Elixier des Glücks', 'rare', 'elixir:gold', '+20 % Magiefund und +25 % Goldfund.', { stats: [add('magicFind', 0.2), add('goldFind', 0.25)] });
elixir('seelenband', 'Elixier des Seelenbands', 'rare', 'elixir:soul', '+20 % Seelenenergie-Gewinn und +30 % Wiederbelebungstempo.', { stats: [add('soulGain', 0.2), add('reviveSpeed', 0.3)] });
elixir('glut', 'Elixier der Glut', 'uncommon', 'elixir:fire', '+15 % Feuerschaden und +20 % Feuerresistenz. Treffer setzen Gegner mit 8 % Chance in Brand.', {
  stats: [add('dmg_fire', 0.15), add('res_fire', 0.2)],
  triggers: [trig('elixir_glut', 'onHit', [{ op: 'status', status: 'burn', stacks: 1, target: 'target' }], { chance: 0.08 })],
});
elixir('frost', 'Elixier des Frosts', 'uncommon', 'elixir:frost', '+15 % Frostschaden und +20 % Frostresistenz. Treffer unterkühlen Gegner mit 10 % Chance.', {
  stats: [add('dmg_frost', 0.15), add('res_frost', 0.2)],
  triggers: [trig('elixir_frost', 'onHit', [{ op: 'status', status: 'chill', stacks: 1, target: 'target' }], { chance: 0.1 })],
});
elixir('vampir', 'Elixier des Vampirs', 'rare', 'elixir:blood', '+4 % Lebensraub, aber −15 % erhaltene Heilung aus anderen Quellen.', { stats: [add('lifesteal', 0.04), add('healTaken', -0.15)] });
elixir('riese', 'Elixier des Riesen', 'rare', 'elixir:nature', '+15 % maximales Leben und +12 % Wirkungsbereich, aber −4 % Lauftempo.', { stats: [inc('maxHp', 0.15), add('areaSize', 0.12), add('moveSpeed', -0.04)] });
elixir('berserker', 'Elixier des Berserkers', 'epic', 'elixir:blood', '+22 % Schaden, aber du erleidest 10 % mehr Schaden.', { stats: [add('power', 0.22), more('damageTaken', 0.1)] });
elixir('waechter', 'Elixier des Wächters', 'rare', 'elixir:holy', '+1 Trankladung und 6 % weniger erlittener Schaden.', { stats: [add('potionCharges', 1), more('damageTaken', -0.06)] });
elixir('gewitter', 'Elixier des Gewitters', 'epic', 'elixir:lightning', 'Im Kampf trifft alle 5 s ein Blitz einen zufälligen Gegner (120 % Waffenschaden) und schockt ihn.', {
  triggers: [trig('elixir_gewitter', 'onInterval', [
    { op: 'damage', coeff: 1.2, dtype: 'lightning', target: 'random', radius: 12, tags: ['spell'], vfx: 'fx_lightning_strike' },
    { op: 'status', status: 'shock', target: 'random', radius: 12 },
  ], { interval: 5 })],
});

// ── Scrolls (hub use, handled by the meta layer) ─────────────────────────────
scroll('identifikation', 'Schriftrolle der Identifikation', 'uncommon', 'Identifiziert ein unbekanntes Artefakt – ohne den Artefaktmeister und ohne Goldkosten.', 'meta_identify');
scroll('vergessen', 'Schriftrolle des Vergessens', 'rare', 'Setzt einen Talentbaum deiner Wahl kostenlos zurück.', 'meta_respec');
scroll('erkenntnis', 'Schriftrolle der Erkenntnis', 'rare', 'Gewährt deiner aktiven Klasse Erfahrung in Höhe von 40 % der aktuellen Stufe.', 'meta_class_xp', { levelFraction: 0.4 });
scroll('neuschmiedung', 'Schriftrolle der Neuschmiedung', 'epic', 'Würfelt die Werte aller Affixe eines Gegenstands neu aus (die Affixe selbst bleiben).', 'meta_reroll_affixes');
scroll('seelenkunde', 'Schriftrolle der Seelenkunde', 'epic', 'Gewährt Seelenrang-Erfahrung in Höhe von 30 % des aktuellen Rangs.', 'meta_soul_xp', { levelFraction: 0.3 });

// ── Finds ────────────────────────────────────────────────────────────────────
/** [enemy level from which it is found, weight, regions where it turns up far more often] */
const DROPS: Record<string, [minLevel: number, weight: number, ...regions: RegionId[]]> = {
  potion_regen: [1, 12, 'fluesterwald'],
  potion_laeuterung: [1, 10, 'vergessene_wueste'],
  potion_steinhaut: [4, 10, 'fluesterwald', 'frostkrone'],
  potion_raserei: [10, 8, 'aschelande'],
  potion_seele: [14, 7, 'finsternis'],
  potion_zwilling: [18, 6, 'versunkenes_reich'],
  elixir_macht: [6, 6],
  elixir_eisenhaut: [6, 6],
  elixir_schnelligkeit: [6, 6, 'fluesterwald'],
  elixir_weisheit: [6, 5],
  elixir_glut: [10, 5, 'aschelande'],
  elixir_seelenband: [18, 4, 'versunkenes_reich'],
  elixir_scharfsinn: [18, 4],
  elixir_frost: [22, 5, 'frostkrone'],
  elixir_vampir: [26, 3, 'finsternis'],
  elixir_riese: [26, 3, 'versunkenes_reich'],
  elixir_glueck: [34, 3, 'vergessene_wueste'],
  elixir_waechter: [34, 3, 'vergessene_wueste'],
  elixir_gewitter: [40, 2, 'abgrund'],
  elixir_berserker: [40, 2, 'abgrund', 'finsternis'],
  scroll_identifikation: [8, 5],
  scroll_vergessen: [14, 2],
  scroll_erkenntnis: [20, 2],
  scroll_neuschmiedung: [34, 1.5],
  scroll_seelenkunde: [40, 1, 'finsternis'],
};
for (const c of list) {
  const d = DROPS[c.id];
  if (!d) continue;
  const [minLevel, weight, ...regions] = d;
  c.drop = regions.length > 0 ? { minLevel, weight, regions } : { minLevel, weight };
}

DB.consumables.addAll(list);
