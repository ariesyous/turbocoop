/** How folk and monsters think, walk and strike. */
import { T } from '../config/tuning';
import { at, byKind, EXTRAS, type Folk } from './cards';
import { has } from './charms';
import { away, burn, type Ctx, emit, harm, heal, hurt, might, near, stun, tagged } from './combat';
import { FOES } from './foes';
import { trapOn, wallOn } from './ground';
import { D, GATES, hexAt, HEXES } from './hex';
import { barred, type Body, GROUND, HEARTH, TICK, type Work } from './types';

export const folkOf = (k: string): Folk => byKind[k]?.folk ?? EXTRAS[k];
const wide = (b: Body) => (b.foe ? FOES[b.k].wide : folkOf(b.k).wide ?? 0.4);

/** Everything on the way between two points, give or take. */
export function along(list: Body[], ax: number, az: number, bx: number, bz: number, r: number): Body[] {
  const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz || 1;
  return list.filter((b) => { const t = Math.max(0, Math.min(1, ((b.x - ax) * dx + (b.z - az) * dz) / l)); return b.hp > 0 && away(b, { x: ax + dx * t, z: az + dz * t }) <= r + wide(b) * 0.7; });
}

export function shoot(c: Ctx, b: { x: number; z: number; id: number }, to: { id: number; x: number; z: number }, o: { k: string; foe: boolean; dmg: number; speed?: number; splash?: number; burn?: number; slow?: number }) {
  c.s.shots.push({ id: c.w.nextId++, x: b.x, z: b.z, ox: b.x, oz: b.z, to: to.id, tx: to.x, tz: to.z, by: b.id, speed: 15, splash: 0, burn: 0, slow: 0, ...o });
}

/** Take a step. Returns true on arrival. Monsters cannot walk through walls, trees or water. */
function go(c: Ctx, b: Body, x: number, z: number, speed: number): boolean {
  const dx = x - b.x, dz = z - b.z, d = Math.sqrt(dx * dx + dz * dz); if (d < 0.02) return true;
  const m = Math.min(d, speed * TICK); b.fx = dx / d; b.fz = dz / d; b.walking = true;
  const nx = b.x + b.fx * m, nz = b.z + b.fz * m;
  if (!b.foe || FOES[b.k].over || b.stuck > 1.5 || free(c, nx, nz)) { b.x = nx; b.z = nz; if (b.stuck > 1.5 && free(c, nx, nz)) b.stuck = 0; }
  else if (free(c, nx, b.z)) { b.x = nx; b.stuck += TICK / 2; } else if (free(c, b.x, nz)) { b.z = nz; b.stuck += TICK / 2; } else b.stuck += TICK; // after a while it finds a way through regardless
  return d <= m + 0.02;
}
function free(c: Ctx, x: number, z: number) { const h = hexAt(x, z); return h <= 0 || (!barred(c.s.ground[h]) && !wallOn(c.s, h)); }

/** How fast somebody strikes and moves, against the usual. */
function pace(c: Ctx, b: Body): number {
  let n = b.slowT > 0 ? 0.6 : 1;
  if (b.foe) {
    if (c.s.t > T.late) n *= 1 + (c.s.t - T.late) * 0.02;
    if (c.s.threat.twist === 'moon') n *= 1.2;
    if (b.k === 'bandit' || b.k === 'bowman') for (const o of c.foes) if (o.k === 'chief') n *= 1.3;
    return n;
  }
  if (b.hasteT > 0) n *= 1.4;
  if (tagged(b, 'wild')) n *= [1, 1.2, 1.4][c.s.bonds.wild];
  if (tagged(b, 'hunter')) n *= [1, 1.2, 1.5][c.s.bonds.hunter];
  let horn = 0; for (const o of c.folk) if (o.k === 'horn' && o !== b && away(o, b) <= 2.4 * D) horn = Math.max(horn, at(byKind.horn.n, o.r));
  return n * (1 + horn / 100);
}

/** What goes on by itself: poison, cold, and getting over a knock. Returns false if they can do nothing this step. */
function wear(c: Ctx, b: Body): boolean {
  b.hurtT = Math.max(0, b.hurtT - TICK); b.slowT = Math.max(0, b.slowT - TICK); b.hasteT = Math.max(0, b.hasteT - TICK); b.weakT = Math.max(0, b.weakT - TICK); b.mindT = Math.max(0, b.mindT - TICK);
  if (b.burnT > 0) { b.burnT -= TICK; hurt(c, b, b.burnD * TICK, null, true, b.burnK); if (b.burnT <= 0) b.burnD = 0; }
  if (b.hp <= 0) return false;
  if (b.stunT > 0) { b.stunT -= TICK; return false; }
  return true;
}

export function reachOf(c: Ctx, b: Body): number {
  const f = folkOf(b.k); if (!f.range) return 0;
  return D * (f.range + 0.3 + (has(c.s, 'quiver') ? 1 : 0) + (b.home > 0 && c.s.ground[b.home] === GROUND.high ? 1 : 0) - (c.s.threat.twist === 'fog' && f.range > 2 ? 1 : 0));
}

/** With nobody at hand: whoever hurt them last, or an archer who is shooting at somebody nearby. Nobody just stands and watches. */
function grudge(c: Ctx, b: Body): Body | null {
  const minds = (o: Body) => (o.mindT > 0 ? c.foes.find((q) => q.id === o.foeId && q.hp > 0) : undefined), own = minds(b); if (own) return own;
  c.calls ??= c.folk.flatMap((to) => { const by = to.hp > 0 ? minds(to) : undefined; return by && FOES[by.k].range ? [{ by, to }] : []; });
  let best: Body | null = null; for (const q of c.calls) if (q.by.hp > 0 && away(q.to, HEXES[b.home]) <= T.helps * D && (!best || away(q.by, b) < away(best, b))) best = q.by;
  return best;
}

export function folkStep(c: Ctx, b: Body) {
  if (!wear(c, b)) return;
  const f = folkOf(b.k), p = pace(c, b), home = HEXES[b.home], speed = (f.speed ?? 2.6) * p, hit = b.dmg;
  if (b.home > 0 && c.s.ground[b.home] === GROUND.spring) heal(c, b, 4 * TICK, true);
  if (has(c.s, 'stew')) heal(c, b, b.max * 0.02 * TICK, true);
  if (b.k === 'smith') for (const q of c.s.works) if (q.max && q.hp < q.max && away(b, HEXES[q.hex]) <= 2.4 * D) q.hp = Math.min(q.max, q.hp + at(byKind.smith.n, b.r) * TICK);
  b.cd -= TICK * p;
  if (f.act === 'none') { go(c, b, home.x, home.z, speed); return; }
  if (f.act === 'heal') {
    const r = reachOf(c, b); let who: Body | null = null; for (const o of c.folk) if (o.hp > 0 && o.hp < o.max * 0.97 && away(o, b) <= r && (!who || o.hp / o.max < who.hp / who.max)) who = o;
    if (who && b.cd <= 0) { b.cd = f.every; face(b, who); b.wind = 0; heal(c, who, hit); emit(c.w, c.side, 'chain', b.x, b.z, 1, `${who.x.toFixed(2)},${who.z.toFixed(2)},heal`); }
    go(c, b, home.x, home.z, speed); return;
  }
  // Some fight from where they stand.
  const r = reachOf(c, b);
  if (f.range && f.act !== 'dash' && f.act !== 'leap') {
    const aim = choose(c, b, r, f.likes), far = aim ? null : grudge(c, b); b.walking = false; b.aim = (aim ?? far)?.id ?? 0;
    // Step forward until the shot is on, stay for as long as it takes, then go home.
    if (far) { go(c, b, far.x, far.z, speed); return; }
    if (away(b, home) > 0.3 && !(aim && away(aim, home) > r + wide(aim))) go(c, b, home.x, home.z, speed);
    if (!aim) return;
    face(b, aim); if (b.cd > 0) return;
    b.cd = f.every; const d = hit * might(c, b, aim);
    if (f.act === 'beam') { const l = away(aim, b) || 1, ex = b.x + ((aim.x - b.x) / l) * r, ez = b.z + ((aim.z - b.z) / l) * r; for (const o of along(c.foes, b.x, b.z, ex, ez, 0.4)) hurt(c, o, hit * might(c, b, o), b); emit(c.w, c.side, 'beam', b.x, b.z, 0, `${ex.toFixed(2)},${ez.toFixed(2)}`); return; }
    if (f.act === 'chain') {
      let from: { x: number; z: number } = b, now: Body | null = aim; const done: Body[] = [];
      for (let i = at(byKind.witch.n, b.r); i > 0 && now; i--) { emit(c.w, c.side, 'chain', from.x, from.z, 0, `${now.x.toFixed(2)},${now.z.toFixed(2)},frost`); hurt(c, now, hit * might(c, b, now), b); now.slowT = Math.max(now.slowT, f.slow ?? 0); done.push(now); from = now; let next: Body | null = null; for (const o of c.foes) if (o.hp > 0 && !done.includes(o) && away(o, from) < 4 && (!next || away(o, from) < away(next, from))) next = o; now = next; }
      return;
    }
    emit(c.w, c.side, f.act === 'lob' ? 'lob' : 'shoot', b.x, b.z);
    shoot(c, b, aim, { k: f.act === 'lob' ? (f.burn ? 'ember' : 'keg') : 'arrow', foe: false, dmg: d, speed: f.act === 'lob' ? 9 : 17, splash: f.area ?? 0, burn: f.burn ? at(byKind[b.k].n, b.r) : 0 });
    return;
  }
  // The rest go and meet whatever comes within reach of their post.
  const leash = f.range ? r : f.leash ?? 3.8;
  if (f.act === 'leap') {
    if (b.cd <= 0) {
      let best: Body | null = null, most = 0; for (const o of c.foes) if (o.hp > 0 && away(o, home) <= leash) { const n = near(c.foes, o.x, o.z, f.area!).length + (o.boss ? 2 : 0); if (n > most) { most = n; best = o; } }
      if (best) { emit(c.w, c.side, 'leap', b.x, b.z, 0, `${best.x.toFixed(2)},${best.z.toFixed(2)}`); b.x = best.x - 0.4; b.z = best.z; b.cd = f.every; slam(c, b, f); return; }
    }
  }
  const aim = choose(c, b, leash, undefined, home) ?? grudge(c, b); b.aim = aim?.id ?? 0;
  if (!aim) { b.wind = 0; b.n = 0; b.walking = false; go(c, b, home.x, home.z, speed); return; }
  const gap = away(aim, b), touch = 0.75 + wide(b) + wide(aim);
  if (f.act === 'dash' && b.cd <= 0 && gap > touch * 0.6) {
    const ex = aim.x + (aim.x - b.x) / (gap || 1), ez = aim.z + (aim.z - b.z) / (gap || 1);
    for (const o of along(c.foes, b.x, b.z, ex, ez, f.area ?? 0.7)) hurt(c, o, hit * might(c, b, o), b);
    emit(c.w, c.side, 'dash', b.x, b.z, 0, `${ex.toFixed(2)},${ez.toFixed(2)}`); face(b, aim); b.x = ex; b.z = ez; b.cd = f.every; return;
  }
  if (gap > touch) { b.wind = 0; go(c, b, aim.x, aim.z, speed * (b.k === 'tusker' && !b.n ? 1.7 : 1)); return; }
  b.walking = false; face(b, aim);
  if (b.wind > 0) { b.wind -= TICK * p; if (b.wind <= 0) land(c, b, aim, f); }
  else if (b.cd <= 0) { b.cd = f.every; b.wind = Math.min(0.22, f.every * 0.3); }
}

function land(c: Ctx, b: Body, aim: Body, f: Folk) {
  const hit = (o: Body, k = 1) => hurt(c, o, b.dmg * k * might(c, b, o), b);
  if (f.act === 'slam') { slam(c, b, f); return; }
  if (f.act === 'cleave') { emit(c.w, c.side, 'slam', b.x, b.z, 0); for (const o of near(c.foes, b.x + b.fx * 0.9, b.z + b.fz * 0.9, f.area!)) hit(o); return; }
  if (b.k === 'redcloak' && ++b.n % 3 === 0) { emit(c.w, c.side, 'slam', b.x, b.z, f.area); for (const o of near(c.foes, b.x, b.z, f.area!)) hit(o, 2); return; }
  if (b.k === 'tusker' && !b.n) { b.n = 1; emit(c.w, c.side, 'charge', aim.x, aim.z); hit(aim, 3); stun(aim, 1.2); return; }
  hit(aim);
}
function slam(c: Ctx, b: Body, f: Folk) {
  emit(c.w, c.side, 'slam', b.x, b.z, f.area);
  for (const o of near(c.foes, b.x, b.z, f.area!)) { hurt(c, o, b.dmg * might(c, b, o), b); if (f.stun && o.hp > 0) stun(o, f.stun); }
}
export function face(b: Body, to: { x: number; z: number }) { const d = away(b, to); if (d > 0.05) { b.fx = (to.x - b.x) / d; b.fz = (to.z - b.z) / d; } }

/** The best thing to go for within reach: the one nearest the hearth, the healthiest, or for those who walk, the nearest to themselves. */
function choose(c: Ctx, b: Body, r: number, likes: Folk['likes'], home?: { x: number; z: number }): Body | null {
  let best: Body | null = null, score = 1e9;
  for (const o of c.foes) {
    if (o.hp <= 0 || away(o, home ?? b) > r + wide(o)) continue;
    const q = home ? away(o, b) - (o.id === b.aim ? 0.8 : 0) : likes === 'strong' ? -o.hp : o.x * o.x + o.z * o.z;
    if (q < score) { score = q; best = o; }
  }
  return best;
}

/** Whoever or whatever monsters near it cannot leave alone. */
function lure(c: Ctx, b: Body): Body | Work | null {
  for (const o of c.folk) if (o.k === 'knight' && o.hp > 0 && away(o, b) <= 2.4 * D) return o;
  for (const q of c.s.works) if (q.k === 'scarecrow' && q.hp > 0 && away(b, HEXES[q.hex]) <= 3.4 * D) return q;
  return null;
}
export const isWork = (o: Body | Work): o is Work => 'hex' in o;
const spot = (o: Body | Work) => (isWork(o) ? HEXES[o.hex] : o);

/** How many monsters somebody can keep busy. */
export const holdsOf = (k: string, r: number) => (folkOf(k).holds ?? 1) + r - 1;
/** Whether this one stops for somebody. Archers and bosses always do. The quick ones only for whoever is after them, and nobody can keep more than so many busy. */
function room(c: Ctx, b: Body, o: Body): boolean {
  const f = FOES[b.k]; if (f.range || b.boss) return true; if (f.slips && o.aim !== b.id) return false;
  if (!c.held) { c.held = new Map(); for (const q of c.foes) if (q.hp > 0 && q.aim && !FOES[q.k].range && !q.boss) c.held.set(q.aim, (c.held.get(q.aim) ?? 0) + 1); }
  return (c.held.get(o.id) ?? 0) - (b.aim === o.id ? 1 : 0) < holdsOf(o.k, o.r);
}

export function foeStep(c: Ctx, b: Body) {
  const f = FOES[b.k]; b.walking = false;
  if (!wear(c, b)) return;
  const h = hexAt(b.x, b.z), trap = h > 0 && !f.over ? trapOn(c.s, h) : undefined;
  if (trap?.k === 'snare') b.slowT = Math.max(b.slowT, 0.1);
  const p = pace(c, b); b.cd -= TICK * p;
  const speed = f.speed * p * (b.slowT > 0 ? 0.85 : 1) * (has(c.s, 'iron') ? 0.9 : 1);
  const close = 1.5 + f.wide; if (b.x * b.x + b.z * b.z < close * close) { atHearth(c, b); return; }
  // What is worth stopping for: a lure, the folk in the way, or a wall.
  let aim: Body | Work | null = lure(c, b); const r = f.range ?? 0;
  if (!aim) { let d = r || 1.7 + f.wide; for (const o of c.folk) { const q = away(o, b) - (o.id === b.aim ? 0.6 : 0); if (o.hp > 0 && q < d && room(c, b, o)) { d = q; aim = o; } } }
  if (!aim && f.wrecks && !f.over) { let d = r || 1.4 + f.wide; for (const q of c.s.works) if (q.max && q.hp > 0 && away(b, HEXES[q.hex]) < d) { d = away(b, HEXES[q.hex]); aim = q; } }
  const next = h < 0 ? GATES[b.home] : c.s.flow[h];
  if (!aim && !f.over && next > 0) { const q = wallOn(c.s, next); if (q && away(b, HEXES[next]) < 1.75 + f.wide) aim = q; }
  const was = b.aim; b.aim = aim?.id ?? 0;
  if (c.held && was !== b.aim && !f.range && !b.boss) { if (was) c.held.set(was, (c.held.get(was) ?? 1) - 1); if (b.aim) c.held.set(b.aim, (c.held.get(b.aim) ?? 0) + 1); }
  if (aim) {
    const at2 = spot(aim), gap = away(b, at2), touch = r || (isWork(aim) ? 1.5 + f.wide : 0.6 + f.wide + 0.4);
    if (gap <= touch) { face(b, at2); strike(c, b, aim, p); return; }
    b.wind = 0; go(c, b, at2.x, at2.z, speed); return;
  }
  b.wind = 0;
  if (f.over) { go(c, b, 0, 0, speed); return; }
  // Not all in single file: everyone keeps to their own part of the road.
  const g = HEXES[next], ox = next ? (((b.id * 37) % 11) - 5) * 0.09 : 0, oz = next ? (((b.id * 53) % 11) - 5) * 0.09 : 0;
  go(c, b, g.x + ox, g.z + oz, speed);
}

function strike(c: Ctx, b: Body, aim: Body | Work, p: number) {
  const f = FOES[b.k];
  if (b.wind <= 0) { if (b.cd <= 0) { b.cd = f.every; b.wind = f.boss || f.slams ? 0.5 : 0.28; } return; }
  b.wind -= TICK * p; if (b.wind > 0) return;
  const d = b.dmg * might(c, b), s = spot(aim);
  if (f.range) { emit(c.w, c.side, f.splash ? 'lob' : 'shoot', b.x, b.z); shoot(c, b, { id: aim.id, x: s.x, z: s.z }, { k: f.burns ? 'ember' : f.chills ? 'ice' : f.drains ? 'dark' : f.splash ? 'spit' : 'arrow', foe: true, dmg: d * (isWork(aim) ? f.wrecks ?? 1 : 1), speed: f.splash ? 8 : 12, splash: f.splash ?? 0, burn: f.burns ?? 0, slow: f.chills ? 2 : 0 }); return; }
  if (f.slams) {
    emit(c.w, c.side, 'slam', b.x, b.z, f.slams);
    for (const o of near(c.folk, b.x, b.z, f.slams + f.wide)) { hurt(c, o, d, b); if (b.boss && o.hp > 0) stun(o, 0.4); }
    for (const q of [...c.s.works]) if (q.max && away(b, HEXES[q.hex]) < f.slams + 0.9) harm(c, q, d * (f.wrecks ?? 1), b);
    return;
  }
  if (isWork(aim)) { harm(c, aim, d * (f.wrecks ?? 1), b); return; }
  if (f.charges && b.n === 0) { b.n = 1; emit(c.w, c.side, 'charge', aim.x, aim.z); hurt(c, aim, d * 1.8, b); stun(aim, 0.8); return; }
  hurt(c, aim, d, b); if (f.chills) { aim.slowT = Math.max(aim.slowT, 2); emit(c.w, c.side, 'chill', aim.x, aim.z); } if (f.burns) burn(aim, f.burns);
}

/** It got there. Small things burn up in the fire and take their bite with them; bosses stay and pound on it. */
function atHearth(c: Ctx, b: Body) {
  const f = FOES[b.k]; face(b, { x: 0, z: 0 }); b.aim = HEARTH;
  if (!b.boss) { bite(c, f.bite * (b.elite ? 2 : 1), b); b.hp = 0; c.s.leaks++; return; }
  if (b.wind <= 0) { if (b.cd <= 0) { b.cd = Math.max(1.6, f.every); b.wind = 0.5; } return; }
  b.wind -= TICK; if (b.wind <= 0) bite(c, f.bite, b);
  if (f.slams) for (const o of near(c.folk, b.x, b.z, f.slams)) if (b.wind <= 0) hurt(c, o, b.dmg, b);
}
function bite(c: Ctx, n: number, b: Body) { c.s.hearth = Math.max(0, c.s.hearth - n); emit(c.w, c.side, 'bite', b.x, b.z, n, b.k); }

/** Nobody stands in anybody else. Heavy things give way less. */
export function apart(c: Ctx) {
  const all = c.s.bodies;
  for (let i = 0; i < all.length; i++) { const a = all[i], ra = wide(a);
    for (let j = i + 1; j < all.length; j++) {
      const b = all[j], m = (ra + wide(b)) * 0.95, dx = b.x - a.x; if (dx > m || dx < -m) continue; const dz = b.z - a.z; if (dz > m || dz < -m) continue;
      const q = dx * dx + dz * dz; if (q >= m * m) continue;
      const d = Math.sqrt(q), nx = d > 0.01 ? dx / d : i % 2 ? 1 : -1, nz = d > 0.01 ? dz / d : 0.1, push = (m - d) * 0.5, wa = a.boss ? 0 : b.boss ? 1 : 0.5;
      nudge(c, a, -nx * push * wa * 1.4, -nz * push * wa * 1.4); nudge(c, b, nx * push * (1 - wa) * 1.4, nz * push * (1 - wa) * 1.4);
    }
  }
}
function nudge(c: Ctx, b: Body, x: number, z: number) { if (b.foe && !FOES[b.k].over && !free(c, b.x + x, b.z + z) && free(c, b.x, b.z)) return; b.x += x; b.z += z; }
