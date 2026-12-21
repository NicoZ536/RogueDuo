/**
 * Harness scene 'gallery': every registered model recipe (plus one stand-in per archetype for the fallback path)
 * on a turntable grid, all playing the selected animation. `phase` freezes the action at a fraction of its
 * duration for deterministic pose screenshots.
 */
import { DB } from '../../data/registry';
import { ANIM_IDS } from '../../data/types';
import type { AnimId } from '../../data/types';
import { CLASS_WEAPONS } from '../../shared/ids';
import type { ClassId } from '../../shared/ids';
import { EntKind, Tile } from '../../sim/api';
import type { RoomLayout } from '../../sim/api';
import type { FrameView, ViewEntity } from '../api';
import { getClipSrc } from '../anim/clipsets';
import { getModel, listModelIds } from '../models';
import { FALLBACK_SHOWCASE } from './fixtures';
import { createFrame, createViewEntity } from './fakeSim';

export interface GalleryOptions {
  /** Show only this model id (close-up), or a comma separated list of ids. */
  model: string | null;
  anim: AnimId;
  /** 0..1 freeze position inside the action clip, or null to loop. */
  phase: number | null;
  spin: boolean;
  /** Facing in degrees (sim angle; 90 = towards the camera). */
  facing: number;
  scene: string;
  /** EntFlag bits / status mask applied to every entity (material state checks). */
  flags: number;
  status: number;
}

const SPACING_X = 3.4;
const SPACING_Y = 3.6;

export function galleryModelIds(): string[] {
  const authored = listModelIds().filter((id) => !CLASS_WEAPONS[id as ClassId]);
  const out: string[] = [];
  for (const id of authored) if (!out.includes(id)) out.push(id);
  for (const f of FALLBACK_SHOWCASE) if (!out.includes(f.id)) out.push(f.id);
  return out.filter((id) => DB.enemies.has(id));
}

export class Gallery {
  readonly frame: FrameView = createFrame();
  readonly layout: RoomLayout;
  readonly centerX: number;
  readonly centerY: number;
  readonly cols: number;
  readonly rows: number;
  private readonly items: { ent: ViewEntity; dur: number; impact: number; loop: boolean; t: number }[] = [];
  private time = 0;

  constructor(private readonly opts: GalleryOptions) {
    const ids = opts.model ? opts.model.split(',').filter(Boolean) : galleryModelIds();
    const n = Math.max(1, ids.length);
    this.cols = Math.min(n, Math.max(1, Math.ceil(Math.sqrt(n * 2.4))));
    this.rows = Math.ceil(n / this.cols);
    const w = Math.max(16, Math.ceil(this.cols * SPACING_X + 8));
    const h = Math.max(12, Math.ceil(this.rows * SPACING_Y + 7));
    const tiles = new Uint8Array(w * h).fill(Tile.Floor);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if ((x + y) % 2 === 0 && x % 2 === 0) tiles[y * w + x] = Tile.FloorAlt;
    this.layout = {
      roomId: 2,
      scene: opts.scene as RoomLayout['scene'],
      roomType: 'start',
      theme: 'gallery',
      seed: 1,
      w,
      h,
      tiles,
      props: [],
      hazards: [],
      lights: [],
      spawns: [{ x: w / 2, y: h / 2 }],
      weather: 'none',
      darkness: 0,
      tags: {},
    };
    this.centerX = w / 2;
    this.centerY = h / 2;
    this.frame.roomId = 2;
    const animIndex = Math.max(0, ANIM_IDS.indexOf(opts.anim));
    let id = 1;
    ids.forEach((modelId, i) => {
      const col = i % this.cols;
      const row = Math.floor(i / this.cols);
      const ent = createViewEntity();
      ent.id = id++;
      ent.kind = EntKind.Enemy;
      ent.def = DB.enemies.has(modelId) ? DB.enemies.index(modelId) : 0;
      ent.x = this.centerX + (col - (this.cols - 1) / 2) * SPACING_X;
      ent.y = this.centerY + (row - (this.rows - 1) / 2) * SPACING_Y + 0.6;
      ent.hp = ent.maxHp = 100;
      ent.facing = (opts.facing * Math.PI) / 180;
      ent.anim = animIndex;
      ent.flags = opts.flags;
      ent.status = opts.status;
      ent.extra = 1;
      ent.hp = opts.flags ? 62 : 100;
      ent.isNew = true;
      // clip timing for the loop (resolved through the same registry the renderer uses)
      const tpl = getModel(DB.enemies.byIndex(ent.def)?.model ?? modelId);
      const clip = getClipSrc(tpl.recipe.anim?.set ?? tpl.recipe.archetype, opts.anim);
      this.items.push({ ent, dur: clip.dur, impact: clip.impact ?? clip.dur * 0.4, loop: !!clip.loop || !!clip.hold, t: i * 0.13 });
      this.frame.ents.push(ent);
    });
    this.frame.count = this.frame.ents.length;
  }

  /** World width / height the grid needs (for camera framing). */
  get extent(): { w: number; h: number } {
    return { w: this.cols * SPACING_X + 1.5, h: this.rows * SPACING_Y + 2.2 };
  }

  step(dt: number): void {
    this.time += dt;
    this.frame.time = this.time;
    this.frame.removed.length = 0;
    const o = this.opts;
    const loco = o.anim === 'idle' || o.anim === 'walk' || o.anim === 'run';
    for (const it of this.items) {
      const e = it.ent;
      if (this.time > 0.05) e.isNew = false;
      if (o.spin) e.facing = (o.facing * Math.PI) / 180 + this.time * 0.6;
      if (loco) {
        // treadmill: velocity without displacement drives the locomotion blend
        const speed = o.anim === 'walk' ? 1.5 : o.anim === 'run' ? 5 : 0;
        e.vx = Math.cos(e.facing) * speed;
        e.vy = Math.sin(e.facing) * speed;
        e.anim = 0;
        continue;
      }
      e.vx = 0;
      e.vy = 0;
      e.animDur = 0;
      if (o.phase !== null) {
        e.animTime = o.phase * it.dur;
        continue;
      }
      it.t += dt;
      const period = it.loop ? Infinity : it.dur + 0.7;
      if (it.t > period) {
        it.t = 0;
        e.animSeq = (e.animSeq + 1) & 255;
      }
      e.animTime = it.t;
    }
  }
}
