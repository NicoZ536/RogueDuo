import { describe, expect, it } from 'vitest';
import { Btn, DB, drain, loadout, mkSim, setInput, stateHash, stepN, stepSec } from './helpers';
import { Rng } from '../../../src/shared/rng';
import { STATUS_IDS, statusBit } from '../../../src/shared/ids';
import { EntFlag, EntKind, SLOT_COUNT, Slot, createSnapshot, type ExpeditionSetup, type SimEvent } from '../../../src/sim/api';
import { applyStatusId } from '../../../src/sim/combat/status';
import { addShield } from '../../../src/sim/combat/damage';
import { GameSimImpl, createGameSim } from '../../../src/sim';
import { campaign, lootStub } from './helpers';

const SETUP: ExpeditionSetup = { regionId: 'fluesterwald', expeditionId: 'free', difficulty: 'wanderer', modifiers: [], seed: 4242, ngPlus: false };
const SKILLS = [Btn.Skill1, Btn.Skill2, Btn.Skill3, Btn.Dash, Btn.Ultimate, Btn.Potion, Btn.Soul, Btn.Interact];

/** Scripted pseudo-random inputs for both players (deterministic for a given seed). */
function drive(sim: GameSimImpl, seconds: number, inputSeed: number, check?: (tick: number) => void): void {
  const rng = new Rng(inputSeed);
  const state = [
    { mx: 0, my: 0, buttons: 0 },
    { mx: 0, my: 0, buttons: 0 },
  ];
  let seq = 0;
  const ticks = Math.round(seconds * 60);
  for (let t = 0; t < ticks; t++) {
    if (t % 12 === 0) {
      for (let p = 0; p < 2; p++) {
        if (!sim.world.players[p]) continue;
        const s = state[p];
        const ang = rng.range(0, Math.PI * 2);
        const len = rng.next() < 0.2 ? 0 : rng.range(0.4, 1);
        s.mx = Math.cos(ang) * len;
        s.my = Math.sin(ang) * len;
        s.buttons = rng.next() < 0.7 ? Btn.Attack : 0;
        if (rng.next() < 0.45) s.buttons |= rng.pick(SKILLS);
        const aim = rng.next() < 0.15;
        sim.setInput(p, { seq: ++seq, mx: s.mx, my: s.my, buttons: s.buttons, ax: aim ? Math.cos(ang + 1) : 0, ay: aim ? Math.sin(ang + 1) : 0 });
      }
    } else if (t % 12 === 3) {
      for (let p = 0; p < 2; p++) {
        if (!sim.world.players[p]) continue;
        const s = state[p];
        sim.setInput(p, { seq: ++seq, mx: s.mx, my: s.my, buttons: s.buttons & Btn.Attack, ax: 0, ay: 0 });
      }
    }
    sim.step();
    if (check) check(t);
  }
}

function duo(seed = 77): GameSimImpl {
  return new GameSimImpl({
    seed,
    players: [loadout('vernichter', { level: 12, ultimate: 'vn_seelenernte', soulAct: 'seelenstoss' }), loadout('arkanistin', { level: 12, ultimate: 'ar_inferno', soulAct: 'seelenbarriere', talents: { arm_fb_flammenwirbel: 1, arm_fb_brand: 2 } })],
    campaign: campaign(),
    loot: lootStub,
  });
}

describe('snapshot', () => {
  it('fills pooled entities with registry indices, flags and status masks', () => {
    const sim = duo();
    sim.enterTraining();
    const w = sim.world;
    const a = w.players[0]!.actor;
    applyStatusId(w, a, 'haste');
    applyStatusId(w, a, 'invulnerable');
    addShield(w, a, a, 50, 5);
    sim.command(1, { c: 'cast', slot: Slot.Skill1 });
    stepSec(sim, 0.4);
    const snap = createSnapshot();
    sim.writeSnapshot(snap);
    const ents = snap.ents.slice(0, snap.count);
    expect(snap.tick).toBe(sim.tick);
    expect(snap.time).toBeCloseTo(sim.time);
    expect(snap.playerEnt).toEqual([a.id, w.players[1]!.actor.id]);
    const pa = ents.find((e) => e.id === a.id)!;
    expect(pa.kind).toBe(EntKind.Player);
    expect(pa.def).toBe(DB.classes.index('vernichter'));
    expect(pa.extra).toBe(0);
    expect(pa.status & statusBit('haste')).toBeTruthy();
    expect(pa.flags & EntFlag.Invulnerable).toBeTruthy();
    expect(pa.flags & EntFlag.Shielded).toBeTruthy();
    expect(pa.shield).toBeCloseTo(50);
    expect(pa.maxHp).toBe(a.maxHp);
    const pb = ents.find((e) => e.id === w.players[1]!.actor.id)!;
    expect(pb.def).toBe(DB.classes.index('arkanistin'));
    expect(pb.extra).toBe(1);
    expect(pb.animSeq).toBeGreaterThan(0);
    const dummies = ents.filter((e) => e.kind === EntKind.Enemy);
    expect(dummies.length).toBe(3);
    expect(dummies[0].def).toBe(DB.enemies.index('core_dummy'));
    const proj = ents.find((e) => e.kind === EntKind.Projectile)!;
    expect(proj.def).toBe(DB.projectiles.index('ar_feuerball'));
    expect(proj.owner).toBe(pb.id);
    // ids are unique and in range
    const ids = new Set(ents.map((e) => e.id));
    expect(ids.size).toBe(ents.length);
    for (const id of ids) {
      expect(id).toBeGreaterThanOrEqual(1);
      expect(id).toBeLessThanOrEqual(65535);
    }
    // pooled: the same objects are reused, zones appear with radius as scale
    const first = snap.ents[0];
    stepSec(sim, 1);
    sim.writeSnapshot(snap);
    expect(snap.ents[0]).toBe(first);
    const zone = snap.ents.slice(0, snap.count).find((e) => e.kind === EntKind.Zone)!;
    expect(zone.def).toBe(DB.zones.index('ar_flammenwirbel'));
    expect(zone.scale).toBeCloseTo(2.6);
    expect(zone.extra).toBeGreaterThan(100);
  });
});

describe('hud', () => {
  it('reports hp, resource, movement, slots, buffs and stats without reallocating', () => {
    const sim = duo();
    sim.enterTraining();
    const w = sim.world;
    const pl = w.players[0]!;
    const hud = sim.hud(0);
    expect(hud.player).toBe(0);
    expect(hud.ent).toBe(pl.actor.id);
    expect(hud.maxHp).toBe(pl.actor.maxHp);
    expect(hud.resourceMax).toBe(100);
    expect(hud.radius).toBeCloseTo(0.45);
    expect(hud.moveSpeed).toBeCloseTo(6);
    expect(hud.moveFlags).toEqual({ inverted: false, flying: false });
    expect(hud.slots.length).toBe(SLOT_COUNT);
    expect(hud.slots.map((s) => s.ability)).toEqual(['vn_basic_grossschwert', 'vn_zerschmetterer', 'vn_wirbelsturm', 'vn_kriegsschrei', 'vn_dash', 'vn_seelenernte']);
    expect(hud.slots[Slot.Dash]).toMatchObject({ charges: 2, maxCharges: 2, usable: true });
    expect(hud.slots[Slot.Ultimate].usable).toBe(false); // no charge yet
    expect(hud.potions).toBe(3);
    expect(hud.potionsMax).toBe(3);
    expect(hud.ultCharge).toBe(0);
    expect(hud.downedT).toBe(-1);
    applyStatusId(w, pl.actor, 'stun', 1, 1);
    applyStatusId(w, pl.actor, 'burn', 2, 5);
    const again = sim.hud(0);
    expect(again).toBe(hud);
    expect(again.moveSpeed).toBe(0);
    expect(again.buffs.map((b) => b.id).sort()).toEqual(['burn', 'stun']);
    expect(again.buffs.find((b) => b.id === 'burn')).toMatchObject({ name: 'Brennen', stacks: 2, debuff: true });
    const buffObj = again.buffs[0];
    expect(sim.hud(0).buffs[0]).toBe(buffObj);
    // dash: flying flag for the predictor
    stepSec(sim, 1.2);
    setInput(sim, 0, 1, 0, Btn.Dash);
    stepN(sim, 3);
    expect(sim.hud(0).moveFlags.flying).toBe(true);
    // rev changes when the loadout changes
    const rev = sim.hud(0).rev;
    sim.setLoadout(0, loadout('vernichter', { level: 13 }));
    expect(sim.hud(0).rev).toBeGreaterThan(rev);
    expect(() => sim.hud(1)).not.toThrow();
  });
});

describe('determinism', () => {
  it('same seed + same inputs ⇒ identical final state; different seed ⇒ different state', () => {
    const run = (seed: number, inputSeed: number): string => {
      const sim = duo(seed);
      sim.startExpedition(SETUP);
      drive(sim, 25, inputSeed);
      return stateHash(sim);
    };
    const a = run(1, 9);
    const b = run(1, 9);
    const c = run(2, 9);
    const d = run(1, 10);
    expect(a).toBe(b);
    expect(c).not.toBe(a);
    expect(d).not.toBe(a);
  });
});

describe('soak', () => {
  it('60 s two-player arena with scripted random inputs: no exceptions, no NaN, sane state', () => {
    const sim = duo(31337);
    sim.startExpedition(SETUP);
    sim.world.reviveTokens = 99; // keep the run going
    const snap = createSnapshot();
    const events: SimEvent[] = [];
    const kinds = new Set<string>();
    let maxEnts = 0;
    let restarts = 0;
    drive(sim, 60, 2024, (t) => {
      if (t % 6 === 0) {
        sim.writeSnapshot(snap);
        maxEnts = Math.max(maxEnts, snap.count);
        for (let i = 0; i < snap.count; i++) {
          const e = snap.ents[i];
          if (!Number.isFinite(e.x) || !Number.isFinite(e.y) || !Number.isFinite(e.hp) || !Number.isFinite(e.facing) || !Number.isFinite(e.shield)) {
            throw new Error(`non-finite entity state at tick ${t}: ${JSON.stringify(e)}`);
          }
          if (e.x < -1 || e.y < -1 || e.x > sim.layout.w + 1 || e.y > sim.layout.h + 1) throw new Error(`entity left the room at tick ${t}: ${JSON.stringify(e)}`);
          if (e.status !== 0) for (let b = 0; b < 32; b++) if (e.status & (1 << b)) expect(STATUS_IDS[b]).toBeTruthy();
        }
        for (let p = 0; p < 2; p++) {
          const hud = sim.hud(p);
          if (!Number.isFinite(hud.hp) || !Number.isFinite(hud.resource) || !Number.isFinite(hud.moveSpeed) || !Number.isFinite(hud.stats.dps)) throw new Error(`non-finite hud at tick ${t}`);
          expect(hud.hp).toBeGreaterThanOrEqual(0);
          expect(hud.hp).toBeLessThanOrEqual(hud.maxHp + 1e-6);
          expect(hud.resource).toBeGreaterThanOrEqual(0);
          expect(hud.resource).toBeLessThanOrEqual(hud.resourceMax + 1e-6);
          expect(hud.ultCharge).toBeLessThanOrEqual(1);
        }
        events.length = 0;
        sim.drainEvents(events);
        for (const ev of events) {
          kinds.add(ev.t);
          if (ev.t === 'damage' && !Number.isFinite(ev.amount)) throw new Error('non-finite damage');
        }
      }
      // keep fighting: restart the expedition whenever it ended
      if (sim.run.phase === 'results' || sim.run.phase === 'failed' || sim.run.scene === 'hub') {
        restarts++;
        sim.startExpedition({ ...SETUP, seed: SETUP.seed + restarts });
        sim.world.reviveTokens = 99;
      }
    });
    expect(sim.tick).toBe(3600);
    expect(maxEnts).toBeGreaterThan(5);
    expect(Number.isFinite(sim.world.soulEnergy)).toBe(true);
    for (const k of ['damage', 'cast', 'vfx', 'spawn', 'death', 'telegraph', 'status']) expect(kinds.has(k), k).toBe(true);
    expect(sim.world.players[0]!.dmgDone + sim.world.players[1]!.dmgDone).toBeGreaterThan(0);
  }, 60000);
});

describe('benchmark scene', () => {
  it('is deterministic and a step with ≈60 enemies averages well under 2 ms', () => {
    const mk = (): GameSimImpl => {
      const sim = createGameSim({ seed: 5, players: [loadout('vernichter')], campaign: campaign(), loot: lootStub }) as GameSimImpl;
      sim.enterBenchmark(6);
      return sim;
    };
    const sim = mk();
    expect(sim.run.scene).toBe('benchmark');
    expect(sim.world.enemiesAlive).toBe(60);
    const sink: SimEvent[] = [];
    const snap = createSnapshot();
    // warm-up (JIT, pools)
    for (let i = 0; i < 600; i++) {
      sim.step();
      if (i % 3 === 0) {
        sink.length = 0;
        sim.drainEvents(sink);
      }
    }
    expect(sim.world.enemiesAlive).toBe(60);
    expect(sim.world.projectiles.length).toBeGreaterThan(0);
    expect(sim.world.zones.length).toBeGreaterThan(0);
    const N = 1800;
    const t0 = performance.now();
    for (let i = 0; i < N; i++) {
      sim.step();
      if (i % 3 === 0) {
        sink.length = 0;
        sim.drainEvents(sink);
        sim.writeSnapshot(snap);
      }
    }
    const avg = (performance.now() - t0) / N;
    console.log(`[bench] ${sim.world.enemiesAlive} enemies, ${sim.world.projectiles.length} projectiles, ${sim.world.zones.length} zones: ${avg.toFixed(4)} ms/step`);
    expect(avg).toBeLessThan(1.0);
    // determinism of the scene itself
    const a = mk();
    const b = mk();
    stepN(a, 300);
    stepN(b, 300);
    expect(stateHash(a)).toBe(stateHash(b));
    // without draining, the event queue stays bounded
    const idle = mk();
    stepN(idle, 3000);
    const all: SimEvent[] = [];
    idle.drainEvents(all);
    expect(all.length).toBeLessThan(20000);
  }, 60000);
});
