// How hard is it? Bots play many whole runs, several at a time, and this counts who wins.
//   npm run sweep                                every warden on Standard and Hard, 20 seeds each
//   npm run sweep -- "gentle standard" 40 captain 18
// The words are: difficulties, seeds, wardens, and how many cards are unlocked. Add `log` to see each night.
import { spawn } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';

const HARD = ['gentle', 'standard', 'hard', 'brutal'], args = process.argv.slice(2);
if (args[0] === 'run') {
  const { createServer } = await import('vite');
  const v = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), server: { middlewareMode: true, hmr: false, ws: false }, logLevel: 'error', optimizeDeps: { noDiscovery: true } });
  const { playRun } = await v.ssrLoadModule('/tests/play.ts');
  for (const job of JSON.parse(args[1])) {
    const r = playRun(job), s = r.w.sides[0], p = r.w.seats[0];
    console.log(JSON.stringify({ ...job, won: r.w.won, night: r.w.night, hearth: s.hearth, minutes: +(r.steps / 1200).toFixed(1), longest: Math.round(r.longest), land: s.threat.land, boss: s.threat.boss, coins: p.earned, picked: r.picked, charms: s.charms, log: r.log }));
  }
  await v.close(); process.exit(0);
}
const [a = 'standard hard', b = '20', c = 'captain witch outlaw', d = '18', log] = args, jobs = [];
for (const h of a.split(' ')) for (const warden of c.split(' ')) for (let n = 1; n <= +b; n++) jobs.push({ seed: n * 7919, warden, hard: HARD.indexOf(h), pool: +d });
const cpus = Math.max(1, availableParallelism() - 1), out = [], slices = Array.from({ length: cpus }, (_, i) => jobs.filter((_, j) => j % cpus === i)).filter((q) => q.length);
await Promise.all(slices.map((q) => new Promise((done) => {
  const p = spawn(process.execPath, [fileURLToPath(import.meta.url), 'run', JSON.stringify(q)]); let text = '', bad = '';
  p.stdout.on('data', (x) => { text += x; }); p.stderr.on('data', (x) => { bad += x; });
  p.on('close', () => { for (const l of text.split('\n')) if (l.startsWith('{')) out.push(JSON.parse(l)); if (bad) console.error(bad.slice(0, 1500)); done(); });
})));
const pct = (n, of) => (of ? Math.round((n / of) * 100) + '%' : '-');
for (const h of a.split(' ')) for (const w of c.split(' ')) {
  const r = out.filter((x) => x.hard === HARD.indexOf(h) && x.warden === w), lost = r.filter((x) => !x.won), at = {};
  for (const x of lost) at[x.night] = (at[x.night] ?? 0) + 1;
  console.log(`${h.padEnd(9)}${w.padEnd(9)} won ${pct(r.filter((x) => x.won).length, r.length).padStart(4)} of ${r.length}  minutes ${(r.reduce((n, x) => n + x.minutes, 0) / r.length).toFixed(1)}  longest night ${Math.max(...r.map((x) => x.longest))}s  coins ${Math.round(r.reduce((n, x) => n + x.coins, 0) / r.length)}  lost on ${Object.entries(at).map(([n, c]) => `${n}x${c}`).join(' ') || 'none'}`);
}
if (log) for (const x of out.sort((p, q) => p.seed - q.seed)) console.log(x.warden, HARD[x.hard], x.seed, x.won ? 'WON' : 'lost', '\n  ' + x.log.join('\n  '));
// Which picks go with winning. Anything far from the rest needs a look.
const cards = {}, all = out.filter((x) => x.won).length / out.length;
for (const x of out) for (const k of new Set([...x.picked, ...x.charms.map((q) => '*' + q)])) { cards[k] ??= [0, 0]; cards[k][0]++; if (x.won) cards[k][1]++; }
console.log(`\nwon ${pct(all, 1)} overall. Win rate with each pick (times picked):`);
console.log(Object.entries(cards).filter(([, v]) => v[0] >= Math.min(8, out.length / 8)).sort((p, q) => q[1][1] / q[1][0] - p[1][1] / p[1][0]).map(([k, v]) => `${k} ${pct(v[1], v[0])} (${v[0]})`).join(', '));
