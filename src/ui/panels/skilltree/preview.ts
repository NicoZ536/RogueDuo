/**
 * Ability preview for talent nodes: the tooltip of the affected ability before and after the node's next rank,
 * computed with the simulation's own pure build compiler (abilityTooltip) on a hypothetical talent set.
 */
import { DB } from '@/data/registry';
import type { AbilityDef, ModBundle, TalentNode, TalentTreeDef } from '@/data/types';
import { buildLoadout, toCampaignView, treePool } from '@/meta';
import type { Profile } from '@/save/schema';
import type { ClassId } from '@/shared/ids';
import type { AbilityTooltip, CampaignView, PlayerLoadout } from '@/sim/api';
import { abilityTooltip } from '@/sim/build/sheet';
import { fmtInt, fmtMeters, fmtNum, fmtPercent, fmtSeconds } from '../../core/format';

export type Unit = 'wd' | 'm' | 's' | 'pct' | 'n';

export interface PreviewRow {
  key: string;
  label: string;
  /** null = the ability is new (no "before"). */
  before: string | null;
  after: string;
  changed: boolean;
  /** true = improvement, false = drawback, null = neutral / unknown. */
  better: boolean | null;
}

export interface AbilityPreview {
  ability: AbilityDef;
  /** 'grant' = the node unlocks the ability, 'change' = it modifies an existing one. */
  mode: 'grant' | 'change';
  fromRank: number;
  toRank: number;
  /** Heading of the two columns, e.g. ["Jetzt", "Rang 2"]. */
  columns: [string, string];
  before: AbilityTooltip;
  after: AbilityTooltip;
  rows: PreviewRow[];
  /** Changed values without a German label (described by the talent text). */
  otherChanges: number;
  /** Behaviour flags the node adds (described by the talent text). */
  newBehaviour: boolean;
  /** Human-readable facts derived from flags (damage type conversion). */
  notes: string[];
  /** No number of the tooltip changes. */
  numbersUnchanged: boolean;
}

// ── labels for ability params ────────────────────────────────────────────────

const EXACT: Record<string, [string, Unit]> = {
  coeff: ['Schaden (Waffe)', 'wd'],
  coeff2: ['2. Treffer (Waffe)', 'wd'],
  coeff3: ['3. Treffer (Waffe)', 'wd'],
  tickCoeff: ['Pro Tick (Waffe)', 'wd'],
  healCoeff: ['Heilung', 'wd'],
  shieldCoeff: ['Schild', 'wd'],
  radius: ['Radius', 'm'],
  duration: ['Dauer', 's'],
  count: ['Anzahl', 'n'],
  jumps: ['Sprünge', 'n'],
  bounces: ['Abpraller', 'n'],
  chains: ['Kettenziele', 'n'],
  chainCount: ['Kettenziele', 'n'],
  knockback: ['Rückstoß', 'm'],
  channel: ['Kanalisierung', 's'],
  channelDuration: ['Kanalisierung', 's'],
  tickInterval: ['Tick-Abstand', 's'],
  pulseInterval: ['Puls-Abstand', 's'],
  healPct: ['Heilung (max. Leben)', 'pct'],
  allyHealPct: ['Heilung des Partners', 'pct'],
  partnerHealPct: ['Heilung des Partners', 'pct'],
  shieldPct: ['Schild (max. Leben)', 'pct'],
  allyShieldPct: ['Schild des Partners', 'pct'],
  resourceGain: ['Ressourcengewinn', 'n'],
  poisonStacks: ['Giftstapel', 'n'],
  bleedStacks: ['Blutungsstapel', 'n'],
  rotStacks: ['Fäulnisstapel', 'n'],
  dmgMul: ['Schadensmultiplikator', 'pct'],
  hpMul: ['Lebensmultiplikator', 'pct'],
  critBonus: ['Kritische Trefferchance', 'pct'],
  critDmgBonus: ['Kritischer Schaden', 'pct'],
  slowPct: ['Verlangsamung', 'pct'],
  executePct: ['Hinrichtungsbonus', 'pct'],
  executeBelow: ['Hinrichtungsschwelle', 'pct'],
  executeThreshold: ['Hinrichtungsschwelle', 'pct'],
  wallLength: ['Länge', 'm'],
  maxTraps: ['Maximale Fallen', 'n'],
  spearCount: ['Speere', 'n'],
  splitCount: ['Splitter', 'n'],
  ravens: ['Raben', 'n'],
  ranken: ['Ranken', 'n'],
  fuse: ['Zündzeit', 's'],
  leapTime: ['Sprungdauer', 's'],
  reviveDelay: ['Verzögerung', 's'],
  doomDelay: ['Verzögerung', 's'],
  spreadDeg: ['Streuwinkel', 'n'],
};

/** German stems for the `<stem>Coeff` / `<stem>Radius` / `<stem>Duration` naming pattern. */
const STEM: Record<string, string> = {
  explode: 'Explosion',
  meteor: 'Meteor',
  vortex: 'Wirbel',
  burst: 'Ausbruch',
  tick: 'Tick',
  heal: 'Heilung',
  trail: 'Spur',
  root: 'Verwurzelung',
  stun: 'Betäubung',
  slow: 'Verlangsamung',
  mark: 'Markierung',
  bloom: 'Blüten',
  finisher: 'Finisher',
  impact: 'Einschlag',
  final: 'Schlussschlag',
  counter: 'Konter',
  leap: 'Sprung',
  slam: 'Aufschlag',
  beam: 'Strahl',
  split: 'Splitter',
  doom: 'Verdammnis',
  spread: 'Ausbreitung',
  curse: 'Fluch',
  weaken: 'Schwächung',
  silence: 'Stille',
  blind: 'Blendung',
  bless: 'Segen',
  might: 'Macht',
  field: 'Feld',
  stealth: 'Tarnung',
  fear: 'Furcht',
  end: 'Ende',
  quake: 'Beben',
  cleave: 'Rundschlag',
  pull: 'Sog',
  mirror: 'Spiegel',
  bonus: 'Bonus',
  direct: 'Direkt',
  ring: 'Ring',
  crush: 'Zermalmen',
  splinter: 'Splitter',
  fragment: 'Fragment',
  reflect: 'Reflexion',
  thorns: 'Dornen',
  hot: 'Regeneration',
  trailHeal: 'Spurheilung',
  bloomHeal: 'Blütenheilung',
  minionLeap: 'Dienersprung',
  beamTick: 'Strahl-Tick',
  ambush: 'Hinterhalt',
  parry: 'Parade',
  taunt: 'Spott',
};

const SUFFIX: [RegExp, string, Unit][] = [
  [/^(\w+?)Coeff$/, 'Schaden (Waffe)', 'wd'],
  [/^(\w+?)Radius$/, 'Radius', 'm'],
  [/^(\w+?)(?:Duration|Dur)$/, 'Dauer', 's'],
  [/^(\w+?)Window$/, 'Zeitfenster', 's'],
  [/^(\w+?)Range$/, 'Reichweite', 'm'],
  [/^(\w+?)Chance$/, 'Chance', 'pct'],
  [/^(\w+?)Bonus$/, 'Bonus', 'pct'],
];

function statusName(id: string): string | null {
  return (DB.statuses.find(id) as { name?: string } | undefined)?.name ?? null;
}

/** German label + unit of an ability parameter, or null when the panel has no wording for it. */
export function paramLabel(key: string): { label: string; unit: Unit } | null {
  const exact = EXACT[key];
  if (exact) return { label: exact[0], unit: exact[1] };
  let m = /^st_(\w+?)_stacks$/.exec(key);
  if (m) {
    const s = statusName(m[1] as string);
    return s ? { label: `${s}: Stapel`, unit: 'n' } : null;
  }
  m = /^st_(\w+?)_dur$/.exec(key);
  if (m) {
    const s = statusName(m[1] as string);
    return s ? { label: `${s}: Dauer`, unit: 's' } : null;
  }
  m = /^st_(\w+)$/.exec(key);
  if (m) {
    const s = statusName(m[1] as string);
    return s ? { label: `${s}: Chance`, unit: 'pct' } : null;
  }
  for (const [re, word, unit] of SUFFIX) {
    const hit = re.exec(key);
    if (!hit) continue;
    const stem = STEM[hit[1] as string];
    if (!stem) return null;
    return { label: `${stem}: ${word}`, unit };
  }
  return null;
}

export function fmtUnit(value: number, unit: Unit): string {
  switch (unit) {
    case 'wd':
      // share of weapon damage; the label says "(Waffe)"
      return fmtPercent(value);
    case 'm':
      return fmtMeters(value);
    case 's':
      return fmtSeconds(value);
    case 'pct':
      return fmtPercent(value);
    default:
      return fmtNum(value, 2);
  }
}

const DTYPE_NAMES: Record<string, string> = {
  physical: 'Physisch',
  fire: 'Feuer',
  frost: 'Frost',
  lightning: 'Blitz',
  poison: 'Gift',
  shadow: 'Schatten',
  holy: 'Heilig',
  arcane: 'Arkan',
  nature: 'Natur',
  soul: 'Seele',
};

// ── hypothetical builds ──────────────────────────────────────────────────────

function grantsOf(bundle: ModBundle | undefined, out: string[]): void {
  if (bundle?.grantAbilities) for (const id of bundle.grantAbilities) if (!out.includes(id)) out.push(id);
}

/** Abilities a node unlocks (any rank). */
export function grantedBy(node: TalentNode): string[] {
  const out: string[] = [];
  grantsOf(node.atRank1, out);
  grantsOf(node.perRank, out);
  grantsOf(node.atMax, out);
  return out;
}

/** Abilities whose tooltip the node can change: previewAbility first, then everything it grants. */
export function previewAbilityIds(node: TalentNode): string[] {
  const out: string[] = [];
  if (node.previewAbility) out.push(node.previewAbility);
  for (const id of grantedBy(node)) if (!out.includes(id)) out.push(id);
  return out.filter((id) => DB.abilities.has(id));
}

/** Loadout + campaign view with the node set to `rank` (0 removes it). */
export function hypothetical(profile: Profile, classId: ClassId, tree: TalentTreeDef, nodeId: string, rank: number): { loadout: PlayerLoadout; campaign: CampaignView } {
  const loadout = buildLoadout(profile, classId);
  const campaign = toCampaignView(profile.campaign);
  const target = treePool(tree) === 'coop' ? (campaign.coopTalents = { ...campaign.coopTalents }) : (loadout.talents = { ...loadout.talents });
  if (rank > 0) target[nodeId] = rank;
  else delete target[nodeId];
  return { loadout, campaign };
}

function costText(cost: number, resource: string): string {
  if (cost > 0) return `${fmtNum(cost, 1)} ${resource}`;
  if (cost < 0) return `erzeugt ${fmtNum(-cost, 1)} ${resource}`;
  return 'keine';
}

function row(key: string, label: string, before: number, after: number, fmt: (v: number) => string, higherIsBetter: boolean | null, isNew: boolean): PreviewRow {
  const changed = Math.abs(before - after) > 1e-6;
  return {
    key,
    label,
    before: isNew ? null : fmt(before),
    after: fmt(after),
    changed: !isNew && changed,
    better: isNew || !changed || higherIsBetter === null ? null : after > before === higherIsBetter,
  };
}

/**
 * Before / after tooltips for every ability the node touches. `classId` must be the class whose build is
 * compiled (previews need a character); returns [] when the node has nothing to preview.
 */
export function abilityPreviews(profile: Profile, classId: ClassId | null, treeId: string, nodeId: string): AbilityPreview[] {
  const tree = DB.talentTrees.find(treeId);
  const node = tree?.nodes.find((n) => n.id === nodeId);
  if (!tree || !node || !classId || !DB.classes.has(classId) || !profile.characters[classId]) return [];
  if (tree.classId && tree.classId !== classId) return [];
  const ids = previewAbilityIds(node);
  if (ids.length === 0) return [];

  const ranks = (treePool(tree) === 'coop' ? profile.campaign.pact.talents : treePool(tree) === 'class' ? profile.characters[classId]?.talents : profile.characterTalents) ?? {};
  const rank = ranks[nodeId] ?? 0;
  const maxed = rank >= node.maxRank;
  const fromRank = maxed ? 0 : rank;
  const toRank = maxed ? rank : rank + 1;
  const a = hypothetical(profile, classId, tree, nodeId, fromRank);
  const b = hypothetical(profile, classId, tree, nodeId, toRank);
  const resource = DB.classes.get(classId).resource.name;
  const grants = grantedBy(node);
  const columns: [string, string] = maxed ? ['Ohne Talent', 'Aktuell'] : rank === 0 ? ['Jetzt', node.maxRank > 1 ? 'Rang 1' : 'Mit Talent'] : [`Rang ${rank}`, `Rang ${rank + 1}`];

  const out: AbilityPreview[] = [];
  for (const id of ids) {
    const ability = DB.abilities.get(id);
    const before = abilityTooltip(id, a.loadout, a.campaign);
    const after = abilityTooltip(id, b.loadout, b.campaign);
    const isNew = grants.includes(id) && fromRank === 0;
    const rows: PreviewRow[] = [];
    if (before.damage > 0 || after.damage > 0) rows.push(row('damage', 'Erwarteter Schaden', before.damage, after.damage, fmtInt, true, isNew));
    if (before.cooldown > 0 || after.cooldown > 0) rows.push(row('cooldown', 'Abklingzeit', before.cooldown, after.cooldown, fmtSeconds, false, isNew));
    if (before.cost !== 0 || after.cost !== 0) rows.push(row('cost', 'Kosten', before.cost, after.cost, (v) => costText(v, resource), false, isNew));
    const core: [string, string, (v: number) => string, boolean | null][] = [
      ['range', 'Reichweite', fmtMeters, true],
      ['charges', 'Aufladungen', (v) => fmtNum(v, 0), true],
      ['windup', 'Wirkzeit', fmtSeconds, false],
      ['recover', 'Erholzeit', fmtSeconds, false],
    ];
    const done = new Set<string>(['range', 'charges', 'windup', 'recover']);
    for (const [key, label, fmt, hib] of core) {
      const x = before.params[key] ?? 0;
      const y = after.params[key] ?? 0;
      const differs = Math.abs(x - y) > 1e-6;
      // new abilities list range and charges, changed ones only what actually moves
      if (isNew ? (key === 'range' && y > 0) || (key === 'charges' && y > 1) : differs) rows.push(row(key, label, x, y, fmt, hib, isNew));
    }
    let otherChanges = 0;
    const keys = new Set<string>([...Object.keys(before.params), ...Object.keys(after.params)]);
    for (const key of keys) {
      if (done.has(key)) continue;
      const x = before.params[key] ?? 0;
      const y = after.params[key] ?? 0;
      if (Math.abs(x - y) <= 1e-6) continue;
      if (isNew) continue;
      const label = paramLabel(key);
      if (!label) {
        otherChanges++;
        continue;
      }
      const r = row(key, label.label, x, y, (v) => fmtUnit(v, label.unit), null, false);
      // a value the talent introduces (or removes) is absent, not "0 m"
      if (x === 0 && !(key in before.params)) r.before = '–';
      if (y === 0 && !(key in after.params)) r.after = '–';
      rows.push(r);
    }
    const notes: string[] = [];
    let newBehaviour = false;
    for (const f of after.flags) {
      if (before.flags.includes(f)) continue;
      if (f.startsWith('dtype:')) notes.push(`Schadensart wird zu ${DTYPE_NAMES[f.slice(6)] ?? f.slice(6)}`);
      else if (!f.startsWith('tag:')) newBehaviour = true;
    }
    out.push({
      ability,
      mode: isNew ? 'grant' : 'change',
      fromRank,
      toRank,
      columns,
      before,
      after,
      rows,
      otherChanges,
      newBehaviour,
      notes,
      numbersUnchanged: !isNew && otherChanges === 0 && rows.every((r) => !r.changed),
    });
  }
  return out;
}
