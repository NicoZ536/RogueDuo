/**
 * Room-type staging shared by every region generator: where the chest, merchant, altar, shrine, fountain,
 * puzzle pieces, story props … stand. A generator calls
 *
 *   preStage(b, style)    after carving the shape, before spawnsAndExits (sealed pockets need solid walls)
 *   stageRoom(b, style)   after spawnsAndExits
 *
 * and gets anchors + interactables in RoomMeta (tags listed in docs/WORLD_GUIDE.md). The ExpeditionScene spawns
 * the interactables by tag and drives their behaviour; generators never need to know the gameplay.
 */
import { Tile } from '../api';
import { addLight, type Point } from './grid';
import type { ChallengeVariant, PuzzleVariant, RoomBuilder } from './roomgen';

/** Region look of the staging props. Every prop id is optional — missing ones are simply skipped. */
export interface StageStyle {
  /** Light colour of stations (shrine, merchant lantern …). */
  light: number;
  /** Second light colour (mystic things: echoes, crystals, altars). */
  accent: number;
  /** Solid decorative column (ruin pillar). */
  pillar?: string;
  statue?: string;
  /** Small light-bearing prop. */
  lantern?: string;
  /** Destructible clutter. */
  clutter: readonly string[];
  /** Soft decoration around stations (flowers, mushrooms, bones). */
  decor: readonly string[];
}

export const DEFAULT_STYLE: StageStyle = { light: 0xffc27a, accent: 0x6fe3e1, clutter: ['urn', 'crate'], decor: ['bones'] };

const PUZZLES: readonly PuzzleVariant[] = ['plates', 'barrier', 'crystals'];
const CHALLENGES: readonly ChallengeVariant[] = ['timed', 'survive', 'nohit'];

/** Variant of a room (request override or seeded pick). */
export function pickVariant(b: RoomBuilder): string {
  const req = b.req;
  if (req.variant) return req.variant;
  switch (req.roomType) {
    case 'puzzle':
      return b.rng.pick(PUZZLES);
    case 'challenge':
      return b.rng.pick(CHALLENGES);
    case 'treasure': {
      const r = b.rng.next();
      return r < 0.22 ? 'cursed' : r < 0.4 ? 'rich' : 'plain';
    }
    case 'rest':
      return b.rng.chance(0.5) ? 'fountain' : 'campfire';
    case 'story':
      return 'echo';
    default:
      return '';
  }
}

/** Before spawnsAndExits: sealed pockets. */
export function preStage(b: RoomBuilder, _style: StageStyle): void {
  b.meta.variant = pickVariant(b);
  if (b.req.roomType === 'puzzle' && b.meta.variant === 'barrier') {
    const inside = b.chamber('barrier', b.rng.chance(0.5) ? 'left' : 'right');
    b.interact('lever', 'lever', inside, false);
  }
}

function ringProps(b: RoomBuilder, def: string | undefined, c: Point, radius: number, count: number, phase = Math.PI / 4): void {
  if (!def) return;
  for (let i = 0; i < count; i++) {
    const a = phase + (i / count) * Math.PI * 2;
    b.prop(def, c.x + Math.cos(a) * radius, c.y + Math.sin(a) * radius, { rot: a });
  }
}

function decorAround(b: RoomBuilder, style: StageStyle, c: Point, radius: number, count: number): void {
  if (style.decor.length === 0) return;
  for (let i = 0; i < count; i++) {
    const a = b.rng.range(0, Math.PI * 2);
    const d = b.rng.range(radius * 0.6, radius);
    b.prop(b.rng.pick(style.decor), c.x + Math.cos(a) * d, c.y + Math.sin(a) * d);
  }
}

function clutter(b: RoomBuilder, style: StageStyle, c: Point, radius: number, count: number): void {
  if (style.clutter.length === 0) return;
  for (let i = 0; i < count; i++) {
    const a = b.rng.range(0, Math.PI * 2);
    b.prop(b.rng.pick(style.clutter), c.x + Math.cos(a) * radius, c.y + Math.sin(a) * radius);
  }
}

function camp(b: RoomBuilder, style: StageStyle, c: Point): void {
  b.prop('campfire', c.x, c.y + 2.6, { rot: 0 });
  addLight(b.l, c.x, c.y + 2.6, 0xff9a4a, 1.2, 7, 1, 0.25);
  b.prop('tent', c.x - 4.2, c.y - 0.5, { rot: 0.3 });
  b.prop('banner', c.x + 3.2, c.y - 1.6, { rot: 0 });
  clutter(b, style, { x: c.x + 3.6, y: c.y + 1.2 }, 1.1, 2);
}

/** After spawnsAndExits: stations, anchors, puzzle pieces. */
export function stageRoom(b: RoomBuilder, style: StageStyle): void {
  const l = b.l;
  const c = l.tags.center;
  const type = b.req.roomType;
  const variant = b.meta.variant;
  // upper third of the room: the natural place for a "stage" seen from the south entrance
  const stage = { x: c.x, y: Math.max(7.5, c.y - Math.max(1.5, (l.h - 16) * 0.18)) };
  switch (type) {
    case 'start': {
      const sp = { x: (l.spawns[0].x + l.spawns[1].x) / 2, y: l.spawns[0].y };
      b.meta.anchors.portal = sp;
      addLight(l, sp.x, sp.y, style.accent, 1.1, 7, 2.4);
      b.prop('banner', sp.x - 3.4, sp.y - 0.6, { rot: 0 });
      b.prop('banner', sp.x + 3.4, sp.y - 0.6, { rot: 0 });
      break;
    }
    case 'elite': {
      b.anchor('elite', stage.x, stage.y, 2.2);
      break;
    }
    case 'treasure': {
      const def = variant === 'cursed' ? 'chest_cursed' : variant === 'rich' ? 'chest_rich' : 'chest';
      const p = b.station(def, 'chest', stage.x, stage.y, 2);
      addLight(l, p.x, p.y, variant === 'cursed' ? 0x9a6be0 : style.light, 1, 6, 1.8);
      ringProps(b, style.pillar, p, 4, 4);
      decorAround(b, style, p, 3, 4);
      break;
    }
    case 'merchant': {
      const p = b.station('merchant', 'merchant', stage.x, stage.y, 2.2);
      camp(b, style, p);
      if (style.lantern) b.prop(style.lantern, p.x - 2, p.y - 1.2);
      addLight(l, p.x, p.y, style.light, 1.1, 8, 2.2, 0.1);
      break;
    }
    case 'event': {
      const p = b.station('altar', 'altar', stage.x, stage.y, 2.2);
      addLight(l, p.x, p.y, style.accent, 1, 7, 2);
      ringProps(b, b.req.staging === 'camp' ? undefined : (style.statue ?? style.pillar), p, 4.2, 2, Math.PI);
      if (b.req.staging === 'camp') camp(b, style, { x: p.x, y: p.y + 1 });
      decorAround(b, style, p, 3.2, 5);
      break;
    }
    case 'shrine': {
      const p = b.station('shrine', 'shrine', stage.x, stage.y, 2.2);
      addLight(l, p.x, p.y, style.accent, 1.4, 9, 2.6, 0.08);
      ringProps(b, style.pillar, p, 4.4, 6, Math.PI / 6);
      decorAround(b, style, p, 3.4, 6);
      break;
    }
    case 'secret': {
      const p = b.station('chest_rich', 'chest', stage.x, stage.y, 2);
      b.station('lore_tablet', 'lore0', stage.x + 4, stage.y + 1, 1.4);
      addLight(l, p.x, p.y, style.accent, 1.2, 7, 2);
      clutter(b, style, p, 3.2, 5);
      break;
    }
    case 'challenge': {
      const p = b.station('altar', 'altar', c.x, c.y, 2.4);
      b.anchor('chest', stage.x, Math.max(7.5, stage.y - 4), 1.8);
      addLight(l, p.x, p.y, 0xff5a4a, 1.2, 8, 2.2);
      ringProps(b, style.pillar, p, 6, 4);
      break;
    }
    case 'rest': {
      if (variant === 'campfire') {
        const p = b.station('campfire_rest', 'rest', stage.x, stage.y, 2);
        addLight(l, p.x, p.y, 0xff9a4a, 1.4, 9, 1, 0.25);
        b.prop('tent', p.x - 4.4, p.y - 0.6, { rot: 0.3 });
        b.prop('tent', p.x + 4.4, p.y - 0.6, { rot: -0.3 });
        decorAround(b, style, p, 3.2, 4);
      } else {
        const p = b.station('fountain', 'rest', stage.x, stage.y, 2.2);
        addLight(l, p.x, p.y, style.accent, 1.3, 9, 1.6);
        ringProps(b, style.pillar, p, 4.6, 4);
        decorAround(b, style, p, 3.2, 6);
      }
      break;
    }
    case 'puzzle': {
      stagePuzzle(b, style, variant as PuzzleVariant);
      break;
    }
    case 'story': {
      stageStory(b, style, stage);
      break;
    }
    default:
      break;
  }
}

function stagePuzzle(b: RoomBuilder, style: StageStyle, variant: PuzzleVariant): void {
  const l = b.l;
  b.northGate('gate');
  const c = l.tags.center;
  const cy = Math.max(12, c.y + 1);
  const span = Math.min(l.w / 2 - 6, 9);
  addLight(l, c.x, 8.5, style.accent, 1.1, 7, 2.4);
  if (variant === 'plates') {
    b.station('plate', 'plate1', c.x - span, cy, 1.8);
    b.station('plate', 'plate2', c.x + span, cy, 1.8);
    addLight(l, c.x - span, cy, style.accent, 0.8, 5, 1.2);
    addLight(l, c.x + span, cy, style.accent, 0.8, 5, 1.2);
  } else if (variant === 'barrier') {
    // the holder's plate stands on the far side of the room from the lever chamber
    const door = b.meta.anchors.barrier_door;
    const far = door && door.x < c.x ? c.x + span : c.x - span;
    b.station('plate', 'plate1', far, cy, 1.8);
    addLight(l, far, cy, style.accent, 0.8, 5, 1.2);
    if (door) addLight(l, door.x, door.y, 0xff5a4a, 0.9, 5, 1.6);
  } else {
    b.station('soul_crystal', 'crystal1', c.x - span, cy - 1, 1.8);
    b.station('soul_crystal', 'crystal2', c.x + span, cy + 1, 1.8);
    addLight(l, c.x - span, cy - 1, style.accent, 1, 6, 1.6);
    addLight(l, c.x + span, cy + 1, style.accent, 1, 6, 1.6);
  }
  // reward chest behind the gate (in the exit corridor)
  const off = b.meta.exits.length === 2 ? 0 : Math.round(l.w * 0.15);
  b.meta.interactables.push({ def: 'chest', x: Math.floor(c.x) + 0.5 + off, y: 2.5, tag: 'chest', early: false });
  ringProps(b, style.pillar, { x: c.x, y: cy }, Math.min(5, span - 2.5), 4);
}

function stageStory(b: RoomBuilder, style: StageStyle, stage: Point): void {
  const l = b.l;
  const hint = b.req.staging ?? '';
  const npc = b.req.variant === 'npc';
  const p = b.station(npc ? 'npc_spot' : 'memory_echo', 'story', stage.x, stage.y, 2.2);
  addLight(l, p.x, p.y, npc ? style.light : style.accent, 1.3, 9, 2.2, npc ? 0.1 : 0);
  b.station('lore_tablet', 'lore0', p.x - 5, p.y + 1.5, 1.4);
  b.station('lore_tablet', 'lore1', p.x + 5, p.y + 1.5, 1.4);
  if (hint.includes('camp') || hint.includes('lager')) camp(b, style, { x: p.x, y: p.y + 0.5 });
  else if (hint.includes('statue') || hint.includes('hall')) {
    for (let i = -1; i <= 1; i += 2) {
      for (let k = 0; k < 3; k++) b.prop(style.statue ?? style.pillar ?? 'banner', p.x + i * 3.6, p.y + 3 + k * 3.2, { rot: i > 0 ? Math.PI : 0 });
    }
  } else if (hint.includes('vision') || hint.includes('echo') || hint.includes('memory')) {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      addLight(l, p.x + Math.cos(a) * 4.5, p.y + Math.sin(a) * 3.2, style.accent, 0.5, 3.5, 1, 0.3);
    }
    decorAround(b, style, p, 4, 6);
  } else {
    // 'shrine_ruin', 'seal', unknown hints: a ruined circle of columns
    ringProps(b, style.pillar, p, 4.4, 6, Math.PI / 6);
    decorAround(b, style, p, 3.4, 5);
  }
  // a quiet floor pattern under the scene
  for (let y = Math.floor(p.y - 2); y <= Math.floor(p.y + 2); y++) {
    for (let x = Math.floor(p.x - 2); x <= Math.floor(p.x + 2); x++) {
      if (x > 0 && y > 0 && x < l.w - 1 && y < l.h - 1 && l.tiles[y * l.w + x] === Tile.Floor && (x + y) % 2 === 0) l.tiles[y * l.w + x] = Tile.FloorAlt;
    }
  }
}
