/**
 * Audio catalogue — the complete list of audio event ids the game can request, derived at runtime from the
 * registries (whatever content is registered at call time) plus the director's fixed vocabulary.
 * Every entry carries a German production brief; voice lines carry their text and voice profile.
 * This is the asset plan for the final audio phase and the skeleton of public/audio/manifest.json.
 *
 * Tiers:
 *   core      generic sounds the director falls back to — producing only these already gives a complete soundscape
 *   specific  content-specific sounds; `fallback` names the core event that plays while the file is missing
 */
import { DB, isBossDef } from '../data/registry';
import type { AudioEventDef } from '../data/types';
import { DAMAGE_TYPES, RARITIES, RARITY_NAMES, REGION_IDS } from '../shared/ids';
import {
  ANNOUNCE_BRIEFS,
  CUE_BRIEFS,
  DTYPE_NAMES,
  DTYPE_SOUND,
  INTERACT_BRIEFS,
  listUsers,
  MISS_BRIEFS,
  PICKUP_BRIEFS,
  RARITY_LOOT_BRIEF,
  SPAWN_BRIEFS,
  STATUS_KIND_BRIEF,
  UI_BRIEFS,
} from './briefs';
import { collectContentAudio } from './catalog_content';
import {
  AMBIENT,
  ANNOUNCE_STYLES,
  announceSfxId,
  bossPhaseFallbackId,
  categoryOf,
  DIRECTOR_CUES,
  hitSfxId,
  INTERACT_KINDS,
  interactSfxId,
  lootSfxId,
  MISS_REASONS,
  missSfxId,
  MUSIC,
  PICKUP_SFX,
  regionAudioIds,
  SFX,
  SPAWN_HOWS,
  spawnSfxId,
  STATUS_KINDS,
  statusKindSfxId,
  UI_SOUND_IDS,
  type AudioCategory,
} from './conventions';

export interface AudioCatalogEntry extends AudioEventDef {
  tier: 'core' | 'specific';
  /** Event that plays instead while this one has no file. */
  fallback?: string;
  /** Where the id comes from, e.g. 'ability:vn_wirbel.cast', 'director:hit', 'region:abgrund'. */
  sources: string[];
}

export interface CatalogAddOptions {
  category?: AudioCategory;
  tier?: 'core' | 'specific';
  fallback?: string;
  source: string;
  /** Short label of the user (ability / enemy name) — listed in the brief when a sound is shared. */
  user?: string;
  loop?: boolean;
  text?: string;
  voiceProfile?: string;
  /** Appended to the brief of an already existing entry (e.g. a voice line reused in another scene). */
  note?: string;
}

export class CatalogBuilder {
  private readonly map = new Map<string, AudioCatalogEntry>();
  private readonly users = new Map<string, string[]>();

  has(id: string): boolean {
    return this.map.has(id);
  }

  add(id: string | undefined, brief: string, o: CatalogAddOptions): void {
    if (!id) return;
    const existing = this.map.get(id);
    if (existing) {
      if (existing.sources.indexOf(o.source) < 0) existing.sources.push(o.source);
      if (!existing.fallback && o.fallback && o.fallback !== id && existing.tier !== 'core') existing.fallback = o.fallback;
      if (!existing.text && o.text) existing.text = o.text;
      if (!existing.voiceProfile && o.voiceProfile) existing.voiceProfile = o.voiceProfile;
      if (o.note && existing.brief.indexOf(o.note) < 0) existing.brief = `${existing.brief} ${o.note}`;
    } else {
      const category = o.category ?? categoryOf(id);
      const entry: AudioCatalogEntry = { id, category, files: [], brief, tier: o.tier ?? 'specific', sources: [o.source] };
      if (o.loop ?? (category === 'music' || category === 'ambient')) entry.loop = true;
      if (o.fallback && o.fallback !== id) entry.fallback = o.fallback;
      if (o.text) entry.text = o.text;
      if (o.voiceProfile) entry.voiceProfile = o.voiceProfile;
      this.map.set(id, entry);
    }
    if (o.user) {
      let list = this.users.get(id);
      if (!list) this.users.set(id, (list = []));
      if (list.indexOf(o.user) < 0) list.push(o.user);
    }
  }

  /** Merge a hand-written definition (DB.audio): its fields win over derived ones. */
  merge(def: AudioEventDef): void {
    const existing = this.map.get(def.id);
    if (!existing) {
      this.map.set(def.id, { ...def, files: [...def.files], tier: 'specific', sources: ['registry:audio'] });
      return;
    }
    existing.category = def.category;
    if (def.files.length > 0) existing.files = [...def.files];
    if (def.brief) existing.brief = def.brief;
    if (def.volume !== undefined) existing.volume = def.volume;
    if (def.loop !== undefined) existing.loop = def.loop;
    if (def.loopStart !== undefined) existing.loopStart = def.loopStart;
    if (def.loopEnd !== undefined) existing.loopEnd = def.loopEnd;
    if (def.text) existing.text = def.text;
    if (def.voiceProfile) existing.voiceProfile = def.voiceProfile;
    existing.sources.push('registry:audio');
  }

  /** Entries sorted by category (music, ambient, sfx, ui, voice) and id. Shared sounds list their users. */
  build(): AudioCatalogEntry[] {
    const order: Record<string, number> = { music: 0, ambient: 1, sfx: 2, ui: 3, voice: 4 };
    const list = Array.from(this.map.values());
    for (const e of list) {
      const users = this.users.get(e.id);
      if (users && users.length > 1) e.brief = `${e.brief} Geteilter Klang — verwendet von: ${listUsers(users)}.`;
    }
    list.sort((a, b) => (order[a.category] ?? 9) - (order[b.category] ?? 9) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    return list;
  }
}

const LOOP_NOTE = 'Nahtlose Schleife.';

function collectMusic(b: CatalogBuilder): void {
  const src = 'director:music';
  b.add(MUSIC.mainMenu, `Titel- und Hauptmenümusik: düster-erhabenes Hauptthema von ROGUE DUO – ECLIPSE. Tiefe Streicher, ferner Chor, ein einsames Motiv für zwei Stimmen (das Duo). Ruhig, getragen, 70–80 BPM. ${LOOP_NOTE} 90–120 s.`, { tier: 'core', source: src });
  b.add(MUSIC.hub, `Musik der Zuflucht (Hub): warm, hoffnungsvoll-melancholisch, Laute/Harfe und leise Streicher, Lagerfeuer-Stimmung nach der Finsternis. ${LOOP_NOTE} 90–120 s.`, { tier: 'core', source: src });
  b.add(MUSIC.training, `Musik der Trainingshalle: konzentriert, rhythmisch, sparsame Perkussion über dem Hub-Thema. ${LOOP_NOTE} 60–90 s.`, { fallback: MUSIC.hub, source: src });
  b.add('music_credits', `Abspannmusik: das Hauptthema vollständig ausgespielt, versöhnlich. ${LOOP_NOTE}`, { fallback: MUSIC.mainMenu, source: src });
  b.add(MUSIC.story, `Musik für Storyräume: zurückgenommen, geheimnisvoll, viel Raum für Sprache; einzelne Töne, tiefer Bordun. ${LOOP_NOTE} 60–90 s.`, { tier: 'core', source: src });
  b.add(MUSIC.victory, `Siegesmusik auf dem Ergebnisbildschirm: kurze, erlösende Fanfare (4–6 s), die in eine ruhige, warme Schleife übergeht (loopStart nach der Fanfare setzen).`, { tier: 'core', source: src });
  b.add(MUSIC.defeat, `Niederlagenmusik: absteigendes, verlöschendes Motiv (4–6 s), danach leise, trauernde Schleife (loopStart nach dem Motiv setzen).`, { tier: 'core', source: src });
  b.add(MUSIC.combat, `Generisches Kampf-Overlay (Fallback für alle Gebiete): treibende Trommeln und tiefe Streicher-Ostinati, 120–130 BPM, ohne eigene Melodie, damit es über jede Erkundungsmusik passt. ${LOOP_NOTE} 45–60 s.`, { tier: 'core', source: src });
  b.add(MUSIC.elite, `Generisches Elite-Overlay (Fallback): wie das Kampf-Overlay, aber schwerer und bedrohlicher — zusätzliche tiefe Bläser, Ketten-Perkussion. ${LOOP_NOTE} 45–60 s.`, { tier: 'core', fallback: MUSIC.combat, source: src });
  b.add(MUSIC.boss, `Generische Bossmusik (letzter Fallback): wuchtig, voller Chor und Orchester, 140 BPM. ${LOOP_NOTE} 60–90 s.`, { tier: 'core', source: src });

  let maxPhases = 3;
  for (const def of DB.enemies.all()) if (isBossDef(def) && def.phases.length > maxPhases) maxPhases = def.phases.length;
  for (let i = 0; i < maxPhases; i++) {
    const n = i + 1;
    const mood = i === 0 ? 'bedrohlich, abwartend, Raum für Steigerung' : i === maxPhases - 1 ? 'entfesselt, höchste Intensität, voller Chor' : 'gesteigert, schneller, zusätzliche Schichten';
    b.add(bossPhaseFallbackId(i), `Generische Bossmusik, Phase ${n} von bis zu ${maxPhases} (Fallback für Bosse ohne eigene Musik): ${mood}. Gleiche Tonart über alle Phasen, damit Überblendungen funktionieren. ${LOOP_NOTE} 60–90 s.`, { tier: 'core', fallback: MUSIC.boss, source: src });
  }

  const regionIds: string[] = [...REGION_IDS];
  for (const r of DB.regions.all()) if (regionIds.indexOf(r.id) < 0) regionIds.push(r.id);
  for (const id of regionIds) {
    const def = DB.regions.find(id);
    const ids = regionAudioIds(id, def);
    const name = def ? `„${def.name}“ (${def.subtitle})` : `Gebiet „${id}“`;
    const mood = def ? ` Stimmung des Gebiets: ${def.desc}` : '';
    const source = `region:${id}`;
    b.add(ids.explore[0], `Erkundungsmusik für ${name}: atmosphärisch, ruhiger Puls, klares Gebietsmotiv.${mood} ${LOOP_NOTE} 90–120 s.`, { tier: 'core', source });
    if (ids.combat[0] !== MUSIC.combat) {
      b.add(ids.combat[0], `Kampf-Overlay für ${name}: treibend, perkussiv, in Tonart und Tempo passend zur Erkundungsmusik des Gebiets (wird darübergelegt, während die Erkundungsmusik stark abgesenkt weiterläuft). ${LOOP_NOTE} 45–60 s.`, { fallback: MUSIC.combat, source });
    }
    if (ids.elite[0] !== MUSIC.elite) {
      b.add(ids.elite[0], `Elite-Overlay für ${name}: schwerer und bedrohlicher als das Kampf-Overlay des Gebiets, gleiche Tonart. ${LOOP_NOTE} 45–60 s.`, { fallback: MUSIC.elite, source });
    }
    b.add(ids.ambient[0], `Umgebungsbett für ${name}: durchgehende Klangfläche ohne Melodie (Wind, Raumklang, ferne Geräusche), passend zum Gebiet.${mood} ${LOOP_NOTE} 30–60 s.`, { tier: 'core', source });
    const after = def?.ambienceAfter;
    if (after) b.add(after.id, `Umgebungsbett für ${name} nach dem Siegel (Story-Flag „${after.flag}“): dieselbe Klangfläche, zur Ruhe gekommen. ${LOOP_NOTE} 30–60 s.`, { fallback: ids.ambient[0], source });
  }

  b.add(AMBIENT.hub, `Umgebungsbett der Zuflucht: knisterndes Feuer, ferne Stimmen, Hämmern aus der Schmiede, Wind an Zeltplanen. ${LOOP_NOTE} 45–60 s.`, { tier: 'core', source: 'director:ambient' });
  b.add(AMBIENT.training, `Umgebungsbett der Trainingshalle: hallender Holzraum, Übungswaffen in der Ferne, Staub. ${LOOP_NOTE} 30–45 s.`, { fallback: AMBIENT.hub, source: 'director:ambient' });
}

function collectCombat(b: CatalogBuilder): void {
  const src = 'director:combat';
  const one = 'Kurzer One-Shot mit klarem Transienten, ohne lange Hallfahne.';
  b.add(SFX.hit, `Generischer Treffer (letzter Fallback): neutraler, satter Schlag, 0,15–0,25 s. ${one} 3 Variationen.`, { tier: 'core', source: src });
  b.add(SFX.hitCrit, `Generischer kritischer Treffer: wie der Treffer, aber mit hartem, hellem Akzent und kurzem Tiefbass-Schub, 0,3 s. 2 Variationen.`, { tier: 'core', fallback: SFX.hit, source: src });
  for (const dtype of DAMAGE_TYPES) {
    b.add(hitSfxId(dtype, false), `Treffer mit Schadensart ${DTYPE_NAMES[dtype]}: ${DTYPE_SOUND[dtype]}, 0,15–0,3 s. ${one} 3 Variationen.`, { tier: 'core', fallback: SFX.hit, source: src });
    b.add(hitSfxId(dtype, true), `Kritischer Treffer mit Schadensart ${DTYPE_NAMES[dtype]}: ${DTYPE_SOUND[dtype]} — deutlich wuchtiger, mit hellem Akzent, 0,3–0,4 s. 2 Variationen.`, { fallback: SFX.hitCrit, source: src });
    b.add(`sfx_cast_${dtype}`, `Generisches Wirken einer Fähigkeit der Schadensart ${DTYPE_NAMES[dtype]} (Fallback für Fähigkeiten ohne eigenen Klang): ${DTYPE_SOUND[dtype]}, als kurzer Auftakt, 0,2–0,4 s. 2 Variationen.`, { tier: 'core', fallback: SFX.cast, source: src });
  }
  b.add(SFX.hitShield, 'Treffer auf einen Schild / eine Barriere: stumpfer Aufprall auf Energie, kurzes gläsernes Summen, 0,2 s.', { tier: 'core', fallback: SFX.hit, source: src });
  b.add(SFX.playerHurt, 'Die eigene Figur nimmt Schaden: dumpfer Körpertreffer mit kurzem Schmerzlaut-Anteil (geschlechtsneutral), 0,25 s. 3 Variationen. Wird nicht im Raum positioniert.', { tier: 'core', source: src });
  b.add(SFX.partnerHurt, 'Der Partner nimmt Schaden: wie der eigene Schadenslaut, aber leiser und entfernter, 0,2 s. 2 Variationen.', { fallback: SFX.playerHurt, source: src });
  b.add(SFX.cast, 'Generisches Wirken einer Fähigkeit (letzter Fallback): neutraler magischer Auftakt, 0,2–0,3 s.', { tier: 'core', source: src });
  b.add(SFX.dash, 'Generische Ausweichbewegung: schneller Luftzug mit Stoffflattern, 0,25 s. 2 Variationen.', { tier: 'core', fallback: SFX.cast, source: src });
  b.add(SFX.heal, 'Heilung: warmer, aufsteigender Schimmer mit weichem Glockenanteil, 0,4 s.', { tier: 'core', source: src });
  for (const reason of MISS_REASONS) b.add(missSfxId(reason), MISS_BRIEFS[reason] ?? `Verfehlt (${reason}).`, { tier: 'core', source: src });
  for (const kind of STATUS_KINDS) b.add(statusKindSfxId(kind), STATUS_KIND_BRIEF[kind] ?? '', { tier: 'core', source: 'director:status' });

  b.add(SFX.enemyDeath, 'Generischer Gegnertod: Körper fällt, kurzes Verhauchen von Schatten, 0,4–0,6 s. 3 Variationen.', { tier: 'core', source: src });
  b.add(SFX.enemyDeathElite, 'Tod eines Elitegegners (Zusatzschicht): tiefer Schlag und zersplitternde Aura, 0,8 s.', { tier: 'core', fallback: SFX.enemyDeath, source: src });
  b.add(SFX.enemyDeathBoss, 'Tod eines Bosses / Siegelwächters (Zusatzschicht): gewaltiger, lang ausklingender Zusammenbruch mit Chor und Tiefbass, 2,5–3,5 s.', { tier: 'core', fallback: SFX.enemyDeath, source: src });
  b.add(SFX.enemyAggro, 'Generischer Kampfschrei eines Gegners beim Erscheinen: kurzes, kehliges Knurren, 0,4 s. 3 Variationen.', { tier: 'core', source: src });
  b.add(SFX.enemyAttack, 'Generischer Gegnerangriff (Fallback für Angriffe ohne eigenen Klang): Ausholen und Luftzug, 0,3 s. 3 Variationen.', { tier: 'core', source: src });
  b.add(SFX.summonDeath, 'Beschworene Kreatur vergeht: Energie zerfällt mit kurzem Seufzen, 0,4 s.', { tier: 'core', source: src });
  b.add(SFX.propBreak, 'Zerstörbares Objekt zerbricht (Urne, Kiste): Ton/Holz splittert, 0,4 s. 3 Variationen.', { tier: 'core', source: src });
  b.add(SFX.playerDeath, 'Eine Spielfigur stirbt endgültig: Seelenflamme erlischt, tiefer Nachhall, 1,5 s.', { tier: 'core', source: src });
  b.add(SFX.telegraphDanger, 'Angriffsankündigung (Bodenmarkierung): leises, ansteigendes Warnsummen, 0,3 s.', { tier: 'core', source: src });
  b.add(SFX.telegraphBoss, 'Ankündigung eines Bossangriffs: tiefes, drohendes Anschwellen mit metallischem Akzent, 0,5 s.', { fallback: SFX.telegraphDanger, source: src });
}

function collectCoop(b: CatalogBuilder): void {
  const src = 'director:coop';
  b.add(SFX.synergy, 'Generische Koop-Synergie: zwei Klangfarben verschmelzen zu einem strahlenden Akkord mit Druckwelle, 0,8–1 s.', { tier: 'core', source: src });
  b.add(SFX.soulAct, 'Generischer Seelenakt: gemeinsamer Atemzug, dann heller, hohler Seelenstoß, 0,8 s.', { tier: 'core', source: src });
  b.add(SFX.soulResonance, 'Seelenresonanz (beide lösen den Seelenakt gleichzeitig aus): zwei Glockentöne finden zum Einklang, weiter Chor-Nachhall, 1,5 s.', { tier: 'core', source: src });
  b.add(SFX.playerDowned, 'Die eigene Figur geht zu Boden: Herzschlag setzt aus, dumpfer Fall, Klang wird gedämpft, 1 s. Nicht positioniert.', { tier: 'core', source: src });
  b.add(SFX.partnerDowned, 'Der Partner geht zu Boden: alarmierender, absteigender Ton mit fernem Fall, 0,8 s.', { fallback: SFX.playerDowned, source: src });
  b.add(SFX.revive, 'Wiederbelebung gelungen: Seelenflamme entzündet sich neu, scharfes Einatmen, aufsteigender Akkord, 1,2 s.', { tier: 'core', source: src });
  b.add(SFX.ping, 'Kartenmarkierung des Partners: klarer, zweifacher Signalton, 0,3 s.', { tier: 'core', source: src });
  b.add(SFX.emote, 'Emote: kurzer, freundlicher Blip, 0,2 s.', { tier: 'core', source: src });
}

function collectWorld(b: CatalogBuilder): void {
  const src = 'director:world';
  for (let i = 0; i < PICKUP_SFX.length; i++) b.add(PICKUP_SFX[i], PICKUP_BRIEFS[i] ?? 'Aufsammeln.', { tier: 'core', source: 'director:pickup' });
  for (const rarity of RARITIES) {
    b.add(lootSfxId(rarity), `Beute der Seltenheit „${RARITY_NAMES[rarity]}“ erhalten: ${RARITY_LOOT_BRIEF[rarity] ?? ''} 0,4–1,5 s je nach Seltenheit.`, { tier: 'core', fallback: SFX.pickupItem, source: 'director:loot' });
  }
  b.add(SFX.roomEnter, 'Neuer Raum betreten: kurzer Luftzug und dumpfes Schließen hinter den Figuren, 0,5 s.', { tier: 'core', source: src });
  b.add(SFX.roomClear, 'Raum geschafft: erlösender, kurzer Akkord mit ausklingendem Seelenschimmer, 1 s.', { tier: 'core', source: src });
  b.add(SFX.waveStart, 'Neue Gegnerwelle: tiefer Hornstoß, 0,6 s.', { tier: 'core', source: src });
  b.add(SFX.bossAppear, 'Boss erscheint: gewaltiger Schlag, Brüllen aus der Tiefe, 2 s.', { tier: 'core', source: src });
  b.add(SFX.bossPhase, 'Boss wechselt die Phase: reißender Akzent, Energie entlädt sich, 1,2 s.', { tier: 'core', source: src });
  b.add(SFX.hazardWarn, 'Umgebungsgefahr kündigt sich an: leises, drohendes Anschwellen, 0,4 s.', { tier: 'core', source: src });
  b.add(SFX.hazardOn, 'Umgebungsgefahr wird aktiv: generischer Ausbruch (Dampf / Energie), 0,5 s.', { tier: 'core', source: src });
  b.add(SFX.tileChange, 'Boden verändert sich (bricht ein, verschiebt sich): Stein knirscht und bröckelt, 0,5 s. 2 Variationen.', { tier: 'core', source: src });
  b.add(SFX.envChange, 'Generische Umgebungsveränderung (Fallback): tiefer, raumfüllender Übergangston, 1,5 s.', { tier: 'core', source: src });
  b.add(SFX.interact, 'Generische Interaktion (Fallback): kurzer, neutraler Bestätigungston in der Welt, 0,2 s.', { tier: 'core', source: src });
  const kinds: string[] = [...INTERACT_KINDS];
  for (const it of DB.interactables.all()) if (kinds.indexOf(it.kind) < 0) kinds.push(it.kind);
  for (const kind of kinds) {
    const core = kind === 'exit' || kind === 'chest' || kind === 'shrine';
    b.add(interactSfxId(kind), INTERACT_BRIEFS[kind] ?? `Interaktion mit „${kind}“.`, { tier: core ? 'core' : 'specific', fallback: SFX.interact, source: `interact:${kind}` });
  }
  for (const how of SPAWN_HOWS) b.add(spawnSfxId(how), SPAWN_BRIEFS[how] ?? `Gegner erscheint (${how}).`, { tier: 'core', source: src });
  for (const style of ANNOUNCE_STYLES) b.add(announceSfxId(style), ANNOUNCE_BRIEFS[style] ?? `Einblendung (${style}).`, { tier: 'core', source: src });
}

function collectUi(b: CatalogBuilder): void {
  for (const id of UI_SOUND_IDS) b.add(id, UI_BRIEFS[id] ?? 'UI-Klang.', { tier: 'core', category: 'ui', source: 'ui' });
  for (const cue of Object.keys(DIRECTOR_CUES) as (keyof typeof DIRECTOR_CUES)[]) {
    const id = DIRECTOR_CUES[cue];
    b.add(id, CUE_BRIEFS[id] ?? UI_BRIEFS[id] ?? `Signal „${cue}“.`, { tier: 'core', source: `cue:${cue}` });
  }
}

/** Full catalogue with tiers, fallbacks and sources. */
export function collectAudioCatalog(): AudioCatalogEntry[] {
  const b = new CatalogBuilder();
  collectMusic(b);
  collectCombat(b);
  collectCoop(b);
  collectWorld(b);
  collectUi(b);
  collectContentAudio(b);
  for (const def of DB.audio.all()) b.merge(def);
  return b.build();
}

/**
 * The complete list of audio events as plain AudioEventDef[] (files empty unless DB.audio provides them):
 * the asset plan and at the same time a valid skeleton for public/audio/manifest.json.
 */
export function collectAudioEvents(): AudioEventDef[] {
  return collectAudioCatalog().map((e) => {
    const def: AudioEventDef = { id: e.id, category: e.category, files: e.files, brief: e.brief };
    if (e.volume !== undefined) def.volume = e.volume;
    if (e.loop !== undefined) def.loop = e.loop;
    if (e.loopStart !== undefined) def.loopStart = e.loopStart;
    if (e.loopEnd !== undefined) def.loopEnd = e.loopEnd;
    if (e.text !== undefined) def.text = e.text;
    if (e.voiceProfile !== undefined) def.voiceProfile = e.voiceProfile;
    return def;
  });
}

export interface CatalogCoverage {
  total: number;
  playable: number;
  /** Entries without a file, split by tier. */
  missingCore: AudioCatalogEntry[];
  missingSpecific: AudioCatalogEntry[];
  /** Ids the bus knows (or was asked for) that the catalogue does not contain — hard-coded ids in scripts. */
  uncatalogued: string[];
}

/** Compare the catalogue with what a bus can play: the to-do list of the audio phase. */
export function catalogCoverage(has: (id: string) => boolean, requestedIds: readonly string[] = []): CatalogCoverage {
  const entries = collectAudioCatalog();
  const known = new Set<string>();
  const missingCore: AudioCatalogEntry[] = [];
  const missingSpecific: AudioCatalogEntry[] = [];
  let playable = 0;
  for (const e of entries) {
    known.add(e.id);
    if (has(e.id)) playable++;
    else if (e.tier === 'core') missingCore.push(e);
    else missingSpecific.push(e);
  }
  const uncatalogued: string[] = [];
  for (const id of requestedIds) if (!known.has(id) && uncatalogued.indexOf(id) < 0) uncatalogued.push(id);
  uncatalogued.sort();
  return { total: entries.length, playable, missingCore, missingSpecific, uncatalogued };
}
