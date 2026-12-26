/**
 * The map: 127 hexes around the hearth, numbered from the middle outwards. Number 0 is the hearth itself.
 * Metres run along x (right) and z (away from the camera).
 */
export const RINGS = 6;
/** From the middle of one hex to the middle of the next. */
export const D = 2.2;
const ROW = D * Math.sqrt(3) / 2;

export interface Hex { q: number; r: number; x: number; z: number; ring: number }
/** The six ways out of a hex, anticlockwise from the right. */
export const DIRS: readonly [number, number][] = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]];
export const ROADS = ['east', 'north-east', 'north-west', 'west', 'south-west', 'south-east'];

const at = (q: number, r: number): Hex => ({ q, r, x: D * (q + r / 2), z: ROW * r, ring: (Math.abs(q) + Math.abs(r) + Math.abs(q + r)) / 2 });

export const HEXES: Hex[] = [at(0, 0)];
for (let n = 1; n <= RINGS; n++) {
  let q = n, r = 0; // start in the east and walk round
  for (let side = 0; side < 6; side++) for (let i = 0; i < n; i++) {
    HEXES.push(at(q, r));
    const [dq, dr] = DIRS[(side + 2) % 6]; q += dq; r += dr;
  }
}
const SPAN = RINGS * 2 + 1, TABLE = new Array<number>(SPAN * SPAN).fill(-1);
HEXES.forEach((h, i) => { TABLE[(h.q + RINGS) * SPAN + h.r + RINGS] = i; });

/** Which hex has these coordinates, or -1 when that is off the map. */
export const hexOf = (q: number, r: number) => (q < -RINGS || q > RINGS || r < -RINGS || r > RINGS ? -1 : TABLE[(q + RINGS) * SPAN + r + RINGS]);
/** The neighbours of every hex, in the order of DIRS, with -1 for off the map. */
export const NEXT: number[][] = HEXES.map((h) => DIRS.map(([q, r]) => hexOf(h.q + q, h.r + r)));
export const steps = (a: number, b: number) => { const p = HEXES[a], o = HEXES[b], q = p.q - o.q, r = p.r - o.r; return (Math.abs(q) + Math.abs(r) + Math.abs(q + r)) / 2; };
/** The outermost hex of each road. */
export const GATES = DIRS.map(([q, r]) => hexOf(q * RINGS, r * RINGS));

/** Which hex a point is in, or -1. */
export function hexAt(x: number, z: number): number {
  const r = z / ROW, q = x / D - r / 2, s = -q - r;
  let a = Math.round(q), b = Math.round(r); const c = Math.round(s), dq = Math.abs(a - q), dr = Math.abs(b - r), ds = Math.abs(c - s);
  if (dq > dr && dq > ds) a = -b - c; else if (dr > ds) b = -a - c;
  return hexOf(a, b);
}
const NEAR: number[][][] = HEXES.map(() => []);
/** Every hex within n steps, itself included. */
export function within(h: number, n: number): number[] {
  return (NEAR[h][n] ??= HEXES.map((_, i) => i).filter((i) => steps(h, i) <= n));
}

/** Shapes that works come in. `rot` turns them, a sixth of a circle at a time. */
export type Shape = 'one' | 'pair' | 'line' | 'bend' | 'patch';
const ARMS: Record<Shape, number[]> = { one: [], pair: [0], line: [0, 3], bend: [0, 2], patch: [0, 1] };
/** The hexes a shape covers. Any part that falls off the map is -1. */
export const cover = (shape: Shape, h: number, rot: number): number[] => [h, ...ARMS[shape].map((a) => NEXT[h][(a + rot) % 6])];
