import { botMove } from '../src/sim/bot';
import { act } from '../src/sim/orders';
import { type Command, type World } from '../src/sim/types';
import { createWorld, type Setup, step } from '../src/sim/world';

export interface Played { w: World; steps: number; log: string[]; picked: string[]; longest: number }
/** Let the bot play until the run is over, or until `stop` says so. */
export function playRun(o: Setup, stop: (w: World) => boolean = () => false, move: (w: World, seat: number) => Command | null = botMove): Played {
  const w = createWorld(o), log: string[] = [], picked: string[] = []; let steps = 0, stuck = 0, hearth = w.sides[0].hearth, longest = 0;
  while (w.phase !== 'over' && !stop(w)) {
    const was = w.phase; let quiet = true;
    for (let i = 0; i < w.seats.length; i++) {
      const cmd = move(w, i); if (!cmd) continue; quiet = false;
      const t = w.seats[i].todo[0]; if (cmd.c === 'pick' && t?.k === 'card' && cmd.n >= 0) picked.push(t.cards[cmd.n].k); if (!act(w, i, cmd) && ++stuck > 50) throw new Error(`The bot keeps trying ${JSON.stringify(cmd)} on night ${w.night}`);
    }
    if (quiet && w.phase !== 'night' && ++stuck > 50) throw new Error(`Everybody is waiting for everybody else on night ${w.night}`);
    if (w.phase === 'night') { step(w); steps++; if (w.sides[0].t > 400) throw new Error(`Night ${w.night} never ends`); longest = Math.max(longest, w.sides[0].t); }
    if (was === 'night' && w.phase !== 'night') { const s = w.sides[0]; log.push(`${w.night}:${s.threat.land}${s.threat.twist ? '/' + s.threat.twist : ''}${s.threat.boss ? '/' + s.threat.boss : ''} ${Math.round(s.t)}s hearth ${hearth}>${s.hearth} fell ${s.fallen.length}`); hearth = s.hearth; }
  }
  return { w, steps, log, picked, longest };
}
