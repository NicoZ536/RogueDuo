/**
 * Tolerant content lookups for the HUD and the in-game overlays. Everything here survives unknown ids (content
 * that is still being written, older partner builds): it falls back to a neutral icon / the raw id, never throws.
 */
import { DB } from '@/data/registry';
import type { AbilityDef, ClassDef, ItemInstance } from '@/data/types';
import type { ClassId, Rarity, RoomType } from '@/shared/ids';
import { RARITY_COLORS, ROOM_TYPE_NAMES } from '@/shared/ids';
import { Slot } from '@/sim/api';
import type { AimSpec } from '@/input/types';
import { fmtNum, fmtSignedPercent } from '../core/format';
import { classIcon } from '../screens/shared';

export const FALLBACK_COLOR = '#d9b36a';

export function abilityDef(id: string | null | undefined): AbilityDef | undefined {
  return DB.abilities.find(id);
}

/** Default glyph per slot when an ability has no icon (or the definition is unknown). */
const SLOT_GLYPHS: Record<number, string> = {
  [Slot.Basic]: 'slash',
  [Slot.Skill1]: 'rune1',
  [Slot.Skill2]: 'rune2',
  [Slot.Skill3]: 'rune3',
  [Slot.Dash]: 'dash',
  [Slot.Ultimate]: 'star:gold',
};

export function abilityIcon(id: string, slot: number): string {
  const def = DB.abilities.find(id);
  if (def && def.icon) return def.icon;
  return SLOT_GLYPHS[slot] ?? 'rune1';
}

export function abilityName(id: string): string {
  return DB.abilities.find(id)?.name ?? id;
}

/** Manual-aim description of an ability (null = fires on touch-down, cannot be aimed). */
export function aimSpecFor(id: string): AimSpec | null {
  const def = DB.abilities.find(id);
  if (!def) return null;
  if (def.targeting === 'self' || def.targeting === 'ally') return null;
  return { range: def.range > 0 ? def.range : 6, ground: def.targeting === 'ground' };
}

export function classOf(id: ClassId | null | undefined): ClassDef | undefined {
  return DB.classes.find(id);
}

export function classColor(id: ClassId | null | undefined): string {
  return DB.classes.find(id)?.color ?? FALLBACK_COLOR;
}

export function classGlyph(id: ClassId | null | undefined): string {
  const def = DB.classes.find(id);
  return def ? classIcon(def) : 'user';
}

export function className(id: ClassId | null | undefined): string {
  return DB.classes.find(id)?.name ?? '';
}

export function resourceInfo(id: ClassId | null | undefined): { name: string; color: string } {
  const r = DB.classes.find(id)?.resource;
  return { name: r?.name ?? 'Energie', color: r?.color ?? '#7fd4ff' };
}

// ── rooms ────────────────────────────────────────────────────────────────────
export const ROOM_ICONS: Record<RoomType, string> = {
  combat: 'sword',
  elite: 'skull:blood',
  treasure: 'chest:gold',
  merchant: 'coins:gold',
  event: 'question',
  shrine: 'halo:holy',
  secret: 'eye:void',
  challenge: 'hourglass',
  boss: 'crown:blood',
  miniboss: 'seal:blood',
  story: 'journal',
  rest: 'campfire:fire',
  puzzle: 'link:soul',
  start: 'gate',
};

export function roomName(type: RoomType): string {
  return ROOM_TYPE_NAMES[type] ?? 'Unbekannt';
}

/** Names of the two places between the expeditions: the only ones the interface uses. */
export const PLACE_NAMES = { hub: 'Die Letzte Zuflucht', training: 'Trainingshalle' } as const;

/** Risk / reward hints of map nodes (MapNode.hint) → short German label. An unknown hint says nothing: ids are not for players. */
const HINT_TEXT: Record<string, string> = {
  danger: 'Gefährlich',
  elite: 'Hohes Risiko',
  rich: 'Reiche Beute',
  safe: 'Sicher',
  unknown: 'Ungewiss',
  cursed: 'Verflucht',
  heal: 'Heilung',
  boss: 'Finale',
  story: 'Geschichte',
};
export function hintText(hint: string | undefined): string {
  if (!hint) return '';
  return HINT_TEXT[hint] ?? '';
}
/** Hints that warn: the door says so by colour and symbol, too. */
export function hintWarns(hint: string | undefined): boolean {
  return hint === 'danger' || hint === 'elite' || hint === 'cursed';
}

// ── synergies, soul acts, boons, materials ───────────────────────────────────
export function synergyInfo(id: string): { name: string; color: string } {
  const def = DB.synergies.find(id);
  return { name: def?.name ?? 'Synergie', color: def?.color ?? '#6fe3e1' };
}

export function soulActName(id: string): string {
  return DB.soulActs.find(id)?.name ?? 'Seelenakt';
}

export function materialInfo(id: string): { name: string; icon: string; rarity: Rarity } {
  const def = DB.materials.find(id);
  return { name: def?.name ?? id, icon: def?.icon ?? 'ore', rarity: def?.rarity ?? 'common' };
}

export function consumableInfo(id: string): { name: string; icon: string; rarity: Rarity } {
  const def = DB.consumables.find(id);
  return { name: def?.name ?? id, icon: def?.icon ?? 'potion', rarity: def?.rarity ?? 'common' };
}

export function rarityColor(r: Rarity | undefined): string {
  return (r && RARITY_COLORS[r]) || RARITY_COLORS.common;
}

/** Speaker of a dialog line → display name + portrait colour. */
export function speakerInfo(speaker: string, players: readonly ({ name: string; classId: ClassId } | null)[]): { name: string; color: string; icon: string; narrator: boolean } {
  if (speaker === 'narrator' || speaker === '') return { name: '', color: '#a79f8c', icon: 'journal', narrator: true };
  if (speaker === 'p1' || speaker === 'p2') {
    const p = players[speaker === 'p1' ? 0 : 1] ?? players[0];
    if (p) return { name: p.name, color: classColor(p.classId), icon: classGlyph(p.classId), narrator: false };
    return { name: speaker === 'p1' ? 'Seelengebundene' : 'Gefährte', color: FALLBACK_COLOR, icon: 'user', narrator: false };
  }
  const npc = DB.npcs.find(speaker);
  if (npc) return { name: npc.name, color: npc.color || FALLBACK_COLOR, icon: 'user', narrator: false };
  const enemy = DB.enemies.find(speaker);
  if (enemy) return { name: enemy.name, color: '#b3373f', icon: 'skull', narrator: false };
  return { name: prettyId(speaker), color: FALLBACK_COLOR, icon: 'user', narrator: false };
}

/** Readable stand-in for a speaker whose definition is not loaded: 'boss_letzter_koenig' → 'Letzter Koenig'. */
function prettyId(id: string): string {
  const words = id.replace(/^(npc|boss|enemy|core)_/, '').split('_');
  let out = '';
  for (const w of words) if (w) out += (out ? ' ' : '') + w.charAt(0).toUpperCase() + w.slice(1);
  return out || id;
}

/** Symbol per elite affix (EliteAffixDef has a colour but no icon). Unknown ids get a neutral sign. */
const AFFIX_ICONS: Record<string, string> = {
  brennend: 'flame',
  vergiftend: 'poison',
  gepanzert: 'armor',
  schnell: 'speed',
  explosiv: 'explosion',
  vampirisch: 'fang',
  beschwoerend: 'summon',
  seelengebunden: 'link',
  spiegelnd: 'mirror',
  zeitverzerrt: 'hourglass',
  leerenberuehrt: 'void',
  unsterblich: 'totem',
};
export function affixIcon(id: string): string {
  return AFFIX_ICONS[id] ?? 'exclaim';
}

/** Longest piece of advice that still fits into the two lines of a lesson. */
const ADVICE_CHARS = 80;

/** What to do about an elite affix, in one sentence: the last one of its description, without a long run-up. */
export function affixAdvice(id: string): string {
  const def = DB.eliteAffixes.find(id);
  if (!def) return '';
  const desc = def.desc.trim();
  let text = desc.slice(desc.lastIndexOf('. ') + 1).trim();
  if (text.length > ADVICE_CHARS) text = text.slice(text.lastIndexOf(': ') + 1).trim();
  return `${def.name}: ${text}`;
}

export function boonInfo(id: string): { name: string; icon: string } {
  const def = DB.boons.find(id);
  return { name: def?.name ?? 'Segen', icon: def?.icon ?? 'halo' };
}

// ── items ────────────────────────────────────────────────────────────────────
/**
 * How items are named and described in loot toasts, the shop and the results screen. The built-in presenter
 * only needs the registry; the app can replace it with the meta layer's richer formatter:
 *
 *   setItemPresenter({ name: itemName, icon: itemIcon, lines: (i) => itemStatsLines(i).map((l) => l.text) });
 */
export interface ItemPresenter {
  name(item: ItemInstance): string;
  icon(item: ItemInstance): string;
  /** Stat lines, most important first. */
  lines(item: ItemInstance): string[];
}

const KIND_GLYPHS: Record<string, string> = { weapon: 'sword', helm: 'helm', armor: 'armor', gloves: 'gloves', boots: 'boots', amulet: 'amulet', ring: 'ring', artifact: 'relic' };

/** Short German stat names for the built-in presenter (the meta layer has the complete table). */
const STAT_NAMES: Record<string, string> = {
  maxHp: 'Leben',
  hpRegen: 'Lebensregeneration',
  armor: 'Rüstung',
  resAll: 'alle Resistenzen',
  power: 'Schaden',
  weaponDamage: 'Waffenschaden',
  attackSpeed: 'Angriffstempo',
  castSpeed: 'Zaubertempo',
  critChance: 'kritische Trefferchance',
  critDamage: 'kritischer Schaden',
  moveSpeed: 'Bewegungstempo',
  cdr: 'Abklingzeitverkürzung',
  resourceMax: 'maximale Ressource',
  resourceRegen: 'Ressourcenregeneration',
  lifesteal: 'Lebensraub',
  healPower: 'Heilkraft',
  shieldPower: 'Schildstärke',
  statusChance: 'Statuschance',
  areaSize: 'Wirkungsbereich',
  dodge: 'Ausweichchance',
  goldFind: 'Goldfund',
  magicFind: 'Magiefund',
  soulGain: 'Seelenenergie',
  ultCharge: 'Ultimate-Aufladung',
  thorns: 'Dornen',
  dmgMelee: 'Nahkampfschaden',
  dmgRanged: 'Fernkampfschaden',
  dmgSpell: 'Zauberschaden',
  dmgAoe: 'Flächenschaden',
  dmgDot: 'Schaden über Zeit',
  dmgBasic: 'Grundangriffsschaden',
  dmgSkill: 'Fähigkeitsschaden',
  dmgUltimate: 'Ultimate-Schaden',
  dmgVsElite: 'Schaden gegen Elite',
  dmgVsBoss: 'Schaden gegen Bosse',
  minionDamage: 'Dienerschaden',
  minionHp: 'Dienerleben',
  minionCount: 'Diener',
  dmgVsStatus: 'Schaden gegen Geschwächte',
  resourceOnHit: 'Ressource pro Treffer',
  dashCharges: 'Ausweichladungen',
  dashCdr: 'Ausweich-Abklingzeit',
  healTaken: 'erhaltene Heilung',
  statusDuration: 'Statusdauer',
  projSpeed: 'Geschosstempo',
  projCount: 'Geschosse',
  range: 'Reichweite',
  duration: 'Wirkungsdauer',
  damageTaken: 'erlittener Schaden',
  ccResist: 'Kontrollresistenz',
  xpGain: 'Erfahrung',
  potionCharges: 'Trankladungen',
  potionPower: 'Trankstärke',
  reviveSpeed: 'Wiederbelebungstempo',
  pickupRadius: 'Aufsammelradius',
};
const ELEMENT_NAMES: Record<string, string> = { physical: 'physischer', fire: 'Feuer', frost: 'Frost', lightning: 'Blitz', poison: 'Gift', shadow: 'Schatten', holy: 'Licht', soul: 'Seelen', arcane: 'Arkan', nature: 'Natur' };

function statLabel(stat: string): string {
  const known = STAT_NAMES[stat];
  if (known) return known;
  if (stat.startsWith('dmg_')) {
    const e = ELEMENT_NAMES[stat.slice(4)];
    if (e) return e === 'physischer' ? 'physischer Schaden' : `${e}schaden`;
  }
  if (stat.startsWith('res_')) {
    const e = ELEMENT_NAMES[stat.slice(4)];
    if (e) return e === 'physischer' ? 'physische Resistenz' : `${e}resistenz`;
  }
  return stat;
}

const FLAT_STATS = new Set(['maxHp', 'armor', 'weaponDamage', 'resourceMax', 'thorns', 'hpRegen', 'resourceRegen', 'dashCharges', 'projCount', 'minionCount', 'potionCharges']);

function statLine(stat: string, op: string, value: number): string {
  if (op === 'add' && FLAT_STATS.has(stat)) return `${value < 0 ? '−' : '+'}${fmtNum(Math.abs(value), 1)} ${statLabel(stat)}`;
  return `${fmtSignedPercent(value, Math.abs(value) < 0.1 ? 1 : 0)} ${statLabel(stat)}`;
}

const builtinPresenter: ItemPresenter = {
  name(item) {
    if (item.unique) {
      const u = DB.uniques.find(item.unique);
      if (u) return u.name;
    }
    if (item.artifact) {
      const a = DB.artifacts.find(item.artifact) as { name?: string } | undefined;
      if (a && a.name) return a.name;
    }
    const base = DB.itemBases.find(item.base);
    let name = base?.name ?? 'Unbekannter Gegenstand';
    for (const a of item.affixes) {
      const def = DB.affixes.find(a.id);
      if (def && def.type === 'suffix') {
        name = `${name} ${def.name}`;
        break;
      }
    }
    return item.upgrade > 0 ? `${name} +${item.upgrade}` : name;
  },
  icon(item) {
    const base = DB.itemBases.find(item.base);
    const glyph = base?.icon ? base.icon.split(':')[0] : (KIND_GLYPHS[base?.kind ?? ''] ?? 'gem');
    return `${glyph}:${item.rarity}`;
  },
  lines(item) {
    const out: string[] = [];
    for (const m of item.implicit) out.push(statLine(m.stat, m.op, m.value));
    for (const a of item.affixes) out.push(statLine(a.stat, a.op, a.value));
    const power = DB.legendaryPowers.find(item.power);
    if (power) out.push(`${power.name}: ${power.desc}`);
    return out;
  },
};

let presenter: ItemPresenter = builtinPresenter;

export function setItemPresenter(p: Partial<ItemPresenter> | null): void {
  presenter = p ? { ...builtinPresenter, ...p } : builtinPresenter;
}

function safe<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch (err) {
    console.warn('[hud] item presenter failed', err);
    return fallback;
  }
}

export function itemName(item: ItemInstance): string {
  return safe(() => presenter.name(item), 'Unbekannter Gegenstand');
}
export function itemIcon(item: ItemInstance): string {
  return safe(() => presenter.icon(item), `gem:${item.rarity}`);
}
export function itemLines(item: ItemInstance): string[] {
  return safe(() => presenter.lines(item), []);
}
