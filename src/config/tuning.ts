/** The balance numbers. Metres, seconds and hit points. Card and monster figures sit beside their descriptions instead. */
export const T = {
  /** Embers to spend each day. */
  embers: (night: number) => 3 + Math.floor(night / 3),
  emberCap: 12,
  /** During the night one more ember comes in every so many seconds. */
  trickle: 11,
  hand: 5,
  /** How many folk can stand at once. */
  limit: (night: number) => 4 + Math.floor(night / 3),
  hearth: 60,
  /** How the hearth itself lashes out at what comes near. */
  lash: { reach: 4.4, damage: 7, every: 1 },
  /** What each rank does to health and damage. */
  rank: [1, 1.7, 2.7],
  /** Monsters walk this many steps round a wall before they would rather break it. */
  wallCost: 5,
  /** Size of a night, in threat points, before twists and difficulty. */
  budget: (night: number) => 9 + night * 5.2 + night * night * 0.62,
  /** How much tougher the same monster is later on. */
  growHp: (night: number) => 1 + 0.05 * (night - 1),
  growDmg: (night: number) => 1 + 0.035 * (night - 1),
  /** Once a night has gone on this long, the dark thickens and everything in it speeds up. */
  late: 80,
  /** Monsters come on over this many seconds. */
  rush: (night: number) => 15 + Math.min(12, night),
  coins: { start: 4, dawn: 3, perCost: 0.16 },
  price: { card: [5, 8, 12, 16], charm: 14, drop: 4, rank: 9 },
  /** A trader stops by after every third night. */
  trader: 3,
  bossHeal: 15,
};
