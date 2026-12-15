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
import { Group, Mesh } from 'three';
import type { BufferGeometry, Object3D } from 'three';
import { DB, isBossDef } from '../../data/registry';
import { CLASS_IDS } from '../../shared/ids';
import type { WeaponFamilyId } from '../../shared/ids';
import { EntFlag, EntKind } from '../../sim/api';
import type { FrameView, QualitySettings, ViewEntity } from '../api';
import type { CameraRig } from '../camera/cameraRig';
import { interactableVisuals, propVisuals } from '../env/props';
import type { StaticVisualDef } from '../env/props';
import type { LightRig, LightSource } from '../lighting/rig';
import { ModelInstance } from '../models/instance';
import { getPropMaterial } from '../models/material';
import { getModel } from '../models/registry';
import type { ModelHint } from '../models/registry';
import { ART } from '../visualIds';
import { ActorVisual } from './actors';
import type { ActorFrameInfo } from './actors';
import { DecalBatch, DecalShape, GlowBatch, ShapeBatch } from './batches';
import './defaults';
import { drawPickup } from './defaults';
import { HealthBarBatch, NumberBatch } from './overlays';
import { projectileVisuals, zoneVisuals } from './registries';
import type { EntityVisual, VisualContext } from './registries';

export interface PlayerAppearance {
  weapon?: WeaponFamilyId | null;
  /** Accent / glow colour override (cosmetic tint or weapon glow), '#rrggbb'. */
  tint?: string | null;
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

interface StaticEntry {
  entId: number;
  slot: number;
  stamp: number;
  mesh: Mesh;
  def: StaticVisualDef;
  light: LightSource | null;
  interactable: boolean;
}

const MAX_POOLED_PER_KEY = 40;

export class EntityLayer {
  readonly root = new Group();
  readonly decals = new DecalBatch(256, true, 2);
  readonly shadows = new DecalBatch(192, false, 1);
  readonly glows = new GlowBatch(512, 6);
  readonly shapes = new ShapeBatch(256, 5);
  readonly bars = new HealthBarBatch(96, 20);
  readonly numbers = new NumberBatch(21);
  /** Animation / effect time scale (hit stop). */
  hitstop = 0;

  private readonly ctx: VisualContext;
  private readonly info: ActorFrameInfo;
  // actors
  private readonly actorById = new Map<number, ActorVisual>();
  private readonly actors: ActorVisual[] = [];
  private readonly ghosts: ActorVisual[] = [];
  private readonly freeActors: ActorVisual[] = [];
  private readonly instancePool = new Map<string, ModelInstance[]>();
  private readonly resolutions = new Map<number, ModelResolution>();
  private readonly appearance: PlayerAppearance[] = [{}, {}];
  // projectiles / zones
  private readonly simpleById = new Map<number, SimpleEntry>();
  private readonly simples: SimpleEntry[] = [];
  private readonly outros: SimpleEntry[] = [];
  private readonly freeEntries: SimpleEntry[] = [];
  private readonly visualPool = new Map<string, EntityVisual[]>();
  // interactables / props
  private readonly staticById = new Map<number, StaticEntry>();
  private readonly statics: StaticEntry[] = [];
  private readonly staticPool: StaticEntry[] = [];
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
    this.ctx = { time: 0, dt: 0, decals: this.decals, shadows: this.shadows, glows: this.glows, shapes: this.shapes, lights, camera, quality, reducedEffects: false, root: this.root };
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
  onDeath(ent: number): void {
    this.actorById.get(ent)?.markDying();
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
    let animDt = dt;
    if (this.hitstop > 0) {
      this.hitstop -= dt;
      animDt = dt * 0.05;
    }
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
    this.bars.begin();

    let visible = 0;
    for (let i = 0; i < frame.count; i++) {
      const e = frame.ents[i] as ViewEntity;
      switch (e.kind) {
        case EntKind.Player:
        case EntKind.Enemy:
        case EntKind.Summon:
        case EntKind.Npc: {
          const a = this.actorFor(e);
          a.stamp = stamp;
          a.update(e, ctx, info, animDt);
          if (a.wasVisible) visible++;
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
          this.updateStatic(e, stamp);
          break;
        default:
          break;
      }
    }
    this.visibleActors = visible;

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
    for (let i = this.statics.length - 1; i >= 0; i--) {
      const s = this.statics[i] as StaticEntry;
      if (s.stamp !== stamp) this.removeEntity(s.entId);
    }

    // ghosts (death + dissolve after removal) and outros
    for (let i = this.ghosts.length - 1; i >= 0; i--) {
      const g = this.ghosts[i] as ActorVisual;
      if (!g.updateGhost(ctx, info, animDt)) {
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
    this.bars.end();
  }

  // ── actors ──────────────────────────────────────────────────────────────────────────────────────────

  private actorFor(e: ViewEntity): ActorVisual {
    let a = this.actorById.get(e.id);
    const res = this.resolve(e.kind, e.def);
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

  private applyAppearance(a: ActorVisual, e: ViewEntity, app: PlayerAppearance | undefined): void {
    if (e.kind !== EntKind.Player) return;
    const tint = app?.tint;
    if (tint && /^#[0-9a-f]{6}$/i.test(tint)) {
      a.accent.set(tint);
      a.accentOverride = true;
    } else a.accentOverride = false;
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

  // ── interactables / destructible props ──────────────────────────────────────────────────────────────

  private updateStatic(e: ViewEntity, stamp: number): void {
    let s = this.staticById.get(e.id);
    if (!s) {
      const inter = e.kind === EntKind.Interactable;
      const visualId = inter ? (DB.interactables.byIndex(e.def)?.visual ?? 'rune_stone') : (DB.props.byIndex(e.def)?.visual ?? 'crate');
      const reg = inter ? interactableVisuals : propVisuals;
      const def = reg.resolve(visualId);
      const geo: BufferGeometry | null = reg.geometry(visualId, e.id);
      s = this.staticPool.pop() ?? { entId: 0, slot: 0, stamp: 0, mesh: new Mesh(undefined, getPropMaterial()), def, light: null, interactable: inter };
      s.entId = e.id;
      s.def = def;
      s.interactable = inter;
      if (geo) s.mesh.geometry = geo;
      s.mesh.material = def.material ?? getPropMaterial();
      s.mesh.visible = !!geo;
      s.mesh.userData.hasGeo = !!geo;
      s.mesh.castShadow = def.castShadow ?? true;
      s.mesh.receiveShadow = def.receiveShadow ?? true;
      s.mesh.matrixAutoUpdate = true;
      this.root.add(s.mesh);
      if (def.light) {
        s.light = this.ctx.lights.acquireLight();
        if (s.light) {
          s.light.color.setHex(def.light.color);
          s.light.radius = def.light.radius;
          s.light.flicker = def.light.flicker ?? 0;
          s.light.intensity = def.light.intensity;
        }
      }
      s.slot = this.statics.length;
      this.statics.push(s);
      this.staticById.set(e.id, s);
    }
    s.stamp = stamp;
    const hidden = (e.flags & (EntFlag.Hidden | EntFlag.Dead)) !== 0;
    const mesh = s.mesh;
    mesh.visible = !hidden && mesh.userData.hasGeo === true;
    const sc = e.scale > 0 ? e.scale : 1;
    mesh.position.set(e.x, e.z, e.y);
    mesh.rotation.y = Math.PI / 2 - e.facing;
    mesh.scale.setScalar(sc);
    if (s.light) {
      s.light.x = e.x;
      s.light.y = e.y;
      s.light.z = (s.def.light?.z ?? 1) * sc;
      s.light.intensity = hidden ? 0 : (s.def.light?.intensity ?? 1) * (e.flags & EntFlag.Active ? 1.3 : 1);
    }
    if (hidden || !s.interactable) return;
    // affordances: usable → soft ring, objective → pulsing beacon
    const glow = s.def.glow ?? ART.coronaGold;
    const ctx = this.ctx;
    if (e.flags & EntFlag.Active) {
      const pulse = 0.7 + 0.3 * Math.sin(ctx.time * 3 + e.id);
      ctx.decals.push(DecalShape.Ring, e.x, e.y, 1.25, 1.25, 0, glow, 1.2 * pulse, 0.7, 0, 0.86, 0.3);
    }
    if (e.flags & EntFlag.Highlight) {
      const pulse = 0.6 + 0.4 * Math.sin(ctx.time * 4 + e.id);
      ctx.decals.push(DecalShape.Rune, e.x, e.y, 1.7, 1.7, 0, glow, 1.6, 0.9 * pulse, 1, 0, 0.03);
      ctx.glows.pushBeam(e.x, e.y, 0, 0.3, 3.2, glow, 0.5 * pulse);
    }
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
    const st = this.staticById.get(id);
    if (st) {
      this.staticById.delete(id);
      const last = this.statics[this.statics.length - 1] as StaticEntry;
      this.statics[st.slot] = last;
      last.slot = st.slot;
      this.statics.pop();
      this.root.remove(st.mesh);
      if (st.light) {
        this.ctx.lights.releaseLight(st.light);
        st.light = null;
      }
      this.staticPool.push(st);
    }
  }

  /** Drop every visual immediately (room change, renderer deactivation). */
  clear(): void {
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
    for (const st of this.statics) {
      this.root.remove(st.mesh);
      if (st.light) {
        this.ctx.lights.releaseLight(st.light);
        st.light = null;
      }
      this.staticPool.push(st);
    }
    this.statics.length = 0;
    this.staticById.clear();
    this.pendingSpawnId.length = 0;
    this.pendingSpawnHow.length = 0;
    this.numbers.clear();
  }

  get stats(): { visible: number; total: number } {
    return { visible: this.visibleActors, total: this.actors.length + this.simples.length + this.statics.length + this.ghosts.length };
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
    for (const list of this.visualPool.values()) for (const v of list) v.dispose?.();
    this.visualPool.clear();
    this.decals.dispose();
    this.shadows.dispose();
    this.glows.dispose();
    this.shapes.dispose();
    this.bars.dispose();
    this.numbers.dispose();
  }
}
