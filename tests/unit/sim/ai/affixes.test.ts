import { describe, expect, it } from 'vitest';
import { Rng } from '../../../../src/shared/rng';
import { EXPLOSIVE_DELAY, EXPLOSIVE_RADIUS, MIRROR_DOWN, MIRROR_UP, SOUL_BOND_REVIVE, SOUL_BOND_WINDOW, VOID_DELAY, WARP_INTERVAL, affixesCompatible, rollEliteAffixes } from '../../../../src/sim/ai/affixes';
import { brainOf } from '../../../../src/sim/ai/brain';
import { EntFlag } from '../../../../src/sim/api';
import { dealDamage } from '../../../../src/sim/combat/damage';
import { HF } from '../../../../src/sim/combat/flags';
import { hasStatus } from '../../../../src/sim/combat/status';
import type { Actor } from '../../../../src/sim/core/entities';
import { S } from '../../../../src/sim/core/stats';
import { ELITE_HP_MUL } from '../../../../src/sim/enemies/scaling';
import { DB, Recorder, attack, enemy, loadout, mkRoom, openRoom, put, spawn, sturdy, walkTo } from './kit';

enemy('t_elite', 'chaser', [attack('t_elite_hit', 'melee_arc', { range: [0, 1.4], cooldown: 1.2, windup: 0.4 })], { hp: 100, damage: 10, speed: 4 });
enemy('t_elite_still', 'turret', [], { hp: 100, damage: 10, speed: 0 });

function lab(players = 1, opts = {}): ReturnType<typeof mkRoom> {
  const sim = mkRoom(players === 2 ? [loadout('vernichter'), loadout('arkanistin')] : [loadout('vernichter')], openRoom(), opts);
  for (let i = 0; i < players; i++) sturdy(sim, i);
  return sim;
}
const hit = (sim: ReturnType<typeof mkRoom>, src: Actor, tgt: Actor, amount: number): number => dealDamage(sim.world, src, tgt, amount, 0, HF.NoCrit | HF.True | HF.Unavoidable, null, null);

describe('elite affix data', () => {
  it('defines the eight base affixes and four gated ones with scripts and German texts', () => {
    const ids = ['brennend', 'vergiftend', 'gepanzert', 'schnell', 'explosiv', 'vampirisch', 'beschwoerend', 'seelengebunden', 'spiegelnd', 'zeitverzerrt', 'leerenberuehrt', 'unsterblich'];
    for (const id of ids) {
      const d = DB.eliteAffixes.get(id);
      expect(d.name.length).toBeGreaterThan(3);
      expect(d.desc.length).toBeGreaterThan(20);
      for (const ex of d.excludes ?? []) expect(DB.eliteAffixes.has(ex), `${id} excludes ${ex}`).toBe(true);
    }
    const gated = ids.filter((id) => DB.eliteAffixes.get(id).minDifficulty !== undefined || DB.eliteAffixes.get(id).ngPlus);
    expect(gated.sort()).toEqual(['leerenberuehrt', 'spiegelnd', 'unsterblich', 'zeitverzerrt']);
    expect(DB.eliteAffixes.get('beschwoerend').name).toBe('Beschwörend');
  });

  it('onSpawn reaches the right affix when another one in the list has no script', () => {
    const w = lab().world;
    const plain = spawn(w, 't_elite', 10, 10, { elite: true });
    const armored = spawn(w, 't_elite', 12, 10, { affixes: ['gibt_es_nicht', 'gepanzert'] });
    expect(armored.kbFactor).toBeCloseTo(plain.kbFactor * 0.3);
  });

  it('rollEliteAffixes respects difficulty, New Game Plus and excludes', () => {
    const out: string[] = [];
    const base = lab(1);
    const hard = lab(1, { difficulty: 'verdammnis' });
    const ng = lab(1, { difficulty: 'verdammnis', ngPlus: true });
    const seen = new Set<string>();
    for (let seed = 1; seed <= 300; seed++) {
      rollEliteAffixes(base.world, new Rng(seed), 2, out);
      expect(out.length).toBe(2);
      for (const id of out) {
        const d = DB.eliteAffixes.get(id);
        expect(d.minDifficulty ?? 0, id).toBe(0);
        expect(!!d.ngPlus, id).toBe(false);
      }
      expect(affixesCompatible(DB.eliteAffixes.get(out[0]), DB.eliteAffixes.get(out[1])), out.join('+')).toBe(true);
      rollEliteAffixes(hard.world, new Rng(seed), 3, out);
      expect(out.includes('unsterblich')).toBe(false);
      for (let i = 0; i < out.length; i++) for (let k = i + 1; k < out.length; k++) expect(affixesCompatible(DB.eliteAffixes.get(out[i]), DB.eliteAffixes.get(out[k])), out.join('+')).toBe(true);
      rollEliteAffixes(ng.world, new Rng(seed), 3, out);
      for (const id of out) seen.add(id);
    }
    expect(seen.has('unsterblich')).toBe(true);
    expect(seen.has('leerenberuehrt')).toBe(true);
    expect(affixesCompatible(DB.eliteAffixes.get('brennend'), DB.eliteAffixes.get('vergiftend'))).toBe(false);
    expect(affixesCompatible(DB.eliteAffixes.get('unsterblich'), DB.eliteAffixes.get('seelengebunden'))).toBe(false);
    // same seed, same roll
    const a = rollEliteAffixes(ng.world, new Rng(77), 3, []).join(',');
    expect(rollEliteAffixes(ng.world, new Rng(77), 3, []).join(',')).toBe(a);
  });
});

describe('elite affix behaviour', () => {
  it('brennend: leaves a burning trail and ignites with its hits', () => {
    const sim = lab();
    const w = sim.world;
    const p = put(sim, 0, 30, 15);
    const e = spawn(w, 't_elite', 10, 15, { affixes: ['brennend'] });
    const rec = new Recorder(sim);
    rec.run(3);
    const trail = w.zones.filter((z) => z.active && z.def.id === 'elite_fire_trail');
    expect(trail.length).toBeGreaterThan(2);
    expect(trail.every((z) => z.ownerId === e.id)).toBe(true);
    // standing on the trail hurts after the embers caught
    put(sim, 0, trail[trail.length - 1].x, trail[trail.length - 1].y);
    e.noAi = true;
    rec.run(1.2);
    expect(rec.damage.some((d) => d.target === p.id)).toBe(true);
    e.noAi = false;
    rec.run(12);
    expect(rec.events.some((ev) => ev.t === 'status' && ev.target === p.id && ev.status === 'burn' && ev.on)).toBe(true);
  });

  it('vergiftend: poisons on hit and leaves an announced cloud behind', () => {
    const sim = lab();
    const w = sim.world;
    const p = put(sim, 0, 13, 15);
    const e = spawn(w, 't_elite', 11.5, 15, { affixes: ['vergiftend'] });
    const rec = new Recorder(sim);
    rec.run(3);
    expect(hasStatus(p, 'poison')).toBe(true);
    const teles = rec.teles.length;
    hit(sim, p, e, 1e9);
    rec.run(0.1);
    expect(e.alive).toBe(false);
    expect(w.zones.some((z) => z.active && z.def.id === 'elite_poison_cloud')).toBe(true);
    expect(rec.teles.length).toBe(teles + 1);
  });

  it('gepanzert and schnell change the numbers the way their texts promise', () => {
    const sim = lab();
    const w = sim.world;
    const p = put(sim, 0, 30, 25);
    const plain = spawn(w, 't_elite_still', 10, 5, { elite: true });
    const armored = spawn(w, 't_elite_still', 14, 5, { affixes: ['gepanzert'] });
    const fast = spawn(w, 't_elite', 18, 5, { affixes: ['schnell'], noAi: true });
    expect(armored.maxHp).toBe(Math.round(100 * ELITE_HP_MUL * 1.15));
    const a = dealDamage(w, p, plain, 100, 0, HF.NoCrit | HF.Unavoidable, null, null);
    const b = dealDamage(w, p, armored, 100, 0, HF.NoCrit | HF.Unavoidable, null, null);
    expect(b).toBeLessThan(a * 0.55); // 60 armour and −20 % damage taken
    expect(armored.kbFactor).toBeLessThan(0.1);
    expect(fast.baseSpeed).toBeCloseTo(4 * 1.35);
    expect(fast.stats[S.attackSpeed]).toBeCloseTo(0.35);
    // faster attack pace: more swings in the same time
    const count = (affixes: string[]): number => {
      const s2 = lab();
      put(s2, 0, 13, 15);
      const e = spawn(s2.world, 't_elite', 11.8, 15, affixes.length ? { affixes } : { elite: true });
      for (let i = 0; i < 60 * 12; i++) s2.step();
      return brainOf(e.ai!)!.attacks;
    };
    expect(count(['schnell'])).toBeGreaterThan(count([]));
  });

  it('explosiv: announced blast at the place of death', () => {
    const sim = lab();
    const w = sim.world;
    const p = put(sim, 0, 12, 15);
    const e = spawn(w, 't_elite_still', 11, 15, { affixes: ['explosiv'] });
    const rec = new Recorder(sim);
    rec.run(0.2);
    hit(sim, p, e, 1e9);
    rec.run(EXPLOSIVE_DELAY - 0.2);
    expect(rec.teles.some((t) => t.hostile && t.shape.k === 'circle' && t.shape.r === EXPLOSIVE_RADIUS)).toBe(true);
    expect(rec.damage.some((d) => d.target === p.id)).toBe(false);
    rec.run(0.4);
    const boom = rec.damage.filter((d) => d.target === p.id);
    expect(boom.length).toBe(1);
    expect(rec.announced(boom[0], 0.8, 1)).toBe(true);
    // stepping out of the circle is enough
    const e2 = spawn(w, 't_elite_still', 11, 15, { affixes: ['explosiv'] });
    hit(sim, p, e2, 1e9);
    put(sim, 0, 20, 15);
    rec.run(EXPLOSIVE_DELAY + 0.3);
    expect(rec.damage.filter((d) => d.target === p.id).length).toBe(1);
  });

  it('vampirisch heals on hit; beschwoerend calls at most three weaker copies', () => {
    const sim = lab();
    const w = sim.world;
    const p = put(sim, 0, 13, 15);
    const e = spawn(w, 't_elite', 11.8, 15, { affixes: ['vampirisch'] });
    e.hp = e.maxHp * 0.5;
    const rec = new Recorder(sim);
    rec.run(4);
    expect(rec.damage.some((d) => d.target === p.id)).toBe(true);
    expect(e.hp).toBeGreaterThan(e.maxHp * 0.52);

    const s2 = lab();
    put(s2, 0, 30, 15);
    const boss = spawn(s2.world, 't_elite_still', 12, 15, { affixes: ['beschwoerend'], level: 4 });
    for (let i = 0; i < 60 * 30; i++) s2.step();
    const adds = s2.world.actors.filter((a) => a.alive && a.spawnedBy === boss.id);
    expect(adds.length).toBe(3);
    for (const a of adds) {
      expect(a.elite).toBe(false);
      expect(a.xp).toBeLessThan(boss.xp / 4);
      expect(a.level).toBe(4);
      expect(a.maxHp).toBeLessThan(boss.maxHp * 0.1);
    }
  });

  it('seelengebunden: a twin appears, damage is shared, and only a double kill inside the window counts', () => {
    const sim = lab();
    const w = sim.world;
    const p = put(sim, 0, 30, 25);
    const a = spawn(w, 't_elite_still', 10, 10, { affixes: ['seelengebunden'] });
    const rec = new Recorder(sim);
    rec.run(1.6);
    const twins = w.actors.filter((x) => x.alive && x !== a && x.enemyDef?.id === 't_elite_still' && x.elite);
    expect(twins.length).toBe(1);
    const b = twins[0];
    expect(a.immortal && b.immortal).toBe(true);
    // shared pain: half of the hit reaches the partner
    hit(sim, p, a, a.maxHp * 0.2);
    rec.run(0.1);
    expect(a.hp).toBeCloseTo(a.maxHp * 0.8, 0);
    expect(b.hp).toBeCloseTo(b.maxHp - a.maxHp * 0.1, 0);
    // one falls: it kneels, cannot be hurt and gets back up after the window
    b.hp = b.maxHp;
    hit(sim, p, a, 1e9);
    rec.run(0.1);
    expect(a.alive).toBe(true);
    expect(a.hp).toBe(1);
    expect(hit(sim, p, a, 1000)).toBe(0);
    expect(rec.teles.some((t) => t.follow === a.id)).toBe(true);
    rec.run(SOUL_BOND_WINDOW + 0.2);
    expect(a.alive).toBe(true);
    expect(a.hp).toBeCloseTo(a.maxHp * SOUL_BOND_REVIVE, 0);
    // both inside the window: the bond breaks, both fall
    const kills = w.counters.kills;
    b.hp = b.maxHp;
    hit(sim, p, a, 1e9);
    rec.run(1);
    expect(a.alive && b.alive).toBe(true);
    expect(b.hp).toBeCloseTo(b.maxHp - a.maxHp * 0.5, 0);
    hit(sim, p, b, 1e9);
    rec.run(0.2);
    expect(a.alive).toBe(false);
    expect(b.alive).toBe(false);
    expect(w.counters.kills).toBe(kills + 2);
  });

  it('seelengebunden: two elites spawned with the affix pair up instead of calling twins', () => {
    const sim = lab();
    const w = sim.world;
    put(sim, 0, 30, 25);
    const a = spawn(w, 't_elite_still', 10, 10, { affixes: ['seelengebunden'] });
    const b = spawn(w, 't_elite_still', 14, 10, { affixes: ['seelengebunden'] });
    for (let i = 0; i < 120; i++) sim.step();
    expect(w.actors.filter((x) => x.alive && x.elite).length).toBe(2);
    expect(a.immortal && b.immortal).toBe(true);
  });

  it('spiegelnd: the announced mirror shield throws damage back, the rest of the time it does not', () => {
    const sim = lab(1, { difficulty: 'albtraum' });
    const w = sim.world;
    const p = put(sim, 0, 13, 15);
    const e = spawn(w, 't_elite', 11.8, 15, { affixes: ['spiegelnd'], hpMul: 100 });
    e.noAi = true;
    e.ai!.targetId = p.id;
    const rec = new Recorder(sim);
    rec.run(1);
    const hp0 = p.hp;
    hit(sim, p, e, 5000);
    rec.run(0.2);
    expect(p.hp).toBe(hp0);
    for (let i = 0; i < 60 * (MIRROR_DOWN + 2) && (e.flags & EntFlag.Shielded) === 0; i++) rec.run(1 / 60);
    expect(e.flags & EntFlag.Shielded).toBeTruthy();
    expect(rec.teles.some((t) => t.follow === e.id && t.shape.k === 'ring')).toBe(true);
    hit(sim, p, e, 5000);
    rec.run(0.1);
    expect(p.hp).toBeLessThan(hp0);
    expect(p.hp).toBeGreaterThan(hp0 - 5000 * 0.3 - 1);
    rec.run(MIRROR_UP + 0.2);
    expect(e.flags & EntFlag.Shielded).toBeFalsy();
  });

  it('zeitverzerrt slows inside its announced circle; leerenberuehrt opens announced void bursts under the player', () => {
    const sim = lab(1, { difficulty: 'verdammnis' });
    const w = sim.world;
    const p = put(sim, 0, 14, 15);
    const e = spawn(w, 't_elite_still', 11, 15, { affixes: ['zeitverzerrt'] });
    e.ai!.targetId = p.id;
    const rec = new Recorder(sim);
    rec.run(WARP_INTERVAL);
    expect(rec.teles.some((t) => t.hostile && t.follow === e.id && t.shape.k === 'circle')).toBe(true);
    expect(hasStatus(p, 'slow')).toBe(true);
    expect(hasStatus(e, 'haste')).toBe(true);

    const s2 = lab(1, { difficulty: 'verdammnis' });
    const p2 = put(s2, 0, 16, 15);
    const v = spawn(s2.world, 't_elite_still', 11, 15, { affixes: ['leerenberuehrt'] });
    v.ai!.targetId = p2.id;
    const rec2 = new Recorder(s2);
    rec2.run(4 + VOID_DELAY + 0.3);
    const hits = rec2.damage.filter((d) => d.target === p2.id && !d.dot);
    expect(hits.length).toBe(1);
    expect(rec2.announced(hits[0], 0.8, 1)).toBe(true);
    expect(hasStatus(p2, 'voidtouched')).toBe(true);
    // walking out of the circle avoids it
    let dodge = 0;
    rec2.run(7, () => {
      walkTo(s2, 0, dodge++ % 240 < 120 ? 24 : 16, 15, 1);
    });
    expect(rec2.damage.filter((d) => d.target === p2.id && !d.dot).length).toBe(1);
  });

  it('unsterblich: cannot fall while the totem stands', () => {
    const sim = lab(1, { difficulty: 'verdammnis', ngPlus: true });
    const w = sim.world;
    const p = put(sim, 0, 30, 25);
    const e = spawn(w, 't_elite_still', 12, 12, { affixes: ['unsterblich'] });
    const rec = new Recorder(sim);
    rec.run(1.5);
    const totem = w.actors.find((a) => a.alive && a.enemyDef?.id === 'elite_totem');
    expect(totem).toBeDefined();
    expect(totem!.passive).toBe(true);
    expect(totem!.maxHp).toBe(Math.round(e.maxHp * 0.12));
    hit(sim, p, e, 1e9);
    rec.run(0.5);
    expect(e.alive).toBe(true);
    expect(e.hp).toBe(1);
    hit(sim, p, totem!, 1e9);
    rec.run(0.2);
    expect(e.immortal).toBe(false);
    hit(sim, p, e, 1e9);
    expect(e.alive).toBe(false);
  });
});
