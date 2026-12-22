/** The documents a new reader starts with must match the repository: links, commands, branches, services, limits. */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { DEFAULT_NET_CONFIG } from '../../../src/net/config';

const ROOT = resolve(import.meta.dirname, '../../..');
const read = (path: string): string => readFileSync(join(ROOT, path), 'utf8');
const README = read('README.md');
const NETWORKING = read('docs/NETWORKING.md');
const GUIDES = ['README.md', 'docs/NETWORKING.md', 'docs/DEVELOPMENT_ROADMAP.md', 'docs/ARCHITECTURE.md'];

/** GitHub's heading anchor. */
const anchor = (heading: string): string =>
  heading
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .replace(/\s/g, '-');

describe.each(GUIDES)('%s', (file) => {
  const text = read(file);

  it('links only to files and headings that exist', () => {
    const broken: string[] = [];
    for (const m of text.matchAll(/\]\((?!https?:)([^)#\s]*)(?:#([^)\s]+))?\)/g)) {
      const target = m[1] ? resolve(ROOT, dirname(file), m[1]) : join(ROOT, file);
      if (!existsSync(target)) broken.push(m[0]);
      else if (m[2] && !readFileSync(target, 'utf8').split('\n').some((l) => /^#+ /.test(l) && anchor(l.replace(/^#+ /, '')) === m[2])) broken.push(m[0]);
    }
    expect(broken).toEqual([]);
  });

  it('names only project files that exist', () => {
    const missing: string[] = [];
    for (const m of text.matchAll(/(?<![\w./-])((?:src|tests|docs|scripts|public|\.github)\/[\w./-]+\.(?:ts|mjs|cjs|sh|json|md|yml|css))(?![\w])/g)) {
      if (!existsSync(join(ROOT, m[1]!))) missing.push(m[1]!);
    }
    expect(missing).toEqual([]);
  });

  it('contains no e-mail address', () => {
    expect(text.match(/[\w.+-]+@[\w-]+\.[a-z]{2,}/gi)).toBeNull();
  });
});

describe('README.md', () => {
  it('names the address of the game and how to install and share it', () => {
    expect(README).toContain('https://nicoz536.github.io/RogueDuo/');
    for (const label of ['Zum Home-Bildschirm', 'App installieren', 'Lobby erstellen', 'Lobby beitreten', 'Offline-Modus']) expect(README).toContain(label);
  });

  it('lists only npm scripts that exist', () => {
    const scripts = (JSON.parse(read('package.json')) as { scripts: Record<string, string> }).scripts;
    const used = [...README.matchAll(/npm (?:run ([\w:]+)|(test)\b)/g)].map((m) => m[1] ?? m[2]!);
    expect(used.length).toBeGreaterThan(4);
    expect(used.filter((s) => !(s in scripts))).toEqual([]);
  });

  it('describes every branch that publishes, and every workflow', () => {
    const list = /branches: \[([^\]]+)\]/.exec(read('.github/workflows/deploy.yml'))![1]!;
    for (const b of list.split(',')) expect(README).toContain(`\`${b.trim().replace(/'/g, '')}\``);
    expect(README).toContain('`gh-pages`');
    for (const f of readdirSync(join(ROOT, '.github/workflows'))) expect(README).toContain(`.github/workflows/${f}`);
  });

  it('says that the host cannot be replaced and that credentials in the public file are public', () => {
    expect(README).toMatch(/Übergabe an Gerät B gibt es nicht/);
    expect(README).toMatch(/Diese Datei ist öffentlich\. TURN-Zugangsdaten/);
  });
});

describe('docs/NETWORKING.md', () => {
  it('lists exactly the services that the game contacts', () => {
    const file = JSON.parse(read('public/config/network.json')) as { mqttBrokers: string[]; iceServers: { urls: string }[] };
    const contacted = [...file.mqttBrokers, ...file.iceServers.map((s) => s.urls)].sort();
    const builtIn = [...DEFAULT_NET_CONFIG.mqttBrokers, ...DEFAULT_NET_CONFIG.iceServers.map((s) => String(s.urls))].sort();
    const section = NETWORKING.slice(NETWORKING.indexOf('## 6. '), NETWORKING.indexOf('### Datenschutz'));
    const listed = [...section.matchAll(/`((?:wss|stun|turn):[^`]+)`/g)].map((m) => m[1]!).sort();
    expect(listed).toEqual(contacted);
    expect(builtIn).toEqual(contacted);
  });

  it('publishes no TURN credentials', () => {
    expect(read('public/config/network.json')).not.toMatch(/credential|username/);
  });

  it('documents what happens when the host fails', () => {
    expect(NETWORKING).toMatch(/Es gibt keine Übergabe des Hosts/);
  });
});
