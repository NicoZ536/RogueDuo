/**
 * View models of the loadout bar, the ability picker and the saved builds. Pure functions over Profile +
 * registry; availability rules come from '@/meta'.
 */
import { DB } from '@/data/registry';
import type { AbilityDef, SoulActDef } from '@/data/types';
import { applyBuildCost, availableSkills, availableUltimates, buildLoadout, buildSlots, classTrees, nodeCost, pointsSpentInTree, toCampaignView } from '@/meta';
import type { Profile } from '@/save/schema';
import type { ClassId } from '@/shared/ids';
import { abilityTooltip } from '@/sim/build/sheet';
import { fmtDesc, fmtInt, fmtMeters, fmtNum, fmtSeconds } from '../../core/format';
import type { LoadoutSlot } from './actions';
import { grantedBy } from './preview';

export interface SlotView {
  slot: LoadoutSlot;
  /** Short caption under the icon ("1", "Ult", "Seele"). */
  caption: string;
  /** Accessible / sheet title ("Fähigkeit 1"). */
  title: string;
  id: string | null;
  name: string | null;
  icon: string | null;
  /** A newly unlocked ability is waiting for (or was put into) this slot. */
  hasNew: boolean;
}

/** Ids of everything the character can currently put into its skill / ultimate slots. */
export function availableAbilityIds(profile: Profile, classId: ClassId): Set<string> {
  const out = new Set<string>();
  for (const a of availableSkills(profile, classId)) out.add(a.id);
  for (const a of availableUltimates(profile, classId)) out.add(a.id);
  return out;
}

export function loadoutSlots(profile: Profile, classId: ClassId, fresh: ReadonlySet<string>): SlotView[] {
  const ch = profile.characters[classId];
  if (!ch) return [];
  const out: SlotView[] = [];
  // a new skill that is not slotted yet may go into any of the three slots: all of them carry the marker
  const waitingSkill = availableSkills(profile, classId).some((a) => fresh.has(a.id) && !ch.skills.includes(a.id));
  const freshUlt = availableUltimates(profile, classId).some((a) => fresh.has(a.id));
  for (let i = 0; i < 3; i++) {
    const def = DB.abilities.find(ch.skills[i]);
    out.push({ slot: { kind: 'skill', index: i }, caption: String(i + 1), title: `Fähigkeit ${i + 1}`, id: def?.id ?? null, name: def?.name ?? null, icon: def?.icon ?? null, hasNew: waitingSkill || (!!def && fresh.has(def.id)) });
  }
  const ult = DB.abilities.find(ch.ultimate);
  out.push({ slot: { kind: 'ultimate' }, caption: 'Ult', title: 'Ultimative Fähigkeit', id: ult?.id ?? null, name: ult?.name ?? null, icon: ult?.icon ?? null, hasNew: freshUlt });
  const act = DB.soulActs.find(ch.soulAct);
  out.push({ slot: { kind: 'soulAct' }, caption: 'Seele', title: 'Seelenakt', id: act?.id ?? null, name: act?.name ?? null, icon: act?.icon ?? null, hasNew: false });
  return out;
}

export interface PickOption {
  id: string;
  name: string;
  icon: string;
  /** One line under the name in the list. */
  sub: string;
  available: boolean;
  /** Why the option cannot be equipped yet. */
  lockReason: string | null;
  /** Talent that unlocks it (the picker offers to jump there). */
  lockNode: { treeId: string; nodeId: string } | null;
  /** Equipped in the slot the picker was opened for. */
  current: boolean;
  /** "Platz 2" when the skill sits in another slot (equipping swaps). */
  elsewhere: string | null;
  isNew: boolean;
}

function grantingNode(classId: ClassId, abilityId: string): { treeId: string; nodeId: string; name: string; tree: string } | null {
  const trees = [...classTrees(classId), ...DB.talentTrees.all().filter((t) => t.pool === 'character' || t.pool === 'permanent')];
  for (const tree of trees) {
    for (const node of tree.nodes) if (grantedBy(node).includes(abilityId)) return { treeId: tree.id, nodeId: node.id, name: node.name, tree: tree.name };
  }
  return null;
}

function abilitySub(a: AbilityDef, resource: string): string {
  const parts: string[] = [];
  if (a.cooldown > 0) parts.push(fmtSeconds(a.cooldown));
  if (a.cost > 0) parts.push(`${fmtInt(a.cost)} ${resource}`);
  else if (a.cost < 0) parts.push(`+${fmtInt(-a.cost)} ${resource}`);
  return parts.join(' · ') || 'Ohne Abklingzeit';
}

/** Everything the picker of a slot lists: available options first, then locked ones with their reason. */
export function pickOptions(profile: Profile, classId: ClassId, slot: LoadoutSlot, fresh: ReadonlySet<string>): PickOption[] {
  const ch = profile.characters[classId];
  const cls = DB.classes.find(classId);
  if (!ch || !cls) return [];
  const out: PickOption[] = [];

  if (slot.kind === 'soulAct') {
    const pact = profile.campaign.pact.talents;
    const coop = DB.talentTrees.all().filter((t) => t.pool === 'coop');
    for (const act of DB.soulActs.all()) {
      const available = !act.unlockNode || (pact[act.unlockNode] ?? 0) >= 1;
      let lockReason: string | null = null;
      let lockNode: PickOption['lockNode'] = null;
      if (!available) {
        for (const tree of coop) {
          const node = tree.nodes.find((n) => n.id === act.unlockNode);
          if (node) {
            lockNode = { treeId: tree.id, nodeId: node.id };
            lockReason = `Pakt-Talent „${node.name}“ benötigt`;
          }
        }
        lockReason ??= 'Muss im Pakt-Baum freigeschaltet werden';
      }
      out.push({ id: act.id, name: act.name, icon: act.icon, sub: `${fmtInt(act.cost)} Seelenenergie · ${fmtSeconds(act.cooldown)}`, available, lockReason, lockNode, current: ch.soulAct === act.id, elsewhere: null, isNew: false });
    }
  } else {
    const kind = slot.kind;
    const usable = new Set((kind === 'skill' ? availableSkills(profile, classId) : availableUltimates(profile, classId)).map((a) => a.id));
    const currentId = kind === 'skill' ? ch.skills[slot.index] : ch.ultimate;
    for (const a of DB.abilities.all()) {
      if (a.owner !== classId || a.slot !== kind) continue;
      const available = usable.has(a.id);
      let lockReason: string | null = null;
      let lockNode: PickOption['lockNode'] = null;
      if (!available) {
        const node = grantingNode(classId, a.id);
        if (a.unlockLevel !== undefined) lockReason = `Ab Stufe ${a.unlockLevel}`;
        else if (node) {
          lockReason = `Talent „${node.name}“ (${node.tree})`;
          lockNode = { treeId: node.treeId, nodeId: node.nodeId };
        } else lockReason = 'Noch nicht freigeschaltet';
      }
      const other = kind === 'skill' ? ch.skills.indexOf(a.id) : -1;
      out.push({
        id: a.id,
        name: a.name,
        icon: a.icon,
        sub: abilitySub(a, cls.resource.name),
        available,
        lockReason,
        lockNode,
        current: currentId === a.id,
        elsewhere: kind === 'skill' && other >= 0 && other !== slot.index ? `Platz ${other + 1}` : null,
        isNew: fresh.has(a.id),
      });
    }
  }
  const order = (o: PickOption): number => (o.current ? 0 : o.isNew ? 1 : o.available ? 2 : 3);
  return out.sort((a, b) => order(a) - order(b) || a.name.localeCompare(b.name, 'de'));
}

export interface PickDetail {
  title: string;
  sub: string;
  icon: string;
  desc: string;
  extra: string | null;
  stats: { label: string; value: string }[];
}

/** Tooltip of an option, resolved with the character's current talents and gear. */
export function pickDetail(profile: Profile, classId: ClassId, slot: LoadoutSlot, id: string): PickDetail | null {
  if (slot.kind === 'soulAct') {
    const act: SoulActDef | undefined = DB.soulActs.find(id);
    if (!act) return null;
    return {
      title: act.name,
      sub: 'Seelenakt',
      icon: act.icon,
      desc: act.desc,
      extra: act.resonanceDesc ? `Resonanz: ${act.resonanceDesc}` : null,
      stats: [
        { label: 'Seelenenergie', value: fmtInt(act.cost) },
        { label: 'Abklingzeit', value: fmtSeconds(act.cooldown) },
      ],
    };
  }
  const def = DB.abilities.find(id);
  const cls = DB.classes.find(classId);
  if (!def || !cls) return null;
  const tip = abilityTooltip(id, buildLoadout(profile, classId), toCampaignView(profile.campaign));
  const stats: PickDetail['stats'] = [];
  if (tip.damage > 0) stats.push({ label: 'Erwarteter Schaden', value: fmtInt(tip.damage) });
  if (tip.cooldown > 0) stats.push({ label: 'Abklingzeit', value: fmtSeconds(tip.cooldown) });
  if (tip.cost > 0) stats.push({ label: 'Kosten', value: `${fmtNum(tip.cost, 1)} ${cls.resource.name}` });
  else if (tip.cost < 0) stats.push({ label: 'Erzeugt', value: `${fmtNum(-tip.cost, 1)} ${cls.resource.name}` });
  if ((tip.params.range ?? 0) > 0) stats.push({ label: 'Reichweite', value: fmtMeters(tip.params.range as number) });
  if ((tip.params.charges ?? 0) > 1) stats.push({ label: 'Aufladungen', value: fmtInt(tip.params.charges as number) });
  if (def.slot === 'ultimate') stats.push({ label: 'Ultimate-Ladung', value: `${fmtInt(def.ultCost ?? 100)} %` });
  return { title: def.name, sub: def.slot === 'ultimate' ? 'Ultimative Fähigkeit' : 'Fähigkeit', icon: def.icon, desc: fmtDesc(tip.desc || def.desc, tip.params), extra: null, stats };
}

// ── saved builds ─────────────────────────────────────────────────────────────

export interface BuildView {
  index: number;
  name: string;
  /** Talent points the build spends. */
  points: number;
  /** Points per class tree, for the summary line. */
  perTree: { name: string; points: number }[];
  skills: { name: string; icon: string }[];
  ultimate: { name: string; icon: string } | null;
  /** Gold applyBuild would charge right now. */
  cost: number;
  /** The character already matches this build exactly. */
  active: boolean;
}

export interface BuildsView {
  builds: BuildView[];
  capacity: number;
  /** A free slot exists. */
  canStore: boolean;
  /** More slots can be unlocked at the Trainingshalle. */
  expandable: boolean;
}

function sameRanks(a: Record<string, number>, b: Record<string, number>): boolean {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const k of keys) if ((a[k] ?? 0) !== (b[k] ?? 0)) return false;
  return true;
}

export function buildsView(profile: Profile, classId: ClassId): BuildsView {
  const ch = profile.characters[classId];
  const capacity = buildSlots(profile);
  if (!ch) return { builds: [], capacity, canStore: false, expandable: capacity < 6 };
  const trees = classTrees(classId);
  const builds = ch.builds.map((b, index): BuildView => {
    const perTree: BuildView['perTree'] = [];
    let points = 0;
    for (const tree of trees) {
      const n = pointsSpentInTree(tree, b.talents);
      if (n > 0) perTree.push({ name: tree.name, points: n });
      points += n;
    }
    const ability = (id: string | null): { name: string; icon: string } | null => {
      const def = DB.abilities.find(id);
      return def ? { name: def.name, icon: def.icon } : null;
    };
    return {
      index,
      name: b.name,
      points,
      perTree,
      skills: b.skills.map((id) => ability(id)).filter((x): x is { name: string; icon: string } => x !== null),
      ultimate: ability(b.ultimate),
      cost: applyBuildCost(profile, classId, index),
      active: sameRanks(b.talents, ch.talents) && b.skills.every((id, i) => id === ch.skills[i]) && b.ultimate === ch.ultimate,
    };
  });
  return { builds, capacity, canStore: builds.length < capacity, expandable: capacity < 6 };
}

/** Points the character has spent in its class trees right now (shown when storing a build). */
export function currentClassPoints(profile: Profile, classId: ClassId): number {
  const ch = profile.characters[classId];
  if (!ch) return 0;
  let n = 0;
  for (const tree of classTrees(classId)) for (const node of tree.nodes) n += (ch.talents[node.id] ?? 0) * nodeCost(node);
  return n;
}
