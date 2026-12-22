/**
 * One command for every browser check: builds the app afresh, serves the build and runs the scripts of suites.mjs one
 * after another, each in its own process with its own browser. Ends with a table of what really happened; the exit code
 * is 0 only when nothing failed.
 *
 *   npm run test:e2e                          # everything (needs Playwright with Chromium; takes well over half an hour)
 *   npm run test:e2e -- --only=solo,coop      # suites whose name contains one of the words
 *   npm run test:e2e -- --skip=first-campaign
 *   npm run test:e2e -- --list
 *   npm run test:e2e -- --dist=dist           # use a finished build instead of building (named in the table)
 *
 * Output of every script: tests/e2e/artifacts/logs/<name>.log, the table: tests/e2e/artifacts/ergebnis.md
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startVite } from './net/lib.mjs';
import { serve } from './serve.mjs';
import { SUITES } from './suites.mjs';
import { select, verdict, table } from './report.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const ART = path.join(HERE, 'artifacts');
const LOGS = path.join(ART, 'logs');
const opt = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const suites = select(SUITES, opt('only'), opt('skip'));

if (process.argv.includes('--list')) {
  for (const s of SUITES) console.log(`${s.name.padEnd(20)} ${s.file.padEnd(28)} ${s.what}`);
  process.exit(0);
}
if (!suites.length) {
  console.error('Keine Prüfung passt zur Auswahl. --list zeigt alle Namen.');
  process.exit(2);
}
try {
  createRequire(import.meta.url)('playwright');
} catch {
  console.error('Playwright fehlt: npm i --no-save playwright && npx playwright install chromium. Es wurde nichts geprüft.');
  process.exit(2);
}
fs.mkdirSync(LOGS, { recursive: true });

let running = null;
/** Runs a program of our own; its whole process group ends with it, so no browser stays behind. */
function run(cmd, args, log, minutes, env = {}) {
  return new Promise((resolve) => {
    const out = fs.createWriteStream(log);
    const t0 = Date.now();
    const child = spawn(cmd, args, { cwd: ROOT, env: { ...process.env, ...env }, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
    running = child;
    let timedOut = false;
    let text = '';
    const take = (d) => {
      out.write(d);
      text = (text + d).slice(-60000);
    };
    child.stdout.on('data', take);
    child.stderr.on('data', take);
    const end = () => {
      try {
        process.kill(-child.pid, 'SIGKILL');
      } catch {
        // already gone
      }
    };
    const timer = setTimeout(() => {
      timedOut = true;
      end();
    }, minutes * 60000);
    child.once('error', (e) => take(String(e)));
    child.once('close', (code) => {
      clearTimeout(timer);
      end();
      running = null;
      out.end(() => resolve({ code, timedOut, text, seconds: Math.round((Date.now() - t0) / 1000) }));
    });
  });
}
for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => {
    if (running) {
      try {
        process.kill(-running.pid, 'SIGKILL');
      } catch {
        // already gone
      }
    }
    process.exit(130);
  });
}

async function build(name) {
  const dir = path.join(ART, `build-${name}`);
  const r = await run(process.execPath, [path.join(ROOT, 'node_modules/vite/bin/vite.js'), 'build', '--outDir', dir, '--emptyOutDir'], path.join(LOGS, `build-${name}.log`), 10, { GITHUB_SHA: `e2e-${name}` });
  if (r.code !== 0) {
    console.error(`Der Produktionsbau ist fehlgeschlagen, es wurde nichts geprüft:\n${r.text.slice(-3000)}`);
    process.exit(2);
  }
  console.log(`Produktionsbau ${name}: ${r.seconds} s`);
  return dir;
}

const uses = (what) => suites.some((s) => s.args.some((a) => a.includes(what)));
const rows = [];
let server = null;
let harness = null;
const start = new Date();
try {
  const given = opt('dist');
  const distA = uses('{url}') || uses('{distA}') ? (given ? path.resolve(given) : await build('a')) : '';
  const distB = uses('{distB}') ? await build('b') : '';
  if (uses('{url}')) server = await serve(distA);
  if (uses('{harness}')) harness = await startVite();
  for (const [i, s] of suites.entries()) {
    process.stdout.write(`[${i + 1}/${suites.length}] ${s.name} … `);
    const args = s.args.map((a) => a.replace('{url}', server?.url ?? '').replace('{harness}', harness?.url ?? '').replace('{distA}', distA).replace('{distB}', distB));
    const r = await run(process.execPath, [path.join(HERE, s.file), ...args], path.join(LOGS, `${s.name}.log`), s.minutes);
    const v = verdict(s, r);
    rows.push({ ...s, ...v, seconds: r.seconds });
    console.log(`${v.ok ? 'bestanden' : 'FEHLGESCHLAGEN'} (${r.seconds} s)${v.note ? ' – ' + v.note : ''}`);
  }
} finally {
  await server?.close();
  await harness?.stop();
}
const head = `${start.toISOString().slice(0, 16).replace('T', ' ')} UTC, ${opt('dist') ? `vorhandener Bau ${opt('dist')}` : 'frischer Produktionsbau'}, Chromium ohne Grafikkarte, ${os.cpus().length} Kerne (Last ${os.loadavg()[0].toFixed(0)})`;
const report = table(rows, SUITES.length, head);
fs.writeFileSync(path.join(ART, 'ergebnis.md'), report);
console.log('\n' + report);
process.exit(rows.every((r) => r.ok) ? 0 : 1);
