/** Two of the guests, side by side, can become one very large problem for everybody else. */
import { byKind, EXTRAS, scaled } from './cards';
import { type Ctx, emit, shove, spawn } from './combat';
import { HEXES, steps } from './hex';
import { type Body, type Side, TICK, type World } from './types';

const guest = (k: string) => byKind[k]?.tags.includes('guest');
/** The two who could fuse now, if any could. */
export function pairOf(s: Side): [Body, Body] | null {
  if (s.fused || s.fusedTonight || !s.bonds.guest) return null;
  const up = s.bodies.filter((b) => !b.foe && b.card && b.hp > 0 && guest(b.k));
  for (const a of up) for (const b of up) if (a.id < b.id && a.k !== b.k && steps(a.home, b.home) === 1) return [a, b];
  return null;
}
export function fuse(w: World, side: number) {
  const s = w.sides[side], two = pairOf(s); if (!two) return;
  const [a, b] = two, x = (a.x + b.x) / 2, z = (a.z + b.z) / 2, r = Math.max(a.r, b.r), f = EXTRAS.freight;
  const one = spawn(w, { k: 'freight', foe: false, x, z, hp: scaled(f.hp, r), dmg: scaled(f.dmg, r), r, seat: a.seat, home: a.home, cd: 0 });
  s.bodies = s.bodies.filter((o) => o !== a && o !== b); s.bodies.push(one);
  s.fused = { body: one.id, t: s.bonds.guest === 2 ? 20 : 10, cards: [a.card, b.card] }; s.fusedTonight = true;
  shove(s.bodies.filter((o) => o.foe), x, z, 3.5, 1.5);
  emit(w, side, 'fuse', x, z);
}
/** Back to being two, both patched up. */
export function fusedStep(c: Ctx, end = false) {
  const f = c.s.fused; if (!f) return;
  f.t -= TICK; const one = c.s.bodies.find((b) => b.id === f.body);
  if (!end && f.t > 0 && one && one.hp > 0) return;
  c.s.fused = null; const at = one ?? { x: 0, z: 0 }; emit(c.w, c.side, 'unfuse', at.x, at.z);
  c.s.bodies = c.s.bodies.filter((b) => b.id !== f.body);
  for (const id of f.cards) { const p = c.s.placed.find((q) => q.card.id === id); if (p) { const b = stand(c.w, c.s, p); b.x = b.px = at.x + (id % 2 ? 0.7 : -0.7); b.z = b.pz = at.z; c.folk.push(b); } }
}
/** Put a card's folk on their hex, fresh. */
export function stand(w: World, s: Side, p: { card: { id: number; k: string; r: number }; seat: number; hex: number }): Body {
  const f = byKind[p.card.k].folk!, h = HEXES[p.hex], hp = Math.round(scaled(f.hp, p.card.r) * (s.charms.includes('cloaks') ? 1.18 : 1));
  const b = spawn(w, { k: p.card.k, foe: false, x: h.x, z: h.z, hp, dmg: scaled(f.dmg, p.card.r), r: p.card.r, seat: p.seat, card: p.card.id, home: p.hex });
  s.bodies = s.bodies.filter((o) => o.card !== p.card.id); s.bodies.push(b);
  return b;
}
