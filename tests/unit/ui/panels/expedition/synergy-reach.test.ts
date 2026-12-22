/**
 * Synergy codex against the content and the engine: every synergy can be triggered by at least one pair of classes,
 * its hint names real abilities / talents, and what the codex promises for talent-converted abilities really fires.
 */
import { describe, expect, it } from 'vitest';
import '@/data';
import { DB } from '@/data/registry';
import { CLASS_IDS, type ClassId } from '@/shared/ids';
import { Slot, type SimEvent } from '@/sim/api';
import { applyStatusId, refreshStats } from '@/sim/combat/status';
import type { Actor } from '@/sim/core/entities';
import { S } from '@/sim/core/stats';
import { spawnZone } from '@/sim/abilities/zones';
import type { GameSimImpl } from '@/sim';
import { classCaps, synergyCodex, synergyHalves, type SynergyAvailability } from '@/ui/panels/expedition/coop/model';
import { drain, loadout, mkLab, place, stepSec, target } from '../../../sim/helpers';

const CLASS_NAME = new Map<string, ClassId>([['Vernichter', 'vernichter'], ['Schatten', 'schatten'], ['Druidin', 'druidin'], ['Arkanistin', 'arkanistin'], ['Paladin', 'paladin'], ['Nekromant', 'nekromant']]);
const availability = (id: string, a: ClassId, b: ClassId | null): SynergyAvailability => synergyCodex([a, b]).find((e) => e.def.id === id)!.availability;

/** 'Druidin: Sturmböe, Giftsporen · Paladin' → [class, names] per class named in one half of a hint. */
function named(half: string): [ClassId, string[]][] {
  const out: [ClassId, string[]][] = [];
  for (const group of [...half.matchAll(/\(([^)]*)\)/g)].map((m) => m[1] as string)) {
    for (const part of group.split(' · ')) {
      for (const [name, id] of CLASS_NAME) {
        const m = new RegExp(`(?:^|, )${name}(?:: (.+))?(?:,|$)`).exec(part);
        if (m) out.push([id, m[1] ? m[1].split(', ') : []]);
      }
    }
  }
  return out;
}

describe('synergy codex: reach', () => {
  it('every synergy is a duo synergy for at least one pair of classes its hint names', () => {
    for (const def of DB.synergies.all()) {
      const halves = def.hint.split(' + ').map(named);
      const first = (halves[0] ?? []).map(([c]) => c);
      const second = (halves[1] ?? halves[0] ?? []).map(([c]) => c);
      const pairs = first.flatMap((a) => second.map((b): [ClassId, ClassId] => [a, b]));
      expect(pairs.length, `${def.id}: the hint names classes`).toBeGreaterThan(0);
      // not only one lucky pair: every combination the hint offers has to work
      for (const [a, b] of pairs) expect(availability(def.id, a, b), `${def.id}: ${a} + ${b}`).toBe('duo');
    }
  });

  it('the hints name only abilities, talents and specialisations the class has', () => {
    for (const def of DB.synergies.all()) {
      for (const [classId, names] of def.hint.split(' + ').flatMap(named)) {
        const known = new Set<string>([
          ...DB.abilities.all().filter((a) => a.owner === classId).map((a) => a.name),
          ...DB.talentTrees.all().filter((t) => t.classId === classId).flatMap((t) => [t.name, ...t.nodes.map((n) => n.name)]),
          ...DB.classes.get(classId).specs.map((s) => s.name),
        ]);
        for (const n of names) expect(known.has(n), `${def.id}: "${n}" of ${classId}`).toBe(true);
      }
    }
  });

  it('every class can take part in at least one synergy with some partner', () => {
    for (const c of CLASS_IDS) expect(CLASS_IDS.some((p) => synergyCodex([c, p]).some((e) => e.availability === 'duo')), c).toBe(true);
  });

  it('reads tag: / dtype: flags of talents and names the talent as the source', () => {
    expect(classCaps('arkanistin').sources.get('tag:explosive')).toContain('Gewaltige Explosion');
    expect(classCaps('vernichter').sources.get('dtype:fire')).toContain('Glutwirbel');
    expect(classCaps('vernichter').sources.get('tag:fire')).toContain('Glutwirbel');
    expect(classCaps('druidin').sources.get('dtype:lightning')).toEqual(['Gewitterfront']);
    expect(classCaps('paladin').sources.get('tag:lightning')).toEqual(['Gewitterlanze']);
    expect(availability('schattenexplosion', 'arkanistin', 'schatten')).toBe('duo');
    expect(availability('feuersturm', 'vernichter', 'druidin')).toBe('duo');
    // a flag on an ability the class does not own gives nothing
    for (const c of CLASS_IDS) for (const h of DB.synergies.all().flatMap(synergyHalves)) for (const k of h.keys) if (!classCaps(c).keys.has(k)) expect(classCaps(c).sources.has(k)).toBe(false);
  });

  it('alone, an ability does not react with its own zone', () => {
    expect(availability('gewittersturm', 'druidin', null)).toBe('none');
    expect(availability('dampfexplosion', 'arkanistin', null)).toBe('solo');
  });
});

// ── the same claims in the simulation ────────────────────────────────────────

interface Half {
  classId: ClassId;
  skill?: string;
  talents?: Record<string, number>;
}
interface Duo {
  sim: GameSimImpl;
  a: Actor;
  b: Actor;
}
function duo(...halves: Half[]): Duo {
  const sim = mkLab(
    halves.map((h) => {
      const base = loadout(h.classId, { level: 30, talents: h.talents ?? {} });
      if (h.skill) base.skills = [h.skill, ...base.skills.filter((s) => s !== h.skill).slice(0, 2)] as [string, string, string];
      return base;
    }),
  );
  halves.forEach((_, i) => {
    const p = place(sim, i, 6, 8 + i * 2, 0);
    p.base.add[S.critChance] = 0;
    p.base.add[S.weaponDamage] = 100;
    refreshStats(p);
  });
  drain(sim);
  return { sim, a: sim.world.players[0]!.actor, b: (sim.world.players[1] ?? sim.world.players[0])!.actor };
}
/** Cast the first skill of a player towards (x, y) and collect the events of the next seconds. */
function cast(d: Duo, player: number, x: number, y: number, after = 1): SimEvent[] {
  const p = d.sim.world.players[player]!;
  p.resource = p.actor.stats[S.resourceMax];
  p.slots[Slot.Skill1].cd = 0;
  p.slots[Slot.Skill1].charges = p.slots[Slot.Skill1].maxCharges;
  d.sim.command(player, { c: 'cast', slot: Slot.Skill1, ax: x - p.actor.x, ay: y - p.actor.y, ground: true });
  stepSec(d.sim, after);
  return drain(d.sim);
}
const fired = (ev: SimEvent[], id: string): boolean => ev.some((e) => e.t === 'synergy' && e.id === id && e.players === 3);

const LIGHTNING: [string, Half][] = [
  ['Druidin: Gewitterfront', { classId: 'druidin', skill: 'dr_sturmboee', talents: { drn_gewitterfront: 1 } }],
  ['Paladin: Gewitterlanze', { classId: 'paladin', skill: 'pa_lichtlanze', talents: { pac_gewitterlanze: 1 } }],
];

describe('synergy codex: the engine agrees', () => {
  for (const [name, half] of LIGHTNING) {
    for (const talent of [true, false]) {
      const own = talent ? half : { ...half, talents: {} };
      it(`${name}: Kettenblitz, Splitterblitz and Gewittersturm ${talent ? 'fire' : 'do not fire without the talent'}`, () => {
        for (const [status, id] of [['chill', 'kettenblitz'], ['freeze', 'splitterblitz']] as const) {
          const d = duo(own, { classId: 'arkanistin' });
          const e = target(d.sim.world, 9, 8, 'core_dummy');
          applyStatusId(d.sim.world, e, status, 1, 5, d.b);
          expect(fired(cast(d, 0, 9, 8), id), id).toBe(talent);
        }
        const d = duo(own, { classId: 'vernichter' });
        target(d.sim.world, 9, 8, 'core_dummy');
        const zone = DB.zones.all().find((z) => z.id.startsWith('vn_wirbelsturm') && z.tags.includes('wind'))!;
        spawnZone(d.sim.world, zone, d.b, 9, 8, 3, 6);
        expect(fired(cast(d, 0, 9, 8), 'gewittersturm'), 'gewittersturm').toBe(talent);
      });
    }
  }

  it("Gewittersturm: the Druidin's own thunderstorm needs a partner's lightning", () => {
    const alone = duo(LIGHTNING[0]![1]);
    target(alone.sim.world, 9, 8, 'core_dummy');
    expect(cast(alone, 0, 9, 8, 3).some((e) => e.t === 'synergy')).toBe(false);
    const d = duo(LIGHTNING[0]![1], LIGHTNING[1]![1]);
    target(d.sim.world, 9, 8, 'core_dummy');
    cast(d, 0, 9, 8, 0.6);
    expect(fired(cast(d, 1, 10, 8), 'gewittersturm')).toBe(true);
  });

  it('Schattenexplosion: a Feuerball with Gewaltige Explosion sets off the trap of the partner', () => {
    for (const talent of [1, 0]) {
      const d = duo({ classId: 'arkanistin', skill: 'ar_feuerball', talents: talent ? { arm_fb_explosion: 1 } : {} }, { classId: 'schatten' });
      const trap = DB.zones.all().find((z) => z.tags.includes('shadow_trap') && z.tags.includes('trap'))!;
      spawnZone(d.sim.world, trap, d.b, 10, 8);
      target(d.sim.world, 11.2, 8, 'core_dummy');
      expect(fired(cast(d, 0, 11.2, 8), 'schattenexplosion'), `talent ${talent}`).toBe(talent === 1);
    }
  });

  it('Feuersturm: Glutwirbel in the wind zone of the Druidin', () => {
    for (const talent of [1, 0]) {
      const node = DB.talentTrees.all().filter((t) => t.classId === 'vernichter').flatMap((t) => t.nodes).find((n) => n.name === 'Glutwirbel')!;
      const d = duo({ classId: 'vernichter', skill: 'vn_wirbelsturm', talents: talent ? { [node.id]: 1 } : {} }, { classId: 'druidin' });
      spawnZone(d.sim.world, DB.zones.get('dr_sturmboee_zone'), d.b, 6, 8);
      expect(fired(cast(d, 0, 7, 8, 1.5), 'feuersturm'), `talent ${talent}`).toBe(talent === 1);
    }
  });

  it('Verpuffung: the spore cloud of the Druidin counts as a poison cloud', () => {
    expect(availability('verpuffung', 'druidin', 'arkanistin')).toBe('duo');
    const d = duo({ classId: 'arkanistin', skill: 'ar_feuerball' }, { classId: 'druidin' });
    spawnZone(d.sim.world, DB.zones.get('dr_giftsporen'), d.b, 10, 8);
    target(d.sim.world, 10, 8, 'core_dummy');
    expect(fired(cast(d, 0, 10, 8), 'verpuffung')).toBe(true);
  });

  it('Dampfexplosion: Meteor (fire field) and Blizzard (ice field) of two Arkanistinnen', () => {
    const d = duo({ classId: 'arkanistin', skill: 'ar_meteor' }, { classId: 'arkanistin', skill: 'ar_blizzard' });
    const ev = [...cast(d, 0, 10, 9, 1.6), ...cast(d, 1, 10, 9, 1.5)];
    expect(fired(ev, 'dampfexplosion')).toBe(true);
  });
});

describe('lightning variants', () => {
  it('Gewitterfront: gust and zone deal lightning, keep the coefficients, the wind tag and the pull', () => {
    const d = duo({ classId: 'druidin', skill: 'dr_sturmboee', talents: { drn_gewitterfront: 1, drn_orkanauge: 2 } });
    cast(d, 0, 9, 8, 0.4);
    const z = d.sim.world.zones.find((x) => x.active)!;
    const base = DB.zones.get('dr_sturmboee_zone');
    expect(z.def.id).toBe('dr_sturmboee_gewitter');
    expect(z.pull).toBeGreaterThan(0);
    expect(z.tags).toEqual(expect.arrayContaining(['wind', 'lightning']));
    const strip = (def: typeof base): unknown => [def.radius, def.duration, def.tickInterval, def.allyTick, def.enemyTick?.map((op) => ('coeff' in op ? op.coeff : op))];
    expect(strip(z.def)).toEqual(strip(base));
  });

  it('Gewitterlanze: every form deals only lightning damage and still heals the partner', () => {
    for (const form of ['pam_lanze_sonnenspeer', 'pam_lanze_prisma', 'pam_lanze_strahl', '']) {
      const d = duo({ classId: 'paladin', skill: 'pa_lichtlanze', talents: { pac_gewitterlanze: 1, ...(form ? { [form]: 1 } : {}) } }, { classId: 'arkanistin' });
      place(d.sim, 1, 8, 8);
      d.b.hp = d.b.maxHp * 0.5;
      const w = d.sim.world;
      const front = target(w, 10, 8, 'core_dummy');
      target(w, 13, 8, 'core_dummy');
      target(w, 13, 9, 'core_dummy');
      const seen = new Set<string>();
      const p = w.players[0]!;
      p.resource = p.actor.stats[S.resourceMax];
      d.sim.command(0, { c: 'cast', slot: Slot.Skill1, ax: 1, ay: 0, ground: true });
      for (let i = 0; i < 120; i++) {
        d.sim.step();
        for (const pr of w.projectiles) if (pr.active && pr.ownerPlayer === 0) seen.add(`${pr.def.id}:${pr.dtype}`);
      }
      for (const s of seen) expect(s, form).toMatch(/^pa_gewitterlanze_\w+:lightning$/);
      expect(seen.size, form).toBe(form === 'pam_lanze_strahl' ? 0 : form === 'pam_lanze_prisma' ? 2 : 1);
      expect(front.hp, form).toBeLessThan(front.maxHp);
      expect(d.b.hp, form).toBeGreaterThan(d.b.maxHp * 0.5);
      const fx = drain(d.sim).flatMap((e) => (e.t === 'vfx' ? [e.fx] : []));
      expect(fx.filter((x) => /^(cast|beam|explosion|burst|hit)_holy/.test(x)), form).toEqual([]);
    }
  });
});
