import { playerDowned } from '../../../../src/sim/coop/revive';
import { describe, expect, it } from 'vitest';
import type { BossDef } from '../../../../src/data/types';
import { EntFlag } from '../../../../src/sim/api';
import { brainOf } from '../../../../src/sim/ai/brain';
import { ENRAGE_WARNING, bossFightTime } from '../../../../src/sim/bosses';
import { dealDamage } from '../../../../src/sim/combat/damage';
import { HF } from '../../../../src/sim/combat/flags';
import type { Actor } from '../../../../src/sim/core/entities';
import { S } from '../../../../src/sim/core/stats';
import { aiAttackAllowed } from '../../../../src/sim/enemies/ai';
import { fillRect } from '../../../../src/sim/world/grid';
import { Tile } from '../../../../src/sim/api';
import { DB, Recorder, attack, bossDef, circleArena, enemy, loadout, mkRoom, openRoom, put, spawn, sturdy } from './kit';

const hurt = (sim: ReturnType<typeof mkRoom>, src: Actor, tgt: Actor, amount: number): number => dealDamage(sim.world, src, tgt, amount, 0, HF.NoCrit | HF.True | HF.Unavoidable, null, null);

function mkBoss(id: string, over: Partial<BossDef>): BossDef {
  return bossDef({
    ...enemy(`${id}_base`, 'boss', []),
    id,
    name: 'Prüfstein',
    title: 'Der Geprüfte',
    category: 'boss',
    hp: 10000,
    damage: 20,
    radius: 1,
    speed: 0,
    attacks: [attack(`${id}_hit`, 'melee_arc', { range: [0, 3], cooldown: 2 })],
    phases: [{ name: 'Eins', hpBelow: 1, attacks: [`${id}_hit`] }],
    arena: 'none',
    trophy: 'x',
    lore: '',
    ...over,
  } as BossDef);
}

enemy('t_boss_add', 'chaser', [], { hp: 30, speed: 0 });

describe('boss framework', () => {
  it('switches phases at the hp thresholds, is invulnerable during the transition and uses per-phase attack sets', () => {
    mkBoss('t_fw_phases', {
      speed: 3,
      attacks: [
        attack('t_fw_phases_hit', 'melee_arc', { range: [0, 3], cooldown: 1.5 }),
        attack('t_fw_phases_shot', 'shot', { range: [0, 20], cooldown: 1.5, proj: 'enemy_bolt', dtype: 'shadow' }),
        attack('t_fw_phases_ring', 'ring', { range: [0, 20], cooldown: 2, proj: 'enemy_bolt', dtype: 'fire', params: { count: 8, firstDelay: 1 } }),
        attack('t_fw_phases_hard', 'slam', { range: [0, 20], cooldown: 2, minDifficulty: 2 }),
        attack('t_fw_phases_ng', 'slam', { range: [0, 20], cooldown: 2, ngPlus: true }),
      ],
      phases: [
        { name: 'Eins', hpBelow: 1, attacks: ['t_fw_phases_hit'], music: 'music_t_p1' },
        { name: 'Zwei', hpBelow: 0.6, attacks: ['t_fw_phases_shot', 't_fw_phases_hard', 't_fw_phases_ng'], onEnter: { announce: 'Zweite Phase', duration: 2 }, music: 'music_t_p2', dmgMul: 1.5, speedMul: 1.2, arenaState: 't_state_2' },
        { name: 'Drei', hpBelow: 0.3, attacks: ['t_fw_phases_ring'], onEnter: { announce: 'Dritte Phase', duration: 1.5 }, music: 'music_t_p3' },
      ],
    });
    const sim = mkRoom([loadout('vernichter')], openRoom());
    const w = sim.world;
    const p = sturdy(sim, 0);
    put(sim, 0, 22, 15);
    const b = spawn(w, 't_fw_phases', 20, 15);
    const def = b.enemyDef as BossDef;
    const rec = new Recorder(sim);
    rec.run(3);
    expect(sim.run.boss).toMatchObject({ phase: 0, phaseCount: 3, phaseName: 'Eins', special: -1 });
    expect(rec.events.some((e) => e.t === 'music' && e.id === 'music_t_p1')).toBe(true);
    expect(rec.damage.some((d) => d.target === p.id)).toBe(true);
    // 61 % → still phase one
    hurt(sim, p, b, b.maxHp * 0.39);
    rec.run(0.1);
    expect(sim.run.boss!.phase).toBe(0);
    // below 60 %: phase two starts while a melee attack may be running → cancelled, invulnerable for 2 s
    for (let i = 0; i < 300 && b.ai!.state !== 1; i++) rec.run(1 / 60);
    expect(b.ai!.state).toBe(1);
    hurt(sim, p, b, b.maxHp * 0.02);
    rec.run(1 / 60);
    expect(sim.run.boss).toMatchObject({ phase: 1, phaseName: 'Zwei' });
    expect(b.ai!.state).toBe(0);
    expect(rec.events.some((e) => e.t === 'bossPhase' && e.phase === 1 && e.music === 'music_t_p2')).toBe(true);
    expect(rec.events.some((e) => e.t === 'announce' && e.text === 'Zweite Phase')).toBe(true);
    expect(rec.events.some((e) => e.t === 'env' && e.change === 't_state_2')).toBe(true);
    const hp = b.hp;
    const evMark = rec.events.length;
    expect(hurt(sim, p, b, 500)).toBe(0);
    rec.run(1.5);
    expect(hurt(sim, p, b, 500)).toBe(0);
    expect(b.hp).toBe(hp);
    // the boss gathers itself: no attack starts during the transition
    expect(rec.events.slice(evMark).some((e) => e.t === 'telegraph')).toBe(false);
    rec.run(0.7);
    expect(hurt(sim, p, b, 500)).toBe(500);
    // phase two only shoots (shadow); the gated attacks stay locked on Wanderer
    rec.run(6);
    const p2 = rec.events.slice(evMark).filter((e) => e.t === 'damage' && e.source === b.id && e.target === p.id);
    expect(p2.length).toBeGreaterThan(0);
    expect(p2.every((e) => e.t === 'damage' && e.dtype === 'shadow')).toBe(true);
    expect(aiAttackAllowed(w, def, b.ai!, def.attacks[3])).toBe(false);
    expect(aiAttackAllowed(w, def, b.ai!, def.attacks[4])).toBe(false);
    w.difficultyId = 'albtraum';
    expect(aiAttackAllowed(w, def, b.ai!, def.attacks[3])).toBe(true);
    w.ngPlus = true;
    expect(aiAttackAllowed(w, def, b.ai!, def.attacks[4])).toBe(true);
    expect(aiAttackAllowed(w, def, b.ai!, def.attacks[0])).toBe(false); // not in this phase
    w.difficultyId = 'wanderer';
    w.ngPlus = false;
    // straight to phase three: stat multipliers of phase two are replaced, firstDelay is armed
    refresh(b);
    expect(b.stats[S.weaponDamage] * (1 + b.statAdd[S.power]) * b.statMul[S.power]).toBeCloseTo(b.stats[S.weaponDamage] * 1.5);
    hurt(sim, p, b, b.maxHp * 0.35);
    rec.run(1 / 60);
    expect(sim.run.boss).toMatchObject({ phase: 2, phaseName: 'Drei' });
    expect(b.ai!.cds[2]).toBeGreaterThan(2.3); // firstDelay 1 + transition 1.5
    rec.run(6);
    expect(rec.events.some((e) => e.t === 'damage' && e.source === b.id && e.dtype === 'fire')).toBe(true);
    // death clears the boss frame
    b.invulnT = 0;
    hurt(sim, p, b, 1e9);
    rec.run(0.1);
    expect(sim.run.boss).toBeNull();
    expect(w.counters.bossKilled).toBe('t_fw_phases');
  });

  it('enrage timer: warning, then a permanent enrage using the boss’s own enrage attack', () => {
    mkBoss('t_fw_enrage', {
      enrageAfter: ENRAGE_WARNING + 3,
      attacks: [attack('t_fw_enrage_hit', 'melee_arc', { range: [0, 3], cooldown: 2 }), attack('t_fw_enrage_rage', 'enrage', { name: 'Letzter Zorn', weight: 0, cooldown: 999, params: { dmgMul: 2, speedMul: 1.5, cdMul: 0.5 } })],
      phases: [{ name: 'Eins', hpBelow: 1, attacks: ['t_fw_enrage_hit'] }],
    });
    const sim = mkRoom([loadout('vernichter')], openRoom());
    sturdy(sim, 0);
    put(sim, 0, 22, 15);
    const b = spawn(sim.world, 't_fw_enrage', 20, 15);
    const rec = new Recorder(sim);
    rec.run(2.5);
    expect(rec.events.filter((e) => e.t === 'announce' && e.style === 'warning').length).toBe(0);
    rec.run(1.5);
    expect(rec.events.filter((e) => e.t === 'announce' && e.style === 'warning').length).toBe(1);
    expect(b.flags & EntFlag.Enraged).toBeFalsy();
    rec.run(ENRAGE_WARNING);
    expect(bossFightTime(b)).toBeGreaterThan(ENRAGE_WARNING + 3);
    expect(b.flags & EntFlag.Enraged).toBeTruthy();
    expect(rec.events.some((e) => e.t === 'announce' && e.text === 'Letzter Zorn')).toBe(true);
    refresh(b);
    expect(b.statMul[S.power]).toBeCloseTo(2);
    expect(brainOf(b.ai!)!.cdRate).toBeCloseTo(2);
  });
});

function refresh(a: Actor): void {
  a.statsDirty = true;
}

describe('boss mechanics', () => {
  function runeBoss(): void {
    mkBoss('t_fw_rune', {
      attacks: [
        attack('t_fw_rune_hit', 'melee_arc', { range: [0, 2], cooldown: 3 }),
        attack('t_fw_rune_m', 'rune_channel', { name: 'Runenschild', weight: 0, dmg: 0, params: { runes: 2, hold: 3, soloHold: 5, radius: 1.8, firstDelay: 1, interval: 30, shieldTime: 12, stun: 4, vuln: 0.5, failPct: 0.25 } }),
      ],
      phases: [{ name: 'Eins', hpBelow: 1, attacks: ['t_fw_rune_hit'], mechanics: ['rune_channel'] }],
    });
  }

  it('rune_channel (co-op): the shield only breaks while both players hold two different runes', () => {
    runeBoss();
    const layout = circleArena(15);
    const sim = mkRoom([loadout('vernichter'), loadout('arkanistin')], layout);
    const w = sim.world;
    const a = sturdy(sim, 0);
    sturdy(sim, 1);
    const c = layout.tags.center;
    put(sim, 0, c.x - 2, c.y + 10);
    put(sim, 1, c.x + 2, c.y + 10);
    const b = spawn(w, 't_fw_rune', c.x, c.y);
    const rec = new Recorder(sim);
    rec.run(0.5);
    expect(hurt(sim, a, b, 100)).toBe(100);
    rec.run(1);
    // shield up: two rune circles (soul style, not hostile), special bar at 0, boss cannot be hurt
    const runes = rec.teles.filter((t) => !t.hostile && t.shape.k === 'circle');
    expect(runes.length).toBe(2);
    expect(sim.run.boss).toMatchObject({ special: 0, specialLabel: 'Runenschild' });
    expect(b.flags & EntFlag.Shielded).toBeTruthy();
    expect(hurt(sim, a, b, 100)).toBe(0);
    expect(rec.events.some((e) => e.t === 'announce' && e.sub === 'Haltet gemeinsam die leuchtenden Runen!')).toBe(true);
    // one player on a rune: no progress
    put(sim, 0, runes[0].x, runes[0].y);
    rec.run(2);
    expect(sim.run.boss!.special).toBe(0);
    // both on the same rune: still nothing
    put(sim, 1, runes[0].x + 0.5, runes[0].y);
    rec.run(2);
    expect(sim.run.boss!.special).toBe(0);
    // each on their own rune: progress, leaving lets it decay, staying 3 s breaks the shield
    put(sim, 1, runes[1].x, runes[1].y);
    rec.run(1.5);
    expect(sim.run.boss!.special).toBeCloseTo(0.5, 1);
    put(sim, 1, c.x, c.y + 12);
    rec.run(1);
    expect(sim.run.boss!.special).toBeLessThan(0.4);
    expect(hurt(sim, a, b, 100)).toBe(0);
    put(sim, 1, runes[1].x, runes[1].y);
    rec.run(2.6);
    expect(rec.events.some((e) => e.t === 'announce' && e.text === 'Der Schild bricht!')).toBe(true);
    expect(sim.run.boss!.special).toBe(-1);
    expect(b.flags & EntFlag.Shielded).toBeFalsy();
    // reeling: vulnerable (+50 %) and not attacking
    expect(hurt(sim, a, b, 100)).toBeCloseTo(150);
    expect(brainOf(b.ai!)!.staggerUntil).toBeGreaterThan(sim.time + 3);
    expect(rec.events.filter((e) => e.t === 'telegraphEnd').length).toBeGreaterThanOrEqual(2);
  });

  it('rune_channel (solo): one rune, held longer; ignoring it discharges the shield into the player', () => {
    runeBoss();
    const layout = circleArena(15);
    let sim = mkRoom([loadout('vernichter')], layout);
    let a = sturdy(sim, 0);
    const c = layout.tags.center;
    put(sim, 0, c.x, c.y + 10);
    let b = spawn(sim.world, 't_fw_rune', c.x, c.y);
    let rec = new Recorder(sim);
    rec.run(1.5);
    const runes = rec.teles.filter((t) => !t.hostile && t.shape.k === 'circle');
    expect(runes.length).toBe(1);
    expect(rec.events.some((e) => e.t === 'announce' && e.sub === 'Haltet die leuchtende Rune!')).toBe(true);
    put(sim, 0, runes[0].x, runes[0].y);
    rec.run(3.5);
    // the co-op hold time (3 s) is not enough alone
    expect(hurt(sim, a, b, 100)).toBe(0);
    expect(sim.run.boss!.special).toBeGreaterThan(0.6);
    rec.run(1.7);
    expect(rec.events.some((e) => e.t === 'announce' && e.text === 'Der Schild bricht!')).toBe(true);
    expect(hurt(sim, a, b, 100)).toBeCloseTo(150);

    // timeout
    sim = mkRoom([loadout('vernichter')], layout);
    a = sturdy(sim, 0);
    put(sim, 0, c.x, c.y + 12);
    b = spawn(sim.world, 't_fw_rune', c.x, c.y);
    rec = new Recorder(sim);
    rec.run(1.5);
    const hp = a.hp;
    rec.run(12.2);
    expect(rec.events.some((e) => e.t === 'announce' && e.text === 'Die Runen erlöschen!')).toBe(true);
    expect(a.hp).toBeCloseTo(hp - a.maxHp * 0.25, -2);
    expect(hurt(sim, a, b, 100)).toBe(100);
    // the special bar is free again (the stagger bar of combat/impact may use it)
    expect(sim.run.boss!.specialLabel).not.toBe('Runenschild');
  });

  /** The Waldhüter's own rune parameters; whoever plays runs to the glowing runes. Returns the rune positions per round. */
  function wanderingRunes(players: number, ngPlus: boolean): { rounds: { x: number; y: number }[][]; broken: number; bar: number[]; runner: boolean } {
    const carrier = DB.enemies.get('boss_waldhueter').attacks.find((a) => a.pattern === 'rune_channel')!;
    mkBoss('t_fw_rune_ng', {
      attacks: [attack('t_fw_rune_ng_m', 'rune_channel', { name: 'Rindenpanzer', weight: 0, dmg: 0, params: { ...carrier.params, firstDelay: 0.5 } })],
      phases: [{ name: 'Eins', hpBelow: 1, attacks: [], mechanics: ['rune_channel'] }],
    });
    const layout = circleArena(15);
    const sim = mkRoom(players === 2 ? [loadout('vernichter'), loadout('arkanistin')] : [loadout('vernichter')], layout, { ngPlus });
    for (let i = 0; i < players; i++) put(sim, i, layout.tags.center.x + i, layout.tags.center.y + 8);
    for (let i = 0; i < players; i++) sturdy(sim, i);
    spawn(sim.world, 't_fw_rune_ng', layout.tags.center.x, layout.tags.center.y);
    const rec = new Recorder(sim);
    const out = { rounds: [] as { x: number; y: number }[][], broken: -1, bar: [] as number[], runner: false };
    let known = 0;
    rec.run(30, () => {
      if (out.broken >= 0) return;
      const runes = rec.teles.filter((t) => !t.hostile && t.shape.k === 'circle');
      if (runes.length > known) {
        const fresh = runes.slice(known);
        known = runes.length;
        out.rounds.push(fresh.map((r) => ({ x: r.x, y: r.y })));
        fresh.forEach((r, i) => put(sim, i, r.x, r.y));
      }
      if (sim.run.boss && sim.run.boss.specialLabel === 'Rindenpanzer') out.bar.push(sim.run.boss.special ?? -1);
      if (rec.events.some((e) => e.t === 'announce' && e.text === 'Der Schild bricht!')) out.broken = sim.time;
    });
    out.runner = rec.events.some((e) => e.t === 'announce' && e.text === 'Die Runen wandern!');
    return out;
  }
  it('rune_channel in Ewige Finsternis: the Waldhüter\'s runes wander once before the shield breaks', () => {
    for (const players of [1, 2]) {
      const plain = wanderingRunes(players, false);
      expect(plain.rounds.length).toBe(1);
      expect(plain.runner).toBe(false);
      expect(plain.broken).toBeGreaterThan(0);
      const ng = wanderingRunes(players, true);
      expect(ng.runner).toBe(true);
      expect(ng.rounds.map((r) => r.length)).toEqual([players, players]);
      // other runes than before, the bar goes on where it stood, twice the holding time
      for (const r of ng.rounds[1]) for (const q of ng.rounds[0]) expect(Math.hypot(r.x - q.x, r.y - q.y)).toBeGreaterThan(3);
      for (let i = 1; i < ng.bar.length; i++) if (ng.bar[i] >= 0) expect(ng.bar[i]).toBeGreaterThanOrEqual(ng.bar[i - 1] - 0.02);
      expect(ng.broken - plain.broken).toBeCloseTo(players === 2 ? 3 : 5, 0);
    }
  });

  it('soul_tether: together / apart in co-op, a soul anchor replaces the partner in solo', () => {
    mkBoss('t_fw_tether', {
      attacks: [attack('t_fw_tether_m', 'soul_tether', { name: 'Seelenfessel', weight: 0, dmg: 0, params: { mode: 0, dist: 6, firstDelay: 0.5, warn: 1, duration: 4, interval: 60, dps: 0.1, tick: 0.5 } })],
      phases: [{ name: 'Eins', hpBelow: 1, attacks: [], mechanics: ['soul_tether'] }],
    });
    mkBoss('t_fw_tether_apart', {
      attacks: [attack('t_fw_tether_apart_m', 'soul_tether', { name: 'Seelenriss', weight: 0, dmg: 0, params: { mode: 1, dist: 6, firstDelay: 0.5, warn: 1, duration: 4, interval: 60, dps: 0.1, tick: 0.5 } })],
      phases: [{ name: 'Eins', hpBelow: 1, attacks: [], mechanics: ['soul_tether'] }],
    });
    const run = (bossId: string, players: number, gap: number): { lost: number; rec: Recorder } => {
      const sim = mkRoom(players === 2 ? [loadout('vernichter'), loadout('arkanistin')] : [loadout('vernichter')], openRoom());
      const a = sturdy(sim, 0, 10000);
      if (players === 2) sturdy(sim, 1, 10000);
      put(sim, 0, 10, 10);
      if (players === 2) put(sim, 1, 10 + gap, 10);
      spawn(sim.world, bossId, 30, 20);
      const rec = new Recorder(sim);
      rec.run(1);
      // solo: the anchor is where the player stood when the tether was announced
      if (players === 1) put(sim, 0, 10 + gap, 10);
      rec.run(5.2);
      return { lost: a.maxHp - a.hp, rec };
    };
    expect(run('t_fw_tether', 2, 3).lost).toBe(0);
    const far = run('t_fw_tether', 2, 9);
    expect(far.lost).toBeCloseTo(10000 * 0.1 * 4, -2);
    expect(far.rec.events.some((e) => e.t === 'announce' && e.sub === 'Bleibt beisammen!')).toBe(true);
    expect(run('t_fw_tether_apart', 2, 9).lost).toBe(0);
    expect(run('t_fw_tether_apart', 2, 3).lost).toBeGreaterThan(3000);
    // solo
    expect(run('t_fw_tether', 1, 2).lost).toBe(0);
    const solo = run('t_fw_tether', 1, 9);
    expect(solo.lost).toBeGreaterThan(3000);
    expect(solo.rec.events.some((e) => e.t === 'announce' && e.sub === 'Bleibt beim Seelenanker!')).toBe(true);
    expect(run('t_fw_tether_apart', 1, 9).lost).toBe(0);

    // the partner falls while the tether is up: nobody is left to keep a distance to
    for (const id of ['t_fw_tether', 't_fw_tether_apart']) {
      const sim = mkRoom([loadout('vernichter'), loadout('arkanistin')], openRoom());
      const a = sturdy(sim, 0, 10000);
      sturdy(sim, 1, 10000);
      put(sim, 0, 10, 10);
      put(sim, 1, id === 't_fw_tether' ? 13 : 19, 10);
      spawn(sim.world, id, 30, 20);
      const rec = new Recorder(sim);
      rec.run(2);
      playerDowned(sim.world, sim.world.players[1]!);
      rec.run(3.5);
      expect(a.maxHp - a.hp, id).toBe(0);
    }
  });

  it('split_soak: the damage is divided among the players in the circle; alone it hits in full; solo the echo carries half', () => {
    mkBoss('t_fw_soak', {
      damage: 100,
      attacks: [attack('t_fw_soak_m', 'split_soak', { name: 'Geteilte Last', weight: 0, dmg: 6, windup: 2, dtype: 'soul', params: { firstDelay: 0.5, interval: 60, radius: 3, sharedMul: 1, soloMul: 0.5 } })],
      phases: [{ name: 'Eins', hpBelow: 1, attacks: [], mechanics: ['split_soak'] }],
    });
    const run = (players: number, together: boolean): { a: number; b: number; rec: Recorder } => {
      const sim = mkRoom(players === 2 ? [loadout('vernichter'), loadout('arkanistin')] : [loadout('vernichter')], openRoom());
      const a = sturdy(sim, 0, 100000);
      const b = players === 2 ? sturdy(sim, 1, 100000) : null;
      for (const pl of sim.world.players) if (pl) for (let i = 0; i < 12; i++) pl.actor.base.add[S.res_physical + i] = 0;
      put(sim, 0, 10, 10);
      if (b) put(sim, 1, together ? 11.5 : 20, 10);
      spawn(sim.world, 't_fw_soak', 30, 20);
      const rec = new Recorder(sim);
      rec.run(3);
      return { a: a.maxHp - a.hp, b: b ? b.maxHp - b.hp : 0, rec };
    };
    const full = 100 * 6;
    const shared = run(2, true);
    expect(shared.a + shared.b).toBeCloseTo(full, -1);
    expect(shared.a).toBeCloseTo(shared.b, -1);
    expect(shared.rec.teles.some((t) => t.follow > 0 && t.shape.k === 'circle' && t.dur === 2)).toBe(true);
    const alone = run(2, false);
    // the marked player (the one not marked last time → index 1 first) stands alone and takes everything
    expect(alone.a + alone.b).toBeCloseTo(full, -1);
    expect(Math.min(alone.a, alone.b)).toBe(0);
    const solo = run(1, true);
    expect(solo.a).toBeCloseTo(full * 0.5, -1);
  });

  it('add_waves spawns the carrier’s summon up to the cap; arena_hazard_cycle announces every strike', () => {
    mkBoss('t_fw_adds', {
      attacks: [
        attack('t_fw_adds_m', 'add_waves', { weight: 0, dmg: 0, summon: 't_boss_add', params: { firstDelay: 0.5, interval: 2, count: 2, countCoop: 3, cap: 5 } }),
        attack('t_fw_adds_h', 'arena_hazard_cycle', { weight: 0, dmg: 1, dtype: 'nature', params: { firstDelay: 0.5, interval: 2, count: 4, radius: 2, warn: 1, nearPlayers: 1, nearRadius: 0.5, minRadius: 2, maxRadius: 8 } }),
      ],
      phases: [{ name: 'Eins', hpBelow: 1, attacks: [], mechanics: ['add_waves', 'arena_hazard_cycle'] }],
    });
    const layout = circleArena(14);
    const sim = mkRoom([loadout('vernichter')], layout);
    const p = sturdy(sim, 0);
    const c = layout.tags.center;
    put(sim, 0, c.x + 6, c.y);
    const b = spawn(sim.world, 't_fw_adds', c.x, c.y, { level: 6 });
    const rec = new Recorder(sim);
    rec.run(1);
    const adds = (): Actor[] => sim.world.actors.filter((x) => x.alive && x.spawnedBy === b.id);
    expect(adds().length).toBe(2);
    expect(adds()[0].level).toBe(6);
    rec.run(8);
    expect(adds().length).toBe(5);
    // hazard strikes: four circles per cycle, one of them on the player; standing still gets hit, always announced
    const circles = rec.teles.filter((t) => t.hostile && t.shape.k === 'circle' && t.shape.r === 2);
    expect(circles.length).toBeGreaterThanOrEqual(16);
    const hits = rec.damage.filter((d) => d.target === p.id && d.source === b.id);
    expect(hits.length).toBeGreaterThanOrEqual(3);
    for (const h of hits) expect(rec.announced(h, 0.8, 0.9)).toBe(true);
    expect(rec.events.some((e) => e.t === 'env' && e.change === 'arena_hazard_cycle')).toBe(true);
    // and seen: something is on its way from the boss to every mark for as long as it is announced
    const omens = rec.events.filter((e) => e.t === 'vfx' && e.fx === 'omen_nature') as { x: number; y: number; dur?: number; ent?: number }[];
    expect(omens.length).toBeGreaterThanOrEqual(16);
    expect(omens.every((o) => o.ent === b.id && (o.dur ?? 0) >= 1 && circles.some((t) => Math.hypot(t.x - o.x, t.y - o.y) < 0.01))).toBe(true);
  });

  it('weak_point: armoured until a dodged charge crashes into a pillar, then a damage window', () => {
    mkBoss('t_fw_weak', {
      speed: 4,
      attacks: [
        attack('t_fw_weak_run', 'charge', { range: [3, 20], cooldown: 6, windup: 0.8, params: { length: 14, width: 1.8, speed: 15, wallStun: 3, needsLos: 0 } }),
        attack('t_fw_weak_m', 'weak_point', { name: 'Plattenpanzer', weight: 0, dmg: 0, params: { guard: 0.5, vuln: 0.6 } }),
      ],
      phases: [{ name: 'Eins', hpBelow: 1, attacks: ['t_fw_weak_run'], mechanics: ['weak_point'] }],
    });
    const layout = openRoom(40, 30);
    fillRect(layout, 30, 5, 2, 20, Tile.Wall);
    const sim = mkRoom([loadout('vernichter')], layout);
    const p = sturdy(sim, 0);
    put(sim, 0, 26, 15);
    const b = spawn(sim.world, 't_fw_weak', 16, 15);
    const rec = new Recorder(sim);
    rec.run(0.2);
    expect(hurt(sim, p, b, 100)).toBeCloseTo(50);
    expect(sim.run.boss!.specialLabel).not.toBe('Schwachpunkt');
    // wait for the locked lane, then step aside: he hits the wall
    for (let i = 0; i < 400 && rec.teles.length < 2; i++) rec.run(1 / 60);
    put(sim, 0, 26, 21);
    rec.run(1.4);
    expect(brainOf(b.ai!)!.exposedUntil).toBeGreaterThan(sim.time);
    expect(sim.run.boss).toMatchObject({ specialLabel: 'Schwachpunkt' });
    expect(sim.run.boss!.special).toBeGreaterThan(0.4);
    expect(rec.events.some((e) => e.t === 'announce' && e.text === 'Schwachpunkt offen!')).toBe(true);
    expect(hurt(sim, p, b, 100)).toBeCloseTo(160);
    // the window closes again
    rec.run(3);
    expect(sim.run.boss!.special).toBe(-1);
    expect(hurt(sim, p, b, 100)).toBeCloseTo(50);
  });
});
