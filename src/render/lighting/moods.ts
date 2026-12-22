/**
 * Moods: light for the phases of a fight and for cutscenes, described as changes to whatever profile the room has. A
 * region may author '<scene>:<change>' profiles (profile.ts); every other 'env' change of the content finds its mood in
 * the table below, so that no phase passes without a trace in any region.
 *
 *   persistent moods stay until the next change          passing moods (`hold` seconds) give way to the one before
 */
import { Color } from 'three';
import { getLightProfile, hasLightProfile } from './profile';
import type { LightProfile } from './profile';

export interface Mood {
  /** Multipliers. */
  key: number;
  ambient: number;
  rim: number;
  fog: number;
  saturation: number;
  exposure: number;
  /** Colour and share (0..1) that is mixed into the profile's own. */
  keyTint: readonly [number, number];
  skyTint: readonly [number, number];
  rimTint: readonly [number, number];
  airTint: readonly [number, number];
  vignette: number;
  edge: number;
  /** Seconds a passing mood lasts (0 = stays), and the blend in and out. */
  hold: number;
  blend: number;
}
const T = (hex: number, k: number): readonly [number, number] => [hex, k];
const none = T(0xffffff, 0);
const PLAIN: Mood = { key: 1, ambient: 1, rim: 1, fog: 1, saturation: 1, exposure: 1, keyTint: none, skyTint: none, rimTint: none, airTint: none, vignette: 0.55, edge: 0x030208, hold: 0, blend: 2.2 };
const mood = (p: Partial<Mood>): Mood => ({ ...PLAIN, ...p });

const calm = mood({ blend: 2.5 });
// (it can stay for a whole room that is played in: dusk by colour, the ground must still carry the figures)
const eclipse = mood({ key: 0.72, ambient: 0.96, rim: 1.3, keyTint: T(0xffd9a0, 0.7), rimTint: T(0xc8384a, 0.8), vignette: 0.6, edge: 0x080002 });
const total = mood({ key: 0.42, ambient: 0.8, rim: 1.5, saturation: 0.72, keyTint: T(0xffb070, 0.8), rimTint: T(0xc8384a, 0.9), airTint: T(0x0a0208, 0.7), vignette: 0.92, edge: 0x060001 });
const restored = mood({ key: 1.28, ambient: 1.16, fog: 0.55, saturation: 1.06, exposure: 1.05, keyTint: T(0xfff0cc, 0.65), skyTint: T(0x9aa8d8, 0.3), vignette: 0.3 });
const dawn = mood({ key: 1.35, ambient: 1.22, fog: 0.5, exposure: 1.08, keyTint: T(0xffe2a8, 0.8), skyTint: T(0xc8a0a8, 0.35), airTint: T(0x6a5a5c, 0.5), vignette: 0.22 });
const pale = mood({ key: 1.12, ambient: 1.2, fog: 0.7, saturation: 0.6, keyTint: T(0xe8ecf4, 0.8), vignette: 0.35 });
const gale = mood({ key: 0.72, ambient: 0.92, fog: 1.9, saturation: 0.86, vignette: 0.7 });
const whiteout = mood({ key: 0.62, ambient: 1.1, fog: 2.4, saturation: 0.7, keyTint: T(0xcfe2ff, 0.6), skyTint: T(0x9ab4d8, 0.4), airTint: T(0x5a6c88, 0.6), vignette: 0.62, edge: 0x0a1220 });
const frozen = mood({ key: 0.82, ambient: 0.94, fog: 1.2, saturation: 0.82, keyTint: T(0xb8dcff, 0.6), rimTint: T(0x7fd4ff, 0.7), vignette: 0.68, edge: 0x04091a });
const lullaby = mood({ key: 0.6, ambient: 0.92, saturation: 0.7, keyTint: T(0xd8c8f0, 0.6), skyTint: T(0x4a4a8a, 0.4), vignette: 0.82, edge: 0x060616 });
const overgrown = mood({ key: 0.74, ambient: 0.84, rim: 1.2, keyTint: T(0xd8e09a, 0.5), skyTint: T(0x3c5a48, 0.45), rimTint: T(0x7ac04a, 0.6), vignette: 0.7, edge: 0x020a04 });
const corona = mood({ key: 0.8, ambient: 0.82, rim: 1.7, keyTint: T(0xffc65c, 0.85), rimTint: T(0xffb040, 0.8), airTint: T(0x140a04, 0.5), vignette: 0.86, edge: 0x060200 });
const blood = mood({ key: 0.74, ambient: 0.86, rim: 1.6, keyTint: T(0xff9a86, 0.55), rimTint: T(0xe0283c, 0.9), airTint: T(0x1a0408, 0.5), vignette: 0.84, edge: 0x120004 });
const iron = mood({ key: 0.72, ambient: 0.86, saturation: 0.55, keyTint: T(0xc8d0dc, 0.7), vignette: 0.76, edge: 0x050608 });
const rift = mood({ key: 0.66, ambient: 0.86, rim: 1.6, keyTint: T(0xd8b0ff, 0.6), rimTint: T(0xe040c8, 0.8), airTint: T(0x12041e, 0.5), vignette: 0.8, edge: 0x0a0014 });
const verse = mood({ key: 0.86, ambient: 0.8, rim: 1.35, keyTint: T(0xffe0a8, 0.5), skyTint: T(0x5a3a9a, 0.4), vignette: 0.7, edge: 0x08000f });
const hush = mood({ key: 0.56, ambient: 0.84, rim: 1.1, saturation: 0.45, fog: 1.3, vignette: 0.92, edge: 0x030306 });
const memory = mood({ key: 1.1, ambient: 1.15, saturation: 0.35, fog: 0.8, keyTint: T(0xffe8c0, 0.75), vignette: 0.7, edge: 0x1a120a });
const stage = mood({ key: 0.96, ambient: 0.92, vignette: 0.64 });
const passing = (m: Mood, hold: number, blend = 0.5): Mood => ({ ...m, hold, blend });
const ember = mood({ key: 0.8, ambient: 0.8, rim: 1.6, keyTint: T(0xff9a50, 0.7), rimTint: T(0xff5a1c, 0.9), vignette: 0.7, edge: 0x140400 });
const deep = mood({ key: 0.76, ambient: 0.9, keyTint: T(0x8fc8ff, 0.6), skyTint: T(0x2f6a88, 0.5), vignette: 0.7, edge: 0x000a12 });
const dust = mood({ key: 0.8, ambient: 0.9, fog: 1.7, keyTint: T(0xffcf88, 0.7), airTint: T(0x6a5030, 0.6), vignette: 0.66, edge: 0x1a1008 });

/** env change → mood. */
const TABLE = new Map<string, Mood>(Object.entries({
  // every region: seals, eclipse, cutscenes
  eclipse, eclipse_on: eclipse, seal_break: eclipse, eclipse_total: total, corona_ring: corona, seal_restore: restored, dawn, dawn_pale: pale, boss: stage,
  memory_echo: memory, vision_on: memory, stillness: hush, frost_spread: frozen, gravity_flip: passing(rift, 3),
  // the pulse of the eclipse: the sky closes, then strikes
  eclipse_warn: mood({ key: 0.78, ambient: 0.92, rim: 1.4, rimTint: T(0xe0283c, 0.8), vignette: 0.8, edge: 0x100004, hold: 3.2, blend: 2.4 }), eclipse_strike: { ...blood, hold: 0.5, blend: 0.12 },
  // Flüsterwald
  fw_herzbaum_ruhe: calm, fw_herzbaum_wurzeln: overgrown, fw_herzbaum_korona: corona, fw_hainweg_wache: calm, fw_hainweg_laubsturm: gale, fw_hecke_ruhig: calm, fw_hecke_wuchernd: overgrown,
  // Frostkrone
  halle_still: frozen, halle_sturm: whiteout, halle_wiegenlied: lullaby, halle_nachklang: restored, galerie_wache: calm, galerie_eis: frozen, grat_ruhe: calm, grat_sturm: whiteout,
  halle_ring_outer_broken: passing(whiteout, 0.8, 0.25), halle_ring_middle_broken: passing(whiteout, 0.8, 0.25),
  // Abgrund
  ab_kanzel_stimmen: calm, ab_kanzel_vers: verse, ab_kanzel_schweigen: hush, ab_kanzel_tilt: passing(rift, 5), ab_riss_ganz: calm, ab_riss_geteilt: rift, ab_spiegel_heil: calm, ab_spiegel_bruch: rift,
  ab_quote_1: passing(overgrown, 2.6), ab_quote_2: passing(ember, 2.6), ab_quote_3: passing(deep, 2.6), ab_quote_4: passing(frozen, 2.6), ab_quote_5: passing(dust, 2.6), ab_quote_6: passing(corona, 2.6),
  // Finsternis
  court: stage, session: stage, faces: blood, verdict: blood, chains: iron, split: rift, rising: blood, corona,
}));
/** Same thing under another name. */
const ALIAS: Readonly<Record<string, string>> = { seal_restored: 'seal_restore', eclipse_end: 'normal', reset: 'normal', memory_end: 'normal', vision_off: 'normal', thaw: 'normal' };
/** End of a persistent mood that lies over the light of a phase → that mood. The light before it comes back. */
const ENDS: Readonly<Record<string, string>> = { lk_ewige_audienz_ende: 'lk_ewige_audienz' };
const LASTS: ReadonlySet<string> = new Set(Object.values(ENDS));
/** What a region's authored profile of one change may stand in for. */
const LIKE: Readonly<Record<string, string>> = { eclipse_on: 'eclipse', seal_break: 'eclipse' };
export const envAlias = (change: string): string => ALIAS[change] ?? change;
export function registerMood(change: string, p: Partial<Mood>): void {
  TABLE.set(change, mood(p));
}
export const moodOf = (change: string): Mood | undefined => TABLE.get(change);

const a = new Color();
const b = new Color();
const blendHex = (from: number, [hex, k]: readonly [number, number]): number => (k <= 0 ? from : a.setHex(from).lerp(b.setHex(hex), k).getHex());

const made = new WeakMap<LightProfile, Map<Mood, LightProfile>>();
/** The profile `base` in this mood (cached). The sun never moves. */
export function applyMood(base: LightProfile, m: Mood): LightProfile {
  let of = made.get(base);
  if (!of) made.set(base, (of = new Map()));
  let p = of.get(m);
  if (p) return p;
  p = {
    ...base,
    key: { ...base.key, intensity: base.key.intensity * m.key, color: blendHex(base.key.color, m.keyTint) },
    ambient: { ...base.ambient, intensity: base.ambient.intensity * m.ambient, sky: blendHex(base.ambient.sky, m.skyTint) },
    rim: { ...base.rim, intensity: base.rim.intensity * m.rim, color: blendHex(base.rim.color, m.rimTint) },
    charRim: { ...base.charRim, color: blendHex(base.charRim.color, m.rimTint) },
    fog: { color: blendHex(base.fog.color, m.airTint), density: base.fog.density * m.fog },
    background: blendHex(base.background, m.airTint),
    grading: { ...base.grading, saturation: base.grading.saturation * m.saturation, exposure: base.grading.exposure * m.exposure },
    vignette: m === calm ? base.vignette : { intensity: Math.max(m.vignette, m.vignette < PLAIN.vignette ? m.vignette : base.vignette.intensity), color: m.edge },
  };
  of.set(m, p);
  return p;
}

export interface MoodStep {
  profile: LightProfile;
  seconds: number;
}

/** Follows the env changes of a room and says which profile to blend to. */
export class MoodDirector {
  private base: LightProfile | null = null;
  private stay: LightProfile | null = null;
  /** Light of a running cutscene. It lies over `stay` and goes with 'cutscene_end'. */
  private cut: LightProfile | null = null;
  /** A mood of ENDS that is on: its light and the one before. */
  private readonly over: { is: LightProfile | null; before: LightProfile | null } = { is: null, before: null };
  private left = 0;
  private back = 1;
  private scene = '';
  private theme = '';

  begin(base: LightProfile, scene: string, theme: string): void {
    this.base = this.stay = base;
    this.cut = this.over.is = null;
    this.left = 0;
    this.scene = scene;
    this.theme = theme;
  }

  /** null = this change has nothing to do with light. */
  change(raw: string, inCutscene = false): MoodStep | null {
    const base = this.base;
    if (!base) return null;
    if (raw === 'cutscene_end') {
      if (!this.cut || !this.stay) return null;
      this.cut = null;
      this.left = 0;
      return { profile: this.stay, seconds: 2.5 };
    }
    if (ENDS[raw] !== undefined) {
      const before = this.over.is !== null && this.over.is === this.stay ? this.over.before : null;
      this.over.is = null;
      return before ? this.settle(before, 2.5, false) : null;
    }
    if (LASTS.has(raw) && !inCutscene) {
      const before = this.stay;
      const own = this.authored(raw);
      if (own && own !== before) {
        this.over.is = own;
        this.over.before = before;
      }
    }
    const id = envAlias(raw);
    // an authored profile of the region wins, under the original name as well
    const own = this.authored(raw) ?? this.authored(id) ?? this.authored(LIKE[id] ?? '');
    if (own) return this.settle(own, 2.5, inCutscene);
    if (id === 'normal') return this.settle(base, 2.5, inCutscene);
    const m = TABLE.get(id);
    if (!m) return null;
    if (m.hold <= 0) return this.settle(applyMood(base, m), m.blend, inCutscene);
    this.left = m.hold;
    this.back = Math.max(0.6, m.blend);
    return { profile: applyMood(this.cut ?? this.stay ?? base, m), seconds: m.blend };
  }
  private authored(name: string): LightProfile | null {
    if (name === '') return null;
    const { scene, theme } = this;
    if ((theme !== '' && hasLightProfile(scene + '/' + theme + ':' + name)) || hasLightProfile(scene + ':' + name)) return getLightProfile(scene, theme || undefined, name);
    return null;
  }
  private settle(p: LightProfile, seconds: number, inCutscene: boolean): MoodStep | null {
    if (inCutscene) this.cut = p;
    else {
      this.stay = p;
      if (this.cut) return null; // the fight goes on behind the picture: its light shows when the cutscene is over
    }
    this.left = 0;
    return { profile: p, seconds };
  }

  /** A passing mood is over: where to go back to. */
  update(dt: number): MoodStep | null {
    if (this.left <= 0) return null;
    this.left -= dt;
    return this.left <= 0 && this.stay ? { profile: this.cut ?? this.stay, seconds: this.back } : null;
  }
}
