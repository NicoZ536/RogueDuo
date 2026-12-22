/** PlayerHud maintenance. The hud object and its nested objects are reused between calls (no per-frame garbage). */
import { STATUS_IDS } from '../shared/ids';
import { SLOT_COUNT, Slot, type BuffHud, type PlayerHud } from './api';
import { canRecast, castBlockReason, slotActive } from './abilities/cast';
import { statusInfo } from './combat/status';
import { CC } from './core/entities';
import { S } from './core/stats';
import type { World } from './core/world';
import { REVIVE_RANGE, REVIVE_TIME, isSolo, lastStandActive, soloSparksLeft } from './coop/revive';
import { soulActUsable } from './coop/soul';
import { playerMoveSpeed } from './players/control';
import type { PlayerState } from './players/player';

interface HudCache {
  buffPool: BuffHud[];
  interact: NonNullable<PlayerHud['interact']>;
  boonsRev: number;
}
const caches = new WeakMap<PlayerHud, HudCache>();

export function createHud(index: number): PlayerHud {
  const hud: PlayerHud = {
    player: index,
    ent: 0,
    hp: 0,
    maxHp: 1,
    shield: 0,
    resource: 0,
    resourceMax: 0,
    moveSpeed: 0,
    radius: 0.45,
    moveFlags: { inverted: false, flying: false },
    slots: [],
    dash: { dist: 0, dur: 0 },
    ultCharge: 0,
    potions: 0,
    potionsMax: 0,
    potionCd: 0,
    soulActCd: 0,
    soulActUsable: false,
    reviveTokens: 0,
    downedT: -1,
    reviveProgress: 0,
    buffs: [],
    interact: null,
    boons: {},
    stats: { dps: 0, damageDone: 0, damageTaken: 0, healingDone: 0, kills: 0, downs: 0, revives: 0 },
    rev: 0,
  };
  for (let i = 0; i < SLOT_COUNT; i++) hud.slots.push({ ability: '', cd: 0, cdMax: 0, charges: 0, maxCharges: 0, usable: false, active: false });
  caches.set(hud, { buffPool: [], interact: { ent: 0, prompt: '', hold: 0, progress: 0 }, boonsRev: -1 });
  return hud;
}

function buffSlot(hud: PlayerHud, cache: HudCache, i: number): BuffHud {
  let b = cache.buffPool[i];
  if (!b) {
    b = { id: '', name: '', icon: '', t: 0, stacks: 0, debuff: false };
    cache.buffPool[i] = b;
  }
  hud.buffs[i] = b;
  return b;
}

/** Refresh and return the HUD state of a player. */
export function updateHud(w: World, p: PlayerState): PlayerHud {
  const hud = p.hud;
  const cache = caches.get(hud) as HudCache;
  const a = p.actor;
  hud.ent = a.id;
  hud.hp = a.hp;
  hud.maxHp = a.maxHp;
  hud.shield = a.shield;
  hud.healCap = p.healCap < 1 ? p.healCap : undefined;
  hud.resource = p.resource;
  hud.resourceMax = a.stats[S.resourceMax];
  hud.moveSpeed = playerMoveSpeed(p);
  hud.radius = a.radius;
  hud.moveFlags.inverted = (a.cc & CC.Confuse) !== 0;
  hud.moveFlags.flying = a.flying || p.dashT > 0;
  hud.moveFlags.slip = p.slip !== 0 ? p.slip : undefined;
  for (let i = 0; i < SLOT_COUNT; i++) {
    const s = p.slots[i];
    const h = hud.slots[i];
    h.ability = s.ab ? s.ab.id : '';
    h.cd = s.cd > 0 ? s.cd : 0;
    h.cdMax = s.cdMax;
    h.charges = s.charges;
    h.maxCharges = s.maxCharges;
    const recast = canRecast(w, p, i);
    h.usable = recast || castBlockReason(w, p, i) === '';
    h.locked = p.lockUntil[i] > w.time ? p.lockUntil[i] - w.time : undefined;
    h.active = recast || slotActive(p, i) || (p.guard !== null && p.guard.slotActive !== undefined && p.guard.slotActive(p, i));
  }
  const dash = p.slots[Slot.Dash].ab;
  if (dash && hud.dash) {
    hud.dash.dist = dash.def.targeting === 'dir' ? (dash.params.distance ?? 0) * p.dashDistMul : 0;
    hud.dash.dur = dash.def.script === 'blink' ? 0 : (dash.params.duration ?? 0.2);
  }
  hud.ultCharge = p.ultCharge / 100;
  hud.potions = p.potions;
  hud.potionsMax = p.potionsMax;
  hud.potionCd = p.potionCd > 0 ? p.potionCd : 0;
  hud.soulActCd = p.soulActCd > 0 ? p.soulActCd : 0;
  hud.soulActUsable = soulActUsable(w, p);
  hud.soulActLock = p.soulActLock > w.time ? p.soulActLock - w.time : undefined;
  hud.boonStruck = p.struckBoon !== '' ? p.struckBoon : undefined;
  hud.boonStruckT = p.struckBoon !== '' ? Math.max(0, p.struckUntil - w.time) : undefined;
  // alone the Seelenfunken are Letzte Funken: they work by themselves, and there is one less of them
  hud.reviveTokens = w.rules.downed === 'coop' && isSolo(w, p) ? soloSparksLeft(w) : w.reviveTokens;
  hud.downedT = a.downed ? (p.autoReviveT >= 0 ? p.autoReviveT : p.downedT) : -1;
  hud.lastStand = a.downed && !p.lastStandUsed && lastStandActive(w, p);
  const partner = w.partnerOf(p.index);
  hud.reviveProgress = p.reviveTarget >= 0 ? p.reviveProgress : partner && partner.reviveTarget === p.index ? partner.reviveProgress : 0;

  // buffs: statuses first, then free-form buffs
  let n = 0;
  let m = a.statusMask;
  while (m !== 0) {
    const low = m & -m;
    const i = 31 - Math.clz32(low);
    m ^= low;
    const info = statusInfo(i);
    if (!info) continue;
    const b = buffSlot(hud, cache, n++);
    b.id = STATUS_IDS[i];
    b.name = info.def.name;
    b.icon = info.def.icon;
    b.t = a.st[i].t;
    b.stacks = a.st[i].stacks;
    b.debuff = info.debuff;
    b.full = false;
  }
  for (let i = 0; i < a.buffCount; i++) {
    const src = a.buffs[i];
    if (!src.name) continue; // unnamed buffs are internal
    const b = buffSlot(hud, cache, n++);
    b.id = src.id;
    b.name = src.name;
    b.icon = src.icon;
    b.t = src.t;
    b.stacks = src.stacks;
    b.debuff = src.debuff;
    b.full = !src.debuff && src.maxStacks > 1 && src.stacks >= src.maxStacks;
  }
  hud.buffs.length = n;

  // interact prompt: revive first, then the nearest interactable
  hud.interact = null;
  if (p.up) {
    if (partner && partner.actor.downed && !partner.dead && partner.autoReviveT < 0 && w.rules.downed === 'coop') {
      const dx = partner.actor.x - a.x;
      const dy = partner.actor.y - a.y;
      if (dx * dx + dy * dy <= REVIVE_RANGE * REVIVE_RANGE) {
        const it = cache.interact;
        it.ent = partner.actor.id;
        it.prompt = 'Wiederbeleben';
        it.hold = REVIVE_TIME / (1 + a.stats[S.reviveSpeed]);
        it.progress = p.reviveProgress;
        it.blocked = w.reviveTokens > 0 ? undefined : 'Keine Seelenfunken';
        hud.interact = it;
      }
    }
    if (!hud.interact && p.interactId) {
      for (let i = 0; i < w.interactables.length; i++) {
        const e = w.interactables[i];
        if (e.id !== p.interactId || !e.active) continue;
        const it = cache.interact;
        const hold = e.def.holdTime ?? 0;
        it.ent = e.id;
        it.prompt = e.prompt || e.def.prompt;
        it.hold = hold;
        it.progress = hold > 0 ? Math.min(1, p.interactHold / hold) : 0;
        it.blocked = e.blocked || undefined;
        hud.interact = it;
        break;
      }
    }
  }

  if (cache.boonsRev !== p.hudRev) {
    cache.boonsRev = p.hudRev;
    hud.boons = { ...p.boons };
  }
  const st = hud.stats;
  let dps = 0;
  for (let i = 0; i < p.dpsBuckets.length; i++) if (i !== p.dpsIdx) dps += p.dpsBuckets[i];
  st.dps = dps / (p.dpsBuckets.length - 1);
  st.damageDone = p.dmgDone;
  st.damageTaken = p.dmgTaken;
  st.healingDone = p.healDone;
  st.kills = p.kills;
  st.downs = p.downs;
  st.revives = p.revives;
  hud.rev = p.hudRev;
  return hud;
}
