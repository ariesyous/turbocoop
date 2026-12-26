/** Looks down on the village from the south. It can slide, turn and come closer, but never leaves the map. */
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const REACH = 13;

export class Cam {
  yaw = 0; pitch = 0.92; dist = 36; x = 0; y = 30; z = -20; readonly fov = 0.62;
  /** What it looks at, and where that is heading. */
  tx = 0; tz = 0; private gx = 0; private gz = 0; private gd = 36; private gyaw = 0;
  private jolted = 0;
  jolt(n: number) { this.jolted = Math.min(1, Math.max(this.jolted, n)); }
  /** Slide by so many metres to the right and away. */
  slide(right: number, up: number) { const s = Math.sin(this.yaw), c = Math.cos(this.yaw); this.aim(this.gx + right * c + up * s, this.gz - right * s + up * c); }
  /** Slide by so many metres of ground. */
  drag(dx: number, dz: number) { this.aim(this.gx + dx, this.gz + dz); }
  aim(x: number, z: number) { const d = Math.sqrt(x * x + z * z), k = d > REACH ? REACH / d : 1; this.gx = x * k; this.gz = z * k; }
  zoom(by: number) { this.gd = clamp(this.gd * Math.exp(by), 16, 52); }
  turn(by: number) { this.gyaw += by; }
  /** Back to where the whole map fits. */
  home(aspect = 1.7) { this.gx = 0; this.gz = 0; this.gyaw = 0; this.gd = aspect < 1 ? 50 : clamp(40 * 1.55 / aspect, 38, 52); }
  snap() { this.tx = this.gx; this.tz = this.gz; this.dist = this.gd; this.yaw = this.gyaw; this.update(0); }
  update(dt: number) {
    const k = 1 - Math.exp(-dt * 9); this.tx += (this.gx - this.tx) * k; this.tz += (this.gz - this.tz) * k; this.dist += (this.gd - this.dist) * k; this.yaw += (this.gyaw - this.yaw) * k;
    this.jolted = this.jolted < 0.01 ? 0 : this.jolted * Math.exp(-dt * 8);
    // Closer in, it looks across more than down, and the cards at the bottom need some room.
    this.pitch = 0.74 + clamp((this.dist - 16) / 24, 0, 1) * 0.2;
    const cp = Math.cos(this.pitch) * this.dist, low = this.dist * 0.075, s = Math.sin(this.yaw), c = Math.cos(this.yaw), cx = this.tx - s * low, cz = this.tz - c * low;
    this.x = cx - s * cp; this.z = cz - c * cp; this.y = Math.sin(this.pitch) * this.dist;
    if (this.jolted) { const n = this.jolted * 0.5; this.x += (Math.random() - 0.5) * n; this.y += (Math.random() - 0.5) * n; }
  }
  /** Where a spot in the world is on the screen, from 0 to 1. */
  project(x: number, y: number, z: number, aspect: number) {
    const dx = x - this.x, dy = y - this.y, dz = z - this.z, cp = Math.cos(this.pitch), sp = Math.sin(this.pitch), sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    const f = dx * sy * cp - dy * sp + dz * cy * cp, r = dx * cy - dz * sy, u = dx * sy * sp + dy * cp + dz * cy * sp, d = Math.max(0.1, Math.abs(f)) * Math.tan(this.fov / 2) * 2;
    return { x: 0.5 + r / d / aspect, y: 0.5 - u / d, front: f > 0.1 };
  }
  /** Where on the ground a spot on the screen is. */
  ground(u: number, v: number, aspect: number): { x: number; z: number } | null {
    const t = Math.tan(this.fov / 2) * 2, r = (u - 0.5) * t * aspect, h = (0.5 - v) * t, cp = Math.cos(this.pitch), sp = Math.sin(this.pitch), sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    const dx = sy * cp + r * cy + h * sy * sp, dy = -sp + h * cp, dz = cy * cp - r * sy + h * cy * sp; if (dy > -0.05) return null;
    const k = -this.y / dy; return { x: this.x + dx * k, z: this.z + dz * k };
  }
}
