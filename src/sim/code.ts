/** Run codes: ten letters that bring somebody else the very same run. */
import { LOCKED } from './cards';
import type { World } from './types';
import { WARDENS } from './wardens';

/** No I, L, O or U, so a code can be read out loud and never spells anything unfortunate. */
const ABC = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
/** Seeds are 30 bits, which is six letters. */
export const SEEDS = 1073741824;
export interface RunCode { seed: number; warden: string; hard: number; /** How many of the locked cards had been opened. */ pool: number }

const letters = (n: number, len: number) => { let s = ''; for (let i = 0; i < len; i++) { s = ABC[n % 32] + s; n = Math.floor(n / 32); } return s; };
const number = (t: string) => [...t].reduce((n, c) => n * 32 + ABC.indexOf(c), 0);
/** The last two letters catch typing mistakes. */
const check = (s: string) => { let h = 11; for (const c of s) h = (h * 37 + ABC.indexOf(c) + 1) % 1021; return letters(h, 2); };

export function writeCode(c: RunCode): string {
  const s = letters(c.seed, 6) + letters((WARDENS.findIndex((w) => w.k === c.warden) * 4 + c.hard) * 32 + c.pool, 2);
  return `${s.slice(0, 5)}-${s.slice(5)}${check(s)}`;
}
/** Forgives lower case, missing dashes, and letters that look like digits. Anything else is null. */
export function readCode(typed: string): RunCode | null {
  const s = typed.toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
  if (s.length !== 10 || [...s].some((c) => !ABC.includes(c)) || check(s.slice(0, 8)) !== s.slice(8)) return null;
  const n = number(s.slice(6, 8)), pool = n % 32, hard = Math.floor(n / 32) % 4, warden = WARDENS[Math.floor(n / 128)]?.k;
  return warden && pool <= LOCKED.length ? { seed: number(s.slice(0, 6)), warden, hard, pool } : null;
}
export const codeOf = (w: World) => writeCode({ seed: w.seed, warden: w.seats[0].warden, hard: w.hard, pool: w.pool });
