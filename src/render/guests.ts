/** Three visitors from Port Meridian, and what two of them make when they merge. */
import { Geo } from './geo';
import type { Look, Parts } from './models';

const G = (ink = 0.05) => new Geo(ink);
const TEAL = 0x1f9e9a, ORANGE = 0xf47b35, CREAM = 0xf7ecd2, COAL = 0x3a3d47, YELLOW = 0xf6bf26, STEEL = 0x8c98a8, SKIN = 0xd99a6c;
const MODELS: Record<string, () => Parts> = {
  // Bike courier: round helmet, wide visor, messenger bag, trailing scarf.
  quickstep: () => ({
    torso: { geo: G().box(0, 1.22, 0, 0.62, 0.72, 0.4, TEAL, { taper: 1.12 }).box(0, 0.84, 0, 0.6, 0.18, 0.42, ORANGE).box(0, 1.24, 0.03, 0.14, 0.95, 0.45, CREAM, { rz: 0.72 }).box(-0.28, 1.0, -0.36, 0.7, 0.52, 0.3, ORANGE).box(-0.28, 1.16, -0.4, 0.74, 0.2, 0.32, CREAM) },
    head: { geo: G().ball(0, 0.3, 0, 0.43, 0.42, 0.45, ORANGE, { n: 10 }).box(0, 0.26, 0.25, 0.66, 0.24, 0.42, 0x203040).box(0.12, 0.3, 0.45, 0.22, 0.07, 0.04, 0xeaffff, { ink: 0, glow: true }).box(0, 0.68, -0.05, 0.12, 0.12, 0.6, CREAM).cyl(0, -0.08, 0, 0.3, 0.26, 0.2, 7, CREAM), at: [0, 1.66, 0] },
    armL: { geo: G().box(0, -0.24, 0, 0.2, 0.52, 0.22, TEAL).box(0, -0.58, 0, 0.23, 0.24, 0.25, CREAM), at: [-0.45, 1.5, 0] },
    armR: { geo: G().box(0, -0.24, 0, 0.2, 0.52, 0.22, TEAL).box(0, -0.58, 0, 0.23, 0.24, 0.25, CREAM), at: [0.45, 1.5, 0] },
    legL: { geo: G().box(0, -0.3, 0, 0.25, 0.6, 0.28, 0x24555c).box(0, -0.66, 0.08, 0.28, 0.2, 0.5, CREAM).box(0, -0.75, 0.08, 0.3, 0.07, 0.54, ORANGE), at: [-0.18, 0.8, 0] },
    legR: { geo: G().box(0, -0.3, 0, 0.25, 0.6, 0.28, 0x24555c).box(0, -0.66, 0.08, 0.28, 0.2, 0.5, CREAM).box(0, -0.75, 0.08, 0.3, 0.07, 0.54, ORANGE), at: [0.18, 0.8, 0] },
    scarf0: { geo: G().box(0, 0, -0.26, 0.26, 0.1, 0.54, CREAM), at: [0.1, 1.62, -0.24] },
    scarf1: { geo: G().box(0, 0, -0.26, 0.24, 0.09, 0.54, ORANGE), at: [0, 0, -0.5], on: 'scarf0' },
    scarf2: { geo: G().box(0, 0, -0.26, 0.22, 0.08, 0.54, CREAM), at: [0, 0, -0.5], on: 'scarf1' },
    scarf3: { geo: G().box(0, 0, -0.22, 0.18, 0.07, 0.46, ORANGE), at: [0, 0, -0.5], on: 'scarf2' },
  }),
  // Dockworker: welding mask, tool harness, enormous gravity gauntlets.
  tonnage: () => ({
    torso: { geo: G().box(0, 1.42, 0, 1.0, 0.95, 0.66, COAL, { taper: 1.32 }).box(0, 0.9, 0, 0.98, 0.22, 0.7, 0x6b4a34).box(0, 0.9, 0.35, 0.28, 0.24, 0.08, YELLOW).box(-0.3, 1.45, 0.02, 0.16, 0.98, 0.9, YELLOW).box(0.3, 1.45, 0.02, 0.16, 0.98, 0.9, YELLOW).cyl(0, 1.55, -0.48, 0.24, 0.24, 0.7, 8, STEEL) },
    head: { geo: G().box(0, 0.24, 0, 0.5, 0.5, 0.48, SKIN).box(0, 0.26, 0.2, 0.62, 0.62, 0.24, STEEL, { taper: 0.86 }).box(0, 0.32, 0.33, 0.44, 0.13, 0.06, 0xffb63d, { ink: 0.02, glow: true }).box(0, 0.52, -0.06, 0.62, 0.18, 0.56, COAL), at: [0, 1.92, 0.05] },
    armL: { geo: G().box(0, -0.2, 0, 0.36, 0.5, 0.38, COAL).box(0, -0.78, 0.02, 0.66, 0.74, 0.7, YELLOW, { taper: 0.84 }).box(0, -0.62, 0.02, 0.7, 0.12, 0.74, COAL).box(0, -1.17, 0.02, 0.42, 0.06, 0.46, 0xffe9a8, { ink: 0, glow: true }), at: [-0.82, 1.78, 0] },
    armR: { geo: G().box(0, -0.2, 0, 0.36, 0.5, 0.38, COAL).box(0, -0.78, 0.02, 0.66, 0.74, 0.7, YELLOW, { taper: 0.84 }).box(0, -0.62, 0.02, 0.7, 0.12, 0.74, COAL).box(0, -1.17, 0.02, 0.42, 0.06, 0.46, 0xffe9a8, { ink: 0, glow: true }), at: [0.82, 1.78, 0] },
    legL: { geo: G().box(0, -0.28, 0, 0.38, 0.56, 0.42, 0x565b6b).box(0, -0.68, 0.06, 0.44, 0.3, 0.6, 0x6b4a34), at: [-0.27, 0.84, 0] },
    legR: { geo: G().box(0, -0.28, 0, 0.38, 0.56, 0.42, 0x565b6b).box(0, -0.68, 0.06, 0.44, 0.3, 0.6, 0x6b4a34), at: [0.27, 0.84, 0] },
  }),
  // The merge: a sprinting locomotive of a person, all vents, plough and headlamp.
  freight: () => ({
    torso: { geo: G(0.06).box(0, 1.6, 0, 1.15, 1.05, 0.85, COAL, { taper: 1.35 }).box(0, 0.98, 0, 1.12, 0.24, 0.88, ORANGE).box(0, 1.5, 0.5, 1.0, 0.8, 0.3, ORANGE, { taper: 0.5, rx: 0.25 }).box(-0.3, 1.5, 0.66, 0.12, 0.7, 0.12, CREAM, { rx: 0.25 }).box(0.3, 1.5, 0.66, 0.12, 0.7, 0.12, CREAM, { rx: 0.25 }).cyl(-0.38, 2.2, -0.5, 0.17, 0.24, 1.0, 8, STEEL, { rx: -0.35 }).cyl(0.38, 2.2, -0.5, 0.17, 0.24, 1.0, 8, STEEL, { rx: -0.35 }).box(0, 1.6, -0.5, 0.9, 0.7, 0.3, TEAL) },
    head: { geo: G(0.06).box(0, 0.28, 0, 0.66, 0.62, 0.62, TEAL, { taper: 0.84 }).cyl(0, 0.3, 0.34, 0.27, 0.27, 0.16, 10, YELLOW, { rx: Math.PI / 2 }).cyl(0, 0.3, 0.42, 0.2, 0.2, 0.06, 10, 0xfffbe0, { rx: Math.PI / 2, ink: 0, glow: true }), at: [0, 2.16, 0.08] },
    armL: { geo: G(0.06).box(0, -0.24, 0, 0.4, 0.6, 0.42, TEAL).box(0, -0.9, 0.02, 0.76, 0.84, 0.8, YELLOW, { taper: 0.84 }).box(0, -0.72, 0.02, 0.8, 0.14, 0.84, ORANGE), at: [-0.98, 2.04, 0] },
    armR: { geo: G(0.06).box(0, -0.24, 0, 0.4, 0.6, 0.42, TEAL).box(0, -0.9, 0.02, 0.76, 0.84, 0.8, YELLOW, { taper: 0.84 }).box(0, -0.72, 0.02, 0.8, 0.14, 0.84, ORANGE), at: [0.98, 2.04, 0] },
    legL: { geo: G(0.06).box(0, -0.32, 0, 0.44, 0.64, 0.5, 0x24555c).box(0, -0.74, 0.08, 0.5, 0.34, 0.74, CREAM).box(0, -0.9, 0.08, 0.54, 0.08, 0.78, ORANGE), at: [-0.32, 0.95, 0] },
    legR: { geo: G(0.06).box(0, -0.32, 0, 0.44, 0.64, 0.5, 0x24555c).box(0, -0.74, 0.08, 0.5, 0.34, 0.74, CREAM).box(0, -0.9, 0.08, 0.54, 0.08, 0.78, ORANGE), at: [0.32, 0.95, 0] },
  }),
  // Surveyor with a head for heights: long violet coat, coral sash, flat eyeshade, drawings rolled on the back.
  plumbline: () => {
    const V = 0x6a48c8, CORAL = 0xff8067, DEEP = 0x3a2a6b;
    const arm = () => G().box(0, -0.26, 0, 0.21, 0.56, 0.23, V).box(0, -0.5, 0, 0.27, 0.12, 0.29, CORAL).box(0, -0.64, 0, 0.2, 0.2, 0.22, CREAM);
    const leg = () => G().box(0, -0.34, 0, 0.22, 0.68, 0.26, CREAM).box(0, -0.7, 0.05, 0.27, 0.18, 0.42, DEEP), armR = arm();
    armR.cyl(0, -0.72, 0.42, 0.07, 0.11, 1.1, 6, CORAL, { rx: Math.PI / 2 }).cyl(0, -0.72, 1.08, 0, 0.09, 0.26, 6, 0xe4d2ff, { rx: Math.PI / 2, glow: true, ink: 0.02 });
    return {
      torso: { geo: G().box(0, 1.24, 0, 0.62, 0.74, 0.4, V, { taper: 1.14 }).box(0, 0.7, -0.05, 0.86, 0.5, 0.56, V, { taper: 0.72 }).box(0, 0.94, 0, 0.66, 0.16, 0.46, CORAL).box(0, 1.34, 0.19, 0.2, 0.52, 0.08, CREAM).box(0, 1.6, 0, 0.5, 0.14, 0.44, DEEP)
        .cyl(-0.2, 1.4, -0.34, 0.12, 0.12, 1.15, 7, CREAM, { rz: 0.35 }).cyl(0.12, 1.36, -0.36, 0.12, 0.12, 1.05, 7, 0xcdb8ff, { rz: 0.35 }).cyl(0.36, 0.66, 0.2, 0.09, 0, 0.3, 6, 0xf6bf26) },
      head: { geo: G().box(0, 0.26, 0, 0.42, 0.46, 0.42, 0x8d5a3b).box(0, 0.5, -0.06, 0.5, 0.2, 0.5, 0x2b2440).cyl(0, 0.68, -0.14, 0.17, 0.2, 0.26, 7, 0x2b2440).box(0, 0.44, 0.3, 0.56, 0.06, 0.4, 0xc9a4ff, { glow: true, ink: 0.03 }).box(0, 0.44, 0, 0.5, 0.1, 0.5, CORAL), at: [0, 1.66, 0] },
      armL: { geo: arm(), at: [-0.44, 1.52, 0] }, armR: { geo: armR, at: [0.44, 1.52, 0] }, legL: { geo: leg(), at: [-0.16, 0.8, 0] }, legR: { geo: leg(), at: [0.16, 0.8, 0] },
    };
  },
};
const SIZE: Record<string, number> = { quickstep: 1.05, tonnage: 1.15, plumbline: 1.05, freight: 1.5 };
export const GUESTS: Record<string, Look> = Object.fromEntries(Object.keys(MODELS).map((k) => [k, { make: MODELS[k], size: SIZE[k] }]));
