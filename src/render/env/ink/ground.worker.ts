/** Paints a room's ground on an OffscreenCanvas, off the main thread (client: groundWorker.ts). */
import { drainSteps } from '../../core/steps';
import { paintGroundSteps } from '../inkGround';
import type { GroundJob, GroundReply } from './groundWorker';

const scope = self as unknown as { onmessage: ((e: MessageEvent<GroundJob>) => void) | null; postMessage(m: GroundReply, transfer: Transferable[]): void };

scope.onmessage = (e) => {
  const { id, layout, style, props, opts } = e.data;
  const reply: GroundReply = { id, art: null };
  const transfer: Transferable[] = [];
  try {
    const art = drainSteps(paintGroundSteps(layout, style, props, { ...opts, flushEvery: 0 }));
    if (art) {
      const { width, height } = art.color;
      const ctx = art.color.getContext('2d') as OffscreenCanvasRenderingContext2D;
      const pixels = ctx.getImageData(0, 0, width, height).data;
      reply.art = { pixels, width, height, light: art.light, lightW: art.lightW, lightH: art.lightH };
      transfer.push(pixels.buffer, art.light.buffer);
      art.color.width = 0;
      art.color.height = 0;
    }
  } catch {
    reply.art = null; // the client paints on the main thread instead
  }
  scope.postMessage(reply, transfer);
};
