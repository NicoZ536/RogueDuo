/** Expedition modifiers of the region: „Tiefe Sonne“ and „Hungrige Schwelle“ (docs/regions/finsternis.md, E-D14/15). */
import { STATUS_IDS } from '../../../shared/ids';
import { applyStatus } from '../../combat/status';
import { findFreeSpot } from '../../core/collision';
import type { World } from '../../core/world';
import { registerModifierScript } from '../../enemies/modifiers';
import { addRuntimeHazard } from '../versunkenes_reich/effects';
import { PULSE } from './hazards';
import { addLantern, bindRoom, snuff } from './room';
import { DEEP_SUN, FI, HUNGRY, say } from './util';

function isFight(w: World): boolean {
  const t = w.layout.roomType;
  return t === 'combat' || t === 'elite' || t === 'challenge';
}
function hasPulse(w: World): boolean {
  for (const h of w.layout.hazards) if (h.def === PULSE) return true;
  return false;
}

registerModifierScript(DEEP_SUN, {
  onRoomStart(w, def) {
    const home = w.layout.scene === FI;
    if (!isFight(w) || (!home && (def.params?.allRegions ?? 1) <= 0)) return;
    const l = w.layout;
    if (!hasPulse(w)) addRuntimeHazard(w, { def: PULSE, shape: 'rect', x: l.w / 2, y: l.h / 2, r: 0, h: 0 });
    const r = bindRoom(w);
    const min = Math.max(1, def.params?.guaranteedLanterns ?? 1);
    // the posts are all there, but the sun has eaten part of the flames: every other one has to be lit first
    const keep = Math.max(min, Math.round(r.lanterns.length * (def.params?.lanternDensityMul ?? 0.5)));
    for (let i = r.lanterns.length - 1; i >= keep; i--) snuff(w, i);
    const c = l.tags.center ?? { x: l.w / 2, y: l.h / 2 };
    for (let i = r.lanterns.length; i < min; i++) {
      const p = findFreeSpot(w, c.x + (i % 2 === 0 ? 1.5 : -8), c.y, 0.6, 8, false);
      addLantern(w, p.x, p.y);
    }
  },
});

const ENRAGE = STATUS_IDS.indexOf('enrage');
/** Seconds until the threshold looks again. */
const wait = new WeakMap<World, { t: number }>();
function clock(w: World): { t: number } {
  let c = wait.get(w);
  if (!c) wait.set(w, (c = { t: 0 }));
  return c;
}
registerModifierScript(HUNGRY, {
  onRoomStart(w) {
    clock(w).t = 0;
  },
  tick(w, def, dt) {
    if (w.enemiesAlive <= 0) return;
    const p = def.params;
    if (w.soulEnergy > 0) w.addSoulEnergy(-Math.min(w.soulEnergy, (p?.drainPerSec ?? 1) * dt));
    const c = clock(w);
    c.t -= dt;
    if (w.soulEnergy > 0 || c.t > 0 || (p?.enrageAtZero ?? 1) <= 0) return;
    c.t = p?.recheckInterval ?? 4;
    let n = 0;
    for (let i = 0; i < w.actors.length; i++) {
      const e = w.actors[i];
      if (!e.enemyDef || !e.alive || e.passive) continue;
      applyStatus(w, e, ENRAGE, 1, p?.enrageDuration ?? 4, null);
      n++;
    }
    if (n > 0) say(w, 'Die Schwelle hungert', 'Ohne Seelenenergie geraten die Gegner in Raserei');
  },
});
