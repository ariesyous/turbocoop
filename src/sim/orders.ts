/**
 * The only way a player changes anything. The screen, the bots, and one day a friend's browser all come through here,
 * so a command is checked in full before it does anything. `why` gives the reason it cannot be done, or nothing if it can.
 */
import { byKind, canRank } from './cards';
import { cast } from './calls';
import { has } from './charms';
import { emit, heal, lose, shove, stun } from './combat';
import { T } from '../config/tuning';
import { allCards, dropPrice, gainCharm, rankPrice, sparePrice } from './dawn';
import { fuse, pairOf, stand } from './guests';
import { cover, D, HEXES } from './hex';
import { barred, type Card, type Command, type Placed, type World } from './types';
import { ctxOf, dusk, folkOut, limitOf, mates, nextDay, settle } from './world';

const whole = (v: unknown, lo: number, hi: number): v is number => Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi;
const onMap = (h: unknown): h is number => whole(h, 0, HEXES.length - 1);
export const costOf = (w: World, seat: number, k: string) => { const p = w.seats[seat], s = w.sides[p.side]; return w.phase === 'night' && p.firstCall && has(s, 'tinderbox') && byKind[k].sort === 'call' ? 0 : byKind[k].cost; };

/** The card of the same kind already standing on a hex, if this one could make it stronger. It may be a friend's: a good card is worth giving away. */
export function matching(w: World, seat: number, card: Card, hex: number): Placed | undefined {
  return w.sides[w.seats[seat].side].placed.find((p) => p.card.k === card.k && p.card.r < 3 && p.hexes.includes(hex) && canRank(card.k));
}
/** The same card on a player's bench, if this one could make it stronger. */
export const benchMatch = (w: World, seat: number, card: Card): Card | undefined => w.seats[seat].bench.find((c) => c.id !== card.id && c.k === card.k && c.r < 3 && canRank(c.k));
/** A player's own rank 3 copy, out on the map or on the bench. Once there is one, any weaker copy is a spare. */
export const topCopy = (w: World, seat: number, card: { id?: number; k: string; r: number }): Card | undefined => (card.r > 2 ? undefined : [...w.sides[w.seats[seat].side].placed.filter((p) => p.seat === seat).map((p) => p.card), ...w.seats[seat].bench].find((c) => c.k === card.k && c.r > 2));
/** Something to play or put somewhere: from the hand or from the bench. */
const holding = (w: World, seat: number, id: number) => { const p = w.seats[seat]; return p.hand.find((c) => c.id === id) ?? p.bench.find((c) => c.id === id); };
/** Which of a player's own placed cards would make way if this one went here: folk for folk, and works for works. Nothing if something else is in the way. */
export function swaps(w: World, seat: number, card: Card, hex: number, rot = 0): Placed[] {
  const def = byKind[card.k], s = w.sides[w.seats[seat].side], on = def.sort === 'work' ? cover(def.work!.shape, hex, rot) : [hex], there = s.placed.filter((p) => p.hexes.some((h) => on.includes(h)));
  return def.sort !== 'call' && on.every((h) => h > 0 && !barred(s.ground[h])) && there.every((p) => p.seat === seat && p.card.k !== card.k && byKind[p.card.k].sort === def.sort) ? there : [];
}
const empty = (w: World, side: number, h: number) => h > 0 && !barred(w.sides[side].ground[h]) && !w.sides[side].placed.some((p) => p.hexes.includes(h));

export function why(w: World, seat: number, o: Command): string {
  const p = w.seats[seat]; if (!p || !o || typeof o !== 'object') return 'No such player.';
  const s = w.sides[p.side], day = w.phase === 'day', night = w.phase === 'night' && !s.done, todo = w.phase === 'dawn' ? p.todo[0] : undefined;
  switch (o.c) {
    case 'play': {
      const card = holding(w, seat, o.card); if (!card) return 'That card is not in your hand.';
      if (!day && !night) return 'Not now.';
      const def = byKind[card.k];
      if (def.sort !== 'call' && !day) return 'Only by day.';
      if (def.call?.when === 'day' && !day) return 'Only by day.';
      if (def.call?.when === 'night' && !night) return 'Keep this one for the night.';
      if (p.embers < costOf(w, seat, card.k)) return 'Not enough embers.';
      if (def.sort === 'call') {
        if (def.call!.aim === 'hex' && !onMap(o.hex)) return 'Pick a place on the map.';
        if (def.call!.aim === 'folk' && !(onMap(o.hex) && s.placed.some((q) => q.hexes.includes(o.hex) && byKind[q.card.k].sort === 'folk'))) return 'Pick one of your folk.';
        if (card.k === 'getup' && !s.fallen.length) return 'Nobody has fallen.';
        if (card.k === 'stoke' && s.hearth >= s.hearthMax) return 'The hearth is burning as high as it can.';
        if (card.k === 'howl' && (o.hex === 0 || barred(s.ground[o.hex]))) return 'Not there.';
        return '';
      }
      if (!onMap(o.hex)) return 'Pick a place on the map.';
      if (matching(w, seat, card, o.hex) || (whole(o.rot ?? 0, 0, 5) && swaps(w, seat, card, o.hex, o.rot).length)) return '';
      if (canRank(card.k) && s.placed.some((q) => q.card.k === card.k && q.hexes.includes(o.hex))) return 'That one cannot get any stronger.';
      if (def.sort === 'folk') return !empty(w, p.side, o.hex) ? 'Something is in the way.' : folkOut(w, seat) >= limitOf(w, seat) ? 'No room for more folk. Drop it on one of yours to swap them.' : '';
      return !whole(o.rot ?? 0, 0, 5) || !cover(def.work!.shape, o.hex, o.rot ?? 0).every((h) => empty(w, p.side, h)) ? 'It does not fit there.' : '';
    }
    case 'move': { const q = s.placed.find((c) => c.card.id === o.card && c.seat === seat); if (!day) return 'Only by day.'; if (!q || byKind[q.card.k].sort !== 'folk') return 'Only folk can move. Take it back and play it again.'; if (!onMap(o.hex) || o.hex === q.hex) return 'Pick another place.'; const there = s.placed.find((c) => c.hexes.includes(o.hex)); return empty(w, p.side, o.hex) || (there && there.seat === seat && byKind[there.card.k].sort === 'folk') ? '' : 'Something is in the way.'; }
    case 'take': return !day ? 'Only by day.' : p.bench.some((c) => c.id === o.card) || s.placed.some((c) => c.card.id === o.card && c.seat === seat) ? '' : 'That is not on the map.';
    case 'bench': {
      if (!day) return 'Only by day.';
      const out = s.placed.find((c) => c.card.id === o.card && c.seat === seat), card = holding(w, seat, o.card) ?? out?.card; if (!card) return 'That card is not in your hand.';
      if (byKind[card.k].sort !== 'folk') return 'The bench is only for folk.';
      if (o.onto === undefined) return p.bench.includes(card) ? 'Already on the bench.' : p.bench.length >= T.bench ? 'The bench is full.' : '';
      const to = p.bench.find((c) => c.id === o.onto); if (!to || to === card) return 'Nobody is sitting there.';
      if (to.k !== card.k) return 'Only two of the same combine.';
      if (to.r > 2) return 'That one cannot get any stronger.';
      // Whoever comes off the map was paid for when they went out there.
      return !out && p.embers < costOf(w, seat, card.k) ? 'Not enough embers.' : '';
    }
    case 'cash': {
      const card = holding(w, seat, o.card); if (!day) return 'Only by day.'; if (!card) return 'That card is not in your hand.';
      return !topCopy(w, seat, card) ? 'Only a spare copy of a rank 3 card can be traded in.' : allCards(w, seat).length <= 5 ? 'You need at least 5 cards.' : '';
    }
    case 'ready': return day ? '' : 'Not now.';
    case 'power': return !night ? 'Only by night.' : p.usedPower ? 'Once a night.' : '';
    case 'fuse': return night && pairOf(s) ? '' : 'Two different guests have to stand side by side.';
    case 'pick': {
      if (!todo) return 'Nothing to pick.';
      if (todo.k === 'card') return whole(o.n, -1, todo.cards.length - 1) ? '' : 'No such card.';
      // A friend at the trader may have been quicker.
      if (todo.k === 'charm') return !whole(o.n, 0, todo.charms.length - 1) ? 'No such charm.' : has(s, todo.charms[o.n]) ? 'The village already has that one.' : '';
      return 'Not that.';
    }
    case 'rank': {
      const card = allCards(w, seat).find((c) => c.id === o.card); if (!todo || (todo.k !== 'forge' && todo.k !== 'trade')) return 'Not now.';
      if (!card || card.r >= 3 || !canRank(card.k)) return 'That cannot get any better.';
      return todo.k === 'trade' && todo.ranked ? 'Once a visit.' : todo.k === 'trade' && p.coins < rankPrice(w, seat) ? 'Not enough coins.' : '';
    }
    case 'drop': return todo?.k !== 'trade' ? 'Not now.' : todo.dropped ? 'Once a visit.' : p.coins < dropPrice(w, seat) ? 'Not enough coins.' : !allCards(w, seat).some((c) => c.id === o.card) ? 'No such card.' : allCards(w, seat).length <= 5 ? 'You need at least 5 cards.' : '';
    case 'buy': { if (todo?.k !== 'trade') return 'Not now.'; const q = whole(o.n, 0, todo.stock.length - 1) ? todo.stock[o.n] : null; return !q || q.sold ? 'Sold.' : q.sort === 'charm' && has(s, q.k) ? 'The village already has that one.' : p.coins < q.price ? 'Not enough coins.' : ''; }
    case 'leave': return todo?.k === 'trade' || todo?.k === 'forge' ? '' : 'Not now.';
    case 'threat': return w.phase !== 'dawn' || p.todo.length ? 'Something else first.' : whole(o.n, 0, s.options.length - 1) ? '' : 'No such threat.';
  }
  return 'No such thing.';
}
export const can = (w: World, seat: number, o: Command) => !why(w, seat, o);

export function act(w: World, seat: number, o: Command): boolean {
  if (why(w, seat, o)) return false;
  const p = w.seats[seat], s = w.sides[p.side], side = p.side, todo = p.todo[0];
  // Whoever is still changing things is not ready after all.
  if (o.c === 'play' || o.c === 'move' || o.c === 'take' || o.c === 'bench' || o.c === 'cash') p.ready = false;
  /** Out of the hand, or off the bench. */
  const lift = (id: number): Card | undefined => { for (const pile of [p.hand, p.bench]) { const i = pile.findIndex((c) => c.id === id); if (i >= 0) return pile.splice(i, 1)[0]; } return undefined; };
  switch (o.c) {
    case 'play': {
      const sat = p.bench.some((c) => c.id === o.card), card = lift(o.card)!, def = byKind[card.k];
      p.embers -= costOf(w, seat, card.k); p.played++;
      if (def.sort === 'call') { if (!def.call!.once) p.discard.push(card); if (w.phase === 'night') p.firstCall = false; cast(ctxOf(w, side), seat, card, onMap(o.hex) ? o.hex : 0); break; }
      const same = matching(w, seat, card, o.hex), h = HEXES[o.hex];
      if (same) { same.card.r = Math.min(3, same.card.r + card.r); if (def.sort === 'folk') stand(w, s, same); emit(w, side, 'rank', h.x, h.z, same.card.r, card.k); }
      else { for (const q of swaps(w, seat, card, o.hex, o.rot)) { takeOff(w, side, q); /* Somebody from the bench trades places. */ if (sat) p.bench.push(p.discard.pop()!); } const rot = o.rot ?? 0, q: Placed = { card, seat, hex: o.hex, rot, hexes: def.sort === 'work' ? cover(def.work!.shape, o.hex, rot) : [o.hex] }; s.placed.push(q); if (def.sort === 'folk') stand(w, s, q); emit(w, side, 'place', h.x, h.z, 0, card.k); }
      settle(w, s); break;
    }
    case 'move': {
      const q = s.placed.find((c) => c.card.id === o.card)!, there = s.placed.find((c) => c.hexes.includes(o.hex)), from = q.hex;
      for (const [a, h] of [[q, o.hex], [there, from]] as const) if (a) { a.hex = h; a.hexes = [h]; const b = s.bodies.find((c) => c.card === a.card.id)!; b.home = h; b.x = b.px = HEXES[h].x; b.z = b.pz = HEXES[h].z; }
      emit(w, side, 'move', HEXES[o.hex].x, HEXES[o.hex].z); settle(w, s); break;
    }
    case 'take': { const q = s.placed.find((c) => c.card.id === o.card); if (q) { takeOff(w, side, q); settle(w, s); } else { p.discard.push(lift(o.card)!); emit(w, side, 'pickup'); } break; }
    case 'bench': {
      const q = s.placed.find((c) => c.card.id === o.card), to = p.bench.find((c) => c.id === o.onto); let card: Card;
      if (q) { takeOff(w, side, q); card = p.discard.pop()!; settle(w, s); } else { card = lift(o.card)!; if (to) p.embers -= costOf(w, seat, card.k); emit(w, side, 'pickup'); }
      if (to) { to.r = Math.min(3, to.r + card.r); emit(w, side, 'rank', 0, 0, to.r, to.k); } else p.bench.push(card);
      break;
    }
    case 'cash': {
      const card = lift(o.card)!, n = sparePrice(card), at = s.placed.find((q) => q.seat === seat && q.card.k === card.k && q.card.r > 2), h = at ? HEXES[at.hex] : { x: 0, z: 0 };
      p.coins += n; p.earned += n; emit(w, side, 'coin', h.x, h.z, n, card.k); break;
    }
    case 'ready': p.ready = o.on ?? true; if (w.seats.every((q) => q.ready)) dusk(w); break;
    case 'power': {
      p.usedPower = true; const c = ctxOf(w, side);
      if (p.warden === 'captain') { for (const b of c.folk) { b.ward += 45 + w.night * 4; shove(c.foes, b.x, b.z, 2.4, 1.6); } }
      else if (p.warden === 'witch') { for (const b of c.folk) heal(c, b, b.max / 2); for (const b of c.foes) if (b.x * b.x + b.z * b.z < (D * 3.4) * (D * 3.4)) stun(b, 3); }
      else { s.power = p.warden; s.powerT = 7; }
      emit(w, side, 'power', 0, 0, 0, p.warden); break;
    }
    case 'fuse': fuse(w, side); break;
    case 'pick': {
      if (todo.k === 'card') { if (o.n < 0) { p.coins += 2; p.earned += 2; } else p.discard.push({ id: w.nextId++, ...todo.cards[o.n] }); } else if (todo.k === 'charm') gainCharm(s, todo.charms[o.n]);
      p.todo.shift(); emit(w, side, 'pick'); break;
    }
    case 'rank': { const card = allCards(w, seat).find((c) => c.id === o.card)!; card.r++; if (todo.k === 'trade') { p.coins -= rankPrice(w, seat); todo.ranked = true; } else p.todo.shift(); refresh(w, side, card); emit(w, side, 'rank', 0, 0, card.r, card.k); break; }
    case 'drop': {
      p.coins -= dropPrice(w, seat); if (todo.k === 'trade') todo.dropped = true;
      if (s.placed.some((q) => q.card.id === o.card)) { lose(w, s, o.card); s.bodies = s.bodies.filter((b) => b.card !== o.card); s.works = s.works.filter((v) => v.card !== o.card); settle(w, s); }
      for (const pile of ['draw', 'hand', 'bench', 'discard'] as const) p[pile] = p[pile].filter((c) => c.id !== o.card);
      emit(w, side, 'buy'); break;
    }
    case 'buy': { if (todo.k !== 'trade') break; const q = todo.stock[o.n]; q.sold = true; p.coins -= q.price; if (q.sort === 'card') p.discard.push({ id: w.nextId++, k: q.k, r: q.r }); else gainCharm(s, q.k); emit(w, side, 'buy'); break; }
    case 'leave': p.todo.shift(); emit(w, side, 'pick'); break;
    case 'threat': p.vote = o.n; emit(w, side, 'pick'); if (mates(w, seat).some((q) => q.vote !== o.n)) break; s.threat = s.options[o.n]; s.options = []; if (w.sides.every((q) => !q.options.length)) nextDay(w); break;
  }
  return true;
}
/** A card comes off the map by day, and goes to its owner's discard pile. */
function takeOff(w: World, side: number, q: Placed) { const s = w.sides[side], id = q.card.id; lose(w, s, id); s.bodies = s.bodies.filter((b) => b.card !== id); s.works = s.works.filter((v) => v.card !== id); emit(w, side, 'pickup', HEXES[q.hex].x, HEXES[q.hex].z); }
/** A card out on the map got better: show it. */
function refresh(w: World, side: number, card: Card) { const s = w.sides[side], q = s.placed.find((c) => c.card.id === card.id); if (!q) return; if (byKind[card.k].sort === 'folk') stand(w, s, q); settle(w, s); }
