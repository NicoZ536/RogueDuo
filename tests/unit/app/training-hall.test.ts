/** Training hall with two devices: a guest summons an elite, and practice never counts as progress. */
import '../../../src/data';
import { describe, expect, it } from 'vitest';
import { DB } from '../../../src/data/registry';
import { killActor } from '../../../src/sim/combat/damage';
import { ensureCharacter } from '../../../src/meta';
import { Duo } from './helpers/duo';

const carried = (mask: number): string[] => DB.eliteAffixes.all().filter((a) => mask & (1 << DB.eliteAffixes.index(a.id))).map((a) => a.id);

describe('training hall in co-op', () => {
  it('the affixes a guest picks reach the host; elites and bosses killed there fill no quest, bounty or record', () => {
    const duo = new Duo();
    duo.guest.requestScene('training');
    duo.play(0.3);
    expect(duo.guest.run.scene).toBe('training');
    duo.guest.command({ c: 'training', action: 'spawn', arg: 'core_husk', affixes: ['brennend', 'vampirisch'] });
    const boss = DB.enemies.all().find((e) => e.category === 'boss')!;
    duo.guest.command({ c: 'training', action: 'spawn', arg: boss.id });
    duo.play(0.2);
    const summoned = duo.world.actors.filter((a) => a.alive && !a.passive && a.enemyDef && (a.enemyDef.id === 'core_husk' || a.enemyDef.id === boss.id));
    expect(summoned.length).toBe(2);
    expect(carried(summoned.find((a) => a.enemyDef!.id === 'core_husk')!.affixMask)).toEqual(['brennend', 'vampirisch']);

    for (const a of summoned) killActor(duo.world, a, duo.world.players[1]!.actor);
    duo.play(0.2);
    for (const store of [duo.hostStore, duo.guestStore]) {
      const c = store.profile.campaign;
      expect(c.bestiary['core_husk'] ?? 0).toBe(0); // seen, but no kill
      expect(c.bossKills[boss.id]).toBeUndefined();
      expect(c.stats.fastestBoss[boss.id]).toBeUndefined();
    }
    duo.dispose();
  });

  it('new weapons are announced on each device for its own class as soon as a claimed reward has raised the level', () => {
    const duo = new Duo({
      prepare: (host, guest) => {
        ensureCharacter(host, 'vernichter').level = 5;
        ensureCharacter(guest, 'arkanistin').level = 19;
      },
    });
    const heard: string[] = [];
    duo.guest.on('notice', (n) => n.id === 'weapon_tier' && heard.push(n.text));
    duo.guestStore.update('all', (p) => void (p.characters.arkanistin!.level = 20));
    duo.guest.updateLoadout(duo.guestStore.buildLoadout('arkanistin')); // what the journal does after a claim
    duo.guest.updateLoadout(duo.guestStore.buildLoadout('arkanistin'));
    expect(heard.length).toBe(1);
    expect(heard[0]).toContain('ab Stufe 20');
    expect(duo.notices.filter((t) => t.startsWith('Neue Waffen'))).toEqual([]);
    duo.dispose();
  });
});
