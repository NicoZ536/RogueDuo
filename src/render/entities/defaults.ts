/**
 * Built-in visuals of the entity layer: registers the drawn projectiles (fx/projectiles.ts) and zones (fx/zones.ts)
 * as defaults for every id of the grammar and draws the pickups. Everything runs through shared batches, so any
 * number of entities costs a constant handful of draw calls. Single ids can still be overridden through
 * registerProjectileVisual / registerZoneVisual.
 */
import { RARITIES, RARITY_COLORS } from '../../shared/ids';
import { EntFlag, PickupKind } from '../../sim/api';
import type { ViewEntity } from '../api';
import { Cell } from '../fx/atlas';
import { lootLight } from '../fx/markers';
import { ShotVisual } from '../fx/projectiles';
import { ZoneVisual } from '../fx/zones';
import { ART } from '../visualIds';
import { DecalShape, SolidShape } from './batches';
import { projectileVisuals, zoneVisuals } from './registries';
import { Relic } from './relics';
import type { VisualContext } from './registries';

projectileVisuals.setDefault((_id, parsed) => new ShotVisual(parsed));
zoneVisuals.setDefault((_id, parsed) => new ZoneVisual(parsed));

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
  let rank = 0;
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
      rank = Math.max(1, rarity);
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
      rank = 3;
      break;
    default:
      break;
  }
  // coins turn, everything else sways towards the camera so its drawing stays readable from above
  const yaw = kind === Relic.Coin ? t * 2.4 : Math.sin(t * 1.3) * 0.5;
  const relics = ctx.relics;
  if (relics) relics.push(kind, e.x, e.y, z, yaw, kind === Relic.Coin ? -0.35 : -0.55, size, tint);
  else ctx.shapes.push(SolidShape.Octa, e.x, e.y, z, 0.25, 0.4, 0.25, yaw, 0, 0, color, 2);
  ctx.shadows.push(DecalShape.Blob, e.x, e.y, 0.3 * size, 0.24 * size, 0, 0x000000, 1, 0.55);
  // every few seconds a glint runs over it: the drawn way of saying "take me"
  const g = (t * 0.55) % 1;
  if (g < 0.16 && ctx.fx) {
    const s = Math.sin((g / 0.16) * Math.PI) * 0.2 * size;
    ctx.fx.face(Cell.StarThin, e.x + 0.1, e.y, z + 0.16, s, g * 3, kind === Relic.Relic ? 0xffffff : color, 1.8, 1, 0.6, 0, -0.35);
  }
  lootLight(ctx, e.x, e.y, color, rank, e.id);
}
