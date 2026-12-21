/**
 * Mutations of the skill-tree panel. Every change goes through ctx.profile.update() with a '@/meta' function,
 * refusals are shown as toasts (meta's German sentences), and the running session is told about the new build.
 */
import type { AppContext, ProfileStoreEvents } from '@/app/api';
import { DB } from '@/data/registry';
import { allocate, applyBuild, deleteBuild, refund, respecTree, setSkill, setSoulAct, setUltimate, storeBuild, treePool, type PoolId, type Result } from '@/meta';
import type { Profile } from '@/save/schema';
import type { ClassId } from '@/shared/ids';
import { fmtInt } from '../../core/format';
import { READ_ONLY_HINT, pointsWord } from './text';

type What = ProfileStoreEvents['change']['what'];

export interface SkilltreeHooks {
  /**
   * The shared co-op tree changed on this device (allocate / refund / reset). `rev` is campaign.pact.rev after
   * the change. Optional: the running session needs no hook — host and client listen to the profile's
   * 'campaign' / 'all' change events, push the co-op talents into the simulation and merge the campaigns
   * (mergeCampaigns keeps the pact with the higher `rev`).
   */
  pactChanged?(pact: { rev: number; talents: Record<string, number> }, ctx: AppContext): void;
}

let hooks: SkilltreeHooks = {};

/** Optional observers for the app or a harness. */
export function setSkilltreeHooks(next: SkilltreeHooks): void {
  hooks = next;
}

/** Talents and loadout may be changed without a session, in the hub and in the training hall. */
export function editState(ctx: AppContext): { editable: boolean; hint: string | null } {
  const game = ctx.game;
  if (!game) return { editable: true, hint: null };
  const scene = (game as { run?: { scene?: string } }).run?.scene;
  if (scene === undefined || scene === 'hub' || scene === 'training') return { editable: true, hint: null };
  return { editable: false, hint: READ_ONLY_HINT };
}

/** Is a partner connected (the co-op tree is then edited for both)? */
export function inCoop(ctx: AppContext): boolean {
  const game = ctx.game;
  return !!game && (game.role === 'host' || game.role === 'client');
}

const WHAT: Record<PoolId, What> = { class: 'character', character: 'character', permanent: 'all', coop: 'campaign' };

function refuse(ctx: AppContext, error: string): { ok: false; error: string } {
  ctx.toast(error, 'bad');
  return { ok: false, error };
}

/** Push the changed build into the running session and notify the co-op hook. */
function afterChange(ctx: AppContext, pool: PoolId | null): void {
  const profile = ctx.profile.profile;
  const played = profile.activeClass;
  if (ctx.game && played && typeof ctx.game.updateLoadout === 'function') {
    try {
      ctx.game.updateLoadout(ctx.profile.buildLoadout(played));
    } catch (err) {
      console.error('[skilltree] updateLoadout failed', err);
    }
  }
  if (pool === 'coop') {
    const pact = profile.campaign.pact;
    hooks.pactChanged?.({ rev: pact.rev ?? 0, talents: { ...pact.talents } }, ctx);
  }
}

function mutate<T extends object>(ctx: AppContext, what: What, fn: (p: Profile) => Result<T>): Result<T> {
  let res!: Result<T>;
  ctx.profile.update(what, (p) => {
    res = fn(p);
  });
  if (!res.ok) ctx.toast(res.error, 'bad');
  return res;
}

function poolOf(treeId: string): PoolId | null {
  const tree = DB.talentTrees.find(treeId);
  return tree ? treePool(tree) : null;
}

/** Buy one rank. */
export function learn(ctx: AppContext, treeId: string, nodeId: string): Result<{ rank: number }> {
  const edit = editState(ctx);
  if (!edit.editable) return refuse(ctx, edit.hint as string);
  const pool = poolOf(treeId);
  const res = mutate(ctx, pool ? WHAT[pool] : 'character', (p) => allocate(p, treeId, nodeId));
  if (res.ok) {
    afterChange(ctx, pool);
    // Seelenscherben are spent for good: do not leave that to the debounced save
    if (pool === 'permanent') void ctx.profile.flush();
  }
  return res;
}

/** Take one rank back. */
export function unlearn(ctx: AppContext, treeId: string, nodeId: string): Result<{ rank: number }> {
  const edit = editState(ctx);
  if (!edit.editable) return refuse(ctx, edit.hint as string);
  const pool = poolOf(treeId);
  const res = mutate(ctx, pool ? WHAT[pool] : 'character', (p) => refund(p, treeId, nodeId));
  if (res.ok) afterChange(ctx, pool);
  return res;
}

/** Reset a whole tree (the caller has asked for confirmation). */
export function resetTree(ctx: AppContext, treeId: string): Result<{ refunded: number; gold: number }> {
  const edit = editState(ctx);
  if (!edit.editable) return refuse(ctx, edit.hint as string);
  const pool = poolOf(treeId);
  const res = mutate(ctx, 'all', (p) => respecTree(p, treeId));
  if (res.ok) {
    const name = DB.talentTrees.find(treeId)?.name ?? 'Baum';
    const paid = res.gold > 0 ? ` für ${fmtInt(res.gold)} Gold` : '';
    ctx.toast(`„${name}“ zurückgesetzt${paid}: ${fmtInt(res.refunded)} ${pointsWord(res.refunded)} wieder frei.`, 'good');
    afterChange(ctx, pool);
    void ctx.profile.flush();
  }
  return res;
}

export type LoadoutSlot = { kind: 'skill'; index: number } | { kind: 'ultimate' } | { kind: 'soulAct' };

/** Put an ability / soul act into a loadout slot. */
export function equipAbility(ctx: AppContext, classId: ClassId, slot: LoadoutSlot, id: string): Result {
  const edit = editState(ctx);
  if (!edit.editable) return refuse(ctx, 'Die Fähigkeitenleiste lässt sich nur in der Zuflucht oder in der Trainingshalle ändern.');
  const res = mutate(ctx, 'character', (p) => (slot.kind === 'skill' ? setSkill(p, classId, slot.index, id) : slot.kind === 'ultimate' ? setUltimate(p, classId, id) : setSoulAct(p, classId, id)));
  if (res.ok) afterChange(ctx, null);
  return res;
}

export function saveBuild(ctx: AppContext, classId: ClassId, name: string, index?: number): Result<{ index: number }> {
  const res = mutate(ctx, 'character', (p) => storeBuild(p, classId, name, index));
  if (res.ok) {
    const saved = ctx.profile.profile.characters[classId]?.builds[res.index]?.name ?? name;
    ctx.toast(`Build „${saved}“ gespeichert.`, 'good');
  }
  return res;
}

export function useBuild(ctx: AppContext, classId: ClassId, index: number): Result<{ gold: number }> {
  const edit = editState(ctx);
  if (!edit.editable) return refuse(ctx, 'Builds lassen sich nur in der Zuflucht oder in der Trainingshalle wechseln.');
  const name = ctx.profile.profile.characters[classId]?.builds[index]?.name ?? '';
  const res = mutate(ctx, 'all', (p) => applyBuild(p, classId, index));
  if (res.ok) {
    ctx.toast(res.gold > 0 ? `Build „${name}“ angewendet (${fmtInt(res.gold)} Gold).` : `Build „${name}“ angewendet.`, 'good');
    afterChange(ctx, 'class');
    void ctx.profile.flush();
  }
  return res;
}

export function removeBuild(ctx: AppContext, classId: ClassId, index: number): Result {
  const name = ctx.profile.profile.characters[classId]?.builds[index]?.name ?? '';
  const res = mutate(ctx, 'character', (p) => deleteBuild(p, classId, index));
  if (res.ok) ctx.toast(`Build „${name}“ gelöscht.`, 'info');
  return res;
}
