/** Settings tab "Spielstand": backup export / import, reset, storage and persistence info. */
import { button, field, kv, sectionTitle } from '../../core/components';
import { clear, h, type Child } from '../../core/dom';
import { fmtBytes, fmtDate, fmtDuration, fmtInt } from '../../core/format';
import { backupInput, exportBackup } from './backup';
import type { TabContext } from './tabs';

export function saveTab(t: TabContext): Child[] {
  const { ctx, scope, ui } = t;
  const inSession = ctx.game !== null;

  // ── profile + storage info ────────────────────────────────────────────────
  const info = h('div.rd-card.rd-settings__info');
  const storage = { used: -1, quota: -1, persisted: null as boolean | null };
  let lastSaved = ctx.profile.profile.updatedAt;
  const paintInfo = (): void => {
    const p = ctx.profile.profile;
    clear(info);
    info.append(
      kv('Profil', p.name || '–'),
      kv('Erstellt am', fmtDate(p.createdAt)),
      kv('Zuletzt gespeichert', lastSaved ? fmtDate(lastSaved) : 'noch nicht'),
      kv('Spielzeit', fmtDuration(p.playSeconds)),
      kv('Charaktere', fmtInt(Object.keys(p.characters).length)),
      kv('Speicherbelegung', storage.used >= 0 ? (storage.quota > 0 ? `${fmtBytes(storage.used)} von ${fmtBytes(storage.quota)}` : fmtBytes(storage.used)) : 'nicht ermittelbar'),
      kv('Dauerhafter Speicher', storage.persisted === null ? 'nicht ermittelbar' : storage.persisted ? h('span.rd-good', 'zugesichert') : h('span.rd-gold', 'nicht zugesichert')),
    );
  };
  const sm = typeof navigator !== 'undefined' ? navigator.storage : undefined;
  const refreshStorage = async (): Promise<void> => {
    try {
      if (sm && typeof sm.estimate === 'function') {
        const e = await sm.estimate();
        storage.used = e.usage ?? -1;
        storage.quota = e.quota ?? -1;
      }
      if (sm && typeof sm.persisted === 'function') storage.persisted = await sm.persisted();
    } catch {
      // storage manager unavailable (private mode)
    }
    if (!scope.disposed) {
      paintInfo();
      persistRow.hidden = storage.persisted !== false;
    }
  };
  const persistRow = field(
    { label: 'Speicher dauerhaft sichern', hint: 'Bittet den Browser, den Spielstand nicht automatisch zu löschen. Als installierte App wird das meist ohne Rückfrage gewährt.' },
    button({
      label: 'Anfragen',
      size: 'sm',
      icon: 'lock',
      onClick: async () => {
        let ok = false;
        try {
          ok = !!sm && typeof sm.persist === 'function' && (await sm.persist());
        } catch {
          ok = false;
        }
        ctx.toast(ok ? 'Der Speicher ist jetzt dauerhaft zugesichert.' : 'Der Browser hat die Anfrage nicht gewährt. Installiere die App auf dem Home-Bildschirm und exportiere regelmäßig eine Sicherung.', ok ? 'good' : 'info');
        void refreshStorage();
      },
    }),
  );
  persistRow.hidden = true;
  paintInfo();
  void refreshStorage();
  scope.add(
    ctx.profile.on('saved', (e) => {
      lastSaved = e.at;
      paintInfo();
    }),
  );

  // ── export ────────────────────────────────────────────────────────────────
  const exportBtn = button({ label: 'Sicherung exportieren', icon: 'scroll', size: 'sm', onClick: () => void exportBackup(ctx) });

  // ── import ────────────────────────────────────────────────────────────────
  const feedback = h('div.rd-settings__feedback', { role: 'status' });
  const file = backupInput(ctx, {
    gone: () => scope.disposed,
    report: (text, ok) => {
      clear(feedback);
      feedback.append(h('span', { class: ok ? 'rd-good' : 'rd-bad' }, text));
      if (ok) paintInfo();
    },
  });
  const importBtn = button({ label: 'Sicherung importieren', icon: 'journal', size: 'sm', disabled: inSession, onClick: () => file.click() });

  // ── reset ─────────────────────────────────────────────────────────────────
  const resetBtn = button({
    label: 'Spielstand löschen',
    icon: 'trash',
    variant: 'danger',
    size: 'sm',
    disabled: inSession,
    onClick: async () => {
      const first = await ctx.confirm({ title: 'Spielstand löschen?', text: 'Alle Charaktere, Gegenstände, Fortschritte und Einstellungen auf diesem Gerät werden gelöscht.', ok: 'Weiter', danger: true });
      if (!first) return;
      const second = await ctx.confirm({ title: 'Wirklich alles löschen?', text: 'Das kann nicht rückgängig gemacht werden. Ohne exportierte Sicherung ist der Spielstand endgültig verloren.', ok: 'Endgültig löschen', cancel: 'Doch nicht', danger: true });
      if (!second) return;
      try {
        await ctx.profile.reset();
        ctx.toast('Der Spielstand wurde gelöscht.', 'info');
        ui.closeAllPanels();
        ctx.navigate('title');
      } catch (err) {
        console.error('[settings] reset failed', err);
        ctx.toast('Der Spielstand konnte nicht gelöscht werden.', 'bad');
      }
    },
  });

  return [
    sectionTitle('Dieses Gerät'),
    info,
    persistRow,
    sectionTitle('Sicherung'),
    field({ label: 'Exportieren', hint: 'Speichert deinen gesamten Spielstand als .json-Datei – zum Aufbewahren oder für ein anderes Gerät.' }, exportBtn),
    field({ label: 'Importieren', hint: inSession ? 'Während einer laufenden Sitzung nicht möglich.' : 'Prüft die Datei (Format, Prüfsumme, Version) und ersetzt dann den Spielstand.' }, importBtn, file),
    feedback,
    sectionTitle('Gefahrenzone'),
    field({ label: 'Alles zurücksetzen', hint: inSession ? 'Während einer laufenden Sitzung nicht möglich.' : 'Löscht den Spielstand nach doppelter Bestätigung.' }, resetBtn),
  ];
}
