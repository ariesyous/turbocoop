<p align="center">
  <a href="https://ariesyous.github.io/turbocoop/"><img src="docs/banner.jpg" alt="Emberwick Nights: villagers and an old golem hold a giant spider away from the hearth"></a>
</p>

<p align="center">
  <a href="https://ariesyous.github.io/turbocoop/"><img src="docs/play.png" width="180" alt="Play now"></a><br>
  <b><a href="https://ariesyous.github.io/turbocoop/">ariesyous.github.io/turbocoop</a></b><br>
  Free, in your browser, nothing to install. Alone or with a friend.
</p>

A village, a fire, and fifteen nights to keep it lit. **Emberwick Nights** is a deck-building game somewhere between tower defense and an auto battler. Build by day with no clock running, then watch your village fight by night and step in when it counts.

## How a run goes

<p align="center">
  <a href="docs/day.jpg"><img src="docs/day.jpg" width="32%" alt="By day: four villagers around the hearth, two more on the bench, orange arrows showing the roads, and cards in hand"></a>
  <a href="docs/night.jpg"><img src="docs/night.jpg" width="32%" alt="By night: the village fights around the fire in the snow"></a>
  <a href="docs/dawn.jpg"><img src="docs/dawn.jpg" width="32%" alt="At dawn: three cards to pick from"></a>
</p>

1. **Day.** You draw five cards and spend embers to play them on the map around the hearth. The orange arrows show the way tonight's monsters will walk, and the panel on the right shows who is coming.
2. **Night.** Everybody fights on their own. You keep the cards and embers you held back, one more ember comes in every 11 seconds, and your warden has a power to use once a night. Pause whenever you like, or run it at double or triple speed.
3. **Dawn.** Pick one of three cards, spend coins if the trader is in, then choose what comes next. Harder nights pay better.

Bosses come on nights 5, 10 and 15. If the hearth goes out, the run is over. A run takes about half an hour, and it is saved as you go.

## The cards

<p align="center"><img src="docs/cards.png" width="760" alt="Five cards: Village Guard, Lookout, Quickstep, Stone Wall and Firebomb"></p>

- **Folk** stand where you put them and fight what comes near. Each can only keep so many monsters busy at once, shown by the blue shield on the card, and the rest walk on to the fire. Wolves and spiders slip past anybody who is busy with something else.
- **Works** are walls, towers and traps. Monsters walk round a wall if it is not far, and break through if it is. They never get stuck.
- **Calls** happen once: a firebomb, a heal, a storm.

What you can do with them:

- **Combine.** Play a card onto its match to make one stronger card, up to rank three. Cards in your hand say so when they have a match.
- **Bench.** By day, drag folk you cannot use yet to one of the three places beside the village. They wait there for free, for as long as you like, and combine there too.
- **Trade in a spare.** Once you have a card at rank three, drop any further copy on it. The copy leaves your deck for good, and you get a few coins.
- **Swap.** By day, drop a card on one of your folk to replace them, or drag somebody down to your cards to take them back.
- **Bond.** Two or four different folk of the same kind make each other better.
- **Part with one.** The trader, who comes after every third night, takes a card out of your deck for good, for a few coins. Folk who fall only go to your discard pile, so you lose time and not the card.

There are 51 cards, 7 bonds, 16 kinds of monster and 8 bosses, and 20 charms that change the rules for the rest of a run. Nights 1 to 5 are in the Valley. After that comes the Thornwood, Mirefen or Frostreach, and last the Cinder Waste or the Barrowlands.

## With a friend

<p align="center"><img src="docs/friend.jpg" width="760" alt="Two players hold off the Hollow King together. The friend's folk have violet rings"></p>

Choose **With a friend** on the title screen. One of you gets a five-letter code, or a link, and sends it to the other. You share one hearth and one map, and each of you has your own warden, deck, embers and coins.

The night starts when you are both ready. At dawn you each pick your own cards, and have to agree on what comes next.

<details>
<summary><b>More about playing together</b></summary>
<br>

- You each have room for a few less folk than you would have alone, and the nights are bigger.
- Your friend's folk have violet rings. They count for your bonds, and you can play a card onto theirs to make it stronger.
- Either of you can pause the night, and it goes at the slower of the two speeds you chose.
- If one of you leaves or loses the connection, a bot plays their hand. **Carry on** on the same screen, or the same code, brings them back, and it does not matter which of you started the game.
- The two browsers talk to each other directly. PeerJS's free service introduces them, and each of you can then see the other's internet address. Some office and mobile networks do not allow this.

</details>

## Good to know

- **Three wardens.** Captain Harrow has walls and guards. Old Maren has wolves and herbs. Red Kestrel has hired knives and a full purse. Each has a deck and a power of their own.
- **Three guests.** Quickstep, Tonnage and Plumbline from Port Meridian are rare and strong. Two of them side by side can fuse into **Freight Train** once a night.
- **Four difficulties.** Gentle, Standard, Hard and Brutal.
- **Renown.** Every run earns some, win or lose. It brings new wardens and new cards to find, and it never makes you stronger.
- **Run codes.** Ten letters bring somebody else the very same run: the same map, the same offers and the same nights. You find yours in the menu and at the end of a run.

## Controls

| | Mouse and keyboard | Touch |
|---|---|---|
| Play a card | Drag it to the map, or click it and then a spot. `1` to `9` picks one up | The same |
| Turn a wall or trap | `R` or the wheel while holding it | The turn button |
| Move somebody (by day) | Drag them, or click them and then a spot | The same |
| Take somebody back (by day) | Drag them down to your cards, or point at them and press `X` | Drag them down |
| Put somebody on the bench (by day) | Drag them there, or press `B` | Drag them there |
| Look around | Drag the ground, or `W` `A` `S` `D` | Drag |
| Zoom and turn the map | Wheel, right drag, or `Q` and `E` | Two fingers |
| Light the night, or pause | `Space` | The buttons |
| Warden's power, fuse | `F`, `G` | The buttons |
| Menu | `Esc` | The button |

Hover over anything, or hold a finger on it, to read what it does.

<details>
<summary><b>It says there are no 3D graphics</b></summary>
<br>

The game needs a browser with 3D graphics (WebGL). Try Firefox, turn on graphics acceleration in the browser's settings, or, on a virtual machine, 3D acceleration in the machine's settings.

</details>

## For developers

TypeScript, [Babylon.js](https://www.babylonjs.com/) and [Vite](https://vite.dev/), with no server behind it.

```
npm install
npm run dev
```

`npm test` runs the tests, `npm run sweep` has bots play whole runs to see how hard it is, and `npm run build` makes the finished site in `dist/`.

Pushing to `main` tests, builds and publishes the game. This needs one setting: in the repository, under Settings, Pages, set the source to **GitHub Actions**.

[AGENTS.md](AGENTS.md) explains how the code fits together.
