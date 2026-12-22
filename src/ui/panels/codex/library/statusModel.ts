/**
 * View models of the library tab "Zustände": every status effect with its rules, its reactions with other statuses
 * and damage types, and the co-op synergies it takes part in. Everything is read from DB.statuses,
 * DB.statusInteractions and DB.synergies; there are no numbers or status ids in here.
 */
import { DB } from '@/data/registry';
import type { StatusDef, StatusInteractionDef, SynergyDef } from '@/data/types';
import { formatNumber, formatStatMod } from '@/meta';
import type { DamageType, StatusId } from '@/shared/ids';
import { DAMAGE_TYPE_NAMES } from '../shared/names';

export const STATUS_KIND_ORDER: readonly StatusDef['kind'][] = ['dot', 'debuff', 'cc', 'buff'];

export const STATUS_KIND_NAMES: Record<StatusDef['kind'], { one: string; many: string; icon: string }> = {
  dot: { one: 'Dauerschaden', many: 'Dauerschaden', icon: 'flame:fire' },
  debuff: { one: 'Nachteil', many: 'Nachteile', icon: 'curse:shadow' },
  cc: { one: 'Kontrolle', many: 'Kontrolle', icon: 'chain' },
  buff: { one: 'Vorteil', many: 'Vorteile', icon: 'power:gold' },
};

export interface StatusGroupVm {
  kind: StatusDef['kind'];
  name: string;
  icon: string;
  rows: StatusDef[];
}

export interface FactVm {
  label: string;
  value: string;
}

export interface ReactionVm {
  def: StatusInteractionDef;
  icon: string;
  /** What meets what: "Unterkühlung + Brennen". */
  parts: string;
  /** Conditions and consequences in short: "ab 2 Stapeln · verbraucht Gift". */
  rules: string;
}

export interface StatusDetailVm {
  def: StatusDef;
  kindName: string;
  dtypeName: string | null;
  facts: FactVm[];
  /** Stat changes per stack: "−8 % Bewegungstempo". */
  stats: string[];
  reactions: ReactionVm[];
  synergies: SynergyDef[];
}

const seconds = (s: number): string => `${formatNumber(s, 1)} s`;
const percent = (f: number): string => `${formatNumber(f * 100, 1)} %`;
const statusName = (id: StatusId): string => DB.statuses.find(id)?.name ?? 'Statuseffekt';

export function statusGroups(): StatusGroupVm[] {
  return STATUS_KIND_ORDER.map((kind) => ({
    kind,
    name: STATUS_KIND_NAMES[kind].many,
    icon: STATUS_KIND_NAMES[kind].icon,
    rows: DB.statuses.all().filter((s) => s.kind === kind),
  })).filter((g) => g.rows.length > 0);
}

/** "bis zu 5; jeder neue Stapel erneuert die Dauer" */
export function stackingText(def: StatusDef): string {
  if (def.maxStacks <= 1 || def.stacking === 'refresh') return 'stapelt nicht, erneutes Auftragen erneuert die Dauer';
  if (def.stacking === 'independent') return `bis zu ${def.maxStacks}, jeder mit eigener Dauer`;
  return `bis zu ${def.maxStacks}, jeder neue erneuert die Dauer`;
}

function facts(def: StatusDef): FactVm[] {
  const out: FactVm[] = [
    { label: 'Dauer', value: seconds(def.duration) },
    { label: 'Stapel', value: stackingText(def) },
  ];
  if (def.tickInterval && (def.tickCoeff || def.tickPctMaxHp)) {
    const amount: string[] = [];
    if (def.tickCoeff) amount.push(`${percent(def.tickCoeff)} der Angriffskraft`);
    if (def.tickPctMaxHp) amount.push(`${percent(def.tickPctMaxHp)} der maximalen LP`);
    const what = def.kind === 'buff' ? 'Heilung' : 'Schaden';
    out.push({ label: what, value: `alle ${seconds(def.tickInterval)}: ${amount.join(' + ')}${def.maxStacks > 1 ? ' je Stapel' : ''}` });
  }
  // pctHpMul (sim/combat/status.ts): shares of max hp are cut on wardens and bosses, healing is not
  if (def.tickPctMaxHp && def.kind !== 'buff') out.push({ label: 'Starke Gegner', value: 'der Anteil an den maximalen LP ist gegen Siegelwächter stark und gegen Bosse noch stärker verringert' });
  if (def.immunityAfter) out.push({ label: 'Danach immun', value: seconds(def.immunityAfter) });
  if (def.hardCc) out.push({ label: 'Harte Kontrolle', value: 'wirkt nicht auf unaufhaltsame Ziele' });
  return out;
}

/** The status an interaction creates on a target (chill → freeze), if any. */
function creates(def: StatusInteractionDef): StatusId[] {
  const out: StatusId[] = [];
  for (const op of def.effects ?? []) if (op.op === 'status' && !out.includes(op.status)) out.push(op.status);
  return out;
}

function reaction(def: StatusInteractionDef): ReactionVm {
  const incoming = def.incomingStatus ? statusName(def.incomingStatus) : def.incomingDtype ? `Treffer (${DAMAGE_TYPE_NAMES[def.incomingDtype]})` : def.requiresCrit ? 'kritischer Treffer' : 'jeder Treffer';
  const rules: string[] = [];
  if (def.minStacks && def.minStacks > 1) rules.push(`ab ${def.minStacks} Stapeln`);
  if (def.minHitPct) rules.push(`Treffer ab ${percent(def.minHitPct)} der maximalen LP`);
  if (def.requiresCrit && def.incomingDtype) rules.push('nur kritisch');
  if (def.damageMul && def.damageMul !== 1) rules.push(`Treffer ${def.damageMul > 1 ? '+' : '−'}${percent(Math.abs(def.damageMul - 1))} Schaden`);
  const made = creates(def).filter((id) => id !== def.has && id !== def.incomingStatus);
  if (made.length > 0) rules.push(`bewirkt ${made.map(statusName).join(' und ')}`);
  if (def.consume) rules.push(`verbraucht ${statusName(def.has)}`);
  if (def.blockIncoming && def.incomingStatus && def.incomingStatus !== def.has) rules.push(`verhindert ${statusName(def.incomingStatus)}`);
  if (def.icd) rules.push(`höchstens alle ${seconds(def.icd)}`);
  return { def, icon: DB.statuses.find(def.has)?.icon ?? 'question', parts: `${statusName(def.has)} + ${incoming}`, rules: rules.join(' · ') };
}

/** All interactions a status takes part in: as the present one, as the incoming one or as the result. */
export function reactionsOf(id: StatusId): ReactionVm[] {
  return DB.statusInteractions
    .all()
    .filter((d) => d.has === id || d.incomingStatus === id || creates(d).includes(id))
    .map(reaction);
}

/** Co-op synergies that need this status on the target. */
export function synergiesOf(id: StatusId): SynergyDef[] {
  return DB.synergies.all().filter((s) => (s.trigger.kind === 'status_hit' ? s.trigger.status === id : s.trigger.kind === 'status_status' && (s.trigger.a === id || s.trigger.b === id)));
}

export function statusDetail(id: string): StatusDetailVm | null {
  const def = DB.statuses.find(id);
  if (!def) return null;
  return {
    def,
    kindName: STATUS_KIND_NAMES[def.kind].one,
    dtypeName: def.dtype ? DAMAGE_TYPE_NAMES[def.dtype as DamageType] : null,
    facts: facts(def),
    stats: (def.stats ?? []).map(formatStatMod),
    reactions: reactionsOf(def.id),
    synergies: synergiesOf(def.id),
  };
}
