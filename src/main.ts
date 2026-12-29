/** Runs the game: which screen is up, how fast the night goes, and who hears about what happens. */
import { started } from './ui/trouble'; // First, so that it hears about anything that goes wrong in the rest.
import { Sound } from './audio/audio';
import { bank, dropRun, keepPact, keepRun, pact, pool, save, savedRun, settings, sound as known, store, storeSettings } from './meta';
import { cleanName, type Link } from './net/coop';
import { Party } from './net/party';
import { cleanCode } from './net/peer';
import { View } from './render/view';
import { botMove } from './sim/bot';
import { readCode, SEEDS } from './sim/code';
import { act, why } from './sim/orders';
import { type Command, TICK, type World } from './sim/types';
import { createWorld, step } from './sim/world';
import { make, nameOf, photograph } from './ui/bits';
import { Coach } from './ui/coach';
import { Hud, Tips } from './ui/hud';
import { watch } from './ui/fresh';
import { about } from './ui/look';
import { mySeat, mySide, myself, sitAt } from './ui/seat';
import { Screens, type Sub, type Tally } from './ui/screens';
import { Table } from './ui/table';

const canvas = document.getElementById('game') as HTMLCanvasElement, ui = document.getElementById('ui')!, coarse = matchMedia('(pointer: coarse)').matches;
const view = new View(canvas, !(coarse && Math.min(screen.width, screen.height) < 700)), sound = new Sound(), hud = new Hud(), screens = new Screens(), coach = new Coach();
document.body.classList.toggle('is-touch', coarse); sound.volume(settings.music, settings.sfx); view.shake = settings.shake ? 1 : 0;

/** `demo` is the village behind the title, which a bot looks after. */
let run: World | null = null, demo = fresh(), over: { t: number; news: string[]; shown: boolean } | null = null, hold = false, page = '', sub: Sub = '', peek = false, waitDawn = 0, slow = 0, code = '', badCode = false, sinceSave = 0, nextBot = 0;
/** The other player, while there is one, and the run the two of you share. */
let party: Party | null = null, link: Link | null = null, joining = '', phase = '';
let tally: Tally = { kills: 0, coins: 0, hearth: 0, fell: [], best: [] }, dusk = { kills: 0, coins: 0, hearth: 0 };
const game = { get w() { return run ?? demo; }, view, act: command, say: (t: string) => hud.toast(t), ui: (k: 'lift' | 'drop' | 'no' | 'click') => sound.ui(k) };
const table = new Table(game, canvas), tips = new Tips(() => run);
/** Says that there is a newer version, and leaves it to the player when to get it. */
const news = make('<div class="newer panel" hidden><span><b>A newer version is ready.</b> <small>Your run is kept.</small></span><button class="btn small" data-do="reload">Refresh</button><button class="btn small alt" data-do="later">Later</button></div>'); let isNews = false;
ui.append(hud.root, screens.root, news, tips.root);

/** A village a few nights in, so there is something to look at. */
function fresh(): World { const w = createWorld({ seed: Math.floor(Math.random() * SEEDS), hard: 0, pool: 18 }); for (let i = 0; i < 40000 && !(w.night === 3 && w.phase === 'day'); i++) { const o = botMove(w); if (o) act(w, 0, o); if (w.phase === 'night') step(w); if (w.phase === 'over') break; } w.events = []; return w; }

function begin(o: { seed: number; warden: string; hard: number; pool: number }) { sitAt(0); run = createWorld(o); enter(); hud.shout('Day 1', 'Put somebody by the fire'); }
function enter() { over = null; hold = false; page = ''; sub = ''; peek = false; waitDawn = 0; slow = 0; phase = run!.phase; view.pal = run!.mode === 'coop' ? 1 - mySeat() : -2; tally = { kills: 0, coins: 0, hearth: 0, fell: [], best: [] }; table.drop(); hud.reset(); view.reset(); view.cam.home(view.wide); hud.root.hidden = false; screens.hide(); run!.events = []; note(); keepRun(run!); }
function leave() { if (run) keepRun(run); quit(); run = null; over = null; view.pal = -2; sitAt(0); hud.root.hidden = true; page = ''; table.drop(); demo = fresh(); view.reset(); view.cam.home(view.wide); titleUp(); }
/** Let go of the friend, if there is one. */
function quit() { party?.leave(); party = null; link = null; }
const titleUp = () => (page === 'lobby' ? lobbyUp() : screens.title({ run: savedRun(), code, bad: badCode }));
const note = () => { const s = mySide(run!), p = myself(run!); dusk = { kills: s.kills, coins: p.coins, hearth: s.hearth }; };

/** Who this player is, for a friend. */
const me = () => ({ name: save.name, warden: save.warden, pool: pool() });
function lobbyUp() { const p = party, r = savedRun('coop'), q = pact(); screens.lobby({ stage: p?.stage ?? 'none', code: p?.code ?? '', trouble: p?.trouble ?? '', friend: p?.friend ?? null, leads: p?.leads ?? false, here: p?.here ?? false, hard: p?.hard ?? save.hard, run: q && r, seat: q?.seat ?? 0 }, joining); }
function meet(): Party {
  party?.leave(); const p: Party = new Party(me(), {
    change: () => { if (party === p && !run && page === 'lobby') lobbyUp(); }, say: (t) => { if (party === p && run) hud.toast(t); }, knows: (w) => known(w, 'coop'),
    start(l, again) {
      if (party !== p) return; const same = again && !!run && run.seed === l.world.seed && !over; link = l; sitAt(l.me); run = l.world; l.onNope = (t) => { if (t) { hud.toast(t); sound.ui('no'); } }; l.wish(settings.speed); if (document.hidden) l.look(false); keepPact({ code: p.code, seat: l.me });
      if (same) { run.events = []; if (phase !== run.phase) { phase = run.phase; table.drop(); } } else { enter(); hud.shout(run.phase === 'night' ? `Night ${run.night}` : `Day ${run.night}`, run.night === 1 && run.phase === 'day' ? 'Put somebody by the fire' : ''); }
    },
  }, __BUILD__); p.hard = save.hard; return (party = p);
}
addEventListener('visibilitychange', () => link?.look(!document.hidden));
/** Somebody clicked a friend's link. */
function invited() { const m = /^#join=([A-Za-z0-9]{5})$/.exec(location.hash); if (!m) return; history.replaceState(null, '', location.pathname + location.search); if (run) return; joining = cleanCode(m[1]); page = 'lobby'; }
addEventListener('hashchange', () => { invited(); if (!run) titleUp(); });

/** Everything a player does goes through here. */
function command(o: Command): boolean {
  if (!run) return false; const no = why(run, mySeat(), o); if (no) { hud.toast(no); sound.ui('no'); return false; }
  if (o.c === 'ready') table.drop(); if (o.c === 'pick' || o.c === 'threat' || o.c === 'leave') sub = '';
  // With a friend it only happens once both have heard of it.
  if (link) link.ask(o); else { act(run, 0, o); tell(run); } return true;
}
/** With a friend, being ready can be taken back. */
const ready = () => command({ c: 'ready', on: !(link && run && myself(run).ready) });
const pause = () => { if (link) link.pause(!link.hold); else hold = !hold; };
/** Pass on what happened, and forget it. `quiet` is for when a lot of it happened at once. */
function tell(w: World, quiet = false) {
  if (!quiet) view.events(w.events); if (w === run) {
    if (!quiet) { hud.events(w.events, w, view); sound.events(w.events); }
    if (w.phase === 'day') note();
    if (phase !== w.phase) { const was = phase; phase = w.phase; if (w.phase === 'night') table.drop(); if (w.phase === 'day' && was === 'dawn') { screens.hide(); view.cam.home(view.wide); hud.shout(`Day ${w.night}`); } }
    for (const e of w.events) { if (e.k === 'dawn' || e.k === 'won' || e.k === 'lost') { const s = mySide(w); tally = { kills: s.kills - dusk.kills, coins: myself(w).coins - dusk.coins, hearth: Math.min(0, Math.round(s.hearth - dusk.hearth)), fell: s.fallen.map((p) => p.card.k), best: Object.entries(s.dealt).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, n]) => [k, Math.round(n)]) }; waitDawn = 1.5; } if (e.k === 'bossDown') slow = 0.9; }
    if (w.phase === 'over' && !over) over = { t: w.won ? 2.6 : 2.2, news: bank(w), shown: false }; else if (w.phase !== 'night') keepRun(w);
  }
  w.events = [];
}

/** Buttons say what they do. */
function press(what: string) {
  const [k, v] = what.split(':'), n = Number(v); sound.ui('click'); tips.hide();
  switch (k) {
    case 'new': if (!run && savedRun() && page !== 'ask') { page = 'ask'; screens.ask('You have a run going. Leave it behind?', 'Start afresh', 'new'); break; } dropRun(); begin({ seed: Math.floor(Math.random() * SEEDS), warden: save.warden, hard: save.hard, pool: pool() }); break;
    case 'resume': { const w = savedRun(); if (w) { sitAt(0); run = w; enter(); if (w.phase === 'night') hold = true; } break; }
    case 'code': { const c = readCode(code); badCode = !c; if (c) { code = ''; begin(c); } else titleUp(); break; }
    case 'lobby': page = 'lobby'; lobbyUp(); break; case 'leavelobby': quit(); page = ''; joining = ''; titleUp(); break;
    case 'open': meet().open(); break; case 'join': { const c = cleanCode(joining); if (c.length === 5) meet().join(c); else { const p = meet(); p.trouble = 'A code is five letters and numbers.'; lobbyUp(); } break; }
    case 'rejoin': { const w = savedRun('coop'), q = pact(); if (w && q) meet().resume(w, q.seat, q.code); break; }
    case 'start': party?.begin(); break;
    case 'again': if (party) { const p = party; link = null; run = null; over = null; view.pal = -2; sitAt(0); hud.root.hidden = true; page = 'lobby'; table.drop(); demo = fresh(); view.reset(); view.cam.home(view.wide); p.again(); } break;
    case 'invite': if (party) void navigator.clipboard?.writeText(`${location.href.split('#')[0]}#join=${party.code}`).then(() => { const b = document.querySelector('[data-do=invite]'); if (b) b.textContent = 'Copied'; }, () => {}); break;
    case 'warden': save.warden = v; store(); if (party) party.setMe(me()); titleUp(); break;
    case 'hard': save.hard = n; store(); if (party?.leads) party.setHard(n); titleUp(); break;
    case 'how': case 'options': page = k; break;
    case 'tips': Coach.forget(); hud.toast('The tips will come back.'); page = ''; if (!run) titleUp(); break;
    case 'back': if (page === 'lobby') { press('leavelobby'); break; } page = ''; if (run) { if (!over?.shown) screens.hide(); } else titleUp(); break;
    case 'menu': page = 'menu'; break;
    case 'title': leave(); break;
    case 'giveup': page = 'really'; break;
    case 'reallygiveup': if (run) { /* The night just seen through counts. */ if (link) { run = structuredClone(run); quit(); } if (run.phase === 'dawn') run.night++; const news = bank(run); over = { t: 0, news, shown: false }; run.phase = 'over'; page = ''; } break;
    case 'pile': page = `pile.${v}`; break; case 'deck': page = 'pile.all'; break;
    case 'peek': peek = !peek; break; case 'sub': sub = v as Sub; break;
    case 'speed': settings.speed = n; storeSettings(); link?.wish(n); break; case 'hold': pause(); break; case 'turn': table.turn(); break; case 'gotit': coach.learnt(); break;
    case 'ready': ready(); break; case 'power': command({ c: 'power' }); break; case 'fuse': command({ c: 'fuse' }); break;
    case 'take': case 'bench': command({ c: k, card: n }); table.picked = 0; break;
    case 'pick': case 'buy': case 'threat': command({ c: k, n }); break; case 'rank': case 'drop': if (command({ c: k, card: n })) sub = ''; break; case 'leave': command({ c: 'leave' }); break;
    case 'reload': if (run) keepRun(run); location.reload(); break; case 'later': isNews = false; break;
    case 'copy': void navigator.clipboard?.writeText((document.querySelector('[data-do=copy]')?.textContent ?? '').slice(-11)).then(() => hud.toast('Copied.'), () => {}); break;
  }
}
ui.addEventListener('click', (e) => { const b = (e.target as Element).closest<HTMLButtonElement>('[data-do]'); if (b && !b.disabled) press(b.dataset.do!); });
hud.root.addEventListener('pointerdown', (e) => {
  const c = (e.target as Element).closest<HTMLElement>('.hand .card, .bench'); if (!c || !run || e.button) return; e.preventDefault(); const sat = c.classList.contains('bench'), id = Number((sat ? (e.target as Element).closest<HTMLElement>('.seat') : c)?.dataset.card ?? 0);
  // On the bench there is only a picture, so a finger resting on it still brings up the whole card.
  if (!sat || e.pointerType === 'mouse') tips.hide(); if (sat && table.tap(id)) return; const p = myself(run), card = (sat ? p.bench : p.hand).find((q) => q.id === id); if (card) table.lift(card, e);
});
ui.addEventListener('input', (e) => {
  const i = e.target as HTMLInputElement, k = i.dataset.set; if (!k) { code = i.value; return; } if (k === 'join') { joining = i.value; return; } if (k === 'name') { save.name = cleanName(i.value); store(); return; }
  if (k === 'shake') { settings.shake = i.checked; view.shake = i.checked ? 1 : 0; } else settings[k as 'music' | 'sfx'] = Number(i.value); sound.volume(settings.music, settings.sfx); storeSettings();
});
addEventListener('pointerdown', () => sound.unlock(), true);

const keys = new Set<string>();
addEventListener('keyup', (e) => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
addEventListener('keydown', (e) => {
  sound.unlock(); if (e.target instanceof HTMLInputElement && e.target.type !== 'range') { if (e.key === 'Enter') { const k = e.target.dataset.set; if (k === 'name') e.target.blur(); else if (k === 'join') press('join'); else { code = e.target.value; press('code'); } } return; } if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'Escape') { if (table.held) table.held = null; else if (table.picked) table.picked = 0; else if (page) press('back'); else if (peek) peek = false; else if (sub) sub = ''; else if (run && !over) press('menu'); return; }
  if (!run || page || over) return; keys.add(e.code); if (e.repeat) return; const day = run.phase === 'day', night = run.phase === 'night', num = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
  if (num) { const n = Number(num[1]) - 1; if (day || night) { const c = myself(run).hand[n]; if (c) table.choose(c); } else if (!peek) document.querySelectorAll<HTMLButtonElement>('.offer > button, .threats > button')[n]?.click(); }
  else if (e.code === 'Space') { e.preventDefault(); (document.activeElement as HTMLElement)?.blur?.(); if (day) ready(); else if (night) pause(); }
  else if (day && (e.code === 'KeyX' || e.code === 'Delete' || e.code === 'Backspace')) { const h = table.held?.card.id, id = h ? myself(run).bench.find((c) => c.id === h)?.id : table.mine()?.card.id; if (id !== undefined && command({ c: 'take', card: id })) { table.held = null; table.picked = 0; } }
  else if (day && e.code === 'KeyB') table.bench(); else if (e.code === 'KeyR') table.turn(e.shiftKey ? -1 : 1); else if (e.code === 'KeyF' && night) command({ c: 'power' }); else if (e.code === 'KeyG' && night) command({ c: 'fuse' }); else if (e.code === 'Home') view.cam.home(view.wide);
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
  if (link) run = link.world;
  const w = run ?? demo, speed = link?.speed ?? settings.speed, still = !!run && (link ? link.hold || link.away : hold || !!page); let glide = 1;
  if (link) {
    // The menu does not stop the night for a friend, so only the pause button does.
    glide = link.run(dt, (quiet) => tell(w, quiet)); if ((sinceSave += dt) > 5) { sinceSave = 0; keepRun(w); }
  } else if (w.phase === 'night' && !still) {
    slow = Math.max(0, slow - dt); acc += dt * (run ? settings.speed : 1) * (slow > 0 ? 0.3 : 1); let n = 0;
    while (acc >= TICK && w.phase === 'night' && n++ < 8) { acc -= TICK; step(w); tell(w); if (!run) { const o = botMove(w); if (o) { act(w, 0, o); tell(w); } } } if (n > 8) acc = 0; glide = w.phase === 'night' ? Math.min(1, acc / TICK) : 1;
    if (run && (sinceSave += dt) > 5) { sinceSave = 0; keepRun(run); }
  } else if (w.phase === 'night') glide = Math.min(1, acc / TICK);
  // Friends need the same version, so with one it waits until they are done.
  news.hidden = !isNews || !!party || !!page || (!!run && !!screens.up); news.classList.toggle('play', !!run);
  if (!run) { if (w.phase !== 'night' && (nextBot -= dt) < 0) { nextBot = 0.55; const o = botMove(w); if (o) { act(w, 0, o); tell(w); } if (w.phase === 'over') { demo = fresh(); view.reset(); } } view.cam.turn(dt * 0.035); }
  look(dt);
  if (run) {
    if (over && !over.shown && (over.t -= dt) <= 0) { over.shown = true; page = ''; screens.over(run, over.news, !!link && !link.gone); } else if (over?.shown && link?.gone && !page) screens.over(run, over.news, false);
    if (page) { if (page === 'menu') screens.menu(run, link ? party?.code ?? '' : ''); else if (page === 'really') screens.ask(link ? 'Give up? The nights you held still count, and your friend can go on without you.' : 'Give up? The nights you held still count.', 'Give up', 'reallygiveup'); else if (page === 'how') screens.how(); else if (page.startsWith('pile.')) screens.pile(run, page.slice(5) as 'draw'); }
    else if (run.phase === 'dawn' && (waitDawn -= dt) <= 0) screens.dawn(run, tally, sub, peek); else if (!over?.shown && screens.up) screens.hide();
    table.floor = innerHeight - parseFloat(getComputedStyle(document.documentElement).fontSize) * 9.5; table.think(); hud.update(run, view, table, { speed: settings.speed, hold: link?.hold ?? hold, tip: page ? '' : coach.say(run, dt), with: link });
    if (table.dragging) tips.hide(); tips.float(table.held || table.picked || table.dragged || !table.over || page || run.phase === 'dawn' || run.phase === 'over' ? '' : about(run, table), table.x, table.y);
  } else if (page === 'how') screens.how(); else if (page === 'options') screens.options();
  view.render(w, 0, glide, w.phase === 'night' && still ? 0 : dt * (run && w.phase === 'night' ? Math.sqrt(speed) * (slow > 0 ? 0.4 : 1) : 1)); sound.update(run);
}
addEventListener('pagehide', () => { if (run) keepRun(run); party?.bye(); });

/** For trying things out in the browser's console. */
Object.assign(window, { en: { get run() { return run; }, get link() { return link; }, get party() { return party; }, view, act: command, save, step: advance, nameOf, begin, /** Let the bot make one choice for you, with a friend or without. */ bot() { const o = run && botMove(run, mySeat()); return !!o && command(o); }, play(night: number, phase = 'day') { while (run && run.phase !== 'over' && !(run.night === night && run.phase === phase)) { const o = botMove(run); if (o) act(run, 0, o); if (run.phase === 'night') step(run); } if (run) { run.events = []; note(); waitDawn = 0; } return run?.night; } } });

const wait = make('<div class="loading disp">Lighting the hearth</div>'); ui.append(wait);
requestAnimationFrame(() => requestAnimationFrame(async () => { await photograph(view); wait.remove(); invited(); titleUp(); started(); last = performance.now(); requestAnimationFrame(frame); watch(() => { isNews = true; }); }));
