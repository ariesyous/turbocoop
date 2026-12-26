/** Small seeded generator (mulberry32). Its state lives on the object, so it can be saved and sent. */
export function nextRandom(s: { rng: number }): number {
  s.rng = (s.rng + 0x6d2b79f5) | 0;
  let t = s.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const range = (s: { rng: number }, a: number, b: number) => a + (b - a) * nextRandom(s);
/** A whole number from 0 up to, but not including, n. */
export const roll = (s: { rng: number }, n: number) => Math.min(n - 1, Math.floor(nextRandom(s) * n));
export const pick = <V,>(s: { rng: number }, list: readonly V[]): V => list[roll(s, list.length)];
export function shuffle<V>(s: { rng: number }, list: V[]): V[] {
  for (let i = list.length - 1; i > 0; i--) { const j = roll(s, i + 1); [list[i], list[j]] = [list[j], list[i]]; }
  return list;
}
/** Picks an index, where a bigger weight is more likely. */
export function weighted(s: { rng: number }, weights: number[]): number {
  let n = nextRandom(s) * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < weights.length; i++) { n -= weights[i]; if (n < 0) return i; }
  return weights.length - 1;
}
/**
 * A stream of its own for one decision, such as the cards offered on the third morning. It depends only on the seed,
 * so the same seed brings the same run however differently two people fight.
 */
export function stream(seed: number, what: number, n = 0): { rng: number } {
  const s = { rng: Math.imul(seed ^ Math.imul(what + 1, 0x9e3779b1), 0x85ebca6b) ^ Math.imul(n + 1, 0xc2b2ae35) };
  nextRandom(s); nextRandom(s);
  return s;
}
/** What each stream is for. Only add to the end, so that old run codes still bring the same run. */
export const MAP = 1, OFFER = 2, THREAT = 3, CHARM = 4, TRADE = 5, DECK = 6, LANDS_ORDER = 7;
