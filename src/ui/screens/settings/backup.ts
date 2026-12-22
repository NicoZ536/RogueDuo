/** Save backups: share / download the profile as a file and read one back (settings, main menu, iOS install hint). */
import type { AppContext } from '@/app/api';
import type { Profile } from '@/save/schema';
import { h } from '../../core/dom';

const MAX_BYTES = 20 * 1024 * 1024;

/** Something was played or chosen here that would be missed after a switch to another storage. */
export function hasProgress(p: Profile): boolean {
  return Object.keys(p.characters).length > 0 || p.playSeconds > 0;
}

export function backupFileName(now = new Date()): string {
  const p = (n: number): string => (n < 10 ? '0' + n : String(n));
  return `rogue-duo-sicherung-${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}.json`;
}

/** Share the backup as a file where the platform can (iOS / Android share sheet), otherwise download it. */
async function deliverBackup(json: string): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const name = backupFileName();
  const nav = navigator as Navigator & { canShare?: (data: ShareData) => boolean; share?: (data: ShareData) => Promise<void> };
  if (typeof File !== 'undefined' && typeof nav.canShare === 'function' && typeof nav.share === 'function') {
    try {
      const file = new File([json], name, { type: 'application/json' });
      if (nav.canShare({ files: [file] })) {
        await nav.share({ files: [file], title: 'ROGUE DUO – ECLIPSE · Sicherung' });
        return 'shared';
      }
    } catch (err) {
      if ((err as DOMException)?.name === 'AbortError') return 'cancelled';
      // fall through to the download
    }
  }
  const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return 'downloaded';
}

/** Export with the messages for the player. */
export async function exportBackup(ctx: AppContext): Promise<void> {
  try {
    await ctx.profile.flush();
    const how = await deliverBackup(ctx.profile.exportBackup());
    if (how === 'downloaded') ctx.toast('Sicherung als Datei gespeichert.', 'good');
    else if (how === 'shared') ctx.toast('Sicherung geteilt.', 'good');
  } catch (err) {
    console.error('[backup] export failed', err);
    ctx.toast('Die Sicherung konnte nicht erstellt werden.', 'bad');
  }
}

export interface ImportOptions {
  /** The place that offers the import was left: stop. */
  gone(): boolean;
  report(text: string, ok: boolean): void;
}

/** File input that checks the chosen backup and restores it; replacing existing progress is confirmed first. */
export function backupInput(ctx: AppContext, opts: ImportOptions): HTMLInputElement {
  const input = h('input', { type: 'file', accept: '.json,application/json', hidden: true, aria: { label: 'Sicherungsdatei auswählen' } });
  input.addEventListener('change', async () => {
    const f = input.files?.[0];
    input.value = '';
    if (!f) return;
    if (f.size > MAX_BYTES) {
      opts.report('Die Datei ist zu groß für eine Sicherung von Rogue Duo.', false);
      return;
    }
    let text: string;
    try {
      text = await f.text();
    } catch {
      opts.report('Die Datei konnte nicht gelesen werden.', false);
      return;
    }
    const ok =
      !hasProgress(ctx.profile.profile) ||
      (await ctx.confirm({
        title: 'Sicherung einspielen?',
        text: `„${f.name}“ ersetzt den aktuellen Spielstand auf diesem Gerät. Das lässt sich nicht rückgängig machen.`,
        ok: 'Einspielen',
        danger: true,
      }));
    if (!ok || opts.gone()) return;
    try {
      const res = await ctx.profile.importBackup(text);
      if (res.ok) {
        ctx.toast('Spielstand wiederhergestellt.', 'good');
        if (!opts.gone()) opts.report('Die Sicherung wurde geprüft und eingespielt.', true);
      } else {
        if (!opts.gone()) opts.report(`Die Sicherung wurde abgelehnt: ${res.error ?? 'Die Datei ist keine gültige Sicherung.'}`, false);
        ctx.audio.play('ui_error');
      }
    } catch (err) {
      console.error('[backup] import failed', err);
      if (!opts.gone()) opts.report('Beim Einspielen ist ein Fehler aufgetreten. Der bisherige Spielstand bleibt erhalten.', false);
    }
  });
  return input;
}
