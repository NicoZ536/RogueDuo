/**
 * Die Skarabäenmutter: egg sacs (vw_egg_sacs), "Beschrieben" (vw_inscribed) and the opened wing cases. The attacks
 * `brutruf` and `beschrieben` (./patterns_boss) call `hatchSacs` and `inscribe`.
 */
import { DB } from '../../../data/registry';
import { CAST_IDLE } from '../../abilities/types';
import { spawnZone } from '../../abilities/zones';
import { countAdds } from '../../ai/patterns/lib';
import { registerPatternCondition } from '../../ai/select';
import { mechState, mp, setBossSpecial } from '../../bosses/framework';
import { HF } from '../../combat/flags';
import { removeStatusId } from '../../combat/status';
import { TEAM_ENEMY, type Actor, type PropEnt, type Zone } from '../../core/entities';
import type { World } from '../../core/world';
import { registerBossMechanic, registerBossPhaseScript, type BossMechanicCtx } from '../../enemies/boss';
import type { PlayerState } from '../../players/player';
import { segmentDistance, stunBoss } from '../versunkenes_reich/util';
import { breakProp, dist2, pctHit, placeProp, spawnAdd } from './util';

// ── egg sacs ─────────────────────────────────────────────────────────────────

const EGGS = 'vw_egg_sacs';
const EGG_TAGS = ['egg1', 'egg2', 'egg3', 'egg4', 'egg5', 'egg6', 'egg7', 'egg8'] as const;
const EGG_PROP = 'vw_egg_sac';
const BEETLE = 'vw_buchkaefer';
interface Sac {
  x: number;
  y: number;
  prop: PropEnt | null;
  ent: number;
  /** Seconds until it bursts (0 = quiet), brood size, seconds until it has grown back. */
  hatch: number;
  count: number;
  cap: number;
  regrow: number;
  tele: number;
}
const nests = new WeakMap<World, { room: number; boss: number; sacs: Sac[] }>();
function sacAt(w: World, x: number, y: number): PropEnt | null {
  for (let i = 0; i < w.props.length; i++) {
    const p = w.props[i];
    if (p.active && p.def.id === EGG_PROP && dist2(p.x, p.y, x, y) < 1) return p;
  }
  return null;
}
function nest(w: World, boss: Actor): Sac[] {
  let n = nests.get(w);
  if (!n || n.room !== w.layout.roomId || n.boss !== boss.id) {
    n = { room: w.layout.roomId, boss: boss.id, sacs: [] };
    for (const tag of EGG_TAGS) {
      const t = w.layout.tags[tag];
      if (!t) continue;
      const prop = sacAt(w, t.x, t.y) ?? placeProp(w, EGG_PROP, t.x, t.y);
      n.sacs.push({ x: t.x, y: t.y, prop, ent: prop ? prop.id : 0, hatch: 0, count: 0, cap: 0, regrow: 0, tele: 0 });
    }
    nests.set(w, n);
  }
  return n.sacs;
}
const stands = (s: Sac): boolean => s.prop !== null && s.prop.active && s.prop.id === s.ent;
/** Let up to `n` standing, quiet sacs hatch after `time` seconds. Returns how many there were. */
export function hatchSacs(w: World, boss: Actor, n: number, time: number, count: number, cap: number): number {
  const sacs = nest(w, boss);
  let left = n;
  let free = 0;
  for (const s of sacs) if (stands(s) && s.hatch <= 0) free++;
  for (let i = 0; i < sacs.length && left > 0 && free > 0; i++) {
    const s = sacs[i];
    if (!stands(s) || s.hatch > 0) continue;
    if (w.rng.ai.next() < Math.min(1, left / free)) {
      s.hatch = time;
      s.count = count;
      s.cap = cap;
      s.tele = w.telegraph({ k: 'circle', r: 1.5 }, s.x, s.y, 0, time, false, undefined, 'hazard');
      left--;
    }
    free--;
  }
  return n - left;
}
registerBossMechanic(EGGS, {
  onEnter(c) {
    mechState(c.boss, EGGS).t = mp(c, EGGS, 'firstDelay', 6);
    nest(c.w, c.boss);
  },
  tick(c) {
    const { w, boss } = c;
    const st = mechState(boss, EGGS);
    const back = mp(c, EGGS, 'respawn', 0) > 0 ? mp(c, EGGS, 'respawnDelay', 30) : 0;
    st.t -= c.dt;
    if (st.t <= 0) {
      st.t = mp(c, EGGS, 'interval', 14);
      hatchSacs(w, boss, 1, mp(c, EGGS, 'hatchTime', 4), Math.round(mp(c, EGGS, 'count', 3)), mp(c, EGGS, 'cap', 12));
    }
    for (const s of nest(w, boss)) {
      if (!stands(s)) {
        if (s.hatch > 0 && s.tele) {
          w.telegraphEnd(s.tele);
          w.emit({ t: 'float', text: 'Brut vernichtet', x: s.x, y: s.y, style: 'good' });
        }
        s.hatch = s.tele = 0;
        if (back <= 0) continue;
        s.regrow += c.dt;
        if (s.regrow < back) continue;
        s.regrow = 0;
        s.prop = placeProp(w, EGG_PROP, s.x, s.y);
        s.ent = s.prop ? s.prop.id : 0;
        continue;
      }
      s.regrow = 0;
      if (s.hatch <= 0) continue;
      s.hatch -= c.dt;
      if (s.hatch > 0) continue;
      s.tele = 0;
      breakProp(w, (s.prop as PropEnt).propIndex);
      w.vfx('burst_nature_brood', s.x, s.y, 0, 1.5);
      for (let k = 0; k < s.count && countAdds(w, boss.id) < s.cap; k++) {
        const a = (k * Math.PI * 2) / s.count;
        spawnAdd(w, BEETLE, s.x + Math.cos(a) * 0.9, s.y + Math.sin(a) * 0.9, boss, 0.4);
      }
    }
  },
  onLeave(c) {
    for (const s of nest(c.w, c.boss)) {
      if (s.tele) c.w.telegraphEnd(s.tele);
      s.tele = s.hatch = 0;
    }
  },
});

// ── Beschrieben ──────────────────────────────────────────────────────────────

const INK = 'vw_inscribed';
const SWARM_ZONE = 'vw_zone_inscribed_swarm';
interface Swarm {
  boss: number;
  player: number;
  t: number;
  age: number;
  /** Strikes against the swarm; dashes through the torch lane and the seconds left for the next one. */
  hits: number;
  dashes: number;
  window: number;
  dashed: boolean;
  castSeq: number;
  zone: Zone | null;
  zoneId: number;
  snap: number;
}
const swarms = new WeakMap<World, Swarm>();
export function swarmOn(w: World): number {
  const s = swarms.get(w);
  return s && s.player >= 0 && w.getAlive(s.boss) ? s.player : -1;
}
registerPatternCondition('vw_inscribe', (c) => swarmOn(c.w) < 0);

/** The swarm settles on a player (hit by `beschrieben`). */
export function inscribe(w: World, boss: Actor, p: PlayerState): void {
  if (swarmOn(w) >= 0) return;
  let s = swarms.get(w);
  if (!s) {
    s = { boss: 0, player: -1, t: 0, age: 0, hits: 0, dashes: 0, window: 0, dashed: false, castSeq: -1, zone: null, zoneId: 0, snap: 0 };
    swarms.set(w, s);
  }
  s.boss = boss.id;
  s.player = p.index;
  s.age = s.hits = s.dashes = s.window = 0;
  s.t = -1; // the mechanic fills in the duration
  s.dashed = false;
  s.castSeq = -1;
  const def = DB.zones.find(SWARM_ZONE);
  s.zone = def ? spawnZone(w, def, boss, p.actor.x, p.actor.y, 0, 60) : null;
  if (s.zone) {
    s.zone.team = TEAM_ENEMY;
    s.zone.attachId = p.actor.id;
    s.zone.hf = HF.Aoe | HF.Proc | HF.NoReact;
    s.zoneId = s.zone.id;
    s.snap = s.zone.snap;
  }
  w.emit({ t: 'announce', text: 'Beschrieben!', sub: 'Der Partner schlägt den Schwarm ab – oder dreimal durch die Fackelbahn dashen', style: 'warning' });
}
function endSwarm(w: World, s: Swarm): void {
  if (s.zone && s.zone.id === s.zoneId && s.zone.active) s.zone.life = 0;
  const p = w.players[s.player];
  if (p) removeStatusId(w, p.actor, 'mark');
  s.zone = null;
  s.player = -1;
  setBossSpecial(w, -1);
}
/** Weight of the partner's strikes against the swarm this tick (0 = none). One per swing, one per projectile. */
function strikes(w: World, s: Swarm, partner: PlayerState, m: Actor, fire: number): number {
  let sum = 0;
  const a = partner.actor;
  const c = partner.cast;
  if (c.state !== CAST_IDLE && c.ab && s.castSeq !== a.animSeq) {
    const reach = (c.ab.tags.includes('melee') ? Math.max(2.4, c.ab.range) : 1.6) + m.radius;
    const d = Math.sqrt(dist2(a.x, a.y, m.x, m.y));
    let turn = Math.abs(Math.atan2(m.y - a.y, m.x - a.x) - a.facing) % (Math.PI * 2);
    if (turn > Math.PI) turn = Math.PI * 2 - turn;
    if (d <= reach && (d < 1 || turn < 1.3)) {
      s.castSeq = a.animSeq;
      sum += c.ab.dtype === 'fire' ? fire : 1;
    }
  }
  for (let i = 0; i < w.projectiles.length; i++) {
    const p = w.projectiles[i];
    if (!p.active || p.ownerPlayer !== partner.index || p.hitCount >= p.hitIds.length) continue;
    const r = p.radius + m.radius + 0.6;
    if (dist2(p.x, p.y, m.x, m.y) > r * r) continue;
    let known = false;
    for (let k = 0; k < p.hitCount; k++) if (p.hitIds[k] === m.id) known = true;
    if (known) continue;
    p.hitIds[p.hitCount++] = m.id;
    sum += p.dtype === 'fire' ? fire : 1;
  }
  return sum;
}
registerBossMechanic(INK, {
  tick(c) {
    const { w, boss } = c;
    const s = swarms.get(w);
    if (!s || s.player < 0 || s.boss !== boss.id) return;
    const p = w.players[s.player];
    if (!p || !p.up) return endSwarm(w, s);
    if (s.t < 0) s.t = mp(c, INK, 'duration', 14);
    const need = mp(c, INK, 'hitsToClear', 6);
    const passes = mp(c, INK, 'soloDashes', 3);
    s.t -= c.dt;
    s.age += c.dt;
    if (s.zone && s.zone.id === s.zoneId) s.zone.snap = s.snap * (1 + s.age * mp(c, INK, 'rampPerSecond', 0.15));
    const partner = w.players[1 - s.player];
    if (partner && partner.up) {
      const n = strikes(w, s, partner, p.actor, mp(c, INK, 'fireHitWeight', 3));
      if (n > 0) {
        s.hits += n;
        w.vfx('hit_nature_small', p.actor.x, p.actor.y, 0, 1, p.actor.id);
      }
    }
    // the torch lane burns the swarm off, one dash at a time
    const from = w.layout.tags.torch1;
    const to = w.layout.tags.torch5;
    const dash = p.dashT > 0;
    if (dash && !s.dashed && from && to && segmentDistance(from.x, from.y, to.x, to.y, p.actor.x, p.actor.y) <= 1.2) {
      s.dashed = true;
      s.dashes++;
      s.window = mp(c, INK, 'soloLaneWindow', 8);
      w.vfx('burst_fire', p.actor.x, p.actor.y, 0, 1.4, p.actor.id);
      w.emit({ t: 'float', text: `${s.dashes}/${passes}`, x: p.actor.x, y: p.actor.y, style: 'good' });
    }
    if (!dash) s.dashed = false;
    if (s.dashes > 0) {
      s.window -= c.dt;
      if (s.window <= 0) s.dashes = 0;
    }
    setBossSpecial(w, Math.max(s.hits / need, s.dashes / passes), 'Schwarm abschlagen');
    if (s.hits >= need || s.dashes >= passes) {
      w.vfx('burst_fire', p.actor.x, p.actor.y, 0, 2, p.actor.id);
      w.emit({ t: 'announce', text: 'Der Schwarm fällt ab', style: 'objective' });
      endSwarm(w, s);
      stunBoss(w, boss, mp(c, INK, 'clearStagger', 2.5));
    } else if (s.t <= 0) {
      pctHit(w, p.actor, mp(c, INK, 'expireDmgPctMaxHp', 0.3), 'nature', HF.Unavoidable | HF.NoCrit, boss, 'beschrieben');
      w.vfx('nova_nature_call', p.actor.x, p.actor.y, 0, 2.5, p.actor.id);
      endSwarm(w, s);
    }
  },
  onLeave(c) {
    const s = swarms.get(c.w);
    if (s && s.player >= 0) endSwarm(c.w, s);
  },
});

/** The wing cases open for good; the braziers of the torch lane catch fire. */
registerBossPhaseScript('vw_sm_open_wings', (c: BossMechanicCtx) => {
  const { w, boss } = c;
  boss.s1 = 1;
  for (let i = 1; i <= 5; i++) {
    const t = w.layout.tags[`torch${i}`];
    if (t) w.vfx('burst_fire', t.x, t.y, 0, 1.2);
  }
  w.emit({ t: 'shake', amount: 0.4, dur: 0.6, x: boss.x, y: boss.y });
});
