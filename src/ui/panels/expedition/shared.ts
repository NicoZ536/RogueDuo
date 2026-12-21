/**
 * Helpers shared by the expedition panels (portal, map, journal, co-op overview): session facts, reward
 * formatting, small view pieces. Everything here reads real state (profile, registry, GameClient) only.
 */
import type { AppContext, GameClient } from '@/app/api';
import { DB } from '@/data/registry';
import type { ItemInstance, RegionDef, RewardDef } from '@/data/types';
import { KIND_NAMES, itemName, materialName } from '@/meta';
import type { QuestNotice, RewardResult } from '@/meta';
import type { ExpeditionSetup, RunState } from '@/sim/api';
import { RARITY_NAMES, type ClassId, type Rarity } from '@/shared/ids';
import { Rng, hashString, randomId } from '@/shared/rng';
import { button, iconButton } from '../../core/components';
import { h, type Child } from '../../core/dom';
import { fmtInt } from '../../core/format';
import { icon } from '../../core/icon';
import { parseIconId } from '../../icons';

// ── session facts ────────────────────────────────────────────────────────────

export interface PlayerInfo {
  index: number;
  name: string;
  classId: ClassId;
  level: number;
  connected: boolean;
  title?: string;
  soulAct?: string;
  local: boolean;
}

export interface SessionInfo {
  game: GameClient | null;
  run: RunState | null;
  /** True in the hub / training hall and when no session runs (menus opened from the main menu). */
  inHub: boolean;
  localIndex: number;
  local: PlayerInfo | null;
  partner: PlayerInfo | null;
  /** A second player is part of the session and connected. */
  coop: boolean;
}

/** Who plays, read from the running session; without a session the active character of the profile. */
export function sessionInfo(ctx: AppContext): SessionInfo {
  const game = ctx.game;
  const profile = ctx.profile.profile;
  const run = game ? game.run : null;
  const localIndex = game ? game.localPlayer : 0;
  const toInfo = (index: number): PlayerInfo | null => {
    const p = run?.players[index];
    if (!p) return null;
    const info: PlayerInfo = { index, name: p.name, classId: p.classId, level: p.level, connected: p.connected, local: index === localIndex };
    if (p.title) info.title = p.title;
    if (p.soulAct) info.soulAct = p.soulAct;
    return info;
  };
  let local = toInfo(localIndex);
  if (!local && profile.activeClass) {
    const ch = profile.characters[profile.activeClass];
    if (ch) local = { index: localIndex, name: profile.settings.gameplay.playerName || profile.name, classId: ch.classId, level: ch.level, connected: true, local: true, soulAct: ch.soulAct };
  }
  if (local) {
    // the profile is the authority for the local character's level and soul act (the run state may lag behind)
    const ch = profile.characters[local.classId];
    if (ch) {
      local.level = ch.level;
      if (ch.soulAct) local.soulAct = ch.soulAct;
    }
  }
  const partner = toInfo(1 - localIndex);
  return { game, run, inHub: !run || run.scene === 'hub' || run.scene === 'training', localIndex, local, partner, coop: !!game && game.role !== 'solo' && !!partner && partner.connected };
}

/** Class of the local player (session first, then the profile's active class). */
export function localClassId(ctx: AppContext): ClassId | null {
  return sessionInfo(ctx).local?.classId ?? ctx.profile.profile.activeClass;
}

/** Push the changed local character into the running session (no-op without a session / character). */
export function pushLoadout(ctx: AppContext): void {
  const classId = localClassId(ctx);
  if (!ctx.game || !classId || !ctx.profile.profile.characters[classId]) return;
  ctx.game.updateLoadout(ctx.profile.buildLoadout(classId));
}

/** Fresh Rng for meta functions that roll (rewards, crafting). */
export function entropyRng(): Rng {
  return new Rng(hashString(randomId()));
}

/** 31-bit expedition seed from the crypto random source. */
export function randomSeed(): number {
  const buf = new Uint32Array(1);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') crypto.getRandomValues(buf);
  else buf[0] = hashString(randomId());
  return ((buf[0] as number) & 0x7fffffff) || 1;
}

/** The pending expedition proposal: GameClient.proposal first, RunState.proposal (+ RunState.ready) as fallback. */
export function pendingProposal(game: GameClient | null): { setup: ExpeditionSetup; by: number; ready: readonly [boolean, boolean] } | null {
  if (!game) return null;
  const run = game.run;
  if (run.scene !== 'hub' && run.scene !== 'training') return null;
  if (game.proposal) return game.proposal;
  const p = run.proposal;
  return p ? { setup: p.setup, by: p.by, ready: run.ready } : null;
}

// ── regions ──────────────────────────────────────────────────────────────────

/** Bright accent of a region: the tint of its icon (RegionDef.color is the dark ground tone). */
export function regionAccent(def: RegionDef): string {
  return parseIconId(def.icon).tint ?? def.color;
}

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
export function roman(n: number): string {
  return ROMAN[n] ?? String(n);
}

// ── rewards ──────────────────────────────────────────────────────────────────

export interface RewardPart {
  icon: string;
  text: string;
  rarity?: Rarity;
}

function plural(n: number, one: string, many: string): string {
  return `${fmtInt(n)} ${n === 1 ? one : many}`;
}

/** Preview of a RewardDef as icon + text parts (journal, achievements). */
export function rewardParts(reward: RewardDef | undefined): RewardPart[] {
  const out: RewardPart[] = [];
  if (!reward) return out;
  if (reward.gold) out.push({ icon: 'coins:gold', text: `${fmtInt(reward.gold)} Gold` });
  if (reward.xp) out.push({ icon: 'star:gold', text: `${fmtInt(reward.xp)} EP` });
  if (reward.soulShards) out.push({ icon: 'shard:soul', text: plural(reward.soulShards, 'Seelenscherbe', 'Seelenscherben') });
  if (reward.talentPoints) out.push({ icon: 'talent:gold', text: plural(reward.talentPoints, 'Klassenpunkt', 'Klassenpunkte') });
  if (reward.characterPoints) out.push({ icon: 'user:gold', text: plural(reward.characterPoints, 'Charakterpunkt', 'Charakterpunkte') });
  if (reward.coopPoints) out.push({ icon: 'duo:soul', text: plural(reward.coopPoints, 'Paktpunkt', 'Paktpunkte') });
  for (const spec of reward.items ?? []) {
    const unique = spec.unique ? DB.uniques.find(spec.unique) : undefined;
    const artifact = spec.artifact ? DB.artifacts.find(spec.artifact) : undefined;
    const rarity = unique?.rarity ?? spec.rarity;
    const kind = spec.artifact || spec.kind === 'artifact' ? 'Artefakt' : spec.kind ? KIND_NAMES[spec.kind] : 'Ausrüstung';
    const text = unique?.name ?? artifact?.name ?? `${kind} (${RARITY_NAMES[rarity]})`;
    out.push({ icon: `${artifact ? 'relic' : 'chest'}:${rarity}`, text, rarity });
  }
  for (const id of Object.keys(reward.materials ?? {})) {
    const def = DB.materials.find(id);
    out.push({ icon: def?.icon ?? 'ore', text: `${fmtInt(reward.materials![id] as number)} × ${def?.name ?? materialName(id)}`, rarity: def?.rarity });
  }
  for (const id of Object.keys(reward.consumables ?? {})) {
    const def = DB.consumables.find(id);
    out.push({ icon: def?.icon ?? 'potion', text: `${fmtInt(reward.consumables![id] as number)} × ${def?.name ?? id}`, rarity: def?.rarity });
  }
  for (const id of reward.cosmetics ?? []) out.push({ icon: 'crown:gold', text: DB.cosmetics.find(id)?.name ?? 'Zierde' });
  if (reward.lore?.length) out.push({ icon: 'scroll:bone', text: plural(reward.lore.length, 'Aufzeichnung', 'Aufzeichnungen') });
  return out;
}

export function rewardChips(reward: RewardDef | undefined): HTMLElement {
  const parts = rewardParts(reward);
  const el = h('div.rdx-rewards');
  for (const p of parts) {
    el.appendChild(h('span.rdx-reward', { class: p.rarity ? `rd-rarity-${p.rarity}` : undefined }, icon(p.icon, 18), h('span', p.text)));
  }
  return el;
}

/** What a claimed reward actually contained, as short German fragments (toast text). */
export function rewardResultParts(r: RewardResult): string[] {
  const out: string[] = [];
  if (r.gold) out.push(`${fmtInt(r.gold)} Gold`);
  if (r.xp?.amount) out.push(`${fmtInt(r.xp.amount)} EP`);
  if (r.soulShards) out.push(plural(r.soulShards, 'Seelenscherbe', 'Seelenscherben'));
  for (const id of Object.keys(r.materials)) out.push(`${fmtInt(r.materials[id] as number)} × ${materialName(id)}`);
  for (const id of Object.keys(r.consumables)) out.push(`${fmtInt(r.consumables[id] as number)} × ${DB.consumables.find(id)?.name ?? id}`);
  if (r.talentPoints) out.push(plural(r.talentPoints, 'Klassenpunkt', 'Klassenpunkte'));
  if (r.characterPoints) out.push(plural(r.characterPoints, 'Charakterpunkt', 'Charakterpunkte'));
  if (r.coopPoints) out.push(plural(r.coopPoints, 'Paktpunkt', 'Paktpunkte'));
  for (const id of r.cosmetics) out.push(DB.cosmetics.find(id)?.name ?? 'Zierde');
  if (r.lore.length) out.push(plural(r.lore.length, 'neue Aufzeichnung', 'neue Aufzeichnungen'));
  return out;
}

export interface RewardToast {
  text: string;
  style: 'info' | 'good' | 'bad' | 'loot';
}

function safeItemName(item: ItemInstance): string {
  try {
    return itemName(item);
  } catch {
    return 'Gegenstand';
  }
}

/**
 * Reward reveal as at most three toasts (the stack shows three): what was granted, items by name, progress
 * (level-ups, mailbox overflow).
 */
export function rewardToasts(title: string, r: RewardResult): RewardToast[] {
  const toasts: RewardToast[] = [];
  const parts = rewardResultParts(r);
  toasts.push({ text: parts.length ? `${title} – ${parts.join(' · ')}` : title, style: 'good' });
  const items = [...r.items, ...r.overflow];
  if (items.length) {
    const names = items.map((it) => `${safeItemName(it)} (${RARITY_NAMES[it.rarity]})`);
    toasts.push({ text: `Beute: ${names.join(', ')}`, style: 'loot' });
  }
  const progress: string[] = [];
  if (r.xp?.class && r.xp.class.gained > 0) progress.push(`Stufe ${r.xp.class.to} erreicht`);
  if (r.xp && r.xp.soul.gained > 0) progress.push(`Seelenrang ${r.xp.soul.to}`);
  if (r.xp && r.xp.pact.gained > 0) progress.push(`Paktstufe ${r.xp.pact.to}`);
  if (r.overflow.length) progress.push(`${fmtInt(r.overflow.length)} Gegenstand/Gegenstände im Postfach (Lager voll)`);
  if (progress.length) toasts.push({ text: progress.join(' · '), style: 'info' });
  return toasts;
}

/** Quest notices worth a toast after a hub action (new quests, quests that became ready, achievements). */
export function noticeToasts(notices: readonly QuestNotice[], skipId?: string): RewardToast[] {
  const out: RewardToast[] = [];
  for (const n of notices) {
    if (n.id === skipId) continue;
    if (n.kind === 'activated') out.push({ text: `Neue Quest: ${n.name}`, style: 'info' });
    else if (n.kind === 'ready') out.push({ text: `Quest abholbereit: ${n.name}`, style: 'good' });
    else if (n.kind === 'achievement') out.push({ text: `Erfolg erreicht: ${n.name}`, style: 'loot' });
  }
  return out.slice(0, 2);
}

// ── view pieces ──────────────────────────────────────────────────────────────

/** Friendly empty state: icon, headline, explanation, optional action. */
export function emptyState(o: { icon: string; title: string; text: string; action?: { label: string; run(): void } }): HTMLElement {
  return h(
    'div.rdx-empty',
    icon(o.icon, 40, { frame: 'round' }),
    h('div.rd-h2', o.title),
    h('p.rd-text-sm.rd-dim', o.text),
    o.action ? button({ label: o.action.label, onClick: o.action.run }) : null,
  );
}

/** Header row of a panel body: back control top-left, then free content. */
export function headerRow(o: { backLabel: string; onBack(): void }, ...children: Child[]): { el: HTMLElement; back: HTMLButtonElement } {
  const back = iconButton({ icon: 'back', label: o.backLabel, sfx: 'ui_back', onClick: o.onBack });
  back.dataset.role = 'back';
  return { el: h('div.rdx-head', back, ...children), back };
}

/**
 * Tab strips in the panel headers: on phone widths inactive tabs collapse to icon (+ counter), see
 * `.rdx-tabs--compact` in shared.css. Their names stay available to screen readers.
 */
export function compactTabs(strip: HTMLElement, items: readonly { id: string; label: string }[]): void {
  strip.classList.add('rdx-tabs--compact');
  for (const b of Array.from(strip.querySelectorAll<HTMLElement>('.rd-tab'))) {
    const item = items.find((t) => t.id === b.dataset.tab);
    if (item) b.setAttribute('aria-label', item.label);
  }
}

/** Small stat tile: label above value. */
export function statTile(label: string, value: Child, tone?: 'gold' | 'soul' | 'good' | 'bad'): HTMLElement {
  return h('div.rdx-stat', { class: tone ? `rdx-stat--${tone}` : undefined }, h('span.rdx-stat__label', label), h('span.rdx-stat__value.rd-num', value));
}
