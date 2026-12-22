/**
 * Engraved plates, third part: standing ghosts, the star of an opened weak spot, and the small signs that hang over an
 * enemy. A sign is seen at 16 to 24 pixels: one bold body on a dark medal, no detail. Build-time only.
 */
import { Cell } from './cells';
import { rnd } from './pen';
import type { Pen, Pt } from './pen';

/** Medal under a status sign: dark disc, light rim. */
function medal(p: Pen): void {
  p.disc(0, 0, 0.94);
  p.fillInk();
  p.disc(0, 0, 0.84);
  p.strokeTone(0.55, 0.09);
}

export function drawSigns(p: Pen): void {
  // a drowned court: bell of a gown, laced waist, wheel of a ruff, a pale mask without eyes under towering hair
  const lady = (back: boolean): void => {
    const gown: Pt[] = [[-0.62, -0.92], [-0.5, -0.5], [-0.3, -0.16], [-0.13, 0.08], [0.13, 0.08], [0.3, -0.16], [0.5, -0.5], [0.62, -0.92], [0.4, -0.86], [0.22, -0.97], [0, -0.87], [-0.22, -0.97], [-0.4, -0.86]];
    p.curve(gown, true, [0, 7, 8, 9, 10, 11, 12]);
    p.fill(0.5);
    p.curve([[-0.07, 0.04], [0.07, 0.04], [0.26, -0.9], [0, -0.86], [-0.26, -0.9]], true, [2, 4]);
    p.fill(back ? 0.36 : 0.76);
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) p.cut([[s * (0.1 + i * 0.03), -0.02 - i * 0.05], [s * (0.2 + i * 0.09), -0.42], [s * (0.24 + i * 0.12), -0.88]], 0.04);
    p.curve(gown, true, [0, 7, 8, 9, 10, 11, 12]);
    p.stroke(0.055);
    for (const s of [-1, 1]) {
      // sleeves that end in water
      const sl: Pt[] = [[s * 0.13, 0.36], [s * 0.3, 0.16], [s * 0.36, -0.12], [s * 0.5, -0.3], [s * 0.3, -0.26], [s * 0.2, -0.06], [s * 0.1, 0.12]];
      p.curve(sl, true, [3]);
      p.fill(0.64);
      p.stroke(0.045);
    }
    p.poly([[-0.17, 0.4], [0.17, 0.4], [0.12, 0.05], [-0.12, 0.05]]);
    p.fill(back ? 0.4 : 0.62);
    p.stroke(0.045);
    if (back) for (let i = 0; i < 4; i++) p.cut([[-0.07, 0.33 - i * 0.075], [0.07, 0.3 - i * 0.075]], 0.04, 0.95);
    const ruff: Pt[] = [];
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      const r = i % 2 ? 1 : 0.84;
      ruff.push([Math.cos(a) * 0.34 * r, 0.45 + Math.sin(a) * 0.13 * r]);
    }
    p.poly(ruff);
    p.fill(0.94);
    p.stroke(0.04);
    const hair: Pt[] = [[-0.17, 0.5], [-0.24, 0.72], [-0.16, 0.93], [0, 0.99], [0.16, 0.93], [0.24, 0.72], [0.17, 0.5], [0, 0.46]];
    p.curve(hair, true);
    p.fill(0.32);
    p.hatch(() => p.curve(hair, true), 1.45, 0.07, 0.03, -0.3, 0.3);
    p.curve(hair, true);
    p.stroke(0.05);
    if (back) return;
    const mask: Pt[] = [[-0.115, 0.7], [-0.09, 0.54], [0, 0.45], [0.09, 0.54], [0.115, 0.7], [0, 0.77]];
    p.curve(mask, true);
    p.fill(1);
    p.stroke(0.04);
    for (const s of [-1, 1]) p.cut([[s * 0.025, 0.63], [s * 0.055, 0.645], [s * 0.095, 0.67]], 0.045);
  };
  p.at(Cell.Courtier, () => lady(false));
  p.at(Cell.CourtierBack, () => lady(true));

  p.at(Cell.Echo, () => {
    // a hero without a face: hood, cloak, one hand pressed to the ground stone
    const cloak: Pt[] = [[-0.62, -0.94], [-0.56, -0.36], [-0.4, 0.2], [-0.2, 0.46], [0.2, 0.46], [0.4, 0.2], [0.56, -0.36], [0.62, -0.94], [0.3, -0.84], [0.1, -0.97], [-0.14, -0.85], [-0.36, -0.97]];
    p.curve(cloak, true, [0, 7, 8, 9, 10, 11]);
    p.fill(0.5);
    p.curve([[-0.1, 0.36], [0.12, 0.36], [0.24, -0.9], [-0.2, -0.88]], true, [2, 3]);
    p.fill(0.78);
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) p.cut([[s * (0.2 + i * 0.09), 0.2 - i * 0.16], [s * (0.3 + i * 0.1), -0.3], [s * (0.34 + i * 0.1), -0.86]], 0.045);
    p.curve(cloak, true, [0, 7, 8, 9, 10, 11]);
    p.stroke(0.06);
    const hood: Pt[] = [[-0.3, 0.38], [-0.32, 0.66], [-0.12, 0.92], [0, 0.98], [0.12, 0.92], [0.32, 0.66], [0.3, 0.38], [0, 0.3]];
    p.curve(hood, true, [3]);
    p.fill(0.62);
    p.stroke(0.055);
    p.curve([[-0.16, 0.42], [-0.18, 0.62], [0, 0.78], [0.18, 0.62], [0.16, 0.42]], true);
    p.fillInk();
    for (const s of [-1, 1]) {
      p.disc(s * 0.075, 0.58, 0.04);
      p.fill(1);
    }
  });

  p.at(Cell.CrackStar, () => {
    // plate that bursts: thick uneven wedges around a bare white core
    const o: Pt[] = [];
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2 + (rnd(i) - 0.5) * 0.18;
      const r = i % 2 === 0 ? 0.66 + 0.32 * rnd(i * 3.3) : 0.26 + 0.1 * rnd(i * 1.7);
      o.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
    p.poly(o);
    p.fill(0.72);
    p.poly(o.map((q) => [q[0] * 0.58, q[1] * 0.58] as const));
    p.fill(1);
    p.poly(o);
    p.stroke(0.08);
    for (let i = 0; i < 5; i++) {
      const a = i * 1.26 + 0.4;
      p.cut([[Math.cos(a) * 0.06, Math.sin(a) * 0.06], [Math.cos(a + 0.25) * 0.24, Math.sin(a + 0.25) * 0.24], [Math.cos(a) * 0.46, Math.sin(a) * 0.46]], 0.07);
    }
  });

  p.at(Cell.LinkHalf, () => {
    // chain link torn open at the top
    const arc: Pt[] = [];
    for (let i = 0; i <= 10; i++) {
      const a = -Math.PI * 1.32 + (i / 10) * Math.PI * 1.5;
      arc.push([Math.cos(a) * 0.46, Math.sin(a) * 0.78 - 0.06]);
    }
    p.cut(arc, 0.46);
    p.cut(arc, 0.3, 0.62);
    p.cut(arc.slice(2, 7), 0.1, 1);
  });

  p.at(Cell.IcoMark, () => {
    medal(p);
    p.disc(0, 0, 0.44);
    p.strokeTone(0.92, 0.15);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      p.cut([[Math.cos(a) * 0.24, Math.sin(a) * 0.24], [Math.cos(a) * 0.5, Math.sin(a) * 0.5], [Math.cos(a) * 0.78, Math.sin(a) * 0.78]], 0.2, 0.92);
    }
    p.disc(0, 0, 0.13);
    p.fill(1);
  });
  p.at(Cell.IcoVulnerable, () => {
    medal(p);
    const s: Pt[] = [[-0.52, 0.46], [0, 0.6], [0.52, 0.46], [0.44, -0.12], [0, -0.66], [-0.44, -0.12]];
    p.poly(s);
    p.fill(0.8);
    p.poly([[0.16, 0.7], [-0.16, 0.22], [0.1, 0.06], [-0.12, -0.72], [0.06, -0.7], [0.3, 0.12], [0.06, 0.28], [0.34, 0.66]]);
    p.fillInk();
  });
  p.at(Cell.IcoRoot, () => {
    medal(p);
    for (const s of [-1, 1]) p.cut([[s * 0.56, -0.5], [s * 0.6, 0.06], [s * 0.3, 0.5], [s * 0.05, 0.3]], 0.24, 0.85);
    p.cut([[0, -0.66], [0.03, -0.2], [-0.02, 0.1]], 0.26, 0.95);
    p.poly([[-0.62, -0.48], [0.62, -0.48], [0.5, -0.62], [-0.5, -0.62]]);
    p.fill(0.7);
  });
  p.at(Cell.IcoSilence, () => {
    medal(p);
    p.curve([[-0.56, 0.1], [0, 0.44], [0.56, 0.1], [0, -0.3]], true, [0, 2]);
    p.fill(0.7);
    p.cut([[-0.5, 0.08], [0, 0.0], [0.5, 0.08]], 0.1);
    for (const s of [-1, 1]) {
      p.poly([[-0.6 * s, 0.52], [-0.44 * s, 0.64], [0.6 * s, -0.46], [0.44 * s, -0.58]]);
      p.fill(1);
      p.stroke(0.09);
    }
  });
  p.at(Cell.IcoThorns, () => {
    medal(p);
    const o: Pt[] = [];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const r = i % 2 === 0 ? 0.74 : 0.34;
      o.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
    p.poly(o);
    p.fill(0.85);
    p.disc(0, 0, 0.17);
    p.fillInk();
  });
  p.at(Cell.IcoBarrier, () => {
    medal(p);
    p.poly([[-0.54, 0.44], [0, 0.6], [0.54, 0.44], [0.46, -0.14], [0, -0.68], [-0.46, -0.14]]);
    p.fill(0.9);
    p.poly([[-0.34, 0.28], [0, 0.38], [0, -0.42], [-0.28, -0.06]]);
    p.fill(0.45);
  });
  const chevron = (y: number, up: number): void => {
    p.poly([[-0.52, y - 0.24 * up], [0, y + 0.2 * up], [0.52, y - 0.24 * up], [0.52, y - 0.48 * up], [0, y - 0.04 * up], [-0.52, y - 0.48 * up]]);
    p.fill(0.9);
  };
  p.at(Cell.IcoSlow, () => {
    medal(p);
    chevron(0.02, -1);
    chevron(-0.36, -1);
  });
  p.at(Cell.IcoHaste, () => {
    medal(p);
    chevron(0.0, 1);
    chevron(0.38, 1);
  });
  p.at(Cell.IcoBlind, () => {
    medal(p);
    p.cut([[-0.62, 0.14], [-0.3, -0.16], [0, -0.24], [0.3, -0.16], [0.62, 0.14]], 0.24, 0.95);
    for (let i = -1; i <= 1; i++) p.cut([[i * 0.3, -0.24], [i * 0.38, -0.44], [i * 0.42, -0.6]], 0.17, 0.85);
  });
  p.at(Cell.IcoMight, () => {
    medal(p);
    p.poly([[0, 0.76], [0.15, 0.5], [0.12, -0.18], [-0.12, -0.18], [-0.15, 0.5]]);
    p.fill(1);
    p.poly([[-0.42, -0.16], [0.42, -0.16], [0.42, -0.32], [-0.42, -0.32]]);
    p.fill(0.75);
    p.poly([[-0.09, -0.32], [0.09, -0.32], [0.09, -0.7], [-0.09, -0.7]]);
    p.fill(0.75);
  });
  p.at(Cell.IcoUnstoppable, () => {
    medal(p);
    p.poly([[0.24, 0.62], [0.4, 0.62], [0.4, 0.3], [0.24, 0.3]]);
    p.fill(0.6);
    p.poly([[0.24, -0.62], [0.4, -0.62], [0.4, -0.3], [0.24, -0.3]]);
    p.fill(0.6);
    p.poly([[-0.62, 0.14], [0.2, 0.14], [0.2, 0.4], [0.72, 0], [0.2, -0.4], [0.2, -0.14], [-0.62, -0.14]]);
    p.fill(0.95);
  });
  p.at(Cell.IcoSanded, () => {
    medal(p);
    p.poly([[-0.46, 0.6], [0.46, 0.6], [0.06, 0], [0.46, -0.6], [-0.46, -0.6], [-0.06, 0]]);
    p.fill(0.45);
    p.poly([[-0.34, 0.44], [0.34, 0.44], [0, -0.02]]);
    p.fill(0.95);
    p.poly([[-0.36, -0.58], [0.36, -0.58], [0, -0.2]]);
    p.fill(0.95);
  });
}
