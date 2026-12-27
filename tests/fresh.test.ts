import { describe, expect, it } from 'vitest';
import { newer } from '../src/ui/fresh';

describe('a newer version', () => {
  const page = (k: string) => `<!doctype html><script type="module" crossorigin src="./assets/index-${k}.js"></script><link rel="stylesheet" href="./assets/index-Zz9.css">`;
  it('is noticed when the page runs another script', () => { expect(newer(page('B92-oADD'), 'index-DvqMb1If.js')).toBe(true); expect(newer(page('DvqMb1If'), 'index-DvqMb1If.js')).toBe(false); });
  it('is not mistaken for a page that is not the game', () => { for (const t of ['', '<h1>Sign in to the hotel wifi</h1>', '404']) expect(newer(t, 'index-DvqMb1If.js')).toBe(false); });
});
