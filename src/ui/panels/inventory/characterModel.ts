/**
 * Character sheet view models: identity (levels / xp), grouped StatSheet with explanations, abilities with
 * resolved tooltip numbers, active bonuses and lifetime statistics. Pure functions (no DOM).
 */
import type { GameClient } from '@/app/api';
import { DB } from '@/data/registry';
import type { AbilityDef, ClassDef, SoulActDef } from '@/data/types';
import {
  MAX_CLASS_LEVEL,
  MAX_PACT_LEVEL,
  MAX_SOUL_RANK,
  buildLoadout,
  classXpToNext,
  equippedResonances,
  equippedSetCounts,
  levelProgress,
  pactXpToNext,
  soulXpToNext,
  statName,
  toCampaignView,
} from '@/meta';
import type { CharacterSave, Profile } from '@/save/schema';
import { DAMAGE_TYPES, type ClassId, type DamageType, type Rarity } from '@/shared/ids';
import type { AbilityTooltip, PlayerLoadout, StatSheet } from '@/sim/api';
import { abilityTooltip, computeStatSheet } from '@/sim/build/sheet';
import { fmtCompact, fmtDesc, fmtDuration, fmtInt, fmtMeters, fmtNum, fmtPercent, fmtSeconds, fmtSignedPercent } from '../../core/format';
import { setVm, type SetVm } from './model';

// ── identity ─────────────────────────────────────────────────────────────────

export interface BarVm {
  label: string;
  level: number;
  max: number;
  /** 0..1 inside the current level. */
  progress: number;
  /** "1.234 / 2.000 EP" or "Höchststufe". */
  text: string;
}

function bar(label: string, level: number, xp: number, max: number, toNext: (l: number) => number): BarVm {
  const capped = level >= max;
  return { label, level, max, progress: levelProgress(level, xp, max, toNext), text: capped ? 'Höchststufe erreicht' : `${fmtInt(xp)} / ${fmtInt(toNext(level))} EP` };
}

export interface IdentityVm {
  classId: ClassId;
  className: string;
  classTitle: string;
  classColor: string;
  role: string;
  playerName: string;
  /** Equipped title cosmetic (display text) or ''. */
  title: string;
  level: BarVm;
  soul: BarVm;
  pact: BarVm;
  passive: { name: string; desc: string } | null;
}

export function identityVm(profile: Profile, classId: ClassId): IdentityVm | null {
  const character = profile.characters[classId];
  if (!character) return null;
  const def = DB.classes.find(classId);
  const titleDef = DB.cosmetics.find(profile.cosmetics.equipped.title);
  const pact = profile.campaign.pact;
  return {
    classId,
    className: def?.name ?? classId,
    classTitle: def?.title ?? '',
    classColor: def?.color ?? '#d9b36a',
    role: def?.role ?? '',
    playerName: profile.settings.gameplay.playerName || profile.name,
    title: titleDef ? titleDef.value || titleDef.name : '',
    level: bar('Stufe', character.level, character.xp, MAX_CLASS_LEVEL, classXpToNext),
    soul: bar('Seelenrang', profile.soulRank, profile.soulXp, MAX_SOUL_RANK, soulXpToNext),
    pact: bar('Paktstufe', pact.level, pact.xp, MAX_PACT_LEVEL, pactXpToNext),
    passive: def ? { name: def.passive.name, desc: def.passive.desc } : null,
  };
}

// ── run context ──────────────────────────────────────────────────────────────

export interface RunContext {
  /** Active boons (id -> stacks) while an expedition is running, else null. */
  boons: Record<string, number> | null;
  modifiers: string[];
  expeditionName: string | null;
}

export function runContext(game: Pick<GameClient, 'run' | 'hud'> | null | undefined): RunContext {
  const exp = game?.run?.expedition;
  if (!game || !exp) return { boons: null, modifiers: [], expeditionName: null };
  return { boons: { ...(game.hud?.boons ?? {}) }, modifiers: exp.modifiers.slice(), expeditionName: exp.name };
}

/** Loadout + sheet of the active character; boons / modifiers of a running expedition are included. */
export function sheetFor(profile: Profile, classId: ClassId, run: RunContext): { loadout: PlayerLoadout; sheet: StatSheet } | null {
  if (!DB.classes.has(classId) || !profile.characters[classId]) return null;
  const loadout = buildLoadout(profile, classId);
  const extras = run.boons ? { boons: run.boons, modifiers: run.modifiers } : undefined;
  return { loadout, sheet: computeStatSheet(loadout, toCampaignView(profile.campaign), extras) };
}

// ── stats ────────────────────────────────────────────────────────────────────

export type StatGroupId = 'offense' | 'defense' | 'utility' | 'coop';
export const STAT_GROUP_NAMES: Record<StatGroupId, string> = { offense: 'Offensive', defense: 'Defensive', utility: 'Utility', coop: 'Koop' };

type Fmt = 'int' | 'num' | 'perSecond' | 'pct' | 'bonus' | 'crit' | 'count';

interface StatSpec {
  id: string;
  group: StatGroupId;
  fmt: Fmt;
  /** Shown even when the value is zero. */
  core?: boolean;
  label?: string;
  desc: string;
}

/** "Feuerschaden" / "physischen Schaden" (accusative, as used in the explanations). */
function elementDamage(t: DamageType): string {
  return t === 'physical' ? 'physischen Schaden' : statName(`dmg_${t}`);
}

const SPECS: StatSpec[] = [
  // offense
  { id: 'attack', group: 'offense', fmt: 'int', core: true, label: 'Angriffskraft', desc: 'Dein Waffenschaden nach allen allgemeinen Schadensboni. Jede Fähigkeit multipliziert diesen Wert mit ihrem eigenen Faktor.' },
  { id: 'weaponDamage', group: 'offense', fmt: 'int', core: true, desc: 'Grundschaden deiner Waffe samt Aufwertungen. Alle Angriffe und Fähigkeiten bauen darauf auf.' },
  { id: 'power', group: 'offense', fmt: 'bonus', core: true, desc: 'Erhöht jeden Schaden, den du verursachst. Wird mit passenden Schadensarten addiert.' },
  { id: 'critChance', group: 'offense', fmt: 'pct', core: true, desc: 'Chance, dass ein Treffer kritisch trifft.' },
  { id: 'critDamage', group: 'offense', fmt: 'crit', core: true, label: 'Kritischer Schaden', desc: 'So viel Schaden verursacht ein kritischer Treffer im Vergleich zu einem normalen (Grundwert 150 %).' },
  { id: 'attackSpeed', group: 'offense', fmt: 'bonus', core: true, desc: 'Beschleunigt deine Grundangriffe.' },
  { id: 'castSpeed', group: 'offense', fmt: 'bonus', desc: 'Verkürzt die Ausführzeit deiner Fähigkeiten.' },
  { id: 'cdr', group: 'offense', fmt: 'pct', core: true, desc: 'Verkürzt die Abklingzeiten deiner Fähigkeiten und der Ultimate. Höchstens 60 %.' },
  { id: 'dmgBasic', group: 'offense', fmt: 'bonus', desc: 'Zusätzlicher Schaden deiner Grundangriffe.' },
  { id: 'dmgSkill', group: 'offense', fmt: 'bonus', desc: 'Zusätzlicher Schaden deiner drei Fähigkeiten.' },
  { id: 'dmgUltimate', group: 'offense', fmt: 'bonus', desc: 'Zusätzlicher Schaden deiner ultimativen Fähigkeit.' },
  { id: 'dmgMelee', group: 'offense', fmt: 'bonus', desc: 'Zusätzlicher Schaden aller Nahkampftreffer.' },
  { id: 'dmgRanged', group: 'offense', fmt: 'bonus', desc: 'Zusätzlicher Schaden aller Fernkampftreffer.' },
  { id: 'dmgSpell', group: 'offense', fmt: 'bonus', desc: 'Zusätzlicher Schaden aller Zauber.' },
  { id: 'dmgAoe', group: 'offense', fmt: 'bonus', desc: 'Zusätzlicher Schaden aller Flächeneffekte.' },
  { id: 'dmgDot', group: 'offense', fmt: 'bonus', desc: 'Zusätzlicher Schaden von Brand, Gift, Blutung und anderen Effekten über Zeit.' },
  ...DAMAGE_TYPES.map((t): StatSpec => ({ id: `dmg_${t}`, group: 'offense', fmt: 'bonus', desc: `Erhöht deinen ${elementDamage(t)}.` })),
  { id: 'dmgVsElite', group: 'offense', fmt: 'bonus', desc: 'Zusätzlicher Schaden gegen Elitegegner.' },
  { id: 'dmgVsBoss', group: 'offense', fmt: 'bonus', desc: 'Zusätzlicher Schaden gegen Siegelwächter und Bosse.' },
  { id: 'dmgVsStatus', group: 'offense', fmt: 'bonus', desc: 'Zusätzlicher Schaden gegen Ziele, die unter mindestens einem Statuseffekt leiden.' },
  { id: 'statusChance', group: 'offense', fmt: 'bonus', desc: 'Erhöht die Chance, Statuseffekte wie Brand, Frost oder Schock auszulösen.' },
  { id: 'statusDuration', group: 'offense', fmt: 'bonus', desc: 'Deine Statuseffekte halten länger an.' },
  { id: 'areaSize', group: 'offense', fmt: 'bonus', desc: 'Vergrößert den Wirkungsbereich deiner Flächenfähigkeiten.' },
  { id: 'range', group: 'offense', fmt: 'bonus', desc: 'Erhöht die Reichweite deiner Angriffe und Fähigkeiten.' },
  { id: 'duration', group: 'offense', fmt: 'bonus', desc: 'Zonen, Verstärkungen und Beschwörungen halten länger.' },
  { id: 'projCount', group: 'offense', fmt: 'count', label: 'Zusätzliche Projektile', desc: 'Projektilfähigkeiten feuern so viele Geschosse mehr.' },
  { id: 'projSpeed', group: 'offense', fmt: 'bonus', desc: 'Deine Geschosse fliegen schneller.' },
  { id: 'minionDamage', group: 'offense', fmt: 'bonus', desc: 'Zusätzlicher Schaden deiner Diener und Beschwörungen.' },
  { id: 'minionHp', group: 'offense', fmt: 'bonus', desc: 'Zusätzliches Leben deiner Diener und Beschwörungen.' },
  { id: 'minionCount', group: 'offense', fmt: 'count', label: 'Zusätzliche Diener', desc: 'So viele Diener kannst du zusätzlich gleichzeitig führen.' },
  { id: 'ultCharge', group: 'offense', fmt: 'bonus', desc: 'Deine ultimative Fähigkeit lädt schneller auf.' },
  // defense
  { id: 'maxHp', group: 'defense', fmt: 'int', core: true, desc: 'Dein maximales Leben. Bei 0 wirst du kampfunfähig und brauchst deinen Partner.' },
  { id: 'ehp', group: 'defense', fmt: 'int', core: true, label: 'Effektives Leben', desc: 'Wie viel Schaden du im Schnitt wirklich aushältst – Leben verrechnet mit Rüstung, Resistenzen und Schadensreduktion.' },
  { id: 'armor', group: 'defense', fmt: 'int', core: true, desc: 'Verringert physischen Schaden.' },
  { id: 'hpRegen', group: 'defense', fmt: 'perSecond', core: true, label: 'Lebensregeneration', desc: 'So viel Leben stellst du pro Sekunde von selbst wieder her.' },
  ...DAMAGE_TYPES.filter((t) => t !== 'physical').map((t): StatSpec => ({ id: `res_${t}`, group: 'defense', fmt: 'pct', desc: `Verringert erlittenen ${elementDamage(t)}. Höchstens 75 %; negative Werte bedeuten eine Schwäche.` })),
  { id: 'res_physical', group: 'defense', fmt: 'pct', desc: 'Verringert physischen Schaden zusätzlich zur Rüstung. Höchstens 75 %.' },
  { id: 'dodge', group: 'defense', fmt: 'pct', desc: 'Chance, einem Treffer vollständig zu entgehen. Höchstens 50 %.' },
  { id: 'damageTaken', group: 'defense', fmt: 'bonus', label: 'Erlittener Schaden', desc: 'Verändert jeden Schaden, den du erleidest. Negative Werte sind gut für dich.' },
  { id: 'ccResist', group: 'defense', fmt: 'pct', desc: 'Verkürzt Betäubungen, Verlangsamungen und andere Kontrolleffekte auf dir.' },
  { id: 'lifesteal', group: 'defense', fmt: 'pct', desc: 'Dieser Anteil deines verursachten Schadens heilt dich.' },
  { id: 'healTaken', group: 'defense', fmt: 'bonus', desc: 'Heilung, die du erhältst, fällt stärker aus.' },
  { id: 'shieldPower', group: 'defense', fmt: 'bonus', desc: 'Schilde, die du erzeugst, absorbieren mehr Schaden.' },
  { id: 'thorns', group: 'defense', fmt: 'int', desc: 'Nahkampfangreifer erleiden diesen Schaden, wenn sie dich treffen.' },
  { id: 'potionCharges', group: 'defense', fmt: 'int', core: true, label: 'Trankladungen', desc: 'So oft kannst du deinen Trank pro Expedition einsetzen. Rasträume füllen ihn wieder auf.' },
  { id: 'potionPower', group: 'defense', fmt: 'bonus', desc: 'Dein Trank wirkt stärker.' },
  // utility
  { id: 'moveSpeed', group: 'utility', fmt: 'bonus', core: true, desc: 'Du läufst schneller. Das Grundtempo beträgt 6 m pro Sekunde.' },
  { id: 'dashCharges', group: 'utility', fmt: 'count', label: 'Zusätzliche Ausweichladungen', desc: 'So oft kannst du zusätzlich hintereinander ausweichen.' },
  { id: 'dashCdr', group: 'utility', fmt: 'pct', desc: 'Verkürzt die Abklingzeit deines Ausweichens. Höchstens 60 %.' },
  { id: 'resourceMax', group: 'utility', fmt: 'int', core: true, desc: 'Der Vorrat, aus dem deine Fähigkeiten bezahlt werden.' },
  { id: 'resourceRegen', group: 'utility', fmt: 'perSecond', core: true, desc: 'So viel davon gewinnst du pro Sekunde zurück.' },
  { id: 'resourceOnHit', group: 'utility', fmt: 'num', desc: 'So viel davon erhältst du zusätzlich pro Treffer.' },
  { id: 'pickupRadius', group: 'utility', fmt: 'bonus', desc: 'Du sammelst Gold, Kugeln und Beute aus größerer Entfernung ein.' },
  { id: 'xpGain', group: 'utility', fmt: 'bonus', core: true, desc: 'Du erhältst mehr Erfahrung.' },
  { id: 'goldFind', group: 'utility', fmt: 'bonus', core: true, desc: 'Gegner und Truhen lassen mehr Gold fallen.' },
  { id: 'magicFind', group: 'utility', fmt: 'bonus', core: true, desc: 'Verschiebt gefundene Beute in Richtung höherer Seltenheiten.' },
  // co-op
  { id: 'soulGain', group: 'coop', fmt: 'bonus', core: true, desc: 'Ihr gewinnt schneller gemeinsame Seelenenergie für eure Seelenakte.' },
  { id: 'reviveSpeed', group: 'coop', fmt: 'bonus', core: true, desc: 'Du belebst deinen kampfunfähigen Partner schneller wieder.' },
  { id: 'healPower', group: 'coop', fmt: 'bonus', core: true, desc: 'Heilung, die du wirkst, fällt stärker aus – auch auf deinen Partner.' },
];

export interface StatRowVm {
  id: string;
  label: string;
  value: string;
  desc: string;
  raw: number;
  /** Tone for values that matter by sign (damage taken, weaknesses). */
  tone?: 'good' | 'bad';
}
export interface StatGroupVm {
  id: StatGroupId;
  name: string;
  rows: StatRowVm[];
}

function capitalise(s: string): string {
  return s.charAt(0).toLocaleUpperCase('de') + s.slice(1);
}

function formatStat(fmt: Fmt, v: number): string {
  switch (fmt) {
    case 'int':
      return fmtInt(v);
    case 'num':
      return fmtNum(v, 1);
    case 'perSecond':
      return `${fmtNum(v, 1)} / s`;
    case 'pct':
      return fmtPercent(v, 1);
    case 'bonus':
      return fmtSignedPercent(v, 1);
    case 'crit':
      return fmtPercent(1.5 + v, 0);
    case 'count':
      return `+${fmtInt(v)}`;
  }
}

/** Grouped stat rows. Core stats always appear, situational ones only when the build has them. */
export function statGroups(sheet: StatSheet, classDef: ClassDef | undefined): StatGroupVm[] {
  const groups: StatGroupVm[] = (['offense', 'defense', 'utility', 'coop'] as StatGroupId[]).map((id) => ({ id, name: STAT_GROUP_NAMES[id], rows: [] }));
  const resource = classDef?.resource.name;
  for (const spec of SPECS) {
    const raw = spec.id === 'attack' ? sheet.attack : spec.id === 'ehp' ? sheet.ehp : (sheet.stats[spec.id] ?? 0);
    if (!spec.core && Math.abs(raw) < 0.0005) continue;
    let label = spec.label ?? capitalise(statName(spec.id as Parameters<typeof statName>[0]));
    let desc = spec.desc;
    if (resource) {
      if (spec.id === 'resourceMax') label = `${resource} (Maximum)`;
      else if (spec.id === 'resourceRegen') label = `${resource}-Regeneration`;
      else if (spec.id === 'resourceOnHit') label = `${resource} pro Treffer`;
    }
    if (spec.id === 'armor') desc = `Verringert physischen Schaden – derzeit um ${fmtPercent(Math.max(0, raw) / (100 + Math.max(0, raw)), 0)}.`;
    const row: StatRowVm = { id: spec.id, label, value: formatStat(spec.fmt, raw), desc, raw };
    if (spec.id === 'damageTaken' && raw !== 0) row.tone = raw < 0 ? 'good' : 'bad';
    if (spec.id.startsWith('res_') && raw < 0) row.tone = 'bad';
    (groups.find((g) => g.id === spec.group) as StatGroupVm).rows.push(row);
  }
  return groups;
}

// ── abilities ────────────────────────────────────────────────────────────────

export interface AbilityVm {
  key: string;
  /** "Grundangriff", "Fähigkeit 1" … */
  slot: string;
  id: string;
  name: string;
  icon: string;
  frame: 'ability' | 'round';
  /** Null for empty slots. */
  sheet: { title: string; sub: string; body: string; stats: { label: string; value: string }[] } | null;
  /** Explanation for an empty slot. */
  emptyText?: string;
}

function chip(label: string, value: string, base?: string): { label: string; value: string } {
  return { label, value: base && base !== value ? `${value} (Basis ${base})` : value };
}

export function abilityStats(tip: AbilityTooltip, def: AbilityDef, resourceName: string): { label: string; value: string }[] {
  const stats: { label: string; value: string }[] = [];
  if (tip.damage > 0) stats.push({ label: 'Schaden', value: `≈ ${fmtInt(tip.damage)}` });
  if (tip.cooldown > 0 || def.cooldown > 0) stats.push(chip('Abklingzeit', fmtSeconds(tip.cooldown), fmtSeconds(def.cooldown)));
  const charges = tip.params.charges ?? 0;
  if (charges > 1) stats.push(chip('Aufladungen', fmtInt(charges), fmtInt(def.charges ?? 1)));
  if (tip.cost > 0) stats.push(chip('Kosten', `${fmtInt(tip.cost)} ${resourceName}`, `${fmtInt(def.cost)} ${resourceName}`));
  else if (tip.cost < 0) stats.push(chip('Erzeugt', `${fmtInt(-tip.cost)} ${resourceName}`, `${fmtInt(-def.cost)} ${resourceName}`));
  const range = tip.params.range ?? 0;
  if (range > 0) stats.push(chip('Reichweite', fmtMeters(range), fmtMeters(def.range)));
  return stats;
}

const SKILL_SLOTS = ['Fähigkeit 1', 'Fähigkeit 2', 'Fähigkeit 3'];

export function abilityList(profile: Profile, classId: ClassId, loadout: PlayerLoadout, run: RunContext): AbilityVm[] {
  const cls = DB.classes.find(classId);
  const character = profile.characters[classId] as CharacterSave | undefined;
  if (!cls || !character) return [];
  const campaign = toCampaignView(profile.campaign);
  const extras = run.boons ? { boons: run.boons, modifiers: run.modifiers } : undefined;
  const resource = cls.resource.name;
  const out: AbilityVm[] = [];
  const push = (key: string, slot: string, id: string | null | undefined, emptyText: string): void => {
    const def = id ? DB.abilities.find(id) : undefined;
    if (!id || !def) {
      out.push({ key, slot, id: '', name: 'Nicht belegt', icon: 'lock', frame: 'ability', sheet: null, emptyText });
      return;
    }
    const tip = abilityTooltip(id, loadout, campaign, extras);
    out.push({
      key,
      slot,
      id,
      name: tip.name,
      icon: def.icon,
      frame: 'ability',
      sheet: { title: tip.name, sub: `${slot} · ${cls.name}`, body: tip.desc || fmtDesc(def.desc, def.params), stats: abilityStats(tip, def, resource) },
    });
  };
  const weapon = character.equipment.weapon ? DB.itemBases.find(character.equipment.weapon.base)?.weaponFamily : undefined;
  const basic = (weapon && cls.basicAttacks[weapon]) || cls.basicAttacks[cls.weapons[0] as string];
  push('basic', 'Grundangriff', basic, 'Lege eine Waffe an, um anzugreifen.');
  for (let i = 0; i < 3; i++) push(`skill${i + 1}`, SKILL_SLOTS[i] as string, character.skills[i], 'Belege den Platz im Talentbaum mit einer freigeschalteten Fähigkeit.');
  push('dash', 'Ausweichen', cls.dash, '');
  push('ultimate', 'Ultimate', character.ultimate, 'Ultimative Fähigkeiten schaltest du in den Spezialisierungen des Talentbaums frei und rüstest sie dort aus.');
  const soul: SoulActDef | undefined = DB.soulActs.find(character.soulAct);
  if (soul) {
    out.push({
      key: 'soulAct',
      slot: 'Seelenakt',
      id: soul.id,
      name: soul.name,
      icon: soul.icon,
      frame: 'ability',
      sheet: {
        title: soul.name,
        sub: 'Seelenakt · geteilte Seelenenergie',
        body: `${fmtDesc(soul.desc, soul.params)}\n\nResonanz: ${fmtDesc(soul.resonanceDesc, soul.params)}`,
        stats: [
          { label: 'Kosten', value: `${fmtInt(soul.cost)} Seelenenergie` },
          { label: 'Abklingzeit', value: fmtSeconds(soul.cooldown) },
        ],
      },
    });
  } else {
    out.push({ key: 'soulAct', slot: 'Seelenakt', id: '', name: 'Nicht belegt', icon: 'lock', frame: 'ability', sheet: null, emptyText: 'Seelenakte wählst du im Koop-Menü. Sie verbrauchen die gemeinsame Seelenenergie.' });
  }
  return out;
}

// ── bonuses ──────────────────────────────────────────────────────────────────

export interface BonusVm {
  sets: SetVm[];
  resonances: { a: string; b: string; desc: string; active: boolean }[];
  elixirs: { id: string; name: string; desc: string; icon: string; rarity: Rarity }[];
  /** Null outside of expeditions. */
  boons: { id: string; name: string; desc: string; icon: string; rarity: Rarity; stacks: number; maxStacks: number }[] | null;
  expeditionName: string | null;
}

export function bonusVm(profile: Profile, classId: ClassId, run: RunContext): BonusVm {
  const character = profile.characters[classId];
  const sets: SetVm[] = [];
  if (character) {
    for (const id of Object.keys(equippedSetCounts(character)).sort()) {
      const vm = setVm(profile, classId, id);
      if (vm) sets.push(vm);
    }
  }
  const resonances = character ? equippedResonances(character).map((r) => ({ a: r.a.name, b: r.b.name, desc: r.desc, active: r.active })) : [];
  const elixirs = profile.activeElixirs
    .map((id) => DB.consumables.find(id))
    .filter((d): d is NonNullable<typeof d> => !!d)
    .map((d) => ({ id: d.id, name: d.name, desc: d.desc, icon: d.icon, rarity: d.rarity }));
  let boons: BonusVm['boons'] = null;
  if (run.boons) {
    boons = [];
    for (const id of Object.keys(run.boons).sort()) {
      const stacks = run.boons[id] ?? 0;
      if (stacks <= 0) continue;
      const def = DB.boons.find(id);
      // a boon unknown to this build is still shown (never hide what affects the character)
      boons.push({ id, name: def?.name ?? 'Unbekannter Segen', desc: def?.desc ?? 'Dieser Segen ist in dieser Spielversion nicht bekannt.', icon: def?.icon ?? 'star', rarity: def?.rarity ?? 'common', stacks, maxStacks: def?.maxStacks ?? 1 });
    }
  }
  return { sets, resonances, elixirs, boons, expeditionName: run.expeditionName };
}

// ── statistics ───────────────────────────────────────────────────────────────

export interface StatisticsVm {
  character: { label: string; value: string }[];
  account: { label: string; value: string }[];
  /** Live numbers of the running session (null without a session). */
  session: { label: string; value: string }[] | null;
}

export function statisticsVm(profile: Profile, classId: ClassId, game: Pick<GameClient, 'hud'> | null | undefined): StatisticsVm {
  const c = profile.characters[classId];
  const s = c?.stats ?? { kills: 0, bossKills: 0, expeditions: 0, deaths: 0, damage: 0, playSeconds: 0 };
  const cs = profile.campaign.stats;
  const rate = cs.expeditions > 0 ? fmtPercent(cs.successes / cs.expeditions, 0) : '–';
  const hud = game?.hud?.stats;
  return {
    character: [
      { label: 'Besiegte Gegner', value: fmtInt(s.kills) },
      { label: 'Besiegte Bosse', value: fmtInt(s.bossKills) },
      { label: 'Expeditionen', value: fmtInt(s.expeditions) },
      { label: 'Tode', value: fmtInt(s.deaths) },
      { label: 'Verursachter Schaden', value: fmtCompact(s.damage) },
      { label: 'Spielzeit', value: fmtDuration(s.playSeconds) },
    ],
    account: [
      { label: 'Expeditionen gesamt', value: fmtInt(cs.expeditions) },
      { label: 'Davon erfolgreich', value: cs.expeditions > 0 ? `${fmtInt(cs.successes)} (${rate})` : '0' },
      { label: 'Ausgelöste Synergien', value: fmtInt(cs.synergies) },
      { label: 'Wiederbelebungen', value: fmtInt(cs.revives) },
      { label: 'Entdeckte Schriften', value: fmtInt(profile.campaign.lore.length) },
      { label: 'Gesamte Spielzeit', value: fmtDuration(profile.playSeconds) },
    ],
    session: hud
      ? [
          { label: 'Schaden pro Sekunde', value: fmtInt(hud.dps) },
          { label: 'Verursachter Schaden', value: fmtCompact(hud.damageDone) },
          { label: 'Erlittener Schaden', value: fmtCompact(hud.damageTaken) },
          { label: 'Gewirkte Heilung', value: fmtCompact(hud.healingDone) },
          { label: 'Besiegte Gegner', value: fmtInt(hud.kills) },
          { label: 'Kampfunfähig / wiederbelebt', value: `${fmtInt(hud.downs)} / ${fmtInt(hud.revives)}` },
        ]
      : null,
  };
}
