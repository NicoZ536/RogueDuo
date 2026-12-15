/** Trophy hall actions: claim achievements / bounties and equip cosmetics through the profile store. */
import type { AppContext } from '@/app/api';
import { DB } from '@/data/registry';
import { claimAchievement, claimQuest, itemName, type RewardResult } from '@/meta';
import { Rng, hashString, randomId } from '@/shared/rng';
import { showNotices } from '../shared/building';
import { cosmeticSlot, equipCosmetic, unequipCosmetic, type CosmeticSlot } from './model';

function newRng(): Rng {
  return new Rng(hashString(randomId()));
}

/** German summary of what a claim actually granted: "+250 Gold · +800 EP · 2 × Gluterz · Rostiges Beil". */
export function rewardResultText(r: RewardResult): string {
  const parts: string[] = [];
  const n = (v: number): string => v.toLocaleString('de-DE');
  if (r.gold > 0) parts.push(`+${n(r.gold)} Gold`);
  if (r.xp && r.xp.amount > 0) parts.push(`+${n(r.xp.amount)} EP`);
  if (r.soulShards > 0) parts.push(`+${n(r.soulShards)} Seelenscherben`);
  for (const id of Object.keys(r.materials)) parts.push(`${r.materials[id]} × ${DB.materials.find(id)?.name ?? 'Material'}`);
  for (const id of Object.keys(r.consumables)) parts.push(`${r.consumables[id]} × ${DB.consumables.find(id)?.name ?? 'Verbrauchsgut'}`);
  for (const it of r.items) parts.push(itemName(it));
  for (const it of r.overflow) parts.push(`${itemName(it)} (im Postfach)`);
  if (r.talentPoints > 0) parts.push(`+${r.talentPoints} Talentpunkt${r.talentPoints === 1 ? '' : 'e'}`);
  if (r.characterPoints > 0) parts.push(`+${r.characterPoints} Charakterpunkt${r.characterPoints === 1 ? '' : 'e'}`);
  if (r.coopPoints > 0) parts.push(`+${r.coopPoints} Paktpunkt${r.coopPoints === 1 ? '' : 'e'}`);
  for (const id of r.cosmetics) parts.push(`Zierwerk „${DB.cosmetics.find(id)?.name ?? id}“`);
  return parts.join(' · ');
}

/** Things a claim changed that the running session has to hear about. */
function afterReward(ctx: AppContext, reward: RewardResult): void {
  for (const flag of reward.flags) ctx.game?.reportProgress({ p: 'flag', flag });
  for (const id of reward.lore) ctx.game?.reportProgress({ p: 'lore', id });
  const cls = ctx.profile.profile.activeClass;
  if (cls) ctx.game?.updateLoadout(ctx.profile.buildLoadout(cls));
  void ctx.profile.flush();
}

export function claimBountyAction(ctx: AppContext, questId: string): boolean {
  const name = DB.quests.find(questId)?.name ?? 'Kopfgeld';
  let res!: ReturnType<typeof claimQuest>;
  ctx.profile.update('all', (p) => {
    res = claimQuest(p, questId, newRng(), { coop: ctx.game !== null && ctx.game.role !== 'solo' });
  });
  if (!res.ok) {
    ctx.toast(res.error, 'bad');
    return false;
  }
  const text = rewardResultText(res.reward);
  ctx.toast(text ? `Kopfgeld „${name}“ kassiert: ${text}` : `Kopfgeld „${name}“ kassiert.`, 'loot');
  showNotices(ctx, res.notices);
  afterReward(ctx, res.reward);
  return true;
}

export function claimAchievementAction(ctx: AppContext, id: string): boolean {
  const name = DB.achievements.find(id)?.name ?? 'Erfolg';
  let res!: ReturnType<typeof claimAchievement>;
  ctx.profile.update('all', (p) => {
    res = claimAchievement(p, id, newRng(), { coop: ctx.game !== null && ctx.game.role !== 'solo' });
  });
  if (!res.ok) {
    ctx.toast(res.error, 'bad');
    return false;
  }
  const text = rewardResultText(res.reward);
  ctx.toast(text ? `Belohnung für „${name}“: ${text}` : `Erfolg „${name}“ eingetragen.`, 'loot');
  showNotices(ctx, res.notices);
  afterReward(ctx, res.reward);
  return true;
}

/** Equip (or, when it is already equipped, take off) a cosmetic and push the changed loadout to the session. */
export function toggleCosmeticAction(ctx: AppContext, id: string): boolean {
  const def = DB.cosmetics.find(id);
  const slot: CosmeticSlot | null = def ? cosmeticSlot(def.kind) : null;
  const wasOn = !!def && slot !== null && ctx.profile.profile.cosmetics.equipped[slot] === id;
  let res!: ReturnType<typeof equipCosmetic> | ReturnType<typeof unequipCosmetic>;
  ctx.profile.update('character', (p) => {
    res = wasOn && slot ? unequipCosmetic(p, slot) : equipCosmetic(p, id);
  });
  if (!res.ok) {
    ctx.toast(res.error, 'bad');
    return false;
  }
  ctx.toast(wasOn ? `„${def?.name}“ abgelegt.` : `„${def?.name}“ angelegt.`, 'good');
  const cls = ctx.profile.profile.activeClass;
  if (cls) ctx.game?.updateLoadout(ctx.profile.buildLoadout(cls));
  return true;
}
