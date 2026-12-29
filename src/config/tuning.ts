/** The balance numbers. Metres, seconds and hit points. Card and monster figures sit beside their descriptions instead. */
export const T = {
  /** Embers to spend each day. */
  embers: (night: number) => 3 + Math.floor(night / 3),
  emberCap: 12,
  /** During the night one more ember comes in every so many seconds. */
  trickle: 11,
  hand: 5,
  /** How many folk can wait on the bench. */
  bench: 3,
  /** How many folk can stand at once. */
  limit: (night: number) => 4 + Math.floor(night / 3),
  /** What changes for two players around one hearth: how many folk each can have, how many times bigger the nights are, and how much tougher that makes a monster or a boss. */
  pair: { limit: (night: number) => 3 + Math.floor(night / 4), crowd: (night: number) => 1.65 + night * 0.055, tough: 1.4, dmg: 1.22, boss: 2.8 },
  hearth: 60,
  /** How the hearth itself lashes out at what comes near. */
  lash: { reach: 4.4, damage: 7, every: 1 },
  /** How many seconds somebody who was hit from out of reach keeps going after whoever did it. */
  minds: 5,
  /** How many hexes away somebody has to be for the rest to come and help them against an archer. */
  helps: 3.4,
  /** What each rank does to health and damage. */
  rank: [1, 1.7, 2.7],
  /** Monsters walk this many steps round a wall before they would rather break it. */
  wallCost: 5,
  /** Size of a night, in threat points, before twists and difficulty. */
  budget: (night: number) => 9 + night * 4.6 + night * night * 0.5 + night * night * night * 0.022,
  /** What share of a night comes on top, down a road of its own. */
  sneaks: 0.26,
  /** How much tougher the same monster is later on. */
  growHp: (night: number) => 1 + 0.05 * (night - 1),
  growDmg: (night: number) => 1 + 0.035 * (night - 1),
  /** Once a night has gone on this long, the dark thickens and everything in it speeds up. */
  late: 80,
  /** Monsters come on over this many seconds. */
  rush: (night: number) => 15 + Math.min(12, night),
  coins: { start: 4, dawn: 3, perCost: 0.1 },
  price: { card: [5, 8, 12, 16], charm: 14, drop: 4, rank: 9, /** What a spare copy brings in, by how rare it is and for each of its ranks. Turning down a card pays 2, so taking one only to trade it in is no better. */ spare: [2, 3, 4, 5] },
  /** A trader stops by after every third night. */
  trader: 3,
  bossHeal: 15,
};
