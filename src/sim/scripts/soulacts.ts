/**
 * Soul act scripts (SoulActDef.script). Each script implements the normal effect and — when `c.resonance`
 * is set (the partner triggered a soul act within the last 2 s) — the amplified shared effect.
 * Tunables come from SoulActDef.params.
 *
 * Upgrade flags of the co-op tree (read from the triggering player's build; numbers mirror COOP_ENGINE_FLAGS):
 *  - `soulact_seelenstoss_pull`             pull enemies within 8 m by 4 m before the wave, slow everything hit (2 s)
 *  - `soulact_seelenbarriere_cleanse`       every shielded player is cleansed and unstoppable for 2 s
 *  - `soulact_synchronschlag_mark`          struck enemies are marked for 6 s; a kill refunds 15 soul energy once
 *  - `soulact_seelenuebertragung_lifebond`  hp cost × 0.5; the receiver gets a 15 % max-hp shield for 5 s
 */
import type { StatMod } from '../../data/types';
import { STATUS_IDS } from '../../shared/ids';
import { addBuff } from '../combat/buffs';
import { addShield, dealDamage, healActor } from '../combat/damage';
import { HF } from '../combat/flags';
import { applyStatus, cleanse } from '../combat/status';
import { knockback, pullTowards } from '../core/collision';
import { TEAM_ENEMY, type Actor } from '../core/entities';
import { DTYPE_INDEX, S } from '../core/stats';
import type { World } from '../core/world';
import { reviveBy } from '../coop/revive';
import { registerSoulActScript, type SoulActCtx } from '../coop/soul';

const SOUL = DTYPE_INDEX.soul;
const STUN = STATUS_IDS.indexOf('stun');
const VULNERABLE = STATUS_IDS.indexOf('vulnerable');
const INVULNERABLE = STATUS_IDS.indexOf('invulnerable');
const HASTE = STATUS_IDS.indexOf('haste');
const SLOW = STATUS_IDS.indexOf('slow');
const MARK = STATUS_IDS.indexOf('mark');
const UNSTOPPABLE = STATUS_IDS.indexOf('unstoppable');
export const STOSS_PULL_RADIUS = 8;
export const STOSS_PULL_DISTANCE = 4;
export const STOSS_SLOW = 2;
export const BARRIERE_UNSTOPPABLE = 2;
export const SCHLAG_MARK_DURATION = 6;
export const SCHLAG_REFUND = 15;
export const LIFEBOND_COST_MUL = 0.5;
export const LIFEBOND_SHIELD_PCT = 0.15;
export const LIFEBOND_SHIELD_DURATION = 5;
const BURST_HF = HF.Aoe | HF.Proc | HF.Unavoidable | HF.NoReact;
const scratch: Actor[] = [];

function burst(w: World, src: Actor, x: number, y: number, radius: number, coeff: number, id: string, kb: number, stun: number, vfx: string, slow = 0): number {
  const amount = src.stats[S.weaponDamage] * coeff;
  const n = w.queryTargets(x, y, radius, TEAM_ENEMY, scratch);
  for (let i = 0; i < n; i++) {
    const e = scratch[i];
    dealDamage(w, src, e, amount, SOUL, BURST_HF, id, null);
    if (!e.alive) continue;
    if (kb > 0) knockback(e, x, y, kb);
    if (stun > 0) applyStatus(w, e, STUN, 1, stun, src);
    if (slow > 0) applyStatus(w, e, SLOW, 1, slow, src);
  }
  w.vfx(vfx, x, y, 0, radius);
  return n;
}

function partnerUp(c: SoulActCtx): Actor | null {
  return c.partner && c.partner.up ? c.partner.actor : null;
}

// Seelenstoß: shockwave around the player. Resonance: both players release a doubled, stunning wave.
const pulled: Actor[] = [];
/** Upgrade "Sogwirkung": drag enemies around `a` towards it (never past it; bosses / unstoppable are immune). */
function pullIn(w: World, a: Actor): void {
  const n = w.queryTargets(a.x, a.y, STOSS_PULL_RADIUS, TEAM_ENEMY, pulled);
  for (let i = 0; i < n; i++) {
    const e = pulled[i];
    if (e.boss) continue;
    pullTowards(w, e, a.x, a.y, STOSS_PULL_DISTANCE);
  }
  pulled.length = 0;
}

registerSoulActScript('seelenstoss', (c) => {
  const a = c.actor;
  const r = c.p('radius', 6);
  const upgraded = c.player.build.hasFlag('soulact_seelenstoss_pull');
  const slow = upgraded ? STOSS_SLOW : 0;
  if (upgraded) pullIn(c.w, a);
  if (!c.resonance) {
    burst(c.w, a, a.x, a.y, r, c.p('coeff', 2.5), c.def.id, c.p('knockback', 8), 0, 'nova_soul', slow);
    return;
  }
  const mul = c.p('resonanceMul', 2);
  burst(c.w, a, a.x, a.y, r * 1.25, c.p('coeff', 2.5) * mul, c.def.id, c.p('knockback', 8), c.p('stunDur', 1.5), 'nova_soul_big', slow);
  const pa = partnerUp(c);
  if (pa) burst(c.w, pa, pa.x, pa.y, r * 1.25, c.p('coeff', 2.5) * mul, c.def.id, c.p('knockback', 8), c.p('stunDur', 1.5), 'nova_soul_big', slow);
  c.w.emit({ t: 'shake', amount: 0.5, dur: 0.3 });
});

// Seelenbarriere: shields both players. Resonance: additionally cleanses and makes both briefly invulnerable.
registerSoulActScript('seelenbarriere', (c) => {
  const a = c.actor;
  const pct = c.p('shieldPct', 0.3) * (c.resonance ? c.p('resonanceMul', 1.5) : 1);
  const dur = c.p('duration', 6);
  const pa = partnerUp(c);
  addShield(c.w, a, a, a.maxHp * pct, dur);
  if (pa) addShield(c.w, a, pa, pa.maxHp * pct, dur);
  c.w.vfx('shield_soul', a.x, a.y, undefined, undefined, a.id);
  if (pa) c.w.vfx('shield_soul', pa.x, pa.y, undefined, undefined, pa.id);
  if (c.resonance) {
    const inv = c.p('invulnDur', 1.5);
    cleanse(c.w, a);
    applyStatus(c.w, a, INVULNERABLE, 1, inv, a);
    if (pa) {
      cleanse(c.w, pa);
      applyStatus(c.w, pa, INVULNERABLE, 1, inv, a);
    }
  }
  if (c.player.build.hasFlag('soulact_seelenbarriere_cleanse')) {
    // upgrade "Läuternde Barriere": everyone who received the barrier is cleansed and immune to crowd control
    cleanse(c.w, a);
    applyStatus(c.w, a, UNSTOPPABLE, 1, BARRIERE_UNSTOPPABLE, a);
    if (pa) {
      cleanse(c.w, pa);
      applyStatus(c.w, pa, UNSTOPPABLE, 1, BARRIERE_UNSTOPPABLE, a);
    }
  }
});

function strike(c: SoulActCtx, src: Actor, coeff: number, vuln: number): void {
  const t = c.w.nearestTarget(src.x, src.y, c.p('range', 10), TEAM_ENEMY);
  if (!t) return;
  if (!c.w.eventsSaturated) c.w.emit({ t: 'vfx', fx: 'beam_soul', x: src.x, y: src.y, x2: t.x, y2: t.y });
  dealDamage(c.w, src, t, src.stats[S.weaponDamage] * coeff, SOUL, HF.Proc | HF.Unavoidable | HF.NoReact, c.def.id, null);
  if (!t.alive) c.player.soulActKills++;
  if (vuln > 0 && t.alive) applyStatus(c.w, t, VULNERABLE, 1, vuln, src);
  if (t.alive && c.player.build.hasFlag('soulact_synchronschlag_mark')) applyStatus(c.w, t, MARK, 1, SCHLAG_MARK_DURATION, src);
  c.w.vfx('burst_soul', t.x, t.y);
}
// Synchronschlag: both players strike their nearest enemy. Resonance: doubled and leaves the targets vulnerable.
registerSoulActScript('synchronschlag', (c) => {
  const coeff = c.p('coeff', 4) * (c.resonance ? c.p('resonanceMul', 2) : 1);
  const vuln = c.resonance ? c.p('vulnerableDur', 5) : 0;
  strike(c, c.actor, coeff, vuln);
  const pa = partnerUp(c);
  if (pa) strike(c, pa, coeff, vuln);
  // upgrade "Gezeichnete Beute": a kill refunds soul energy once per activation
  if (c.player.soulActKills > 0 && c.player.build.hasFlag('soulact_synchronschlag_mark')) c.w.addSoulEnergy(SCHLAG_REFUND);
});

// Seelenübertragung: revive the downed partner without a token (sacrificing hp) or transfer hp to the partner.
// Resonance: no sacrifice, both players are healed. Solo: heals the player.
registerSoulActScript('seelenuebertragung', (c) => {
  const w = c.w;
  const a = c.actor;
  const partner = c.partner;
  const range = c.p('range', 8);
  const bond = c.player.build.hasFlag('soulact_seelenuebertragung_lifebond');
  const costMul = bond ? LIFEBOND_COST_MUL : 1;
  if (partner && partner.actor.downed && !partner.dead) {
    const dx = partner.actor.x - a.x;
    const dy = partner.actor.y - a.y;
    if (dx * dx + dy * dy <= range * range) {
      if (!c.resonance) a.hp = Math.max(1, a.hp - a.maxHp * c.p('sacrificePct', 0.3) * costMul);
      reviveBy(w, c.player, partner, c.p('reviveHp', 0.4));
      if (bond) addShield(w, a, partner.actor, partner.actor.maxHp * LIFEBOND_SHIELD_PCT, LIFEBOND_SHIELD_DURATION);
      if (!w.eventsSaturated) w.emit({ t: 'vfx', fx: 'beam_soul', x: a.x, y: a.y, x2: partner.actor.x, y2: partner.actor.y });
      return;
    }
  }
  const pa = partnerUp(c);
  if (c.resonance || !pa) {
    const pct = c.p('resonanceHeal', 0.25);
    healActor(w, a, a, a.maxHp * pct);
    if (pa) healActor(w, a, pa, pa.maxHp * pct);
    w.vfx('heal_soul', a.x, a.y, undefined, undefined, a.id);
    return;
  }
  // the transferred amount is unchanged by the upgrade, only the price drops
  const give = Math.min((a.hp - 1) / costMul, a.maxHp * c.p('transferPct', 0.2));
  if (give > 0) {
    a.hp -= give * costMul;
    healActor(w, a, pa, give * c.p('transferMul', 1.5));
    if (bond) addShield(w, a, pa, pa.maxHp * LIFEBOND_SHIELD_PCT, LIFEBOND_SHIELD_DURATION);
    if (!w.eventsSaturated) w.emit({ t: 'vfx', fx: 'beam_soul', x: a.x, y: a.y, x2: pa.x, y2: pa.y });
  }
});

// Doppelte Explosion: explosions at both players' positions. Resonance: a third, larger one between them.
registerSoulActScript('doppelte_explosion', (c) => {
  const a = c.actor;
  const r = c.p('radius', 5);
  const coeff = c.p('coeff', 3);
  burst(c.w, a, a.x, a.y, r, coeff, c.def.id, 4, 0, 'explosion_soul');
  const pa = partnerUp(c);
  if (pa) burst(c.w, a, pa.x, pa.y, r, coeff, c.def.id, 4, 0, 'explosion_soul');
  if (c.resonance) {
    const mx = pa ? (a.x + pa.x) / 2 : a.x;
    const my = pa ? (a.y + pa.y) / 2 : a.y;
    burst(c.w, a, mx, my, r * 1.5, coeff * c.p('resonanceMul', 2), c.def.id, 6, 0.8, 'explosion_soul_big');
    c.w.emit({ t: 'shake', amount: 0.7, dur: 0.35 });
  }
});

// Vereinte Macht: damage buff and haste for both. Resonance: lasts longer and charges both ultimates.
const MACHT_STATS: StatMod[] = [{ stat: 'power', op: 'more', value: 0.01 }];
registerSoulActScript('vereinte_macht', (c) => {
  const dur = c.p('duration', 10) * (c.resonance ? c.p('resonanceMul', 1.5) : 1);
  const power = c.p('power', 0.3) * 100;
  const a = c.actor;
  const pa = partnerUp(c);
  for (const t of pa ? [a, pa] : [a]) {
    addBuff(t, 'vereinte_macht', 'Vereinte Macht', 'duo:soul', MACHT_STATS, dur, 1, power);
    applyStatus(c.w, t, HASTE, 1, dur, a);
    c.w.vfx('aura_soul', t.x, t.y, undefined, undefined, t.id);
    if (c.resonance && t.player) t.player.ultCharge = Math.min(100, t.player.ultCharge + c.p('ultCharge', 30));
  }
});
