/**
 * Room types of the ExpeditionScene one by one: doors, merchant, shrine + duo boons, event votes, puzzles
 * (co-op and solo echo), challenges, treasure, rest, secrets, loot tables.
 */
import { describe, expect, it } from 'vitest';
import { Tile, type SimEvent } from '../../../../src/sim/api';
import { dealDamage } from '../../../../src/sim/combat/damage';
import { HF } from '../../../../src/sim/combat/flags';
import { S } from '../../../../src/sim/core/stats';
import type { GameSimImpl } from '../../../../src/sim';
import { DOOR_HOLD } from '../../../../src/sim/expedition/scene';
import { lootTable, lootWarnings } from '../../../../src/sim/expedition/loot';
import { applyOutcome, refreshDuoBoons } from '../../../../src/sim/expedition/services';
import { addBoon } from '../../../../src/sim/players/player';
import { Bots, DB, SETUP, begin, drain, enemies, gotoRoom, loadout, mkSim, place, stepN, stepSec } from './kit';

const duo = (seed = 99): GameSimImpl => mkSim([loadout('vernichter'), loadout('arkanistin')], seed);
const solo = (seed = 99): GameSimImpl => mkSim([loadout('vernichter')], seed);
const announces = (ev: SimEvent[]): string[] => ev.flatMap((e) => (e.t === 'announce' ? [e.text] : []));

function use(sim: GameSimImpl, player: number, tag: string): void {
  const s = sim.scene as ReturnType<typeof gotoRoom>;
  const it = s.it(tag);
  if (!it) throw new Error(`no interactable "${tag}"`);
  sim.setInput(player, { seq: 9998, mx: 0, my: 0, buttons: 0, ax: 0, ay: 0 }); // a bot may have left the stick tilted
  place(sim, player, it.x, it.y + it.def.radius + 0.3);
  const hold = it.def.holdTime ?? 0;
  if (hold > 0) {
    for (let i = 0; i < Math.ceil((hold + 0.2) * 60); i++) {
      sim.setInput(player, { seq: i + 1, mx: 0, my: 0, buttons: 64, ax: 0, ay: 0 });
      sim.step();
    }
    sim.setInput(player, { seq: 9999, mx: 0, my: 0, buttons: 0, ax: 0, ay: 0 });
  } else {
    sim.command(player, { c: 'interact' });
    stepN(sim, 2);
  }
}

describe('doors', () => {
  it('open after the room is cleared; a choice needs all players in the same door for one second', () => {
    const sim = duo();
    const s = begin(sim, { expeditionId: 'free', seed: 31 });
    const run = sim.run;
    const map = run.expedition!.map;
    expect(run.phase).toBe('choice');
    expect(map.choices).toEqual(map.nodes[0].next.filter((id) => !map.nodes[id].hidden));
    expect(s.rt.exits.length).toBe(map.choices.length);
    expect(s.rt.exits.length).toBeGreaterThanOrEqual(2);
    // the i-th exit (ascending entity id) leads to choices[i]; the prompt carries the room type as a hint
    for (let i = 0; i < s.rt.exits.length; i++) {
      expect(s.rt.exits[i].n0).toBe(map.choices[i]);
      if (i > 0) expect(s.rt.exits[i].id).toBeGreaterThan(s.rt.exits[i - 1].id);
      expect(s.rt.exits[i].prompt.length).toBeGreaterThan(2);
      expect(s.rt.exits[i].def.kind).toBe('exit');
    }
    const [e0, e1] = s.rt.exits;
    place(sim, 0, e0.x, e0.y);
    stepSec(sim, DOOR_HOLD + 1);
    expect(run.votes).toEqual([0, -1]);
    expect(run.expedition!.roomIndex).toBe(0);
    place(sim, 1, e1.x, e1.y);
    stepSec(sim, DOOR_HOLD + 1);
    expect(run.votes).toEqual([0, 1]);
    expect(run.expedition!.roomIndex).toBe(0);
    drain(sim);
    place(sim, 1, e0.x + 0.5, e0.y);
    stepSec(sim, DOOR_HOLD - 0.2);
    expect(run.expedition!.roomIndex).toBe(0);
    stepSec(sim, 0.4);
    expect(run.expedition!.roomIndex).toBe(1);
    expect(map.current).toBe(map.choices.length === 0 ? map.visited[1] : map.current);
    expect(map.visited.length).toBe(2);
    expect(map.choices).toEqual([]);
    expect(run.phase).toBe('intro');
    const ev = drain(sim);
    expect(ev.some((e) => e.t === 'room' && e.roomId === 1)).toBe(true);
    expect(sim.layout.roomId).toBe(1);
    // players stand at the spawns of the new room
    expect(Math.hypot(sim.world.players[0]!.actor.x - sim.layout.spawns[0].x, sim.world.players[0]!.actor.y - sim.layout.spawns[0].y)).toBeLessThan(0.1);
  });
});

describe('merchant', () => {
  it('offers per-player items, heal, potions, a boon, a key and a reroll; shopBuy spends shared shards', () => {
    const sim = duo();
    begin(sim, { expeditionId: 'free' });
    const s = gotoRoom(sim, 'merchant');
    const run = sim.run;
    const ex = run.expedition!;
    expect(run.phase).toBe('choice'); // the merchant never blocks the way
    const shop = run.shop!;
    const kinds = shop.offers.map((o) => o.kind);
    for (const k of ['item', 'heal', 'consumable', 'boon', 'key', 'reroll']) expect(kinds, k).toContain(k);
    expect(kinds.filter((k) => k === 'item').length).toBe(2);
    const item = shop.offers.findIndex((o) => o.kind === 'item');
    const offer = shop.offers[item];
    expect(offer.items!.length).toBe(2);
    expect(offer.items![0]!.base).toBe('test_vernichter');
    expect(offer.items![1]!.base).toBe('test_arkanistin');
    expect(offer.price).toBeGreaterThan(0);
    const m = s.it('merchant')!;
    place(sim, 0, m.x, m.y + 2);
    place(sim, 1, m.x + 1, m.y + 2);
    drain(sim);
    // no shards: refused
    ex.shards = 0;
    sim.command(0, { c: 'shopBuy', offer: item });
    expect(offer.sold).toBe(0);
    ex.shards = 1000;
    sim.command(0, { c: 'shopBuy', offer: item });
    expect(offer.sold).toBe(1);
    expect(ex.shards).toBe(1000 - offer.price);
    let ev = drain(sim);
    const g = ev.find((e) => e.t === 'grant');
    expect(g).toMatchObject({ t: 'grant', player: 0, source: 'shop' });
    expect(g && g.t === 'grant' && g.items![0].uid).toBe(offer.items![0]!.uid);
    // the same player cannot buy it twice, the partner buys their own piece
    sim.command(0, { c: 'shopBuy', offer: item });
    expect(ex.shards).toBe(1000 - offer.price);
    sim.command(1, { c: 'shopBuy', offer: item });
    expect(offer.sold).toBe(3);
    ev = drain(sim);
    expect(ev.find((e) => e.t === 'grant')).toMatchObject({ player: 1, source: 'shop' });
    // key, heal, potions
    const before = ex.shards;
    const key = kinds.indexOf('key');
    sim.command(1, { c: 'shopBuy', offer: key });
    expect(ex.keys).toBe(1);
    expect(ex.shards).toBe(before - shop.offers[key].price);
    const p0 = sim.world.players[0]!;
    const p1 = sim.world.players[1]!;
    p0.actor.hp = p0.actor.maxHp * 0.2;
    p1.actor.hp = p1.actor.maxHp * 0.2;
    sim.command(0, { c: 'shopBuy', offer: kinds.indexOf('heal') });
    expect(p0.actor.hp).toBeCloseTo(p0.actor.maxHp * 0.7, 0);
    expect(p1.actor.hp).toBeCloseTo(p1.actor.maxHp * 0.7, 0);
    p0.potions = 0;
    sim.command(0, { c: 'shopBuy', offer: kinds.indexOf('consumable') });
    expect(p0.potions).toBe(p0.potionsMax);
    // boon for the buyer only
    sim.command(1, { c: 'shopBuy', offer: kinds.indexOf('boon') });
    expect(Object.keys(p1.boons).length).toBe(1);
    expect(Object.keys(p0.boons).length).toBe(0);
    expect(['rare', 'epic', 'legendary', 'mythic']).toContain(DB.boons.get(Object.keys(p1.boons)[0]).rarity);
    expect(sim.hud(1).boons).toEqual(p1.boons);
    // reroll replaces unsold item offers and gets more expensive
    const other = shop.offers.findIndex((o, i) => o.kind === 'item' && i !== item);
    const uid = shop.offers[other].items![0]!.uid;
    const rr = kinds.indexOf('reroll');
    const price = shop.offers[rr].price;
    sim.command(0, { c: 'shopBuy', offer: rr });
    expect(shop.offers[other].items![0]!.uid).not.toBe(uid);
    expect(shop.offers[item].sold).toBe(3);
    expect(shop.offers[rr].price).toBeGreaterThan(price);
    // out of range: refused
    place(sim, 0, sim.layout.spawns[0].x, sim.layout.spawns[0].y);
    const left = ex.shards;
    if (Math.hypot(sim.layout.spawns[0].x - m.x, sim.layout.spawns[0].y - m.y) > 9) {
      sim.command(0, { c: 'shopBuy', offer: other });
      expect(ex.shards).toBe(left);
    }
    // leaving the room closes the shop
    new Bots(sim).run(() => ex.roomIndex === 2, 60, 'next room');
    expect(run.shop).toBeNull();
  });

  it('prices follow the price modifier', () => {
    const a = duo();
    begin(a, { expeditionId: 'free', seed: 5 });
    gotoRoom(a, 'merchant');
    const b = duo();
    begin(b, { expeditionId: 'free', seed: 5, modifiers: ['tk_bot_boost', 'mod_teure_zeiten'] });
    gotoRoom(b, 'merchant');
    const pa = a.run.shop!.offers.find((o) => o.kind === 'key')!.price;
    const pb = b.run.shop!.offers.find((o) => o.kind === 'key')!.price;
    expect(pb).toBe(Math.round(pa * 1.5));
  });
});

describe('shrine and boons', () => {
  it('each player picks one of three boons; the choice closes afterwards', () => {
    const sim = duo();
    begin(sim, { expeditionId: 'free' });
    gotoRoom(sim, 'shrine');
    const run = sim.run;
    expect(run.boonChoice).toEqual([null, null]);
    use(sim, 0, 'shrine');
    const c0 = run.boonChoice[0]!;
    const c1 = run.boonChoice[1]!;
    expect(c0.options.length).toBe(3);
    expect(c1.options.length).toBe(3);
    expect(new Set(c0.options).size).toBe(3);
    for (const id of c0.options) expect(DB.boons.get(id).classes ?? ['vernichter']).toContain('vernichter');
    for (const id of c1.options) expect(DB.boons.get(id).classes ?? ['arkanistin']).toContain('arkanistin');
    const p0 = sim.world.players[0]!;
    sim.command(0, { c: 'boonPick', option: 1 });
    expect(c0.picked).toBe(1);
    expect(p0.boons[c0.options[1]]).toBe(1);
    expect(sim.hud(0).boons[c0.options[1]]).toBe(1);
    sim.command(0, { c: 'boonPick', option: 2 }); // only one
    expect(Object.keys(p0.boons).length).toBe(1);
    stepSec(sim, 2);
    expect(run.boonChoice[1]).not.toBeNull(); // the partner is still choosing
    sim.command(1, { c: 'boonPick', option: 0 });
    stepSec(sim, 1.5);
    expect(run.boonChoice).toEqual([null, null]);
    // the shrine is used up
    expect((sim.scene as ReturnType<typeof gotoRoom>).it('shrine')!.usable).toBe(false);
  });

  it('boons change the build through the ModBundle machinery; duo boons double up when both halves are held', () => {
    const sim = duo();
    const s = begin(sim, { expeditionId: 'free' });
    const w = sim.world;
    const p0 = w.players[0]!;
    const p1 = w.players[1]!;
    const hp = p0.actor.maxHp;
    addBoon(w, p0, 'boon_eisenhaut');
    expect(p0.actor.maxHp).toBeGreaterThan(hp * 1.1);
    const fire = p0.actor.stats[S.dmg_fire];
    addBoon(w, p0, 'boon_duo_seelenflamme');
    refreshDuoBoons(s);
    expect(p0.boons.boon_duo_seelenflamme).toBe(1);
    expect(p0.actor.stats[S.dmg_fire]).toBeCloseTo(fire + 0.1);
    addBoon(w, p1, 'boon_duo_seelenzunder');
    refreshDuoBoons(s);
    expect(p0.boons.boon_duo_seelenflamme).toBe(2);
    expect(p1.boons.boon_duo_seelenzunder).toBe(2);
    expect(p0.actor.stats[S.dmg_fire]).toBeCloseTo(fire + 0.2);
    expect(sim.hud(0).boons.boon_duo_seelenflamme).toBe(2);
    // solo: both halves on one player complete the duo
    const one = solo();
    const s1 = begin(one, { expeditionId: 'free' });
    const q = one.world.players[0]!;
    addBoon(one.world, q, 'boon_duo_herzschlag');
    refreshDuoBoons(s1);
    expect(q.boons.boon_duo_herzschlag).toBe(1);
    addBoon(one.world, q, 'boon_duo_atem');
    refreshDuoBoons(s1);
    expect(q.boons).toMatchObject({ boon_duo_herzschlag: 2, boon_duo_atem: 2 });
  });
});

describe('event rooms', () => {
  function atAltar(seed: number, eventId: string): { sim: GameSimImpl; s: ReturnType<typeof gotoRoom> } {
    const sim = duo(seed);
    begin(sim, { expeditionId: 'free', seed });
    const s = gotoRoom(sim, 'event');
    expect(sim.run.phase).toBe('choice'); // events are optional
    expect(s.pendingEvent).not.toBeNull();
    s.pendingEvent = DB.events.get(eventId);
    drain(sim);
    use(sim, 0, 'altar');
    expect(sim.run.phase).toBe('event');
    expect(sim.run.event).toEqual({ id: eventId, resultText: null });
    return { sim, s };
  }

  it('both players vote; a tie is decided by the host soul die and announced', () => {
    const picks = new Set<number>();
    for (let seed = 1; seed <= 8; seed++) {
      const { sim } = atAltar(seed, 'ev_any_namenloses_grab');
      const run = sim.run;
      sim.command(0, { c: 'eventPick', option: 0 });
      stepSec(sim, 1);
      expect(run.votes).toEqual([0, -1]);
      expect(run.voteResult ?? null).toBeNull(); // waits for the partner
      sim.command(1, { c: 'eventPick', option: 1 });
      sim.command(1, { c: 'eventPick', option: 7 }); // invalid options are ignored
      stepN(sim, 2);
      expect(run.votes).toEqual([0, 1]);
      expect(run.voteResult!.tie).toBe(true);
      expect([0, 1]).toContain(run.voteResult!.choice);
      picks.add(run.voteResult!.choice);
      stepSec(sim, 1.5);
      const def = DB.events.get('ev_any_namenloses_grab');
      const texts = def.options[run.voteResult!.choice].outcomes.map((o) => o.text);
      expect(texts).toContain(run.event!.resultText);
      const ev = drain(sim);
      expect(announces(ev)).toContain('Der Seelenwürfel entscheidet');
      expect(ev.some((e) => e.t === 'progress' && e.ev.p === 'event' && e.ev.id === 'ev_any_namenloses_grab')).toBe(true);
      // the result stays until somebody confirms it
      stepSec(sim, 2);
      expect(run.event).not.toBeNull();
      sim.command(1, { c: 'dialogNext' });
      stepN(sim, 2);
      expect(run.event).toBeNull();
      expect(['choice', 'combat']).toContain(run.phase);
    }
    expect(picks.size).toBe(2); // the die really decides
  });

  it('agreeing players get their option without a die; a missing vote times out', () => {
    const { sim } = atAltar(3, 'ev_any_blutaltar');
    const run = sim.run;
    sim.command(0, { c: 'eventPick', option: 2 });
    sim.command(1, { c: 'eventPick', option: 2 });
    stepN(sim, 2);
    expect(run.voteResult).toEqual({ choice: 2, tie: false });
    stepSec(sim, 1.5);
    expect(run.event!.resultText).toBe(DB.events.get('ev_any_blutaltar').options[2].outcomes[0].text);
    stepSec(sim, 13); // nobody confirms: auto-dismiss
    expect(run.event).toBeNull();
    expect(run.phase).toBe('choice');
    const t = atAltar(4, 'ev_any_blutaltar');
    t.sim.command(1, { c: 'eventPick', option: 2 });
    stepSec(t.sim, 29);
    expect(t.sim.run.voteResult ?? null).toBeNull();
    stepSec(t.sim, 2);
    expect(t.sim.run.voteResult).toEqual({ choice: 2, tie: false });
  });

  it('an option somebody cannot pay in full is closed for the group, says why and never wins by default', () => {
    const id = 'ev_any_test_preis';
    if (!DB.events.has(id)) {
      DB.events.add({
        ...DB.events.get('ev_any_namenloses_grab'),
        id,
        requiresFlag: 't_never',
        options: [
          { text: 'Zahlen', requiresGold: 100, outcomes: [{ weight: 1, goldCost: 100, text: 'Bezahlt.' }] },
          { text: 'Gehen', outcomes: [{ weight: 1, text: 'Weiter.' }] },
        ],
      });
    }
    const { sim } = atAltar(4, id);
    const w = sim.world;
    const run = sim.run;
    const floats = (): string[] => drain(sim).flatMap((e) => (e.t === 'float' && e.style === 'bad' ? [e.text] : []));
    const pay = (gold0: number, gold1: number): string[] => {
      expect(sim.setLoadout(0, { ...w.players[0]!.loadout, gold: gold0 })).toBe(false); // gear stays locked, gold is heard
      sim.setLoadout(1, { ...w.players[1]!.loadout, gold: gold1 });
      run.votes[0] = -1;
      sim.command(0, { c: 'eventPick', option: 0 });
      return floats();
    };
    floats();
    const partner = w.players[1]!.loadout.name;
    expect(pay(500, 99)).toEqual([`${partner} hat nicht genug Gold`]);
    expect(run.votes[0]).toBe(-1);
    expect(run.event!.locked).toEqual([`${partner} hat nicht genug Gold`, null]);
    expect(pay(10, 10)).toEqual(['Ihr habt beide nicht genug Gold']);
    // nobody votes: the default is the first option the group can choose, not the first of the list
    stepSec(sim, 31);
    expect(run.voteResult).toEqual({ choice: 1, tie: false });

    // both can pay: open, and the sum follows the grants of the run without going below zero
    const t = atAltar(4, id);
    t.sim.setLoadout(0, { ...t.sim.world.players[0]!.loadout, gold: 130 });
    t.sim.setLoadout(1, { ...t.sim.world.players[1]!.loadout, gold: 100 });
    t.sim.command(0, { c: 'eventPick', option: 0 });
    t.sim.command(1, { c: 'eventPick', option: 0 });
    stepSec(t.sim, 2);
    expect(t.sim.run.event!.resultText).toBe('Bezahlt.');
    expect(t.sim.world.players.map((p) => p!.gold)).toEqual([30, 0]);
    applyOutcome(t.s, { weight: 1, text: '', goldCost: 20, reward: { gold: 5 } });
    expect(t.sim.world.players.map((p) => p!.gold)).toEqual([15, 5]);
  });

  it('an open vote follows the group: reasons and votes change when somebody leaves or the gold does, nobody pays by default', () => {
    const { sim } = atAltar(5, 'ev_any_test_preis');
    const w = sim.world;
    const run = sim.run;
    const gold = (player: number, n: number): boolean => sim.setLoadout(player, { ...w.players[player]!.loadout, gold: n });
    gold(0, 200);
    gold(1, 20);
    stepN(sim, 1); // without any further command
    expect(run.event!.locked).toEqual([`${w.players[1]!.loadout.name} hat nicht genug Gold`, null]);
    gold(1, 100);
    stepN(sim, 1);
    expect(run.event!.locked).toEqual([null, null]);
    sim.command(0, { c: 'eventPick', option: 0 });
    gold(1, 99);
    stepN(sim, 1);
    expect(run.votes).toEqual([-1, -1]); // the vote is taken back, not turned into another option
    expect(run.voteResult ?? null).toBeNull();

    // the poor partner leaves for good: what only they could not pay is open again
    sim.command(1, { c: 'eventPick', option: 1 });
    sim.setPlayer(1, null);
    stepN(sim, 1);
    expect(run.votes).toEqual([-1, -1]);
    expect(run.event!.locked).toEqual([null, null]);
    expect(run.voteResult ?? null).toBeNull();
    // both options are open and nobody votes: the free one, although the paid one comes first
    stepSec(sim, 31);
    expect(run.voteResult).toEqual({ choice: 1, tie: false });
    expect(w.players[0]!.gold).toBe(200);
  });

  it('alone the own gold decides', () => {
    const sim = mkSim([loadout('vernichter', { gold: 5 })]);
    begin(sim, { expeditionId: 'free' });
    const s = gotoRoom(sim, 'event');
    s.pendingEvent = DB.events.get('ev_any_test_preis');
    drain(sim);
    use(sim, 0, 'altar');
    expect(sim.run.event!.locked).toEqual(['Nicht genug Gold', null]);
    sim.command(0, { c: 'eventPick', option: 0 });
    expect(sim.run.votes[0]).toBe(-1);
    sim.command(0, { c: 'eventPick', option: 1 });
    expect(sim.run.votes[0]).toBe(1);
  });

  it('applies every outcome mechanic: hp cost, rewards, boons, curses, flags, ambush', () => {
    const sim = duo();
    begin(sim, { expeditionId: 'free' });
    const s = gotoRoom(sim, 'event');
    const w = sim.world;
    const ex = sim.run.expedition!;
    const p0 = w.players[0]!;
    drain(sim);
    const hp = p0.actor.hp;
    const mul = ex.rewardMul;
    const ambush = applyOutcome(s, {
      weight: 1,
      text: 'Test',
      hpCostPct: 0.25,
      goldCost: 10,
      reward: { soulShards: 40, gold: 30, materials: { mat_fw_gluehspore: 2 }, items: [{ rarity: 'epic' }], flags: ['t_reward_flag'] },
      boon: 'rare',
      curse: 'mod_hetzjagd',
      setFlags: ['t_event_flag'],
      effects: [{ op: 'soulEnergy', amount: 30 }],
      ambush: 1.2,
    });
    expect(ambush).toBe(1.2);
    expect(p0.actor.hp).toBeCloseTo(hp * 0.75, 0);
    expect(ex.shards).toBe(40);
    expect(ex.modifiers).toContain('mod_hetzjagd');
    expect(ex.rewardMul).toBeCloseTo(mul + DB.modifiers.get('mod_hetzjagd').risk);
    expect(Object.keys(p0.boons).length).toBe(1);
    expect(Object.keys(w.players[1]!.boons).length).toBe(1);
    expect(w.soulEnergy).toBeGreaterThanOrEqual(30);
    expect(s.hasFlag('t_event_flag') && s.hasFlag('t_reward_flag')).toBe(true);
    const ev = drain(sim);
    const grants = ev.filter((e): e is Extract<SimEvent, { t: 'grant' }> => e.t === 'grant');
    expect(grants.some((g) => g.gold === -10)).toBe(true);
    expect(grants.filter((g) => g.items && g.items[0].rarity === 'epic').map((g) => g.player).sort()).toEqual([0, 1]);
    const reward = grants.find((g) => g.reward)!;
    expect(reward.reward).toMatchObject({ gold: 30, materials: { mat_fw_gluehspore: 2 } });
    expect(reward.reward!.soulShards).toBeUndefined(); // run shards stay in the run purse
    expect(reward.reward!.items).toBeUndefined(); // items are rolled by the simulation
    expect(ev.filter((e) => e.t === 'progress' && e.ev.p === 'flag').length).toBe(2);
    expect(new Set(grants.map((g) => g.gid)).size).toBe(grants.length);
    // cursed enemies are faster from now on
    s.startFight('ambush', { waves: 1, mul: 1 }, () => undefined);
    stepSec(sim, 2);
    expect(enemies(w).length).toBeGreaterThan(0);
    expect(enemies(w)[0].baseSpeed).toBeCloseTo(enemies(w)[0].enemyDef!.speed * 1.2);
  });

  it('every registered event can be picked and resolved for every option', () => {
    const sim = duo();
    begin(sim, { expeditionId: 'free' });
    const s = gotoRoom(sim, 'event');
    for (const def of DB.events.all()) {
      for (const o of def.options) for (const oc of o.outcomes) expect(() => applyOutcome(s, oc), def.id).not.toThrow();
    }
    expect(DB.events.all().filter((e) => e.id.startsWith('ev_any_') || e.region === 'fluesterwald').length).toBeGreaterThanOrEqual(14);
  });
});

describe('soul puzzles', () => {
  for (const variant of ['plates', 'barrier', 'crystals']) {
    for (const players of [2, 1]) {
      it(`${variant}: solvable ${players === 2 ? 'together' : 'solo with the soul echo'}`, () => {
        const sim = players === 2 ? duo() : solo();
        begin(sim, { expeditionId: 'free', seed: 17 });
        const s = gotoRoom(sim, 'puzzle', { variant });
        const run = sim.run;
        expect(s.rt.variant).toBe(variant);
        expect(run.phase).toBe('cleared');
        expect(run.challenge).not.toBeNull();
        expect(run.challenge!.text.length).toBeGreaterThan(10);
        expect(s.rt.exits.length).toBe(0);
        const gate = s.rt.gates.get('gate')!;
        for (const c of gate.cells) expect(sim.layout.tiles[c]).toBe(Tile.Wall);
        // nothing happens by itself
        stepSec(sim, 3);
        expect(run.phase).toBe('cleared');
        const bots = new Bots(sim);
        bots.run(() => run.phase === 'choice', 90, `${variant} puzzle`);
        expect(gate.open).toBe(true);
        for (const c of gate.cells) expect(sim.layout.tiles[c]).toBe(Tile.Floor);
        expect(announces(bots.events)).toContain('Seelenrätsel gelöst');
        expect(bots.events.some((e) => e.t === 'tile' && e.tile === Tile.Floor)).toBe(true);
        expect(bots.events.some((e) => e.t === 'roomClear')).toBe(true);
        expect(run.challenge).toBeNull();
        if (players === 1) expect(bots.events.some((e) => e.t === 'float' && e.text === 'Seelenecho') || variant === 'crystals').toBe(true);
        // the way on lies behind the gate and is reachable now
        bots.run(() => run.expedition!.roomIndex === 2, 60, 'door behind the gate');
      });
    }
  }

  it('plates need both at once, crystals need both strikes within 1.5 s, the barrier closes when the holder leaves', () => {
    const sim = duo();
    begin(sim, { expeditionId: 'free', seed: 17 });
    let s = gotoRoom(sim, 'puzzle', { variant: 'plates' });
    const p1 = s.it('plate1')!;
    const p2 = s.it('plate2')!;
    place(sim, 0, p1.x, p1.y);
    place(sim, 1, p1.x + 0.3, p1.y);
    stepSec(sim, 2);
    expect(p1.on).toBe(true);
    expect(p2.on).toBe(false);
    expect(sim.run.challenge).toMatchObject({ progress: 1, goal: 2 });
    expect(p1.usable).toBe(false); // no echo in co-op
    expect(sim.run.phase).toBe('cleared');
    expect(s.rt.gates.get('gate')!.open).toBe(false);
    place(sim, 1, p2.x, p2.y);
    stepN(sim, 3);
    expect(s.rt.gates.get('gate')!.open).toBe(true);

    // the plain rules: a room of this seed that is no Zweiklang (chord.test.ts covers those)
    const b = duo();
    begin(b, { expeditionId: 'free', seed: 2 });
    s = gotoRoom(b, 'puzzle', { variant: 'crystals' });
    expect([s.rt.n[3], s.rt.n[4]]).toEqual([0, 0]);
    b.command(0, { c: 'interact' });
    const c1 = s.it('crystal1')!;
    const c2 = s.it('crystal2')!;
    place(b, 0, c1.x, c1.y + 1.2);
    place(b, 1, c2.x, c2.y + 1.2);
    stepN(b, 2);
    b.command(0, { c: 'interact' });
    stepSec(b, 2); // too slow
    expect(c1.on).toBe(false);
    b.command(1, { c: 'interact' });
    stepN(b, 3);
    expect(c2.on).toBe(true);
    expect(s.rt.gates.get('gate')!.open).toBe(false);
    b.command(0, { c: 'interact' });
    stepN(b, 3);
    expect(s.rt.gates.get('gate')!.open).toBe(true);

    const c = duo();
    begin(c, { expeditionId: 'free', seed: 17 });
    s = gotoRoom(c, 'puzzle', { variant: 'barrier' });
    const plate = s.it('plate1')!;
    const barrier = s.rt.gates.get('barrier')!;
    expect(barrier.open).toBe(false);
    place(c, 0, plate.x, plate.y);
    stepN(c, 3);
    expect(barrier.open).toBe(true);
    place(c, 0, plate.x + 4, plate.y);
    stepN(c, 3);
    expect(barrier.open).toBe(false);
    for (const cell of barrier.cells) expect(c.layout.tiles[cell]).toBe(Tile.Wall);
    // it never closes on somebody standing in it
    place(c, 0, plate.x, plate.y);
    stepN(c, 3);
    const cell = barrier.cells[0];
    place(c, 1, (cell % c.layout.w) + 0.5, Math.floor(cell / c.layout.w) + 0.5);
    place(c, 0, plate.x + 4, plate.y);
    stepN(c, 3);
    expect(barrier.open).toBe(true);
  });
});

describe('challenge rooms', () => {
  function start(variant: string, players = 2): { sim: GameSimImpl; s: ReturnType<typeof gotoRoom> } {
    const sim = players === 2 ? duo() : solo();
    begin(sim, { expeditionId: 'free', seed: 23 });
    const s = gotoRoom(sim, 'challenge', { variant });
    expect(sim.run.phase).toBe('choice'); // optional: the doors are open
    expect(s.rt.variant).toBe(variant);
    drain(sim);
    use(sim, 0, 'altar');
    expect(sim.run.phase).toBe('combat');
    expect(sim.run.challenge).not.toBeNull();
    expect(s.rt.exits.length).toBe(0);
    return { sim, s };
  }

  it('timed: defeating everything in time spawns the bonus chest', () => {
    const { sim, s } = start('timed');
    expect(sim.run.challenge!.timeLeft).toBeGreaterThan(40);
    const bots = new Bots(sim, { interact: false });
    bots.run(() => sim.run.phase === 'choice', 120, 'timed challenge');
    expect(announces(bots.events)).toContain('Prüfung bestanden');
    expect(sim.run.challenge).toBeNull();
    const chest = s.it('bonus_chest')!;
    expect(chest.usable).toBe(true);
    drain(sim);
    use(sim, 1, 'bonus_chest');
    stepSec(sim, 1.5);
    expect(drain(sim).some((e) => e.t === 'grant' && e.items)).toBe(true);
  });

  it('timed: running out of time fails it — no chest, the fight still has to be finished', () => {
    const { sim, s } = start('timed');
    stepSec(sim, 2);
    s.rt.n[0] = 0.5;
    stepSec(sim, 1);
    expect(announces(drain(sim))).toContain('Prüfung gescheitert');
    expect(sim.run.challenge).toBeNull();
    expect(sim.run.phase).toBe('combat');
    const bots = new Bots(sim, { interact: false });
    bots.run(() => sim.run.phase === 'choice', 120, 'failed challenge fight');
    expect(s.it('bonus_chest')).toBeNull();
    expect(announces(bots.events)).not.toContain('Prüfung bestanden');
  });

  it('no-hit: any damage fails it', () => {
    const { sim, s } = start('nohit', 1);
    stepSec(sim, 1);
    const a = sim.world.players[0]!.actor;
    a.invulnT = 0;
    dealDamage(sim.world, null, a, 5, 0, HF.Unavoidable | HF.NoCrit, null, null);
    stepN(sim, 3);
    expect(announces(drain(sim))).toContain('Prüfung gescheitert');
    const ok = start('nohit', 1);
    // untouched: kill everything directly
    for (let t = 0; t < 60 * 60 && ok.sim.run.phase !== 'choice'; t++) {
      ok.sim.step();
      for (const e of enemies(ok.sim.world)) if (e.targetable) dealDamage(ok.sim.world, ok.sim.world.players[0]!.actor, e, 1e9, 0, HF.NoCrit, null, null);
    }
    expect(ok.s.it('bonus_chest')).not.toBeNull();
    expect(s.it('bonus_chest')).toBeNull();
  });

  it('survive: lasting until the timer ends wins and dissolves the attackers', () => {
    const { sim, s } = start('survive');
    sim.world.rules.godmode = true;
    stepSec(sim, 4);
    expect(enemies(sim.world).length).toBeGreaterThan(0);
    expect(sim.run.challenge!.timeLeft).toBeLessThanOrEqual(30);
    s.rt.n[0] = 0.3;
    stepSec(sim, 3);
    expect(enemies(sim.world).length).toBe(0);
    expect(s.it('bonus_chest')).not.toBeNull();
    expect(sim.run.phase).toBe('choice');
  });
});

describe('treasure, rest, secrets', () => {
  it('a cursed chest answers with an ambush before it opens', () => {
    const sim = duo();
    begin(sim, { expeditionId: 'free', seed: 41 });
    const s = gotoRoom(sim, 'treasure', { variant: 'cursed' });
    expect(sim.run.phase).toBe('choice');
    const chest = s.it('chest')!;
    expect(chest.def.id).toBe('chest_cursed');
    drain(sim);
    use(sim, 0, 'chest');
    expect(sim.run.phase).toBe('combat');
    expect(chest.on).toBe(false);
    expect(s.rt.exits.length).toBe(0);
    const bots = new Bots(sim, { interact: false });
    bots.run(() => sim.run.phase === 'choice', 120, 'ambush');
    expect(announces(bots.events)).toContain('Verfluchte Truhe');
    expect(chest.on).toBe(true);
    expect(bots.events.some((e) => e.t === 'grant' && e.items && e.source === 'drop')).toBe(true);
  });

  it('a rich chest needs a key; plain chests open at once', () => {
    const sim = duo();
    begin(sim, { expeditionId: 'free', seed: 41 });
    let s = gotoRoom(sim, 'treasure', { variant: 'rich' });
    use(sim, 0, 'chest');
    expect(s.it('chest')!.on).toBe(false);
    expect(drain(sim).some((e) => e.t === 'float' && e.text === 'Schlüssel fehlt')).toBe(true);
    sim.run.expedition!.keys = 1;
    use(sim, 0, 'chest');
    expect(s.it('chest')!.on).toBe(true);
    expect(sim.run.expedition!.keys).toBe(0);
    s = gotoRoom(sim, 'treasure', { variant: 'plain' });
    use(sim, 1, 'chest');
    expect(s.it('chest')!.on).toBe(true);
    expect(sim.world.pickups.length).toBeGreaterThan(0);
  });

  it('resting heals both players and refills a potion, once', () => {
    for (const variant of ['fountain', 'campfire']) {
      const sim = duo();
      begin(sim, { expeditionId: 'free', seed: 43 });
      const s = gotoRoom(sim, 'rest', { variant });
      expect(s.it('rest')!.def.id).toBe(variant === 'fountain' ? 'fountain' : 'campfire_rest');
      const p0 = sim.world.players[0]!;
      const p1 = sim.world.players[1]!;
      // the test boost regenerates quickly — freeze hp regeneration for the measurement
      p0.actor.hp = p0.actor.maxHp * 0.1;
      p1.actor.hp = p1.actor.maxHp * 0.1;
      p0.potions = 0;
      const it = s.it('rest')!;
      place(sim, 0, it.x, it.y + it.def.radius + 0.3);
      const before = [p0.actor.hp, p1.actor.hp];
      for (let i = 0; i < 80 && !it.on; i++) {
        sim.setInput(0, { seq: i + 1, mx: 0, my: 0, buttons: 64, ax: 0, ay: 0 });
        sim.command(0, { c: 'interact' });
        sim.step();
      }
      expect(it.on).toBe(true);
      expect(p0.actor.hp - before[0]).toBeGreaterThan(p0.actor.maxHp * 0.39);
      expect(p1.actor.hp - before[1]).toBeGreaterThan(p1.actor.maxHp * 0.39);
      expect(p0.potions).toBe(1);
      expect(it.usable).toBe(false);
    }
  });

  it('a secret wall opens when struck and reveals the hidden room as an extra door', () => {
    const sim = duo();
    const s = begin(sim, { expeditionId: 'free', seed: 47 });
    const map = sim.run.expedition!.map;
    // give the next rooms a hidden neighbour
    for (const id of map.nodes[0].next) {
      const n = map.nodes[id];
      if (n.next.some((x) => map.nodes[x].hidden)) continue;
      const hidden = { id: map.nodes.length, layer: n.layer + 1, lane: 9, type: 'secret' as const, next: [n.next[0]], hidden: true };
      map.nodes.push(hidden);
      s.gen.info.push({ seed: 1234 + id });
      n.next.push(hidden.id);
    }
    gotoRoom(sim, 'treasure', { variant: 'plain' });
    const run = sim.run;
    expect(run.phase).toBe('choice');
    const wall = s.rt.secrets[0];
    expect(wall.def.kind).toBe('exit');
    const before = map.choices.length;
    expect(map.choices.every((id) => !map.nodes[id].hidden)).toBe(true);
    const it = s.it('secret_wall0')!;
    expect(it.hidden).toBe(true); // unnoticed from afar
    for (const c of wall.def.cells) expect(sim.layout.tiles[c]).toBe(Tile.Wall);
    // walk up to it and strike it
    const door = s.meta.anchors.secret_door;
    const a = place(sim, 0, door.x, door.y);
    stepN(sim, 3);
    expect(it.hidden).toBe(false);
    drain(sim);
    const dx = wall.def.x - a.x;
    sim.command(0, { c: 'cast', slot: 0, ax: Math.sign(dx), ay: 0 });
    stepN(sim, 4);
    expect(wall.open).toBe(true);
    for (const c of wall.def.cells) expect(sim.layout.tiles[c]).toBe(Tile.Floor);
    const ev = drain(sim);
    expect(announces(ev)).toContain('Ein verborgener Pfad');
    expect(ev.filter((e) => e.t === 'tile').length).toBe(wall.def.cells.length);
    expect(map.choices.length).toBe(before + 1);
    const hiddenId = map.choices[map.choices.length - 1];
    expect(map.nodes[hiddenId].type).toBe('secret');
    expect(map.nodes[hiddenId].hidden).toBe(false);
    // both walk through the hidden door
    const exit = s.rt.exits[s.rt.exits.length - 1];
    place(sim, 0, exit.x, exit.y);
    place(sim, 1, exit.x, exit.y + 0.6);
    stepSec(sim, DOOR_HOLD + 0.2);
    expect(run.expedition!.roomType).toBe('secret');
    stepSec(sim, 2);
    expect(run.phase).toBe('choice');
    expect(s.it('chest')!.usable).toBe(true);
    drain(sim);
    use(sim, 0, 'chest');
    use(sim, 1, 'lore0');
    stepSec(sim, 1.5);
    const got = drain(sim);
    expect(got.some((e) => e.t === 'grant' && e.items && ['rare', 'epic', 'legendary', 'mythic'].includes(e.items[0].rarity))).toBe(true);
    expect(got.some((e) => e.t === 'progress' && e.ev.p === 'lore' && DB.lore.get(e.ev.id).region === 'fluesterwald')).toBe(true);
  });

  it('in deep darkness the hidden path gives way to whoever follows it to its end', () => {
    const sim = solo();
    begin(sim, { expeditionId: 'free', seed: 53 });
    let s = gotoRoom(sim, 'treasure', { variant: 'plain', theme: 'dunkelhain' });
    for (let k = 0; k < 12 && s.rt.secrets.length === 0; k++) s = gotoRoom(sim, 'treasure', { variant: 'plain', theme: 'dunkelhain' });
    expect(sim.layout.darkness).toBe(1);
    const wall = s.rt.secrets[0];
    expect(wall.def.kind).toBe('alcove');
    const chest = s.it('secret_chest')!;
    expect(chest.hidden).toBe(true);
    const door = s.meta.anchors.secret_approach;
    place(sim, 0, door.x, door.y);
    stepN(sim, 3);
    expect(wall.open).toBe(true);
    expect(chest.hidden).toBe(false);
    expect(chest.usable).toBe(true);
  });
});

describe('finds in the nooks', () => {
  it('stay closed during the fight and pay out once the room is quiet: cache, caged soul, tablet', () => {
    const seen = new Set<string>();
    for (let seed = 60; seed < 90 && seen.size < 3; seed++) {
      const sim = solo();
      begin(sim, { expeditionId: 'free', seed });
      const s = gotoRoom(sim, 'combat', { theme: 'lichtung' });
      const finds = [...s.rt.its.values()].filter((i) => i.tag.startsWith('nook_') && !seen.has(i.def.kind));
      if (finds.length === 0) continue;
      expect(sim.run.phase).toBe('combat');
      for (const f of finds) expect(f.usable, f.tag).toBe(false);
      new Bots(sim, { interact: false }).run(() => sim.run.phase === 'choice', 120, 'combat room');
      for (const f of finds) {
        if (seen.has(f.def.kind)) continue;
        seen.add(f.def.kind);
        expect(f.usable, f.tag).toBe(true);
        drain(sim);
        const before = sim.run.expedition!.shards;
        use(sim, 0, f.tag);
        stepSec(sim, 1.5);
        const ev = drain(sim);
        expect(f.usable).toBe(false);
        if (f.def.kind === 'lore') expect(ev.some((e) => e.t === 'progress' && e.ev.p === 'lore') || sim.run.expedition!.shards > before).toBe(true);
        else expect(sim.run.expedition!.shards).toBeGreaterThan(before);
        if (f.def.kind === 'cage') expect(ev.some((e) => e.t === 'float' && e.text === 'Seele befreit')).toBe(true);
      }
    }
    expect([...seen].sort()).toEqual(['cage', 'chest', 'lore']);
  }, 60000);
});

describe('loot tables', () => {
  it('uses registered tables and falls back to built-in defaults with a warning', () => {
    expect(lootTable('loot_boss')).toBe(DB.lootTables.get('loot_boss'));
    lootWarnings.clear();
    const t = lootTable('loot_does_not_exist');
    expect(t.id).toBe('loot_default');
    expect(lootTable('loot_does_not_exist')).toBe(t);
    expect([...lootWarnings]).toEqual(['loot_does_not_exist']);
    for (const id of ['loot_elite', 'loot_miniboss', 'loot_boss', 'loot_chest', 'loot_chest_rich', 'loot_prop', 'loot_secret']) expect(DB.lootTables.has(id), id).toBe(true);
    lootWarnings.clear();
  });

  it('destructible props drop from their loot table', () => {
    const sim = solo();
    begin(sim, { expeditionId: 'free', seed: 61 });
    const s = gotoRoom(sim, 'rest');
    const w = sim.world;
    let gold = 0;
    for (let i = 0; i < 60; i++) {
      s.onPropDestroyed({ def: DB.props.get('crate'), x: 10, y: 10 } as never);
      gold += w.pickups.filter((p) => p.active && p.kind === 0).length;
      for (const p of w.pickups) p.active = false;
      w.sweepEntities();
    }
    expect(gold).toBeGreaterThan(10);
    expect(SETUP.regionId).toBe('fluesterwald');
  });
});
