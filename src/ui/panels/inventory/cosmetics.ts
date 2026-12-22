/**
 * Cosmetics: which CosmeticDef is worn per kind. `Profile.cosmetics.equipped` stores CosmeticDef **ids**
 * (consumers resolve `DB.cosmetics.find(id)?.value`). Banners are not worn: they hang in the trophy hall. Same
 * Result convention as src/meta so the functions can move there unchanged.
 */
import { DB } from '@/data/registry';
import type { CosmeticDef } from '@/data/types';
import type { Profile } from '@/save/schema';

export type CosmeticKind = Exclude<CosmeticDef['kind'], 'banner'>;
export type CosmeticSlot = Exclude<keyof Profile['cosmetics']['equipped'], 'banner'>;
export type CosmeticResult = { ok: true } | { ok: false; error: string };

export const COSMETIC_KINDS: readonly CosmeticKind[] = ['title', 'aura', 'trail', 'tint', 'weapon_glow'];
export const COSMETIC_SLOT: Record<CosmeticKind, CosmeticSlot> = { title: 'title', aura: 'aura', trail: 'trail', tint: 'tint', weapon_glow: 'weaponGlow' };
export const COSMETIC_KIND_NAMES: Record<CosmeticKind, string> = { title: 'Titel', aura: 'Aura', trail: 'Spur', tint: 'Färbung', weapon_glow: 'Waffenglühen' };
export const COSMETIC_KIND_ICONS: Record<CosmeticKind, string> = { title: 'crown', aura: 'aura', trail: 'footsteps', tint: 'drop', weapon_glow: 'sword' };

export function equippedCosmetic(profile: Profile, kind: CosmeticKind): string | undefined {
  return profile.cosmetics.equipped[COSMETIC_SLOT[kind]];
}

/** Wear an owned cosmetic (replaces the one of the same kind). */
export function equipCosmetic(profile: Profile, cosmeticId: string): CosmeticResult {
  const def = DB.cosmetics.find(cosmeticId);
  if (!def) return { ok: false, error: 'Diese Zier ist unbekannt.' };
  if (!profile.cosmetics.owned.includes(cosmeticId)) return { ok: false, error: `Noch nicht freigeschaltet: ${def.unlockDesc}` };
  if (def.kind === 'banner') return { ok: false, error: 'Banner werden nicht getragen. Sie hängen in der Trophäenhalle.' };
  profile.cosmetics.equipped[COSMETIC_SLOT[def.kind]] = cosmeticId;
  return { ok: true };
}

/** Take off whatever is worn for a kind. */
export function unequipCosmetic(profile: Profile, kind: CosmeticKind): CosmeticResult {
  const slot = COSMETIC_SLOT[kind];
  if (!profile.cosmetics.equipped[slot]) return { ok: false, error: 'In diesem Platz ist nichts angelegt.' };
  delete profile.cosmetics.equipped[slot];
  return { ok: true };
}

export interface CosmeticVm {
  def: CosmeticDef;
  kind: CosmeticKind;
  owned: boolean;
  equipped: boolean;
}
export interface CosmeticGroupVm {
  kind: CosmeticKind;
  name: string;
  icon: string;
  items: CosmeticVm[];
  owned: number;
}

/** All cosmetics by kind: owned first (equipped leading), then locked ones with their unlock description. */
export function cosmeticGroups(profile: Profile): CosmeticGroupVm[] {
  const owned = new Set(profile.cosmetics.owned);
  const out: CosmeticGroupVm[] = [];
  for (const kind of COSMETIC_KINDS) {
    const worn = equippedCosmetic(profile, kind);
    const items = DB.cosmetics
      .all()
      .filter((c) => c.kind === kind)
      .map((def) => ({ def, kind, owned: owned.has(def.id), equipped: worn === def.id }))
      .sort((a, b) => Number(b.equipped) - Number(a.equipped) || Number(b.owned) - Number(a.owned) || a.def.name.localeCompare(b.def.name, 'de'));
    if (items.length === 0) continue;
    out.push({ kind, name: COSMETIC_KIND_NAMES[kind], icon: COSMETIC_KIND_ICONS[kind], items, owned: items.filter((i) => i.owned).length });
  }
  return out;
}
