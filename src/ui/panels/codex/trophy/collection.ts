/**
 * Trophy hall view model (pure) of the collection: unique items by class, sets and artifacts. An entry is found as
 * soon as the player has ever owned it (Profile.collection, src/meta/collection.ts); every entry says where it comes
 * from without naming regions, enemies or quests the players do not know yet.
 */
import { DB } from '@/data/registry';
import type { ArtifactDef, RecipeDef, RewardDef, SetDef, UniqueItemDef } from '@/data/types';
import { KIND_NAMES, regionUnlocked } from '@/meta';
import type { CampaignState, Profile } from '@/save/schema';
import { CLASS_IDS, RARITIES, type ClassId, type Rarity } from '@/shared/ids';
import { difficultyInfo, regionName } from '../shared/names';

export type CollectionKind = 'unique' | 'set' | 'artifact';

export interface CollectionItemVm {
  id: string;
  found: boolean;
  name: string;
  /** Glyph id without tint for unfound items (drawn as a silhouette). */
  icon: string;
  rarity: Rarity;
  /** "Helm", "Ring", "Artefakt" … */
  kind: string;
}

export interface CollectionSectionVm {
  key: string;
  title: string;
  found: number;
  items: CollectionItemVm[];
}

export interface CollectionPageVm {
  kind: CollectionKind;
  label: string;
  found: number;
  total: number;
  sections: CollectionSectionVm[];
}

export interface CollectionVm {
  found: number;
  total: number;
  pages: CollectionPageVm[];
}

const glyph = (icon: string): string => icon.split(':')[0]!;

function uniqueItem(u: UniqueItemDef, owned: ReadonlySet<string>): CollectionItemVm {
  const base = DB.itemBases.find(u.base);
  const shape = glyph(base?.icon ?? 'question');
  const found = owned.has(u.id);
  return { id: u.id, found, name: u.name, icon: found ? `${shape}:${u.rarity}` : shape, rarity: u.rarity, kind: base ? KIND_NAMES[base.kind] : 'Gegenstand' };
}

function artifactItem(a: ArtifactDef, owned: ReadonlySet<string>): CollectionItemVm {
  const found = owned.has(a.id);
  return { id: a.id, found, name: a.name, icon: found ? a.icon : glyph(a.icon), rarity: a.rarity, kind: KIND_NAMES.artifact };
}

function section(key: string, title: string, items: CollectionItemVm[]): CollectionSectionVm {
  return { key, title, found: items.filter((i) => i.found).length, items };
}

function page(kind: CollectionKind, label: string, sections: CollectionSectionVm[]): CollectionPageVm {
  const filled = sections.filter((s) => s.items.length > 0);
  return { kind, label, sections: filled, found: filled.reduce((n, s) => n + s.found, 0), total: filled.reduce((n, s) => n + s.items.length, 0) };
}

const byRarity = (a: { rarity: Rarity; name: string }, b: { rarity: Rarity; name: string }): number => RARITIES.indexOf(a.rarity) - RARITIES.indexOf(b.rarity) || a.name.localeCompare(b.name, 'de');
const className = (id: ClassId): string => DB.classes.find(id)?.name ?? id;

export function collectionVm(profile: Profile): CollectionVm {
  const owned = new Set(profile.collection ?? []);
  const singles = DB.uniques.all().filter((u) => !u.set);
  const pick = (test: (u: UniqueItemDef) => boolean): CollectionItemVm[] => singles.filter(test).sort(byRarity).map((u) => uniqueItem(u, owned));
  const uniques = [
    section('all', 'Für alle Klassen', pick((u) => !u.classes || u.classes.length !== 1)),
    ...CLASS_IDS.map((id) => section(id, className(id), pick((u) => u.classes?.length === 1 && u.classes[0] === id))),
  ];
  const sets = DB.sets.all().map((s) => section(s.id, s.classes ? `${s.name} · ${s.classes.map(className).join(', ')}` : s.name, s.pieces.map((id) => DB.uniques.find(id)).filter((u): u is UniqueItemDef => !!u).map((u) => uniqueItem(u, owned))));
  const artifacts = DB.artifacts.all().slice().sort(byRarity);
  const pages = [
    page('unique', 'Einzelstücke', uniques),
    page('set', 'Sets', sets),
    page('artifact', 'Artefakte', [
      section('any', 'In allen Gebieten', artifacts.filter((a) => !a.region).map((a) => artifactItem(a, owned))),
      section('region', 'An ein Gebiet gebunden', artifacts.filter((a) => a.region).map((a) => artifactItem(a, owned))),
    ]),
  ];
  return { pages, found: pages.reduce((n, p) => n + p.found, 0), total: pages.reduce((n, p) => n + p.total, 0) };
}

// ── details and sources ──────────────────────────────────────────────────────

export interface CollectionDetailVm {
  item: CollectionItemVm;
  title: string;
  sub: string;
  body: string;
  /** Where it comes from: "Fundort", "Schwierigkeit", "Herstellung" … */
  sources: { label: string; value: string }[];
}

/** Does the reward hand out exactly this unique / artifact? */
function hands(reward: RewardDef | undefined, id: string): boolean {
  return !!reward?.items?.some((i) => i.unique === id || i.artifact === id);
}

function dropPlace(c: CampaignState, def: { region?: UniqueItemDef['region']; boss?: string }): string {
  if (def.boss) {
    const boss = DB.enemies.find(def.boss);
    return boss && c.bestiary[boss.id] !== undefined ? `Beute von „${boss.name}“` : 'Beute eines Bosses, dem ihr noch nicht begegnet seid';
  }
  if (def.region) return regionUnlocked(c, def.region) ? `Beute im Gebiet „${regionName(def.region)}“` : 'Beute in einem Gebiet, das ihr noch nicht erreicht habt';
  return 'Beute in allen Gebieten';
}

function sources(profile: Profile, id: string, def: UniqueItemDef | ArtifactDef): CollectionDetailVm['sources'] {
  const c = profile.campaign;
  const out = [{ label: 'Fundort', value: dropPlace(c, def) }];
  const limits = def as Partial<Pick<UniqueItemDef, 'minDifficulty' | 'ngPlus' | 'classes'>>;
  if (limits.ngPlus) out.push({ label: 'Schwierigkeit', value: 'Nur in der Ewigen Finsternis' });
  else if (limits.minDifficulty) out.push({ label: 'Schwierigkeit', value: `Ab ${difficultyInfo(limits.minDifficulty).name}` });
  if (limits.classes) out.push({ label: 'Klasse', value: limits.classes.map(className).join(', ') });
  const makes = (r: RecipeDef): boolean => (r.output.t === 'item' && r.output.unique === id) || (r.output.t === 'artifact' && r.output.id === id);
  const recipe = DB.recipes.all().find(makes);
  if (recipe) out.push({ label: 'Herstellung', value: `${DB.hubBuildings.find(recipe.building)?.name ?? 'Zuflucht'}, Stufe ${recipe.requiresLevel}` });
  const quest = DB.quests.all().find((q) => hands(q.rewards, id));
  if (quest) out.push({ label: 'Belohnung', value: c.quests[quest.id] ? `Auftrag „${quest.name}“` : 'Ein Auftrag, den ihr noch nicht erhalten habt' });
  if (DB.dialogs.all().some((d) => d.choices?.some((ch) => hands(ch.reward, id)))) out.push({ label: 'Belohnung', value: 'Eine Entscheidung in der Geschichte' });
  return out;
}

function setLines(set: SetDef, owned: ReadonlySet<string>): string {
  const have = set.pieces.filter((id) => owned.has(id)).length;
  return [`Set „${set.name}“ – ${have} von ${set.pieces.length} Teilen gefunden`, ...set.bonuses.map((b) => b.desc)].join('\n');
}

export function collectionDetail(profile: Profile, id: string): CollectionDetailVm | null {
  const owned = new Set(profile.collection ?? []);
  const unique = DB.uniques.find(id);
  const artifact = unique ? undefined : DB.artifacts.find(id);
  const def = unique ?? artifact;
  if (!def) return null;
  const item = unique ? uniqueItem(unique, owned) : artifactItem(artifact!, owned);
  const parts: string[] = [];
  if (!item.found) parts.push('Dieser Platz ist noch leer. Sobald ihr das Stück einmal besessen habt, bleibt es hier ausgestellt – auch wenn ihr es zerlegt.');
  else if (unique) {
    const power = DB.legendaryPowers.find(unique.power);
    if (power) parts.push(`${power.name}: ${power.desc}`);
    parts.push(unique.lore);
  } else parts.push(artifact!.desc, artifact!.lore);
  const set = unique?.set ? DB.sets.find(unique.set) : undefined;
  if (set) parts.push(item.found ? setLines(set, owned) : `Teil des Sets „${set.name}“`);
  return { item, title: item.found ? item.name : 'Noch nicht gefunden', sub: item.kind, body: parts.join('\n\n'), sources: sources(profile, id, def) };
}
