/**
 * Interactables and destructible props: pooled static meshes from the static visual registries (env/props.ts),
 * with the usable / objective affordances drawn through the shared decal and glow batches.
 */
import { Mesh } from 'three';
import type { BufferGeometry, Object3D } from 'three';
import { DB } from '../../data/registry';
import { EntFlag, EntKind } from '../../sim/api';
import type { ViewEntity } from '../api';
import { interactableVisuals, propVisuals } from '../env/props';
import type { StaticVisualDef } from '../env/props';
import type { LightRig, LightSource } from '../lighting/rig';
import { getPropMaterial } from '../models/material';
import { ART } from '../visualIds';
import { DecalShape } from './batches';
import type { VisualContext } from './registries';

interface StaticEntry {
  entId: number;
  slot: number;
  stamp: number;
  mesh: Mesh;
  def: StaticVisualDef;
  light: LightSource | null;
  interactable: boolean;
  visualId: string;
  /** Geometry variant chosen by StaticVisualDef.stateVariant (-1 = fixed geometry). */
  variant: number;
}

export class StaticEntities {
  private readonly byId = new Map<number, StaticEntry>();
  private readonly list: StaticEntry[] = [];
  private readonly pool: StaticEntry[] = [];

  constructor(
    private readonly root: Object3D,
    private readonly lights: LightRig,
  ) {}

  get count(): number {
    return this.list.length;
  }

  update(e: ViewEntity, stamp: number, ctx: VisualContext): void {
    let s = this.byId.get(e.id);
    if (!s) {
      const inter = e.kind === EntKind.Interactable;
      const visualId = inter ? (DB.interactables.byIndex(e.def)?.visual ?? 'rune_stone') : (DB.props.byIndex(e.def)?.visual ?? 'crate');
      const reg = inter ? interactableVisuals : propVisuals;
      const def = reg.resolve(visualId);
      const variant = def.stateVariant ? def.stateVariant(e.flags, e.extra) : -1;
      const geo: BufferGeometry | null = reg.geometry(visualId, variant >= 0 ? variant : e.id);
      s = this.pool.pop() ?? { entId: 0, slot: 0, stamp: 0, mesh: new Mesh(undefined, getPropMaterial()), def, light: null, interactable: inter, visualId, variant };
      s.visualId = visualId;
      s.variant = variant;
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
        s.light = this.lights.acquireLight();
        if (s.light) {
          s.light.color.setHex(def.light.color);
          s.light.radius = def.light.radius;
          s.light.flicker = def.light.flicker ?? 0;
          s.light.intensity = def.light.intensity;
        }
      }
      s.slot = this.list.length;
      this.list.push(s);
      this.byId.set(e.id, s);
    }
    s.stamp = stamp;
    if (s.variant >= 0 && s.def.stateVariant) {
      const v = s.def.stateVariant(e.flags, e.extra);
      if (v !== s.variant && v >= 0) {
        s.variant = v;
        const geo = (s.interactable ? interactableVisuals : propVisuals).geometry(s.visualId, v);
        if (geo) s.mesh.geometry = geo;
      }
    }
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
      s.light.intensity = hidden ? 0 : (s.def.light?.intensity ?? 1) * (s.def.lightByVariant ? (s.def.lightByVariant[s.variant] ?? 1) : e.flags & EntFlag.Active ? 1.3 : 1);
    }
    if (hidden || !s.interactable) return;
    // affordances: usable → soft ring, objective → pulsing beacon
    const glow = s.def.glow ?? ART.coronaGold;
    if (e.flags & EntFlag.Active && !s.def.quietActive) {
      const pulse = 0.7 + 0.3 * Math.sin(ctx.time * 3 + e.id);
      ctx.decals.push(DecalShape.Corona, e.x, e.y, 1.55, 1.55, 0, glow, 0.8 * pulse, 0.75, 1, 0, 0.03, 0.03, 0.6, e.id);
    }
    if (e.flags & EntFlag.Highlight) {
      const pulse = 0.6 + 0.4 * Math.sin(ctx.time * 4 + e.id);
      ctx.decals.push(DecalShape.Rune, e.x, e.y, 1.9, 1.9, 0, glow, 1.3, 0.9 * pulse, 1, 0, 0.03, 0.03, 0.6, e.id);
      ctx.glows.pushBeam(e.x, e.y, 0, 0.3, 3.2, glow, 0.5 * pulse);
    }
  }

  /** Remove everything that was not updated with `stamp` (missed removals must not leak). */
  sweep(stamp: number): void {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const s = this.list[i] as StaticEntry;
      if (s.stamp !== stamp) this.remove(s.entId);
    }
  }

  remove(id: number): boolean {
    const st = this.byId.get(id);
    if (!st) return false;
    this.byId.delete(id);
    const last = this.list[this.list.length - 1] as StaticEntry;
    this.list[st.slot] = last;
    last.slot = st.slot;
    this.list.pop();
    this.release(st);
    return true;
  }

  private release(st: StaticEntry): void {
    this.root.remove(st.mesh);
    if (st.light) {
      this.lights.releaseLight(st.light);
      st.light = null;
    }
    this.pool.push(st);
  }

  clear(): void {
    for (const st of this.list) this.release(st);
    this.list.length = 0;
    this.byId.clear();
  }
}
