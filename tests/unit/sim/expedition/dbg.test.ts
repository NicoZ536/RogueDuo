import { it } from 'vitest';
import { Bots, SETUP, drain, loadout, mkSim, scene } from './kit';
it('dbg', () => {
  const out: string[] = [];
  for (const [players, exp, seed] of [[1, 'fw_exp1', 7], [2, 'fw_exp3', 21], [2, 'free', 5], [1, 'fw_exp2', 12]] as const) {
    const sim = mkSim(players === 2 ? [loadout('vernichter'), loadout('arkanistin')] : [loadout('vernichter')], 5);
    drain(sim);
    sim.startExpedition({ ...SETUP, expeditionId: exp, seed });
    const bots = new Bots(sim);
    const s = scene(sim);
    const rooms: string[] = [];
    let last = -1;
    try {
      bots.run(() => {
        const ex = sim.run.expedition;
        if (ex && ex.roomIndex !== last) { last = ex.roomIndex; rooms.push(`${ex.roomType}:${s.rt?.variant ?? ''}:${sim.layout.theme}@${(ex.time).toFixed(0)}s`); }
        return sim.run.scene === 'hub';
      }, 1800, 'hub');
    } catch (e) { out.push(String(e)); }
    const ev = bots.events;
    const count = (t: string) => ev.filter((e) => e.t === t).length;
    out.push(`${exp} p${players}: ${rooms.join(' | ')}`);
    out.push(`  ticks ${bots.tick} grants ${count('grant')} interact ${count('interact')} dialog ${count('dialog')} cutscene ${count('cutscene')} hazard ${count('hazard')} tile ${count('tile')} announce ${ev.filter((e)=>e.t==='announce').map((e:any)=>e.text).join(',')}`);
    out.push(`  boons ${JSON.stringify(sim.world.players.map((p) => p && p.boons))} warnings ${JSON.stringify(s.warnings)} missing ${JSON.stringify(s.story.missing)} played ${JSON.stringify(s.story.played)}`);
  }
  throw new Error(out.join('\n'));
}, 300000);
