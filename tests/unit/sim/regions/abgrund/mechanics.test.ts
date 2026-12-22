/** Boss mechanics of the Abgrund in the real arenas: what two players do together and what replaces the partner alone. */
import { describe, expect, it } from 'vitest';
import { Btn, Tile } from '../../../../../src/sim/api';
import { pickEnemy } from '../../../../../src/sim/abilities/targeting';
import { dealDamage } from '../../../../../src/sim/combat/damage';
import { HF } from '../../../../../src/sim/combat/flags';
import type { Actor } from '../../../../../src/sim/core/entities';
import { panelData, panelShare } from '../../../../../src/sim/regions/abgrund/floor';
import { otherHalf } from '../../../../../src/sim/regions/abgrund/risswandler';
import { slabsOf } from '../../../../../src/sim/regions/abgrund/room';
import { choir, verseActive } from '../../../../../src/sim/regions/abgrund/sereth';
import { fallenShare, innerStanding, kanzel, segmentAt, segmentTag } from '../../../../../src/sim/regions/abgrund/segments';
import { coverOf, crossActive, hall, otherTwin } from '../../../../../src/sim/regions/abgrund/twins';
import { isDazed } from '../../../../../src/sim/regions/abgrund/util';
import { put, setInput } from './kit';
import { stage, type Stage } from './stage';

const RISS = 'ab_mb_risswandler';
const TWIN = 'ab_mb_spiegelzwilling';
const SERETH = 'boss_stimme_der_leere';

describe('Risswandler', () => {
  it('phase 1: one half fights, the back of the being takes more', () => {
    const s = stage(RISS, 1);
    s.run(2.5);
    put(s.sim, 0, s.boss.x, s.boss.y + 4);
    s.boss.facing = Math.PI / 2;
    const front = s.hit(0, s.boss, 200, true);
    s.boss.facing = -Math.PI / 2;
    const back = s.hit(0, s.boss, 200, true);
    expect(back / front).toBeCloseTo(1.25, 1);
    const first = s.boss.extra;
    expect(s.until(() => s.boss.extra !== first, 12)).toBe(true);
    expect(s.until(() => s.boss.extra === first, 12)).toBe(true);
  });

  function halves(players: number): { s: Stage; a: Actor; b: Actor } {
    const s = stage(RISS, players, 0.49);
    expect(s.until(() => otherHalf(s.w, s.boss) !== null, 6)).toBe(true);
    s.run(3);
    return { s, a: s.boss, b: otherHalf(s.w, s.boss)! };
  }
  it('phase 2, two players: a half only kneels and rises again when the other one stands too long', () => {
    const { s, a, b } = halves(2);
    s.hit(0, a, 1e7);
    s.run(0.1);
    expect([a.alive, a.targetable, s.said('Eine Hälfte kniet')]).toEqual([true, false, 1]);
    const untouched = b.hp;
    expect(s.until(() => a.targetable, 9)).toBe(true);
    expect(a.hp / a.maxHp).toBeCloseTo(0.2, 1);
    expect(b.hp).toBe(untouched); // no shared wounds in co-op
    // both within the window
    s.hit(0, a, 1e7);
    s.run(3);
    s.hit(1, b, 1e7);
    s.run(0.2);
    expect([a.alive, b.alive]).toEqual([false, false]);
  });
  it('phase 2, alone: half of every wound runs over to the other half', () => {
    const { s, a, b } = halves(1);
    const before = b.hp;
    const lost = s.hit(0, a, a.maxHp * 0.4);
    expect(before - b.hp).toBeCloseTo(lost * 0.5, 0);
    s.hit(0, a, 1e7);
    s.run(1);
    s.hit(0, b, 1e7);
    s.run(0.2);
    expect([a.alive, b.alive]).toEqual([false, false]);
  });
  it('the split tears the plate open: brittle middle, one pair of fields goes out', () => {
    const { s } = halves(2);
    expect(s.w.hazards.filter((h) => h.def.script === 'teleporter').length).toBe(4);
    expect(Array.from(s.w.layout.tiles).filter((t) => t === Tile.Cracked).length).toBeGreaterThan(20);
  });
});

describe('Spiegelzwilling', () => {
  function twins(hp = 1): { s: Stage; own: Actor; other: Actor } {
    const s = stage(TWIN, 2, hp);
    s.run(3);
    const o = otherTwin(s.w, s.boss)!;
    return { s, own: s.boss.s0 === 1 ? s.boss : o, other: s.boss.s0 === 1 ? o : s.boss };
  }
  it('two players: the own mirror image takes half and throws the rest back, the other one does not', () => {
    const { s, own, other } = twins();
    expect(crossActive(s.w, own)).toBe(true);
    s.p[0].hp = s.p[0].maxHp;
    const cross = s.hit(0, other, 200);
    expect(s.p[0].hp).toBe(s.p[0].maxHp);
    const straight = s.hit(0, own, 200);
    expect(straight / cross).toBeCloseTo(0.5, 1);
    expect(s.p[0].hp).toBeLessThan(s.p[0].maxHp);
    // one throw a second, never more
    const hp = s.p[0].hp;
    s.hit(0, own, 200);
    expect(s.p[0].hp).toBe(hp);
    // one pool of life
    s.run(0.1);
    expect(Math.abs(own.hp - other.hp)).toBeLessThan(2);
  });
  it('a throw is capped at 3 % of the health and never kills', () => {
    const { s, own } = twins();
    const p = s.p[0];
    s.hit(0, own, 1e9 / 1e3);
    expect((p.maxHp - p.hp) / p.maxHp).toBeLessThanOrEqual(0.0301);
    s.run(1.2);
    p.hp = 2;
    s.hit(0, own, 1e5);
    expect([p.hp >= 1, s.w.players[0]!.up]).toEqual([true, true]);
  });
  it('the aim assist looks past the own mirror image', () => {
    const { s, own, other } = twins();
    const mid = s.w.layout.tags.center;
    const p = put(s.sim, 0, mid.x, mid.y);
    own.x = mid.x + 3;
    own.y = mid.y - 1;
    other.x = mid.x + 4;
    other.y = mid.y + 1.5;
    s.w.hash.rebuild(s.w.actors);
    expect(pickEnemy(s.w, p, 12, 0, true)?.id).toBe(other.id);
    hall(s.w).restUntil = s.w.time + 5; // the rule rests: the nearer one again
    expect(pickEnemy(s.w, p, 12, 0, true)?.id).toBe(own.id);
  });
  it('the rule rests while a player lies on the ground', () => {
    const { s, own } = twins();
    s.p[1].hp = 1;
    dealDamage(s.w, null, s.p[1], 1e9, 0, HF.Unavoidable | HF.True, 'test', null);
    s.run(0.1);
    expect(s.w.players[1]!.up).toBe(false);
    expect(crossActive(s.w, own)).toBe(false);
  });
  it('alone: one twin whose strokes come back as an echo with half the damage', () => {
    const s = stage(TWIN, 1);
    s.run(3);
    expect(otherTwin(s.w, s.boss)).toBeNull();
    expect(s.until(() => s.boss.ai!.state === 2 || s.boss.ai!.state === 3, 12, 'spiegelhieb', () => put(s.sim, 0, s.boss.x, s.boss.y + 1.8))).toBe(true);
    s.run(0.1);
    expect(s.w.actors.some((a) => a.alive && a.passive && a.enemyDef === s.def)).toBe(true);
  });

  function resonance(players: number): Stage {
    const s = stage(TWIN, players, 0.49);
    s.run(3.5);
    const mid = s.w.layout.tags.center;
    for (let i = 0; i < players; i++) put(s.sim, i, mid.x + i, mid.y);
    expect(s.until(() => s.state('spiegelresonanz') === 1, 12, 'spiegelresonanz')).toBe(true);
    return s;
  }
  const dazed = (s: Stage): boolean => s.said('Der Spiegel bricht') === 1 && isDazed(s.w, s.boss);
  it('resonance, two players: both soul acts within two seconds break the mirror', () => {
    const s = resonance(2);
    s.w.addSoulEnergy(100);
    s.run(0.3);
    setInput(s.sim, 0, 0, 0, Btn.Soul);
    setInput(s.sim, 1, 0, 0, Btn.Soul);
    s.until(() => dazed(s), 2);
    expect(dazed(s)).toBe(true);
    const open = s.hit(0, s.boss, 100);
    expect(open).toBeGreaterThan(125);
  });
  it('resonance, two players: one voice alone is no answer; who stands behind a slab stays unharmed', () => {
    const s = resonance(2);
    const slab = slabsOf(s.w)[0].prop;
    const mid = s.w.layout.tags.center;
    const d = Math.hypot(slab.x - mid.x, slab.y - mid.y);
    const at = put(s.sim, 0, slab.x + ((slab.x - mid.x) / d) * 1.6, slab.y + ((slab.y - mid.y) / d) * 1.6);
    expect(coverOf(s.w, at, 3)).toBeGreaterThanOrEqual(0);
    const hp = [at.hp, s.p[1].hp];
    s.w.players[0]!.lastSoulActT = s.w.time + 0.01;
    expect(s.until(() => s.state('spiegelresonanz') !== 1, 8)).toBe(true);
    s.run(0.1);
    expect(s.said('Der Spiegel bricht')).toBe(0);
    expect(at.hp).toBe(hp[0]);
    expect(s.p[1].hp).toBeLessThan(hp[1]);
    expect(slabsOf(s.w)[0].brokenUntil).toBeGreaterThan(s.w.time); // the slab paid for it
    // whoever joins now finds it broken; when it has healed, everybody hears that, too
    const held = (): (string | undefined)[] => (s.w.layout.holds ?? []).filter((h) => h.key === 'slab_0').map((h) => h.change);
    expect(held()).toEqual(['ab_slab_broken_0']);
    expect(s.until(() => slabsOf(s.w)[0].brokenUntil <= s.w.time, 40)).toBe(true);
    s.run(0.2);
    expect(held()).toEqual(['ab_slab_whole_0']);
  });
  it('resonance, alone: a soul echo at the crystal and the own soul act', () => {
    const s = resonance(1);
    const it0 = s.w.interactables.find((i) => i.active && i.tag === 'ab_echo')!;
    s.w.players[0]!.lastSoulActT = s.w.time + 0.01;
    s.run(0.1);
    expect(dazed(s)).toBe(false);
    it0.onUse!(s.w, it0, 0);
    s.run(0.1);
    expect(dazed(s)).toBe(true);
  });
  it('phase 2: panels fade with a warning, never too many, never all under both players', () => {
    const s = stage(TWIN, 2, 0.49);
    let most = 0;
    let warned = 0;
    s.until(() => false, 40, null, () => {
      most = Math.max(most, panelShare(s.w));
      warned += s.w.hazards.some((h) => panelData(h)?.fade?.state === 1) ? 1 : 0;
    });
    expect(warned).toBeGreaterThan(60);
    expect(most).toBeGreaterThan(0.05);
    expect(most).toBeLessThanOrEqual(0.45);
  });
});

describe('Die Stimme der Leere', () => {
  function verse(players: number, ngPlus = false): Stage {
    const s = stage(SERETH, players, 1, { ngPlus });
    s.run(3);
    for (let i = 0; i < players; i++) put(s.sim, i, 18 + i * 4, 24);
    s.boss.hp = s.boss.maxHp * 0.79;
    expect(s.until(() => verseActive(s.w), 6)).toBe(true);
    return s;
  }
  const crystal = (s: Stage, i: number): Actor => s.w.getAlive(choir(s.w).crystals[i].id)!;
  const broken = (s: Stage): boolean => s.said('Der Vers bricht') === 1;
  it('two players: each strikes one crystal within two seconds', () => {
    const s = verse(2);
    expect(s.boss.invulnT).toBeGreaterThan(5);
    s.hit(0, crystal(s, 0), 50);
    s.hit(0, crystal(s, 1), 50);
    s.run(0.2);
    expect(broken(s), 'one player for both').toBe(false);
    s.run(2);
    s.hit(1, crystal(s, 1), 50);
    s.run(0.1);
    expect(broken(s), 'too late').toBe(false);
    s.hit(0, crystal(s, 0), 50);
    s.run(0.1);
    expect(broken(s)).toBe(true);
    expect(s.hit(0, s.boss, 100)).toBeGreaterThan(125);
    s.run(5);
    expect(s.boss.ai!.state).toBe(0); // mute: no attack
  });
  it('alone: an echo holds one crystal, the player strikes the other', () => {
    const s = verse(1);
    s.hit(0, crystal(s, 0), 50);
    s.hit(0, crystal(s, 1), 50);
    s.run(0.1);
    expect(broken(s)).toBe(false);
    const c = choir(s.w).crystals[0].it!;
    expect(c.usable).toBe(true);
    c.onUse!(s.w, c, 0);
    s.run(2.5);
    s.hit(0, crystal(s, 1), 50);
    s.run(0.1);
    expect(broken(s)).toBe(true);
  });
  it('NG+: only a resonance breaks it; striking crystals fills the soul energy', () => {
    const s = verse(2, true);
    const energy = s.w.soulEnergy;
    s.hit(0, crystal(s, 0), 50);
    s.hit(1, crystal(s, 1), 50);
    s.run(0.1);
    expect(broken(s)).toBe(false);
    expect(s.w.soulEnergy).toBeGreaterThan(energy + 10);
    s.w.addSoulEnergy(100);
    setInput(s.sim, 0, 0, 0, Btn.Soul);
    setInput(s.sim, 1, 0, 0, Btn.Soul);
    s.until(() => broken(s), 1.5);
    expect(broken(s)).toBe(true);
  });
  it('a completed verse hits everybody, is announced and does not kill from full health', () => {
    const s = verse(2);
    const from = s.w.time;
    expect(s.until(() => !verseActive(s.w), 14)).toBe(true);
    s.run(0.2);
    expect(choir(s.w).completed).toBe(1);
    const last = s.rec.teles.filter((t) => t.hostile && t.shape.k === 'circle' && t.shape.r >= 20 && t.t > from);
    expect(last.length).toBeGreaterThan(0);
    for (const p of s.p) expect(s.rec.damage.some((d) => d.target === p.id && d.t > last[0].t + 1)).toBe(true);
  });
  it('phase 2: all five quotes come before one is repeated', () => {
    const s = stage(SERETH, 2, 0.6);
    choir(s.w).spoken = 7;
    const seen: string[] = [];
    s.until(() => seen.length >= 10, 200, null, () => {
      const q = s.boss.ai!;
      const id = s.def.attacks[q.atkIdx]?.id ?? '';
      if (q.state === 1 && id.startsWith('zitat_') && seen[seen.length - 1] !== id) seen.push(id);
    });
    expect(new Set(seen.slice(0, 5)).size).toBe(5);
    expect(new Set(seen.slice(5, 10)).size).toBe(5);
  }, 30000);
  it('phase 3: segments fall for good, enough stays, the crystals stay, whoever falls comes back', () => {
    const s = stage(SERETH, 1, 0.28);
    choir(s.w).spoken = 7;
    const k = kanzel(s.w);
    let falls = 0;
    s.until(() => false, 130, null, () => {
      const p = s.p[0];
      const i = Math.floor(p.y) * s.w.layout.w + Math.floor(p.x);
      if (s.w.layout.tiles[i] === Tile.Pit) falls++;
      const seg = [...k.state].findIndex((v, n) => v === 1 && n !== segmentAt(p.x - k.cx, p.y - k.cy));
      // walk onto what is about to go
      if (seg >= 0) s.w.layout.tiles[k.cells[seg][0]] !== Tile.Pit && s.w.time % 20 < 0.02 && put(s.sim, 0, (k.cells[seg][5] % s.w.layout.w) + 0.5, Math.floor(k.cells[seg][5] / s.w.layout.w) + 0.5);
    });
    expect(fallenShare(s.w)).toBeGreaterThan(0.2);
    expect(fallenShare(s.w)).toBeLessThanOrEqual(0.4);
    expect(innerStanding(s.w)).toBeGreaterThanOrEqual(4);
    for (const c of [0, 1]) expect(k.state[k.crystalSeg[c]]).toBe(0);
    // the layout knows every segment that is gone
    const gone = (s.w.layout.holds ?? []).filter((h) => h.change.startsWith('ab_segment_fallen_')).map((h) => h.key).sort();
    expect(gone.length).toBeGreaterThan(0);
    expect(gone).toEqual([...k.state].flatMap((v, n) => (v === 2 ? [segmentTag(n)] : [])).sort());
    expect(falls).toBeLessThan(120); // nobody hangs in the void
    const p = s.p[0];
    expect([Tile.Floor, Tile.FloorAlt] as number[]).toContain(s.w.layout.tiles[Math.floor(p.y) * s.w.layout.w + Math.floor(p.x)]);
    expect(s.said('Die Schwerkraft kippt')).toBe(1);
  }, 40000);
  it('Widerhall repeats what she has just sung from the same place, announced again', () => {
    const s = stage(SERETH, 1);
    choir(s.w).spoken = 7;
    s.run(3);
    expect(s.until(() => s.state('widerhall') === 1, 60, 'silbe', () => (s.boss.ai!.cds[s.def.attacks.findIndex((a) => a.id === 'widerhall')] = 0))).toBe(true);
    const from = s.w.time;
    s.run(3);
    expect(s.rec.teles.some((t) => t.hostile && t.t > from)).toBe(true);
  }, 30000);
});
