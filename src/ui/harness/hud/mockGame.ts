/**
 * HARNESS ONLY — a scripted GameClient that produces plausible, changing PlayerHud / RunState / FrameView /
 * SimEvents so the HUD, the input system and the in-game overlays can be developed, screenshotted and driven by
 * Playwright without a simulation. It reacts to input and commands the way a host would (cooldowns, votes,
 * dialog progress, shop purchases …) but contains no game rules worth keeping. Never imported by product code.
 */
import type { GameClient, GameClientEvents, GameRole } from '@/app/api';
import { DB } from '@/data/registry';
import type { ItemInstance } from '@/data/types';
import type { LinkStats } from '@/net/api';
import type { FrameView, ViewEntity } from '@/render/api';
import { Emitter } from '@/shared/emitter';
import type { ClassId, Rarity } from '@/shared/ids';
import { Btn, EntFlag, EntKind, PickupKind, SLOT_COUNT, Slot, createSnapEntity, type BuffHud, type PlayerCommand, type PlayerHud, type PlayerInput, type RoomLayout, type RunState, type RunSummary, type SimEvent, type SlotHud } from '@/sim/api';
import type { HudContent } from './mockContent';
import { SIGNALS } from './mockSignals';

export const HUD_SCENARIOS = ['fight', 'boss', 'downed', 'partner_downed', 'doors', 'dialog', 'dialog_line', 'cutscene', 'boon', 'shop', 'event', 'event_result', 'results', 'failed', 'reconnect', 'hub', 'challenge'] as const;
export type HudScenario = (typeof HUD_SCENARIOS)[number];

export interface HudMockOptions {
  scenario: HudScenario;
  role: GameRole;
  classId: ClassId;
  partnerClass: ClassId;
  content: HudContent;
  onEvent(e: SimEvent): void;
}

function ent(id: number, kind: number, x: number, y: number): ViewEntity {
  return { ...createSnapEntity(), id, kind: kind as ViewEntity['kind'], x, y, hp: 100, maxHp: 100, animTime: 0, vx: 0, vy: 0, isNew: false };
}

function slot(ability: string, cdMax: number, maxCharges = 1): SlotHud {
  return { ability, cd: 0, cdMax, charges: maxCharges, maxCharges, usable: true, active: false };
}

function item(uid: string, rarity: Rarity, index: number): ItemInstance {
  const bases = DB.itemBases.all();
  const base = bases.length ? (bases[(index * 7) % bases.length] as { id: string }).id : 'base_unknown';
  const affixes = DB.affixes.all();
  const pick = (i: number): ItemInstance['affixes'][number] | null => {
    const a = affixes[(index * 5 + i * 3) % Math.max(1, affixes.length)] as { id: string; stat?: string } | undefined;
    return a && a.stat ? { id: a.id, stat: a.stat as ItemInstance['affixes'][number]['stat'], op: 'pct' as ItemInstance['affixes'][number]['op'], value: 0.06 + i * 0.03 } : null;
  };
  const n = rarity === 'common' ? 0 : rarity === 'uncommon' ? 1 : rarity === 'rare' ? 2 : 3;
  const list: ItemInstance['affixes'] = [];
  for (let i = 0; i < n; i++) {
    const a = pick(i);
    if (a) list.push(a);
  }
  return { uid, base, rarity, ilvl: 14, implicit: [], affixes: list, upgrade: 0 };
}

const OFFLINE: LinkStats = { rtt: 0, jitter: 0, loss: 0, route: 'unknown', bytesIn: 0, bytesOut: 0, quality: 0 };

export class HudMockGame implements GameClient {
  readonly role: GameRole;
  readonly localPlayer: number;
  readonly run: RunState;
  readonly hud: PlayerHud;
  partnerHud: GameClient['partnerHud'];
  layout: RoomLayout | null;
  readonly session = null;
  readonly proposal = null;
  /** Everything the UI sent (assertions in the e2e script). */
  readonly commands: PlayerCommand[] = [];
  readonly input: PlayerInput = { seq: 0, mx: 0, my: 0, buttons: 0, ax: 0, ay: 0 };
  /** Largest stick magnitude / button mask seen (multi-touch assertions). */
  readonly seen = { move: 0, buttons: 0, moveWhileAttack: false, aim: false };
  paused = false;

  private readonly events = new Emitter<GameClientEvents>();
  private readonly frame: FrameView;
  readonly me: ViewEntity;
  private readonly partner: ViewEntity | null;
  readonly enemies: ViewEntity[] = [];
  private boss: ViewEntity | null = null;
  private time = 0;
  private lastRev = -1;
  private gid = 1;
  private timers = { telegraph: 2.5, synergy: 5, loot: 3.2, pickup: 1.5, partnerVote: -1, boonClear: -1, partnerReady: -1, dialogChoice: -1, hit: -1 };
  private link = { connected: true, reconnecting: false, stats: { rtt: 48, jitter: 6, loss: 0, route: 'host', bytesIn: 0, bytesOut: 0, quality: 4 } as LinkStats };
  private dialogLines = 0;
  private linkT = 0.8;

  constructor(private readonly o: HudMockOptions) {
    this.role = o.role;
    this.localPlayer = o.role === 'client' ? 1 : 0;
    const coop = o.role !== 'solo';
    const cls = DB.classes.find(o.classId);
    const slots: SlotHud[] = [];
    for (let i = 0; i < SLOT_COUNT; i++) slots.push(slot('', 0));
    if (cls) {
      slots[Slot.Basic] = slot(Object.values(cls.basicAttacks)[0] ?? '', 0);
      slots[Slot.Skill1] = slot(cls.starterSkills[0], 6);
      slots[Slot.Skill2] = slot(cls.starterSkills[1], 10);
      slots[Slot.Skill3] = slot(cls.starterSkills[2], 14);
      slots[Slot.Dash] = slot(cls.dash, 4, 2);
      slots[Slot.Ultimate] = slot(cls.specs[0].ultimate, 0);
    }
    const buffs: BuffHud[] = [
      { id: 'haste', name: 'Eile', icon: 'speed:lightning', t: 7.4, stacks: 1, debuff: false },
      { id: 'blutrausch', name: 'Blutrausch', icon: 'rage:blood', t: -1, stacks: 4, debuff: false },
      { id: 'burn', name: 'Brennen', icon: 'flame:fire', t: 2.6, stacks: 2, debuff: true },
    ];
    this.hud = {
      player: this.localPlayer,
      ent: 1,
      hp: 318,
      maxHp: 420,
      shield: 46,
      resource: 62,
      resourceMax: 100,
      moveSpeed: 5,
      radius: 0.4,
      moveFlags: { inverted: false, flying: false },
      slots,
      ultCharge: 0.72,
      potions: 2,
      potionsMax: 3,
      potionCd: 0,
      soulActCd: 0,
      soulActUsable: false,
      reviveTokens: 2,
      downedT: -1,
      reviveProgress: 0,
      buffs,
      interact: null,
      boons: {},
      stats: { dps: 0, damageDone: 0, damageTaken: 0, healingDone: 0, kills: 0, downs: 0, revives: 0 },
      rev: 0,
    };
    this.partnerHud = coop ? { hp: 260, maxHp: 380, shield: 0, downedT: -1, reviveProgress: 0, ultCharge: 1 } : null;
    const names: [string, string] = this.localPlayer === 0 ? ['Lyra', 'Tharok'] : ['Tharok', 'Lyra'];
    const classes: [ClassId, ClassId] = this.localPlayer === 0 ? [o.classId, o.partnerClass] : [o.partnerClass, o.classId];
    this.run = {
      rev: 1,
      scene: 'expedition' as RunState['scene'],
      phase: 'combat',
      paused: false,
      pauseReason: '',
      expedition: {
        setup: { regionId: 'fluesterwald', expeditionId: 'free', difficulty: 'wanderer', modifiers: [], seed: 7, ngPlus: false },
        name: 'Der Saum des Waldes',
        map: {
          nodes: [
            { id: 0, layer: 0, lane: 1, type: 'start', next: [1, 2] },
            { id: 1, layer: 1, lane: 0, type: 'combat', next: [3, 4, 5] },
            { id: 2, layer: 1, lane: 2, type: 'treasure', next: [4, 5] },
            { id: 3, layer: 2, lane: 0, type: 'elite', next: [6], hint: 'elite' },
            { id: 4, layer: 2, lane: 1, type: 'merchant', next: [6], hint: 'safe' },
            { id: 5, layer: 2, lane: 2, type: 'shrine', next: [6], hint: 'rich' },
            { id: 6, layer: 3, lane: 1, type: 'boss', next: [] },
          ],
          current: 1,
          visited: [0, 1],
          choices: [],
        },
        roomIndex: 2,
        roomType: 'combat',
        time: 387,
        shards: 142,
        keys: 1,
        rewardMul: 1.15,
        modifiers: [],
      },
      objective: 'Besiege alle Gegner',
      wave: 2,
      waves: 3,
      enemiesLeft: 5,
      soulEnergy: 58,
      soulEnergyMax: 100,
      boss: null,
      votes: [-1, -1],
      ready: [false, false],
      voteResult: null,
      abandon: [false, false],
      dialog: null,
      cutscene: null,
      event: null,
      shop: null,
      boonChoice: [null, null],
      challenge: null,
      summary: null,
      players: [
        { name: names[0], classId: classes[0], level: 12, connected: true, soulAct: 'seelenstoss' },
        coop ? { name: names[1], classId: classes[1], level: 11, connected: true, soulAct: 'seelenbarriere' } : null,
      ],
      training: null,
    };
    if (this.localPlayer === 1) this.run.players[1] = { name: names[1], classId: classes[1], level: 12, connected: true, soulAct: 'seelenstoss' };

    this.me = ent(1, EntKind.Player, 12, 9);
    this.me.extra = this.localPlayer;
    this.partner = coop ? ent(2, EntKind.Player, 14.5, 10.2) : null;
    if (this.partner) this.partner.extra = this.localPlayer === 0 ? 1 : 0;
    this.frame = { time: 0, roomId: 2, count: 0, ents: [], localEnt: 1, partnerEnt: coop ? 2 : 0, removed: [], soulEnergy: 58, bossHp: -1 };
    this.layout = { roomId: 2, scene: 'expedition' as RoomLayout['scene'], roomType: 'combat', theme: 'harness', seed: 1, w: 24, h: 18, tiles: new Uint8Array(24 * 18), props: [], hazards: [], lights: [], spawns: [{ x: 12, y: 9 }], weather: '', darkness: 0, tags: { center: { x: 12, y: 9 }, boss: { x: 12, y: 5 }, npc: { x: 16, y: 6 }, exit: { x: 12, y: 2 }, seal: { x: 8, y: 6 } } };
    this.spawnWave(5);
    this.setup(o.scenario);
    this.rebuild();
  }

  // ── scenario setup ─────────────────────────────────────────────────────────
  private spawnWave(n: number): void {
    this.enemies.length = 0;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + 0.6;
      const e = ent(10 + i, EntKind.Enemy, 12 + Math.cos(a) * (4.5 + (i % 2)), 9 + Math.sin(a) * (3.2 + (i % 3) * 0.4));
      e.hp = e.maxHp = 80;
      if (i === 0) e.flags |= EntFlag.Elite;
      this.enemies.push(e);
    }
    this.run.enemiesLeft = n;
  }

  private summary(success: boolean): RunSummary {
    const p = this.run.players;
    return {
      success,
      regionId: 'fluesterwald',
      expeditionId: 'free',
      difficulty: 'wanderer',
      modifiers: [],
      duration: 1127,
      rooms: success ? 9 : 6,
      kills: success ? 214 : 131,
      elites: success ? 6 : 3,
      bossKilled: null,
      synergies: 17,
      players: [
        { name: p[0]?.name ?? 'Lyra', classId: p[0]?.classId ?? this.o.classId, damage: 184320, healing: 12480, downs: 1, revives: 2, topAbility: this.hud.slots[Slot.Skill1]?.ability ?? '' },
        ...(p[1] ? [{ name: p[1].name, classId: p[1].classId, damage: 151870, healing: 3120, downs: 2, revives: 1, topAbility: '' }] : []),
      ],
      loot: [
        { player: this.localPlayer, item: item('r1', 'legendary', 1) },
        { player: this.localPlayer, item: item('r2', 'epic', 2) },
        { player: this.localPlayer, item: item('r3', 'rare', 3) },
        { player: this.localPlayer, item: item('r4', 'rare', 4) },
        { player: this.localPlayer, item: item('r5', 'uncommon', 5) },
        { player: this.localPlayer === 0 ? 1 : 0, item: item('r6', 'rare', 6) },
        { player: this.localPlayer === 0 ? 1 : 0, item: item('r7', 'uncommon', 7) },
      ],
      gold: success ? 1840 : 920,
      xp: success ? 5200 : 2100,
      soulShards: success ? 14 : 5,
      materials: Object.fromEntries(DB.materials.all().slice(0, 3).map((m, i) => [m.id, 6 - i * 2])),
      rewardMul: 1.15,
      quests: success ? DB.quests.all().slice(0, 2).map((q) => q.id) : [],
      newLore: success ? DB.lore.all().slice(0, 2).map((l) => l.id) : [],
    };
  }

  private setup(s: HudScenario): void {
    const run = this.run;
    const hud = this.hud;
    const c = this.o.content;
    switch (s) {
      case 'fight':
        break;
      case 'boss': {
        this.enemies.length = 2;
        run.enemiesLeft = 3;
        const b = (this.boss = ent(40, EntKind.Enemy, 12, 5.2));
        b.flags |= EntFlag.Boss;
        b.hp = 6400;
        b.maxHp = 10000;
        run.expedition!.roomType = 'boss';
        run.objective = 'Besiege den Waldhüter';
        run.wave = run.waves = 0;
        run.boss = { ent: 40, def: 'boss_waldhueter', name: 'Der Waldhüter', title: 'Erster Siegelwächter', phase: 1, phaseCount: 3, phaseName: 'Erwachte Wurzeln', special: 0.55, specialLabel: 'Rindenpanzer' };
        this.frame.bossHp = 0.64;
        run.soulEnergy = 100;
        hud.soulActUsable = true;
        hud.ultCharge = 1;
        break;
      }
      case 'downed':
        hud.hp = 0;
        hud.shield = 0;
        hud.downedT = 24;
        hud.buffs.length = 0;
        this.me.flags |= EntFlag.Downed;
        break;
      case 'partner_downed':
        if (this.partnerHud && this.partner) {
          this.partnerHud.hp = 0;
          this.partnerHud.downedT = 19;
          this.partner.flags |= EntFlag.Downed;
          this.partner.x = this.me.x + 1.2;
          this.partner.y = this.me.y + 0.4;
          hud.interact = { ent: 2, prompt: 'Wiederbeleben', hold: 2.5, progress: 0.35 };
          hud.reviveProgress = 0.35;
        }
        hud.hp = 96;
        break;
      case 'doors': {
        this.enemies.length = 0;
        run.phase = 'choice';
        run.enemiesLeft = 0;
        run.wave = run.waves = 0;
        run.objective = 'Wählt euren Weg';
        run.expedition!.map.choices = [3, 4, 5];
        run.votes = this.role === 'solo' ? [1, -1] : [1, 2];
        break;
      }
      case 'dialog':
      case 'dialog_line': {
        this.enemies.length = 0;
        run.phase = 'dialog';
        run.enemiesLeft = 0;
        const def = DB.dialogs.find(c.dialog);
        this.dialogLines = def ? def.lines.length : 1;
        run.dialog = s === 'dialog' ? { id: c.dialog, line: Math.max(0, this.dialogLines - 1), choosing: true } : { id: c.dialog, line: 0, choosing: false };
        if (s === 'dialog' && this.role !== 'solo') run.votes[this.localPlayer === 0 ? 1 : 0] = 1;
        break;
      }
      case 'cutscene':
        this.enemies.length = 0;
        run.phase = 'cutscene';
        run.enemiesLeft = 0;
        run.cutscene = c.cutscene;
        break;
      case 'boon':
        this.enemies.length = 0;
        run.phase = 'cleared';
        run.enemiesLeft = 0;
        run.objective = 'Raum gesäubert';
        hud.boons[c.boons[1]] = 1;
        run.boonChoice[this.localPlayer] = { options: [...c.boons], picked: -1, rerolls: 1 };
        if (this.role !== 'solo') run.boonChoice[this.localPlayer === 0 ? 1 : 0] = { options: [...c.boons], picked: -1 };
        break;
      case 'shop':
        this.enemies.length = 0;
        run.phase = 'cleared';
        run.enemiesLeft = 0;
        run.objective = 'Der Händler wartet';
        run.expedition!.roomType = 'merchant';
        run.shop = {
          offers: [
            { kind: 'item', name: 'Ausrüstung', desc: '', icon: 'sword', price: 120, items: [item('s1', 'epic', 11), item('s1b', 'epic', 12)], sold: 0 },
            { kind: 'item', name: 'Ausrüstung', desc: '', icon: 'armor', price: 85, items: [item('s2', 'rare', 13), item('s2b', 'rare', 14)], sold: 0 },
            { kind: 'heal', name: 'Heiltrunk des Händlers', desc: 'Stellt sofort 40 % deines Lebens wieder her.', icon: 'potion:blood', price: 30, sold: 0 },
            { kind: 'boon', name: 'Gesegnete Reliquie', desc: 'Gewährt einen zufälligen Segen von mindestens seltener Güte.', icon: 'relic:holy', price: 160, sold: 0 },
            { kind: 'key', name: 'Rostiger Schlüssel', desc: 'Öffnet eine verschlossene Truhe oder Geheimkammer.', icon: 'key:gold', price: 45, sold: 1 << this.localPlayer },
            { kind: 'reroll', name: 'Neue Auslage', desc: 'Der Händler kramt andere Ware hervor.', icon: 'dice', price: 20, sold: 0 },
          ],
        };
        break;
      case 'event':
      case 'event_result':
        this.enemies.length = 0;
        run.phase = 'event';
        run.enemiesLeft = 0;
        run.event = { id: c.event, resultText: s === 'event_result' ? (DB.events.find(c.event)?.options[0]?.outcomes[0]?.text ?? 'Etwas hat sich verändert.') : null };
        if (this.role !== 'solo' && s === 'event') run.votes[this.localPlayer === 0 ? 1 : 0] = 0;
        break;
      case 'results':
      case 'failed':
        this.enemies.length = 0;
        run.phase = s === 'results' ? 'results' : 'failed';
        run.enemiesLeft = 0;
        run.summary = this.summary(s === 'results');
        if (this.role !== 'solo') run.ready[this.localPlayer === 0 ? 1 : 0] = s === 'results';
        break;
      case 'reconnect':
        run.paused = true;
        run.pauseReason = 'partner_disconnected';
        this.link = { connected: false, reconnecting: true, stats: OFFLINE };
        if (run.players[this.localPlayer === 0 ? 1 : 0]) run.players[this.localPlayer === 0 ? 1 : 0]!.connected = false;
        break;
      case 'hub':
        this.enemies.length = 0;
        run.scene = 'hub' as RunState['scene'];
        run.phase = 'idle';
        run.expedition = null;
        run.objective = '';
        run.wave = run.waves = 0;
        run.enemiesLeft = 0;
        hud.hp = hud.maxHp;
        hud.shield = 0;
        hud.buffs.length = 0;
        hud.interact = { ent: 60, prompt: 'Mit Brannok sprechen', hold: 0, progress: 0 };
        break;
      case 'challenge':
        run.expedition!.roomType = 'challenge';
        run.objective = 'Haltet die Stellung';
        run.challenge = { text: 'Überlebt, bis das Siegel geladen ist', timeLeft: 42, progress: 7, goal: 12 };
        break;
      default:
        break;
    }
    if (s === 'doors') {
      const def = DB.interactables.has(c.exit) ? DB.interactables.index(c.exit) : 0;
      [6.5, 12, 17.5].forEach((x, i) => {
        const d = ent(50 + i, EntKind.Interactable, x, 6.2 + Math.abs(i - 1) * 0.5);
        d.def = def;
        this.doors.push(d);
      });
    }
  }

  private readonly doors: ViewEntity[] = [];

  /** Put something into the room that only stands there (chest, orb …). */
  place(kind: number, def: number, x: number, y: number): void {
    const e = ent(70 + this.doors.length, kind, x, y);
    e.def = def;
    this.doors.push(e);
    this.rebuild();
  }

  private rebuild(): void {
    const f = this.frame;
    f.ents.length = 0;
    f.ents.push(this.me);
    if (this.partner) f.ents.push(this.partner);
    for (const e of this.enemies) f.ents.push(e);
    if (this.boss) f.ents.push(this.boss);
    for (const d of this.doors) f.ents.push(d);
    f.count = f.ents.length;
  }

  private touch(): void {
    this.run.rev++;
  }

  emit(e: SimEvent): void {
    this.o.onEvent(e);
    this.events.emit('event', e);
  }

  // ── GameClient ─────────────────────────────────────────────────────────────
  on<K extends keyof GameClientEvents>(event: K, fn: (payload: GameClientEvents[K]) => void): () => void {
    return this.events.on(event, fn);
  }

  setInput(input: PlayerInput): void {
    const i = this.input;
    i.seq = input.seq;
    i.mx = input.mx;
    i.my = input.my;
    i.buttons = input.buttons;
    i.ax = input.ax;
    i.ay = input.ay;
    const mag = Math.hypot(input.mx, input.my);
    if (mag > this.seen.move) this.seen.move = mag;
    this.seen.buttons |= input.buttons;
    if (mag > 0.3 && (input.buttons & Btn.Attack) !== 0) this.seen.moveWhileAttack = true;
    if (input.ax !== 0 || input.ay !== 0) this.seen.aim = true;
  }

  command(cmd: PlayerCommand): void {
    this.commands.push(cmd);
    const run = this.run;
    const hud = this.hud;
    const local = this.localPlayer;
    const other = local === 0 ? 1 : 0;
    const coop = this.role !== 'solo';
    switch (cmd.c) {
      case 'cast': {
        const s = hud.slots[cmd.slot];
        if (!s || s.ability === '') break;
        if (cmd.slot === Slot.Ultimate) {
          if (hud.ultCharge < 1) break;
          hud.ultCharge = 0;
          this.emit({ t: 'shake', amount: 0.6, dur: 0.4 });
        } else if (s.maxCharges > 1) {
          if (s.charges <= 0) break;
          s.charges--;
          if (s.cd <= 0) s.cd = s.cdMax;
        } else if (s.cd > 0) break;
        else s.cd = s.cdMax;
        this.emit({ t: 'cast', ent: hud.ent, ability: s.ability, x: this.me.x, y: this.me.y, dir: this.me.facing, windup: 0.2 });
        break;
      }
      case 'potion':
        if (hud.potions > 0 && hud.potionCd <= 0) {
          hud.potions--;
          hud.potionCd = 8;
          hud.hp = Math.min(hud.maxHp, hud.hp + hud.maxHp * 0.4);
        }
        break;
      case 'soulAct':
        if (hud.soulActUsable) {
          run.soulEnergy = Math.max(0, run.soulEnergy - 50);
          hud.soulActCd = 6;
          this.emit({ t: 'soulAct', id: 'seelenstoss', player: local, resonance: false, x: this.me.x, y: this.me.y });
          this.touch();
        }
        break;
      case 'interact':
        if (run.scene === ('hub' as RunState['scene'])) {
          run.phase = 'dialog';
          run.dialog = { id: this.o.content.dialog, line: 0, choosing: false };
          this.dialogLines = DB.dialogs.find(this.o.content.dialog)?.lines.length ?? 1;
          hud.interact = null;
          this.touch();
        }
        break;
      case 'vote':
        run.votes[local] = cmd.choice;
        run.voteResult = null;
        if (coop) this.timers.partnerVote = 1.2;
        else run.voteResult = { choice: cmd.choice, tie: false };
        this.touch();
        break;
      case 'dialogNext':
        if (run.dialog && !run.dialog.choosing) {
          const def = DB.dialogs.find(run.dialog.id);
          if (run.dialog.line + 1 < this.dialogLines) run.dialog = { id: run.dialog.id, line: run.dialog.line + 1, choosing: false };
          else if (def?.choices?.length) run.dialog = { id: run.dialog.id, line: run.dialog.line, choosing: true };
          else {
            run.dialog = null;
            run.phase = 'idle';
          }
          this.touch();
        } else if (run.event && run.event.resultText !== null) {
          run.event = null;
          run.phase = 'cleared';
          this.touch();
        }
        break;
      case 'skipCutscene':
        break;
      case 'cutsceneDone':
        if (run.cutscene === cmd.id) {
          run.cutscene = null;
          run.phase = 'combat';
          this.spawnWave(4);
          this.rebuild();
          this.touch();
        }
        break;
      case 'boonPick': {
        const b = run.boonChoice[local];
        if (b && b.picked < 0) {
          b.picked = cmd.option;
          const id = b.options[cmd.option];
          if (id) hud.boons[id] = (hud.boons[id] ?? 0) + 1;
          hud.rev++;
          this.timers.boonClear = 1.6;
          const pb = run.boonChoice[other];
          if (pb) pb.picked = 0;
          this.touch();
        }
        break;
      }
      case 'boonReroll': {
        const b = run.boonChoice[local];
        if (b && (b.rerolls ?? 0) > 0) {
          b.rerolls = (b.rerolls ?? 1) - 1;
          b.options = [b.options[2] ?? '', b.options[0] ?? '', b.options[1] ?? ''];
          this.touch();
        }
        break;
      }
      case 'shopBuy': {
        const offer = run.shop?.offers[cmd.offer];
        const exp = run.expedition;
        if (offer && exp && exp.shards >= offer.price && !(offer.sold & (1 << local))) {
          exp.shards -= offer.price;
          offer.sold |= 1 << local;
          const it = offer.items?.[local];
          this.emit({ t: 'grant', gid: this.gid++, player: local, items: it ? [it] : undefined, source: 'shop' });
          this.touch();
        }
        break;
      }
      case 'eventPick':
        if (run.event && run.event.resultText === null) {
          run.votes[local] = cmd.option;
          const def = DB.events.find(run.event.id);
          run.event = { id: run.event.id, resultText: def?.options[cmd.option]?.outcomes[0]?.text ?? 'Etwas hat sich verändert.' };
          this.touch();
        }
        break;
      case 'ready':
        run.ready[local] = cmd.ready;
        if (cmd.ready && coop && !run.ready[other]) this.timers.partnerReady = 1.5;
        this.touch();
        break;
      case 'abandon':
        if (run.abandon) run.abandon[local] = true;
        this.touch();
        break;
      default:
        break;
    }
  }

  requestExpedition(): void {}
  cancelProposal(): void {}
  requestScene(): void {}
  updateLoadout(): void {}
  reportProgress(): void {}
  reportHubUpgrade(): void {}

  setPaused(on: boolean): void {
    this.paused = on;
    const run = this.run;
    if (run.pauseReason === 'partner_disconnected' && !on) {
      // host continues alone
      run.pauseReason = '';
      run.paused = false;
      this.link = { connected: false, reconnecting: false, stats: OFFLINE };
      this.events.emit('link', this.link);
    } else {
      run.paused = on;
      run.pauseReason = on ? 'menu' : '';
    }
    this.touch();
  }

  leave(reason?: string): void {
    this.events.emit('closed', { reason: reason ?? '' });
  }

  /** Harness hooks: simulate link changes. */
  setLink(connected: boolean, reconnecting: boolean, quality = 4, rtt = 48): void {
    this.link = { connected, reconnecting, stats: { rtt, jitter: 6, loss: 0, route: 'host', bytesIn: 0, bytesOut: 0, quality } };
    this.events.emit('link', this.link);
  }
  get linkState(): { connected: boolean; reconnecting: boolean; stats: LinkStats | null } {
    return this.link;
  }

  // ── script ─────────────────────────────────────────────────────────────────
  update(dt: number): FrameView {
    const run = this.run;
    const hud = this.hud;
    const f = this.frame;
    f.time += dt;
    if (this.lastRev < 0) {
      // first frame: announce the link state the way a session would
      this.events.emit('link', this.link);
      this.lastRev = run.rev;
    }
    // a session reports fresh link statistics about once per second
    this.linkT += dt;
    if (this.linkT >= 1 && this.role !== 'solo') {
      this.linkT = 0;
      if (this.link.connected) this.link.stats.rtt = 44 + Math.round(Math.sin(f.time) * 6);
      this.events.emit('link', this.link);
    }
    if (!run.paused) this.script(dt);
    f.soulEnergy = run.soulEnergy;
    if (run.rev !== this.lastRev) {
      this.lastRev = run.rev;
      this.events.emit('run', run);
    }
    return f;
  }

  private script(dt: number): void {
    const run = this.run;
    const hud = this.hud;
    const t = this.timers;
    this.time += dt;
    const inp = this.input;
    const alive = hud.downedT < 0;
    const scenario = this.o.scenario;

    // movement
    const speed = alive ? 5 : 1.2;
    this.me.x = Math.max(1, Math.min(23, this.me.x + inp.mx * speed * dt));
    this.me.y = Math.max(1, Math.min(17, this.me.y + inp.my * speed * dt));
    if (inp.mx !== 0 || inp.my !== 0) this.me.facing = Math.atan2(inp.my, inp.mx);
    if (this.partner && this.partnerHud && this.partnerHud.downedT < 0 && !this.awayHold) {
      this.partner.x = 14.5 + Math.cos(this.time * 0.7) * 2.2;
      this.partner.y = 10.2 + Math.sin(this.time * 0.9) * 1.6;
      this.partner.facing = this.time;
    }

    // cooldowns, resources
    for (const s of hud.slots) {
      if (s.cd > 0) {
        s.cd = Math.max(0, s.cd - dt);
        if (s.cd === 0 && s.maxCharges > 1 && s.charges < s.maxCharges) {
          s.charges++;
          if (s.charges < s.maxCharges) s.cd = s.cdMax;
        }
      }
    }
    // what enemies took away comes back
    for (const s of hud.slots) if (s.locked !== undefined && (s.locked -= dt) <= 0) s.locked = undefined;
    if (hud.soulActLock !== undefined && (hud.soulActLock -= dt) <= 0) hud.soulActLock = undefined;
    if (hud.potionCd > 0) hud.potionCd = Math.max(0, hud.potionCd - dt);
    if (hud.soulActCd > 0) hud.soulActCd = Math.max(0, hud.soulActCd - dt);
    hud.resource = Math.min(hud.resourceMax, hud.resource + dt * 4);
    const skill3 = hud.slots[Slot.Skill3];
    if (skill3) skill3.usable = hud.resource >= 30 || scenario !== 'fight';
    hud.slots[Slot.Ultimate]!.usable = hud.ultCharge >= 1;
    for (const b of hud.buffs) if (b.t > 0) b.t = b.t - dt > 0.2 ? b.t - dt : 9.9;
    if (hud.downedT >= 0 && scenario === 'downed') hud.downedT = Math.max(3, hud.downedT - dt);
    if (this.partnerHud && this.partnerHud.downedT >= 0) this.partnerHud.downedT = Math.max(3, this.partnerHud.downedT - dt);
    if (run.expedition && (run.phase === 'combat' || run.phase === 'choice')) run.expedition.time += dt;
    if (run.challenge) run.challenge.timeLeft = Math.max(0, run.challenge.timeLeft - dt);

    // revive while the interact button is held
    if (hud.interact && hud.interact.hold > 0 && this.partnerHud && this.partnerHud.downedT >= 0) {
      if (inp.buttons & Btn.Interact) {
        hud.interact.progress = Math.min(1, hud.interact.progress + dt / hud.interact.hold);
        hud.reviveProgress = this.partnerHud.reviveProgress = hud.interact.progress;
        if (hud.interact.progress >= 1 && this.partner) {
          this.partnerHud.downedT = -1;
          this.partnerHud.hp = this.partnerHud.maxHp * 0.4;
          this.partnerHud.reviveProgress = 0;
          this.partner.flags &= ~EntFlag.Downed;
          hud.interact = null;
          hud.reviveProgress = 0;
          hud.reviveTokens = Math.max(0, hud.reviveTokens - 1);
          this.emit({ t: 'revived', player: this.localPlayer === 0 ? 1 : 0, by: this.localPlayer });
        }
      }
    }

    const combat = run.phase === 'combat';
    if (combat && alive) {
      // soul energy and ultimate build up
      const before = Math.floor(run.soulEnergy);
      run.soulEnergy = Math.min(run.soulEnergyMax, run.soulEnergy + dt * 3.5);
      hud.soulActUsable = run.soulEnergy >= 50 && hud.soulActCd <= 0 && hud.soulActLock === undefined;
      hud.ultCharge = Math.min(1, hud.ultCharge + dt * 0.03);
      if (Math.floor(run.soulEnergy) !== before && Math.floor(run.soulEnergy) % 10 === 0) this.touch();

      // attacking hurts the nearest enemy
      const basic = hud.slots[Slot.Basic]!;
      basic.active = (inp.buttons & Btn.Attack) !== 0;
      if (basic.active) {
        let best: ViewEntity | null = null;
        let bd = 1e9;
        for (const e of this.boss ? [...this.enemies, this.boss] : this.enemies) {
          const d = Math.hypot(e.x - this.me.x, e.y - this.me.y);
          if (d < bd) {
            bd = d;
            best = e;
          }
        }
        if (best) {
          this.me.facing = Math.atan2(best.y - this.me.y, best.x - this.me.x);
          best.hp -= dt * (best === this.boss ? 260 : 120);
          hud.resource = Math.min(hud.resourceMax, hud.resource + dt * 10);
          if (best === this.boss) {
            this.frame.bossHp = Math.max(0.02, best.hp / best.maxHp);
          } else if (best.hp <= 0) {
            this.enemies.splice(this.enemies.indexOf(best), 1);
            run.enemiesLeft = Math.max(0, run.enemiesLeft - 1);
            this.emit({ t: 'pickup', player: this.localPlayer, kind: PickupKind.Gold, amount: 14, x: best.x, y: best.y });
            if (this.enemies.length === 0 && !this.boss) {
              run.wave = Math.min(run.waves, run.wave + 1);
              this.spawnWave(5);
              this.emit({ t: 'announce', text: `Welle ${run.wave}`, sub: 'Sie kommen aus dem Unterholz', style: 'objective' });
            }
            this.rebuild();
            this.touch();
          }
        }
      }
      // enemies drift towards the player
      for (const e of this.enemies) {
        const dx = this.me.x - e.x;
        const dy = this.me.y - e.y;
        const d = Math.hypot(dx, dy);
        if (d > 1.6) {
          e.x += (dx / d) * dt * 0.8;
          e.y += (dy / d) * dt * 0.8;
        }
        e.facing = Math.atan2(dy, dx);
      }
      // boss mechanics
      if (this.boss && run.boss) {
        const sp = 0.5 + Math.sin(this.time * 0.5) * 0.35;
        if (Math.abs(sp - run.boss.special) > 0.02) run.boss.special = sp;
        const fr = this.frame.bossHp;
        const phase = fr < 0.33 ? 2 : fr < 0.66 ? 1 : 0;
        if (phase !== run.boss.phase) {
          run.boss.phase = phase;
          run.boss.phaseName = ['Wächter des Hains', 'Erwachte Wurzeln', 'Zorn des Waldes'][phase] ?? '';
          this.emit({ t: 'bossPhase', boss: 40, phase, name: run.boss.phaseName });
          this.emit({ t: 'announce', text: run.boss.phaseName, sub: `Phase ${phase + 1}`, style: 'phase' });
          this.touch();
        }
      }
      // telegraphed hit on the player
      t.telegraph -= dt;
      if (t.telegraph <= 0) {
        t.telegraph = 5.5;
        this.emit({ t: 'telegraph', id: this.gid++, shape: { k: 'circle', r: 1.8 }, x: this.me.x, y: this.me.y, dir: 0, dur: 1.2, hostile: true, style: 'danger' });
        this.hitAt = { x: this.me.x, y: this.me.y };
        t.hit = 1.2;
      }
      if (t.hit > 0) {
        t.hit -= dt;
        if (t.hit <= 0 && this.hitAt && Math.hypot(this.me.x - this.hitAt.x, this.me.y - this.hitAt.y) < 1.8) {
          const dmg = 34;
          const absorbed = Math.min(hud.shield, dmg);
          hud.shield -= absorbed;
          hud.hp = Math.max(40, hud.hp - (dmg - absorbed));
          this.emit({ t: 'damage', target: hud.ent, source: 10, amount: dmg, dtype: 'physical', crit: false, kill: false, x: this.me.x, y: this.me.y });
        }
      }
      t.synergy -= dt;
      if (t.synergy <= 0 && this.role !== 'solo') {
        t.synergy = 11;
        const syn = DB.synergies.find('feuersturm') ?? DB.synergies.all()[0];
        if (syn) this.emit({ t: 'synergy', id: syn.id, x: this.me.x, y: this.me.y, players: 3 });
      }
      t.loot -= dt;
      if (t.loot <= 0) {
        t.loot = 9;
        const rar: Rarity[] = ['rare', 'legendary', 'uncommon', 'epic'];
        const r = rar[this.gid % rar.length] as Rarity;
        this.emit({ t: 'grant', gid: this.gid, player: this.localPlayer, items: [item(`g${this.gid}`, r, this.gid)], source: 'drop' });
        this.gid++;
      }
    }

    // partner reactions
    const other = this.localPlayer === 0 ? 1 : 0;
    if (t.partnerVote > 0) {
      t.partnerVote -= dt;
      if (t.partnerVote <= 0) {
        if (run.votes[other] < 0) run.votes[other] = run.votes[this.localPlayer];
        const mine = run.votes[this.localPlayer];
        const theirs = run.votes[other];
        run.voteResult = { choice: mine, tie: mine !== theirs };
        this.touch();
      }
    }
    if (t.boonClear > 0) {
      t.boonClear -= dt;
      if (t.boonClear <= 0) {
        run.boonChoice[0] = run.boonChoice[1] = null;
        this.touch();
      }
    }
    if (t.partnerReady > 0) {
      t.partnerReady -= dt;
      if (t.partnerReady <= 0) {
        run.ready[other] = true;
        this.touch();
      }
    }
  }

  private hitAt: { x: number; y: number } | null = null;

  /** Scripted beats for screenshots: fire the events a scene wants to show immediately. */
  stage(what: 'announce_boss' | 'announce_region' | 'synergy' | 'loot' | 'resonance' | 'warning' | (string & {})): void {
    const me = this.me;
    switch (what) {
      case 'announce_boss':
        this.emit({ t: 'announce', text: 'Der Waldhüter', sub: 'Erster Siegelwächter', style: 'boss' });
        break;
      case 'announce_region':
        this.emit({ t: 'announce', text: 'Der Flüsterwald', sub: 'Kapitel I – Was die Blätter sagen', style: 'region' });
        break;
      case 'warning':
        this.emit({ t: 'announce', text: 'Die Finsternis verdichtet sich', sub: 'Verstärkung trifft ein', style: 'warning' });
        break;
      case 'synergy': {
        const syn = DB.synergies.find('feuersturm') ?? DB.synergies.all()[0];
        if (syn) this.emit({ t: 'synergy', id: syn.id, x: me.x, y: me.y, players: 3 });
        break;
      }
      case 'loot':
        this.emit({ t: 'grant', gid: this.gid++, player: this.localPlayer, items: [item('st1', 'legendary', 21), item('st2', 'rare', 22)], gold: 120, source: 'chest' });
        this.emit({ t: 'pickup', player: this.localPlayer, kind: PickupKind.Shards, amount: 12, x: me.x, y: me.y });
        break;
      case 'resonance':
        this.emit({ t: 'soulAct', id: 'seelenbarriere', player: this.localPlayer === 0 ? 1 : 0, resonance: false, x: me.x, y: me.y });
        break;
      default:
        SIGNALS[what]?.(this);
        break;
    }
  }

  /** Move the partner far away (off-screen arrow). */
  partnerAway(): void {
    if (this.partner && this.partnerHud) {
      this.partnerHud.downedT = this.partnerHud.downedT >= 0 ? this.partnerHud.downedT : -1;
      this.awayHold = true;
      this.partner.x = 40;
      this.partner.y = -6;
    }
  }
  private awayHold = false;
}
