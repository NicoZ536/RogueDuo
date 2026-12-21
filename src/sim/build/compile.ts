/**
 * Build compilation: PlayerLoadout + CampaignView (+ run boons / modifiers) → CompiledBuild.
 *
 * Sources (GAME_DESIGN §2): class base stats + perLevel, class passive, talents (perRank×rank, atRank1, atMax),
 * items (implicit × (1 + 0.08×upgrade), affixes, legendary power, set bonuses, enchant, weapon mods),
 * artifacts (bundle, perLevel×artifactLevel, resonance), boons, elixirs, co-op talents, hub building bundles,
 * expedition modifier player bundles.
 *
 * Unknown ids never throw: the entry is skipped and a warning is collected in `CompiledBuild.warnings`.
 */
import { DB } from '../../data/registry';
import type { ClassDef, ModBundle, StatId, TalentNode, TalentTreeDef, TriggerDef } from '../../data/types';
import type { WeaponFamilyId } from '../../shared/ids';
import type { CampaignView, PlayerLoadout } from '../api';
import { S, StatBlock, statIndex } from '../core/stats';
import { resolveAbility, type AbilityModEntry, type ResolvedAbility } from './ability';

export const UPGRADE_IMPLICIT_SCALE = 0.08;
/** Potion charges every class has before talents / items (ClassDef.baseStats.potionCharges overrides it upwards only). */
export const DEFAULT_POTION_CHARGES = 3;

export interface CompiledTrigger {
  def: TriggerDef;
  /** Stable id for icd / counters. */
  id: string;
  /** Multiplier for the numeric magnitudes of the trigger's effects (rank / stacks). */
  scale: number;
}

export interface BuildExtras {
  /** Run boons: BoonDef id -> stacks. */
  boons?: Record<string, number>;
  /** Active ExpeditionModifierDef ids. */
  modifiers?: string[];
  /** Additional bundles (events, scripted run effects). */
  bundles?: ModBundle[];
}

export class CompiledBuild {
  readonly stats = new StatBlock();
  readonly flags = new Map<string, number>();
  /** Share of `flags` that comes from the shared co-op tree (it sits in both players' builds — team sums count it once). */
  readonly coopFlags = new Map<string, number>();
  readonly triggers: CompiledTrigger[] = [];
  readonly abilityMods: AbilityModEntry[] = [];
  readonly granted = new Set<string>();
  readonly warnings: string[] = [];
  weaponFamily: WeaponFamilyId;
  basicId = '';
  dashId = '';
  skillIds: [string, string, string] = ['', '', ''];
  ultimateId = '';
  private readonly cache = new Map<string, ResolvedAbility | null>();

  constructor(
    readonly classDef: ClassDef,
    readonly level: number,
  ) {
    this.weaponFamily = classDef.weapons[0];
  }

  hasFlag(flag: string): boolean {
    return this.flags.has(flag);
  }
  /** How many sources (× rank) set the flag. */
  flagCount(flag: string): number {
    return this.flags.get(flag) ?? 0;
  }
  /** Resolved ability (cached), or null for unknown ids. */
  ability(id: string): ResolvedAbility | null {
    if (!id) return null;
    let r = this.cache.get(id);
    if (r === undefined) {
      const def = DB.abilities.find(id);
      r = def ? resolveAbility(def, this.abilityMods) : null;
      this.cache.set(id, r);
    }
    return r;
  }
  warn(msg: string): void {
    if (this.warnings.length < 64) this.warnings.push(msg);
  }

  addBundle(bundle: ModBundle | undefined, mult: number, source: string, shared = false): void {
    if (!bundle || mult <= 0) return;
    if (shared && bundle.flags) for (const f of bundle.flags) this.coopFlags.set(f, (this.coopFlags.get(f) ?? 0) + mult);
    this.stats.applyMods(bundle.stats, mult);
    if (bundle.stats) {
      for (const m of bundle.stats) if (statIndex(m.stat) < 0) this.warn(`${source}: unknown stat "${m.stat}"`);
    }
    if (bundle.abilityMods) for (const m of bundle.abilityMods) this.abilityMods.push({ mod: m, mult });
    if (bundle.triggers) {
      for (let i = 0; i < bundle.triggers.length; i++) {
        const t = bundle.triggers[i];
        this.triggers.push({ def: t, id: t.id ?? `${source}#${i}`, scale: mult });
      }
    }
    if (bundle.grantAbilities) for (const a of bundle.grantAbilities) this.granted.add(a);
    if (bundle.flags) for (const f of bundle.flags) this.flags.set(f, (this.flags.get(f) ?? 0) + mult);
  }
}

// ── talent node index (rebuilt when trees are added) ──────────────────────────
let nodeIndex: Map<string, { node: TalentNode; tree: TalentTreeDef }> | null = null;
let nodeIndexSize = -1;
export function talentNode(id: string): { node: TalentNode; tree: TalentTreeDef } | undefined {
  if (!nodeIndex || nodeIndexSize !== DB.talentTrees.size) {
    nodeIndex = new Map();
    for (const tree of DB.talentTrees.all()) for (const node of tree.nodes) nodeIndex.set(node.id, { node, tree });
    nodeIndexSize = DB.talentTrees.size;
  }
  return nodeIndex.get(id);
}

function addTalent(b: CompiledBuild, nodeId: string, rank: number, coop: boolean, classId: string): void {
  if (!(rank > 0)) return;
  const e = talentNode(nodeId);
  if (!e) {
    b.warn(`unknown talent "${nodeId}"`);
    return;
  }
  const { node, tree } = e;
  const isCoopTree = tree.kind === 'coop' || tree.id === 'coop';
  if (coop !== isCoopTree) {
    b.warn(`talent "${nodeId}" is in the wrong pool (${tree.id})`);
    return;
  }
  if (tree.classId && tree.classId !== classId) {
    b.warn(`talent "${nodeId}" belongs to class ${tree.classId}`);
    return;
  }
  const r = Math.min(Math.floor(rank), node.maxRank);
  const src = `talent:${nodeId}`;
  b.addBundle(node.perRank, r, src, coop);
  b.addBundle(node.atRank1, 1, `${src}:r1`, coop);
  if (r >= node.maxRank) b.addBundle(node.atMax, 1, `${src}:max`, coop);
}

function addItems(b: CompiledBuild, loadout: PlayerLoadout): void {
  const cls = b.classDef;
  const setCounts = new Map<string, number>();
  const artifacts: string[] = [];
  for (const item of loadout.items) {
    if (!item) continue;
    const base = DB.itemBases.find(item.base);
    if (!base) {
      b.warn(`unknown item base "${item.base}" (item ${item.uid})`);
      continue;
    }
    if (base.kind === 'weapon') {
      const fam = base.weaponFamily;
      if (!fam || !cls.weapons.includes(fam)) {
        b.warn(`weapon "${item.base}" cannot be used by ${cls.id}`);
        continue;
      }
      b.weaponFamily = fam;
    }
    const scale = 1 + UPGRADE_IMPLICIT_SCALE * Math.max(0, Math.min(10, item.upgrade || 0));
    b.stats.applyMods(item.implicit, scale);
    for (const a of item.affixes) b.stats.apply(statIndex(a.stat), a.op, a.value);
    if (item.power) {
      const power = DB.legendaryPowers.find(item.power);
      if (power) b.addBundle(power.bundle, 1, `power:${power.id}`);
      else b.warn(`unknown legendary power "${item.power}"`);
    }
    if (item.set) setCounts.set(item.set, (setCounts.get(item.set) ?? 0) + 1);
    if (item.enchant) {
      const en = DB.enchants.find(item.enchant);
      if (en) b.addBundle(en.bundle, 1, `enchant:${en.id}:${item.uid}`);
      else b.warn(`unknown enchant "${item.enchant}"`);
    }
    if (item.weaponMods) {
      for (const id of item.weaponMods) {
        const wm = DB.weaponMods.find(id);
        if (wm) b.addBundle(wm.bundle, 1, `weaponmod:${id}:${item.uid}`);
        else b.warn(`unknown weapon mod "${id}"`);
      }
    }
    if (item.artifact) {
      const art = DB.artifacts.find(item.artifact);
      if (!art) {
        b.warn(`unknown artifact "${item.artifact}"`);
      } else if (art.needsIdentify && item.identified === false) {
        b.warn(`artifact "${art.id}" is not identified`);
      } else {
        b.addBundle(art.bundle, 1, `artifact:${art.id}`);
        const lvl = Math.max(0, Math.min(art.maxLevel, item.artifactLevel ?? 0));
        if (lvl > 0) b.addBundle(art.perLevel, lvl, `artifact:${art.id}:lvl`);
        artifacts.push(art.id);
      }
    }
  }
  for (const [setId, count] of setCounts) {
    const set = DB.sets.find(setId);
    if (!set) {
      b.warn(`unknown set "${setId}"`);
      continue;
    }
    for (const bonus of set.bonuses) if (count >= bonus.count) b.addBundle(bonus.bundle, 1, `set:${setId}:${bonus.count}`);
  }
  for (const id of artifacts) {
    const art = DB.artifacts.get(id);
    if (art.resonance && artifacts.includes(art.resonance.with)) b.addBundle(art.resonance.bundle, 1, `resonance:${id}`);
  }
}

function pickAbility(b: CompiledBuild, id: string | null, slot: string): string {
  if (!id) return '';
  const def = DB.abilities.find(id);
  if (!def) {
    b.warn(`unknown ability "${id}" in ${slot}`);
    return '';
  }
  if (def.owner !== b.classDef.id && def.owner !== 'shared') {
    b.warn(`ability "${id}" does not belong to ${b.classDef.id}`);
    return '';
  }
  return id;
}

/**
 * Compile a loadout. Throws only for an unknown class id (there is nothing sensible to simulate then).
 */
export function compileBuild(loadout: PlayerLoadout, campaign: CampaignView, extras?: BuildExtras): CompiledBuild {
  const cls = DB.classes.find(loadout.classId);
  if (!cls) throw new Error(`[sim] unknown class "${loadout.classId}" — no ClassDef registered`);
  const level = Math.max(1, Math.min(60, Math.floor(loadout.level || 1)));
  const b = new CompiledBuild(cls, level);

  // class base + growth
  for (const k of Object.keys(cls.baseStats) as StatId[]) {
    const i = statIndex(k);
    if (i >= 0) b.stats.base(i, cls.baseStats[k] as number);
  }
  for (const k of Object.keys(cls.perLevel) as StatId[]) {
    const i = statIndex(k);
    if (i >= 0) b.stats.base(i, (cls.perLevel[k] as number) * (level - 1));
  }
  // engine baseline: no class starts below the default potion charges
  if (b.stats.add[S.potionCharges] < DEFAULT_POTION_CHARGES) b.stats.add[S.potionCharges] = DEFAULT_POTION_CHARGES;
  b.stats.base(S.resourceMax, cls.resource.max);
  b.stats.base(S.resourceRegen, cls.resource.regen);
  b.addBundle(cls.passive.bundle, 1, `passive:${cls.id}`);

  // talents (class trees, character tree, permanent unlocks)
  for (const id of Object.keys(loadout.talents ?? {})) addTalent(b, id, loadout.talents[id], false, cls.id);
  // co-op talents
  for (const id of Object.keys(campaign.coopTalents ?? {})) addTalent(b, id, campaign.coopTalents[id], true, cls.id);

  addItems(b, loadout);

  // elixirs
  for (const id of loadout.elixirs ?? []) {
    const c = DB.consumables.find(id);
    if (!c) b.warn(`unknown elixir "${id}"`);
    else if (c.bundle) b.addBundle(c.bundle, 1, `elixir:${id}`);
  }
  // hub buildings
  for (const building of DB.hubBuildings.all()) {
    const lvl = campaign.hubLevels?.[building.id] ?? 0;
    for (const l of building.levels) if (l.level <= lvl && l.bundle) b.addBundle(l.bundle, 1, `hub:${building.id}:${l.level}`);
  }
  // run boons / modifiers / extra bundles
  if (extras?.boons) {
    for (const id of Object.keys(extras.boons)) {
      const boon = DB.boons.find(id);
      if (!boon) {
        b.warn(`unknown boon "${id}"`);
        continue;
      }
      b.addBundle(boon.bundle, Math.min(extras.boons[id], boon.maxStacks ?? 1), `boon:${id}`);
    }
  }
  if (extras?.modifiers) {
    for (const id of extras.modifiers) {
      const m = DB.modifiers.find(id);
      if (!m) b.warn(`unknown modifier "${id}"`);
      else b.addBundle(m.playerBundle, 1, `modifier:${id}`);
    }
  }
  if (extras?.bundles) for (let i = 0; i < extras.bundles.length; i++) b.addBundle(extras.bundles[i], 1, `extra:${i}`);

  // ability slots
  const basic = cls.basicAttacks[b.weaponFamily] ?? cls.basicAttacks[cls.weapons[0]];
  b.basicId = pickAbility(b, basic, 'basic');
  b.dashId = pickAbility(b, cls.dash, 'dash');
  for (let i = 0; i < 3; i++) b.skillIds[i] = pickAbility(b, loadout.skills?.[i] ?? cls.starterSkills[i], `skill${i + 1}`);
  b.ultimateId = pickAbility(b, loadout.ultimate, 'ultimate');
  return b;
}
