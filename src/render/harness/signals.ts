/**
 * Harness scene 'signals': one board per group of signs (fx/signals, fx/condition, statics) with the real content
 * definitions, so that every hazard, condition and standing picture can be looked at without playing to it.
 *
 *   scene=signals&board=<id>   hazards | abgrund | wueste | gravity | storm | dark | status | armour | phantoms | lamps |
 *                              court | seal | bond | hits | omen | tide | traps | plain
 *   region=, theme=            scene id of the room (default fluesterwald), weather=, darkness=
 *   env=<change,change…>       environment changes, one every 0.6 s
 *   past=<hold:change,…>       what has already happened to the room (as for somebody who joins late)
 */
import { DB } from '../../data/registry';
import { statusBit } from '../../shared/ids';
import type { StatusId } from '../../shared/ids';
import { EntFlag, EntKind, Tile } from '../../sim/api';
import type { HazardInst, RoomLayout, SimEvent } from '../../sim/api';
import type { FrameView, ViewEntity } from '../api';
import { createFrame, createViewEntity } from './fakeSim';

const W = 40;
const H = 26;
const CX = 20;
const CY = 13;

interface Cue {
  at: number;
  ev: SimEvent;
  /** Repeat interval in seconds. */
  every?: number;
}
interface Ent {
  kind: number;
  id: string;
  x: number;
  y: number;
  face?: number;
  flags?: number;
  status?: readonly StatusId[];
  shield?: number;
  hp?: number;
  extra?: number;
  scale?: number;
  /** Changes over time. */
  tick?: (e: ViewEntity, t: number) => void;
}
interface Board {
  hazards?: Omit<HazardInst, 'id'>[];
  ents?: Ent[];
  cues?: Cue[];
  darkness?: number;
  weather?: string;
  region?: string;
  /** Low ground (x, y, w, h). */
  low?: readonly [number, number, number, number];
}

const enemy = (id: string, x: number, y: number, o: Partial<Ent> = {}): Ent => ({ kind: EntKind.Enemy, id, x, y, face: 90, hp: 0.7, ...o });
const thing = (id: string, x: number, y: number, o: Partial<Ent> = {}): Ent => ({ kind: EntKind.Interactable, id, x, y, face: 90, hp: 1, ...o });
const circle = (def: string, x: number, y: number, r: number, o: Partial<HazardInst> = {}): Omit<HazardInst, 'id'> => ({ def, shape: 'circle', x, y, r, ...o });
const rect = (def: string, x: number, y: number, r: number, h: number, o: Partial<HazardInst> = {}): Omit<HazardInst, 'id'> => ({ def, shape: 'rect', x, y, r, h, ...o });
const hz = (id: number, state: 'warn' | 'on' | 'off', at: number, dur?: number, every?: number): Cue => ({ at, every, ev: { t: 'hazard', id, state, dur } });
const fx = (id: string, x: number, y: number, at: number, o: Partial<Extract<SimEvent, { t: 'vfx' }>> = {}, every?: number): Cue => ({ at, every, ev: { t: 'vfx', fx: id, x, y, ...o } });
const WOLF = 'fw_moderwolf';
const THORN = 'fw_dornling';
const WITCH = 'fw_nebelhexe';

const court = (): Cue[] => {
  const out: Cue[] = [];
  for (let n = 0; n < 12; n++) for (let k = 0; k < 6; k++) for (const side of [-1, 1]) out.push(fx('court_row', 9 + (22 * (k + 0.5)) / 6, CY + n * 0.35 - 2 + side * 2.4, 0.1 + n * 0.5, { dir: side > 0 ? -Math.PI / 2 : Math.PI / 2, scale: 1 }));
  return out;
};

const BOARDS: Record<string, Board> = {
  plain: {},
  hazards: {
    hazards: [
      circle('hz_dark_zone', 10, 9, 2.6), circle('hz_spore_cloud', 17, 8.5, 2, { phase: 1 }), circle('hz_poison_plant', 23, 9, 1.8), circle('hz_poison_plant', 28.5, 9, 1.8), circle('hz_corruption_pool', 11, 16, 2.4), circle('hz_soul_drain', 18, 16.5, 2.8),
      circle('hz_freeze_zone', 24.5, 16, 2), rect('hz_freeze_zone', 29.6, 16, 1.2, 2.6),
    ],
    ents: [enemy(THORN, 11.4, 9.6), enemy(WOLF, 24, 13)],
    cues: [hz(3, 'warn', 1.2, 1.1), { at: 1.2, ev: { t: 'telegraph', id: 9, shape: { k: 'circle', r: 1.8 }, x: 23, y: 9, dir: 0, dur: 1.1, hostile: true, style: 'hazard' } }, hz(6, 'on', 0.5), { at: 0.6, ev: { t: 'env', change: 'pool_5_30' } }],
  },
  abgrund: {
    region: 'abgrund',
    hazards: [circle('hz_distortion', 11, 9, 3.2, { phase: 0 }), circle('hz_distortion', 28, 9, 3.2, { phase: 1 }), circle('hz_teleport_field', 17, 8, 1.2, { phase: 0 }), circle('hz_teleport_field', 24, 17, 1.2, { phase: 0 }), circle('hz_teleport_field', 21.5, 8, 1.2, { phase: 2 }), circle('hz_teleport_field', 9.5, 17.5, 1.2, { phase: 2 }), circle('hz_echo_zone', 15, 16.5, 3), rect('hz_shifting_arena', 29.5, 16.5, 2.4, 1.8)],
    ents: [enemy(WITCH, 11, 9.5), enemy(THORN, 28, 9.4)],
    cues: [hz(5, 'off', 0.4), hz(8, 'warn', 0.6, 2), hz(1, 'warn', 0.1), hz(2, 'on', 0.1)],
  },
  wueste: {
    region: 'fluesterwald',
    hazards: [circle('hz_quicksand', 12, 9.5, 2.6), circle('hz_glass_shards', 20, 8.5, 2.2), circle('hz_hidden_trap', 26, 9, 0.8), circle('hz_hidden_trap_blade', 29, 9, 0.8), circle('hz_hidden_trap', 27.5, 15, 0.8)],
    cues: [hz(5, 'warn', 1.3, 0.7), fx('trap_dart_volley', 13, 16, 1.86, { dir: 0, scale: 2.4 }, 0.5)],
  },
  gravity: { region: 'abgrund', ents: [enemy(WITCH, 25, 9), enemy(THORN, 14, 10)], cues: [fx('ab_gravity_arrow', CX, CY, 0.3, { dir: 0.785, scale: 13, dur: 3 }), fx('ab_gravity_pull', CX, CY, 3.3, { dir: 0.785, dur: 6 })] },
  storm: { region: 'vergessene_wueste', ents: [enemy(WOLF, 25, 9), enemy('vw_truggestalt', 14, 10), enemy('vw_truggestalt', 17, 10, { flags: EntFlag.Illusion })], hazards: [circle('hz_sandstorm', CX, CY, 30)], cues: [{ at: 0.3, ev: { t: 'hazard', id: 1, state: 'warn', dur: 3, dir: 2.6 } }, { at: 3.3, ev: { t: 'hazard', id: 1, state: 'on', dur: 8, dir: 2.6 } }, { at: 3.3, ev: { t: 'env', change: 'vw_storm_on' } }] },
  dark: {
    darkness: 1,
    ents: [enemy(WOLF, 27, 12), enemy(THORN, 12, 9), enemy(THORN, 14.4, 17), enemy(WITCH, 29.5, 8, { flags: EntFlag.Elite }), thing('fk_brazier', 11, 12.5, { flags: EntFlag.Active })],
    cues: [{ at: 1.2, ev: { t: 'telegraph', id: 2, shape: { k: 'rect', len: 7, width: 1.5 }, x: 27, y: 12, dir: 2.9, dur: 1.2, hostile: true } }, { at: 1.1, ev: { t: 'telegraph', id: 3, shape: { k: 'circle', r: 2 }, x: 30, y: 16.5, dir: 0, dur: 1.4, hostile: true } }],
  },
  status: {
    ents: [
      enemy(WOLF, 11, 9, { status: ['mark'] }), enemy(WOLF, 15, 9, { status: ['vulnerable', 'root'] }), enemy(WOLF, 19, 9, { status: ['silence', 'thorns', 'barrier', 'slow'] }), enemy(WOLF, 23.5, 9, { status: ['wet'] }), enemy(WOLF, 28, 9, { status: ['might', 'haste', 'unstoppable'] }),
      enemy(THORN, 11, 15.5, { status: ['blind', 'sanded'] }), enemy(THORN, 15, 15.5, { flags: EntFlag.WeakBack }), enemy(WOLF, 25, 15.8, { flags: EntFlag.WeakBack | EntFlag.Elite, face: 0 }), enemy(WITCH, 29, 15.5, { flags: EntFlag.Exposed | EntFlag.Elite }),
    ],
  },
  armour: { ents: [enemy(WITCH, 12, 10, { flags: EntFlag.Shielded, shield: 0.5 }), enemy(WITCH, 17, 10, { flags: EntFlag.Invulnerable }), enemy(WITCH, 23, 10, { flags: EntFlag.Shielded | EntFlag.Reflecting | EntFlag.Elite }), enemy(WITCH, 28, 10), enemy(WITCH, 13, 17, { flags: EntFlag.AltForm }), enemy(THORN, 28, 16.5, { flags: EntFlag.Highlight })] },
  phantoms: {
    ents: [enemy(WITCH, 12, 10), enemy(WITCH, 16, 10, { flags: EntFlag.Illusion }), enemy(WITCH, 20, 10, { flags: EntFlag.Illusion | EntFlag.Ghost | EntFlag.Invulnerable }), enemy(WOLF, 25, 10), enemy(WOLF, 29, 10, { flags: EntFlag.Illusion | EntFlag.Ghost }), { kind: EntKind.Zone, id: 'trap', x: 13, y: 16.5, extra: 255, scale: 1.4, flags: EntFlag.Hostile }, { kind: EntKind.Zone, id: 'trap', x: 27, y: 16.5, extra: 255, scale: 1.4, flags: EntFlag.Hostile, tick: (e, t) => void (e.flags = EntFlag.Hostile | (t > 0.6 ? EntFlag.Active : 0)) }],
  },
  lamps: {
    region: 'frostkrone',
    ents: [thing('fk_brazier', 11.5, 11, { flags: EntFlag.Active }), thing('fk_brazier', 18, 9), thing('fk_brazier', 21.5, 9, { flags: EntFlag.Locked }), thing('fi_lantern', 28.5, 11, { flags: EntFlag.Active }), thing('fi_lantern', 24.5, 17, { flags: EntFlag.Locked }), thing('plate', 14, 17.5, { flags: EntFlag.Active, extra: 170 }), thing('lever', 17.4, 17.5, { flags: EntFlag.Active, extra: 40 })],
  },
  court: { cues: [...court(), { at: 6.4, ev: { t: 'env', change: 'lk_ewige_audienz_ende' } }] },
  seal: {
    ents: [enemy('boss_waldhueter', CX, 9.5, { flags: EntFlag.Boss | EntFlag.Shielded | EntFlag.Invulnerable }), thing('plate', 12, 16, { flags: EntFlag.Highlight, extra: 90 }), thing('plate', 28, 16, { flags: EntFlag.Highlight | EntFlag.Active, extra: 90 })],
    cues: [{ at: 0.3, ev: { t: 'vfx', fx: 'shield_holy_seal', x: CX, y: 9.5, scale: 6, ent: 3 } }, fx('soul_echo', 28, 16, 0.4, { dur: 5 })],
  },
  bond: { ents: [enemy(WITCH, 20, 8)] },
  omen: {
    ents: [enemy('boss_waldhueter', CX, 7.5, { flags: EntFlag.Boss })],
    cues: [[12, 15], [17, 18], [25, 17], [29, 11]].flatMap(([x = 0, y = 0], i): Cue[] => [
      fx(['omen_nature', 'omen_fire', 'omen_frost', 'omen_shadow'][i] as string, x, y, 0.5, { scale: 2.4, dur: 2, ent: 3 }, 3),
      { at: 0.5, every: 3, ev: { t: 'telegraph', id: 20 + i, shape: { k: 'circle', r: 2.4 }, x, y, dir: 0, dur: 2, hostile: true, style: 'hazard' } },
    ]),
  },
  tide: { region: 'versunkenes_reich', low: [10, 8, 21, 11], hazards: [rect('hz_flood', CX, CY, 0, 0)], cues: [hz(1, 'warn', 0.4, 3)] },
  traps: { region: 'vergessene_wueste', hazards: [circle('hz_hidden_trap', 14, 11, 0.8), circle('hz_hidden_trap_blade', 18, 10, 0.8), circle('hz_hidden_trap_floor', 23, 11, 0.8), circle('hz_hidden_trap', 26, 15, 0.8)] },
  hits: {
    ents: [enemy(WOLF, 13, 10), enemy(WOLF, 20, 10), enemy(WOLF, 27, 10)],
    cues: [fx('hit_physical', 13, 10, 0.8, { dir: 0.3 }, 0.9), fx('weak_hit', 20, 10, 0.8, { dir: 2.6, scale: 0.7 }, 0.9), fx('chain_break', 27, 13.5, 0.8, { dir: 0, scale: 1 }, 0.9), fx('ab_chain_snap', 12, 16.5, 0.8, { dir: 0.8, scale: 4 }, 0.9), { at: 0.8, every: 0.9, ev: { t: 'vfx', fx: 'soul_link', x: 17, y: 17, x2: 24, y2: 16 } }],
  },
};
export const BOARD_IDS = Object.keys(BOARDS);

export class SignalBoard {
  readonly frame: FrameView = createFrame();
  readonly events: SimEvent[] = [];
  readonly layout: RoomLayout;
  readonly focus: [number, number] = [CX, CY];
  private time = 0;
  private readonly cues: Cue[];
  private readonly live: { e: ViewEntity; tick?: (e: ViewEntity, t: number) => void }[] = [];

  constructor(q: URLSearchParams) {
    const b = BOARDS[q.get('board') ?? 'hazards'] ?? (BOARDS.plain as Board);
    const tiles = new Uint8Array(W * H).fill(Tile.Floor);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (x < 3 || y < 3 || x >= W - 3 || y >= H - 3) tiles[y * W + x] = Tile.Wall;
    const low = b.low;
    if (low) for (let y = 0; y < low[3]; y++) tiles.fill(Tile.FloorAlt, (low[1] + y) * W + low[0], (low[1] + y) * W + low[0] + low[2]);
    const scene = (q.get('region') ?? b.region ?? 'fluesterwald') as RoomLayout['scene'];
    const theme = q.get('theme') ?? DB.regions.find(scene)?.themes?.[0] ?? 'default';
    this.layout = {
      roomId: 1, scene, roomType: 'combat', theme, seed: 11, w: W, h: H, tiles, props: [], lights: [], spawns: [{ x: 18, y: 14 }, { x: 22, y: 14 }],
      hazards: (b.hazards ?? []).map((h, i) => ({ ...h, id: i + 1 })), weather: q.get('weather') ?? b.weather ?? 'none', darkness: Number(q.get('darkness') ?? b.darkness ?? 0), tags: { center: { x: CX, y: CY } },
    };
    for (const past of (q.get('past') ?? '').split(',').filter(Boolean)) {
      const [hold, change = hold] = past.split(':') as [string, string?];
      if (change.startsWith('darkness_')) this.layout.darkness = this.layout.limitedSight = Number(change.slice(9)) / 100;
      else (this.layout.holds ??= []).push({ key: hold, change });
    }
    this.cues = [...(b.cues ?? [])];
    (q.get('env') ?? '').split(',').filter(Boolean).forEach((change, i) => this.cues.push({ at: 0.4 + i * 0.6, ev: { t: 'env', change } }));
    const spread = Number(q.get('apart') ?? 2);
    this.add({ kind: EntKind.Player, id: 'vernichter', x: CX - spread, y: 13.4, face: -40, hp: 1 });
    this.add({ kind: EntKind.Player, id: 'arkanistin', x: CX + spread, y: 13.8, face: -140, hp: 1, extra: 1 });
    this.frame.localEnt = 1;
    this.frame.partnerEnt = 2;
    for (const e of b.ents ?? []) this.add(e);
    this.frame.count = this.frame.ents.length;
  }

  private add(a: Ent): void {
    const reg = a.kind === EntKind.Player ? DB.classes : a.kind === EntKind.Enemy ? DB.enemies : a.kind === EntKind.Zone ? DB.zones : DB.interactables;
    const e = createViewEntity();
    let id = a.id;
    if (a.kind === EntKind.Zone && !DB.zones.has(id)) id = DB.zones.all().find((z) => z.trap && z.visual.startsWith('trap'))?.id ?? id;
    e.id = this.frame.ents.length + 1;
    e.kind = a.kind as ViewEntity['kind'];
    e.def = reg.has(id) ? reg.index(id) : 0;
    e.x = a.x;
    e.y = a.y;
    e.facing = ((a.face ?? 90) * Math.PI) / 180;
    e.maxHp = 100;
    e.hp = 100 * (a.hp ?? 1);
    e.shield = 100 * (a.shield ?? 0);
    e.flags = a.flags ?? 0;
    for (const s of a.status ?? []) e.status |= statusBit(s);
    e.scale = a.scale ?? 1;
    e.extra = a.extra ?? 0;
    e.isNew = true;
    this.frame.ents.push(e);
    this.live.push({ e, tick: a.tick });
  }

  step(dt: number): void {
    this.time += dt;
    this.frame.time = this.frame.simTime = this.time;
    for (const l of this.live) {
      if (this.time > dt * 1.5) l.e.isNew = false;
      l.tick?.(l.e, this.time);
    }
    for (const c of this.cues) {
      if (c.at < 0 || this.time < c.at) continue;
      this.events.push(c.ev);
      c.at = c.every ? c.at + c.every : -1;
    }
  }
}
