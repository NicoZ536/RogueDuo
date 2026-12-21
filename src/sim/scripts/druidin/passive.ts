/**
 * Druidin — class passive (Kreislauf des Lebens), effect scripts of her trees and the bundle flags that hook into
 * healing and incoming damage. Spec: docs/classes/druidin.md § 5.3.
 */
import type { StatMod } from '../../../data/types';
import { EntKind } from '../../api';
import { zoneContains } from '../../abilities/zones';
import { addBuff, buffStacks, findBuff } from '../../combat/buffs';
import { lastHeal } from '../../combat/damage';
import { registerEffectScript, type EffectCtx } from '../../combat/effects';
import { registerKnownFlags } from '../../combat/flags';
import { registerDamageTakenHook, registerHealHook } from '../../combat/hooks';
import { redirectDamage } from '../../coop/pact';
import type { Actor } from '../../core/entities';
import { S } from '../../core/stats';
import { isBeastOf, isGhost, raiseGhost } from './beasts';
import { keyedShield } from './common';

type Args = Record<string, number | string | boolean>;
const num = (args: Args, key: string, dflt: number): number => (typeof args[key] === 'number' ? (args[key] as number) : dflt);

const TAU = 'dr_lebenstau';
const SAFT = 'dr_dornensaft';
const EINKLANG = 'dr_einklang';
const FULL = 5;
const NO_STATS: StatMod[] = [];

function harmonious(a: Actor, stacks: number): boolean {
  return buffStacks(a, TAU) >= stacks && buffStacks(a, SAFT) >= stacks;
}

function gainEssence(a: Actor, amount: number): void {
  const p = a.player;
  if (p) p.resource = Math.min(a.stats[S.resourceMax], p.resource + amount);
}

// Einklang: both cycle buffs full → essence every second; the marker buff is what the HUD shows.
registerEffectScript('dr_einklang', (c: EffectCtx, args: Args) => {
  const a = c.src;
  if (!a || !harmonious(a, num(args, 'stacks', FULL))) return;
  gainEssence(a, num(args, 'resource', 3) * c.scale);
  if (!findBuff(a, EINKLANG)) c.w.vfx('aura_nature', a.x, a.y, undefined, 1, a.id);
  addBuff(a, EINKLANG, 'Einklang', 'spiral:nature', NO_STATS, 1.25, 1);
});

const BONUS_STATS: StatMod[] = [
  { stat: 'cdr', op: 'add', value: 0 },
  { stat: 'moveSpeed', op: 'add', value: 0 },
];
registerEffectScript('dr_einklang_bonus', (c: EffectCtx, args: Args) => {
  const a = c.src;
  if (!a || !harmonious(a, FULL)) return;
  // one shared list: the values are the same for every caller of this script (data: 0.1 / 0.08)
  BONUS_STATS[0].value = num(args, 'cdr', 0.1);
  BONUS_STATS[1].value = num(args, 'moveSpeed', 0.08);
  addBuff(a, 'dr_einklang_bonus', 'Tiefer Einklang', 'spiral:gold', BONUS_STATS, num(args, 'duration', 2), 1, c.scale);
});

registerEffectScript('dr_fotosynthese', (c: EffectCtx, args: Args) => {
  const a = c.src;
  if (!a) return;
  for (let i = 0; i < c.w.zones.length; i++) {
    const z = c.w.zones[i];
    if (!z.active || z.ownerId !== a.id || !zoneContains(z, a.x, a.y, a.radius)) continue;
    gainEssence(a, num(args, 'resource', 3) * c.scale);
    return;
  }
});

// Geisterbund (onMinionDeath of a beast): the slain beast fights on as an untouchable ghost.
registerEffectScript('dr_geisterbund', (c: EffectCtx, args: Args) => {
  if (c.src && c.tgt && c.tgt.kind === EntKind.Summon) raiseGhost(c.w, c.tgt, c.src, num(args, 'duration', 6), num(args, 'damage', 0.5));
});

// ── bundle flags ───────────────────────────────────────────────────────────────
const OVERHEAL_SHARE = 0.3;
const OVERHEAL_CAP = 0.15;
const OVERHEAL_TIME = 6;
registerHealHook({
  flag: 'dr_overheal_shield',
  after(w, p, tgt) {
    const over = lastHeal.overheal;
    if (over > 0) keyedShield(w, p.actor, tgt, 'dr_overheal', over * OVERHEAL_SHARE, OVERHEAL_TIME, tgt.maxHp * OVERHEAL_CAP);
  },
});

const HEAL_CRIT = 1.5;
registerHealHook({
  flag: 'dr_heal_crit',
  scale(w, p, tgt) {
    if (w.rng.combat.next() >= p.actor.stats[S.critChance]) return 1;
    w.vfx('heal_nature_big', tgt.x, tgt.y, undefined, undefined, tgt.id);
    return HEAL_CRIT;
  },
});

const PACK_SHARE = 0.2;
const PACK_RANGE = 15;
registerDamageTakenHook({
  flag: 'dr_pack_shares_damage',
  apply(w, p, amount) {
    const a = p.actor;
    let n = 0;
    for (let i = 0; i < w.actors.length; i++) if (carries(w.actors[i], a)) n++;
    if (n === 0) return amount;
    const part = (amount * PACK_SHARE) / n;
    for (let i = 0; i < w.actors.length; i++) if (carries(w.actors[i], a)) redirectDamage(w, w.actors[i], part, a);
    return amount * (1 - PACK_SHARE);
  },
});
function carries(m: Actor, owner: Actor): boolean {
  return isBeastOf(m, owner.id) && !isGhost(m) && Math.hypot(m.x - owner.x, m.y - owner.y) <= PACK_RANGE;
}

registerKnownFlags({
  dr_overheal_shield: '[sim] 30 % of the overheal of the druid becomes a shield (max. 15 % max hp of the target, 6 s; scripts/druidin/passive)',
  dr_heal_crit: '[sim] heals of the druid crit with her critChance for ×1.5 (scripts/druidin/passive)',
  dr_pack_shares_damage: '[sim] 20 % of the damage the druid takes is spread over her living beasts within 15 m (scripts/druidin/passive)',
});
