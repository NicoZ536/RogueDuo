/**
 * Elite affix scripts (EliteAffixDef.script) and the affix roll helper.
 *
 *   elite_brennend        burning trail behind the elite, hits may ignite
 *   elite_vergiftend      hits poison, a poison cloud remains where it falls
 *   elite_gepanzert       hard to push around (the armour itself is data on the def)
 *   elite_explosiv        announced explosion at the place of death
 *   elite_vampirisch      heals itself with every direct hit
 *   elite_beschwoerend    keeps calling weaker copies of itself
 *   elite_seelengebunden  two elites share damage and only fall if both are brought down within 4 s
 *   elite_spiegelnd       periodically raises a mirror shield that throws damage back
 *   elite_zeitverzerrt    pulses that slow the players and hasten the elite
 *   elite_leerenberuehrt  void bursts under the players, hits apply 'voidtouched'
 *   elite_unsterblich     cannot die while its totem stands
 *
 * Scripts keep their per-elite state in a side table keyed by the (pooled) actor — no allocations per tick.
 * Content ids used here (zones elite_fire_trail / elite_poison_cloud, enemy elite_totem) live in
 * src/data/content/enemies/affixes.ts; a missing definition only disables that part of the affix.
 */
import { DB, isBossDef } from '../../data/registry';
import { ANIM_IDS, type EliteAffixDef } from '../../data/types';
import { STATUS_IDS } from '../../shared/ids';
import type { Rng } from '../../shared/rng';
import { EntFlag } from '../api';
import { spawnZone } from '../abilities/zones';
import { dealDamage, healActor, killActor } from '../combat/damage';
import { HF } from '../combat/flags';
import { applyStatus, refreshStats } from '../combat/status';
import { TEAM_ENEMY, TEAM_PLAYER, type Actor, type StatusOnHit } from '../core/entities';
import { DTYPE_INDEX, S } from '../core/stats';
import type { World } from '../core/world';
import { aiCancelAttack } from '../enemies/ai';
import { registerEliteAffixScript } from '../enemies/elite';
import { spawnEnemy, summonSpoils } from '../enemies/spawn';
import { addSpot, countAdds, countZones, rawBlast, spot } from './patterns/lib';

const BURN = STATUS_IDS.indexOf('burn');
const POISON = STATUS_IDS.indexOf('poison');
const SLOW = STATUS_IDS.indexOf('slow');
const HASTE = STATUS_IDS.indexOf('haste');
const VOID = STATUS_IDS.indexOf('voidtouched');
const ANIM_STUNNED = ANIM_IDS.indexOf('stunned');
const VOID_ON_HIT: readonly StatusOnHit[] = [{ status: 'voidtouched', idx: VOID, chance: 1, duration: 0, stacks: 1 }];

export const SOUL_BOND_WINDOW = 4;
export const SOUL_BOND_SHARE = 0.5;
export const SOUL_BOND_REVIVE = 0.35;

class AffixState {
  id = 0;
  // brennend
  lx = 0;
  ly = 0;
  // vampirisch
  vampAt = 0;
  // beschwoerend
  summonT = 0;
  // seelengebunden
  partner = 0;
  soulAffix = '';
  twinT = 0;
  pending = 0;
  fallen = false;
  fallT = 0;
  // spiegelnd
  mirrorT = 0;
  mirrorOn = false;
  mirrorWarned = false;
  reflect0 = 0;
  reflect1 = 0;
  // zeitverzerrt
  warpT = 0;
  warpWarned = false;
  // leerenberuehrt
  voidT = 0;
  // unsterblich
  totem = 0;
  totemT = 0;
  beamT = 0;

  reset(e: Actor): void {
    this.id = e.id;
    this.lx = e.x;
    this.ly = e.y;
    this.vampAt = 0;
    this.summonT = 6;
    this.partner = 0;
    this.soulAffix = '';
    this.twinT = 0;
    this.pending = 0;
    this.fallen = false;
    this.fallT = 0;
    this.mirrorT = 5;
    this.mirrorOn = false;
    this.mirrorWarned = false;
    this.reflect0 = this.reflect1 = 0;
    this.warpT = 5;
    this.warpWarned = false;
    this.voidT = 4;
    this.totem = 0;
    this.totemT = 0;
    this.beamT = 0;
  }
}

const states = new WeakMap<Actor, AffixState>();
/** State of an elite; reset automatically when the pooled actor object is reused for a new entity. */
function st(e: Actor): AffixState {
  let s = states.get(e);
  if (!s) {
    s = new AffixState();
    states.set(e, s);
  }
  if (s.id !== e.id) s.reset(e);
  return s;
}

function baseLevel(w: World, e: Actor): number {
  const diff = DB.difficulties.find(w.difficultyId);
  return Math.max(1, e.level - (diff ? diff.enemyLevelBonus : 0));
}
function direct(hf: number): boolean {
  return (hf & (HF.Dot | HF.Thorns)) === 0;
}

// ── brennend ─────────────────────────────────────────────────────────────────────────────────────────────────

registerEliteAffixScript('elite_brennend', {
  onSpawn(_w, e) {
    st(e);
  },
  tick(w, e) {
    const s = st(e);
    const dx = e.x - s.lx;
    const dy = e.y - s.ly;
    if (dx * dx + dy * dy < 1.69) return;
    s.lx = e.x;
    s.ly = e.y;
    const def = DB.zones.find('elite_fire_trail');
    if (!def || !e.targetable || countZones(w, e.id, def) >= 8) return;
    const z = spawnZone(w, def, e, e.x, e.y);
    z.team = TEAM_ENEMY;
    z.amount = e.stats[S.weaponDamage] * 0.25;
    z.dtype = 'fire';
    z.hf = HF.Aoe | HF.Proc;
    // fresh embers need a moment before they burn
    z.tickT = 0.5;
  },
  onHit(w, e, target, _amount, hf) {
    if (direct(hf) && target.alive && w.rng.combat.next() < 0.5) applyStatus(w, target, BURN, 1, 0, e);
  },
});

// ── vergiftend ───────────────────────────────────────────────────────────────────────────────────────────────

registerEliteAffixScript('elite_vergiftend', {
  onHit(w, e, target, _amount, hf) {
    if (direct(hf) && target.alive) applyStatus(w, target, POISON, 1, 0, e);
  },
  onDeath(w, e) {
    const def = DB.zones.find('elite_poison_cloud');
    if (!def) return;
    const z = spawnZone(w, def, e, e.x, e.y);
    z.team = TEAM_ENEMY;
    z.amount = e.stats[S.weaponDamage] * 0.3;
    z.dtype = 'poison';
    z.hf = HF.Aoe | HF.Proc;
    z.tickT = 0.9;
    w.telegraph({ k: 'circle', r: z.radius }, z.x, z.y, 0, 0.9, true, undefined, 'danger');
  },
});

// ── gepanzert ────────────────────────────────────────────────────────────────────────────────────────────────

registerEliteAffixScript('elite_gepanzert', {
  onSpawn(_w, e) {
    e.kbFactor *= 0.3;
  },
});

// ── explosiv ─────────────────────────────────────────────────────────────────────────────────────────────────

export const EXPLOSIVE_DELAY = 1.3;
export const EXPLOSIVE_RADIUS = 3.2;
registerEliteAffixScript('elite_explosiv', {
  onDeath(w, e) {
    rawBlast(w, EXPLOSIVE_DELAY, null, TEAM_PLAYER, e.x, e.y, EXPLOSIVE_RADIUS, e.stats[S.weaponDamage] * 2.2, 'fire', null, null, 'explosion_fire', 'danger', false);
    w.vfx('fuse_spark', e.x, e.y, 0, EXPLOSIVE_RADIUS);
  },
});

// ── vampirisch ───────────────────────────────────────────────────────────────────────────────────────────────

export const VAMPIRIC_HEAL = 0.03;
registerEliteAffixScript('elite_vampirisch', {
  onHit(w, e, target, _amount, hf) {
    const s = st(e);
    if (!direct(hf) || target.team !== TEAM_PLAYER || w.time < s.vampAt || !e.alive) return;
    s.vampAt = w.time + 0.4;
    healActor(w, e, e, e.maxHp * VAMPIRIC_HEAL, true);
    w.vfx('drain_soul', target.x, target.y, 0, 1, e.id);
  },
});

// ── beschwoerend ─────────────────────────────────────────────────────────────────────────────────────────────

export const SUMMONING_INTERVAL = 9;
export const SUMMONING_CAP = 3;
registerEliteAffixScript('elite_beschwoerend', {
  tick(w, e, dt) {
    const s = st(e);
    const def = e.enemyDef;
    if (!def || isBossDef(def) || !e.ai || e.ai.targetId === 0 || !e.targetable) return;
    s.summonT -= dt;
    if (s.summonT > 0) return;
    s.summonT = SUMMONING_INTERVAL;
    let alive = countAdds(w, e.id);
    const level = baseLevel(w, e);
    for (let i = 0; i < 2 && alive < SUMMONING_CAP; i++) {
      const a = w.rng.ai.next() * Math.PI * 2;
      addSpot(w, e.x, e.y, a, 2);
      const add = spawnEnemy(w, def.id, spot.x, spot.y, { level, spawnedBy: e.id, hpMul: 0.35, dmgMul: 0.6, how: 'summon', spawnDelay: 0.8 });
      if (!add) break;
      summonSpoils(e, add);
      alive++;
    }
    w.vfx('summon_shadow', e.x, e.y, 0, 2.5, e.id);
  },
});

// ── seelengebunden ───────────────────────────────────────────────────────────────────────────────────────────

function soulRelease(e: Actor, s: AffixState): void {
  s.partner = -1;
  e.immortal = false;
}
function soulKill(w: World, e: Actor): void {
  const s = st(e);
  s.fallen = false;
  s.partner = -1;
  e.immortal = false;
  e.invulnT = 0;
  e.noAi = false;
  killActor(w, e, null);
}
function soulLink(a: Actor, b: Actor): void {
  const sa = st(a);
  const sb = st(b);
  sa.partner = b.id;
  sb.partner = a.id;
  a.immortal = true;
  b.immortal = true;
}

registerEliteAffixScript('elite_seelengebunden', {
  onSpawn(w, e, def) {
    const s = st(e);
    s.soulAffix = def.id;
    const idx = DB.eliteAffixes.index(def.id);
    const bit = idx < 31 ? 1 << idx : 0;
    // pair up with an unbound elite carrying the same affix; otherwise a twin is called shortly after
    for (let i = 0; i < w.actors.length; i++) {
      const a = w.actors[i];
      if (a === e || !a.alive || a.team !== TEAM_ENEMY || (a.affixMask & bit) === 0) continue;
      if (st(a).partner !== 0) continue;
      soulLink(e, a);
      return;
    }
    s.twinT = 0.6;
  },
  tick(w, e, dt) {
    const s = st(e);
    if (s.partner === 0) {
      s.twinT -= dt;
      if (s.twinT > 0) return;
      const def = e.enemyDef;
      const twin = def && s.soulAffix ? spawnEnemy(w, def.id, e.x + 1.6, e.y + 0.4, { level: baseLevel(w, e), affixes: [s.soulAffix], how: 'summon', spawnDelay: 0.8 }) : null;
      // the twin's own onSpawn links the pair; without a twin the bond is void
      if (!twin || s.partner === 0) soulRelease(e, s);
      return;
    }
    if (s.partner < 0) return;
    const partner = w.getAlive(s.partner);
    if (!partner) {
      // the other half is gone (fell together with us or was removed): nothing holds this one any more
      if (s.fallen) soulKill(w, e);
      else soulRelease(e, s);
      return;
    }
    if (s.pending > 0) {
      const amount = s.pending;
      s.pending = 0;
      if (!st(partner).fallen) dealDamage(w, null, partner, amount, DTYPE_INDEX.soul, HF.True | HF.Dot | HF.NoReact, null, null);
    }
    if (!s.fallen) {
      if (e.hp > 1.5) return;
      s.fallen = true;
      s.fallT = SOUL_BOND_WINDOW;
      e.hp = 1;
      e.invulnT = SOUL_BOND_WINDOW + 0.2;
      e.noAi = true;
      aiCancelAttack(w, e);
      e.anim = ANIM_STUNNED;
      e.animSeq = (e.animSeq + 1) & 0xffff;
      e.animDur = SOUL_BOND_WINDOW;
      e.animT = SOUL_BOND_WINDOW;
      w.telegraph({ k: 'ring', r: e.radius + 1.2, inner: e.radius + 0.9 }, e.x, e.y, 0, SOUL_BOND_WINDOW, false, e.id, 'soul');
      w.emit({ t: 'float', text: 'Seelenband hält!', x: e.x, y: e.y, style: 'bad' });
      if (st(partner).fallen) {
        // both halves are down inside the window: the bond breaks
        soulKill(w, partner);
        soulKill(w, e);
      }
      return;
    }
    s.fallT -= dt;
    if (s.fallT > 0) return;
    // the partner was not brought down in time: rise again
    s.fallen = false;
    e.noAi = false;
    e.invulnT = 0;
    e.hp = Math.max(1, e.maxHp * SOUL_BOND_REVIVE);
    e.animT = 0;
    w.vfx('revive_soul', e.x, e.y, 0, e.radius * 2, e.id);
    w.emit({ t: 'float', text: 'Erhebt sich erneut!', x: e.x, y: e.y, style: 'bad' });
  },
  onDamaged(_w, e, src, amount) {
    const s = st(e);
    // shared pain: half of every hit also strikes the partner (applied on the next tick, never echoed back)
    // (an overkill hit counts as one full health bar at most)
    if (s.partner > 0 && src !== null && amount > 0) s.pending += Math.min(amount, e.maxHp) * SOUL_BOND_SHARE;
  },
});

// ── spiegelnd ────────────────────────────────────────────────────────────────────────────────────────────────

export const MIRROR_DOWN = 6;
export const MIRROR_WARN = 1.2;
export const MIRROR_UP = 3.5;
export const MIRROR_REFLECT = 0.3;
registerEliteAffixScript('elite_spiegelnd', {
  tick(w, e, dt) {
    const s = st(e);
    if (s.reflect0 > 0 || s.reflect1 > 0) {
      for (let i = 0; i < 2; i++) {
        const amount = i === 0 ? s.reflect0 : s.reflect1;
        const p = w.playerActor(i);
        if (amount > 0 && p && p.alive) {
          dealDamage(w, e, p, Math.min(amount, p.maxHp * 0.1), DTYPE_INDEX.arcane, HF.Proc | HF.NoCrit | HF.NoReact | HF.NoLifesteal | HF.Thorns | HF.Unavoidable | HF.True, null, null);
          w.vfx('mirror_reflect', p.x, p.y, 0, 1, p.id);
        }
      }
      s.reflect0 = s.reflect1 = 0;
    }
    if (!e.ai || e.ai.targetId === 0) return;
    s.mirrorT -= dt;
    if (s.mirrorOn) {
      if (s.mirrorT <= 0) {
        s.mirrorOn = false;
        s.mirrorWarned = false;
        s.mirrorT = MIRROR_DOWN;
        e.flags &= ~(EntFlag.Shielded | EntFlag.Reflecting);
      }
      return;
    }
    if (!s.mirrorWarned && s.mirrorT <= MIRROR_WARN) {
      s.mirrorWarned = true;
      w.telegraph({ k: 'ring', r: e.radius + 1, inner: e.radius + 0.6 }, e.x, e.y, 0, MIRROR_WARN + MIRROR_UP, true, e.id, 'danger');
    }
    if (s.mirrorT <= 0) {
      s.mirrorOn = true;
      s.mirrorT = MIRROR_UP;
      e.flags |= EntFlag.Shielded | EntFlag.Reflecting;
      w.vfx('mirror_shield', e.x, e.y, 0, e.radius * 2, e.id);
      w.emit({ t: 'float', text: 'Spiegelschild!', x: e.x, y: e.y, style: 'bad' });
    }
  },
  onDamaged(_w, e, src, amount, hf) {
    const s = st(e);
    if (!s.mirrorOn || !src || src.team !== TEAM_PLAYER || !direct(hf) || src.ownerPlayer < 0) return;
    if (src.ownerPlayer === 0) s.reflect0 += amount * MIRROR_REFLECT;
    else s.reflect1 += amount * MIRROR_REFLECT;
  },
});

// ── zeitverzerrt ─────────────────────────────────────────────────────────────────────────────────────────────

export const WARP_INTERVAL = 7;
export const WARP_WARN = 1.2;
export const WARP_RADIUS = 5;
const warpScratch: Actor[] = [];
registerEliteAffixScript('elite_zeitverzerrt', {
  tick(w, e, dt) {
    const s = st(e);
    if (!e.ai || e.ai.targetId === 0 || !e.targetable) return;
    s.warpT -= dt;
    if (!s.warpWarned && s.warpT <= WARP_WARN) {
      s.warpWarned = true;
      w.telegraph({ k: 'circle', r: WARP_RADIUS }, e.x, e.y, 0, WARP_WARN, true, e.id, 'danger');
    }
    if (s.warpT > 0) return;
    s.warpT = WARP_INTERVAL;
    s.warpWarned = false;
    const n = w.queryTargets(e.x, e.y, WARP_RADIUS, TEAM_PLAYER, warpScratch);
    for (let i = 0; i < n; i++) applyStatus(w, warpScratch[i], SLOW, 1, 3, e);
    applyStatus(w, e, HASTE, 1, 3, e);
    w.vfx('time_warp', e.x, e.y, 0, WARP_RADIUS, e.id);
  },
});

// ── leerenberuehrt ───────────────────────────────────────────────────────────────────────────────────────────

export const VOID_INTERVAL = 5.5;
export const VOID_DELAY = 1.2;
export const VOID_RADIUS = 1.8;
registerEliteAffixScript('elite_leerenberuehrt', {
  tick(w, e, dt) {
    const s = st(e);
    if (!e.ai || e.ai.targetId === 0) return;
    s.voidT -= dt;
    if (s.voidT > 0) return;
    s.voidT = VOID_INTERVAL;
    for (let i = 0; i < 2; i++) {
      const p = w.playerActor(i);
      if (!p || !p.alive || p.downed || !p.targetable) continue;
      const dx = p.x - e.x;
      const dy = p.y - e.y;
      if (dx * dx + dy * dy > 196) continue;
      rawBlast(w, VOID_DELAY, e, TEAM_PLAYER, p.x, p.y, VOID_RADIUS, e.stats[S.weaponDamage] * 1.2, 'shadow', null, VOID_ON_HIT, 'explosion_shadow', 'danger', true);
    }
  },
  onHit(w, e, target, _amount, hf) {
    if (direct(hf) && target.alive && (hf & HF.Aoe) === 0) applyStatus(w, target, VOID, 1, 0, e);
  },
});

// ── unsterblich ──────────────────────────────────────────────────────────────────────────────────────────────

export const TOTEM_ENEMY = 'elite_totem';
export const TOTEM_HP_SHARE = 0.12;
registerEliteAffixScript('elite_unsterblich', {
  onSpawn(_w, e) {
    const s = st(e);
    s.totem = 0;
    s.totemT = 0.5;
    e.immortal = true;
  },
  tick(w, e, dt) {
    const s = st(e);
    if (s.totem < 0) return;
    if (s.totem === 0) {
      s.totemT -= dt;
      if (s.totemT > 0) return;
      const a = w.rng.ai.next() * Math.PI * 2;
      const t = DB.enemies.has(TOTEM_ENEMY) ? spawnEnemy(w, TOTEM_ENEMY, e.x + Math.cos(a) * 5, e.y + Math.sin(a) * 5, { level: baseLevel(w, e), passive: true, spawnedBy: e.id, how: 'summon', spawnDelay: 0.6 }) : null;
      if (!t) {
        s.totem = -1;
        e.immortal = false;
        return;
      }
      t.base.add[S.maxHp] = Math.max(1, Math.round(e.maxHp * TOTEM_HP_SHARE));
      refreshStats(t);
      t.hp = t.maxHp;
      t.xp = 0;
      s.totem = t.id;
      return;
    }
    const totem = w.getAlive(s.totem);
    if (!totem) {
      s.totem = -1;
      e.immortal = false;
      w.vfx('totem_break', e.x, e.y, 0, e.radius * 2, e.id);
      w.emit({ t: 'float', text: 'Verwundbar!', x: e.x, y: e.y, style: 'good' });
      return;
    }
    s.beamT -= dt;
    if (s.beamT <= 0 && !w.eventsSaturated) {
      s.beamT = 1;
      w.emit({ t: 'vfx', fx: 'totem_link', x: totem.x, y: totem.y, x2: e.x, y2: e.y, ent: totem.id, dur: 1 });
    }
  },
  onDeath(w, e) {
    const s = st(e);
    const totem = s.totem > 0 ? w.getAlive(s.totem) : null;
    if (totem) killActor(w, totem, null);
  },
});

// ── rolling affixes ──────────────────────────────────────────────────────────────────────────────────────────

/** May this affix appear in the current run (difficulty order, New Game Plus)? */
export function affixAllowed(w: World, def: EliteAffixDef): boolean {
  if (def.ngPlus && !w.ngPlus) return false;
  if (def.minDifficulty !== undefined) {
    const d = DB.difficulties.find(w.difficultyId);
    if ((d ? d.order : 0) < def.minDifficulty) return false;
  }
  return true;
}

/** `excludes` is symmetric: either side may forbid the pair. */
export function affixesCompatible(a: EliteAffixDef, b: EliteAffixDef): boolean {
  if (a.id === b.id) return false;
  return !(a.excludes && a.excludes.includes(b.id)) && !(b.excludes && b.excludes.includes(a.id));
}

const pool: EliteAffixDef[] = [];
/**
 * Roll up to `count` affix ids for an elite into `out` (cleared first): only affixes allowed in the current run,
 * no duplicates, no combination forbidden by `excludes`. Uses the given Rng (normally w.rng.spawn).
 */
export function rollEliteAffixes(w: World, rng: Rng, count: number, out: string[]): string[] {
  out.length = 0;
  pool.length = 0;
  const all = DB.eliteAffixes.all();
  for (let i = 0; i < all.length; i++) if (affixAllowed(w, all[i])) pool.push(all[i]);
  while (out.length < count && pool.length > 0) {
    const k = rng.int(0, pool.length - 1);
    const pick = pool[k];
    out.push(pick.id);
    // drop the pick and everything that cannot be combined with it
    let n = 0;
    for (let i = 0; i < pool.length; i++) if (affixesCompatible(pick, pool[i])) pool[n++] = pool[i];
    pool.length = n;
  }
  return out;
}
