/** One shape drawn in many places at once, laid out afresh every frame: shadows, health bars, hex markers and arrows on the road. */
import '@babylonjs/core/Meshes/thinInstanceMesh';
import type { Material } from '@babylonjs/core/Materials/material';
import type { Scene } from '@babylonjs/core/scene';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { Geo } from './geo';

export class Stamp {
  private mesh: Mesh; private data: Float32Array; private n = 0;
  constructor(scene: Scene, name: string, shape: Geo, mat: Material, private max: number, order = 0) {
    this.mesh = shape.build(name, scene); this.mesh.material = mat; this.mesh.alwaysSelectAsActiveMesh = true; this.mesh.alphaIndex = order;
    this.data = new Float32Array(max * 16); this.mesh.thinInstanceSetBuffer('matrix', this.data, 16, false); this.mesh.thinInstanceCount = 0; this.mesh.setEnabled(false);
  }
  /** Flat on the ground, turned by yaw. */
  add(x: number, y: number, z: number, sx: number, sz = sx, yaw = 0, sy = 1) {
    if (this.n >= this.max) return;
    const d = this.data, o = this.n++ * 16, c = Math.cos(yaw), s = Math.sin(yaw);
    d[o] = c * sx; d[o + 1] = 0; d[o + 2] = -s * sx; d[o + 3] = 0; d[o + 4] = 0; d[o + 5] = sy; d[o + 6] = 0; d[o + 7] = 0;
    d[o + 8] = s * sz; d[o + 9] = 0; d[o + 10] = c * sz; d[o + 11] = 0; d[o + 12] = x; d[o + 13] = y; d[o + 14] = z; d[o + 15] = 1;
  }
  /** Facing a camera with this yaw and pitch. */
  face(x: number, y: number, z: number, w: number, h: number, yaw: number, pitch: number) {
    if (this.n >= this.max) return;
    const d = this.data, o = this.n++ * 16, c = Math.cos(yaw), s = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    d[o] = c * w; d[o + 1] = 0; d[o + 2] = -s * w; d[o + 3] = 0; d[o + 4] = s * sp * h; d[o + 5] = cp * h; d[o + 6] = c * sp * h; d[o + 7] = 0;
    d[o + 8] = s * cp; d[o + 9] = -sp; d[o + 10] = c * cp; d[o + 11] = 0; d[o + 12] = x; d[o + 13] = y; d[o + 14] = z; d[o + 15] = 1;
  }
  /** From one point to another. */
  line(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, w: number) {
    if (this.n >= this.max) return;
    const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, l = Math.hypot(dx, dy, dz) || 0.01, flat = Math.hypot(dx, dz), d = this.data, o = this.n++ * 16;
    const rx = flat > 0.001 ? dz / flat : 1, rz = flat > 0.001 ? -dx / flat : 0, fx = dx / l, fy = dy / l, fz = dz / l;
    d[o] = rx * w; d[o + 1] = 0; d[o + 2] = rz * w; d[o + 3] = 0;
    d[o + 4] = (fy * rz) * w; d[o + 5] = (fz * rx - fx * rz) * w; d[o + 6] = (-fy * rx) * w; d[o + 7] = 0;
    d[o + 8] = dx; d[o + 9] = dy; d[o + 10] = dz; d[o + 11] = 0; d[o + 12] = (x0 + x1) / 2; d[o + 13] = (y0 + y1) / 2; d[o + 14] = (z0 + z1) / 2; d[o + 15] = 1;
  }
  /** Draw what was added since the last time. */
  flush() { const n = this.n; this.n = 0; this.mesh.setEnabled(n > 0); this.mesh.thinInstanceCount = n; if (n) this.mesh.thinInstanceBufferUpdated('matrix'); }
}
