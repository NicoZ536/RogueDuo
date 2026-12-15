/**
 * Shared co-op talent tree ("Pakt der zwei Seelen"). Both players share it; points come from the pact level
 * (one per level, up to ~49). Every bundle of this tree is compiled into BOTH players' builds.
 *
 * Layout: root (4,0) · Band x 0–2 (proximity / tether) · Opfer x 3–5 (revive, downed, hp sharing) ·
 * Einklang x 6–8 (synergies, soul energy, soul acts) · capstone row y 6 · final capstone (4,7).
 *
 * Authoring rules used here (see docs/classes/coop-tree.md, "Engine-Anforderungen"):
 *  - Symmetric events (onRoomStart, onSynergy, onRevive, onInterval, resonant onSoulAct) fire once per player,
 *    so their effects target 'self' and shared-pool amounts (soulEnergy) are "per player".
 *  - Event-driven behaviour the EffectOps cannot express → `{ op: 'script' }` with all numbers in `args`.
 *  - Continuous / pipeline rules → flags; their numbers live in COOP_ENGINE_FLAGS below (the single source for
 *    the co-op systems, the talent texts and the tests).
 */
import { DB } from '../../registry';
import type { EffectOp, StatId, StatMod, TalentKind, TalentNode, TalentTreeDef, TriggerCond, TriggerDef } from '../../types';

const add = (stat: StatId, value: number): StatMod => ({ stat, op: 'add', value });
const inc = (stat: StatId, value: number): StatMod => ({ stat, op: 'inc', value });
const more = (stat: StatId, value: number): StatMod => ({ stat, op: 'more', value });

/** Node ids are `coop_<name>`. */
const P = (name: string): string => `coop_${name}`;

function node(name: string, title: string, kind: TalentKind, x: number, y: number, icon: string, desc: string, rest: Partial<TalentNode> = {}): TalentNode {
  return { id: P(name), name: title, desc, icon, kind, maxRank: 1, pos: { x, y }, ...rest };
}

/**
 * Aura-style bonus: re-applied every second (in combat) while the partner condition holds; the buff outlasts one
 * tick, so it drops ~0.5 s after the condition ends. In a perRank bundle the stat values scale with the rank.
 */
function whilePartner(id: string, cond: TriggerCond, name: string, icon: string, stats: StatMod[]): TriggerDef {
  return { id, on: 'onInterval', interval: 1, cond, effects: [{ op: 'buff', id, name, icon, stats, duration: 1.5, target: 'self' }] };
}

export interface CoopFlagSpec {
  /** Which layer implements the flag. */
  reader: 'sim' | 'sim+ui' | 'sim+render';
  /**
   * 'player'   = rule of the player whose build carries the flag (co-op talents put it into both builds anyway).
   * 'team_max' = shared run state, the higher count of both players applies.
   * 'team_sum' = shared run state, counts add up — but sources from THIS tree sit in both builds and must be
   *              counted only once (see docs/classes/coop-tree.md, "Zählregel").
   */
  scope: 'player' | 'team_max' | 'team_sum';
  /** Fractions, seconds, metres. For `_+<n>` counter flags the numbers apply once per flag count. */
  params?: Readonly<Record<string, number>>;
}

/**
 * ENGINE CONTRACT — every flag this tree sets, with the numbers the implementation needs. This table is the single
 * source for the co-op systems, the talent texts and the tests; exact behaviour: docs/classes/coop-tree.md.
 * Flags shared with other trees keep their meaning there (revive_token_+1, revive_hp_+10, bleedout_time_+5).
 */
export const COOP_ENGINE_FLAGS: Readonly<Record<string, CoopFlagSpec>> = {
  // counters on shared run state
  'soul_energy_max_+25': { reader: 'sim+ui', scope: 'team_max', params: { energy: 25 } },
  'revive_token_+1': { reader: 'sim', scope: 'team_sum', params: { tokens: 1 } },
  'resonance_window_+1': { reader: 'sim', scope: 'team_max', params: { seconds: 1 } },
  'soul_echo_duration_+10': { reader: 'sim', scope: 'team_max', params: { seconds: 10 } },
  'coop_tether_range_+6': { reader: 'sim+render', scope: 'team_max', params: { metres: 6 } },
  // counters on the carrying player
  'revive_hp_+10': { reader: 'sim', scope: 'player', params: { pctMaxHp: 0.1 } },
  'bleedout_time_+5': { reader: 'sim', scope: 'player', params: { seconds: 5 } },
  'downed_crawl_speed_+50': { reader: 'sim', scope: 'player', params: { pct: 0.5 } },
  // pair mechanics
  resonance_solo_full_energy: { reader: 'sim', scope: 'player' },
  coop_shared_heal_30: { reader: 'sim', scope: 'player', params: { pct: 0.3, radius: 8 } },
  coop_double_retaliation: { reader: 'sim', scope: 'player', params: { bonus: 0.3, window: 3 } },
  coop_sync_kill: { reader: 'sim', scope: 'team_max', params: { window: 1, coeff: 1, radius: 3, icdPerEnemy: 5, soloPower: 0.5 } },
  coop_tether: { reader: 'sim+render', scope: 'team_max', params: { range: 14, tick: 0.5, coeff: 0.15, halfWidth: 0.6 } },
  coop_tether_root: { reader: 'sim', scope: 'team_max', params: { duration: 1, icdPerEnemy: 6 } },
  coop_last_stand: { reader: 'sim+ui', scope: 'player', params: { damageMul: 0.5, reviveHp: 0.2, usesPerRoom: 1 } },
  coop_damage_share_20: { reader: 'sim', scope: 'player', params: { pct: 0.2, redirectMul: 0.5, radius: 10 } },
  coop_life_pledge: { reader: 'sim', scope: 'player', params: { hpPct: 0.3, minPartnerHp: 0.5, icd: 60 } },
  // soul act upgrades (read by the SoulAct scripts of the triggering player)
  soulact_seelenstoss_pull: { reader: 'sim', scope: 'player', params: { radius: 8, distance: 4, slow: 2 } },
  soulact_seelenbarriere_cleanse: { reader: 'sim', scope: 'player', params: { unstoppable: 2 } },
  soulact_synchronschlag_mark: { reader: 'sim', scope: 'player', params: { duration: 6, refund: 15 } },
  soulact_seelenuebertragung_lifebond: { reader: 'sim', scope: 'player', params: { hpCostMul: 0.5, shieldPct: 0.15, shieldDuration: 5 } },
  // soul act unlock markers (redundant to SoulActDef.unlockNode; handy for scripts / UI)
  soulact_unlock_seelenbarriere: { reader: 'sim+ui', scope: 'team_max' },
  soulact_unlock_synchronschlag: { reader: 'sim+ui', scope: 'team_max' },
  soulact_unlock_seelenuebertragung: { reader: 'sim+ui', scope: 'team_max' },
  soulact_unlock_doppelte_explosion: { reader: 'sim+ui', scope: 'team_max' },
  soulact_unlock_vereinte_macht: { reader: 'sim+ui', scope: 'team_max' },
};

/** ENGINE CONTRACT — effect scripts (`registerEffectScript`) this tree calls, with their arg names. */
export const COOP_EFFECT_SCRIPTS: Readonly<Record<string, { args: readonly string[] }>> = {
  coop_reunion: { args: ['apartDist', 'apartTime', 'nearDist', 'haste', 'duration', 'soulEnergy', 'icd'] },
  coop_combined_ultimate: { args: ['window', 'coeff', 'radius', 'power', 'duration', 'soulEnergy'] },
};

/** ENGINE CONTRACT — SoulActDef id → node id the engineer must put into `SoulActDef.unlockNode`. */
export const COOP_SOUL_ACT_UNLOCKS: Readonly<Record<string, string>> = {
  seelenbarriere: P('seelenbarriere'),
  synchronschlag: P('synchronschlag'),
  seelenuebertragung: P('seelenuebertragung'),
  doppelte_explosion: P('doppelte_explosion'),
  vereinte_macht: P('vereinte_macht'),
};

/** Soul wave of "Auferstehungswelle" (fires around the owner). */
const SOUL_WAVE: EffectOp[] = [
  { op: 'damage', coeff: 1.5, dtype: 'soul', target: 'aoeSelf', radius: 6, tags: ['aoe'], vfx: 'fx_soul_explosion' },
  { op: 'status', status: 'stun', duration: 1.5, target: 'aoeSelf', radius: 6 },
];

// ─────────────────────────────────────────────────────────────────────────────
// Root
// ─────────────────────────────────────────────────────────────────────────────
const root: TalentNode[] = [
  node('seelenpakt', 'Seelenpakt', 'coop', 4, 0, 'handshake:soul',
    'Der Pakt verknüpft eure Seelen: Zu Beginn jedes Raums erzeugt jeder von euch {v} Seelenenergie. Löst ihr eine Synergie aus, bewegt sich jeder Beteiligte 4 s lang {v2} % schneller.',
    {
      descValues: { v: [3], v2: [6] },
      atRank1: {
        triggers: [
          { id: 'coop_seelenpakt_raum', on: 'onRoomStart', effects: [{ op: 'soulEnergy', amount: 3 }] },
          { id: 'coop_seelenpakt_synergie', on: 'onSynergy', effects: [{ op: 'buff', id: 'coop_paktschwung', name: 'Paktschwung', icon: 'speed:soul', stats: [add('moveSpeed', 0.06)], duration: 4, target: 'self' }] },
        ],
      },
    }),
];

// ─────────────────────────────────────────────────────────────────────────────
// Band (x 0–2): proximity, deliberate distance, the soul tether
// ─────────────────────────────────────────────────────────────────────────────
const band: TalentNode[] = [
  node('seelenband', 'Seelenband', 'mechanic', 1, 1, 'link:soul',
    'Solange euer Partner im Kampf höchstens 8 m entfernt ist, bewegt ihr euch {v} % schneller und jeder von euch erzeugt alle 6 s {v2} Seelenenergie. Allein unterwegs hält euer Seelenecho 10 s länger.',
    {
      descValues: { v: [4], v2: [1] },
      requires: [P('seelenpakt')],
      atRank1: {
        triggers: [
          whilePartner('coop_seelenband', { partnerWithin: 8 }, 'Seelenband', 'link:soul', [add('moveSpeed', 0.04)]),
          { id: 'coop_seelenband_energie', on: 'onInterval', interval: 6, cond: { partnerWithin: 8 }, effects: [{ op: 'soulEnergy', amount: 1 }] },
        ],
        flags: ['soul_echo_duration_+10'],
      },
    }),
  node('gemeinsame_kraft', 'Gemeinsame Kraft', 'coop', 0, 2, 'power:soul',
    'Solange euer Partner im Kampf höchstens 8 m entfernt ist, verursacht ihr {v} % mehr Schaden.',
    {
      maxRank: 3,
      descValues: { v: [2, 4, 6] },
      requires: [P('seelenband')],
      perRank: { triggers: [whilePartner('coop_gemeinsame_kraft', { partnerWithin: 8 }, 'Gemeinsame Kraft', 'power:soul', [add('power', 0.02)])] },
    }),
  node('wiedervereinigung', 'Wiedervereinigung', 'mechanic', 1, 2, 'teleport:soul',
    'Wart ihr im Kampf mindestens 3 s lang mehr als 10 m getrennt und findet wieder auf 4 m zusammen, entlädt sich das Band: Jeder von euch erhält 5 s lang {v} % Angriffs- und Zaubertempo und erzeugt {v2} Seelenenergie (höchstens alle 15 s).',
    {
      descValues: { v: [15], v2: [4] },
      requires: [P('seelenband')],
      atRank1: {
        triggers: [
          { id: 'coop_wiedervereinigung', on: 'onInterval', interval: 0.5, effects: [{ op: 'script', id: 'coop_reunion', args: { apartDist: 10, apartTime: 3, nearDist: 4, haste: 0.15, duration: 5, soulEnergy: 4, icd: 15 } }] },
        ],
      },
    }),
  node('ruecken_an_ruecken', 'Rücken an Rücken', 'coop', 2, 2, 'armor_up:soul',
    'Solange euer Partner im Kampf höchstens 5 m entfernt ist, erleidet ihr {v} % weniger Schaden.',
    {
      maxRank: 3,
      descValues: { v: [2, 4, 6] },
      requires: [P('seelenband')],
      perRank: { triggers: [whilePartner('coop_ruecken_an_ruecken', { partnerWithin: 5 }, 'Rücken an Rücken', 'armor_up:soul', [more('damageTaken', -0.02)])] },
    }),
  node('schulterschluss', 'Schulterschluss', 'branch', 0, 3, 'sword_shield:holy',
    'Haltung der Nähe: Solange euer Partner im Kampf höchstens 6 m entfernt ist, erhaltet ihr {v} % kritische Trefferchance und {v2} % mehr erhaltene Heilung. Schließt „Zangenangriff“ aus.',
    {
      descValues: { v: [5], v2: [10] },
      requires: [P('gemeinsame_kraft')],
      exclusiveGroup: 'coop_band_haltung',
      atRank1: { triggers: [whilePartner('coop_schulterschluss', { partnerWithin: 6 }, 'Schulterschluss', 'sword_shield:holy', [add('critChance', 0.05), add('healTaken', 0.1)])] },
    }),
  node('zangenangriff', 'Zangenangriff', 'branch', 1, 3, 'crosshair:shadow',
    'Haltung des Abstands: Solange euer Partner im Kampf mehr als 8 m entfernt ist (oder ihr allein kämpft), verursacht ihr {v} % mehr Schaden und bewegt euch {v2} % schneller. Schließt „Schulterschluss“ aus.',
    {
      descValues: { v: [6], v2: [5] },
      requires: [P('wiedervereinigung')],
      exclusiveGroup: 'coop_band_haltung',
      atRank1: { triggers: [whilePartner('coop_zangenangriff', { partnerBeyond: 8 }, 'Zangenangriff', 'crosshair:shadow', [add('power', 0.06), add('moveSpeed', 0.05)])] },
    }),
  node('doppelte_vergeltung', 'Doppelte Vergeltung', 'synergy', 2, 3, 'slash:blood',
    'Wird einer von euch getroffen, verursacht der nächste Treffer des Partners innerhalb von 3 s {v} % mehr Schaden.',
    { descValues: { v: [30] }, requires: [P('ruecken_an_ruecken')], atRank1: { flags: ['coop_double_retaliation'] } }),
  node('deckung', 'Deckung', 'coop', 0, 4, 'armor_up:holy',
    'Wird einer von euch getroffen, während der Partner höchstens 6 m entfernt ist, erleidet der Partner 4 s lang {v} % weniger Schaden (pro Spieler höchstens alle 8 s).',
    {
      descValues: { v: [12] },
      requires: [P('schulterschluss')],
      atRank1: {
        triggers: [
          { id: 'coop_deckung', on: 'onDamaged', cond: { partnerWithin: 6 }, icd: 8, effects: [{ op: 'buff', id: 'coop_deckung', name: 'Deckung', icon: 'armor_up:holy', stats: [more('damageTaken', -0.12)], duration: 4, target: 'partner' }] },
        ],
      },
    }),
  node('kreuzfeuer', 'Kreuzfeuer', 'coop', 1, 4, 'target:shadow',
    'Eure Treffer markieren das Ziel {v} s lang, solange euer Partner mehr als 8 m entfernt ist (pro Spieler höchstens alle {v2} s). Von der Markierung profitiert ihr beide.',
    {
      descValues: { v: [5], v2: [6] },
      requires: [P('zangenangriff')],
      atRank1: { triggers: [{ id: 'coop_kreuzfeuer', on: 'onHit', cond: { partnerBeyond: 8 }, icd: 6, effects: [{ op: 'status', status: 'mark', duration: 5, target: 'target' }] }] },
    }),
  node('gemeinsame_barriere', 'Gemeinsame Barriere', 'coop', 2, 4, 'shield:soul',
    'Fällt einer von euch unter 35 % Leben, während der Partner höchstens 10 m entfernt ist, erhaltet ihr beide 6 s lang einen Schild in Höhe von {v} % eurer maximalen LP (pro Spieler höchstens alle 30 s).',
    {
      maxRank: 3,
      descValues: { v: [8, 16, 24] },
      requires: [P('doppelte_vergeltung')],
      perRank: {
        triggers: [{ id: 'coop_gemeinsame_barriere', on: 'onLowHp', cond: { hpBelow: 0.35, partnerWithin: 10 }, icd: 30, effects: [{ op: 'shield', pctMaxHp: 0.08, duration: 6, target: 'allies' }] }],
      },
    }),
  node('seelenstrang', 'Seelenstrang', 'mechanic', 1, 5, 'chain:soul',
    'Zwischen euch spannt sich ein leuchtender Seelenstrang, solange ihr höchstens 14 m voneinander entfernt seid. Gegner, die den Strang berühren, erleiden alle 0,5 s von jedem von euch {v} % Angriffsschaden als Seelenschaden.',
    {
      descValues: { v: [15] },
      requires: [P('deckung'), P('kreuzfeuer'), P('gemeinsame_barriere')],
      requiresAny: true,
      atRank1: { flags: ['coop_tether'] },
    }),
  node('unzerbrechliches_band', 'Unzerbrechliches Band', 'keystone', 1, 6, 'chain:legendary',
    'Der Seelenstrang reicht {v} m weiter und verwurzelt Gegner, die ihn berühren, 1 s lang (pro Gegner höchstens alle 6 s). Solange der Strang besteht, erleidet ihr im Kampf {v2} % weniger Schaden.',
    {
      cost: 3,
      requiredPoints: 14,
      descValues: { v: [6], v2: [6] },
      requires: [P('seelenstrang')],
      atRank1: {
        flags: ['coop_tether_range_+6', 'coop_tether_root'],
        // 20 m = tether range 14 m + 6 m of this node
        triggers: [whilePartner('coop_unzerbrechliches_band', { partnerWithin: 20 }, 'Unzerbrechliches Band', 'chain:legendary', [more('damageTaken', -0.06)])],
      },
    }),
];

// ─────────────────────────────────────────────────────────────────────────────
// Opfer (x 3–5): revive, downed state, hp sharing, last stand
// ─────────────────────────────────────────────────────────────────────────────
const opfer: TalentNode[] = [
  node('helfende_hand', 'Helfende Hand', 'passive', 4, 1, 'hand:holy',
    'Ihr belebt euren Partner {v} % schneller wieder.',
    { maxRank: 3, descValues: { v: [15, 30, 45] }, requires: [P('seelenpakt')], perRank: { stats: [add('reviveSpeed', 0.15)] } }),
  node('geteilte_heilung', 'Geteilte Heilung', 'coop', 3, 2, 'heal:soul',
    '{v} % aller Heilung, die einer von euch erhält, fließt zusätzlich dem Partner zu, wenn er höchstens 8 m entfernt ist. Übertragene Heilung wird nicht erneut geteilt.',
    { descValues: { v: [30] }, requires: [P('helfende_hand')], atRank1: { flags: ['coop_shared_heal_30'] } }),
  node('letzter_atemzug', 'Letzter Atemzug', 'mechanic', 4, 2, 'heart_broken:soul',
    'Kampfunfähig könnt ihr weiter euren Grundangriff einsetzen (mit {v} % Schaden). Tötet ihr dabei einen Gegner, rafft ihr euch mit {v2} % eurer maximalen LP selbst wieder auf – einmal pro Raum, ohne Seelenfunken, und nur solange euer Partner noch steht.',
    { descValues: { v: [50], v2: [20] }, requires: [P('helfende_hand')], atRank1: { flags: ['coop_last_stand'] } }),
  node('schutzinstinkt', 'Schutzinstinkt', 'coop', 5, 2, 'roar:blood',
    'Wird euer Partner kampfunfähig, erleidet ihr 8 s lang {v} % weniger Schaden und bewegt euch {v2} % schneller.',
    {
      maxRank: 2,
      descValues: { v: [10, 20], v2: [10, 20] },
      requires: [P('helfende_hand')],
      perRank: {
        triggers: [
          { id: 'coop_schutzinstinkt', on: 'onAllyDowned', effects: [{ op: 'buff', id: 'coop_schutzinstinkt', name: 'Schutzinstinkt', icon: 'roar:blood', stats: [more('damageTaken', -0.1), add('moveSpeed', 0.1)], duration: 8, target: 'self' }] },
        ],
      },
    }),
  node('lebensbund', 'Lebensbund', 'coop', 3, 3, 'heart:soul',
    'Solange ihr im Kampf höchstens 8 m voneinander entfernt seid, heilt jeder von euch alle 5 s den Verwundeteren um {v} % seiner maximalen LP.',
    {
      maxRank: 2,
      descValues: { v: [1, 2] },
      requires: [P('geteilte_heilung')],
      perRank: { triggers: [{ id: 'coop_lebensbund', on: 'onInterval', interval: 5, cond: { partnerWithin: 8 }, effects: [{ op: 'heal', pctMaxHp: 0.01, target: 'lowestAlly' }] }] },
    }),
  node('seelenfunke', 'Funke der Hoffnung', 'coop', 4, 3, 'ember:soul',
    'Ihr beginnt jede Expedition mit {v} zusätzlichen Seelenfunken für Wiederbelebungen.',
    { cost: 2, descValues: { v: [1] }, requires: [P('letzter_atemzug')], atRank1: { flags: ['revive_token_+1'] } }),
  node('zaeher_lebenswille', 'Zäher Lebenswille', 'mechanic', 5, 3, 'hourglass:blood',
    'Kampfunfähig blutet ihr {v} s später aus und kriecht 50 % schneller. Solange euer Partner kampfunfähig ist, regeneriert ihr im Kampf pro Sekunde {v2} % eurer maximalen LP.',
    {
      maxRank: 2,
      descValues: { v: [5, 10], v2: [1, 2] },
      requires: [P('schutzinstinkt')],
      perRank: {
        flags: ['bleedout_time_+5'],
        triggers: [{ id: 'coop_zaeher_lebenswille', on: 'onInterval', interval: 1, cond: { partnerDowned: true }, effects: [{ op: 'heal', pctMaxHp: 0.01, target: 'self' }] }],
      },
      atRank1: { flags: ['downed_crawl_speed_+50'] },
    }),
  node('maertyrer', 'Märtyrer', 'branch', 3, 4, 'cross:blood',
    'Schwur des Schutzes: Solange ihr höchstens 10 m voneinander entfernt seid, werden {v} % des Schadens, den der Verwundetere von euch erleidet, auf den Partner umgeleitet und dabei halbiert. Umgeleiteter Schaden kann nicht töten. Schließt „Phönixpakt“ aus.',
    { descValues: { v: [20] }, requires: [P('lebensbund')], exclusiveGroup: 'coop_opfer_schwur', atRank1: { flags: ['coop_damage_share_20'] } }),
  node('phoenixpakt', 'Phönixpakt', 'branch', 4, 4, 'revive:fire',
    'Schwur der Wiederkehr: Wiederbelebte kehren mit {v} Prozentpunkten mehr Leben zurück. Nach jeder Wiederbelebung erhaltet ihr beide 6 s lang einen Schild in Höhe von 15 % eurer maximalen LP und verursacht 8 s lang {v2} % mehr Schaden. Schließt „Märtyrer“ aus.',
    {
      descValues: { v: [30], v2: [15] },
      requires: [P('seelenfunke')],
      exclusiveGroup: 'coop_opfer_schwur',
      atRank1: {
        // three counts of the shared counter flag = +30 percentage points
        flags: ['revive_hp_+10', 'revive_hp_+10', 'revive_hp_+10'],
        triggers: [
          {
            id: 'coop_phoenixpakt',
            on: 'onRevive',
            effects: [
              { op: 'shield', pctMaxHp: 0.15, duration: 6, target: 'self' },
              { op: 'buff', id: 'coop_phoenixpakt', name: 'Phönixpakt', icon: 'revive:fire', stats: [add('power', 0.15)], duration: 8, target: 'self' },
            ],
          },
        ],
      },
    }),
  node('seelenuebertragung', 'Seelenübertragung', 'active', 5, 4, 'essence:blood',
    'Schaltet den Seelenakt „Seelenübertragung“ frei: Opfert eigene Lebenspunkte für euren Partner – und holt ihn selbst ohne Seelenfunken aus der Kampfunfähigkeit zurück.',
    { cost: 2, requires: [P('zaeher_lebenswille')], atRank1: { flags: ['soulact_unlock_seelenuebertragung'] } }),
  node('auferstehungswelle', 'Auferstehungswelle', 'coop', 4, 5, 'frost_nova:soul',
    'Wird euer Partner kampfunfähig, und bei jeder Wiederbelebung, entfesselt ihr eine Seelenwelle: {v} % Angriffsschaden als Seelenschaden und {v2} s Betäubung für alle Gegner im Umkreis von 6 m.',
    {
      descValues: { v: [150], v2: [1.5] },
      requires: [P('maertyrer'), P('phoenixpakt')],
      requiresAny: true,
      atRank1: {
        triggers: [
          { id: 'coop_auferstehungswelle_fall', on: 'onAllyDowned', effects: SOUL_WAVE },
          { id: 'coop_auferstehungswelle_rueckkehr', on: 'onRevive', effects: SOUL_WAVE },
        ],
      },
    }),
  node('seelenbruecke', 'Seelenbrücke', 'mod', 5, 5, 'link:blood',
    '„Seelenübertragung“ opfert nur halb so viele Lebenspunkte, und der Empfänger erhält 5 s lang einen Schild in Höhe von {v} % seiner maximalen LP.',
    { descValues: { v: [15] }, requires: [P('seelenuebertragung')], atRank1: { flags: ['soulact_seelenuebertragung_lifebond'] } }),
  node('lebenspfand', 'Lebenspfand', 'keystone', 4, 6, 'heart:legendary',
    'Erleidet einer von euch tödlichen Schaden, während der Partner über 50 % Leben hat, opfert der Partner automatisch {v} % seiner maximalen LP und der Getroffene überlebt mit {v} % seiner eigenen (höchstens alle 60 s). Dafür sinken eure maximalen LP um {v2} %.',
    {
      cost: 3,
      requiredPoints: 14,
      descValues: { v: [30], v2: [6] },
      requires: [P('auferstehungswelle'), P('seelenbruecke')],
      requiresAny: true,
      atRank1: { flags: ['coop_life_pledge'], stats: [inc('maxHp', -0.06)] },
    }),
];

// ─────────────────────────────────────────────────────────────────────────────
// Einklang (x 6–8): synergies, soul energy economy, soul acts
// ─────────────────────────────────────────────────────────────────────────────
const einklang: TalentNode[] = [
  node('seelenresonanz', 'Seelenresonanz', 'coop', 7, 1, 'spiral:soul',
    'Das Resonanzfenster ist {v} s länger, und jeder Seelenakt gewährt dem Auslöser {v2} Ultimate-Ladung. Allein unterwegs löst ein Seelenakt bei voller Seelenenergie automatisch Resonanz aus und verbraucht dabei die gesamte Energie.',
    {
      maxRank: 2,
      descValues: { v: [1, 2], v2: [3, 6] },
      requires: [P('seelenpakt')],
      perRank: {
        flags: ['resonance_window_+1'],
        triggers: [{ id: 'coop_seelenresonanz', on: 'onSoulAct', effects: [{ op: 'ultCharge', amount: 3, target: 'self' }] }],
      },
      atRank1: { flags: ['resonance_solo_full_energy'] },
    }),
  node('seelenlese', 'Seelenlese', 'coop', 6, 2, 'orb:soul',
    'Jeder Elite-Kill erzeugt {v} zusätzliche Seelenenergie, jede eingesammelte Lebens- oder Seelenkugel {v2}.',
    {
      maxRank: 3,
      descValues: { v: [4, 8, 12], v2: [1, 2, 3] },
      requires: [P('seelenresonanz')],
      perRank: {
        triggers: [
          { id: 'coop_seelenlese_elite', on: 'onEliteKill', effects: [{ op: 'soulEnergy', amount: 4 }] },
          { id: 'coop_seelenlese_kugel', on: 'onPickup', effects: [{ op: 'soulEnergy', amount: 1 }] },
        ],
      },
    }),
  node('seelenbarriere', 'Seelenbarriere', 'active', 7, 2, 'barrier:soul',
    'Schaltet den Seelenakt „Seelenbarriere“ frei: Seelenenergie formt eine schützende Barriere.',
    { cost: 2, requires: [P('seelenresonanz')], atRank1: { flags: ['soulact_unlock_seelenbarriere'] } }),
  node('sogwirkung', 'Sogwirkung', 'mod', 8, 2, 'spiral:void',
    '„Seelenstoß“ zieht Gegner im Umkreis von 8 m zunächst {v} m zu euch heran, bevor die Stoßwelle sie trifft, und verlangsamt Getroffene 2 s lang.',
    { descValues: { v: [4] }, requires: [P('seelenresonanz')], atRank1: { flags: ['soulact_seelenstoss_pull'] } }),
  node('elementarer_einklang', 'Elementarer Einklang', 'synergy', 6, 3, 'star:arcane',
    'Jede Synergie erzeugt pro Beteiligtem {v} zusätzliche Seelenenergie und erhöht dessen Schaden 5 s lang um {v2} %.',
    {
      maxRank: 3,
      descValues: { v: [1, 2, 3], v2: [2, 4, 6] },
      requires: [P('seelenlese')],
      perRank: {
        triggers: [
          {
            id: 'coop_elementarer_einklang',
            on: 'onSynergy',
            effects: [
              { op: 'soulEnergy', amount: 1 },
              { op: 'buff', id: 'coop_elementarer_einklang', name: 'Elementarer Einklang', icon: 'star:arcane', stats: [add('power', 0.02)], duration: 5, target: 'self' },
            ],
          },
        ],
      },
    }),
  node('synchronschlag', 'Synchronschlag', 'active', 7, 3, 'slash:soul',
    'Schaltet den Seelenakt „Synchronschlag“ frei: ein gebündelter Seelenhieb gegen euer Ziel.',
    { cost: 2, requires: [P('seelenbarriere')], atRank1: { flags: ['soulact_unlock_synchronschlag'] } }),
  node('laeuternde_barriere', 'Läuternde Barriere', 'mod', 8, 3, 'halo:holy',
    '„Seelenbarriere“ entfernt zusätzlich alle negativen Effekte und macht {v} s lang immun gegen Kontrolleffekte.',
    { descValues: { v: [2] }, requires: [P('seelenbarriere')], atRank1: { flags: ['soulact_seelenbarriere_cleanse'] } }),
  node('synchronisierte_vernichtung', 'Synchronisierte Vernichtung', 'synergy', 6, 4, 'explosion:soul',
    'Treffen beide Spieler denselben Gegner innerhalb von 1 s, detoniert er: {v} % Angriffsschaden als Seelenschaden im Umkreis von 3 m (pro Gegner höchstens alle 5 s). Allein genügen zwei verschiedene Fähigkeiten innerhalb von 1 s – mit halber Stärke.',
    { descValues: { v: [100] }, requires: [P('elementarer_einklang')], atRank1: { flags: ['coop_sync_kill'] } }),
  node('doppelte_explosion', 'Doppelte Explosion', 'active', 7, 4, 'explosion:fire',
    'Schaltet den Seelenakt „Doppelte Explosion“ frei: eine verheerende Seelendetonation.',
    { cost: 2, requires: [P('synchronschlag')], atRank1: { flags: ['soulact_unlock_doppelte_explosion'] } }),
  node('gezeichnete_beute', 'Gezeichnete Beute', 'mod', 8, 4, 'target:soul',
    '„Synchronschlag“ markiert getroffene Gegner {v} s lang und erstattet {v2} Seelenenergie, wenn er mindestens einen Gegner tötet.',
    { descValues: { v: [6], v2: [15] }, requires: [P('synchronschlag')], atRank1: { flags: ['soulact_synchronschlag_mark'] } }),
  node('kettenreaktion', 'Kettenreaktion', 'synergy', 6, 5, 'chain_lightning:arcane',
    'Jede Synergie verkürzt die laufenden Abklingzeiten der Fähigkeiten aller Beteiligten um {v} s (pro Spieler höchstens alle 4 s).',
    {
      maxRank: 2,
      descValues: { v: [1, 2] },
      requires: [P('synchronisierte_vernichtung')],
      perRank: { triggers: [{ id: 'coop_kettenreaktion', on: 'onSynergy', icd: 4, effects: [{ op: 'cooldown', seconds: 1 }] }] },
    }),
  node('seelenkelch', 'Seelenkelch', 'coop', 7, 5, 'chalice:soul',
    'Erhöht eure maximale Seelenenergie um {v}.',
    {
      maxRank: 2,
      cost: 2,
      descValues: { v: [25, 50] },
      requires: [P('doppelte_explosion'), P('synchronisierte_vernichtung')],
      requiresAny: true,
      perRank: { flags: ['soul_energy_max_+25'] },
    }),
  node('vereinte_macht', 'Vereinte Macht', 'ultimate', 7, 6, 'eclipse:soul',
    'Schaltet den Seelenakt „Vereinte Macht“ frei: Eure Seelen verschmelzen für einen Augenblick und entfesseln die volle Kraft des Pakts.',
    {
      cost: 3,
      requiredPoints: 16,
      requires: [P('kettenreaktion'), P('seelenkelch')],
      requiresAny: true,
      atRank1: { flags: ['soulact_unlock_vereinte_macht'] },
    }),
];

// ─────────────────────────────────────────────────────────────────────────────
// Final capstone: combined ultimates
// ─────────────────────────────────────────────────────────────────────────────
const capstone: TalentNode[] = [
  node('verschmolzene_seelen', 'Verschmolzene Seelen', 'keystone', 4, 7, 'duo:legendary',
    'Setzt einer von euch sein Ultimate ein, während der Partner höchstens 12 m entfernt ist, erhält dieser {v} Ultimate-Ladung. Zünden beide ihre Ultimates innerhalb von 3 s, verschmelzen sie: Bei beiden bricht eine Seelennova hervor ({v2} % Angriffsschaden im Umkreis von 6 m), ihr verursacht 8 s lang 20 % mehr Schaden und jeder erzeugt 15 Seelenenergie.',
    {
      cost: 3,
      requiredPoints: 30,
      descValues: { v: [15], v2: [400] },
      requires: [P('unzerbrechliches_band'), P('lebenspfand'), P('vereinte_macht')],
      requiresAny: true,
      atRank1: {
        triggers: [
          { id: 'coop_verschmolzene_seelen_ladung', on: 'onUltimate', cond: { partnerWithin: 12 }, effects: [{ op: 'ultCharge', amount: 15, target: 'partner' }] },
          { id: 'coop_verschmolzene_seelen_fusion', on: 'onUltimate', effects: [{ op: 'script', id: 'coop_combined_ultimate', args: { window: 3, coeff: 4, radius: 6, power: 0.2, duration: 8, soulEnergy: 15 } }] },
        ],
      },
    }),
];

export const COOP_TREE: TalentTreeDef = {
  id: 'coop',
  name: 'Pakt der zwei Seelen',
  desc: 'Der gemeinsame Paktbaum: Jede Paktstufe gewährt einen Punkt, alle Talente wirken auf beide Spieler. Band belohnt Nähe und bewussten Abstand, Opfer das Einstehen füreinander, Einklang Synergien, Seelenenergie und Seelenakte.',
  kind: 'coop',
  pool: 'coop',
  color: '#6fe3e1',
  nodes: [...root, ...band, ...opfer, ...einklang, ...capstone],
};

DB.talentTrees.add(COOP_TREE);
