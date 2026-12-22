/**
 * What a ware costs the local player. The run state carries the merchant's asking price; the discount of the
 * permanent talent belongs to the buyer and is taken off by the host on purchase (`merchantPrice`, sim/coop/runflags).
 * Same formula here, so label, affordability and the amount charged agree (parity test: tests/unit/ui/game).
 */
import { accountFlagCount } from '@/meta';
import type { Profile } from '@/save/schema';
import { MERCHANT_DISCOUNT_PER_FLAG } from '@/sim/coop/runflags';

const DISCOUNT_FLAG = 'merchant_discount_+5';

export function shopPrice(price: number, discounts: number): number {
  if (discounts <= 0 || price <= 0) return price;
  return Math.max(1, Math.ceil(price * Math.max(0, 1 - MERCHANT_DISCOUNT_PER_FLAG * discounts) - 1e-9));
}

/** Discount ranks of the local player (only the account-wide permanent tree grants them). */
export function shopDiscounts(profile: Profile): number {
  return accountFlagCount(profile, DISCOUNT_FLAG);
}
