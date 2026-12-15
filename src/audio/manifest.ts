/**
 * Audio manifest (public/audio/manifest.json): maps event ids to files.
 *
 * Accepted shapes:  AudioEventDef[]   or   { "version": 1, "events": AudioEventDef[] }
 * Every entry may carry the optional tuning fields of ManifestEvent. Invalid entries are skipped (never thrown).
 */
import type { AudioEventDef } from '../data/types';
import { AUDIO_CATEGORIES, categoryOf, type AudioCategory } from './conventions';

/** AudioEventDef plus optional mixing hints that only the audio bus reads. */
export interface ManifestEvent extends AudioEventDef {
  /** Max simultaneous instances of this event (default: sfx 4, ui 2). The oldest instance is replaced. */
  maxVoices?: number;
  /** Default playback-rate variance (0.05 = ±5 %) when the caller passes none. */
  pitchVar?: number;
  /** Minimum seconds between two starts of this event (default 0.03). */
  cooldown?: number;
  /** Audible distance in metres for positional playback (default 24). */
  range?: number;
  /** Higher priority voices are stolen last when the global polyphony limit is hit (default 0; ui 1). */
  priority?: number;
  /** Music overlays only: level (0..1) the base track is ducked to while this overlay plays. */
  baseLevel?: number;
}

export interface ParsedManifest {
  events: ManifestEvent[];
  /** Human readable notes about skipped / repaired entries (QA). */
  problems: string[];
}

function num(v: unknown, min: number, max: number): number | undefined {
  if (typeof v !== 'number' || !Number.isFinite(v)) return undefined;
  return v < min ? min : v > max ? max : v;
}

/** Normalise one raw entry; returns null if it is unusable. */
export function normalizeEvent(raw: unknown, problems?: string[]): ManifestEvent | null {
  if (!raw || typeof raw !== 'object') {
    problems?.push('entry is not an object');
    return null;
  }
  const r = raw as Record<string, unknown>;
  const id = r.id;
  if (typeof id !== 'string' || id.length === 0) {
    problems?.push('entry without id');
    return null;
  }
  let category = r.category as AudioCategory;
  if (AUDIO_CATEGORIES.indexOf(category) < 0) {
    category = categoryOf(id);
    if (r.category !== undefined) problems?.push(`${id}: unknown category "${String(r.category)}", using "${category}"`);
  }
  const files: string[] = [];
  const rawFiles = typeof r.files === 'string' ? [r.files] : Array.isArray(r.files) ? r.files : [];
  for (const f of rawFiles) {
    if (typeof f === 'string' && f.length > 0) files.push(f);
    else problems?.push(`${id}: ignoring invalid file entry`);
  }
  const ev: ManifestEvent = { id, category, files, brief: typeof r.brief === 'string' ? r.brief : '' };
  const volume = num(r.volume, 0, 4);
  if (volume !== undefined) ev.volume = volume;
  if (typeof r.loop === 'boolean') ev.loop = r.loop;
  const loopStart = num(r.loopStart, 0, 36000);
  const loopEnd = num(r.loopEnd, 0, 36000);
  if (loopStart !== undefined) ev.loopStart = loopStart;
  if (loopEnd !== undefined) ev.loopEnd = loopEnd;
  if (typeof r.text === 'string') ev.text = r.text;
  if (typeof r.voiceProfile === 'string') ev.voiceProfile = r.voiceProfile;
  const maxVoices = num(r.maxVoices, 1, 16);
  if (maxVoices !== undefined) ev.maxVoices = Math.round(maxVoices);
  const pitchVar = num(r.pitchVar, 0, 0.5);
  if (pitchVar !== undefined) ev.pitchVar = pitchVar;
  const cooldown = num(r.cooldown, 0, 60);
  if (cooldown !== undefined) ev.cooldown = cooldown;
  const range = num(r.range, 1, 500);
  if (range !== undefined) ev.range = range;
  const priority = num(r.priority, -10, 10);
  if (priority !== undefined) ev.priority = priority;
  const baseLevel = num(r.baseLevel, 0, 1);
  if (baseLevel !== undefined) ev.baseLevel = baseLevel;
  return ev;
}

export function parseManifest(json: unknown): ParsedManifest {
  const problems: string[] = [];
  let list: unknown[] = [];
  if (Array.isArray(json)) list = json;
  else if (json && typeof json === 'object' && Array.isArray((json as { events?: unknown }).events)) list = (json as { events: unknown[] }).events;
  else problems.push('manifest is neither an array nor { events: [] }');
  const byId = new Map<string, ManifestEvent>();
  for (const raw of list) {
    const ev = normalizeEvent(raw, problems);
    if (!ev) continue;
    if (byId.has(ev.id)) problems.push(`${ev.id}: duplicate entry, the last one wins`);
    byId.set(ev.id, ev);
  }
  return { events: Array.from(byId.values()), problems };
}

export interface AudioLocation {
  /** Directory that file paths are relative to; ends with '/'. */
  root: string;
  manifestUrl: string;
}

/**
 * `init(baseUrl)` accepts the app base ('./', '/RogueDuo/'), the audio directory ('./audio/') or the manifest
 * URL itself ('./audio/manifest.json').
 */
export function resolveAudioLocation(baseUrl: string): AudioLocation {
  let b = (baseUrl ?? '').trim();
  if (/\.json(\?.*)?$/i.test(b)) {
    const cut = b.split('?')[0] as string;
    const slash = cut.lastIndexOf('/');
    return { root: slash >= 0 ? cut.slice(0, slash + 1) : './', manifestUrl: b };
  }
  if (b.length > 0 && !b.endsWith('/')) b += '/';
  const root = /(^|\/)audio\/$/.test(b) ? b : `${b}audio/`;
  return { root, manifestUrl: `${root}manifest.json` };
}

/** Absolute URLs and root-relative paths pass through; everything else is relative to the audio directory. */
export function fileUrl(root: string, path: string): string {
  if (/^([a-z][a-z0-9+.-]*:|\/)/i.test(path)) return path;
  return root + (path.startsWith('./') ? path.slice(2) : path);
}
