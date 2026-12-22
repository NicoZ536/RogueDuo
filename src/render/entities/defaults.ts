/**
 * Built-in default visuals for projectiles, zones and pickups. They draw exclusively through the shared batches,
 * so any number of them costs a constant handful of draw calls. The VFX agent overrides archetypes / ids with
 * richer visuals through registerProjectileVisual / registerZoneVisual.
 */
import { DB } from '../../data/registry';
import { RARITIES, RARITY_COLORS } from '../../shared/ids';
import { EntFlag, PickupKind } from '../../sim/api';
import type { ViewEntity } from '../api';
import type { LightSource } from '../lighting/rig';
import { ART } from '../visualIds';
import type { ParsedVisualId } from '../visualIds';
import { DecalShape, SolidShape } from './batches';
import { projectileVisuals, zoneVisuals } from './registries';
import { Relic } from './relics';
import type { EntityVisual, VisualContext } from './registries';

// ── projectiles ────────────────────────────────────────────────────────────────────────────────────────────

interface ProjStyle {
  shape: number;
  sx: number;
  sy: number;
  sz: number;
  glow: number;
  intensity: number;
  /** rad/s roll around the flight axis. */
  roll: number;
  /** rad/s yaw spin (thrown blades). */
  spin: number;
  streak: number;
  light: number;
}

const PROJ_STYLES: Record<string, ProjStyle> = {
  bolt: { shape: SolidShape.Octa, sx: 0.2, sy: 0.2, sz: 0.75, glow: 0.55, intensity: 3.2, roll: 9, spin: 0, streak: 1.1, light: 0 },
  orb: { shape: SolidShape.Sphere, sx: 0.42, sy: 0.42, sz: 0.42, glow: 0.85, intensity: 3.0, roll: 0, spin: 0, streak: 0.8, light: 0.7 },
  arrow: { shape: SolidShape.Arrow, sx: 0.55, sy: 0.55, sz: 1.0, glow: 0.3, intensity: 1.9, roll: 0, spin: 0, streak: 0.9, light: 0 },
  shard: { shape: SolidShape.Octa, sx: 0.16, sy: 0.3, sz: 0.62, glow: 0.42, intensity: 2.8, roll: 14, spin: 0, streak: 0.7, light: 0 },
  skull: { shape: SolidShape.Sphere, sx: 0.4, sy: 0.44, sz: 0.46, glow: 0.8, intensity: 2.4, roll: 0, spin: 0, streak: 1.3, light: 0.5 },
  wave: { shape: SolidShape.Octa, sx: 1.5, sy: 0.14, sz: 0.5, glow: 0.9, intensity: 2.4, roll: 0, spin: 0, streak: 0.5, light: 0 },
  lob: { shape: SolidShape.Sphere, sx: 0.36, sy: 0.36, sz: 0.36, glow: 0.6, intensity: 2.6, roll: 0, spin: 0, streak: 0, light: 0.5 },
  blade: { shape: SolidShape.Octa, sx: 0.8, sy: 0.07, sz: 0.8, glow: 0.6, intensity: 2.6, roll: 0, spin: 18, streak: 0, light: 0 },
  spear: { shape: SolidShape.Octa, sx: 0.12, sy: 0.12, sz: 1.5, glow: 0.4, intensity: 2.8, roll: 0, spin: 0, streak: 1.4, light: 0 },
  seed: { shape: SolidShape.Octa, sx: 0.18, sy: 0.18, sz: 0.3, glow: 0.34, intensity: 2.6, roll: 6, spin: 0, streak: 0.5, light: 0 },
  beam: { shape: SolidShape.Box, sx: 0.14, sy: 0.14, sz: 2.4, glow: 0.5, intensity: 3.4, roll: 0, spin: 0, streak: 0, light: 0.6 },
};

class DefaultProjectile implements EntityVisual {
  private readonly style: ProjStyle;
  private readonly color: number;
  private readonly size: number;
  private dir = 0;
  private light: LightSource | null = null;
  private lastX = 0;
  private lastY = 0;
  private lastZ = 0;
  private fade = 0;

  constructor(parsed: ParsedVisualId) {
    this.style = PROJ_STYLES[parsed.archetype] ?? (PROJ_STYLES.bolt as ProjStyle);
    this.color = parsed.color;
    this.size = parsed.size;
  }

  spawn(e: ViewEntity, ctx: VisualContext): void {
    this.dir = e.facing;
    if (this.style.light > 0 && !ctx.reducedEffects) {
      this.light = ctx.lights.acquireLight();
      if (this.light) {
        this.light.color.setHex(this.color);
        this.light.radius = 4.5;
        this.light.priority = 0.6;
      }
    }
  }

  update(e: ViewEntity, ctx: VisualContext): void {
    if (e.flags & EntFlag.Hidden) return;
    const st = this.style;
    const speed = Math.sqrt(e.vx * e.vx + e.vy * e.vy);
    if (speed > 0.5) this.dir = Math.atan2(e.vy, e.vx);
    const s = this.size * (e.scale > 0 ? e.scale : 1);
    const z = e.z + 0.9;
    const t = ctx.time;
    const pulse = 1 + 0.12 * Math.sin(t * 14 + e.id);
    const yaw = st.spin !== 0 ? t * st.spin + e.id : this.dir;
    ctx.shapes.push(st.shape, e.x, e.y, z, st.sx * s, st.sy * s, st.sz * s, yaw, 0, st.roll * t, this.color, st.intensity * pulse);
    if (st.streak > 0 && speed > 1) {
      const len = Math.min(2.2, speed * 0.09) * st.streak * s;
      const cx = Math.cos(this.dir);
      const cy = Math.sin(this.dir);
      ctx.shapes.push(SolidShape.Octa, e.x - cx * len * 0.55, e.y - cy * len * 0.55, z, st.sx * s * 0.5, st.sy * s * 0.5, len, this.dir, 0, 0, this.color, st.intensity * 0.45);
    }
    ctx.glows.push(e.x, e.y, z, st.glow * s * 1.6, this.color, 1.1 * pulse, 2.4);
    // enemy projectiles carry a warning halo in the danger colour
    if (e.flags & EntFlag.Hostile) ctx.glows.push(e.x, e.y, z, st.glow * s * 2.3, ART.ember, 0.4, 1.5);
    // ground contact: soft light pool (and a shadow for lobbed shots)
    ctx.decals.push(DecalShape.Blob, e.x, e.y, 0.8 * s, 0.8 * s, 0, this.color, 0.5, 0.5 / (1 + e.z * 0.5));
    if (e.z > 0.3) ctx.shadows.push(DecalShape.Blob, e.x, e.y, 0.3 * s, 0.3 * s, 0, 0x000000, 1, 0.45);
    if (this.light) {
      this.light.x = e.x;
      this.light.y = e.y;
      this.light.z = z;
      this.light.intensity = st.light * s;
    }
    this.lastX = e.x;
    this.lastY = e.y;
    this.lastZ = z;
  }

  despawn(ctx: VisualContext): boolean {
    if (this.light) {
      ctx.lights.releaseLight(this.light);
      this.light = null;
    }
    this.fade = 1;
    return true;
  }

  /** A short pop where the projectile vanished (impact VFX events add the real effect). */
  outro(ctx: VisualContext): boolean {
    this.fade -= ctx.dt * 7;
    if (this.fade <= 0) return false;
    const r = this.style.glow * this.size * (2.6 - this.fade);
    ctx.glows.push(this.lastX, this.lastY, this.lastZ, r, this.color, this.fade * 1.4, 2);
    return true;
  }
}

// ── zones ──────────────────────────────────────────────────────────────────────────────────────────────────

class DefaultZone implements EntityVisual {
  private readonly color: number;
  private readonly archetype: string;
  private age = 0;
  private x = 0;
  private y = 0;
  private r = 1;
  private fade = 0;

  constructor(parsed: ParsedVisualId) {
    this.color = parsed.color;
    this.archetype = parsed.archetype;
  }

  spawn(): void {
    this.age = 0;
  }

  update(e: ViewEntity, ctx: VisualContext): void {
    if (e.flags & EntFlag.Hidden) return;
    this.age += ctx.dt;
    const def = DB.zones.byIndex(e.def);
    const radius = e.scale > 0 ? e.scale : (def?.radius ?? 1.5);
    const grow = Math.min(1, this.age * 5);
    const ease = 1 - (1 - grow) * (1 - grow);
    const life = e.extra > 0 ? e.extra / 255 : 1;
    const alpha = Math.min(1, life * 6) * ease;
    const hostile = (e.flags & EntFlag.Hostile) !== 0;
    const pulse = 0.85 + 0.15 * Math.sin(ctx.time * 3 + e.id);
    const r = radius * (0.6 + 0.4 * ease);
    const shape = def?.shape ?? (this.archetype === 'wall' ? 'rect' : 'circle');
    const rune = this.archetype === 'rune' || this.archetype === 'trap';
    const soft = this.archetype === 'cloud' || this.archetype === 'storm' || this.archetype === 'aura';
    // zones stay calm: a thin coloured edge, barely any fill (the ground must remain readable)
    const intensity = (soft ? 0.55 : 0.8) * pulse;
    if (shape === 'rect') {
      const halfW = def?.width ?? 0.6;
      ctx.decals.push(DecalShape.Rect, e.x, e.y, halfW, r, e.facing, this.color, intensity, alpha, 0, 0, 0.08);
    } else if (shape === 'cone') {
      ctx.decals.push(DecalShape.Cone, e.x, e.y, r, r, e.facing, this.color, intensity, alpha, 0, def?.width ?? 0.6, 0.05);
    } else if (shape === 'ring') {
      ctx.decals.push(DecalShape.Ring, e.x, e.y, r, r, 0, this.color, intensity, alpha, 0, 0.6, 0.05);
    } else if (rune) {
      ctx.decals.push(DecalShape.Rune, e.x, e.y, r, r, 0, this.color, intensity * 1.2, alpha, 1, 0, 0.035, 0.03, 0.7, e.id);
    } else {
      ctx.decals.push(DecalShape.Circle, e.x, e.y, r, r, 0, this.color, intensity, alpha * (soft ? 0.8 : 1), 0, 0, 0.025, 0.03, 0.4);
    }
    // enemy zones get the danger rim so they read as "do not stand here"
    if (hostile && shape !== 'rect' && shape !== 'cone') ctx.decals.push(DecalShape.Circle, e.x, e.y, r * 1.04, r * 1.04, 0, 0xff3516, 0.9, alpha * 0.8, 0, 0, 0.03, 0.028, 0.35);
    if (soft && !ctx.reducedEffects) {
      // a few drifting puffs give clouds / storms volume
      for (let i = 0; i < 4; i++) {
        const a = ctx.time * (0.3 + i * 0.07) + i * 1.7 + e.id;
        const d = r * (0.25 + 0.14 * i);
        ctx.glows.push(e.x + Math.cos(a) * d, e.y + Math.sin(a) * d, 0.5 + 0.2 * i, r * 0.55, this.color, 0.16 * alpha, 1.6);
      }
    }
    this.x = e.x;
    this.y = e.y;
    this.r = r;
  }

  despawn(): boolean {
    this.fade = 1;
    return true;
  }

  outro(ctx: VisualContext): boolean {
    this.fade -= ctx.dt * 4;
    if (this.fade <= 0) return false;
    ctx.decals.push(DecalShape.Circle, this.x, this.y, this.r, this.r, 0, this.color, 1, this.fade * 0.6, 0, 0, 0.03, 0.03, 0.3);
    return true;
  }
}

projectileVisuals.setDefault((_id, parsed) => new DefaultProjectile(parsed));
zoneVisuals.setDefault((_id, parsed) => new DefaultZone(parsed));

// ── pickups (keyed by PickupKind; drawn immediate-mode by the entity layer) ─────────────────────────────────

const RARITY_HEX: number[] = RARITIES.map((r) => parseInt(RARITY_COLORS[r].slice(1), 16));

/** Draw a pickup entity through the batches. Stateless. */
export function drawPickup(e: ViewEntity, ctx: VisualContext): void {
  if (e.flags & EntFlag.Hidden) return;
  const t = ctx.time + e.id * 0.37;
  const z = 0.48 + Math.sin(t * 2.6) * 0.07 + e.z;
  let color: number = ART.coronaGold;
  let tint = 0xffffff;
  let kind: number = Relic.Coin;
  let size = 1;
  let ring = 0;
  let beam = 0;
  switch (e.def) {
    case PickupKind.Gold:
      color = 0xf2b43e;
      size = 0.95;
      break;
    case PickupKind.Shards:
      color = 0xa07bff;
      kind = Relic.Shards;
      break;
    case PickupKind.HealthOrb:
      color = 0x8fe36a;
      kind = Relic.Heart;
      size = 1.1;
      break;
    case PickupKind.SoulOrb:
      color = ART.soulCyan;
      kind = Relic.Soul;
      size = 1.1;
      break;
    case PickupKind.Item: {
      const rarity = Math.max(0, Math.min(RARITY_HEX.length - 1, e.extra | 0));
      color = RARITY_HEX[rarity] ?? ART.coronaGold;
      tint = color;
      kind = Relic.Relic;
      size = 1.35;
      ring = 1;
      beam = rarity >= 2 ? 0.6 + rarity * 0.25 : 0;
      break;
    }
    case PickupKind.Material:
      color = 0xc9a26a;
      kind = Relic.Bundle;
      break;
    case PickupKind.Consumable:
      color = 0x7fd4ff;
      kind = Relic.Flask;
      break;
    case PickupKind.Key:
      kind = Relic.Key;
      size = 1.2;
      ring = 1;
      beam = 1.1;
      break;
    default:
      break;
  }
  // coins turn, everything else sways towards the camera so its drawing stays readable from above
  const yaw = kind === Relic.Coin ? t * 2.4 : Math.sin(t * 1.3) * 0.5;
  const relics = ctx.relics;
  if (relics) relics.push(kind, e.x, e.y, z, yaw, kind === Relic.Coin ? -0.35 : -0.55, size, tint);
  else ctx.shapes.push(SolidShape.Octa, e.x, e.y, z, 0.25, 0.4, 0.25, yaw, 0, 0, color, 2);
  ctx.glows.push(e.x, e.y, z, 0.5 * size, color, 0.32, 2.2);
  ctx.decals.push(DecalShape.Blob, e.x, e.y, 0.6, 0.6, 0, color, 0.5, 0.45);
  ctx.shadows.push(DecalShape.Blob, e.x, e.y, 0.26 * size, 0.2 * size, 0, 0x000000, 1, 0.5);
  if (ring > 0) ctx.decals.push(DecalShape.Corona, e.x, e.y, 0.8, 0.8, 0, color, 0.9, 0.9, 1, 0, 0.03, 0.03, 0.7, e.id);
  if (beam > 0) ctx.glows.pushBeam(e.x, e.y, 0, 0.13, 2.3 * beam, color, 0.55);
}
