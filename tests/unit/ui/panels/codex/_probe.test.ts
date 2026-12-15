import { it } from 'vitest';
import '@/data';
import { DB, isBossDef } from '@/data/registry';

const AREAS = ['fluesterwald', 'aschelande', 'versunkenes_reich', 'frostkrone', 'vergessene_wueste', 'abgrund', 'finsternis'];
it('probe', async () => {
  for (const a of AREAS) {
    for (const kind of ['enemies', 'world']) {
      try { await import(`../../../../../src/data/content/${kind}/${a}/index.ts`); } catch (e) { console.log('FAIL', kind, a, String(e).slice(0, 200)); }
    }
  }
  const out: Record<string, number> = {};
  for (const k of Object.keys(DB) as (keyof typeof DB)[]) out[k] = DB[k].size;
  console.log(JSON.stringify(out));
  console.log('regions', DB.regions.all().map((r) => `${r.id}:${r.enemies.length}e/${r.minibosses.length}mb/${r.boss}/${r.hazards.length}hz/${r.materials.join(',')}/${r.icon}/${r.color}`).join('\n'));
  console.log('bosses', DB.enemies.all().filter(isBossDef).map((b) => `${b.id}|${b.name}|${b.title}|${b.trophy}|${b.category}|${b.region}`).join('\n'));
  console.log('cats', JSON.stringify(DB.enemies.all().reduce((m, e) => ((m[e.category] = (m[e.category] ?? 0) + 1), m), {} as Record<string, number>)));
  console.log('enemy regions', JSON.stringify(DB.enemies.all().reduce((m, e) => ((m[e.region] = (m[e.region] ?? 0) + 1), m), {} as Record<string, number>)));
  console.log('lore cats', JSON.stringify(DB.lore.all().reduce((m, e) => ((m[e.category + '/' + (e.region ?? '-') + (e.ngPlus ? '/ng' : '')] = (m[e.category + '/' + (e.region ?? '-') + (e.ngPlus ? '/ng' : '')] ?? 0) + 1), m), {} as Record<string, number>)));
  console.log('lore voice', DB.lore.all().filter((l) => l.voice).length, 'unlockFlag', DB.lore.all().filter((l) => l.unlockFlag).length);
  console.log('cutscenes codex', DB.cutscenes.all().filter((c) => c.codex).map((c) => c.id + '|' + c.name).join('\n'));
  console.log('cosmetics', DB.cosmetics.all().map((c) => `${c.id}|${c.kind}|${c.name}|${c.value}|${c.unlockDesc}`).join('\n'));
  console.log('ach', DB.achievements.all().map((c) => `${c.id}|${c.name}|${c.icon}|${c.objective.t}|${c.hidden ? 'h' : ''}|${c.trophy ? 't' : ''}|${JSON.stringify(c.reward ?? null)}`).join('\n'));
  console.log('bounties', DB.quests.all().filter((q) => q.kind === 'bounty').map((q) => `${q.id}|${q.name}|${q.region}|${q.repeatable}|${q.requiresFlag}|${JSON.stringify(q.objectives)}|${JSON.stringify(q.rewards)}`).join('\n'));
  console.log('hazards', DB.hazards.all().slice(0, 5).map((x) => JSON.stringify(x)).join('\n'));
  console.log('diffs', DB.difficulties.all().map((d) => `${d.id}|${d.order}|${d.name}|${d.color}|${d.ngPlus}`).join('\n'));
  console.log('npcs', ['npc_selma', 'npc_fenn', 'npc_reva'].map((id) => JSON.stringify({ ...DB.npcs.find(id), dialogs: undefined })).join('\n'));
});
