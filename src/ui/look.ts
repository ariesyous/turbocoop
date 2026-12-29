/** What to say about whoever or whatever on the map the pointer rests on. */
import { holdsOf } from '../sim/bodies';
import { byKind, textOf } from '../sim/cards';
import { FOES } from '../sim/foes';
import { GROUND, type World } from '../sim/types';
import { esc, nameOf, sign, tagsOf } from './bits';
import { friendName, mySeat, mySide } from './seat';
import type { Table } from './table';

const LAY: Record<number, [string, string]> = {
  [GROUND.woods]: ['Woods', 'Nobody walks or builds here.'], [GROUND.pond]: ['Pond', 'Nobody walks or builds here.'],
  [GROUND.high]: ['High ground', 'Archers and towers here reach 1 hex further.'], [GROUND.spring]: ['Spring', 'Folk who live here heal 4 a second.'], [GROUND.iron]: ['Old iron', 'Works built here have half as much health again, and hit that much harder.'],
};
const life = (hp: number, max: number) => `<span>${sign('heart')}${Math.ceil(hp)}/${max}</span>`;
export function about(w: World, t: Table): string {
  const s = mySide(w), b = t.body(), q = b ? undefined : t.work(), day = w.phase === 'day';
  if (b?.foe) { const f = FOES[b.k]; return `<b>${b.elite ? 'Marked: ' : ''}${f.name}</b><div class="stats">${life(b.hp, b.max)}<span>${sign('sword')}${Math.round(b.dmg)}</span><span>${sign('bite')}${f.bite}</span></div><p>${f.about}</p>`; }
  /** Whose it is, and what can be done with it. */
  const whose = (seat: number, mine: string) => (w.mode === 'coop' && seat === 1 - mySeat() ? `<small>${esc(friendName(w))} put this here.</small>` : day && mine ? `<small>${mine}</small>` : '');
  if (b) { const c = byKind[b.k]; return `<b>${nameOf(b.k)}</b>${b.r > 1 ? sign('star').repeat(b.r) : ''}<div class="stats">${life(b.hp, b.max)}${b.dmg ? `<span>${sign('sword')}${Math.round(b.dmg)}</span>` : ''}<span>${sign('hold')}${holdsOf(b.k, b.r)}</span>${b.ward ? `<span>Ward ${Math.ceil(b.ward)}</span>` : ''}</div>${c ? `<div class="tags">${tagsOf(c.tags)}</div><p>${textOf(b.k, b.r)}</p>` : ''}${whose(b.seat, b.card ? 'Drag to move, to the bench to keep for later, or down to your cards to take it back. Drop another card here to swap.' : '')}`; }
  if (q) return `<b>${nameOf(q.k)}</b>${q.r > 1 ? sign('star').repeat(q.r) : ''}${q.max ? `<div class="stats">${life(q.hp, q.max)}</div>` : ''}<p>${textOf(q.k, q.r)}</p>${whose(q.seat, 'Drag it down to your cards to take it back.')}`;
  const h = t.hex(), g = h > 0 ? LAY[s.ground[h]] : undefined; return h === 0 ? `<b>The hearth</b><div class="stats">${life(s.hearth, s.hearthMax)}</div><p>Keep it burning.</p>` : g ? `<b>${g[0]}</b><p>${g[1]}</p>` : '';
}
