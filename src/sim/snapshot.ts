/** Snapshot writer: fills pooled SnapEntity objects from the world (registry indices via DB.<cat>.index). */
import { DB } from '../data/registry';
import { STATUS_IDS } from '../shared/ids';
import { EntFlag, EntKind, createSnapEntity, type SnapEntity, type Snapshot } from './api';
import { CAST_CHANNEL } from './abilities/types';
import { CC, TEAM_ENEMY } from './core/entities';
import { S } from './core/stats';
import type { World } from './core/world';

const ENRAGE_BIT = 1 << STATUS_IDS.indexOf('enrage');
/** From this much extra damage on an enemy counts as exposed (EntFlag.Exposed). */
const EXPOSED_FROM = 1.1;
/** Common statuses that raise the damage taken (vulnerable, mark, curse, enrage ...) have an icon of their own and open no window. */
const softBits: number[] = [];
const softAdds: number[] = [];
function softAdd(mask: number): number {
  if (softBits.length === 0) {
    for (let i = 0; i < STATUS_IDS.length; i++) {
      const stats = DB.statuses.find(STATUS_IDS[i]!)?.stats;
      if (stats) for (const m of stats) if (m.stat === 'damageTaken' && m.op !== 'more' && m.value > 0) softBits.push(1 << i), softAdds.push(m.value);
    }
    if (softBits.length === 0) softBits.push(0), softAdds.push(0);
  }
  let add = 0;
  for (let i = 0; i < softBits.length; i++) if ((mask & softBits[i]!) !== 0) add += softAdds[i]!;
  return add;
}

function next(out: Snapshot, n: number): SnapEntity {
  let e = out.ents[n];
  if (!e) {
    e = createSnapEntity();
    out.ents[n] = e;
  }
  return e;
}

export function writeSnapshot(w: World, out: Snapshot): void {
  out.tick = w.tick;
  out.time = w.time;
  out.roomId = w.layout.roomId;
  let n = 0;
  let bossHp = -1;

  for (let i = 0; i < w.actors.length; i++) {
    const a = w.actors[i];
    const e = next(out, n++);
    e.id = a.id;
    e.kind = a.kind;
    e.def = a.defIndex;
    e.x = a.x;
    e.y = a.y;
    e.z = a.z;
    e.facing = a.facing;
    e.hp = a.hp;
    e.maxHp = a.maxHp;
    e.shield = a.shield;
    e.anim = a.anim;
    e.animSeq = a.animSeq;
    e.animDur = a.animDur;
    let f = a.flags;
    if (!a.alive) f |= EntFlag.Dead;
    if (a.downed) f |= EntFlag.Downed;
    if (a.invulnT > 0 || a.godmode || (a.cc & CC.Invulnerable) !== 0) f |= EntFlag.Invulnerable;
    if ((a.cc & CC.Stealth) !== 0) f |= EntFlag.Stealthed;
    if (a.shield > 0) f |= EntFlag.Shielded;
    if ((a.statusMask & ENRAGE_BIT) !== 0) f |= EntFlag.Enraged;
    if (a.team === TEAM_ENEMY && a.kind !== EntKind.Enemy) f |= EntFlag.Hostile;
    const p = a.player;
    if (p) {
      if (p.dead) f |= EntFlag.Dead;
      if (p.cast.state === CAST_CHANNEL) f |= EntFlag.Channeling;
    } else if (a.ai) {
      if (a.ai.spawnT > 0) f |= EntFlag.Spawning;
      if (a.ai.state === 2) f |= EntFlag.Channeling;
      if (a.staggerT > 0 || (1 + a.statAdd[S.damageTaken] - softAdd(a.statusMask)) * a.statMul[S.damageTaken] >= EXPOSED_FROM) f |= EntFlag.Exposed;
      // open on every side = exposed, else the side that is open
      if (a.ai.weakHalf >= Math.PI) f |= EntFlag.Exposed;
      else if (a.ai.weakHalf > 0) f |= Math.cos(a.ai.weakDir) < 0 ? EntFlag.WeakBack : EntFlag.WeakFront;
    }
    e.flags = f;
    e.status = a.statusMask;
    e.owner = a.ownerId;
    e.scale = a.scale;
    e.extra = a.kind === EntKind.Enemy ? a.affixMask : a.extra;
    if (a.boss && a.alive) bossHp = a.hp / a.maxHp;
  }
  if (bossHp < 0 && w.run.boss) {
    const b = w.getAlive(w.run.boss.ent);
    if (b) bossHp = b.hp / b.maxHp;
  }

  for (let i = 0; i < w.projectiles.length; i++) {
    const p = w.projectiles[i];
    if (!p.active) continue;
    const e = next(out, n++);
    e.id = p.id;
    e.kind = EntKind.Projectile;
    e.def = p.defIndex;
    e.x = p.x;
    e.y = p.y;
    e.z = p.z;
    e.facing = p.dir;
    e.hp = 0;
    e.maxHp = 0;
    e.shield = 0;
    e.anim = 0;
    e.animSeq = 0;
    e.animDur = 0;
    e.flags = p.team === TEAM_ENEMY ? EntFlag.Hostile : 0;
    e.status = 0;
    e.owner = p.ownerId;
    e.scale = 1;
    e.extra = 0;
  }
  for (let i = 0; i < w.zones.length; i++) {
    const z = w.zones[i];
    if (!z.active) continue;
    const e = next(out, n++);
    e.id = z.id;
    e.kind = EntKind.Zone;
    e.def = z.defIndex;
    e.x = z.x;
    e.y = z.y;
    e.z = 0;
    e.facing = z.dir;
    e.hp = 0;
    e.maxHp = 0;
    e.shield = 0;
    e.anim = 0;
    e.animSeq = 0;
    e.animDur = 0;
    e.flags = (z.team === TEAM_ENEMY ? EntFlag.Hostile : 0) | (z.def.trap && z.armT <= 0 ? EntFlag.Active : 0);
    e.status = 0;
    e.owner = z.ownerId;
    e.scale = z.radius;
    e.extra = z.dur > 0 ? Math.max(0, Math.min(255, Math.round((z.life / z.dur) * 255))) : 255;
  }
  for (let i = 0; i < w.pickups.length; i++) {
    const p = w.pickups[i];
    if (!p.active) continue;
    const e = next(out, n++);
    e.id = p.id;
    e.kind = EntKind.Pickup;
    e.def = p.kind;
    e.x = p.x;
    e.y = p.y;
    e.z = 0;
    e.facing = 0;
    e.hp = 0;
    e.maxHp = 0;
    e.shield = 0;
    e.anim = 0;
    e.animSeq = 0;
    e.animDur = 0;
    e.flags = 0;
    e.status = 0;
    const owner = p.ownerPlayer >= 0 ? w.players[p.ownerPlayer] : null;
    e.owner = owner ? owner.actor.id : 0;
    e.scale = 1;
    e.extra = p.extra;
  }
  for (let i = 0; i < w.interactables.length; i++) {
    const it = w.interactables[i];
    if (!it.active) continue;
    const e = next(out, n++);
    e.id = it.id;
    e.kind = it.kind;
    e.def = it.defIndex;
    e.x = it.x;
    e.y = it.y;
    e.z = 0;
    e.facing = it.facing;
    e.hp = 0;
    e.maxHp = 0;
    e.shield = 0;
    e.anim = 0;
    e.animSeq = 0;
    e.animDur = 0;
    e.flags = (it.on ? EntFlag.Active : 0) | (it.highlight ? EntFlag.Highlight : 0) | (it.hidden ? EntFlag.Hidden : 0) | (!it.on && !it.usable ? EntFlag.Locked : 0);
    e.status = 0;
    e.owner = 0;
    e.scale = 1;
    const hold = it.def.holdTime ?? 0;
    const prog = hold > 0 ? Math.max(it.hold[0], it.hold[1]) / hold : 0;
    e.extra = prog > 0 ? Math.min(255, Math.round(prog * 255)) : it.state;
  }
  for (let i = 0; i < w.props.length; i++) {
    const p = w.props[i];
    if (!p.active) continue;
    const e = next(out, n++);
    e.id = p.id;
    e.kind = EntKind.Prop;
    e.def = p.defIndex;
    e.x = p.x;
    e.y = p.y;
    e.z = 0;
    e.facing = p.facing;
    e.hp = p.hp;
    e.maxHp = p.maxHp;
    e.shield = 0;
    e.anim = 0;
    e.animSeq = 0;
    e.animDur = 0;
    e.flags = 0;
    e.status = 0;
    e.owner = 0;
    const inst = p.propIndex >= 0 ? w.layout.props[p.propIndex] : undefined;
    e.scale = inst && inst.scale > 0 ? inst.scale : 1;
    e.extra = inst ? inst.variant & 255 : 0;
  }
  out.count = n;
  for (let i = 0; i < 2; i++) {
    const p = w.players[i];
    out.playerEnt[i] = p ? p.actor.id : 0;
    out.ackSeq[i] = p ? p.ackSeq : 0;
  }
  out.soulEnergy = w.soulEnergy;
  out.bossHp = bossHp;
}
