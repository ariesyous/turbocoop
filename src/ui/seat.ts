/** Which seat the person at this screen is in. The simulation treats every seat alike, so only the interface needs to know. */
import type { Seat, Side, World } from '../sim/types';

let seat = 0;
export const mySeat = () => seat;
export const sitAt = (n: number) => { seat = n; };
export const myself = (w: World): Seat => w.seats[seat] ?? w.seats[0];
export const mySide = (w: World): Side => w.sides[myself(w).side];
/** The other player around the same hearth, if there is one. */
export const myFriend = (w: World): Seat | undefined => (w.mode === 'coop' ? w.seats[1 - seat] : undefined);
export const friendName = (w: World) => myFriend(w)?.name || 'Your friend';
