/** What each device is told about the other player (partner frame): copied from the full PlayerHud, no garbage. */
import type { PartnerHud } from '../../net/api';
import type { PlayerHud } from '../../sim/api';
import { topDebuffs } from '../../ui/hud/effects';

/** The partner frame has room for three marks; one spare in case the receiver already shows one as a meter. */
const MAX_DEBUFFS = 4;

export function createPartnerView(): PartnerHud {
  return { hp: 0, maxHp: 1, shield: 0, downedT: -1, reviveProgress: 0, ultCharge: 0, debuffs: [] };
}

export function fillPartnerView(out: PartnerHud, h: PlayerHud): PartnerHud {
  out.hp = h.hp;
  out.maxHp = h.maxHp;
  out.shield = h.shield;
  out.downedT = h.downedT;
  out.reviveProgress = h.reviveProgress;
  out.ultCharge = h.ultCharge;
  topDebuffs(h.buffs, (out.debuffs ??= []), MAX_DEBUFFS);
  let locked = 0;
  for (let i = 0; i < h.slots.length; i++) {
    const t = h.slots[i]!.locked;
    if (t !== undefined && t > locked) locked = t;
  }
  out.locked = locked > 0 ? locked : undefined;
  out.soulActLock = h.soulActLock;
  out.boonStruck = h.boonStruck;
  out.boonStruckT = h.boonStruckT;
  return out;
}
