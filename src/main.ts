/** Runs the game: which screen is up, how fast the night goes, and who hears about what happens. */
import { Sound } from './audio/audio';
import { bank, dropRun, keepRun, pool, save, savedRun, settings, store, storeSettings } from './meta';
import { View } from './render/view';
import { botMove } from './sim/bot';
import { readCode, SEEDS } from './sim/code';
import { act, why } from './sim/orders';
import { type Command, TICK, type World } from './sim/types';
import { createWorld, step } from './sim/world';
import { make, nameOf, photograph } from './ui/bits';
import { Coach } from './ui/coach';
import { Hud, Tips } from './ui/hud';
import { about } from './ui/look';
import { Screens, type Sub, type Tally } from './ui/screens';
import { Table } from './ui/table';

const canvas = document.getElementById('game') as HTMLCanvasElement, ui = document.getElementById('ui')!, coarse = matchMedia('(pointer: coarse)').matches;
const view = new View(canvas, !(coarse && Math.min(screen.width, screen.height) < 700)), sound = new Sound(), hud = new Hud(), screens = new Screens(), coach = new Coach();
document.body.classList.toggle('is-touch', coarse); sound.volume(settings.music, settings.sfx); view.shake = settings.shake ? 1 : 0;

/** `demo` is the village behind the title, which a bot looks after. */
let run: World | null = null, demo = fresh(), over: { t: number; news: string[]; shown: boolean } | null = null, hold = false, page = '', sub: Sub = '', peek = false, waitDawn = 0, slow = 0, code = '', badCode = false, sinceSave = 0, nextBot = 0;
let tally: Tally = { kills: 0, coins: 0, hearth: 0, fell: [], best: [] }, dusk = { kills: 0, coins: 0, hearth: 0 };
const game = { get w() { return run ?? demo; }, view, act: command, say: (t: string) => hud.toast(t), ui: (k: 'lift' | 'drop' | 'no' | 'click') => sound.ui(k) };
const table = new Table(game, canvas), tips = new Tips(() => run);
ui.append(hud.root, screens.root, tips.root);

/** A village a few nights in, so there is something to look at. */
function fresh(): World { const w = createWorld({ seed: Math.floor(Math.random() * SEEDS), hard: 0, pool: 18 }); for (let i = 0; i < 40000 && !(w.night === 3 && w.phase === 'day'); i++) { const o = botMove(w); if (o) act(w, 0, o); if (w.phase === 'night') step(w); if (w.phase === 'over') break; } w.events = []; return w; }

function begin(o: { seed: number; warden: string; hard: number; pool: number }) { run = createWorld(o); enter(); hud.shout('Day 1', 'Put somebody by the fire'); }
function enter() { over = null; hold = false; page = ''; sub = ''; peek = false; waitDawn = 0; slow = 0; tally = { kills: 0, coins: 0, hearth: 0, fell: [], best: [] }; table.drop(); hud.reset(); view.reset(); view.cam.home(view.wide); hud.root.hidden = false; screens.hide(); run!.events = []; note(); keepRun(run!); }
function leave() { if (run) keepRun(run); run = null; over = null; hud.root.hidden = true; page = ''; table.drop(); demo = fresh(); view.reset(); view.cam.home(view.wide); titleUp(); }
const titleUp = () => screens.title({ run: savedRun(), code, bad: badCode });
const note = () => { const s = run!.sides[0], p = run!.seats[0]; dusk = { kills: s.kills, coins: p.coins, hearth: s.hearth }; };

/** Everything a player does goes through here. */
function command(o: Command): boolean {
  if (!run) return false; const no = why(run, 0, o); if (no) { hud.toast(no); sound.ui('no'); return false; }
  const was = run.phase; if (o.c === 'ready') { table.drop(); note(); } act(run, 0, o); tell(run); if (o.c === 'pick' || o.c === 'threat' || o.c === 'leave') sub = '';
  if (run.phase === 'day' && was === 'dawn') { screens.hide(); view.cam.home(view.wide); hud.shout(`Day ${run.night}`); } keepRun(run); return true;
}
/** Pass on what happened, and forget it. */
function tell(w: World) {
  view.events(w.events); if (w === run) {
    hud.events(w.events, w, view); sound.events(w.events);
    for (const e of w.events) { if (e.k === 'dawn' || e.k === 'won' || e.k === 'lost') { const s = w.sides[0]; tally = { kills: s.kills - dusk.kills, coins: w.seats[0].coins - dusk.coins, hearth: Math.min(0, Math.round(s.hearth - dusk.hearth)), fell: s.fallen.map((p) => p.card.k), best: Object.entries(s.dealt).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, n]) => [k, Math.round(n)]) }; waitDawn = 1.5; } if (e.k === 'bossDown') slow = 0.9; }
    if (w.phase === 'over' && !over) over = { t: w.won ? 2.6 : 2.2, news: bank(w), shown: false };
  }
  w.events = [];
}

/** Buttons say what they do. */
function press(what: string) {
  const [k, v] = what.split(':'), n = Number(v); sound.ui('click'); tips.hide();
  switch (k) {
    case 'new': if (!run && savedRun() && page !== 'ask') { page = 'ask'; screens.ask('You have a run going. Leave it behind?', 'Start afresh', 'new'); break; } dropRun(); begin({ seed: Math.floor(Math.random() * SEEDS), warden: save.warden, hard: save.hard, pool: pool() }); break;
    case 'resume': { const w = savedRun(); if (w) { run = w; enter(); if (w.phase === 'night') hold = true; } break; }
    case 'code': { const c = readCode(code); badCode = !c; if (c) { code = ''; begin(c); } else titleUp(); break; }
    case 'warden': save.warden = v; store(); titleUp(); break;
    case 'hard': save.hard = n; store(); titleUp(); break;
    case 'how': case 'options': page = k; break;
    case 'tips': Coach.forget(); hud.toast('The tips will come back.'); page = ''; if (!run) titleUp(); break;
    case 'back': page = ''; if (run) { if (!over?.shown) screens.hide(); } else titleUp(); break;
    case 'menu': page = 'menu'; break;
    case 'title': leave(); break;
    case 'giveup': page = 'really'; break;
    case 'reallygiveup': if (run) { /* The night just seen through counts. */ if (run.phase === 'dawn') run.night++; const news = bank(run); over = { t: 0, news, shown: false }; run.phase = 'over'; page = ''; } break;
    case 'pile': page = `pile.${v}`; break; case 'deck': page = 'pile.all'; break;
    case 'peek': peek = !peek; break; case 'sub': sub = v as Sub; break;
    case 'speed': settings.speed = n; storeSettings(); break; case 'hold': hold = !hold; break; case 'turn': table.turn(); break; case 'gotit': coach.learnt(); break;
    case 'ready': command({ c: 'ready' }); break; case 'power': command({ c: 'power' }); break; case 'fuse': command({ c: 'fuse' }); break;
    case 'take': command({ c: 'take', card: n }); table.picked = 0; break;
    case 'pick': case 'buy': case 'threat': command({ c: k, n }); break; case 'rank': case 'drop': if (command({ c: k, card: n })) sub = ''; break; case 'leave': command({ c: 'leave' }); break;
    case 'copy': void navigator.clipboard?.writeText((document.querySelector('[data-do=copy]')?.textContent ?? '').slice(-11)).then(() => hud.toast('Copied.'), () => {}); break;
  }
}
ui.addEventListener('click', (e) => { const b = (e.target as Element).closest<HTMLButtonElement>('[data-do]'); if (b && !b.disabled) press(b.dataset.do!); });
hud.root.addEventListener('pointerdown', (e) => { const c = (e.target as Element).closest<HTMLElement>('.hand .card'); if (!c || !run || e.button) return; e.preventDefault(); tips.hide(); const card = run.seats[0].hand.find((q) => q.id === Number(c.dataset.card)); if (card) table.lift(card, e); });
ui.addEventListener('input', (e) => {
  const i = e.target as HTMLInputElement, k = i.dataset.set; if (!k) { code = i.value; return; }
  if (k === 'shake') { settings.shake = i.checked; view.shake = i.checked ? 1 : 0; } else settings[k as 'music' | 'sfx'] = Number(i.value); sound.volume(settings.music, settings.sfx); storeSettings();
});
addEventListener('pointerdown', () => sound.unlock(), true);

const keys = new Set<string>();
addEventListener('keyup', (e) => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
addEventListener('keydown', (e) => {
  sound.unlock(); if (e.target instanceof HTMLInputElement && e.target.type !== 'range') { if (e.key === 'Enter') { code = e.target.value; press('code'); } return; } if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'Escape') { if (table.held) table.held = null; else if (table.picked) table.picked = 0; else if (page) press('back'); else if (peek) peek = false; else if (sub) sub = ''; else if (run && !over) press('menu'); return; }
  if (!run || page || over) return; keys.add(e.code); if (e.repeat) return; const day = run.phase === 'day', night = run.phase === 'night', num = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
  if (num) { const n = Number(num[1]) - 1; if (day || night) { const c = run.seats[0].hand[n]; if (c) table.choose(c); } else if (!peek) document.querySelectorAll<HTMLButtonElement>('.offer > button, .threats > button')[n]?.click(); }
  else if (e.code === 'Space') { e.preventDefault(); (document.activeElement as HTMLElement)?.blur?.(); if (day) command({ c: 'ready' }); else if (night) hold = !hold; }
  else if (e.code === 'KeyR') table.turn(e.shiftKey ? -1 : 1); else if (e.code === 'KeyF' && night) command({ c: 'power' }); else if (e.code === 'KeyG' && night) command({ c: 'fuse' }); else if (e.code === 'Home') view.cam.home(view.wide);
});
function look(dt: number) {
  const on = (...k: string[]) => (k.some((q) => keys.has(q)) ? 1 : 0), x = on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft'), y = on('KeyW', 'ArrowUp') - on('KeyS', 'ArrowDown'), a = on('KeyQ') - on('KeyE');
  if (x || y) view.cam.slide(x * dt * 16, y * dt * 16); if (a) view.cam.turn(a * dt * 1.8);
}

let last = performance.now(), acc = 0;
function frame(now: number) {
  requestAnimationFrame(frame); const dt = Math.min(0.1, (now - last) / 1000); last = now; advance(dt);
}
function advance(dt: number) {
  const w = run ?? demo, still = !!run && (hold || !!page); let glide = 1;
  if (w.phase === 'night' && !still) {
    slow = Math.max(0, slow - dt); acc += dt * (run ? settings.speed : 1) * (slow > 0 ? 0.3 : 1); let n = 0;
    while (acc >= TICK && w.phase === 'night' && n++ < 8) { acc -= TICK; step(w); tell(w); if (!run) { const o = botMove(w); if (o) { act(w, 0, o); tell(w); } } } if (n > 8) acc = 0; glide = w.phase === 'night' ? Math.min(1, acc / TICK) : 1;
    if (run && (sinceSave += dt) > 5) { sinceSave = 0; keepRun(run); }
  } else if (w.phase === 'night') glide = Math.min(1, acc / TICK);
  if (!run) { if (w.phase !== 'night' && (nextBot -= dt) < 0) { nextBot = 0.55; const o = botMove(w); if (o) { act(w, 0, o); tell(w); } if (w.phase === 'over') { demo = fresh(); view.reset(); } } view.cam.turn(dt * 0.035); }
  look(dt);
  if (run) {
    if (over && !over.shown && (over.t -= dt) <= 0) { over.shown = true; page = ''; screens.over(run, over.news); }
    if (page) { if (page === 'menu') screens.menu(run); else if (page === 'really') screens.ask('Give up? The nights you held still count.', 'Give up', 'reallygiveup'); else if (page === 'how') screens.how(); else if (page.startsWith('pile.')) screens.pile(run, page.slice(5) as 'draw'); }
    else if (run.phase === 'dawn' && (waitDawn -= dt) <= 0) screens.dawn(run, tally, sub, peek); else if (!over?.shown && screens.up) screens.hide();
    table.floor = innerHeight - parseFloat(getComputedStyle(document.documentElement).fontSize) * 9.5; table.think(); hud.update(run, view, table, { speed: settings.speed, hold, tip: page ? '' : coach.say(run, dt) });
    tips.float(table.held || !table.over || page || run.phase === 'dawn' || run.phase === 'over' ? '' : about(run, table), table.x, table.y);
  } else if (page === 'how') screens.how(); else if (page === 'options') screens.options();
  view.render(w, 0, glide, w.phase === 'night' && still ? 0 : dt * (run && w.phase === 'night' ? Math.sqrt(settings.speed) * (slow > 0 ? 0.4 : 1) : 1)); sound.update(run);
}
addEventListener('pagehide', () => { if (run) keepRun(run); });

/** For trying things out in the browser's console. */
Object.assign(window, { en: { get run() { return run; }, view, act: command, save, step: advance, nameOf, begin, play(night: number, phase = 'day') { while (run && run.phase !== 'over' && !(run.night === night && run.phase === phase)) { const o = botMove(run); if (o) act(run, 0, o); if (run.phase === 'night') step(run); } if (run) { run.events = []; note(); waitDawn = 0; } return run?.night; } } });

const wait = make('<div class="loading disp">Lighting the hearth</div>'); ui.append(wait);
requestAnimationFrame(() => requestAnimationFrame(async () => { await photograph(view); wait.remove(); titleUp(); last = performance.now(); requestAnimationFrame(frame); }));
