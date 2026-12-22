/**
 * Phase IV of Nharos: the soul bond is used against the players. Everything here runs beside his attacks: the bond
 * strains (too far / too near), knots (swap), floods (overfill), and once in a while a wall parts the two of them.
 */
import { DB } from '../../../data/registry';
import type { EnemyAttackDef } from '../../../data/types';
import { spawnZone } from '../../abilities/zones';
import { brainOf } from '../../ai/brain';
import { healActor } from '../../combat/damage';
import { findFreeSpot, teleportActor } from '../../core/collision';
import { TEAM_ENEMY, type Actor } from '../../core/entities';
import { S } from '../../core/stats';
import type { World } from '../../core/world';
import { aiCancelAttack, getAiArchetype } from '../../enemies/ai';
import { spawnEnemy } from '../../enemies/spawn';
import { setBossSpecial } from '../../bosses/framework';
import { fiEnemy } from './enemies';
import { setHp } from './koloss';
import { mirror, mirrorOf, num, other, otherEnd, strength, type NharosState } from './nharos_state';
import { able, ablePlayers, addStatus, centerOf, dist2, putInFront, roomSpell, say } from './util';

const p = (atk: EnemyAttackDef, name: string, dflt: number): number => atk.params[name] ?? dflt;

/** One of its rules has ended: the bond is what the ones that still run make of it. */
function bondBack(w: World, s: NharosState): void {
  if (s.swapT > 0) w.emit({ t: 'env', change: 'bond_knot', hold: 'bond', dur: s.swapT });
  else if (s.strain === 1) w.emit({ t: 'env', change: s.far ? 'bond_far_warn' : 'bond_near_warn', hold: 'bond', dur: s.strainT });
  else if (s.strain === 2) w.emit({ t: 'env', change: s.far ? 'bond_far' : 'bond_near', hold: 'bond', dur: s.strainT });
  else w.emit({ t: 'env', change: s.fillWarn > 0 || s.fillT > 0 ? 'soul_overfill' : 'bond_crimson', hold: 'bond' });
}

// ── Bandriss: 2 s announcement on the bond, then 6 s in which it may not be too long (or too short) ───────────
export function startStrain(w: World, s: NharosState, atk: EnemyAttackDef): void {
  s.far = !s.far;
  s.strain = 1;
  s.strainT = atk.windup;
  s.strainTick = 0;
  w.emit({ t: 'env', change: s.far ? 'bond_far_warn' : 'bond_near_warn', hold: 'bond', dur: s.strainT });
  if (atk.audio) w.emit({ t: 'sfx', id: atk.audio });
  say(w, s.far ? 'Das Band strafft sich' : 'Das Band verknotet sich', s.far ? `Bleibt näher als ${p(atk, 'farDistance', 12)} Meter beieinander` : `Haltet mindestens ${p(atk, 'nearDistance', 4)} Meter Abstand`);
  // the forbidden closeness is drawn around everybody, the allowed distance around everybody too
  for (let i = 0; i < 2; i++) {
    const q = w.players[i];
    if (!able(q)) continue;
    const r = s.far ? p(atk, 'farDistance', 12) : p(atk, 'nearDistance', 4);
    s.strainTele[i] = w.telegraph(s.far ? { k: 'ring', r, inner: r - 0.4 } : { k: 'circle', r }, q.actor.x, q.actor.y, 0, atk.windup + p(atk, 'modeDuration', 6), !s.far, q.actor.id, s.far ? 'soul' : 'boss');
  }
}
export function endStrain(w: World, s: NharosState): void {
  for (let i = 0; i < 2; i++) {
    if (s.strainTele[i]) w.telegraphEnd(s.strainTele[i]);
    s.strainTele[i] = 0;
  }
  if (s.strain !== 0) {
    s.strain = 0;
    bondBack(w, s);
  }
  setBossSpecial(w, -1);
}
export function stepStrain(w: World, boss: Actor, s: NharosState, atk: EnemyAttackDef, dt: number): void {
  if (s.strain === 0) return;
  s.strainT -= dt;
  const limit = s.far ? p(atk, 'farDistance', 12) : p(atk, 'nearDistance', 4);
  if (s.strain === 1) {
    if (s.strainT > 0) return;
    s.strain = 2;
    s.strainT = p(atk, 'modeDuration', 6);
    w.emit({ t: 'env', change: s.far ? 'bond_far' : 'bond_near', hold: 'bond', dur: s.strainT });
    return;
  }
  setBossSpecial(w, Math.max(0, s.strainT) / p(atk, 'modeDuration', 6), s.far ? `Band: höchstens ${limit} m` : `Band: mindestens ${limit} m`);
  s.strainTick -= dt;
  if (s.strainTick <= 0) {
    s.strainTick += p(atk, 'tickInterval', 0.5);
    for (let i = 0; i < 2; i++) {
      if (!otherEnd(w, i)) continue;
      const a = (w.players[i] as NonNullable<(typeof w.players)[0]>).actor;
      const d2 = dist2(a.x, a.y, other.x, other.y);
      if (s.far ? d2 <= limit * limit : d2 >= limit * limit) continue;
      roomSpell(w, boss, a, strength(boss, atk), 'soul', atk.id);
      w.vfx('hit_soul', a.x, a.y, Math.atan2(other.y - a.y, other.x - a.x), 1, a.id);
    }
  }
  if (s.strainT <= 0) endStrain(w, s);
}

// ── Vertauschung and Bandknoten ──────────────────────────────────────────────────────────────────────────────
export function startSwap(w: World, s: NharosState, atk: EnemyAttackDef, delay: number): boolean {
  if (s.swapT > 0 || s.wallWarn > 0 || s.wallT > 0 || s.swallowed >= 0 || (w.playerCount() > 1 && ablePlayers(w) < 2)) return false;
  s.swapT = delay;
  for (let i = 0; i < 2; i++) {
    const q = w.players[i];
    s.swapTele[i] = able(q) ? w.telegraph({ k: 'circle', r: p(atk, 'radius', 1.5) }, q.actor.x, q.actor.y, 0, delay, true, q.actor.id, 'boss') : 0;
  }
  if (atk.audio) w.emit({ t: 'sfx', id: atk.audio });
  w.emit({ t: 'env', change: 'bond_knot', hold: 'bond', dur: delay });
  say(w, 'Vertauschung', w.playerCount() > 1 ? 'Gleich steht ihr, wo der andere steht' : 'Gleich steht ihr auf der anderen Seite der Mitte');
  return true;
}
export function stepSwap(w: World, s: NharosState, atk: EnemyAttackDef, dt: number): void {
  if (s.swapT <= 0) return;
  s.swapT -= dt;
  if (s.swapT > 0) return;
  s.swapT = 0;
  bondBack(w, s);
  const a = able(w.players[0]) ? w.players[0].actor : null;
  const b = able(w.players[1]) ? w.players[1].actor : null;
  const grace = p(atk, 'grace', 0.4);
  if (a && b) {
    const x = a.x;
    const y = a.y;
    w.vfx('fi_swap_flash', a.x, a.y, 0, 1.5, a.id);
    w.vfx('fi_swap_flash', b.x, b.y, 0, 1.5, b.id);
    teleportActor(w, a, b.x, b.y);
    teleportActor(w, b, x, y);
    a.invulnT = Math.max(a.invulnT, grace);
    b.invulnT = Math.max(b.invulnT, grace);
    return;
  }
  const lone = a ?? b;
  if (!lone || w.playerCount() > 1) return;
  mirrorOf(w, lone);
  w.vfx('fi_swap_flash', lone.x, lone.y, 0, 1.5, lone.id);
  const f = findFreeSpot(w, mirror.x, mirror.y, lone.radius, 5);
  teleportActor(w, lone, f.x, f.y);
  lone.invulnT = Math.max(lone.invulnT, grace);
}

// ── Überfüllung ──────────────────────────────────────────────────────────────────────────────────────────────
export function startFill(w: World, s: NharosState, atk: EnemyAttackDef): void {
  s.fillWarn = atk.windup;
  s.fillFrom = w.time;
  s.fillT = 0;
  s.fillMark = 0;
  if (atk.audio) w.emit({ t: 'sfx', id: atk.audio });
  w.emit({ t: 'env', change: 'soul_overfill', hold: 'bond' });
  say(w, 'Überfüllung', 'Entladet das Seelenband mit einem Seelenakt, bevor es birst');
}
/** How long the burst is marked on the players before it may come, however full the bond already was. */
const FILL_LEAD = 1.5;
export function stepFill(w: World, boss: Actor, s: NharosState, atk: EnemyAttackDef, dt: number): void {
  if (s.fillWarn > 0) {
    s.fillWarn -= dt;
    if (s.fillWarn <= 0) s.fillT = p(atk, 'duration', 14);
    return;
  }
  if (s.fillT <= 0) return;
  s.fillT -= dt;
  // one soul act of either player discharges the bond
  for (let i = 0; i < 2; i++) {
    const q = w.players[i];
    if (!q || Math.max(q.lastSoulActT, q.lastResonanceT) <= s.fillFrom) continue;
    s.fillT = 0;
    bondBack(w, s);
    say(w, 'Entladen', 'Das Band trägt wieder', 'success');
    return;
  }
  const rate = p(atk, 'fillPerSec', 9);
  w.addSoulEnergy(rate * dt);
  const limit = Math.min(p(atk, 'detonateAt', 100), w.soulEnergyMax);
  // the players see how close it is: a mark on both of them, also when the bond was nearly full from the start
  if (s.fillMark === 0 && w.soulEnergy >= limit * 0.8) {
    s.fillMark = w.time;
    say(w, 'Das Band ist fast voll', 'Seelenakt!');
    for (let i = 0; i < 2; i++) {
      const q = w.players[i];
      if (able(q)) w.telegraph({ k: 'circle', r: 1.2 }, q.actor.x, q.actor.y, 0, Math.max(FILL_LEAD, (limit - w.soulEnergy) / rate), true, q.actor.id, 'boss');
    }
  }
  if (w.soulEnergy < limit - 1e-6 || w.time - s.fillMark < FILL_LEAD) {
    if (s.fillT <= 0) bondBack(w, s);
    return;
  }
  s.fillT = 0;
  bondBack(w, s);
  w.addSoulEnergy(p(atk, 'resetTo', 20) - w.soulEnergy);
  for (let i = 0; i < 2; i++) {
    const q = w.players[i];
    if (!able(q)) continue;
    const a = q.actor;
    w.vfx(atk.vfx ?? 'fi_overfill_burst', a.x, a.y, 0, 3, a.id);
    roomSpell(w, boss, a, strength(boss, atk), 'soul', atk.id);
    if (atk.status) addStatus(w, a, atk.status.id, atk.status.stacks ?? 2, atk.status.duration ?? 6, boss);
  }
}

// ── Falsches Echo ────────────────────────────────────────────────────────────────────────────────────────────
const SHADOW = 'fi_partnerschatten';
const WALL_R = 22;
const LIB = getAiArchetype('assassin');
if (!LIB) throw new Error('archetype assassin fehlt');
/** Actor.s2 = the player this shadow is meant for. */
fiEnemy(
  SHADOW,
  {},
  {
    ...LIB,
    pickTarget(c) {
      const q = c.w.players[c.e.s2];
      return able(q) ? q.actor : null;
    },
  },
);
export function wallFree(w: World, s: NharosState): boolean {
  return s.wallWarn <= 0 && s.wallT <= 0 && s.swapT <= 0 && s.swallowed < 0 && s.pulseT <= 0 && (w.playerCount() === 1 || ablePlayers(w) === 2);
}
export function startWall(w: World, boss: Actor, s: NharosState, atk: EnemyAttackDef): void {
  aiCancelAttack(w, boss);
  boss.noAi = true;
  boss.vx = boss.vy = 0;
  s.wallWarn = atk.windup;
  const c = centerOf(w);
  s.wallX = c.x;
  s.wallY = c.y;
  const a = w.players[0]?.actor;
  const b = w.players[1]?.actor;
  // across the line between the players; standing together: across his line of sight
  s.wallDir = (a && b && w.playerCount() > 1 && dist2(a.x, a.y, b.x, b.y) >= 9 ? Math.atan2(b.y - a.y, b.x - a.x) : boss.facing) + Math.PI / 2;
  if (atk.audio) w.emit({ t: 'sfx', id: atk.audio });
  if (w.playerCount() > 1) {
    s.wallTele = w.telegraph({ k: 'rect', len: WALL_R * 2, width: 2 }, c.x - Math.cos(s.wallDir) * WALL_R, c.y - Math.sin(s.wallDir) * WALL_R, s.wallDir, atk.windup, true, undefined, 'boss');
    say(w, 'Falsches Echo', 'Jeder von euch kämpft gegen den Schatten des anderen');
  } else say(w, 'Falsches Echo', 'Euer eigenes Echo wendet sich gegen euch');
}
function raiseShadow(w: World, boss: Actor, s: NharosState, i: number, atk: EnemyAttackDef): void {
  const me = w.players[i];
  if (!able(me)) return;
  const twin = w.players[i === 0 ? 1 : 0] ?? me;
  const c = centerOf(w);
  // half way between the player and the far end of his side, never on top of him
  const nx = -Math.sin(s.wallDir);
  const ny = Math.cos(s.wallDir);
  const side = (me.actor.x - c.x) * nx + (me.actor.y - c.y) * ny >= 0 ? 1 : -1;
  let x = c.x + nx * side * 10;
  let y = c.y + ny * side * 10;
  if (dist2(x, y, me.actor.x, me.actor.y) < 36) {
    const k = (me.actor.x - c.x) * Math.cos(s.wallDir) + (me.actor.y - c.y) * Math.sin(s.wallDir) > 0 ? -1 : 1;
    x += Math.cos(s.wallDir) * 8 * k;
    y += Math.sin(s.wallDir) * 8 * k;
  }
  const e = spawnEnemy(w, SHADOW, x, y, { level: w.enemyLevel, spawnedBy: boss.id, how: 'portal', spawnDelay: 0.8 });
  if (!e) return;
  e.xp = 0;
  e.s2 = i;
  // the model takes the class of the partner: Actor.extra = 1 + class index
  e.extra = 1 + Math.max(0, DB.classes.index(twin.loadout.classId));
  const hp = twin.actor.maxHp * p(atk, 'shadowHpPct', 0.2);
  setHp(e, hp, hp);
  e.base.add[S.weaponDamage] = strength(boss, atk) * p(atk, 'shadowDmgMul', 0.6);
  e.statsDirty = true;
  s.shadows[i] = e.id;
}
function part(w: World, s: NharosState): void {
  const a = w.players[0]?.actor;
  const b = w.players[1]?.actor;
  if (!a || !b) return;
  const nx = -Math.sin(s.wallDir);
  const ny = Math.cos(s.wallDir);
  const of = (q: Actor): number => (q.x - s.wallX) * nx + (q.y - s.wallY) * ny;
  let sa = of(a);
  let sb = of(b);
  if (sa >= 0 === sb >= 0) {
    // both on one side: whoever stands nearer to the edge finds himself on the other one
    const q = Math.abs(sa) >= Math.abs(sb) ? a : b;
    const d = of(q);
    const f = findFreeSpot(w, q.x - nx * 2 * d, q.y - ny * 2 * d, q.radius, 5);
    w.vfx('fi_swap_flash', q.x, q.y, 0, 1.5, q.id);
    teleportActor(w, q, f.x, f.y);
    sa = of(a);
    sb = of(b);
    if (sa >= 0 === sb >= 0) (q === a ? (sa = -sa || -1) : (sb = -sb || -1));
  }
  for (const [q, d] of [
    [a, sa],
    [b, sb],
  ] as const) {
    const side = d >= 0 ? 1 : -1;
    if (Math.abs(of(q)) >= 2 && of(q) >= 0 === d >= 0) continue;
    const along = (q.x - s.wallX) * Math.cos(s.wallDir) + (q.y - s.wallY) * Math.sin(s.wallDir);
    putInFront(w, q, s.wallX + Math.cos(s.wallDir) * along, s.wallY + Math.sin(s.wallDir) * along, Math.atan2(ny * side, nx * side), 3);
  }
}
export function endWall(w: World, boss: Actor, s: NharosState, atk: EnemyAttackDef): void {
  const ran = s.wallT > 0 || s.wallWarn > 0;
  s.wallWarn = s.wallT = 0;
  if (s.wallTele) w.telegraphEnd(s.wallTele);
  s.wallTele = 0;
  for (let i = 0; i < w.zones.length; i++) if (w.zones[i].active && w.zones[i].def.id === 'fi_finsterniswand') w.zones[i].life = 0;
  for (let i = 0; i < 2; i++) {
    const e = w.getAlive(s.shadows[i]);
    s.shadows[i] = 0;
    if (!e || e.enemyDef?.id !== SHADOW) continue;
    // a shadow that is still standing takes its share along
    const q = w.players[i];
    w.vfx('burst_shadow', e.x, e.y, 0, 2);
    w.despawnActor(e);
    if (able(q)) {
      q.actor.hp = Math.max(1, q.actor.hp - q.actor.maxHp * p(atk, 'survivorPenaltyPct', 0.15));
      w.vfx('hit_shadow', q.actor.x, q.actor.y, 0, 1.5, q.actor.id);
      w.emit({ t: 'float', text: 'Der Schatten nimmt sich seinen Teil', x: q.actor.x, y: q.actor.y - 1.5, style: 'bad' });
    }
  }
  if (!ran) return;
  boss.noAi = false;
  boss.invulnT = Math.min(boss.invulnT, 0.2);
  const b = boss.ai ? brainOf(boss.ai) : null;
  if (b) b.staggerUntil = 0;
  if (boss.ai) boss.ai.gcd = Math.max(boss.ai.gcd, 1);
}
export function stepWall(w: World, boss: Actor, s: NharosState, atk: EnemyAttackDef, dt: number): void {
  if (s.wallWarn > 0) {
    s.wallWarn -= dt;
    boss.invulnT = Math.max(boss.invulnT, 0.2);
    if (s.wallWarn > 0) return;
    s.wallWarn = 0;
    if (w.playerCount() > 1) {
      if (ablePlayers(w) < 2) {
        s.wallT = 0.01;
        return endWall(w, boss, s, atk);
      }
      part(w, s);
      const def = DB.zones.get(atk.zone ?? 'fi_finsterniswand');
      const z = spawnZone(w, def, boss, s.wallX, s.wallY, WALL_R, p(atk, 'duration', 15));
      z.team = TEAM_ENEMY;
      z.dir = s.wallDir;
    }
    s.wallT = p(atk, 'duration', 15);
    for (let i = 0; i < 2; i++) raiseShadow(w, boss, s, i, atk);
    return;
  }
  if (s.wallT <= 0) return;
  s.wallT -= dt;
  boss.invulnT = Math.max(boss.invulnT, 0.2);
  setBossSpecial(w, Math.max(0, s.wallT) / p(atk, 'duration', 15), 'Falsches Echo');
  const over = !w.getAlive(s.shadows[0]) && !w.getAlive(s.shadows[1]);
  const down = w.playerCount() > 1 && ablePlayers(w) < 2;
  if (s.wallT > 0 && !over && !down) return;
  s.wallT = 0.01;
  endWall(w, boss, s, atk);
  setBossSpecial(w, -1);
}

// ── Geliehener Funke: rising again costs nothing but feeds him ───────────────────────────────────────────────
const HEAL = num('fi_geliehener_funke', 'healBossPct');
const CAP = num('fi_geliehener_funke', 'healCapPct');
export function borrowBegin(w: World, s: NharosState): void {
  s.lent = false;
  if (w.playerCount() > 1 && w.reviveTokens <= 0) {
    w.reviveTokens = 1;
    s.lent = true;
  }
  s.tokens = w.reviveTokens;
  s.sparks = w.lastSparksUsed;
}
function feed(w: World, boss: Actor): void {
  const room = boss.maxHp * CAP - boss.hp;
  if (room > 0) healActor(w, boss, boss, Math.min(room, boss.maxHp * HEAL), true);
  w.vfx('fi_bond_crimson', boss.x, boss.y, 0, 4, boss.id);
  say(w, 'Geliehener Funke', 'Ihr steht auf – und er mit euch');
}
export function borrowStep(w: World, boss: Actor, s: NharosState): void {
  if (w.reviveTokens < s.tokens) {
    w.reviveTokens = s.tokens;
    w.run.rev++;
    feed(w, boss);
  }
  s.tokens = w.reviveTokens;
  if (w.lastSparksUsed > s.sparks) {
    w.lastSparksUsed = s.sparks;
    feed(w, boss);
  }
  s.sparks = w.lastSparksUsed;
}
export function borrowEnd(w: World, s: NharosState): void {
  if (s.lent && w.reviveTokens > 0) w.reviveTokens--;
  s.lent = false;
}

// ── Nachhall der Vierzehn: two hunters on one chain (Ewige Finsternis) ───────────────────────────────────────
export function stepPair(w: World, boss: Actor, s: NharosState, atk: EnemyAttackDef, dt: number): void {
  if (s.pair[0] === 0 && s.pair[1] === 0) return;
  const a = w.getAlive(s.pair[0]);
  const b = w.getAlive(s.pair[1]);
  if (!a && !b) {
    s.pair[0] = s.pair[1] = 0;
    return;
  }
  if (a && b) {
    s.pairT = 0;
    const len = p(atk, 'tetherLength', 8);
    const d = Math.sqrt(dist2(a.x, a.y, b.x, b.y));
    if (d > len) {
      const k = ((d - len) / d) * Math.min(1, 4 * dt);
      a.kx += (b.x - a.x) * k;
      a.ky += (b.y - a.y) * k;
      b.kx += (a.x - b.x) * k;
      b.ky += (a.y - b.y) * k;
    }
    s.pairTick -= dt;
    if (s.pairTick > 0) return;
    s.pairTick = 0.5;
    const dir = Math.atan2(b.y - a.y, b.x - a.x);
    // the chain is marked for the next half second and cuts whoever still stands in it then
    for (let i = 0; i < 2; i++) {
      const q = w.players[i];
      if (!able(q)) continue;
      const t = q.actor;
      const along = (t.x - a.x) * Math.cos(dir) + (t.y - a.y) * Math.sin(dir);
      const lat = Math.abs(-(t.x - a.x) * Math.sin(dir) + (t.y - a.y) * Math.cos(dir));
      if (along > 0 && along < d && lat < 0.4 + t.radius && t.invulnT <= 0) roomSpell(w, boss, t, boss.stats[S.weaponDamage] * p(atk, 'tetherDmg', 0.4), 'shadow', atk.id);
    }
    w.telegraph({ k: 'rect', len: Math.max(1, d), width: 0.8 }, a.x, a.y, dir, 0.5, true, undefined, 'hazard');
    return;
  }
  const last = (a ?? b) as Actor;
  if (s.pairT === 0) say(w, 'Ein Glied der Kette ist gerissen', `Fällt der andere nicht binnen ${p(atk, 'pairRevive', 6)} Sekunden, stehen sie wieder zu zweit`);
  s.pairT += dt;
  if (s.pairT < p(atk, 'pairRevive', 6)) return;
  s.pairT = 0;
  const e = spawnEnemy(w, atk.summon ?? 'fi_seelenhaescher', last.x, last.y, { level: w.enemyLevel, spawnedBy: boss.id, how: 'summon', spawnDelay: 0.8 });
  if (!e) return;
  e.xp = 0;
  e.hp = e.maxHp * 0.5;
  s.pair[a ? 1 : 0] = e.id;
}
