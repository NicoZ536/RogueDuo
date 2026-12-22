/**
 * HARNESS ONLY — beats for the HUD's signals (floating texts, locks, cold, room threats, elite affixes, finds, signs):
 * `?hud=fight&stage=denied,cold`. They set the same fields and send the same events as the simulation.
 */
import { DB } from '@/data/registry';
import { EntFlag, EntKind, PickupKind, Slot, type BuffHud, type SimEvent } from '@/sim/api';
import type { HudMockGame } from './mockGame';

type FloatStyle = Extract<SimEvent, { t: 'float' }>['style'];
const buff = (id: string, name: string, icon: string, t: number, debuff: boolean, stacks = 1): BuffHud => ({ id, name, icon, t, stacks, debuff });

/** Many effects at once, the dangerous ones last (that is how the simulation orders them). */
export const CROWDED_BUFFS: readonly BuffHud[] = [
  buff('burn', 'Brennen', 'flame:fire', 4, true, 2),
  buff('haste', 'Eile', 'speed:lightning', 7, false),
  buff('might', 'Macht', 'power:gold', 9, false),
  buff('fortify', 'Bollwerk', 'armor_up', 5, false),
  buff('blutrausch', 'Blutrausch', 'rage:blood', -1, false, 4),
  buff('pa_banner', 'Banner', 'banner:holy', 12, false),
  buff('regen', 'Regeneration', 'regen:nature', 6, false),
  buff('thorns', 'Dornen', 'thorn:nature', 8, false),
  buff('hz_darkness', 'Finsternis', 'eye:shadow', 3, true),
  buff('vw_versunken', 'Versunken', 'grab:gold', 5, true),
];

export const SIGNALS: Record<string, (g: HudMockGame) => void> = {
  floats(g) {
    const { x, y } = g.me;
    const all: [string, number, number, FloatStyle][] = [
      ['Taumelt!', 4.6, -1.5, 'good'],
      ['Erhebt sich erneut!', -4.4, -1.2, 'bad'],
      ['Seelenecho', 5.2, 2, 'synergy'],
      ['Klinge', -5.5, 2, 'info'],
      ['Versunken – Dash!', 0, 0, 'bad'],
      ['Schlüssel fehlt', 0, 0, 'bad'],
    ];
    for (const [text, dx, dy, style] of all) g.emit({ t: 'float', text, x: x + dx, y: y + dy, style });
    g.emit({ t: 'miss', target: 11, x: x + 2.6, y: y + 2.4, reason: 'immune' });
    g.emit({ t: 'miss', target: 12, x: x - 2.8, y: y + 2.6, reason: 'block' });
  },
  denied_skill(g) {
    const s = g.hud.slots[Slot.Skill2]!;
    s.locked = 8;
    s.usable = false;
    g.emit({ t: 'denied', player: g.localPlayer, kind: 'skill', id: s.ability, slot: Slot.Skill2, dur: 8 });
    g.emit({ t: 'float', text: `Vergessen: ${DB.abilities.find(s.ability)?.name ?? ''}`, x: g.me.x, y: g.me.y, style: 'bad' });
  },
  denied_soul(g) {
    g.hud.soulActLock = 5;
    g.hud.soulActUsable = false;
    g.emit({ t: 'denied', player: g.localPlayer, kind: 'soulAct', id: 'seelenstoss', dur: 5 });
  },
  denied_boon(g) {
    const id = DB.boons.all()[0]?.id ?? '';
    g.hud.boonStruck = id;
    g.hud.boonStruckT = 12;
    g.emit({ t: 'denied', player: g.localPlayer, kind: 'boon', id, dur: 12 });
  },
  crowd(g) {
    g.hud.buffs = CROWDED_BUFFS.map((b) => ({ ...b }));
  },
  cold(g) {
    g.hud.buffs = [...g.hud.buffs, buff('fk_cold', 'Kälte', 'snowflake:frost', -1, true, 60)];
    setTimeout(() => (g.hud.buffs[g.hud.buffs.length - 1]!.stacks = 85), 150);
  },
  cold_fire(g) {
    g.hud.buffs = [...g.hud.buffs, buff('fk_cold', 'Kälte', 'snowflake:frost', -1, true, 60)];
    setTimeout(() => (g.hud.buffs[g.hud.buffs.length - 1]!.stacks = 35), 150);
  },
  partner(g) {
    const p = g.partnerHud;
    if (!p) return;
    p.debuffs = [buff('freeze', 'Eingefroren', 'snowflake:frost', 2, true), buff('fk_cold', 'Kälte', 'snowflake:frost', -1, true, 70)];
    p.locked = 6;
    p.boonStruck = DB.boons.all()[1]?.id;
    p.boonStruckT = 9;
    g.emit({ t: 'denied', player: 1 - g.localPlayer, kind: 'skill', id: '', slot: 1, dur: 6 });
  },
  eclipse(g) {
    g.emit({ t: 'env', change: 'eclipse_warn' });
    g.emit({ t: 'telegraph', id: 901, shape: { k: 'ring', r: 12, inner: 11 }, x: 12, y: 9, dir: 0, dur: 9, hostile: true, style: 'hazard' });
  },
  gravity(g) {
    g.emit({ t: 'env', change: 'ab_gravity_warn' });
    g.emit({ t: 'vfx', fx: 'ab_gravity_arrow', x: 12, y: 9, dir: Math.PI * 0.75, scale: 8, dur: 9 });
  },
  storm(g) {
    g.emit({ t: 'vfx', fx: 'wind_warn_sand', x: 12, y: 9, dir: 0, scale: 8, dur: 9 });
    g.emit({ t: 'env', change: 'vw_storm_on' });
  },
  traps(g) {
    g.emit({ t: 'env', change: 'vw_traps_off' });
  },
  charge(g) {
    g.emit({ t: 'env', change: 'lk_flut' });
    g.emit({ t: 'env', change: 'lk_blitz_warn', dur: 9 });
  },
  tide(g) {
    g.emit({ t: 'env', change: 'lk_flut' });
  },
  bond(g) {
    g.emit({ t: 'env', change: 'bond_near', dur: 9 });
  },
  elite(g) {
    const e = g.enemies[0];
    if (!e) return;
    const bit = (id: string): number => (DB.eliteAffixes.has(id) ? 1 << DB.eliteAffixes.index(id) : 0);
    e.extra = bit('seelengebunden') | bit('spiegelnd') || 3;
    e.flags |= EntFlag.Elite;
  },
  stagger(g) {
    if (!g.run.boss) return;
    g.run.boss.stagger = 0.65;
    g.run.rev++;
    g.emit({ t: 'stagger', ent: g.run.boss.ent, state: 'fill', value: 0.65 });
  },
  open(g) {
    if (!g.run.boss) return;
    g.run.boss.stagger = 1;
    g.run.boss.open = true;
    g.run.rev++;
    g.emit({ t: 'stagger', ent: g.run.boss.ent, state: 'break', value: 1, dur: 6 });
  },
  finds(g) {
    g.run.revealSecrets = true;
    const def = (kind: string): number => {
      const d = DB.interactables.all().find((i) => i.kind === kind);
      return d ? DB.interactables.index(d.id) : 0;
    };
    g.place(EntKind.Interactable, def('chest'), 30, 3);
    g.place(EntKind.Interactable, def('secret_wall'), 14, 4.5);
    g.place(EntKind.Pickup, PickupKind.HealthOrb, -6, 11);
    g.place(EntKind.Pickup, PickupKind.SoulOrb, 10, 24);
  },
  emotes(g) {
    g.emit({ t: 'emote', player: g.localPlayer, id: 0 });
    g.emit({ t: 'emote', player: 1 - g.localPlayer, id: 2 });
    g.emit({ t: 'ping', player: 1 - g.localPlayer, x: g.me.x + 4, y: g.me.y - 1.5 });
  },
};
