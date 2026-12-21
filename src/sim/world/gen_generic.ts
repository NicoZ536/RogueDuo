/**
 * 'gen_generic' — the generator for every region without one of its own (RegionDef.roomGen not registered).
 * It uses the authored looks of ./region_looks.ts; for an unknown region (or none) a look is derived from the
 * registry: props by PropDef.region, hazards by RegionDef.hazards (only scripts that work as free circles).
 */
import { DB } from '../../data/registry';
import { circle, type Cluster } from './dressing';
import { REGION_LOOKS } from './region_looks';
import { buildRoom, seededLook, type ThemeLook } from './regiongen';
import { GENERIC_GEN, registerRoomGen, type RoomRequest } from './roomgen';
import { DEFAULT_STYLE, type StageStyle } from './staging';

/** Hazard scripts that can be dropped as free-standing circles without extra layout support. */
const PLACEABLE = new Set(['damage_zone', 'periodic', 'periodic_zone', 'eruption', 'snare', 'darkness', 'cloud', 'quicksand', 'gravity_well']);

function parseColor(hex: string | undefined, fallback: number): number {
  if (!hex || hex.length !== 7 || hex[0] !== '#') return fallback;
  const v = parseInt(hex.slice(1), 16);
  return Number.isFinite(v) ? v : fallback;
}
function brighten(c: number): number {
  const r = Math.min(255, ((c >> 16) & 255) + 110);
  const g = Math.min(255, ((c >> 8) & 255) + 110);
  const b = Math.min(255, (c & 255) + 110);
  return (r << 16) | (g << 8) | b;
}

const derived = new Map<string, { size: number; look: ThemeLook }>();

function deriveLook(req: RoomRequest): ThemeLook {
  const key = req.region ? req.region.id : '';
  // rebuilt whenever the registry grew (content registered later, tests)
  const size = DB.props.size + DB.hazards.size;
  const hit = derived.get(key);
  if (hit && hit.size === size) return hit.look;
  const tall: string[] = [];
  const low: string[] = [];
  const soft: string[] = [];
  const clutter: string[] = [];
  for (const p of DB.props.all()) {
    const own = !!req.region && p.region === req.region.id;
    if (p.destructible) {
      if (!p.region || own) clutter.push(p.id);
    } else if (own) {
      if (p.radius <= 0) soft.push(p.id);
      else if (p.radius <= 1.4) (p.tall ? tall : low).push(p.id);
    }
  }
  if (soft.length === 0) soft.push(...DEFAULT_STYLE.decor);
  const solid = low.length > 0 ? low : tall;
  const cover: Cluster[] = [];
  const landmarks: Cluster[] = [];
  for (const id of tall.slice(0, 4)) cover.push({ r: 2, parts: [{ def: id, x: 0, y: 0 }, ...(low.length > 0 ? [{ def: low[0], x: 1.9, y: 0.6 }] : []), { def: soft[0], x: -0.8, y: 1 }] });
  for (const id of low.slice(0, 3)) cover.push({ r: 1.8, spin: true, parts: [{ def: id, x: 0, y: 0 }, { def: id, x: 1.7, y: 0.5, scale: 0.7 }] });
  const light = req.region ? brighten(parseColor(req.region.color, 0x6a5a4a)) : 0xffc27a;
  if (tall.length > 0) landmarks.push({ r: 3.6, light: { color: light, intensity: 1.1, radius: 8 }, parts: [{ def: tall[0], x: 0, y: 0, scale: 1.4 }, ...circle(solid[0], 5, 3, { from: 0.4, p: 0.8 })] });
  const camp: Cluster = { r: 2.6, light: { color: 0xff9a4a, intensity: 1.1, radius: 7, z: 0.8, flicker: 0.3 }, parts: [{ def: 'campfire', x: 0, y: 0.4 }, { def: 'tent', x: -2, y: -1.2, rot: 0.6 }, { def: 'crate', x: 1.7, y: -1.1 }, { def: 'bones', x: 1.1, y: 1.3 }] };
  const style: StageStyle = { ...DEFAULT_STYLE, light, pillar: tall[0], statue: tall[1] ?? tall[0], decor: soft };
  const look: ThemeLook = {
    id: 'default',
    weather: req.region ? req.region.weather : undefined,
    style,
    shapes: [['ring', 2], ['twin', 2], ['ravine', 1], ['fork', 2], ['crescent', 1], ['courtyard', 1], ['halls', 1], ['isles', 1]],
    backdrop: { tall: tall.length > 0 ? tall : solid, low: solid.concat(soft) },
    fringe: { soft, solid, density: 0.7 },
    cover,
    landmarks,
    vignettes: [camp],
    lampColor: light,
    glowColor: light,
    breakables: clutter,
    hazards: (req.region ? req.region.hazards : []).filter((id) => PLACEABLE.has(DB.hazards.find(id)?.script ?? '')).map((def) => ({ def, count: [1, 2] as const, radius: [1.4, 2.4] as const, chance: 0.6 })),
  };
  derived.set(key, { size, look });
  return look;
}

registerRoomGen(GENERIC_GEN, (req) => {
  const looks = req.region ? REGION_LOOKS[req.region.id] : undefined;
  if (looks) {
    const look = (req.theme ? looks.find((t) => t.id === req.theme) : undefined) ?? seededLook(req, looks);
    return buildRoom(req, look.weather ? look : { ...look, weather: req.region?.weather });
  }
  const base = deriveLook(req);
  const themes = req.region ? req.region.themes : [];
  return buildRoom(req, { ...base, id: req.theme ?? (themes.length > 0 ? themes[(((req.seed >>> 0) ^ (req.roomId * 7919)) >>> 0) % themes.length] : 'default') });
});
