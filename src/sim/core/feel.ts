/**
 * Per-tick game-feel accumulators (plain data, no behaviour). Hits of one tick are collected here and turned into at
 * most one `impact` + `hitstop` + `shake` event per player by combat/impact.flushFeel at the end of the sim step, so a
 * swing through eight enemies feels like one heavy blow and not like eight small ones.
 */
export class SwingFeel {
  active = false;
  ability = '';
  weight = 0;
  ms = 0;
  dirX = 0;
  dirY = 0;
  /** Contact point of the heaviest hit. */
  x = 0;
  y = 0;
  dt = 0;
  crit = false;
  melee = false;
  channel = false;
  broke = false;
  hits = 0;
  kills = 0;
  /** Entity ids of the actors that were hit (first MAX_IDS). */
  readonly ids = new Uint16Array(8);
  idCount = 0;

  clear(): void {
    this.active = false;
    this.ability = '';
    this.weight = 0;
    this.ms = 0;
    this.dirX = this.dirY = 0;
    this.x = this.y = 0;
    this.dt = 0;
    this.crit = this.melee = this.channel = this.broke = false;
    this.hits = this.kills = this.idCount = 0;
  }
}

export class HurtFeel {
  active = false;
  /** Share of max hp lost this tick. */
  frac = 0;
  dirX = 0;
  dirY = 0;
}

export class FeelState {
  readonly swings: [SwingFeel, SwingFeel] = [new SwingFeel(), new SwingFeel()];
  readonly hurt: [HurtFeel, HurtFeel] = [new HurtFeel(), new HurtFeel()];
  /** Tick of the last `shake` event emitted by a script (the generic shake is skipped then). */
  shakeTick = -1;
  /** Highest ranked kill of this tick: 0 none, 1 normal enemy, 2 elite, 3 warden / boss. */
  killRank = 0;
  killEnt = 0;
  killX = 0;
  killY = 0;
}
