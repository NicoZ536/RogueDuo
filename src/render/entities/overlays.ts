/**
 * World-anchored overlays drawn inside the 3D pass (so they never need DOM layout per frame):
 *   HealthBarBatch  instanced camera-facing bars (background, shield, fill) — one draw call
 *   NumberBatch     floating damage / heal numbers from a small digit atlas — one draw call
 * Both keep their on-screen size roughly constant per metre so they scale with the camera zoom like the world.
 */
import {
  BufferAttribute,
  CanvasTexture,
  Color,
  DataTexture,
  DoubleSide,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LinearFilter,
  Mesh,
  NormalBlending,
  RGBAFormat,
  ShaderMaterial,
  UnsignedByteType,
} from 'three';
import type { Texture } from 'three';

const BAR_VERT = /* glsl */ `
attribute vec4 aPos;    // world xyz, half width (m)
attribute vec4 aFill;   // hp fraction, shield fraction, half height (m), fraction before the last wound
attribute vec3 aColor;
attribute vec4 aExtra;  // flash, mode (0 health, 1 stagger, 2 stagger broken open), time, offset down (m)
varying vec2 vUv;
varying vec4 vFill;
varying vec3 vColor;
varying vec3 vExtra;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  vFill = aFill;
  vColor = aColor;
  vExtra = aExtra.xyz;
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vec3 world = aPos.xyz + right * (position.x * aPos.w) + up * (position.y * aFill.z - aExtra.w);
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}`;
const BAR_FRAG = /* glsl */ `
varying vec2 vUv;
varying vec4 vFill;
varying vec3 vColor;
varying vec3 vExtra;
void main() {
  // an engraved plaque: pointed ends, thin pale contour on ink; the wound shows as bare dark plate
  vec2 px = vec2(dFdx(vUv.x), dFdy(vUv.y));
  float asp = abs(px.y / max(abs(px.x), 1e-6));          // width / height of the quad on screen
  vec2 q = vec2((vUv.x - 0.5) * asp, vUv.y - 0.5);       // unit = bar height
  float d = abs(q.y) + max(0.0, abs(q.x) - (asp * 0.5 - 0.5)) - 0.5;
  float aa = abs(px.y);
  float shape = clamp(-d / aa + 0.5, 0.0, 1.0);
  if (shape <= 0.0) discard;
  float x = vUv.x;
  vec3 plate = vec3(0.022, 0.014, 0.035);
  vec3 col = plate;
  float inner;
  if (vExtra.y < 0.5) {
    inner = clamp((-d - 0.17) / aa + 0.5, 0.0, 1.0);
    vec3 full = vColor * (0.75 + 0.7 * step(0.52, vUv.y));
    if (x < vFill.x) col = full + vExtra.x * 0.5;
    else if (x < vFill.x + vFill.y) col = vec3(0.3, 0.86, 0.8);
    else if (x < vFill.w) col = vec3(1.0, 0.44, 0.1);     // the wound just taken, drains after a moment
    col = mix(col, vec3(1.1, 1.0, 0.82), step(abs(x - vFill.x), abs(px.x) * 1.1) * step(0.02, vFill.x) * step(vFill.x, 0.98));
  } else {
    // stagger: a gold thread; broken open it burns and blinks
    inner = clamp((-d - 0.2) / aa + 0.5, 0.0, 1.0);
    float open = step(1.5, vExtra.y);
    vec3 c = mix(vec3(1.0, 0.72, 0.26), vec3(1.7, 1.5, 1.05) * (0.7 + 0.6 * step(0.0, sin(vExtra.z * 22.0))), open);
    if (x < vFill.x) col = c + vExtra.x * 0.7;
  }
  col = mix(plate, col, inner);
  float line = shape * (1.0 - clamp((-d - 0.09) / aa + 0.5, 0.0, 1.0));
  col = mix(col, vec3(0.6, 0.5, 0.34), line * (vExtra.y < 0.5 ? 0.75 : 0.35));
  gl_FragColor = vec4(col, shape * 0.95);
}`;

function instanced(geo: InstancedBufferGeometry, name: string, size: number, capacity: number): InstancedBufferAttribute {
  const a = new InstancedBufferAttribute(new Float32Array(capacity * size), size);
  a.setUsage(DynamicDrawUsage);
  geo.setAttribute(name, a);
  return a;
}
function commit(attr: InstancedBufferAttribute, count: number): void {
  attr.clearUpdateRanges();
  if (count > 0) {
    attr.addUpdateRange(0, count * attr.itemSize);
    attr.needsUpdate = true;
  }
}

const QUAD = new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0]);

export class HealthBarBatch {
  readonly mesh: Mesh;
  private readonly geo = new InstancedBufferGeometry();
  private readonly pos: InstancedBufferAttribute;
  private readonly fill: InstancedBufferAttribute;
  private readonly color: InstancedBufferAttribute;
  private readonly extra: InstancedBufferAttribute;
  private count = 0;
  private readonly tmp = new Color();

  constructor(
    readonly capacity: number,
    renderOrder: number,
  ) {
    this.geo.setAttribute('position', new BufferAttribute(QUAD, 3));
    this.pos = instanced(this.geo, 'aPos', 4, capacity);
    this.fill = instanced(this.geo, 'aFill', 4, capacity);
    this.color = instanced(this.geo, 'aColor', 3, capacity);
    this.extra = instanced(this.geo, 'aExtra', 4, capacity);
    this.geo.instanceCount = 0;
    const mat = new ShaderMaterial({ vertexShader: BAR_VERT, fragmentShader: BAR_FRAG, transparent: true, depthTest: false, depthWrite: false, blending: NormalBlending, side: DoubleSide, fog: false });
    this.mesh = new Mesh(this.geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = renderOrder;
    this.mesh.matrixAutoUpdate = false;
  }
  begin(): void {
    this.count = 0;
  }
  /** Sim coordinates; z = height of the bar centre. `before` = fraction shown before the last wound (drains). */
  push(x: number, y: number, z: number, halfWidth: number, halfHeight: number, hp: number, shield: number, colorHex: number, flash: number, before = hp): void {
    this.write(x, y, z, halfWidth, halfHeight, hp, shield, colorHex, flash, before, 0, 0, 0);
  }

  /** The stagger thread under a health bar at the same position. `open` = broken, draining until the enemy recovers. */
  pushStagger(x: number, y: number, z: number, halfWidth: number, value: number, open: boolean, flash: number, time: number): void {
    this.write(x, y, z, halfWidth, open ? 0.055 : 0.042, value, 0, 0xffffff, flash, value, open ? 2 : 1, time % 100, 0.13);
  }

  private write(x: number, y: number, z: number, halfWidth: number, halfHeight: number, hp: number, shield: number, colorHex: number, flash: number, before: number, mode: number, time: number, down: number): void {
    const i = this.count;
    if (i >= this.capacity) return;
    this.count = i + 1;
    const p = this.pos.array as Float32Array;
    p[i * 4] = x;
    p[i * 4 + 1] = z;
    p[i * 4 + 2] = y;
    p[i * 4 + 3] = halfWidth;
    const f = this.fill.array as Float32Array;
    f[i * 4] = hp;
    f[i * 4 + 1] = shield;
    f[i * 4 + 2] = halfHeight;
    f[i * 4 + 3] = before;
    const c = this.tmp.setHex(colorHex);
    const col = this.color.array as Float32Array;
    col[i * 3] = c.r;
    col[i * 3 + 1] = c.g;
    col[i * 3 + 2] = c.b;
    const e = this.extra.array as Float32Array;
    e[i * 4] = flash;
    e[i * 4 + 1] = mode;
    e[i * 4 + 2] = time;
    e[i * 4 + 3] = down;
  }
  end(): void {
    this.geo.instanceCount = this.count;
    this.mesh.visible = this.count > 0;
    commit(this.pos, this.count);
    commit(this.fill, this.count);
    commit(this.color, this.count);
    commit(this.extra, this.count);
  }
  dispose(): void {
    this.geo.dispose();
    (this.mesh.material as ShaderMaterial).dispose();
  }
}

// ── floating numbers ───────────────────────────────────────────────────────────────────────────────────────

const GLYPHS = '0123456789+-!';
const GLYPH_COUNT = GLYPHS.length;

const NUM_VERT = /* glsl */ `
attribute vec4 aPos;     // world xyz, glyph index
attribute vec4 aLayout;  // offset x (glyph widths), size (m), alpha, unused
attribute vec3 aColor;
uniform float uGlyphs;
varying vec2 vUv;
varying vec4 vColor;
void main() {
  vUv = vec2((aPos.w + position.x * 0.5 + 0.5) / uGlyphs, position.y * 0.5 + 0.5);
  vColor = vec4(aColor, aLayout.z);
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  float s = aLayout.y;
  vec3 world = aPos.xyz + right * ((aLayout.x * 0.52 + position.x * 0.5 * 0.75) * s) + up * (position.y * 0.5 * s);
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}`;
const NUM_FRAG = /* glsl */ `
uniform sampler2D tGlyphs;
varying vec2 vUv;
varying vec4 vColor;
void main() {
  vec4 t = texture2D(tGlyphs, vUv);
  // r = fill, g = outline
  float a = max(t.r, t.g) * vColor.a;
  // cut like type: light upper half, darker lower half
  float up = smoothstep(0.49, 0.53, vUv.y);
  vec3 col = mix(vec3(0.02, 0.01, 0.03), vColor.rgb * mix(0.95, 1.55, up) + 0.07 * up, t.r);
  gl_FragColor = vec4(col, a);
}`;

function createGlyphTexture(): Texture {
  const cell = 48;
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = cell * GLYPH_COUNT;
    canvas.height = 64;
    const g = canvas.getContext('2d');
    if (g) {
      const draw = (): void => {
        g.fillStyle = '#000';
        g.fillRect(0, 0, canvas.width, canvas.height);
        g.font = '900 52px "Cinzel", "Alegreya Sans", Georgia, serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.lineJoin = 'round';
        for (let i = 0; i < GLYPH_COUNT; i++) {
          const x = i * cell + cell / 2;
          // outline into green, fill into red (+ green so the outline mask covers the fill too)
          g.lineWidth = 10;
          g.strokeStyle = '#00ff00';
          g.strokeText(GLYPHS[i] as string, x, 34);
          g.fillStyle = '#ffff00';
          g.fillText(GLYPHS[i] as string, x, 34);
        }
      };
      draw();
      const tex = new CanvasTexture(canvas);
      tex.minFilter = LinearFilter;
      tex.magFilter = LinearFilter;
      tex.generateMipmaps = false;
      // the web font may arrive after the renderer: draw the plate again with the real letters
      const fonts = (document as { fonts?: { load(font: string): Promise<unknown> } }).fonts;
      fonts?.load('900 52px "Cinzel"').then(
        () => {
          draw();
          tex.needsUpdate = true;
        },
        () => undefined,
      );
      return tex;
    }
  }
  // no DOM (tests): 1x1 dummy
  const tex = new DataTexture(new Uint8Array([255, 255, 0, 255]), 1, 1, RGBAFormat, UnsignedByteType);
  tex.needsUpdate = true;
  return tex;
}

interface FloatingNumber {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  t: number;
  dur: number;
  size: number;
  color: number;
  /** Glyph indices, most significant first. */
  glyphs: Uint8Array;
  len: number;
}

const MAX_NUMBERS = 48;
const MAX_DIGITS = 7;

export class NumberBatch {
  readonly mesh: Mesh;
  private readonly geo = new InstancedBufferGeometry();
  private readonly pos: InstancedBufferAttribute;
  private readonly layout: InstancedBufferAttribute;
  private readonly color: InstancedBufferAttribute;
  private readonly numbers: FloatingNumber[] = [];
  private cursor = 0;
  private readonly tmp = new Color();
  private readonly texture: Texture;

  constructor(renderOrder: number) {
    const capacity = MAX_NUMBERS * MAX_DIGITS;
    this.geo.setAttribute('position', new BufferAttribute(QUAD, 3));
    this.pos = instanced(this.geo, 'aPos', 4, capacity);
    this.layout = instanced(this.geo, 'aLayout', 4, capacity);
    this.color = instanced(this.geo, 'aColor', 3, capacity);
    this.geo.instanceCount = 0;
    this.texture = createGlyphTexture();
    const mat = new ShaderMaterial({
      vertexShader: NUM_VERT,
      fragmentShader: NUM_FRAG,
      uniforms: { tGlyphs: { value: this.texture }, uGlyphs: { value: GLYPH_COUNT } },
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: NormalBlending,
      side: DoubleSide,
      fog: false,
    });
    this.mesh = new Mesh(this.geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = renderOrder;
    this.mesh.matrixAutoUpdate = false;
    for (let i = 0; i < MAX_NUMBERS; i++) {
      this.numbers.push({ active: false, x: 0, y: 0, z: 0, vx: 0, t: 0, dur: 1, size: 0.5, color: 0xffffff, glyphs: new Uint8Array(MAX_DIGITS), len: 0 });
    }
  }

  /**
   * Spawn a floating number at a sim position. prefix: 0 none, 1 '+', 2 '-'; `bang` appends '!' (crits).
   * Oldest numbers are recycled when the pool is full. `dir` = direction of the blow: the number is knocked that way.
   */
  spawn(value: number, x: number, y: number, z: number, colorHex: number, size: number, prefix: number, bang: boolean, dir?: number): void {
    const n = this.numbers[this.cursor] as FloatingNumber;
    this.cursor = (this.cursor + 1) % MAX_NUMBERS;
    let v = Math.max(0, Math.min(999999, Math.round(value)));
    let len = 0;
    const g = n.glyphs;
    // digits right-to-left into the tail, then compact
    let digits = 1;
    for (let t = v; t >= 10; t = Math.floor(t / 10)) digits++;
    if (prefix > 0) g[len++] = prefix === 1 ? 10 : 11;
    for (let i = digits - 1; i >= 0; i--) {
      g[len + i] = v % 10;
      v = Math.floor(v / 10);
    }
    len += digits;
    if (bang && len < MAX_DIGITS) g[len++] = 12;
    n.len = Math.min(len, MAX_DIGITS);
    n.active = true;
    n.x = x;
    n.y = y;
    n.z = z;
    // deterministic sideways drift so stacked hits fan out
    const k = (this.cursor * 0.618034) % 1;
    n.vx = dir === undefined ? (k - 0.5) * 1.5 : Math.cos(dir) * 1.5 + (k - 0.5) * 0.7;
    n.x += (k - 0.5) * 0.3;
    n.z += ((k * 7) % 1) * 0.35;
    n.t = 0;
    n.dur = bang ? 0.85 : 0.62;
    n.size = size;
    n.color = colorHex;
  }

  clear(): void {
    for (const n of this.numbers) n.active = false;
  }

  update(dt: number): void {
    let count = 0;
    const p = this.pos.array as Float32Array;
    const l = this.layout.array as Float32Array;
    const c = this.color.array as Float32Array;
    for (let i = 0; i < MAX_NUMBERS; i++) {
      const n = this.numbers[i] as FloatingNumber;
      if (!n.active) continue;
      n.t += dt;
      if (n.t >= n.dur) {
        n.active = false;
        continue;
      }
      const u = n.t / n.dur;
      // pop in, rise, fade
      // stamped onto the plate: lands oversized, settles at once, hops off along the blow
      const pop = n.t < 0.09 ? 1.65 - (n.t / 0.09) * 0.65 : 1;
      const rise = 1.5 * u - 0.62 * u * u;
      const alpha = u > 0.7 ? 1 - (u - 0.7) / 0.3 : 1;
      const col = this.tmp.setHex(n.color);
      const half = (n.len - 1) * 0.5;
      for (let k = 0; k < n.len; k++) {
        const o4 = count * 4;
        p[o4] = n.x + n.vx * u * 0.6;
        p[o4 + 1] = n.z + rise * 0.9;
        p[o4 + 2] = n.y;
        p[o4 + 3] = n.glyphs[k] as number;
        l[o4] = k - half;
        l[o4 + 1] = n.size * pop;
        l[o4 + 2] = alpha;
        l[o4 + 3] = 0;
        c[count * 3] = col.r;
        c[count * 3 + 1] = col.g;
        c[count * 3 + 2] = col.b;
        count++;
      }
    }
    this.geo.instanceCount = count;
    this.mesh.visible = count > 0;
    commit(this.pos, count);
    commit(this.layout, count);
    commit(this.color, count);
  }

  get active(): number {
    return this.geo.instanceCount;
  }

  dispose(): void {
    this.geo.dispose();
    this.texture.dispose();
    (this.mesh.material as ShaderMaterial).dispose();
  }
}
