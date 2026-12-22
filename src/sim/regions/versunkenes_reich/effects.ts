/**
 * Effect scripts and expedition modifiers of the region:
 *   vr_discharge_if_water   death effect of the Laternenqualle: over water it charges the pool below it once
 *   vr_charged_tick         tick of the zone `vr_charged_water` (zone tag water_only): only who stands in water
 *   vr_mod_spring_tide      every fight floods in short cycles, additional currents
 *   vr_mod_live_wires       basins pulse faster, an additional basin, enemies may discharge when they die
 */
import { DB } from '../../../data/registry';
import type { ExpeditionModifierDef } from '../../../data/types';
import { Tile, type HazardInst } from '../../api';
import { spawnZone } from '../../abilities/zones';
import { dealDamage } from '../../combat/damage';
import { registerEffectScript } from '../../combat/effects';
import { HF } from '../../combat/flags';
import { TEAM_ENEMY, TEAM_PLAYER, type Actor, type Delayed } from '../../core/entities';
import { DTYPE_INDEX, S } from '../../core/stats';
import type { World } from '../../core/world';
import type { EliteAffixImpl } from '../../enemies/elite';
import { registerModifierScript } from '../../enemies/modifiers';
import { getHazardScript, type HazardRuntime } from '../../world/hazards';
import { modParam, shock } from './hazards';
import { VR, onWater } from './water';

const scratch: Actor[] = [];

// ── charged water ────────────────────────────────────────────────────────────────────────────────────────────

function openCharge(w: World, d: Delayed): void {
  if (d.teleId) w.telegraphEnd(d.teleId);
  const def = DB.zones.find(d.vfx ?? '');
  if (!def) return;
  // ownerless on purpose: a pool that nobody controls any more hurts everybody who stands in it
  const z = spawnZone(w, def, null, d.x, d.y, d.radius, d.n0);
  z.team = TEAM_ENEMY;
  z.amount = d.amount;
  z.dtype = 'lightning';
  z.hf = HF.Aoe | HF.Proc | HF.NoReact;
}

registerEffectScript('vr_discharge_if_water', (c, args) => {
  const w = c.w;
  if (!onWater(w, c.x, c.y, true)) return;
  const delay = Number(args.delay ?? 0.8);
  const radius = Number(args.radius ?? 3.5);
  const d = w.schedule(delay, openCharge);
  d.x = c.x;
  d.y = c.y;
  d.radius = radius;
  d.n0 = Number(args.duration ?? 3);
  d.amount = Number(args.coeff ?? 0.8) * c.wd;
  d.vfx = String(args.zone ?? 'vr_charged_water');
  d.teleId = w.telegraph({ k: 'circle', r: radius }, c.x, c.y, 0, delay, true, undefined, 'hazard');
  w.vfx('nova_lightning_small', c.x, c.y, 0, radius);
});

/**
 * Tick of charged water. `side: 'foe'` runs for the enemies of the zone's owner, `side: 'own'` for his own side —
 * the latter only counts when the zone has no living owner (props, hazards, a jellyfish that burst).
 */
registerEffectScript('vr_charged_tick', (c, args) => {
  const t = c.tgt;
  if (!t || !t.alive || !onWater(c.w, t.x, t.y)) return;
  if (args.side === 'own') {
    if (c.src || t.boss || t.miniboss) return;
    dealDamage(c.w, null, t, t.maxHp * (t.elite ? 0.02 : 0.06), DTYPE_INDEX.lightning, HF.Proc | HF.NoReact | HF.NoCrit | HF.Aoe | HF.Zone, c.abilityId, null);
    return;
  }
  const amount = c.baseAmount >= 0 ? c.baseAmount * c.scale : c.wd * 0.35;
  shock(c.w, t, amount, 0.5, Number(args.shockChance ?? 0.5), 0, c.src, c.abilityId);
});

// ── modifiers ────────────────────────────────────────────────────────────────────────────────────────────────

/** Add a hazard to a room that is already loaded (layout + runtime). */
export function addRuntimeHazard(w: World, inst: Omit<HazardInst, 'id'>): HazardRuntime | null {
  const def = DB.hazards.find(inst.def);
  const script = def ? getHazardScript(def.script) : undefined;
  if (!def || !script) return null;
  let id = 1;
  for (const h of w.layout.hazards) if (h.id >= id) id = h.id + 1;
  const full: HazardInst = { ...inst, id };
  w.layout.hazards.push(full);
  const h: HazardRuntime = { inst: full, def, script, t: full.phase ?? 0, state: 0, acc: 0, n: new Float64Array(4) };
  w.hazards.push(h);
  if (script.init) script.init(w, h);
  return h;
}
function isFight(w: World): boolean {
  const t = w.layout.roomType;
  return w.layout.scene === VR && (t === 'combat' || t === 'elite' || t === 'challenge');
}
function hasHazard(w: World, def: string): boolean {
  return w.layout.hazards.some((h) => h.def === def);
}

/** Largest axis-aligned strip of water: `minW` × `minH` cells at least; writes a hazard rectangle or returns false. */
const strip = { x: 0, y: 0, r: 0, h: 0 };
function waterStrip(w: World, long: number, wide: number, seed: number): boolean {
  const l = w.layout;
  let best = 0;
  const wet = (x: number, y: number): boolean => l.tiles[y * l.w + x] === Tile.Water;
  for (let k = 0; k < 220; k++) {
    // deterministic walk over candidate corners
    const x0 = 2 + ((seed + k * 7919) % (l.w - 6));
    const y0 = 2 + ((seed * 31 + k * 104729) % (l.h - 6));
    if (!wet(x0, y0)) continue;
    let x1 = x0;
    while (x1 + 1 < l.w - 1 && x1 - x0 < 13 && wet(x1 + 1, y0)) x1++;
    let y1 = y0;
    const row = (y: number): boolean => {
      for (let x = x0; x <= x1; x++) if (!wet(x, y)) return false;
      return true;
    };
    while (y1 + 1 < l.h - 1 && y1 - y0 < 13 && row(y1 + 1)) y1++;
    const bw = x1 - x0 + 1;
    const bh = y1 - y0 + 1;
    if (Math.max(bw, bh) < long || Math.min(bw, bh) < wide || bw * bh <= best) continue;
    const cx = (x0 + x1 + 1) / 2;
    const cy = (y0 + y1 + 1) / 2;
    const reach = Math.max(bw, bh) / 2 + 1.5;
    if (l.spawns.some((s) => Math.hypot(s.x - cx, s.y - cy) < reach) || l.hazards.some((h) => h.r > 0 && Math.abs(h.x - cx) < h.r + bw / 2 && Math.abs(h.y - cy) < (h.h ?? h.r) + bh / 2)) continue;
    best = bw * bh;
    strip.x = cx;
    strip.y = cy;
    strip.r = bw / 2;
    strip.h = bh / 2;
  }
  return best > 0;
}

registerModifierScript('vr_mod_spring_tide', {
  onRoomStart(w, def) {
    if (!isFight(w)) return;
    const p = def.params ?? {};
    for (let i = 0; i < (p.extraCurrentLanes ?? 0); i++) {
      if (!waterStrip(w, 6, 2, w.layout.seed + i * 977)) break;
      const along = strip.r >= strip.h;
      addRuntimeHazard(w, { def: 'hz_current', shape: 'rect', x: strip.x, y: strip.y, r: strip.r, h: strip.h, dir: along ? 0 : Math.PI / 2 });
    }
    // the flood reads its shorter cycle from this modifier itself
    if ((p.forceFlood ?? 0) > 0 && !hasHazard(w, 'hz_flood')) addRuntimeHazard(w, { def: 'hz_flood', shape: 'rect', x: w.layout.w / 2, y: w.layout.h / 2, r: 0, h: 0, phase: 4 });
  },
});

function discharge(w: World, d: Delayed): void {
  if (d.teleId) w.telegraphEnd(d.teleId);
  w.vfx('nova_lightning', d.x, d.y, 0, d.radius);
  const n = w.queryTargets(d.x, d.y, d.radius, TEAM_PLAYER, scratch);
  for (let i = 0; i < n; i++) shock(w, scratch[i], d.amount, 0.5, 0.5, 2, null);
}
const LIVE_WIRE: EliteAffixImpl = {
  onDeath(w, e) {
    if (e.boss || e.miniboss || w.rng.combat.next() >= modParam(w, 'vr_mod_live_wires', 'deathDischargeChance', 0.25)) return;
    const delay = modParam(w, 'vr_mod_live_wires', 'deathDischargeDelay', 0.8);
    const d = w.schedule(delay, discharge);
    d.x = e.x;
    d.y = e.y;
    d.radius = modParam(w, 'vr_mod_live_wires', 'deathDischargeRadius', 2.5);
    d.amount = modParam(w, 'vr_mod_live_wires', 'deathDischargeCoeff', 0.8) * e.stats[S.weaponDamage];
    d.teleId = w.telegraph({ k: 'circle', r: d.radius }, e.x, e.y, 0, delay, true, undefined, 'danger');
  },
};
registerModifierScript('vr_mod_live_wires', {
  onRoomStart(w, def: ExpeditionModifierDef) {
    if (!isFight(w)) return;
    for (let i = 0; i < (def.params?.extraBasins ?? 0); i++) {
      if (!waterStrip(w, 3, 3, w.layout.seed + i * 433 + 5)) break;
      addRuntimeHazard(w, { def: 'hz_electrified_water', shape: 'rect', x: strip.x, y: strip.y, r: Math.min(5, strip.r), h: Math.min(5, strip.h), phase: 3 + i * 1.5 });
    }
  },
  onEnemySpawn(_w, _def, e) {
    if (!e.passive) e.affixes.push(LIVE_WIRE);
  },
});
