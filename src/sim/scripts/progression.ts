/**
 * Effect scripts (`{ op: 'script', id }`) of the shared trees and of item content.
 *
 *  char_momentum           character tree "Rastloser Jäger" (docs/classes/character-trees.md §4.4)
 *  coop_reunion            co-op tree "Wiedervereinigung"     (docs/classes/coop-tree.md §4.4)
 *  coop_combined_ultimate  co-op tree "Verschmolzene Seelen"  (docs/classes/coop-tree.md §4.4)
 *  item_spawn_soul_fragment  items, e.g. Seelenschneider      (docs/PROGRESSION_GUIDE.md §4.4)
 *  item_pull               items, e.g. Schlundpfad            (docs/PROGRESSION_GUIDE.md §4.4)
 *
 * All scripts run through normal triggers, i.e. once per player with that player's actor as the source. State
 * lives on the PlayerState (no allocation per call); buff stat lists are reused module arrays.
 */
import type { StatMod } from '../../data/types';
import { PickupKind } from '../api';
import { addBuff } from '../combat/buffs';
import { dealDamage } from '../combat/damage';
import { registerEffectScript, type EffectCtx } from '../combat/effects';
import { KB_FORCE_PER_METRE, pushDir } from '../core/collision';
import { HF } from '../combat/flags';
import { TEAM_ENEMY, type Actor } from '../core/entities';
import { DTYPE_INDEX, S } from '../core/stats';
import { dropPickup } from '../interact';

type Args = Record<string, number | string | boolean>;
const num = (args: Args, key: string, dflt: number): number => {
  const v = args[key];
  return typeof v === 'number' ? v : dflt;
};
const str = (args: Args, key: string, dflt: string): string => {
  const v = args[key];
  return typeof v === 'string' ? v : dflt;
};

// ── char_momentum ────────────────────────────────────────────────────────────
// args: buff, maxStacks, power, moveSpeed (per stack), minSpeed (m/s), idleReset (s)
const MOMENTUM_STATS: StatMod[] = [
  { stat: 'power', op: 'add', value: 0 },
  { stat: 'moveSpeed', op: 'add', value: 0 },
];
registerEffectScript('char_momentum', (c: EffectCtx, args: Args) => {
  const a = c.src;
  if (!a || !a.alive || a.downed) return;
  const min = num(args, 'minSpeed', 1);
  if (a.vx * a.vx + a.vy * a.vy <= min * min) return; // standing still: the buff simply runs out
  // one shared stat list: the values are the same for every caller of this script id (data: 0.02 / 0.01)
  MOMENTUM_STATS[0].value = num(args, 'power', 0.02);
  MOMENTUM_STATS[1].value = num(args, 'moveSpeed', 0.01);
  addBuff(a, str(args, 'buff', 'chr_schwung'), 'Schwung', 'wind:gold', MOMENTUM_STATS, num(args, 'idleReset', 1.5), Math.max(1, Math.round(num(args, 'maxStacks', 6))), c.scale);
});

// ── coop_reunion ─────────────────────────────────────────────────────────────
// args: apartDist, apartTime, nearDist, haste, duration, soulEnergy, icd
const REUNION_STATS: StatMod[] = [
  { stat: 'attackSpeed', op: 'add', value: 0 },
  { stat: 'castSpeed', op: 'add', value: 0 },
];
export const REUNION_BUFF = 'coop_wiedervereinigung';
registerEffectScript('coop_reunion', (c: EffectCtx, args: Args) => {
  const a = c.src;
  const p = a ? a.player : null;
  if (!a || !p) return;
  const w = c.w;
  const partner = w.partnerOf(p.index);
  if (!partner || !partner.up) {
    p.apartSince = -1;
    p.reunionCharged = false;
    return;
  }
  const dx = partner.actor.x - a.x;
  const dy = partner.actor.y - a.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d > num(args, 'apartDist', 10)) {
    if (p.apartSince < 0) p.apartSince = w.time;
    if (w.time - p.apartSince >= num(args, 'apartTime', 3) - 1e-6) p.reunionCharged = true;
    return;
  }
  if (!p.reunionCharged) {
    p.apartSince = -1;
    return;
  }
  if (d > num(args, 'nearDist', 4) || w.time < p.reunionReadyAt) return;
  const haste = num(args, 'haste', 0.15);
  REUNION_STATS[0].value = haste;
  REUNION_STATS[1].value = haste;
  addBuff(a, REUNION_BUFF, 'Wiedervereinigung', 'teleport:soul', REUNION_STATS, num(args, 'duration', 5), 1, c.scale);
  w.gainSoulEnergy(num(args, 'soulEnergy', 4) * c.scale);
  w.vfx('aura_soul', a.x, a.y, undefined, undefined, a.id);
  p.reunionReadyAt = w.time + num(args, 'icd', 15);
  p.apartSince = -1;
  p.reunionCharged = false;
});

// ── coop_combined_ultimate ───────────────────────────────────────────────────
// args: window, coeff, radius, power, duration, soulEnergy
const FUSION_STATS: StatMod[] = [{ stat: 'power', op: 'add', value: 0 }];
export const FUSION_BUFF = 'coop_verschmolzene_seelen';
export const FUSION_ABILITY_ID = 'coop_combined_ultimate';
const SOUL = DTYPE_INDEX.soul;
const scratch: Actor[] = [];
registerEffectScript('coop_combined_ultimate', (c: EffectCtx, args: Args) => {
  const a = c.src;
  const p = a ? a.player : null;
  if (!a || !p) return;
  const w = c.w;
  p.lastUltT = w.time;
  const partner = w.partnerOf(p.index);
  if (!partner || !partner.up) return; // solo: no effect
  if (w.time - partner.lastUltT > num(args, 'window', 3)) return;
  // both time stamps are consumed by the fusion
  p.lastUltT = -100;
  partner.lastUltT = -100;
  const radius = num(args, 'radius', 6);
  const coeff = num(args, 'coeff', 4);
  FUSION_STATS[0].value = num(args, 'power', 0.2);
  const duration = num(args, 'duration', 8);
  const energy = num(args, 'soulEnergy', 15);
  for (let k = 0; k < 2; k++) {
    const who = k === 0 ? a : partner.actor;
    const n = w.queryTargets(who.x, who.y, radius, TEAM_ENEMY, scratch);
    const amount = who.stats[S.weaponDamage] * coeff * c.scale;
    for (let i = 0; i < n; i++) dealDamage(w, who, scratch[i], amount, SOUL, HF.Proc | HF.Aoe, FUSION_ABILITY_ID, null);
    w.vfx('fx_soul_explosion', who.x, who.y, 0, radius);
    addBuff(who, FUSION_BUFF, 'Verschmolzene Seelen', 'duo:legendary', FUSION_STATS, duration, 1, c.scale);
    w.gainSoulEnergy(energy * c.scale);
  }
  w.emit({ t: 'shake', amount: 0.6, dur: 0.35 });
});

// ── item_spawn_soul_fragment ─────────────────────────────────────────────────
// args: count, lifetime — drops soul fragments at the event target; collecting one counts as an orb (onPickup).
/** Soul energy of one collected fragment (a small orb). */
export const SOUL_FRAGMENT_ENERGY = 1;
export const SOUL_FRAGMENT_REF = 'soul_fragment';
registerEffectScript('item_spawn_soul_fragment', (c: EffectCtx, args: Args) => {
  const src = c.src;
  if (!src || src.ownerPlayer < 0) return;
  const x = c.tgt ? c.tgt.x : c.x;
  const y = c.tgt ? c.tgt.y : c.y;
  const count = Math.max(1, Math.round(num(args, 'count', 1)));
  const life = num(args, 'lifetime', 10);
  for (let i = 0; i < count; i++) {
    // bound to the owner: the fragments belong to the wielder of the item
    const pk = dropPickup(c.w, PickupKind.SoulOrb, SOUL_FRAGMENT_ENERGY, x, y, src.ownerPlayer, null, SOUL_FRAGMENT_REF);
    pk.life = life;
  }
});

// ── item_pull ────────────────────────────────────────────────────────────────
// args: radius, to — drags the enemies within `radius` to `to` metres (rim to rim) from the wielder, never past him.
// Moves like every push: elites, wardens and bosses stand their ground unless their stagger bar is broken.
registerEffectScript('item_pull', (c: EffectCtx, args: Args) => {
  const a = c.src;
  if (!a) return;
  const n = c.w.queryTargets(a.x, a.y, num(args, 'radius', 5), TEAM_ENEMY, scratch);
  for (let i = 0; i < n; i++) {
    const e = scratch[i];
    const dx = a.x - e.x;
    const dy = a.y - e.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    const metres = d - a.radius - e.radius - num(args, 'to', 0.4);
    if (metres > 0) pushDir(e, dx / d, dy / d, metres * KB_FORCE_PER_METRE);
  }
});
