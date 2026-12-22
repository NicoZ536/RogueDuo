/**
 * Boss mechanics and phase scripts of the region (docs/regions/versunkenes_reich.md, section c). Numbers come from
 * EnemyDef.ai.params of the boss (prefix = mechanic). Every co-op mechanic has a solo form.
 *
 *   vr_rueckenventile     Gezeitenwächter: his back is the weak spot
 *   vr_becken_zyklus      Gezeitenwächter, high water: the three basins are charged in turn
 *   vr_zwei_raeder        Gezeitenwächter, high water: both sluice wheels within 3 s drain the chamber
 *   vr_unter_wasser       Dame Irmeline: keeps the grab coming (the grab itself: pattern vr_hold_under)
 *   vr_bittstellermarken  king I: the throne seal breaks while both petitioner plates are held
 *   vr_schleusenraeder    king III: both wheels during the arena lightning ground him
 *   vr_plattformen        king III: dry platforms, two of them drift from Albtraum on
 *   vr_kleiner_stuhl      king IV, Ewige Finsternis: sit with him instead of fighting
 */
import type { StatMod } from '../../../data/types';
import { CAST_IDLE } from '../../abilities/types';
import { Slot, Tile, EntFlag } from '../../api';
import { brainOf } from '../../ai/brain';
import { setBossSpecial, mechState } from '../../bosses/framework';
import { addBuff, removeBuff } from '../../combat/buffs';
import { killActor } from '../../combat/damage';
import { teleportActor } from '../../core/collision';
import { TEAM_ENEMY, type Actor, type Interactable } from '../../core/entities';
import type { World } from '../../core/world';
import { AI_IDLE, aiCancelAttack } from '../../enemies/ai';
import { registerBossMechanic, registerBossPhaseScript, type BossMechanicCtx } from '../../enemies/boss';
import type { HazardRuntime } from '../../world/hazards';
import { hazardContains } from '../../world/hazards';
import { arenaState, setArena } from './arena_water';
import { addRuntimeHazard } from './effects';
import { basinIdle, chargeBasin, hazardsOf, resetBasin, tuneRaft } from './hazards';
import { difficultyOrder, lightningState } from './patterns_boss';
import { holdRecord } from './patterns_wardens';
import { ablePlayers, arm, bossParam, echoTime, piece, playerOn, stunBoss } from './util';

const DEG = Math.PI / 180;
const bp = (c: BossMechanicCtx, name: string, dflt: number): number => bossParam(c.def, name, dflt);

// ── Gezeitenwächter ──────────────────────────────────────────────────────────────────────────────────────────

registerBossMechanic('vr_rueckenventile', {
  onEnter(c) {
    const ai = c.boss.ai;
    if (!ai) return;
    ai.weakHalf = (bp(c, 'weak_arc', 100) / 2) * DEG;
    ai.weakDir = bp(c, 'weak_dir', 180) * DEG;
    ai.weakMul = bp(c, 'weak_mul', 1.35);
  },
  onLeave(c) {
    if (c.boss.ai) c.boss.ai.weakHalf = 0;
  },
});

const basins: HazardRuntime[] = [];
const CYCLE = 'vr_becken_zyklus';
/** t = time to the next charge · n[0] pulses so far */
registerBossMechanic(CYCLE, {
  onEnter(c) {
    const s = mechState(c.boss, CYCLE);
    s.reset(c.boss);
    s.t = bp(c, 'hazardCycle_period', 7) + 1.5;
  },
  tick(c) {
    const w = c.w;
    const s = mechState(c.boss, CYCLE);
    if (arenaState(w) === 'gw_abgelassen') return;
    s.t -= c.dt;
    if (s.t > 0) return;
    s.t = bp(c, 'hazardCycle_period', 7);
    const n = hazardsOf(w, 'hz_electrified_water', basins);
    if (n === 0) return;
    let pick = s.n[0] % n;
    if (s.n[0] % 2 === 1) {
      // every second pulse goes where the players are
      let most = 0;
      for (let i = 0; i < n; i++) {
        let users = 0;
        for (let k = 0; k < 2; k++) {
          const p = w.players[k];
          if (p && p.up && hazardContains(basins[i].inst, p.actor.x, p.actor.y, 1.5)) users++;
        }
        if (users > most) {
          most = users;
          pick = i;
        }
      }
    }
    s.n[0]++;
    if (basinIdle(basins[pick])) chargeBasin(w, basins[pick], bp(c, 'hazardCycle_warn', 1.5), bp(c, 'hazardCycle_active', 1), bp(c, 'hazardCycle_coeff', 0.9));
  },
  onLeave(c) {
    const n = hazardsOf(c.w, 'hz_electrified_water', basins);
    for (let i = 0; i < n; i++) resetBasin(c.w, basins[i]);
  },
});

const WHEELS = 'vr_zwei_raeder';
const WHEEL_TAGS = ['wheel1', 'wheel2'] as const;
const drainStats = new Map<number, StatMod[]>();
function vulnerable(v: number): StatMod[] {
  let s = drainStats.get(v);
  if (!s) {
    s = [{ stat: 'damageTaken', op: 'more', value: v }];
    drainStats.set(v, s);
  }
  return s;
}
/** A wheel was turned: remember when (Interactable.n0). Shared by both bosses. */
function turnWheel(w: World, it: Interactable, player: number): void {
  it.n0 = w.time;
  it.on = true;
  it.usable = false;
  w.vfx('burst_water', it.x, it.y, 0, 1.5, it.id);
  w.emit({ t: 'sfx', id: 'sfx_vr_sluice_turn', x: it.x, y: it.y });
  void player;
}
/** Is the wheel turned and still held (its window in co-op, the echo alone)? Lets it spring back otherwise. */
function wheelHeld(w: World, it: Interactable, window: number): boolean {
  if (!it.on) return false;
  if (w.time - it.n0 <= window) {
    it.state = Math.round(255 * Math.max(0, 1 - (w.time - it.n0) / window));
    return true;
  }
  it.on = false;
  it.state = 0;
  w.emit({ t: 'sfx', id: 'sfx_vr_sluice_back', x: it.x, y: it.y });
  return false;
}
function wheels(w: World, tags: readonly string[], out: Interactable[]): boolean {
  out.length = 0;
  for (const t of tags) {
    const it = piece(w, t, 'lever');
    if (it) out.push(it);
  }
  return out.length === 2;
}
const pair: Interactable[] = [];

/** The high water cools the boiler: he takes less damage until the chamber runs dry. */
function cooled(c: BossMechanicCtx, on: boolean): void {
  const v = bp(c, 'raeder_cooled', 0.3);
  if (on && v > 0) addBuff(c.boss, 'vr_gekuehlt', 'Vom Wasser gekühlt', 'drop:frost', vulnerable(-v), 3600, 1, 1, true);
  else removeBuff(c.boss, 'vr_gekuehlt');
}
/** step 0 = locked (cooldown t), 1 = ready, 2 = drained (t left), 3 = the water returns */
registerBossMechanic(WHEELS, {
  onEnter(c) {
    const s = mechState(c.boss, WHEELS);
    s.reset(c.boss);
    s.t = 4;
    cooled(c, true);
    if (wheels(c.w, WHEEL_TAGS, pair)) for (const it of pair) arm(it, false, turnWheel, 'Schleusenrad drehen');
  },
  tick(c) {
    const w = c.w;
    const boss = c.boss;
    const s = mechState(boss, WHEELS);
    if (!wheels(w, WHEEL_TAGS, pair)) return;
    if (s.step === 0) {
      s.t -= c.dt;
      if (s.t > 0) return;
      s.step = 1;
      for (const it of pair) arm(it, true, turnWheel);
      w.emit({ t: 'announce', text: 'Die Schleusenräder sind frei', sub: ablePlayers(w) > 1 ? 'Dreht beide innerhalb von drei Sekunden' : 'Dreht beide – das Seelenecho hält das erste', style: 'warning' });
      return;
    }
    if (s.step === 1) {
      const solo = ablePlayers(w) < 2;
      const window = solo ? echoTime(w, bp(c, 'raeder_echoTime', 20)) : bp(c, 'raeder_window', 3);
      let held = 0;
      for (const it of pair) {
        if (wheelHeld(w, it, window)) held++;
        it.usable = !it.on;
        it.highlight = !it.on;
      }
      if (held < 2) return;
      // success: the chamber runs dry, the machine overheats
      const time = bp(c, 'raeder_vulnerable', 6);
      s.step = 2;
      s.t = time;
      s.n[0]++;
      for (const it of pair) arm(it, false, turnWheel);
      setArena(w, 'gw_abgelassen');
      const n = hazardsOf(w, 'hz_electrified_water', basins);
      for (let i = 0; i < n; i++) resetBasin(w, basins[i]);
      stunBoss(w, boss, time);
      cooled(c, false);
      addBuff(boss, 'vr_ueberhitzt', 'Überhitzt', 'flame:fire', vulnerable(bp(c, 'raeder_damageTaken', 0.5)), time, 1, 1, true);
      w.emit({ t: 'announce', text: 'Das Wasser läuft ab', sub: 'Er überhitzt – schlagt zu!', style: 'success' });
      w.vfx('aura_fire_steam', boss.x, boss.y, 0, boss.radius * 2, boss.id);
      w.gainSoulEnergy(10);
      return;
    }
    s.t -= c.dt;
    if (s.step === 2) {
      setBossSpecial(w, Math.max(0, s.t) / bp(c, 'raeder_vulnerable', 6), 'Überhitzt');
      if (s.t > 0) return;
      s.step = 3;
      s.t = 2;
      setBossSpecial(w, -1);
      w.emit({ t: 'announce', text: 'Das Wasser kehrt zurück', style: 'warning' });
      return;
    }
    if (s.t > 0) return;
    setArena(w, 'gw_hochwasser');
    cooled(c, true);
    s.step = 0;
    s.t = bp(c, 'raeder_cooldown', 14);
    for (const it of pair) {
      it.on = false;
      it.state = 0;
    }
  },
  onLeave(c) {
    cooled(c, false);
    if (wheels(c.w, WHEEL_TAGS, pair)) for (const it of pair) arm(it, false, null);
    setBossSpecial(c.w, -1);
  },
});

registerBossPhaseScript('vr_flood_arena', (c) => {
  setArena(c.w, 'gw_hochwasser', false);
  c.w.emit({ t: 'sfx', id: 'sfx_vr_flood_bell' });
});

// ── Dame Irmeline ────────────────────────────────────────────────────────────────────────────────────────────

const HOLD = 'vr_unter_wasser';
/** The grab is due at least every `unterWasser_maxInterval` seconds: its cooldown is cut and it goes first. */
registerBossMechanic(HOLD, {
  onEnter(c) {
    holdRecord(c.boss, c.w.time).t = c.w.time;
  },
  tick(c) {
    const ai = c.boss.ai;
    if (!ai) return;
    const rec = holdRecord(c.boss, c.w.time);
    const due = c.w.time - rec.t >= bp(c, 'unterWasser_maxInterval', 30);
    c.boss.s1 = due ? 1 : 0; // read by her brain (attack choice)
    if (!due) return;
    const attacks = c.def.attacks;
    for (let i = 0; i < attacks.length; i++) if (attacks[i].pattern === 'vr_hold_under' && ai.cds[i] > 0) ai.cds[i] = 0;
  },
  onLeave(c) {
    c.boss.s1 = 0;
  },
});

/** Everything the boss called sinks back into the water (no loot, no experience). */
function washAway(w: World, boss: Actor): void {
  for (let i = w.actors.length - 1; i >= 0; i--) {
    const a = w.actors[i];
    if (!a.alive || a === boss || a.team !== TEAM_ENEMY || a.passive || a.spawnedBy !== boss.id) continue;
    w.vfx('burst_water', a.x, a.y, 0, a.radius * 2);
    w.despawnActor(a);
  }
}
registerBossPhaseScript('vr_schlaflied_beginn', (c) => {
  const w = c.w;
  washAway(w, c.boss);
  const m = w.layout.tags.center;
  w.vfx('teleport_water', c.boss.x, c.boss.y, 0, 2);
  teleportActor(w, c.boss, m.x, m.y);
  w.vfx('teleport_water', c.boss.x, c.boss.y, 0, 2, c.boss.id);
  setArena(w, 'hd_schlaflied', false);
});

// ── the king ─────────────────────────────────────────────────────────────────────────────────────────────────

const SEAL = 'vr_bittstellermarken';
const PLATE_TAGS = ['plate1', 'plate2'] as const;
const PLATE_R = 1.35;

function plates(w: World): boolean {
  pair.length = 0;
  for (const t of PLATE_TAGS) {
    const it = piece(w, t, 'plate');
    if (it) pair.push(it);
  }
  return pair.length === 2;
}
/** Mark both plates on the ground (friendly circles); ids[0..1]. */
function markPlates(c: BossMechanicCtx, on: boolean): void {
  const s = mechState(c.boss, SEAL);
  for (let i = 0; i < 2; i++) {
    if (s.ids[i]) c.w.telegraphEnd(s.ids[i]);
    s.ids[i] = 0;
    if (on && pair[i]) s.ids[i] = c.w.telegraph({ k: 'circle', r: PLATE_R }, pair[i].x, pair[i].y, 0, 600, false, undefined, 'soul');
  }
}
/** step 0 = sealed, 1 = open · n[0] progress · n[1..2] echo ends · n[3..4] time on a plate (solo) · n[5] seals broken · n[6] warned · n[7] solo hint given */
registerBossMechanic(SEAL, {
  onEnter(c) {
    const s = mechState(c.boss, SEAL);
    s.reset(c.boss);
    if (!plates(c.w)) return;
    for (const it of pair) arm(it, false, null);
    markPlates(c, true);
    for (const it of pair) it.highlight = true;
    c.boss.flags |= EntFlag.Shielded;
    setBossSpecial(c.w, 0, 'Thronsiegel');
    c.w.vfx('shield_holy_seal', c.boss.x, c.boss.y, 0, c.boss.radius * 3, c.boss.id);
    c.w.emit({ t: 'env', change: 'boss_sealed', hold: 'seal' });
  },
  tick(c) {
    const w = c.w;
    const boss = c.boss;
    const s = mechState(boss, SEAL);
    if (!plates(w)) return;
    if (s.step === 1) {
      s.t -= c.dt;
      const open = bp(c, 'siegel_openTime', 12);
      setBossSpecial(w, Math.max(0, s.t) / open, 'Siegel gebrochen');
      if (s.n[6] === 0 && s.t <= bp(c, 'siegel_relockWarn', 2)) {
        s.n[6] = 1;
        w.vfx('shield_holy_seal', boss.x, boss.y, 0, boss.radius * 3, boss.id);
        w.emit({ t: 'announce', text: 'Das Thronsiegel schließt sich', style: 'warning' });
      }
      if (s.t > 0) return;
      s.step = 0;
      s.n[0] = 0;
      s.n[1] = s.n[2] = s.n[3] = s.n[4] = 0;
      boss.flags |= EntFlag.Shielded;
      w.emit({ t: 'env', change: 'boss_sealed', hold: 'seal' });
      markPlates(c, true);
      for (const it of pair) it.highlight = true;
      return;
    }
    // sealed: nothing gets through
    if (boss.invulnT < 0.25) boss.invulnT = 0.25;
    const solo = ablePlayers(w) < 2;
    if (solo && s.n[7] === 0) {
      s.t2 += c.dt;
      if (s.t2 > 5) {
        s.n[7] = 1;
        w.emit({ t: 'announce', text: 'Die Marken warten auf zwei', sub: 'Bleibt eine Sekunde stehen – euer Seelenecho hält die erste', style: 'objective' });
      }
    }
    let held = 0;
    for (let i = 0; i < 2; i++) {
      const it = pair[i];
      const on = playerOn(w, it.x, it.y, PLATE_R) >= 0;
      if (solo) {
        // Seelenecho: a second on the plate leaves an echo that keeps it down
        s.n[3 + i] = on ? s.n[3 + i] + c.dt : 0;
        if (on && s.n[3 + i] >= 1 && w.time >= s.n[1 + i] - 1) {
          if (w.time >= s.n[1 + i]) {
            w.vfx('soul_echo', it.x, it.y, undefined, undefined, it.id, echoTime(w, bp(c, 'siegel_echoTime', 20)));
            w.emit({ t: 'float', text: 'Seelenecho', x: it.x, y: it.y - 0.5, style: 'synergy' });
          }
          s.n[1 + i] = w.time + echoTime(w, bp(c, 'siegel_echoTime', 20));
        }
      }
      const down = on || w.time < s.n[1 + i];
      if (down) held++;
      if (it.on !== down) {
        it.on = down;
        w.emit({ t: 'sfx', id: down ? 'sfx_plate_down' : 'sfx_plate_up', x: it.x, y: it.y });
      }
    }
    const need = bp(c, 'siegel_holdTime', 3);
    // alone: an echo on one plate and the player himself on the other
    const standing = playerOn(w, pair[0].x, pair[0].y, PLATE_R) >= 0 || playerOn(w, pair[1].x, pair[1].y, PLATE_R) >= 0;
    s.n[0] = held === 2 && standing ? s.n[0] + c.dt : 0;
    const k = Math.min(1, s.n[0] / need);
    for (const it of pair) it.state = Math.round(k * 255);
    setBossSpecial(w, k, 'Thronsiegel');
    if (s.n[0] < need) return;
    s.step = 1;
    s.t = bp(c, 'siegel_openTime', 12);
    s.n[5]++;
    s.n[6] = 0;
    boss.flags &= ~EntFlag.Shielded;
    w.emit({ t: 'env', change: 'boss_unsealed', hold: 'seal' });
    boss.invulnT = 0;
    markPlates(c, false);
    for (const it of pair) {
      it.on = false;
      it.highlight = false;
      it.state = 0;
    }
    stunBoss(w, boss, 1.5);
    addBuff(boss, 'vr_entsiegelt', 'Siegel gebrochen', 'shield:holy', vulnerable(bp(c, 'siegel_damageTaken', 0.6)), s.t, 1, 1, true);
    w.emit({ t: 'announce', text: 'Das Thronsiegel bricht!', sub: 'Der König ist angreifbar', style: 'success' });
    w.emit({ t: 'shake', amount: 0.6, dur: 0.4 });
    w.vfx('burst_holy_big', boss.x, boss.y, 0, boss.radius * 3, boss.id);
    w.gainSoulEnergy(10);
  },
  onLeave(c) {
    if (plates(c.w)) {
      markPlates(c, false);
      for (const it of pair) {
        arm(it, false, null);
        it.on = false;
        it.state = 0;
      }
    }
    c.boss.flags &= ~EntFlag.Shielded;
    c.w.emit({ t: 'env', change: 'boss_unsealed', hold: 'seal' });
    removeBuff(c.boss, 'vr_entsiegelt');
    setBossSpecial(c.w, -1);
  },
});

const GROUND = 'vr_schleusenraeder';
const KING_WHEELS = ['wheelN', 'wheelS'] as const;
/** step 0 = flooded, 1 = drained (t left), 2 = the water returns · Actor.s0 of the king = grounded until (sim time) */
registerBossMechanic(GROUND, {
  onEnter(c) {
    const s = mechState(c.boss, GROUND);
    s.reset(c.boss);
    if (wheels(c.w, KING_WHEELS, pair)) for (const it of pair) arm(it, false, turnWheel, 'Schleusenrad drehen');
  },
  tick(c) {
    const w = c.w;
    const boss = c.boss;
    const s = mechState(boss, GROUND);
    if (!wheels(w, KING_WHEELS, pair)) return;
    if (s.step === 0) {
      const storm = lightningState(boss) > 0;
      const solo = ablePlayers(w) < 2;
      const window = solo ? echoTime(w, bp(c, 'raeder_echoTime', 20)) : bp(c, 'raeder_window', 3);
      let held = 0;
      for (const it of pair) {
        if (wheelHeld(w, it, window)) held++;
        // co-op: only while the conduits are charged; alone, one wheel may be turned ahead of time
        const ready = !it.on && (storm || (solo && held === 0));
        it.usable = ready;
        it.highlight = ready && storm;
      }
      if (held < 2 || !storm) return;
      const time = bp(c, 'raeder_drainTime', 10);
      s.step = 1;
      s.t = time;
      s.n[0]++;
      boss.s0 = w.time + time;
      for (const it of pair) arm(it, false, turnWheel);
      aiCancelAttack(w, boss); // ends the arena lightning at once
      setArena(w, 'lk_abgelassen');
      stunBoss(w, boss, 2);
      addBuff(boss, 'vr_geerdet', 'Geerdet', 'bolt:lightning', vulnerable(bp(c, 'raeder_groundedDamageTaken', 0.4)), time, 1, 1, true);
      w.emit({ t: 'announce', text: 'Geerdet!', sub: 'Die Halle läuft leer – alles trifft ihn härter', style: 'success' });
      w.gainSoulEnergy(10);
      return;
    }
    s.t -= c.dt;
    if (s.step === 1) {
      setBossSpecial(w, Math.max(0, s.t) / bp(c, 'raeder_drainTime', 10), 'Geerdet');
      if (s.t > 0) return;
      s.step = 2;
      s.t = 3;
      setBossSpecial(w, -1);
      w.emit({ t: 'announce', text: 'Die Flut kehrt zurück', style: 'warning' });
      return;
    }
    if (s.t > 0) return;
    s.step = 0;
    setArena(w, 'lk_flut');
    for (const it of pair) {
      it.on = false;
      it.state = 0;
    }
  },
  onLeave(c) {
    if (wheels(c.w, KING_WHEELS, pair)) {
      for (const it of pair) {
        arm(it, false, null);
        it.on = false;
        it.state = 0;
      }
    }
    c.boss.s0 = 0;
    removeBuff(c.boss, 'vr_geerdet');
    setBossSpecial(c.w, -1);
  },
});

const LEAVING = ['plat3', 'plat4'];
registerBossMechanic('vr_plattformen', {
  onEnter(c) {
    const w = c.w;
    const l = w.layout;
    for (let i = 1; i <= bp(c, 'plattform_count', 6); i++) {
      const p = l.tags[`plat${i}`];
      if (p) w.telegraph({ k: 'rect', len: 5, width: 5 }, p.x - 2.5, p.y, 0, 5, false, undefined, 'soul');
    }
    if (difficultyOrder(w) < bp(c, 'plattform_leaveFromDifficulty', 2)) return;
    const n = Math.min(LEAVING.length, bp(c, 'plattform_leaving', 2));
    for (let i = 0; i < n; i++) {
      const p = l.tags[LEAVING[i]];
      if (!p) continue;
      // the slab breaks loose: open water below it, a raft on top, commuting three metres west and four metres east
      for (let y = Math.floor(p.y - 2.5); y < p.y + 2.5; y++) for (let x = Math.floor(p.x - 2.5); x < p.x + 2.5; x++) if (l.tiles[y * l.w + x] === Tile.FloorAlt) l.tiles[y * l.w + x] = Tile.Water;
      const raft = addRuntimeHazard(w, { def: 'hz_moving_platform', shape: 'rect', x: p.x - 3, y: p.y, r: 2.5, h: 7, dir: 0, phase: 0 });
      if (raft) tuneRaft(w, raft, { speed: bp(c, 'plattform_speed', 1.5), dock: 12 - 7 / bp(c, 'plattform_speed', 1.5), start: 3 });
      for (let y = Math.floor(p.y - 2.5); y < p.y + 2.5; y++) {
        for (let x = Math.floor(p.x - 2.5); x < p.x + 2.5; x++) {
          const t = l.tiles[y * l.w + x];
          w.emit({ t: 'tile', index: y * l.w + x, tile: t });
        }
      }
    }
  },
});

const CHAIR = 'vr_kleiner_stuhl';
/** n[0] seconds sat · n[1..2] damage dealt so far per player · step 1 = the king has stopped */
registerBossMechanic(CHAIR, {
  onEnter(c) {
    mechState(c.boss, CHAIR).reset(c.boss);
  },
  tick(c) {
    const w = c.w;
    const at = w.layout.tags.chair;
    if (!w.ngPlus || !at) return;
    const boss = c.boss;
    const s = mechState(boss, CHAIR);
    const r = bp(c, 'stuhl_radius', 3.5);
    let quiet = ablePlayers(w) > 0;
    for (let i = 0; i < 2; i++) {
      const p = w.players[i];
      if (!p) continue;
      const struck = p.dmgDone > s.n[1 + i] + 0.5;
      s.n[1 + i] = p.dmgDone;
      if (!p.up) continue;
      if (struck || (p.cast.state !== CAST_IDLE && p.cast.slot !== Slot.Dash)) quiet = false;
      if ((p.actor.x - at.x) * (p.actor.x - at.x) + (p.actor.y - at.y) * (p.actor.y - at.y) > r * r) quiet = false;
    }
    const ai = boss.ai;
    if (!quiet || !ai) {
      if (s.step === 1) {
        s.step = 0;
        s.n[0] = 0;
        setBossSpecial(w, -1);
        if (ai) ai.gcd = Math.max(ai.gcd, 1); // a breath before he fights on
      }
      return;
    }
    if (s.step === 0) {
      if (ai.state !== AI_IDLE) return; // the running blow still falls
      s.step = 1;
      s.n[0] = 0;
      w.emit({ t: 'announce', text: 'Setzt euch zu ihm', style: 'objective' });
    }
    const b = brainOf(ai);
    if (b) b.staggerUntil = Math.max(b.staggerUntil, w.time + 0.2);
    ai.gcd = Math.max(ai.gcd, 0.3);
    s.n[0] += c.dt;
    const need = bp(c, 'stuhl_holdTime', 10);
    setBossSpecial(w, s.n[0] / need, 'Der kleine Stuhl');
    if (s.n[0] < need) return;
    setBossSpecial(w, -1);
    w.emit({ t: 'env', change: 'lk_stuhl_ende' });
    killActor(w, boss, null);
  },
  onLeave(c) {
    if (mechState(c.boss, CHAIR).step === 1) setBossSpecial(c.w, -1);
  },
});

registerBossPhaseScript('vr_koenig_erhebt_sich', (c) => {
  setArena(c.w, 'lk_knietief', false);
  c.w.vfx('burst_holy_big', c.boss.x, c.boss.y, 0, c.boss.radius * 3, c.boss.id);
});
registerBossPhaseScript('vr_schleusenbruch', (c) => {
  washAway(c.w, c.boss);
  setArena(c.w, 'lk_flut', false);
  // the first arena lightning follows soon after the flood, whatever its cooldown says
  const ai = c.boss.ai;
  if (ai) for (let i = 0; i < c.def.attacks.length; i++) if (c.def.attacks[i].pattern === 'vr_arena_lightning') ai.cds[i] = Math.min(ai.cds[i], bp(c, 'raeder_firstStorm', 9));
  c.w.emit({ t: 'shake', amount: 0.7, dur: 0.8 });
});
registerBossPhaseScript('vr_krone_ablegen', (c) => {
  washAway(c.w, c.boss);
  setArena(c.w, 'lk_vater', false);
});
