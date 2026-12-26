/** Folk of a kind fight better together. Counted by different cards, so two of the same guard are one. */
import { byKind } from './cards';
import { type Side, type Tag, TAGS } from './types';

export interface Bond { tag: Tag; name: string; /** How many different ones it takes. */ need: [number, number]; text: [string, string] }
export const BONDS: Record<Tag, Bond> = {
  guard: { tag: 'guard', name: 'Guard', need: [2, 4], text: ['Guards take 20% less damage.', 'All your folk take 25% less damage, guards 40%.'] },
  hunter: { tag: 'hunter', name: 'Hunter', need: [2, 4], text: ['Hunters shoot 20% faster.', 'Hunters shoot 50% faster.'] },
  hearth: { tag: 'hearth', name: 'Hearth', need: [2, 4], text: ['All your folk start the night with a ward of 25.', 'A ward of 70, and healing is half as strong again.'] },
  forge: { tag: 'forge', name: 'Forge', need: [2, 4], text: ['Works have 30% more health and hit 30% harder.', '80% more of both.'] },
  wild: { tag: 'wild', name: 'Wild', need: [2, 4], text: ['Wild folk are 20% faster at everything.', '40% faster, and they heal by a quarter of what they deal.'] },
  outlaw: { tag: 'outlaw', name: 'Outlaw', need: [2, 4], text: ['Outlaws hit unhurt monsters for double.', 'All your folk do, and monsters pay 50% more.'] },
  guest: { tag: 'guest', name: 'Guest', need: [2, 3], text: ['Two guests side by side can fuse into Freight Train, once a night.', 'Freight Train lasts twice as long.'] },
};

/** How many different folk of each kind are out, folded down to 0, 1 or 2 steps of the bond. */
export function countTags(s: Side): Record<Tag, number> {
  const seen = new Set<string>(), n = Object.fromEntries(TAGS.map((t) => [t, 0])) as Record<Tag, number>;
  for (const p of s.placed) if (byKind[p.card.k].sort === 'folk' && !seen.has(p.card.k)) { seen.add(p.card.k); for (const t of byKind[p.card.k].tags) n[t]++; }
  return n;
}
export function tally(s: Side) { const n = countTags(s); for (const t of TAGS) s.bonds[t] = n[t] >= BONDS[t].need[1] ? 2 : n[t] >= BONDS[t].need[0] ? 1 : 0; }
