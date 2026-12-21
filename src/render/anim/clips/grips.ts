/**
 * Grip poses: arm overlays for held items (single-key clips sampled over the locomotion pose).
 * Held items sit in a "hammer grip" — see models/weapons.ts.
 */
import { registerGripPose } from '../clipsets';

registerGripPose('onehand', {
  dur: 1,
  tracks: {
    upperarm_R: [[0, -14, 0, -12]],
    forearm_R: [[0, -48, 0, 0]],
    hand_R: [[0, -24, 0, 0]],
  },
});
registerGripPose('twohand', {
  dur: 1,
  tracks: {
    upperarm_R: [[0, -24, 14, -8]],
    forearm_R: [[0, -72, 0, 0]],
    hand_R: [[0, -50, 0, 34]],
    upperarm_L: [[0, -34, -26, 6]],
    forearm_L: [[0, -84, 0, 0]],
  },
});
// staffs stay vertical: an upright staff never lines up with the pitched camera, whatever the facing
registerGripPose('staff', {
  dur: 1,
  tracks: {
    upperarm_R: [[0, -26, 0, -12]],
    forearm_R: [[0, -70, 0, 0]],
    hand_R: [[0, 0, 0, 6]],
  },
});
registerGripPose('polearm', {
  dur: 1,
  tracks: {
    upperarm_R: [[0, -30, 10, -12]],
    forearm_R: [[0, -50, 0, 0]],
    hand_R: [[0, -8, 0, 20]],
    upperarm_L: [[0, -50, -30, 8]],
    forearm_L: [[0, -60, 0, 0]],
  },
});
registerGripPose('book', {
  dur: 1,
  tracks: {
    upperarm_L: [[0, -18, 0, 10]],
    forearm_L: [[0, -78, 0, 0]],
    upperarm_R: [[0, -10, 0, -14]],
    forearm_R: [[0, -40, 0, 0]],
  },
});
registerGripPose('orb', {
  dur: 1,
  tracks: {
    upperarm_L: [[0, -24, 0, 12]],
    forearm_L: [[0, -70, 0, 0]],
  },
});
registerGripPose('dual', {
  dur: 1,
  tracks: {
    upperarm_R: [[0, -10, 0, -16]],
    forearm_R: [[0, -46, 0, 0]],
    hand_R: [[0, -10, 0, 0]],
    upperarm_L: [[0, -10, 0, 16]],
    forearm_L: [[0, -46, 0, 0]],
    hand_L: [[0, -10, 0, 0]],
  },
});
registerGripPose('shield', {
  dur: 1,
  tracks: {
    upperarm_R: [[0, -14, 0, -12]],
    forearm_R: [[0, -48, 0, 0]],
    hand_R: [[0, -24, 0, 0]],
    upperarm_L: [[0, -30, -30, 12]],
    forearm_L: [[0, -74, 0, 0]],
  },
});
registerGripPose('crossbow', {
  dur: 1,
  tracks: {
    upperarm_R: [[0, -40, 20, -6]],
    forearm_R: [[0, -60, 0, 0]],
    hand_R: [[0, 60, 0, 0]],
    upperarm_L: [[0, -56, -30, 6]],
    forearm_L: [[0, -50, 0, 0]],
  },
});
