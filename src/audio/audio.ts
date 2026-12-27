/** Everything you hear. The recordings come from Emberwick; anything without one is played by a small synthesiser. */
import { byKind } from '../sim/cards';
import type { Ev, World } from '../sim/types';
import { mySide } from '../ui/seat';

const FILES = import.meta.glob<string>('./files/*.mp3', { eager: true, query: '?url', import: 'default' });
const takes = (name: string) => Object.keys(FILES).filter((k) => k.replace(/^\.\/files\/|(-\d+)?\.mp3$/g, '') === name).map((k) => FILES[k]);
const LONG = /^(music|amb)-/;
/** How loud each recording is, and how long a loop lasts. */
const LOUD: Record<string, number> = {
  hit: 0.42, crit: 0.55, hurt: 0.4, arrow: 0.32, slam: 0.7, burst: 0.65, boss: 0.85, 'die-beast': 0.45, 'die-man': 0.42, 'die-bones': 0.45, 'die-crawler': 0.45, 'die-big': 0.8, 'gather-wood': 0.55, 'gather-stone': 0.5, pickup: 0.5, coin: 0.4, craft: 0.6, loot: 0.5, 'loot-rare': 0.6, travel: 0.5, raid: 0.6, click: 0.3,
  goal: 0.45, done: 0.55, level: 0.55, chapter: 0.65, fail: 0.55, down: 0.6, revive: 0.5, dawn: 0.45, night: 0.45, 'skill-bolt': 0.6, 'skill-leap': 0.6, 'skill-whirl': 0.6, way: 0.55,
  'music-title': 0.5, 'music-village': 0.36, 'music-combat': 0.38, 'music-boss': 0.5, 'amb-day': 0.35, 'amb-night': 0.3, 'amb-thorn': 0.28, 'amb-mire': 0.36, 'amb-frost': 0.25, 'amb-cinder': 0.28, 'amb-barrow': 0.28, 'amb-fire': 0.22,
};
/** Loops carry half a second of themselves on either side of the part that repeats. */
const WRAP = 0.5;
const JINGLES = new Set(['goal', 'done', 'level', 'chapter', 'fail', 'down', 'revive', 'dawn', 'night']);

/** One looping bed at a time, faded across to the next. */
class Bed {
  private want = ''; private now: { src: AudioBufferSourceNode; gain: GainNode } | null = null; private kept = new Map<string, AudioBuffer>();
  constructor(private ctx: AudioContext, private out: GainNode, private load: (url: string) => Promise<AudioBuffer>, private fade: number) {}
  set(name: string) {
    if (name === this.want) return; this.want = name; const url = takes(name)[0]; if (!url) return this.stop();
    const have = this.kept.get(name); if (have) return this.start(name, have);
    this.load(url).then((b) => { if (this.want === name) this.start(name, b); }, () => {});
  }
  private start(name: string, buffer: AudioBuffer) {
    this.stop(); this.kept.delete(name); this.kept.set(name, buffer); for (const old of [...this.kept.keys()].slice(0, -2)) this.kept.delete(old); // a minute of decoded music is large
    const src = this.ctx.createBufferSource(), gain = this.ctx.createGain(), t = this.ctx.currentTime, len = Math.max(1, buffer.duration - WRAP * 2);
    src.buffer = buffer; src.loop = true; src.loopStart = WRAP; src.loopEnd = WRAP + len; gain.gain.setValueAtTime(0, t); gain.gain.linearRampToValueAtTime(LOUD[name] ?? 0.4, t + this.fade);
    src.connect(gain).connect(this.out); src.start(t, WRAP + (name === 'music-title' || name === 'music-boss' ? 0 : Math.random() * len * 0.8)); this.now = { src, gain };
  }
  private stop() { if (!this.now) return; const { src, gain } = this.now, t = this.ctx.currentTime; gain.gain.cancelScheduledValues(t); gain.gain.setValueAtTime(gain.gain.value, t); gain.gain.linearRampToValueAtTime(0, t + this.fade); src.stop(t + this.fade + 0.05); this.now = null; }
}

export class Sound {
  private ctx: AudioContext | null = null; private fx!: GainNode; private tunes!: GainNode; private dip!: GainNode; private noise!: AudioBuffer; private music!: Bed; private air!: Bed; private fire!: Bed;
  private buffers = new Map<string, AudioBuffer[]>(); private last: Record<string, number> = {}; private vol = { music: 0.7, sfx: 0.9 };
  constructor() { document.addEventListener('visibilitychange', () => { if (this.ctx) void (document.hidden ? this.ctx.suspend() : this.ctx.resume()); }); }

  /** Browsers only allow sound after a tap or a key. */
  unlock() {
    if (this.ctx) { if (this.ctx.state !== 'running' && !document.hidden) void this.ctx.resume(); return; }
    if (typeof AudioContext === 'undefined') return;
    const c = (this.ctx = new AudioContext()), squash = c.createDynamicsCompressor(); squash.threshold.value = -12; squash.ratio.value = 6; squash.connect(c.destination);
    const bus = (to: AudioNode) => { const g = c.createGain(); g.connect(to); return g; }, out = bus(squash); out.gain.value = 0.7; this.fx = bus(out); this.tunes = bus(out); this.dip = bus(this.tunes);
    const load = async (url: string) => c.decodeAudioData(await (await fetch(url)).arrayBuffer());
    this.music = new Bed(c, this.dip, load, 2); this.air = new Bed(c, this.fx, load, 3); this.fire = new Bed(c, this.fx, load, 2);
    this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // Short sounds are small, so fetch them all now. Music comes when it is first needed.
    for (const name of new Set(Object.keys(FILES).map((k) => k.replace(/^\.\/files\/|(-\d+)?\.mp3$/g, '')))) if (!LONG.test(name)) void Promise.all(takes(name).map(load)).then((b) => { this.buffers.set(name, b); }, () => {});
    this.volume(this.vol.music, this.vol.sfx);
  }
  /** Ears are not linear: squared, half way along a slider sounds about half as loud. */
  volume(music: number, sfx: number) { this.vol = { music, sfx }; if (this.ctx) { this.tunes.gain.value = music * music; this.fx.gain.value = sfx * sfx; } }

  play(name: string, level = 1, gap = 0.05) {
    const c = this.ctx, list = this.buffers.get(name); if (!c || !list?.length || !this.vol.sfx) return;
    // A crowd fighting makes the same sound many times over, so each one needs a little room.
    const now = c.currentTime, since = now - (this.last[name] ?? -9); if (since < gap) return; this.last[name] = now;
    const src = c.createBufferSource(), g = c.createGain(), tune = JINGLES.has(name); src.buffer = list[Math.floor(Math.random() * list.length)]; if (!tune) src.playbackRate.value = 0.93 + Math.random() * 0.14;
    g.gain.value = (LOUD[name] ?? 0.5) * level; src.connect(g).connect(this.fx); src.start();
    if (tune) { const q = this.dip.gain, len = src.buffer.duration; q.cancelScheduledValues(now); q.setValueAtTime(q.value, now); q.linearRampToValueAtTime(0.25, now + 0.15); q.setValueAtTime(0.25, now + len * 0.8); q.linearRampToValueAtTime(1, now + len + 0.8); }
  }
  private tone(type: OscillatorType, f0: number, f1: number, len: number, vol: number, at = 0) { const c = this.ctx; if (!c) return; const t = c.currentTime + at, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len); o.connect(g).connect(this.fx); o.start(t); o.stop(t + len); }
  private hiss(f0: number, f1: number, len: number, vol: number) { const c = this.ctx; if (!c) return; const t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; f.type = 'bandpass'; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len); s.connect(f).connect(g).connect(this.fx); s.start(t, Math.random() * 0.5); s.stop(t + len); }
  private tune(notes: number[], gap: number, vol = 0.16) { notes.forEach((n, i) => this.tone('triangle', 220 * 2 ** (n / 12), 220 * 2 ** (n / 12), gap * 2.4, vol, i * gap)); }
  /** Small sounds of the table itself: lifting a card, putting it down, being told no. */
  ui(k: 'lift' | 'drop' | 'no' | 'click') { if (!this.ctx) return; if (k === 'click') this.play('click'); else if (k === 'lift') this.hiss(1800, 3200, 0.07, 0.14); else if (k === 'drop') this.hiss(1600, 700, 0.08, 0.12); else { this.tone('square', 170, 120, 0.1, 0.09); this.tone('square', 130, 100, 0.12, 0.09, 0.08); } }

  /** Called every frame. `w` is null on the title screen. */
  update(w: World | null) {
    if (!this.ctx || this.ctx.state !== 'running') return; const s = (w ? mySide(w) : undefined), night = w?.phase === 'night', boss = night && s!.bodies.some((b) => b.boss), land = s?.threat.land ?? 'valley';
    if (this.vol.music) this.music.set(!w ? 'music-title' : boss ? 'music-boss' : night ? 'music-combat' : 'music-village');
    if (this.vol.sfx) { this.air.set(land !== 'valley' ? `amb-${land}` : night ? 'amb-night' : 'amb-day'); this.fire.set(w ? 'amb-fire' : ''); }
  }

  events(list: Ev[]) {
    if (!this.ctx) return;
    for (const e of list) switch (e.k) {
      case 'hit': this.play('hit', byKind[e.s] ? 0.5 : 0.8, 0.075); break;
      case 'crit': this.play('crit', 1, 0.09); break;
      case 'block': if (this.gap('block', 0.1)) this.tone('triangle', 990, 660, 0.12, 0.07); break;
      case 'shoot': this.play('arrow', 0.7, 0.09); break; case 'lob': this.play('skill-bolt', 0.35, 0.15); break;
      case 'slam': if (e.n) this.play('slam', e.n > 2.5 ? 0.9 : 0.6, 0.12); else this.play('hit', 0.7, 0.075); break;
      case 'burst': this.play('burst', e.s === 'bomb' || e.s === 'dawn' ? 1 : 0.55, 0.1); if (e.s === 'dawn') this.play('way'); break;
      case 'beam': if (this.gap('beam', 0.12)) this.tone('sawtooth', e.n ? 300 : 900, e.n ? 80 : 300, 0.16, 0.08); break;
      case 'chain': if (e.s === 'sky') { if (this.gap('sky', 0.09)) { this.hiss(3000, 200, 0.35, 0.35); this.tone('sawtooth', 120, 40, 0.3, 0.2); } } else if (this.gap('chain', 0.15)) { if (e.s.endsWith('heal')) this.tone('sine', 660, 990, 0.2, 0.06); else this.tone('triangle', 1400, 700, 0.14, 0.06); } break;
      case 'heal': if (e.s === 'hearth') this.play('revive'); else if (e.n > 20 && this.gap('heal', 0.2)) this.tune([12, 19], 0.06, 0.1); break;
      case 'fall': this.play('hurt', 1, 0.1); if (this.gap('fallen', 0.5)) this.tune([3, -2], 0.12, 0.12); break;
      case 'slain': this.play(['wolf', 'dire', 'frostwolf', 'boar'].includes(e.s) ? 'die-beast' : ['hollow', 'revenant', 'shade', 'wisp', 'ashen'].includes(e.s) ? 'die-bones' : ['spider', 'spitter', 'bogling'].includes(e.s) ? 'die-crawler' : e.s === 'yeti' ? 'die-big' : 'die-man', 0.8, 0.12); break;
      case 'bossDown': this.play('die-big'); this.play('chapter'); break;
      case 'bite': this.play('slam', 0.8, 0.15); this.tone('sawtooth', 200, 60, 0.3, 0.14); break;
      case 'lash': if (this.gap('lash', 0.4)) this.hiss(900, 300, 0.12, 0.12); break;
      case 'dash': this.hiss(600, 2600, 0.12, 0.16); break; case 'leap': this.play('skill-leap', 0.7); break; case 'charge': this.play('slam', 0.5, 0.15); break;
      case 'stun': if (this.gap('stun', 0.3)) this.tune([19, 14], 0.07, 0.1); break;
      case 'howl': case 'boss': this.play('boss', e.k === 'boss' ? 1 : 0.5, 0.6); break; case 'raise': this.play('way', 0.5, 0.4); break;
      case 'smash': this.play('gather-wood', 1, 0.08); this.hiss(500, 100, 0.3, 0.25); break; case 'wallHit': this.play('gather-wood', 0.45, 0.12); break;
      case 'bell': this.tune([24, 24], 0.3, 0.3); this.tone('sine', 880, 870, 1.2, 0.2); break; case 'spikes': this.play('gather-stone', 0.3, 0.2); break;
      case 'place': this.play(byKind[e.s]?.sort === 'work' ? 'gather-wood' : 'pickup'); break; case 'rank': this.play('level', 0.8); break; case 'move': case 'pickup': this.play('pickup', 0.8); break;
      case 'call': this.play(({ rally: 'raid', getup: 'revive', kindling: 'burst', barter: 'coin', howl: 'die-beast', supplies: 'loot' } as Record<string, string>)[e.s] ?? 'skill-whirl', 0.6); break;
      case 'power': this.play('raid'); this.play('skill-leap'); break; case 'fuse': this.play('travel'); this.play('level'); break; case 'unfuse': this.play('skill-whirl'); break;
      case 'coin': this.play('coin', 0.8, 0.12); break; case 'draw': this.ui('drop'); break; case 'ember': if (this.gap('ember', 0.2)) this.tone('sine', 520, 780, 0.14, 0.07); break;
      case 'dusk': this.play('night'); break; case 'dawn': this.play('dawn'); break; case 'late': this.play('down', 0.7); break;
      case 'pick': this.play('loot'); break; case 'buy': this.play('coin'); this.play('loot', 0.6); break; case 'revive': this.play('revive'); break;
      case 'won': this.play('done'); break; case 'lost': this.play('fail'); break;
    }
  }
  private gap(name: string, s: number) { const t = this.ctx!.currentTime; if (t - (this.last[name] ?? -9) < s) return false; this.last[name] = t; return true; }
}
