/** Druidin — beast abilities: Bestienruf (wolf, bear, ravens), Naturgeist, Jagdbefehl and the ultimate Wilde Jagd. */
import { DB } from '../../../data/registry';
import type { SummonDef } from '../../../data/types';
import { hit, hitCircle } from '../../abilities/prims';
import { registerAbilityScript } from '../../abilities/registry';
import { notifySummoned } from '../../abilities/summons';
import { pickEnemy } from '../../abilities/targeting';
import type { CastCtx } from '../../abilities/types';
import { registerAbilityFlags } from '../../combat/flags';
import { applyStatus } from '../../combat/status';
import { hasLos } from '../../core/collision';
import type { Actor } from '../../core/entities';
import { World } from '../../core/world';
import { POOL_ABILITY, POOL_HUNT, beastCap, beastDamage, capSummons, frenzy, isBeastOf, raise, setFocus, setFollow, startLeap } from './beasts';
import { FEAR, HASTE, MARK, MIGHT, UNSTOPPABLE, impactSfx } from './common';

const scratch: Actor[] = [];
/** Reach of orders to the pack. */
const ORDER_RANGE = 20;

/** Raise a group around the druid; every beast jumps at an enemy of its own if there are enough. */
function callPack(c: CastCtx, def: SummonDef, count: number, power: number, pool: number, leapCoeff: number, leapRange: number, ring: number, turn: number): Actor | null {
  const { w, actor: a } = c;
  const n = w.queryTargets(a.x, a.y, leapRange, World.enemyTeam(a.team), scratch);
  let first: Actor | null = null;
  for (let i = 0; i < count; i++) {
    const ang = c.dir + turn + ((i + 0.5) / count) * Math.PI * 2;
    const m = raise(w, def, a, a.x + Math.cos(ang) * ring, a.y + Math.sin(ang) * ring, c.p('duration'), power, pool);
    if (!first) first = m;
    let prey: Actor | null = null;
    let bd = Infinity;
    for (let k = 0; k < n; k++) {
      const e = scratch[k];
      if (!e || !e.targetable || !hasLos(w, m.x, m.y, e.x, e.y)) continue;
      // earlier beasts have claimed enemies: nearest unclaimed one first
      const d = Math.hypot(e.x - m.x, e.y - m.y) + (claimed(w, a.id, e.id, m.id) ? 6 : 0);
      if (d < bd) {
        bd = d;
        prey = e;
      }
    }
    if (prey && leapCoeff > 0) startLeap(w, m, prey, beastDamage(m, leapCoeff));
    w.vfx(c.ab.def.vfx?.impact ?? 'spawn_nature', m.x, m.y, 0, 1, m.id);
  }
  return first;
}
function claimed(w: World, ownerId: number, enemyId: number, except: number): boolean {
  for (let i = 0; i < w.actors.length; i++) {
    const o = w.actors[i];
    if (o.id !== except && o.atkTargetId === enemyId && isBeastOf(o, ownerId)) return true;
  }
  return false;
}

/** Might for both players and the pack (Leitwolf). */
function howl(c: CastCtx, duration: number): void {
  const { w, actor: a } = c;
  for (let i = 0; i < 2; i++) {
    const p = w.players[i];
    if (p && p.up) applyStatus(w, p.actor, MIGHT, 1, duration, a);
  }
  for (let i = 0; i < w.actors.length; i++) if (isBeastOf(w.actors[i], a.id)) applyStatus(w, w.actors[i], MIGHT, 1, duration, a);
  w.vfx('nova_nature_howl', a.x, a.y, 0, 4, a.id);
}

registerAbilityScript('dr_bestienruf', {
  fire(c) {
    const { w, actor: a, ab } = c;
    const id = c.flag('baer') ? 'summon_baer' : c.flag('raben') ? 'summon_rabe' : 'summon_wolf';
    const def = DB.summons.find(id);
    if (!def) return;
    const cap = beastCap(a, def, c.p('capBonus'));
    const count = Math.min(cap, Math.max(1, Math.round(c.p('count', 1))));
    capSummons(w, a, def, cap, count);
    const first = callPack(c, def, count, c.p('power', 1), POOL_ABILITY, c.p('leapCoeff'), c.p('leapRange', 9), 1.5, 0);
    if (c.flag('rudel')) for (let i = 0; i < w.actors.length; i++) if (w.actors[i].summonDef === def && isBeastOf(w.actors[i], a.id)) w.actors[i].scale = (def.scale ?? 1) * 0.85;
    if (c.p('mightDuration') > 0) howl(c, c.p('mightDuration'));
    if (first) notifySummoned(w, a, first);
    w.vfx(ab.def.vfx?.cast ?? 'cast_nature', a.x, a.y, c.dir, 1, a.id);
    impactSfx(w, ab, a.x, a.y);
  },
});
registerAbilityFlags('dr_bestienruf', {
  rudel: 'smaller wolves (numbers come from count, capBonus and power)',
  baer: 'calls summon_baer instead of a wolf',
  raben: 'calls summon_rabe instead of a wolf',
});

registerAbilityScript('dr_naturgeist', {
  fire(c) {
    const { w, actor: a, ab } = c;
    const def = DB.summons.find('summon_naturgeist');
    if (!def) return;
    // spirits are no beasts: minionCount does not raise their number
    const cap = Math.max(1, def.cap + Math.round(c.p('capBonus')));
    const count = Math.min(cap, Math.max(1, Math.round(c.p('count', 1))));
    capSummons(w, a, def, cap, count);
    const partner = c.player ? w.partnerOf(c.player.index) : null;
    let first: Actor | null = null;
    for (let i = 0; i < count; i++) {
      const ang = c.dir + Math.PI * (0.5 + i);
      const m = raise(w, def, a, a.x + Math.cos(ang) * 1.4, a.y + Math.sin(ang) * 1.4, c.p('duration'), 1, POOL_ABILITY);
      if (i === 1 && partner) setFollow(m, partner.index);
      if (!first) first = m;
      w.vfx(ab.def.vfx?.impact ?? 'spawn_nature', m.x, m.y, 0, 1, m.id);
    }
    if (first) notifySummoned(w, a, first);
    impactSfx(w, ab, a.x, a.y);
  },
});

registerAbilityScript('dr_jagdbefehl', {
  fire(c) {
    const { w, actor: a, ab } = c;
    const t = c.target && c.target.targetable ? c.target : pickEnemy(w, a, ab.range + 1.5, c.dir, true);
    w.vfx(ab.def.vfx?.cast ?? 'cast_nature', a.x, a.y, c.dir, 1, a.id);
    if (t) {
      // marked first: the bite and the leaps already profit
      applyStatus(w, t, MARK, 1, c.p('markDuration'), a);
      hit(c, t, c.p('coeff'));
      w.vfx(ab.def.vfx?.impact ?? 'slash_physical_fang', t.x, t.y, c.dir, 1.4);
      impactSfx(w, ab, t.x, t.y);
    }
    const prey = t && t.alive ? t : null;
    const speed = c.p('frenzyAttackSpeed');
    const dur = c.dur(c.p('frenzyDuration'));
    for (let i = 0; i < w.actors.length; i++) {
      const m = w.actors[i];
      if (!m.alive || m.ownerId !== a.id || !m.summonDef || Math.hypot(m.x - a.x, m.y - a.y) > ORDER_RANGE) continue;
      const beast = isBeastOf(m, a.id);
      if (!beast && !m.summonDef.tags.includes('spirit')) continue;
      if (prey) setFocus(m, prey);
      if (!beast) continue;
      frenzy(m, speed, dur);
      if (prey) startLeap(w, m, prey, beastDamage(m, c.p('minionLeapCoeff')), 0.4);
    }
  },
});

/** Coefficient of the leap with which the beasts of the Wild Hunt enter the fight. */
const HUNT_KINDS = [
  ['summon_wolf', 'wolves'],
  ['summon_baer', 'bears'],
  ['summon_rabe', 'ravens'],
] as const;

registerAbilityScript('dr_wilde_jagd', {
  begin(c) {
    applyStatus(c.w, c.actor, UNSTOPPABLE, 1, c.ab.windup + 0.1, c.actor);
  },
  fire(c) {
    const { w, actor: a, ab } = c;
    const r = c.area(c.p('howlRadius'));
    hitCircle(c, a.x, a.y, r, c.p('howlCoeff'));
    const n = w.queryTargets(a.x, a.y, r, World.enemyTeam(a.team), scratch);
    for (let i = 0; i < n; i++) applyStatus(w, scratch[i], FEAR, 1, c.p('fearDuration'), a);
    let first: Actor | null = null;
    for (let k = 0; k < HUNT_KINDS.length; k++) {
      const def = DB.summons.find(HUNT_KINDS[k][0]);
      const count = Math.round(c.p(HUNT_KINDS[k][1]));
      if (!def || count <= 0) continue;
      const m = callPack(c, def, count, c.p('power', 1), POOL_HUNT, c.p('leapCoeff'), 12, 2 + k * 0.7, k * 0.9);
      if (!first) first = m;
    }
    const dur = c.p('duration');
    for (let i = 0; i < w.actors.length; i++) {
      const m = w.actors[i];
      if (!isBeastOf(m, a.id)) continue;
      applyStatus(w, m, HASTE, 1, dur, a);
      applyStatus(w, m, MIGHT, 1, dur, a);
    }
    if (first) notifySummoned(w, a, first);
    w.vfx(ab.def.vfx?.cast ?? 'nova_nature_howl', a.x, a.y, 0, r, a.id);
    w.emit({ t: 'shake', amount: 0.45, dur: 0.3 });
    impactSfx(w, ab, a.x, a.y);
  },
});
