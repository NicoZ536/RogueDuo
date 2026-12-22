/**
 * Lasting signs of the fight that belong to single entities: the light of a find and the call of a fallen hero.
 * Immediate mode and stateless — call once per frame, everything goes through the shared batches.
 */
import { DecalShape } from '../entities/decalShader';
import type { VisualContext } from '../entities/registries';
import { Cell } from './atlas';
import { hash01 } from './util';

/**
 * Loot light: a drawn needle of light standing on a seal. `rank` 0..5 = rarity (or 3 for quest objects): from rank 1 a
 * ring, from 2 the needle, from 3 a turning corona, from 4 gold leaf sinking around it.
 */
export function lootLight(ctx: VisualContext, x: number, y: number, color: number, rank: number, id: number): void {
  if (rank <= 0) return;
  const t = ctx.time + id * 0.37;
  const seed = (id % 97) * 0.31;
  const r = 0.5 + rank * 0.07;
  if (rank >= 3) ctx.decals.push(DecalShape.Sun, x, y, r * 1.25, r * 1.25, 0, color, 1.05, 0.9, 1, 0, 0.03, 0.03, 0.75, seed);
  else ctx.decals.push(DecalShape.Corona, x, y, r * 1.35, r * 1.35, 0, color, 1, 0.9, 1, 0, 0.03, 0.03, 0.7, seed);
  const k = ctx.fx;
  if (!k || rank < 2) return;
  const h = 0.62 + rank * 0.2;
  const breath = 1 + 0.05 * Math.sin(t * 2.4);
  const w = (0.075 + rank * 0.018) * breath;
  // the needle leans back a little so its full height shows from above
  k.cards.push(Cell.Needle, x, y - h * 0.34, h * 0.95, 0, -h * 0.36, h * 0.93, w, color, 1.25, 0.9, 0.6, 0, 0.35);
  k.cards.push(Cell.StarThin, x, y - h * 0.68, h * 1.86, 0, -0.06 * breath, 0.2 * breath, 0.2 * breath, color, 1.5, 0.95, 0.8, 0, 0.3);
  if (rank < 4 || k.lite) return;
  const n = rank - 1;
  for (let i = 0; i < n; i++) {
    const u = (t * 0.34 + i / n) % 1;
    const a = i * 2.4 + t * 0.7;
    const d = 0.28 + 0.16 * hash01(i + seed);
    const s = 0.055 * Math.sin(Math.PI * u) + 0.015;
    k.face(Cell.LeafGold, x + Math.cos(a) * d, y + Math.sin(a) * d, 0.15 + (1 - u) * h * 1.5, s, t * 2 + i, color, 1.5, 1, 1, 0, 0.1);
  }
}

/** A downed hero calls for help: seal in soul cyan, wisps circling, a young light above the body. */
export function downedSign(ctx: VisualContext, x: number, y: number, radius: number, id: number): void {
  const t = ctx.time;
  const beat = 0.5 + 0.5 * Math.sin(t * 5);
  ctx.decals.push(DecalShape.Rune, x, y, radius, radius, 0, 0x3fe0ca, 1.05 + 0.35 * beat, 1, 1, 0, 0.04, 0.034, 0.75, id);
  const k = ctx.fx;
  if (!k) return;
  for (let i = 0; i < 3; i++) {
    const a = t * 1.5 + (i / 3) * Math.PI * 2;
    const f = Math.floor(t * 10 + i * 2) % 3;
    const s = 0.2;
    k.cards.push(Cell.Wisp + f, x + Math.cos(a) * radius * 0.72, y + Math.sin(a) * radius * 0.72 - s * 0.3, 0.12 + s, 0, -s * 0.36, s * 0.93, s * 0.55, 0x3fe0ca, 1.2, 1, 1, 0, 0.1);
  }
  k.face(Cell.Cross, x, y, 1.75 + 0.08 * beat, 0.32, 0, 0x8ff5e6, 1.35, 1, 1, 0, -0.3);
}
