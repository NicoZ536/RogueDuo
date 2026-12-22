/**
 * Mechanic `fk_ice_prison` (Tjark phase 2, Ylvara II–III): a player stands frozen inside a block of ice that only
 * the partner (and summons) can break in time. Alone, or with the partner down or caught as well, the prisoner breaks
 * out himself for a share of his life. The numbers travel on the attack (`fk_ice_prison_cast`) that caught him.
 *
 * The block is an enemy actor (`fk_eisblock`, passive) around the prisoner: every weapon of the partner can hit it.
 */
import type { EnemyAttackDef, StatMod } from '../../../data/types';
import { Slot } from '../../api';
import { circleBlocked } from '../../movement';
import { addBuff, removeBuff } from '../../combat/buffs';
import { dealDamage, killActor } from '../../combat/damage';
import { HF } from '../../combat/flags';
import { hasStatus } from '../../combat/status';
import { teleportActor } from '../../core/collision';
import { CC, type Actor } from '../../core/entities';
import { DTYPE_INDEX } from '../../core/stats';
import type { World } from '../../core/world';
import { registerBossMechanic } from '../../enemies/boss';
import { registerEnemyScript } from '../../enemies/scripts';
import { spawnEnemy } from '../../enemies/spawn';
import { setBossSpecial } from '../../bosses/framework';
import { addCold } from './room';
import { able, ap } from './util';

export const BLOCK = 'fk_eisblock';
const BUFF = 'fk_eisgefaengnis';
const SHELTERED: StatMod[] = [{ stat: 'damageTaken', op: 'more', value: -0.8 }];

interface Cell {
  /** Actor id of the prisoner (0 = empty). */
  id: number;
  block: number;
  boss: number;
  atk: EnemyAttackDef | null;
  t: number;
  x: number;
  y: number;
  presses: number;
  amount: number;
  /** Life of the block after the last blow that counted. */
  hp: number;
}
export interface PrisonLog {
  caught: number;
  freed: number;
  escaped: number;
  expired: number;
}
interface Prison {
  cells: [Cell, Cell];
  log: PrisonLog;
}
const cell = (): Cell => ({ id: 0, block: 0, boss: 0, atk: null, t: 0, x: 0, y: 0, presses: 0, amount: 0, hp: 0 });
const prisons = new WeakMap<World, Prison>();
function prisonOf(w: World): Prison {
  let p = prisons.get(w);
  if (!p) {
    p = { cells: [cell(), cell()], log: { caught: 0, freed: 0, escaped: 0, expired: 0 } };
    prisons.set(w, p);
  }
  return p;
}
/** Counters of this world (tests, tuning). */
export function prisonLog(w: World): Readonly<PrisonLog> {
  return prisonOf(w).log;
}
export function imprisoned(w: World, id: number): boolean {
  const p = prisons.get(w);
  return !!p && id !== 0 && (p.cells[0].id === id || p.cells[1].id === id);
}

/** The block closes around the prisoner of cell `c`. */
function freeze(w: World, c: Cell, boss: Actor, maxHp: number): boolean {
  const b = spawnEnemy(w, BLOCK, c.x, c.y, { level: Math.max(1, boss.level), spawnedBy: boss.id, passive: true, spawnDelay: 0 });
  if (!b) return false;
  b.maxHp = maxHp;
  b.hp = c.hp;
  b.taunt = 3; // the partner's automatic aim turns to the block first
  b.kbFactor = 0;
  b.noAi = true;
  b.targetable = true;
  c.block = b.id;
  return true;
}
export function imprison(w: World, boss: Actor, atk: EnemyAttackDef, t: Actor, amount: number): boolean {
  const pl = t.player;
  if (!pl || imprisoned(w, t.id)) return false;
  const p = prisonOf(w);
  const c = p.cells[pl.index];
  c.x = t.x;
  c.y = t.y;
  c.hp = Math.max(1, boss.maxHp * ap(atk, 'blockHpPctBossHp', 0.006));
  if (!freeze(w, c, boss, c.hp)) return false;
  c.id = t.id;
  c.boss = boss.id;
  c.atk = atk;
  c.t = ap(atk, 'prisonDuration', 6);
  c.presses = 0;
  c.amount = amount;
  p.log.caught++;
  addBuff(t, BUFF, 'Im Eis gefangen', 'snowflake:frost', SHELTERED, 0, 1, 1, true);
  w.vfx('fk_ice_prison', t.x, t.y, 0, c.t, t.id);
  w.emit({ t: 'sfx', id: 'sfx_fk_ice_prison', x: t.x, y: t.y });
  const alone = !helper(w, pl.index);
  w.emit({ t: 'announce', text: 'Eisgefängnis!', sub: alone ? `${ap(atk, 'soloEscapePresses', 3)}-mal ausweichen, um auszubrechen` : 'Zerschlagt den Block um euren Partner', style: 'warning' });
  return true;
}
/** Is there anybody who could free player `index`? */
function helper(w: World, index: number): boolean {
  const o = w.players[1 - index];
  return able(o) && !imprisoned(w, o.actor.id);
}

function open(w: World, c: Cell): Actor | null {
  const t = w.getActor(c.id);
  const block = w.getAlive(c.block);
  c.id = 0;
  c.block = 0;
  if (block) killActor(w, block, null);
  if (!t || !t.player) return null;
  removeBuff(t, BUFF);
  if (!hasStatus(t, 'stun')) t.cc &= ~CC.Stun;
  if (!hasStatus(t, 'root')) t.cc &= ~CC.Root;
  if (circleBlocked(w.layout, t.x, t.y, t.radius, false)) teleportActor(w, t, t.x, t.y);
  w.vfx('shatter_frost', c.x, c.y, 0, 1.6);
  return t;
}
function grip(t: Actor, c: Cell): void {
  // no status: cleanses and crowd control resistance do not help here
  t.cc |= CC.Stun | CC.Root;
  t.vx = t.vy = t.kx = t.ky = 0;
  t.x = c.x;
  t.y = c.y;
}
function release(w: World, c: Cell, text: string): Actor | null {
  const free = ap(c.atk, 'freeIframes', 0.6);
  const t = open(w, c);
  if (t) t.invulnT = Math.max(t.invulnT, free);
  w.emit({ t: 'announce', text, style: 'success' });
  return t;
}

export function stepPrisons(w: World, dt: number): void {
  const p = prisons.get(w);
  if (!p) return;
  let label = '';
  let left = -1;
  for (let i = 0; i < 2; i++) {
    const c = p.cells[i];
    if (c.id === 0) continue;
    const pl = w.players[i];
    const t = w.getAlive(c.id);
    if (!pl || !t || t.downed || pl.actor !== t) {
      open(w, c);
      continue;
    }
    if (!w.getAlive(c.block)) {
      p.log.freed++;
      release(w, c, 'Befreit!');
      w.gainSoulEnergy(5);
      w.gainSoulEnergy(5);
      continue;
    }
    grip(t, c);
    const alone = !helper(w, i);
    if (pl.bufSlot === Slot.Dash) {
      pl.bufSlot = -1;
      if (alone) {
        c.presses++;
        w.vfx('burst_frost', t.x, t.y, 0, 1, t.id);
      }
    }
    const need = Math.max(1, ap(c.atk, 'soloEscapePresses', 3));
    if (alone && c.presses >= need) {
      const cost = Math.min(t.maxHp * ap(c.atk, 'soloEscapeHpCost', 0.2), t.hp - 1);
      if (cost > 0) t.hp -= cost;
      p.log.escaped++;
      release(w, c, 'Ausgebrochen!');
      continue;
    }
    c.t -= dt;
    if (c.t > 0) {
      left = c.t / ap(c.atk, 'prisonDuration', 6);
      label = alone ? 'Eisgefängnis – ausweichen!' : 'Eisgefängnis – Block zerschlagen!';
      continue;
    }
    // nobody came in time
    p.log.expired++;
    const boss = w.getAlive(c.boss);
    const atk = c.atk;
    const amount = c.amount;
    const a = open(w, c);
    if (!a) continue;
    dealDamage(w, boss, a, amount, DTYPE_INDEX.frost, HF.Unavoidable | HF.NoCrit | HF.Spell, atk ? atk.id : null, null);
    addCold(w, i, ap(atk, 'coldOnRelease', 30));
  }
  if (left >= 0) {
    setBossSpecial(w, left, label);
    shown.add(w);
  } else if (shown.delete(w)) setBossSpecial(w, -1);
}
const shown = new Set<World>();
export function openPrisons(w: World): void {
  const p = prisons.get(w);
  if (!p) return;
  for (let i = 0; i < 2; i++) if (p.cells[i].id !== 0) open(w, p.cells[i]);
  if (shown.delete(w)) setBossSpecial(w, -1);
}

function cellOfBlock(w: World, e: Actor): number {
  const p = prisons.get(w);
  if (!p) return -1;
  return p.cells[0].id !== 0 && p.cells[0].block === e.id ? 0 : p.cells[1].id !== 0 && p.cells[1].block === e.id ? 1 : -1;
}
const ownerOf = (a: Actor | null): number => (!a ? -1 : a.player ? a.player.index : a.ownerPlayer);
// only the partner and what fights for him gets through: what the prisoner left behind (servants, shots in the air) does not
registerEnemyScript(BLOCK, {
  onDamaged(w, e, src) {
    const i = cellOfBlock(w, e);
    if (i < 0) return;
    const c = prisonOf(w).cells[i];
    if (ownerOf(src) === 1 - i) c.hp = e.hp;
    else e.hp = c.hp;
  },
  onDeath(w, e, killer) {
    const i = cellOfBlock(w, e);
    if (i < 0 || ownerOf(killer) === 1 - i) return;
    const c = prisonOf(w).cells[i];
    const boss = w.getAlive(c.boss);
    if (boss) freeze(w, c, boss, e.maxHp);
  },
});
registerBossMechanic('fk_ice_prison', {
  tick(c) {
    stepPrisons(c.w, c.dt);
  },
  onLeave(c) {
    openPrisons(c.w);
  },
});
