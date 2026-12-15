import { it } from 'vitest';
import { writeFileSync } from 'node:fs';
import { getModel } from '../../../src/render/models';
import { Animator, createAnimInput } from '../../../src/render/anim';

it('debug hand axes', () => {
  const lines: string[] = [];
  for (const [id, w] of [['vernichter', 'grossschwert'], ['arkanistin', 'magierstab'], ['fw_nebelhexe', null]] as const) {
    const tpl = getModel(id, w as never);
    const an = new Animator(tpl);
    const out = new Float32Array(tpl.rig.count * 16);
    const input = createAnimInput();
    for (let i = 0; i < 30; i++) an.update(1 / 60, input, out);
    const f = (a: number, n = 3): string => Array.from(an.world.slice(a, a + n)).map((v) => v.toFixed(2)).join(',');
    for (const b of ['upperarm_R', 'forearm_R', 'hand_R']) {
      const o = tpl.rig.index.get(b)! * 12;
      lines.push(`${id} ${tpl.grip} ${b} pos ${f(o + 9)} X ${f(o)} Y ${f(o + 3)} Z ${f(o + 6)}`);
    }
  }
  writeFileSync('/tmp/claude-0/s/767814286985/scratchpad/debug.txt', lines.join('\n'));
});
