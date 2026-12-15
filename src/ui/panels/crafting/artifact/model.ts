/** View models of the artifact master tabs: identification, artifact levels, resonances. Pure functions. */
import { DB } from '@/data/registry';
import type { ArtifactDef, ItemInstance } from '@/data/types';
import { ECONOMY } from '@/data/content/items/economy';
import type { Profile } from '@/save/schema';
import { FEATURE, artifactUpgradeCost, equippedItems, findItem, formatStatValue, hasFeature, identifyCost, maxArtifactLevel, resonancesOf, statName } from '@/meta';
import { costAffordable, costRows, type CostRow } from '../shared/model';

// ── Identify ─────────────────────────────────────────────────────────────────

export function isUnidentified(item: ItemInstance): boolean {
  return !!item.artifact && item.identified === false;
}

export function isKnownArtifact(item: ItemInstance): boolean {
  return !!item.artifact && item.identified !== false;
}

export interface IdentifyModel {
  item: ItemInstance;
  cost: CostRow[];
  /** The building offers identification. */
  offered: boolean;
  canPay: boolean;
  /** Scrolls of identification in stock and the scroll's name. */
  scrolls: number;
  scrollName: string;
}

export function identifyModel(profile: Profile, item: ItemInstance): IdentifyModel {
  const cost = costRows(profile, identifyCost(item));
  return {
    item,
    cost,
    offered: hasFeature(profile.campaign, FEATURE.ART_IDENTIFY),
    canPay: costAffordable(cost),
    scrolls: profile.consumables[ECONOMY.identifyScroll] ?? 0,
    scrollName: DB.consumables.find(ECONOMY.identifyScroll)?.name ?? 'Schriftrolle der Identifikation',
  };
}

// ── Improve ──────────────────────────────────────────────────────────────────

export interface ImproveModel {
  item: ItemInstance;
  def: ArtifactDef;
  level: number;
  /** Highest level the chamber reaches now / the artifact's own maximum. */
  cap: number;
  max: number;
  /** Per-level stats: total at the current level → total at the next level. */
  lines: { label: string; from: string; to: string }[];
  /** True when the artifact grows only through its description (no numeric per-level stats). */
  noNumbers: boolean;
  cost: CostRow[];
  affordable: boolean;
  limit: 'none' | 'cap' | 'max' | 'closed';
}

export function improveModel(profile: Profile, uid: string): ImproveModel | null {
  const loc = findItem(profile, uid);
  const def = loc && loc.where !== 'mailbox' && isKnownArtifact(loc.item) ? DB.artifacts.find(loc.item.artifact) : undefined;
  if (!loc || !def) return null;
  const item = loc.item;
  const level = item.artifactLevel ?? 0;
  const cap = maxArtifactLevel(profile.campaign, def);
  const limit: ImproveModel['limit'] = level >= def.maxLevel ? 'max' : cap <= 0 ? 'closed' : level >= cap ? 'cap' : 'none';
  const stats = def.perLevel?.stats ?? [];
  const lines =
    limit === 'max'
      ? []
      : stats.map((s) => {
          // the base bundle may carry the same stat: show the real totals of the artifact
          const base = (def.bundle.stats ?? []).filter((b) => b.stat === s.stat && b.op === s.op).reduce((sum, b) => sum + b.value, 0);
          return { label: statName(s.stat), from: formatStatValue(s.stat, s.op, base + s.value * level), to: formatStatValue(s.stat, s.op, base + s.value * (level + 1)) };
        });
  const cost = costRows(profile, artifactUpgradeCost(item));
  return { item, def, level, cap, max: def.maxLevel, lines, noNumbers: stats.length === 0, cost, affordable: costAffordable(cost), limit };
}

// ── Resonances ───────────────────────────────────────────────────────────────

export interface ResonanceView {
  key: string;
  a: ArtifactDef;
  b: ArtifactDef;
  /** Title before the colon of the description ("Blutopfer") and the effect text after it. */
  title: string;
  effect: string;
  /**
   * active = both worn by the active class · ready = both owned, not both worn · hint = one half owned.
   */
  state: 'active' | 'ready' | 'hint';
  /** For hints: the half the player owns and the missing one. */
  owned?: ArtifactDef;
  missing?: ArtifactDef;
  /** Region where the missing half is found, if it is region-bound. */
  missingRegion?: string;
}

/** Ids of identified artifacts the profile owns (stash + all characters) and those worn by the active class. */
export function ownedArtifacts(profile: Profile): { owned: Set<string>; worn: Set<string> } {
  const owned = new Set<string>();
  const worn = new Set<string>();
  for (const it of profile.inventory) if (isKnownArtifact(it)) owned.add(it.artifact as string);
  for (const classId of Object.keys(profile.characters) as (keyof Profile['characters'])[]) {
    const ch = profile.characters[classId];
    if (!ch) continue;
    for (const it of equippedItems(ch)) {
      if (!isKnownArtifact(it)) continue;
      owned.add(it.artifact as string);
      if (classId === profile.activeClass) worn.add(it.artifact as string);
    }
  }
  return { owned, worn };
}

export function resonanceViews(profile: Profile): ResonanceView[] {
  const { owned, worn } = ownedArtifacts(profile);
  const out: ResonanceView[] = [];
  const seen = new Set<string>();
  for (const id of owned) {
    const self = DB.artifacts.find(id);
    if (!self) continue;
    for (const r of resonancesOf(id)) {
      const key = [self.id, r.partner.id].sort().join('|');
      if (seen.has(key)) continue;
      seen.add(key);
      const colon = r.desc.indexOf(':');
      const view: ResonanceView = {
        key,
        a: self,
        b: r.partner,
        title: colon > 0 ? r.desc.slice(0, colon).trim() : 'Resonanz',
        effect: colon > 0 ? r.desc.slice(colon + 1).trim() : r.desc,
        state: !owned.has(r.partner.id) ? 'hint' : worn.has(self.id) && worn.has(r.partner.id) ? 'active' : 'ready',
      };
      if (view.state === 'hint') {
        view.owned = self;
        view.missing = r.partner;
        const region = r.partner.region ? DB.regions.find(r.partner.region)?.name : undefined;
        if (region) view.missingRegion = region;
      }
      out.push(view);
    }
  }
  const order = { active: 0, ready: 1, hint: 2 };
  return out.sort((x, y) => order[x.state] - order[y.state] || x.title.localeCompare(y.title, 'de'));
}
