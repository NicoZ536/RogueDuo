/**
 * Co-op overview view models: what each class can contribute to a synergy (derived from ability / zone /
 * talent data), the synergy codex for the current pair, pact progress and soul acts.
 *
 * Capability derivation (best effort, data only — no content ids in here):
 *  - ability tags and damage types: AbilityDef.tags / dtype of all abilities owned by the class
 *  - statuses: `st_<status>` (and `<status>Stacks|Chance|Duration`) ability params, status ops of the class's
 *    zones, talents (`perRank` / `atRank1` / `atMax` triggers and ability mods) and the class passive; the ability tag
 *    `mark` means by convention "applies the death mark" (its script does it, there is no param)
 *  - `tag:<tag>` / `dtype:<type>` flags of ability mods, as in sim/build/ability.ts, when the class owns a matching ability
 *  - zone tags: ZoneDef.tags of zones whose id equals or extends an ability id of the class, or carries its id prefix
 */
import { DB } from '@/data/registry';
import type { AbilityDef, EffectOp, ModBundle, SoulActDef, SynergyDef } from '@/data/types';
import { MAX_PACT_LEVEL, levelProgress, pactXpToNext, poolPoints } from '@/meta';
import type { Profile } from '@/save/schema';
import { DAMAGE_TYPES, STATUS_IDS, type ClassId, type DamageType } from '@/shared/ids';

// ── class capabilities ───────────────────────────────────────────────────────

export interface ClassCaps {
  classId: ClassId;
  /** Capability keys: 'tag:<tag>', 'dtype:<type>', 'status:<id>', 'zone:<tag>'. */
  keys: Set<string>;
  /** Up to a few ability / talent names per key (for "who triggers it"). */
  sources: Map<string, string[]>;
  /** Ability ids behind each key; '' = a trigger or another effect that belongs to no single ability. */
  origins: Map<string, Set<string>>;
}

const DTYPE_SET = new Set<string>(DAMAGE_TYPES);
const capsCache = new Map<string, ClassCaps>();
let capsStamp = '';

function addCap(caps: ClassCaps, key: string, source: string, origin = ''): void {
  caps.keys.add(key);
  let origins = caps.origins.get(key);
  if (!origins) caps.origins.set(key, (origins = new Set()));
  origins.add(origin);
  let list = caps.sources.get(key);
  if (!list) caps.sources.set(key, (list = []));
  if (source && !list.includes(source)) list.push(source);
}

function scanEffects(caps: ClassCaps, effects: readonly EffectOp[] | undefined, source: string): void {
  if (!effects) return;
  for (const op of effects) {
    if (op.op === 'status') addCap(caps, `status:${op.status}`, source);
    else if (op.op === 'zone') {
      const zone = DB.zones.find(op.zone);
      if (zone) for (const tag of zone.tags) addCap(caps, `zone:${tag}`, source);
    }
  }
}

/** Same selector rules as the engine (sim/build/ability.ts): ability id, `slot:<slot>` or `tag:<tag>`. */
function selectorMatches(selector: string, a: AbilityDef): boolean {
  if (selector.startsWith('tag:')) return a.tags.includes(selector.slice(4));
  if (selector.startsWith('slot:')) return a.slot === selector.slice(5);
  return a.id === selector;
}

function scanBundle(caps: ClassCaps, bundle: ModBundle | undefined, source: string, abilities: readonly AbilityDef[]): void {
  if (!bundle) return;
  for (const trigger of bundle.triggers ?? []) scanEffects(caps, trigger.effects, source);
  for (const mod of bundle.abilityMods ?? []) {
    const status = statusOfParam(mod.param);
    if (status && (mod.value ?? 0) > 0) addCap(caps, `status:${status}`, source);
    // talents that turn an ability into another element / kind of attack
    if (mod.flag && (mod.flag.startsWith('tag:') || mod.flag.startsWith('dtype:'))) {
      for (const a of abilities) if (selectorMatches(mod.ability, a)) addCap(caps, mod.flag, source, a.id);
    }
  }
}

/** 'st_chill' / 'bleedStacks' → the status id the ability param stands for. */
export function statusOfParam(param: string | undefined): string | null {
  if (!param) return null;
  if (param.startsWith('st_')) {
    const id = param.slice(3);
    return (STATUS_IDS as readonly string[]).includes(id) ? id : null;
  }
  const m = /^([a-z]+)(Stacks|Chance|Duration|Dur)$/.exec(param);
  return m && (STATUS_IDS as readonly string[]).includes(m[1] as string) ? (m[1] as string) : null;
}

/** What a class can contribute to synergies, derived from its registered content (cached per registry state). */
export function classCaps(classId: ClassId): ClassCaps {
  const stamp = `${DB.abilities.size}/${DB.zones.size}/${DB.talentTrees.size}/${DB.classes.size}`;
  if (stamp !== capsStamp) {
    capsStamp = stamp;
    capsCache.clear();
  }
  const cached = capsCache.get(classId);
  if (cached) return cached;
  const caps: ClassCaps = { classId, keys: new Set(), sources: new Map(), origins: new Map() };
  const abilities = DB.abilities.all().filter((a) => a.owner === classId);
  // skills first so that "who triggers it" names real skills before basic attacks
  const rank = (a: AbilityDef): number => (a.slot === 'skill' ? 0 : a.slot === 'ultimate' ? 1 : a.slot === 'dash' ? 2 : 3);
  abilities.sort((a, b) => rank(a) - rank(b) || (a.unlockLevel ?? 99) - (b.unlockLevel ?? 99));
  for (const a of abilities) {
    for (const tag of a.tags) {
      addCap(caps, `tag:${tag}`, a.name, a.id);
      if (DTYPE_SET.has(tag)) addCap(caps, `dtype:${tag}`, a.name, a.id);
      if (tag === 'mark') addCap(caps, 'status:mark', a.name, a.id);
    }
    if (a.dtype) addCap(caps, `dtype:${a.dtype}`, a.name, a.id);
    for (const param of Object.keys(a.params)) {
      const status = statusOfParam(param);
      if (status && (a.params[param] as number) > 0) addCap(caps, `status:${status}`, a.name, a.id);
    }
  }
  // zones of talent variants have ids of their own ('dr_giftsporen'); they still carry the prefix of the class
  const prefix = abilities[0] ? abilities[0].id.slice(0, abilities[0].id.indexOf('_') + 1) : '';
  for (const zone of DB.zones.all()) {
    const owner = abilities.find((a) => zone.id === a.id || zone.id.startsWith(a.id + '_'));
    if (!owner && !(prefix && zone.id.startsWith(prefix))) continue;
    const source = owner?.name ?? zone.name ?? '';
    for (const tag of zone.tags) addCap(caps, `zone:${tag}`, source, owner?.id);
    scanEffects(caps, zone.enemyTick, source);
    scanEffects(caps, zone.trap?.trigger, source);
  }
  for (const tree of DB.talentTrees.all()) {
    if (tree.classId !== classId) continue;
    for (const node of tree.nodes) {
      scanBundle(caps, node.perRank, node.name, abilities);
      scanBundle(caps, node.atRank1, node.name, abilities);
      scanBundle(caps, node.atMax, node.name, abilities);
    }
  }
  const def = DB.classes.find(classId);
  if (def) scanBundle(caps, def.passive.bundle, def.passive.name, abilities);
  capsCache.set(classId, caps);
  return caps;
}

// ── synergy halves ───────────────────────────────────────────────────────────

const DTYPE_NAMES: Record<DamageType, string> = {
  physical: 'physischer Schaden',
  fire: 'Feuerschaden',
  frost: 'Frostschaden',
  lightning: 'Blitzschaden',
  poison: 'Giftschaden',
  shadow: 'Schattenschaden',
  holy: 'Lichtschaden',
  soul: 'Seelenschaden',
  arcane: 'Arkanschaden',
  nature: 'Naturschaden',
};

const TAG_NAMES: Record<string, string> = {
  melee: 'Nahkampfangriff',
  ranged: 'Fernkampfangriff',
  spell: 'Zauber',
  aoe: 'Flächenangriff',
  projectile: 'Geschoss',
  fire: 'Feuerfähigkeit',
  frost: 'Frostfähigkeit',
  lightning: 'Blitzfähigkeit',
  poison: 'Giftfähigkeit',
  shadow: 'Schattenfähigkeit',
  holy: 'Lichtfähigkeit',
  soul: 'Seelenfähigkeit',
  arcane: 'Arkanfähigkeit',
  nature: 'Naturfähigkeit',
  physical: 'physischer Angriff',
  explosive: 'Explosion',
  holy_lance: 'Lichtlanze',
  wind: 'Windfähigkeit',
  heal: 'Heilung',
  summon: 'Beschwörung',
  trap: 'Falle',
  movement: 'Bewegungsfähigkeit',
  channel: 'kanalisierte Fähigkeit',
  shield: 'Schildfähigkeit',
};

const ZONE_NAMES: Record<string, string> = {
  wind: 'Windzone',
  fire_field: 'Feuerfeld',
  ice_field: 'Eisfeld',
  heal_circle: 'Heilkreis',
  shadow_trap: 'Schattenfalle',
  poison_cloud: 'Giftwolke',
  thorns: 'Dornenfeld',
  water: 'Wasserfläche',
  rift: 'Riss',
};

export interface SynergyHalf {
  /** All keys must be provided by the same class. */
  keys: string[];
  label: string;
}

const statusName = (id: string): string => DB.statuses.find(id)?.name ?? 'Statuseffekt';
const tagName = (tag: string): string => TAG_NAMES[tag] ?? 'besondere Fähigkeit';
const zoneName = (tag: string): string => ZONE_NAMES[tag] ?? 'Zone';

/** The two halves of a synergy trigger as capability requirements with German labels. */
export function synergyHalves(def: SynergyDef): [SynergyHalf, SynergyHalf] {
  const t = def.trigger;
  switch (t.kind) {
    case 'status_hit': {
      const keys: string[] = [];
      const parts: string[] = [];
      if (t.dtype) {
        keys.push(`dtype:${t.dtype}`);
        parts.push(DTYPE_NAMES[t.dtype]);
      }
      if (t.tag) {
        keys.push(`tag:${t.tag}`);
        parts.push(tagName(t.tag));
      }
      return [{ keys: [`status:${t.status}`], label: statusName(t.status) }, { keys, label: parts.join(' als ') || 'ein Treffer' }];
    }
    case 'zone_ability':
      return [{ keys: [`zone:${t.zoneTag}`], label: zoneName(t.zoneTag) }, { keys: [`tag:${t.abilityTag}`], label: tagName(t.abilityTag) }];
    case 'status_status':
      return [{ keys: [`status:${t.a}`], label: statusName(t.a) }, { keys: [`status:${t.b}`], label: statusName(t.b) }];
    case 'zone_zone':
      return [{ keys: [`zone:${t.a}`], label: zoneName(t.a) }, { keys: [`zone:${t.b}`], label: zoneName(t.b) }];
    case 'ability_ability':
      return [{ keys: [`tag:${t.tagA}`], label: tagName(t.tagA) }, { keys: [`tag:${t.tagB}`], label: tagName(t.tagB) }];
  }
}

export const TRIGGER_KIND_LABEL: Record<SynergyDef['trigger']['kind'], string> = {
  status_hit: 'Status + Treffer',
  zone_ability: 'Zone + Fähigkeit',
  status_status: 'Status + Status',
  zone_zone: 'Zone + Zone',
  ability_ability: 'Fähigkeit + Fähigkeit',
};

function provides(caps: ClassCaps | null, half: SynergyHalf): boolean {
  return !!caps && half.keys.every((k) => caps.keys.has(k));
}

/** One class alone: an ability never reacts with the zone it placed itself, so a zone needs a second ability. */
function providesAlone(caps: ClassCaps | null, def: SynergyDef, halves: readonly [SynergyHalf, SynergyHalf]): boolean {
  if (!caps || !provides(caps, halves[0]) || !provides(caps, halves[1])) return false;
  if (def.trigger.kind !== 'zone_ability') return true;
  const zones = caps.origins.get(halves[0].keys[0] as string) as Set<string>;
  const hits = caps.origins.get(halves[1].keys[0] as string) as Set<string>;
  for (const z of zones) for (const h of hits) if (z !== h || z === '') return true;
  return false;
}

function sourcesFor(caps: ClassCaps, half: SynergyHalf): string[] {
  // abilities that satisfy every key of the half, else those of the first key
  const lists = half.keys.map((k) => caps.sources.get(k) ?? []);
  const first = lists[0] ?? [];
  const all = first.filter((name) => lists.every((l) => l.includes(name)));
  return (all.length ? all : first).slice(0, 3);
}

export type SynergyAvailability = 'duo' | 'solo' | 'none';

export interface SynergyRole {
  /** 0 = first class given (local player), 1 = second (partner). */
  player: number;
  half: SynergyHalf;
  /** Ability / talent names of that player's class that provide the half. */
  sources: string[];
}

export interface SynergyEntry {
  def: SynergyDef;
  kind: string;
  halves: [SynergyHalf, SynergyHalf];
  /** duo = the current pair can trigger it together; solo = one class alone (elemental reaction); none. */
  availability: SynergyAvailability;
  /** Who provides which half for the best available combination (empty when 'none'). */
  roles: SynergyRole[];
}

/**
 * The synergy codex for a pair of classes (second = null when playing alone). Possible synergies come first
 * (duo, then solo reactions), each group sorted by name.
 */
export function synergyCodex(classes: readonly [ClassId | null, ClassId | null]): SynergyEntry[] {
  const caps = [classes[0] ? classCaps(classes[0]) : null, classes[1] ? classCaps(classes[1]) : null] as const;
  const out: SynergyEntry[] = DB.synergies.all().map((def) => {
    const halves = synergyHalves(def);
    let availability: SynergyAvailability = 'none';
    let roles: SynergyRole[] = [];
    const role = (player: number, half: SynergyHalf): SynergyRole => ({ player, half, sources: sourcesFor(caps[player] as ClassCaps, half) });
    if (caps[0] && caps[1]) {
      if (provides(caps[0], halves[0]) && provides(caps[1], halves[1])) {
        availability = 'duo';
        roles = [role(0, halves[0]), role(1, halves[1])];
      } else if (provides(caps[1], halves[0]) && provides(caps[0], halves[1])) {
        availability = 'duo';
        roles = [role(1, halves[0]), role(0, halves[1])];
      }
    }
    if (availability === 'none' && !def.requiresTwoPlayers) {
      for (const player of [0, 1]) {
        if (providesAlone(caps[player] ?? null, def, halves)) {
          availability = 'solo';
          roles = [role(player, halves[0]), role(player, halves[1])];
          break;
        }
      }
    }
    return { def, kind: TRIGGER_KIND_LABEL[def.trigger.kind], halves, availability, roles };
  });
  const rank: Record<SynergyAvailability, number> = { duo: 0, solo: 1, none: 2 };
  out.sort((a, b) => rank[a.availability] - rank[b.availability] || a.def.name.localeCompare(b.def.name, 'de'));
  return out;
}

// ── pact & soul acts ─────────────────────────────────────────────────────────

export interface PactView {
  level: number;
  maxLevel: number;
  xp: number;
  xpToNext: number;
  /** 0..1 inside the level. */
  progress: number;
  points: { total: number; spent: number; free: number };
  /** Synergies triggered over the whole campaign (the only synergy statistic the campaign tracks). */
  synergies: number;
  revives: number;
}

export function pactView(profile: Profile): PactView {
  const pact = profile.campaign.pact;
  return {
    level: pact.level,
    maxLevel: MAX_PACT_LEVEL,
    xp: pact.xp,
    xpToNext: pact.level >= MAX_PACT_LEVEL ? 0 : pactXpToNext(pact.level),
    progress: levelProgress(pact.level, pact.xp, MAX_PACT_LEVEL, pactXpToNext),
    points: poolPoints(profile, 'coop'),
    synergies: profile.campaign.stats.synergies,
    revives: profile.campaign.stats.revives,
  };
}

export interface SoulActOption {
  def: SoulActDef;
  unlocked: boolean;
  equipped: boolean;
  /** Name of the co-op talent that unlocks it (when locked). */
  unlockTalent: string | null;
}

/** All soul acts with their unlock state for the local player. */
export function soulActOptions(profile: Profile, equippedId: string | undefined): SoulActOption[] {
  const talents = profile.campaign.pact.talents;
  const nodeName = (id: string): string | null => {
    for (const tree of DB.talentTrees.all()) {
      if (tree.pool !== 'coop') continue;
      const node = tree.nodes.find((n) => n.id === id);
      if (node) return node.name;
    }
    return null;
  };
  return DB.soulActs.all().map((def) => {
    const unlocked = !def.unlockNode || (talents[def.unlockNode] ?? 0) >= 1;
    return { def, unlocked, equipped: def.id === equippedId, unlockTalent: unlocked || !def.unlockNode ? null : nodeName(def.unlockNode) };
  });
}

/** 0..4 bars and a German label for a link quality. */
export function linkQualityText(q: number): string {
  const v = Math.max(0, Math.min(4, Math.round(q)));
  return ['Keine Verbindung', 'Schwach', 'Mäßig', 'Gut', 'Ausgezeichnet'][v] as string;
}
