/** What walls, towers and traps do at night, along with everything that flies through the air or covers the ground. */
import { T } from '../config/tuning';
import { along, shoot } from './bodies';
import { at, byKind, scaled } from './cards';
import { has } from './charms';
import { away, burn, type Ctx, emit, harm, hurt, near, stun } from './combat';
import { FOES } from './foes';
import { D, HEXES } from './hex';
import { type Body, GROUND, type Placed, type Side, TICK, type World } from './types';

/** How much sturdier works are, and how much harder they hit. */
const forged = (s: Side) => [1, 1.3, 1.8][s.bonds.forge];
export function sturdy(w: World, s: Side, k: string, r: number, seat: number, hex: number) {
  return Math.round(scaled(byKind[k].work!.hp, r) * forged(s) * (has(s, 'nails') ? 1.4 : 1) * (w.seats[seat]?.warden === 'captain' ? 1.25 : 1) * (s.ground[hex] === GROUND.iron ? 1.5 : 1));
}
/** Put up every part of a work that is not standing. */
export function raise(w: World, s: Side, p: Placed) {
  for (const hex of p.hexes) {
    const max = sturdy(w, s, p.card.k, p.card.r, p.seat, hex), had = s.works.find((q) => q.card === p.card.id && q.hex === hex);
    if (had) { had.r = p.card.r; had.max = max; had.hp = max; had.cd = 0; had.n = 0; }
    else s.works.push({ id: w.nextId++, k: p.card.k, card: p.card.id, seat: p.seat, hex, r: p.card.r, hp: max, max, cd: 0, n: 0, hurtT: 0 });
  }
}

export function worksStep(c: Ctx) {
  const { s } = c, k = forged(s), rain = s.threat.twist === 'rain';
  for (const q of s.works) {
    const def = byKind[q.k].work!, h = HEXES[q.hex], iron = s.ground[q.hex] === GROUND.iron ? 1.5 : 1, hit = at(byKind[q.k].n, q.r) * k * iron;
    q.hurtT = Math.max(0, q.hurtT - TICK); q.cd -= TICK;
    const ground = (r: number) => c.foes.filter((b) => b.hp > 0 && away(b, h) <= r + FOES[b.k].wide * 0.5);
    switch (q.k) {
      case 'spikes': if (q.cd <= 0) { const on = ground(D * 0.55).filter((b) => !FOES[b.k].over); if (on.length) { q.cd = def.every!; emit(c.w, c.side, 'spikes', h.x, h.z); for (const b of on) hurt(c, b, hit, null, false, 'spikes'); } } break;
      case 'brazier': if (!rain) for (const b of ground(D * 2.3)) hurt(c, b, hit * TICK, null, true, 'brazier'); break;
      case 'hives': for (const b of ground(D * 1.4)) hurt(c, b, hit * TICK, null, true, 'hives'); break;
      case 'lamp': for (const b of c.folk) if (b.hp > 0 && away(b, h) <= D * 2.4) b.hp = Math.min(b.max, b.hp + at(byKind.lamp.n, q.r) * TICK); break;
      case 'bell': if (!q.n) { const on = ground(D * 3.3); if (on.length >= 3 || on.some((b) => b.boss || b.elite || away(b, h) < D * 1.5)) { q.n = 1; emit(c.w, c.side, 'bell', h.x, h.z, D * 3.3); for (const b of on) stun(b, at(byKind.bell.n, q.r)); } } break;
      case 'tower': case 'ballista': {
        if (q.cd > 0) break;
        const r = D * (def.range! + 0.3 + (s.ground[q.hex] === GROUND.high ? 1 : 0) - (s.threat.twist === 'fog' ? 1 : 0)); let best: Body | null = null, d = 1e9;
        for (const b of ground(r)) { const e = q.k === 'tower' ? b.x * b.x + b.z * b.z : -near(c.foes, b.x, b.z, 2).length; if (e < d) { d = e; best = b; } }
        if (!best) break;
        q.cd = def.every!;
        if (q.k === 'tower') { emit(c.w, c.side, 'shoot', h.x, h.z); shoot(c, { x: h.x, z: h.z, id: q.id }, best, { k: 'arrow', foe: false, dmg: hit, speed: 17 }); break; }
        const l = away(best, h) || 1, ex = h.x + ((best.x - h.x) / l) * r, ez = h.z + ((best.z - h.z) / l) * r;
        for (const b of along(c.foes, h.x, h.z, ex, ez, 0.5)) hurt(c, b, hit, null, false, 'ballista');
        emit(c.w, c.side, 'beam', h.x, h.z, 1, `${ex.toFixed(2)},${ez.toFixed(2)}`);
      }
    }
  }
  // The hearth looks after itself a little.
  s.lashCd -= TICK;
  if (s.lashCd <= 0) { let best: Body | null = null; for (const b of c.foes) if (b.hp > 0 && away(b, { x: 0, z: 0 }) < T.lash.reach + FOES[b.k].wide && (!best || b.hp < best.hp)) best = b; if (best) { s.lashCd = T.lash.every; emit(c.w, c.side, 'lash', best.x, best.z); hurt(c, best, T.lash.damage * T.growHp(c.w.night), null); } }
  if (has(s, 'salt')) for (const b of c.foes) if (b.hp > 0 && b.x * b.x + b.z * b.z < (D * 2.3) * (D * 2.3)) hurt(c, b, 10 * TICK, null, true);
}

export function shotsStep(c: Ctx) {
  const { s } = c;
  for (const o of s.shots) {
    const b = s.bodies.find((q) => q.id === o.to && q.hp > 0), q = b ? null : s.works.find((v) => v.id === o.to);
    if (b) { o.tx = b.x; o.tz = b.z; }
    const dx = o.tx - o.x, dz = o.tz - o.z, d = Math.sqrt(dx * dx + dz * dz), m = o.speed * TICK;
    if (d > m) { o.x += (dx / d) * m; o.z += (dz / d) * m; continue; }
    o.speed = 0; o.x = o.tx; o.z = o.tz;
    const by = s.bodies.find((v) => v.id === o.by) ?? null, src = by ? (by.foe ? '' : by.k) : (s.works.find((v) => v.id === o.by)?.k ?? ''), land = (t: Body, n: number) => { hurt(c, t, n, by, false, src); if (t.hp > 0) { if (o.burn) burn(t, o.burn, src); if (o.slow) { t.slowT = Math.max(t.slowT, o.slow); } } };
    if (o.splash) { emit(c.w, c.side, 'burst', o.x, o.z, o.splash, o.k); for (const t of near(o.foe ? c.folk : c.foes, o.x, o.z, o.splash)) land(t, o.dmg); if (q) harm(c, q, o.dmg, by); }
    else if (b) land(b, o.dmg); else if (q) harm(c, q, o.dmg, by);
  }
  s.shots = s.shots.filter((o) => o.speed > 0);
}

/** Which card each patch of ground came from. */
const FROM: Record<string, string> = { bomb: 'firebomb', arrows: 'arrows', dawn: 'dawnfall', bees: 'hives' };
export function zonesStep(c: Ctx) {
  const { s } = c;
  for (const o of s.zones) {
    const src = FROM[o.k] ?? '', on = near(o.foe ? c.folk : c.foes, o.x, o.z, o.r); o.t -= TICK;
    for (const b of on) { if (o.dps) hurt(c, b, o.dps * TICK, null, true, src); if (o.slow) b.slowT = Math.max(b.slowT, 0.2); }
    if (o.t > 0) continue;
    if (o.dmg || o.stun) { if (o.dmg) emit(c.w, c.side, 'burst', o.x, o.z, o.r, o.k); for (const b of on) if (b.hp > 0) { hurt(c, b, o.dmg, null, false, src); if (b.hp > 0) { if (o.stun) stun(b, o.stun); if (o.burn) burn(b, o.burn, src); } } }
  }
  s.zones = s.zones.filter((o) => o.t > 0);
}
