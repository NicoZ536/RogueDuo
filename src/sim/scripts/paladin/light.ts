/** Licht: Weihe (heal circle, forms sonnenfeuer / zuflucht), Lichtsegen (ranged heal with a burst), Erlösung. */
import type { StatMod } from '../../../data/types';
import { applyZoneParams, hitCircle, reactAt, zoneAt, zoneDef } from '../../abilities/prims';
import { registerAbilityScript } from '../../abilities/registry';
import { effectiveRange } from '../../abilities/targeting';
import { actorsInZone, removeZone } from '../../abilities/zones';
import { addBuff } from '../../combat/buffs';
import { healActor } from '../../combat/damage';
import { registerAbilityFlags } from '../../combat/flags';
import { applyStatus, cleanse } from '../../combat/status';
import { EntKind } from '../../api';
import { TEAM_ENEMY, TEAM_PLAYER, type Actor, type Zone } from '../../core/entities';
import { S } from '../../core/stats';
import type { World } from '../../core/world';
import { reviveBy } from '../../coop/revive';
import { ID, STATUS, dist2, dropList, foesIn, grabList, link, partnerUp, sfx } from './state';

// ── Weihe ────────────────────────────────────────────────────────────────────
const BLIND_TIME = 1.5;
const REFUGE: readonly StatMod[] = [{ stat: 'damageTaken', op: 'more', value: -1 }];

/** Sonnenfeuer: every damage tick may blind (n0 = chance). */
function sunfireTick(w: World, z: Zone): void {
  const owner = w.getAlive(z.ownerId);
  const list = grabList();
  const n = actorsInZone(w, z, TEAM_ENEMY, list);
  const chance = z.n0 * (1 + (owner ? owner.stats[S.statusChance] : 0));
  for (let i = 0; i < n; i++) {
    w.vfx('hit_holy', list[i].x, list[i].y);
    if (w.rng.combat.next() < chance) applyStatus(w, list[i], STATUS.blind, 1, BLIND_TIME, owner);
  }
  dropList();
}
/** Zuflucht: allies inside take less damage (n0), every second tick one debuff is lifted (n1 = tick counter). */
function refugeTick(w: World, z: Zone): void {
  const list = grabList();
  const n = actorsInZone(w, z, TEAM_PLAYER, list);
  z.n1++;
  for (let i = 0; i < n; i++) {
    addBuff(list[i], 'pa_weihe_zuflucht', 'Zuflucht', 'barrier:holy', REFUGE, z.tickInterval + 0.5, 1, z.n0);
    if (z.n1 % 2 === 0) cleanse(w, list[i], 1);
  }
  dropList();
}

registerAbilityScript(ID.weihe, {
  fire(c) {
    const w = c.w;
    const a = c.actor;
    const sun = c.flag('sonnenfeuer');
    const refuge = c.flag('zuflucht');
    const def = zoneDef(sun ? 'pa_weihe_sonnenfeuer_zone' : refuge ? 'pa_weihe_zuflucht_zone' : 'pa_weihe_zone');
    if (!def) return;
    // one consecration per paladin
    for (let i = 0; i < w.zones.length; i++) {
      const z = w.zones[i];
      if (z.active && z.abilityId === ID.weihe && z.ownerId === a.id) removeZone(w, z);
    }
    const z = zoneAt(c, def, a.x, a.y, c.p('radius', 4), c.p('duration', 8), c.p('coeff', 0.3));
    applyZoneParams(c, z);
    if (sun) {
      z.n0 = c.p('blindChance', 0.15);
      z.onTick = sunfireTick;
    } else if (refuge) {
      z.n0 = c.p('allyDr', 0.15);
      z.onTick = refugeTick;
    }
    w.vfx(c.ab.def.vfx?.cast ?? 'cast_holy', a.x, a.y, c.dir, z.radius, a.id);
    reactAt(c, a.x, a.y, z.radius);
  },
});
registerAbilityFlags(ID.weihe, {
  sonnenfeuer: 'damage ticks blind with blindChance, own zone look',
  zuflucht: 'allies inside take allyDr less damage and lose one debuff every second tick, own zone look',
});

// ── Lichtsegen ───────────────────────────────────────────────────────────────
registerAbilityScript('pa_lichtsegen', {
  fire(c) {
    const w = c.w;
    const a = c.actor;
    const p = c.player;
    if (!p) return;
    let t: Actor = a;
    const o = partnerUp(w, p);
    const range = effectiveRange(a, c.ab);
    if (o && dist2(a, o.actor) <= range * range) {
      const oa = o.actor;
      if (c.manual) {
        // aimed: the partner if the aim points to their side, otherwise the paladin
        if ((oa.x - a.x) * (c.tx - a.x) + (oa.y - a.y) * (c.ty - a.y) >= 0) t = oa;
      } else if (oa.hp / oa.maxHp <= a.hp / a.maxHp) t = oa;
    }
    if (t !== a) link(w, c.ab.def.vfx?.trail ?? 'beam_holy', a.x, a.y, t.x, t.y, 0.3);
    healActor(w, a, t, t.maxHp * c.p('healPct', 0.14) * c.scale);
    applyStatus(w, t, STATUS.blessed, 1, c.p('blessedDuration', 5), a);
    w.vfx(c.ab.def.vfx?.impact ?? 'heal_holy_big', t.x, t.y, undefined, undefined, t.id);
    const r = c.area(c.p('burstRadius', 3.5));
    hitCircle(c, t.x, t.y, r, c.p('burstCoeff', 1.2));
    w.vfx('burst_holy', t.x, t.y, 0, r);
    sfx(w, c.ab.def.audio?.impact, t.x, t.y);
  },
});

// ── Erlösung ─────────────────────────────────────────────────────────────────
registerAbilityScript('pa_erloesung', {
  begin(c) {
    const t = (c.cast ? c.cast.t : c.ab.windup) + 0.05;
    if (t > c.actor.invulnT) c.actor.invulnT = t;
  },
  fire(c) {
    const w = c.w;
    const a = c.actor;
    const p = c.player;
    if (!p) return;
    const r = c.area(c.p('radius', 9));
    const o = w.partnerOf(p.index);
    if (o && o.actor.downed && !o.dead && dist2(a, o.actor) <= r * r) reviveBy(w, p, o, c.p('reviveHpPct', 0.5));
    for (let i = 0; i < w.actors.length; i++) {
      const t = w.actors[i];
      if (!t.alive || t.downed || t.team !== TEAM_PLAYER || dist2(a, t) > r * r) continue;
      if (t.kind !== EntKind.Player && t.ownerPlayer !== p.index) continue;
      cleanse(w, t);
      healActor(w, a, t, t.maxHp * c.p('healPct', 0.5) * c.scale);
      applyStatus(w, t, STATUS.blessed, 1, c.p('blessedDuration', 8), a);
      applyStatus(w, t, STATUS.invulnerable, 1, c.p('invulnDuration', 1.5), a);
      w.vfx('heal_holy_big', t.x, t.y, undefined, undefined, t.id);
    }
    hitCircle(c, a.x, a.y, r, c.p('coeff', 3.5));
    const list = grabList();
    const n = foesIn(w, a.x, a.y, r, list);
    for (let i = 0; i < n; i++) applyStatus(w, list[i], STATUS.blind, 1, c.p('blindDuration', 3), a);
    dropList();
    w.vfx(c.ab.def.vfx?.cast ?? 'pillar_holy_big', a.x, a.y, 0, r, a.id);
    w.vfx(c.ab.def.vfx?.impact ?? 'nova_holy_big', a.x, a.y, 0, r);
    sfx(w, c.ab.def.audio?.impact, a.x, a.y);
    if (!w.eventsSaturated) w.emit({ t: 'shake', amount: 0.5, dur: 0.3 });
  },
});
