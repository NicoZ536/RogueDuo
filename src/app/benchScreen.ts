/**
 * The screen of the performance test: brings the parked game canvas to the front, so that the device really has to
 * present every frame, and shows the progress with a cancel button on top of it.
 */
import type { BenchInvalidReason } from '../perf/benchScore';
import { button, h } from '../ui';

/** Expected end of a performance test without a result; the message is written for the player. */
export class BenchmarkNotice extends Error {
  override name = 'BenchmarkNotice';
}

const REASONS: Partial<Record<BenchInvalidReason, string>> = {
  hidden: 'Der Leistungstest wurde unterbrochen, weil die App im Hintergrund war. Bitte starte ihn erneut.',
  throttled: 'Das Gerät hat während des Tests keine Bilder mehr gezeigt. Bitte starte ihn erneut.',
  suspended: 'Das Gerät brauchte für einzelne Bilder über eine Sekunde. Wähle die Stufe „Niedrig“ oder schließe andere Apps und teste erneut.',
  too_few_frames: 'Das Gerät hat zu wenige Bilder für ein Ergebnis gezeigt. Wähle die Stufe „Niedrig“ oder teste erneut.',
  context_lost: 'Die Grafik wurde während des Tests neu gestartet. Bitte starte ihn erneut.',
};

/** What to tell the player about a run without a valid result. */
export function benchmarkNotice(reason: BenchInvalidReason): BenchmarkNotice {
  return new BenchmarkNotice(REASONS[reason] ?? 'Der Leistungstest konnte nicht abgeschlossen werden. Bitte starte ihn erneut.');
}

export interface BenchScreen {
  progress(fraction: number, label: string): void;
  close(): void;
}

/** `park` holds the game canvas while no game is on screen. */
export function openBenchScreen(park: HTMLElement, onCancel: () => void): BenchScreen {
  const parkCss = park.style.cssText;
  park.style.visibility = 'visible';
  park.style.zIndex = '90';
  park.style.background = '#0b0910'; // covers the menu until the first frame

  const label = h('span', 'Leistungstest wird vorbereitet …');
  const percent = h('span', '0 %');
  const fill = h('div');
  fill.style.cssText = 'height:100%;width:100%;transform-origin:left;transform:scaleX(0);background:var(--rd-gold, #d8b25a)';
  const track = h('div', fill);
  track.style.cssText = 'height:6px;margin:8px 0 12px;border-radius:3px;overflow:hidden;background:rgba(255,255,255,.18)';
  const line = h('div', label, percent);
  line.style.cssText = 'display:flex;justify-content:space-between;gap:16px;font-variant-numeric:tabular-nums';
  const card = h('div', line, track, button({ label: 'Abbrechen', size: 'sm', onClick: onCancel }));
  card.setAttribute('role', 'status');
  card.style.cssText =
    'position:absolute;left:50%;bottom:calc(16px + env(safe-area-inset-bottom));transform:translateX(-50%);width:min(420px,80vw);' +
    'box-sizing:border-box;padding:12px 16px;border-radius:10px;background:rgba(12,10,18,.86);color:#f1e8d6;text-align:center';
  const layer = h('div.rd-root', card);
  layer.style.cssText = 'position:fixed;inset:0;z-index:91;background:none;pointer-events:auto';
  document.body.appendChild(layer);

  let closed = false;
  return {
    progress(fraction, text) {
      const f = Math.min(1, Math.max(0, fraction));
      label.textContent = text;
      percent.textContent = `${Math.round(f * 100)} %`;
      fill.style.transform = `scaleX(${f})`;
    },
    close() {
      if (closed) return;
      closed = true;
      layer.remove();
      park.style.cssText = parkCss;
    },
  };
}
