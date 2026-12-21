/** 60 s soak: random casts of every ability with every talent maxed in turn — no exceptions, NaN or entity leaks. */
import { describe, expect, it } from 'vitest';
import { Rng } from '../../../../../src/shared/rng';
import { S } from '../../../../../src/sim/core/stats';
import { stateHash } from '../../helpers';
import { Btn, DB, Slot, arena, drain, loadout, minions, pack, setInput, weaponItem } from './kit';

const TREES = ['nekromant_class', 'ne_skelette', 'ne_seelen', 'ne_flueche', 'nekromant_mods', 'nekromant_passives'];
const NODES = TREES.flatMap((t) => DB.talentTrees.get(t).nodes);
const ABILITIES = DB.abilities.all().filter((a) => a.owner === 'nekromant');
const SKILLS = ABILITIES.filter((a) => a.slot === 'skill').map((a) => a.id);
const ULTS = ABILITIES.filter((a) => a.slot === 'ultimate').map((a) => a.id);
const WEAPONS = ['knochensense', 'seelenstab', 'ritualbuch'] as const;

interface Result {
  casts: Set<string>;
  hash: string;
}
/** `seconds` of random play against respawning enemies; the build changes every `slice` seconds (chunk of all nodes). */
function soak(seed: number, seconds: number, chunks: Record<string, number>[], duo: boolean): Result {
  const rng = new Rng(seed);
  const mk = (i: number): ReturnType<typeof loadout> =>
    loadout('nekromant', {
      level: 60,
      talents: chunks[i % chunks.length]!,
      skills: [SKILLS[i % SKILLS.length]!, SKILLS[(i * 3 + 1) % SKILLS.length]!, SKILLS[(i * 5 + 2) % SKILLS.length]!],
      ultimate: ULTS[i % ULTS.length]!,
      items: [weaponItem(WEAPONS[i % 3]!, 100)],
    });
  const sim = arena(duo ? [mk(0), loadout('vernichter', { level: 60 })] : [mk(0)], seed);
  const w = sim.world;
  const casts = new Set<string>();
  const slice = Math.max(30, Math.floor((seconds * 60) / chunks.length));
  let build = 0;
  for (let t = 0; t < seconds * 60; t++) {
    if (t % slice === 0 && t > 0) sim.setLoadout(0, mk(++build));
    const p = w.players[0]!;
    if (w.enemiesAlive < 4) pack(sim, ['t_ne_trash', 'core_spitter', 't_ne_trash', 'core_husk', rng.next() < 0.2 ? 't_ne_warden' : 't_ne_trash'], rng.next() < 0.15 ? { elite: true } : undefined);
    if (t % 15 === 0) {
      p.resource = p.actor.stats[S.resourceMax];
      for (const s of p.slots) if (rng.next() < 0.5) s.cd = Math.min(s.cd, 0.02);
      if (rng.next() < 0.3) p.ultCharge = 100;
      if (p.actor.hp < p.actor.maxHp * 0.5) p.actor.hp = p.actor.maxHp;
    }
    for (let i = 0; i < (duo ? 2 : 1); i++) {
      const r = rng.next();
      setInput(sim, i, rng.range(-1, 1), rng.range(-1, 1), r < 0.5 ? Btn.Attack : 0);
      if (t % 7 === i) {
        const slot = [Slot.Skill1, Slot.Skill2, Slot.Skill3, Slot.Ultimate, Slot.Dash][rng.int(0, 4)]!;
        if (rng.next() < 0.6) sim.command(i, { c: 'cast', slot });
        else sim.command(i, { c: 'cast', slot, ax: rng.range(-8, 8), ay: rng.range(-8, 8), ground: true });
      }
    }
    sim.step();
    if (t % 60 === 0) {
      for (const e of drain(sim)) if (e.t === 'cast') casts.add(e.ability);
      for (const a of w.actors) {
        const bad = [a.x, a.y, a.hp, a.maxHp, a.shield, a.life].filter((v) => !Number.isFinite(v));
        if (bad.length > 0) throw new Error(`NaN on actor ${a.id} (${a.summonDef?.id ?? a.enemyDef?.id ?? 'player'}) at tick ${t}`);
      }
      if (![p.resource, p.ultCharge, p.dmgDone].every(Number.isFinite)) throw new Error(`NaN on the player at tick ${t}`);
      expect(minions(sim).length).toBeLessThan(45);
      expect(w.projectiles.length).toBeLessThan(200);
      expect(w.zones.length).toBeLessThan(16);
      expect(w.delayed.length).toBeLessThan(200);
    }
  }
  const hash = stateHash(sim);
  // everything winds down: no enemies, no casts
  for (const a of w.actors) if (a.enemyDef) a.targetable = a.alive = false;
  setInput(sim, 0);
  if (duo) setInput(sim, 1);
  for (let t = 0; t < 60 * 60; t++) sim.step();
  expect([minions(sim).length, w.projectiles.length, w.zones.length, w.delayed.length]).toEqual([0, 0, 0, 0]);
  expect(w.actors.length).toBe(duo ? 2 : 1);
  return { casts, hash };
}

describe('Dauertest', () => {
  it('60 s with every talent maxed in turn', () => {
    const r = soak(4711, 60, NODES.map((n) => ({ [n.id]: n.maxRank })), false);
    for (const a of ABILITIES) expect(r.casts.has(a.id), a.id).toBe(true);
  }, 120000);

  it('60 s in co-op with whole trees at once', () => {
    const all = TREES.map((t) => Object.fromEntries(DB.talentTrees.get(t).nodes.map((n) => [n.id, n.maxRank])));
    soak(99, 60, [...all, Object.assign({}, ...all) as Record<string, number>], true);
  }, 120000);

  it('is deterministic', () => {
    const chunk = [Object.fromEntries(NODES.map((n) => [n.id, n.maxRank]))];
    expect(soak(7, 12, chunk, true).hash).toBe(soak(7, 12, chunk, true).hash);
  }, 120000);
});
