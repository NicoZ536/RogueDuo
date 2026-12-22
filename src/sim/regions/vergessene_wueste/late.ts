/** Attack context for things that happen after the attack itself is over (volleys, storms, thrown urns). */
import type { Actor } from '../../core/entities';
import type { World } from '../../core/world';
import type { AttackCtx } from '../../enemies/types';

/** One at a time, never stored. */
const late: AttackCtx = {
  w: null as unknown as World,
  e: null as unknown as Actor,
  def: null as unknown as AttackCtx['def'],
  atk: null as unknown as AttackCtx['atk'],
  ai: null as unknown as AttackCtx['ai'],
  dt: 0,
  target: null,
  amount: 0,
  p(name, dflt = 0) {
    return this.atk.params[name] ?? dflt;
  },
};
export function lateCtx(w: World, e: Actor, atk: AttackCtx['atk'], amount: number): AttackCtx {
  late.w = w;
  late.e = e;
  late.def = e.enemyDef as AttackCtx['def'];
  late.atk = atk;
  late.ai = e.ai as AttackCtx['ai'];
  late.amount = amount;
  return late;
}
