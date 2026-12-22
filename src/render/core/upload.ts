/**
 * Streaming to the GPU in resumable pieces. A room's ground drawing is ~18 MB of pixels and its merged geometry
 * another ~14 MB; handed over with the first draw call that is one long hitch, handed over in bands and one mesh per
 * step it disappears behind the transition.
 */
import { BufferGeometry, Box2, DataTexture, GLSL3, Mesh, NoBlending, OrthographicCamera, RawShaderMaterial, RGBAFormat, UnsignedByteType, Vector2, WebGLRenderTarget } from 'three';
import type { WebGLRenderer } from 'three';
import type { Steps } from './steps';

/** Pixels per band: ~1 MB, well under a millisecond to hand over. */
const BAND_PIXELS = 220_000;

/**
 * Fill the pixel rectangle x, y, w, h of `tex` from an RGBA8 image `stride` pixels wide (the texture's own data).
 * Storage is allocated on the first call; mipmaps follow the last band.
 */
export function* uploadPixelsSteps(renderer: WebGLRenderer, tex: DataTexture, pixels: Uint8ClampedArray<ArrayBuffer>, stride: number, x: number, y: number, w: number, h: number): Steps {
  const at = new Vector2();
  const box = new Box2();
  if (tex.version === 0) {
    tex.source.dataReady = false; // allocate only
    tex.mipmapsAutoUpdate = false;
    tex.needsUpdate = true;
    try {
      renderer.initTexture(tex);
    } finally {
      tex.source.dataReady = true;
    }
    yield;
  }
  const rows = Math.max(1, Math.floor(BAND_PIXELS / Math.max(1, w)));
  for (let y0 = 0; y0 < h; y0 += rows) {
    const n = Math.min(rows, h - y0);
    const from = (y + y0) * stride * 4;
    const band = new DataTexture(pixels.subarray(from, from + n * stride * 4), stride, n, RGBAFormat, UnsignedByteType);
    band.colorSpace = tex.colorSpace;
    tex.mipmapsAutoUpdate = y0 + n >= h;
    box.min.set(x, 0);
    box.max.set(x + w, n);
    renderer.copyTextureToTexture(band, tex, box, at.set(x, y + y0));
    yield;
  }
  tex.mipmapsAutoUpdate = true;
}

/** Hands vertex buffers over by drawing each geometry once, invisibly, into a tiny target. */
export class GeometryUploader {
  private readonly target = new WebGLRenderTarget(1, 1, { depthBuffer: false });
  private readonly camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly material: RawShaderMaterial;
  private readonly mesh: Mesh;

  constructor(private readonly renderer: WebGLRenderer) {
    this.material = new RawShaderMaterial({
      glslVersion: GLSL3,
      vertexShader: 'in vec3 position;void main(){gl_Position=vec4(position.x*0.0,2.0,2.0,1.0);}',
      fragmentShader: 'precision mediump float;out vec4 c;void main(){c=vec4(0.0);}',
      depthTest: false,
      depthWrite: false,
      blending: NoBlending,
    });
    this.material.name = 'rde.upload';
    this.mesh = new Mesh(new BufferGeometry(), this.material);
    this.mesh.frustumCulled = false;
  }

  upload(geometry: BufferGeometry): void {
    const r = this.renderer;
    const before = r.getRenderTarget();
    const auto = r.shadowMap.autoUpdate;
    this.mesh.geometry = geometry;
    r.shadowMap.autoUpdate = false;
    r.setRenderTarget(this.target);
    r.render(this.mesh, this.camera);
    r.setRenderTarget(before);
    r.shadowMap.autoUpdate = auto;
    this.mesh.geometry = this.empty;
  }
  private readonly empty = new BufferGeometry();

  dispose(): void {
    this.target.dispose();
    this.material.dispose();
    this.empty.dispose();
  }
}
