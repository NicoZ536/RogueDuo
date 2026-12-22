/** Complete boss fights of the kit's bots in the real arenas, with everything a balancing table or a test asks for. */
import { expect } from 'vitest';
import type { GameSimImpl } from '../../../../../src/sim';
import type { BossDef } from '../../../../../src/data/types';
import type { Actor } from '../../../../../src/sim/core/entities';
import { DuskBot } from './bot';
import { LEVEL, Recorder, arenaOf, fighter, mkRoom, spawn, type ClassKey, type RoomOpts } from './kit';

export interface FightResult {
  won: boolean;
  time: number;
  phases: number[];
  /** Seconds at which each phase began. */
  at: number[];
  downs: number;
  /** Health lost per second and per 100 health points, averaged over the team. */
  pressure: number;
  attacks: Set<string>;
  rec: Recorder;
  sim: GameSimImpl;
  boss: Actor;
  said: (text: string) => number;
  hpLeft: number;
  /** Damage to players in percent of their health, by source. */
  by: Map<string, number>;
}

/** A complete fight in the real arena: alone there is one 'Letzter Funke', in co-op somebody has to revive. */
export function fight(bossId: string, team: ClassKey[], o: RoomOpts & { limit?: number; helps?: boolean; arena?: number; each?: (sim: GameSimImpl, boss: Actor, bots: DuskBot[]) => void } = {}): FightResult {
  const level = o.level ?? LEVEL[bossId];
  const layout = arenaOf(bossId, o.arena ?? 3);
  const sim = mkRoom(team.map((t) => fighter(t, level)), layout, { downed: 'coop', seed: 11, ...o, level });
  const w = sim.world;
  w.reviveTokens = 2; // what a run starts with (GAME_DESIGN §3)
  const boss = spawn(w, bossId, layout.tags.boss.x, layout.tags.boss.y);
  const id = boss.id;
  const def = boss.enemyDef as BossDef;
  const rec = new Recorder(sim);
  const bots = team.map((_, i) => new DuskBot(sim, rec, i, o.helps ?? true));
  const attacks = new Set<string>();
  const by = new Map<string, number>();
  const at: number[] = [];
  const mine = w.players.flatMap((p) => (p ? [p.actor] : []));
  let seen = 0;
  let heard = 0;
  const phases: number[] = [];
  const limit = o.limit ?? 1100;
  let time = 0;
  while (boss.alive && boss.id === id && time < limit && w.players.some((q) => q && (q.up || q.autoReviveT > 0))) {
    rec.run(1 / 60, () => {
      for (const b of bots) b.tick(boss);
      o.each?.(sim, boss, bots);
      const ai = boss.ai!;
      if (ai.state === 1 && ai.atkIdx >= 0) attacks.add(def.attacks[ai.atkIdx].id);
    });
    time += 1 / 60;
    for (; heard < rec.events.length; heard++) {
      const ev = rec.events[heard];
      if (ev.t !== 'bossPhase') continue;
      phases.push(ev.phase);
      at.push(Math.round(time));
    }
    for (; seen < rec.damage.length; seen++) {
      const d = rec.damage[seen];
      const t = mine.find((a) => a.id === d.target);
      if (!t) continue;
      const src = w.getActor(d.source);
      const k0 = boss.ai ? boss.ai.atkIdx : -1;
      const k = src === boss ? `${boss.ai!.phase === 4 ? `~${Math.round((d.amount / t.maxHp) * 50) * 2}%` : k0 >= 0 ? def.attacks[k0].id : '-'}${d.dot ? '/dot' : ''}${d.inZone ? '/zone' : ''}@${boss.ai!.phase}` : (src?.enemyDef?.id ?? (d.source ? 'gone' : 'hazard'));
      by.set(k, (by.get(k) ?? 0) + (d.amount / t.maxHp) * 100);
    }
  }
  let taken = 0;
  bots.forEach((b, i) => (taken += (b.taken / w.players[i]!.actor.maxHp) * 100));
  return {
    won: !boss.alive,
    time,
    phases,
    at,
    downs: bots.reduce((n, b) => n + b.downs, 0),
    pressure: taken / team.length / time,
    attacks,
    rec,
    sim,
    boss,
    said: (text) => rec.events.filter((e) => e.t === 'announce' && e.text === text).length,
    by,
    hpLeft: boss.alive ? boss.hp / boss.maxHp : 0,
  };
}
/** One line for the balancing table. */
export function line(name: string, r: FightResult): string {
  const top = [...r.by].sort((a, b) => b[1] - a[1]).slice(0, 9).map(([k, v]) => `${k} ${v.toFixed(0)}`);
  return `${name}: ${r.won ? 'won' : `LOST at ${(r.hpLeft * 100).toFixed(0)}%`} ${r.time.toFixed(0)}s phases ${r.at.join('/')} downs ${r.downs} press ${r.pressure.toFixed(2)} | ${top.join(', ')} | ${[...r.attacks].join(' ')}`;
}

/**
 * Bandriss, 'too far': its announcement is the leash drawn around the victim itself. The ring is a friendly mark
 * (inside is where one wants to be), so Recorder.announced() does not count it. Two seconds of warning, then ticks.
 */
function leashed(r: FightResult, d: { t: number; target: number }): boolean {
  return r.rec.teles.some((t) => !t.hostile && t.style === 'soul' && t.shape.k === 'ring' && t.follow === d.target && d.t - t.t > 1.9 && (t.end === null || d.t <= t.end + 0.05));
}
/** Finsternispuls: the ring on the rim of the arena (r 30) stands for everything inside it and strikes as it ends. */
function pulsed(r: FightResult, d: { t: number }): boolean {
  return r.rec.teles.some((t) => t.hostile && t.shape.k === 'ring' && t.shape.r >= 30 && t.dur >= 2.9 && Math.abs(d.t - t.t - t.dur) < 0.1);
}
/** Direct hits of the boss nobody announced (damage over time and zone ticks excluded). */
export function unannounced(r: FightResult): string[] {
  const out: string[] = [];
  for (const d of r.rec.damage) {
    if (d.dot || d.inZone || d.source !== r.boss.id) continue;
    if (!r.rec.announced(d, 1.4, 0.15, 7) && !leashed(r, d) && !pulsed(r, d)) out.push(`${d.t.toFixed(1)} s: ${d.amount.toFixed(0)} @ ${d.x.toFixed(1)},${d.y.toFixed(1)}`);
  }
  return out;
}
/** Every fight: won, inside the window, all phases, nothing out of the blue. */
export function sound(r: FightResult, window: [number, number], phases: number[]): void {
  expect(r.won, `lost after ${r.time.toFixed(0)} s at ${(r.hpLeft * 100).toFixed(0)} %`).toBe(true);
  expect(r.time).toBeGreaterThan(window[0]);
  expect(r.time).toBeLessThan(window[1]);
  expect(r.phases).toEqual(phases);
  expect(unannounced(r)).toEqual([]);
}
