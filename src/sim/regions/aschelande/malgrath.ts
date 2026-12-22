/**
 * Mechanics of the main boss Malgrath (docs/regions/aschelande.md, section c):
 *   al_kasernenhof        arena states of all phases: main channels open (II), side channels and embers at the enrage
 *   al_glutbecken         four braziers, shelter wedges, relighting (hold interaction, fire hits, own clock)
 *   al_loeschketten       two winches within a time window drop the bell onto the pyre (solo: the soul echo holds one)
 *   al_schrumpfender_hof  the yard burns down from its rim, one metre at a time
 * plus the reused 'arena_hazard_cycle' (embers), which pauses while the pyre is being cast.
 */
import { STATUS_IDS } from '../../../shared/ids';
import { Tile } from '../../api';
import { brainOf } from '../../ai/brain';
import { mechState, mp, mechCarrier, setBossSpecial } from '../../bosses/framework';
import { addBuff } from '../../combat/buffs';
import { dealDamage } from '../../combat/damage';
import { HF } from '../../combat/flags';
import { applyStatus } from '../../combat/status';
import { TEAM_PLAYER, type Actor, type Interactable } from '../../core/entities';
import { DTYPE_INDEX, S } from '../../core/stats';
import type { World } from '../../core/world';
import { findBoss, registerBossMechanic } from '../../enemies/boss';
import type { StatMod } from '../../../data/types';
import { burnMarchers } from './malgrath_patterns';
import { showShelters } from './malgrath_pyre';
import { cellsNamed, dist2, floodCells, reel, soloNow, tagOf } from './util';
import { BRAZIERS, BRAZIER_TAGS, WINCH_TAGS, Yard, carrierParam, yardOf, yardPiece } from './yard';

const VULNERABLE = STATUS_IDS.indexOf('vulnerable');

// ── al_kasernenhof ───────────────────────────────────────────────────────────

const YARD = 'al_kasernenhof';

/** Warn along the channel strips, then open their grates. */
function openChannels(w: World, name: string, warn: number): void {
  const c = tagOf(w, 'center');
  const cells = cellsNamed(w.layout, name);
  if (cells.length === 0) return;
  for (let k = 0; k < 4; k++) {
    const t = w.layout.tags[`${name}${k + 1}`];
    if (!t) continue;
    const dir = Math.atan2(t.y - c.y, t.x - c.x);
    const len = Math.sqrt(dist2(t.x, t.y, c.x, c.y)) * 2; // the tag marks the middle of the strip
    const from = name === 'channel' ? 4.6 : 11.2;
    w.telegraph({ k: 'rect', len: len - from * 2, width: 2 }, c.x + Math.cos(dir) * from, c.y + Math.sin(dir) * from, dir, warn, true, undefined, 'hazard');
  }
  floodCells(w, cells, warn);
}

/** n[0] = aura timer */
registerBossMechanic(YARD, {
  onEnter(c) {
    const s = mechState(c.boss, YARD);
    const y = yardOf(c.boss);
    if (c.phaseIndex === 0) y.reset(c.boss.id);
    s.n[0] = 0;
    if (c.phaseIndex === 1) openChannels(c.w, 'channel', mp(c, YARD, 'warn', 2.5));
  },
  tick(c) {
    const w = c.w;
    const boss = c.boss;
    const y = yardOf(boss);
    if (w.ngPlus) burnMarchers(w, boss, 4);
    const b = boss.ai ? brainOf(boss.ai) : null;
    if (!b || !b.enraged) return;
    // "Letzter Befehl": every grate opens, the whole yard glows
    if (!y.sideOpen) {
      y.sideOpen = true;
      if (c.phaseIndex === 0) openChannels(w, 'channel', mp(c, YARD, 'warn', 2.5));
      openChannels(w, 'side', mp(c, YARD, 'warn', 2.5));
      w.emit({ t: 'env', change: 'channels_all', hold: 'arena' });
    }
    const s = mechState(boss, YARD);
    s.n[0] += c.dt;
    if (s.n[0] < mp(c, YARD, 'auraTick', 1)) return;
    s.n[0] = 0;
    const amount = boss.stats[S.weaponDamage] * mp(c, YARD, 'auraDmg', 0.25);
    for (let i = 0; i < 2; i++) {
      const p = w.players[i];
      if (p && p.up) dealDamage(w, boss, p.actor, amount, DTYPE_INDEX.fire, HF.Dot | HF.NoCrit | HF.Proc, 'boss_malgrath_letzter_befehl', null);
    }
  },
  onLeave(c) {
    if (c.boss.alive) return;
    // he is dead: the lava sinks, the way to the gate is free
    const l = c.w.layout;
    for (const name of ['channel', 'side', 'rim'] as const) {
      const cells = cellsNamed(l, name);
      for (let k = 0; k < cells.length; k++) {
        const i = cells[k];
        if (l.tiles[i] === Tile.Lava) c.w.setTile(i % l.w, (i / l.w) | 0, Tile.FloorAlt);
      }
    }
    // strips that were about to open stay shut
    for (let i = 0; i < c.w.delayed.length; i++) {
      const d = c.w.delayed[i];
      if (d.fn && Array.isArray(d.ref) && (d.ref === cellsNamed(l, 'channel') || d.ref === cellsNamed(l, 'side'))) d.fn = null;
    }
    c.w.emit({ t: 'env', change: 'channels_closed', hold: 'arena' });
  },
});

// ── al_glutbecken ────────────────────────────────────────────────────────────

const BOWLS = 'al_glutbecken';
export const BOWL_DEF = 'al_glutbecken';

function lightBowl(w: World, boss: Actor, y: Yard, i: number): void {
  if (y.lit[i]) return;
  y.lit[i] = 1;
  y.relight[i] = 0;
  y.dousing[i] = 0;
  const p = w.layout.tags[BRAZIER_TAGS[i]];
  const it = yardPiece(w, BRAZIER_TAGS[i], BOWL_DEF);
  if (it) {
    it.usable = false;
    it.highlight = false;
    it.on = true;
  }
  w.emit({ t: 'env', change: `brazier_lit_${i + 1}` });
  if (p) w.vfx('al_brazier_lit', p.x, p.y, 0, 1);
  if (y.casting) showShelters(w, boss, y.castLeft);
}
function douseBowl(w: World, boss: Actor, y: Yard, i: number, relight: number): void {
  if (!y.lit[i]) return;
  y.lit[i] = 0;
  y.relight[i] = relight;
  const p = w.layout.tags[BRAZIER_TAGS[i]];
  const it = yardPiece(w, BRAZIER_TAGS[i], BOWL_DEF);
  if (it) {
    it.usable = true;
    it.highlight = true;
    it.on = false;
  }
  w.emit({ t: 'env', change: `brazier_out_${i + 1}` });
  if (p) w.vfx('al_brazier_out', p.x, p.y, 0, 1);
  if (y.casting) showShelters(w, boss, y.castLeft);
}
/** A player held the interaction to the end. */
function bowlUsed(w: World, it: Interactable): void {
  const boss = findBoss(w);
  if (!boss) return;
  const i = BRAZIER_TAGS.indexOf(it.tag as (typeof BRAZIER_TAGS)[number]);
  if (i >= 0) lightBowl(w, boss, yardOf(boss), i);
}
/** Fire of a player on the cold bowl. */
function firedAt(w: World, x: number, y: number): boolean {
  for (let i = 0; i < w.projectiles.length; i++) {
    const p = w.projectiles[i];
    if (p.active && p.team === TEAM_PLAYER && p.dtype === 'fire' && dist2(p.x, p.y, x, y) < 1.4 * 1.4) return true;
  }
  for (let i = 0; i < w.zones.length; i++) {
    const z = w.zones[i];
    if (z.active && z.team === TEAM_PLAYER && z.dtype === 'fire' && dist2(z.x, z.y, x, y) < (z.radius + 0.5) * (z.radius + 0.5)) return true;
  }
  return false;
}
registerBossMechanic(BOWLS, {
  onEnter(c) {
    for (let i = 0; i < BRAZIERS; i++) {
      const it = yardPiece(c.w, BRAZIER_TAGS[i], BOWL_DEF);
      if (!it) continue;
      it.onUse = bowlUsed;
      it.on = yardOf(c.boss).lit[i] === 1;
      it.usable = !it.on;
    }
  },
  tick(c) {
    const w = c.w;
    const boss = c.boss;
    const y = yardOf(boss);
    const own = w.ngPlus ? mp(c, BOWLS, 'selfRelightNgPlus', 0) : mp(c, BOWLS, 'selfRelight', 20);
    for (let i = 0; i < BRAZIERS; i++) {
      if (y.dousing[i] > 0) {
        y.dousing[i] -= c.dt;
        if (y.dousing[i] <= 0) douseBowl(w, boss, y, i, own > 0 ? (y.relight[i] > 0 ? y.relight[i] : own) : 0);
        continue;
      }
      if (y.lit[i]) continue;
      const p = w.layout.tags[BRAZIER_TAGS[i]];
      if (y.relight[i] > 0) {
        y.relight[i] -= c.dt;
        if (y.relight[i] <= 0) {
          lightBowl(w, boss, y, i);
          continue;
        }
      }
      if (p && ((w.tick + i) & 3) === 0 && mp(c, BOWLS, 'fireHitRelights', 1) > 0 && firedAt(w, p.x, p.y)) lightBowl(w, boss, y, i);
    }
    // damage breaks a hold on a bowl or a winch
    for (let i = 0; i < 2; i++) {
      const pl = w.players[i];
      if (!pl || pl.interactHold <= 0 || w.time - pl.actor.lastDamagedT > c.dt * 1.5) continue;
      for (let k = 0; k < w.interactables.length; k++) {
        const it = w.interactables[k];
        if (it.id !== pl.interactId || it.def.id !== BOWL_DEF) continue;
        pl.interactHold = 0;
        it.hold[i] = 0;
      }
    }
  },
  onLeave(c) {
    for (let i = 0; i < BRAZIERS; i++) {
      const it = yardPiece(c.w, BRAZIER_TAGS[i], BOWL_DEF);
      if (it) it.usable = it.highlight = false;
    }
  },
});

// ── al_loeschketten ──────────────────────────────────────────────────────────

const CHAINS = 'al_loeschketten';
export const WINCH_DEF = 'al_winde';
const BELL_BUFF = 'al_glocke';
const bellStats = new Map<number, StatMod[]>();

function winchUsed(w: World, it: Interactable): void {
  const boss = findBoss(w);
  if (!boss) return;
  const y = yardOf(boss);
  const i = WINCH_TAGS.indexOf(it.tag as (typeof WINCH_TAGS)[number]);
  if (i < 0) return;
  const solo = soloNow(w);
  // the echo keeps a winch down that was set before the cast; the last pull is always the player's own
  const echo = solo && !(y.casting && y.pulled[1 - i] >= w.time);
  y.pulled[i] = w.time + (echo ? carrierParam(w, boss, CHAINS, 'echoHold', 20) : carrierParam(w, boss, CHAINS, 'window', 3));
  it.on = true;
  w.emit({ t: 'sfx', id: 'sfx_plate_down', x: it.x, y: it.y });
  if (echo) {
    w.vfx('soul_echo', it.x, it.y, undefined, undefined, it.id, y.pulled[i] - w.time);
    w.emit({ t: 'float', text: 'Seelenecho', x: it.x, y: it.y - 0.5, style: 'synergy' });
  } else w.emit({ t: 'float', text: 'Kette gespannt!', x: it.x, y: it.y - 0.5, style: 'synergy' });
}

/** The bell comes down: the pyre is smothered, Malgrath kneels. */
function bellFalls(w: World, boss: Actor, y: Yard): void {
  const ai = boss.ai;
  const secs = carrierParam(w, boss, CHAINS, 'vulnerable', 5);
  const idx = ai ? ai.atkIdx : -1;
  const def = boss.enemyDef;
  reel(w, boss, secs);
  if (ai && def && idx >= 0 && def.attacks[idx].pattern === 'al_scheiterhaufen') ai.cds[idx] = def.attacks[idx].cooldown + secs;
  y.casting = false;
  y.pulled.fill(-1);
  // +bonus in total: the status (shown on the boss) is worth its own 20 %
  const bonus = carrierParam(w, boss, CHAINS, 'vulnBonus', 0.5);
  let stats = bellStats.get(bonus);
  if (!stats) {
    stats = [{ stat: 'damageTaken', op: 'more', value: (1 + bonus) / 1.2 - 1 }];
    bellStats.set(bonus, stats);
  }
  applyStatus(w, boss, VULNERABLE, 1, secs, null, true);
  addBuff(boss, BELL_BUFF, 'Unter der Glocke', 'chain:frost', stats, secs, 1, 1, true);
  const c = tagOf(w, 'center');
  w.emit({ t: 'env', change: 'bell_down', hold: 'bell' });
  w.emit({ t: 'announce', text: 'Die Glocke fällt!', sub: 'Malgrath kniet – jetzt!', style: 'success' });
  w.emit({ t: 'shake', amount: 0.8, dur: 0.5 });
  const car = mechCarrier(def as never, CHAINS);
  w.vfx(car?.vfx ?? 'al_bell_drop', c.x, c.y, 0, 6);
  if (car?.audio) w.emit({ t: 'sfx', id: car.audio, x: c.x, y: c.y });
}

/** step 1 = bell down · t = seconds until it is pulled up · n[0] casts smothered · t2 = special bar shown */
registerBossMechanic(CHAINS, {
  onEnter(c) {
    const s = mechState(c.boss, CHAINS);
    s.reset(c.boss);
    for (const tag of WINCH_TAGS) {
      const it = yardPiece(c.w, tag, WINCH_DEF);
      if (!it) continue;
      it.onUse = winchUsed;
      it.prompt = 'Kette ziehen';
      it.usable = false;
      it.on = false;
    }
  },
  tick(c) {
    const w = c.w;
    const boss = c.boss;
    const s = mechState(boss, CHAINS);
    const y = yardOf(boss);
    const solo = soloNow(w);
    let down = 0;
    for (let i = 0; i < WINCH_TAGS.length; i++) {
      const it = yardPiece(w, WINCH_TAGS[i], WINCH_DEF);
      const held = y.pulled[i] >= w.time;
      if (held) down++;
      if (!it) continue;
      if (it.on && !held) {
        w.emit({ t: 'sfx', id: 'sfx_plate_up', x: it.x, y: it.y });
        if (y.casting && !solo) w.emit({ t: 'float', text: 'Kette rutscht zurück', x: it.x, y: it.y - 0.5, style: 'bad' });
      }
      it.on = held;
      it.usable = !held && (y.casting || solo) && s.step === 0;
      it.highlight = it.usable && y.casting;
    }
    if (y.casting) {
      // the embers of the pyre wait while he casts
      const haz = mechState(boss, 'arena_hazard_cycle');
      if (haz.t < 1.5) haz.t = 1.5;
      s.t2 = 1;
      setBossSpecial(w, Math.min(1, y.castLeft / 6), 'Der Scheiterhaufen');
      if (down >= Math.round(mp(c, CHAINS, 'levers', 2))) {
        bellFalls(w, boss, y);
        s.step = 1;
        s.t = mp(c, CHAINS, 'vulnerable', 5);
        s.n[0]++;
      }
      return;
    }
    if (s.step === 1) {
      s.t -= c.dt;
      setBossSpecial(w, Math.max(0, s.t) / mp(c, CHAINS, 'vulnerable', 5), 'Unter der Glocke');
      if (s.t > 0) return;
      s.step = 0;
      w.emit({ t: 'env', change: 'bell_up', hold: 'bell' });
    }
    if (s.t2 > 0) {
      s.t2 = 0;
      setBossSpecial(w, -1);
    }
  },
  onLeave(c) {
    setBossSpecial(c.w, -1);
    for (const tag of WINCH_TAGS) {
      const it = yardPiece(c.w, tag, WINCH_DEF);
      if (it) it.usable = it.highlight = false;
    }
  },
});

// ── al_schrumpfender_hof ─────────────────────────────────────────────────────

const SHRINK = 'al_schrumpfender_hof';
/** step = rings lit · t = seconds until the next ring starts to glow · t2 = > 0 while one glows */
registerBossMechanic(SHRINK, {
  onEnter(c) {
    const s = mechState(c.boss, SHRINK);
    s.reset(c.boss);
    s.t = 1;
    yardOf(c.boss).outer = mp(c, SHRINK, 'startRadius', 18);
  },
  tick(c) {
    const w = c.w;
    const s = mechState(c.boss, SHRINK);
    const y = yardOf(c.boss);
    const from = mp(c, SHRINK, 'startRadius', 18);
    const to = mp(c, SHRINK, 'endRadius', 13);
    const step = Math.max(1, mp(c, SHRINK, 'step', 1));
    const rings = Math.max(1, Math.round((from - to) / step));
    if (s.step >= rings) return;
    const centre = tagOf(w, 'center');
    if (s.t2 > 0) {
      s.t2 -= c.dt;
      if (s.t2 > 0) return;
      // the glowing ring catches fire for good
      const inner = from - (s.step + 1) * step;
      const cells = cellsNamed(w.layout, 'rim');
      const lw = w.layout.w;
      for (let k = 0; k < cells.length; k++) {
        const i = cells[k];
        const d = Math.sqrt(dist2((i % lw) + 0.5, ((i / lw) | 0) + 0.5, centre.x, centre.y));
        if (d >= inner && w.layout.tiles[i] !== Tile.Lava) w.setTile(i % lw, (i / lw) | 0, Tile.Lava);
      }
      s.step++;
      y.outer = inner;
      if (y.casting) showShelters(w, c.boss, y.castLeft);
      return;
    }
    s.t -= c.dt;
    if (s.t > 0) return;
    const warn = mechCarrier(c.def, SHRINK)?.windup ?? 2;
    s.t = Math.max(warn + 0.5, mp(c, SHRINK, 'duration', 100) / rings);
    s.t -= warn;
    s.t2 = warn;
    w.telegraph({ k: 'ring', r: from + 1, inner: from - (s.step + 1) * step }, centre.x, centre.y, 0, warn, true, undefined, 'hazard');
  },
});
