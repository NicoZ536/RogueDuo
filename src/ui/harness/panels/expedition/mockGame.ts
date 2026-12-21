/**
 * HARNESS / TESTS ONLY — a small GameClient stand-in for the expedition panels.
 *
 * It implements the portal handshake of the real session controller (src/app/session/hostGame.ts):
 *  - requestExpedition(setup): alone → the expedition starts; with a connected partner → GameClient.proposal
 *    (proposer ready) + 'proposal' event
 *  - command({ c: 'ready', ready }): sets the local ready flag of the pending proposal
 *  - cancelProposal(): withdraw / decline (the proposal is gone for both)
 *  - all connected players ready → the expedition starts (scene = region, RunState.expedition with a map)
 * The scripted partner (`partner` option) reacts after a short delay. Nothing here simulates a network link.
 */
import type { ExpeditionProposal, GameClient, GameClientEvents, GameRole } from '@/app/api';
import { DB } from '@/data/registry';
import type { LinkStats, LobbyState, NetSession } from '@/net/api';
import type { ExpeditionMap, ExpeditionSetup, MapNode, PlayerCommand, PlayerHud, PlayerLoadout, ProgressEvent, RunState } from '@/sim/api';
import { Emitter } from '@/shared/emitter';
import type { ClassId, RoomType } from '@/shared/ids';
import { Rng } from '@/shared/rng';

export type PartnerScript = 'accept' | 'decline' | 'idle';

export interface MockGameOptions {
  role?: GameRole;
  local: { name: string; classId: ClassId; level: number; soulAct?: string };
  /** Second player (co-op roles). */
  partner?: { name: string; classId: ClassId; level: number; soulAct?: string; connected?: boolean; title?: string };
  partnerScript?: PartnerScript;
  /** Delay of scripted reactions in ms (0 = synchronous, for tests). */
  delay?: number;
  link?: Partial<LinkStats> | null;
}

export interface MockGame extends GameClient {
  /** Recorded calls: 'requestExpedition', 'cmd:ready:true', 'updateLoadout', 'progress:flag', 'hubUpgrade:portal:2' … */
  calls: string[];
  lastSetup: ExpeditionSetup | null;
  lastLoadout: PlayerLoadout | null;
  progress: ProgressEvent[];
  /** The partner proposes an expedition (as if they pressed "Aufbruch vorschlagen"). */
  partnerPropose(setup: ExpeditionSetup): void;
  /** Put the session into a running expedition (optionally some rooms in). */
  startExpedition(setup: ExpeditionSetup, progress?: { rooms?: number; phase?: RunState['phase']; votes?: [number, number] }): void;
  setPartnerConnected(connected: boolean): void;
  setLink(stats: Partial<LinkStats> | null, state?: { connected?: boolean; reconnecting?: boolean }): void;
  toHub(): void;
  /** Emit the current RunState (after mutating it by hand). */
  touch(): void;
}

// ── map generator (GAME_DESIGN §4: layered graph, 2–3 nodes per layer, neighbour links) ─────────────────────

const FILLER: [RoomType, number][] = [
  ['combat', 46],
  ['elite', 12],
  ['treasure', 9],
  ['event', 10],
  ['shrine', 7],
  ['challenge', 6],
  ['puzzle', 5],
  ['story', 5],
];

export function generateMap(seed: number, layers: number, finale: 'miniboss' | 'boss'): ExpeditionMap {
  const rng = new Rng(seed);
  const nodes: MapNode[] = [];
  const byLayer: MapNode[][] = [];
  let id = 0;
  const add = (layer: number, lane: number, type: RoomType): MapNode => {
    const node: MapNode = { id: id++, layer, lane, type, next: [] };
    nodes.push(node);
    (byLayer[layer] ??= []).push(node);
    return node;
  };
  add(0, 1, 'start');
  const last = Math.max(3, layers);
  for (let layer = 1; layer < last; layer++) {
    const count = layer === last - 1 ? 2 : rng.int(2, 3);
    for (let lane = 0; lane < count; lane++) {
      let type: RoomType = rng.weighted(FILLER, (f) => f[1])?.[0] ?? 'combat';
      if (layer === 1) type = 'combat';
      if (layer === last - 1) type = lane === 0 ? 'rest' : 'merchant';
      add(layer, lane, type);
    }
  }
  add(last, 1, finale);
  // guarantees: one shrine, one secret room
  const mid = byLayer[Math.floor(last / 2)] ?? [];
  if (!nodes.some((n) => n.type === 'shrine') && mid[0]) mid[0].type = 'shrine';
  const secretLayer = byLayer[Math.min(last - 2, Math.floor(last / 2) + 1)] ?? [];
  const secret = secretLayer[secretLayer.length - 1];
  if (secret && secretLayer.length > 2) {
    secret.type = 'secret';
    secret.hidden = true;
  }
  // links to neighbouring lanes of the next layer; every node gets at least one way in and out
  for (let layer = 0; layer < last; layer++) {
    const from = byLayer[layer] ?? [];
    const to = byLayer[layer + 1] ?? [];
    for (const [i, a] of from.entries()) {
      const pos = from.length > 1 ? i / (from.length - 1) : 0.5;
      for (const [j, b] of to.entries()) {
        const target = to.length > 1 ? j / (to.length - 1) : 0.5;
        if (Math.abs(pos - target) <= 0.5 || from.length === 1 || to.length === 1) a.next.push(b.id);
      }
      if (a.next.length === 0 && to[0]) a.next.push(to[0].id);
    }
  }
  for (const n of nodes) {
    if (n.type === 'elite') n.hint = 'elite';
    else if (n.type === 'treasure') n.hint = 'rich';
    else if (n.type === 'rest') n.hint = 'safe';
    else if (n.type === 'event') n.hint = 'unknown';
  }
  return { nodes, current: 0, visited: [0], choices: [] };
}

/** Walk `rooms` rooms along the map (always the first reachable, non-hidden node). */
export function walkMap(map: ExpeditionMap, rooms: number): void {
  for (let i = 0; i < rooms; i++) {
    const cur = map.nodes.find((n) => n.id === map.current);
    const next = cur?.next.map((id) => map.nodes.find((n) => n.id === id)).find((n) => n && !n.hidden);
    if (!next) break;
    map.current = next.id;
    map.visited.push(next.id);
  }
  const cur = map.nodes.find((n) => n.id === map.current);
  map.choices = cur ? cur.next.filter((id) => !map.nodes.find((n) => n.id === id)?.hidden) : [];
}

// ── the stand-in ─────────────────────────────────────────────────────────────

function blankHud(player: number): PlayerHud {
  return {
    player,
    ent: 1 + player,
    hp: 820,
    maxHp: 1000,
    shield: 0,
    resource: 60,
    resourceMax: 100,
    moveSpeed: 6,
    radius: 0.45,
    moveFlags: { inverted: false, flying: false },
    slots: [],
    ultCharge: 0.4,
    potions: 2,
    potionsMax: 3,
    potionCd: 0,
    soulActCd: 0,
    soulActUsable: true,
    reviveTokens: 2,
    downedT: -1,
    reviveProgress: 0,
    buffs: [],
    interact: null,
    boons: {},
    stats: { dps: 0, damageDone: 0, damageTaken: 0, healingDone: 0, kills: 0, downs: 0, revives: 0 },
    rev: 1,
  };
}

export function createMockGame(opts: MockGameOptions): MockGame {
  const role: GameRole = opts.role ?? (opts.partner ? 'host' : 'solo');
  const localPlayer = role === 'client' ? 1 : 0;
  const partnerIndex = 1 - localPlayer;
  const delay = opts.delay ?? 900;
  const events = new Emitter<GameClientEvents>();
  const calls: string[] = [];
  const timers = new Set<ReturnType<typeof setTimeout>>();
  const later = (fn: () => void, ms = delay): void => {
    if (ms <= 0) {
      fn();
      return;
    }
    const id = setTimeout(() => {
      timers.delete(id);
      fn();
    }, ms);
    timers.add(id);
  };

  const players: RunState['players'] = [null, null];
  players[localPlayer] = { name: opts.local.name, classId: opts.local.classId, level: opts.local.level, connected: true, soulAct: opts.local.soulAct };
  if (opts.partner && role !== 'solo') {
    players[partnerIndex] = { name: opts.partner.name, classId: opts.partner.classId, level: opts.partner.level, connected: opts.partner.connected !== false, soulAct: opts.partner.soulAct, title: opts.partner.title };
  }

  const run: RunState = {
    rev: 1,
    scene: 'hub',
    phase: 'idle',
    paused: false,
    pauseReason: '',
    expedition: null,
    objective: 'Die Letzte Zuflucht',
    wave: 0,
    waves: 0,
    enemiesLeft: 0,
    soulEnergy: 0,
    soulEnergyMax: 100,
    boss: null,
    votes: [-1, -1],
    ready: [false, false],
    proposal: null,
    dialog: null,
    cutscene: null,
    event: null,
    shop: null,
    boonChoice: [null, null],
    challenge: null,
    summary: null,
    players,
    training: null,
  };
  const hud = blankHud(localPlayer);

  let link: { connected: boolean; reconnecting: boolean; stats: LinkStats | null } = { connected: role !== 'solo' && !!opts.partner && opts.partner.connected !== false, reconnecting: false, stats: null };
  const makeStats = (s: Partial<LinkStats> | null | undefined): LinkStats | null =>
    s === null ? null : { rtt: 38, jitter: 4, loss: 0, route: 'host', bytesIn: 182000, bytesOut: 96000, quality: 4, ...(s ?? {}) };
  if (role !== 'solo' && opts.partner) link.stats = makeStats(opts.link);

  const lobby = { link: 'connected', stats: link.stats } as unknown as LobbyState;
  const session: NetSession | null =
    role === 'solo'
      ? null
      : ({
          role: role === 'client' ? 'client' : 'host',
          get state() {
            (lobby as { link: string }).link = link.reconnecting ? 'reconnecting' : link.connected ? 'connected' : 'closed';
            (lobby as { stats: LinkStats | null }).stats = link.stats;
            return lobby;
          },
          on: () => () => undefined,
          send: () => undefined,
          sendBinary: () => undefined,
          canSendBinary: () => true,
          confirmJoin: () => undefined,
          testConnection: async () => link.stats as LinkStats,
          close: () => undefined,
        } as NetSession);

  let proposal: ExpeditionProposal | null = null;
  const setProposal = (p: ExpeditionProposal | null): void => {
    proposal = p;
    events.emit('proposal', p);
  };
  const touch = (): void => {
    run.rev++;
    events.emit('run', run);
  };
  const partnerConnected = (): boolean => !!run.players[partnerIndex]?.connected;

  const begin = (setup: ExpeditionSetup, progress: { rooms?: number; phase?: RunState['phase']; votes?: [number, number] } = {}): void => {
    const region = DB.regions.find(setup.regionId);
    const story = region?.expeditions.find((e) => e.id === setup.expeditionId);
    const map = generateMap(setup.seed, story?.layers ?? 9, story?.finale ?? 'miniboss');
    walkMap(map, progress.rooms ?? 0);
    const current = map.nodes.find((n) => n.id === map.current) as MapNode;
    let rewardMul = 1;
    for (const id of setup.modifiers) rewardMul += DB.modifiers.find(id)?.risk ?? 0;
    run.scene = setup.regionId;
    run.phase = progress.phase ?? (progress.rooms ? 'choice' : 'intro');
    if (run.phase !== 'choice') map.choices = [];
    run.votes = progress.votes ?? [-1, -1];
    run.ready = [false, false];
    if (proposal) setProposal(null);
    run.objective = run.phase === 'choice' ? 'Wählt euren nächsten Raum' : 'Besiegt alle Gegner';
    run.soulEnergy = progress.rooms ? 64 : 0;
    run.expedition = {
      setup,
      name: story?.name ?? 'Freie Expedition',
      map,
      roomIndex: map.visited.length - 1,
      roomType: current.type,
      time: (progress.rooms ?? 0) * 142 + 17,
      shards: (progress.rooms ?? 0) * 38,
      keys: progress.rooms ? 1 : 0,
      rewardMul,
      modifiers: setup.modifiers.slice(),
    };
    touch();
  };

  const checkStart = (): void => {
    const p = proposal;
    if (!p || run.scene !== 'hub') return;
    const allReady = run.players.every((pl, i) => !pl || !pl.connected || p.ready[i]);
    if (allReady) later(() => proposal === p && begin(p.setup), Math.min(delay, 700));
  };

  const partnerReact = (): void => {
    const script = opts.partnerScript ?? 'accept';
    if (script === 'idle' || !partnerConnected()) return;
    later(() => {
      if (!proposal || run.scene !== 'hub') return;
      if (script === 'accept') {
        proposal.ready[partnerIndex] = true;
        setProposal(proposal);
        checkStart();
      } else setProposal(null);
    });
  };

  const game: MockGame = {
    role,
    localPlayer,
    run,
    hud,
    partnerHud: null,
    layout: null,
    session,
    get proposal() {
      return proposal;
    },
    calls,
    lastSetup: null,
    lastLoadout: null,
    progress: [],
    on: (event, fn) => events.on(event, fn),
    update: () => {
      throw new Error('mock game has no frame loop');
    },
    setInput: () => undefined,
    command(cmd: PlayerCommand) {
      calls.push(cmd.c === 'ready' ? `cmd:ready:${cmd.ready}` : `cmd:${cmd.c}`);
      if (cmd.c !== 'ready' || !proposal) return;
      proposal.ready[localPlayer] = cmd.ready;
      setProposal(proposal);
      checkStart();
    },
    cancelProposal() {
      calls.push('cancelProposal');
      if (proposal) setProposal(null);
    },
    requestScene(scene) {
      calls.push(`scene:${scene}`);
      if (run.scene !== 'hub' && run.scene !== 'training') return;
      if (proposal) setProposal(null);
      run.scene = scene;
      touch();
    },
    requestExpedition(setup: ExpeditionSetup) {
      calls.push('requestExpedition');
      game.lastSetup = setup;
      if (role === 'solo' || !partnerConnected()) {
        later(() => begin(setup), Math.min(delay, 700));
        return;
      }
      const ready: [boolean, boolean] = [false, false];
      ready[localPlayer] = true;
      setProposal({ setup, by: localPlayer, ready });
      partnerReact();
    },
    updateLoadout(loadout: PlayerLoadout) {
      calls.push('updateLoadout');
      game.lastLoadout = loadout;
      const me = run.players[localPlayer];
      if (me) {
        me.level = loadout.level;
        me.soulAct = loadout.soulAct;
        touch();
      }
    },
    reportProgress(ev: ProgressEvent) {
      calls.push(`progress:${ev.p}`);
      game.progress.push(ev);
    },
    reportHubUpgrade(building, level) {
      calls.push(`hubUpgrade:${building}:${level}`);
    },
    setPaused: () => undefined,
    leave(reason?: string) {
      calls.push(`leave:${reason ?? ''}`);
      for (const id of timers) clearTimeout(id);
      timers.clear();
      events.emit('closed', { reason: reason ?? '' });
    },
    partnerPropose(setup: ExpeditionSetup) {
      const ready: [boolean, boolean] = [false, false];
      ready[partnerIndex] = true;
      setProposal({ setup, by: partnerIndex, ready });
    },
    startExpedition: begin,
    setPartnerConnected(connected: boolean) {
      const p = run.players[partnerIndex];
      if (p) p.connected = connected;
      link = { ...link, connected };
      events.emit('link', link);
      touch();
    },
    setLink(stats, state) {
      link = { connected: state?.connected ?? link.connected, reconnecting: state?.reconnecting ?? false, stats: makeStats(stats) };
      events.emit('link', link);
    },
    toHub() {
      run.scene = 'hub';
      run.phase = 'idle';
      run.expedition = null;
      run.ready = [false, false];
      if (proposal) setProposal(null);
      run.objective = 'Die Letzte Zuflucht';
      touch();
    },
    touch,
  };
  return game;
}
