/**
 * What docs/NETWORKING.md 4.1 and README.md promise about a host that fails in the middle of an expedition: granted
 * rewards and progress stay on both devices, whatever only the end of a run pays out is lost, nobody takes over.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HostGame } from '../../../src/app/session/hostGame';
import type { Profile } from '../../../src/save/schema';
import { Duo } from '../app/helpers/duo';

let duo: Duo;
let guestNotices: string[];
let closed: string[];

const classXp = (p: Profile, cls: 'vernichter' | 'arkanistin'): string => {
  const c = p.characters[cls];
  return `${c?.level}:${c?.xp}`;
};

/** Both are in an expedition, own a new reward and a story flag, and have earned experience that is not paid out yet. */
function playSome(): { gold: [number, number]; xp: [string, string]; shards: [number, number] } {
  duo.depart();
  expect(duo.host.run.expedition).toBeTruthy();
  const gold: [number, number] = [duo.hostStore.profile.gold, duo.guestStore.profile.gold];
  duo.emit({ t: 'grant', gid: duo.world.nextGrantId(), player: -1, gold: 77, source: 'chest' });
  duo.emit({ t: 'progress', ev: { p: 'flag', flag: 'test_host_loss' } });
  duo.world.counters.xp += 500;
  duo.play(0.5);
  const a = duo.hostStore.profile;
  const b = duo.guestStore.profile;
  return { gold, xp: [classXp(a, 'vernichter'), classXp(b, 'arkanistin')], shards: [a.soulShards, b.soulShards] };
}

function expectKept(before: ReturnType<typeof playSome>): void {
  const a = duo.hostStore.profile;
  const b = duo.guestStore.profile;
  expect([a.gold, b.gold]).toEqual([before.gold[0] + 77, before.gold[1] + 77]);
  expect(a.campaign.flags).toContain('test_host_loss');
  expect(b.campaign.flags).toContain('test_host_loss');
  // experience from fights and soul shards are only paid out by the end of a run
  expect([classXp(a, 'vernichter'), classXp(b, 'arkanistin')]).toEqual(before.xp);
  expect([a.soulShards, b.soulShards]).toEqual(before.shards);
}

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  duo = new Duo();
  guestNotices = [];
  closed = [];
  duo.guest.on('notice', (n) => guestNotices.push(n.text));
  duo.guest.on('closed', (c) => closed.push(c.reason));
});

afterEach(() => {
  duo.dispose();
  vi.restoreAllMocks();
});

describe('the host fails during an expedition', () => {
  it('app gone without a goodbye: the guest waits, then leaves with everything already granted', () => {
    const before = playSome();
    duo.asleep[0] = true;
    duo.link.drop();
    duo.play(1);
    expect(closed).toEqual([]);
    duo.link.expire();
    expect(guestNotices).toContain('Die Verbindung zum Host ist verloren.');
    expect(closed).toHaveLength(1);
    expectKept(before);
  });

  it('page closed: the guest is told at once and keeps the same', () => {
    const before = playSome();
    duo.host.leave();
    expect(guestNotices).toContain('Der Host hat die Sitzung beendet.');
    expect(closed).toHaveLength(1);
    expectKept(before);
  });

  it('a restarted host begins in the refuge: the expedition is not restored', () => {
    playSome();
    duo.asleep[0] = true;
    duo.link.drop();
    duo.link.expire();
    const again = new HostGame({ profile: duo.hostStore, classId: 'vernichter', session: null, sessionId: 'h2', seed: 4 });
    try {
      expect(again.run.expedition).toBeFalsy();
      expect(again.run.scene).toBe('hub');
    } finally {
      again.leave();
    }
  });
});
