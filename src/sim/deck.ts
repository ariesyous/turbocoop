/** Drawing, and shuffling the discard pile back in when the draw pile runs out. */
import { emit } from './combat';
import { shuffle } from './rng';
import type { World } from './types';

export const HAND_MAX = 9;
export function drawCards(w: World, seat: number, n: number) {
  const p = w.seats[seat]; let got = 0;
  for (let i = 0; i < n && p.hand.length < HAND_MAX; i++) {
    if (!p.draw.length) { if (!p.discard.length) break; p.draw = shuffle(w, p.discard); p.discard = []; }
    p.hand.push(p.draw.pop()!); got++;
  }
  if (got) emit(w, p.side, 'draw', 0, 0, got);
}
