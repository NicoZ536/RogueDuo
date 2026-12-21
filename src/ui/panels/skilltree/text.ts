/** German labels shared by the skill-tree panel modules. */
import type { TalentKind } from '@/data/types';
import type { PoolId } from '@/meta';

export const KIND_ORDER: readonly TalentKind[] = ['passive', 'active', 'mod', 'branch', 'synergy', 'ultimate', 'mechanic', 'coop', 'mastery', 'keystone'];

export const KIND_NAMES: Record<TalentKind, string> = {
  passive: 'Passiv',
  active: 'Fähigkeit',
  mod: 'Modifikation',
  branch: 'Wahl',
  synergy: 'Synergie',
  ultimate: 'Ultimate',
  mechanic: 'Mechanik',
  coop: 'Koop',
  mastery: 'Meisterschaft',
  keystone: 'Schlüsseltalent',
};

/** One sentence per kind for the legend in the filter sheet. */
export const KIND_HINTS: Record<TalentKind, string> = {
  passive: 'Dauerhafte Wertesteigerung',
  active: 'Schaltet eine Fähigkeit frei',
  mod: 'Verändert eine Fähigkeit',
  branch: 'Entweder-oder-Entscheidung',
  synergy: 'Wirkt mit dem Partner zusammen',
  ultimate: 'Ultimative Fähigkeit',
  mechanic: 'Ändert eine Spielmechanik',
  coop: 'Stärkt das Zusammenspiel',
  mastery: 'Mehrstufiger Abschluss',
  keystone: 'Prägt den ganzen Build',
};

export interface PoolText {
  /** Rail group heading. */
  group: string;
  /** Name of the currency in the header chip. */
  unit: string;
  /** What `requiredLevel` refers to. */
  level: string;
  /** Icon of the pool chip. */
  icon: string;
}

export const POOL_TEXT: Record<PoolId, PoolText> = {
  class: { group: 'Klasse', unit: 'Klassenpunkte', level: 'Klassenstufe', icon: 'talent:gold' },
  character: { group: 'Charakter', unit: 'Charakterpunkte', level: 'Seelenrang', icon: 'soul:soul' },
  permanent: { group: 'Vermächtnis', unit: 'Seelenscherben', level: 'Seelenrang', icon: 'shard:soul' },
  coop: { group: 'Pakt', unit: 'Paktpunkte', level: 'Paktstufe', icon: 'handshake:soul' },
};

export const READ_ONLY_HINT = 'Talente lassen sich nur in der Zuflucht oder in der Trainingshalle ändern.';

/** "3 Klassenpunkte frei" / "1.232 Seelenscherben" — unit in the right number, for the header chip. */
export function poolUnit(pool: PoolId, n: number): string {
  const unit = POOL_TEXT[pool].unit;
  if (pool === 'permanent') return n === 1 ? 'Seelenscherbe' : unit;
  return `${n === 1 ? unit.slice(0, -1) : unit} frei`;
}

export function pointsWord(n: number): string {
  return n === 1 ? 'Punkt' : 'Punkte';
}
