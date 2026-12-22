/**
 * Harness scene 'stage': hand-composed, fully deterministic moments for look-dev screenshots. A stage is a list of
 * actors with a pose at the "shutter time" plus SimEvents fired a fixed time before it, so effects, telegraphs and
 * damage numbers are caught mid-flight. Presentation test data only; no game rules.
 */
import { DB } from '../../data/registry';
import { ANIM_IDS } from '../../data/types';
import type { AnimId } from '../../data/types';
import { EntFlag, EntKind, PickupKind } from '../../sim/api';
import type { RoomLayout, SimEvent } from '../../sim/api';
import type { FrameView, ViewEntity } from '../api';
import { createFrame, createViewEntity } from './fakeSim';
import { buildShowcaseLayout } from './showcaseLayout';

type Kind = 'player' | 'enemy' | 'projectile' | 'zone' | 'pickup' | 'interactable' | 'prop';

interface Actor {
  kind: Kind;
  id: string;
  x: number;
  y: number;
  /** Facing in degrees (0 = right, 90 = towards the camera). */
  face?: number;
  anim?: AnimId;
  /** Seconds into the action clip at the shutter time. */
  at?: number;
  /** Wind-up duration (animDur). */
  dur?: number;
  /** Ground speed along the facing direction (locomotion blend). */
  speed?: number;
  hp?: number;
  flags?: number;
  status?: number;
  scale?: number;
  extra?: number;
  z?: number;
}

interface Cue {
  /** Seconds before the shutter time. */
  before: number;
  ev: SimEvent;
}

interface StageDef {
  theme: string;
  focus: [number, number];
  zoom?: number;
  actors: Actor[];
  cues?: Cue[];
}

const E = EntFlag;
const statics: Actor[] = [
  { kind: 'interactable', id: 'exit_portal', x: 22, y: 4.6, flags: E.Active },
  { kind: 'interactable', id: 'shrine', x: 9.4, y: 8.2, flags: E.Active },
  { kind: 'interactable', id: 'chest', x: 35.2, y: 19.6, flags: E.Active, face: 120 },
  { kind: 'interactable', id: 'rune_stone', x: 28.6, y: 9.4, face: 80 },
  { kind: 'prop', id: 'crate', x: 11.6, y: 16.9, face: 70 },
  { kind: 'prop', id: 'crate', x: 12.7, y: 17.7, face: 100 },
  { kind: 'prop', id: 'urn', x: 27.4, y: 10.3 },
  { kind: 'prop', id: 'urn', x: 16.6, y: 8.9 },
  { kind: 'prop', id: 'fw_sporepod', x: 30.6, y: 17.4 },
];

const STAGES: Record<string, StageDef> = {
  calm: {
    theme: 'lichtung',
    focus: [21.6, 13.2],
    actors: [
      ...statics,
      { kind: 'player', id: 'vernichter', x: 20.2, y: 14.6, face: -62, speed: 0 },
      { kind: 'player', id: 'arkanistin', x: 22.9, y: 15.0, face: -112, speed: 0 },
      { kind: 'pickup', id: 'Gold', x: 24.6, y: 12.7 },
      { kind: 'pickup', id: 'Gold', x: 25.1, y: 13.1 },
      { kind: 'pickup', id: 'SoulOrb', x: 18.2, y: 11.6 },
    ],
  },
  fight: {
    theme: 'lichtung',
    focus: [21.8, 13.6],
    actors: [
      ...statics,
      { kind: 'player', id: 'vernichter', x: 19.7, y: 14.2, face: -16, anim: 'attack_heavy', at: 0.56, dur: 0.5 },
      { kind: 'player', id: 'arkanistin', x: 25.2, y: 16.7, face: -146, anim: 'cast2', at: 0.4, dur: 0.34 },
      { kind: 'enemy', id: 'fw_dornling', x: 22.5, y: 12.7, face: 158, anim: 'hit', at: 0.06, hp: 0.35 },
      { kind: 'enemy', id: 'fw_dornling', x: 22.9, y: 14.6, face: 190, anim: 'hit', at: 0.09, hp: 0.2 },
      { kind: 'enemy', id: 'fw_dornling', x: 17.4, y: 11.9, face: 40, anim: 'attack1', at: 0.14, dur: 0.24, hp: 0.8 },
      { kind: 'enemy', id: 'fw_dornling', x: 16.6, y: 14.4, face: 0, speed: 3.6 },
      { kind: 'enemy', id: 'fw_dornling', x: 17.6, y: 16.7, face: -36, speed: 3.9 },
      { kind: 'enemy', id: 'fw_dornling', x: 27.9, y: 14.5, face: 140, speed: 3.6, hp: 0.6 },
      { kind: 'enemy', id: 'fw_dornling', x: 28.4, y: 16.4, face: 178, anim: 'attack2', at: 0.12, dur: 0.24 },
      { kind: 'enemy', id: 'fw_moderwolf', x: 14.1, y: 13.0, face: 14, anim: 'leap', at: 0.2, dur: 0.55, z: 0 },
      { kind: 'enemy', id: 'fw_moderwolf', x: 24.4, y: 9.8, face: 118, speed: 5.2, status: 0, hp: 0.7 },
      { kind: 'enemy', id: 'fw_nebelhexe', x: 29.6, y: 11.2, face: 140, anim: 'cast_ground', at: 0.5, dur: 0.9, flags: E.Elite, extra: 1, hp: 0.86, scale: 1.12 },
      { kind: 'enemy', id: 'fw_nebelhexe', x: 15.4, y: 9.7, face: 50, anim: 'cast1', at: 0.2, dur: 0.5 },
      { kind: 'projectile', id: 'hx_bolt', x: 17.6, y: 10.6, face: 42, speed: 12, flags: E.Hostile },
      { kind: 'projectile', id: 'ar_shard', x: 21.4, y: 14.05, face: -146, speed: 18 },
      { kind: 'pickup', id: 'Gold', x: 24.0, y: 12.4 },
      { kind: 'pickup', id: 'HealthOrb', x: 26.9, y: 18.0 },
    ],
    cues: [
      { before: 0.55, ev: { t: 'telegraph', id: 1, shape: { k: 'circle', r: 2.3 }, x: 24.9, y: 16.9, dir: 0, dur: 0.95, hostile: true } },
      { before: 0.3, ev: { t: 'telegraph', id: 2, shape: { k: 'rect', width: 1.5, len: 5.2 }, x: 14.4, y: 13.05, dir: 0.18, dur: 0.6, hostile: true } },
      { before: 0.14, ev: { t: 'vfx', fx: 'explosion_fire', x: 22.0, y: 13.5, scale: 1.05 } },
      { before: 0.14, ev: { t: 'vfx', fx: 'ground_crack_fire', x: 21.7, y: 13.6, dir: -0.28, scale: 1.2 } },
      { before: 0.12, ev: { t: 'vfx', fx: 'slash_fire', x: 20.0, y: 14.1, dir: -0.28, scale: 1.25 } },
      { before: 0.2, ev: { t: 'vfx', fx: 'nova_frost', x: 27.6, y: 13.9, scale: 1.0 } },
      { before: 0.13, ev: { t: 'damage', target: 3, source: 1, amount: 148, dtype: 'fire', crit: true, kill: false, x: 22.5, y: 12.7 } },
      { before: 0.1, ev: { t: 'damage', target: 4, source: 1, amount: 64, dtype: 'fire', crit: false, kill: false, x: 22.9, y: 14.6 } },
      { before: 0.18, ev: { t: 'damage', target: 8, source: 2, amount: 37, dtype: 'frost', crit: false, kill: false, x: 27.9, y: 14.5 } },
    ],
  },
  lineup: {
    theme: 'lichtung',
    focus: [23.75, 13.5],
    zoom: 1.62,
    actors: [
      ...(['grossschwert', 'kriegshammer', 'doppelaxt'] as const).map((w, i): Actor => ({ kind: 'enemy', id: 'vernichter@' + w, x: 18.6 + i * 2.05, y: 12.35 + (i % 2) * 0.25, face: 74 })),
      ...(['zauberstab', 'runenbuch', 'magierstab'] as const).map((w, i): Actor => ({ kind: 'enemy', id: 'arkanistin@' + w, x: 24.75 + i * 1.95, y: 12.35 + ((i + 1) % 2) * 0.25, face: 104 })),
      { kind: 'enemy', id: 'fw_dornling', x: 20.0, y: 15.35, face: 66 },
      { kind: 'enemy', id: 'fw_moderwolf', x: 23.2, y: 15.3, face: 38 },
      { kind: 'enemy', id: 'fw_nebelhexe', x: 26.9, y: 15.3, face: 108 },
    ],
  },
  solo: {
    theme: 'lichtung',
    focus: [23.6, 13.4],
    zoom: 3.6,
    actors: [],
  },
  boss: {
    theme: 'lichtung',
    focus: [22, 10.2],
    zoom: 0.92,
    actors: [
      { kind: 'enemy', id: 'boss_waldhueter', x: 22, y: 9.4, face: 88, flags: E.Boss },
      { kind: 'player', id: 'vernichter', x: 19.1, y: 14.4, face: -58 },
      { kind: 'player', id: 'arkanistin', x: 25.2, y: 14.7, face: -124 },
    ],
  },
  grove: {
    theme: 'dunkelhain',
    focus: [21.8, 13.4],
    actors: [
      ...statics,
      { kind: 'player', id: 'vernichter', x: 20.4, y: 14.2, face: -20, speed: 3.4 },
      { kind: 'player', id: 'arkanistin', x: 18.0, y: 15.3, face: -24, speed: 3.4 },
      { kind: 'enemy', id: 'fw_nebelhexe', x: 26.2, y: 10.9, face: 140, anim: 'idle' },
      { kind: 'enemy', id: 'fw_moderwolf', x: 28.0, y: 13.4, face: 170, speed: 1.6 },
      { kind: 'enemy', id: 'fw_dornling', x: 24.9, y: 12.9, face: 160 },
    ],
  },
};
export const STAGE_IDS = Object.keys(STAGES);

const KIND: Record<Kind, number> = {
  player: EntKind.Player,
  enemy: EntKind.Enemy,
  projectile: EntKind.Projectile,
  zone: EntKind.Zone,
  pickup: EntKind.Pickup,
  interactable: EntKind.Interactable,
  prop: EntKind.Prop,
};

function defIndex(a: Actor): number {
  switch (a.kind) {
    case 'player':
      return DB.classes.has(a.id) ? DB.classes.index(a.id) : 0;
    case 'enemy':
      return DB.enemies.has(a.id) ? DB.enemies.index(a.id) : 0;
    case 'projectile':
      return DB.projectiles.has(a.id) ? DB.projectiles.index(a.id) : 0;
    case 'zone':
      return DB.zones.has(a.id) ? DB.zones.index(a.id) : 0;
    case 'pickup':
      return PickupKind[a.id as keyof typeof PickupKind] ?? 0;
    case 'interactable':
      return DB.interactables.has(a.id) ? DB.interactables.index(a.id) : 0;
    default:
      return DB.props.has(a.id) ? DB.props.index(a.id) : 0;
  }
}

export class Stage {
  readonly frame: FrameView = createFrame();
  readonly events: SimEvent[] = [];
  readonly layout: RoomLayout;
  readonly focus: [number, number];
  readonly zoom: number;
  /** Shutter time: seconds from the start until the composed moment. */
  readonly shutter = 1.6;
  private time = 0;
  private readonly items: { a: Actor; e: ViewEntity }[] = [];
  private readonly pending: Cue[];

  constructor(name: string, theme?: string | null, zoom?: number, layout?: RoomLayout, model?: string | null, pose?: { anim: AnimId; at: number[]; face: number; speed: number }) {
    let def = STAGES[name] ?? (STAGES.calm as StageDef);
    if (model) {
      // close-up of one or more models side by side
      const at = pose?.at ?? [0];
      const ids = at.length > 1 ? at.map(() => model.split(',')[0] as string) : model.split(',');
      def = { ...def, actors: ids.map((id, i): Actor => ({ kind: 'enemy', id, x: 23.6 + (i - (ids.length - 1) / 2) * 1.9, y: 13.8, face: pose?.face ?? 74, speed: pose?.speed ?? 0, ...(pose && pose.anim !== 'idle' ? { anim: pose.anim, at: Math.max(0.001, at[Math.min(i, at.length - 1)] as number), dur: 0 } : {}) })) };
    }
    this.layout = layout ?? buildShowcaseLayout(theme ?? def.theme);
    this.focus = def.focus;
    this.zoom = zoom ?? def.zoom ?? 1;
    this.pending = [...(def.cues ?? [])].sort((p, q) => q.before - p.before);
    let id = 1;
    // players and enemies first, so cue ids stay easy to write down
    const order = [...def.actors.filter((a) => a.kind === 'player'), ...def.actors.filter((a) => a.kind === 'enemy'), ...def.actors.filter((a) => a.kind !== 'player' && a.kind !== 'enemy')];
    let players = 0;
    for (const a of order) {
      const e = createViewEntity();
      e.id = id++;
      e.kind = KIND[a.kind] as ViewEntity['kind'];
      e.def = defIndex(a);
      e.facing = ((a.face ?? 90) * Math.PI) / 180;
      e.maxHp = 100;
      e.hp = (a.hp ?? 1) * 100;
      e.flags = a.flags ?? 0;
      e.status = a.status ?? 0;
      e.scale = a.scale ?? 1;
      e.extra = a.kind === 'player' ? players++ : (a.extra ?? 0);
      e.isNew = true;
      if (a.kind === 'player') {
        if (this.frame.localEnt === 0) this.frame.localEnt = e.id;
        else this.frame.partnerEnt = e.id;
      }
      this.items.push({ a, e });
      this.frame.ents.push(e);
    }
    this.frame.count = this.frame.ents.length;
    this.place();
  }

  private place(): void {
    const left = this.shutter - this.time;
    for (const { a, e } of this.items) {
      const c = Math.cos(e.facing);
      const s = Math.sin(e.facing);
      const v = a.speed ?? 0;
      e.vx = c * v;
      e.vy = s * v;
      // projectiles travel towards their shutter position; walkers tread on the spot
      const back = a.kind === 'projectile' ? Math.max(0, left) * v : 0;
      e.x = a.x - c * back;
      e.y = a.y - s * back;
      e.z = a.z ?? 0;
      if (a.anim && a.at !== undefined) {
        const t = a.at - left;
        const on = t >= 0;
        e.anim = on ? ANIM_IDS.indexOf(a.anim) : 0;
        e.animSeq = on ? 1 : 0;
        e.animDur = on ? (a.dur ?? 0) : 0;
        e.animTime = on ? t : 0;
      }
    }
  }

  step(dt: number): void {
    this.time += dt;
    this.frame.time = this.time;
    this.frame.removed.length = 0;
    for (const it of this.items) if (this.time > dt * 1.5) it.e.isNew = false;
    while (this.pending.length > 0 && this.time >= this.shutter - (this.pending[0] as Cue).before) this.events.push((this.pending.shift() as Cue).ev);
    this.place();
  }
}
