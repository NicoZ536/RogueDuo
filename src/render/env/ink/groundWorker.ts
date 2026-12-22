/**
 * Ground painting off the main thread, with the stepped painter as fallback.
 *
 * The painter (inkGround.ts) is the biggest part of building a room and needs nothing but a 2D canvas, so it runs in
 * a worker with an OffscreenCanvas wherever that exists (Chrome, Firefox, Safari ≥ 16.4). Everywhere else — and when
 * the worker cannot start or fails — the same generator runs on the main thread in small steps. It is
 * the same code with the same random numbers: the drawings differ at most in the anti-aliasing of single pixels.
 */
import type { RoomLayout } from '../../../sim/api';
import type { Steps } from '../../core/steps';
import type { Ctx } from '../ground/strokes';
import { paintGroundSteps } from '../inkGround';
import type { GroundProp, GroundStyle, PaintOptions } from '../inkGround';

export interface GroundJob {
  id: number;
  layout: RoomLayout;
  style: GroundStyle;
  props: readonly GroundProp[];
  opts: PaintOptions;
}

/** The finished drawing as plain pixels (sRGB, opaque). */
export interface PaintedGround {
  pixels: Uint8ClampedArray<ArrayBuffer>;
  width: number;
  height: number;
  light: Uint8Array;
  lightW: number;
  lightH: number;
}

export interface GroundReply {
  id: number;
  art: PaintedGround | null;
}

let worker: Worker | null = null;
let unavailable = typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined';
let nextId = 1;
/** Replies by job id; a missing worker answers every open job with null. */
const open = new Map<number, (art: PaintedGround | null) => void>();

function giveUp(): void {
  unavailable = true;
  worker?.terminate();
  worker = null;
  const waiting = [...open.values()];
  open.clear();
  for (const cb of waiting) cb(null);
}

function getWorker(): Worker | null {
  if (unavailable) return null;
  if (worker) return worker;
  try {
    // Safari 16.4 – 17 has OffscreenCanvas, but some versions without a 2D context
    if (!new OffscreenCanvas(1, 1).getContext('2d')) throw new Error('no 2d context');
    worker = new Worker(new URL('./ground.worker.ts', import.meta.url), { type: 'module', name: 'rde-ground' });
    worker.onmessage = (e: MessageEvent<GroundReply>) => {
      const cb = open.get(e.data.id);
      open.delete(e.data.id);
      cb?.(e.data.art);
    };
    worker.onerror = (e) => {
      e.preventDefault();
      giveUp();
    };
  } catch {
    giveUp();
  }
  return worker;
}

/** Tests and tools: force the main thread painter. */
export function disableGroundWorker(): void {
  giveUp();
}

/** A drawing under way. */
export interface GroundTicket {
  /** Wait for the pixels (null: no canvas on this host). */
  finish(): Steps<PaintedGround | null>;
  /** Not needed any more. */
  abandon(): void;
}

/**
 * Start painting. With `background` the worker begins right away while the caller goes on building geometry;
 * without it (synchronous builds) everything happens in finish().
 */
export function requestGround(layout: RoomLayout, style: GroundStyle, props: readonly GroundProp[], opts: PaintOptions, background: boolean): GroundTicket {
  const w = background ? getWorker() : null;
  const id = nextId++;
  let state: 'waiting' | 'done' = 'waiting';
  let art: PaintedGround | null = null;
  if (w) {
    open.set(id, (a) => {
      state = 'done';
      art = a;
    });
    try {
      w.postMessage({ id, layout, style, props, opts } satisfies GroundJob);
    } catch {
      giveUp();
    }
  }
  return {
    *finish(): Steps<PaintedGround | null> {
      if (w) while (state === 'waiting') yield 'wait';
      return art ?? (yield* paintHere(layout, style, props, opts));
    },
    abandon(): void {
      if (!open.delete(id)) return;
      // a superseded room must not make the next one wait for its floor
      worker?.terminate();
      worker = null;
      for (const cb of open.values()) cb(null);
      open.clear();
    },
  };
}

/** Main thread painter: small steps, then the pixels in bands. */
function* paintHere(layout: RoomLayout, style: GroundStyle, props: readonly GroundProp[], opts: PaintOptions): Steps<PaintedGround | null> {
  const art = yield* paintGroundSteps(layout, style, props, opts);
  if (!art) return null;
  const { width, height } = art.color;
  const ctx = art.color.getContext('2d') as Ctx;
  const pixels = new Uint8ClampedArray(width * height * 4);
  const rows = Math.max(1, Math.floor(220_000 / width));
  for (let y = 0; y < height; y += rows) {
    pixels.set(ctx.getImageData(0, y, width, Math.min(rows, height - y)).data, y * width * 4);
    yield;
  }
  // phones cap the total canvas memory and collect late: hand it back right away
  art.color.width = 0;
  art.color.height = 0;
  return { pixels, width, height, light: art.light, lightW: art.lightW, lightH: art.lightH };
}
