/** Rules of the ground in the Finsternis: corruption, eclipse, soul drain, the people who wait, lanterns, zone tags, modifiers. */
import { describe, expect, it } from 'vitest';
import { Btn, type HazardInst, type RoomLayout } from '../../../../../src/sim/api';
import type { GameSimImpl } from '../../../../../src/sim';
import { spawnZone } from '../../../../../src/sim/abilities/zones';
import { damageProp, dealDamage, killActor } from '../../../../../src/sim/combat/damage';
import { HF } from '../../../../../src/sim/combat/flags';
import { hasStatus, statusStacks } from '../../../../../src/sim/combat/status';
import { TEAM_ENEMY, TEAM_PLAYER, type Actor } from '../../../../../src/sim/core/entities';
import { getModifierScript } from '../../../../../src/sim/enemies/modifiers';
import { addLantern, fiRoom, inLight, snuff } from '../../../../../src/sim/regions/finsternis/room';
import { DB, Recorder, loadout, mkRoom, openRoom, put, setInput, spawn, sturdy } from './kit';

interface Lab {
  sim: GameSimImpl;
  rec: Recorder;
  p: Actor;
  q: Actor;
}
function lab(hazards: Partial<HazardInst>[], players = 1, edit?: (l: RoomLayout) => void): Lab {
  const l = openRoom(44, 30);
  l.scene = 'finsternis';
  hazards.forEach((h, i) => l.hazards.push({ id: i + 1, def: '', shape: 'circle', x: 22, y: 15, r: 0, ...h } as HazardInst));
  edit?.(l);
  const sim = mkRoom((['vernichter', 'arkanistin'] as const).slice(0, players).map((c) => loadout(c)), l, { level: 52, downed: 'coop' });
  for (let i = 0; i < players; i++) sturdy(sim, i);
  return { sim, rec: new Recorder(sim), p: sim.world.players[0]!.actor, q: sim.world.players[1]?.actor as Actor };
}
/** Something alive so that the room counts as a fight; it does nothing. */
function foe(sim: GameSimImpl, x = 4, y = 4, id = 'fi_schemen'): Actor {
  const e = spawn(sim.world, id, x, y);
  e.noAi = true;
  return e;
}
const POOL = { def: 'hz_corruption_pool', r: 2.5 };
const PULSE = { def: 'hz_eclipse_pulse', shape: 'rect' as const, r: 0 };
const ROW = { def: 'hz_hollow_queue', shape: 'rect' as const, r: 6, h: 0.5, dir: 0, rot: 0 };
const lamp = (x: number, y: number) => (l: RoomLayout) => void (l.tags.lantern1 = { x, y });

describe('hz_corruption_pool', () => {
  it('burns by share of health, never more than two stacks of soulrot, spares who stands outside', () => {
    const { sim, rec, p } = lab([POOL]);
    put(sim, 0, 22, 15);
    rec.run(4);
    const hits = rec.damage.filter((d) => d.target === p.id && !d.dot);
    expect(hits.length).toBeGreaterThanOrEqual(7);
    expect(hits[0].amount / p.maxHp).toBeGreaterThan(0.008);
    expect(hits[0].amount / p.maxHp).toBeLessThan(0.021);
    expect(statusStacks(p, 'soulrot')).toBe(2);
    const out = lab([POOL]);
    put(out.sim, 0, 26, 15);
    out.rec.run(3);
    expect(out.rec.damage).toEqual([]);
  });
  it('grows with every enemy that falls in it up to its limit, shrinks in the light until it is gone', () => {
    const { sim, rec, p } = lab([POOL]);
    put(sim, 0, 5, 25);
    const h = sim.world.hazards[0];
    const r: number[] = [h.inst.r];
    for (let k = 0; k < 7; k++) {
      killActor(sim.world, foe(sim, 22, 15), p);
      rec.run(0.1);
      r.push(h.inst.r);
    }
    expect(r[1]).toBeCloseTo(3, 1);
    expect(r[7]).toBe(5);
    killActor(sim.world, foe(sim, 40, 5), p);
    expect(h.inst.r).toBe(5);
    const lit = lab([POOL], 1, lamp(26, 15));
    put(lit.sim, 0, 22, 15);
    lit.rec.run(1);
    const small = lit.sim.world.hazards[0].inst.r;
    expect(small).toBeLessThan(2.3);
    lit.rec.run(4);
    expect(lit.sim.world.hazards[0].inst.r).toBe(0);
    const n = lit.rec.damage.filter((d) => !d.dot).length;
    lit.rec.run(2);
    expect(lit.rec.damage.filter((d) => !d.dot).length).toBe(n);
  });
});

describe('hz_eclipse_pulse', () => {
  /** Hits of the first pulse with the players at these places. */
  function pulse(at: [number, number][], edit?: (l: RoomLayout) => void, more?: (s: Lab) => void): { s: Lab; hit: boolean[]; warn: number } {
    const s = lab([PULSE], at.length, edit);
    foe(s.sim);
    let warned = 0;
    s.rec.run(17, () => {
      at.forEach(([x, y], i) => void put(s.sim, i, x, y));
      if (!warned && s.rec.teles.some((t) => t.shape.k === 'ring')) warned = s.sim.time;
      more?.(s);
    });
    const ids = s.sim.world.players.flatMap((q) => (q ? [q.actor.id] : []));
    const hits = s.rec.damage.filter((d) => ids.includes(d.target) && !d.dot);
    return { s, hit: ids.map((id) => hits.some((d) => d.target === id)), warn: hits.length > 0 ? hits[0].t - warned : 0 };
  }
  it('together: apart hits both after three seconds of warning, side by side nobody, one lantern saves who stands there', () => {
    const apart = pulse([[10, 15], [30, 15]]);
    expect(apart.hit).toEqual([true, true]);
    expect(apart.warn).toBeGreaterThan(2.8);
    expect(statusStacks(apart.s.p, 'voidtouched')).toBeGreaterThanOrEqual(1);
    expect(apart.s.rec.damage[0].amount / apart.s.p.maxHp).toBeLessThan(0.24);
    expect(pulse([[20, 15], [25, 15]]).hit).toEqual([false, false]);
    expect(pulse([[10, 15], [30, 15]], lamp(12, 15)).hit).toEqual([false, true]);
    expect(pulse([[20, 15], [30, 15]], undefined, (s) => void (s.sim.world.players[0]!.actor.invulnT = 0.2, s.sim.world.players[0]!.dashT = 0.2)).hit[0], 'a dash is no answer').toBe(true);
  });
  it('a partner on the ground does not count: beside him it strikes, beside the own echo it does not', () => {
    for (const [to, struck] of [[32, true], [21, false]] as const) {
      const s = lab([PULSE], 2);
      foe(s.sim);
      s.rec.run(17, () => {
        if (!s.q.downed) killActor(s.sim.world, s.q, null);
        put(s.sim, 1, 33, 15);
        put(s.sim, 0, s.rec.teles.some((t) => t.shape.k === 'ring') ? to : 20, 15);
      });
      expect(s.q.downed).toBe(true);
      expect(s.rec.damage.some((d) => d.target === s.p.id && !d.dot), `${to}`).toBe(struck);
    }
  });
  it('alone: the own soul echo counts, a lantern does, running off does not', () => {
    expect(pulse([[20, 15]]).hit, 'the echo stands where he stood').toEqual([false]);
    let gone = false;
    const away = lab([PULSE]);
    foe(away.sim);
    away.rec.run(17, () => {
      gone ||= away.rec.teles.some((t) => t.shape.k === 'ring');
      put(away.sim, 0, gone ? 34 : 10, 15);
    });
    expect(away.rec.events.some((e) => e.t === 'float' && e.text === 'Seelenecho')).toBe(true);
    expect(away.rec.damage.filter((d) => d.target === away.p.id).length).toBeGreaterThan(0);
  });
  it('rests in cleared rooms and comes again every 25 to 30 seconds', () => {
    const calm = lab([PULSE]);
    calm.sim.world.setPhase('cleared');
    calm.rec.run(40);
    expect(calm.rec.teles.length).toBe(0);
    const s = lab([PULSE]);
    foe(s.sim);
    s.rec.run(75, () => void put(s.sim, 0, 20, 15));
    const at = s.rec.teles.filter((t) => t.shape.k === 'ring').map((t) => t.t);
    expect(at.length).toBeGreaterThanOrEqual(2);
    for (let i = 1; i < at.length; i++) {
      expect(at[i] - at[i - 1]).toBeGreaterThan(27.5);
      expect(at[i] - at[i - 1]).toBeLessThan(33.5);
    }
  });
});

describe('hz_soul_drain', () => {
  it('takes five a second from each player inside and drives the enemies around it mad — without energy nothing', () => {
    const { sim, rec } = lab([{ def: 'hz_soul_drain', r: 4 }], 2);
    put(sim, 0, 22, 15);
    put(sim, 1, 23, 15);
    const near = foe(sim, 27, 15);
    const far = foe(sim, 4, 4);
    sim.world.soulEnergy = 60;
    rec.run(2);
    expect(60 - sim.world.soulEnergy).toBeGreaterThan(17);
    expect(60 - sim.world.soulEnergy).toBeLessThan(21);
    expect(hasStatus(near, 'enrage')).toBe(true);
    expect(hasStatus(far, 'enrage')).toBe(false);
    rec.run(6);
    expect(sim.world.soulEnergy).toBe(0);
    expect(hasStatus(near, 'enrage')).toBe(false);
  });
});

describe('hz_hollow_queue', () => {
  const shades = (s: Lab): Actor[] => s.sim.world.actors.filter((a) => a.alive && a.enemyDef?.id === 'fi_schemen');
  const strike = (s: Lab, x: number, y: number, tag: 'aoe' | 'single'): void => {
    const c = s.sim.world.players[0]!;
    c.cast.ab = { ...c.slots[0]!.ab!, tags: tag === 'aoe' ? ['aoe'] : ['melee'] } as never;
    c.cast.state = 2;
    const e = s.sim.world.props.filter((q) => q.active && q.def.id === 'fi_hollow_citizen').sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
    damageProp(s.sim.world, e, 100, s.p, 'physical');
    c.cast.state = 0;
    c.cast.ab = null;
  };
  it('stands in the way, takes no damage from single blows, gives three to five Schemen for an area hit, then rests', () => {
    const s = lab([ROW]);
    const q = fiRoom(s.sim.world).queues[0];
    expect(q.left).toBe(10);
    // a blow for one person passes through them
    strike(s, 22, 15, 'single');
    s.rec.run(1.2);
    expect(q.left).toBe(10);
    // they block the way
    put(s.sim, 0, 22, 12);
    s.rec.run(2, () => setInput(s.sim, 0, 0, 1));
    expect(s.p.y).toBeLessThan(14.6);
    setInput(s.sim, 0, 0, 0);
    strike(s, 22, 15, 'aoe');
    const lost = 10 - q.left;
    expect(lost).toBeGreaterThanOrEqual(3);
    expect(lost).toBeLessThanOrEqual(5);
    expect(shades(s).length).toBe(0);
    s.rec.run(1.5);
    expect(shades(s).length).toBe(lost);
    const xp = spawn(s.sim.world, 'fi_schemen', 5, 5).xp;
    expect(shades(s)[0].xp / xp).toBeCloseTo(0.5, 1);
    // the crowd is startled for four seconds
    strike(s, 18, 15, 'aoe');
    expect(q.left).toBe(10 - lost);
    s.rec.run(3);
    for (let k = 0; k < 6; k++) {
      strike(s, 20, 15, 'aoe');
      s.rec.run(4.2);
    }
    expect(q.left).toBe(2);
  });
  it('a dash into the line tears it, walking past does not; afterwards it closes up towards its head', () => {
    const s = lab([ROW]);
    const q = fiRoom(s.sim.world).queues[0];
    put(s.sim, 0, 20, 13);
    s.rec.run(1, () => setInput(s.sim, 0, 1, 0));
    expect(q.left).toBe(10);
    put(s.sim, 0, 22, 12);
    s.rec.run(0.3, () => setInput(s.sim, 0, 0, 1));
    s.rec.run(0.6, () => setInput(s.sim, 0, 0, 1, Btn.Dash));
    expect(q.left).toBeLessThan(10);
    put(s.sim, 0, 5, 5);
    setInput(s.sim, 0, 0, 0);
    s.rec.run(40);
    const x = q.who.flatMap((e, k) => (e ? [k] : []));
    expect(x).toEqual(Array.from({ length: q.left }, (_, k) => k));
  });
});

describe('hz_seal_fracture', () => {
  it('a golden line for two seconds, then it breaks open under whoever stands on it; more enemies, more cracks', () => {
    const run = (enemies: number): number => {
      const s = lab([{ def: 'hz_seal_fracture', shape: 'rect', r: 0 }]);
      for (let i = 0; i < enemies; i++) foe(s.sim, 4 + i, 4);
      let off = 0;
      s.rec.run(60, () => {
        const t = s.rec.teles[s.rec.teles.length - 1];
        // stand on every second line until it breaks
        if (t && s.sim.time < t.t + t.dur && s.rec.teles.length % 2 === 0 && t.shape.k === 'rect') put(s.sim, 0, t.x + Math.cos(t.dir) * t.shape.len * 0.5, t.y + Math.sin(t.dir) * t.shape.len * 0.5);
        else if (t && s.sim.time < t.t + t.dur && t.shape.k === 'rect') {
          const y = t.y + Math.sin(t.dir) * 7 > 15 ? 3 : 27;
          put(s.sim, 0, 40, y);
          off++;
        }
      });
      expect(off).toBeGreaterThan(0);
      const hits = s.rec.damage.filter((d) => d.target === s.p.id);
      expect(hits.length).toBeGreaterThan(0);
      for (const d of hits) {
        expect(d.amount / s.p.maxHp).toBeLessThan(0.17);
        expect(s.rec.teles.some((t) => t.shape.k === 'rect' && Math.abs(d.t - t.t - 2) < 0.1)).toBe(true);
      }
      return s.rec.teles.length;
    };
    expect(run(10)).toBeGreaterThan(run(1));
  });
});

describe('lanterns', () => {
  it('a dead one is lit by holding the interaction beside it; a blow breaks the hold', () => {
    const s = lab([], 1, lamp(22, 15));
    s.rec.run(0.1);
    expect(inLight(s.sim.world, 27, 15)).toBe(true);
    snuff(s.sim.world, 0);
    expect(inLight(s.sim.world, 27, 15)).toBe(false);
    put(s.sim, 0, 22, 16.2);
    s.rec.run(1, () => setInput(s.sim, 0, 0, 0, Btn.Interact));
    expect(fiRoom(s.sim.world).lanterns[0].it.on).toBe(false);
    dealDamage(s.sim.world, null, s.p, 5, 0, HF.True | HF.Unavoidable, null, null);
    s.rec.run(1, () => setInput(s.sim, 0, 0, 0, Btn.Interact));
    expect(fiRoom(s.sim.world).lanterns[0].it.on).toBe(false);
    s.rec.run(0.8, () => setInput(s.sim, 0, 0, 0, Btn.Interact));
    expect(fiRoom(s.sim.world).lanterns[0].it.on).toBe(true);
    expect(inLight(s.sim.world, 27, 15)).toBe(true);
  });
  it('fi_own_light: who carries it is a light of four metres', () => {
    const s = lab([], 2);
    put(s.sim, 0, 20, 15);
    s.rec.run(0.1);
    expect(inLight(s.sim.world, 23, 15)).toBe(false);
    const b = s.sim.world.players[0]!.build;
    const has = b.hasFlag.bind(b);
    b.hasFlag = (f: string) => f === 'fi_own_light' || has(f);
    expect(inLight(s.sim.world, 23, 15)).toBe(true);
    expect(inLight(s.sim.world, 25, 15)).toBe(false);
    expect(JSON.stringify(DB.boons.get('boon_fi_eigenes_licht'))).toContain('fi_own_light');
  });
});

describe('zone tags', () => {
  const zone = (s: Lab, id: string, x: number, y: number) => {
    const z = spawnZone(s.sim.world, DB.zones.get(id), foe(s.sim, 3, 26), x, y);
    z.team = TEAM_ENEMY;
    return z;
  };
  it('corruption: shrinks in the light, grows with the fallen', () => {
    const s = lab([], 1, lamp(10, 15));
    put(s.sim, 0, 40, 27);
    s.rec.run(0.1);
    const dark = zone(s, 'fi_verderbnis', 30, 15);
    const lit = zone(s, 'fi_verderbnis', 12, 15);
    s.rec.run(1);
    expect(dark.radius).toBeCloseTo(2.2, 2);
    expect(lit.radius).toBeLessThan(1.95);
    killActor(s.sim.world, foe(s.sim, 30, 15), s.p);
    expect(dark.radius).toBeCloseTo(2.7, 1);
    s.rec.run(3);
    expect(lit.active).toBe(false);
  });
  it('obstacle: nobody walks through a chain, nobody is locked inside; the wall of darkness also stops shots', () => {
    const s = lab([]);
    const z = zone(s, 'fi_finsterniswand', 22, 15);
    z.dir = Math.PI / 2;
    put(s.sim, 0, 22.3, 15);
    s.rec.run(0.1);
    expect(s.p.x).toBeGreaterThan(23.2);
    s.rec.run(3, () => setInput(s.sim, 0, -1, 0));
    expect(s.p.x).toBeGreaterThan(23);
    const q = s.sim.world.spawnProjectile();
    Object.assign(q, { x: 30, y: 15, vx: -14, vy: 0, dir: Math.PI, speed: 14, radius: 0.2, life: 3, team: TEAM_PLAYER, ownerId: s.p.id, ownerPlayer: 0, amount: 1, active: true, hitsWalls: true });
    let least = 99;
    s.rec.run(1.5, () => {
      if (q.active) least = Math.min(least, q.x);
    });
    expect(least).toBeGreaterThan(22);
  });
  it('quicksand: pulls towards its middle', () => {
    const s = lab([]);
    zone(s, 'fi_echo_treibsand', 22, 15);
    put(s.sim, 0, 25, 15);
    s.rec.run(1);
    expect(s.p.x).toBeLessThan(24);
  });
});

describe('props', () => {
  it('a corona shard gives ten soul energy, a growth leaves corruption behind', () => {
    const s = lab([], 1, (l) => {
      for (const [def, x] of [['fi_corona_shard', 15], ['fi_void_growth', 30]] as const) l.props.push({ def, x, y: 15, rot: 0, scale: 1, variant: 0, ent: 0 });
    });
    put(s.sim, 0, 4, 26);
    s.sim.world.soulEnergy = 10;
    const prop = (id: string) => s.sim.world.props.find((p) => p.active && p.def.id === id)!;
    damageProp(s.sim.world, prop('fi_corona_shard'), 1e6, s.p, 'physical');
    s.rec.run(0.1);
    expect(s.sim.world.soulEnergy).toBeGreaterThanOrEqual(19.9);
    damageProp(s.sim.world, prop('fi_void_growth'), 1e6, s.p, 'physical');
    s.rec.run(0.5);
    const z = s.sim.world.zones.find((q) => q.active && q.def.id === 'fi_verderbnis_rest')!;
    expect(z.radius).toBe(2);
    put(s.sim, 0, 30, 15);
    s.rec.run(2);
    expect(s.rec.damage.some((d) => d.target === s.p.id)).toBe(true);
  });
});

describe('modifiers', () => {
  const script = (id: string) => ({ def: DB.modifiers.get(id), run: getModifierScript(DB.modifiers.get(id).script!)! });
  it('Tiefe Sonne: the pulse also comes elsewhere, with a lantern to run to; at home half of the lanterns are out', () => {
    const m = script('mod_fi_tiefe_sonne');
    const wood = lab([], 1, (l) => void (l.scene = 'fluesterwald'));
    wood.sim.world.modifiers = [{ def: m.def }] as never;
    m.run.onRoomStart!(wood.sim.world, m.def);
    foe(wood.sim);
    wood.rec.run(16);
    expect(wood.sim.world.hazards.filter((h) => h.def.id === 'hz_eclipse_pulse').length).toBe(1);
    expect(fiRoom(wood.sim.world).lanterns.length).toBe(1);
    expect(wood.rec.teles.some((t) => t.shape.k === 'ring')).toBe(true);
    const home = lab([PULSE], 1, (l) => {
      for (let i = 1; i <= 6; i++) l.tags[`lantern${i}`] = { x: 6 * i, y: 15 };
    });
    home.sim.world.modifiers = [{ def: m.def }] as never;
    m.run.onRoomStart!(home.sim.world, m.def);
    expect(home.sim.world.hazards.length).toBe(1);
    expect(fiRoom(home.sim.world).lanterns.filter((q) => q.it.on).length).toBe(3);
  });
  /** A lone player in a forest room under the deep sun; `step` moves him. Returns the hits by the pulse. */
  function deepSun(step: (s: Lab, echo: { x: number; y: number } | null) => void, seconds: number): { hits: number; echoes: number[]; s: Lab } {
    const m = script('mod_fi_tiefe_sonne');
    const s = lab([], 1, (l) => void (l.scene = 'fluesterwald'));
    s.sim.world.modifiers = [{ def: m.def }] as never;
    m.run.onRoomStart!(s.sim.world, m.def);
    foe(s.sim);
    const echoes: number[] = [];
    let until = 0;
    s.rec.run(seconds, () => {
      const r = fiRoom(s.sim.world);
      const up = r.echoUntil > s.sim.time;
      if (up && r.echoUntil !== until) {
        until = r.echoUntil;
        echoes.push(Math.hypot(r.echoX - s.p.x, r.echoY - s.p.y));
      }
      step(s, up ? { x: r.echoX, y: r.echoY } : null);
    });
    return { hits: s.rec.damage.filter((d) => d.target === s.p.id && !d.dot).length, echoes, s };
  }
  it('Tiefe Sonne, alone: who stands still is hit, who walks to the echo in time is not', () => {
    const still = deepSun(({ sim }) => void put(sim, 0, 8, 24), 40);
    expect(still.echoes.length).toBeGreaterThanOrEqual(2);
    for (const d of still.echoes) expect(d).toBeCloseTo(9, 1);
    expect(still.hits).toBe(still.echoes.length);
    let first = true;
    const runs = deepSun(({ sim, p }, echo) => {
      if (first) put(sim, 0, 8, 24);
      first = false;
      const d = echo ? Math.hypot(echo.x - p.x, echo.y - p.y) : 0;
      if (d > 2) setInput(sim, 0, (echo!.x - p.x) / d, (echo!.y - p.y) / d);
      else setInput(sim, 0);
    }, 40);
    expect(runs.echoes.length).toBeGreaterThanOrEqual(2);
    expect(runs.hits).toBe(0);
  });
  it('Tiefe Sonne: a lantern saves once, then it stays dark over the next pulse and lights up again', () => {
    const s = deepSun(({ sim }) => {
      const it = fiRoom(sim.world).lanterns[0].it;
      put(sim, 0, it.x + 1.5, it.y);
    }, 40.8);
    expect(s.echoes.length).toBe(2);
    expect(s.hits, 'saved by the first light, hit in the dark').toBe(1);
    s.s.rec.run(8, () => void put(s.s.sim, 0, 8, 24));
    expect(fiRoom(s.s.sim.world).lanterns[0].it.on).toBe(true);
  });
  it('Tiefe Sonne: between two lanterns nobody is safe for good either', () => {
    let second = false;
    const s = deepSun(({ sim }) => {
      const it = fiRoom(sim.world).lanterns[0].it;
      if (!second) addLantern(sim.world, it.x + 5, it.y);
      second = true;
      put(sim, 0, it.x + 2.5, it.y);
    }, 40.8);
    expect(fiRoom(s.s.sim.world).lanterns.length).toBe(2);
    expect(s.echoes.length).toBe(2);
    expect(s.hits).toBe(1);
  });
  it('Hungrige Schwelle: one a second, and at zero everybody rages', () => {
    const m = script('mod_fi_hungrige_schwelle');
    const s = lab([]);
    const e = foe(s.sim);
    s.sim.world.soulEnergy = 5;
    m.run.onRoomStart!(s.sim.world, m.def);
    const tick = (): void => m.run.tick!(s.sim.world, m.def, 1 / 60);
    s.rec.run(3, tick);
    expect(s.sim.world.soulEnergy).toBeCloseTo(2, 0);
    expect(hasStatus(e, 'enrage')).toBe(false);
    s.rec.run(3, tick);
    expect(hasStatus(e, 'enrage')).toBe(true);
  });
});
