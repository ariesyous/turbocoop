/** What happens when a call is played. */
import { at, byKind, scaled } from './cards';
import { type Ctx, emit, heal, hurt, near, spawn, stun, zone } from './combat';
import { stand } from './guests';
import { GATES, HEXES, steps } from './hex';
import { roll } from './rng';
import type { Card } from './types';
import { drawCards } from './deck';

export function ringOf(charms: string[], k: string) { return (byKind[k].call?.r ?? 0) * (charms.includes('echo') ? 1.3 : 1); }

/** A wolf of the given rank, for tonight only. It may be nobody's in particular. */
export function cub(c: Ctx, hex: number, r: number, x: number, z: number, seat = -1) {
  const f = byKind.wolf.folk!, b = spawn(c.w, { k: 'wolf', foe: false, x, z, hp: scaled(f.hp, r), dmg: scaled(f.dmg, r), r, home: hex, seat });
  c.s.bodies.push(b); c.folk.push(b); return b;
}
export const pack = (c: Ctx, hex: number, n: number, r: number, seat = -1) => { const h = HEXES[hex]; for (let i = 0; i < n; i++) cub(c, hex, r, h.x + [0.7, -0.7, 0.2, -0.2][i % 4], h.z + [0.4, -0.3, -0.8, 0.8][i % 4], seat); };

export function cast(c: Ctx, seat: number, card: Card, hex: number) {
  const { w, s } = c, h = HEXES[Math.max(0, hex)], r = ringOf(s.charms, card.k), n = at(byKind[card.k].n, card.r), foes = () => near(c.foes, h.x, h.z, r), me = w.seats[seat];
  emit(w, c.side, 'call', h.x, h.z, r, card.k);
  switch (card.k) {
    case 'firebomb': zone(c, { k: 'bomb', x: h.x, z: h.z, r, t: 0.45, dmg: n, burn: n / 8 }); break;
    case 'dawnfall': zone(c, { k: 'dawn', x: h.x, z: h.z, r, t: 0.6, dmg: n }); break;
    case 'arrows': zone(c, { k: 'arrows', x: h.x, z: h.z, r, t: 5, dps: n }); break;
    case 'mend': for (const b of near(c.folk, h.x, h.z, r)) heal(c, b, n); break;
    case 'roots': for (const b of foes()) stun(b, n); zone(c, { k: 'roots', x: h.x, z: h.z, r, t: n }); break;
    case 'frost': for (const b of foes()) { stun(b, n); b.slowT = Math.max(b.slowT, n + 3); emit(w, c.side, 'chill', b.x, b.z); } zone(c, { k: 'frost', x: h.x, z: h.z, r, t: n }); break;
    case 'rally': for (const b of c.folk) b.hasteT = Math.max(b.hasteT, n); break;
    case 'shield': { const p = s.placed.find((q) => q.hexes.includes(hex)), b = p && s.bodies.find((o) => o.card === p.card.id); if (b) b.ward += n; break; }
    case 'supplies': drawCards(w, seat, n); break;
    case 'kindling': me.embers += n; emit(w, c.side, 'ember', 0, 0, n); break;
    case 'barter': me.coins += n; me.earned += n; emit(w, c.side, 'coin', 0, 0, n); break;
    case 'trick': { let b = c.foes[0]; for (const o of c.foes) if (o.hp > 0 && (!b || b.hp <= 0 || o.hp > b.hp)) b = o; if (b) { stun(b, 2); b.weakT = n; emit(w, c.side, 'stun', b.x, b.z, 0, 'trick'); } break; }
    case 'howl': pack(c, hex, n, card.r, seat); emit(w, c.side, 'howl', h.x, h.z); break;
    case 'getup': {
      const p = s.fallen.pop(); if (!p) break;
      const mine = w.seats[p.seat], i = mine.discard.findIndex((q) => q.id === p.card.id); if (i < 0) break;
      mine.discard.splice(i, 1); s.placed.push(p); const b = stand(w, s, p); b.hp = (b.max * n) / 100; c.folk.push(b); emit(w, c.side, 'revive', b.x, b.z); break;
    }
    case 'stoke': s.hearth = Math.min(s.hearthMax, s.hearth + n); emit(w, c.side, 'heal', 0, 0, n, 'hearth'); break;
    case 'storm': for (let i = 0; i < 10; i++) { const up = c.foes.filter((b) => b.hp > 0); if (!up.length) break; const b = up[roll(w, up.length)]; emit(w, c.side, 'chain', b.x, b.z, 0, 'sky'); hurt(c, b, n, null, false, 'storm'); if (b.hp > 0) stun(b, 0.3); } break;
  }
}
/** Which road a hex is nearest to. */
export const roadBy = (hex: number) => GATES.reduce((a, g, i) => (steps(g, hex) < steps(GATES[a], hex) ? i : a), 0);
