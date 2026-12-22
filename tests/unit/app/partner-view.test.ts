/** What an enemy takes from one player shows up in the partner view of the other device, in both directions. */
import { describe, expect, it } from 'vitest';
import type { SimEvent } from '../../../src/sim/api';
import { DB } from '../../../src/data/registry';
import { addBuff } from '../../../src/sim/combat/buffs';
import { lockSlot, lockSoulAct, strikeBoon } from '../../../src/sim/players/denials';
import { Duo } from './helpers/duo';

describe('partner view', () => {
  it('locks and debuffs of host and guest reach the other side and end there, too', () => {
    const d = new Duo();
    d.play(0.5);
    const w = d.world;
    const seen: SimEvent[][] = [[], []];
    d.host.on('event', (e) => e.t === 'denied' && seen[0]!.push({ ...e }));
    d.guest.on('event', (e) => e.t === 'denied' && seen[1]!.push({ ...e }));
    lockSlot(w, w.players[0]!, 1, 1.5);
    lockSoulAct(w, w.players[1]!, 1.5);
    addBuff(w.players[0]!.actor, 'fk_cold', 'Kälte', 'snowflake:frost', [], 0, 100, 1, true).stacks = 65;
    d.play(0.4);
    // guest looks at the host
    expect(d.guest.partnerHud!.locked).toBeGreaterThan(0.5);
    expect(d.guest.partnerHud!.debuffs!.map((b) => `${b.id} ${b.stacks}`)).toEqual(['fk_cold 65']);
    expect(d.guest.partnerHud!.soulActLock).toBeUndefined();
    // host looks at the guest, the guest at itself
    expect(d.host.partnerHud!.soulActLock).toBeGreaterThan(0.5);
    expect(d.host.partnerHud!.locked).toBeUndefined();
    expect(d.guest.hud.soulActLock).toBeGreaterThan(0.5);
    for (const s of seen) expect(s.map((e) => (e.t === 'denied' ? `${e.player}:${e.kind}` : ''))).toEqual(['0:skill', '1:soulAct']);
    d.play(1.6);
    expect(d.guest.partnerHud!.locked).toBeUndefined();
    expect(d.host.partnerHud!.soulActLock).toBeUndefined();
    d.dispose();
  });

  it('a guest who loses the link while a boon is struck out still knows for how long', () => {
    const d = new Duo();
    d.play(0.5);
    const w = d.world;
    const p = w.players[1]!;
    const boon = DB.boons.all()[0]!.id;
    p.boons[boon] = 1;
    d.link.drop();
    strikeBoon(w, p, boon, 30);
    d.play(0.5);
    d.link.restore();
    d.play(1);
    expect(d.guest.hud.boonStruck).toBe(boon);
    expect(d.guest.hud.boonStruckT).toBeGreaterThan(20);
    expect(d.guest.hud.boonStruckT).toBeCloseTo(p.struckUntil - w.time, 0);
    d.dispose();
  });
});
