/**
 * The three documented builds in scripted fights (docs/classes/druidin.md "Messwerte"), resource economy and soaks.
 * Bounds are the targets of docs/BALANCE.md § 1 with a factor of two in both directions.
 */
import { describe, expect, it } from 'vitest';
import { Rng } from '../../../../../src/shared/rng';
import { recompilePlayer } from '../../../../../src/sim/players/player';
import { spawnEnemy } from '../../../../../src/sim/enemies/spawn';
import { S } from '../../../../../src/sim/core/stats';
import type { GameSimImpl } from '../../../../../src/sim';
import { BUILDS, Btn, DB, Slot, arena, buildLoadout, drain, fight, loadout, pack, setInput, soloVariant, stepSec, weaponDamageAt, weaponItem, type DrBuild } from './kit';

const [NATUR, RUDEL, QUELL] = BUILDS as [DrBuild, DrBuild, DrBuild];
const QUELL_SOLO = soloVariant(QUELL);

describe('documented builds', () => {
  it('compile without warnings and carry exactly the points of their level', () => {
    for (const b of BUILDS)
      for (const level of [20, 60]) {
        const lo = buildLoadout(b, level);
        const sim = arena([lo]);
        expect(sim.world.players[0]!.build.warnings, `${b.id} ${level}`).toEqual([]);
        expect(Object.values(lo.talents).reduce((s, r) => s + r, 0), `${b.id} ${level}`).toBe(level === 60 ? 70 : level);
        // everything the build wants to cast is unlocked by its talents at level 20 already
        const granted = sim.world.players[0]!.build.granted;
        for (const id of [...b.skills, b.ult]) if (DB.abilities.get(id).spec) expect(granted.has(id), `${b.id} ${level} ${id}`).toBe(true);
      }
  });

  const cases: [string, DrBuild, number, { elite: [number, number]; warden: [number, number] }][] = [
    ['Dornendickicht', NATUR, 20, { elite: [6, 20], warden: [30, 100] }],
    ['Dornendickicht', NATUR, 60, { elite: [6, 20], warden: [30, 100] }],
    ['Rudelmutter', RUDEL, 20, { elite: [6, 24], warden: [30, 110] }],
    ['Rudelmutter', RUDEL, 60, { elite: [6, 28], warden: [30, 130] }],
    ['Lebensquell (solo)', QUELL_SOLO, 20, { elite: [6, 40], warden: [30, 180] }],
    ['Lebensquell (solo)', QUELL_SOLO, 60, { elite: [6, 40], warden: [30, 180] }],
  ];
  for (const [name, b, level, t] of cases)
    it(`${name}, level ${level}: beats pack, elite and warden in plausible time without going down`, () => {
      const lo = buildLoadout(b, level);
      const p = arena([lo]);
      pack(p, ['core_husk', 'core_husk', 'core_husk', 'core_spitter', 'core_spitter']);
      const group = fight(p, { limit: 60 });
      expect([group.won, group.downs]).toEqual([true, 0]);
      const e = arena([lo]);
      pack(e, ['core_husk'], { elite: true });
      const elite = fight(e, { limit: 90 });
      expect(elite.time).toBeGreaterThan(t.elite[0]);
      expect(elite.time).toBeLessThan(t.elite[1]);
      const w = arena([lo]);
      pack(w, ['t_dr_warden']);
      const warden = fight(w, { limit: 240 });
      expect(warden.time).toBeGreaterThan(t.warden[0]);
      expect(warden.time).toBeLessThan(t.warden[1]);
      expect([elite.downs, warden.downs]).toEqual([0, 0]);
      // economy: a ready skill is hardly ever unaffordable
      expect(warden.starved).toBeLessThan(0.15);
    });

  it('a fresh druid (level 1) kills in reference time and can sustain her rotation with every weapon', () => {
    for (const fam of ['naturstab', 'sichel', 'dornenzepter'] as const) {
      const lo = loadout('druidin', { level: 1, items: [weaponItem(fam, weaponDamageAt(1))] });
      const s = arena([lo]);
      pack(s, ['core_husk']);
      expect(fight(s, { limit: 20 }).time, fam).toBeLessThan(5);
      const e = arena([lo]);
      pack(e, ['core_husk'], { elite: true });
      const r = fight(e, { limit: 60 });
      expect(r.time, fam).toBeGreaterThan(6);
      expect(r.time, fam).toBeLessThan(24);
      expect(r.starved, fam).toBeLessThan(0.2);
    }
  });

  it('Lebensquell keeps a wounded partner alive', () => {
    const sim = arena([buildLoadout(QUELL, 60), loadout('vernichter', { level: 60 })]);
    const pa = sim.world.players[1]!.actor;
    pa.hp = pa.maxHp * 0.15;
    pack(sim, ['core_husk', 'core_husk'], { hpMul: 50, dmgMul: 0.01 });
    fight(sim, { limit: 12 });
    expect(pa.hp / pa.maxHp).toBeGreaterThan(0.8);
  });
});

// ── soaks ──────────────────────────────────────────────────────────────────────
const SKILLS = DB.abilities.all().filter((a) => a.owner === 'druidin' && a.slot === 'skill').map((a) => a.id);
const ULTS = DB.abilities.all().filter((a) => a.owner === 'druidin' && a.slot === 'ultimate').map((a) => a.id);
const BASICS = ['naturstab', 'sichel', 'dornenzepter'] as const;

function soak(talents: Record<string, number>, seed: number, seconds: number): void {
  const rng = new Rng(seed);
  const sim: GameSimImpl = arena([loadout('druidin', { level: 60, talents, items: [weaponItem(BASICS[seed % 3]!, 100)] }), loadout('arkanistin', { level: 60 })], seed);
  const w = sim.world;
  const p = w.players[0]!;
  const partner = w.players[1]!;
  let maxActors = 0;
  for (let i = 0; i < seconds * 60; i++) {
    if (i % 300 === 0) {
      // rotate through the whole ability book
      const k = (i / 300 + seed) * 3;
      p.loadout.skills = [SKILLS[k % SKILLS.length]!, SKILLS[(k + 1) % SKILLS.length]!, SKILLS[(k + 2) % SKILLS.length]!];
      p.loadout.ultimate = ULTS[(i / 300 + seed) % ULTS.length]!;
      recompilePlayer(w, p);
    }
    if (i % 120 === 0 && w.enemiesAlive < 8) for (let k = 0; k < 3; k++) spawnEnemy(w, k === 2 ? 'core_spitter' : 'core_husk', rng.range(4, 24), rng.range(3, 14), { level: 60, elite: rng.next() < 0.1 });
    if (i % 12 === 0) {
      const ang = rng.range(0, Math.PI * 2);
      setInput(sim, 0, Math.cos(ang), Math.sin(ang), rng.next() < 0.6 ? Btn.Attack : 0);
      const slot = rng.int(1, 5);
      if (rng.next() < 0.3) p.resource = p.actor.stats[S.resourceMax];
      if (slot === Slot.Ultimate && rng.next() < 0.3) p.ultCharge = 100;
      if (rng.next() < 0.5) sim.command(0, { c: 'cast', slot });
      else sim.command(0, { c: 'cast', slot, ax: rng.range(-8, 8), ay: rng.range(-8, 8), ground: true });
      if (rng.next() < 0.3) sim.command(1, { c: 'cast', slot: rng.int(1, 3) });
    }
    sim.step();
    if (i % 60 === 0) {
      drain(sim);
      maxActors = Math.max(maxActors, w.actors.length);
      for (const a of w.actors) if (!Number.isFinite(a.hp + a.x + a.y + a.shield + a.z)) throw new Error(`NaN on actor ${a.summonDef?.id ?? a.enemyDef?.id ?? 'player'} (${Object.keys(talents).join()})`);
      if (!Number.isFinite(p.resource + p.ultCharge + p.dmgDone + p.healDone)) throw new Error(`NaN in player state (${Object.keys(talents).join()})`);
    }
  }
  expect(maxActors).toBeLessThan(60);
  // nothing may be left behind once everything has run out
  setInput(sim, 0);
  for (const a of w.actors) if (a.enemyDef) a.hp = 0.001;
  sim.command(0, { c: 'training', action: 'clear' });
  for (const a of [...w.actors]) if (a.enemyDef) w.despawnActor(a);
  p.actor.invulnT = partner.actor.invulnT = 0;
  for (let s = 0; s < 60 && w.actors.length + w.zones.length + w.delayed.length > 2; s++) stepSec(sim, 1);
  drain(sim);
  expect([w.actors.length, w.zones.length, w.projectiles.length, w.delayed.length], Object.keys(talents).join()).toEqual([2, 0, 0, 0]);
}

describe('soak', () => {
  it('60 s of random casts with each documented build', () => {
    BUILDS.forEach((b, i) => soak(b.talents, 11 + i, 60));
  }, 300000);
  for (const tree of DB.talentTrees.all().filter((t) => t.classId === 'druidin'))
    it(`every talent of ${tree.id} at its maximum, one after another`, () => {
      tree.nodes.forEach((n, i) => soak({ [n.id]: n.maxRank }, i + 1, 60));
    }, 300000);
});
