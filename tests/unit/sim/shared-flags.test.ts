/**
 * Flags and effect scripts of the shared trees (character, permanent, co-op) — behaviour tests against the real
 * tree data. The numbers of the implementation are compared with the content tables first.
 */
import { describe, expect, it } from 'vitest';
import { COOP_EFFECT_SCRIPTS, COOP_ENGINE_FLAGS, COOP_SOUL_ACT_UNLOCKS } from '../../../src/data/content/progression/coop_tree';
import { PROGRESSION_FLAGS, PROGRESSION_SCRIPTS } from '../../../src/data/content/progression/trees';
import { Btn, DB, campaign, drain, loadout, mkLab, mkSim, place, setInput, soulActUnlocks, stepN, stepSec, target } from './helpers';
import type { BoonDef } from '../../../src/data/types';
import { Slot, type ExpeditionSetup, type SimEvent } from '../../../src/sim/api';
import { buffStacks, findBuff } from '../../../src/sim/combat/buffs';
import { addShield, dealDamage, healActor } from '../../../src/sim/combat/damage';
import { getEffectScript } from '../../../src/sim/combat/effects';
import { HF, KNOWN_FLAGS, isKnownFlag } from '../../../src/sim/combat/flags';
import { applyStatusId, hasStatus, refreshStats } from '../../../src/sim/combat/status';
import * as pact from '../../../src/sim/coop/pact';
import * as revive from '../../../src/sim/coop/revive';
import * as runflags from '../../../src/sim/coop/runflags';
import { RESONANCE_WINDOW, resonanceWindow } from '../../../src/sim/coop/soul';
import * as teamflags from '../../../src/sim/coop/teamflags';
import * as tether from '../../../src/sim/coop/tether';
import { DTYPE_INDEX, S } from '../../../src/sim/core/stats';
import type { Actor } from '../../../src/sim/core/entities';
import { SOUL_ENERGY_MAX, SOUL_OVERFLOW_RATIO } from '../../../src/sim/core/world';
import { CRAWL_FACTOR, CRAWL_SPEED_PER_FLAG, playerMoveSpeed } from '../../../src/sim/players/control';
import { loadRoom } from '../../../src/sim/scenes/common';
import * as soulacts from '../../../src/sim/scripts/soulacts';
import type { GameSimImpl } from '../../../src/sim';

const SETUP: ExpeditionSetup = { regionId: 'fluesterwald', expeditionId: 'free', difficulty: 'wanderer', modifiers: [], seed: 99, ngPlus: false };
const PHYS = DTYPE_INDEX.physical;
const boon = (id: string, rarity: BoonDef['rarity']): BoonDef => ({ id, name: id, desc: '', icon: 'power', rarity, bundle: { stats: [{ stat: 'power', op: 'add', value: 0.01 }] } });
DB.boons.addAll([...['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'].map((k) => boon(`t_boon_${k}`, 'common')), boon('t_boon_u', 'uncommon'), boon('t_boon_r', 'rare'), boon('t_boon_l', 'legendary')]);

type Talents = Record<string, number>;
function sim2(t0: Talents = {}, t1: Talents = {}, coop: Talents = {}, soulAct = 'seelenstoss'): { sim: GameSimImpl; a: Actor; b: Actor } {
  const sim = mkLab([loadout('vernichter', { talents: t0, soulAct }), loadout('arkanistin', { talents: t1, soulAct })], 1234, campaign({ coopTalents: coop }));
  sim.world.rules.downed = 'coop';
  const a = place(sim, 0, 10, 9, 0);
  const b = place(sim, 1, 11, 9, 0);
  for (const x of [a, b]) {
    x.base.add[S.critChance] = 0;
    x.base.add[S.weaponDamage] = 100;
    refreshStats(x);
    x.hp = x.maxHp;
  }
  sim.world.reviveTokens = 2;
  drain(sim);
  return { sim, a, b };
}
function sim1(t0: Talents = {}, coop: Talents = {}, soulAct = 'seelenstoss'): { sim: GameSimImpl; a: Actor } {
  const sim = mkLab([loadout('vernichter', { talents: t0, soulAct })], 1234, campaign({ coopTalents: coop }));
  const a = place(sim, 0, 10, 9, 0);
  a.base.add[S.critChance] = 0;
  a.base.add[S.weaponDamage] = 100;
  refreshStats(a);
  drain(sim);
  return { sim, a };
}
const lethal = (sim: GameSimImpl, a: Actor, src: Actor | null = null): void => {
  a.invulnT = 0;
  dealDamage(sim.world, src, a, 1e9, PHYS, HF.True | HF.Unavoidable, null, null);
};
const hurt = (sim: GameSimImpl, src: Actor | null, a: Actor, amount: number): number => dealDamage(sim.world, src, a, amount, PHYS, HF.True | HF.Unavoidable | HF.NoCrit, null, null);
const dmg = (a: Actor): number => Math.round(a.maxHp - a.hp);

// ─────────────────────────────────────────────────────────────────────────────
describe('engine numbers follow the content tables', () => {
  it('co-op tree (COOP_ENGINE_FLAGS)', () => {
    const f = COOP_ENGINE_FLAGS;
    expect(teamflags.SOUL_ENERGY_PER_FLAG).toBe(f['soul_energy_max_+25'].params!.energy);
    expect(teamflags.RESONANCE_PER_FLAG).toBe(f['resonance_window_+1'].params!.seconds);
    expect(runflags.SOUL_ECHO_PER_FLAG).toBe(f['soul_echo_duration_+10'].params!.seconds);
    expect(teamflags.TETHER_RANGE_PER_FLAG).toBe(f['coop_tether_range_+6'].params!.metres);
    expect(revive.REVIVE_HP_PER_FLAG).toBe(f['revive_hp_+10'].params!.pctMaxHp);
    expect(revive.BLEED_OUT_PER_FLAG).toBe(f['bleedout_time_+5'].params!.seconds);
    expect(CRAWL_SPEED_PER_FLAG).toBe(f['downed_crawl_speed_+50'].params!.pct);
    expect([pact.SHARED_HEAL_PCT, pact.SHARED_HEAL_RADIUS]).toEqual([f.coop_shared_heal_30.params!.pct, f.coop_shared_heal_30.params!.radius]);
    expect([pact.RETALIATION_BONUS, pact.RETALIATION_WINDOW]).toEqual([f.coop_double_retaliation.params!.bonus, f.coop_double_retaliation.params!.window]);
    const sk = f.coop_sync_kill.params!;
    expect([pact.SYNC_WINDOW, pact.SYNC_COEFF, pact.SYNC_RADIUS, pact.SYNC_ICD, pact.SYNC_SOLO_POWER]).toEqual([sk.window, sk.coeff, sk.radius, sk.icdPerEnemy, sk.soloPower]);
    const te = f.coop_tether.params!;
    expect([teamflags.TETHER_RANGE, tether.TETHER_TICK, tether.TETHER_COEFF, tether.TETHER_HALF_WIDTH]).toEqual([te.range, te.tick, te.coeff, te.halfWidth]);
    expect([tether.TETHER_ROOT_DURATION, tether.TETHER_ROOT_ICD]).toEqual([f.coop_tether_root.params!.duration, f.coop_tether_root.params!.icdPerEnemy]);
    const ls = f.coop_last_stand.params!;
    expect([revive.LAST_STAND_DAMAGE_MUL, revive.LAST_STAND_REVIVE_HP, 1]).toEqual([ls.damageMul, ls.reviveHp, ls.usesPerRoom]);
    const ds = f.coop_damage_share_20.params!;
    expect([pact.SHARE_PCT, pact.SHARE_REDIRECT_MUL, pact.SHARE_RADIUS]).toEqual([ds.pct, ds.redirectMul, ds.radius]);
    const lp = f.coop_life_pledge.params!;
    expect([pact.PLEDGE_HP_PCT, pact.PLEDGE_MIN_PARTNER_HP, pact.PLEDGE_ICD]).toEqual([lp.hpPct, lp.minPartnerHp, lp.icd]);
    const st = f.soulact_seelenstoss_pull.params!;
    expect([soulacts.STOSS_PULL_RADIUS, soulacts.STOSS_PULL_DISTANCE, soulacts.STOSS_SLOW]).toEqual([st.radius, st.distance, st.slow]);
    expect(soulacts.BARRIERE_UNSTOPPABLE).toBe(f.soulact_seelenbarriere_cleanse.params!.unstoppable);
    expect([soulacts.SCHLAG_MARK_DURATION, soulacts.SCHLAG_REFUND]).toEqual([f.soulact_synchronschlag_mark.params!.duration, f.soulact_synchronschlag_mark.params!.refund]);
    const lb = f.soulact_seelenuebertragung_lifebond.params!;
    expect([soulacts.LIFEBOND_COST_MUL, soulacts.LIFEBOND_SHIELD_PCT, soulacts.LIFEBOND_SHIELD_DURATION]).toEqual([lb.hpCostMul, lb.shieldPct, lb.shieldDuration]);
  });

  it('character / permanent trees (PROGRESSION_FLAGS)', () => {
    const f = PROGRESSION_FLAGS;
    expect(revive.BLEED_OUT_PER_FLAG).toBe(f['bleedout_time_+5'].params!.seconds);
    expect([pact.CHEAT_DEATH_HP, pact.CHEAT_DEATH_INVULN]).toEqual([f.cheat_death_per_room.params!.hp, f.cheat_death_per_room.params!.invulnerable]);
    expect(SOUL_OVERFLOW_RATIO).toBe(f.soul_overflow_to_ult.params!.ratio);
    expect(pact.ELITE_REFILL_CHARGES).toBe(f.potion_refill_on_elite.params!.charges);
    expect(revive.REVIVE_HP_PER_FLAG).toBe(f['revive_hp_+10'].params!.pctMaxHp);
    expect(runflags.REST_HEAL_PER_FLAG).toBe(f['rest_heal_+15'].params!.pctMaxHp);
    expect(runflags.START_SHARDS_PER_FLAG).toBe(f['start_shards_+25'].params!.shards);
    expect(runflags.MERCHANT_DISCOUNT_PER_FLAG).toBe(f['merchant_discount_+5'].params!.pct);
  });

  it('every flag of the three trees is registered in KNOWN_FLAGS with its reader; every effect script exists', () => {
    for (const [flag, spec] of [...Object.entries(PROGRESSION_FLAGS), ...Object.entries(COOP_ENGINE_FLAGS)]) {
      expect(isKnownFlag(flag), flag).toBe(true);
      const desc = KNOWN_FLAGS.get(flag) as string;
      // the reader noted in the registry matches the content table
      expect(desc.startsWith(`[${spec.reader}]`), `${flag}: ${desc} vs reader ${spec.reader}`).toBe(true);
    }
    for (const id of [...Object.keys(PROGRESSION_SCRIPTS), ...Object.keys(COOP_EFFECT_SCRIPTS), 'item_spawn_soul_fragment']) expect(getEffectScript(id), id).toBeTypeOf('function');
  });

  it('soul acts carry the unlockNode of COOP_SOUL_ACT_UNLOCKS; locked acts fall back to the starter act', () => {
    for (const [act, node] of Object.entries(COOP_SOUL_ACT_UNLOCKS)) expect(DB.soulActs.get(act).unlockNode, act).toBe(node);
    expect(DB.soulActs.get('seelenstoss').unlockNode).toBeUndefined();
    const locked = sim1({}, {}, 'vereinte_macht').sim;
    expect(locked.world.players[0]!.soulAct!.id).toBe('seelenstoss');
    expect(locked.run.players[0]!.soulAct).toBe('seelenstoss');
    const open = sim1({}, soulActUnlocks(), 'vereinte_macht').sim;
    expect(open.world.players[0]!.soulAct!.id).toBe('vereinte_macht');
    open.world.soulEnergy = 100;
    expect(open.hud(0).soulActUsable).toBe(true);
    // unlocking mid-session (setCampaign) takes effect
    locked.setCampaign(campaign({ coopTalents: soulActUnlocks() }));
    expect(locked.world.players[0]!.soulAct!.id).toBe('vereinte_macht');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe('team counting rules', () => {
  it('team_max / team_sum; shared co-op sources are counted once', () => {
    const { sim } = sim2({ prm_seelenfunke: 1, prm_startkapital_1: 1 }, { prm_seelenfunke: 1, prm_startkapital_1: 1, prm_startkapital_2: 1, prm_weitsicht_1: 1 }, { coop_seelenfunke: 1, coop_seelenkelch: 2 });
    const w = sim.world;
    // each build: 1 (permanent) + 1 (co-op) = 2 → Σ 4 − 1 shared = 3
    expect(w.players[0]!.build.flagCount('revive_token_+1')).toBe(2);
    expect(teamflags.teamFlagSum(w, 'revive_token_+1')).toBe(3);
    expect(teamflags.teamFlagSum(w, 'start_shards_+25')).toBe(3);
    expect(teamflags.teamFlagMax(w, 'map_reveal_layers_+1')).toBe(1);
    expect(teamflags.teamFlagMax(w, 'soul_energy_max_+25')).toBe(2);
    expect(teamflags.accountFlagCount(w, 1, 'start_shards_+25')).toBe(2);
    expect(teamflags.teamHasFlag(w, 'coop_tether')).toBe(false);
  });

  it('expedition start: bonus revive tokens, start shards (excluded from conversion), map reveal, rerolls, start boons', () => {
    const sim = mkSim(
      [loadout('vernichter', { talents: { prm_seelenfunke: 1, prm_startkapital_1: 1, prm_schreingunst: 2, prm_segen_des_aufbruchs: 1 } }), loadout('arkanistin', { talents: { prm_seelenfunke: 1, prm_startkapital_1: 1, prm_startkapital_2: 1, prm_weitsicht_1: 1, prm_weitsicht_2: 1 } })],
      7,
      campaign({ coopTalents: { coop_seelenfunke: 1 } }),
    );
    sim.startExpedition(SETUP);
    const w = sim.world;
    const ex = w.run.expedition!;
    expect(w.reviveTokens).toBe(revive.START_REVIVE_TOKENS + 3);
    expect(ex.shards).toBe(75);
    expect(ex.startShards).toBe(75);
    ex.shards += 40; // earned during the run
    expect(runflags.convertibleShards(w)).toBe(40);
    ex.shards = 20; // spent more than earned
    expect(runflags.convertibleShards(w)).toBe(0);
    expect(ex.revealLayers).toBe(runflags.BASE_MAP_REVEAL_LAYERS + 2);
    expect(w.players[0]!.boonRerolls).toBe(2);
    expect(w.players[1]!.boonRerolls).toBe(0);
    // one common / uncommon start boon for player 0, none for player 1
    const boons = Object.keys(w.players[0]!.boons);
    expect(boons.length).toBe(1);
    expect(['common', 'uncommon']).toContain(DB.boons.get(boons[0]).rarity);
    expect(Object.keys(w.players[1]!.boons).length).toBe(0);
    // idempotent
    runflags.ensureRunInit(w);
    expect(w.reviveTokens).toBe(revive.START_REVIVE_TOKENS + 3);
    // a new expedition starts fresh
    sim.enterHub();
    sim.startExpedition(SETUP);
    expect(w.run.expedition!.shards).toBe(75);
    expect(Object.keys(w.players[0]!.boons).length).toBe(1);
  });

  it('solo: revive_token_+1 grants additional Letzte Funken instead', () => {
    const sim = mkSim([loadout('vernichter', { talents: { prm_seelenfunke: 1 } })]);
    sim.startExpedition(SETUP);
    sim.world.rules.aiEnabled = false;
    const p = sim.world.players[0]!;
    for (let i = 0; i < 2; i++) {
      lethal(sim, p.actor);
      expect(p.actor.downed).toBe(true);
      expect(p.dead).toBe(false);
      stepSec(sim, revive.LAST_SPARK_DELAY + 0.1);
      expect(p.actor.downed, `spark ${i + 1}`).toBe(false);
    }
    lethal(sim, p.actor);
    expect(p.dead).toBe(true);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe('character and permanent tree flags', () => {
  it('bleedout_time_+5 and downed_crawl_speed_+50 apply to the downed player', () => {
    const { sim, a } = sim2({ chr_rettende_hand: 2 }, {}, { coop_zaeher_lebenswille: 2 });
    const p = sim.world.players[0]!;
    lethal(sim, a);
    // 30 + 2 × 5 (character) + 2 × 5 (co-op)
    expect(p.downedT).toBeCloseTo(revive.BLEED_OUT_TIME + 20);
    expect(playerMoveSpeed(p)).toBeCloseTo(a.baseSpeed * CRAWL_FACTOR * 1.5);
  });

  it('cheat_death_per_room: once per room, 1 hp + 2 s invulnerable, before life pledge and downed', () => {
    const { sim, a, b } = sim2({ chr_herz_des_kolosses: 1 }, {}, { coop_lebenspfand: 1 });
    const w = sim.world;
    const p = w.players[0]!;
    const bHp = b.hp;
    lethal(sim, a);
    expect([a.downed, a.hp]).toEqual([false, 1]);
    expect(a.invulnT).toBeCloseTo(2);
    expect(b.hp).toBe(bHp); // the pledge was not needed
    expect(drain(sim).some((e) => e.t === 'float' && e.text === 'Herz des Kolosses')).toBe(true);
    // second lethal hit in the same room: now the life pledge pays
    lethal(sim, a);
    expect(a.downed).toBe(false);
    expect(a.hp).toBeCloseTo(a.maxHp * 0.3);
    expect(b.hp).toBeCloseTo(bHp - b.maxHp * 0.3);
    expect(a.invulnT).toBeCloseTo(1);
    // third: pledge on cooldown → downed
    lethal(sim, a);
    expect(a.downed).toBe(true);
    // a new room resets the cheat death (the pledge keeps its 60 s cooldown)
    revive.revivePlayer(w, p, 1, -1);
    loadRoom(w, w.layout);
    expect(p.cheatDeathUsed).toBe(false);
    lethal(sim, a);
    expect([a.downed, a.hp]).toEqual([false, 1]);
  });

  it('coop_life_pledge needs a partner above 50 % hp and has a shared 60 s cooldown', () => {
    const { sim, a, b } = sim2({}, {}, { coop_lebenspfand: 1 });
    const w = sim.world;
    b.hp = b.maxHp * 0.4;
    lethal(sim, a);
    expect(a.downed).toBe(true);
    revive.revivePlayer(w, w.players[0]!, 1, -1);
    b.hp = b.maxHp;
    lethal(sim, a);
    expect(a.downed).toBe(false);
    expect(w.pledgeReadyAt).toBeCloseTo(w.time + 60);
    // the partner's pledge shares the timer
    lethal(sim, b);
    expect(b.downed).toBe(true);
  });

  it('soul_overflow_to_ult: energy above the maximum becomes ultimate charge (50 %)', () => {
    const { sim } = sim2({ chr_ueberstroemende_seele: 1 }, {}, { coop_seelenkelch: 1 });
    const w = sim.world;
    expect(w.soulEnergyMax).toBe(SOUL_ENERGY_MAX + 25);
    expect(sim.run.soulEnergyMax).toBe(125);
    w.soulEnergy = 120;
    w.addSoulEnergy(25); // 20 overflow
    expect(w.soulEnergy).toBe(125);
    expect(w.players[0]!.ultCharge).toBeCloseTo(10);
    expect(w.players[1]!.ultCharge).toBe(0);
    // the mirrored RunState value follows
    stepN(sim, 1);
    expect(sim.run.soulEnergy).toBe(125);
  });

  it('potion_refill_on_elite: first elite kill of a room refills one charge for players with the flag', () => {
    const { sim, a } = sim2({ prm_nachfuellung: 1 });
    const w = sim.world;
    const p0 = w.players[0]!;
    const p1 = w.players[1]!;
    p0.potions = p1.potions = 0;
    const e1 = target(w, 14, 9, 'core_husk', { elite: true });
    const e2 = target(w, 15, 9, 'core_husk', { elite: true });
    hurt(sim, a, target(w, 13, 9, 'core_husk'), 1e9);
    expect(p0.potions).toBe(0);
    hurt(sim, a, e1, 1e9);
    expect([p0.potions, p1.potions]).toEqual([1, 0]);
    hurt(sim, a, e2, 1e9);
    expect(p0.potions).toBe(1);
    loadRoom(w, w.layout);
    hurt(sim, a, target(w, 14, 9, 'core_husk', { elite: true }), 1e9);
    expect(p0.potions).toBe(2);
  });

  it('revive_hp_+10 raises the return hp of the revived player (permanent + Phönixpakt)', () => {
    const { sim } = sim2({ prm_starke_rueckkehr: 2 }, {}, { coop_phoenixpakt: 1 });
    const w = sim.world;
    const p0 = w.players[0]!;
    const p1 = w.players[1]!;
    lethal(sim, p0.actor);
    revive.reviveBy(w, p1, p0, revive.REVIVE_HP);
    expect(p0.actor.hp / p0.actor.maxHp).toBeCloseTo(0.4 + 0.2 + 0.3);
    lethal(sim, p1.actor);
    revive.reviveBy(w, p0, p1, revive.REVIVE_HP);
    expect(p1.actor.hp / p1.actor.maxHp).toBeCloseTo(0.4 + 0.3);
  });

  it('run helpers: rest heal, merchant price / offers, soul echo, boon options', () => {
    const { sim, a, b } = sim2({ prm_rastmeister: 1, prm_feilscher: 3, prm_vierte_gabe: 1 }, { prm_erlesene_ware: 1 }, { coop_seelenband: 1 });
    const w = sim.world;
    a.hp = b.hp = 1;
    runflags.restHeal(w, w.players[0]!, 0.3);
    runflags.restHeal(w, w.players[1]!, 0.3);
    expect(a.hp / a.maxHp).toBeCloseTo(0.45, 1);
    expect(b.hp / b.maxHp).toBeCloseTo(0.3, 1);
    expect([runflags.merchantPrice(w, 0, 100), runflags.merchantPrice(w, 1, 100), runflags.merchantPrice(w, 0, 3), runflags.merchantPrice(w, 0, 1)]).toEqual([85, 100, 3, 1]);
    expect(runflags.merchantOfferCount(w, 4)).toBe(5);
    expect(runflags.soulEchoDuration(w)).toBe(30);
    expect([runflags.boonOptionCount(w, 0), runflags.boonOptionCount(w, 1)]).toEqual([4, 3]);
  });

  it('shrine reroll: command boonReroll replaces all options, rerolls are counted per expedition; fourth option', () => {
    const sim = mkSim([loadout('vernichter', { talents: { prm_schreingunst: 1, prm_vierte_gabe: 1 } }), loadout('arkanistin')]);
    sim.startExpedition(SETUP);
    const w = sim.world;
    expect(runflags.openBoonChoice(w, 0, 'shrine')).toBe(true);
    expect(runflags.openBoonChoice(w, 1, 'shrine')).toBe(true);
    const c0 = sim.run.boonChoice[0]!;
    const c1 = sim.run.boonChoice[1]!;
    expect([c0.options.length, c0.rerolls, c1.options.length, c1.rerolls]).toEqual([4, 1, 3, 0]);
    const first = c0.options.slice();
    const rev = sim.run.rev;
    sim.command(0, { c: 'boonReroll' });
    expect(sim.run.rev).toBeGreaterThan(rev);
    expect(c0.options.length).toBe(4);
    expect(c0.options.some((o) => first.includes(o))).toBe(false);
    expect(c0.rerolls).toBe(0);
    const second = c0.options.slice();
    sim.command(0, { c: 'boonReroll' }); // none left
    expect(c0.options).toEqual(second);
    sim.command(1, { c: 'boonReroll' }); // player 1 never had one
    expect(c1.rerolls).toBe(0);
    // picking grants the boon; event choices offer no reroll
    sim.command(0, { c: 'boonPick', option: 2 });
    expect(c0.picked).toBe(2);
    expect(w.players[0]!.boons[second[2]]).toBe(1);
    sim.run.boonChoice[0] = null;
    runflags.openBoonChoice(w, 0, 'event');
    expect(sim.run.boonChoice[0]!.rerolls).toBe(0);
  });

  it('reveal_room_secrets → RunState.revealSecrets (team_max); start-of-room shield from the permanent tree', () => {
    const { sim, a, b } = sim2({ prm_schutz_der_schwelle: 3 }, { chr_beutegespuer: 1 });
    expect(sim.run.revealSecrets).toBe(true);
    loadRoom(sim.world, sim.world.layout);
    expect(a.shield).toBeCloseTo(a.maxHp * 0.12);
    expect(b.shield).toBe(0);
    expect(sim1().sim.run.revealSecrets).toBe(false);
  });

  it('char_momentum: moving builds Schwung stacks (0.5 s each, max 6), standing still lets them expire', () => {
    const { sim, a } = sim1({ chr_rastloser_jaeger: 1 });
    const w = sim.world;
    target(w, 20, 15, 'core_dummy', { passive: false }); // keeps the fight "on" for onInterval
    w.players[0]!.combatT = 1e9;
    setInput(sim, 0, 1, 0);
    stepSec(sim, 1.6);
    expect(buffStacks(a, 'chr_schwung')).toBe(3);
    const before = a.stats[S.power];
    setInput(sim, 0, -1, 0);
    stepSec(sim, 3.5); // still running: the hall is about four seconds long
    expect(buffStacks(a, 'chr_schwung')).toBe(6);
    expect(a.stats[S.power]).toBeCloseTo(before + 3 * 0.02);
    setInput(sim, 0, 0, 0);
    stepSec(sim, 2);
    expect(buffStacks(a, 'chr_schwung')).toBe(0);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe('co-op tree flags', () => {
  it('resonance window +1 s per count; solo full-energy resonance spends everything', () => {
    const duo = sim2({}, {}, { coop_seelenresonanz: 2 });
    expect(resonanceWindow(duo.sim.world)).toBe(RESONANCE_WINDOW + 2);
    const w2 = duo.sim.world;
    w2.soulEnergy = 100;
    duo.sim.command(0, { c: 'soulAct' });
    stepSec(duo.sim, 3.5); // outside the base window, inside the extended one
    duo.sim.command(1, { c: 'soulAct' });
    const acts = drain(duo.sim).filter((e): e is Extract<SimEvent, { t: 'soulAct' }> => e.t === 'soulAct');
    expect(acts.map((e) => e.resonance)).toEqual([false, true]);

    const solo = sim1({}, { coop_seelenresonanz: 1, coop_seelenkelch: 1 });
    const w = solo.sim.world;
    w.soulEnergy = 100; // not full (max 125)
    solo.sim.command(0, { c: 'soulAct' });
    expect(w.soulEnergy).toBe(60);
    w.players[0]!.soulActCd = 0;
    w.soulEnergy = 125;
    solo.sim.command(0, { c: 'soulAct' });
    expect(w.soulEnergy).toBe(0);
    const ev = drain(solo.sim).filter((e): e is Extract<SimEvent, { t: 'soulAct' }> => e.t === 'soulAct');
    expect(ev.map((e) => e.resonance)).toEqual([false, true]);
  });

  it('coop_shared_heal_30: 30 % of the raw heal goes to the partner within 8 m, never re-shared', () => {
    const { sim, a, b } = sim2({}, {}, { coop_geteilte_heilung: 1 });
    const w = sim.world;
    a.hp = a.maxHp - 10; // overheal: the raw amount still counts
    b.hp = 10;
    healActor(w, a, a, 100);
    expect(a.hp).toBe(a.maxHp);
    expect(b.hp).toBeCloseTo(40);
    place(sim, 1, 25, 9);
    healActor(w, a, a, 100);
    expect(b.hp).toBeCloseTo(40);
  });

  it('coop_double_retaliation: a hit on one player empowers the partner’s next direct hit by 30 % for 3 s', () => {
    const { sim, a, b } = sim2({}, {}, { coop_doppelte_vergeltung: 1 });
    const w = sim.world;
    const enemy = target(w, 14, 9, 'core_husk');
    const dummy = target(w, 12, 9, 'core_dummy');
    addShield(w, a, a, 1000, 10);
    hurt(sim, enemy, a, 20); // swallowed by the shield — still counts
    expect(findBuff(b, pact.RETALIATION_BUFF)?.name).toBe('Vergeltung');
    expect(hurt(sim, b, dummy, 100)).toBeCloseTo(130);
    expect(findBuff(b, pact.RETALIATION_BUFF)).toBeNull();
    expect(hurt(sim, b, dummy, 100)).toBeCloseTo(100);
    // expires after the window; DoT ticks do not arm it
    hurt(sim, enemy, a, 20);
    stepSec(sim, 3.2);
    expect(hurt(sim, b, dummy, 100)).toBeCloseTo(100);
    dealDamage(w, enemy, a, 5, PHYS, HF.Dot, null, null);
    expect(w.players[1]!.retaliationUntil).toBeLessThan(w.time);
  });

  it('coop_sync_kill: both players hit one enemy within 1 s → soul detonation, 5 s per enemy; solo needs two abilities', () => {
    const { sim, a, b } = sim2({}, {}, { coop_synchronisierte_vernichtung: 1 });
    const w = sim.world;
    const e = target(w, 13, 9, 'core_dummy');
    const near = target(w, 14.5, 9, 'core_dummy');
    hurt(sim, a, e, 10);
    hurt(sim, a, e, 10); // same player twice: nothing
    expect(dmg(near)).toBe(0);
    hurt(sim, b, e, 10);
    expect(dmg(near)).toBe(100); // coeff 1 × the second player's attack damage
    expect(dmg(e)).toBe(130);
    expect(drain(sim).some((x) => x.t === 'vfx' && x.fx === 'fx_soul_explosion')).toBe(true);
    hurt(sim, a, e, 10);
    hurt(sim, b, e, 10); // on cooldown for this enemy
    expect(dmg(near)).toBe(100);
    stepSec(sim, 5.1);
    hurt(sim, a, e, 10);
    stepSec(sim, 1.2); // too late
    hurt(sim, b, e, 10);
    expect(dmg(near)).toBe(100);
    hurt(sim, a, e, 10);
    expect(dmg(near)).toBe(200);

    const solo = sim1({}, { coop_synchronisierte_vernichtung: 1 });
    const ws = solo.sim.world;
    const t = target(ws, 13, 9, 'core_dummy');
    const other = target(ws, 14.5, 9, 'core_dummy');
    dealDamage(ws, solo.a, t, 10, PHYS, HF.True | HF.NoCrit, 'x', null);
    dealDamage(ws, solo.a, t, 10, PHYS, HF.True | HF.NoCrit, 'x', null);
    expect(dmg(other)).toBe(0);
    dealDamage(ws, solo.a, t, 10, PHYS, HF.True | HF.NoCrit, 'y', null);
    expect(dmg(other)).toBe(50); // half strength
  });

  it('coop_tether: vfx fx_soul_tether while in range; enemies on the line take 2 × 15 % every 0.5 s; root upgrade', () => {
    const { sim, a, b } = sim2({}, {}, { coop_seelenstrang: 1, coop_unzerbrechliches_band: 1 });
    const w = sim.world;
    place(sim, 0, 6, 9);
    place(sim, 1, 22, 9); // 16 m: only reachable with the +6 m upgrade (14 → 20)
    expect(tether.tetherActive(w)).toBe(true);
    const on = target(w, 14, 9.3, 'core_husk', { passive: false });
    const off = target(w, 14, 12, 'core_husk', { passive: false });
    drain(sim);
    stepSec(sim, 0.55);
    const fx = drain(sim).filter((e): e is Extract<SimEvent, { t: 'vfx' }> => e.t === 'vfx' && e.fx === 'fx_soul_tether');
    expect(fx.length).toBeGreaterThanOrEqual(1);
    expect([fx[0].x, fx[0].y, fx[0].x2, fx[0].y2]).toEqual([a.x, a.y, b.x, b.y]);
    expect(on.hp).toBeLessThan(on.maxHp);
    expect(off.hp).toBe(off.maxHp);
    expect(hasStatus(on, 'root')).toBe(true);
    // out of range: no link, no damage
    place(sim, 1, 28, 9);
    expect(tether.tetherActive(w)).toBe(false);
    const hp = on.hp;
    drain(sim);
    stepSec(sim, 1);
    expect(on.hp).toBe(hp);
    expect(drain(sim).some((e) => e.t === 'vfx' && e.fx === 'fx_soul_tether')).toBe(false);
    // without the range upgrade the base range is 14 m
    const plain = sim2({}, {}, { coop_seelenstrang: 1 });
    place(plain.sim, 0, 6, 9);
    place(plain.sim, 1, 22, 9);
    expect(tether.tetherActive(plain.sim.world)).toBe(false);
    place(plain.sim, 1, 19, 9);
    expect(tether.tetherActive(plain.sim.world)).toBe(true);
  });

  it('coop_tether damage: exactly two soul hits of 15 % attack damage per tick', () => {
    const { sim } = sim2({}, {}, { coop_seelenstrang: 1 });
    const w = sim.world;
    place(sim, 0, 6, 9);
    place(sim, 1, 16, 9);
    const e = target(w, 11, 9, 'core_dummy', { passive: false });
    stepSec(sim, 0.5);
    expect(dmg(e)).toBe(30);
    expect(hasStatus(e, 'root')).toBe(false);
  });

  it('coop_last_stand: downed players attack at 50 % damage; a kill gets them up with 20 % hp once per room', () => {
    const { sim, a, b } = sim2({ prm_starke_rueckkehr: 2 }, {}, { coop_letzter_atemzug: 1 });
    const w = sim.world;
    const p = w.players[0]!;
    const dummy = target(w, 11.5, 9, 'core_dummy');
    // reference damage of one basic swing while standing
    place(sim, 1, 10, 14);
    sim.command(0, { c: 'cast', slot: Slot.Basic });
    stepSec(sim, 1.5);
    const standing = dmg(dummy);
    expect(standing).toBeGreaterThan(0);
    dummy.hp = dummy.maxHp;
    p.comboStep = 0;
    p.comboT = 0;
    lethal(sim, a);
    expect(a.downed).toBe(true);
    expect(sim.hud(0).lastStand).toBe(true);
    expect(sim.hud(0).slots[Slot.Basic].usable).toBe(true);
    expect(sim.hud(0).slots[Slot.Skill1].usable).toBe(false);
    setInput(sim, 0, 0, 0, Btn.Attack | Btn.Skill1 | Btn.Dash);
    stepSec(sim, 0.8);
    setInput(sim, 0, 0, 0, 0);
    stepSec(sim, 0.7);
    expect(dmg(dummy)).toBeGreaterThan(0);
    expect(a.downed).toBe(true); // nothing died yet
    const casts = drain(sim).filter((e): e is Extract<SimEvent, { t: 'cast' }> => e.t === 'cast' && e.ent === a.id);
    expect(casts.every((c) => c.ability === p.build.basicId)).toBe(true);
    // first swing at half damage
    dummy.hp = dummy.maxHp;
    p.comboStep = 0;
    p.comboT = 0;
    p.cast.state = 0;
    sim.command(0, { c: 'cast', slot: Slot.Basic });
    stepSec(sim, 1.5);
    expect(dmg(dummy)).toBeCloseTo(standing * 0.5, -1);
    // a kill while the partner stands: up again with 20 % (no revive_hp bonus), no token used, onRevive only for them
    const husk = target(w, 11.2, 9, 'core_husk');
    husk.hp = 1;
    dummy.targetable = false;
    p.cast.state = 0;
    setInput(sim, 0, 0, 0, Btn.Attack);
    stepSec(sim, 1.2);
    setInput(sim, 0, 0, 0, 0);
    expect(husk.alive).toBe(false);
    expect(a.downed).toBe(false);
    expect(a.hp).toBeGreaterThanOrEqual(a.maxHp * 0.2);
    expect(a.hp).toBeLessThan(a.maxHp * 0.2 + 5); // + a little hp regeneration
    expect(w.reviveTokens).toBe(2);
    expect(drain(sim).some((e) => e.t === 'revived' && e.player === 0 && e.by === -1)).toBe(true);
    // second time in the same room: the kill does not help
    lethal(sim, a);
    expect(sim.hud(0).lastStand).toBe(false);
    const husk2 = target(w, a.x + 1.2, a.y, 'core_husk');
    husk2.hp = 1;
    setInput(sim, 0, 0, 0, Btn.Attack);
    stepSec(sim, 1.2);
    expect(husk2.alive).toBe(false);
    expect(a.downed).toBe(true);
    void b;
  });

  it('coop_last_stand does nothing when the partner is down as well', () => {
    const { sim, a, b } = sim2({}, {}, { coop_letzter_atemzug: 1 });
    const w = sim.world;
    lethal(sim, a);
    lethal(sim, b);
    const husk = target(w, a.x + 1.2, a.y, 'core_husk');
    husk.hp = 1;
    setInput(sim, 0, 0, 0, Btn.Attack);
    stepSec(sim, 1.2);
    expect(husk.alive).toBe(false);
    expect(a.downed).toBe(true);
  });

  it('coop_damage_share_20: the more wounded player takes 80 %, the partner 10 % as true damage that cannot kill', () => {
    const { sim, a, b } = sim2({}, {}, { coop_maertyrer: 1 });
    a.hp = a.maxHp * 0.5;
    const aHp = a.hp;
    const bHp = b.hp;
    hurt(sim, null, a, 100);
    expect(aHp - a.hp).toBeCloseTo(80);
    expect(bHp - b.hp).toBeCloseTo(10);
    // the healthier player is not protected
    hurt(sim, null, b, 100);
    expect(bHp - b.hp).toBeCloseTo(110);
    // out of range (10 m) → no redirect
    place(sim, 1, 25, 9);
    const before = a.hp;
    hurt(sim, null, a, 50);
    expect(before - a.hp).toBeCloseTo(50);
    // redirected damage never kills and hits shields first
    place(sim, 1, 11, 9);
    b.hp = 3;
    a.hp = 1;
    a.invulnT = 0;
    pact.redirectDamage(sim.world, b, 50, a);
    expect(b.hp).toBe(1);
    expect(b.downed).toBe(false);
  });

  it('soul act upgrades: Sogwirkung, Läuternde Barriere, Gezeichnete Beute, Seelenbrücke', () => {
    const unlock = soulActUnlocks();
    // Seelenstoß: pull, then wave + slow
    const s1 = sim2({}, {}, { ...unlock, coop_sogwirkung: 1 }, 'seelenstoss');
    const far = target(s1.sim.world, 17.5, 9, 'core_husk', { hpMul: 100 }); // 7.5 m away: outside the 6 m wave unless pulled
    s1.sim.world.soulEnergy = 100;
    s1.sim.command(0, { c: 'soulAct' });
    expect(far.x).toBeLessThan(14.5);
    expect(far.hp).toBeLessThan(far.maxHp);
    expect(hasStatus(far, 'slow')).toBe(true);
    // Seelenbarriere: cleanse + unstoppable
    const s2 = sim2({}, {}, { ...unlock, coop_laeuternde_barriere: 1 }, 'seelenbarriere');
    applyStatusId(s2.sim.world, s2.a, 'slow', 1, 5, null);
    applyStatusId(s2.sim.world, s2.b, 'weaken', 1, 5, null);
    s2.sim.world.soulEnergy = 100;
    s2.sim.command(0, { c: 'soulAct' });
    expect([hasStatus(s2.a, 'slow'), hasStatus(s2.b, 'weaken')]).toEqual([false, false]);
    expect([hasStatus(s2.a, 'unstoppable'), hasStatus(s2.b, 'unstoppable')]).toEqual([true, true]);
    expect(s2.b.shield).toBeGreaterThan(0);
    // Synchronschlag: mark, refund on kill
    const s3 = sim2({}, {}, { ...unlock, coop_gezeichnete_beute: 1 }, 'synchronschlag');
    const w3 = s3.sim.world;
    const tough = target(w3, 13, 9, 'core_dummy');
    w3.soulEnergy = 100;
    s3.sim.command(0, { c: 'soulAct' });
    expect(hasStatus(tough, 'mark')).toBe(true);
    expect(w3.soulEnergy).toBe(60);
    tough.targetable = false;
    const weak = target(w3, 13, 9, 'core_husk');
    weak.hp = 1;
    w3.players[0]!.soulActCd = 0;
    w3.soulEnergy = 100;
    s3.sim.command(0, { c: 'soulAct' });
    expect(weak.alive).toBe(false);
    expect(w3.soulEnergy).toBeGreaterThanOrEqual(60 + 15);
    // Seelenübertragung: half the price, shield for the receiver (also on a revive)
    const s4 = sim2({}, {}, { ...unlock, coop_seelenbruecke: 1 }, 'seelenuebertragung');
    const w4 = s4.sim.world;
    lethal(s4.sim, s4.b);
    w4.soulEnergy = 100;
    const hp = s4.a.hp;
    s4.sim.command(0, { c: 'soulAct' });
    expect(s4.b.downed).toBe(false);
    expect(hp - s4.a.hp).toBeCloseTo(s4.a.maxHp * 0.15);
    expect(s4.b.shield).toBeCloseTo(s4.b.maxHp * 0.15);
  });

  it('coop_reunion: 3 s apart (> 10 m), then within 4 m → haste buff + soul energy for each player, 15 s cooldown', () => {
    const { sim, a, b } = sim2({}, {}, { coop_wiedervereinigung: 1 });
    const w = sim.world;
    target(w, 20, 15, 'core_dummy', { passive: false });
    w.players[0]!.combatT = w.players[1]!.combatT = 1e9;
    place(sim, 1, 24, 9);
    stepSec(sim, 2);
    place(sim, 1, 11, 9); // back too early: not charged
    stepSec(sim, 1);
    expect(buffStacks(a, 'coop_wiedervereinigung')).toBe(0);
    place(sim, 1, 24, 9);
    stepSec(sim, 3.6);
    place(sim, 1, 16, 9); // closer than 10 m but not within 4 m: stays charged
    stepSec(sim, 1);
    expect(buffStacks(a, 'coop_wiedervereinigung')).toBe(0);
    const energy = w.soulEnergy;
    place(sim, 1, 12, 9);
    stepSec(sim, 0.6);
    expect([buffStacks(a, 'coop_wiedervereinigung'), buffStacks(b, 'coop_wiedervereinigung')]).toEqual([1, 1]);
    expect(a.stats[S.attackSpeed]).toBeGreaterThanOrEqual(0.149);
    expect(w.soulEnergy - energy).toBeGreaterThanOrEqual(8); // 2 × 4 (+ proximity trickle)
    // internal cooldown
    place(sim, 1, 24, 9);
    stepSec(sim, 6);
    place(sim, 1, 12, 9);
    stepSec(sim, 1);
    expect(findBuff(a, 'coop_wiedervereinigung')).toBeNull();
  });

  it('coop_combined_ultimate: both ultimates within 3 s fuse — novas at both players, power buff, soul energy', () => {
    const { sim, a, b } = sim2({}, {}, { coop_verschmolzene_seelen: 1 });
    const w = sim.world;
    const script = getEffectScript('coop_combined_ultimate')!;
    const args = { window: 3, coeff: 4, radius: 6, power: 0.2, duration: 8, soulEnergy: 15 };
    const run = (src: Actor): void => script({ w, src, tgt: null, x: src.x, y: src.y, scale: 1 } as never, args);
    place(sim, 1, 30, 9);
    const nearA = target(w, 13, 9, 'core_dummy');
    const nearB = target(w, 32, 9, 'core_dummy');
    run(a);
    expect(dmg(nearA)).toBe(0); // alone: nothing yet
    stepSec(sim, 4);
    run(b); // too late
    expect(dmg(nearB)).toBe(0);
    stepSec(sim, 1);
    run(a);
    expect(dmg(nearA)).toBe(400);
    expect(dmg(nearB)).toBe(400);
    expect([buffStacks(a, 'coop_verschmolzene_seelen'), buffStacks(b, 'coop_verschmolzene_seelen')]).toEqual([1, 1]);
    expect(w.soulEnergy).toBeGreaterThanOrEqual(30);
    // both time stamps are consumed
    run(b);
    expect(dmg(nearB)).toBe(400);
  });
});
