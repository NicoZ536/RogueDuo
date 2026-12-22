/**
 * HubScene — "Die Letzte Zuflucht". Both players walk freely; the layout grows with the hub building levels
 * (src/sim/world/hub_layout.ts, RoomLayout.hubLevels).
 *
 * Interactables: the seven buildings (hub_smith … hub_trophy, hub_portal), one NPC spot per hub NPC.
 * Using one emits an 'interact' event whose `kind` is the interactable id (buildings, portal) or the NPC id
 * (NPC spots) — the UI turns it into a panel. NPC spots additionally start the NPC's dialog (first matching
 * entry of NpcDef.dialogs) as shared RunState.dialog and report 'talk' progress.
 * Guests (HUB_VISITORS) join them in the gate yard between their campaign flags.
 *
 * Quest reports: after a hand-in the app sends 'questReport' and the giver answers with QuestDef.completeDialog. The
 * reports wait in a queue, so each one plays on its own and never over a running conversation or cutscene. Both
 * players may report the same quest: a report plays once per campaign (remembered in CampaignView.seenEvents like a
 * `once` dialog), that of a repeatable quest once per stay in the refuge.
 *
 * Portal: RunState.ready mirrors the 'ready' commands; a player who walks away from the portal is no longer
 * ready. Starting the expedition is the app's job (GameSim.startExpedition) — the scene only exposes state.
 * New hub levels pushed with GameSim.setCampaign update RoomLayout.hubLevels at once; the grown layout is built
 * the next time the hub is entered.
 */
import { DB } from '../../data/registry';
import type { RewardDef } from '../../data/types';
import type { PlayerCommand, RoomLayout } from '../api';
import type { Interactable } from '../core/entities';
import type { World } from '../core/world';
import { grantReward } from '../expedition/loot';
import { StoryRunner, pickNpcDialog, type StoryHost } from '../expedition/story';
import { spawnInteractable } from '../interact';
import { HUB_BUILDINGS, HUB_VISITORS, buildHubLayout } from '../world/hub_layout';
import { beginScene, loadRoom, resetPlayersForRun } from './common';
import { registerScene, type Scene, type SceneHost } from './scene';

/** A ready player further away from the portal than this is set to not ready. */
export const PORTAL_READY_RANGE = 9;

/** One-time hub scenes, checked in order on every arrival. `seen` is the campaign flag that marks them as done. */
const HUB_STORY: readonly { seen: string; requires?: string; cutscene: string; dialog?: string }[] = [
  { seen: 'story_prolog_seen', cutscene: 'cs_prolog', dialog: 'dlg_ilm_intro' },
  { seen: 'story_ngplus_intro_seen', requires: 'ngplus_unlocked', cutscene: 'cs_ngplus_intro' },
];

export class HubScene implements Scene, StoryHost {
  readonly id = 'hub';
  readonly w: World;
  readonly story: StoryRunner;
  private readonly flags = new Set<string>();
  private readonly seen = new Set<string>();
  private portalX = 0;
  private portalY = 0;
  private acc = 0;
  /** Quests whose report waits for its turn. */
  private readonly reports: string[] = [];
  /** Report dialogs already accepted during this stay. */
  private readonly reported = new Set<string>();

  constructor(host: SceneHost) {
    this.w = host.w;
    this.story = new StoryRunner(this);
  }
  get die(): World['rng']['misc'] {
    return this.w.rng.misc;
  }

  hasFlag(flag: string): boolean {
    return this.flags.has(flag) || this.w.campaign.flags.includes(flag);
  }
  setFlag(flag: string): void {
    if (!flag || this.hasFlag(flag)) return;
    this.flags.add(flag);
    this.w.emit({ t: 'progress', ev: { p: 'flag', flag } });
  }
  grantReward(reward: RewardDef, decision?: string): void {
    if (reward.flags) for (const f of reward.flags) this.setFlag(f);
    grantReward(this.w, reward, 'quest', 1, decision);
  }

  enter(): void {
    const w = this.w;
    beginScene(w, { downed: 'auto', aiEnabled: true, combat: true, loadoutChange: true });
    const layout = buildHubLayout(w.campaign.hubLevels);
    loadRoom(w, layout, false);
    resetPlayersForRun(w, true);
    for (const b of HUB_BUILDINGS) {
      const at = layout.tags[b.id];
      const it = spawnInteractable(w, b.id, at.x, at.y, null, b.id);
      if (it) {
        it.eventKind = b.id;
        it.highlight = b.building === 'portal';
        it.state = Math.min(255, Math.max(0, Math.floor(w.campaign.hubLevels[b.building] ?? 0)));
      }
      this.placeNpc(layout, b.npc);
    }
    for (const v of HUB_VISITORS) if (this.hasFlag(v.flag) && !(v.until && this.hasFlag(v.until))) this.placeNpc(layout, v.npc);
    this.portalX = layout.tags.portal.x;
    this.portalY = layout.tags.portal.y;
    w.setObjective('Die Letzte Zuflucht');
    w.touchRun();
    if (w.hubStory) this.playHubStory();
  }

  private placeNpc(layout: RoomLayout, id: string): void {
    const spot = layout.tags[id];
    const npc = spawnInteractable(this.w, 'npc_spot', spot.x, spot.y, null, id);
    if (!npc) return;
    const def = DB.npcs.find(id);
    npc.eventKind = id;
    if (def) npc.prompt = `${def.name} ansprechen`;
    npc.facing = Math.atan2(layout.tags.center.y - spot.y, layout.tags.center.x - spot.x);
  }

  private playHubStory(): void {
    const w = this.w;
    for (const s of HUB_STORY) {
      if (this.hasFlag(s.seen) || (s.requires && !this.hasFlag(s.requires)) || !DB.cutscenes.has(s.cutscene)) continue;
      const items: { k: 'cutscene' | 'dialog'; id: string }[] = [{ k: 'cutscene', id: s.cutscene }];
      if (s.dialog && DB.dialogs.has(s.dialog)) items.push({ k: 'dialog', id: s.dialog });
      this.story.play(items, () => {
        w.setPhase('idle');
        this.setFlag(s.seen);
        if (s.dialog) this.remember(s.dialog);
      });
      return;
    }
  }

  /** A `once` dialog has been heard: kept in the campaign (progress 'event') and locally for this stay. */
  private remember(dialog: string): void {
    this.seen.add(dialog);
    this.w.emit({ t: 'progress', ev: { p: 'event', id: dialog } });
  }
  private heard(dialog: string): boolean {
    return this.seen.has(dialog) || this.w.campaign.seenEvents.includes(dialog);
  }

  private queueReport(quest: string): void {
    const q = DB.quests.find(quest);
    const id = q?.completeDialog;
    if (!q || !id || !DB.dialogs.has(id) || this.reported.has(id) || (!q.repeatable && this.heard(id))) return;
    this.reported.add(id);
    this.reports.push(quest);
  }
  private playReport(): void {
    const w = this.w;
    const q = DB.quests.get(this.reports.shift() as string);
    const id = q.completeDialog as string;
    this.story.play([{ k: 'dialog', id }], () => {
      w.setPhase('idle');
      if (!q.repeatable) this.remember(id);
    });
  }

  leave(): void {
    this.reports.length = 0;
    this.story.reset();
  }

  step(dt: number): void {
    const w = this.w;
    this.story.step(dt);
    if (this.reports.length > 0 && !this.story.active) this.playReport();
    // portal readiness needs presence (checked a few times per second)
    this.acc += dt;
    if (this.acc < 0.25) return;
    this.acc = 0;
    for (let i = 0; i < 2; i++) {
      if (!w.run.ready[i]) continue;
      const p = w.players[i];
      const dx = p ? p.actor.x - this.portalX : 0;
      const dy = p ? p.actor.y - this.portalY : 0;
      if (!p || !p.connected || dx * dx + dy * dy > PORTAL_READY_RANGE * PORTAL_READY_RANGE) {
        w.run.ready[i] = false;
        w.touchRun();
      }
    }
  }

  command(player: number, cmd: PlayerCommand): boolean {
    if (cmd.c === 'questReport') {
      this.queueReport(cmd.quest);
      return true;
    }
    if (this.story.command(player, cmd)) return true;
    if (cmd.c === 'ready') {
      const w = this.w;
      w.run.ready[player] = cmd.ready;
      w.touchRun();
      return true;
    }
    return false;
  }

  onInteract(it: Interactable): void {
    const w = this.w;
    if (it.def.kind !== 'npc' || this.story.active) return;
    const npc = it.tag;
    w.emit({ t: 'progress', ev: { p: 'talk', npc } });
    const id = pickNpcDialog(npc, (f) => this.hasFlag(f), (d) => this.heard(d));
    if (!id) return;
    const def = DB.npcs.find(npc);
    const once = !!def && def.dialogs.some((d) => d.id === id && d.once);
    this.story.play([{ k: 'dialog', id }], () => {
      w.setPhase('idle');
      if (once) this.remember(id);
    });
  }
}

registerScene('hub', (host) => new HubScene(host));
