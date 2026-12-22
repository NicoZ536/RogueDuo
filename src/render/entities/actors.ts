/**
 * Actor presentation: one pooled ActorVisual per Player / Enemy / Summon / Npc entity.
 * Translates ViewEntity state (flags, status mask, anim fields, velocity) into ModelInstance transforms,
 * material uniforms and animator inputs, including death + dissolve "ghosts" after the entity is gone.
 */
import { downedSign } from '../fx/markers';
import { Color, Vector4 } from 'three';
import { statusBit } from '../../shared/ids';
import { angleDiff, clamp01 } from '../../shared/math';
import { EntFlag, EntKind } from '../../sim/api';
import type { ViewEntity } from '../api';
import { AnimMode, createAnimInput } from '../anim/animator';
import type { AnimInput } from '../anim/animator';
import { ANIM_IDS } from '../../data/types';
import type { ModelInstance } from '../models/instance';
import { ActorClock, throwArc } from '../fx/feel';
import type { MotionSample } from '../fx/trails';
import { ART } from '../visualIds';
import { DecalShape } from './batches';
import { drawAura } from './aura';
import { ImpactClock } from './impact';
import type { ActorLods } from './lod';
import type { HealthBarBatch } from './overlays';
import type { VisualContext } from './registries';

/** Seconds after the impact marker at which a blow is frozen (blade already in the body). */
const CONTACT = 0.022;
const S_BURN = statusBit('burn');
const S_POISON = statusBit('poison');
const S_BLEED = statusBit('bleed');
const S_CHILL = statusBit('chill');
const S_FREEZE = statusBit('freeze');
const S_SHOCK = statusBit('shock');
const S_STUN = statusBit('stun');
const S_CURSE = statusBit('curse') | statusBit('soulrot') | statusBit('voidtouched') | statusBit('weaken');
const S_STEALTH = statusBit('stealth');
const S_ENRAGE = statusBit('enrage');
const S_HOLY = statusBit('blessed') | statusBit('regen') | statusBit('fortify');
const S_FEAR = statusBit('fear') | statusBit('confuse');

const A_SPAWN = ANIM_IDS.indexOf('spawn');
const A_REVIVE = ANIM_IDS.indexOf('revive');
const A_BURROW = ANIM_IDS.indexOf('burrow');
const A_DASH = ANIM_IDS.indexOf('dash');

const TINT_BURN = new Color(0xff7a3c);
const TINT_POISON = new Color(0x8fd94a);
const TINT_BLEED = new Color(0xb3202c);
const TINT_SHOCK = new Color(0xffe45c);
const TINT_CURSE = new Color(0x8a4fe0);
const TINT_HOLY = new Color(0xffe9a8);
const TINT_ENRAGE = new Color(0xff3020);
const TINT_FEAR = new Color(0x6a6fa8);
const COL_ELITE = new Color(ART.coronaGold);
const COL_BOSS = new Color(ART.blood);
const COL_SHIELD = new Color(ART.soulCyan);
const tmpColor = new Color();
/** Colours of weapon strokes: heroes cut in gold leaf, enemies in dull red. */
const STROKE_HERO = 0xffb850;
const STROKE_ENEMY = 0xe8502c;
const sample: MotionSample = { ent: 0, inst: null as unknown as ModelInstance, anim: 0, animSeq: 0, sinceImpact: 0, rate: 1, x: 0, y: 0, color: 0, isPlayer: false, hostile: false };

export interface ActorFrameInfo {
  /** Camera focus (sim) for LOD / shadow decisions. */
  focusX: number;
  focusY: number;
  shadowRange: number;
  frameIndex: number;
  showHealthBars: boolean;
  localEnt: number;
  partnerEnt: number;
  bars: HealthBarBatch;
  /** 'blob' shadow mode: full-strength blobs; otherwise a faint contact shadow under mapped shadows. */
  blobShadows: boolean;
  shadowsOff: boolean;
  animLod: boolean;
  lowPreset: boolean;
  /** Cheaper geometry for crowds. */
  lods?: ActorLods;
}

export class ActorVisual {
  entId = 0;
  kind = 0;
  /** Index in the layer's dense active array. */
  slot = -1;
  /** Frame stamp of the last update (stale visuals are reaped). */
  stamp = 0;
  instance: ModelInstance | null = null;
  /** Resolution key (kind/def/weapon) the instance was acquired for. */
  resKey = '';
  /** Weapon family the instance was built with (players). */
  weapon: string | null = null;
  /** Scale from the content definition (EnemyDef.scale / SummonDef.scale). */
  defScale = 1;
  eliteColor = new Color(ART.coronaGold);
  accent = new Color();
  accentOverride = false;
  /** Still animating after the entity was removed (death + dissolve). */
  ghost = false;
  isPlayer = false;

  private readonly input: AnimInput = createAnimInput();
  private yaw = 0;
  x = 0;
  y = 0;
  private z = 0;
  private scale = 1;
  private flags = 0;
  private first = true;
  private flash = 0;
  private spawnFade = 1;
  private alpha = 1;
  private dissolve = 0;
  private dying = false;
  private deadTime = 0;
  private burrow = 0;
  private tint = 0;
  private frost = 0;
  private glow = 0;
  private lodAccum = 0;
  private hp = 1;
  private barFlash = 0;
  /** Health shown before the last wound; drains after a short hold. */
  private barTrail = 1;
  private barHold = 0;
  private visible = true;
  private wasBurrowed = false;
  private readonly clock = new ActorClock();
  /** Moment of contact of the running action (animDur also holds the recovery). */
  private readonly contact = new ImpactClock();
  /** Cosmetics: dye of the cloth, glow of the weapon (alpha 0 = none), colour of strokes / aura (-1 = none). */
  readonly dye = new Vector4(1, 1, 1, 0);
  readonly weaponGlow = new Vector4(1, 1, 1, 0);
  strokeColor = -1;
  auraColor = -1;
  private blinkT = 0;
  // throw of the dying body
  private throwDir = 0;
  private throwForce = 0;
  private throwT = 1;

  /** Bind to a new entity. */
  begin(e: ViewEntity, instance: ModelInstance, resKey: string, defScale: number): void {
    this.entId = e.id;
    this.kind = e.kind;
    this.isPlayer = e.kind === EntKind.Player;
    this.instance = instance;
    this.resKey = resKey;
    this.defScale = defScale;
    this.ghost = false;
    this.first = true;
    this.flash = 0;
    this.alpha = 1;
    this.dissolve = 0;
    this.dying = false;
    this.deadTime = 0;
    this.burrow = e.flags & EntFlag.Burrowed ? 1 : 0;
    this.wasBurrowed = this.burrow > 0;
    this.tint = 0;
    this.frost = 0;
    this.glow = 0;
    this.lodAccum = 0;
    this.barFlash = 0;
    this.clock.reset();
    this.contact.reset();
    this.blinkT = 0;
    this.throwForce = 0;
    this.throwT = 1;
    this.spawnFade = 1;
    this.accentOverride = false;
    this.yaw = Math.PI / 2 - e.facing;
    this.hp = e.maxHp > 0 ? e.hp / e.maxHp : 1;
    this.barTrail = this.hp;
    instance.resetFx();
    instance.animator.reset(e.id);
    instance.mesh.visible = true;
  }

  /** Start a spawn presentation. `how` follows the 'spawn' event. */
  playSpawn(how: string): void {
    if (!this.instance || how === 'instant') return;
    this.spawnFade = 0;
    if (how === 'burrow') this.burrow = 1;
    this.instance.animator.playLocal(A_SPAWN);
  }

  playRevive(): void {
    this.instance?.animator.playLocal(A_REVIVE);
  }

  /** Damage feedback: white flash + flinch away from the hit origin (sim coordinates). */
  hit(fromX: number, fromY: number, strength: number, crit: boolean): void {
    this.flash = crit ? 1.4 : 1;
    this.barFlash = 1;
    this.barHold = 0.28;
    const inst = this.instance;
    if (!inst) return;
    let dx = this.x - fromX;
    let dy = this.y - fromY;
    const l = Math.sqrt(dx * dx + dy * dy);
    if (l < 1e-3) {
      // no direction: flinch backwards
      inst.animator.flinch(0, -1, strength);
      return;
    }
    dx /= l;
    dy /= l;
    // world push (dx, dy) → model frame (left, forward)
    const s = Math.sin(this.yaw);
    const c = Math.cos(this.yaw);
    inst.animator.flinch(dx * c - dy * s, dx * s + dy * c, strength);
  }

  /** The sim reported the death (event) — also covers entities that vanish in the same tick. */
  markDying(dir?: number, force?: number): void {
    if (!this.dying && dir !== undefined && force !== undefined && force > 0.05) {
      this.throwDir = dir;
      this.throwForce = Math.min(4, force);
      this.throwT = 0;
    }
    this.dying = true;
  }

  /** The sim announced an action of this actor with its wind-up in seconds. */
  castStarted(windup: number, recover = -1): void {
    this.contact.cast(windup, recover);
  }

  /** Hurt feedback of the local hero: the figure blinks three times. */
  blink(): void {
    this.blinkT = 0.3;
  }

  get isDying(): boolean {
    return this.dying;
  }

  /** Called once when the entity left the frame. Returns true when the visual must stay as a ghost. */
  release(): boolean {
    if (!this.instance) return false;
    if ((this.dying || (this.flags & EntFlag.Dead) !== 0) && this.dissolve < 1) {
      this.ghost = true;
      this.dying = true;
      return true;
    }
    return false;
  }

  update(e: ViewEntity, ctx: VisualContext, info: ActorFrameInfo, dt: number): void {
    const inst = this.instance;
    if (!inst) return;
    this.flags = e.flags;
    const flags = e.flags;
    const tpl = inst.template;
    const clock = this.clock;
    clock.step(ctx.feel ? ctx.feel.rateOf(e.id) : 1, e.x, e.y, e.animSeq, dt);
    this.x = e.x + clock.offX;
    this.y = e.y + clock.offY;
    this.z = e.z;
    this.scale = tpl.scale * this.defScale * (e.scale > 0 ? e.scale : 1);
    this.hp = e.maxHp > 0 ? clamp01(e.hp / e.maxHp) : 1;

    if (flags & EntFlag.Hidden) {
      inst.mesh.visible = false;
      return;
    }
    if (this.first && (flags & EntFlag.Spawning) !== 0 && this.spawnFade >= 1) this.playSpawn('fade');

    // ── facing with turn smoothing ────────────────────────────────────────────────────────────────────
    const targetYaw = Math.PI / 2 - e.facing;
    let turnRate = 0;
    if (this.first) this.yaw = targetYaw;
    else {
      const d = angleDiff(this.yaw, targetYaw);
      const step = d * (1 - Math.exp(-(this.isPlayer ? 22 : 15) * dt));
      this.yaw += step;
      turnRate = dt > 0 ? step / dt : 0;
    }

    // ── animation inputs ──────────────────────────────────────────────────────────────────────────────
    const dead = (flags & EntFlag.Dead) !== 0 || this.dying;
    const status = e.status;
    const inp = this.input;
    inp.anim = e.anim;
    inp.animSeq = e.animSeq;
    inp.animDur = e.animDur;
    const impact = this.contact.step(dt, e.kind, e.def, e.anim, e.animSeq, e.animDur);
    inp.windup = impact;
    // a hit stop must freeze the CONTACT, not the last frame of the wind-up: step just past the impact marker
    if (clock.rate === 0 && e.animDur > 0.02) {
      const shown = e.animTime - clock.lag;
      const contact = impact + CONTACT;
      if (shown < contact && shown > impact - 0.09) clock.lag = e.animTime - contact;
    }
    inp.animTime = Math.max(0, e.animTime - clock.lag);
    const s = Math.sin(this.yaw);
    const c = Math.cos(this.yaw);
    const inv = 1 / Math.max(0.2, this.scale);
    inp.forward = (e.vx * s + e.vy * c) * inv;
    inp.side = (e.vx * c - e.vy * s) * inv;
    inp.turnRate = turnRate;
    inp.mode = dead ? AnimMode.Dead : flags & EntFlag.Downed ? AnimMode.Downed : AnimMode.Normal;
    inp.stunned = (status & (S_STUN | S_FEAR)) !== 0;
    inp.frozen = (status & S_FREEZE) !== 0;
    const burrowed = (flags & EntFlag.Burrowed) !== 0;
    if (burrowed && !this.wasBurrowed && !this.first) inst.animator.playLocal(A_BURROW);
    this.wasBurrowed = burrowed;

    this.present(ctx, info, dt * clock.rate, dt, status, e.hp, e.maxHp, e.shield);
    if (this.visible && ctx.trails && !dead && inst.mesh.visible) {
      sample.ent = e.id;
      sample.inst = inst;
      sample.anim = e.anim;
      sample.animSeq = e.animSeq;
      sample.sinceImpact = inp.animTime - impact;
      sample.rate = clock.rate;
      sample.x = this.x;
      sample.y = this.y;
      sample.isPlayer = this.isPlayer;
      sample.hostile = this.kind === EntKind.Enemy;
      sample.color = e.anim === A_DASH && this.isPlayer ? (this.strokeColor >= 0 ? this.strokeColor : this.entId === info.partnerEnt ? 0x5fe6e0 : 0xffc65c) : sample.hostile ? STROKE_ENEMY : this.strokeColor >= 0 ? this.strokeColor : STROKE_HERO;
      ctx.trails.track(sample);
    }
    this.first = false;
  }

  /** Ghost update (entity gone): finish the death animation and dissolve. Returns false when done. */
  updateGhost(ctx: VisualContext, info: ActorFrameInfo, dt: number): boolean {
    const inst = this.instance;
    if (!inst) return false;
    const inp = this.input;
    inp.forward = 0;
    inp.side = 0;
    inp.turnRate = 0;
    inp.mode = AnimMode.Dead;
    inp.frozen = false;
    inp.stunned = false;
    this.present(ctx, info, ctx.feel ? dt * ctx.feel.worldRate : dt, dt, 0, 0, 1, 0);
    return this.dissolve < 1;
  }

  /** Height of the head above the ground when this is a living boss or warden, else 0 (camera framing). */
  get bossTop(): number {
    if ((this.flags & (EntFlag.Boss | EntFlag.Miniboss)) === 0 || (this.flags & (EntFlag.Dead | EntFlag.Hidden)) !== 0 || this.dying || !this.instance) return 0;
    return this.instance.template.height * (this.scale / Math.max(1e-3, this.instance.template.scale));
  }

  /** `dt` = the figure's own time (hit stop, slow motion), `real` = wall clock (flashes, bars). */
  private present(ctx: VisualContext, info: ActorFrameInfo, dt: number, real: number, status: number, hp: number, maxHp: number, shield: number): void {
    const inst = this.instance as ModelInstance;
    const tpl = inst.template;
    const flags = this.flags;
    const dead = this.input.mode === AnimMode.Dead;
    const rel = this.scale / Math.max(1e-3, tpl.scale);
    const height = tpl.height * rel;

    // ── visibility + animation LOD ────────────────────────────────────────────────────────────────────
    const visible = ctx.camera.sphereVisible(this.x, this.y, this.z + height * 0.5, height * 0.9 + 0.6);
    const dx = this.x - info.focusX;
    const dy = this.y - info.focusY;
    const d2 = dx * dx + dy * dy;
    let interval = 1;
    if (info.animLod && !this.isPlayer && (flags & EntFlag.Boss) === 0) {
      if (!visible) interval = 6;
      else if (d2 > 15 * 15) interval = 2;
      if (info.lowPreset && interval < 2) interval = 2;
    }
    this.lodAccum += dt;
    if (interval === 1 || (info.frameIndex + this.entId) % interval === 0 || this.first) {
      inst.animate(this.lodAccum, this.input);
      this.lodAccum = 0;
    }
    this.visible = visible;
    // crowds of ordinary enemies use the simplified figure (heroes, elites and bosses never do)
    if (info.lods && this.kind === EntKind.Enemy) inst.mesh.geometry = flags & (EntFlag.Boss | EntFlag.Miniboss | EntFlag.Elite) ? tpl.geometry : info.lods.pick(tpl.geometry);

    // ── death / dissolve ──────────────────────────────────────────────────────────────────────────────
    if (dead) {
      this.deadTime += dt;
      const start = inst.animator.deathLength * 0.8 + 0.25;
      if (this.deadTime > start) this.dissolve = Math.min(1, this.dissolve + dt / 0.75);
    } else if (this.dissolve > 0) {
      // revived / reused
      this.dissolve = Math.max(0, this.dissolve - dt * 4);
      this.deadTime = 0;
    }

    // ── burrow / spawn fade / stealth ─────────────────────────────────────────────────────────────────
    const wantBurrow = flags & EntFlag.Burrowed ? 1 : 0;
    this.burrow += (wantBurrow - this.burrow) * (1 - Math.exp(-9 * dt));
    if (this.spawnFade < 1) this.spawnFade = Math.min(1, this.spawnFade + dt / 0.4);
    let wantAlpha = 1;
    if ((flags & EntFlag.Stealthed) !== 0 || (status & S_STEALTH) !== 0) {
      wantAlpha = this.kind === EntKind.Enemy ? 0.1 : 0.42;
    }
    this.alpha += (wantAlpha - this.alpha) * (1 - Math.exp(-10 * dt));
    const opacity = this.alpha * this.spawnFade * (1 - clamp01(this.burrow * 1.4 - 0.4));

    // ── transform ─────────────────────────────────────────────────────────────────────────────────────
    const sink = this.burrow * height * 1.05;
    let lift = 0;
    let tilt = 0;
    if (this.throwT < 1) {
      // thrown body: a flat arc, turning so that it falls on its back away from the blow
      this.throwT = Math.min(1, this.throwT + dt / 0.6);
      const t = this.throwT * 0.6;
      lift = throwArc(t, this.throwForce);
      tilt = Math.min(0.75, 0.3 + this.throwForce * 0.22) * Math.sin(Math.PI * Math.min(1, t / 0.42));
      const want = Math.PI / 2 - (this.throwDir + Math.PI);
      this.yaw += angleDiff(this.yaw, want) * (1 - Math.exp(-16 * dt));
    }
    inst.setTransform(this.x, this.z - sink + lift, this.y, this.yaw, this.scale);
    if (tilt > 0.001) inst.tilt(Math.cos(this.throwDir), Math.sin(this.throwDir), tilt);
    const show = visible && this.dissolve < 1 && opacity > 0.02;
    inst.mesh.visible = show;
    inst.mesh.castShadow = show && d2 < info.shadowRange * info.shadowRange && this.dissolve < 0.25 && opacity > 0.6;

    // ── material uniforms ─────────────────────────────────────────────────────────────────────────────
    const fx = inst.fx;
    // the flash runs in real time: it is over before the freeze is
    this.flash = Math.max(0, this.flash - real / 0.06);
    this.blinkT = Math.max(0, this.blinkT - real);
    const B = fx.uFxB.value;
    B.x = Math.min(1, Math.max(this.flash, this.blinkT > 0 && Math.sin(this.blinkT * 63) > 0.1 ? 0.55 : 0));
    B.y = this.dissolve;
    B.z = opacity;

    // status tint: strongest effect wins, fades smoothly
    let tintAmt = 0;
    let tint: Color | null = null;
    if (status & S_BURN) {
      tint = TINT_BURN;
      tintAmt = 0.34 + 0.1 * Math.sin(ctx.time * 17 + this.entId);
    } else if (status & S_POISON) {
      tint = TINT_POISON;
      tintAmt = 0.36;
    } else if (status & S_CURSE) {
      tint = TINT_CURSE;
      tintAmt = 0.4;
    } else if (status & S_SHOCK) {
      tint = TINT_SHOCK;
      tintAmt = 0.2 + 0.25 * (Math.sin(ctx.time * 40 + this.entId) > 0.3 ? 1 : 0);
    } else if (status & S_BLEED) {
      tint = TINT_BLEED;
      tintAmt = 0.26;
    } else if (status & S_FEAR) {
      tint = TINT_FEAR;
      tintAmt = 0.3;
    } else if (status & S_ENRAGE || flags & EntFlag.Enraged) {
      tint = TINT_ENRAGE;
      tintAmt = 0.26 + 0.08 * Math.sin(ctx.time * 9);
    } else if (status & S_HOLY) {
      tint = TINT_HOLY;
      tintAmt = 0.16;
    }
    const C = fx.uFxC.value;
    this.tint += (tintAmt - this.tint) * (1 - Math.exp(-12 * dt));
    if (tint) {
      C.x = tint.r;
      C.y = tint.g;
      C.z = tint.b;
    }
    C.w = this.tint;
    const wantFrost = status & S_FREEZE ? 1 : status & S_CHILL ? 0.45 : 0;
    this.frost += (wantFrost - this.frost) * (1 - Math.exp(-10 * dt));

    // elite / boss / shield outline glow
    let glow = 0;
    let glowColor: Color = COL_ELITE;
    if (flags & EntFlag.Elite) {
      glow = 0.5 + 0.2 * Math.sin(ctx.time * 3.2 + this.entId);
      glowColor = this.eliteColor;
    } else if (flags & (EntFlag.Boss | EntFlag.Miniboss)) {
      glow = 0.22 + 0.08 * Math.sin(ctx.time * 2);
      glowColor = COL_BOSS;
    }
    if (flags & (EntFlag.Shielded | EntFlag.Invulnerable) || shield > 0) {
      glow = Math.max(glow, 0.42);
      glowColor = COL_SHIELD;
    }
    if (dead) glow = 0;
    this.glow += (glow - this.glow) * (1 - Math.exp(-8 * dt));
    const D = fx.uFxD.value;
    D.x = glowColor.r;
    D.y = glowColor.g;
    D.z = glowColor.b;
    D.w = this.frost;
    B.w = this.glow;

    // accent: channeling pulses, corpses cool down
    const A = fx.uFxA.value;
    if (this.isPlayer) {
      fx.uFxE.value.copy(this.weaponGlow);
      fx.uFxF.value.copy(this.dye);
    }
    const base = this.accentOverride ? this.accent : tpl.accent;
    let glowMul = 1;
    if (flags & EntFlag.Channeling) glowMul = 1.35 + 0.3 * Math.sin(ctx.time * 12);
    if (dead) glowMul = Math.max(0.15, 1 - this.deadTime * 1.2);
    A.x = base.r;
    A.y = base.g;
    A.z = base.b;
    A.w = tpl.glow * glowMul;

    if (!visible) return;

    // ── ground contact ────────────────────────────────────────────────────────────────────────────────
    const presence = opacity * (1 - this.dissolve) * (1 - this.burrow);
    if (!info.shadowsOff && presence > 0.05) {
      const r = (tpl.shadowRadius * rel) / (1 + this.z * 0.35);
      const a = (info.blobShadows ? 0.62 : 0.34) * presence;
      ctx.shadows.push(DecalShape.Blob, this.x, this.y, r * 1.25, r * 1.25, 0, 0x000000, 1, a);
    }
    if (!dead && (flags & (EntFlag.Elite | EntFlag.Boss | EntFlag.Miniboss)) !== 0) {
      const r = Math.max(0.7, tpl.shadowRadius * rel * 1.7);
      tmpColor.copy(flags & EntFlag.Elite ? this.eliteColor : COL_BOSS);
      ctx.decals.push(DecalShape.Rune, this.x, this.y, r, r, 0, tmpColor.getHex(), 1.2, 0.85 * presence, 1, 0, 0.03, 0.03, 0.6, this.entId);
    }
    // the two heroes stand in their own small corona: gold = you, cyan = your partner
    if (this.isPlayer && !dead && !(flags & EntFlag.Downed) && presence > 0.05 && (this.entId === info.localEnt || this.entId === info.partnerEnt)) {
      const own = this.entId === info.localEnt;
      const r = tpl.shadowRadius * rel * 1.85;
      ctx.decals.push(DecalShape.Corona, this.x, this.y, r, r, Math.PI / 2 - this.yaw, own ? 0xffc65c : 0x5fe6e0, 0.95, presence, 1, 0, 0.03, 0.03, 0.8, own ? 1 : 2);
    }

    if (this.isPlayer && this.auraColor >= 0 && !dead && presence > 0.05) drawAura(ctx, this.x, this.y, this.z, tpl.shadowRadius * rel, this.auraColor, presence, this.entId);
    if (this.isPlayer && flags & EntFlag.Downed && presence > 0.05) downedSign(ctx, this.x, this.y, 1.15, this.entId);

    // ── health bar ────────────────────────────────────────────────────────────────────────────────────
    this.barFlash = Math.max(0, this.barFlash - real * 5);
    if (info.showHealthBars && !dead && !this.isPlayer && (flags & EntFlag.Boss) === 0 && maxHp > 0 && presence > 0.3) {
      const frac = clamp01(hp / maxHp);
      const special = (flags & (EntFlag.Elite | EntFlag.Miniboss)) !== 0;
      this.barHold -= real;
      if (this.barTrail < frac) this.barTrail = frac;
      else if (this.barHold <= 0) this.barTrail = Math.max(frac, this.barTrail - real * 1.4);
      const stagger = ctx.feel ? ctx.feel.staggerOf(this.entId) : null;
      if (frac < 0.999 || special || shield > 0 || stagger) {
        const friendly = this.kind === EntKind.Summon || this.kind === EntKind.Npc;
        const halfW = (special ? 0.62 : 0.42) * Math.sqrt(Math.max(0.5, this.defScale));
        const color = friendly ? 0x6fd66a : special ? 0xe0a030 : 0xc23a44;
        const top = this.z + height + 0.32;
        info.bars.push(this.x, this.y, top, halfW, special ? 0.08 : 0.055, frac, clamp01(shield / maxHp), color, this.barFlash, this.barTrail);
        if (stagger) info.bars.pushStagger(this.x, this.y, top, halfW * 0.86, stagger.open > 0 ? Math.max(0, stagger.open / stagger.openDur) : stagger.value, stagger.open > 0, stagger.flash, ctx.time);
      }
    }
  }

  /** Detach from the model instance (the layer returns it to the pool). */
  end(): ModelInstance | null {
    const inst = this.instance;
    this.instance = null;
    this.ghost = false;
    this.entId = 0;
    if (inst) {
      inst.mesh.visible = false;
      inst.mesh.castShadow = false;
      inst.mesh.geometry = inst.template.geometry;
    }
    return inst;
  }

  get wasVisible(): boolean {
    return this.visible;
  }
}
