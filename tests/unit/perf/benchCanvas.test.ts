// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { ensureCanvasVisible, runBenchmark } from '../../../src/perf/benchmark';
import { TEST_CONTENT, createFakeRenderer } from './helpers';

afterEach(() => {
  document.body.innerHTML = '';
});

function parked(style: string): HTMLCanvasElement {
  const park = document.createElement('div');
  park.style.cssText = style;
  const canvas = document.createElement('canvas');
  park.appendChild(canvas);
  document.body.appendChild(park);
  return canvas;
}

describe('ensureCanvasVisible', () => {
  it('leaves a visible canvas alone', () => {
    const canvas = parked('position:fixed');
    const r = ensureCanvasVisible(canvas);
    expect(r.visible).toBe(true);
    expect(canvas.style.visibility).toBe('');
    r.restore();
    expect(canvas.style.visibility).toBe('');
  });

  it('shows a canvas parked in a visibility:hidden container for the run and puts the style back', () => {
    const canvas = parked('position:fixed;visibility:hidden;z-index:-1');
    expect(getComputedStyle(canvas).visibility).toBe('hidden');
    const r = ensureCanvasVisible(canvas);
    expect(r.visible).toBe(true);
    expect(canvas.style.visibility).toBe('visible');
    expect(getComputedStyle(canvas).visibility).toBe('visible');
    r.restore();
    expect(canvas.style.visibility).toBe('');
    // an inline value of the app is preserved
    canvas.style.visibility = 'hidden';
    const again = ensureCanvasVisible(canvas);
    expect(canvas.style.visibility).toBe('visible');
    again.restore();
    expect(canvas.style.visibility).toBe('hidden');
  });

  it('reports canvases it cannot show: display none or detached', () => {
    const none = document.createElement('canvas');
    none.style.display = 'none';
    document.body.appendChild(none);
    expect(ensureCanvasVisible(none).visible).toBe(false);
    expect(ensureCanvasVisible(document.createElement('canvas')).visible).toBe(false);
  });

  it('tolerates missing or stub canvases', () => {
    expect(ensureCanvasVisible(undefined).visible).toBe(true);
    expect(ensureCanvasVisible({ width: 1, height: 1 } as HTMLCanvasElement).visible).toBe(true);
  });
});

describe('runBenchmark with a hidden canvas', () => {
  it('marks the report invalid instead of measuring a canvas that is not displayed', async () => {
    const renderer = createFakeRenderer();
    const canvas = document.createElement('canvas');
    canvas.style.display = 'none';
    document.body.appendChild(canvas);
    (renderer as { canvas: HTMLCanvasElement }).canvas = canvas;
    let t = 0;
    const report = await runBenchmark(renderer, {
      content: TEST_CONTENT,
      timeScale: 0.2,
      env: {
        requestFrame: (cb) => setTimeout(() => cb((t += 8.33)), 0) as unknown as number,
        cancelFrame: (id) => clearTimeout(id),
        now: () => t,
        isHidden: () => false,
        onHidden: () => () => {},
        setTimer: () => 0,
        clearTimer: () => {},
      },
    });
    expect(report.valid).toBe(false);
    expect(report.invalidReason).toBe('canvas_hidden');
    expect(report.device.canvasVisible).toBe(false);
    expect(report.score).toBe(0);
  });
});
