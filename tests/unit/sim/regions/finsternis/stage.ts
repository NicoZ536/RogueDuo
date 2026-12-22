/** A boss of the Finsternis in its real arena with unkillable players: start one attack, wait, look. */
import type { BossDef } from '../../../../../src/data/types';
import type { CampaignView } from '../../../../../src/sim/api';
import { GameSimImpl } from '../../../../../src/sim';
import { dealDamage } from '../../../../../src/sim/combat/damage';
import { HF } from '../../../../../src/sim/combat/flags';
import type { Actor } from '../../../../../src/sim/core/entities';
import type { World } from '../../../../../src/sim/core/world';
import { nharosOf, type NharosState } from '../../../../../src/sim/regions/finsternis/nharos_state';
import { LEVEL, Recorder, arenaOf, loadout, mkRoom, put, setInput, spawn, sturdy, type RoomOpts } from './kit';

export interface Stage {
  sim: GameSimImpl;
  w: World;
  boss: Actor;
  def: BossDef;
  rec: Recorder;
  p: Actor[];
  /** Only this attack may start (null: none). Background attacks of Nharos stay quiet unless named. */
  force(id: string | null): void;
  until(what: () => boolean, limit: number, id?: string | null, each?: () => void): boolean;
  run(seconds: number, id?: string | null, each?: () => void): void;
  /** Player `i` wounds `e`; returns what the target lost. */
  hit(i: number, e: Actor, amount: number, armour?: boolean): number;
  said(text: string): number;
  /** State of this attack (0 = not running). */
  state(id: string): number;
  nh(): NharosState;
  /** Put a player on the point `deg` degrees and `r` metres around the centre. */
  around(i: number, deg: number, r: number): Actor;
}
export interface StageOpts extends RoomOpts {
  flags?: string[];
}
export function stage(bossId: string, players: number, hp = 1, opts: StageOpts = {}): Stage {
  const layout = arenaOf(bossId);
  const team = (['vernichter', 'arkanistin'] as const).slice(0, players).map((c) => ({ ...loadout(c), soulAct: 'seelenstoss' }));
  const sim = mkRoom(team, layout, { level: LEVEL[bossId], downed: 'coop', ...opts });
  const w = sim.world;
  if (opts.flags) w.campaign = { ...w.campaign, flags: opts.flags } as CampaignView;
  const p = Array.from({ length: players }, (_, i) => sturdy(sim, i));
  const boss = spawn(w, bossId, layout.tags.boss.x, layout.tags.boss.y);
  const def = boss.enemyDef as BossDef;
  const rec = new Recorder(sim);
  boss.hp = boss.maxHp * hp;
  const c = layout.tags.center;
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
      const k = id ? idx(id) : -1;
      for (const e of w.actors) {
        if (!e.alive || !e.ai || e.passive || !e.enemyDef) continue;
        const same = e.enemyDef === def;
        for (let i = 0; i < e.ai.cds.length; i++) if (!same || i !== k) e.ai.cds[i] = 9;
        if (same && k >= 0 && e.ai.state === 0) e.ai.cds[k] = 0;
      }
      const n = nharosOf(w);
      if (!n || n.bossId !== boss.id) return;
      for (let i = 0; i < n.cds.length; i++) if (i !== k) n.cds[i] = 9;
      if (k >= 0 && n.cds[k] > 1 && n.cds[k] < 40 && !fired.has(k)) (n.cds[k] = 0), fired.add(k);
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
    run(seconds, id = null, each) {
      rec.run(seconds, () => {
        s.force(id);
        each?.();
      });
    },
    hit(i, e, amount, armour = false) {
      const before = e.hp;
      dealDamage(w, p[i], e, amount, 0, HF.NoCrit | HF.NoScale | HF.NoReact | (armour ? 0 : HF.True), 'test', null);
      return before - e.hp;
    },
    said: (text) => rec.events.filter((e) => (e.t === 'announce' || e.t === 'float') && e.text === text).length,
    state: (id) => (boss.ai!.state !== 0 && boss.ai!.atkIdx === idx(id) ? boss.ai!.state : 0),
    nh: () => nharosOf(w)!,
    around: (i, deg, r) => put(sim, i, c.x + Math.cos((deg * Math.PI) / 180) * r, c.y + Math.sin((deg * Math.PI) / 180) * r),
  };
  /** A background attack is set off once per name; after that its own cooldown runs. */
  const fired = new Set<number>();
  for (let i = 0; i < players; i++) setInput(sim, i, 0, 0, 0);
  return s;
}
