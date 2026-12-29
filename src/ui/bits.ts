/** Pieces that every screen shares: pictures, signs, card faces, and what a tooltip says. */
import { ICON_KEYS } from '../render/icons';
import type { View } from '../render/view';
import { holdsOf } from '../sim/bodies';
import { BONDS, countTags } from '../sim/bonds';
import { at, byKind, CARDS, EXTRAS, RARITY, scaled, textOf } from '../sim/cards';
import { charmOf } from '../sim/charms';
import { toughness } from '../sim/combat';
import { FOES } from '../sim/foes';
import { landOf } from '../sim/lands';
import { TWISTS } from '../sim/threats';
import { type Prize, type Tag, TAGS, type World } from '../sim/types';
import { WARDENS } from '../sim/wardens';
import { friendName, myFriend, mySide } from './seat';

export const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
export function make(html: string): HTMLElement { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild as HTMLElement; }
/** Write into an element only when it would change something, because most frames change nothing. */
const LAST = new WeakMap<Element, string>();
export function put(e: Element, html: string) { if (LAST.get(e) !== html) { LAST.set(e, html); e.innerHTML = html; return true; } return false; }

/** Small flat signs that sit in a line of text. */
const PATHS: Record<string, string> = {
  hold: 'M8 1 14 3v5c0 3.600-2.600 5.800-6 7-3.400-1.200-6-3.400-6-7V3z',
  heart: 'M8 14 2 8a3.6 3.6 0 0 1 6-4 3.6 3.6 0 0 1 6 4z', sword: 'M13.5 1.5 14.5 2.5 14 6 7.5 11.5 4.5 8.5 10 2zM3 8.6 7.4 13l-1.2 1.2-1.6-1.6L2.6 14.5 1.5 13.4 3.4 11.4 1.8 9.8z',
  range: 'M8 1a7 7 0 1 0 0 14A7 7 0 0 0 8 1zm0 2.4a4.6 4.6 0 1 1 0 9.2 4.6 4.6 0 0 1 0-9.2zM8 6a2 2 0 1 0 0 4 2 2 0 0 0 0-4z', folk: 'M8 1.5a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM2.5 15c0-4 2-6.3 5.5-6.3s5.5 2.3 5.5 6.3z',
  boss: 'M8 1a6.2 6.2 0 0 0-6.2 6.2c0 2 .9 3.3 2.2 4.3V15h8v-3.5c1.300-1 2.200-2.300 2.200-4.300A6.200 6.200 0 0 0 8 1zM5.500 6a1.600 1.600 0 1 1 0 3.200 1.600 1.600 0 0 1 0-3.200zm5 0a1.600 1.600 0 1 1 0 3.200 1.600 1.600 0 0 1 0-3.200z',
  star: 'M8 1.2 14.800 8 8 14.800 1.200 8z', bite: 'M8 1c.4 3 4.600 4.300 4.600 8.600A4.600 4.600 0 0 1 8 15a4.600 4.600 0 0 1-4.600-5.400c0-1.700.9-2.600 1.500-3.600.6 1 1 1.300 1.700 1.500C6.300 5 6.600 3 8 1z',
  menu: 'M2 3h12v2.200H2zm0 4h12v2.200H2zm0 4h12v2.200H2z', pause: 'M3.500 2h3.400v12H3.500zm5.600 0h3.400v12H9.100z', play: 'M4 2l9.500 6L4 14z', turn: 'M8 2a6 6 0 1 1-5.700 4.200l2.300.7A3.600 3.600 0 1 0 8 4.400V7L3.600 3.400 8 0z',
};
export const sign = (k: string) => `<svg class="sign ${k}" viewBox="0 0 16 16" aria-hidden="true"><path fill-rule="evenodd" d="${PATHS[k]}"/></svg>`;

// Photographs of the game's own models, all on one sheet.
type Sort = 'folk' | 'work' | 'foe' | 'icon';
const LIST: { k: string; sort: Sort }[] = [
  ...CARDS.filter((c) => c.sort !== 'call').map((c) => ({ k: c.k, sort: c.sort as Sort })), ...['freight', 'captain', 'hedge', 'kestrel'].map((k) => ({ k, sort: 'folk' as Sort })),
  ...Object.keys(FOES).map((k) => ({ k, sort: 'foe' as Sort })), ...ICON_KEYS.map((k) => ({ k, sort: 'icon' as Sort })),
];
const PER = 12, ROWS = Math.ceil(LIST.length / PER), SPOT = new Map(LIST.map((o, i) => [`${o.sort}.${o.k}`, `${((i % PER) / (PER - 1)) * 100}% ${(Math.floor(i / PER) / (ROWS - 1)) * 100}%`]));
const PX = 128;
/** Whether anybody is missing from their picture. */
function empty(sheet: HTMLCanvasElement) {
  const all = sheet.getContext('2d')!.getImageData(0, 0, sheet.width, sheet.height).data;
  return LIST.some((_, i) => { const x = (i % PER) * PX, y = Math.floor(i / PER) * PX; for (let q = 0; q < PX * PX; q++) if (all[((y + Math.floor(q / PX)) * sheet.width + x + (q % PX)) * 4 + 3]) return false; return true; });
}
export async function photograph(view: View) {
  let sheet = view.portraits(LIST, PX, PER);
  // Should a model still not be ready, for whatever reason, take them again rather than leave a card without a face.
  for (let n = 0; n < 12 && empty(sheet); n++) { await new Promise((r) => setTimeout(r, 100)); sheet = view.portraits(LIST, PX, PER); }
  const blob = await new Promise<Blob | null>((r) => sheet.toBlob(r)); if (!blob) return;
  document.documentElement.style.setProperty('--sheet', `url(${URL.createObjectURL(blob)})`); document.documentElement.style.setProperty('--sheetsize', `${PER * 100}% ${ROWS * 100}%`);
}
export const pic = (sort: Sort, k: string, cls = '') => `<i class="pic ${cls}" style="background-position:${SPOT.get(`${sort}.${k}`) ?? '0 0'}"></i>`;
const FACE: Record<string, string> = { captain: 'captain', witch: 'hedge', outlaw: 'kestrel' };
export const wardenPic = (k: string) => pic('folk', FACE[k]);

export const TAG_NAME = (t: Tag) => BONDS[t].name;
export const tagsOf = (list: Tag[]) => list.map((t) => `<span class="tag ${t}">${TAG_NAME(t)}</span>`).join('');
const num = (n: number) => String(Math.round(n * 10) / 10);
/** Health, damage and reach, as they are at a rank. */
function stats(k: string, r: number): string {
  const c = byKind[k], f = c.folk, w = c.work;
  if (f) return `<span>${sign('heart')}${scaled(f.hp, r)}</span>${f.dmg ? `<span>${sign('sword')}${scaled(f.dmg, r)}</span>` : ''}${f.range ? `<span>${sign('range')}${f.range}</span>` : ''}${holdsOf(k, r) > 1 ? `<span>${sign('hold')}${k === 'knight' ? 'all' : holdsOf(k, r)}</span>` : ''}`;
  if (w) return w.hp ? `<span>${sign('heart')}${scaled(w.hp, r)}</span>${w.range ? `<span>${sign('range')}${w.range}</span>` : ''}` : '<span>Trap</span>';
  return `<span>${c.call!.when === 'night' ? 'Night' : c.call!.when === 'day' ? 'Day' : 'Any time'}</span>`;
}
export const pips = (r: number) => (r > 1 ? `<div class="pips">${sign('star').repeat(r)}</div>` : '');
/** The face of a card. */
export function cardFace(k: string, r: number, o: { cost?: number; cls?: string; attrs?: string; foot?: string } = {}): string {
  const c = byKind[k], cost = o.cost ?? c.cost, text = textOf(k, r);
  return `<button class="card ${c.sort} rare${c.rare}${text.length > 58 ? ' wordy' : ''} ${o.cls ?? ''}" ${o.attrs ?? ''}><div class="cost${cost < c.cost ? ' less' : ''}">${cost}</div><div class="art">${pic(c.sort === 'call' ? 'icon' : c.sort, k)}${pips(r)}</div><div class="name">${c.name}</div><div class="tags">${c.sort === 'folk' ? tagsOf(c.tags) : `<span class="kind">${c.sort === 'work' ? 'Work' : 'Call'}</span>`}</div><p>${text}</p><div class="stats">${stats(k, r)}</div>${o.foot ?? ''}</button>`;
}

export const prizeText = (p: Prize) => (p.k === 'coins' ? `${p.n} coin${p.n === 1 ? '' : 's'}` : p.k === 'heal' ? `+${p.n} hearth` : p.k === 'card' ? 'A fine card' : p.k === 'charm' ? 'A charm' : 'Better card');
export const PRIZE_TIP: Record<Prize['k'], string> = { coins: 'Coins to spend when a trader comes by.', heal: 'The hearth gets this much health back.', card: 'Pick from uncommon, rare and guest cards, as well as your usual pick.', charm: 'Pick a charm. It hangs by the hearth and helps for the rest of the run.', forge: 'Raise one of your cards by a rank.' };

/** What the little signs on a card stand for. */
const KEY = `<small class="key">${sign('heart')} health ${sign('sword')} damage ${sign('range')} reach ${sign('hold')} monsters kept busy</small>`;
/** What a tooltip says. `spec` is what is written in an element's data-tip: the sort of thing, then which one. */
export function tipFor(spec: string, w: World | null): string {
  const [sort, k, extra] = spec.split(':'), box = (title: string, body: string, more = '') => `<b>${title}</b>${more}<p>${body}</p>`;
  switch (sort) {
    case 'card': return `<div class="tipcard">${cardFace(k, Number(extra) || 1)}</div>${rankLine(k, Number(extra) || 1)}${byKind[k].folk ? KEY : ''}`;
    case 'foe': { const f = FOES[k], g = w ? toughness(w, k, extra === 'x') : f; return box(f.name, f.about, `<div class="stats"><span>${sign('heart')}${g.hp}</span><span>${sign('sword')}${Math.round(g.dmg)}</span><span>${sign('bite')}${f.bite}</span></div>`) + `<small>${sign('bite')} is what it takes from the hearth if it gets there.</small>`; }
    case 'charm': { const c = charmOf(k); return box(c.name, c.text); }
    case 'bond': { const b = BONDS[k as Tag], n = w ? countTags(mySide(w))[k as Tag] : 0, have = w ? mySide(w).bonds[k as Tag] : 0; return `<b>${b.name}</b><p>${n} different ${b.name.toLowerCase()} folk on the map.</p><ul><li class="${have >= 1 ? 'on' : ''}"><i>${b.need[0]}</i>${b.text[0]}</li><li class="${have >= 2 ? 'on' : ''}"><i>${b.need[1]}</i>${b.text[1]}</li></ul>`; }
    case 'twist': { const t = TWISTS[k as keyof typeof TWISTS]; return box(t.name, t.text); }
    case 'land': { const l = landOf(k); return box(l.name, l.about); }
    case 'prize': return box('If you hold', PRIZE_TIP[k as Prize['k']]);
    case 'warden': { const q = WARDENS.find((o) => o.k === k)!; return box(q.power.name, q.power.text) + '<small>Once a night.</small>'; }
    case 'mate': { const f = w ? myFriend(w) : undefined; return f ? box(esc(friendName(w!)), f.hand.length ? `Holding ${f.hand.map((c) => nameOf(c.k)).join(', ')}.` : 'Holding no cards.') + (f.bench.length ? `<p>On the bench: ${f.bench.map((c) => nameOf(c.k) + (c.r > 1 ? ` rank ${c.r}` : '')).join(', ')}.</p>` : '') + `<small>${WARDENS.find((q) => q.k === f.warden)?.name}. Their power is ${f.usedPower ? 'used up for tonight' : 'still to come'}.</small>` : ''; }
    case 'say': return box(k, extra ?? '');
  }
  return '';
}
/** What the next rank would bring. */
export function rankLine(k: string, r: number): string {
  const c = byKind[k]; if (r >= 3 || k === 'snare') return '';
  const more = [c.folk ? `${scaled(c.folk.hp, r)} → ${scaled(c.folk.hp, r + 1)} health` : c.work?.hp ? `${scaled(c.work.hp, r)} → ${scaled(c.work.hp, r + 1)} health` : '', c.folk?.dmg ? `${scaled(c.folk.dmg, r)} → ${scaled(c.folk.dmg, r + 1)} damage` : '', c.n && at(c.n, r) !== at(c.n, r + 1) ? `${num(at(c.n, r))} → ${num(at(c.n, r + 1))} in its text` : ''].filter(Boolean);
  return `<small>Next rank: ${more.join(', ')}.</small>`;
}
export const nameOf = (k: string) => byKind[k]?.name ?? EXTRAS[k]?.name ?? FOES[k]?.name ?? k;
export { RARITY, TAGS };
