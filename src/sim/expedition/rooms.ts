/**
 * Room logic per room type. A RoomLogic is a set of module-level functions (no closures per tick):
 *
 *   request?(s, node, info, req)  adjust the RoomRequest before the layout is generated (staging, arena, variant)
 *   start(s)                      after the intro: spawn / enable things, start a fight or open the doors
 *   step?(s, dt)                  every tick while the room is active or the doors are open
 *   always?(s, dt)                every tick regardless of the stage (timers that must not stop)
 *   interact?(s, it, player)      an interactable of the room was used (dispatch by `it.tag`)
 *   death?(s, actor)              an enemy died
 *   command?(s, player, cmd)      room specific commands (shopBuy, eventPick …); return true if consumed
 *   leave?(s)                     the players walked through a door
 *
 * To add a room type: write a RoomLogic, add it to ROOM_LOGIC and give the generators a staging
 * (src/sim/world/staging.ts). See docs/WORLD_GUIDE.md.
 */
import { NGPLUS_FLAG, decisionsIn } from '../../data/decisions';
import { DB, isBossDef } from '../../data/registry';
import type { BossDef, EnemyDef } from '../../data/types';
import type { RoomType } from '../../shared/ids';
import type { MapNode, PlayerCommand } from '../api';
import { killActor } from '../combat/damage';
import { restHeal } from '../coop/runflags';
import { TEAM_ENEMY, type Actor, type Interactable } from '../core/entities';
import { spawnEnemy } from '../enemies/spawn';
import { spawnInteractable } from '../interact';
import type { RoomRequest } from '../world/roomgen';
import type { NodeInfo } from './map';
import { modActive, modNumber, modSum } from './modifiers';
import { CHALLENGE_LOGIC, PUZZLE_LOGIC } from './puzzle';
import type { ExpeditionScene } from './scene';
import { EVENT_LOGIC, MERCHANT_LOGIC, SHRINE_LOGIC, findLore } from './services';
import type { StoryItem } from './story';
import { consume, enable } from './util';

export { consume, enable };

export interface RoomLogic {
  request?(s: ExpeditionScene, node: MapNode, info: NodeInfo, req: RoomRequest): void;
  start(s: ExpeditionScene): void;
  step?(s: ExpeditionScene, dt: number): void;
  always?(s: ExpeditionScene, dt: number): void;
  interact?(s: ExpeditionScene, it: Interactable, player: number): void;
  death?(s: ExpeditionScene, a: Actor): void;
  command?(s: ExpeditionScene, player: number, cmd: PlayerCommand): boolean;
  leave?(s: ExpeditionScene): void;
}

const center = (s: ExpeditionScene): { x: number; y: number } => s.layout.tags.center;

// ── start ────────────────────────────────────────────────────────────────────
const START: RoomLogic = {
  start(s) {
    const exp = s.expedition;
    const items: StoryItem[] = [];
    if (exp && exp.introCutscene && !s.hasFlag(exp.completeFlag)) items.push({ k: 'cutscene', id: exp.introCutscene });
    s.story.play(items, () => s.openDoors());
  },
};

// ── combat / elite ───────────────────────────────────────────────────────────
function combatDone(s: ExpeditionScene): void {
  const c = center(s);
  s.dropLoot('loot_prop', c.x, c.y, { shards: 6 + 2 * s.layer });
  s.clearRoom();
}
const COMBAT: RoomLogic = {
  start(s) {
    s.startFight('combat', { waves: s.layer >= 4 ? 4 : 3 }, combatDone);
  },
};

function eliteDone(s: ExpeditionScene): void {
  const at = s.meta.anchors.elite ?? center(s);
  s.dropLoot('loot_prop', at.x, at.y, { shards: 12 + 3 * s.layer });
  const chest = spawnInteractable(s.w, 'chest', at.x, at.y, null, 'chest');
  if (chest) {
    s.rt.its.set('chest', chest);
    enable(chest);
  }
  s.clearRoom();
}
const ELITE: RoomLogic = {
  start(s) {
    const order = s.diff ? s.diff.order : 0;
    const elites = 1 + (order >= 3 ? 1 : 0) + modSum(s.w, 'mod_elite_rate', 'extraElites', 0);
    s.w.emit({ t: 'announce', text: 'Elitegegner', style: 'warning' });
    s.startFight('elite', { waves: 3, elites, music: s.region ? s.region.music.elite : undefined }, eliteDone);
  },
  interact(s, it) {
    if (it.tag === 'chest') openChest(s, it, 'loot_chest');
  },
};

// ── treasure ─────────────────────────────────────────────────────────────────
function openChest(s: ExpeditionScene, it: Interactable, table: string): void {
  consume(it);
  s.w.vfx('chest_open', it.x, it.y);
  s.w.emit({ t: 'sfx', id: 'sfx_chest_open', x: it.x, y: it.y });
  s.dropLoot(table, it.x, it.y, { items: 1, shards: table === 'loot_chest' ? 10 : 22, minRarity: table === 'loot_chest' ? undefined : 'uncommon' });
}
function ambushDone(s: ExpeditionScene): void {
  const chest = s.it('chest');
  if (chest) openChest(s, chest, 'loot_chest_rich');
  s.clearRoom();
}
function isCursed(s: ExpeditionScene): boolean {
  return s.rt.variant === 'cursed' || modActive(s.w, 'mod_cursed_chests');
}
const TREASURE: RoomLogic = {
  request(s, _n, _i, req) {
    if (modActive(s.w, 'mod_cursed_chests')) req.variant = 'cursed';
  },
  start(s) {
    enable(s.it('chest'));
    s.openDoors();
  },
  interact(s, it) {
    if (it.tag !== 'chest') return;
    const w = s.w;
    if (isCursed(s) && !s.rt.once.has('ambush')) {
      // the curse answers: an ambush, the chest opens once it is beaten
      s.rt.once.add('ambush');
      it.usable = false;
      it.highlight = false;
      w.emit({ t: 'announce', text: 'Verfluchte Truhe', sub: 'Ein Hinterhalt', style: 'warning' });
      s.startFight('ambush', { waves: 2, elites: s.layer >= 5 ? 1 : 0 }, ambushDone);
      return;
    }
    if (s.rt.variant === 'rich') {
      const ex = w.run.expedition!;
      if (ex.keys < 1) {
        w.emit({ t: 'float', text: 'Schlüssel fehlt', x: it.x, y: it.y, style: 'bad' });
        return;
      }
      ex.keys--;
      w.touchRun();
      openChest(s, it, 'loot_chest_rich');
      return;
    }
    openChest(s, it, 'loot_chest');
  },
};

// ── rest ─────────────────────────────────────────────────────────────────────
export const REST_HEAL = 0.4;
const REST: RoomLogic = {
  start(s) {
    enable(s.it('rest'));
    s.openDoors();
  },
  interact(s, it) {
    if (it.tag !== 'rest') return;
    const w = s.w;
    consume(it);
    for (let i = 0; i < 2; i++) {
      const p = w.players[i];
      if (!p || !p.up) continue;
      restHeal(w, p, REST_HEAL);
      if (p.potions < p.potionsMax) {
        p.potions++;
        p.hudRev++;
      }
      w.vfx('heal_soul', p.actor.x, p.actor.y, undefined, undefined, p.actor.id);
    }
    w.emit({ t: 'announce', text: it.def.id === 'campfire_rest' ? 'Rast am Feuer' : 'Der Brunnen stärkt euch', style: 'objective' });
  },
};

// ── secret ───────────────────────────────────────────────────────────────────
const SECRET: RoomLogic = {
  start(s) {
    enable(s.it('chest'));
    enable(s.it('lore0'), false);
    s.w.emit({ t: 'announce', text: 'Geheimraum', style: 'objective' });
    s.openDoors();
  },
  interact(s, it) {
    if (it.tag === 'chest') {
      consume(it);
      s.dropLoot('loot_secret', it.x, it.y, { items: 1, shards: 30, minRarity: 'rare' });
    } else if (it.tag === 'lore0') readLore(s, it, null);
  },
};

/** Lore tablet / echo: reveals `id` or an undiscovered lore entry of the region; shards when nothing is left. */
export function readLore(s: ExpeditionScene, it: Interactable, id: string | null): void {
  consume(it);
  const lore = id ?? findLore(s);
  const def = lore ? DB.lore.find(lore) : undefined;
  if (!lore || !def) {
    s.w.emit({ t: 'float', text: 'Die Schrift ist verwittert', x: it.x, y: it.y, style: 'info' });
    s.dropLoot('loot_prop', it.x, it.y, { shards: 8 });
    return;
  }
  s.foundLore(lore);
  s.w.emit({ t: 'announce', text: def.title, sub: 'Neuer Eintrag in der Bibliothek', style: 'objective' });
}

// ── story ────────────────────────────────────────────────────────────────────
/** Queue the staged parts of a story beat and apply its flags / lore when it has been played. */
export function playBeat(s: ExpeditionScene, beatId: string, done: () => void): void {
  const beat = DB.storyBeats.find(beatId);
  if (!beat) {
    done();
    return;
  }
  const items: StoryItem[] = [];
  if (beat.cutscene) items.push({ k: 'cutscene', id: beat.cutscene });
  if (beat.dialog) items.push({ k: 'dialog', id: beat.dialog });
  s.story.play(items, () => {
    if (beat.setFlags) for (const f of beat.setFlags) s.setFlag(f);
    if (beat.npc) s.w.emit({ t: 'progress', ev: { p: 'talk', npc: beat.npc } });
    // the beat counts as seen (CampaignView.seenEvents) and is not staged again
    s.w.emit({ t: 'progress', ev: { p: 'event', id: beat.id } });
    done();
  });
}
function storyPlayed(s: ExpeditionScene): void {
  const beat = s.rt.info.beat ? DB.storyBeats.find(s.rt.info.beat) : undefined;
  const lore = beat && beat.lore ? beat.lore : [];
  // up to two lore entries lie in the room as tablets, the rest is handed over directly
  for (let i = 0; i < lore.length; i++) {
    if (s.w.campaign.lore.includes(lore[i])) continue; // a beat staged again for its question
    const it = s.it(`lore${i}`);
    if (i < 2 && it) enable(it);
    else s.foundLore(lore[i]);
  }
  enable(s.it('story'), false);
  s.openDoors();
}
const STORY: RoomLogic = {
  request(s, _n, info, req) {
    const beat = info.beat ? DB.storyBeats.find(info.beat) : undefined;
    if (!beat) return;
    req.staging = beat.staging;
    req.variant = beat.npc ? 'npc' : 'echo';
  },
  start(s) {
    const id = s.rt.info.beat;
    const beat = id ? DB.storyBeats.find(id) : undefined;
    const it = s.it('story');
    if (it && beat && beat.npc) {
      const npc = DB.npcs.find(beat.npc);
      it.eventKind = beat.npc;
      if (npc) it.prompt = `${npc.name} ansprechen`;
    }
    if (beat) s.w.emit({ t: 'announce', text: beat.name, style: 'objective' });
    if (id) playBeat(s, id, () => storyPlayed(s));
    else storyPlayed(s);
  },
  interact(s, it) {
    const beat = s.rt.info.beat ? DB.storyBeats.find(s.rt.info.beat) : undefined;
    if (it.tag === 'story') {
      // talking again replays the dialog (flags are already set, choices are not offered twice)
      if (beat && beat.npc) s.w.emit({ t: 'progress', ev: { p: 'talk', npc: beat.npc } });
      if (beat && beat.dialog && !DB.dialogs.find(beat.dialog)?.choices?.length) s.story.play([{ k: 'dialog', id: beat.dialog }]);
    } else if (it.tag === 'lore0' || it.tag === 'lore1') {
      const i = it.tag === 'lore0' ? 0 : 1;
      readLore(s, it, beat && beat.lore ? (beat.lore[i] ?? null) : null);
    }
  },
};

// ── seal warden / boss ───────────────────────────────────────────────────────
export const BOSS_INTRO_TIME = 2.5;
/** rt.state: 0 intro timer, 1 story before the fight, 2 fighting, 3 dead (after-fight story), 4 done */

function bossSpawn(s: ExpeditionScene): Actor | null {
  const w = s.w;
  const at = s.meta.anchors.boss ?? center(s);
  let def: EnemyDef | BossDef | null = s.finaleDef();
  const isFinale = s.isFinale;
  if (!isFinale || !def) {
    // not the finale (free-standing warden rooms) or the finale enemy is not registered: stand-in
    if (isFinale && s.finaleEnemy) s.warn(`finale enemy "${s.finaleEnemy}" is not registered — an elite stand-in guards the room`);
    def = null;
  }
  const hpMul = modNumber(w, 'mod_boss_guards', 'bossHpMul', 1);
  let boss: Actor | null = null;
  if (def) boss = spawnEnemy(w, def.id, at.x, at.y, { level: s.level, spawnDelay: BOSS_INTRO_TIME, how: 'portal', hpMul });
  if (!boss) {
    // strongest pool enemy as a tough elite
    let best: EnemyDef | null = null;
    for (const e of s.pool.entries) if (!best || e.def.threat > best.threat) best = e.def;
    if (best) boss = spawnEnemy(w, best.id, at.x, at.y, { level: s.level + 1, elite: true, spawnDelay: BOSS_INTRO_TIME, how: 'portal', hpMul: 2.5 * hpMul });
  }
  return boss;
}

/** First victory of the expedition (or a run outside the story). */
function firstVictory(s: ExpeditionScene): boolean {
  return !s.expedition || !s.hasFlag(s.expedition.completeFlag);
}

/**
 * The scene after the boss fight. Once the expedition is finished its short version plays (CutsceneDef.repeatWith),
 * unless the full scene holds a question the short one does not ask and that is still open for this campaign.
 */
function deathScene(s: ExpeditionScene, id: string): string {
  const def = DB.cutscenes.find(id);
  const short = DB.cutscenes.find(def?.repeatWith);
  if (!def || !short || firstVictory(s)) return id;
  const asked = decisionsIn(short);
  return s.story.questions(def).every((d) => asked.includes(d)) ? short.id : id;
}

/**
 * What a boss says who remembers the players: the answer to the choice that only Ewige Finsternis opens in the
 * dialog of its intro.
 */
function rememberedDialog(def: EnemyDef | BossDef): string {
  for (const st of DB.cutscenes.find(def.introCutscene)?.steps ?? []) {
    if (st.t !== 'dialog') continue;
    for (const c of DB.dialogs.find(st.id)?.choices ?? []) if (c.requiresFlag === NGPLUS_FLAG && c.next && DB.dialogs.has(c.next)) return c.next;
  }
  return '';
}

function bossDead(s: ExpeditionScene): void {
  const w = s.w;
  const rt = s.rt;
  rt.state = 3;
  // the fight is over: remaining adds collapse
  for (let i = 0; i < w.actors.length; i++) {
    const a = w.actors[i];
    if (a.alive && a.team === TEAM_ENEMY && !a.passive) killActor(w, a, null);
  }
  s.enc.stop();
  const def = s.finaleDef();
  const items: StoryItem[] = [];
  const first = firstVictory(s);
  if (s.isFinale && def && isBossDef(def) && def.deathCutscene) items.push({ k: 'cutscene', id: deathScene(s, def.deathCutscene) });
  w.emit({ t: 'announce', text: s.node.type === 'boss' ? 'Das Siegel ist frei' : 'Siegelwächter bezwungen', style: 'success' });
  s.story.play(items, () => {
    const after = s.isFinale && first ? s.afterBeat : '';
    if (after) playBeat(s, after, () => bossFinished(s));
    else bossFinished(s);
  });
}
function bossFinished(s: ExpeditionScene): void {
  s.rt.state = 4;
  s.clearRoom();
  s.w.emit({ t: 'env', change: s.isFinale && s.node.type === 'boss' ? 'seal_restored' : 'normal', hold: 'outcome' });
}

const BOSS: RoomLogic = {
  request(s, node, _i, req) {
    req.exits = 1;
    if (node.layer === s.gen.layers.length - 1) req.arena = s.bossArena();
  },
  start(s) {
    const w = s.w;
    const rt = s.rt;
    const boss = bossSpawn(s);
    if (!boss) {
      s.warn('no enemy available for the finale — the room counts as cleared');
      bossFinished(s);
      return;
    }
    rt.bossId = boss.id;
    rt.state = 0;
    rt.n[0] = BOSS_INTRO_TIME;
    const def = boss.enemyDef as EnemyDef | BossDef;
    w.setPhase('boss_intro');
    w.setObjective(def.name);
    w.emit({ t: 'announce', text: def.name, sub: isBossDef(def) ? def.title : 'Siegelwächter', style: 'boss' });
    const music = isBossDef(def) ? (def.phases[0]?.music ?? 'music_boss') : s.region ? s.region.music.elite : 'music_boss';
    w.emit({ t: 'music', id: music });
    w.emit({ t: 'env', change: 'boss', hold: 'fight' });
    // rune stones and other arena pieces belong to the boss mechanics; they are visible but inert here
    const guards = modSum(w, 'mod_boss_guards', 'guards', 0);
    for (let i = 0; i < guards && s.pool.entries.length > 0; i++) {
      const g = s.pool.entries[(i * 7) % s.pool.entries.length].def;
      s.enc.spawn(g.id, { x: boss.x + (i % 2 === 0 ? -3 : 3), y: boss.y + 2 }, { elite: true, level: s.level, spawnDelay: BOSS_INTRO_TIME, how: 'portal' }, 0.2);
    }
  },
  step(s, dt) {
    const rt = s.rt;
    const w = s.w;
    if (rt.state === 0) {
      rt.n[0] -= dt;
      if (rt.n[0] > 0) return;
      rt.state = 1;
      const boss = w.getAlive(rt.bossId);
      const def = boss ? (boss.enemyDef as EnemyDef | BossDef) : null;
      const items: StoryItem[] = [];
      const memory = def && s.setup.ngPlus ? rememberedDialog(def) : '';
      if (def && firstVictory(s)) {
        if (def.introCutscene) items.push({ k: 'cutscene', id: def.introCutscene });
        if (def.introDialog) items.push({ k: 'dialog', id: def.introDialog });
      } else if (memory && !w.campaign.seenEvents.includes(memory)) items.push({ k: 'dialog', id: memory });
      s.story.play(items, () => {
        // heard once per boss (CampaignView.seenEvents, like the one-time dialogs of the hub)
        if (memory && s.story.played.includes(memory)) w.emit({ t: 'progress', ev: { p: 'event', id: memory } });
        rt.state = 2;
        w.setPhase('combat');
        w.setObjective(def ? `Besiegt: ${def.name}` : 'Besiegt den Wächter');
      });
    } else if (rt.state === 2) {
      // safety net: the boss vanished without a death callback (despawned by a script)
      if (!w.getActor(rt.bossId)) bossDead(s);
    }
  },
  death(s, a) {
    if (a.id === s.rt.bossId && s.rt.state < 3) bossDead(s);
  },
};

export const ROOM_LOGIC: Record<RoomType, RoomLogic> = {
  start: START,
  combat: COMBAT,
  elite: ELITE,
  treasure: TREASURE,
  merchant: MERCHANT_LOGIC,
  event: EVENT_LOGIC,
  shrine: SHRINE_LOGIC,
  secret: SECRET,
  challenge: CHALLENGE_LOGIC,
  boss: BOSS,
  miniboss: BOSS,
  story: STORY,
  rest: REST,
  puzzle: PUZZLE_LOGIC,
};

/** Replace or add the logic of a room type (extension point for later regions / special rooms). */
export function registerRoomLogic(type: RoomType, logic: RoomLogic): void {
  ROOM_LOGIC[type] = logic;
}
