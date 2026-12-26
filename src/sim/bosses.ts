/** What each boss does besides hitting people. `t` is a boss's own clock and `n` counts what it has already done. */
import { away, type Ctx, emit, heal, monster, stun, zone } from './combat';
import { FOES } from './foes';
import { hexAt } from './hex';
import { range } from './rng';
import { type Body, TICK } from './types';

/** More of them, close by. */
function bring(c: Ctx, b: Body, k: string, n: number, r = 2.4) {
  for (let i = 0; i < n; i++) { const a = [[1, 0], [-0.5, 0.87], [-0.5, -0.87], [0.5, 0.87], [0.5, -0.87], [-1, 0]][i % 6]; const m = monster(c.w, k, b.x + a[0] * r + range(c.w, -0.3, 0.3), b.z + a[1] * r + range(c.w, -0.3, 0.3)); m.home = b.home; m.stunT = 0.6; c.s.bodies.push(m); c.foes.push(m); }
}
/** The strongest of your folk who are still up and awake. */
const best = (c: Ctx, n: number) => c.folk.filter((o) => o.hp > 0 && o.stunT <= 0).sort((p, q) => q.dmg * q.max - p.dmg * p.max || p.id - q.id).slice(0, n);
/** Mark the ground, then hit it. */
const mark = (c: Ctx, x: number, z: number, r: number, t: number, dmg: number, o: { burn?: number; stun?: number } = {}) => zone(c, { k: 'mark', foe: true, x, z, r, t, dmg, burn: o.burn ?? 0, stun: o.stun ?? 0 });
const every = (b: Body, s: number) => { if (b.t < s) return false; b.t = 0; return true; };

export function bossStep(c: Ctx, b: Body) {
  if (b.hp <= 0 || b.stunT > 0) return;
  // Nothing starts until it has set foot on the map.
  if (hexAt(b.x, b.z) < 0) return;
  b.t += TICK; const left = b.hp / b.max, say = (k: 'howl' | 'raise', s = '') => emit(c.w, c.side, k, b.x, b.z, 0, s);
  switch (b.k) {
    case 'greyjaw': if (left < 0.68 - b.n * 0.33 && b.n < 2) { b.n++; say('howl'); bring(c, b, 'wolf', 4); } break;
    case 'chief': if (every(b, 11)) { say('howl'); bring(c, b, 'bandit', 1); bring(c, b, 'bowman', 1, 3); } break;
    case 'king': if (every(b, 12)) { say('raise'); bring(c, b, 'hollow', 2, 3); } break;
    case 'broodmother':
      if (every(b, 6)) { b.n++; if (b.n % 2) { say('raise'); bring(c, b, 'spider', 3); } else for (const o of best(c, 2)) { stun(o, 2.5); emit(c.w, c.side, 'stun', o.x, o.z, 0, 'web'); } } break;
    case 'miremother':
      if (b.hurtT <= 0) heal(c, b, 20 * TICK, true);
      if (every(b, 6)) { say('howl'); for (const o of best(c, 2)) { mark(c, o.x, o.z, 2, 1.3, b.dmg * 0.8); } zone(c, { k: 'mud', foe: true, x: b.x, z: b.z, r: 3.5, t: 5, dps: 6, slow: true }); } break;
    case 'giant': if (every(b, 8)) { say('howl'); for (const o of best(c, 2)) mark(c, o.x, o.z, 2.3, 1.2, b.dmg * 0.7, { stun: 0.8 }); } break;
    case 'drake': if (every(b, 6.5)) { say('howl'); const o = best(c, 1)[0]; const x = o?.x ?? 0, z = o?.z ?? 0, d = away(b, { x, z }) || 1; for (let i = 1; i <= 4; i++) mark(c, b.x + ((x - b.x) / d) * i * 2.3, b.z + ((z - b.z) / d) * i * 2.3, 1.7, 0.8 + i * 0.12, b.dmg * 0.75, { burn: 9 }); } break;
    case 'regent': if (every(b, 8)) { b.n++; if (b.n % 2) { say('raise'); bring(c, b, 'revenant', 1, 3); } else for (const o of best(c, 3)) { stun(o, 3); emit(c.w, c.side, 'stun', o.x, o.z, 0, 'sleep'); } } break;
  }
}
export const isBoss = (k: string) => !!FOES[k]?.boss;
