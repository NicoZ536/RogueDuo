/**
 * Soul act scripts (SoulActDef.script). Each script implements the normal effect and — when `c.resonance`
 * is set (the partner triggered a soul act within the last 2 s) — the amplified shared effect.
 * Tunables come from SoulActDef.params.
 */
import type { StatMod } from '../../data/types';
import { STATUS_IDS } from '../../shared/ids';
import { addBuff } from '../combat/buffs';
import { addShield, dealDamage, healActor } from '../combat/damage';
import { HF } from '../combat/flags';
import { applyStatus, cleanse } from '../combat/status';
import { knockback } from '../core/collision';
import { TEAM_ENEMY, type Actor } from '../core/entities';
import { DTYPE_INDEX, S } from '../core/stats';
import type { World } from '../core/world';
import { revivePlayer } from '../coop/revive';
import { registerSoulActScript, type SoulActCtx } from '../coop/soul';

const SOUL = DTYPE_INDEX.soul;
const STUN = STATUS_IDS.indexOf('stun');
const VULNERABLE = STATUS_IDS.indexOf('vulnerable');
const INVULNERABLE = STATUS_IDS.indexOf('invulnerable');
const HASTE = STATUS_IDS.indexOf('haste');
const BURST_HF = HF.Aoe | HF.Proc | HF.Unavoidable | HF.NoReact;
const scratch: Actor[] = [];

function burst(w: World, src: Actor, x: number, y: number, radius: number, coeff: number, id: string, kb: number, stun: number, vfx: string): number {
  const amount = src.stats[S.weaponDamage] * coeff;
  const n = w.queryTargets(x, y, radius, TEAM_ENEMY, scratch);
  for (let i = 0; i < n; i++) {
    const e = scratch[i];
    dealDamage(w, src, e, amount, SOUL, BURST_HF, id, null);
    if (!e.alive) continue;
    if (kb > 0) knockback(e, x, y, kb);
    if (stun > 0) applyStatus(w, e, STUN, 1, stun, src);
  }
  w.vfx(vfx, x, y, 0, radius);
  return n;
}

function partnerUp(c: SoulActCtx): Actor | null {
  return c.partner && c.partner.up ? c.partner.actor : null;
}

// Seelenstoß: shockwave around the player. Resonance: both players release a doubled, stunning wave.
registerSoulActScript('seelenstoss', (c) => {
  const a = c.actor;
  const r = c.p('radius', 6);
  if (!c.resonance) {
    burst(c.w, a, a.x, a.y, r, c.p('coeff', 2.5), c.def.id, c.p('knockback', 8), 0, 'nova_soul');
    return;
  }
  const mul = c.p('resonanceMul', 2);
  burst(c.w, a, a.x, a.y, r * 1.25, c.p('coeff', 2.5) * mul, c.def.id, c.p('knockback', 8), c.p('stunDur', 1.5), 'nova_soul_big');
  const pa = partnerUp(c);
  if (pa) burst(c.w, pa, pa.x, pa.y, r * 1.25, c.p('coeff', 2.5) * mul, c.def.id, c.p('knockback', 8), c.p('stunDur', 1.5), 'nova_soul_big');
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
});

function strike(c: SoulActCtx, src: Actor, coeff: number, vuln: number): void {
  const t = c.w.nearestTarget(src.x, src.y, c.p('range', 10), TEAM_ENEMY);
  if (!t) return;
  if (!c.w.eventsSaturated) c.w.emit({ t: 'vfx', fx: 'beam_soul', x: src.x, y: src.y, x2: t.x, y2: t.y });
  dealDamage(c.w, src, t, src.stats[S.weaponDamage] * coeff, SOUL, HF.Proc | HF.Unavoidable | HF.NoReact, c.def.id, null);
  if (vuln > 0 && t.alive) applyStatus(c.w, t, VULNERABLE, 1, vuln, src);
  c.w.vfx('burst_soul', t.x, t.y);
}
// Synchronschlag: both players strike their nearest enemy. Resonance: doubled and leaves the targets vulnerable.
registerSoulActScript('synchronschlag', (c) => {
  const coeff = c.p('coeff', 4) * (c.resonance ? c.p('resonanceMul', 2) : 1);
  const vuln = c.resonance ? c.p('vulnerableDur', 5) : 0;
  strike(c, c.actor, coeff, vuln);
  const pa = partnerUp(c);
  if (pa) strike(c, pa, coeff, vuln);
});

// Seelenübertragung: revive the downed partner without a token (sacrificing hp) or transfer hp to the partner.
// Resonance: no sacrifice, both players are healed. Solo: heals the player.
registerSoulActScript('seelenuebertragung', (c) => {
  const w = c.w;
  const a = c.actor;
  const partner = c.partner;
  const range = c.p('range', 8);
  if (partner && partner.actor.downed && !partner.dead) {
    const dx = partner.actor.x - a.x;
    const dy = partner.actor.y - a.y;
    if (dx * dx + dy * dy <= range * range) {
      if (!c.resonance) a.hp = Math.max(1, a.hp - a.maxHp * c.p('sacrificePct', 0.3));
      revivePlayer(w, partner, c.p('reviveHp', 0.4), c.player.index);
      c.player.revives++;
      w.emit({ t: 'progress', ev: { p: 'revive' } });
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
  const give = Math.min(a.hp - 1, a.maxHp * c.p('transferPct', 0.2));
  if (give > 0) {
    a.hp -= give;
    healActor(w, a, pa, give * c.p('transferMul', 1.5));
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
