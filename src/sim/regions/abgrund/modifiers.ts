/** Expedition modifiers of the Abgrund and the silent ground (docs/regions/abgrund.md, E-d9, E-d11). */
import { DB } from '../../../data/registry';
import type { World } from '../../core/world';
import { registerModifierScript } from '../../enemies/modifiers';
import { registerWorldStep } from '../../world/steps';
import { addRuntimeHazard } from '../versunkenes_reich/effects';
import { echoRule, stepEchoRule, type EchoRule } from './bubbles';
import { modParam } from './util';

const FIGHTS = new Set(['combat', 'elite', 'challenge']);

// ── mod_ab_schwerkraftsturm ──────────────────────────────────────────────────
registerModifierScript('ab_mod_gravity_storm', {
  onRoomStart(w) {
    if (!FIGHTS.has(w.layout.roomType) || modParam(w, 'ab_mod_gravity_storm', 'everyCombatRoom', 1) <= 0) return;
    ensureShift(w);
  },
});
export function ensureShift(w: World): void {
  for (const h of w.hazards) if (h.def.script === 'ab_gravity_shift') return;
  if (DB.hazards.find('hz_gravity_shift')) addRuntimeHazard(w, { def: 'hz_gravity_shift', shape: 'circle', x: w.layout.w / 2, y: w.layout.h / 2, r: Math.max(w.layout.w, w.layout.h) / 2 });
}

// ── mod_ab_hallende_leere ────────────────────────────────────────────────────
const rules = new WeakMap<World, EchoRule>();
registerModifierScript('ab_mod_echo', {
  tick(w) {
    let r = rules.get(w);
    if (!r) {
      const p = (k: string, d: number): number => modParam(w, 'ab_mod_echo', k, d);
      rules.set(w, (r = echoRule(p('echoDelay', 2), p('playerEchoPct', 0.25), p('enemyEchoPct', 0.5), p('bossAttacks', 1) > 0, 1, null)));
    }
    stepEchoRule(w, r);
  },
});

// ── zones tagged `no_soul_act`: whoever stands inside cannot answer ──────────
registerWorldStep((w) => {
  for (let i = 0; i < w.zones.length; i++) {
    const z = w.zones[i];
    if (!z.active || z.def.tags === undefined || !z.def.tags.includes('no_soul_act')) continue;
    for (let k = 0; k < 2; k++) {
      const p = w.players[k];
      if (!p || !p.up || p.actor.team === z.team) continue;
      const dx = p.actor.x - z.x;
      const dy = p.actor.y - z.y;
      if (dx * dx + dy * dy < z.radius * z.radius) p.soulActLock = Math.max(p.soulActLock, w.time + 0.15);
    }
  }
});
