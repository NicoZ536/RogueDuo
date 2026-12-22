/** Whole co-op flows with real HostGame / ClientGame objects: pause, connection loss, expeditions, progress. */
import { describe, expect, it } from 'vitest';
import { DB } from '../../../src/data/registry';
import { createCharacter } from '../../../src/meta/profile';
import type { SimEvent } from '../../../src/sim/api';
import { Duo } from './helpers/duo';

const RUN_END: SimEvent = { t: 'progress', ev: { p: 'expedition', region: 'fluesterwald', expedition: 'free', difficulty: 0, modifiers: 0, downs: 1, minutes: 10, success: true, ngPlus: false } };
const gold = (gid: number, n: number): SimEvent => ({ t: 'grant', gid, player: -1, gold: n, source: 'chest' });

describe('progress is booked once', () => {
  it('a campaign never overtakes the events it already contains', () => {
    const d = new Duo();
    let n = 0;
    let gid = 1000;
    d.play(20, (f) => {
      // a fight: something is always on its way, and runs end in between
      d.emit({ t: 'float', text: '', x: 0, y: 0, style: 'info' });
      if (f % 5 === 0) {
        d.emit(RUN_END);
        d.emit({ t: 'grant', gid: gid++, player: -1, pactXp: 1, source: 'chest' } as SimEvent);
        n++;
      }
    });
    d.play(5);
    expect(d.hostStore.profile.campaign.stats.expeditions).toBe(n);
    expect(d.guestStore.profile.campaign.stats.expeditions).toBe(n);
    d.dispose();
  });

  it('what was granted right before the connection broke arrives after it is back, once', () => {
    const d = new Duo();
    const before = d.guestStore.profile.gold;
    d.emit(gold(500, 10));
    d.play(1 / 60);
    d.emit(gold(501, 100)); // the last batch has just left
    d.play(1 / 60);
    expect(d.guestStore.profile.gold).toBeLessThan(before + 110);
    d.link.drop();
    d.play(2);
    d.link.restore();
    d.play(1);
    expect(d.guestStore.profile.gold).toBe(before + 110);
    d.dispose();
  });
});

describe('pause', () => {
  it('the guest leaves through the pause menu: the host plays on', () => {
    const d = new Duo();
    d.guest.setPaused(true);
    d.play(0.2);
    expect(d.host.run.pauseReason).toBe('menu');
    d.guest.leave('menu');
    expect(d.simTime(1)).toBeGreaterThan(0.9);
    expect(d.host.run.paused).toBe(false);
    d.dispose();
  });

  it('runs only when neither has the menu open', () => {
    const d = new Duo();
    d.host.setPaused(true);
    d.guest.setPaused(true);
    d.play(0.2);
    d.guest.setPaused(false);
    expect(d.simTime(1)).toBe(0);
    d.guest.setPaused(true);
    d.host.setPaused(false);
    expect(d.simTime(1)).toBe(0);
    d.guest.setPaused(false);
    expect(d.simTime(1)).toBeGreaterThan(0.9);
    d.dispose();
  });

  it('a partner in the background is not forgotten when the host pauses or looks away', () => {
    const d = new Duo();
    d.guest.setInput({ seq: 0, mx: 1, my: 0, buttons: 0, ax: 0, ay: 0 });
    d.play(0.2);
    d.background(1, true);
    expect(d.simTime(0.5)).toBe(0);
    d.host.setPaused(true);
    d.host.setPaused(false);
    d.background(0, true);
    d.background(0, false);
    expect(d.simTime(1)).toBe(0);
    expect(d.host.run.pauseReason).toBe('partner_disconnected');
    d.background(1, false);
    expect(d.simTime(1)).toBeGreaterThan(0.9);
    d.dispose();
  });

  it('the connection comes back by itself while the partner is still away: the host keeps waiting', () => {
    const d = new Duo();
    d.background(1, true);
    d.link.drop();
    d.play(0.5);
    d.link.restore();
    expect(d.simTime(1)).toBe(0);
    expect(d.host.run.pauseReason).toBe('partner_disconnected');
    d.background(1, false);
    expect(d.simTime(1)).toBeGreaterThan(0.9);
    d.dispose();
  });

  it('the guest learns that the host is in the background and stops predicting', () => {
    const d = new Duo();
    d.guest.setInput({ seq: 0, mx: 1, my: 0, buttons: 0, ax: 0, ay: 0 });
    d.play(0.3);
    d.background(0, true);
    expect(d.guest.run).toMatchObject({ paused: true, pauseReason: 'background' });
    d.play(0.3);
    const own = (): number => d.guest.update(0).ents.find((e) => e.id === d.guest.update(0).localEnt)!.x;
    const x = own();
    d.play(1);
    expect(own()).toBeCloseTo(x, 1);
    d.background(0, false);
    expect(d.guest.run.paused).toBe(false);
    expect(d.simTime(1)).toBeGreaterThan(0.9);
    d.dispose();
  });
});

describe('Allein fortsetzen', () => {
  it('lost link: the host plays on at once, the guest joins again when it is back', () => {
    const d = new Duo();
    d.depart();
    d.link.drop();
    expect(d.simTime(1)).toBe(0);
    d.host.continueSolo();
    expect(d.simTime(1)).toBeGreaterThan(0.9);
    expect(d.host.run.players[1]).toBeNull();
    d.link.restore();
    d.play(0.5);
    expect(d.host.run.players[1]).toMatchObject({ classId: 'arkanistin', connected: true });
    expect(d.guest.run.players[1]).toBeTruthy();
    const x = d.world.players[1]!.actor.x;
    d.guest.setInput({ seq: 0, mx: -1, my: 0, buttons: 0, ax: 0, ay: 0 });
    d.play(0.5);
    expect(x - d.world.players[1]!.actor.x).toBeGreaterThan(0.5);
    d.dispose();
  });

  it('partner in the background: the same, also when the link dies meanwhile', () => {
    for (const dies of [false, true]) {
      const d = new Duo();
      d.depart();
      d.background(1, true);
      d.play(0.2);
      d.host.continueSolo();
      expect(d.simTime(1)).toBeGreaterThan(0.9);
      if (dies) {
        d.link.drop();
        expect(d.simTime(1)).toBeGreaterThan(0.9);
        d.background(1, false);
        d.link.restore();
      } else d.background(1, false);
      d.play(0.5);
      expect(d.host.run.players[1]).toMatchObject({ connected: true });
      expect(d.simTime(1)).toBeGreaterThan(0.9);
      d.dispose();
    }
  });

  it('a guest whose app is still in the background joins only when it is looked at again', () => {
    const d = new Duo({ roomGate: true });
    d.depart();
    d.background(1, true);
    d.host.continueSolo();
    d.link.drop();
    d.play(0.5);
    d.link.restore();
    expect(d.simTime(1)).toBeGreaterThan(0.9);
    expect(d.host.run.players[1]).toBeNull();
    d.background(1, false);
    d.play(0.5);
    expect(d.host.run.players[1]).toMatchObject({ connected: true });
    expect(d.simTime(1)).toBeGreaterThan(0.9);
    d.dispose();
  });

  it('a guest whose menu is still open holds the game again after joining', () => {
    const d = new Duo();
    d.guest.setPaused(true);
    d.play(0.1);
    d.link.drop();
    d.host.continueSolo();
    expect(d.simTime(1)).toBeGreaterThan(0.9);
    d.link.restore();
    d.play(0.3);
    expect(d.host.run.pauseReason).toBe('menu');
    d.guest.setPaused(false);
    expect(d.simTime(1)).toBeGreaterThan(0.9);
    d.dispose();
  });
});

describe('expeditions', () => {
  const elixir = DB.consumables.all().find((c) => c.kind === 'elixir')!.id;

  it('the guest pays its elixir once and starts the next run with its new level', () => {
    const d = new Duo({
      prepare: (_h, g) => {
        g.activeElixirs.push(elixir);
        g.characters.arkanistin = createCharacter('arkanistin');
      },
    });
    d.depart();
    expect(d.world.players[1]!.loadout.elixirs).toEqual([elixir]);
    expect(d.guestStore.profile.activeElixirs).toEqual([]);
    d.guestStore.update('character', (p) => void (p.characters.arkanistin!.level = 9));
    d.host.command({ c: 'abandon' });
    d.guest.command({ c: 'abandon' });
    d.play(0.3);
    expect(d.host.run.scene).toBe('hub');
    expect(d.host.run.players[1]!.level).toBe(9);
    // a level gained in the hub counts as well, whoever proposes
    d.guestStore.update('character', (p) => void (p.characters.arkanistin!.level = 10));
    d.depart({ seed: 6 });
    expect(d.world.players[1]!.loadout).toMatchObject({ level: 10, elixirs: [] });
    d.dispose();
  });

  it('a guest who joins in the middle of a run pays, one who only lost the link does not pay again', () => {
    const d = new Duo();
    d.depart();
    d.guestStore.update('resources', (p) => void p.activeElixirs.push(elixir));
    d.link.drop();
    d.play(0.2);
    d.link.restore();
    d.play(0.3);
    expect(d.guestStore.profile.activeElixirs).toEqual([elixir]);
    d.link.drop();
    d.host.continueSolo();
    d.host.command({ c: 'abandon' });
    d.host.requestExpedition({ regionId: 'fluesterwald', expeditionId: 'free', difficulty: 'normal', modifiers: [], seed: 9, ngPlus: false });
    d.play(0.2);
    expect(d.host.run.scene).toBe('fluesterwald');
    d.link.restore();
    d.play(0.3);
    expect(d.world.players[1]!.loadout.elixirs).toEqual([elixir]);
    expect(d.guestStore.profile.activeElixirs).toEqual([]);
    d.dispose();
  });

  it('a proposal waits for a partner who lost the link instead of starting without them', () => {
    const d = new Duo();
    d.host.requestExpedition({ regionId: 'fluesterwald', expeditionId: 'free', difficulty: 'normal', modifiers: [], seed: 5, ngPlus: false });
    d.play(0.2);
    expect(d.guest.proposal).toMatchObject({ ready: [true, false] });
    d.link.drop();
    d.play(1);
    expect(d.host.run.scene).toBe('hub');
    d.link.restore();
    d.play(0.2);
    expect(d.host.run.scene).toBe('hub');
    expect(d.guest.proposal).toMatchObject({ ready: [true, false] });
    d.guest.command({ c: 'ready', ready: true });
    d.play(0.2);
    expect(d.guest.run.scene).toBe('fluesterwald');
    expect(d.guest.proposal).toBeNull();
    d.dispose();
  });

  it('the partner leaves after the host agreed to give up: back to the camp', () => {
    const d = new Duo();
    d.depart();
    d.host.command({ c: 'abandon' });
    d.link.drop();
    d.play(1);
    expect(d.host.run.scene).toBe('fluesterwald'); // a short drop does not end the run
    d.link.expire();
    d.play(0.2);
    expect(d.host.run.scene).toBe('hub');
    d.dispose();
  });
});

describe('room gate', () => {
  it('after a reconnect in an unchanged room nothing is rebuilt; after changes the host waits for the new picture', () => {
    const d = new Duo({ roomGate: true, build: [0.1, 0.5] });
    d.depart();
    d.play(1);
    const rooms = d.screens[1].layouts.length;
    d.link.drop();
    d.play(1);
    d.link.restore();
    expect(d.simTime(0.5)).toBeGreaterThan(0.4);
    expect(d.screens[1].layouts.length).toBe(rooms);
    // the ground changed while the guest was out of the game
    d.link.drop();
    d.host.continueSolo();
    d.play(0.2);
    const at = d.world.layout.tiles.findIndex((t) => t !== 1);
    d.world.setTile(at % d.world.layout.w, Math.floor(at / d.world.layout.w), 1);
    d.play(0.2);
    d.link.restore();
    expect(d.simTime(0.4)).toBe(0);
    expect(d.screens[1].layouts.length).toBe(rooms + 1);
    expect(d.simTime(1)).toBeGreaterThan(0.7);
    d.dispose();
  });

  it('the link breaks while the guest is still building: the host waits again after the reconnect', () => {
    const d = new Duo({ roomGate: true, build: [0, 2] });
    d.play(2);
    d.depart();
    d.link.drop();
    d.play(0.2);
    d.link.restore();
    expect(d.simTime(0.5)).toBe(0);
    d.play(1.5);
    expect(d.simTime(0.5)).toBeGreaterThan(0.4);
    d.dispose();
  });
});
