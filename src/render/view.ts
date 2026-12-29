/** Draws a world and what just happened in it. It never changes the world. */
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Constants } from '@babylonjs/core/Engines/constants';
import { Engine } from '@babylonjs/core/Engines/engine';
import { Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Scene } from '@babylonjs/core/scene';
import { reachOf } from '../sim/bodies';
import { byKind } from '../sim/cards';
import { FOES } from '../sim/foes';
import { D, DIRS, GATES, HEXES } from '../sim/hex';
import { landOf } from '../sim/lands';
import { type Body, type Ev, type Side, type Work, type World } from '../sim/types';
import { ctxOf } from '../sim/world';
import { type Board, buildBoard, corners, lift } from './board';
import { Cam } from './camera';
import { Effects, type Tint } from './effects';
import { Geo, ring } from './geo';
import { ICON_KEYS, iconLook } from './icons';
import { flat, HAZE, makeMaterials, type Materials, mix, type Mood, MOODS, setLights, setMood, setResolution } from './materials';
import { lookOf, Models, type Rig } from './models';
import { Stamp } from './stamp';
import { growthLook, hasWork, shotLook, workLook } from './things';

interface Figure { rig: Rig; k: string; size: number; tall: number; x: number; z: number; y: number; yaw: number; phase: number; swing: number; cd: number; wind: number; hit: number; /** Falling over, once it is gone. */ gone: number; foe: boolean; leap: { x: number; z: number; t: number } | null; seen: number }
interface Beam { x0: number; y0: number; z0: number; x1: number; y1: number; z1: number; t: number; life: number; w: number; c: string }

/** What the player is thinking about: where a card could go, how far it would reach, and which way the monsters will come. */
export interface Hints {
  ways: { path: number[]; n: number }[]; ok: number[]; hover: number; chosen: number[];
  ring: { x: number; z: number; r: number; c: 'good' | 'bad' | 'plain' } | null;
  ghost: { k: string; hexes: number[]; hex: number; rot: number; good: boolean } | null;
  /** The card being moved, drawn faintly where it still stands. */
  lifted: number;
}
export const noHints = (): Hints => ({ ways: [], ok: [], hover: -1, chosen: [], ring: null, ghost: null, lifted: 0 });

const BEAMS: Record<string, number> = { frost: 0x9ae8ff, heal: 0x8dffb0, sky: 0xffffff, violet: 0xb48aff, gold: 0xffd34d, teal: 0x4fd0c8 };
/** Flat ring between two circles. */
function band(inner: number, outer: number, n = 32): Geo { const g = new Geo(0), at = (a: number, r: number): [number, number] => [Math.sin(a) * r, Math.cos(a) * r]; for (let i = 0; i < n; i++) { const a = (i / n) * 6.28319, b = ((i + 1) / n) * 6.28319; g.poly([at(a, inner), at(a, outer), at(b, outer), at(b, inner)], 0); } return g; }
const quad = () => { const g = new Geo(0); g.quad(0, 0, 0, 0, -1, 1, 1, 0xffffff); return g; };

/** How to hold the camera for things that are hard to make out from the usual side: how far to turn them, how high to look from, and how near. */
const POSES: Record<string, { turn?: number; up?: number; near?: number }> = {
  spikes: { up: 0.5, near: 0.86 }, snare: { up: 0.5, near: 0.88 }, hives: { turn: Math.PI + 0.35, up: 0.4, near: 0.8 }, ballista: { turn: -1.05, up: 0.5, near: 0.84 }, fieldforge: { turn: Math.PI + 0.25, up: 0.3, near: 0.88 },
  brazier: { near: 0.92 }, lamp: { near: 0.9 }, scarecrow: { near: 0.92 }, howl: { turn: 0.12, near: 0.92 }, roots: { near: 0.88 }, kindling: { near: 0.9 },
};

export class View {
  readonly engine: Engine; readonly cam = new Cam();
  private scene: Scene; private camera: FreeCamera; private mats: Materials; private models: Models; private fx: Effects;
  private board: Board | null = null; private boardKey = '';
  private figures = new Map<number, Figure>(); private works = new Map<number, { rig: Rig; yaw: number; aim: number }>(); private shots = new Map<number, { rig: Rig; far: number }>();
  private zones = new Map<number, Rig[]>(); private ghosts: Rig[] = []; private ghostKey = ''; private beams: Beam[] = [];
  private stamps: Record<string, Stamp> = {}; private lines: Record<string, Stamp> = {};
  private mood: Mood | null = null; private time = 0; private frame = 0; private aspect = 1.7; private motes: { x: number; y: number; z: number; p: number }[] = [];
  hints: Hints = noHints();
  /** 0 to 1: how much the camera shakes. */
  shake = 1;

  constructor(private canvas: HTMLCanvasElement, readonly high: boolean) {
    this.engine = new Engine(canvas, false, { stencil: true, powerPreference: high ? 'high-performance' : 'low-power' }, false);
    // Graphics cards like to build shaders in the background, and until one is ready its meshes are silently left out.
    // The card pictures are taken at once and only once, so the first of them came out empty. There are few shaders: wait for each.
    this.engine.getCaps().parallelShaderCompile = undefined;
    const s = (this.scene = new Scene(this.engine)); s.clearColor = new Color4(0, 0, 0, 0); s.skipPointerMovePicking = true;
    this.camera = new FreeCamera('cam', new Vector3(0, 30, -20), s); this.camera.minZ = 1; this.camera.maxZ = HAZE.far + 40; this.camera.inputs.clear(); this.camera.fov = this.cam.fov;
    this.mats = makeMaterials(s); setMood(MOODS.day); setLights([]);
    this.models = new Models(s, this.mats, high ? 0.055 : 0); this.fx = new Effects(s, this.mats, high ? 1 : 0);
    const disc = (r = 1) => new Geo(0).poly(ring(r, 14), 0), hex = (r: number) => new Geo(0).poly(corners(0, 0, (D / Math.sqrt(3)) * r), 0), paint = (r: number, g: number, b: number, a: number, over = false) => { const m = flat(s, r, g, b, a); if (over) m.depthFunction = Constants.ALWAYS; return m; };
    const edge = new Geo(0), out = corners(0, 0, (D / Math.sqrt(3)) * 0.96), inn = corners(0, 0, (D / Math.sqrt(3)) * 0.82); out.forEach((p, i) => edge.poly([p, out[(i + 1) % 6], inn[(i + 1) % 6], inn[i]], 0));
    const arrow = () => new Geo(0).poly([[0, 0.56], [0.5, -0.2], [0, 0.06]], 0).poly([[0, 0.56], [0, 0.06], [-0.5, -0.2]], 0);
    const add = (name: string, g: Geo, m: ReturnType<typeof flat>, max: number, order: number) => { this.stamps[name] = new Stamp(s, name, g, m, max, order); };
    add('ok', hex(0.92), paint(0.45, 1, 0.55, 0.22), 127, 1); add('chosen', hex(0.96), paint(1, 0.82, 0.25, 0.34), 32, 2); add('bad', hex(0.96), paint(1, 0.25, 0.2, 0.38), 8, 2); add('hover', edge, paint(1, 1, 1, 0.8), 4, 3);
    add('way', arrow(), paint(1, 0.36, 0.2, 0.92), 260, 4); add('shadow', disc(0.6), flat(s, 0.03, 0.03, 0.1, 0.34, true), 260, 5);
    add('mine', band(0.56, 0.72, 18), paint(0.31, 0.9, 0.86, 0.85), 60, 6); add('pal', band(0.56, 0.72, 18), paint(0.74, 0.56, 1, 0.95), 60, 6); add('foe', band(0.56, 0.7, 18), paint(1, 0.3, 0.25, 0.7), 200, 6); add('big', band(0.54, 0.76, 20), paint(1, 0.75, 0.15, 0.95), 20, 6);
    add('reach', band(0.98, 1, 56), paint(1, 1, 1, 0.6), 6, 7); add('reachBad', band(0.94, 1, 56), paint(1, 0.35, 0.25, 0.85), 4, 7); add('area', disc(1), paint(1, 0.55, 0.15, 0.24), 8, 1); add('reachFill', disc(1), paint(1, 1, 1, 0.09), 3, 0);
    add('warn', disc(1), paint(1, 0.12, 0.08, 0.3), 40, 7); add('warnFill', disc(1), paint(1, 0.3, 0.1, 0.42), 40, 8);
    add('mud', disc(1), paint(0.35, 0.5, 0.12, 0.42), 20, 6); add('chill', disc(1), paint(0.6, 0.9, 1, 0.3), 12, 6); add('holy', disc(1), paint(1, 0.9, 0.45, 0.42), 12, 6); add('hush', disc(1), paint(0.45, 0.75, 0.3, 0.28), 12, 6); add('heat', disc(1), paint(1, 0.42, 0.1, 0.2), 24, 1); add('calm', disc(1), paint(1, 0.86, 0.4, 0.12), 24, 1);
    add('barBack', quad(), paint(0.05, 0.05, 0.1, 0.9, true), 260, 20); add('barMine', quad(), paint(0.42, 0.92, 0.42, 1, true), 60, 21); add('barFoe', quad(), paint(0.98, 0.32, 0.26, 1, true), 200, 21); add('barWork', quad(), paint(0.85, 0.75, 0.55, 1, true), 90, 21); add('barWard', quad(), paint(0.75, 0.92, 1, 1, true), 60, 22);
    this.stamps.pip = new Stamp(s, 'pip', new Geo(0.05).box(0, 0, 0, 0.2, 0.2, 0.2, 0xffd34d, { glow: true, rz: 0.785 }), this.mats.solid, 120);
    this.stamps.star = new Stamp(s, 'star', new Geo(0.04).box(0, 0, 0, 0.16, 0.16, 0.16, 0xfff6c0, { glow: true, rz: 0.785, rx: 0.5 }), this.mats.solid, 120);
    for (const l of ['valley', 'thorn', 'mire', 'frost', 'cinder', 'barrow']) this.stamps['mote.' + l] = new Stamp(s, 'mote.' + l, new Geo(0).box(0, 0, 0, 0.1, 0.1, 0.1, landOf(l).mote, { glow: true }), this.mats.solid, 60);
    for (const [k, c] of Object.entries(BEAMS)) this.lines[k] = new Stamp(s, 'beam.' + k, new Geo(0).box(0, 0, 0, 1, 1, 1, c, { glow: true }), this.mats.solid, 40);
    this.lines.rain = new Stamp(s, 'rain', new Geo(0).box(0, 0, 0, 1, 1, 1, 0xa8c8e8, { glow: true }), this.mats.solid, 120);
    this.lines.shaft = new Stamp(s, 'shaft', new Geo(0).box(0, 0, 0, 1, 1, 1, 0xe0b878, { glow: true }), this.mats.solid, 60);
    for (let i = 0; i < 50; i++) this.motes.push({ x: (Math.random() - 0.5) * 34, y: Math.random() * 6, z: (Math.random() - 0.5) * 30, p: Math.random() * 6 });
    addEventListener('resize', () => this.fit()); this.fit(); this.cam.home(this.aspect); this.cam.snap();
  }

  /** Draw a small picture and let the browser blow it up with hard pixels. It is cheap, and it is the look. */
  fit() {
    const c = this.canvas; this.engine.setHardwareScalingLevel(Math.max(1, Math.min(c.clientWidth, c.clientHeight * 1.2) / (this.high ? 860 : 520))); this.engine.resize();
    this.aspect = this.engine.getRenderWidth() / Math.max(1, this.engine.getRenderHeight()); setResolution(this.engine.getRenderWidth(), this.engine.getRenderHeight());
  }
  get wide() { return this.aspect; }

  /** Take a picture of everything there is, for the cards. Returns one sheet with 'per' to a row. */
  portraits(list: { k: string; sort: 'folk' | 'foe' | 'work' | 'icon' }[], px: number, per: number): HTMLCanvasElement {
    const sheet = document.createElement('canvas'), pen = sheet.getContext('2d')!, w = this.canvas.width, h = this.canvas.height, was = this.engine.getHardwareScalingLevel();
    sheet.width = px * per; sheet.height = px * Math.ceil(list.length / per); this.engine.setSize(px, px); setResolution(px, px); setMood({ ...MOODS.day, murk: 0 }); setLights([]);
    this.camera.fov = 0.5;
    list.forEach((o, i) => {
      const drawn = o.sort === 'work' && ICON_KEYS.includes(o.k), pose = POSES[o.k] ?? {}, look = o.sort === 'icon' || drawn ? iconLook(o.k) : o.sort === 'work' ? workLook(o.k) : lookOf(o.k, o.sort === 'foe')!, rig = this.models.make((drawn ? 'i.' : { icon: 'i.', work: 'w.', foe: 'e.', folk: 'f.' }[o.sort]) + o.k, { ...look, size: 1 }), tall = this.tall(rig);
      rig.root.position.set(500, 0, 0); if (rig.parts.scarf0) rig.parts.scarf0.rotation.x = -0.4; rig.root.rotation.y = Math.PI + (pose.turn ?? (o.sort === 'icon' || drawn ? 0.3 : o.sort === 'work' ? 0.5 : -0.42)); const wide = this.breadth(rig), size = Math.max(tall * 1.04, wide), mid = tall * 0.5, d = (size / 2 / Math.tan(0.25) * 1.05 + 0.6) * (pose.near ?? 1), up = pose.up ?? 0.26;
      this.camera.position.set(500 - d * 0.1, mid + d * up, -d * Math.sqrt(0.99 - up * up)); this.camera.setTarget(new Vector3(500, mid, 0)); this.scene.render(); pen.drawImage(this.canvas, (i % per) * px, Math.floor(i / per) * px, px, px); rig.dispose();
    });
    this.camera.fov = this.cam.fov; this.camera.upVector.set(0, 1, 0); this.engine.setSize(w, h); this.engine.setHardwareScalingLevel(was); this.fit(); this.mood = null;
    return sheet;
  }
  private tall(rig: Rig) { let n = 0; for (const p of Object.values(rig.parts)) { p.computeWorldMatrix(true); n = Math.max(n, p.getBoundingInfo().boundingBox.maximumWorld.y); } return n; }
  private breadth(rig: Rig) { let a = 1e9, b = -1e9; for (const p of Object.values(rig.parts)) { p.computeWorldMatrix(true); const q = p.getBoundingInfo().boundingBox; a = Math.min(a, q.minimumWorld.x); b = Math.max(b, q.maximumWorld.x); } return b - a; }

  /** Forget everybody, as when another run begins. */
  reset() {
    for (const f of this.figures.values()) f.rig.dispose(); this.figures.clear(); for (const o of this.works.values()) o.rig.dispose(); this.works.clear(); for (const o of this.shots.values()) o.rig.dispose(); this.shots.clear();
    for (const z of this.zones.values()) for (const r of z) r.dispose(); this.zones.clear(); this.clearGhost(); this.beams = []; this.mood = null; this.hints = noHints();
  }
  private clearGhost() { for (const g of this.ghosts) g.dispose(); this.ghosts = []; this.ghostKey = ''; }

  screen(x: number, y: number, z: number) { const q = this.cam.project(x, y, z, this.aspect); return q.front ? { x: q.x * this.canvas.clientWidth, y: q.y * this.canvas.clientHeight } : null; }
  ground(px: number, py: number) { return this.cam.ground(px / this.canvas.clientWidth, py / this.canvas.clientHeight, this.aspect); }

  events(list: Ev[]) {
    const fx = this.fx;
    for (const e of list) {
      const to = () => { const [x, z, k] = e.s.split(','); return { x: +x, z: +z, k }; }, puffs = (t: Tint, n: number, v = 4, size = 0.22, y = 1) => fx.burst(t, e.x, y, e.z, n, v, size);
      const struck = () => { for (const f of this.figures.values()) if (Math.abs(f.x - e.x) < 0.5 && Math.abs(f.z - e.z) < 0.5) f.hit = 0.14; };
      switch (e.k) {
        case 'hit': struck(); puffs('dust', 3, 3, 0.16); break;
        case 'crit': struck(); puffs('spark', 7, 5, 0.2); break;
        case 'block': puffs('ice', 4, 3, 0.16); break;
        case 'slam': if (e.n) { fx.ring(e.x, 0, e.z, e.n, [1, 0.85, 0.5], 0.35); puffs('grit', 10, 6, 0.24, 0.3); if (e.n > 2.8) this.jolt(0.3); } else puffs('dust', 4, 4, 0.18); break;
        case 'burst': { const t = ({ keg: 'fire', ember: 'fire', bomb: 'fire', spit: 'green', dawn: 'coin', ice: 'ice', mark: 'fire' } as Record<string, Tint>)[e.s] ?? 'spark'; fx.ring(e.x, 0, e.z, e.n || 2, t === 'green' ? [0.6, 1, 0.4] : t === 'ice' ? [0.7, 0.95, 1] : [1, 0.6, 0.2], 0.4); puffs(t, 14 + e.n * 4, 5 + e.n, 0.32, 0.4); puffs('grit', 6, 5, 0.26, 0.3); if (e.s === 'bomb' || e.s === 'dawn') this.jolt(0.45); if (e.s === 'dawn') this.beams.push({ x0: e.x, y0: 0, z0: e.z, x1: e.x, y1: 22, z1: e.z, t: 0, life: 0.5, w: e.n * 1.1, c: 'gold' }); break; }
        case 'beam': { const q = to(); this.beams.push({ x0: e.x, y0: 1.5, z0: e.z, x1: q.x, y1: 0.9, z1: q.z, t: 0, life: 0.22, w: 0.24, c: e.n ? 'gold' : 'violet' }); break; }
        case 'chain': { if (e.s === 'sky') { this.beams.push({ x0: e.x, y0: 0, z0: e.z, x1: e.x + 1, y1: 16, z1: e.z, t: 0, life: 0.2, w: 0.34, c: 'sky' }); fx.ring(e.x, 0, e.z, 1.6, [0.9, 0.95, 1], 0.3); this.jolt(0.12); break; } const q = to(); this.beams.push({ x0: e.x, y0: 1.7, z0: e.z, x1: q.x, y1: 1, z1: q.z, t: 0, life: 0.26, w: 0.13, c: q.k === 'heal' ? 'heal' : 'frost' }); break; }
        case 'dash': { const q = to(); this.beams.push({ x0: e.x, y0: 1, z0: e.z, x1: q.x, y1: 1, z1: q.z, t: 0, life: 0.24, w: 0.3, c: 'teal' }); break; }
        case 'leap': { const q = to(); for (const f of this.figures.values()) if (f.k === 'tonnage' && Math.abs(f.x - e.x) < 1 && Math.abs(f.z - e.z) < 1) { f.leap = { x: e.x, z: e.z, t: 0 }; break; } fx.ring(q.x, 0, q.z, 3, [1, 0.8, 0.3], 0.5); this.jolt(0.25); break; }
        case 'heal': if (e.s === 'hearth') { fx.burst('fire', 0, 1.4, 0, 20, 5, 0.3); fx.ring(0, 0, 0, 2.6, [1, 0.7, 0.3]); } else for (let i = 0; i < 3; i++) fx.puff('green', e.x + (Math.random() - 0.5), 1, e.z + (Math.random() - 0.5), 0.2, 2.4); break;
        case 'fall': puffs('dust', 12, 4, 0.24); break;
        case 'slain': puffs('bone', 6, 4, 0.18); puffs('violet', 4, 3, 0.16); break;
        case 'bossDown': for (let i = 0; i < 6; i++) fx.ring(e.x, 0, e.z, 2 + i * 1.6, [1, 0.85, 0.4], 0.5 + i * 0.14); puffs('coin', 40, 9, 0.34); puffs('violet', 30, 8, 0.3); this.jolt(1); break;
        case 'bite': fx.burst('fire', 0, 1, 0, 16, 7, 0.3); fx.ring(0, 0, 0, 2.4, [1, 0.25, 0.15], 0.5); this.jolt(0.2 + e.n * 0.05); break;
        case 'lash': this.beams.push({ x0: 0, y0: 1.3, z0: 0, x1: e.x, y1: 0.8, z1: e.z, t: 0, life: 0.18, w: 0.18, c: 'gold' }); break;
        case 'stun': puffs('coin', 5, 3, 0.18, 2); break;
        case 'chill': puffs('ice', 4, 2, 0.16); break;
        case 'charge': puffs('grit', 8, 6, 0.24, 0.4); fx.ring(e.x, 0, e.z, 1.6, [1, 1, 1], 0.3); break;
        case 'howl': fx.ring(e.x, 0, e.z, 5, [0.9, 0.6, 1], 0.6); fx.ring(e.x, 0, e.z, 3, [0.9, 0.6, 1], 0.4); break;
        case 'raise': puffs('violet', 12, 4, 0.24, 0.3); fx.ring(e.x, 0, e.z, 2, [0.7, 0.5, 1], 0.5); break;
        case 'smash': puffs('dust', 16, 6, 0.3); puffs('grit', 10, 5, 0.28); this.jolt(0.16); break;
        case 'wallHit': puffs('dust', 2, 3, 0.16); break;
        case 'bell': for (let i = 0; i < 3; i++) fx.ring(e.x, 0.4, e.z, e.n * (1 - i * 0.22), [1, 0.85, 0.3], 0.5 + i * 0.12); break;
        case 'spikes': puffs('dust', 4, 4, 0.14, 0.4); break;
        case 'place': case 'move': fx.ring(e.x, 0, e.z, 1.3, [1, 1, 1], 0.3); puffs('dust', 8, 3, 0.2, 0.2); this.land(e.x, e.z); break;
        case 'rank': if (e.x || e.z) { fx.ring(e.x, 0, e.z, 1.8, [1, 0.85, 0.3], 0.5); puffs('coin', 18, 6, 0.24); this.land(e.x, e.z); } break;
        case 'pickup': if (e.x || e.z) puffs('dust', 8, 3, 0.2, 0.4); break;
        case 'revive': fx.ring(e.x, 0, e.z, 1.8, [0.6, 1, 0.7], 0.5); puffs('green', 14, 5, 0.24); break;
        case 'power': fx.ring(0, 0, 0, 12, e.s === 'outlaw' ? [1, 0.3, 0.3] : e.s === 'witch' ? [0.6, 1, 0.7] : [1, 0.85, 0.4], 0.7); for (const f of this.figures.values()) if (!f.foe) fx.burst(e.s === 'outlaw' ? 'hot' : e.s === 'witch' ? 'green' : 'coin', f.x, 1.2, f.z, 8, 4, 0.2); this.jolt(0.3); break;
        case 'fuse': fx.burst('coin', e.x, 1.4, e.z, 40, 9, 0.36); fx.burst('teal', e.x, 1.4, e.z, 30, 8, 0.32); fx.ring(e.x, 0, e.z, 4, [1, 0.8, 0.3], 0.6); this.jolt(0.7); break;
        case 'unfuse': puffs('dust', 16, 5, 0.3); break;
        case 'coin': if (e.x || e.z) fx.puff('coin', e.x, 1.4, e.z, 0.24, 3); break;
        case 'boss': this.jolt(0.6); break;
        case 'dusk': case 'dawn': fx.burst('fire', 0, 1.2, 0, 24, 6, 0.3); break;
      }
    }
  }
  private jolt(n: number) { if (this.shake) this.cam.jolt(n * this.shake); }
  /** Whoever has just been put down drops the last bit of the way. */
  private land(x: number, z: number) { this.drops.push({ x, z }); }
  private drops: { x: number; z: number }[] = [];

  /** The seat whose folk belong to a friend, and get rings of their own, or -2 for nobody. */
  pal = -2;
  /** `glide` is how far we are between one step of the night and the next, from 0 to 1. */
  render(w: World, side: number, glide: number, dt: number) {
    const s = w.sides[side], land = landOf(s.threat.land), key = `${w.seed}.${land.k}`; this.time += dt; this.frame++;
    if (key !== this.boardKey) { this.board?.dispose(); this.board = buildBoard(this.scene, this.mats, s.ground, land, w.seed, this.high); this.boardKey = key; }
    this.cam.update(dt); this.camera.position.set(this.cam.x, this.cam.y, this.cam.z); this.camera.rotation.set(this.cam.pitch, this.cam.yaw, 0);
    this.air(w, s, dt); this.people(w, s, glide, dt); this.standing(s, dt); this.flying(s, glide); this.patches(s); this.thoughts(s); this.weather(s, dt);
    for (const b of this.beams) { b.t += dt; const k = 1 - b.t / b.life; if (k > 0) this.lines[b.c].line(b.x0, b.y0, b.z0, b.x1, b.y1, b.z1, b.w * k); } this.beams = this.beams.filter((b) => b.t < b.life);
    this.fx.update(dt); this.mats.water.setFloat('time', this.time);
    const f = this.board!.flame, life = s.hearthMax ? Math.max(0, s.hearth / s.hearthMax) : 0, up = w.phase === 'over' && !w.won ? 0.01 : 0.55 + life * 0.7; f.scaling.set(up * (1 + Math.sin(this.time * 13) * 0.06), up * (1 + Math.sin(this.time * 9) * 0.16), up * (1 + Math.cos(this.time * 11) * 0.06)); f.rotation.y = this.time * 0.7;
    for (const q of Object.values(this.stamps)) q.flush(); for (const q of Object.values(this.lines)) q.flush();
    this.scene.render();
  }

  /** The colour of the air and where the light falls. */
  private air(w: World, s: Side, dt: number) {
    const land = landOf(s.threat.land), dark = w.phase === 'night' || (w.phase === 'over' && !w.won), base = dark ? MOODS.night : w.phase === 'dawn' || w.phase === 'over' ? MOODS.dawn : MOODS.day, twist = s.threat.twist;
    const now: Mood = { fog: base.fog.map((v, i) => (dark ? v + land.fog[i] * 0.05 : w.phase === 'dawn' ? (v + land.fog[i]) / 2 : land.fog[i])), tint: base.tint.map((v, i) => v * land.tint[i]), murk: base.murk, glow: base.glow };
    if (dark && twist === 'moon') { now.tint = [0.86, 0.44, 0.56]; now.fog = [0.2, 0.05, 0.1]; } if (dark && twist === 'fog') { now.murk = 1.25; now.fog = [0.3, 0.34, 0.42]; } if (dark && twist === 'rain') now.tint = now.tint.map((v) => v * 0.86);
    this.mood = this.mood ? mix(this.mood, now, 1 - Math.exp(-dt * 2.2)) : now; setMood(this.mood);
    const g = this.mood.glow, life = s.hearth / s.hearthMax, flick = 1 + Math.sin(this.time * 11) * 0.03 + Math.sin(this.time * 17) * 0.02, lights = [0, 0, (5.5 + life * 7) * flick, g * 0.95];
    for (const q of s.works) { const r = q.k === 'brazier' && twist !== 'rain' ? 6 : q.k === 'lamp' ? 7 : q.k === 'fieldforge' ? 4 : 0; if (r && lights.length < 32) { const h = HEXES[q.hex]; lights.push(h.x, h.z, r * flick, g * 0.9); } }
    for (const l of this.board!.lamps) if (lights.length < 32) lights.push(l.x, l.z, 3, g * 0.55);
    setLights(lights);
  }

  private figure(b: Body): Figure {
    let f = this.figures.get(b.id);
    if (!f) {
      const look = lookOf(b.k, b.foe)!, size = look.size * (b.elite ? 1.4 : 1) * (b.foe ? 1 : 1 + (b.r - 1) * 0.1) * 1.12, rig = this.models.make((b.foe ? 'e.' : 'f.') + b.k, { ...look, size });
      f = { rig, k: b.k, size, tall: 0, x: b.x, z: b.z, y: b.foe || !this.drops.some((d) => Math.abs(d.x - b.x) + Math.abs(d.z - b.z) < 0.3) ? 0 : 2.4, yaw: Math.atan2(b.fx, b.fz), phase: Math.random() * 6, swing: 0, cd: b.cd, wind: 0, hit: 0, gone: 0, foe: b.foe, leap: null, seen: 0 };
      f.tall = this.tall(rig); this.figures.set(b.id, f);
    }
    f.seen = this.frame; return f;
  }

  private people(w: World, s: Side, glide: number, dt: number) {
    const st = this.stamps, night = w.phase === 'night', yaw = this.cam.yaw, pitch = this.cam.pitch;
    for (const b of s.bodies) {
      if (!lookOf(b.k, b.foe)) continue;
      const f = this.figure(b), gx = b.px + (b.x - b.px) * glide, gz = b.pz + (b.z - b.pz) * glide, k = dt > 0 || Math.abs(gx - f.x) + Math.abs(gz - f.z) < 1 ? 1 - Math.exp(-dt * (night ? 30 : 14)) : 1, ox = f.x, oz = f.z;
      f.x += (gx - f.x) * k; f.z += (gz - f.z) * k; if (f.leap) { f.leap.t += dt / 0.24; if (f.leap.t >= 1) f.leap = null; }
      const speed = dt > 0 ? Math.min(8, Math.hypot(f.x - ox, f.z - oz) / dt) : 0; f.phase += speed * dt * 2.6 / Math.sqrt(f.size);
      const want = Math.atan2(b.fx, b.fz), face = night || b.foe ? want : yaw + Math.PI; f.yaw += Math.atan2(Math.sin(face - f.yaw), Math.cos(face - f.yaw)) * Math.min(1, dt * 12);
      // The moment a blow lands or something is loosed.
      if ((f.wind > 0 && b.wind <= 0 && b.stunT <= 0) || (b.wind <= 0 && b.cd > f.cd + 0.25)) f.swing = 0.26; f.wind = b.wind; f.cd = b.cd; f.swing = Math.max(0, f.swing - dt); f.hit = Math.max(0, f.hit - dt);
      const drop = lift(s.ground, f.x, f.z); f.y += (drop - f.y) * Math.min(1, dt * 11); const air = f.leap ? Math.sin(f.leap.t * Math.PI) * 3 : 0, x = f.leap ? f.leap.x + (f.x - f.leap.x) * f.leap.t : f.x, z = f.leap ? f.leap.z + (f.z - f.leap.z) * f.leap.t : f.z;
      const { root, body, parts } = f.rig, walk = Math.sin(f.phase) * Math.min(1, speed / 2.6) * 0.8, floats = !parts.legL; root.position.set(x, f.y + air, z); root.rotation.y = f.yaw;
      body.position.y = floats ? 0.25 + Math.sin(this.time * 2.4 + b.id) * 0.12 : Math.abs(Math.sin(f.phase)) * Math.min(0.1, speed * 0.03); body.rotation.x = f.swing > 0 ? Math.sin((f.swing / 0.26) * Math.PI) * 0.22 : b.wind > 0 ? -0.12 : 0; body.rotation.z = b.stunT > 0 ? Math.sin(this.time * 5 + b.id) * 0.1 : 0;
      if (parts.legL) { parts.legL.rotation.x = walk; parts.legR.rotation.x = -walk; }
      if (parts.armL) { parts.armL.rotation.x = -walk * 0.8; const a = f.swing / 0.26; parts.armR.rotation.x = b.wind > 0 ? -2.3 : f.swing > 0 ? -2.3 + (1 - a) * 2.5 : walk * 0.8 - (b.k === 'horn' && night ? 1.3 : 0); parts.armR.rotation.y = f.swing > 0 ? 0.5 - (1 - a) : 0; if (b.k === 'tonnage' || b.k === 'freight' || b.k === 'brute' || b.k === 'yeti' || b.k === 'giant') parts.armL.rotation.x = f.swing > 0 || b.wind > 0 ? parts.armR.rotation.x : -walk * 0.8; }
      if (parts.scarf0) for (let i = 0; i < 4; i++) { const q = parts['scarf' + i]; q.rotation.x = -0.25 + Math.sin(this.time * 6 - i) * 0.16; }
      if (parts.head && !night && !b.foe) parts.head.rotation.y = Math.sin(this.time * 0.7 + b.id * 1.7) * 0.3;
      const mine = !b.foe, calm = b.card && b.card === this.hints.lifted ? 0.35 : 1;
      f.rig.tone(f.hit > 0 ? (b.boss ? 0.28 : 0.7) : b.ward > 0 && night ? 0.1 + Math.sin(this.time * 4) * 0.04 : 0, b.slowT > 0 && b.foe ? 0.4 : b.slowT > 0 ? 0.3 : 0, b.burnT > 0 ? 0.25 + Math.sin(this.time * 14) * 0.12 : 0, calm);
      if (b.burnT > 0 && Math.random() < dt * 8) this.fx.puff('fire', x, 1, z, 0.22, 3); if (b.hasteT > 0 && Math.random() < dt * 5) this.fx.puff('hot', x, 0.4, z, 0.16, 3);
      if (b.stunT > 0 && night) for (let i = 0; i < 3; i++) { const a = this.time * 5 + i * 2.1; st.star.add(x + Math.sin(a) * 0.5, f.tall + 0.2 + drop, z + Math.cos(a) * 0.5, 1); }
      const wide = b.boss ? f.size * 0.62 : b.foe ? 0.75 + FOES[b.k].wide * 0.7 : 1; st.shadow.add(x, drop + 0.05, z, wide * (1 - air * 0.12)); (b.elite || b.boss ? st.big : !mine ? st.foe : b.seat === this.pal ? st.pal : st.mine).add(x, drop + 0.06, z, wide);
      // Health, once there is something to say about it, and stars for rank.
      const top = f.tall + 0.35 + f.y + air, ux = Math.sin(yaw) * Math.sin(pitch), uy = Math.cos(pitch), uz = Math.cos(yaw) * Math.sin(pitch), rx = Math.cos(yaw), rz = -Math.sin(yaw), len = b.elite ? 1.8 : b.foe ? 0.9 + FOES[b.k].wide * 0.6 : 1.25, high = 0.19;
      const bar = (stamp: Stamp, from: number, to: number, h = high, up = 0) => { const m = (from + to) / 2 - 0.5; stamp.face(x + rx * m * len + ux * up, top + uy * up, z + rz * m * len + uz * up, (to - from) * len, h, yaw, pitch); };
      if (night && !b.boss && (b.hp < b.max || b.ward > 0 || b.elite)) { st.barBack.face(x, top, z, len + 0.12, high + 0.12, yaw, pitch); const q = Math.max(0.02, b.hp / b.max); bar(mine ? st.barMine : st.barFoe, 0, q); if (b.ward > 0) bar(st.barWard, 0, Math.min(1, b.ward / b.max), high * 0.45, high * 0.35); }
      if (mine && b.r > 1) for (let i = 0; i < b.r; i++) { const m = (i - (b.r - 1) / 2) * 0.34; st.pip.face(x + rx * m + ux * 0.3, top + uy * 0.3, z + rz * m + uz * 0.3, 1.15, 1.15, yaw, pitch); }
    }
    for (const [id, f] of this.figures) if (f.seen !== this.frame) {
      // Taken off the map by day, or felled by night: monsters keel over, then sink away.
      f.gone += dt; const { root, body } = f.rig, k = Math.min(1, f.gone * 4); body.rotation.x = -k * 1.5; body.position.y = k * 0.25 - Math.max(0, f.gone - 0.4) * 1.6; f.rig.tone(0, 0, 0, 1 - Math.max(0, f.gone - 0.35) * 2.2); root.position.y = lift(s.ground, f.x, f.z);
      if (f.gone > 0.8 || !night) { f.rig.dispose(); this.figures.delete(id); }
    }
    this.drops = [];
  }

  private standing(s: Side, dt: number) {
    const st = this.stamps, yaw = this.cam.yaw, pitch = this.cam.pitch, seen = new Set<number>(), rain = s.threat.twist === 'rain';
    for (const q of s.works) {
      if (!hasWork(q.k)) continue; seen.add(q.id); const h = HEXES[q.hex], y = lift(s.ground, h.x, h.z); let o = this.works.get(q.id);
      if (!o) { o = { rig: this.models.make('w.' + q.k, workLook(q.k)), yaw: 0, aim: 0 }; this.works.set(q.id, o); o.rig.root.position.y = 1.6; }
      const root = o.rig.root, placed = s.placed.find((p) => p.card.id === q.card); root.position.x = h.x; root.position.z = h.z; root.position.y += (y - root.position.y) * Math.min(1, dt * 12); root.rotation.y = -((placed?.rot ?? 0) * Math.PI) / 3; if (q.k === 'spikes' || q.k === 'snare') root.rotation.y = q.hex * 1.05; else if (q.k !== 'palisade' && q.k !== 'stonewall') root.rotation.y = Math.PI;
      const hurt = q.max ? 1 - q.hp / q.max : 0, body = o.rig.body; body.rotation.z = hurt * 0.14 * (q.id % 2 ? 1 : -1); body.position.x = q.hurtT > 0 ? Math.sin(this.time * 60) * 0.05 : 0; root.scaling.setAll(1 + (q.r - 1) * 0.06);
      o.rig.tone(q.hurtT > 0.12 ? 0.6 : 0, 0, 0, q.card && q.card === this.hints.lifted ? 0.35 : 1);
      const { head, flame } = o.rig.parts;
      if (flame) { flame.setEnabled(!(rain && q.k === 'brazier')); flame.scaling.y = 1 + Math.sin(this.time * 12 + q.id) * 0.18; }
      if (head && q.k === 'bell') head.rotation.x = q.n && s.t ? Math.sin(this.time * 14) * 0.4 : 0;
      else if (head) { let best: Body | null = null, d = 1e9; for (const b of s.bodies) if (b.foe) { const v = (b.x - h.x) ** 2 + (b.z - h.z) ** 2; if (v < d) { d = v; best = b; } } if (best) o.aim = Math.atan2(best.x - h.x, best.z - h.z); head.rotation.y = o.aim - root.rotation.y; }
      if (q.max && q.hp < q.max) { const top = 2.5 + y; st.barBack.face(h.x, top, h.z, 1.12, 0.26, yaw, pitch); const k = q.hp / q.max, m = (k / 2 - 0.5); st.barWork.face(h.x + Math.cos(yaw) * m, top, h.z - Math.sin(yaw) * m, k, 0.15, yaw, pitch); }
      if (q.r > 1 && (placed?.hex ?? q.hex) === q.hex) for (let i = 0; i < q.r; i++) { const m = (i - (q.r - 1) / 2) * 0.34; st.pip.face(h.x + Math.cos(yaw) * m, 2.7 + y, h.z - Math.sin(yaw) * m, 1.1, 1.1, yaw, pitch); }
    }
    for (const [id, o] of this.works) if (!seen.has(id)) { o.rig.dispose(); this.works.delete(id); }
  }

  private flying(s: Side, glide: number) {
    const seen = new Set<number>();
    for (const q of s.shots) {
      seen.add(q.id); let o = this.shots.get(q.id); if (!o) { o = { rig: this.models.make('s.' + q.k, shotLook(q.k)), far: Math.max(0.5, Math.hypot(q.tx - q.ox, q.tz - q.oz)) }; this.shots.set(q.id, o); }
      const dx = q.tx - q.x, dz = q.tz - q.z, d = Math.hypot(dx, dz) || 1, m = q.speed * 0.05 * glide, x = q.x + (dx / d) * Math.min(d, m), z = q.z + (dz / d) * Math.min(d, m), done = Math.min(1, Math.hypot(x - q.ox, z - q.oz) / o.far), high = q.splash ? 1 + o.far * 0.3 : 0.4;
      o.rig.root.position.set(x, 1.25 + Math.sin(done * Math.PI) * high - done * 0.3, z); o.rig.root.rotation.y = Math.atan2(dx, dz); o.rig.body.rotation.x = q.splash ? this.time * 9 : (done - 0.5) * 0.5;
    }
    for (const [id, o] of this.shots) if (!seen.has(id)) { o.rig.dispose(); this.shots.delete(id); }
  }

  private patches(s: Side) {
    const st = this.stamps, seen = new Set<number>();
    for (const z of s.zones) {
      seen.add(z.id); const k = 1 - z.t / z.life, grow = this.zones.get(z.id);
      if (!grow) { const list: Rig[] = []; if (z.k === 'roots' || z.k === 'frost') for (let i = 0; i < 12; i++) { const a = i * 2.4, d = Math.sqrt((i + 0.6) / 12) * z.r, r = this.models.make('g.' + z.k, growthLook(z.k)); r.root.position.set(z.x + Math.sin(a) * d, 0, z.z + Math.cos(a) * d); r.root.rotation.y = a * 3; list.push(r); } this.zones.set(z.id, list); }
      else for (const r of grow) r.root.scaling.setAll(Math.min(1, k * 8, (1 - k) * 8) * 1.2);
      if (z.k === 'mark') { st.warn.add(z.x, 0.08, z.z, z.r); st.warnFill.add(z.x, 0.09, z.z, z.r * k); }
      else if (z.k === 'mud') { st.mud.add(z.x, 0.07, z.z, z.r); if (Math.random() < 0.2) this.fx.puff('green', z.x + (Math.random() - 0.5) * z.r, 0.2, z.z + (Math.random() - 0.5) * z.r, 0.2, 1.4); }
      else if (z.k === 'bomb') { st.warnFill.add(z.x, 0.08, z.z, z.r * k); this.lines.shaft.line(z.x - 3 * (1 - k), 9 * (1 - k), z.z - 4 * (1 - k), z.x - 3 * (1 - k) - 0.2, 9 * (1 - k) + 0.6, z.z - 4 * (1 - k) - 0.3, 0.5); this.fx.puff('fire', z.x - 3 * (1 - k), 9 * (1 - k), z.z - 4 * (1 - k), 0.3, 0); }
      else if (z.k === 'dawn') st.holy.add(z.x, 0.08, z.z, z.r * k);
      else if (z.k === 'frost') st.chill.add(z.x, 0.07, z.z, z.r); else if (z.k === 'roots') st.hush.add(z.x, 0.07, z.z, z.r);
      else if (z.k === 'arrows') { st.warn.add(z.x, 0.07, z.z, z.r); for (let i = 0; i < 9; i++) { const n = this.time * 3 + i * 0.37, q = n % 1, a = Math.floor(n) * 2.4 + i * 1.9, d = Math.sqrt((Math.floor(n) * 0.37 + i * 0.13) % 1) * z.r, x = z.x + Math.sin(a) * d, zz = z.z + Math.cos(a) * d, y = (1 - q) * 9; this.lines.shaft.line(x, y, zz, x - 0.25, y + 1, zz - 0.2, 0.09); } }
      else if (z.k === 'bees') for (let i = 0; i < 2; i++) this.fx.puff('coin', z.x + (Math.random() - 0.5) * z.r * 1.6, 0.8 + Math.random(), z.z + (Math.random() - 0.5) * z.r * 1.6, 0.13, 0.6);
    }
    for (const [id, list] of this.zones) if (!seen.has(id)) { for (const r of list) r.dispose(); this.zones.delete(id); }
  }

  /** Where a card could go, how far it reaches, and the way the monsters will walk. */
  private thoughts(s: Side) {
    const h = this.hints, st = this.stamps, y = (i: number) => lift(s.ground, HEXES[i].x, HEXES[i].z) + 0.07;
    for (const i of h.ok) st.ok.add(HEXES[i].x, y(i), HEXES[i].z, 1); for (const i of h.chosen) st.chosen.add(HEXES[i].x, y(i), HEXES[i].z, 1);
    if (h.hover >= 0) st.hover.add(HEXES[h.hover].x, y(h.hover) + 0.02, HEXES[h.hover].z, 1);
    if (h.ring) { (h.ring.c === 'bad' ? st.reachBad : st.reach).add(h.ring.x, 0.12, h.ring.z, h.ring.r); (h.ring.c === 'plain' ? st.reachFill : st.area).add(h.ring.x, 0.1, h.ring.z, h.ring.r); }
    for (const way of h.ways) {
      const gate = way.path[0], [q, r] = DIRS[GATES.indexOf(gate)], pts = [{ x: HEXES[gate].x + D * (q + r / 2) * 3, z: HEXES[gate].z + D * 0.866 * r * 3 }, ...way.path.map((i) => HEXES[i])], gap = way.n > 60 ? 0.85 : way.n > 25 ? 1.1 : 1.45; let left = (this.time * 1.5) % gap;
      for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i + 1], dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz), yaw = Math.atan2(dx, dz); for (; left < l; left += gap) { const x = a.x + (dx / l) * left, z = a.z + (dz / l) * left; if (x * x + z * z > 2) st.way.add(x, lift(s.ground, x, z) + 0.1, z, 1, 1, yaw); } left -= l; }
    }
    const g = h.ghost, key = g ? `${g.k}.${g.hexes.length}` : ''; if (key !== this.ghostKey) { this.clearGhost(); this.ghostKey = key; if (g) { const work = byKind[g.k].sort === 'work'; this.ghosts = g.hexes.map(() => (work ? this.models.make('w.' + g.k, workLook(g.k)) : this.models.make('f.' + g.k, { ...lookOf(g.k, false)!, size: lookOf(g.k, false)!.size * 1.12 }))); } }
    if (g) this.ghosts.forEach((r, i) => { const at = g.hexes[i], on = at >= 0; r.root.setEnabled(on); if (!on) return; const q = HEXES[at], work = byKind[g.k].sort === 'work'; r.root.position.set(q.x, lift(s.ground, q.x, q.z) + (work ? 0.05 : 0.35 + Math.sin(this.time * 4) * 0.08), q.z); r.root.rotation.y = work && (g.k === 'palisade' || g.k === 'stonewall') ? -(g.rot * Math.PI) / 3 : this.cam.yaw + Math.PI; r.tone(0, 0, g.good ? 0 : 0.55, 0.72); (g.good ? st.chosen : st.bad).add(q.x, y(at), q.z, 1); });
  }

  private weather(s: Side, dt: number) {
    const land = landOf(s.threat.land), m = this.stamps['mote.' + land.k], fall = land.k === 'frost' ? 1.4 : land.k === 'cinder' ? -0.7 : 0.15;
    for (const o of this.motes) { o.y -= fall * dt; if (o.y < 0) o.y += 6; else if (o.y > 6) o.y -= 6; o.x += Math.sin(this.time * 0.6 + o.p) * 0.5 * dt; o.z += Math.cos(this.time * 0.5 + o.p) * 0.4 * dt; m.add(o.x, o.y, o.z, 1); }
    if (s.threat.twist === 'rain' && s.t > 0 && !s.done) for (let i = 0; i < 110; i++) { const q = (this.time * 1.7 + i * 0.137) % 1, x = ((i * 7.31) % 36) - 18, z = ((i * 11.7) % 32) - 15; this.lines.rain.line(x, (1 - q) * 12, z, x - 0.12, (1 - q) * 12 + 1.1, z, 0.035); }
  }

  /** How far somebody or something can reach, in metres, or 0. */
  reach(w: World, side: number, k: string, hex: number, body?: Body): number {
    const def = byKind[k]; if (def.work) return def.work.range ? D * (def.work.range + 0.3) : k === 'scarecrow' ? D * 3.4 : 0;
    const f = def.folk; if (!f) return 0; if (k === 'horn' || k === 'smith' || k === 'knight') return D * 2.4; if (k === 'pedlar') return D * 3.4;
    return f.range ? reachOf(ctxOf(w, side), body ?? ({ k, home: hex } as Body)) : f.leash ?? 3.8;
  }
}
export type { Work };
