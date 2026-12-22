/** Effect scripts of props, zones and death effects, and the two expedition modifiers of the region. */
import { registerEffectScript } from '../../combat/effects';
import { EntKind } from '../../api';
import type { World } from '../../core/world';
import { registerModifierScript } from '../../enemies/modifiers';
import { strikeBoon } from '../../players/denials';
import type { PlayerState } from '../../players/player';
import { addRuntimeHazard } from '../versunkenes_reich/effects';
import { leaseHazard, shardPatch } from './ground';
import { REGION_ID, spawnAdd } from './util';

/** Beetles from urns and corpses never pile up beyond this. */
const MAX_LOOSE = 24;
function living(w: World, defId: string): number {
  let n = 0;
  for (let i = 0; i < w.actors.length; i++) {
    const a = w.actors[i];
    if (a.alive && a.kind === EntKind.Enemy && a.enemyDef && a.enemyDef.id === defId) n++;
  }
  return n;
}
/** args: enemy, count, chance, radius. Props only hatch during a fight; dying enemies always do. */
registerEffectScript('vw_spawn_enemies', (c, args) => {
  const w = c.w;
  const id = String(args.enemy ?? '');
  const fromEnemy = c.src !== null && c.src.enemyDef !== null;
  if (!fromEnemy && w.enemiesAlive === 0) return;
  if (w.rng.combat.next() >= Number(args.chance ?? 1)) return;
  const count = Number(args.count ?? 1);
  const r = Number(args.radius ?? 1);
  const x = c.src ? c.src.x : c.x;
  const y = c.src ? c.src.y : c.y;
  const a0 = w.rng.combat.next() * Math.PI * 2;
  for (let i = 0; i < count && living(w, id) < MAX_LOOSE; i++) {
    const a = a0 + (i * Math.PI * 2) / count;
    spawnAdd(w, id, x + Math.cos(a) * r, y + Math.sin(a) * r, null);
  }
});
/** args: hazard, radius, duration. Broken glass gets its visible field as well. */
registerEffectScript('vw_spawn_hazard', (c, args) => {
  const id = String(args.hazard ?? '');
  const r = Number(args.radius ?? 2);
  const dur = Number(args.duration ?? 10);
  if (id === 'hz_glass_shards') shardPatch(c.w, null, c.x, c.y, r, dur);
  else leaseHazard(c.w, id, c.x, c.y, r, dur);
});

// ── modifiers ────────────────────────────────────────────────────────────────

function isFight(w: World): boolean {
  const t = w.layout.roomType;
  return w.layout.scene === REGION_ID && (t === 'combat' || t === 'elite' || t === 'challenge');
}
/** "Ewiger Sturm": every fight has a sandstorm; the hazard reads its faster rhythm from this modifier itself. */
registerModifierScript('vw_mod_sandstorm', {
  onRoomStart(w) {
    if (!isFight(w) || w.layout.hazards.some((h) => h.def === 'hz_sandstorm')) return;
    addRuntimeHazard(w, { def: 'hz_sandstorm', shape: 'rect', x: w.layout.w / 2, y: w.layout.h / 2, r: w.layout.w / 2, h: w.layout.h / 2 });
  },
});

const names: string[] = [];
/** Strike one random run boon of a player; '' if he has none (or one is struck already). */
export function strikeRandomBoon(w: World, p: PlayerState, seconds: number): string {
  names.length = 0;
  for (const id in p.boons) if (p.boons[id] > 0 && id !== p.struckBoon) names.push(id);
  if (names.length === 0) return '';
  const id = names[w.rng.combat.int(0, names.length - 1)];
  return strikeBoon(w, p, id, seconds) ? id : '';
}
/** "Verwehte Namen": at the start of every fight one boon of each player is struck for a while. */
registerModifierScript('vw_mod_strike_boons', {
  onRoomStart(w, def) {
    if (!isFight(w)) return;
    let any = false;
    for (let i = 0; i < 2; i++) {
      const p = w.players[i];
      if (p && strikeRandomBoon(w, p, def.params?.duration ?? 20) !== '') any = true;
    }
    if (any) w.emit({ t: 'announce', text: 'Ein Segen ist verweht.', style: 'warning' });
  },
});
