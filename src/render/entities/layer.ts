/**
 * Entity presentation layer: maps FrameView entities to pooled visuals by kind.
 *
 *   Player / Enemy / Summon / Npc → ActorVisual (ModelKit instance, pooled per template)
 *   Projectile / Zone             → EntityVisual from the grammar registries (pooled per visual id)
 *   Pickup                        → immediate-mode default (batches)
 *   Interactable / Prop           → pooled static meshes from the static visual registries
 *
 * Handles isNew / removed (plus a stale-stamp sweep in case a removal was missed), death ghosts, room changes.
 * No allocations in update() once the pools are warm.
 */
import { Color, Group } from 'three';
import type { Object3D } from 'three';
import { DB, isBossDef } from '../../data/registry';
import { CLASS_IDS } from '../../shared/ids';
import type { WeaponFamilyId } from '../../shared/ids';
import { EntFlag, EntKind } from '../../sim/api';
import type { FrameView, QualitySettings, ViewEntity } from '../api';
import type { CameraRig } from '../camera/cameraRig';
import type { LightRig } from '../lighting/rig';
import { ModelInstance } from '../models/instance';
import { getModel, getModelSteps } from '../models/registry';
import type { Steps } from '../core/steps';
import type { ModelHint } from '../models/registry';
import { ART } from '../visualIds';
import { castRecover } from './impact';
import { ActorVisual } from './actors';
import type { ActorFrameInfo } from './actors';
import { DecalBatch, GlowBatch, ShapeBatch } from './batches';
import './defaults';
import { drawPickup } from './defaults';
import { losesHeld } from './disarm';
import { HealthBarBatch, NumberBatch } from './overlays';
import { ActorLods, drawShadowRange } from './lod';
import { projectileVisuals, zoneVisuals } from './registries';
import { RelicBatch } from './relics';
import type { EntityVisual, VisualContext } from './registries';
import { Stage } from './stage';
import { StaticEntities } from './statics';

export interface PlayerAppearance {
  weapon?: WeaponFamilyId | null;
  /** Accent / glow colour override (cosmetic tint or weapon glow), '#rrggbb'. */
  tint?: string | null;
  /** CosmeticDef.value of aura, trail and weapon glow: only '#rrggbb' values are drawn by the figure itself. */
  aura?: string | null;
  trail?: string | null;
  glow?: string | null;
}

interface ModelResolution {
  modelId: string;
  hint: ModelHint;
  defScale: number;
}

interface SimpleEntry {
  entId: number;
  slot: number;
  stamp: number;
  kind: number;
  key: string;
  visual: EntityVisual;
}

const MAX_POOLED_PER_KEY = 40;
/** Time per frame for building crowd geometry; a region's enemies are done a few seconds after its first room appears. */
const LOD_BUDGET_MS = 0.7;
const dyeColor = new Color();
/** '#rrggbb' → number, anything else → -1. */
function hexColor(v: string | null | undefined): number {
  return v && /^#[0-9a-f]{6}$/i.test(v) ? parseInt(v.slice(1), 16) : -1;
}


export class EntityLayer {
  readonly root = new Group();
  readonly decals = new DecalBatch(420, true, 2);
  readonly shadows = new DecalBatch(192, false, 1);
  readonly glows = new GlowBatch(512, 6);
  readonly shapes = new ShapeBatch(256, 5);
  readonly relics = new RelicBatch(this.root);
  readonly bars = new HealthBarBatch(96, 20);
  readonly numbers = new NumberBatch(21);
  private readonly ctx: VisualContext;
  private readonly info: ActorFrameInfo;
  /** Acting in cutscenes (stage.ts). */
  readonly stage = new Stage({ adopt: (old, id) => this.adopt(old, id), dismiss: (id, body) => this.dismiss(id, body) });
  /** Crowd geometries of the enemies (see lod.ts). */
  readonly lods = new ActorLods();
  // actors
  private readonly actorById = new Map<number, ActorVisual>();
  private readonly actors: ActorVisual[] = [];
  private readonly ghosts: ActorVisual[] = [];
  private readonly freeActors: ActorVisual[] = [];
  private readonly instancePool = new Map<string, ModelInstance[]>();
  private readonly resolutions = new Map<number, ModelResolution>();
  private readonly npcSpots: { x: number; y: number; def: number }[] = [];
  private readonly appearance: PlayerAppearance[] = [{}, {}];
  // projectiles / zones
  private readonly simpleById = new Map<number, SimpleEntry>();
  private readonly simples: SimpleEntry[] = [];
  private readonly outros: SimpleEntry[] = [];
  private readonly freeEntries: SimpleEntry[] = [];
  private readonly visualPool = new Map<string, EntityVisual[]>();
  // interactables / props
  private readonly statics: StaticEntities;
  // pending spawn styles announced by events before the entity shows up
  private readonly pendingSpawnId: number[] = [];
  private readonly pendingSpawnHow: string[] = [];
  private stamp = 0;
  private frameIndex = 0;
  private roomId = -1;
  private showHealthBars = true;
  private visibleActors = 0;

  constructor(lights: LightRig, camera: CameraRig, quality: QualitySettings) {
    this.root.name = 'entities';
    this.root.add(this.shadows.mesh, this.decals.mesh, this.glows.mesh, this.bars.mesh, this.numbers.mesh);
    this.shapes.addTo(this.root);
    this.statics = new StaticEntities(this.root, lights);
    this.ctx = { time: 0, dt: 0, decals: this.decals, shadows: this.shadows, glows: this.glows, shapes: this.shapes, relics: this.relics, lights, camera, quality, reducedEffects: false, root: this.root };
    this.info = {
      focusX: 0,
      focusY: 0,
      shadowRange: 18,
      frameIndex: 0,
      showHealthBars: true,
      localEnt: 0,
      partnerEnt: 0,
      bars: this.bars,
      blobShadows: false,
      shadowsOff: false,
      animLod: true,
      lowPreset: false,
      lods: this.lods,
    };
  }

  get context(): VisualContext {
    return this.ctx;
  }

  setQuality(q: QualitySettings): void {
    this.ctx.quality = q;
    this.info.blobShadows = q.shadows === 'blob';
    this.info.shadowsOff = q.shadows === 'off';
    this.info.animLod = q.animLod;
    this.info.lowPreset = q.preset === 'low';
    this.lods.always = q.preset === 'low';
  }

  setOptions(showHealthBars: boolean, reducedEffects: boolean): void {
    this.showHealthBars = showHealthBars;
    this.ctx.reducedEffects = reducedEffects;
  }

  /** Cosmetics / equipment that are not part of the snapshot (see GameRenderer.setPlayerAppearance). */
  setPlayerAppearance(player: number, a: PlayerAppearance): void {
    if (player < 0 || player > 1) return;
    this.appearance[player] = { ...a };
  }

  /**
   * Named NPC positions of the current room (layout tags 'npc_*'). Snapshots of NPC spots only carry the generic
   * 'npc_spot' interactable, so the figure is found by the nearest named tag.
   */
  setNpcSpots(tags: Readonly<Record<string, { x: number; y: number }>>): void {
    this.npcSpots.length = 0;
    for (const id of Object.keys(tags)) {
      const def = id.startsWith('npc_') ? DB.npcs.find(id) : undefined;
      if (def) this.npcSpots.push({ x: tags[id]!.x, y: tags[id]!.y, def: DB.npcs.index(id) });
    }
  }

  /** NpcDef index of an NPC entity: its own def when valid, else the nearest named spot of the room. */
  private npcIndex(e: ViewEntity): number {
    if (DB.npcs.byIndex(e.def) || this.npcSpots.length === 0) return e.def;
    let best = e.def;
    let bd = 2.25;
    for (let i = 0; i < this.npcSpots.length; i++) {
      const s = this.npcSpots[i]!;
      const d = (s.x - e.x) * (s.x - e.x) + (s.y - e.y) * (s.y - e.y);
      if (d < bd) {
        bd = d;
        best = s.def;
      }
    }
    return best;
  }

  // ── model resolution ────────────────────────────────────────────────────────────────────────────────

  private resolve(kind: number, def: number): ModelResolution {
    const key = kind * 65536 + (def & 0xffff);
    let r = this.resolutions.get(key);
    if (r) return r;
    r = { modelId: 'unknown', hint: {}, defScale: 1 };
    if (kind === EntKind.Player) {
      const c = DB.classes.byIndex(def);
      r.modelId = c?.model ?? CLASS_IDS[def] ?? 'unknown_class';
      r.hint = { kind: 'class', color: c?.color };
    } else if (kind === EntKind.Enemy) {
      const d = DB.enemies.byIndex(def);
      r.modelId = d?.model ?? d?.id ?? 'enemy_' + def;
      r.hint = { kind: 'enemy', category: d?.category, flying: d?.flying, boss: d ? isBossDef(d) : false };
      r.defScale = d && d.scale > 0 ? d.scale : 1;
    } else if (kind === EntKind.Summon) {
      const d = DB.summons.byIndex(def);
      r.modelId = d?.model ?? d?.id ?? 'summon_' + def;
      r.hint = { kind: 'summon' };
      r.defScale = d?.scale && d.scale > 0 ? d.scale : 1;
    } else {
      const d = DB.npcs.byIndex(def);
      r.modelId = d?.model ?? d?.id ?? 'npc_' + def;
      r.hint = { kind: 'npc', color: d?.color };
    }
    this.resolutions.set(key, r);
    return r;
  }

  /** Forget cached content lookups (content was registered late, e.g. by the harness). */
  invalidateContent(): void {
    this.resolutions.clear();
  }

  private acquireInstance(modelId: string, weapon: WeaponFamilyId | null, hint: ModelHint): ModelInstance {
    const template = getModel(modelId, weapon, hint);
    const list = this.instancePool.get(template.key);
    const pooled = list && list.length > 0 ? list.pop() : undefined;
    if (pooled && pooled.template === template) return pooled;
    pooled?.dispose(); // template was rebuilt (recipe re-registered)
    const inst = new ModelInstance(template);
    if (hint.kind === 'enemy' && hint.category !== 'boss' && hint.category !== 'miniboss') {
      this.lods.want(template);
      drawShadowRange(inst.mesh);
    }
    this.root.add(inst.mesh);
    return inst;
  }

  private releaseInstance(inst: ModelInstance | null): void {
    if (!inst) return;
    const key = inst.template.key;
    let list = this.instancePool.get(key);
    if (!list) {
      list = [];
      this.instancePool.set(key, list);
    }
    if (list.length < MAX_POOLED_PER_KEY) list.push(inst);
    else {
      this.root.remove(inst.mesh);
      inst.dispose();
    }
  }

  /** prewarm() in resumable pieces. */
  *prewarmSteps(modelId: string, count: number, weapon: WeaponFamilyId | null = null, hint?: ModelHint): Steps {
    yield* getModelSteps(modelId, weapon, hint);
    this.prewarm(modelId, count, weapon, hint);
    yield;
  }

  /** Build instances ahead of time so the first fight does not hitch. */
  prewarm(modelId: string, count: number, weapon: WeaponFamilyId | null = null, hint?: ModelHint): void {
    const made: ModelInstance[] = [];
    for (let i = 0; i < count; i++) made.push(this.acquireInstance(modelId, weapon, hint ?? {}));
    for (const m of made) {
      m.mesh.visible = false;
      this.releaseInstance(m);
    }
  }

  // ── events ──────────────────────────────────────────────────────────────────────────────────────────

  onDamage(target: number, fromX: number, fromY: number, amount: number, crit: boolean): void {
    const a = this.actorById.get(target);
    if (!a) return;
    a.hit(fromX, fromY, crit ? 1.6 : Math.min(1.4, 0.6 + amount * 0.002), crit);
  }
  /** `dir` / `force`: throw of the body (radians, metres), absent = it collapses on the spot. */
  onDeath(ent: number, dir?: number, force?: number): void {
    this.actorById.get(ent)?.markDying(dir, force);
  }
  /** A shield melted, a weapon broke: the figure loses what it held. */
  onVfx(fx: string, ent: number | undefined): void {
    if (ent && losesHeld(fx)) this.actorById.get(ent)?.dropHeld();
  }
  /** An action started ('cast' event): its wind-up tells the animation when the contact is due. */
  onCast(ent: number, windup: number, ability: string): void {
    this.actorById.get(ent)?.castStarted(windup, castRecover(ability, windup));
  }
  /** The local player was hurt: the figure blinks. */
  onHurt(ent: number): void {
    this.actorById.get(ent)?.blink();
  }
  onSpawn(ent: number, how: string): void {
    const a = this.actorById.get(ent);
    if (a) a.playSpawn(how);
    else if (this.pendingSpawnId.length < 64) {
      this.pendingSpawnId.push(ent);
      this.pendingSpawnHow.push(how);
    }
  }
  onRevived(playerIndex: number, entities: FrameView | null): void {
    if (!entities) return;
    for (let i = 0; i < entities.count; i++) {
      const e = entities.ents[i]!;
      if (e.kind === EntKind.Player && e.extra === playerIndex) this.actorById.get(e.id)?.playRevive();
    }
  }
  /** Position of an entity's visual for effects that follow entities (null when unknown). */
  hasActor(ent: number): boolean {
    return this.actorById.has(ent);
  }

  // ── frame ───────────────────────────────────────────────────────────────────────────────────────────

  update(frame: FrameView, dt: number, focusX: number, focusY: number, shadowRange: number): void {
    if (frame.roomId !== this.roomId) {
      this.clear();
      this.roomId = frame.roomId;
    }
    const ctx = this.ctx;
    ctx.time = frame.time;
    ctx.dt = dt;
    const info = this.info;
    info.focusX = focusX;
    info.focusY = focusY;
    info.shadowRange = shadowRange;
    info.frameIndex = ++this.frameIndex;
    info.showHealthBars = this.showHealthBars;
    info.localEnt = frame.localEnt;
    info.partnerEnt = frame.partnerEnt;
    const stamp = ++this.stamp;

    this.decals.begin(frame.time);
    this.shadows.begin(frame.time);
    this.glows.begin();
    this.shapes.begin();
    this.relics.begin();
    this.bars.begin();

    const stage = this.stage;
    stage.frameStart(frame, dt);
    let visible = 0;
    let enemies = 0;
    for (let i = 0; i < frame.count; i++) {
      const e = frame.ents[i] as ViewEntity;
      switch (e.kind) {
        case EntKind.Player:
        case EntKind.Enemy:
        case EntKind.Summon:
        case EntKind.Npc: {
          const v = stage.shown(e, dt);
          if (!v) break;
          const a = this.actorFor(v);
          a.stamp = stamp;
          a.update(v, ctx, info, dt);
          if (a.wasVisible) {
            visible++;
            if (e.kind === EntKind.Enemy) enemies++;
          }
          break;
        }
        case EntKind.Projectile:
        case EntKind.Zone: {
          const s = this.simpleFor(e);
          s.stamp = stamp;
          s.visual.update(e, ctx);
          break;
        }
        case EntKind.Pickup:
          drawPickup(e, ctx);
          break;
        case EntKind.Interactable:
        case EntKind.Prop:
          this.statics.update(e, stamp, ctx);
          break;
        default:
          break;
      }
    }
    if (stage.active) this.drawStandIns(stamp, dt);
    this.visibleActors = visible;
    this.lods.count(enemies);
    this.lods.tick(LOD_BUDGET_MS);

    // removals announced by the interpolator
    for (let i = 0; i < frame.removed.length; i++) this.removeEntity(frame.removed[i] as number);
    // safety sweep: anything not seen this frame is gone (a missed removal must not leak visuals)
    for (let i = this.actors.length - 1; i >= 0; i--) {
      const a = this.actors[i] as ActorVisual;
      if (a.stamp !== stamp) this.removeEntity(a.entId);
    }
    for (let i = this.simples.length - 1; i >= 0; i--) {
      const s = this.simples[i] as SimpleEntry;
      if (s.stamp !== stamp) this.removeEntity(s.entId);
    }
    this.statics.sweep(stamp);

    // ghosts (death + dissolve after removal) and outros
    for (let i = this.ghosts.length - 1; i >= 0; i--) {
      const g = this.ghosts[i] as ActorVisual;
      if (!g.updateGhost(ctx, info, dt)) {
        this.releaseInstance(g.end());
        this.freeActors.push(g);
        this.ghosts[i] = this.ghosts[this.ghosts.length - 1] as ActorVisual;
        this.ghosts.pop();
      }
    }
    for (let i = this.outros.length - 1; i >= 0; i--) {
      const s = this.outros[i] as SimpleEntry;
      if (!s.visual.outro || !s.visual.outro(ctx)) {
        this.recycleSimple(s);
        this.outros[i] = this.outros[this.outros.length - 1] as SimpleEntry;
        this.outros.pop();
      }
    }

    this.numbers.update(dt);
  }

  /** Close the batches after every other system (VFX, telegraphs) has pushed its instances. */
  finish(): void {
    this.decals.end();
    this.shadows.end();
    this.glows.end();
    this.shapes.end();
    this.relics.end();
    this.bars.end();
  }

  // ── actors ──────────────────────────────────────────────────────────────────────────────────────────

  private actorFor(e: ViewEntity): ActorVisual {
    let a = this.actorById.get(e.id);
    const res = this.resolve(e.kind, e.kind === EntKind.Npc ? this.npcIndex(e) : e.def);
    const app = e.kind === EntKind.Player ? this.appearance[e.extra & 1] : undefined;
    const weapon = app?.weapon ?? null;
    if (a) {
      // weapon / class swap while alive: exchange the model instance
      if (a.instance && e.kind === EntKind.Player && a.weapon !== weapon) {
        const tpl = getModel(res.modelId, weapon, res.hint);
        if (a.instance.template !== tpl) {
          this.releaseInstance(a.end());
          const inst = this.acquireInstance(res.modelId, weapon, res.hint);
          a.begin(e, inst, tpl.key, res.defScale);
        }
        a.weapon = weapon;
      }
      this.applyAppearance(a, e, app);
      return a;
    }
    a = this.freeActors.pop() ?? new ActorVisual();
    const inst = this.acquireInstance(res.modelId, weapon, res.hint);
    a.begin(e, inst, inst.template.key, res.defScale);
    a.weapon = weapon;
    a.slot = this.actors.length;
    this.actors.push(a);
    this.actorById.set(e.id, a);
    this.applyAppearance(a, e, app);
    if (e.kind === EntKind.Enemy && e.flags & EntFlag.Elite) {
      // colour of the first affix bit
      let color: number = ART.coronaGold;
      for (let bit = 0; bit < 24; bit++) {
        if (e.extra & (1 << bit)) {
          const affix = DB.eliteAffixes.byIndex(bit);
          if (affix && /^#[0-9a-f]{6}$/i.test(affix.color)) color = parseInt(affix.color.slice(1), 16);
          break;
        }
      }
      a.eliteColor.setHex(color);
    }
    // spawn style announced by an event
    for (let i = 0; i < this.pendingSpawnId.length; i++) {
      if (this.pendingSpawnId[i] === e.id) {
        a.playSpawn(this.pendingSpawnHow[i] as string);
        this.pendingSpawnId.splice(i, 1);
        this.pendingSpawnHow.splice(i, 1);
        break;
      }
    }
    return a;
  }

  /** Tell the camera which big figure has to fit into the picture (positions of the last frame). */
  frameBoss(rig: { setBoss(x: number, y: number, top: number): void }): void {
    let best: ActorVisual | null = null;
    let top = 0;
    for (let i = 0; i < this.actors.length; i++) {
      const a = this.actors[i] as ActorVisual;
      const h = a.bossTop;
      if (h > top) {
        top = h;
        best = a;
      }
    }
    rig.setBoss(best ? best.x : 0, best ? best.y : 0, top);
  }

  private applyAppearance(a: ActorVisual, e: ViewEntity, app: PlayerAppearance | undefined): void {
    if (e.kind !== EntKind.Player) return;
    a.accentOverride = false;
    // dye: very dark colours are lifted, the drawing on the cloth has to stay readable
    const dye = hexColor(app?.tint);
    if (dye >= 0) {
      dyeColor.setHex(dye);
      const top = Math.max(dyeColor.r, dyeColor.g, dyeColor.b, 1e-3);
      if (top < 0.09) dyeColor.multiplyScalar(0.09 / top);
      a.dye.set(dyeColor.r, dyeColor.g, dyeColor.b, 0.92);
    } else a.dye.w = 0;
    const glow = hexColor(app?.glow);
    if (glow >= 0) {
      dyeColor.setHex(glow);
      a.weaponGlow.set(dyeColor.r, dyeColor.g, dyeColor.b, 2.1);
    } else a.weaponGlow.w = 0;
    a.strokeColor = hexColor(app?.trail);
    a.auraColor = hexColor(app?.aura);
  }

  // ── cutscenes ───────────────────────────────────────────────────────────────────────────────────────

  private drawStandIns(stamp: number, dt: number): void {
    for (const p of this.stage.parts) {
      if (!p.standIn) continue;
      const known = this.actorById.has(p.id);
      const a = this.actorFor(p.view);
      if (!known) a.appear();
      a.act(p.id, (p.view.flags & EntFlag.Dead) === 0);
      a.stamp = stamp;
      a.update(p.view, this.ctx, this.info, dt);
    }
  }

  /** A stand-in takes over the body of an entity, even when it has begun to dissolve. */
  private adopt(oldId: number, id: number): boolean {
    let a = this.actorById.get(oldId);
    if (a) this.actorById.delete(oldId);
    else {
      const i = this.ghosts.findIndex((g) => g.entId === oldId);
      if (i < 0) return false;
      a = this.ghosts[i] as ActorVisual;
      this.ghosts.splice(i, 1);
      a.ghost = false;
      a.slot = this.actors.length;
      this.actors.push(a);
    }
    a.act(id, false);
    a.stamp = this.stamp;
    this.actorById.set(id, a);
    return true;
  }

  private dismiss(id: number, body: boolean): void {
    const a = this.actorById.get(id);
    if (!a) return;
    a.hold = false;
    if (body) a.markDying();
    else a.leaving = true;
    this.removeEntity(id);
  }

  // ── projectiles / zones ─────────────────────────────────────────────────────────────────────────────

  private simpleFor(e: ViewEntity): SimpleEntry {
    let s = this.simpleById.get(e.id);
    if (s) return s;
    const proj = e.kind === EntKind.Projectile;
    const id = proj ? (DB.projectiles.byIndex(e.def)?.visual ?? 'bolt') : (DB.zones.byIndex(e.def)?.visual ?? 'circle');
    const key = (proj ? 'p:' : 'z:') + id;
    const pool = this.visualPool.get(key);
    let visual = pool && pool.length > 0 ? pool.pop() : undefined;
    if (!visual) {
      const reg = proj ? projectileVisuals : zoneVisuals;
      try {
        visual = reg.resolve(id)(id, reg.parse(id));
      } catch (err) {
        console.warn(`[render] visual "${id}" failed to build`, err);
        visual = { spawn() {}, update() {}, despawn() {} };
      }
    }
    s = this.freeEntries.pop() ?? { entId: 0, slot: 0, stamp: 0, kind: 0, key: '', visual };
    s.entId = e.id;
    s.kind = e.kind;
    s.key = key;
    s.visual = visual;
    s.slot = this.simples.length;
    this.simples.push(s);
    this.simpleById.set(e.id, s);
    if (visual.object) this.root.add(visual.object);
    visual.spawn(e, this.ctx);
    return s;
  }

  private recycleSimple(s: SimpleEntry): void {
    const obj: Object3D | null | undefined = s.visual.object;
    if (obj) this.root.remove(obj);
    let pool = this.visualPool.get(s.key);
    if (!pool) {
      pool = [];
      this.visualPool.set(s.key, pool);
    }
    if (pool.length < 64) pool.push(s.visual);
    else s.visual.dispose?.();
    this.freeEntries.push(s);
  }

  // ── removal ─────────────────────────────────────────────────────────────────────────────────────────

  private removeEntity(id: number): void {
    const a = this.actorById.get(id);
    if (a) {
      this.actorById.delete(id);
      const last = this.actors[this.actors.length - 1] as ActorVisual;
      this.actors[a.slot] = last;
      last.slot = a.slot;
      this.actors.pop();
      if (a.release()) this.ghosts.push(a);
      else {
        this.releaseInstance(a.end());
        this.freeActors.push(a);
      }
      return;
    }
    const s = this.simpleById.get(id);
    if (s) {
      this.simpleById.delete(id);
      const last = this.simples[this.simples.length - 1] as SimpleEntry;
      this.simples[s.slot] = last;
      last.slot = s.slot;
      this.simples.pop();
      if (s.visual.despawn(this.ctx) === true && s.visual.outro) this.outros.push(s);
      else this.recycleSimple(s);
      return;
    }
    this.statics.remove(id);
  }

  /** Drop every visual immediately (room change, renderer deactivation). */
  clear(): void {
    this.stage.clear();
    for (let i = this.actors.length - 1; i >= 0; i--) {
      const a = this.actors[i] as ActorVisual;
      this.releaseInstance(a.end());
      this.freeActors.push(a);
    }
    this.actors.length = 0;
    this.actorById.clear();
    for (const g of this.ghosts) {
      this.releaseInstance(g.end());
      this.freeActors.push(g);
    }
    this.ghosts.length = 0;
    for (const s of this.simples) {
      s.visual.despawn(this.ctx);
      this.recycleSimple(s);
    }
    this.simples.length = 0;
    this.simpleById.clear();
    for (const s of this.outros) this.recycleSimple(s);
    this.outros.length = 0;
    this.statics.clear();
    this.pendingSpawnId.length = 0;
    this.pendingSpawnHow.length = 0;
    this.numbers.clear();
  }

  get stats(): { visible: number; total: number } {
    return { visible: this.visibleActors, total: this.actors.length + this.simples.length + this.statics.count + this.ghosts.length };
  }

  dispose(): void {
    this.clear();
    for (const list of this.instancePool.values()) {
      for (const inst of list) {
        this.root.remove(inst.mesh);
        inst.dispose();
      }
    }
    this.instancePool.clear();
    this.lods.dispose();
    for (const list of this.visualPool.values()) for (const v of list) v.dispose?.();
    this.visualPool.clear();
    this.decals.dispose();
    this.shadows.dispose();
    this.glows.dispose();
    this.shapes.dispose();
    this.relics.dispose();
    this.bars.dispose();
    this.numbers.dispose();
  }
}
