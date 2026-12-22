/** The performance test as the player meets it: messages, the report of the last run and the offer in the main menu. */
import type { AppContext } from '@/app/api';
import type { GraphicsPreset, Settings } from '@/save/schema';
import { fmtInt } from '../core/format';

export const PRESET_NAMES: Record<GraphicsPreset, string> = { low: 'Niedrig', medium: 'Mittel', high: 'Hoch', ultra: 'Ultra', auto: 'Automatisch' };

/** Entry in settings.gameplay.hints once the player declined the offer in the main menu. */
const DECLINED = 'offer:device_test';

let lastReport: string | null = null;

/** Full report of the last successful test since the app was started. */
export function deviceTestReport(): string | null {
  return lastReport;
}

/** 'Automatisch' has nothing to go by yet and the player was not asked before. */
export function shouldOfferDeviceTest(s: Settings): boolean {
  return s.graphics.preset === 'auto' && s.graphics.autoPreset === null && !s.gameplay.hints.includes(DECLINED);
}

export function declineDeviceTest(ctx: AppContext): void {
  ctx.profile.updateSettings((s) => {
    if (!s.gameplay.hints.includes(DECLINED)) s.gameplay.hints.push(DECLINED);
  });
}

/** Runs the test and tells the player how it ended. `gone`: the screen that started it was left. */
export async function runDeviceTest(ctx: AppContext, gone: () => boolean): Promise<void> {
  try {
    const r = await ctx.runBenchmark();
    lastReport = r.report ?? null;
    if (gone()) return;
    ctx.toast(`Leistungstest: ${fmtInt(r.score)} Punkte – empfohlen: ${PRESET_NAMES[r.preset as GraphicsPreset] ?? r.preset}`, 'good');
  } catch (err) {
    // the app explains expected endings itself (cancelled, app in the background, device too slow)
    const notice = err instanceof Error && err.name === 'BenchmarkNotice' ? err.message : null;
    if (!notice) console.error('[device test] failed', err);
    if (!gone()) ctx.toast(notice ?? 'Der Leistungstest konnte nicht abgeschlossen werden.', notice ? 'info' : 'bad');
  }
}
