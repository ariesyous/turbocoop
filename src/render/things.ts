/** What stands still or flies: walls, towers and traps, arrows and kegs, and patches of ground where something is going on. */
import { D } from '../sim/hex';
import { Geo } from './geo';
import type { Look, Parts } from './models';

const WOOD = 0x8a5a36, CUT = 0xe0b878, BEAM = 0x6a4630, STONE = 0x9a98a4, DARK = 0x3c3c46, GOLD = 0xf6bf26, RED = 0xd9483b;
const one = (f: (g: Geo) => Geo, ink?: number) => (i: number): Parts => ({ torso: { geo: f(new Geo(ink ?? i)) } });

/** One hex of each work. Long ones run along x, and are turned to face the way they were laid. */
const WORKS: Record<string, (ink: number) => Parts> = {
  palisade: one((g) => { for (let i = 0; i < 6; i++) { const x = (i - 2.5) * (D / 6), h = 1.35 + (i % 2) * 0.14; g.cyl(x, h / 2, 0, 0.2, 0.18, h, 6, i % 2 ? WOOD : 0x9a6a42).cyl(x, h + 0.17, 0, 0.18, 0, 0.36, 6, CUT); } return g.box(0, 0.86, 0.2, D, 0.13, 0.08, BEAM); }),
  stonewall: one((g) => { g.box(0, 0.5, 0, D * 1.02, 1.0, 0.62, STONE).box(0, 1.06, 0, D * 1.04, 0.16, 0.76, 0xb4b2be); for (let i = 0; i < 3; i++) g.box((i - 1) * 0.76, 1.32, 0, 0.42, 0.38, 0.7, STONE); return g.box(-0.5, 0.42, -0.32, 0.5, 0.22, 0.04, 0x7f7d8a, { ink: 0 }).box(0.4, 0.68, -0.32, 0.46, 0.2, 0.04, 0x7f7d8a, { ink: 0 }).box(-0.5, 0.42, 0.32, 0.5, 0.22, 0.04, 0x7f7d8a, { ink: 0 }).box(0.4, 0.68, 0.32, 0.46, 0.2, 0.04, 0x7f7d8a, { ink: 0 }); }),
  spikes: one((g) => { g.cyl(0, 0.03, 0, 0.98, 0.98, 0.06, 6, 0x5a4a3a); for (const [x, z] of [[0, 0], [0.5, 0.2], [-0.5, 0.2], [0.26, -0.46], [-0.26, -0.46], [0, 0.56], [0.72, -0.24], [-0.72, -0.24]]) g.cyl(x, 0.3, z, 0.1, 0, 0.56, 5, 0xcfd4de, { rx: z * 0.4, rz: -x * 0.4 }); return g; }),
  snare: one((g) => { g.cyl(0, 0.02, 0, 1.06, 1.06, 0.05, 9, 0x4a4030, { ink: 0 }).cyl(0.1, 0.05, 0.1, 0.78, 0.78, 0.04, 8, 0x5f5038, { ink: 0 }); for (const [x, z, r] of [[0.4, 0.3, 0.16], [-0.5, 0.1, 0.12], [0.1, -0.5, 0.14]]) g.ball(x, 0.06, z, r, r * 0.7, r, 0x7a6a48, { n: 6, ink: 0.02 }); return g.box(-0.4, 0.2, -0.5, 0.05, 0.4, 0.05, 0x6f8a4a, { rz: 0.2 }).box(-0.5, 0.24, -0.4, 0.05, 0.5, 0.05, 0x6f8a4a, { rz: -0.15 }); }),
  tower: (ink) => {
    const g = new Geo(ink); for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.box(x * 0.5, 1.0, z * 0.5, 0.16, 2.0, 0.16, BEAM, { rz: x * 0.06, rx: -z * 0.06 });
    g.box(0, 1.0, 0.52, 1.1, 0.1, 0.08, WOOD, { rz: 0.5 }).box(0, 1.0, -0.52, 1.1, 0.1, 0.08, WOOD, { rz: -0.5 }).box(0, 2.0, 0, 1.36, 0.14, 1.36, WOOD);
    for (const s of [-1, 1]) g.box(s * 0.62, 2.28, 0, 0.1, 0.46, 1.36, 0x9a6a42).box(0, 2.28, s * 0.62, 1.36, 0.46, 0.1, 0x9a6a42);
    return { torso: { geo: g }, head: { geo: new Geo(ink).box(0, 0.36, 0, 0.42, 0.62, 0.32, 0x5f9a4a).box(0, 0.8, 0, 0.36, 0.34, 0.34, 0xd99a6c).box(0, 0.96, -0.02, 0.44, 0.16, 0.42, 0x5f9a4a, { taper: 0.6 }).box(0.24, 0.5, 0.36, 0.06, 0.8, 0.07, WOOD).box(0.24, 0.5, 0.3, 0.02, 0.76, 0.02, 0xf7ecd2, { ink: 0 }), at: [0, 2.0, 0] } };
  },
  scarecrow: one((g) => g.box(0, 0.8, 0, 0.12, 1.6, 0.12, BEAM).box(0, 1.2, 0, 1.5, 0.11, 0.11, BEAM).box(0, 1.06, 0, 0.62, 0.7, 0.36, RED, { taper: 1.1 }).box(-0.72, 1.18, 0, 0.3, 0.2, 0.2, CUT, { taper: 0.5 }).box(0.72, 1.18, 0, 0.3, 0.2, 0.2, CUT, { taper: 0.5 }).box(0, 0.62, 0, 0.6, 0.24, 0.34, CUT, { taper: 0.8 }).ball(0, 1.68, 0, 0.27, 0.27, 0.27, 0xe8a03a, { n: 8 }).box(-0.1, 1.72, 0.24, 0.08, 0.09, 0.05, 0x2a1c18, { ink: 0 }).box(0.1, 1.72, 0.24, 0.08, 0.09, 0.05, 0x2a1c18, { ink: 0 }).cyl(0, 1.9, 0, 0.52, 0.5, 0.07, 9, 0x6a5a3a).cyl(0, 2.08, 0, 0.26, 0.1, 0.36, 7, 0x6a5a3a)),
  brazier: (ink) => ({ torso: { geo: new Geo(ink).cyl(0, 0.08, 0, 0.5, 0.4, 0.16, 7, STONE).cyl(0, 0.56, 0, 0.13, 0.13, 0.86, 6, DARK).cyl(0, 1.08, 0, 0.3, 0.58, 0.36, 8, DARK).cyl(0, 1.24, 0, 0.48, 0.48, 0.08, 8, 0xff8a3a, { glow: true, ink: 0 }) }, flame: { geo: new Geo(0).cyl(0, 0.5, 0, 0.42, 0.03, 1.0, 6, 0xff7a2a, { glow: true }).cyl(0.1, 0.4, -0.16, 0.24, 0.02, 0.84, 6, 0xffd24a, { glow: true }), at: [0, 1.2, 0] } }),
  bell: (ink) => ({ torso: { geo: new Geo(ink).box(-0.62, 0.9, 0, 0.16, 1.8, 0.2, BEAM).box(0.62, 0.9, 0, 0.16, 1.8, 0.2, BEAM).box(0, 1.86, 0, 1.6, 0.16, 0.24, BEAM).box(0, 2.04, 0, 1.8, 0.14, 0.7, RED, { taper: 0.7 }) }, head: { geo: new Geo(ink).cyl(0, -0.4, 0, 0.44, 0.2, 0.62, 9, GOLD).cyl(0, -0.72, 0, 0.5, 0.46, 0.08, 9, 0xd8a01e).ball(0, -0.8, 0, 0.12, 0.12, 0.12, DARK, { n: 6 }), at: [0, 1.76, 0] } }),
  hives: one((g) => { for (const [x, z, s] of [[-0.42, 0.1, 1], [0.42, 0.24, 0.9], [0.06, -0.42, 0.8]]) { g.box(x, 0.1, z, 0.6 * s, 0.14, 0.6 * s, BEAM); for (let k = 0; k < 3; k++) g.cyl(x, (0.28 + k * 0.2) * s, z, (0.32 - k * 0.07) * s, (0.3 - k * 0.09) * s, 0.22 * s, 8, k % 2 ? 0xe8b84a : 0xd8a038); g.box(x, 0.28 * s, z - 0.3 * s, 0.14, 0.1, 0.06, 0x2a1c18, { ink: 0 }); } return g; }),
  lamp: one((g) => g.cyl(0, 0.12, 0, 0.5, 0.4, 0.24, 8, 0x7a7888).cyl(0, 1.0, 0, 0.12, 0.08, 1.7, 6, 0x5a5668).cyl(0, 1.92, 0, 0.18, 0.32, 0.18, 6, 0x5a5668).cyl(0, 2.24, 0, 0.26, 0.32, 0.5, 6, 0xffd34d, { glow: true }).cyl(0, 2.62, 0, 0.44, 0.06, 0.34, 6, 0x5a5668).ball(0, 2.84, 0, 0.09, 0.09, 0.09, 0xfff2b0, { n: 5, glow: true })),
  fieldforge: (ink) => ({ torso: { geo: new Geo(ink).box(-0.3, 0.42, 0.2, 0.96, 0.84, 0.9, STONE).box(-0.3, 1.2, 0.3, 0.56, 0.9, 0.56, 0x8a8894, { taper: 0.7 }).box(-0.3, 0.44, -0.27, 0.5, 0.4, 0.05, 0xff8a3a, { glow: true, ink: 0 }).box(0.56, 0.26, -0.3, 0.36, 0.52, 0.36, BEAM).box(0.56, 0.62, -0.3, 0.76, 0.2, 0.34, DARK).box(0.98, 0.64, -0.3, 0.2, 0.12, 0.2, DARK, { taper: 0.5 }) }, flame: { geo: new Geo(0).cyl(0, 0.26, 0, 0.2, 0.02, 0.56, 6, 0xff9a3a, { glow: true }), at: [-0.3, 1.6, 0.3] } }),
  ballista: (ink) => ({ torso: { geo: new Geo(ink).cyl(0, 0.16, 0, 0.72, 0.62, 0.32, 8, STONE).box(0, 0.62, 0, 0.3, 0.7, 0.3, BEAM).box(0, 0.4, 0, 1.0, 0.14, 0.2, WOOD).box(0, 0.4, 0, 0.2, 0.14, 1.0, WOOD) }, head: { geo: new Geo(ink).box(0, 0.1, 0.1, 0.22, 0.2, 1.7, WOOD).box(-0.52, 0.14, 0.66, 0.96, 0.13, 0.16, BEAM, { ry: 0.42 }).box(0.52, 0.14, 0.66, 0.96, 0.13, 0.16, BEAM, { ry: -0.42 }).box(0, 0.24, 0.3, 0.09, 0.08, 1.5, 0xcfd4de).box(0, 0.24, 1.14, 0.2, 0.1, 0.3, 0xcfd4de, { taper: 0.4 }).box(0, 0.12, -0.6, 0.4, 0.22, 0.2, GOLD), at: [0, 0.96, 0] } }),
};
export const workLook = (k: string): Look => ({ make: WORKS[k], size: 1 });
export const hasWork = (k: string) => !!WORKS[k];

/** Everything loosed, thrown or spat. They all point along z. */
const SHOTS: Record<string, (ink: number) => Parts> = {
  arrow: one((g) => g.box(0, 0, 0, 0.08, 0.08, 0.8, CUT, { ink: 0.02 }).box(0, 0, 0.48, 0.17, 0.17, 0.2, 0xf4f6fa, { taper: 0.3, glow: true }).box(0, 0, -0.4, 0.24, 0.05, 0.2, RED, { ink: 0.02 })),
  keg: one((g) => g.cyl(0, 0, 0, 0.24, 0.24, 0.46, 7, 0x6a4426).cyl(0, 0, 0, 0.27, 0.27, 0.1, 7, DARK).box(0, 0.32, 0, 0.08, 0.2, 0.08, 0xffd24a, { glow: true })),
  ember: one((g) => g.ball(0, 0, 0, 0.24, 0.24, 0.24, 0xff8a3a, { n: 6, glow: true }).box(0, 0, 0, 0.32, 0.32, 0.32, 0xffd34d, { glow: true, ry: 0.8, rz: 0.8, ink: 0 })),
  ice: one((g) => g.cyl(0, 0, 0, 0.17, 0, 0.7, 5, 0xbfeaff, { glow: true, rx: 1.57 }).cyl(0, 0, -0.3, 0, 0.17, 0.24, 5, 0x8fd0f4, { glow: true, rx: 1.57 })),
  dark: one((g) => g.ball(0, 0, 0, 0.24, 0.24, 0.3, 0x5a3a8a, { n: 6 }).box(0, 0, 0, 0.26, 0.26, 0.26, 0xd8a8ff, { glow: true, rx: 0.8, rz: 0.8, ink: 0 })),
  spit: one((g) => g.ball(0, 0, 0, 0.27, 0.24, 0.3, 0x8ad04a, { n: 6, glow: true }).ball(0.14, 0.14, -0.2, 0.12, 0.12, 0.12, 0xc8f07a, { n: 5, glow: true, ink: 0 })),
};
export const shotLook = (k: string): Look => ({ make: SHOTS[k] ?? SHOTS.arrow, size: 1.15 });
/** What sticks out of the ground where a call has landed. */
const GROWTH: Record<string, (ink: number) => Parts> = {
  roots: one((g) => { for (let i = 0; i < 3; i++) { const a = i * 2.1; g.box(Math.sin(a) * 0.2, 0.3, Math.cos(a) * 0.2, 0.13, 0.8, 0.13, i ? 0x6a8a3a : 0x5a4a30, { rx: Math.cos(a) * 0.6, rz: -Math.sin(a) * 0.6, taper: 0.2 }); } return g; }),
  frost: one((g) => g.cyl(0, 0.34, 0, 0.2, 0, 0.8, 5, 0xbfe9ff, { glow: true, rz: 0.2 }).cyl(0.2, 0.2, 0.1, 0.13, 0, 0.5, 5, 0xe8f8ff, { glow: true, rz: -0.4 })),
  fallen: one((g) => g.box(0, 0.34, 0, 0.5, 0.68, 0.14, 0x9a9da6, { taper: 0.82 }).box(0, 0.44, 0.08, 0.24, 0.06, 0.03, 0x5a5d68).box(0, 0.42, 0.08, 0.06, 0.24, 0.03, 0x5a5d68)),
};
export const growthLook = (k: string): Look => ({ make: GROWTH[k], size: 1 });
