/** What carries over between runs, kept in this browser only. Every key starts with `en.`, because the other games on the same address have saves of their own. */
import { byKind, LOCKED } from './sim/cards';
import { charmOf } from './sim/charms';
import { FOES } from './sim/foes';
import { NIGHTS, type World } from './sim/types';
import { WARDENS } from './sim/wardens';

export const HARD = [
  { name: 'Gentle', text: 'Weaker monsters and a bigger hearth.' }, { name: 'Standard', text: 'As it was meant to be.' },
  { name: 'Hard', text: 'More of them, and tougher.' }, { name: 'Brutal', text: 'You will lose. Then one day you will not.' },
];
interface Save { /** What a friend sees them called. */ name: string; renown: number; runs: number; wins: number; /** What the title screen is set to. */ warden: string; hard: number; /** The furthest night reached, for each warden and difficulty. 16 is a win. */ best: Record<string, number>; /** Tips already given. */ seen: string[] }
const KEY = 'en.save', RUN = 'en.run', PAIR = 'en.coop', FRIEND = 'en.friend', PREFS = 'en.settings';
const read = (key: string): unknown => { try { return JSON.parse(localStorage.getItem(key) ?? 'null'); } catch { return null; } };
const write = (key: string, v: unknown) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* a full or blocked store only costs the save */ } };

export const save: Save = { name: '', renown: 0, runs: 0, wins: 0, warden: 'captain', hard: 1, best: {}, seen: [], ...(read(KEY) as Partial<Save> | null) };
export const store = () => write(KEY, save);

export interface Settings { music: number; sfx: number; shake: boolean; speed: number }
export const settings: Settings = { music: 0.7, sfx: 0.9, shake: !matchMedia('(prefers-reduced-motion: reduce)').matches, speed: 1, ...(read(PREFS) as Partial<Settings> | null) };
export const storeSettings = () => write(PREFS, settings);

/** Renown for each new card. */
const STEP = 3;
export const pool = (renown = save.renown) => Math.min(LOCKED.length, Math.floor(renown / STEP));
export const wardenOpen = (k: string) => save.renown >= (WARDENS.find((w) => w.k === k)?.renown ?? 0);
/** The next thing to unlock, and how much renown is missing. */
export function nextUp(): { name: string; left: number } | null {
  const list = [...WARDENS.map((w) => ({ name: w.name, at: w.renown })), ...LOCKED.map((k, i) => ({ name: byKind[k].name, at: (i + 1) * STEP }))].filter((o) => o.at > save.renown).sort((a, b) => a.at - b.at);
  return list[0] ? { name: list[0].name, left: list[0].at - save.renown } : null;
}
/** What a run was worth: one for each night seen through, more for bosses and for winning. It opens up variety and never makes you stronger. */
export const renownOf = (w: World) => (w.won ? NIGHTS : w.night - 1) + w.sides[0].bosses * 2 + (w.won ? 5 + w.hard * 3 : 0);

/** Bank a finished or abandoned run. Returns the names of whatever it opened up. */
export function bank(w: World): string[] {
  const was = save.renown, key = `${w.seats[0].warden}.${w.hard}`; dropRun(w.mode);
  save.renown += renownOf(w); save.runs++; if (w.won) save.wins++;
  // How far somebody got alone and how far two got are different things, and only the first is written down.
  if (w.mode === 'solo') save.best[key] = Math.max(save.best[key] ?? 0, w.won ? NIGHTS + 1 : w.night); store();
  return [...LOCKED.slice(pool(was), pool()).map((k) => byKind[k].name), ...WARDENS.filter((q) => q.renown > was && q.renown <= save.renown).map((q) => q.name)];
}

/** The run in progress is written down as it goes, so closing the page loses nothing. */
const slot = (mode: World['mode']) => (mode === 'coop' ? PAIR : RUN);
export function keepRun(w: World) { if (w.phase !== 'over') write(slot(w.mode), { ...w, events: [] }); }
export function dropRun(mode: World['mode'] = 'solo') { try { localStorage.removeItem(slot(mode)); } catch { /* nothing to lose */ } }
/** Which seat was ours in the run with a friend, and the code to find each other under. */
export interface Pact { code: string; seat: number }
export const keepPact = (p: Pact) => write(FRIEND, p);
export function pact(): Pact | null { const p = read(FRIEND) as Pact | null; return p && /^[A-Z0-9]{5}$/.test(p.code) && (p.seat === 0 || p.seat === 1) ? p : null; }
/** Fill in whatever a run saved by an older version of the game does not have yet. */
function grown(w: World): World {
  for (const s of w.sides) { s.gifts ??= 0; for (const b of s.bodies) { b.foeId ??= 0; b.mindT ??= 0; } }
  for (const p of w.seats) { p.bench ??= []; const was = w.sides[p.side] as { firstCall?: boolean; stood?: boolean }; p.vote ??= -1; p.firstCall ??= was.firstCall ?? true; p.stood ??= was.stood ?? false; }
  return w;
}
/** A saved run, if there is one and this version of the game still knows everything in it. A run with a friend is kept apart, so neither replaces the other. */
export const savedRun = (mode: World['mode'] = 'solo'): World | null => { const w = read(slot(mode)) as World | null; return sound(w, mode) ? grown(w!) : null; };
/** Whether this version of the game knows everything in a world. It may come from an older version, or from a friend. */
export function sound(w: World | null, mode: World['mode']): boolean {
  try {
    if (!w || w.v !== 1 || w.mode !== mode || w.phase === 'over' || w.sides.length !== 1 || w.seats.length !== (mode === 'coop' ? 2 : 1)) return false;
    const cards = w.seats.flatMap((p) => [...p.draw, ...p.hand, ...p.discard, ...(p.bench ?? [])]), out = w.sides.flatMap((s) => s.placed.map((p) => p.card));
    return [...cards, ...out].every((c) => byKind[c.k]) && w.sides.every((s) => s.charms.every((k) => charmOf(k)) && s.bodies.every((b) => !b.foe || FOES[b.k]));
  } catch { return false; }
}
