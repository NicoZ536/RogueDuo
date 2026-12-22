/**
 * How long the 21 story expeditions take (docs/BALANCE.md § 7: 15 to 30 minutes for people).
 *
 * Measuring all of them takes long, so this file does nothing without
 * `EXPEDITION_REPORT=<file> npx vitest run tests/integration/expedition-length.test.ts`; it then writes one line per run
 * (`EXPEDITION_ONLY=al_exp1,vr_exp2` limits it, `EXPEDITION_TEAMS=solo|duo`, `EXPEDITION_SEEDS=101,202`).
 * What must stay true between two measurements is checked on the maps in tests/unit/sim/expedition/length.test.ts.
 *
 * The heroes have the level of the expedition, one rare piece per slot and all talent points spent. They hurt enemies
 * exactly like a player, but do not die: a lost run says nothing about the length. A finale the bots cannot solve
 * within eight minutes ends there and is marked.
 */
import { appendFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DB } from '../../src/data/registry';
import { LOOT, buildLoadout, generateItem, toCampaignView } from '../../src/meta';
import type { ClassId, ItemKind, RegionId } from '../../src/shared/ids';
import { Rng } from '../../src/shared/rng';
import { GameSimImpl } from '../../src/sim';
import { killActor } from '../../src/sim/combat/damage';
import type { SimEvent } from '../../src/sim/api';
import { DECENT, Hero, PlayerBots } from './campaign-kit';

const FILE = process.env.EXPEDITION_REPORT;
const ONLY = (process.env.EXPEDITION_ONLY ?? '').split(',').filter(Boolean);
const SEEDS = (process.env.EXPEDITION_SEEDS ?? '101').split(',').map(Number);
const TEAMS: ClassId[][] = { solo: [['vernichter']], duo: [['vernichter', 'arkanistin']] }[process.env.EXPEDITION_TEAMS ?? 'solo'] as ClassId[][];
const KINDS: ItemKind[] = ['weapon', 'helm', 'armor', 'gloves', 'boots', 'amulet', 'ring', 'ring'];
const FINALE_LIMIT = 480;

function hero(classId: ClassId, level: number, seed: number, flags: readonly string[]): Hero {
  const h = new Hero(classId);
  const ch = h.profile.characters[classId]!;
  ch.level = level;
  const rng = new Rng(seed);
  for (const kind of KINDS) h.profile.inventory.push(generateItem(rng, { classId, ilvl: level, rarity: 'rare', kind }));
  for (const f of flags) if (!h.profile.campaign.flags.includes(f)) h.profile.campaign.flags.push(f);
  h.prepare();
  return h;
}

/** Everything told before this expedition. */
function flagsBefore(id: string): string[] {
  const out: string[] = [];
  for (const r of DB.regions.all().slice().sort((a, b) => a.levels[0] - b.levels[0]))
    for (const e of r.expeditions) {
      if (e.id === id) return out;
      out.push(e.completeFlag);
    }
  return out;
}

describe('length of the story expeditions', () => {
  if (!FILE) {
    it('is only measured on demand (EXPEDITION_REPORT)', () => expect(DB.regions.all().flatMap((r) => r.expeditions).length).toBe(21));
    return;
  }
  if (!DB.modifiers.has('t_undying')) {
    DB.modifiers.add({ id: 't_undying', name: 'Unsterblich', desc: 'Messung.', icon: 'heal', risk: 0, playerBundle: { stats: [{ stat: 'maxHp', op: 'more', value: 40 }, { stat: 'hpRegen', op: 'add', value: 3000 }] } });
  }
  for (const region of DB.regions.all())
    for (const exp of region.expeditions) {
      if (ONLY.length > 0 && !ONLY.includes(exp.id)) continue;
      for (const team of TEAMS)
        for (const seed of SEEDS)
          it(`${exp.id} ${team.join('+')} seed ${seed}`, () => {
            const before = flagsBefore(exp.id);
            const heroes = team.map((c, i) => hero(c, exp.enemyLevel, seed + i, before));
            const sim = new GameSimImpl({ seed, players: heroes.map((h) => buildLoadout(h.profile, h.classId)), campaign: toCampaignView(heroes[0].profile.campaign), loot: LOOT });
            sim.startExpedition({ regionId: region.id as RegionId, expeditionId: exp.id, difficulty: 'wanderer', modifiers: ['t_undying'], seed, ngPlus: false });
            const bots = new PlayerBots(sim, { patient: true, door: (_s, choices) => (seed + sim.run.expedition!.roomIndex) % choices.length });
            bots.skill = DECENT;
            const end: { summary: Extract<SimEvent, { t: 'runEnd' }>['summary'] | null } = { summary: null };
            bots.onEvent = (e) => {
              if (e.t === 'runEnd') end.summary = e.summary;
            };
            let capped = false;
            bots.run(
              () => {
                const last = bots.rooms[bots.rooms.length - 1];
                if (last && last.fight > (last.type === 'boss' || last.type === 'miniboss' ? FINALE_LIMIT : 300) && bots.tick % 60 === 0) {
                  capped = true;
                  for (const a of sim.world.actors) if (a.alive && a.enemyDef) killActor(sim.world, a, null);
                }
                return end.summary !== null;
              },
              60 * 60,
              `the end of ${exp.id}`,
            );
            const rooms = bots.rooms.map((r) => `${r.type}:${Math.round(r.seconds)}`).join(' ');
            const fight = bots.rooms.reduce((s, r) => s + r.fight, 0) / 60;
            appendFileSync(FILE, `${exp.id} ${team.length === 1 ? 'solo' : 'duo'} s${seed} layers ${exp.layers} ${(end.summary!.duration / 60).toFixed(1)} min, fight ${fight.toFixed(1)}, ${capped ? 'CAPPED' : 'ok'}, gave up ${bots.gaveUp.length} | ${rooms}\n`);
            expect(end.summary!.success).toBe(true);
          }, 1_800_000);
    }
});
