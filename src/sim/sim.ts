/** GameSim implementation: owns the World, drives the systems in a fixed order and exposes the facade of src/sim/api.ts. */
import { DB } from '../data/registry';
import { SIM_DT } from '../shared/ids';
import {
  EntKind,
  type CampaignView,
  type ExpeditionSetup,
  type GameSim,
  type GameSimOptions,
  type PlayerCommand,
  type PlayerHud,
  type PlayerInput,
  type PlayerLoadout,
  type RoomLayout,
  type PlayerLook,
  type RunState,
  type SimEvent,
  type Snapshot,
} from './api';
import { requestCast } from './abilities/cast';
import { resetPrimScratch } from './abilities/prims';
import { stepProjectiles } from './abilities/projectiles';
import { stepSummon } from './abilities/summons';
import { stepZones } from './abilities/zones';
import { tickBuffs } from './combat/buffs';
import { tickShields } from './combat/damage';
import { flushFeel } from './combat/impact';
import { refreshStats, tickStatuses } from './combat/status';
import { World } from './core/world';
import { pickBoon, rerollBoonChoice, ensureRunInit } from './coop/runflags';
import { stepSoul, useSoulAct } from './coop/soul';
import { syncTeamState } from './coop/teamflags';
import { stepTether } from './coop/tether';
import { stepSynergies } from './coop/synergy';
import { stepEnemy } from './enemies/ai';
import { stepBosses } from './enemies/boss';
import { createHud, updateHud } from './hud';
import { stepPickups } from './interact';
import { pushOutOfTiles } from './movement';
import { stepPlayer, usePotion } from './players/control';
import { createPlayer, recompilePlayer, resetPlayerForRun, takeGold, type PlayerState } from './players/player';
import { restoreSeat, saveSeat, type SeatState } from './players/seat';
import { getSceneFactory, NULL_SCENE, type Scene, type SceneHost } from './scenes/scene';
import { writeSnapshot } from './snapshot';
import { stepHazards } from './world/hazards';
import { stepWorldSteps } from './world/steps';
import { stepTiles } from './world/tiles';

/** Display info of a player for RunState.players (shared with both devices). */
function playerInfo(p: PlayerState, connected: boolean): NonNullable<RunState['players'][number]> {
  const l = p.loadout;
  const c = l.cosmetics;
  let weapon: PlayerLook['weapon'];
  for (const it of l.items) weapon = weapon ?? DB.itemBases.find(it.base)?.weaponFamily;
  return {
    name: l.name,
    classId: l.classId,
    level: l.level,
    connected,
    title: c?.title,
    soulAct: p.soulAct?.id,
    look: { weapon, tint: c?.tint, aura: c?.aura, trail: c?.trail, glow: c?.weaponGlow },
  };
}

export class GameSimImpl implements GameSim, SceneHost {
  readonly w: World;
  /** What players who left the running expedition get back when they return. */
  private readonly seats: (SeatState | null)[] = [null, null];
  private readonly emptyHuds: (PlayerHud | undefined)[] = [undefined, undefined];

  constructor(opts: GameSimOptions) {
    if (!opts.players || opts.players.length === 0) throw new Error('[sim] createGameSim needs at least one player loadout');
    for (const l of opts.players) {
      if (!DB.classes.has(l.classId)) throw new Error(`[sim] unknown class "${l.classId}" — no ClassDef registered`);
    }
    this.w = new World(opts.seed, opts.loot, opts.campaign);
    this.w.scene = NULL_SCENE;
    this.w.hubStory = opts.hubStory === true;
    for (let i = 0; i < opts.players.length && i < 2; i++) this.addPlayer(i, opts.players[i]);
    this.enterHub();
  }

  get tick(): number {
    return this.w.tick;
  }
  get time(): number {
    return this.w.time;
  }
  get run(): RunState {
    return this.w.run;
  }
  get layout(): RoomLayout {
    return this.w.layout;
  }
  /** Internal world access for tests and tools (not part of the GameSim contract). */
  get world(): World {
    return this.w;
  }
  get scene(): Scene {
    return this.w.scene;
  }

  step(): void {
    const w = this.w;
    if (w.run.paused) return;
    const dt = SIM_DT;
    w.tick++;
    w.time += dt;
    resetPrimScratch();
    w.hash.rebuild(w.actors);
    w.nav.update(w);
    w.scene.step(dt);

    for (let i = 0; i < 2; i++) {
      const p = w.players[i];
      if (p) stepPlayer(w, p, dt);
    }
    // enemies and summons (actors spawned during this pass act from the next tick)
    const actors = w.actors;
    const count = actors.length;
    for (let i = 0; i < count; i++) {
      const a = actors[i];
      if (!a || !a.alive || a.kind === EntKind.Player) continue;
      if (a.statsDirty) refreshStats(a);
      if (a.invulnT > 0) a.invulnT -= dt;
      if (a.statusMask !== 0) {
        tickStatuses(w, a, dt);
        if (!a.alive) continue;
      }
      if (a.buffCount > 0) tickBuffs(a, dt);
      if (a.shield > 0) tickShields(a, dt);
      if (a.statsDirty) refreshStats(a);
      if (a.kind === EntKind.Enemy) stepEnemy(w, a, dt);
      else if (a.kind === EntKind.Summon) stepSummon(w, a, dt);
    }
    stepBosses(w, dt);
    stepProjectiles(w, dt);
    stepZones(w, dt);
    w.stepDelayed(dt);
    if (w.hazards.length > 0) stepHazards(w, dt);
    stepTiles(w, dt);
    stepWorldSteps(w, dt);
    stepPickups(w, dt);
    stepSynergies(w, dt);
    if (w.team.tether) stepTether(w, dt);
    stepSoul(w, dt);
    for (let i = 0; i < w.modifiers.length; i++) w.modifiers[i].script?.tick?.(w, w.modifiers[i].def, dt);
    w.sweepActors(dt);
    w.sweepEntities();
    flushFeel(w);
  }

  setInput(player: number, input: PlayerInput): void {
    const p = this.w.players[player];
    if (!p) return;
    const i = p.input;
    i.seq = input.seq;
    let mx = Number.isFinite(input.mx) ? input.mx : 0;
    let my = Number.isFinite(input.my) ? input.my : 0;
    const l = Math.sqrt(mx * mx + my * my);
    if (l > 1) {
      mx /= l;
      my /= l;
    }
    i.mx = mx;
    i.my = my;
    i.buttons = input.buttons | 0;
    i.ax = Number.isFinite(input.ax) ? input.ax : 0;
    i.ay = Number.isFinite(input.ay) ? input.ay : 0;
  }

  command(player: number, cmd: PlayerCommand): void {
    const w = this.w;
    if (cmd.c === 'pause') {
      this.setPaused(cmd.on, cmd.on ? 'menu' : '');
      return;
    }
    const p = w.players[player];
    if (!p) return;
    if (w.scene.command && w.scene.command(player, cmd)) return;
    switch (cmd.c) {
      case 'cast': {
        if (w.run.paused) return;
        const manual = cmd.ax !== undefined && cmd.ay !== undefined && (cmd.ax !== 0 || cmd.ay !== 0);
        requestCast(w, p, cmd.slot | 0, manual, cmd.ax ?? 0, cmd.ay ?? 0, !!cmd.ground);
        break;
      }
      case 'potion':
        if (!w.run.paused) usePotion(w, p);
        break;
      case 'soulAct':
        if (!w.run.paused) useSoulAct(w, p);
        break;
      case 'interact':
        if (!w.run.paused) p.interactPressed = true;
        break;
      case 'emote':
        w.emit({ t: 'emote', player, id: cmd.id });
        break;
      case 'ping':
        w.emit({ t: 'ping', player, x: cmd.x, y: cmd.y });
        break;
      case 'ready':
        w.run.ready[player] = cmd.ready;
        w.touchRun();
        break;
      // default handling of boon choices for scenes that only open them (coop/runflags.openBoonChoice)
      case 'boonReroll':
        rerollBoonChoice(w, player);
        break;
      case 'boonPick':
        pickBoon(w, player, cmd.option | 0);
        break;
      default:
        break;
    }
  }

  writeSnapshot(out: Snapshot): void {
    writeSnapshot(this.w, out);
  }

  drainEvents(out: SimEvent[]): void {
    const ev = this.w.events;
    for (let i = 0; i < ev.length; i++) out.push(ev[i]);
    ev.length = 0;
  }

  hud(player: number): PlayerHud {
    const p = this.w.players[player];
    if (!p) {
      // no such player (yet): a stable, empty HUD instead of an exception
      const i = player === 1 ? 1 : 0;
      return this.emptyHuds[i] ?? (this.emptyHuds[i] = createHud(player));
    }
    return updateHud(this.w, p);
  }

  // ── scenes ────────────────────────────────────────────────────────────────
  private switchScene(kind: string, arg: unknown): void {
    const w = this.w;
    const factory = getSceneFactory(kind);
    if (!factory) throw new Error(`[sim] no scene registered for "${kind}"`);
    if (w.scene.leave) w.scene.leave();
    this.seats[0] = this.seats[1] = null; // an empty seat is kept only within one expedition
    // run-scoped shared-flag state (see coop/runflags, coop/pact)
    w.runInit = false;
    w.startShards = 0;
    w.pledgeReadyAt = 0;
    w.lastSparksUsed = 0;
    w.team.tetherT = 0;
    for (let i = 0; i < 2; i++) {
      const p = w.players[i];
      if (p) p.boonRerolls = 0;
    }
    w.scene = factory(this, arg);
    w.scene.enter();
    // start-of-expedition flags (bonus tokens, start shards, start boons …) unless the scene already applied them
    if (kind === 'expedition') ensureRunInit(w);
  }
  enterHub(): void {
    this.switchScene('hub', null);
  }
  startExpedition(setup: ExpeditionSetup): void {
    this.switchScene('expedition', setup);
  }
  enterTraining(): void {
    this.switchScene('training', null);
  }
  enterBenchmark(load: number): void {
    this.switchScene('benchmark', load);
  }

  // ── players ───────────────────────────────────────────────────────────────
  private addPlayer(index: number, loadout: PlayerLoadout): PlayerState {
    const w = this.w;
    const p = createPlayer(w, index, loadout);
    w.players[index] = p;
    w.run.players[index] = playerInfo(p, true);
    syncTeamState(w);
    w.touchRun();
    return p;
  }

  setPlayer(player: number, loadout: PlayerLoadout | null): void {
    if (player !== 0 && player !== 1) return;
    const w = this.w;
    const cur = w.players[player];
    if (!loadout) {
      if (!cur) return;
      this.seats[player] = w.run.expedition ? saveSeat(cur) : null;
      // remove the player's summons and the actor itself
      for (let i = w.actors.length - 1; i >= 0; i--) {
        const a = w.actors[i];
        if (a.kind === EntKind.Summon && a.ownerPlayer === player) w.despawnActor(a);
      }
      w.despawnActor(cur.actor);
      w.players[player] = null;
      w.run.players[player] = null;
      syncTeamState(w);
      w.touchRun();
      return;
    }
    if (!DB.classes.has(loadout.classId)) throw new Error(`[sim] unknown class "${loadout.classId}" — no ClassDef registered`);
    if (cur) {
      this.applyLoadout(cur, loadout);
      cur.connected = true;
    } else {
      const p = this.addPlayer(player, loadout);
      const partner = w.partnerOf(player);
      if (partner) {
        p.actor.x = partner.actor.x + 1.2;
        p.actor.y = partner.actor.y;
        pushOutOfTiles(p.actor, p.actor.radius, w.layout, false);
      }
      const seat = this.seats[player];
      this.seats[player] = null;
      if (seat && restoreSeat(w, p, seat)) w.run.players[player] = playerInfo(p, true);
      w.scene.onPlayerJoined?.(p);
    }
  }

  setConnected(player: number, connected: boolean): void {
    const w = this.w;
    const p = w.players[player];
    if (!p || p.connected === connected) return;
    p.connected = connected;
    if (!connected) {
      p.input.mx = p.input.my = 0;
      p.input.buttons = 0;
    }
    const info = w.run.players[player];
    if (info) info.connected = connected;
    w.touchRun();
    if (connected) w.scene.onPlayerJoined?.(p);
  }

  private applyLoadout(p: PlayerState, loadout: PlayerLoadout): void {
    const w = this.w;
    const classChanged = p.loadout.classId !== loadout.classId;
    p.loadout = loadout;
    takeGold(p, loadout);
    if (classChanged) p.actor.defIndex = DB.classes.index(loadout.classId);
    recompilePlayer(w, p);
    if (classChanged) resetPlayerForRun(w, p);
    else if (p.up && p.actor.hp > p.actor.maxHp) p.actor.hp = p.actor.maxHp;
    w.run.players[p.index] = playerInfo(p, p.connected);
    w.touchRun();
  }

  setLoadout(player: number, loadout: PlayerLoadout): boolean {
    const w = this.w;
    const p = w.players[player];
    if (!p) return false;
    takeGold(p, loadout); // also during a run, when the rest of the loadout is locked
    if (!w.rules.loadoutChange || !DB.classes.has(loadout.classId)) return false;
    if (w.enemiesAlive > 0 && w.run.phase === 'combat') return false;
    this.applyLoadout(p, loadout);
    return true;
  }

  setCampaign(campaign: CampaignView): void {
    const w = this.w;
    w.campaign = campaign;
    for (let i = 0; i < 2; i++) {
      const p = w.players[i];
      if (p) recompilePlayer(w, p);
    }
    if (w.layout.scene === 'hub') w.layout.hubLevels = { ...campaign.hubLevels };
    w.touchRun();
  }

  setPaused(paused: boolean, reason: RunState['pauseReason']): void {
    const r = this.w.run;
    const why = paused ? reason : '';
    if (r.paused === paused && r.pauseReason === why) return;
    r.paused = paused;
    r.pauseReason = why;
    r.rev++;
  }
}

/** Create the authoritative simulation. Starts in the hub scene. Throws for unknown class ids. */
export function createGameSim(opts: GameSimOptions): GameSim {
  return new GameSimImpl(opts);
}
