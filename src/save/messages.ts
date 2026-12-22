/** Player-facing texts of the profile store. */

function formatDate(ms: number): string {
  if (!ms) return 'unbekanntem Zeitpunkt';
  const d = new Date(ms);
  const p = (n: number): string => String(n).padStart(2, '0');
  return `${p(d.getDate())}.${p(d.getMonth() + 1)}.${d.getFullYear()}, ${p(d.getHours())}:${p(d.getMinutes())} Uhr`;
}

export const MSG = {
  localStorage:
    'Der Gerätespeicher (IndexedDB) ist nicht verfügbar. Dein Spielstand wird im einfachen Browserspeicher abgelegt – der Platz ist begrenzt und der Browser kann ihn eher löschen. Exportiere regelmäßig ein Backup in den Einstellungen.',
  /** IndexedDB exists but did not open, and nothing tells whether it holds a save. */
  provisional:
    'Der Gerätespeicher (IndexedDB) antwortet nicht. Falls du hier schon gespielt hast: Dein Spielstand ist nicht gelöscht. Schließe andere Tabs mit dem Spiel und lade die App neu. Bis dahin wird ein vorläufiger Spielstand im einfachen Browserspeicher angelegt.',
  memory:
    'Auf diesem Gerät kann nichts dauerhaft gespeichert werden (z. B. privater Modus oder blockierter Speicher). Dein Fortschritt geht verloren, sobald du die App schließt. Exportiere vorher ein Backup in den Einstellungen.',
  unreachable:
    'Dein Spielstand kann gerade nicht gelesen werden, weil der Gerätespeicher nicht antwortet. Er ist nicht gelöscht und wird nicht überschrieben – bis er wieder lesbar ist, wird nichts gespeichert. Schließe andere Tabs mit dem Spiel und lade die App neu.',
  recovered: (savedAt: number): string => `Der letzte Spielstand war beschädigt. Die vorherige Sicherung vom ${formatDate(savedAt)} wurde geladen – Fortschritt danach fehlt möglicherweise.`,
  lost: 'Der Spielstand und seine Sicherung sind beschädigt und konnten nicht geladen werden. Es wurde ein neues Profil angelegt; die beschädigten Daten bleiben für eine Wiederherstellung aufbewahrt. Falls du ein Backup exportiert hast, kannst du es in den Einstellungen importieren.',
  newer: (v: number | undefined): string =>
    `Der gespeicherte Spielstand stammt aus einer neueren Spielversion (Format ${v ?? '?'}). Er wird nicht verändert. Aktualisiere die App, um weiterzuspielen – bis dahin wird nichts gespeichert.`,
  originalBack: 'Dein ursprünglicher Spielstand ist wieder da und wurde geladen. Der vorläufige Spielstand aus der Zeit der Speicherstörung wird nicht fortgesetzt.',
  otherTab: 'In einem anderen Tab wurde weitergespielt. Der neueste Spielstand wurde geladen. Schließe den anderen Tab, damit du nur an einer Stelle spielst.',
  otherTabReplaced: 'Der Spielstand wurde in einem anderen Tab ersetzt oder gelöscht. Der dort gespeicherte Stand wurde geladen.',
  saveFailed: 'Speichern fehlgeschlagen. Deine letzten Änderungen sind noch nicht gesichert; es wird erneut versucht. Schließe die App nicht und exportiere zur Sicherheit ein Backup.',
  degradedToLocal: 'Der Gerätespeicher nimmt keine Daten mehr an. Dein Spielstand wird jetzt im einfachen Browserspeicher abgelegt. Exportiere bitte ein Backup in den Einstellungen.',
  degradedToMemory: 'Dein Spielstand kann nicht mehr auf dem Gerät gespeichert werden (Speicher voll oder gesperrt). Der Fortschritt geht beim Schließen der App verloren – exportiere jetzt ein Backup in den Einstellungen.',
};
