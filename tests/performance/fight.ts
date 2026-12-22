/** The busiest picture the game knows: two heroes using everything they have against 30 enemies that fight back. */
import '../../src/data/content';
import { DB, finalizeRegistry } from '../../src/data/registry';
import { spawnEnemy } from '../../src/sim/enemies/spawn';
import type { GameSimImpl } from '../../src/sim';
import { Btn, drain, loadout, mkLab, place, setInput } from '../unit/sim/helpers';

finalizeRegistry();
export const ENEMIES = 30;

export function fight(): { sim: GameSimImpl; tick: () => void } {
  const sim = mkLab([loadout('vernichter'), loadout('arkanistin')], 5);
  const w = sim.world;
  const mx = w.layout.w / 2;
  const my = w.layout.h / 2;
  place(sim, 0, mx - 2, my);
  place(sim, 1, mx + 2, my);
  const kinds = DB.enemies.all().filter((e) => e.region === 'fluesterwald' && ['melee', 'ranged', 'brute', 'armored', 'caster', 'assassin'].includes(e.category));
  for (let i = 0; i < ENEMIES; i++) {
    const a = (i / ENEMIES) * Math.PI * 2;
    const e = spawnEnemy(w, kinds[i % kinds.length]!.id, mx + Math.cos(a) * 5, my + Math.sin(a) * 5, { spawnDelay: 0 });
    if (!e) throw new Error('no room for the enemies');
    e.hp = e.maxHp = 1e6; // nobody falls: the picture stays full
  }
  w.rules.aiEnabled = true;
  let n = 0;
  const skills = [Btn.Skill1, Btn.Skill2, Btn.Skill3];
  const tick = (): void => {
    n++;
    for (let i = 0; i < 2; i++) setInput(sim, i, Math.sin(n / 40 + i * 3) * 0.6, Math.cos(n / 40 + i * 3) * 0.6, Btn.Attack | (n % 30 < 2 ? skills[Math.floor(n / 30) % 3]! : 0));
    for (const a of w.actors) if (a.alive) a.hp = a.maxHp;
    sim.step();
    if (n % 6 === 0) drain(sim);
  };
  return { sim, tick };
}

export function median(v: number[]): number {
  return [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)]!;
}
