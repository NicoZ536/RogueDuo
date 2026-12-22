/**
 * Kit for whole-campaign tests with REAL content and unboosted characters: a decent (not perfect) player bot that
 * knows only what a player sees — positions, telegraph events, zones, projectiles — and a profile that levels,
 * equips and spends talent points between expeditions through src/meta, exactly like the app does.
 */
import '@/data';
import '@/sim';
import { DB } from '@/data/registry';
import type { ItemInstance } from '@/data/types';
import {
  LOOT,
  allocate,
  applyGrant,
  applyProgress,
  buildLoadout,
  canAllocate,
  canEquip,
  claimQuest,
  createProfile,
  equip,
  itemPower,
  setActiveClass,
  slotsForKind,
  itemKind,
  toCampaignView,
} from '@/meta';
import type { Profile } from '@/save/schema';
import type { ClassId } from '@/shared/ids';
import { Rng } from '@/shared/rng';
import { Btn, EntFlag, type ExpeditionSetup } from '@/sim/api';
import { GameSimImpl } from '@/sim';
import { TEAM_ENEMY, type Actor } from '@/sim/core/entities';
import { hasLos as segmentClear } from '@/sim/core/collision';
import { circleBlocked } from '@/sim/movement';
import { shapeContains } from '../unit/sim/ai/shapes';
import { guardFaces } from '../../src/sim/combat/impact';
import { Bots } from '../unit/sim/expedition/kit';
import type { SimEvent, TelegraphShape } from '@/sim/api';

/** Seconds before the bot reacts to something new on the ground. */
export const REACTION = 0.28;

interface Tele {
  id: number;
  shape: TelegraphShape;
  x: number;
  y: number;
  dir: number;
  t: number;
  dur: number;
  end: number;
  follow: number;
  hostile: boolean;
  soul: boolean;
}

export interface RoomStat {
  index: number;
  type: string;
  theme: string;
  seconds: number;
  /** Seconds of it spent fighting (without cutscenes, dialogs, loot and doors). */
  fight: number;
  /** Damage taken as a fraction of max hp, summed over the players. */
  taken: number;
  downs: number;
  kills: number;
}

/** How well a bot plays. Default: a decent player. */
export interface BotSkill {
  /** Seconds before it reacts to something new on the ground. */
  reaction: number;
  /** Ticks between two looks at the skill bar. */
  skillTicks: number;
}
export const DECENT: BotSkill = { reaction: REACTION, skillTicks: 12 };
/** Somebody in the first hour: slow to react, often forgets a ready skill — but careful (steps out, drinks in time). */
export const BEGINNER: BotSkill = { reaction: 0.45, skillTicks: 48 };

/** Player-like bot: navigation, puzzles and doors come from the expedition kit, fighting is implemented here. */
export class PlayerBots extends Bots {
  private live: Tele[] = [];
  private readonly done: Tele[] = [];
  readonly rooms: RoomStat[] = [];
  /** Damage by `<enemy id>/<attack or zone>` as a fraction of max hp. */
  readonly sources = new Map<string, number>();
  /** Hits nobody announced: no telegraph, hostile zone, hazard or visible projectile at the victim. */
  readonly unannounced = new Map<string, number>();
  downs = 0;
  revives = 0;
  synergies = 0;
  soulActs = 0;
  onEvent: ((e: SimEvent) => void) | null = null;
  private room: RoomStat | null = null;
  private serialSeen = -1;
  private readonly strafe = [1, -1];
  skill: BotSkill = DECENT;

  override step(): void {
    const w = this.sim.world;
    if (w.roomSerial !== this.serialSeen) {
      this.serialSeen = w.roomSerial;
      this.live.length = 0;
      this.done.length = 0;
      const ex = this.sim.run.expedition;
      // the serial also changes when gates and secret walls open
      if (ex && this.room?.index !== ex.roomIndex) this.rooms.push((this.room = { index: ex.roomIndex, type: ex.roomType, theme: w.layout.theme, seconds: 0, fight: 0, taken: 0, downs: 0, kills: 0 }));
    }
    super.step();
    if (this.room) {
      this.room.seconds += 1 / 60;
      if (this.sim.run.phase === 'combat' && !this.sim.run.cutscene && !this.sim.run.dialog) this.room.fight += 1 / 60;
    }
    const now = this.sim.time;
    for (const e of this.events) {
      this.onEvent?.(e);
      switch (e.t) {
        case 'telegraph':
          this.live.push({ id: e.id, shape: e.shape, x: e.x, y: e.y, dir: e.dir, t: now, dur: e.dur, end: Infinity, follow: e.follow ?? 0, hostile: e.hostile, soul: e.style === 'soul' });
          break;
        case 'telegraphEnd': {
          const t = this.live.find((x) => x.id === e.id);
          if (t) t.end = now;
          break;
        }
        case 'damage':
          this.damaged(e);
          break;
        case 'downed':
          this.downs++;
          if (this.room) this.room.downs++;
          break;
        case 'revived':
          if (e.by >= 0) this.revives++;
          break;
        case 'synergy':
          this.synergies++;
          break;
        case 'death':
          if (this.room) this.room.kills++;
          break;
        default:
          break;
      }
    }
    this.events.length = 0;
    for (let i = this.live.length - 1; i >= 0; i--) {
      const t = this.live[i];
      if (now < t.end && now < t.t + t.dur + 0.1) continue;
      this.live.splice(i, 1);
      this.done.push(t);
      if (this.done.length > 300) this.done.shift();
    }
  }

  private damaged(e: Extract<SimEvent, { t: 'damage' }>): void {
    const w = this.sim.world;
    const p = w.players[0]?.actor.id === e.target ? w.players[0] : w.players[1]?.actor.id === e.target ? w.players[1] : null;
    if (!p) return;
    const part = e.amount / p.actor.maxHp;
    if (this.room) this.room.taken += part;
    const src = w.getActor(e.source);
    const key = `${src?.enemyDef?.id ?? (e.source ? 'gone' : 'world')}/${e.dot ? 'dot' : (e.dtype ?? '?')}`;
    this.sources.set(key, (this.sources.get(key) ?? 0) + part);
    if (e.dot) return;
    const near = (t: Tele): boolean => {
      if (!t.hostile || t.t > this.sim.time - 0.2) return false;
      const f = t.follow ? w.getActor(t.follow) : null;
      return shapeContains(t.shape, f ? f.x : t.x, f ? f.y : t.y, t.dir, e.x, e.y, 1.2) || shapeContains(t.shape, t.x, t.y, t.dir, e.x, e.y, 1.2);
    };
    if (this.live.some(near) || this.done.some((t) => this.sim.time - t.t < 6 && near(t))) return;
    // zones: also one that ended with this very tick
    if (w.zones.some((z) => (z.active || (z.life <= 0 && z.life > -0.05)) && z.team === TEAM_ENEMY && Math.hypot(z.x - e.x, z.y - e.y) <= z.radius + 1)) return;
    // a rune shield that ran out: the runes and the HUD bar counted down to it
    if (this.live.some((t) => t.soul && !t.hostile && t.end === this.sim.time && t.dur > 10)) return;
    if (!src || !src.enemyDef) return; // hazards: covered by tests/unit/sim/world/hazards.test.ts
    this.unannounced.set(key, (this.unannounced.get(key) ?? 0) + 1);
  }

  private danger(t: Tele, x: number, y: number): boolean {
    if (!t.hostile || t.soul || this.sim.time < t.t + this.skill.reaction) return false;
    const f = t.follow ? this.sim.world.getActor(t.follow) : null;
    if (f && f.player) return false;
    return shapeContains(t.shape, f ? f.x : t.x, f ? f.y : t.y, t.dir, x, y, 0.6);
  }

  /** Hostile zones on the ground: 0 = free. */
  private zoneAt(x: number, y: number): boolean {
    for (const z of this.sim.world.zones) {
      if (!z.active || z.team !== TEAM_ENEMY || !z.def || !z.def.enemyTick) continue;
      if ((z.x - x) ** 2 + (z.y - y) ** 2 <= (z.radius + 0.5) ** 2) return true;
    }
    return false;
  }

  private evade(i: number, a: Actor): { x: number; y: number; dash: boolean } | null {
    const l = this.sim.world.layout;
    const now = this.sim.time;
    let left = Infinity;
    let hot = false;
    for (const t of this.live) {
      if (!this.danger(t, a.x, a.y)) continue;
      hot = true;
      left = Math.min(left, t.t + t.dur - now);
    }
    if (!hot && this.zoneAt(a.x, a.y)) {
      hot = true;
      left = 0.4;
    }
    if (!hot) {
      // a projectile on its way: step aside
      for (const pr of this.sim.world.projectiles) {
        if (!pr.active || pr.team !== TEAM_ENEMY) continue;
        const dx = a.x - pr.x;
        const dy = a.y - pr.y;
        const d = Math.hypot(dx, dy);
        if (d > 5 || d < 0.3) continue;
        const v = Math.hypot(pr.vx, pr.vy) || 1;
        const along = (dx * pr.vx + dy * pr.vy) / v;
        const lat = (dx * -pr.vy + dy * pr.vx) / v;
        if (along <= 0 || Math.abs(lat) > 0.8) continue;
        const s = lat >= 0 ? 1 : -1;
        return { x: (-pr.vy / v) * s, y: (pr.vx / v) * s, dash: false };
      }
      return null;
    }
    let best = Infinity;
    let ox = 0;
    let oy = 0;
    for (let k = 0; k < 16; k++) {
      const ang = ((k + (i * 0.5)) / 16) * Math.PI * 2;
      const cx = Math.cos(ang);
      const cy = Math.sin(ang);
      for (let d = 0.5; d <= 7; d += 0.5) {
        const x = a.x + cx * d;
        const y = a.y + cy * d;
        if (circleBlocked(l, x, y, a.radius, false)) break;
        if (this.zoneAt(x, y) || this.live.some((t) => this.danger(t, x, y))) continue;
        if (d < best) {
          best = d;
          ox = cx;
          oy = cy;
        }
        break;
      }
    }
    if (best === Infinity || left > best / 4.5 + 0.35) return null;
    return { x: ox, y: oy, dash: best > left * 5 };
  }

  protected override revive(i: number, partner: Actor): void {
    const a = this.sim.world.players[i]!.actor;
    // someone has to survive: fight on while the ground burns or enemies are on top of the body
    const ev = this.evade(i, a);
    if (ev) {
      this.input(i, ev.x, ev.y, ev.dash ? Btn.Dash : 0);
      return;
    }
    const w = this.sim.world;
    let close = 0;
    for (const e of w.actors) if (e.alive && e.team === TEAM_ENEMY && !e.passive && Math.hypot(e.x - partner.x, e.y - partner.y) < 4) close++;
    const enemy = this.nearestEnemy(a);
    if (enemy && close >= 2 && w.players[1 - i]!.downedT > 8) {
      this.fight(i, a, enemy);
      return;
    }
    super.revive(i, partner);
  }

  protected override fight(i: number, a: Actor, nearest: Actor): void {
    const sim = this.sim;
    const w = sim.world;
    const p = w.players[i]!;
    const melee = p.slots[0]!.ab!.tags.includes('melee');
    // prefer supporters and shooters when they are close, else the nearest reachable enemy
    let foe = nearest;
    let score = Infinity;
    for (const e of w.actors) {
      if (!e.alive || e.team !== TEAM_ENEMY || e.passive || !e.targetable) continue;
      const d = Math.hypot(e.x - a.x, e.y - a.y) - e.radius;
      const c = e.enemyDef?.category;
      let s = d - (c === 'support' || c === 'summoner' ? 3 : c === 'caster' || c === 'ranged' ? 1.5 : 0) + (e.hp / e.maxHp) * 1.5;
      if (!melee && !segmentClear(w, a.x, a.y, e.x, e.y)) s += 8;
      if (s < score) {
        score = s;
        foe = e;
      }
    }
    const dx = foe.x - a.x;
    const dy = foe.y - a.y;
    const c = Math.hypot(dx, dy) || 1;
    const fd = c - foe.radius;
    const see = segmentClear(w, a.x, a.y, foe.x, foe.y);
    let buttons = 0;
    const reach = melee ? 2.4 : 9;
    if (fd < reach && see) {
      buttons |= Btn.Attack;
      const hud = sim.hud(i);
      for (let s = 1; s <= 5; s++) if (s !== 4 && hud.slots[s]?.usable && (this.tick + s * 7 + i * 3) % this.skill.skillTicks === 0) sim.command(i, { c: 'cast', slot: s });
      if (sim.run.soulEnergy >= 60 && this.tick % 60 === i * 30) {
        buttons |= Btn.Soul;
        this.soulActs++;
      }
    }
    if (a.hp < a.maxHp * 0.45 && this.tick % 10 === 0) buttons |= Btn.Potion;

    // boss mechanics: runes and the shared circle
    if ((foe.flags & EntFlag.Shielded) !== 0 && (foe.boss || foe.miniboss)) {
      const runes = this.live.filter((t) => !t.hostile && t.soul && t.shape.k === 'circle');
      const r = runes[Math.min(i, runes.length - 1)];
      if (r) {
        const ev = this.evade(i, a);
        if (ev) this.input(i, ev.x, ev.y, ev.dash ? Btn.Dash : 0);
        else this.moveTo(i, r.x, r.y, 0, 0.5);
        return;
      }
    }
    const soak = this.live.find((t) => t.hostile && t.soul && t.follow > 0);
    const marked = soak ? w.getActor(soak.follow) : null;
    const ev = this.evade(i, a);
    if (ev) {
      this.input(i, ev.x, ev.y, buttons | (ev.dash ? Btn.Dash : 0));
      return;
    }
    if (marked && marked !== a && Math.hypot(marked.x - a.x, marked.y - a.y) > 1.5) {
      this.moveTo(i, marked.x, marked.y, buttons, 1.2);
      return;
    }
    // health orbs on the way
    if (a.hp < a.maxHp * 0.8) {
      const orb = w.pickups.find((k) => k.active && k.kind === 2 && Math.hypot(k.x - a.x, k.y - a.y) < 5);
      if (orb && !w.zones.some((z) => z.active && z.team === TEAM_ENEMY && Math.hypot(z.x - orb.x, z.y - orb.y) < z.radius)) {
        this.moveTo(i, orb.x, orb.y, buttons, 0.3);
        return;
      }
    }
    // a raised shield swallows most of the damage: circle to its back
    if (melee && see && fd < 3 && guardFaces(foe, a)) {
      let off = Math.atan2(a.y - foe.y, a.x - foe.x) - foe.facing;
      off = Math.atan2(Math.sin(off), Math.cos(off));
      const t = foe.facing + off + (off >= 0 ? 1 : -1) * 0.8;
      const r = foe.radius + 1.2;
      const gx = foe.x + Math.cos(t) * r;
      const gy = foe.y + Math.sin(t) * r;
      if (segmentClear(w, a.x, a.y, gx, gy)) {
        const l = Math.hypot(gx - a.x, gy - a.y) || 1;
        this.input(i, (gx - a.x) / l, (gy - a.y) / l, buttons);
        return;
      }
    }
    const want = melee ? 1.2 : 6.5;
    if (fd > want || !see) {
      this.moveTo(i, foe.x, foe.y, buttons, see ? Math.max(0.5, want + foe.radius) : 0.5);
      return;
    }
    if (!melee && fd < 4.5) {
      // back off, sliding along walls
      if (this.tick % 90 === 0) this.strafe[i] = -this.strafe[i];
      for (const turn of [0, 0.6 * this.strafe[i], -0.6 * this.strafe[i], 1.3 * this.strafe[i], -1.3 * this.strafe[i]]) {
        const ang = Math.atan2(-dy, -dx) + turn;
        const mx = Math.cos(ang);
        const my = Math.sin(ang);
        if (circleBlocked(w.layout, a.x + mx * 1.2, a.y + my * 1.2, a.radius, false) || this.zoneAt(a.x + mx, a.y + my)) continue;
        this.input(i, mx, my, buttons);
        return;
      }
    }
    this.input(i, 0, 0, buttons);
  }
}

// ── profile progression ──────────────────────────────────────────────────────
const SPEC: Partial<Record<ClassId, number>> = { vernichter: 0, arkanistin: 0 };

export class Hero {
  readonly profile: Profile;
  private readonly rng: Rng;
  constructor(readonly classId: ClassId) {
    this.profile = createProfile('Bot ' + classId);
    setActiveClass(this.profile, classId);
    this.rng = new Rng(4242);
  }
  get level(): number {
    return this.profile.characters[this.classId]!.level;
  }
  handle(e: SimEvent, session: string, player: number, coop: boolean): void {
    if (e.t === 'grant') applyGrant(this.profile, e, session, { localPlayer: player, classId: this.classId, coop });
    else if (e.t === 'progress') applyProgress(this.profile, e.ev, { classId: this.classId });
  }
  /** Between expeditions: collect rewards, wear the best items, spend all points. */
  prepare(): void {
    const p = this.profile;
    for (const id of Object.keys(p.campaign.quests)) if (p.campaign.quests[id].state === 'ready') claimQuest(p, id, this.rng, { classId: this.classId, loot: LOOT });
    const ch = p.characters[this.classId]!;
    for (const item of p.inventory.slice() as ItemInstance[]) {
      if (!canEquip(p, this.classId, item).ok) continue;
      const slots = slotsForKind(itemKind(item));
      let worst = slots[0];
      for (const s of slots) if (!ch.equipment[s] || (ch.equipment[worst] && itemPower(ch.equipment[s]!) < itemPower(ch.equipment[worst]!))) worst = s;
      const cur = ch.equipment[worst];
      if (!cur || itemPower(item) > itemPower(cur)) equip(p, this.classId, item.uid, worst);
    }
    const cls = DB.classes.get(this.classId);
    const order = [cls.specs[SPEC[this.classId] ?? 0].tree, cls.classTree, cls.modsTree, cls.passivesTree, ...DB.talentTrees.all().filter((t) => t.pool === 'character' || t.pool === 'coop').map((t) => t.id)];
    for (const id of order) {
      const tree = DB.talentTrees.find(id);
      if (!tree) continue;
      const nodes = tree.nodes.slice().sort((a, b) => a.pos.y - b.pos.y || a.pos.x - b.pos.x);
      for (let again = true; again; ) {
        again = false;
        for (const n of nodes) {
          if (!canAllocate(p, id, n.id).ok) continue;
          allocate(p, id, n.id);
          again = true;
          break;
        }
      }
    }
  }
}

export interface RunResult {
  expedition: string;
  attempt: number;
  success: boolean;
  /** Sim minutes. */
  minutes: number;
  levels: number[];
  downs: number;
  revives: number;
  rooms: RoomStat[];
  bots: PlayerBots;
}

/** One expedition with the heroes' current builds. */
export function playExpedition(heroes: Hero[], expedition: string, attempt: number, seed: number, over: Partial<ExpeditionSetup> = {}, maxMinutes = 45, skill: BotSkill = DECENT): RunResult {
  for (const h of heroes) h.prepare();
  const session = `${expedition}#${attempt}#${seed}`;
  const levels = heroes.map((h) => h.level);
  const sim = new GameSimImpl({ seed, players: heroes.map((h) => buildLoadout(h.profile, h.classId)), campaign: toCampaignView(heroes[0].profile.campaign), loot: LOOT });
  const boot: SimEvent[] = [];
  sim.drainEvents(boot);
  sim.startExpedition({ regionId: 'fluesterwald', expeditionId: expedition, difficulty: 'wanderer', modifiers: [], seed, ngPlus: false, ...over });
  const bots = new PlayerBots(sim, { patient: true, door: (_s, choices) => (attempt + choices.length) % choices.length });
  bots.skill = skill;
  let summary: Extract<SimEvent, { t: 'runEnd' }>['summary'] | null = null;
  bots.onEvent = (e) => {
    heroes.forEach((h, i) => h.handle(e, session, i, heroes.length > 1));
    if (e.t === 'runEnd') summary = e.summary;
  };
  bots.run(() => summary !== null, maxMinutes * 60, `the end of ${expedition}`);
  const s = summary as unknown as { success: boolean; duration: number };
  return { expedition, attempt, success: s.success, minutes: s.duration / 60, levels, downs: bots.downs, revives: bots.revives, rooms: bots.rooms, bots };
}

/** Per room type: count, average seconds, damage taken (hp bars per player), downs. */
export function perRoomType(runs: readonly RunResult[], players: number): Record<string, { n: number; seconds: number; taken: number; downs: number }> {
  const out: Record<string, { n: number; seconds: number; taken: number; downs: number }> = {};
  for (const r of runs)
    for (const x of r.rooms) {
      const o = (out[x.type] ??= { n: 0, seconds: 0, taken: 0, downs: 0 });
      o.n++;
      o.seconds += x.seconds;
      o.taken += x.taken / players;
      o.downs += x.downs;
    }
  for (const k of Object.keys(out)) {
    out[k].seconds = Math.round(out[k].seconds / out[k].n);
    out[k].taken = Math.round((out[k].taken / out[k].n) * 100) / 100;
  }
  return out;
}
