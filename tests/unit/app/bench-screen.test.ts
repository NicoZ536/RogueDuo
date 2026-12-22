// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { benchmarkNotice, openBenchScreen } from '../../../src/app/benchScreen';

function parked(): HTMLElement {
  const park = document.createElement('div');
  park.style.cssText = 'visibility:hidden;z-index:-1';
  document.body.appendChild(park);
  return park;
}

describe('performance test screen', () => {
  it('shows the canvas while it runs and parks it again afterwards', () => {
    const park = parked();
    const before = park.style.cssText;
    const screen = openBenchScreen(park, () => {});
    expect(park.style.visibility).toBe('visible');
    expect(Number(park.style.zIndex)).toBeGreaterThan(0);
    screen.progress(0.42, 'Viele Gegner');
    expect(document.body.textContent).toContain('Viele Gegner');
    expect(document.body.textContent).toContain('42 %');
    screen.close();
    screen.close();
    expect(park.style.cssText).toBe(before);
    expect(document.body.textContent).not.toContain('Viele Gegner');
  });

  it('can be cancelled', () => {
    const cancel = vi.fn();
    const screen = openBenchScreen(parked(), cancel);
    const btn = [...document.querySelectorAll('button')].find((b) => b.textContent?.includes('Abbrechen'))!;
    btn.click();
    expect(cancel).toHaveBeenCalledTimes(1);
    screen.close();
  });

  it('names the real reason of a run without a result', () => {
    expect(benchmarkNotice('suspended').message).toContain('über eine Sekunde');
    expect(benchmarkNotice('hidden').message).toContain('Hintergrund');
    expect(benchmarkNotice('not_rendering').message).toContain('konnte nicht abgeschlossen werden');
  });
});
