/**
 * The three documented builds (docs/classes/vernichter.md § 4): they compile cleanly, kill in the time windows of
 * docs/BALANCE.md § 1 (outer limits = factor 2) and survive. The measured numbers are quoted in the class document
 * (section "Messwerte") — set VN_MEASURE=1 to print them.
 */
import { describe, expect, it } from 'vitest';
import { BUILDS, M, arena, buildLoadout, fight, pack, ranksAtLevel, sustained, type FightStats, type VnBuild } from './kit';
import { compileBuild } from '../../../../../src/sim/build/compile';
import { sheetFromBuild } from '../../../../../src/sim/build/sheet';
import { campaign } from '../../helpers';

const LEVELS = [20, 60] as const;
/** Reference: sustained damage of a talentless Großschwert rotation (BALANCE § 3.3). */
const REFERENCE: Record<number, number> = { 20: 212, 60: 564 };
const report = (line: string): void => {
  if (process.env.VN_MEASURE) process.stdout.write(`${line}\n`);
};
const TRASH = ['core_husk', 'core_husk', 'core_husk', 'core_husk', 'core_husk', 'core_husk', 'core_spitter', 'core_spitter'];

function duel(b: VnBuild, level: number, ids: readonly string[], limit: number, elite = false): FightStats {
  const sim = arena([buildLoadout(b, level)]);
  pack(sim, ids, { elite });
  return fight(sim, { limit });
}

describe.each(BUILDS)('build $key', (b) => {
  it('compiles without warnings and owns what it plays', () => {
    for (const level of LEVELS) {
      const ranks = ranksAtLevel(b, level);
      expect(Object.values(ranks).reduce((s, r) => s + r, 0)).toBe(level === 60 ? 70 : level);
      const build = compileBuild(buildLoadout(b, level), campaign());
      expect(build.warnings).toEqual([]);
      const starters = build.classDef.starterSkills as readonly string[];
      for (const id of [...b.skills, b.ult]) expect(build.granted.has(id) || starters.includes(id), `${id} at level ${level}`).toBe(true);
    }
    expect(ranksAtLevel(b, 60)).toEqual(b.ranks); // every point of the documented build can really be spent
  });

  it.each(LEVELS)('level %i: damage, kill times and survival', (level) => {
    const single = sustained(buildLoadout(b, level));
    const three = sustained(buildLoadout(b, level), 3);
    const ratio = single.dps / (REFERENCE[level]! * M(level));
    const trash = duel(b, level, TRASH, 60);
    const elite = duel(b, level, ['core_husk'], 90, true);
    const mixed = arena([buildLoadout(b, level)]);
    pack(mixed, ['core_husk'], { elite: true });
    pack(mixed, ['core_husk', 'core_husk', 'core_husk', 'core_spitter', 'core_spitter']);
    const group = fight(mixed, { limit: 90 });
    const warden = duel(b, level, ['t_vn_warden'], 240);
    const boss = duel(b, level, ['t_vn_boss'], 600);
    const sheet = sheetFromBuild(compileBuild(buildLoadout(b, level), campaign()));
    const f = (r: FightStats): string => `${r.time.toFixed(1)} s (min ${(r.minHp * 100).toFixed(0)} %, ${r.potions} Tränke)`;
    report(
      `${b.key} L${level}: ${single.dps.toFixed(0)} SPS (×${ratio.toFixed(2)}), 3 Ziele ${three.dps.toFixed(0)}, EHP ${sheet.ehp}, 8 Kleine ${f(trash)}, Elite ${f(elite)}, Elite + 5 ${f(group)}, Siegelwächter ${f(warden)}, Boss ${f(boss)}, ohne Wut ${(single.starved * 100).toFixed(0)} %`,
    );
    // sustained damage relative to the reference × M (the kill times below are the binding limits)
    expect(ratio).toBeGreaterThan(b.key === 'wacht' ? 0.8 : 1);
    expect(ratio).toBeLessThan(3);
    expect(three.dps).toBeGreaterThan(single.dps * 1.8);
    // time to kill (BALANCE § 1), limits = target window ÷ 2 … × 2
    for (const r of [trash, elite, group, warden, boss]) expect(r.won).toBe(true);
    expect(trash.time).toBeLessThan(24);
    expect(elite.time).toBeGreaterThan(6);
    expect(elite.time).toBeLessThan(40);
    expect(warden.time).toBeGreaterThan(30);
    expect(warden.time).toBeLessThan(180);
    expect(boss.time).toBeGreaterThan(75);
    expect(boss.time).toBeLessThan(480);
    // survival: nobody goes down against level-appropriate enemies, but fights are not free
    for (const r of [trash, elite, group, warden, boss]) expect(r.downs).toBe(0);
    expect(boss.taken).toBeGreaterThan(sheet.stats.maxHp! * 0.5);
    // the rotation sustains itself: every skill is used, rage is rarely the bottleneck
    for (const id of b.skills) expect(single.casts[id] ?? 0, id).toBeGreaterThanOrEqual(3);
    expect(single.casts[b.ult] ?? 0, b.ult).toBeGreaterThanOrEqual(1);
    expect(single.starved).toBeLessThan(0.25);
  }, 120_000);
});

describe('builds play differently', () => {
  it('the guardian is the toughest, the two damage dealers kill faster', () => {
    const ehp = BUILDS.map((b) => sheetFromBuild(compileBuild(buildLoadout(b, 60), campaign())).ehp);
    expect(ehp[1]!).toBeGreaterThan(ehp[0]! * 1.8);
    expect(ehp[1]!).toBeGreaterThan(ehp[2]! * 1.8);
    const dps = BUILDS.map((b) => sustained(buildLoadout(b, 60)).dps);
    expect(dps[0]!).toBeGreaterThan(dps[1]! * 1.5);
    expect(dps[2]!).toBeGreaterThan(dps[1]! * 1.5);
  }, 60_000);

  it('the starter kit without talents sustains its rotation', () => {
    const s = sustained({ ...buildLoadout(BUILDS[2]!, 1, false, false), skills: ['vn_zerschmetterer', 'vn_wirbelsturm', 'vn_kriegsschrei'], ultimate: null });
    expect(s.casts.vn_zerschmetterer ?? 0).toBeGreaterThanOrEqual(5);
    expect(s.casts.vn_wirbelsturm ?? 0).toBeGreaterThanOrEqual(4);
    expect(s.dps).toBeGreaterThan(35);
    expect(s.dps).toBeLessThan(90);
  }, 60_000);
});
