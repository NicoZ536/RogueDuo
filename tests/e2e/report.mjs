/** Helper (not a test): what run-all.mjs runs, how it judges a script and the table it prints. */

const words = (list) => (list ?? '').split(',').map((w) => w.trim()).filter(Boolean);

export function select(suites, only, skip) {
  const want = words(only);
  const not = words(skip);
  return suites.filter((s) => (!want.length || want.some((w) => s.name.includes(w))) && !not.some((w) => s.name.includes(w)));
}

/** The line of the output that says best what went wrong. */
function reason(text) {
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const bad = lines.filter((l) => /^(ABORT|FAIL|ERRORS?\b|.*PAGEERROR|.*\bFAILED\b|Error:|.*Error:|\S+: \d+ issue)/.test(l) && !/^errors: 0$/i.test(l));
  return (bad[0] ?? lines.at(-1) ?? 'keine Ausgabe').replace(/\|/g, '/').slice(0, 160);
}

/** A script passes when it ends by itself with exit code 0 and does not report errors in its own output. */
export function verdict(suite, r) {
  if (r.timedOut) return { ok: false, note: `nach ${suite.minutes} min abgebrochen; zuletzt: ${reason(r.text)}` };
  if (r.code !== 0) return { ok: false, note: reason(r.text) };
  if (/^(ERRORS |ABORT |FAIL )/m.test(r.text)) return { ok: false, note: reason(r.text) };
  return { ok: true, note: '' };
}

const time = (s) => (s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')} s`);

export function table(rows, total, head) {
  const good = rows.filter((r) => r.ok).length;
  const out = [`${head}`, '', '| Prüfung | Skript | Inhalt | Ergebnis | Dauer |', '|---|---|---|---|---|'];
  for (const r of rows) out.push(`| ${r.name} | \`tests/e2e/${r.file}\` | ${r.what} | ${r.ok ? 'bestanden' : `**fehlgeschlagen**: ${r.note}`} | ${time(r.seconds)} |`);
  out.push('', `${good} von ${rows.length} bestanden${rows.length - good ? `, ${rows.length - good} fehlgeschlagen` : ''}${rows.length < total ? `; ${total - rows.length} von ${total} Prüfungen wurden nicht ausgeführt` : ''}.`, '');
  return out.join('\n');
}
