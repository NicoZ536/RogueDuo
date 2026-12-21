/**
 * Ability scripts of the Vernichter. Abilities not listed here are pure data and use the generic primitives
 * through AbilityDef.script (melee_arc, dash, thrust, self_buff).
 */
import type { StatMod } from '../../data/types';
import { STATUS_IDS } from '../../shared/ids';
import { lunge, meleeArc, selfBuff, slamBlast, startDash, whirl } from '../abilities/lib';
import { applySelfStatuses, hit, hitArc, hitCircle, hitLine, scheduleBlast } from '../abilities/prims';
import { registerAbilityScript } from '../abilities/registry';
import { pickEnemy } from '../abilities/targeting';
import { addBuff } from '../combat/buffs';
import { addShield, healActor } from '../combat/damage';
import { applyHitStatuses } from '../combat/hits';
import { registerAbilityFlags } from '../combat/flags';
import { applyStatus } from '../combat/status';
import type { Actor } from '../core/entities';
import { World } from '../core/world';

const STUN = STATUS_IDS.indexOf('stun');
const FEAR = STATUS_IDS.indexOf('fear');
const DEG = Math.PI / 180;
const scratch: Actor[] = [];
const arc = meleeArc();

// Kriegshammer: two heavy swings, then a ground slam that stuns.
registerAbilityScript('vn_basic_kriegshammer', {
  fire(c) {
    if (c.step < 2) {
      arc.fire(c);
      return;
    }
    lunge(c);
    const a = c.actor;
    const r = c.area(c.p('slamRadius', 2.6));
    const x = a.x + Math.cos(c.dir) * 1.4;
    const y = a.y + Math.sin(c.dir) * 1.4;
    hitCircle(c, x, y, r, c.p('coeff3', 2));
    const n = c.w.queryTargets(x, y, r, World.enemyTeam(a.team), scratch);
    const dur = c.p('stunDur', 0.6);
    for (let i = 0; i < n; i++) applyStatus(c.w, scratch[i], STUN, 1, dur, a);
    c.w.vfx('ground_crack_physical', x, y, c.dir, r);
    c.w.emit({ t: 'shake', amount: 0.25, dur: 0.15 });
  },
});

// Doppelaxt: two quick chops, then a full spin.
registerAbilityScript('vn_basic_doppelaxt', {
  fire(c) {
    if (c.step < 2) {
      arc.fire(c);
      return;
    }
    lunge(c);
    const a = c.actor;
    const r = c.area(c.p('spinRadius', 2.4)) + a.radius;
    hitCircle(c, a.x, a.y, r, c.p('coeff3', 1), 0);
    c.w.vfx('slash_blood', a.x, a.y, c.dir, r, a.id);
  },
});

// Zerschmetterer: slam in front; flag 'leap' → leap to the target first; flag 'aftershock' → second delayed blast.
registerAbilityScript('vn_zerschmetterer', {
  fire(c) {
    const a = c.actor;
    const r = c.area(c.p('radius', 3));
    const coeff = c.p('coeff', 2.4);
    if (c.flag('leap')) {
      const dx = c.tx - a.x;
      const dy = c.ty - a.y;
      const dist = Math.max(0, Math.min(Math.sqrt(dx * dx + dy * dy) - 0.8, c.ab.range));
      const t = c.p('leapTime', 0.4);
      if (t > a.invulnT) a.invulnT = t;
      startDash(c, dist, t, true);
      const d = scheduleBlast(c, t, a.x + Math.cos(c.dir) * dist, a.y + Math.sin(c.dir) * dist, r, coeff, 'ground_crack_physical');
      d.fn = slamBlast;
      return;
    }
    const reach = c.p('reach', 1.8);
    const x = a.x + Math.cos(c.dir) * reach;
    const y = a.y + Math.sin(c.dir) * reach;
    hitCircle(c, x, y, r, coeff);
    c.w.vfx('ground_crack_physical', x, y, c.dir, r);
    c.w.emit({ t: 'shake', amount: 0.35, dur: 0.2 });
    if (c.flag('aftershock')) scheduleBlast(c, c.p('aftershockDelay', 0.6), x, y, r, c.p('aftershockCoeff', 1.2), 'ground_crack_physical');
  },
});

// Wirbelsturm: channelled spin; the attached zone makes it a wind source for synergies.
registerAbilityScript('vn_wirbelsturm', whirl({ zone: 'vn_wirbelsturm' }));

// Kriegsschrei: no damage — weakens (and with flag 'fear' frightens) enemies, empowers the allies.
registerAbilityScript('vn_kriegsschrei', {
  fire(c) {
    const a = c.actor;
    const r = c.area(c.p('radius', 7));
    const n = c.w.queryTargets(a.x, a.y, r, World.enemyTeam(a.team), scratch);
    const fear = c.flag('fear');
    const fearDur = c.p('fearDur', 1.5);
    for (let i = 0; i < n; i++) {
      const e = scratch[i];
      if (c.ab.statuses.length > 0) applyHitStatuses(c.w, a, e, c.ab.statuses);
      if (fear) applyStatus(c.w, e, FEAR, 1, fearDur, a);
    }
    applySelfStatuses(c);
    c.w.vfx('nova_physical', a.x, a.y, 0, r, a.id);
  },
});

// Blutrausch: enrage (self_enrage param) plus a lifesteal buff for the same time.
const BLUTRAUSCH_STATS: StatMod[] = [{ stat: 'lifesteal', op: 'add', value: 0.01 }];
registerAbilityScript(
  'vn_blutrausch',
  selfBuff({
    after(c) {
      addBuff(c.actor, 'vn_blutrausch', 'Blutrausch', 'rage:blood', BLUTRAUSCH_STATS, c.dur(c.p('self_enrage', 8)), 1, c.p('lifesteal', 0.08) * 100);
    },
  }),
);

// Rasende Klinge: dash through the enemies, cutting everything on the path.
registerAbilityScript('vn_rasende_klinge', {
  fire(c) {
    const a = c.actor;
    const sx = a.x;
    const sy = a.y;
    const dist = c.p('distance', 7);
    const iframes = c.p('iframes', 0.2);
    if (iframes > a.invulnT) a.invulnT = iframes;
    startDash(c, dist, c.p('duration', 0.18), false);
    hitLine(c, sx, sy, c.dir, dist, c.p('width', 1.3), c.p('coeff', 1.8));
    c.w.vfx('slash_blood', sx, sy, c.dir, dist, a.id);
  },
});

// Blutdurst: heavy strike that heals when it connects.
registerAbilityScript('vn_blutdurst', {
  fire(c) {
    lunge(c);
    const a = c.actor;
    const r = c.area(c.p('radius', 2.6)) + a.radius;
    const n = hitArc(c, a.x, a.y, c.dir, r, (c.p('arc', 70) / 2) * DEG, c.p('coeff', 2.6));
    c.w.vfx('slash_blood', a.x, a.y, c.dir, r, a.id);
    if (n > 0) {
      healActor(c.w, a, a, a.maxHp * c.p('healPct', 0.12) * c.scale);
      c.w.vfx('heal_blood', a.x, a.y, undefined, undefined, a.id);
    }
  },
});

// Todesurteil: single-target execute, bonus damage against low targets.
registerAbilityScript('vn_todesurteil', {
  fire(c) {
    lunge(c);
    const a = c.actor;
    const reach = c.p('radius', 3) + a.radius;
    let t = c.target && c.target.targetable ? c.target : null;
    if (t) {
      const dx = t.x - a.x;
      const dy = t.y - a.y;
      const rr = reach + t.radius;
      if (dx * dx + dy * dy > rr * rr) t = null;
    }
    if (!t) t = pickEnemy(c.w, a, reach, c.dir, false);
    c.w.vfx('slash_soul', a.x, a.y, c.dir, reach, a.id);
    if (!t) return;
    let coeff = c.p('coeff', 3);
    if (t.hp / t.maxHp < c.p('executeBelow', 0.35)) coeff *= 1 + c.p('executeBonus', 1);
    hit(c, t, coeff);
    c.w.vfx('burst_soul', t.x, t.y);
  },
});

// Ehernes Bollwerk: big shield for both players, ally buffs, stuns nearby enemies.
registerAbilityScript('vn_bollwerk', {
  fire(c) {
    const a = c.actor;
    const amount = a.maxHp * c.p('shieldPct', 0.5) * c.scale;
    const dur = c.dur(c.p('shieldDur', 8));
    addShield(c.w, a, a, amount, dur);
    const partner = c.player ? c.w.partnerOf(c.player.index) : null;
    if (partner && partner.up) {
      const dx = partner.actor.x - a.x;
      const dy = partner.actor.y - a.y;
      if (dx * dx + dy * dy <= c.ab.range * c.ab.range) {
        addShield(c.w, a, partner.actor, amount, dur);
        c.w.vfx('shield_physical', partner.actor.x, partner.actor.y, undefined, undefined, partner.actor.id);
      }
    }
    applySelfStatuses(c);
    const r = c.area(c.p('radius', 6));
    const n = c.w.queryTargets(a.x, a.y, r, World.enemyTeam(a.team), scratch);
    for (let i = 0; i < n; i++) applyHitStatuses(c.w, a, scratch[i], c.ab.statuses);
    c.w.vfx('nova_physical', a.x, a.y, 0, r, a.id);
  },
});

// Seelenernte: soul nova that heals per enemy hit.
registerAbilityScript('vn_seelenernte', {
  fire(c) {
    const a = c.actor;
    const r = c.area(c.p('radius', 7));
    const n = hitCircle(c, a.x, a.y, r, c.p('coeff', 4));
    c.w.vfx('nova_soul', a.x, a.y, 0, r, a.id);
    if (n > 0) healActor(c.w, a, a, a.maxHp * c.p('healPerHit', 0.04) * n * c.scale);
  },
});

// behaviour flags read by the scripts above (talent-effect test: a flag without a reader fails)
registerAbilityFlags('vn_zerschmetterer', {
  leap: 'jump to the aim point before the slam',
  aftershock: 'second, delayed blast (aftershockDelay / aftershockCoeff)',
});
registerAbilityFlags('vn_kriegsschrei', { fear: 'the shout also fears enemies (fearDur)' });
