/** Everybody in Emberwick and everything that comes for them, assembled from simple shapes. Every model faces +z with its feet at y = 0. */
import '@babylonjs/core/Meshes/instancedMesh';
import type { InstancedMesh } from '@babylonjs/core/Meshes/instancedMesh';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { Color4 } from '@babylonjs/core/Maths/math.color';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';
import { Geo } from './geo';
import { GUESTS } from './guests';
import type { Materials } from './materials';

export type Part = { geo: Geo; at?: [number, number, number]; /** Another part it hangs from and moves with. */ on?: string };
export type Parts = Record<string, Part>;
export interface Rig { root: TransformNode; body: TransformNode; parts: Record<string, InstancedMesh>; /** Struck, cold and burning, each from 0 to 1, and how solid. */ tone(hit: number, cold: number, hot: number, solid: number): void; dispose(): void }

const SKIN = [0xe8b48a, 0xd99a6c, 0xa9704a, 0x7d4f35];
const HAIR = [0x3a2a22, 0x8a5a2a, 0xc9a24a, 0x2b2440, 0xa0a4ab, 0x8c3a2a];
const CREAM = 0xf7ecd2, STEEL = 0xaab4c4, WOOD = 0x8a5a36, COAL = 0x34323c, GOLD = 0xf6bf26;

interface Person { shirt: number; skin: number; hair: number; trousers?: number; hat?: 'helm' | 'hood' | 'brim' | 'none'; tool?: 'sword' | 'axe' | 'hoe' | 'hammer' | 'staff' | 'bag' | 'club' | 'bow' | 'none'; cloak?: number; size?: number }

function person(o: Person, ink: number): Parts {
  const G = () => new Geo(ink);
  const s = o.size ?? 1, b = (g: Geo, x: number, y: number, z: number, w: number, h: number, d: number, c: number, more = {}) => g.box(x * s, y * s, z * s, w * s, h * s, d * s, c, more);
  const torso = G(); b(torso, 0, 1.15, 0, 0.66, 0.7, 0.42, o.shirt, { taper: 1.12 }); b(torso, 0, 0.82, 0, 0.62, 0.14, 0.44, COAL);
  if (o.cloak !== undefined) b(torso, 0, 1.02, -0.29, 0.72, 1.0, 0.1, o.cloak, { taper: 0.72 });
  const head = G(); b(head, 0, 0.24, 0, 0.44, 0.46, 0.42, o.skin); b(head, -0.11, 0.28, 0.215, 0.07, 0.07, 0.02, COAL, { ink: 0 }); b(head, 0.11, 0.28, 0.215, 0.07, 0.07, 0.02, COAL, { ink: 0 });
  if (o.hat === 'helm') { b(head, 0, 0.47, 0, 0.52, 0.2, 0.5, STEEL, { taper: 0.6 }); b(head, 0, 0.3, 0.23, 0.08, 0.2, 0.04, STEEL); }
  else if (o.hat === 'hood') { b(head, 0, 0.46, -0.03, 0.54, 0.2, 0.52, o.shirt, { taper: 0.7 }); b(head, 0, 0.22, -0.23, 0.54, 0.46, 0.1, o.shirt); }
  else if (o.hat === 'brim') { b(head, 0, 0.47, 0, 0.78, 0.07, 0.76, 0xd8b45a); b(head, 0, 0.58, 0, 0.42, 0.18, 0.4, 0xd8b45a, { taper: 0.7 }); }
  else { b(head, 0, 0.48, -0.02, 0.5, 0.14, 0.48, o.hair); b(head, 0, 0.3, -0.23, 0.48, 0.34, 0.08, o.hair); }
  const arm = () => { const g = G(); b(g, 0, -0.22, 0, 0.19, 0.5, 0.21, o.shirt); b(g, 0, -0.55, 0, 0.2, 0.19, 0.22, o.skin); return g; };
  const right = arm();
  if (o.tool === 'sword') { b(right, 0, -0.56, 0.62, 0.09, 0.05, 1.0, STEEL); b(right, 0, -0.56, 0.12, 0.34, 0.07, 0.07, GOLD); }
  else if (o.tool === 'axe') { b(right, 0, -0.56, 0.38, 0.07, 0.07, 0.8, WOOD); b(right, 0, -0.56, 0.74, 0.07, 0.36, 0.2, STEEL); }
  else if (o.tool === 'hoe') { b(right, 0, -0.56, 0.42, 0.06, 0.06, 1.0, WOOD); b(right, 0, -0.68, 0.9, 0.28, 0.24, 0.05, STEEL); }
  else if (o.tool === 'hammer') { b(right, 0, -0.56, 0.3, 0.07, 0.07, 0.6, WOOD); b(right, 0, -0.56, 0.62, 0.24, 0.22, 0.2, COAL); }
  else if (o.tool === 'staff') { b(right, 0, -0.45, 0.22, 0.07, 1.4, 0.07, WOOD); b(right, 0, 0.3, 0.22, 0.17, 0.17, 0.17, 0x8dffb0, { glow: true }); }
  else if (o.tool === 'bow') { b(right, 0, -0.56, 0.2, 0.06, 1.0, 0.08, WOOD); b(right, 0, -0.56, 0.12, 0.02, 0.94, 0.02, CREAM, { ink: 0 }); }
  else if (o.tool === 'bag') b(right, 0.06, -0.72, 0, 0.3, 0.3, 0.34, WOOD);
  else if (o.tool === 'club') { b(right, 0, -0.56, 0.45, 0.1, 0.1, 0.8, WOOD); b(right, 0, -0.56, 0.9, 0.26, 0.26, 0.34, 0x6a4426); }
  const leg = () => { const g = G(); b(g, 0, -0.27, 0, 0.23, 0.54, 0.26, o.trousers ?? 0x4a4658); b(g, 0, -0.64, 0.06, 0.26, 0.22, 0.4, 0x5a3a28); return g; };
  return {
    torso: { geo: torso },
    head: { geo: head, at: [0, 1.52 * s, 0] },
    armL: { geo: arm(), at: [-0.44 * s, 1.44 * s, 0] }, armR: { geo: right, at: [0.44 * s, 1.44 * s, 0] },
    legL: { geo: leg(), at: [-0.17 * s, 0.77 * s, 0] }, legR: { geo: leg(), at: [0.17 * s, 0.77 * s, 0] },
  };
}

function wolf(ink: number, fur = 0x6a6e7c, dark = 0x454857, eye = GOLD): Parts {
  const G = () => new Geo(ink);
  const leg = () => G().box(0, -0.25, 0, 0.16, 0.5, 0.18, dark);
  return {
    torso: { geo: G().box(0, 0.72, -0.08, 0.5, 0.46, 1.1, fur).box(0, 0.8, 0.3, 0.6, 0.56, 0.45, fur).box(0, 0.86, -0.82, 0.16, 0.16, 0.55, dark, { rx: 0.5 }) },
    head: { geo: G().box(0, 0.06, 0.14, 0.42, 0.38, 0.4, fur).box(0, -0.02, 0.44, 0.22, 0.18, 0.3, dark).box(-0.13, 0.32, 0.08, 0.1, 0.18, 0.08, dark).box(0.13, 0.32, 0.08, 0.1, 0.18, 0.08, dark).box(-0.11, 0.1, 0.35, 0.07, 0.06, 0.03, eye, { glow: true, ink: 0 }).box(0.11, 0.1, 0.35, 0.07, 0.06, 0.03, eye, { glow: true, ink: 0 }), at: [0, 0.92, 0.55] },
    legL: { geo: leg(), at: [-0.18, 0.52, -0.45] }, legR: { geo: leg(), at: [0.18, 0.52, -0.45] },
    armL: { geo: leg(), at: [-0.2, 0.52, 0.35] }, armR: { geo: leg(), at: [0.2, 0.52, 0.35] },
  };
}

/** Four legs, or what passes for them. The names are what the walk and the swing move. */
const four = (leg: () => Geo, w: number, y: number, front: number, back: number): Parts => ({
  legL: { geo: leg(), at: [-w, y, back] }, legR: { geo: leg(), at: [w, y, back] },
  armL: { geo: leg(), at: [-w, y, front] }, armR: { geo: leg(), at: [w, y, front] },
});
const eyes = (g: Geo, x: number, y: number, z: number, c: number, s = 0.07) => g.box(-x, y, z, s, s * 0.85, 0.03, c, { glow: true, ink: 0 }).box(x, y, z, s, s * 0.85, 0.03, c, { glow: true, ink: 0 });

function boar(ink: number): Parts {
  const G = () => new Geo(ink), hide = 0x6a4a3a, dark = 0x42302a, tusk = 0xf2e8cc;
  const head = G().box(0, 0, 0.2, 0.56, 0.5, 0.56, hide, { taper: 0.85 }).box(0, -0.08, 0.55, 0.34, 0.28, 0.24, 0xb07a6a).box(-0.22, -0.1, 0.6, 0.08, 0.34, 0.08, tusk, { rz: 0.5, taper: 0.3 }).box(0.22, -0.1, 0.6, 0.08, 0.34, 0.08, tusk, { rz: -0.5, taper: 0.3 }).box(-0.2, 0.3, 0.1, 0.12, 0.2, 0.08, dark).box(0.2, 0.3, 0.1, 0.12, 0.2, 0.08, dark);
  eyes(head, 0.14, 0.1, 0.49, 0xff7a3a, 0.06);
  const torso = G().box(0, 0.7, -0.1, 0.86, 0.72, 1.2, hide, { taper: 0.8 }).box(0, 0.95, 0.25, 0.7, 0.5, 0.55, hide);
  for (let i = 0; i < 6; i++) torso.box(0, 1.22 - i * 0.02, 0.4 - i * 0.2, 0.08, 0.24, 0.12, dark, { rx: -0.5, taper: 0.2 });
  return { torso: { geo: torso }, head: { geo: head, at: [0, 0.74, 0.55] }, ...four(() => G().box(0, -0.2, 0, 0.2, 0.42, 0.22, dark), 0.28, 0.42, 0.3, -0.5) };
}

function spider(ink: number, body = 0x3a2c46, mark = 0xd8f07a, mother = false): Parts {
  const G = () => new Geo(ink), dark = 0x241c2c;
  const torso = G().ball(0, 0.72, -0.5, 0.56, 0.46, 0.64, body, { n: 7 }).ball(0, 0.55, 0.14, 0.34, 0.27, 0.36, dark, { n: 6 }).box(0, 1.16, -0.52, 0.18, 0.06, 0.5, mark, { glow: true, ink: 0 }).box(0, 1.14, -0.5, 0.46, 0.06, 0.14, mark, { glow: true, ink: 0 });
  if (mother) for (const [x, y, z] of [[-0.34, 0.98, -0.8], [0.3, 1.02, -0.9], [0, 0.86, -1.1], [0.4, 0.86, -0.35]]) torso.ball(x, y, z, 0.2, 0.2, 0.2, 0xe8f0c8, { n: 6 });
  const head = G().box(0, 0, 0.08, 0.34, 0.26, 0.26, dark).box(-0.09, -0.18, 0.22, 0.07, 0.24, 0.07, 0xe8e0d0, { taper: 0.3, rz: 0.2 }).box(0.09, -0.18, 0.22, 0.07, 0.24, 0.07, 0xe8e0d0, { taper: 0.3, rz: -0.2 });
  eyes(head, 0.11, 0.06, 0.22, 0xff4a3a, 0.08); eyes(head, 0.04, 0.12, 0.22, 0xff4a3a, 0.05);
  const pair = (side: number) => () => {
    const g = G();
    for (const dz of [-0.16, 0.2]) g.box(side * 0.3, 0.16, dz, 0.56, 0.09, 0.09, dark, { rz: side * 0.55, ry: -side * dz * 1.6 }).box(side * 0.66, -0.12, dz * 1.6, 0.09, 0.7, 0.09, body, { rz: side * 0.35 });
    return g;
  };
  return {
    torso: { geo: torso }, head: { geo: head, at: [0, 0.58, 0.46] },
    legL: { geo: pair(-1)(), at: [-0.16, 0.5, -0.2] }, legR: { geo: pair(1)(), at: [0.16, 0.5, -0.2] },
    armL: { geo: pair(-1)(), at: [-0.16, 0.5, 0.22] }, armR: { geo: pair(1)(), at: [0.16, 0.5, 0.22] },
  };
}

function bogling(ink: number): Parts {
  const G = () => new Geo(ink), skin = 0x5f9a5a, belly = 0xc8d89a, dark = 0x3a6a46;
  const torso = G().box(0, 0.82, 0, 0.72, 0.62, 0.5, skin, { taper: 0.8 }).box(0, 0.78, 0.24, 0.46, 0.44, 0.08, belly).box(0, 0.54, 0, 0.6, 0.14, 0.5, 0x6a4a30).box(0, 1.08, -0.3, 0.12, 0.34, 0.2, dark, { rx: -0.6, taper: 0.3 });
  const head = G().box(0, 0.16, 0.06, 0.78, 0.34, 0.54, skin, { taper: 0.75 }).box(0, 0.06, 0.34, 0.6, 0.05, 0.04, 0x2a2030, { ink: 0 }).ball(-0.24, 0.4, 0.14, 0.14, 0.14, 0.14, dark, { n: 6 }).ball(0.24, 0.4, 0.14, 0.14, 0.14, 0.14, dark, { n: 6 });
  eyes(head, 0.24, 0.42, 0.29, 0xffe04a, 0.1);
  const arm = (spear: boolean) => { const g = G().box(0, -0.24, 0, 0.16, 0.54, 0.16, skin).box(0, -0.54, 0.04, 0.24, 0.1, 0.24, dark); if (spear) g.box(0, -0.52, 0.4, 0.07, 0.07, 1.5, 0x6a4a30).box(0, -0.52, 1.2, 0.16, 0.08, 0.3, 0xd8d4c0, { taper: 0.2 }); return g; };
  const leg = () => G().box(0, -0.18, 0.02, 0.24, 0.34, 0.26, dark).box(0, -0.4, 0.14, 0.32, 0.1, 0.44, skin);
  return { torso: { geo: torso }, head: { geo: head, at: [0, 1.14, 0.04] }, armL: { geo: arm(false), at: [-0.48, 1.04, 0] }, armR: { geo: arm(true), at: [0.48, 1.04, 0] }, legL: { geo: leg(), at: [-0.2, 0.46, 0] }, legR: { geo: leg(), at: [0.2, 0.46, 0] } };
}

function toad(ink: number, skin = 0x7a8a4a, mother = false): Parts {
  const G = () => new Geo(ink), dark = 0x4a5a34, belly = 0xd8c890;
  const torso = G().ball(0, 0.6, -0.12, 0.72, 0.5, 0.72, skin, { n: 8 }).ball(0, 0.46, 0.2, 0.52, 0.32, 0.5, belly, { n: 7 });
  for (const [x, y, z] of [[-0.36, 0.98, -0.2], [0.26, 1.06, -0.36], [0.44, 0.84, 0.02], [-0.1, 1.1, -0.1], [-0.5, 0.72, -0.4]]) torso.ball(x, y, z, 0.12, 0.1, 0.12, dark, { n: 6 });
  if (mother) { torso.cyl(-0.3, 1.34, -0.3, 0.06, 0.05, 0.5, 5, 0xe8e0cc).cyl(-0.3, 1.64, -0.3, 0.3, 0.04, 0.2, 7, 0xc04a6a).cyl(0.34, 1.2, -0.5, 0.05, 0.04, 0.34, 5, 0xe8e0cc).cyl(0.34, 1.4, -0.5, 0.2, 0.03, 0.14, 7, 0xc04a6a); for (const x of [-0.6, 0.55]) torso.cyl(x, 0.95, -0.3, 0.32, 0.32, 0.04, 8, 0x5aa85a); }
  const head = G().box(0, 0.04, 0.1, 0.8, 0.32, 0.46, skin, { taper: 0.8 }).box(0, -0.06, 0.34, 0.66, 0.05, 0.04, 0x3a2030, { ink: 0 }).ball(-0.24, 0.26, 0.14, 0.17, 0.17, 0.17, skin, { n: 6 }).ball(0.24, 0.26, 0.14, 0.17, 0.17, 0.17, skin, { n: 6 });
  eyes(head, 0.24, 0.3, 0.32, mother ? 0xff6a9a : 0xffb02a, 0.12);
  return { torso: { geo: torso }, head: { geo: head, at: [0, 0.82, 0.46] }, ...four(() => G().box(0, -0.14, 0.04, 0.26, 0.3, 0.3, dark).box(0, -0.3, 0.16, 0.34, 0.08, 0.36, skin), 0.56, 0.34, 0.3, -0.42) };
}

/** Big, shaggy and long in the arm. The Hoarfather wears horns. */
function brute(ink: number, fur: number, face: number, horns = false): Parts {
  const G = () => new Geo(ink);
  const torso = G().box(0, 1.2, 0, 1.0, 0.86, 0.66, fur, { taper: 1.18 }).box(0, 0.72, 0, 0.74, 0.24, 0.5, fur).box(0, 1.42, 0.34, 0.5, 0.36, 0.08, face);
  for (const [x, y] of [[-0.46, 1.66], [0.46, 1.66], [0, 1.72]]) torso.box(x, y, -0.2, 0.3, 0.26, 0.3, fur, { taper: 0.2 });
  const head = G().box(0, 0.2, 0.08, 0.5, 0.44, 0.46, fur).box(0, 0.14, 0.32, 0.36, 0.28, 0.06, face);
  eyes(head, 0.1, 0.22, 0.36, 0x6ad8ff, 0.08);
  if (horns) head.box(-0.36, 0.44, 0.06, 0.14, 0.6, 0.14, 0xe8e0c8, { rz: 0.8, taper: 0.2 }).box(0.36, 0.44, 0.06, 0.14, 0.6, 0.14, 0xe8e0c8, { rz: -0.8, taper: 0.2 }).box(0, -0.12, 0.3, 0.34, 0.36, 0.1, 0xf2f6fa, { rz: Math.PI, taper: 0.4 });
  const arm = (club: boolean) => { const g = G().box(0, -0.3, 0, 0.34, 0.66, 0.36, fur).box(0, -0.74, 0.02, 0.3, 0.34, 0.32, face); if (club) g.box(0, -0.78, 0.5, 0.14, 0.14, 1.0, 0x7a5a44).box(0, -0.78, 1.1, 0.42, 0.42, 0.52, 0xbfe6ff, { taper: 0.7, glow: horns }); return g; };
  const leg = () => G().box(0, -0.28, 0, 0.36, 0.58, 0.4, fur).box(0, -0.6, 0.08, 0.38, 0.14, 0.5, face);
  return { torso: { geo: torso }, head: { geo: head, at: [0, 1.66, 0.16] }, armL: { geo: arm(false), at: [-0.72, 1.5, 0] }, armR: { geo: arm(horns), at: [0.72, 1.5, 0] }, legL: { geo: leg(), at: [-0.26, 0.68, 0] }, legR: { geo: leg(), at: [0.26, 0.68, 0] } };
}

/** A hood of cloth and cold light that never touches the ground. */
function floater(ink: number, cloth: number, light: number): Parts {
  const G = () => new Geo(ink);
  const torso = G().box(0, 1.1, 0, 0.66, 0.9, 0.44, cloth, { taper: 0.5 }).box(0, 0.5, 0, 0.3, 0.56, 0.24, cloth, { rz: Math.PI, taper: 0.2 }).box(0, 1.2, 0.2, 0.16, 0.16, 0.08, light, { glow: true, rz: 0.78 });
  const head = G().box(0, 0.22, 0, 0.5, 0.52, 0.48, cloth, { taper: 0.6 }).box(0, 0.16, 0.21, 0.32, 0.3, 0.08, 0x14101e, { ink: 0 });
  eyes(head, 0.08, 0.2, 0.26, light, 0.08);
  const shard = () => G().cyl(0, -0.3, 0.05, 0.12, 0, 0.5, 5, light, { glow: true }).cyl(0, -0.02, 0.05, 0, 0.12, 0.18, 5, light, { glow: true }).box(0, 0.08, 0, 0.18, 0.2, 0.18, cloth);
  return { torso: { geo: torso }, head: { geo: head, at: [0, 1.52, 0] }, armL: { geo: shard(), at: [-0.56, 1.34, 0.1] }, armR: { geo: shard(), at: [0.56, 1.34, 0.1] } };
}

function imp(ink: number): Parts {
  const skin = 0xc0442e, horn = 0x2e1c1c;
  const p = person({ shirt: skin, skin, hair: skin, trousers: 0x6a2a22, tool: 'none' }, ink);
  p.head.geo.box(-0.2, 0.56, 0, 0.1, 0.34, 0.1, horn, { rz: 0.5, taper: 0.15 }).box(0.2, 0.56, 0, 0.1, 0.34, 0.1, horn, { rz: -0.5, taper: 0.15 });
  eyes(p.head.geo, 0.11, 0.28, 0.23, 0xffe04a, 0.09);
  p.torso.geo.box(-0.6, 1.4, -0.32, 0.7, 0.46, 0.05, horn, { rz: -0.45, taper: 0.4 }).box(0.6, 1.4, -0.32, 0.7, 0.46, 0.05, horn, { rz: 0.45, taper: 0.4 }).box(0, 0.8, -0.5, 0.1, 0.1, 0.6, skin, { rx: -0.6 });
  p.armR.geo.ball(0, -0.66, 0.2, 0.16, 0.16, 0.16, 0xffb03a, { n: 6, glow: true });
  return p;
}

/** Armour with nothing kind left inside. */
function knight(ink: number, plate: number, glow: number, shield: boolean): Parts {
  const p = person({ shirt: plate, skin: 0x24202a, hair: plate, trousers: plate, tool: 'none' }, ink);
  p.torso.geo.box(0, 1.24, 0.23, 0.3, 0.08, 0.04, glow, { glow: true, ink: 0 }).box(0.08, 1.06, 0.23, 0.08, 0.3, 0.04, glow, { glow: true, ink: 0 }).box(-0.48, 1.52, 0, 0.36, 0.24, 0.42, plate, { taper: 0.5 }).box(0.48, 1.52, 0, 0.36, 0.24, 0.42, plate, { taper: 0.5 });
  p.head.geo.box(0, 0.36, 0, 0.54, 0.42, 0.52, plate, { taper: 0.8 }).box(0, 0.3, 0.27, 0.34, 0.07, 0.03, glow, { glow: true, ink: 0 }).box(0, 0.66, -0.04, 0.08, 0.24, 0.4, plate, { taper: 0.4 });
  p.armR.geo.box(0, -0.56, 0.2, 0.1, 0.1, 0.34, 0x3a3038).box(0, -0.56, 0.4, 0.46, 0.1, 0.1, plate).box(0, -0.56, 1.02, 0.18, 0.08, 1.18, 0x8a8494, { taper: 0.9 }).box(0, -0.5, 1.02, 0.05, 0.03, 1.0, glow, { glow: true, ink: 0 });
  if (shield) p.armL.geo.box(-0.14, -0.36, 0.14, 0.1, 0.72, 0.56, plate, { taper: 0.8 }).box(-0.2, -0.34, 0.14, 0.04, 0.2, 0.2, glow, { glow: true, rx: 0.78 });
  return p;
}

function drake(ink: number): Parts {
  const G = () => new Geo(ink), hide = 0x7a2a26, belly = 0xd8843a, dark = 0x34181a, horn = 0xe8d8b0;
  const torso = G().box(0, 1.0, -0.2, 0.94, 0.8, 1.5, hide, { taper: 0.82 }).box(0, 0.74, -0.1, 0.62, 0.36, 1.3, belly).box(0, 1.34, 0.5, 0.46, 0.8, 0.46, hide, { rx: 0.55 });
  for (let i = 0; i < 6; i++) torso.box(0, 1.5 - (i > 3 ? (i - 3) * 0.12 : 0), 0.36 - i * 0.26, 0.09, 0.3, 0.16, horn, { rx: -0.4, taper: 0.1 });
  torso.box(0, 0.86, -1.25, 0.42, 0.34, 0.8, hide, { taper: 0.8 }).box(0, 0.78, -1.9, 0.22, 0.2, 0.7, hide).box(0, 0.82, -2.35, 0.5, 0.08, 0.4, horn, { ry: 0.78 });
  const head = G().box(0, 0.1, 0.18, 0.54, 0.4, 0.56, hide).box(0, 0.04, 0.66, 0.34, 0.24, 0.5, hide, { taper: 0.8 }).box(0, -0.16, 0.56, 0.3, 0.1, 0.6, belly).box(-0.2, 0.42, -0.02, 0.1, 0.56, 0.1, horn, { rx: -0.8, taper: 0.15 }).box(0.2, 0.42, -0.02, 0.1, 0.56, 0.1, horn, { rx: -0.8, taper: 0.15 }).box(0, -0.06, 0.9, 0.2, 0.06, 0.06, 0xffc040, { glow: true, ink: 0 });
  eyes(head, 0.2, 0.18, 0.47, 0xffd030, 0.11);
  const wing = (side: number) => G().box(side * 0.5, 0.36, -0.1, 1.1, 0.1, 0.14, dark, { rz: side * 0.55 }).box(side * 1.12, 0.52, -0.1, 0.8, 0.08, 0.12, dark, { rz: -side * 0.35 }).box(side * 0.7, 0.24, -0.46, 1.3, 0.05, 0.7, 0xb0503a, { rz: side * 0.3, taper: 0.7 });
  const leg = () => G().box(0, -0.3, 0, 0.3, 0.6, 0.36, hide).box(0, -0.62, 0.12, 0.34, 0.16, 0.5, dark);
  return { torso: { geo: torso }, head: { geo: head, at: [0, 1.74, 0.82] }, armL: { geo: wing(-1), at: [-0.4, 1.3, 0.1] }, armR: { geo: wing(1), at: [0.4, 1.3, 0.1] }, legL: { geo: leg(), at: [-0.44, 0.7, -0.4] }, legR: { geo: leg(), at: [0.44, 0.7, -0.4] } };
}

function regent(ink: number): Parts {
  const pale = 0xe8e6f4, robe = 0x2c2648, light = 0x9ad8ff;
  const p = knight(ink, robe, light, false);
  p.torso.geo.box(0, 0.9, -0.34, 0.9, 1.5, 0.1, 0x4a3a78, { taper: 0.55 }).box(0, 1.56, -0.2, 0.8, 0.4, 0.16, pale, { taper: 1.3 });
  for (const x of [-0.24, -0.08, 0.08, 0.24]) p.head.geo.box(x, 0.82 - Math.abs(x) * 0.4, 0, 0.08, 0.42, 0.08, pale, { glow: true, taper: 0.1 });
  p.armR.geo.box(0, -0.56, 1.6, 0.26, 0.06, 0.5, light, { glow: true, taper: 0.2 });
  p.armL.geo.ball(0, -0.82, 0.1, 0.18, 0.18, 0.18, light, { n: 6, glow: true });
  return p;
}

/** Bare bones and two cold lights. */
function hollow(ink: number, crown: boolean): Parts {
  const bone = 0xd8d4c0, rag = crown ? 0x2a1f4a : 0x4a4a58;
  const parts = person({ shirt: rag, skin: bone, hair: bone, trousers: rag, tool: 'sword', cloak: crown ? 0x4a2a8a : undefined }, ink);
  const head = parts.head.geo;
  head.box(-0.11, 0.28, 0.235, 0.1, 0.09, 0.02, 0xb48aff, { glow: true, ink: 0 }).box(0.11, 0.28, 0.235, 0.1, 0.09, 0.02, 0xb48aff, { glow: true, ink: 0 });
  if (crown) for (const x of [-0.18, 0, 0.18]) head.box(x, 0.68, 0, 0.09, 0.24, 0.09, 0xb48aff, { glow: true, taper: 0.2 });
  return parts;
}

export interface Look { make: (ink: number) => Parts; size: number }
const look = (make: Look['make'], size = 1): Look => ({ make, size });
const man = (o: Person, more?: (p: Parts) => void) => (ink: number) => { const p = person(o, ink); more?.(p); return p; };
/** The mark of the village: a red neckerchief, or a collar. It tells yours from theirs. */
const RED = 0xd9483b;
const collar = (p: Parts) => { p.head.geo.box(0, -0.2, 0.0, 0.5, 0.16, 0.46, RED).box(0, -0.32, 0.2, 0.12, 0.12, 0.08, GOLD, { glow: true }); return p; };
const scarf = (p: Parts) => { p.torso.geo.box(0, 1.5, 0, 0.56, 0.16, 0.5, RED).box(-0.16, 1.34, 0.26, 0.16, 0.26, 0.05, RED, { rz: 0.2 }); };
const shield = (c: number, trim = GOLD) => (p: Parts) => { p.armL.geo.box(-0.13, -0.36, 0.16, 0.1, 0.76, 0.6, c, { taper: 0.86 }).box(-0.19, -0.34, 0.16, 0.05, 0.24, 0.24, trim, { rx: 0.78 }); };

/** How the folk on your cards look. */
const FOLK: Record<string, Look> = {
  guard: look(man({ shirt: 0x4a6a9a, skin: SKIN[0], hair: HAIR[0], hat: 'helm', tool: 'sword' }, shield(0x3f7fc0))),
  archer: look(man({ shirt: 0x5f9a4a, skin: SKIN[1], hair: HAIR[1], hat: 'hood', tool: 'bow' }, (p) => p.torso.geo.cyl(0.14, 1.3, -0.3, 0.12, 0.12, 0.7, 6, WOOD, { rz: 0.3 }).box(0.26, 1.72, -0.3, 0.2, 0.16, 0.06, RED))),
  woodcutter: look(man({ shirt: 0xa8563a, skin: SKIN[2], hair: HAIR[5], tool: 'axe' }, (p) => { p.torso.geo.box(0, 1.1, 0.23, 0.5, 0.6, 0.04, 0x6a4630); p.head.geo.box(0, 0.08, 0.22, 0.4, 0.22, 0.08, HAIR[5]); })),
  healer: look(man({ shirt: 0xe4ddc8, skin: SKIN[3], hair: HAIR[0], hat: 'hood', tool: 'staff' }, (p) => p.torso.geo.box(0, 1.2, 0.24, 0.12, 0.36, 0.04, 0x3fae66).box(0, 1.2, 0.24, 0.36, 0.12, 0.04, 0x3fae66))),
  farmer: look(man({ shirt: 0x7d9a45, skin: SKIN[0], hair: HAIR[2], hat: 'brim', tool: 'hoe' })),
  wolf: look((ink) => collar(wolf(ink, 0x9a7a5a, 0x5f4632, 0xffe08a)), 1),
  bandit: look(man({ shirt: 0x6a3a44, skin: SKIN[1], hair: HAIR[0], hat: 'hood', tool: 'club' }, scarf)),
  smith: look(man({ shirt: 0x5a5560, skin: SKIN[3], hair: HAIR[4], tool: 'hammer' }, (p) => { p.torso.geo.box(0, 1.0, 0.24, 0.54, 0.76, 0.05, 0x8a5a36); p.head.geo.box(0, 0.06, 0.2, 0.42, 0.24, 0.12, HAIR[4]); }), 1.08),
  poacher: look(man({ shirt: 0x3a4a3a, skin: SKIN[2], hair: HAIR[0], hat: 'brim', tool: 'bow', cloak: 0x24352c }, (p) => p.armR.geo.box(0, -0.56, 0.36, 0.1, 0.1, 0.1, 0x8dff6a, { glow: true }))),
  pedlar: look(man({ shirt: 0xb08a2e, skin: SKIN[1], hair: HAIR[4], hat: 'brim', tool: 'bag' }, (p) => p.torso.geo.box(0, 1.3, -0.5, 0.86, 0.96, 0.52, WOOD).box(0, 1.84, -0.5, 0.96, 0.2, 0.4, RED).cyl(0.5, 1.1, -0.5, 0.12, 0.12, 0.3, 6, GOLD))),
  tusker: look((ink) => { const p = boar(ink); p.torso.geo.box(0, 1.16, -0.2, 0.9, 0.1, 0.66, RED).box(-0.44, 0.9, -0.2, 0.06, 0.5, 0.66, RED).box(0.44, 0.9, -0.2, 0.06, 0.5, 0.66, RED); return p; }, 1.15),
  horn: look(man({ shirt: 0xc9a24a, skin: SKIN[0], hair: HAIR[5], hat: 'helm', tool: 'none', cloak: RED }, (p) => p.armR.geo.cyl(0, -0.5, 0.34, 0.09, 0.05, 0.4, 7, 0xe8e0c8, { rx: 1.57 }).cyl(0, -0.42, 0.68, 0.26, 0.08, 0.36, 7, 0xe8e0c8, { rx: -1.2 }).box(0, -0.52, 0.3, 0.2, 0.2, 0.06, GOLD))),
  miner: look(man({ shirt: 0x7a6a5a, skin: SKIN[0], hair: HAIR[4], hat: 'helm', tool: 'none' }, (p) => { p.head.geo.box(0, 0.5, 0.28, 0.16, 0.16, 0.1, 0xfff0b0, { glow: true }).box(0, 0.0, 0.2, 0.44, 0.34, 0.14, HAIR[4]); p.armR.geo.cyl(0, -0.7, 0.16, 0.22, 0.22, 0.42, 7, 0x6a4426).box(0, -0.44, 0.16, 0.05, 0.16, 0.05, 0xff8a3a, { glow: true }); })),
  imp: look((ink) => { const p = imp(ink); scarf(p); return p; }, 0.92),
  longbow: look(man({ shirt: 0x3f5f90, skin: SKIN[2], hair: HAIR[3], tool: 'none', cloak: 0x2a3f66 }, (p) => p.armR.geo.box(0, -0.4, 0.2, 0.07, 1.8, 0.1, WOOD).box(0, -0.4, 0.1, 0.02, 1.7, 0.02, CREAM, { ink: 0 }).box(0, 0.5, 0.26, 0.09, 0.2, 0.12, GOLD).box(0, -1.3, 0.26, 0.09, 0.2, 0.12, GOLD)), 1.1),
  knight: look((ink) => { const p = knight(ink, 0x7a8090, 0xffc860, true); p.torso.geo.box(0, 1.06, -0.3, 0.76, 1.1, 0.08, RED, { taper: 0.8 }); return p; }, 1.3),
  keeper: look(man({ shirt: 0x8a6a4a, skin: SKIN[1], hair: HAIR[2], hat: 'hood', tool: 'staff', cloak: 0x9a9eae }, (p) => { p.head.geo.box(-0.18, 0.62, 0, 0.12, 0.2, 0.1, 0x9a9eae).box(0.18, 0.62, 0, 0.12, 0.2, 0.1, 0x9a9eae); p.torso.geo.box(0, 1.5, 0, 0.84, 0.24, 0.58, 0x9a9eae, { taper: 0.8 }); }), 1.05),
  witch: look(man({ shirt: 0xbfd8ea, skin: SKIN[0], hair: 0xf2f6fc, tool: 'none', cloak: 0x7aa8d8, trousers: 0x8ab0d0 }, (p) => { p.head.geo.cyl(0, 0.56, 0, 0.52, 0.5, 0.08, 8, 0x5a80b8).cyl(0, 0.94, -0.02, 0.28, 0.02, 0.72, 7, 0x5a80b8, { rz: 0.14 }); p.armR.geo.box(0, -0.4, 0.22, 0.07, 1.5, 0.07, 0xd8e8f4).cyl(0, 0.5, 0.22, 0.02, 0.18, 0.2, 5, 0x9ae8ff, { glow: true }).cyl(0, 0.76, 0.22, 0.18, 0, 0.34, 5, 0x9ae8ff, { glow: true }); p.torso.geo.box(0, 0.6, 0, 0.72, 0.5, 0.52, 0xbfd8ea, { taper: 0.8 }); })),
  // The wardens, who only sit for their portraits.
  captain: look(man({ shirt: 0x8e2f35, skin: SKIN[1], hair: 0xb8bcc8, tool: 'sword', cloak: 0x2f3a5a }, (p) => { p.torso.geo.box(0, 1.42, 0, 0.86, 0.22, 0.6, 0xe8e0d0, { taper: 0.8 }).box(-0.12, 0.98, 0.27, 0.12, 0.7, 0.04, GOLD, { rz: -0.5 }); p.head.geo.box(0, 0.6, 0, 0.6, 0.14, 0.62, 0x2f3a5a).box(0, 0.76, 0, 0.5, 0.24, 0.5, 0x2f3a5a).box(0, 0.7, 0.28, 0.16, 0.16, 0.05, GOLD, { glow: true, rz: 0.78 }); })),
  hedge: look(man({ shirt: 0x5a4a6a, skin: SKIN[0], hair: 0xd8d4e0, tool: 'none', cloak: 0x3f6a45, trousers: 0x4a3f5a }, (p) => { p.head.geo.cyl(0, 0.54, 0, 0.56, 0.54, 0.08, 8, 0x3f6a45).cyl(0, 0.92, -0.04, 0.3, 0.03, 0.72, 7, 0x3f6a45, { rz: -0.2 }).box(0, 0.62, 0.02, 0.56, 0.1, 0.56, 0xd8622a); p.armR.geo.box(0, -0.4, 0.22, 0.08, 1.5, 0.08, 0x6a4426).ball(0, 0.46, 0.22, 0.17, 0.17, 0.17, 0x8dffb0, { n: 7, glow: true }); })),
  kestrel: look(man({ shirt: 0x3a2f38, skin: SKIN[2], hair: 0xa8412a, tool: 'sword', cloak: RED }, (p) => { p.torso.geo.box(0, 1.42, 0, 0.84, 0.26, 0.62, RED, { taper: 0.7 }).box(0.1, 0.94, 0.27, 0.12, 0.8, 0.04, 0x6a4426, { rz: 0.6 }); p.head.geo.box(0, 0.26, 0.25, 0.46, 0.16, 0.06, RED).box(0, 0.62, 0.04, 0.62, 0.08, 0.7, 0x2a2026).box(0, 0.74, -0.02, 0.44, 0.2, 0.46, 0x2a2026).box(0.26, 0.86, -0.1, 0.06, 0.4, 0.12, 0xf6bf26, { rz: -0.5 }); })),
  redcloak: look(man({ shirt: 0x8a8fa0, skin: SKIN[2], hair: HAIR[3], tool: 'sword', cloak: RED }, (p) => { p.torso.geo.box(0, 1.42, 0, 0.8, 0.26, 0.6, RED, { taper: 0.7 }).box(0, 1.2, 0.26, 0.16, 0.16, 0.05, GOLD, { glow: true, rz: 0.78 }).box(0, 0.6, -0.36, 0.9, 0.9, 0.08, RED); p.armR.geo.box(0, -0.56, 1.2, 0.12, 0.06, 0.6, 0xfff0c0, { glow: true }); }), 1.2),
  brute: look((ink) => { const p = brute(ink, 0xdfe8f2, 0x8a9ab8); p.torso.geo.box(0, 1.0, 0, 1.12, 0.2, 0.78, RED).box(0, 1.0, 0.42, 0.3, 0.26, 0.08, GOLD).box(-0.3, 1.36, 0, 0.16, 0.8, 0.8, 0x6a4630, { rz: 0.4 }); return p; }, 1.35),
  ...GUESTS,
};
/** And how what comes for them looks. */
const FOES: Record<string, Look> = {
  wolf: look((ink) => wolf(ink)),
  dire: look((ink) => wolf(ink, 0x2e2c3a, 0x1c1a26, 0xff5a3a), 1.3),
  greyjaw: look((ink) => wolf(ink, 0xb4b8c6, 0x50536a, 0xff3a2a), 2.3),
  bandit: look(man({ shirt: 0x7a3a3a, skin: SKIN[1], hair: HAIR[0], hat: 'hood', tool: 'club' })),
  bowman: look(man({ shirt: 0x5a4a3a, skin: SKIN[1], hair: HAIR[0], hat: 'hood', tool: 'bow' })),
  chief: look(man({ shirt: 0x3a2a40, skin: SKIN[2], hair: HAIR[5], hat: 'helm', tool: 'axe', cloak: 0x8c2a30 }), 2),
  hollow: look((ink) => hollow(ink, false)),
  king: look((ink) => hollow(ink, true), 2.2),
  boar: look(boar, 1.2),
  spider: look((ink) => spider(ink), 1.1),
  broodmother: look((ink) => spider(ink, 0x5a2a46, 0xff5a7a, true), 2.7),
  bogling: look(bogling, 1.15),
  spitter: look((ink) => toad(ink), 1.1),
  miremother: look((ink) => toad(ink, 0x5a7a5a, true), 2.7),
  frostwolf: look((ink) => wolf(ink, 0xcfe0f0, 0x7a93b8, 0x6ad8ff), 1.35),
  yeti: look((ink) => brute(ink, 0xeef4fa, 0x8a9ab8), 1.45),
  giant: look((ink) => brute(ink, 0xcfdcea, 0x6a7a9a, true), 2.4),
  wisp: look((ink) => floater(ink, 0x5a78a8, 0xbfeaff), 1.1),
  imp: look(imp, 0.95),
  ashen: look((ink) => knight(ink, 0x3a3038, 0xff7a2a, false), 1.35),
  drake: look(drake, 2.1),
  revenant: look((ink) => knight(ink, 0x6a6a7a, 0x8affd0, true), 1.4),
  shade: look((ink) => floater(ink, 0x3a3052, 0xd8a8ff), 1.25),
  regent: look(regent, 2.2),
};
export const lookOf = (k: string, foe: boolean): Look | undefined => (foe ? FOES : FOLK)[k];

/** Makes copies of models. Everybody who looks the same shares one set of shapes. */
export class Models {
  private sources = new Map<string, Record<string, { mesh: Mesh; part: Part }>>();
  private n = 0;
  constructor(private scene: Scene, private mats: Materials, private ink: number) {}

  /** Shapes for anything, whether or not it walks. */
  make(key: string, look: Look): Rig {
    let src = this.sources.get(key);
    if (!src) {
      src = {};
      for (const [name, part] of Object.entries(look.make(this.ink))) {
        const mesh = part.geo.build(key + '.' + name, this.scene);
        mesh.material = this.mats.solid; mesh.isVisible = false;
        mesh.registerInstancedBuffer('tone', 4); mesh.instancedBuffers.tone = new Color4(0, 0, 0, 1);
        src[name] = { mesh, part };
      }
      this.sources.set(key, src);
    }
    const id = this.n++, root = new TransformNode('rig' + id, this.scene), body = new TransformNode('body' + id, this.scene);
    body.parent = root; root.scaling.setAll(look.size);
    const parts: Record<string, InstancedMesh> = {}, tone = new Color4(0, 0, 0, 1);
    for (const [name, { mesh, part }] of Object.entries(src)) {
      const i = mesh.createInstance(name + id);
      i.parent = part.on ? parts[part.on] : body; i.isPickable = false; i.instancedBuffers.tone = tone;
      if (part.at) i.position.set(...part.at);
      parts[name] = i;
    }
    return { root, body, parts, tone: (hit, cold, hot, solid) => { tone.set(hit, cold, hot, solid); }, dispose: () => root.dispose(false, false) };
  }
}
