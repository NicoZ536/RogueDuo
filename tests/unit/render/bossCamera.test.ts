/** A boss fight has to show the whole boss, head included, without losing the hero. */
import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { CAMERA_DISTANCE, CameraRig } from '../../../src/render/camera/cameraRig';

function settle(boss: [number, number, number] | null, hero: [number, number], partner: [number, number] | null = null, w = 852, h = 393): CameraRig {
  const rig = new CameraRig();
  rig.setViewport(w, h);
  rig.boundsW = 40;
  rig.boundsH = 36;
  for (let i = 0; i < 600; i++) {
    rig.setBoss(boss ? boss[0] : 0, boss ? boss[1] : 0, boss ? boss[2] : 0);
    rig.update(1 / 60, true, hero[0], hero[1], 0, 0, partner !== null, partner ? partner[0] : 0, partner ? partner[1] : 0);
  }
  return rig;
}
const at = (rig: CameraRig, x: number, y: number, z: number): Vector3 => new Vector3(x, z, y).project(rig.camera);

describe('boss framing', () => {
  const HEAD = 5.2;
  for (const [name, boss, hero] of [
    ['close, north of the hero', [20, 14], [20, 18]],
    ['a few metres away', [20, 12], [20, 20]],
    ['at the northern wall', [20, 4], [20, 10]],
    ['beside the hero', [26, 18], [18, 18]],
    ['south of the hero', [20, 22], [20, 16]],
  ] as [string, [number, number], [number, number]][]) {
    it(`keeps head, feet and hero in the picture: ${name}`, () => {
      const rig = settle([boss[0], boss[1], HEAD], hero);
      const head = at(rig, boss[0], boss[1], HEAD);
      const feet = at(rig, boss[0], boss[1], 0);
      const me = at(rig, hero[0], hero[1], 0);
      expect(head.y).toBeLessThan(0.97);
      expect(feet.y).toBeGreaterThan(-0.95);
      expect(Math.abs(head.x)).toBeLessThan(0.9);
      expect(me.y).toBeGreaterThan(-0.8);
      expect(me.y).toBeLessThan(0.9);
      expect(Math.abs(me.x)).toBeLessThan(0.9);
      expect(rig.distance).toBeLessThanOrEqual(CAMERA_DISTANCE * 1.46);
    });
  }

  it('keeps a boss at the eastern wall left of the thumb buttons and the hero in the picture', () => {
    const rig = settle([36, 18, HEAD], [30, 19]);
    expect(at(rig, 36 + HEAD * 0.36, 18, 0).x).toBeLessThan(0.6);
    expect(at(rig, 30, 19, 0).x).toBeGreaterThan(-0.9);
  });

  it('leaves the picture alone without a boss and when the boss is far away', () => {
    expect(settle(null, [20, 18]).distance).toBeCloseTo(CAMERA_DISTANCE, 3);
    const far = settle([20, 2, HEAD], [20, 26]);
    expect(far.distance).toBeCloseTo(CAMERA_DISTANCE, 1);
    expect(far.focusY).toBeCloseTo(26, 1);
  });

  it('works with a partner on the other side of the boss', () => {
    const rig = settle([20, 16, HEAD], [16, 19], [24, 19]);
    for (const [x, y] of [[16, 19], [24, 19]] as [number, number][]) expect(Math.abs(at(rig, x, y, 0).x)).toBeLessThan(0.9);
    expect(at(rig, 20, 16, HEAD).y).toBeLessThan(0.97);
  });
});
