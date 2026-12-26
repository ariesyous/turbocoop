/** What the ground is like, and which way monsters walk over it. */
import { T } from '../config/tuning';
import { byKind } from './cards';
import { GATES, HEXES, NEXT, steps } from './hex';
import { MAP, pick, roll, stream } from './rng';
import { barred, GROUND, type Side, type Work } from './types';

/** A map for a seed: clumps of trees, a pond, and a few hexes worth fighting for. */
export function makeGround(seed: number): number[] {
  const s = stream(seed, MAP);
  for (;;) {
    const g = new Array<number>(HEXES.length).fill(GROUND.clear);
    const open = (h: number) => h > 0 && g[h] === GROUND.clear && HEXES[h].ring >= 3 && !GATES.some((q) => steps(q, h) <= 1);
    const clump = (what: number, size: number) => { let h = 37 + roll(s, 90); for (let i = 0; i < size; i++) { if (open(h)) g[h] = what; const n = pick(s, NEXT[h]); if (n > 0) h = n; } };
    for (let i = 0; i < 5; i++) clump(GROUND.woods, 3);
    clump(GROUND.pond, 5);
    for (const [what, n] of [[GROUND.high, 3], [GROUND.spring, 2], [GROUND.iron, 2]]) for (let i = 0; i < n;) { const h = 7 + roll(s, 84); if (g[h] === GROUND.clear) { g[h] = what; i++; } }
    const { far } = routes(g, []);
    if (GATES.every((h) => far[h] < 12)) return g;
  }
}

const blocks = (w: Work) => !byKind[w.k].work!.trap;
/** The wall, tower or the like standing on a hex, if any. Traps do not count. */
export const wallOn = (s: Side, h: number) => s.works.find((w) => w.hex === h && w.hp > 0 && blocks(w));
export const trapOn = (s: Side, h: number) => s.works.find((w) => w.hex === h && !blocks(w));

/** For every hex, the next one on the best way to the hearth, and how far that is. Walls count as a few steps extra. */
export function routes(ground: number[], works: Work[]): { flow: number[]; far: number[] } {
  const cost: number[] = ground.map((g) => (barred(g) ? 1e6 : 1)), far = ground.map(() => 1e9), flow = ground.map(() => 0), done = ground.map(() => false);
  for (const w of works) if (w.hp > 0 && blocks(w)) cost[w.hex] = 1 + T.wallCost;
  far[0] = 0;
  for (;;) {
    let h = -1; for (let i = 0; i < far.length; i++) if (!done[i] && far[i] < 1e6 && (h < 0 || far[i] < far[h])) h = i;
    if (h < 0) return { flow, far };
    done[h] = true;
    // The price of a wall is paid on the way out of its hex, seen from the hearth.
    for (const n of NEXT[h]) if (n >= 0 && far[h] + cost[n] < far[n]) { far[n] = far[h] + cost[n]; flow[n] = h; }
  }
}
export function reroute(s: Side) { const r = routes(s.ground, s.works); s.flow = r.flow; s.far = r.far; }
/** The way in from a road, hex by hex. */
export function route(s: Side, gate: number): number[] { const out = [GATES[gate]]; while (out[out.length - 1] !== 0 && out.length < 60) out.push(s.flow[out[out.length - 1]]); return out; }
