/**
 * Development / test harness for the networking stack (net-harness.html — not part of the production build).
 * One tab hosts, another joins through 'local' signaling, MQTT (configurable broker URLs) or the serverless
 * code exchange; the page shows the lobby state and exchanges reliable + binary traffic.
 *
 * Automated tests drive it through `window.__net`.
 */
import type { LinkStats, LobbyState, ManualHandshake, NetConfig, NetMessage, NetSession, SignalingKind } from './api';
import { LOBBY_ERROR_TEXT } from './api';
import { DEFAULT_NET_CONFIG, mergeNetConfig, type NetTuning } from './config';
import { LobbyFailure } from './errors';
import { createNetFactory } from './factory';
import { QrScanner, qrSvg } from './qr';
import { formatCode, parseTicket } from './ticket';

interface HarnessConfig extends Partial<NetConfig> {
  build?: string;
  content?: string;
  tuning?: Partial<NetTuning>;
}

interface Received {
  messages: NetMessage[];
  binaryCount: number;
  binaryBytes: number;
  lastBinary: number[];
  connected: boolean[];
  disconnected: { final: boolean; reason: string }[];
}

const params = new URLSearchParams(location.search);
let net: NetConfig = mergeNetConfig(DEFAULT_NET_CONFIG, null);
if (params.get('ice') === 'none') net.iceServers = [];
if (params.get('brokers')) net.mqttBrokers = params.get('brokers')!.split(',').filter(Boolean);
let build = params.get('build') ?? 'harness';
let content = params.get('content') ?? 'harness';
let tuning: Partial<NetTuning> = {};

let session: NetSession | null = null;
let handshake: ManualHandshake | null = null;
let scanner: QrScanner | null = null;
const received: Received = { messages: [], binaryCount: 0, binaryBytes: 0, lastBinary: [], connected: [], disconnected: [] };

const app = document.getElementById('app')!;
app.innerHTML = `
  <fieldset>
    <legend>Konfiguration</legend>
    <div class="row">
      <label>Name <input id="name" value="Tester" size="10" /></label>
      <label>Signalisierung
        <select id="signaling"><option value="local">local (BroadcastChannel)</option><option value="mqtt">mqtt</option></select>
      </label>
      <label>MQTT-Broker (ws:// oder wss://, Komma-getrennt) <input id="brokers" size="44" /></label>
      <label>Build <input id="build" size="8" /></label>
      <label><input id="noice" type="checkbox" /> ohne STUN (nur lokales Netz)</label>
    </div>
  </fieldset>
  <div class="cols">
    <fieldset>
      <legend>Lobby</legend>
      <div class="row">
        <button id="host">Lobby erstellen</button>
        <input id="code" placeholder="Code, Link oder QR-Text" size="24" />
        <button id="join">Beitreten</button>
        <button id="confirm" hidden>Beitritt bestätigen</button>
        <button id="decline" hidden>Ablehnen</button>
      </div>
      <p id="status">Bereit.</p>
      <div class="row"><div id="qr" class="qr" hidden></div><div><div id="codeText"></div><a id="joinLink" target="_blank" rel="noopener"></a></div></div>
    </fieldset>
    <fieldset>
      <legend>Offline-Modus (Codes austauschen)</legend>
      <div class="row">
        <button id="mHost">1 · Host: Code erzeugen</button>
        <button id="mAccept">2 · Gast: Host-Code übernehmen</button>
        <button id="mAnswer">3 · Host: Antwort übernehmen</button>
      </div>
      <textarea id="blobOut" readonly placeholder="eigener Code (zum Kopieren / als QR)"></textarea>
      <textarea id="blobIn" placeholder="Code des Partners hier einfügen"></textarea>
      <div id="blobQr" class="qr" hidden></div>
    </fieldset>
    <fieldset>
      <legend>Daten</legend>
      <div class="row">
        <input id="text" value="Hallo Welt äöü" size="18" />
        <button id="send">Zuverlässig senden</button>
        <button id="burst">60 Binärpakete</button>
        <button id="test">Verbindungstest</button>
        <button id="abort">Verbindung hart trennen</button>
        <button id="close">Sitzung beenden</button>
      </div>
      <pre id="rx"></pre>
    </fieldset>
    <fieldset>
      <legend>QR-Scanner</legend>
      <div class="row"><video id="video"></video><div><button id="scan">Scannen</button> <button id="scanStop">Stopp</button><p id="scanOut"></p></div></div>
    </fieldset>
  </div>
  <h2>Lobby-Zustand</h2>
  <pre id="state"></pre>
`;

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
($('brokers') as HTMLInputElement).value = params.get('brokers') ?? 'ws://127.0.0.1:1883/mqtt';
($('build') as HTMLInputElement).value = build;
($('noice') as HTMLInputElement).checked = params.get('ice') === 'none';
if (params.get('signaling')) ($('signaling') as HTMLSelectElement).value = params.get('signaling')!;

function effectiveConfig(): NetConfig {
  const cfg = mergeNetConfig(net, null);
  return cfg;
}

function factory() {
  return createNetFactory(effectiveConfig, { build, content, tuning });
}

function readForm(): void {
  const brokers = ($('brokers') as HTMLInputElement).value.split(',').map((s) => s.trim()).filter(Boolean);
  if (brokers.length) net.mqttBrokers = brokers;
  build = ($('build') as HTMLInputElement).value || 'harness';
  net.iceServers = ($('noice') as HTMLInputElement).checked ? [] : mergeNetConfig(DEFAULT_NET_CONFIG, null).iceServers;
}

function render(): void {
  const s = session?.state ?? null;
  $('state').textContent = s ? JSON.stringify(s, null, 2) : '(keine Sitzung)';
  $('rx').textContent =
    `empfangen: ${received.messages.length} Nachrichten, ${received.binaryCount} Binärpakete (${received.binaryBytes} Bytes)\n` +
    received.messages
      .slice(-6)
      .map((m) => JSON.stringify(m).slice(0, 160))
      .join('\n');
  if (!s) return;
  const err = s.error ? ` – Fehler: ${LOBBY_ERROR_TEXT[s.error]}${s.errorDetail ? ` (${s.errorDetail})` : ''}` : '';
  const stats = s.stats ? ` · ${s.stats.rtt.toFixed(0)} ms · ${s.stats.route} · ${'▮'.repeat(s.stats.quality)}${'▯'.repeat(4 - s.stats.quality)}` : '';
  $('status').textContent = `${s.role === 'host' ? 'Host' : 'Gast'}: ${s.link}${stats}${err}`;
  $('confirm').hidden = $('decline').hidden = !s.pendingJoin;
  if (s.pendingJoin) $('status').textContent += ` · „${s.pendingJoin.name}“ möchte beitreten`;
  if (s.joinUrl && s.ticket) {
    $('qr').hidden = false;
    if ($('qr').dataset.url !== s.joinUrl) {
      $('qr').dataset.url = s.joinUrl;
      $('qr').innerHTML = qrSvg(s.joinUrl);
    }
    $('codeText').textContent = `Code: ${formatCode(s.ticket.code)}`;
    const a = $('joinLink') as HTMLAnchorElement;
    a.href = s.joinUrl;
    a.textContent = s.joinUrl;
  }
}

function attach(s: NetSession): NetSession {
  session = s;
  received.messages.length = 0;
  received.binaryCount = received.binaryBytes = 0;
  received.connected.length = 0;
  received.disconnected.length = 0;
  s.on('state', render);
  s.on('message', (m) => {
    received.messages.push(m);
    render();
  });
  s.on('binary', (b) => {
    received.binaryCount++;
    received.binaryBytes += b.byteLength;
    received.lastBinary = Array.from(new Uint8Array(b).subarray(0, 8));
  });
  s.on('connected', (c) => received.connected.push(c.resumed));
  s.on('disconnected', (d) => received.disconnected.push(d));
  render();
  return s;
}

function showError(err: unknown): { error: string; detail?: string } {
  const f = err instanceof LobbyFailure ? err : new LobbyFailure('unknown', err instanceof Error ? err.message : String(err));
  $('status').textContent = `Fehler: ${f.text}${f.detail ? ` (${f.detail})` : ''}`;
  return { error: f.code, detail: f.detail };
}

function setBlob(blob: string): void {
  ($('blobOut') as HTMLTextAreaElement).value = blob;
  $('blobQr').hidden = false;
  $('blobQr').innerHTML = qrSvg(blob);
}

const api = {
  /** Override configuration (tests). */
  configure(c: HarnessConfig): void {
    const { build: b, content: ct, tuning: t, ...rest } = c;
    net = mergeNetConfig(net, rest);
    if (rest.iceServers) net.iceServers = rest.iceServers;
    if (b !== undefined) build = b;
    if (ct !== undefined) content = ct;
    if (t) tuning = { ...tuning, ...t };
  },
  config: (): NetConfig => effectiveConfig(),
  async host(opts: { name?: string; signaling: SignalingKind }) {
    try {
      const s = attach(await factory().host({ name: opts.name ?? 'Host', signaling: opts.signaling }));
      return { ok: true, code: s.state.ticket!.code, secret: s.state.ticket!.secret, joinUrl: s.state.joinUrl, expires: s.state.ticket!.expires };
    } catch (err) {
      return { ok: false, ...showError(err) };
    }
  },
  async join(opts: { name?: string; text: string; signaling: SignalingKind }) {
    const ticket = parseTicket(opts.text);
    if (!ticket) return { ok: false, ...showError(new LobbyFailure('invalid_code', 'Eingabe ist kein gültiger Code oder Link.')) };
    try {
      attach(await factory().join({ name: opts.name ?? 'Gast', ticket, signaling: opts.signaling }));
      return { ok: true, hasSecret: !!ticket.secret };
    } catch (err) {
      return { ok: false, ...showError(err) };
    }
  },
  manualStart(role: 'host' | 'client', name?: string): void {
    const m = factory().manual({ name: name ?? (role === 'host' ? 'Host' : 'Gast'), role });
    handshake = m.handshake;
    attach(m.session);
  },
  async manualCreateOffer(): Promise<string> {
    if (!handshake) api.manualStart('host');
    const blob = await handshake!.createOffer();
    setBlob(blob);
    return blob;
  },
  async manualAcceptOffer(blob: string): Promise<string> {
    if (!handshake) api.manualStart('client');
    const answer = await handshake!.acceptOffer(blob);
    setBlob(answer);
    return answer;
  },
  async manualAcceptAnswer(blob: string): Promise<void> {
    await handshake!.acceptAnswer(blob);
  },
  state: (): LobbyState | null => (session ? (JSON.parse(JSON.stringify(session.state)) as LobbyState) : null),
  received: (): Received => JSON.parse(JSON.stringify(received)) as Received,
  debug: (): unknown => (session as unknown as { debugInfo?: unknown } | null)?.debugInfo ?? null,
  send(msg: NetMessage): void {
    session?.send(msg);
  },
  sendChat(text: string): void {
    session?.send({ m: 'chat', text });
  },
  /** Send `count` binary datagrams of `size` bytes (first byte = tag 9, so they are plain application data). */
  sendBinary(count: number, size: number): number {
    let sent = 0;
    for (let i = 0; i < count; i++) {
      const b = new Uint8Array(size);
      b[0] = 9;
      b[1] = i & 255;
      if (session?.canSendBinary()) {
        session.sendBinary(b);
        sent++;
      }
    }
    return sent;
  },
  canSendBinary: (): boolean => session?.canSendBinary() ?? false,
  testConnection: (): Promise<LinkStats> => session!.testConnection(),
  confirmJoin(accept: boolean): void {
    session?.confirmJoin(accept);
  },
  abortLink(): void {
    (session as unknown as { debugAbortLink(): void } | null)?.debugAbortLink();
  },
  simulateLoss(): void {
    (session as unknown as { debugSimulateLoss(): void } | null)?.debugSimulateLoss();
  },
  close(): void {
    session?.close();
    render();
  },
  qrSvg,
  /** Start the camera scanner; resolves with the decoded text or an error code. */
  scan(timeoutMs = 15000): Promise<{ text?: string; error?: string; detail?: string }> {
    return new Promise((resolve) => {
      scanner?.stop();
      const timer = setTimeout(() => {
        scanner?.stop();
        resolve({ error: 'timeout' });
      }, timeoutMs);
      scanner = new QrScanner($('video') as HTMLVideoElement, {
        onResult: (text) => {
          clearTimeout(timer);
          $('scanOut').textContent = text;
          resolve({ text });
        },
        onError: (error, detail) => {
          clearTimeout(timer);
          $('scanOut').textContent = `${LOBBY_ERROR_TEXT[error]}${detail ? ` (${detail})` : ''}`;
          resolve({ error, detail });
        },
      });
      void scanner.start();
    });
  },
  scannerActive: (): boolean => scanner?.active ?? false,
  scannerSupported: (): boolean => QrScanner.isSupported(),
  videoTracks: (): number => (($('video') as HTMLVideoElement).srcObject as MediaStream | null)?.getTracks().filter((t) => t.readyState === 'live').length ?? 0,
};

declare global {
  interface Window {
    __net: typeof api;
  }
}
window.__net = api;

// ───────────── manual UI wiring ─────────────
const sig = (): SignalingKind => ($('signaling') as HTMLSelectElement).value as SignalingKind;
const nameOf = (): string => ($('name') as HTMLInputElement).value || 'Tester';
$('host').onclick = () => {
  readForm();
  void api.host({ name: nameOf(), signaling: sig() });
};
$('join').onclick = () => {
  readForm();
  void api.join({ name: nameOf(), text: ($('code') as HTMLInputElement).value, signaling: sig() });
};
$('confirm').onclick = () => api.confirmJoin(true);
$('decline').onclick = () => api.confirmJoin(false);
$('mHost').onclick = () => {
  readForm();
  handshake = null;
  api.manualStart('host', nameOf());
  void api.manualCreateOffer().catch(showError);
};
$('mAccept').onclick = () => {
  readForm();
  handshake = null;
  api.manualStart('client', nameOf());
  void api.manualAcceptOffer(($('blobIn') as HTMLTextAreaElement).value).catch(showError);
};
$('mAnswer').onclick = () => void api.manualAcceptAnswer(($('blobIn') as HTMLTextAreaElement).value).catch(showError);
$('send').onclick = () => api.sendChat(($('text') as HTMLInputElement).value);
$('burst').onclick = () => api.sendBinary(60, 800);
$('test').onclick = () => void api.testConnection().then(render);
$('abort').onclick = () => api.abortLink();
$('close').onclick = () => api.close();
$('scan').onclick = () =>
  void api.scan(60000).then((r) => {
    if (r.text) ($('code') as HTMLInputElement).value = r.text;
  });
$('scanStop').onclick = () => scanner?.stop();

// a join link opened in this page (…/net-harness.html?j=CODE.SECRET) pre-fills the code field
if (params.get('j')) ($('code') as HTMLInputElement).value = location.href;
setInterval(render, 1000);
render();
