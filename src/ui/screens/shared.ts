/** Helpers shared by several menu screens. */
import { isPlayableClass } from '@/data/playable';
import type { AppContext } from '@/app/api';
import { LOBBY_ERROR_TEXT, type LinkStats, type LobbyError, type LobbyState, type SignalingKind } from '@/net/api';
import type { ClassDef } from '@/data/types';
import { DB } from '@/data/registry';
import { CLASS_IDS, type ClassId, type WeaponFamilyId } from '@/shared/ids';

/** Name shown to the partner. */
export function localName(ctx: AppContext): string {
  const p = ctx.profile.profile;
  return p.settings.gameplay.playerName.trim() || p.name.trim() || 'Seelengebundene';
}

/** Normalise anything thrown by the net layer (LobbyFailure carries `code` + `detail`). */
export function toLobbyError(err: unknown): { code: LobbyError; detail?: string } {
  if (err && typeof err === 'object') {
    const e = err as { code?: unknown; detail?: unknown; message?: unknown };
    if (typeof e.code === 'string' && e.code in LOBBY_ERROR_TEXT) {
      return { code: e.code as LobbyError, detail: typeof e.detail === 'string' ? e.detail : undefined };
    }
    if (typeof e.message === 'string') return { code: 'unknown', detail: e.message };
  }
  return { code: 'unknown', detail: typeof err === 'string' ? err : undefined };
}

export const ROUTE_TEXT: Record<LinkStats['route'], string> = {
  host: 'Direkt (WLAN)',
  srflx: 'über NAT',
  prflx: 'über NAT',
  relay: 'Relay',
  unknown: 'Route unbekannt',
};

export const SIGNALING_TEXT: Record<SignalingKind, string> = {
  mqtt: 'Online-Vermittlung',
  manual: 'Offline (QR)',
  local: 'Lokal (Entwicklung)',
};

/** One-line German description of the link state. */
export function linkText(state: LobbyState): string {
  switch (state.link) {
    case 'idle':
      return 'Bereit';
    case 'signaling':
      return state.role === 'host' ? 'Warte auf deinen Partner …' : 'Suche die Lobby …';
    case 'connecting':
      return 'Verbindung wird aufgebaut …';
    case 'connected':
      return 'Verbunden';
    case 'reconnecting':
      return 'Verbindung wird wiederhergestellt …';
    case 'closed':
      return 'Lobby geschlossen';
    case 'failed':
      return 'Verbindung fehlgeschlagen';
  }
}

/** Registered classes in canonical order (whatever subset the content provides). */
export function availableClasses(): ClassDef[] {
  const out: ClassDef[] = [];
  for (const id of CLASS_IDS) {
    const def = DB.classes.find(id);
    if (def && isPlayableClass(id)) out.push(def);
  }
  return out;
}

export function classDef(id: ClassId | null | undefined): ClassDef | undefined {
  return DB.classes.find(id);
}

/** Display names / glyphs for weapon families (presentation only; ids come from src/shared/ids.ts). */
export const WEAPON_NAMES: Record<WeaponFamilyId, string> = {
  grossschwert: 'Großschwert',
  kriegshammer: 'Kriegshammer',
  doppelaxt: 'Doppelaxt',
  zauberstab: 'Zauberstab',
  runenbuch: 'Runenbuch',
  magierstab: 'Magierstab',
  dolche: 'Dolche',
  katanas: 'Katanas',
  armbrust: 'Armbrust',
  naturstab: 'Naturstab',
  sichel: 'Sichel',
  dornenzepter: 'Dornenzepter',
  hammer: 'Hammer',
  schwert_schild: 'Schwert & Schild',
  morgenstern: 'Morgenstern',
  knochensense: 'Knochensense',
  seelenstab: 'Seelenstab',
  ritualbuch: 'Ritualbuch',
};

export const WEAPON_GLYPHS: Record<WeaponFamilyId, string> = {
  grossschwert: 'greatsword',
  kriegshammer: 'warhammer',
  doppelaxt: 'double_axe',
  zauberstab: 'wand',
  runenbuch: 'book',
  magierstab: 'staff',
  dolche: 'daggers',
  katanas: 'katana',
  armbrust: 'crossbow',
  naturstab: 'staff',
  sichel: 'sickle',
  dornenzepter: 'scepter',
  hammer: 'hammer',
  schwert_schild: 'sword_shield',
  morgenstern: 'morningstar',
  knochensense: 'scythe',
  seelenstab: 'staff',
  ritualbuch: 'tome',
};

/** Icon id for a class: glyph of its first weapon family tinted in the class colour. */
export function classIcon(def: ClassDef): string {
  const w = def.weapons[0];
  return `${(w && WEAPON_GLYPHS[w]) || 'sword'}:${def.color}`;
}

/** Copy text to the clipboard; resolves false when the browser refuses. */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to the legacy path
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

/** Read text from the clipboard (needs a user gesture; null when unavailable / denied). */
export async function pasteText(): Promise<string | null> {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.readText === 'function') return await navigator.clipboard.readText();
  } catch {
    // denied
  }
  return null;
}
