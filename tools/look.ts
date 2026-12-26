import { View, noHints } from '../src/render/view';
import { createWorld, step } from '../src/sim/world';
import { act } from '../src/sim/orders';
import { botMove } from '../src/sim/bot';
import { route } from '../src/sim/ground';
import { CARDS } from '../src/sim/cards';
import { ICON_KEYS } from '../src/render/icons';
import { FOES } from '../src/sim/foes';
const q = new URLSearchParams(location.search), w = createWorld({ seed: +(q.get('seed') ?? 7919), pool: 18, warden: q.get('w') ?? 'captain', hard: 0 });
const view = new View(document.getElementById('game') as HTMLCanvasElement, true);
Object.assign(window, { w, view, act, step,
  sheet() { const t = performance.now(), list = [...CARDS.filter((c) => c.sort !== 'call').map((c) => ({ k: c.k, sort: c.sort as 'folk' | 'work' })), ...Object.keys(FOES).map((k) => ({ k, sort: 'foe' as const })), ...ICON_KEYS.map((k) => ({ k, sort: 'icon' as const }))]; const c = view.portraits(list, 128, 10); return [performance.now() - t, c.toDataURL()]; },
  /** Play on until a night, and so many seconds into it. */
  go(night: number, t: number, ph = 'night') { let n = 0; const tick = () => { while (n++ < 200000) { if (w.night === night && w.phase === ph && (ph !== 'night' || w.sides[0].t >= t)) return true; if (w.phase === 'over') return false; const o = botMove(w); if (o) act(w, 0, o); if (w.phase === 'night') { if (w.night === night) { view.events(w.events); view.render(w, 0, 1, 0.05); } step(w); } } return false; }; return tick(); },
  draw(n = 1, dt = 0.016) { const s = w.sides[0]; view.hints = noHints(); if (w.phase === 'day') { const gates = new Map<number, number>(); for (const g of s.threat.groups) gates.set(g.gate, (gates.get(g.gate) ?? 0) + (FOES[g.k].cost || 40) * g.n); view.hints.ways = [...gates].map(([g, k]) => ({ path: route(s, g), n: k })); } for (let i = 0; i < n; i++) view.render(w, 0, 1, dt); },
});
