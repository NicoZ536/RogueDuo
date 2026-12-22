/**
 * Test kit for the expedition runtime: content setup (world, items, story, hub + stand-in wardens / boss when the
 * enemy content is not loaded), a deterministic LootService, and scripted bots that play an expedition the way
 * players do — walk (flow-field path finding on the room's walk mask), fight, pick up loot, interact, vote and
 * stand in doors.
 */
import '../../../../src/data/content/core';
import '../../../../src/data/content/classes/vernichter';
import '../../../../src/data/content/classes/vernichter_mods';
import '../../../../src/data/content/classes/arkanistin';
import '../../../../src/data/content/classes/arkanistin_mods';
import '../../../../src/data/content/coop';
import '../../../../src/data/content/world';
import '../../../../src/data/content/items';
import '../../../../src/data/content/hub';
import '../../../../src/data/content/story';
import { DB, finalizeRegistry } from '../../../../src/data/registry';
import type { BossDef, EnemyDef, ItemInstance } from '../../../../src/data/types';
import { RARITIES, type ClassId, type Rarity, type RoomType } from '../../../../src/shared/ids';
import { Btn, Tile, type CampaignView, type ExpeditionSetup, type LootService, type PlayerLoadout, type SimEvent } from '../../../../src/sim/api';
import { GameSimImpl } from '../../../../src/sim';
import type { Actor, Interactable } from '../../../../src/sim/core/entities';
import { TEAM_ENEMY } from '../../../../src/sim/core/entities';
import type { World } from '../../../../src/sim/core/world';
import { chordMatches, chordOffers } from '../../../../src/sim/expedition/chord';
import { ExpeditionScene } from '../../../../src/sim/expedition/scene';
import { cutsceneLength } from '../../../../src/sim/expedition/story';
import { tileBlocksMove } from '../../../../src/sim/movement';
import { walkMask } from '../../../../src/sim/world/validate';

// ── content ──────────────────────────────────────────────────────────────────
function husk(id: string, name: string, category: EnemyDef['category'], hp: number, extra: Partial<EnemyDef> = {}): EnemyDef {
  return {
    id,
    name,
    region: 'fluesterwald',
    category,
    desc: 'Testgegner.',
    weakness: '',
    model: 'core_husk',
    scale: 1.6,
    radius: 0.9,
    hp,
    damage: 16,
    speed: 3,
    armor: 20,
    xp: 200,
    threat: 20,
    ai: { archetype: 'chaser' },
    attacks: [{ id: `${id}_hieb`, pattern: 'melee_arc', cooldown: 1.8, range: [0, 2.4], windup: 0.6, recover: 0.5, dmg: 1, dtype: 'physical', params: { arc: 120, radius: 2.6 }, anim: 'attack1', telegraph: 'cone' }],
    ...extra,
  };
}

/** True when the kit registered its own stand-ins (the Flüsterwald enemy content is not part of this test run). */
export const STAND_INS = !DB.enemies.has('boss_waldhueter');
if (!DB.enemies.has('fw_mb_dornenkoenigin')) DB.enemies.add(husk('fw_mb_dornenkoenigin', 'Dornenkönigin', 'miniboss', 900, { introDialog: 'dlg_mb_dornenkoenigin' }));
if (!DB.enemies.has('fw_mb_hohler_ritter')) DB.enemies.add(husk('fw_mb_hohler_ritter', 'Hohler Ritter', 'miniboss', 1100));
if (!DB.enemies.has('boss_waldhueter')) {
  const boss: BossDef = {
    ...husk('boss_waldhueter', 'Der uralte Waldhüter', 'boss', 2600),
    title: 'Träger des Siegels der Wurzel',
    phases: [
      { name: 'Erwachen', hpBelow: 1, attacks: ['boss_waldhueter_hieb'] },
      { name: 'Zorn der Wurzeln', hpBelow: 0.5, attacks: ['boss_waldhueter_hieb'], dmgMul: 1.3, onEnter: { announce: 'Der Wald erwacht', duration: 0.5 }, music: 'music_boss_waldhueter_2' },
    ],
    arena: 'arena_waldhueter',
    introCutscene: 'cs_boss_waldhueter_intro',
    deathCutscene: 'cs_boss_waldhueter_death',
    trophy: 'trophy_waldhueter',
    lore: 'lore_boss_waldhueter',
  };
  DB.enemies.add(boss);
}
if (!DB.eliteAffixes.has('tk_affix')) DB.eliteAffixes.add({ id: 'tk_affix', name: 'Gestählt', desc: 'Testaffix.', color: '#ffffff', hpMul: 1.2 });
if (!DB.modifiers.has('tk_bot_boost')) {
  DB.modifiers.add({
    id: 'tk_bot_boost',
    name: 'Bot-Stärke',
    desc: 'Testmodifikator: macht die Bots stark genug für eine ganze Expedition.',
    icon: 'power',
    risk: 0,
    playerBundle: { stats: [{ stat: 'power', op: 'more', value: 24 }, { stat: 'maxHp', op: 'more', value: 30 }, { stat: 'hpRegen', op: 'add', value: 400 }, { stat: 'moveSpeed', op: 'add', value: 0.25 }] },
  });
}
finalizeRegistry();

export { DB, Btn, ExpeditionScene };

export function campaign(over?: Partial<CampaignView>): CampaignView {
  return { flags: [], hubLevels: {}, coopTalents: {}, lore: [], seenEvents: [], ngPlusLevel: 0, ...over };
}

export function loadout(classId: ClassId = 'vernichter', over?: Partial<PlayerLoadout>): PlayerLoadout {
  const cls = DB.classes.get(classId);
  return {
    name: classId === 'vernichter' ? 'Tester' : 'Testerin',
    classId,
    level: 12,
    soulRank: 1,
    talents: {},
    skills: [...cls.starterSkills] as [string, string, string],
    ultimate: cls.specs[0].ultimate,
    items: [],
    soulAct: 'seelenstoss',
    potion: 'potion_heal',
    elixirs: [],
    cosmetics: {},
    ...over,
  };
}

const PRICE: Record<Rarity, number> = { common: 10, uncommon: 20, rare: 40, epic: 80, legendary: 160, mythic: 320 };
/** Deterministic LootService: everything derives from the passed Rng. */
export function lootService(): LootService {
  const roll = (rng: { u32(): number; next(): number }, weights: Partial<Record<Rarity, number>>, min?: Rarity): Rarity => {
    let total = 0;
    for (const r of RARITIES) total += weights[r] ?? 0;
    let x = rng.next() * total;
    let pick: Rarity = 'common';
    for (const r of RARITIES) {
      x -= weights[r] ?? 0;
      if (x < 0) {
        pick = r;
        break;
      }
    }
    if (min && RARITIES.indexOf(pick) < RARITIES.indexOf(min)) pick = min;
    return pick;
  };
  return {
    rollItem: (rng, o) => ({ uid: `it${rng.u32().toString(16)}`, base: `test_${o.classId}`, rarity: roll(rng, o.rarityWeights, o.minRarity), ilvl: o.ilvl, implicit: [], affixes: [], upgrade: 0 }),
    rollArtifact: (rng, o) => ({ uid: `art${rng.u32().toString(16)}`, base: 'test_artifact', rarity: roll(rng, o.rarityWeights), ilvl: o.ilvl, implicit: [], affixes: [], upgrade: 0, artifact: o.id ?? 'art_test' }),
    price: (item: ItemInstance) => PRICE[item.rarity],
  };
}

export const SETUP: ExpeditionSetup = { regionId: 'fluesterwald', expeditionId: 'fw_exp1', difficulty: 'wanderer', modifiers: ['tk_bot_boost'], seed: 7, ngPlus: false };

export function mkSim(players: PlayerLoadout[] = [loadout()], seed = 99, camp: CampaignView = campaign()): GameSimImpl {
  return new GameSimImpl({ seed, players, campaign: camp, loot: lootService() });
}

export function scene(sim: GameSimImpl): ExpeditionScene {
  const s = sim.scene;
  // by id, not instanceof: tests/e2e/play runs the bots against the shipped bundle, which has its own classes
  if (s.id !== 'expedition') throw new Error(`scene is ${s.id}, not the ExpeditionScene`);
  return s as ExpeditionScene;
}

export function stepN(sim: GameSimImpl, n: number): void {
  for (let i = 0; i < n; i++) sim.step();
}
export function stepSec(sim: GameSimImpl, seconds: number): void {
  stepN(sim, Math.round(seconds * 60));
}
export function drain(sim: GameSimImpl): SimEvent[] {
  const out: SimEvent[] = [];
  sim.drainEvents(out);
  return out;
}
export function place(sim: GameSimImpl, player: number, x: number, y: number): Actor {
  const a = sim.world.players[player]!.actor;
  a.x = x;
  a.y = y;
  a.vx = a.vy = 0;
  return a;
}
export function enemies(w: World): Actor[] {
  return w.actors.filter((a) => a.alive && a.team === TEAM_ENEMY && !a.passive);
}

// ── bots ─────────────────────────────────────────────────────────────────────
const INTERACT_KINDS = new Set(['chest', 'shrine', 'fountain', 'lever', 'lore', 'memory', 'altar', 'cage', 'merchant', 'npc', 'secret_wall']);

class Field {
  dist = new Int32Array(0);
  key = '';
  build(w: World, gx: number, gy: number): void {
    const l = w.layout;
    const n = l.w * l.h;
    if (this.dist.length !== n) this.dist = new Int32Array(n);
    this.dist.fill(-1);
    const mask = walkMask(l);
    // props destroyed at runtime no longer block
    let start = Math.floor(gy) * l.w + Math.floor(gx);
    if (start < 0 || start >= n) return;
    if (!mask[start]) {
      // goal on a blocked cell (interactable next to a wall, door alcove edge): start from free neighbours
      let best = -1;
      let bd = Infinity;
      for (let oy = -2; oy <= 2; oy++) {
        for (let ox = -2; ox <= 2; ox++) {
          const c = (Math.floor(gy) + oy) * l.w + Math.floor(gx) + ox;
          if (c < 0 || c >= n || !mask[c]) continue;
          const d = ox * ox + oy * oy;
          if (d < bd) {
            bd = d;
            best = c;
          }
        }
      }
      if (best < 0) return;
      start = best;
    }
    const q = new Int32Array(n);
    let head = 0;
    let tail = 0;
    q[tail++] = start;
    this.dist[start] = 0;
    while (head < tail) {
      const c = q[head++];
      const x = c % l.w;
      const d = this.dist[c] + 1;
      const tryCell = (k: number): void => {
        if (k < 0 || k >= n || !mask[k] || this.dist[k] >= 0) return;
        this.dist[k] = d;
        q[tail++] = k;
      };
      if (x > 0) tryCell(c - 1);
      if (x < l.w - 1) tryCell(c + 1);
      tryCell(c - l.w);
      tryCell(c + l.w);
    }
  }

  /** Goal in a one-cell niche between props: head for the reachable cell next to it (pickups fly the last bit). */
  connect(w: World, gx: number, gy: number, ax: number, ay: number): void {
    const l = w.layout;
    const cx = Math.floor(ax);
    const cy = Math.floor(ay);
    // next to a prop the own cell may be off the mask: any connected neighbour will do
    for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) if ((this.dist[(cy + oy) * l.w + cx + ox] ?? -1) >= 0) return;
    this.build(w, ax, ay);
    let best = -1;
    let bd = 9;
    for (let oy = -3; oy <= 3; oy++) {
      for (let ox = -3; ox <= 3; ox++) {
        const x = Math.floor(gx) + ox;
        const y = Math.floor(gy) + oy;
        if (x < 0 || y < 0 || x >= l.w || y >= l.h || this.dist[y * l.w + x] < 0) continue;
        const d = (x + 0.5 - gx) ** 2 + (y + 0.5 - gy) ** 2;
        if (d < bd) {
          bd = d;
          best = y * l.w + x;
        }
      }
    }
    this.build(w, best < 0 ? gx : (best % l.w) + 0.5, best < 0 ? gy : Math.floor(best / l.w) + 0.5);
  }
}

export interface BotOptions {
  /** Index of the door to take among the open choices (default: 0). */
  door?: (sim: GameSimImpl, choices: number[]) => number;
  /** Event option per player (default 0 for everybody). */
  eventOption?: (player: number) => number;
  /** Use shrines, chests, altars … (default true). */
  interact?: boolean;
  /** Attack enemies (default true). */
  fight?: boolean;
  /** Start challenge rooms at the altar (default true). */
  challenges?: boolean;
  /** Read dialogs and watch cutscenes at normal speed instead of skipping them (default false). */
  patient?: boolean;
}

export class Bots {
  readonly events: SimEvent[] = [];
  tick = 0;
  private readonly fields = [new Field(), new Field()];
  private readonly sentCutscene = ['', ''];
  private cutscene = '';
  private cutsceneTick = 0;
  private dialogLine = '';
  private lineTick = 0;
  private readonly tried = new Map<number, number>();
  private serial = -1;
  private seq = 0;
  private voteTry = [0, 0];
  /** What each bot is after (kept until done; given up after 25 s) and what it gave up. */
  private readonly goal = [
    { id: 0, tick: 0 },
    { id: 0, tick: 0 },
  ];
  private readonly given = new Set<number>();
  /** Loot and interactables the bots could not reach: must stay empty in a sound room. */
  readonly gaveUp: string[] = [];
  /** Stuck detection per bot: position and tick of the last real progress. */
  private readonly from = [
    { x: 0, y: 0, tick: 0 },
    { x: 0, y: 0, tick: 0 },
  ];

  constructor(
    readonly sim: GameSimImpl,
    readonly opts: BotOptions = {},
  ) {}

  /** One bot decision per player, then one sim step; events are collected in `events`. */
  step(): void {
    const sim = this.sim;
    const w = sim.world;
    this.tick++;
    if (w.roomSerial !== this.serial && w.run.phase === 'intro') {
      this.serial = w.roomSerial;
      this.tried.clear();
      this.given.clear();
    }
    for (let i = 0; i < 2; i++) if (w.players[i] && w.players[i]!.connected) this.think(i);
    sim.step();
    sim.drainEvents(this.events);
  }

  /** Run until `until()` is true; throws when `maxSeconds` of sim time pass first. */
  run(until: () => boolean, maxSeconds: number, what = 'condition'): void {
    const limit = this.tick + Math.round(maxSeconds * 60);
    while (!until()) {
      if (this.tick >= limit) throw new Error(`bots: ${what} not reached within ${maxSeconds} s (phase ${this.sim.run.phase}, room ${this.sim.run.expedition?.roomIndex} ${this.sim.run.expedition?.roomType}, objective "${this.sim.run.objective}")`);
      this.step();
    }
  }

  protected input(i: number, mx: number, my: number, buttons: number): void {
    this.sim.setInput(i, { seq: ++this.seq, mx, my, buttons, ax: 0, ay: 0 });
  }

  protected moveTo(i: number, gx: number, gy: number, buttons: number, stopAt = 0.35): boolean {
    const w = this.sim.world;
    const a = w.players[i]!.actor;
    const dx = gx - a.x;
    const dy = gy - a.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d <= stopAt) {
      this.input(i, 0, 0, buttons);
      return true;
    }
    const f = this.fields[i];
    const key = `${w.roomSerial}:${Math.floor(gx)}:${Math.floor(gy)}`;
    if (f.key !== key || this.tick % 20 === i) {
      f.key = key;
      f.build(w, gx, gy);
      f.connect(w, gx, gy, a.x, a.y);
    }
    const l = w.layout;
    const cx = Math.floor(a.x);
    const cy = Math.floor(a.y);
    const c = cy * l.w + cx;
    let tx = gx;
    let ty = gy;
    const here = f.dist[c] ?? -1;
    if (here > 1) {
      let best = here;
      const cand = [c - 1, c + 1, c - l.w, c + l.w];
      for (const k of cand) {
        const v = f.dist[k] ?? -1;
        if (v >= 0 && v < best) {
          best = v;
          tx = (k % l.w) + 0.5;
          ty = Math.floor(k / l.w) + 0.5;
        }
      }
    } else if (here < 0) {
      // off the walk mask (next to a prop): head for the nearest masked cell
      let bd = Infinity;
      for (let oy = -2; oy <= 2; oy++) {
        for (let ox = -2; ox <= 2; ox++) {
          const k = (cy + oy) * l.w + cx + ox;
          if ((f.dist[k] ?? -1) < 0) continue;
          if (tileBlocksMove(l.tiles[k] ?? Tile.Wall, false)) continue;
          const dd = ox * ox + oy * oy;
          if (dd < bd) {
            bd = dd;
            tx = cx + ox + 0.5;
            ty = cy + oy + 0.5;
          }
        }
      }
    }
    let mx = tx - a.x;
    let my = ty - a.y;
    let m = Math.sqrt(mx * mx + my * my) || 1;
    if (w.tile(a.x, a.y) === Tile.Ice) {
      // on ice: steer against the drift, not at the target
      mx = (mx / m) * 3 - a.vx;
      my = (my / m) * 3 - a.vy;
      m = Math.max(1, Math.sqrt(mx * mx + my * my));
    }
    // held back for two seconds (quicksand, roots, a corner): dash out of it, as a player would
    const last = this.from[i];
    if (Math.hypot(a.x - last.x, a.y - last.y) > 0.8 || this.tick - last.tick > 180) Object.assign(last, { x: a.x, y: a.y, tick: this.tick });
    else if (this.tick - last.tick > 120) {
      if (this.tick % 4 < 2) buttons |= Btn.Dash;
      if (here < 0) {
        // wedged between props: try another direction every third of a second
        const ang = Math.atan2(my, mx) + (Math.floor(this.tick / 20) % 8) * 0.785;
        mx = Math.cos(ang);
        my = Math.sin(ang);
        m = 1;
      }
    }
    this.input(i, mx / m, my / m, buttons);
    return false;
  }

  protected nearestEnemy(a: Actor): Actor | null {
    let best: Actor | null = null;
    let bd = Infinity;
    for (const e of this.sim.world.actors) {
      if (!e.alive || e.team !== TEAM_ENEMY || e.passive) continue;
      const d = (e.x - a.x) ** 2 + (e.y - a.y) ** 2;
      if (d < bd) {
        bd = d;
        best = e;
      }
    }
    return best;
  }

  /** Partner is down: walk over and channel the revive. */
  protected revive(i: number, partner: Actor): void {
    const near = this.moveTo(i, partner.x, partner.y, 0, 1.4);
    if (near) this.input(i, 0, 0, Btn.Interact);
  }

  /** Enemies present: this simple version walks up and presses everything. */
  protected fight(i: number, a: Actor, enemy: Actor): void {
    const d = Math.hypot(enemy.x - a.x, enemy.y - a.y);
    let buttons = d < 9 ? Btn.Attack : 0;
    if (d < 7 && this.tick % 45 === i * 7) buttons |= Btn.Skill1;
    if (d < 7 && this.tick % 45 === 15 + i * 7) buttons |= Btn.Skill2;
    if (d < 7 && this.tick % 45 === 30 + i * 7) buttons |= Btn.Skill3;
    if (d < 7 && this.tick % 240 === 100) buttons |= Btn.Ultimate;
    this.moveTo(i, enemy.x, enemy.y, buttons, 1.6 + enemy.radius);
  }

  protected think(i: number): void {
    const sim = this.sim;
    const w = sim.world;
    const run = sim.run;
    const p = w.players[i]!;
    const a = p.actor;
    const opts = this.opts;
    // ── overlays ──
    if (run.phase === 'results' || run.phase === 'failed') {
      this.input(i, 0, 0, 0);
      if (!run.ready[i]) sim.command(i, { c: 'ready', ready: true });
      return;
    }
    if (run.cutscene || run.dialog) this.goal[i].tick++; // reading does not count against the current goal
    if (run.cutscene) {
      this.input(i, 0, 0, 0);
      if (this.cutscene !== run.cutscene) {
        this.cutscene = run.cutscene;
        this.cutsceneTick = this.tick;
      }
      const def = DB.cutscenes.find(run.cutscene);
      const watched = !opts.patient || !def || this.tick - this.cutsceneTick >= cutsceneLength(def) * 60;
      if (watched && this.sentCutscene[i] !== run.cutscene && this.tick % 30 === 0) {
        this.sentCutscene[i] = run.cutscene;
        sim.command(i, { c: 'cutsceneDone', id: run.cutscene });
      }
      return;
    }
    this.sentCutscene[i] = '';
    this.cutscene = '';
    if (run.dialog) {
      const line = `${run.dialog.id}:${run.dialog.line}`;
      if (this.dialogLine !== line) {
        this.dialogLine = line;
        this.lineTick = this.tick;
      }
      this.input(i, 0, 0, 0);
      if (run.dialog.choosing) {
        if (run.votes[i] < 0 && this.tick % 5 === 0) sim.command(i, { c: 'vote', choice: this.voteTry[i]++ % 6 });
      } else {
        this.voteTry[i] = 0;
        const text = DB.dialogs.find(run.dialog.id)?.lines[run.dialog.line]?.text ?? '';
        const read = !opts.patient || this.tick - this.lineTick >= (text.length / 15 + 0.6) * 60;
        if (read && this.tick % 12 === 0) sim.command(i, { c: 'dialogNext' });
      }
      return;
    }
    if (run.event) {
      this.input(i, 0, 0, 0);
      if (run.event.resultText !== null) {
        if (this.tick % 12 === 0) sim.command(i, { c: 'dialogNext' });
      } else if (run.votes[i] < 0 && this.tick % 5 === 0) {
        sim.command(i, { c: 'eventPick', option: (opts.eventOption ? opts.eventOption(i) : 0) + (this.voteTry[i]++ > 8 ? this.voteTry[i] % 4 : 0) });
      }
      return;
    }
    this.voteTry[i] = 0;
    const ch = run.boonChoice[i];
    if (ch && ch.picked < 0) sim.command(i, { c: 'boonPick', option: 0 });
    if (!p.up) {
      this.input(i, 0, 0, 0);
      return;
    }
    // ── revive the partner ──
    const partner = w.players[i === 0 ? 1 : 0];
    if (partner && partner.actor.downed && !partner.dead) {
      this.revive(i, partner.actor);
      return;
    }
    // ── fight ──
    const enemy = opts.fight === false ? null : this.nearestEnemy(a);
    if (enemy) {
      this.fight(i, a, enemy);
      return;
    }
    if (run.phase === 'combat' || run.phase === 'boss_intro' || run.phase === 'intro') {
      this.input(i, 0, 0, 0);
      return;
    }
    // ── loot ──
    let pk = null;
    let pd = Infinity;
    for (const k of w.pickups) {
      if (!k.active || this.given.has(k.id)) continue;
      // health orbs are only useful when hurt; one that lost its use is dropped for good (no turning back and forth)
      if (k.kind === 2 && a.hp >= a.maxHp * 0.95) {
        if (k.id === this.goal[i].id) this.given.add(k.id);
        continue;
      }
      if (k.id === this.goal[i].id) {
        pk = k; // finish what was started (no dithering between two that are equally far away)
        break;
      }
      const d = (k.x - a.x) ** 2 + (k.y - a.y) ** 2;
      if (d < pd) {
        pd = d;
        pk = k;
      }
    }
    if (pk) {
      this.after(i, pk.id, `pickup ${pk.kind} @ ${pk.x.toFixed(1)},${pk.y.toFixed(1)}`);
      this.moveTo(i, pk.x, pk.y, 0, 0.3);
      return;
    }
    // ── puzzles ──
    if (run.expedition?.roomType === 'puzzle' && run.phase === 'cleared' && this.puzzle(i)) return;
    // ── interactables ──
    if (opts.interact !== false) {
      const it = this.pickInteractable(i);
      if (it) {
        const range = it.def.range + it.def.radius - 0.25;
        const near = this.moveTo(i, it.x, it.y, 0, Math.max(0.5, range));
        if (near) {
          this.input(i, 0, 0, this.tick % 2 === 0 || (it.def.holdTime ?? 0) > 0 ? Btn.Interact : 0);
          this.tried.set(it.id, (this.tried.get(it.id) ?? 0) + 1);
        }
        return;
      }
    }
    // ── doors ──
    if (run.phase === 'choice' && run.expedition) {
      const s = scene(sim);
      const exits = s.rt.exits;
      if (exits.length > 0) {
        const want = Math.min(exits.length - 1, Math.max(0, opts.door ? opts.door(sim, run.expedition.map.choices) : 0));
        this.moveTo(i, exits[want].x, exits[want].y, 0, 0.5);
        return;
      }
    }
    this.input(i, 0, 0, 0);
  }

  /** Keep track of the current goal; goals that take too long are given up and reported. */
  private after(i: number, id: number, what: string): void {
    const g = this.goal[i];
    if (g.id !== id) {
      g.id = id;
      g.tick = this.tick;
    } else if (this.tick - g.tick > 25 * 60) {
      this.given.add(id);
      this.gaveUp.push(`room ${this.sim.run.expedition?.roomIndex} (${this.sim.layout.theme}): ${what}`);
    }
  }

  private pickInteractable(i: number): Interactable | null {
    const w = this.sim.world;
    const run = this.sim.run;
    const a = w.players[i]!.actor;
    let best: Interactable | null = null;
    let bd = Infinity;
    for (const it of w.interactables) {
      if (!it.active || !it.usable || it.hidden || it.on) continue;
      if (!INTERACT_KINDS.has(it.def.kind)) continue;
      if (it.def.kind === 'merchant' || it.def.kind === 'npc' || it.def.kind === 'memory') {
        if ((this.tried.get(it.id) ?? 0) > 0) continue; // one visit is enough
      }
      if (it.def.kind === 'altar' && run.expedition?.roomType === 'challenge' && this.opts.challenges === false) continue;
      if (it.def.id === 'chest_rich' && it.tag === 'chest' && run.expedition && run.expedition.roomType === 'treasure' && run.expedition.keys < 1) continue;
      if ((this.tried.get(it.id) ?? 0) > 150 || this.given.has(it.id)) continue; // gave up (unreachable / refused)
      if (it.id === this.goal[i].id) {
        best = it; // finish what was started
        break;
      }
      const d = (it.x - a.x) ** 2 + (it.y - a.y) ** 2;
      if (d < bd) {
        bd = d;
        best = it;
      }
    }
    if (best) this.after(i, best.id, `${best.tag || best.def.id} @ ${best.x},${best.y}`);
    return best;
  }

  /** Puzzle rooms: returns true when the bot is busy with the puzzle. */
  private puzzle(i: number): boolean {
    const sim = this.sim;
    const w = sim.world;
    const s = scene(sim);
    const variant = s.rt.variant;
    const solo = w.playerCount() < 2;
    const a = w.players[i]!.actor;
    const p1 = s.it('plate1');
    const p2 = s.it('plate2');
    if (variant === 'plates' && p1 && p2) {
      if (!solo) {
        const mine = i === 0 ? p1 : p2;
        this.moveTo(i, mine.x, mine.y, 0, 0.3);
        return true;
      }
      // solo: leave a soul echo on plate 1, then stand on plate 2
      if (!p1.on) {
        const near = this.moveTo(i, p1.x, p1.y, 0, 0.3);
        if (near) this.input(i, 0, 0, this.tick % 2 === 0 ? Btn.Interact : 0);
        // stepping off: the echo keeps the plate down once it is set (usable turns false while it lasts)
        if (near && !p1.usable) this.moveTo(i, p2.x, p2.y, 0, 0.3);
        return true;
      }
      if (p1.usable) {
        // standing on it without an echo yet
        this.input(i, 0, 0, this.tick % 2 === 0 ? Btn.Interact : 0);
        return true;
      }
      this.moveTo(i, p2.x, p2.y, 0, 0.3);
      return true;
    }
    if (variant === 'barrier' && p1) {
      const lever = s.it('lever');
      if (!lever) return false;
      const holder = solo ? i : 0;
      const gate = s.rt.gates.get('barrier');
      if (i === holder && (!solo || p1.usable)) {
        const near = this.moveTo(i, p1.x, p1.y, 0, 0.3);
        if (near && solo) this.input(i, 0, 0, this.tick % 2 === 0 ? Btn.Interact : 0);
        if (!solo || p1.usable) return true;
      }
      if (gate && !gate.open) {
        // wait in front of the barrier
        const door = s.meta.anchors.barrier_door;
        this.moveTo(i, door.x, door.y, 0, 0.6);
        return true;
      }
      const near = this.moveTo(i, lever.x, lever.y, 0, lever.def.range + lever.def.radius - 0.3);
      if (near) this.input(i, 0, 0, Btn.Interact);
      return true;
    }
    if (variant === 'crystals') {
      const c1 = s.it('crystal1');
      const c2 = s.it('crystal2');
      if (!c1 || !c2) return false;
      // Zweiklang: each bot takes the crystal it can answer, with a matching ability
      const kinds = [s.rt.n[3]!, s.rt.n[4]!];
      const swap = !solo && !(chordOffers(w.players[0]!, kinds[0]!) && chordOffers(w.players[1]!, kinds[1]!));
      const strike = (c: Interactable): void => {
        const dx = c.x - a.x;
        const dy = c.y - a.y;
        const d = Math.hypot(dx, dy) || 1;
        this.input(i, 0, 0, 0);
        const slots = w.players[i]!.slots;
        const kind = kinds[c === c1 ? 0 : 1]!;
        const slot = Math.max(0, [0, 1, 2, 3].findIndex((k) => slots[k]!.ab && chordMatches(kind, slots[k]!.ab!) && slots[k]!.ab!.def.targeting !== 'self'));
        if (this.tick % 20 === 0) sim.command(i, { c: 'cast', slot, ax: dx / d, ay: dy / d });
      };
      if (!solo) {
        const mine = (i === 0) !== swap ? c1 : c2;
        const near = this.moveTo(i, mine.x, mine.y, 0, 1.6);
        const other = w.players[i === 0 ? 1 : 0]!.actor;
        const otherC = mine === c1 ? c2 : c1;
        if (near && Math.hypot(other.x - otherC.x, other.y - otherC.y) < 1.8) strike(mine);
        return true;
      }
      const target = c1.on ? c2 : c1;
      const near = this.moveTo(i, target.x, target.y, 0, 1.6);
      if (near) strike(target);
      return true;
    }
    return false;
  }
}

/**
 * Force the type (and variant / theme) of every room reachable from the current one, walk the players through
 * the first door and wait until the new room has started. Returns the scene.
 */
export function gotoRoom(sim: GameSimImpl, type: RoomType, over: { variant?: string; theme?: string; beat?: string } = {}): ExpeditionScene {
  const s = scene(sim);
  const run = sim.run;
  const map = run.expedition!.map;
  const bots = new Bots(sim, { interact: false, fight: false, challenges: false });
  bots.run(() => run.phase === 'choice' && s.rt.exits.length > 0, 60, 'doors of the current room');
  for (const id of map.nodes[map.current].next) {
    const n = map.nodes[id];
    if (n.hidden) continue;
    n.type = type;
    const info = s.gen.info[id];
    info.variant = over.variant;
    info.theme = over.theme;
    info.beat = over.beat;
  }
  const index = run.expedition!.roomIndex;
  bots.run(() => run.expedition!.roomIndex > index && run.phase !== 'intro', 60, `entering the ${type} room`);
  return s;
}

/** Start an expedition and wait until the doors of the start room are open. */
export function begin(sim: GameSimImpl, setup: Partial<ExpeditionSetup> = {}): ExpeditionScene {
  sim.startExpedition({ ...SETUP, ...setup });
  const s = scene(sim);
  new Bots(sim, { interact: false, fight: false }).run(() => sim.run.phase === 'choice', 120, 'start room doors');
  return s;
}
