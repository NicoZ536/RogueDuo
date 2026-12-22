/** Boss mechanics of the Frostkrone in the real arenas: what they do together and what replaces the partner alone. */
import { describe, expect, it } from 'vitest';
import type { BossDef } from '../../../../../src/data/types';
import { Btn, Tile } from '../../../../../src/sim/api';
import type { GameSimImpl } from '../../../../../src/sim';
import type { Actor } from '../../../../../src/sim/core/entities';
import { enrageBoss, mechState } from '../../../../../src/sim/bosses/framework';
import { damageProp, dealDamage, killActor } from '../../../../../src/sim/combat/damage';
import { HF } from '../../../../../src/sim/combat/flags';
import { TWIN, WY_BLIND, WY_CIRCLE, WY_LANDED } from '../../../../../src/sim/regions/frostkrone/wyrm';
import { RINGS, SONG_BROKEN, SONG_SING, SONG_WAIT } from '../../../../../src/sim/regions/frostkrone/ylvara';
import { fireTask } from '../../../../../src/sim/regions/frostkrone/fires';
import { BLOCK, imprisoned, prisonLog } from '../../../../../src/sim/regions/frostkrone/prison';
import { raiseProp } from '../../../../../src/sim/regions/frostkrone/props';
import { FREEZE_ALL, FREEZE_MIDDLE, FREEZE_OFF, FREEZE_OUTER, addCold, coldOf, fkRoom, isLit } from '../../../../../src/sim/regions/frostkrone/room';
import { Recorder, arenaOf, loadout, mkRoom, put, setInput, spawn, sturdy, type RoomOpts } from './kit';
import { applyStatusId, hasStatus } from '../../../../../src/sim/combat/status';

const WYRM = 'fk_mb_frostwyrm';
const TJARK = 'fk_mb_eisgardist';
const YLVARA = 'boss_ylvara';
interface Stage {
  sim: GameSimImpl;
  boss: Actor;
  def: BossDef;
  rec: Recorder;
  p: Actor[];
  /** Only this attack may start (null: none). */
  force(id: string | null): void;
  until(what: () => boolean, limit: number, each?: () => void): boolean;
  texts(): string[];
}
function stage(bossId: string, players: number, hp = 1, opts: RoomOpts = {}): Stage {
  const layout = arenaOf(bossId);
  const sim = mkRoom((['vernichter', 'arkanistin'] as const).slice(0, players).map((c) => loadout(c)), layout, { level: 26, downed: 'coop', ...opts });
  const p = Array.from({ length: players }, (_, i) => sturdy(sim, i));
  const boss = spawn(sim.world, bossId, layout.tags.boss.x, layout.tags.boss.y);
  const def = boss.enemyDef as BossDef;
  const rec = new Recorder(sim);
  boss.hp = boss.maxHp * hp;
  const s: Stage = {
    sim,
    boss,
    def,
    rec,
    p,
    force(id) {
      const ai = boss.ai!;
      const idx = id ? def.attacks.findIndex((a) => a.id === id) : -1;
      if (id && idx < 0) throw new Error(id);
      for (let i = 0; i < ai.cds.length; i++) if (i !== idx) ai.cds[i] = 9;
      if (idx >= 0 && ai.state === 0) ai.cds[idx] = 0;
    },
    until(what, limit, each) {
      for (let i = 0; i < limit * 60; i++) {
        if (what()) return true;
        rec.run(1 / 60, each ?? (() => s.force(null)));
      }
      return what();
    },
    texts: () => rec.events.flatMap((e) => (e.t === 'announce' || e.t === 'float' ? [e.text] : [])),
  };
  return s;
}
/** Player i stands at bowl n and lights it. */
function light(s: Stage, i: number, n: number): void {
  const b = fkRoom(s.sim.world).braziers[n]!;
  const c = s.sim.world.layout.tags.center;
  const d = Math.hypot(c.x - b.x, c.y - b.y);
  put(s.sim, i, b.x + ((c.x - b.x) / d) * 1.2, b.y + ((c.y - b.y) / d) * 1.2);
  setInput(s.sim, i, 0, 0, Btn.Interact);
}
const still = (s: Stage): void => s.p.forEach((_, i) => setInput(s.sim, i, 0, 0, 0));
const lost = (s: Stage, i: number, from = 0): number => s.rec.damage.filter((d) => d.target === s.p[i].id && d.t >= from).reduce((n, d) => n + d.amount, 0);

describe('Frostwyrm: the storm', () => {
  const inStorm = (players: number, opts: RoomOpts = {}): Stage => {
    const s = stage(WYRM, players, 0.5, opts);
    expect(s.until(() => mechState(s.boss, TWIN).step === WY_CIRCLE, 15)).toBe(true);
    return s;
  };
  it('he is out of reach while he circles, the bowls are out and the storm blows', () => {
    const s = inStorm(2);
    const r = fkRoom(s.sim.world);
    expect(isLit(r, 0) || isLit(r, 1)).toBe(false);
    expect(s.sim.world.layout.weather).toBe('blizzard');
    s.rec.run(1, () => s.force(null));
    const hp = s.boss.hp;
    dealDamage(s.sim.world, s.p[0], s.boss, 5000, 0, HF.Melee, null, null);
    expect(s.boss.hp).toBe(hp);
  });
  it('co-op: one bowl dies down after its window, both together bring him down blinded', () => {
    const s = inStorm(2);
    const r = fkRoom(s.sim.world);
    light(s, 0, 0);
    expect(s.until(() => isLit(r, 0), 3)).toBe(true);
    still(s);
    // alone the flame does not last and nobody echoes it
    expect(s.until(() => !isLit(r, 0), 4)).toBe(true);
    expect(isLit(r, 1) || fireTask(s.sim.world).solved).toBe(false);
    expect(s.texts()).not.toContain('Seelenecho');
    light(s, 0, 0);
    light(s, 1, 1);
    // (the storm blows people off their feet: both hold their ground)
    const hold = (): void => {
      light(s, 0, 0);
      light(s, 1, 1);
      s.force(null);
    };
    expect(s.until(() => mechState(s.boss, TWIN).step === WY_BLIND, 6, hold)).toBe(true);
    still(s);
    expect(s.texts()).toContain('Geblendet!');
    const c = s.sim.world.layout.tags.center;
    expect(Math.hypot(s.boss.x - c.x, s.boss.y - c.y)).toBeLessThan(0.5);
    // the impact was marked
    expect(s.rec.teles.some((t) => t.shape.k === 'circle' && t.shape.r === 4 && Math.hypot(t.x - c.x, t.y - c.y) < 0.1)).toBe(true);
    const hp = s.boss.hp;
    dealDamage(s.sim.world, s.p[0], s.boss, 5000, 0, HF.Melee | HF.NoCrit, null, null);
    expect(s.boss.hp).toBeLessThan(hp);
    // blinded he does not act, then the storm goes on
    const t0 = s.sim.time;
    s.rec.run(6, () => s.force(s.def.attacks[0].id));
    expect(s.boss.ai!.state).toBe(0);
    expect(s.until(() => mechState(s.boss, TWIN).step === WY_CIRCLE, 12)).toBe(true);
    expect(s.sim.time - t0).toBeGreaterThan(7);
  });
  it('alone: the soul echo lights the second bowl', () => {
    const s = inStorm(1);
    light(s, 0, 1);
    expect(s.until(() => mechState(s.boss, TWIN).step === WY_BLIND, 8)).toBe(true);
    expect(s.texts()).toContain('Seelenecho');
  });
  it('with the partner on the ground the echo helps as well', () => {
    const s = inStorm(2);
    s.p[1].invulnT = 0;
    dealDamage(s.sim.world, null, s.p[1], 1e9, 0, HF.Unavoidable | HF.True, null, null);
    expect(s.p[1].downed).toBe(true);
    light(s, 0, 0);
    expect(s.until(() => mechState(s.boss, TWIN).step === WY_BLIND, 8)).toBe(true);
  });
  it('without the bowls he lands by himself after a while: no dead end', () => {
    const s = inStorm(2);
    const t = s.sim.time;
    expect(s.until(() => mechState(s.boss, TWIN).step === WY_LANDED, 32)).toBe(true);
    expect(s.sim.time - t).toBeLessThan(28);
    expect(s.boss.flying).toBe(false);
  });
  it('a blow breaks the hold on a bowl', () => {
    const s = inStorm(2);
    const r = fkRoom(s.sim.world);
    light(s, 0, 0);
    s.rec.run(0.6, () => s.force(null));
    expect(s.sim.world.players[0]!.interactHold).toBeGreaterThan(0.2);
    s.p[0].invulnT = 0;
    dealDamage(s.sim.world, s.boss, s.p[0], 100, 0, HF.Unavoidable, null, null);
    s.rec.run(2 / 60, () => s.force(null));
    expect(s.sim.world.players[0]!.interactHold).toBeLessThan(0.1);
    expect(isLit(r, 0)).toBe(false);
  });
});

describe('Ewige Finsternis: the order of the bowls', () => {
  it('the wrong verse first puts both out and chills; the right order works, alone and together', () => {
    for (const players of [1, 2]) {
      const s = stage(YLVARA, players, 0.55, { ngPlus: true, difficulty: 'ewige_finsternis' });
      const w = s.sim.world;
      const r = fkRoom(w);
      expect(s.until(() => mechState(s.boss, TWIN).step === SONG_SING, 20)).toBe(true);
      const t = fireTask(w);
      expect(t.first).toBeGreaterThanOrEqual(0);
      expect(s.texts().some((x) => /^I im .* – II im /.test(x))).toBe(true);
      r.cold[0] = 10;
      light(s, 0, t.second);
      expect(s.until(() => s.texts().includes('Falsche Reihenfolge'), 4)).toBe(true);
      expect(isLit(r, t.second)).toBe(false);
      expect(coldOf(w, 0)).toBeGreaterThanOrEqual(30);
      still(s);
      light(s, 0, t.first);
      if (players === 2) {
        expect(s.until(() => isLit(r, t.first), 4)).toBe(true);
        light(s, 1, t.second);
      }
      expect(s.until(() => mechState(s.boss, TWIN).step === SONG_BROKEN, 8)).toBe(true);
    }
  });
});

describe('Ylvara: the lullaby', () => {
  const singing = (players: number, opts: RoomOpts = {}): Stage => {
    const s = stage(YLVARA, players, 0.55, opts);
    expect(s.until(() => mechState(s.boss, TWIN).step === SONG_SING, 20)).toBe(true);
    return s;
  };
  it('the cold rises faster while she sings', () => {
    const s = singing(2);
    expect(fkRoom(s.sim.world).coldSong).toBeGreaterThan(2);
  });
  it('co-op: neighbouring bowls do nothing, opposite ones break the song and thaw both', () => {
    const s = singing(2);
    const w = s.sim.world;
    const r = fkRoom(w);
    light(s, 0, 0);
    light(s, 1, 1);
    expect(s.until(() => isLit(r, 0) && isLit(r, 1), 4)).toBe(true);
    s.rec.run(0.5, () => s.force(null));
    expect(mechState(s.boss, TWIN).step).toBe(SONG_SING);
    still(s);
    expect(s.until(() => !isLit(r, 0) && !isLit(r, 1), 5)).toBe(true);
    light(s, 0, 0);
    light(s, 1, 2);
    r.cold[0] = r.cold[1] = 60;
    expect(s.until(() => mechState(s.boss, TWIN).step === SONG_BROKEN, 4)).toBe(true);
    expect(coldOf(w, 0)).toBeLessThan(45);
    expect(coldOf(w, 1)).toBeLessThan(45);
    expect(r.coldSong).toBe(1);
    expect(s.texts()).toContain('Das Lied bricht ab');
    // dazed: she does nothing for the announced time
    s.rec.run(5, () => s.force('ylvara_eislanze'));
    expect(s.boss.ai!.state).toBe(0);
  });
  it('alone: one bowl and its echo are enough', () => {
    const s = singing(1);
    light(s, 0, 3);
    expect(s.until(() => mechState(s.boss, TWIN).step === SONG_BROKEN, 6)).toBe(true);
  });
  it('unbroken it ends in a marked wave that can be survived, and the fight goes on', () => {
    const s = singing(2);
    const c = s.sim.world.layout.tags.center;
    s.p.forEach((_, i) => put(s.sim, i, c.x + (i ? 4 : -4), c.y + 5));
    expect(s.until(() => mechState(s.boss, TWIN).step === SONG_WAIT, 25)).toBe(true);
    const t = s.sim.time;
    s.rec.run(3, () => s.force(null));
    expect(s.texts()).toContain('Der Schlusston!');
    const hits = s.rec.damage.filter((d) => d.source === s.boss.id && d.t >= t);
    expect(hits.length).toBe(2);
    for (const d of hits) expect(s.rec.announced(d, 0.6, 1)).toBe(true);
    expect(s.boss.alive).toBe(true);
  });
  it('a ring caught by a barrier leaves neither damage nor chill', () => {
    for (const shielded of [true, false]) {
      const s = stage(YLVARA, 1);
      const w = s.sim.world;
      const c = w.layout.tags.center;
      let chilled = false;
      s.rec.run(10, () => {
        s.force('ylvara_frostring');
        fkRoom(w).cold[0] = 0;
        put(s.sim, 0, c.x, c.y + 7);
        if (shielded) applyStatusId(w, s.p[0], 'barrier', 1);
        chilled ||= hasStatus(s.p[0], 'chill');
      });
      const hits = s.rec.damage.filter((d) => d.source === s.boss.id && !d.dot && !d.inZone).length;
      expect(hits > 0).toBe(!shielded);
      expect(chilled).toBe(!shielded);
    }
  });
  it('from Albtraum on one bowl stays frozen; the other pair still works', () => {
    const s = singing(2, { difficulty: 'albtraum' });
    const r = fkRoom(s.sim.world);
    expect(r.relightAt[0]).toBe(Infinity);
    light(s, 0, 1);
    light(s, 1, 3);
    expect(s.until(() => mechState(s.boss, TWIN).step === SONG_BROKEN, 6)).toBe(true);
  });
});

describe('ice prison', () => {
  const caught = (players: number, bossId = TJARK): { s: Stage; v: number } => {
    const s = stage(bossId, players, bossId === TJARK ? 0.4 : 0.5);
    const c = s.sim.world.layout.tags.center;
    s.p.forEach((_, i) => put(s.sim, i, c.x + (i ? 5 : -5), c.y + 5));
    const id = bossId === TJARK ? 'fk_eisgardist_eisgefaengnis' : 'ylvara_eisgefaengnis';
    let v = -1;
    expect(
      s.until(
        () => (v = s.p.findIndex((q) => imprisoned(s.sim.world, q.id))) >= 0,
        25,
        () => s.force(id),
      ),
    ).toBe(true);
    // the closing circle was shown
    expect(s.rec.teles.some((t) => t.shape.k === 'circle' && Math.abs(t.shape.r - 1.6) < 0.01 && t.t < s.sim.time - 0.9)).toBe(true);
    s.rec.damage.length = 0;
    return { s, v };
  };
  const block = (s: Stage): Actor => s.sim.world.actors.find((a) => a.alive && a.enemyDef?.id === BLOCK)!;
  it('co-op: the prisoner cannot get out alone, the partner breaks the block with his weapon', () => {
    const { s, v } = caught(2);
    const w = s.sim.world;
    const { x, y } = s.p[v];
    for (let i = 0; i < 90; i++) {
      setInput(s.sim, v, 1, 0, i % 12 < 3 ? Btn.Dash : 0);
      s.rec.run(1 / 60, () => s.force(null));
    }
    expect(imprisoned(w, s.p[v].id)).toBe(true);
    expect(Math.hypot(s.p[v].x - x, s.p[v].y - y)).toBeLessThan(0.01);
    const b = block(s);
    put(s.sim, 1 - v, x + 1.9, y, Math.PI);
    const hp = b.hp;
    s.sim.setInput(1 - v, { seq: 90000, mx: 0, my: 0, buttons: Btn.Attack, ax: -1, ay: 0 });
    expect(s.until(() => b.hp < hp, 2)).toBe(true);
    dealDamage(w, s.p[1 - v], b, b.maxHp, 0, HF.Melee, null, null);
    s.rec.run(2 / 60, () => s.force(null));
    expect(imprisoned(w, s.p[v].id)).toBe(false);
    expect(prisonLog(w)).toMatchObject({ caught: 1, freed: 1, escaped: 0, expired: 0 });
    expect(s.p[v].invulnT).toBeGreaterThan(0.4);
    expect(lost(s, v)).toBe(0);
  });
  it('what the prisoner himself left behind does not free him', () => {
    const { s, v } = caught(2);
    const w = s.sim.world;
    const b = block(s);
    dealDamage(w, s.p[v], b, b.maxHp * 0.4, 0, HF.Spell | HF.NoCrit, null, null);
    expect(b.hp).toBeCloseTo(b.maxHp, 3);
    dealDamage(w, s.p[v], b, b.maxHp * 3, 0, HF.Spell | HF.NoCrit, null, null);
    s.rec.run(0.1, () => s.force(null));
    expect(imprisoned(w, s.p[v].id)).toBe(true);
    expect(block(s)).toBeTruthy();
    dealDamage(w, s.p[1 - v], block(s), b.maxHp * 3, 0, HF.Melee, null, null);
    s.rec.run(0.1, () => s.force(null));
    expect(prisonLog(w).freed).toBe(1);
  });
  it('fire melts the block twice as fast', () => {
    const { s, v } = caught(2);
    const b = block(s);
    b.maxHp = b.hp = 1e6;
    const hit = (dt: number): number => {
      const hp = b.hp;
      dealDamage(s.sim.world, s.p[1 - v], b, 1000, dt, HF.Spell | HF.NoCrit | HF.NoReact, null, null);
      return hp - b.hp;
    };
    const plain = hit(3);
    const fire = hit(1);
    expect(fire / plain).toBeGreaterThan(1.5);
  });
  it('unbroken it bursts after its time: damage, cold, but nobody stays locked in', () => {
    const { s, v } = caught(2, YLVARA);
    const w = s.sim.world;
    fkRoom(w).cold[v] = 0;
    expect(s.until(() => !imprisoned(w, s.p[v].id), 7)).toBe(true);
    s.rec.run(0.1, () => s.force(null));
    expect(prisonLog(w).expired).toBe(1);
    expect(lost(s, v)).toBeGreaterThan(0);
    expect(coldOf(w, v)).toBeGreaterThan(25);
  });
  it('alone: three dodges break out at the price of a fifth of the life, never deadly', () => {
    const { s } = caught(1);
    const w = s.sim.world;
    const a = s.p[0];
    a.hp = a.maxHp * 0.1;
    let n = 0;
    expect(
      s.until(
        () => !imprisoned(w, a.id),
        3,
        () => {
          setInput(s.sim, 0, 0, 0, n++ % 12 < 3 ? Btn.Dash : 0);
          s.force(null);
        },
      ),
    ).toBe(true);
    expect(prisonLog(w).escaped).toBe(1);
    expect(a.alive && !a.downed).toBe(true);
    expect(a.hp).toBeGreaterThanOrEqual(1);
    expect(a.hp).toBeLessThan(a.maxHp * 0.05);
  });
  it('it opens when the boss falls', () => {
    const { s, v } = caught(2);
    s.boss.invulnT = 0;
    killActor(s.sim.world, s.boss, s.p[1 - v]);
    s.rec.run(0.1);
    expect(imprisoned(s.sim.world, s.p[v].id)).toBe(false);
    expect(s.sim.world.actors.some((a) => a.alive && a.enemyDef?.id === BLOCK)).toBe(false);
  });
});

describe('Tjark: shield and guard', () => {
  const hitFrom = (s: Stage, ang: number): number => {
    s.boss.facing = 0;
    put(s.sim, 0, s.boss.x + Math.cos(ang) * 2.5, s.boss.y + Math.sin(ang) * 2.5);
    const hp = s.boss.hp;
    s.boss.invulnT = 0;
    dealDamage(s.sim.world, s.p[0], s.boss, 1000, 0, HF.Melee | HF.NoCrit, null, null);
    return hp - s.boss.hp;
  };
  it('the front halves blows, the back takes half again as much, while he acts the front is open', () => {
    const s = stage(TJARK, 1);
    s.rec.run(2, () => s.force(null));
    s.boss.maxHp = s.boss.hp = 1e7;
    s.boss.ai!.phase = 0;
    const side = hitFrom(s, Math.PI / 2);
    const front = hitFrom(s, 0);
    const back = hitFrom(s, Math.PI);
    expect(front / side).toBeCloseTo(0.5, 1);
    expect(back / side).toBeCloseTo(1.5, 1);
    expect(s.until(() => s.boss.ai!.state !== 0, 5, () => s.force(s.def.phases[0].attacks[0]))).toBe(true);
    s.rec.run(1 / 60, () => s.force(null));
    expect(hitFrom(s, 0) / side).toBeCloseTo(1, 1);
  });
  it('he salutes first: nobody is struck, nothing starts', () => {
    const s = stage(TJARK, 2);
    s.rec.run(0.9);
    expect(s.boss.ai!.state).toBe(0);
    expect(s.boss.invulnT).toBeGreaterThan(0);
  });
  it('phase 2 begins with the change of the guard', () => {
    const s = stage(TJARK, 2, 0.4);
    let first = '';
    s.until(
      () => first !== '',
      15,
      () => {
        const ai = s.boss.ai!;
        if (ai.phase === 1 && ai.state === 1 && ai.atkIdx >= 0) first = s.def.attacks[ai.atkIdx].id;
      },
    );
    expect(first).toBe('fk_eisgardist_garde_wecken');
    expect(s.until(() => s.sim.world.actors.some((a) => a.alive && a.spawnedBy === s.boss.id && a.enemyDef?.id !== BLOCK), 6)).toBe(true);
  });
});

describe('Ylvara: the breaking floor', () => {
  const pits = (s: Stage, inner: number, outer: number): number => {
    const l = s.sim.world.layout;
    const m = l.tags.center;
    let n = 0;
    let all = 0;
    for (let i = 0; i < l.tiles.length; i++) {
      const d = Math.hypot((i % l.w) + 0.5 - m.x, Math.floor(i / l.w) + 0.5 - m.y);
      if (d < inner + 0.6 || d > outer - 0.6 || l.tiles[i] === Tile.Wall || l.tiles[i] === Tile.Void) continue;
      all++;
      if (l.tiles[i] === Tile.Pit) n++;
    }
    return n / all;
  };
  it('both rings are announced, then fall; who stood there is hurt and put back inside, the middle holds', () => {
    for (const players of [1, 2]) {
      const s = stage(YLVARA, players, 0.2);
      const w = s.sim.world;
      const m = w.layout.tags.center;
      const out = (): boolean => s.rec.events.some((e) => e.t === 'env' && e.change === 'halle_ring_outer_broken');
      expect(s.until(() => s.texts().includes('Der Boden bricht!'), 25)).toBe(true);
      expect(out()).toBe(false);
      put(s.sim, 0, m.x + 14.5, m.y);
      s.rec.damage.length = 0;
      const t = s.sim.time;
      expect(s.until(out, 8)).toBe(true);
      expect(s.sim.time - t).toBeGreaterThan(1.5);
      s.rec.run(0.1, () => s.force(null));
      expect(pits(s, RINGS.middle, RINGS.outer)).toBeGreaterThan(0.8);
      expect(pits(s, 0, RINGS.middle)).toBe(0);
      expect(lost(s, 0)).toBeGreaterThan(s.p[0].maxHp * 0.1);
      expect(Math.hypot(s.p[0].x - m.x, s.p[0].y - m.y)).toBeLessThan(RINGS.middle);
      expect(fkRoom(w).freeze).toBe(FREEZE_MIDDLE);
      put(s.sim, 0, m.x + 3, m.y + 5);
      if (s.p[1]) put(s.sim, 1, m.x - 3, m.y + 5);
      const mid = (): boolean => s.rec.events.some((e) => e.t === 'env' && e.change === 'halle_ring_middle_broken');
      s.boss.hp = s.boss.maxHp * 0.1;
      expect(s.until(mid, 15)).toBe(true);
      expect(pits(s, RINGS.inner, RINGS.middle)).toBeGreaterThan(0.8);
      expect(pits(s, 0, RINGS.inner)).toBe(0);
      // she herself still stands on something, and so does everybody else
      for (const a of [...s.p, s.boss]) expect(Math.hypot(a.x - m.x, a.y - m.y)).toBeLessThan(RINGS.inner + 1.5);
    }
  });
});

describe('Ylvara: hall and coffin', () => {
  it('nothing harms the coffin, and no weapon aims at it', () => {
    const s = stage(YLVARA, 2);
    const w = s.sim.world;
    const o = w.layout.tags.coffin;
    const coffin = w.layout.props.find((p) => p.def === 'fk_ice_coffin')!;
    expect(coffin).toBeTruthy();
    s.boss.x = o.x + 9;
    put(s.sim, 0, o.x - 3, o.y, 0);
    s.rec.run(4, () => {
      s.sim.setInput(0, { seq: Math.round(s.sim.time * 60) + 50000, mx: 0, my: 0, buttons: Btn.Attack, ax: 1, ay: 0 });
      s.force(null);
    });
    expect(coffin.ent === 0 || !w.deadProps.has(coffin.ent)).toBe(true);
    expect(w.props.some((p) => p.active && p.def.id === 'fk_ice_coffin' && !p.passive)).toBe(false);
  });
  it('the hall changes with her: calm, song, storm, and silence after the end', () => {
    const s = stage(YLVARA, 2);
    const w = s.sim.world;
    const r = fkRoom(w);
    s.rec.run(0.2, () => s.force(null));
    expect(w.layout.weather).toBe('snow_still');
    expect(r.freeze).toBe(FREEZE_OFF);
    expect([0, 1, 2, 3].every((i) => isLit(r, i))).toBe(true);
    s.boss.hp = s.boss.maxHp * 0.55;
    s.rec.run(1, () => s.force(null));
    expect(r.icicles).toBe(false);
    s.boss.hp = s.boss.maxHp * 0.24;
    expect(s.until(() => w.layout.weather === 'blizzard', 8)).toBe(true);
    expect(r.icicles).toBe(true);
    expect(r.freeze).toBe(FREEZE_OUTER);
    s.boss.invulnT = 0;
    killActor(w, s.boss, s.p[0]);
    s.rec.run(0.2);
    expect(r.icicles || r.gusts || r.coldState > 0).toBe(false);
    expect(r.freeze).toBe(FREEZE_OFF);
    expect(s.rec.events.some((e) => e.t === 'env' && e.change === 'halle_nachklang')).toBe(true);
    addCold(w, 0, -100);
    s.rec.damage.length = 0;
    s.rec.run(12);
    expect(s.rec.damage.filter((d) => d.target === s.p[0].id).length).toBe(0);
  });
  it('Tjark: the freeze fields of the gallery start with phase 2', () => {
    const s = stage(TJARK, 2);
    s.rec.run(0.2, () => s.force(null));
    expect(fkRoom(s.sim.world).freeze).toBe(FREEZE_OFF);
    s.boss.hp = s.boss.maxHp * 0.4;
    expect(s.until(() => fkRoom(s.sim.world).freeze === FREEZE_ALL, 8)).toBe(true);
  });
});

describe('Ylvara: the freezing gaze', () => {
  it('ice covers against it; when the cover breaks the beam is seen before it hurts', () => {
    const s = stage(YLVARA, 1, 0.6);
    const w = s.sim.world;
    const b = s.boss;
    s.force('ylvara_gefrierblick');
    s.rec.run(0.05);
    expect(s.until(() => b.ai!.state === 1, 8, () => s.force('ylvara_gefrierblick'))).toBe(true);
    // a block of ice between her and him, he stands still behind it
    const hold = (): void => void put(s.sim, 0, b.x + 8, b.y);
    const wall = raiseProp(w, 'fk_ice_wall', b.x + 4, b.y, Math.PI / 2, 1.4, 0)!;
    expect(wall).toBeTruthy();
    const mine = (): number => s.rec.damage.filter((d) => d.source === b.id && !d.dot).length;
    expect(s.until(() => b.ai!.state === 2, 4, hold)).toBe(true);
    s.rec.run(1.2, hold);
    expect(mine()).toBe(0);
    damageProp(w, wall, 1e6, null);
    const t0 = w.time;
    expect(s.until(() => mine() > 0, 2, hold)).toBe(true);
    expect(w.time - t0).toBeGreaterThan(0.19);
  });
  it('strikes the line that was drawn a beat earlier, however he runs', () => {
    const s = stage(YLVARA, 1, 0.6);
    const b = s.boss;
    s.force('ylvara_gefrierblick');
    expect(s.until(() => b.ai!.state === 1, 8, () => s.force('ylvara_gefrierblick'))).toBe(true);
    // round her at 8 m, first slower than she turns, then faster
    let ang = 0;
    const circle = (rate: number) => (): void => {
      ang += rate / 60;
      put(s.sim, 0, b.x + Math.cos(ang) * 8, b.y + Math.sin(ang) * 8);
    };
    expect(s.until(() => b.ai!.state === 2, 4, circle(0.4))).toBe(true);
    s.rec.damage.length = 0;
    s.rec.run(3, circle(0.4));
    s.rec.run(3, circle(0.7));
    const hits = s.rec.damage.filter((d) => d.source === b.id && !d.dot);
    expect(hits.length).toBeGreaterThan(3);
    // his own radius (0.4 m) and next to nothing else
    expect(hits.filter((d) => !s.rec.announced(d, 0.45, 0.2, 0.05)).map((d) => d.t.toFixed(2))).toEqual([]);
  });
});

describe('enrage', () => {
  for (const id of [WYRM, TJARK, YLVARA]) {
    it(`${id}: late, announced, and from then on harder without an instant kill`, () => {
      const s = stage(id, 2);
      s.rec.run(2, () => s.force(null));
      const before = s.boss.ai!.phase;
      enrageBoss(s.sim.world, s.boss, s.def);
      s.rec.run(3, () => s.force(null));
      expect(s.boss.ai!.phase).toBe(before);
      expect(s.rec.events.some((e) => e.t === 'announce')).toBe(true);
      for (const p of s.p) expect(p.downed).toBe(false);
      if (id === YLVARA) expect(fkRoom(s.sim.world).coldRage).toBeGreaterThan(1);
    });
  }
});
