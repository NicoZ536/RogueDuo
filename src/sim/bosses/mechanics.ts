/**
 * Reusable boss mechanics (BossPhaseDef.mechanics). Every co-op mechanic has a solo form.
 * Parameters: BossPhaseDef.mechanicParams[<id>] or the parameter carrier attack (see framework.ts);
 * tables in docs/ENEMY_GUIDE.md.
 *
 *   rune_channel        the boss raises a shield that only breaks while the players hold N runes at once
 *   soul_tether         the players must stay together (or apart) for a while
 *   split_soak          a marked circle whose damage is divided among the players standing in it
 *   add_waves           periodic reinforcements
 *   arena_hazard_cycle  periodic announced strikes across the arena (optionally leaving zones)
 *   weak_point          armoured until a charge crashes into a wall or pillar, then a damage window
 */
import { DB } from '../../data/registry';
import { ANIM_IDS, type ZoneDef } from '../../data/types';
import { brainOf } from '../ai/brain';
import { addSpot, atkStatuses, clampX, clampY, countAdds, livingPlayers, rawBlast, spot } from '../ai/patterns/lib';
import { addBuff, removeBuff } from '../combat/buffs';
import { dealDamage, healActor } from '../combat/damage';
import { HF } from '../combat/flags';
import { landHit } from '../combat/hits';
import { EntFlag } from '../api';
import { TEAM_PLAYER, type Actor } from '../core/entities';
import { DTYPE_INDEX, S } from '../core/stats';
import type { World } from '../core/world';
import { aiCancelAttack } from '../enemies/ai';
import { registerBossMechanic, type BossMechanicCtx } from '../enemies/boss';
import { spawnEnemy, summonSpoils } from '../enemies/spawn';
import { MechState, mechCarrier, mechState, mp, setBossSpecial } from './framework';

const ANIM_STUNNED = ANIM_IDS.indexOf('stunned');
const IDLE = 0;
const WARN = 1;
const ACTIVE = 2;

function centre(w: World, out: { x: number; y: number }): void {
  const c = w.layout.tags.center;
  out.x = c ? c.x : w.layout.w / 2;
  out.y = c ? c.y : w.layout.h / 2;
}
const mid = { x: 0, y: 0 };

function stagger(w: World, boss: Actor, seconds: number): void {
  aiCancelAttack(w, boss);
  const ai = boss.ai;
  if (ai) {
    const b = brainOf(ai);
    if (b) {
      b.staggerUntil = w.time + seconds;
      b.exposedUntil = w.time + seconds;
    }
    if (ai.gcd < seconds) ai.gcd = seconds;
  }
  boss.anim = ANIM_STUNNED;
  boss.animSeq = (boss.animSeq + 1) & 0xffff;
  boss.animDur = seconds;
  boss.animT = seconds;
}

// ── rune_channel ─────────────────────────────────────────────────────────────────────────────────────────────

const RUNE = 'rune_channel';
export const RUNE_TAGS = ['rune1', 'rune2', 'rune3', 'rune4'] as const;
const RUNE_VULN = 'rune_break';

/** Rune positions: layout tags rune1..rune4, else four points on a ring around the arena centre. Returns the count. */
function runePoints(c: BossMechanicCtx, s: MechState): number {
  const tags = c.w.layout.tags;
  let n = 0;
  for (let i = 0; i < RUNE_TAGS.length; i++) {
    const p = tags[RUNE_TAGS[i]];
    if (!p) continue;
    s.pts[n * 2] = p.x;
    s.pts[n * 2 + 1] = p.y;
    n++;
  }
  if (n > 0) return n;
  centre(c.w, mid);
  const r = mp(c, RUNE, 'ringRadius', 7);
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    s.pts[i * 2] = clampX(c.w, mid.x + Math.cos(a) * r);
    s.pts[i * 2 + 1] = clampY(c.w, mid.y + Math.sin(a) * r);
  }
  return 4;
}

function runeHeld(w: World, x: number, y: number, r: number): boolean {
  for (let i = 0; i < 2; i++) {
    const p = w.players[i];
    if (!p || !p.up) continue;
    const dx = p.actor.x - x;
    const dy = p.actor.y - y;
    if (dx * dx + dy * dy <= r * r) return true;
  }
  return false;
}

function runeClear(c: BossMechanicCtx, s: MechState): void {
  for (let i = 0; i < 4; i++) {
    if (s.ids[i]) c.w.telegraphEnd(s.ids[i]);
    s.ids[i] = 0;
  }
  c.boss.flags &= ~EntFlag.Shielded;
  setBossSpecial(c.w, -1);
  s.step = IDLE;
}

/** Light runes for one round: as many distinct ones as there are players for (at most `runes`), none of the mask `used` if others remain. */
function lightRunes(c: BossMechanicCtx, s: MechState, total: number, used: number): void {
  const w = c.w;
  // co-op: N runes at once; solo (or with a downed partner): a single rune, held longer
  const alive = Math.max(1, livingPlayers(w));
  const want = Math.min(total, Math.max(1, Math.min(Math.round(mp(c, RUNE, 'runes', 2)), alive)));
  let left = total;
  for (let i = 0; i < total; i++) if ((used & (1 << i)) !== 0) left--;
  let mask = left >= want ? used : 0;
  const radius = mp(c, RUNE, 'radius', 1.7);
  const life = runeTime(c) - s.n[1];
  for (let k = 0; k < 4; k++) {
    if (s.ids[k]) w.telegraphEnd(s.ids[k]);
    s.ids[k] = 0;
    if (k >= want) continue;
    let idx = w.rng.ai.int(0, total - 1);
    while ((mask & (1 << idx)) !== 0) idx = (idx + 1) % total;
    mask |= 1 << idx;
    s.ids[4 + k] = idx;
    s.ids[k] = w.telegraph({ k: 'circle', r: radius }, s.pts[idx * 2], s.pts[idx * 2 + 1], 0, life, false, undefined, 'soul');
  }
  s.n[0] = 0;
  s.n[2] = want;
  s.n[3] = 0;
}
/** Seconds the shield stands; `ngShieldTime` in New Game Plus. */
function runeTime(c: BossMechanicCtx): number {
  const t = mp(c, RUNE, 'shieldTime', 22);
  return c.w.ngPlus ? mp(c, RUNE, 'ngShieldTime', t) : t;
}
const runeCall = (want: number): string => (want > 1 ? 'Haltet gemeinsam die leuchtenden Runen!' : 'Haltet die leuchtende Rune!');

/**
 * n[0] progress · n[1] shield time · n[2] active rune count · n[3] vfx timer · n[4] rounds done · n[5] rune count of
 * the arena · ids[0..3] telegraphs · ids[4..7] rune index
 */
registerBossMechanic(RUNE, {
  onEnter(c) {
    const s = mechState(c.boss, RUNE);
    s.reset(c.boss);
    s.statsA = null;
    s.t = mp(c, RUNE, 'firstDelay', 6);
  },
  tick(c) {
    const w = c.w;
    const boss = c.boss;
    const s = mechState(boss, RUNE);
    const car = mechCarrier(c.def, RUNE);
    const label = car?.name ?? 'Runenschild';
    if (s.step === IDLE) {
      s.t -= c.dt;
      if (s.t > 0 || boss.invulnT > 0.3) return;
      s.n[1] = 0;
      s.n[4] = 0;
      s.n[5] = runePoints(c, s);
      lightRunes(c, s, s.n[5], 0);
      s.step = ACTIVE;
      boss.flags |= EntFlag.Shielded;
      w.emit({ t: 'announce', text: label, sub: runeCall(s.n[2]), style: 'warning' });
      w.vfx(car?.vfx ?? 'rune_shield', boss.x, boss.y, 0, boss.radius * 2, boss.id);
      setBossSpecial(w, 0, label);
      return;
    }
    // shield up: nothing gets through
    if (boss.invulnT < 0.25) boss.invulnT = 0.25;
    const want = s.n[2];
    const radius = mp(c, RUNE, 'radius', 1.7);
    let held = 0;
    s.n[3] -= c.dt;
    const pulse = s.n[3] <= 0;
    if (pulse) s.n[3] = 0.5;
    for (let k = 0; k < want; k++) {
      const idx = s.ids[4 + k];
      const x = s.pts[idx * 2];
      const y = s.pts[idx * 2 + 1];
      if (!runeHeld(w, x, y, radius)) continue;
      held++;
      if (pulse) w.vfx('rune_channel', x, y, 0, radius);
    }
    const alive = Math.max(1, livingPlayers(w));
    const need = Math.min(want, alive);
    const solo = need < 2;
    const base = mp(c, RUNE, 'hold', 3);
    const hold = solo ? mp(c, RUNE, 'soloHold', base * 1.6) : base;
    if (held >= need) s.n[0] += c.dt;
    else if (s.n[0] > 0) s.n[0] = Math.max(0, s.n[0] - c.dt * mp(c, RUNE, 'decay', 0.5));
    s.n[1] += c.dt;
    // New Game Plus: the runes wander — every round but the last only lights others (`ngRounds`)
    const rounds = w.ngPlus ? Math.max(1, Math.round(mp(c, RUNE, 'ngRounds', 1))) : 1;
    setBossSpecial(w, Math.min(1, (s.n[4] + s.n[0] / hold) / rounds), label);
    if (s.n[0] >= hold && s.n[4] + 1 < rounds) {
      s.n[4]++;
      let used = 0;
      for (let k = 0; k < want; k++) used |= 1 << s.ids[4 + k];
      lightRunes(c, s, s.n[5], used);
      w.emit({ t: 'announce', text: 'Die Runen wandern!', sub: runeCall(s.n[2]), style: 'warning' });
      w.vfx(car?.vfx ?? 'rune_shield', boss.x, boss.y, 0, boss.radius * 2, boss.id);
      return;
    }
    if (s.n[0] >= hold) {
      // the shield shatters: the boss reels and takes extra damage
      runeClear(c, s);
      boss.invulnT = 0;
      const stun = mp(c, RUNE, 'stun', 5);
      stagger(w, boss, stun);
      if (!s.statsA) s.statsA = [{ stat: 'damageTaken', op: 'more', value: mp(c, RUNE, 'vuln', 0.3) }];
      addBuff(boss, RUNE_VULN, label, 'rune', s.statsA, stun, 1, 1, true);
      w.emit({ t: 'announce', text: 'Der Schild bricht!', style: 'success' });
      w.vfx('rune_break', boss.x, boss.y, 0, boss.radius * 3, boss.id);
      w.emit({ t: 'shake', amount: 0.6, dur: 0.4 });
      s.t = mp(c, RUNE, 'interval', 32);
      return;
    }
    if (s.n[1] >= runeTime(c)) {
      // too slow: the stored force discharges into everyone, then the shield collapses on its own
      runeClear(c, s);
      boss.invulnT = 0;
      const pct = mp(c, RUNE, 'failPct', 0.35);
      for (let i = 0; i < 2; i++) {
        const p = w.players[i];
        if (!p || !p.up) continue;
        dealDamage(w, boss, p.actor, p.actor.maxHp * pct, DTYPE_INDEX[car?.dtype ?? 'nature'], HF.Aoe | HF.True | HF.Unavoidable | HF.NoCrit | HF.Proc, car?.id ?? null, null);
      }
      const heal = mp(c, RUNE, 'failHeal', 0.03);
      if (heal > 0) healActor(w, boss, boss, boss.maxHp * heal, true);
      w.emit({ t: 'announce', text: 'Die Runen erlöschen!', style: 'warning' });
      w.vfx('rune_fail', boss.x, boss.y, 0, 12, boss.id);
      s.t = mp(c, RUNE, 'interval', 32) * 0.75;
    }
  },
  onLeave(c) {
    const s = mechState(c.boss, RUNE);
    if (s.step !== IDLE) runeClear(c, s);
    removeBuff(c.boss, RUNE_VULN);
  },
});

// ── soul_tether ──────────────────────────────────────────────────────────────────────────────────────────────

const TETHER = 'soul_tether';

/** n[0] mode · n[1] tick timer · n[2] solo flag · pts[0..1] solo anchor · ids[0] telegraph */
registerBossMechanic(TETHER, {
  onEnter(c) {
    const s = mechState(c.boss, TETHER);
    s.reset(c.boss);
    s.t = mp(c, TETHER, 'firstDelay', 10);
  },
  tick(c) {
    const w = c.w;
    const boss = c.boss;
    const s = mechState(boss, TETHER);
    const car = mechCarrier(c.def, TETHER);
    const label = car?.name ?? 'Seelenfessel';
    const dist = mp(c, TETHER, 'dist', 8);
    s.t -= c.dt;
    if (s.step === IDLE) {
      if (s.t > 0) return;
      const alive = livingPlayers(w);
      if (alive === 0) return;
      const apart = mp(c, TETHER, 'mode', 0) >= 1;
      const solo = alive < 2;
      s.n[0] = apart ? 1 : 0;
      s.n[2] = solo ? 1 : 0;
      s.step = WARN;
      s.t = mp(c, TETHER, 'warn', 2);
      if (solo) {
        // Seelenecho: an anchor takes the partner's place
        for (let i = 0; i < 2; i++) {
          const p = w.players[i];
          if (!p || !p.up) continue;
          s.pts[0] = p.actor.x;
          s.pts[1] = p.actor.y;
        }
        s.ids[0] = w.telegraph({ k: 'ring', r: dist, inner: Math.max(0, dist - 0.4) }, s.pts[0], s.pts[1], 0, s.t + mp(c, TETHER, 'duration', 8), apart, undefined, 'soul');
        w.vfx('soul_anchor', s.pts[0], s.pts[1], 0, 1);
      }
      const sub = solo ? (apart ? 'Entfernt euch vom Seelenanker!' : 'Bleibt beim Seelenanker!') : apart ? 'Trennt euch!' : 'Bleibt beisammen!';
      w.emit({ t: 'announce', text: label, sub, style: 'warning' });
      return;
    }
    if (s.step === WARN) {
      if (s.t > 0) return;
      s.step = ACTIVE;
      s.t = mp(c, TETHER, 'duration', 8);
      s.n[1] = mp(c, TETHER, 'tick', 0.5);
      return;
    }
    // active
    const dur = mp(c, TETHER, 'duration', 8);
    setBossSpecial(w, Math.max(0, s.t) / dur, label);
    s.n[1] -= c.dt;
    if (s.n[1] <= 0) {
      const tick = mp(c, TETHER, 'tick', 0.5);
      s.n[1] += tick;
      const a = w.players[0] && w.players[0].up ? w.players[0].actor : null;
      const b = w.players[1] && w.players[1].up ? w.players[1].actor : null;
      const one = a ?? b;
      if (one) {
        const solo = s.n[2] > 0 || !a || !b;
        const ox = solo ? (s.n[2] > 0 ? s.pts[0] : one.x) : (b as Actor).x;
        const oy = solo ? (s.n[2] > 0 ? s.pts[1] : one.y) : (b as Actor).y;
        const dx = one.x - ox;
        const dy = one.y - oy;
        const d = Math.sqrt(dx * dx + dy * dy);
        // the partner fell while the tether was up (no solo anchor): nothing left to keep a distance to
        const alone = s.n[2] <= 0 && (!a || !b);
        const broken = !alone && (s.n[0] > 0 ? d < dist : d > dist);
        if (!w.eventsSaturated) w.emit({ t: 'vfx', fx: broken ? 'soul_tether_strain' : 'soul_tether', x: one.x, y: one.y, x2: ox, y2: oy, dur: tick });
        if (broken) {
          const dps = mp(c, TETHER, 'dps', 0.08);
          const dt = DTYPE_INDEX[car?.dtype ?? 'soul'];
          for (let i = 0; i < 2; i++) {
            const p = w.players[i];
            if (!p || !p.up) continue;
            dealDamage(w, boss, p.actor, p.actor.maxHp * dps * tick, dt, HF.Dot | HF.True | HF.NoCrit | HF.Proc, car?.id ?? null, null);
          }
        }
      }
    }
    if (s.t <= 0) {
      if (s.ids[0]) w.telegraphEnd(s.ids[0]);
      s.ids[0] = 0;
      s.step = IDLE;
      s.t = mp(c, TETHER, 'interval', 24);
      setBossSpecial(w, -1);
    }
  },
  onLeave(c) {
    const s = mechState(c.boss, TETHER);
    if (s.ids[0]) c.w.telegraphEnd(s.ids[0]);
    s.ids[0] = 0;
    if (s.step !== IDLE) setBossSpecial(c.w, -1);
    s.step = IDLE;
  },
});

// ── split_soak ───────────────────────────────────────────────────────────────────────────────────────────────

const SOAK = 'split_soak';

/** n[0] marked player index · n[1] last marked index · n[2] announced once · pts[0..1] last mark position · ids[0] telegraph */
registerBossMechanic(SOAK, {
  onEnter(c) {
    const s = mechState(c.boss, SOAK);
    s.reset(c.boss);
    s.t = mp(c, SOAK, 'firstDelay', 8);
    s.n[1] = -1;
  },
  tick(c) {
    const w = c.w;
    const boss = c.boss;
    const s = mechState(boss, SOAK);
    const car = mechCarrier(c.def, SOAK);
    const radius = mp(c, SOAK, 'radius', 3);
    s.t -= c.dt;
    if (s.step === IDLE) {
      if (s.t > 0) return;
      // mark a living player, preferring the one that was not marked last time
      let pick = -1;
      for (let i = 0; i < 2; i++) {
        const p = w.players[i];
        if (!p || !p.up) continue;
        if (pick < 0 || i !== s.n[1]) pick = i;
      }
      if (pick < 0) return;
      const a = (w.players[pick] as NonNullable<(typeof w.players)[number]>).actor;
      s.n[0] = pick;
      s.n[1] = pick;
      s.pts[0] = a.x;
      s.pts[1] = a.y;
      s.step = ACTIVE;
      s.t = car && car.windup > 0 ? car.windup : mp(c, SOAK, 'delay', 3.5);
      s.ids[0] = w.telegraph({ k: 'circle', r: radius }, a.x, a.y, 0, s.t, true, a.id, 'soul');
      w.emit({ t: 'announce', text: car?.name ?? 'Geteilte Last', sub: livingPlayers(w) > 1 ? 'Stellt euch gemeinsam in den Kreis!' : 'Das Seelenecho trägt die Hälfte.', style: 'warning' });
      return;
    }
    const marked = w.players[s.n[0]];
    if (marked && marked.up) {
      s.pts[0] = marked.actor.x;
      s.pts[1] = marked.actor.y;
    }
    if (s.t > 0) return;
    // resolve
    if (s.ids[0]) w.telegraphEnd(s.ids[0]);
    s.ids[0] = 0;
    s.step = IDLE;
    s.t = mp(c, SOAK, 'interval', 20);
    const x = s.pts[0];
    const y = s.pts[1];
    let inside = 0;
    for (let i = 0; i < 2; i++) {
      const p = w.players[i];
      if (!p || !p.up) continue;
      const dx = p.actor.x - x;
      const dy = p.actor.y - y;
      if (dx * dx + dy * dy <= (radius + p.actor.radius) * (radius + p.actor.radius)) inside++;
    }
    const total = boss.stats[S.weaponDamage] * (car && car.dmg > 0 ? car.dmg : mp(c, SOAK, 'dmg', 5));
    const dt = DTYPE_INDEX[car?.dtype ?? 'soul'];
    const solo = w.playerCount() < 2 || livingPlayers(w) < 2;
    let share: number;
    if (inside >= 2) share = (total * mp(c, SOAK, 'sharedMul', 1)) / inside;
    else if (solo) share = total * mp(c, SOAK, 'soloMul', 0.5);
    else share = total;
    const statuses = car && inside < 2 && !solo ? atkStatuses(car) : null;
    for (let i = 0; i < 2; i++) {
      const p = w.players[i];
      if (!p || !p.up) continue;
      const dx = p.actor.x - x;
      const dy = p.actor.y - y;
      if (dx * dx + dy * dy > (radius + p.actor.radius) * (radius + p.actor.radius)) continue;
      dealDamage(w, boss, p.actor, share, dt, HF.Aoe | HF.Unavoidable | HF.NoCrit, car?.id ?? null, null);
      landHit(w, boss, p.actor, statuses, 0, 0, 0);
    }
    w.vfx(car?.vfx ?? 'explosion_soul', x, y, 0, radius);
  },
  onLeave(c) {
    const s = mechState(c.boss, SOAK);
    if (s.ids[0]) c.w.telegraphEnd(s.ids[0]);
    s.ids[0] = 0;
    s.step = IDLE;
  },
});

// ── add_waves ────────────────────────────────────────────────────────────────────────────────────────────────

const ADDS = 'add_waves';
const ADD_TAGS = ['add1', 'add2', 'add3', 'add4'] as const;

/** n[0] waves sent */
registerBossMechanic(ADDS, {
  onEnter(c) {
    const s = mechState(c.boss, ADDS);
    s.reset(c.boss);
    s.t = mp(c, ADDS, 'firstDelay', 6);
  },
  tick(c) {
    const w = c.w;
    const boss = c.boss;
    const s = mechState(boss, ADDS);
    s.t -= c.dt;
    if (s.t > 0) return;
    s.t = mp(c, ADDS, 'interval', 25);
    const car = mechCarrier(c.def, ADDS);
    const id = car?.summon;
    const waves = mp(c, ADDS, 'waves', 0);
    if (!id || !DB.enemies.has(id) || (waves > 0 && s.n[0] >= waves) || boss.invulnT > 1) return;
    s.n[0]++;
    const cap = mp(c, ADDS, 'cap', 6);
    const count = Math.round(mp(c, ADDS, 'count', 3));
    const radius = mp(c, ADDS, 'radius', 6);
    const diff = DB.difficulties.find(w.difficultyId);
    const level = Math.max(1, boss.level - (diff ? diff.enemyLevelBonus : 0));
    let alive = countAdds(w, boss.id);
    const tags = w.layout.tags;
    const base = w.rng.ai.next() * Math.PI * 2;
    for (let i = 0; i < count && alive < cap; i++) {
      const tag = tags[ADD_TAGS[(i + s.n[0]) % ADD_TAGS.length]];
      const a = base + (i / count) * Math.PI * 2;
      if (!tag) addSpot(w, boss.x, boss.y, a, radius);
      const add = spawnEnemy(w, id, tag ? tag.x : spot.x, tag ? tag.y : spot.y, { level, spawnedBy: boss.id, how: 'summon', spawnDelay: mp(c, ADDS, 'spawnDelay', 0.9), hpMul: mp(c, ADDS, 'hpMul', 1) });
      if (!add) break;
      summonSpoils(boss, add);
      alive++;
    }
    if (car?.name) w.emit({ t: 'announce', text: car.name, style: 'warning' });
    w.vfx(car?.vfx ?? 'summon_nature', boss.x, boss.y, 0, radius, boss.id);
  },
});

// ── arena_hazard_cycle ───────────────────────────────────────────────────────────────────────────────────────

const HAZ = 'arena_hazard_cycle';

function hazardStrike(c: BossMechanicCtx, x: number, y: number, zone: ZoneDef | undefined): void {
  const w = c.w;
  const boss = c.boss;
  const car = mechCarrier(c.def, HAZ);
  const wd = boss.stats[S.weaponDamage];
  const warn = Math.max(0.6, mp(c, HAZ, 'warn', 1.5));
  // what is coming is on its way from the boss to the spot while the warning runs
  w.vfx(`omen_${car?.dtype ?? 'nature'}`, x, y, 0, mp(c, HAZ, 'radius', 2.5), boss.id, warn);
  const d = rawBlast(
    w,
    warn,
    boss,
    TEAM_PLAYER,
    x,
    y,
    mp(c, HAZ, 'radius', 2.5),
    wd * (car && car.dmg > 0 ? car.dmg : mp(c, HAZ, 'dmg', 1)),
    car?.dtype ?? 'nature',
    car?.id ?? null,
    car ? atkStatuses(car) : null,
    car?.vfx ?? `explosion_${car?.dtype ?? 'nature'}`,
    'hazard',
    true,
  );
  if (zone) {
    d.ref = zone;
    d.n1 = wd * mp(c, HAZ, 'zoneDmg', 0.3);
    d.n2 = mp(c, HAZ, 'zoneDuration', 0);
    d.n3 = mp(c, HAZ, 'zoneRadius', 0);
  }
}

/** n[0] cycles done */
registerBossMechanic(HAZ, {
  onEnter(c) {
    const s = mechState(c.boss, HAZ);
    s.reset(c.boss);
    s.t = mp(c, HAZ, 'firstDelay', 5);
  },
  tick(c) {
    const w = c.w;
    const s = mechState(c.boss, HAZ);
    s.t -= c.dt;
    if (s.t > 0) return;
    s.t = mp(c, HAZ, 'interval', 10);
    if (c.boss.invulnT > 1) return;
    s.n[0]++;
    const car = mechCarrier(c.def, HAZ);
    const zone = DB.zones.find(car?.zone);
    const count = Math.max(1, Math.round(mp(c, HAZ, 'count', 3)));
    const minR = mp(c, HAZ, 'minRadius', 2);
    const maxR = mp(c, HAZ, 'maxRadius', 10);
    const near = mp(c, HAZ, 'nearPlayers', 1) > 0;
    centre(w, mid);
    let placed = 0;
    if (near) {
      // at least one strike close to every player
      for (let i = 0; i < 2 && placed < count; i++) {
        const p = w.players[i];
        if (!p || !p.up) continue;
        const a = w.rng.ai.next() * Math.PI * 2;
        const d = w.rng.ai.next() * mp(c, HAZ, 'nearRadius', 1.5);
        hazardStrike(c, clampX(w, p.actor.x + Math.cos(a) * d), clampY(w, p.actor.y + Math.sin(a) * d), zone);
        placed++;
      }
    }
    const base = w.rng.ai.next() * Math.PI * 2;
    for (let i = placed; i < count; i++) {
      const a = base + (i / count) * Math.PI * 2 + (w.rng.ai.next() - 0.5) * 0.6;
      const d = minR + (maxR - minR) * Math.sqrt(w.rng.ai.next());
      hazardStrike(c, clampX(w, mid.x + Math.cos(a) * d), clampY(w, mid.y + Math.sin(a) * d), zone);
    }
    w.emit({ t: 'env', change: 'arena_hazard_cycle' });
  },
});

// ── weak_point ───────────────────────────────────────────────────────────────────────────────────────────────

const WEAK = 'weak_point';
const WEAK_ARMOR = 'weak_point_armor';
const WEAK_OPEN = 'weak_point_open';

/** step 0 = armoured, 1 = exposed · n[0] window length */
registerBossMechanic(WEAK, {
  onEnter(c) {
    const s = mechState(c.boss, WEAK);
    s.reset(c.boss);
    s.statsA = [{ stat: 'damageTaken', op: 'more', value: -Math.min(0.9, Math.max(0, mp(c, WEAK, 'guard', 0.5))) }];
    s.statsB = [{ stat: 'damageTaken', op: 'more', value: mp(c, WEAK, 'vuln', 0.6) }];
    const car = mechCarrier(c.def, WEAK);
    addBuff(c.boss, WEAK_ARMOR, car?.name ?? 'Panzerung', 'armor', s.statsA, 0, 1);
  },
  tick(c) {
    const boss = c.boss;
    const w = c.w;
    const s = mechState(boss, WEAK);
    const b = boss.ai ? brainOf(boss.ai) : null;
    const left = b ? b.exposedUntil - w.time : 0;
    const car = mechCarrier(c.def, WEAK);
    if (left > 0) {
      if (s.step === 0) {
        s.step = 1;
        s.n[0] = left;
        removeBuff(boss, WEAK_ARMOR);
        if (s.statsB) addBuff(boss, WEAK_OPEN, 'Schwachpunkt', 'crack', s.statsB, 0, 1, 1, true);
        w.emit({ t: 'announce', text: 'Schwachpunkt offen!', style: 'success' });
        w.vfx(car?.vfx ?? 'weak_point_open', boss.x, boss.y, 0, boss.radius * 2, boss.id);
      }
      setBossSpecial(w, left / (s.n[0] > 0 ? s.n[0] : 1), 'Schwachpunkt');
      return;
    }
    if (s.step === 1) {
      s.step = 0;
      removeBuff(boss, WEAK_OPEN);
      if (s.statsA) addBuff(boss, WEAK_ARMOR, car?.name ?? 'Panzerung', 'armor', s.statsA, 0, 1);
      setBossSpecial(w, -1);
    }
  },
  onLeave(c) {
    removeBuff(c.boss, WEAK_ARMOR);
    removeBuff(c.boss, WEAK_OPEN);
    setBossSpecial(c.w, -1);
  },
});
