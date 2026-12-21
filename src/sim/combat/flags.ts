/** Hit flags: compact description of a damage instance (source category + pipeline switches). */
import type { AbilitySlotKind } from '../../data/types';

export const HF = {
  Melee: 1,
  Ranged: 2,
  Spell: 4,
  Aoe: 8,
  Basic: 16,
  Skill: 32,
  Ultimate: 64,
  /** Damage over time tick: no crit, no dodge, no on-hit triggers, uses dmgDot. */
  Dot: 128,
  NoCrit: 256,
  /** Do not fire onHit / onCrit triggers (procs, reflected damage) — prevents proc loops. */
  Proc: 512,
  NoLifesteal: 1024,
  /** Skip status interactions and synergy checks. */
  NoReact: 2048,
  ForceCrit: 4096,
  /** Cannot be dodged / blocked by 'barrier' (ground effects, synergy bursts). */
  Unavoidable: 8192,
  /** Reflected damage (thorns): never reflects again. */
  Thorns: 16384,
  /** Ignores armor and resistances (true damage). */
  True: 32768,
  /** Zone tick: still reacts with statuses, but never counts as the "ability half" of a zone synergy. */
  Zone: 65536,
  /** Effect list run by a trigger / consumable: heals in it never fire onHeal (no heal proc loops). */
  Quiet: 131072,
  /**
   * Zone opt-in (abilities/prims.zoneTicksAsHits): damage ops of the zone's tick lists are NOT flagged as procs,
   * so ticks count as direct hits of the creating ability (onHit / onSkillHit, resource per hit, ultimate charge).
   */
  TickHit: 262144,
  /** The amount already contains the source's bonuses (stored / echoed damage): skip power, dmg_* and co. */
  NoScale: 524288,
  /** Does not charge the ultimate (long-lasting effects of an ultimate that would otherwise refill it). */
  NoCharge: 1048576,
} as const;

export function hitFlagsOf(tags: readonly string[], slot?: AbilitySlotKind): number {
  let f = 0;
  for (let i = 0; i < tags.length; i++) {
    const t = tags[i];
    if (t === 'melee') f |= HF.Melee;
    else if (t === 'ranged') f |= HF.Ranged;
    else if (t === 'spell') f |= HF.Spell;
    else if (t === 'aoe') f |= HF.Aoe;
  }
  if (slot === 'basic') f |= HF.Basic;
  else if (slot === 'skill' || slot === 'dash') f |= HF.Skill;
  else if (slot === 'ultimate') f |= HF.Ultimate;
  return f;
}

// ─────────────────────────────────────────────────────────────────────────────
// Known gameplay flags (ModBundle.flags / AbilityMod.flag)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Central registry of every `ModBundle.flags` entry that has a reader, with a one-line description
 * (prefix `[sim]` = read by the simulation, `[meta]` / `[ui]` = read outside of it, listed here so the
 * talent-effect test accepts them). Keys ending in ':' are prefixes (`consume_buff_on_attack:<buffId>`).
 * A flag that is not registered here is a flag nobody reads — tests/unit/sim/talent-effects.test.ts fails for
 * talent nodes whose only effect is such a flag. Class scripts extend the registry with `registerKnownFlags`.
 */
export const KNOWN_FLAGS = new Map<string, string>([
  // character tree
  ['bleedout_time_+5', '[sim] +5 s bleed-out per count for the downed player (coop/revive.playerDowned)'],
  ['cheat_death_per_room', '[sim] once per room a lethal hit leaves the player at 1 hp + 2 s invulnerable (coop/pact.lethalSave)'],
  ['reveal_room_secrets', '[sim+ui] RunState.revealSecrets: chests, secret walls and orbs are marked on the minimap (coop/teamflags)'],
  ['soul_overflow_to_ult', '[sim] soul energy above the maximum becomes ultimate charge at 50 % (World.addSoulEnergy)'],
  // permanent tree
  ['inventory_capacity_+20', '[meta] +20 inventory slots per count'],
  ['elixir_slot_+1', '[meta+ui] one more prepared elixir per count'],
  ['potion_refill_on_elite', '[sim] the first elite / warden kill of a room refills one potion charge (coop/pact.eliteKilled)'],
  ['revive_token_+1', '[sim] +1 revive token per count at expedition start, team_sum; solo: +1 Letzter Funke (coop/runflags, coop/revive)'],
  ['revive_hp_+10', '[sim] +10 percentage points of max hp when revived, per count (coop/revive.revivePlayer)'],
  ['rest_heal_+15', '[sim] rest rooms / fountains heal 15 % max hp more per count (coop/runflags.restHeal)'],
  ['start_shards_+25', '[sim] +25 run shards per count at expedition start, excluded from the end-of-run conversion (coop/runflags)'],
  ['map_reveal_layers_+1', '[sim+ui] expedition map shows one more layer ahead per count (RunState.expedition.revealLayers)'],
  ['merchant_discount_+5', '[sim] merchants charge the buying player 5 % less per count (coop/runflags.merchantPrice)'],
  ['merchant_offers_+1', '[sim] merchants offer one more ware per count (coop/runflags.merchantOfferCount)'],
  ['shrine_reroll_+1', '[sim+ui] one shrine boon reroll per expedition per count (command boonReroll, coop/runflags)'],
  ['start_boon_+1', '[sim] start every expedition with one random common / uncommon boon per count (coop/runflags.ensureRunInit)'],
  ['boon_options_+1', '[sim+ui] one more option per boon choice per count (coop/runflags.boonOptionCount)'],
  ['shard_conversion_+10', '[meta] +10 % permanent shards from the end-of-run conversion per count'],
  ['cosmetic_title_scherbensammler', '[meta] cosmetic unlock marker'],
  ['cosmetic_aura_seelenflamme', '[meta] cosmetic unlock marker'],
  ['cosmetic_trail_sternenspur', '[meta] cosmetic unlock marker'],
  ['cosmetic_banner_ewiger_pakt', '[meta] cosmetic unlock marker'],
  // co-op tree
  ['soul_energy_max_+25', '[sim+ui] maximum soul energy +25 per count (World.soulEnergyMax, RunState.soulEnergyMax)'],
  ['resonance_window_+1', '[sim] soul act resonance window +1 s per count (coop/soul.resonanceWindow)'],
  ['soul_echo_duration_+10', '[sim] solo soul echo lasts 10 s longer per count (coop/runflags.soulEchoDuration)'],
  ['coop_tether_range_+6', '[sim+render] soul tether reaches 6 m further per count (coop/tether)'],
  ['downed_crawl_speed_+50', '[sim] crawl speed while downed +50 % per count (players/control.playerMoveSpeed)'],
  ['resonance_solo_full_energy', '[sim] solo: a soul act at full soul energy runs as resonance and spends all energy (coop/soul)'],
  ['coop_shared_heal_30', '[sim] 30 % of healing received is copied to the partner within 8 m (coop/pact.shareHeal)'],
  ['coop_double_retaliation', "[sim] when a player is hit the partner's next direct hit within 3 s deals 30 % more (coop/pact)"],
  ['coop_sync_kill', '[sim] both players hitting one enemy within 1 s detonates it (coop/pact.syncHit)'],
  ['coop_tether', '[sim+render] damaging soul tether between the players, vfx fx_soul_tether (coop/tether)'],
  ['coop_tether_root', '[sim] tether ticks root enemies for 1 s, at most every 6 s per enemy (coop/tether)'],
  ['coop_last_stand', '[sim+ui] downed players keep their basic attack; a kill stands them up once per room (coop/revive)'],
  ['coop_damage_share_20', '[sim] 20 % of the damage on the more wounded player is redirected (halved) to the partner (coop/pact.shareDamage)'],
  ['coop_life_pledge', '[sim] lethal damage is cancelled by the partner sacrificing 30 % max hp, 60 s shared cooldown (coop/pact.lethalSave)'],
  ['soulact_seelenstoss_pull', '[sim] Seelenstoß pulls enemies in first and slows the ones it hits (scripts/soulacts)'],
  ['soulact_seelenbarriere_cleanse', '[sim] Seelenbarriere cleanses and grants unstoppable (scripts/soulacts)'],
  ['soulact_synchronschlag_mark', '[sim] Synchronschlag marks its targets and refunds soul energy on a kill (scripts/soulacts)'],
  ['soulact_seelenuebertragung_lifebond', '[sim] Seelenübertragung costs half the hp and shields the receiver (scripts/soulacts)'],
  ['soulact_unlock_seelenbarriere', '[sim+ui] marker: soul act unlocked (SoulActDef.unlockNode is authoritative)'],
  ['soulact_unlock_synchronschlag', '[sim+ui] marker: soul act unlocked (SoulActDef.unlockNode is authoritative)'],
  ['soulact_unlock_seelenuebertragung', '[sim+ui] marker: soul act unlocked (SoulActDef.unlockNode is authoritative)'],
  ['soulact_unlock_doppelte_explosion', '[sim+ui] marker: soul act unlocked (SoulActDef.unlockNode is authoritative)'],
  ['soulact_unlock_vereinte_macht', '[sim+ui] marker: soul act unlocked (SoulActDef.unlockNode is authoritative)'],
  // items (PROGRESSION_GUIDE §4.4)
  ['consume_buff_on_attack:', '[sim] all stacks of the named buff are removed after the next damaging attack (combat/damage, players/control)'],
  ['minions_inherit_onhit', "[sim] direct hits of the owner's summons fire the owner's onHit / onCrit triggers (combat/damage)"],
  ['minions_root_on_hit', "[sim] direct hits of the owner's summons root the target with 20 % chance (combat/damage)"],
]);

/** Register additional bundle flags (class wiring). Keys ending in ':' are prefixes. */
export function registerKnownFlags(flags: Readonly<Record<string, string>>): void {
  for (const k of Object.keys(flags)) KNOWN_FLAGS.set(k, flags[k]);
}

export function isKnownFlag(flag: string): boolean {
  if (KNOWN_FLAGS.has(flag)) return true;
  const i = flag.indexOf(':');
  return i > 0 && KNOWN_FLAGS.has(flag.slice(0, i + 1));
}

/**
 * Behaviour flags of abilities (`AbilityMod.flag`) that a script actually reads: key `<script id>:<flag>`, or
 * `*:<flag>` for flags of the generic primitives. `tag:<tag>` and `dtype:<type>` are always known (build/ability).
 */
export const KNOWN_ABILITY_FLAGS = new Map<string, string>([
  ['*:pull', 'whirl primitive: drags enemies inwards each spin (param pullDist)'],
  ['*:dash_damage', 'dash primitive: hits enemies along the dash path (params coeff, width)'],
]);

/** Declare the flags an ability script reads (call next to `registerAbilityScript`). `script` '*' = any script. */
export function registerAbilityFlags(script: string, flags: Readonly<Record<string, string>>): void {
  for (const k of Object.keys(flags)) KNOWN_ABILITY_FLAGS.set(`${script}:${k}`, flags[k]);
}

export function isKnownAbilityFlag(script: string, flag: string): boolean {
  if (flag.startsWith('tag:') || flag.startsWith('dtype:')) return true;
  return KNOWN_ABILITY_FLAGS.has(`${script}:${flag}`) || KNOWN_ABILITY_FLAGS.has(`*:${flag}`);
}
