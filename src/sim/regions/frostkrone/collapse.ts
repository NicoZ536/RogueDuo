/**
 * Breaking ice and falling icicles (`fk_collapsing_ice`), falls into the abyss and the delayed bursts of shattering
 * ice (`fk_delayed_burst`). The icicle half of the hazard only runs where the generator set `HazardInst.dir = 1`
 * (rooms with a ceiling).
 */
import { DB } from '../../../data/registry';
import { STATUS_IDS, type StatusId } from '../../../shared/ids';
import { Tile } from '../../api';
import { spawnZone } from '../../abilities/zones';
import { registerEffectScript } from '../../combat/effects';
import { dealDamage, lastHit } from '../../combat/damage';
import { HF } from '../../combat/flags';
import { applyStatus } from '../../combat/status';
import { TEAM_ENEMY, TEAM_PLAYER, type Actor, type Delayed } from '../../core/entities';
import { DTYPE_INDEX, S } from '../../core/stats';
import type { World } from '../../core/world';
import { cellsOf } from '../../world/hazard_util';
import { registerHazardScript, type HazardRuntime } from '../../world/hazards';
import { MOD_THIN_ICE } from './hazards';
import { firmSpot, firmTile, fkRoom, isGrounded } from './room';
import { modParam } from './util';

const STUN = STATUS_IDS.indexOf('stun');
const scratch: Actor[] = [];
const HAZARD_HIT = HF.Unavoidable | HF.NoReact | HF.Proc | HF.NoCrit;

/** Somebody falls: hurt and put back on firm ground (players shielded for a moment, enemies dazed at the edge). */
export function fall(w: World, a: Actor, pct: number, iframes: number): void {
  const boss = a.boss || a.miniboss;
  w.vfx('fall_pit', a.x, a.y, 0, a.radius * 2, a.id);
  const at = firmSpot(w, a.x, a.y, Math.min(a.radius, 1));
  dealDamage(w, null, a, a.maxHp * pct * (boss ? 0.1 : 1), DTYPE_INDEX.physical, HAZARD_HIT | HF.True, null, null);
  a.x = at.x;
  a.y = at.y;
  a.vx = a.vy = a.kx = a.ky = 0;
  if (!a.alive) return;
  if (a.player) a.invulnT = Math.max(a.invulnT, iframes);
  else if (!boss) applyStatus(w, a, STUN, 1, 2, null);
  w.vfx('blink_in', a.x, a.y, 0, a.radius * 2, a.id);
}

interface IceData {
  cells: number[];
  /** Cell index → position in `cells` + 1. */
  slot: Int16Array;
  /** Seconds until the cell gives way; 0 = whole. */
  crack: Float32Array;
  gone: Uint8Array;
}
function iceData(h: HazardRuntime): IceData | null {
  return (h.data as IceData | undefined) ?? null;
}
function breakCell(w: World, h: HazardRuntime, d: IceData, k: number): void {
  if (d.gone[k]) return;
  d.gone[k] = 1;
  d.crack[k] = 0;
  const l = w.layout;
  const c = d.cells[k];
  const cx = c % l.w;
  const cy = (c / l.w) | 0;
  if (l.tiles[c] !== Tile.Cracked && l.tiles[c] !== Tile.Bridge) return;
  w.setTile(cx, cy, Tile.Pit);
  w.vfx('shatter_frost', cx + 0.5, cy + 0.5, 0, 1);
  const p = h.def.params;
  for (let i = 0; i < w.actors.length; i++) {
    const a = w.actors[i];
    if (!isGrounded(a) || Math.floor(a.x) !== cx || Math.floor(a.y) !== cy) continue;
    if (a.player && a.player.dashT > 0) continue; // still in the air
    fall(w, a, a.team === TEAM_ENEMY ? (p.enemyFallDmgPctMaxHp ?? 0.35) : (p.fallDmgPctMaxHp ?? 0.15), p.respawnIframes ?? 1);
  }
}
/** Thin ice and bridges under a circle give way at once (the charge of a Gletscherhauer). */
export function breakIceAt(w: World, x: number, y: number, r: number): void {
  for (let i = 0; i < w.hazards.length; i++) {
    const h = w.hazards[i];
    if (h.def.script !== 'fk_collapsing_ice') continue;
    const d = iceData(h);
    if (!d) continue;
    for (let k = 0; k < d.cells.length; k++) {
      if (d.gone[k]) continue;
      const cx = (d.cells[k] % w.layout.w) + 0.5;
      const cy = ((d.cells[k] / w.layout.w) | 0) + 0.5;
      if ((cx - x) * (cx - x) + (cy - y) * (cy - y) <= r * r) breakCell(w, h, d, k);
    }
  }
}

function icicleHits(w: World, d: Delayed): void {
  if (d.teleId) w.telegraphEnd(d.teleId);
  w.vfx('shatter_frost', d.x, d.y, 0, d.radius);
  w.emit({ t: 'shake', amount: 0.15, dur: 0.15, x: d.x, y: d.y });
  const n = w.queryTargets(d.x, d.y, d.radius, -1, scratch);
  for (let i = 0; i < n; i++) {
    const a = scratch[i];
    dealDamage(w, null, a, a.maxHp * d.amount * (a.boss || a.miniboss ? 0.1 : 1), DTYPE_INDEX.physical, HAZARD_HIT | HF.Aoe, null, null);
  }
}
function dropIcicle(w: World, h: HazardRuntime): void {
  const p = h.def.params;
  const l = w.layout;
  let x = 0;
  let y = 0;
  const rng = w.rng.world;
  if (rng.next() < (p.icicleAimAtPlayer ?? 0.6)) {
    const i = rng.int(0, 1);
    const pl = w.players[i]?.up ? w.players[i] : w.players[1 - i];
    if (pl) {
      x = pl.actor.x;
      y = pl.actor.y;
    }
  }
  for (let k = 0; k < 12 && x === 0; k++) {
    const cx = rng.int(2, l.w - 3);
    const cy = rng.int(2, l.h - 3);
    if (!firmTile(l.tiles[cy * l.w + cx])) continue;
    x = cx + 0.5;
    y = cy + 0.5;
  }
  if (x === 0) return;
  const warn = p.icicleWarn ?? 1;
  const d = w.schedule(warn, icicleHits);
  d.x = x;
  d.y = y;
  d.radius = p.icicleRadius ?? 1.5;
  d.amount = p.icicleDmgPctMaxHp ?? 0.12;
  d.teleId = w.telegraph({ k: 'circle', r: d.radius }, x, y, 0, warn, true, undefined, 'hazard');
  w.vfx('fk_icicle_drop', x, y, 0, warn);
}
function nextIcicle(w: World, h: HazardRuntime): number {
  const p = h.def.params;
  const j = p.icicleJitter ?? 3;
  return ((p.icicleInterval ?? 8) + w.rng.world.range(-j, j)) * modParam(w, MOD_THIN_ICE, 'icicleIntervalMul', 1);
}

registerHazardScript('fk_collapsing_ice', {
  init(w, h) {
    const cells = h.inst.r > 0 ? cellsOf(w, h, (t) => t === Tile.Cracked || t === Tile.Bridge) : [];
    if (cells.length > 0) {
      const slot = new Int16Array(w.layout.tiles.length);
      for (let k = 0; k < cells.length; k++) slot[cells[k]] = k + 1;
      h.data = { cells, slot, crack: new Float32Array(cells.length), gone: new Uint8Array(cells.length) } satisfies IceData;
      w.room.ownGround = true;
    }
    h.t = nextIcicle(w, h);
  },
  step(w, h, dt) {
    const p = h.def.params;
    if (h.inst.dir === 1 && fkRoom(w).icicles) {
      if (w.enemiesAlive > 0 || w.layout.roomType === 'challenge') h.t -= dt;
      if (h.t <= 0) {
        h.t = nextIcicle(w, h);
        dropIcicle(w, h);
      }
    }
    const d = iceData(h);
    if (!d) return;
    const l = w.layout;
    const delay = p.collapseDelay ?? 1.2;
    for (let i = 0; i < w.actors.length; i++) {
      const a = w.actors[i];
      if (!isGrounded(a) || a.noAi || (a.player && a.player.dashT > 0)) continue;
      const enemy = a.team === TEAM_ENEMY;
      if (enemy && (p.enemiesTrigger ?? 1) <= 0) continue;
      const cx = Math.floor(a.x);
      const cy = Math.floor(a.y);
      if (cx < 0 || cy < 0 || cx >= l.w || cy >= l.h) continue;
      const k = d.slot[cy * l.w + cx] - 1;
      if (k < 0 || d.gone[k]) continue;
      if (enemy && a.radius >= 1 && (p.largeInstant ?? 1) > 0) {
        breakCell(w, h, d, k);
        continue;
      }
      if (d.crack[k] > 0) continue;
      d.crack[k] = delay;
      w.vfx('ground_crack_frost', cx + 0.5, cy + 0.5, 0, 1);
      w.telegraph({ k: 'rect', len: 1, width: 1 }, cx, cy + 0.5, 0, delay, true, undefined, 'hazard');
      w.emit({ t: 'sfx', id: 'sfx_fk_ice_crack', x: cx + 0.5, y: cy + 0.5 });
    }
    for (let k = 0; k < d.crack.length; k++) {
      if (d.crack[k] <= 0) continue;
      d.crack[k] -= dt;
      if (d.crack[k] <= 0) breakCell(w, h, d, k);
    }
  },
});

// ── fk_delayed_burst ─────────────────────────────────────────────────────────
// amount = damage of the dead enemy, n0/n1 = pctMaxHp / enemyPctMaxHp, n2 = status index + 1, n3 = stacks, ref = zone id

function burst(w: World, d: Delayed): void {
  if (d.teleId) w.telegraphEnd(d.teleId);
  if (d.vfx) w.vfx(d.vfx, d.x, d.y, 0, d.radius);
  const n = w.queryTargets(d.x, d.y, d.radius, d.team, scratch);
  for (let i = 0; i < n; i++) {
    const a = scratch[i];
    const amount = d.amount > 0 ? d.amount : a.maxHp * (a.team === TEAM_ENEMY ? d.n1 : d.n0) * (a.boss || a.miniboss ? 0.1 : 1);
    if (amount > 0) {
      dealDamage(w, null, a, amount, DTYPE_INDEX[d.dtype], HF.Aoe | HF.Proc | HF.NoReact | HF.NoCrit, null, null);
      if (lastHit.avoided) continue;
    }
    if (d.n2 > 0 && a.alive) applyStatus(w, a, d.n2 - 1, Math.max(1, d.n3), 0, null);
  }
  const zone = d.ref ? DB.zones.find(d.ref as string) : undefined;
  if (zone) spawnZone(w, zone, null, d.x, d.y);
}
registerEffectScript('fk_delayed_burst', (c, args) => {
  const w = c.w;
  const delay = Math.max(0.4, Number(args.delay ?? 0.6));
  const d = w.schedule(delay, burst);
  d.x = c.x;
  d.y = c.y;
  d.radius = Number(args.radius ?? 1);
  const coeff = Number(args.coeff ?? 0);
  d.amount = coeff > 0 ? coeff * (c.src ? c.src.stats[S.weaponDamage] : c.wd) : 0;
  d.n0 = Number(args.pctMaxHp ?? 0);
  d.n1 = Number(args.enemyPctMaxHp ?? args.pctMaxHp ?? 0);
  d.dtype = (args.dtype as Delayed['dtype']) ?? 'frost';
  d.n2 = args.status ? STATUS_IDS.indexOf(args.status as StatusId) + 1 : 0;
  d.n3 = Number(args.statusStacks ?? 1);
  d.ref = args.zone ?? null;
  d.vfx = String(args.vfx ?? 'shatter_frost');
  d.team = args.hitsEnemies === true ? -1 : TEAM_PLAYER;
  d.teleId = w.telegraph({ k: 'circle', r: d.radius }, c.x, c.y, 0, delay, true, undefined, 'hazard');
});
