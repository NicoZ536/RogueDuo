/** Hub building view model and the upgrade action shared by the three codex panels. */
import type { AppContext } from '@/app/api';
import { DB } from '@/data/registry';
import type { HubBuildingDef, HubBuildingLevel, NpcDef } from '@/data/types';
import { HUB_MAX_LEVEL, buildingLevel, canUpgradeBuilding, formatCost, hasFeature, nextBuildingLevel, upgradeBuilding, type QuestNotice } from '@/meta';
import type { CampaignState, Profile } from '@/save/schema';
import type { HubBuildingId } from '@/shared/ids';

export interface CostLine {
  id: string;
  icon: string;
  label: string;
  have: number;
  need: number;
  ok: boolean;
}

export interface BuildingVm {
  def: HubBuildingDef;
  npc: NpcDef | null;
  level: number;
  maxLevel: number;
  current: HubBuildingLevel | null;
  next: HubBuildingLevel | null;
  canUpgrade: boolean;
  /** German reason when the next level cannot be built (story gate, missing resources). */
  blocked: string | null;
  costs: CostLine[];
  levels: { def: HubBuildingLevel; state: 'built' | 'next' | 'later' }[];
}

export function costLines(profile: Profile, cost: HubBuildingLevel['cost']): CostLine[] {
  const out: CostLine[] = [];
  if (cost.gold > 0) out.push({ id: 'gold', icon: 'coins:gold', label: 'Gold', have: profile.gold, need: cost.gold, ok: profile.gold >= cost.gold });
  if (cost.soulShards) out.push({ id: 'soulShards', icon: 'shard:soul', label: 'Seelenscherben', have: profile.soulShards, need: cost.soulShards, ok: profile.soulShards >= cost.soulShards });
  for (const id of Object.keys(cost.materials)) {
    const need = cost.materials[id] ?? 0;
    if (need <= 0) continue;
    const mat = DB.materials.find(id);
    const have = profile.materials[id] ?? 0;
    out.push({ id, icon: mat?.icon ?? 'ore', label: mat?.name ?? id, have, need, ok: have >= need });
  }
  return out;
}

export function buildingVm(profile: Profile, id: HubBuildingId): BuildingVm | null {
  const def = DB.hubBuildings.find(id);
  if (!def) return null;
  const level = buildingLevel(profile.campaign, id);
  const next = nextBuildingLevel(profile.campaign, id);
  const can = canUpgradeBuilding(profile, id);
  return {
    def,
    npc: DB.npcs.find(def.npc) ?? null,
    level,
    maxLevel: Math.max(HUB_MAX_LEVEL, def.levels.length),
    current: def.levels.find((l) => l.level === level) ?? null,
    next,
    canUpgrade: can.ok,
    blocked: can.ok || !next ? null : can.error,
    costs: next ? costLines(profile, next.cost) : [],
    levels: def.levels.map((l) => ({ def: l, state: l.level <= level ? 'built' : next && l.level === next.level ? 'next' : 'later' })),
  };
}

/** Where a feature key is unlocked (null when no hub content defines the key). */
export function featureInfo(key: string): { building: HubBuildingDef; level: HubBuildingLevel } | null {
  for (const b of DB.hubBuildings.all()) for (const l of b.levels) if (l.unlocks.includes(key)) return { building: b, level: l };
  return null;
}

/** Gate check: features that no hub content defines are always open. */
export function featureOpen(campaign: CampaignState, key: string): boolean {
  return !featureInfo(key) || hasFeature(campaign, key);
}

/** "Bibliothek Stufe 3 – Archiv der Schwächen" for a locked feature (empty when the key is undefined). */
export function featureRequirement(key: string): string {
  const info = featureInfo(key);
  return info ? `${info.building.name} Stufe ${info.level.level} – ${info.level.name}` : '';
}

/** Toasts for quest / achievement notices produced by a meta call (at most two, the most relevant first). */
export function showNotices(ctx: AppContext, notices: readonly QuestNotice[]): void {
  const rank = { achievement: 0, ready: 1, activated: 2, done: 3, progress: 4 } as const;
  const sorted = notices.filter((n) => n.kind !== 'progress' && n.kind !== 'done').sort((a, b) => rank[a.kind] - rank[b.kind]);
  for (const n of sorted.slice(0, 2)) {
    if (n.kind === 'achievement') ctx.toast(`Erfolg erreicht: ${n.name}`, 'loot');
    else if (n.kind === 'ready') ctx.toast(`Auftrag erfüllt: ${n.name} – Belohnung abholbereit.`, 'good');
    else ctx.toast(`Neuer Auftrag: ${n.name}`, 'info');
  }
}

/**
 * Ask, pay and build the next level of a hub building. Reports the new level to the running session so the
 * partner's campaign follows. Returns true when the building was upgraded.
 */
export async function upgradeBuildingAction(ctx: AppContext, id: HubBuildingId): Promise<boolean> {
  const vm = buildingVm(ctx.profile.profile, id);
  if (!vm) {
    ctx.toast('Unbekanntes Gebäude.', 'bad');
    return false;
  }
  if (!vm.next) {
    ctx.toast('Dieses Gebäude ist bereits vollständig ausgebaut.', 'info');
    return false;
  }
  if (!vm.canUpgrade) {
    ctx.toast(vm.blocked ?? 'Der Ausbau ist gerade nicht möglich.', 'bad');
    return false;
  }
  const yes = await ctx.confirm({
    title: `${vm.def.name} ausbauen?`,
    text: `Stufe ${vm.next.level} – ${vm.next.name}\n${vm.next.desc}\n\nKosten: ${formatCost(vm.next.cost)}`,
    ok: 'Ausbauen',
    cancel: 'Abbrechen',
  });
  if (!yes) return false;
  let res!: ReturnType<typeof upgradeBuilding>;
  ctx.profile.update('campaign', (p) => {
    res = upgradeBuilding(p, id);
  });
  if (!res.ok) {
    ctx.toast(res.error, 'bad');
    return false;
  }
  ctx.game?.reportHubUpgrade(id, res.level);
  ctx.audio.play('ui_levelup');
  ctx.toast(`${vm.def.name} ausgebaut: Stufe ${res.level} – ${vm.next.name}`, 'good');
  showNotices(ctx, res.notices);
  // hub bundles change the running character
  const cls = ctx.profile.profile.activeClass;
  if (cls) ctx.game?.updateLoadout(ctx.profile.buildLoadout(cls));
  void ctx.profile.flush();
  return true;
}
