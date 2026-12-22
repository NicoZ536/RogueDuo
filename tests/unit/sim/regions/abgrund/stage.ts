/** A boss of the Abgrund in its real arena with unkillable players: start one attack, wait, look. */
import type { BossDef } from '../../../../../src/data/types';
import type { GameSimImpl } from '../../../../../src/sim';
import { dealDamage } from '../../../../../src/sim/combat/damage';
import { HF } from '../../../../../src/sim/combat/flags';
import type { Actor } from '../../../../../src/sim/core/entities';
import type { World } from '../../../../../src/sim/core/world';
import { Recorder, arenaOf, loadout, mkRoom, setInput, spawn, sturdy, type RoomOpts } from './kit';

export interface Stage {
  sim: GameSimImpl;
  w: World;
  boss: Actor;
  def: BossDef;
  rec: Recorder;
  p: Actor[];
  /** Only this attack may start (null: none). */
  force(id: string | null): void;
  /** Run until something is true; only the forced attack (default none) may start meanwhile. */
  until(what: () => boolean, limit: number, id?: string | null, each?: () => void): boolean;
  run(seconds: number, id?: string | null): void;
  /** Player `i` wounds `e`; returns what the target lost. */
  hit(i: number, e: Actor, amount: number, armour?: boolean): number;
  said(text: string): number;
  state(id: string): number;
}
export function stage(bossId: string, players: number, hp = 1, opts: RoomOpts = {}): Stage {
  const layout = arenaOf(bossId);
  const team = (['vernichter', 'arkanistin'] as const).slice(0, players).map((c) => ({ ...loadout(c), soulAct: 'seelenstoss' }));
  const sim = mkRoom(team, layout, { level: 46, downed: 'coop', ...opts });
  const w = sim.world;
  const p = Array.from({ length: players }, (_, i) => sturdy(sim, i));
  const boss = spawn(w, bossId, layout.tags.boss.x, layout.tags.boss.y);
  const def = boss.enemyDef as BossDef;
  const rec = new Recorder(sim);
  boss.hp = boss.maxHp * hp;
  const idx = (id: string): number => {
    const i = def.attacks.findIndex((a) => a.id === id);
    if (i < 0) throw new Error(id);
    return i;
  };
  const s: Stage = {
    sim,
    w,
    boss,
    def,
    rec,
    p,
    force(id) {
      for (const e of w.actors) {
        if (!e.alive || e.enemyDef !== def || !e.ai || e.passive) continue;
        const k = id ? idx(id) : -1;
        for (let i = 0; i < e.ai.cds.length; i++) if (i !== k) e.ai.cds[i] = 9;
        if (k >= 0 && e.ai.state === 0) e.ai.cds[k] = 0;
      }
    },
    until(what, limit, id = null, each) {
      for (let i = 0; i < limit * 60; i++) {
        if (what()) return true;
        rec.run(1 / 60, () => {
          s.force(id);
          each?.();
        });
      }
      return what();
    },
    run(seconds, id = null) {
      rec.run(seconds, () => s.force(id));
    },
    hit(i, e, amount, armour = false) {
      const before = e.hp;
      dealDamage(w, p[i], e, amount, 0, HF.NoCrit | HF.NoScale | (armour ? 0 : HF.True), 'test', null);
      return before - e.hp;
    },
    said: (text) => rec.events.filter((e) => (e.t === 'announce' || e.t === 'float') && e.text === text).length,
    state: (id) => (boss.ai!.state !== 0 && boss.ai!.atkIdx === idx(id) ? boss.ai!.state : 0),
  };
  for (let i = 0; i < players; i++) setInput(sim, i, 0, 0, 0);
  return s;
}
