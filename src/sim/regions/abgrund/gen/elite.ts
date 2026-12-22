/** Ground for a fight against an elite (E-f9): one round main island, satellites that open a second and third way. */
import { AbSite, F, PAVE, TAU, at, mix } from './site';

export function kampfinsel(s: AbSite): void {
  const { w, h, rng } = s;
  const c = at(w * 0.5, h * 0.5);
  const chained = s.l.theme === 'ab_kettengrube' || s.l.theme === 'ab_kanzel';
  if (chained) s.pulpit(c.x, c.y, 10.4, 2.2);
  else {
    s.shard(c.x, c.y, 11, 9.8, { n: 11, rough: 0.12 });
    s.ring(c.x, c.y, 6.4, 5.8, 1.8, PAVE, { over: [F] });
  }
  const sat = [at(w * 0.13, h * 0.6), at(w * 0.87, h * 0.42)];
  sat.forEach((p, i) => {
    if (chained) s.link(p.x, p.y, Math.PI / 2, 5.4, 3.4, 2.5);
    else s.shard(p.x, p.y, 4, 5, { n: 7 });
    s.span(p, mix(p, c, 0.62), 2.6);
    s.nook(p.x + (i === 0 ? -1.4 : 1.4), p.y + (i === 0 ? 1.5 : -1.5), 1.7);
    s.area('glade', p.x, p.y, 3, 3);
  });
  const south = at(w * 0.5 + rng.range(-4, 4), h - 6);
  s.shard(south.x, south.y, 5.2, 3.2, { n: 7 });
  // two ways in: the broad one and the one along the edge
  s.span(south, at(c.x + (south.x - c.x) * 0.5, c.y + 7), 3.4);
  s.span(at(south.x - 3.4, south.y - 0.5), at(sat[0].x + 1, sat[0].y + 3), 2.4);
  s.span(at(sat[1].x - 0.5, sat[1].y - 3), at(w * 0.64, 6), 2.4);
  s.c.spawn = at(south.x, south.y + 1);
  s.doorways({ one: 0.5, two: [0.36, 0.64], three: [0.24, 0.5, 0.76] }, () => 4.5, [at(c.x, c.y - 7), at(c.x - 4, c.y - 6), at(c.x + 4, c.y - 6)]);
  s.area('heart', c.x, c.y, 5, 5);
  const a = rng.range(0, TAU);
  s.c.landmark = at(c.x + Math.cos(a) * 6.8, c.y - Math.abs(Math.sin(a)) * 5.4);
  s.pylons.push(at(c.x - 6, c.y + 3.4));
  s.bubbles.push({ x: c.x + (rng.chance(0.5) ? 4 : -4), y: c.y + 1, r: 4 });
  s.bells.push({ x: c.x + (rng.chance(0.5) ? 4.4 : -4.4), y: c.y + 1.4, r: 4.4 });
}
