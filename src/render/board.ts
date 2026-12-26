/** The ground the village stands on: hexes, trees, water, the roads in and the hearth in the middle. It is built again whenever a new land moves in. */
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { Scene } from '@babylonjs/core/scene';
import { D, GATES, hexAt, HEXES, NEXT } from '../sim/hex';
import { type Land } from '../sim/lands';
import { GROUND } from '../sim/types';
import { Geo, rand, ring } from './geo';
import type { Materials } from './materials';

/** How far high ground sticks up. */
const RISE = 0.5;
export const lift = (ground: number[], x: number, z: number) => { const h = hexAt(x, z); return h > 0 && ground[h] === GROUND.high ? RISE : 0; };
/** The corners of a hex, pointy side up. */
export const corners = (x: number, z: number, r: number): [number, number][] => Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * Math.PI * 2; return [x + Math.sin(a) * r, z + Math.cos(a) * r]; });
const R = D / Math.sqrt(3);
const shade = (c: number, k: number) => [16, 8, 0].reduce((n, s) => n | (Math.max(0, Math.min(255, Math.round(((c >> s) & 255) * k))) << s), 0);

/** A tree of the sort that grows in that land. */
function tree(g: Geo, x: number, z: number, s: number, land: Land, i: number, y0 = 0) {
  const c = land.leaf[i % 2], trunk = land.trunk, turn = i * 2.4, lean = (rand(i) - 0.5) * 0.3;
  const limb = (y: number, len: number, up: number, ry: number) => g.box(x + Math.cos(ry) * len * 0.4 * s, y0 + y * s, z - Math.sin(ry) * len * 0.4 * s, len * s, 0.14 * s, 0.14 * s, trunk, { ry, rz: up });
  switch (land.tree) {
    case 'pine': g.cyl(x, y0 + 0.4 * s, z, 0.22 * s, 0.18 * s, 0.8 * s, 5, trunk).cyl(x, y0 + 1.5 * s, z, 1.1 * s, 0.2 * s, 1.5 * s, 7, c).cyl(x, y0 + 2.5 * s, z, 0.8 * s, 0, 1.5 * s, 7, land.leaf[2]); break;
    case 'thorn': g.cyl(x, y0 + 0.8 * s, z, 0.3 * s, 0.16 * s, 1.6 * s, 5, trunk, { rz: lean }).cyl(x, y0 + 1.9 * s, z, 1.3 * s, 0.2, 1.2 * s, 6, c).cyl(x, y0 + 2.7 * s, z, 0.95 * s, 0, 1.3 * s, 6, land.leaf[2]); if (i % 3 === 0) g.ball(x + 0.8 * s, y0 + 0.8 * s, z, 0.2 * s, 0.3 * s, 0.2 * s, 0xe8eef0, { n: 6 }); break;
    case 'willow': g.cyl(x, y0 + 0.7 * s, z, 0.3 * s, 0.2 * s, 1.4 * s, 5, trunk).ball(x, y0 + 1.9 * s, z, 1.25 * s, 0.8 * s, 1.25 * s, c, { n: 7 }); for (let k = 0; k < 5; k++) { const a = turn + k * 1.25; g.box(x + Math.sin(a) * 1.05 * s, y0 + 1.25 * s, z + Math.cos(a) * 1.05 * s, 0.32 * s, 1.1 * s, 0.14 * s, land.leaf[(i + 1) % 3], { taper: 1.6, ry: a, ink: 0 }); } break;
    case 'snowpine': g.cyl(x, y0 + 0.4 * s, z, 0.22 * s, 0.18 * s, 0.8 * s, 5, trunk); for (let k = 0; k < 3; k++) { const r = (1.15 - k * 0.28) * s, y = y0 + (1.3 + k * 0.75) * s; g.cyl(x, y, z, r, 0.05, 1.2 * s, 6, c).cyl(x, y + 0.36 * s, z, r * 0.52, 0, 0.55 * s, 6, 0xf2f6fc, { ink: 0 }); } break;
    case 'charred': g.cyl(x, y0 + 1.1 * s, z, 0.26 * s, 0.07 * s, 2.2 * s, 5, trunk, { rz: lean }); limb(1.3, 1.2, 0.5, turn); limb(1.8, 0.9, 0.6, turn + 2.6); if (i % 3 === 0) g.box(x + 0.18 * s, y0 + 0.1, z + 0.2, 0.3, 0.14, 0.3, 0xff8a3a, { glow: true, ink: 0 }); break;
    default: g.cyl(x, y0 + s, z, 0.28 * s, 0.09 * s, 2 * s, 5, trunk, { rz: lean }); limb(1.2, 1.4, 0.45, turn); limb(1.6, 1.0, 0.7, turn + 2.2); limb(1.9, 0.7, 0.9, turn + 4.1);
  }
}
/** A small home. Nobody walks through somebody's kitchen, so it blocks the way like trees do. */
function cottage(g: Geo, x: number, z: number, i: number) {
  const ry = Math.atan2(-x, -z), roof = [0xb5533c, 0x4f7a9a, 0x8a6a3a, 0x6a8a4a][i % 4], s = Math.sin(ry), c = Math.cos(ry), at = (a: number, b: number): [number, number] => [x + a * c + b * s, z - a * s + b * c];
  g.box(x, 0.12, z, 1.66, 0.24, 1.5, 0x8c8a90, { ry }).box(x, 0.66, z, 1.5, 1.0, 1.3, 0xe6d3ae, { ry }).box(x, 1.5, z, 1.96, 0.86, 1.8, roof, { taper: 0.24, ry }).box(x, 1.12, z, 2.02, 0.1, 1.86, 0x6a4630, { ry });
  const [dx, dz] = at(0, 0.67), [wx, wz] = at(0.48, 0.67), [vx, vz] = at(-0.48, 0.67), [cx, cz] = at(0.4, -0.2);
  g.box(dx, 0.55, dz, 0.36, 0.7, 0.06, 0x6a4630, { ry }).box(wx, 0.72, wz, 0.3, 0.3, 0.06, 0xffd58a, { ry, glow: true, ink: 0.03 }).box(vx, 0.72, vz, 0.3, 0.3, 0.06, 0xffd58a, { ry, glow: true, ink: 0.03 }).box(cx, 1.9, cz, 0.28, 0.6, 0.28, 0x8c8f98, { ry });
}

export interface Board { flame: Mesh; /** Homes and pools give a little light too. */ lamps: { x: number; z: number }[]; dispose(): void }

export function buildBoard(scene: Scene, mats: Materials, ground: number[], land: Land, seed: number, high: boolean): Board {
  const ink = high ? 0.06 : 0, meshes: Mesh[] = [], lamps: Board['lamps'] = [];
  const keep = (g: Geo, name: string, mat = mats.land) => { const m = g.build(name, scene); m.material = mat; m.alwaysSelectAsActiveMesh = true; meshes.push(m); return m; };
  const base = new Geo(0), up = new Geo(ink), wet = new Geo(0), dirt = shade(land.ground, 0.80), odd = (n: number) => rand(seed % 1000 + n);
  // Far ground, then the clearing, then every hex a little smaller than its place, so the gaps draw the grid.
  base.plate(ring(70, 40), -0.09, shade(land.ground, 0.72)).plate(ring(17.5, 40, 0, 0, 0.12), -0.06, shade(land.patch, 0.84));
  const onRoad = new Set<number>(); for (const gate of GATES) { let h = gate; for (let i = 0; i < 2; i++) { onRoad.add(h); h = NEXT[h].reduce((a, n) => (n >= 0 && HEXES[n].ring < HEXES[a].ring ? n : a), h); } }
  HEXES.forEach((h, i) => {
    const g = ground[i], c = i === 0 ? 0xb8a88a : HEXES[i].ring === 1 ? shade(dirt, 1.1) : onRoad.has(i) ? dirt : i % 3 ? land.ground : land.patch, tone = 0.94 + odd(i) * 0.1;
    if (g === GROUND.pond) { base.plate(corners(h.x, h.z, R * 0.985), -0.05, shade(land.patch, 0.7)); wet.plate(corners(h.x, h.z, R * 1.0), -0.03, land.pond); if (odd(i + 5) > 0.5) up.cyl(h.x + odd(i) - 0.5, 0, h.z + odd(i + 9) - 0.5, 0.26, 0.26, 0.05, 7, 0x5aa85a, { ink: 0.03 }); return; }
    if (g === GROUND.high) { up.cyl(h.x, RISE / 2 - 0.02, h.z, R * 1.02, R * 0.93, RISE, 6, land.rock); base.plate(corners(h.x, h.z, R * 0.9), RISE + 0.02, shade(c, 1.12)); return; }
    base.plate(corners(h.x, h.z, R * 0.955), 0, shade(c, tone));
    if (g === GROUND.spring) {
      wet.plate(ring(0.86, 9, h.x, h.z, 0.1), 0.02, 0x5fd0d8); lamps.push({ x: h.x, z: h.z });
      for (let k = 0; k < 7; k++) { const a = k * 0.9 + odd(i); up.ball(h.x + Math.sin(a) * 0.95, 0.08, h.z + Math.cos(a) * 0.95, 0.17, 0.15, 0.17, 0xcfd8dc, { n: 5, ink: ink * 0.6 }); }
    } else if (g === GROUND.iron) for (let k = 0; k < 5; k++) { const a = k * 1.3 + odd(i) * 6; up.ball(h.x + Math.sin(a) * 0.86, 0.12, h.z + Math.cos(a) * 0.86, 0.24, 0.26, 0.22, 0x55525e, { n: 5, ink: ink * 0.7 }).box(h.x + Math.sin(a) * 0.8, 0.32, h.z + Math.cos(a) * 0.8, 0.13, 0.13, 0.13, 0xe8803a, { ry: a, rx: 0.6, ink: 0, glow: true }); }
    else if (g === GROUND.woods) {
      if (land.act < 9 && HEXES[i].ring < 5 && odd(i + 30) < 0.45) { cottage(up, h.x, h.z, i); lamps.push({ x: h.x, z: h.z }); }
      else for (let k = 0; k < 3; k++) { const a = k * 2.1 + odd(i) * 6; tree(up, h.x + Math.sin(a) * 0.62, h.z + Math.cos(a) * 0.62, 0.62 + odd(i + k) * 0.26, land, i + k * 7); }
    } else if (i > 6 && odd(i + 60) > 0.72) { // a tuft or a stone by the edge, where nobody stands
      const a = odd(i + 61) * 6.28, x = h.x + Math.sin(a) * 0.98, z = h.z + Math.cos(a) * 0.98;
      if (odd(i + 62) > 0.4) up.box(x, 0.12, z, 0.3, 0.26, 0.3, land.leaf[2], { taper: 0.3, ry: a, ink: ink * 0.6 }); else up.ball(x, 0.08, z, 0.2, 0.15, 0.18, land.rock, { n: 5, ink: ink * 0.6 });
    }
  });
  // The dark wood all round, broken by six roads.
  for (let i = 0; i < 6; i++) { const g = HEXES[GATES[i]], x = g.x, z = g.z, nx = -z / 13.2, nz = x / 13.2; base.plate([[x * 0.98 + nx, z * 0.98 + nz], [x * 2.6 + nx * 1.5, z * 2.6 + nz * 1.5], [x * 2.6 - nx * 1.5, z * 2.6 - nz * 1.5], [x * 0.98 - nx, z * 0.98 - nz]], -0.04, dirt); }
  for (let i = 0, n = 0; n < (high ? 210 : 110) && i < 900; i++) {
    const a = odd(i * 3 + 100) * 6.2832, d = 14.8 + odd(i * 3 + 101) * odd(i * 3 + 102) * 24, x = Math.sin(a) * d, z = Math.cos(a) * d, turn = ((Math.atan2(z, x) / (Math.PI / 3)) % 1 + 1) % 1, off = Math.min(turn, 1 - turn) * (Math.PI / 3) * d;
    // Hexagons have corners, so keep clear of the map as well as the roads.
    if (off < 1.7 + (d - 14) * 0.05 || hexAt(x * 0.93, z * 0.93) >= 0 || (z < -19)) continue;
    tree(up, x, z, 0.95 + odd(i + 7) * 0.5, land, i); n++;
    if (n % 6 === 0) up.ball(x + 1.1, 0.2, z - 0.6, 0.5, 0.36, 0.44, land.rock, { n: 6 });
  }
  // The hearth: a ring of stones, crossed logs, and a bell to wake everybody.
  up.cyl(0, 0.1, 0, 1.12, 1.04, 0.2, 10, 0x8c8a90); for (let k = 0; k < 9; k++) { const a = (k / 9) * 6.2832; up.box(Math.sin(a) * 0.84, 0.32, Math.cos(a) * 0.84, 0.44, 0.34, 0.3, k % 2 ? 0x9a98a4 : 0x7f7d8a, { ry: a }); }
  for (let k = 0; k < 4; k++) up.cyl(0, 0.42, 0, 0.13, 0.11, 1.2, 6, 0x6a4426, { rz: 1.15, ry: k * 0.8 });
  const flame = new Geo(0).cyl(0, 0.55, 0, 0.5, 0.05, 1.5, 7, 0xff7a2a, { glow: true }).cyl(0.18, 0.4, 0.1, 0.3, 0.02, 1.0, 6, 0xffa93a, { glow: true, rz: -0.12 }).cyl(-0.2, 0.36, -0.06, 0.28, 0.02, 0.9, 6, 0xffa93a, { glow: true, rz: 0.14 }).cyl(0, 0.3, -0.1, 0.3, 0.02, 1.0, 6, 0xffe08a, { glow: true });
  keep(base, 'ground'); keep(up, 'raised'); if (!wet.empty) keep(wet, 'water', mats.water);
  const f = keep(flame, 'flame', mats.solid); f.position.y = 0.4;
  return { flame: f, lamps, dispose: () => { for (const m of meshes) m.dispose(); } };
}
