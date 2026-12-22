/**
 * AudioDirector — maps game state to audio event ids.
 *
 * The app feeds it with everything it already has:
 *     for (const e of events) director.handleEvent(e);     // SimEvents of this frame
 *     director.handleRun(client.run);                       // cheap: early-out while run.rev is unchanged
 *     director.update(dt, listenerX, listenerY);            // once per frame
 *     director.setScene('main_menu');                       // menus (no RunState)
 *
 * It never references audio files. Ids follow src/audio/conventions.ts; every request is a fallback chain and
 * the first id that has a file is played (see docs/AUDIO_SYSTEM.md). Music decisions live in director_music.ts.
 * All one-shots go through a rate limiter so bursts (30 enemies hit by one spell) stay readable.
 */
import { DB } from '../data/registry';
import type { AbilityDef } from '../data/types';
import { RARITIES } from '../shared/ids';
import { EntKind, type RunState, type SimEvent } from '../sim/api';
import type { AudioBus, PlayOptions } from './api';
import {
  abilityCastChain,
  announceSfxId,
  deathTierId,
  DIRECTOR_CUES,
  enemyAggroId,
  enemyDeathId,
  envSfxId,
  hitChain,
  interactSfxId,
  lootSfxId,
  missSfxId,
  PICKUP_SFX,
  SFX,
  soulActSfxId,
  spawnSfxId,
  statusKindSfxId,
  statusSfxId,
  synergySfxId,
  type DirectorCue,
} from './conventions';
import { createMusicState, planMusic, type MusicState } from './director_music';
import { SfxFallbacks } from './fallbacks';
import { limitGroup, RateLimiter, type LimitGroup } from './limiter';
import { bindUiSounds } from './ui';

export interface AudioDirectorOptions {
  /** Wall clock in seconds (rate limiting, overlay hold). Default: performance.now(). */
  now?: () => number;
  /** Bind uiSound() to this bus (default true). */
  bindUi?: boolean;
  /** Seconds the combat overlay keeps playing after the combat phase ended (default 1.5). */
  combatHold?: number;
}

export interface DirectorSnapshot {
  scene: string | null;
  rule: string;
  music: string | null;
  overlay: string | null;
  ambient: string | null;
  /** Requests rejected by the rate limiter so far. */
  limited: number;
}

export interface AudioDirector {
  handleEvent(e: SimEvent): void;
  /** Feed the current RunState (also sets the scene to run.scene). */
  handleRun(run: RunState): void;
  /** Menu scenes without a RunState: 'main_menu', 'credits' … -> `music_<scene>`. null fades everything out. */
  setScene(sceneId: string | null): void;
  update(dt: number, listenerX: number, listenerY: number): void;
  /** Sounds for things outside the SimEvent stream (level-up, potion, quest complete …). */
  cue(cue: DirectorCue, opts?: PlayOptions): void;
  /** Which player index / entity ids belong to this device (hurt / downed sounds, loot stingers). */
  setLocalPlayer(index: number, localEnt?: number, partnerEnt?: number): void;
  /**
   * Optional: resolve an entity id to its DB.enemies index (-1 = not an enemy / unknown), e.g. from the
   * current FrameView. Enables per-enemy aggro and material hit sounds (EnemyDef.audio.aggro / .hit).
   */
  setEnemyLookup(fn: ((ent: number) => number) | null): void;
  /** Forget all run state (session closed). Music keeps playing until the next setScene / handleRun. */
  reset(): void;
  /** Current decisions (debug overlays, tests). */
  snapshot(): DirectorSnapshot;
}

// rate-limit groups: perId seconds, burst count, window seconds
interface Groups {
  hit: LimitGroup;
  layer: LimitGroup;
  hurt: LimitGroup;
  cast: LimitGroup;
  sim: LimitGroup;
  death: LimitGroup;
  big: LimitGroup;
  status: LimitGroup;
  spawn: LimitGroup;
  aggro: LimitGroup;
  pickup: LimitGroup;
  loot: LimitGroup;
  world: LimitGroup;
  warn: LimitGroup;
  coop: LimitGroup;
  cue: LimitGroup;
}

function createGroups(): Groups {
  return {
    hit: limitGroup(0.06, 5, 0.25),
    layer: limitGroup(0.09, 3, 0.25),
    hurt: limitGroup(0.18, 3, 0.6),
    cast: limitGroup(0.05, 8, 0.25),
    sim: limitGroup(0.045, 10, 0.25),
    death: limitGroup(0.07, 4, 0.3),
    big: limitGroup(0.25, 4, 1),
    status: limitGroup(0.3, 3, 0.4),
    spawn: limitGroup(0.15, 3, 0.5),
    aggro: limitGroup(0.4, 2, 0.8),
    pickup: limitGroup(0.05, 5, 0.3),
    loot: limitGroup(0.15, 3, 0.5),
    world: limitGroup(0.1, 6, 0.5),
    warn: limitGroup(0.35, 2, 0.7),
    coop: limitGroup(0.1, 4, 0.5),
    cue: limitGroup(0.2, 4, 1),
  };
}

/** Changes of the room that are only seen: a pool that shrinks by a hand, a state that says what other sounds have told. */
const SILENT_CHANGE = /^(pool_|boss_sealed$|boss_unsealed$|ab_slab_whole_)/;
const AGGRO_QUEUE = 16;
const AGGRO_RETRY_SECONDS = 0.6;
const REAPPLY_SECONDS = 2;

export function createAudioDirector(bus: AudioBus, options: AudioDirectorOptions = {}): AudioDirector {
  return new Director(bus, options);
}

class Director implements AudioDirector {
  private readonly ms: MusicState = createMusicState();
  private readonly limiter = new RateLimiter();
  private readonly g = createGroups();
  private readonly fallbacks = new SfxFallbacks();
  private readonly now: () => number;
  private readonly combatHold: number;
  /** Reused options object: bus.play() reads it synchronously. */
  private readonly po: PlayOptions = {};

  private lastRun: RunState | null = null;
  private lastRev = -1;
  private combatHotUntil = -1;
  private bossHint = -1;
  private rule = 'none';
  private music: string | null = null;
  private overlay: string | null = null;
  private ambient: string | null = null;
  private nextReapply = 0;
  /** False until a scene is known: an idle director never touches music started by someone else. */
  private active = false;

  private localPlayer = 0;
  private localEnt = 0;
  private partnerEnt = 0;
  private enemyLookup: ((ent: number) => number) | null = null;

  private readonly lastCast = new Map<number, AbilityDef>();
  private readonly castChains = new Map<string, readonly string[]>();
  private readonly statusChains = new Map<string, readonly string[]>();
  private readonly aggroEnt = new Int32Array(AGGRO_QUEUE);
  private readonly aggroUntil = new Float64Array(AGGRO_QUEUE);

  constructor(
    private readonly bus: AudioBus,
    o: AudioDirectorOptions,
  ) {
    this.now = o.now ?? (() => (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000);
    this.combatHold = o.combatHold ?? 1.5;
    if (o.bindUi !== false) bindUiSounds(bus);
  }

  // ── helpers ──────────────────────────────────────────────────────────────

  /** First id of the chain that has a file; chain[0] when none has one. */
  private pick(chain: readonly string[]): string {
    for (let i = 0; i < chain.length; i++) if (this.bus.has(chain[i] as string)) return chain[i] as string;
    return chain[0] as string;
  }

  /** `id` if it has a file, else `fallback` if that has one, else `id`. */
  private pick2(id: string, fallback: string): string {
    if (this.bus.has(id)) return id;
    return this.bus.has(fallback) ? fallback : id;
  }

  private fire(id: string, g: LimitGroup, x?: number, y?: number, volume = 1, pitchVar?: number): boolean {
    if (!this.limiter.allow(id, g, this.now())) return false;
    const po = this.po;
    po.x = x;
    po.y = y;
    po.volume = volume * this.limiter.takeBoost(g);
    po.pitchVar = pitchVar;
    this.bus.play(id, po);
    return true;
  }

  // ── public API ───────────────────────────────────────────────────────────

  setLocalPlayer(index: number, localEnt = 0, partnerEnt = 0): void {
    this.localPlayer = index;
    this.localEnt = localEnt;
    this.partnerEnt = partnerEnt;
  }

  setEnemyLookup(fn: ((ent: number) => number) | null): void {
    this.enemyLookup = fn;
  }

  cue(cue: DirectorCue, opts?: PlayOptions): void {
    try {
      const id = DIRECTOR_CUES[cue];
      if (!id) return;
      this.fire(id, this.g.cue, opts?.x, opts?.y, opts?.volume ?? 1, opts?.pitchVar);
    } catch {
      // never break the caller
    }
  }

  snapshot(): DirectorSnapshot {
    return { scene: this.ms.scene, rule: this.rule, music: this.music, overlay: this.overlay, ambient: this.ambient, limited: this.limiter.rejected };
  }

  reset(): void {
    const ms = this.ms;
    ms.inRun = false;
    ms.phase = 'idle';
    ms.roomType = '';
    ms.bossId = null;
    ms.bossPhase = 0;
    ms.scripted = null;
    ms.scriptedAmbient = null;
    ms.regionAmbient = null;
    ms.combatHot = false;
    this.lastRun = null;
    this.lastRev = -1;
    this.combatHotUntil = -1;
    this.bossHint = -1;
    this.lastCast.clear();
    this.aggroEnt.fill(0);
    this.active = false;
  }

  setScene(sceneId: string | null): void {
    try {
      this.reset();
      this.ms.scene = sceneId;
      this.active = true;
      this.refresh();
      this.active = sceneId !== null;
    } catch {
      // never break the caller
    }
  }

  handleRun(run: RunState): void {
    if (run === this.lastRun && run.rev === this.lastRev) return;
    try {
      this.lastRun = run;
      this.lastRev = run.rev;
      const ms = this.ms;
      if (!ms.inRun || ms.scene !== run.scene) this.enterRunScene(run);

      const prevPhase = ms.phase;
      ms.phase = run.phase;
      ms.roomType = run.expedition ? run.expedition.roomType : '';
      ms.regionAmbient = run.expedition?.ambience ?? null;
      if (prevPhase === 'combat' && run.phase !== 'combat') this.combatHotUntil = this.now() + this.combatHold;

      const boss = run.boss;
      if (boss) {
        if (ms.bossId !== boss.def) {
          ms.bossId = boss.def;
          this.fire(SFX.bossAppear, this.g.big);
        }
        ms.bossPhase = boss.phase > this.bossHint ? boss.phase : this.bossHint;
      } else if (ms.bossId !== null) {
        ms.bossId = null;
        ms.bossPhase = 0;
        this.bossHint = -1;
        // scripted boss music must not outlive the boss
        ms.scripted = null;
      }
      this.refresh();
    } catch {
      // never break the game loop
    }
  }

  private enterRunScene(run: RunState): void {
    this.reset();
    this.lastRun = run;
    this.lastRev = run.rev;
    this.ms.inRun = true;
    this.ms.scene = run.scene;
    this.active = true;
    this.preloadScene(run);
  }

  update(_dt: number, listenerX: number, listenerY: number): void {
    try {
      this.bus.setListener(listenerX, listenerY);
      const now = this.now();
      if (this.ms.combatHot && this.ms.phase !== 'combat' && now >= this.combatHotUntil) this.refresh();
      else if (now >= this.nextReapply) this.refresh(); // picks up a manifest that arrived late / foreign music calls
      if (this.enemyLookup) this.flushAggro(now);
    } catch {
      // never break the game loop
    }
  }

  // ── music / ambience ─────────────────────────────────────────────────────

  private refresh(): void {
    if (!this.active) return;
    const ms = this.ms;
    const now = this.now();
    this.nextReapply = now + REAPPLY_SECONDS;
    ms.combatHot = ms.phase === 'combat' || now < this.combatHotUntil;
    const plan = planMusic(ms);
    this.rule = plan.rule;
    const music = plan.base ? this.pick(plan.base) : null;
    const overlay = plan.overlay ? this.pick(plan.overlay) : null;
    const ambient = plan.ambient ? this.pick(plan.ambient) : null;
    // the bus ignores repeated ids, so this is safe to call on every refresh
    this.bus.music(music, plan.baseFade);
    this.bus.musicOverlay(overlay, overlay !== null ? 0.8 : 3);
    this.bus.ambient(ambient, 2.5);
    this.music = music;
    this.overlay = overlay;
    this.ambient = ambient;
  }

  private scriptMusic(id: string): void {
    if (!id) return;
    if (id.startsWith('ambient_')) this.ms.scriptedAmbient = id;
    else this.ms.scripted = id;
    this.refresh();
  }

  /** Warm up the buffers a scene will need first (only if the bus supports it and files exist). */
  private preloadScene(run: RunState): void {
    const preload = (this.bus as { preload?: (ids: readonly string[]) => Promise<void> }).preload;
    if (typeof preload !== 'function') return;
    const ids: string[] = [SFX.hit, SFX.hitCrit, SFX.enemyDeath, SFX.playerHurt, SFX.revive, SFX.roomClear];
    for (const id of PICKUP_SFX) ids.push(id);
    for (const p of run.players) {
      if (!p) continue;
      for (const ab of DB.abilities.all()) {
        if (ab.owner !== p.classId) continue;
        if (ab.audio?.cast) ids.push(ab.audio.cast);
        if (ab.audio?.impact) ids.push(ab.audio.impact);
      }
    }
    const ready: string[] = [];
    for (const id of ids) if (this.bus.has(id) && ready.indexOf(id) < 0) ready.push(id);
    if (ready.length > 0) void preload.call(this.bus, ready);
  }

  // ── SimEvents ────────────────────────────────────────────────────────────

  handleEvent(e: SimEvent): void {
    try {
      this.dispatch(e);
    } catch {
      // audio must never break the game loop
    }
  }

  private dispatch(e: SimEvent): void {
    const g = this.g;
    switch (e.t) {
      case 'damage':
        this.onDamage(e);
        return;
      case 'heal':
        if (e.amount > 0) this.fire(SFX.heal, g.status, e.x, e.y, 0.8);
        return;
      case 'miss':
        this.fire(missSfxId(e.reason), g.hit, e.x, e.y, 0.7);
        return;
      case 'status':
        if (e.on) this.fire(this.pick(this.statusChain(e.status)), g.status, undefined, undefined, e.target === this.localEnt && this.localEnt !== 0 ? 0.9 : 0.55);
        return;
      case 'cast':
        this.onCast(e);
        return;
      case 'telegraph':
        if (e.hostile && e.style === 'boss') this.fire(this.pick2(SFX.telegraphBoss, SFX.telegraphDanger), g.warn, e.x, e.y, 0.8);
        else if (e.hostile && (e.style === undefined || e.style === 'danger')) this.fire(SFX.telegraphDanger, g.warn, e.x, e.y, 0.5);
        return;
      case 'sfx': {
        let id = e.id;
        if (!this.bus.has(id)) {
          const fb = this.fallbacks.get(id);
          if (fb !== undefined && this.bus.has(fb)) id = fb;
        }
        this.fire(id, g.sim, e.x, e.y, e.vol ?? 1);
        return;
      }
      case 'spawn':
        if (e.how !== 'instant') this.fire(spawnSfxId(e.how), g.spawn, undefined, undefined, 0.6);
        if (this.enemyLookup) this.queueAggro(e.ent);
        return;
      case 'death':
        this.onDeath(e);
        return;
      case 'synergy': {
        const def = DB.synergies.find(e.id);
        // synergies with their own audio id are announced by the sim through an 'sfx' event
        if (!def || !def.audio) this.fire(this.pick2(def ? synergySfxId(def) : `sfx_synergy_${e.id}`, SFX.synergy), g.big, e.x, e.y);
        return;
      }
      case 'soulAct': {
        const def = DB.soulActs.find(e.id);
        if (!def || !def.audio) this.fire(this.pick2(def ? soulActSfxId(def) : `sfx_soul_${e.id}`, SFX.soulAct), g.big, e.x, e.y);
        if (e.resonance) this.fire(SFX.soulResonance, g.big, e.x, e.y);
        return;
      }
      case 'downed':
        if (e.player === this.localPlayer) this.fire(SFX.playerDowned, g.coop);
        else this.fire(this.pick2(SFX.partnerDowned, SFX.playerDowned), g.coop);
        return;
      case 'revived':
        this.fire(SFX.revive, g.coop);
        return;
      case 'ping':
        this.fire(SFX.ping, g.coop, e.x, e.y);
        return;
      case 'emote':
        this.fire(SFX.emote, g.coop);
        return;
      case 'tile':
        this.fire(SFX.tileChange, g.world, undefined, undefined, 0.5);
        return;
      case 'hazard':
        if (e.state === 'warn') this.fire(SFX.hazardWarn, g.warn, undefined, undefined, 0.5);
        else if (e.state === 'on') this.fire(SFX.hazardOn, g.world, undefined, undefined, 0.6);
        return;
      case 'room':
        this.onRoom(e.roomType);
        return;
      case 'roomClear':
        this.fire(SFX.roomClear, g.big);
        return;
      case 'wave':
        if (e.wave > 1) this.fire(SFX.waveStart, g.big, undefined, undefined, 0.8);
        return;
      case 'announce':
        this.fire(announceSfxId(e.style), g.big);
        return;
      case 'bossPhase':
        this.bossHint = e.phase;
        // a new phase replaces whatever a script requested during the previous one
        this.ms.scripted = null;
        if (this.ms.bossId !== null && e.phase > this.ms.bossPhase) this.ms.bossPhase = e.phase;
        if (e.phase > 0) this.fire(SFX.bossPhase, g.big);
        this.refresh();
        return;
      case 'music':
        this.scriptMusic(e.id);
        return;
      case 'dialog':
        this.fire('ui_dialog_open', g.cue);
        return;
      case 'env':
        if (SILENT_CHANGE.test(e.change)) return;
        this.fire(this.pick2(envSfxId(e.change), SFX.envChange), g.big);
        return;
      case 'interact':
        this.fire(this.pick2(interactSfxId(e.kind), SFX.interact), g.world);
        return;
      case 'pickup': {
        const id = PICKUP_SFX[e.kind];
        if (id) this.fire(id, g.pickup, e.x, e.y, 0.9, 0.08);
        return;
      }
      case 'grant':
        if (e.items && e.items.length > 0 && (e.player < 0 || e.player === this.localPlayer)) {
          let best = 0;
          for (let i = 0; i < e.items.length; i++) {
            const r = RARITIES.indexOf(e.items[i].rarity);
            if (r > best) best = r;
          }
          this.fire(this.pick2(lootSfxId(RARITIES[best]), SFX.pickupItem), g.loot);
        }
        return;
      case 'toHub':
        this.ms.scripted = null;
        this.ms.scriptedAmbient = null;
        return;
      default:
        return; // telegraphEnd, vfx, shake, hitstop, float, cutscene, progress, runEnd: no sound of their own
    }
  }

  private onRoom(roomType: string): void {
    const ms = this.ms;
    ms.roomType = roomType;
    ms.scripted = null;
    this.bossHint = -1;
    this.combatHotUntil = -1;
    this.lastCast.clear();
    this.aggroEnt.fill(0);
    this.fire(SFX.roomEnter, this.g.world, undefined, undefined, 0.8);
    this.refresh();
  }

  private onDamage(e: Extract<SimEvent, { t: 'damage' }>): void {
    if (e.dot) return; // DoT ticks are represented by the status sound, not by a hit per tick
    const g = this.g;
    if (this.localEnt !== 0 && e.target === this.localEnt) {
      this.fire(SFX.playerHurt, g.hurt, undefined, undefined, e.crit ? 1 : 0.85);
      return;
    }
    if (this.partnerEnt !== 0 && e.target === this.partnerEnt) {
      this.fire(this.pick2(SFX.partnerHurt, SFX.playerHurt), g.hurt, e.x, e.y, 0.7);
      return;
    }
    let id: string;
    if (e.shielded) {
      id = this.pick2(SFX.hitShield, SFX.hit);
    } else {
      // the ability the attacker used last defines the impact; the damage type is the fallback
      const cast = this.lastCast.get(e.source);
      const impact = cast && cast.audio ? cast.audio.impact : undefined;
      if (impact !== undefined && this.bus.has(impact)) {
        id = impact;
      } else {
        id = this.pick(hitChain(e.dtype, e.crit));
        if (impact !== undefined && !this.bus.has(id)) id = impact;
      }
    }
    this.fire(id, g.hit, e.x, e.y, e.crit ? 1 : 0.85, 0.06);
    if (this.enemyLookup) {
      const index = this.enemyLookup(e.target);
      const def = index >= 0 ? DB.enemies.byIndex(index) : undefined;
      const hit = def && def.audio ? def.audio.hit : undefined;
      if (hit !== undefined) this.fire(hit, g.layer, e.x, e.y, 0.65, 0.06);
    }
  }

  private onCast(e: Extract<SimEvent, { t: 'cast' }>): void {
    const def = DB.abilities.find(e.ability);
    if (def) this.lastCast.set(e.ent, def);
    // abilities with AbilityDef.audio.cast are announced by the sim through an 'sfx' event
    if (def && def.audio && def.audio.cast) return;
    let chain = this.castChains.get(e.ability);
    if (!chain) {
      chain = def ? abilityCastChain(def) : [`sfx_cast_${e.ability}`, SFX.cast];
      this.castChains.set(e.ability, chain);
    }
    this.fire(this.pick(chain), this.g.cast, e.x, e.y, 0.9);
  }

  private onDeath(e: Extract<SimEvent, { t: 'death' }>): void {
    const g = this.g;
    if (e.kind === EntKind.Enemy) {
      const def = DB.enemies.byIndex(e.def);
      const tier = deathTierId(e.elite, e.boss);
      const group = e.boss ? g.big : g.death;
      const own = def ? enemyDeathId(def) : undefined;
      if (own !== undefined && this.bus.has(own)) {
        this.fire(own, group, e.x, e.y);
        if (tier !== SFX.enemyDeath && this.bus.has(tier)) this.fire(tier, g.big, e.x, e.y, 0.9);
        return;
      }
      const generic = this.pick2(tier, SFX.enemyDeath);
      this.fire(own !== undefined && !this.bus.has(generic) ? own : generic, group, e.x, e.y);
    } else if (e.kind === EntKind.Summon) {
      this.fire(SFX.summonDeath, g.death, e.x, e.y, 0.8);
    } else if (e.kind === EntKind.Prop) {
      this.fire(SFX.propBreak, g.death, e.x, e.y, 0.8);
    } else if (e.kind === EntKind.Player) {
      this.fire(SFX.playerDeath, g.coop, e.x, e.y);
    }
  }

  private statusChain(status: string): readonly string[] {
    let chain = this.statusChains.get(status);
    if (!chain) {
      const def = DB.statuses.find(status);
      chain = def ? [statusSfxId(def), statusKindSfxId(def.kind)] : [`sfx_status_${status}`];
      // do not cache the definition-less variant: content may be registered later
      if (def) this.statusChains.set(status, chain);
    }
    return chain;
  }

  // ── enemy aggro (needs the optional entity lookup) ───────────────────────

  private queueAggro(ent: number): void {
    const until = this.now() + AGGRO_RETRY_SECONDS;
    for (let i = 0; i < AGGRO_QUEUE; i++) {
      if (this.aggroEnt[i] === 0) {
        this.aggroEnt[i] = ent;
        this.aggroUntil[i] = until;
        return;
      }
    }
  }

  /** Spawn events arrive before the entity shows up in the frame view: retry the lookup for a short while. */
  private flushAggro(now: number): void {
    const lookup = this.enemyLookup;
    if (!lookup) return;
    for (let i = 0; i < AGGRO_QUEUE; i++) {
      const ent = this.aggroEnt[i] as number;
      if (ent === 0) continue;
      const index = lookup(ent);
      if (index >= 0) {
        this.aggroEnt[i] = 0;
        const def = DB.enemies.byIndex(index);
        if (def) this.fire(this.pick2(enemyAggroId(def), SFX.enemyAggro), this.g.aggro, undefined, undefined, 0.7);
      } else if (now >= (this.aggroUntil[i] as number)) {
        this.aggroEnt[i] = 0;
      }
    }
  }
}
