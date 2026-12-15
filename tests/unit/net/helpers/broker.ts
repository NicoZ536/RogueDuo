/** In-process MQTT broker (aedes) behind a WebSocket server on 127.0.0.1 — tests only. */
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { Aedes } from 'aedes';
import { WebSocketServer, createWebSocketStream } from 'ws';

export interface TestBroker {
  url: string;
  port: number;
  aedes: Aedes;
  /** Topics of all PUBLISH packets seen by the broker (from clients). */
  published: { topic: string; bytes: number; retain: boolean; text: string }[];
  /** Number of currently connected MQTT clients. */
  clients(): number;
  /** Drop all client sockets without a clean MQTT disconnect. */
  kick(): void;
  /** Drop only the most recently connected socket. */
  kickNewest(): void;
  close(): Promise<void>;
}

export async function startBroker(port = 0): Promise<TestBroker> {
  const aedes = await Aedes.createBroker();
  const server: Server = createServer();
  const wss = new WebSocketServer({ server });
  const published: TestBroker['published'] = [];
  let newest: { terminate(): void } | null = null;
  wss.on('connection', (ws, req) => {
    newest = ws;
    const stream = createWebSocketStream(ws);
    stream.on('error', () => undefined);
    aedes.handle(stream, req);
  });
  aedes.on('publish', (packet, client) => {
    if (!client) return;
    const payload = packet.payload as Buffer;
    published.push({ topic: packet.topic, bytes: payload.length, retain: !!packet.retain, text: payload.toString('latin1') });
  });
  await new Promise<void>((resolve) => server.listen(port, '127.0.0.1', resolve));
  const actual = (server.address() as AddressInfo).port;
  return {
    url: `ws://127.0.0.1:${actual}/mqtt`,
    port: actual,
    aedes,
    published,
    clients: () => aedes.connectedClients,
    kick: () => {
      for (const ws of wss.clients) ws.terminate();
    },
    kickNewest: () => newest?.terminate(),
    close: () =>
      new Promise<void>((resolve) => {
        for (const ws of wss.clients) ws.terminate();
        aedes.close(() => {
          wss.close(() => server.close(() => resolve()));
        });
      }),
  };
}

export function waitFor(cond: () => boolean, timeoutMs = 5000, what = 'condition'): Promise<void> {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const tick = (): void => {
      if (cond()) resolve();
      else if (Date.now() - start > timeoutMs) reject(new Error(`timeout waiting for ${what}`));
      else setTimeout(tick, 10);
    };
    tick();
  });
}
