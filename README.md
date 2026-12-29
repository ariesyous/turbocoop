# Emberwick Nights

A village, a fire, and fifteen nights to keep it lit. A free deck-building game for the browser, somewhere between tower defense and an auto battler. Build by day with no clock running, then watch your village fight by night and step in when it counts.

It is set in Emberwick, with three guests from Port Meridian who turn up now and then.

## How a run goes

1. **Day.** You draw five cards and spend embers to play them on the map around the hearth. The orange arrows show the way tonight's monsters will walk, and the panel on the right shows who is coming.
2. **Night.** Everybody fights on their own. You keep the cards and embers you held back, one more ember comes in every 11 seconds, and your warden has a power to use once a night. Pause whenever you like, or run it at double or triple speed.
3. **Dawn.** Pick one of three cards, spend coins if the trader is in, then choose what comes next. Harder nights pay better.

Bosses come on nights 5, 10 and 15. If the hearth goes out, the run is over. A run takes about half an hour, and it is saved as you go.

## The cards

- **Folk** stand where you put them and fight what comes near. Each can only keep so many monsters busy at once, shown by the blue shield on the card, and the rest walk on to the fire. Wolves and spiders slip past anybody who is busy with something else.
- **Works** are walls, towers and traps. Monsters walk round a wall if it is not far, and break through if it is. They never get stuck.
- **Calls** happen once: a firebomb, a heal, a storm.

Play a card onto its match to combine them into a stronger one, up to rank three. Cards in your hand that have a match on the map say so. By day you can also drop a card on one of your folk to swap them, or drag somebody down to your cards to take them back. To lose a card for good, part with it at the trader, who comes after every third night. Folk who fall go back to your discard pile, so you lose time and not the card. Two or four different folk of the same kind form a **bond** and make each other better. Charms change the rules for the rest of the run.

There are 51 cards, 20 charms, 7 bonds, 16 kinds of monster and 8 bosses. Nights 1 to 5 are in the Valley. After that comes the Thornwood, Mirefen or Frostreach, and last the Cinder Waste or the Barrowlands.

**Guests.** Quickstep, Tonnage and Plumbline are rare and strong. Two of them side by side can fuse into **Freight Train** once a night.

**Wardens.** Captain Harrow has walls and guards. Old Maren has wolves and herbs. Red Kestrel has hired knives and a full purse. Each has a deck and a power of their own.

## With a friend

Choose **With a friend** on the title screen. One of you gets a five-letter code, or a link, and sends it to the other.

You share one hearth and one map. Each of you has your own warden, deck, embers and coins, and room for a few less folk than you would have alone, while the nights are bigger. Your friend's folk have violet rings. They count for your bonds, and you can play a card onto theirs to make it stronger. The night starts when you are both ready, either of you can pause it, and it goes at the slower of the two speeds you chose. At dawn you each pick your own cards, and have to agree on what comes next.

If one of you leaves or loses the connection, a bot plays their hand. **Carry on** on the same screen, or the same code, brings them back, and it does not matter which of you started the game.

The two browsers talk to each other directly. PeerJS's free service introduces them, and each of you can then see the other's internet address. Some office and mobile networks do not allow this.

## Renown

Every run earns renown, win or lose. It brings new wardens and new cards to find, and it never makes you stronger. There are four difficulties: Gentle, Standard, Hard and Brutal.

**Run codes.** Ten letters bring somebody else the very same run: the same map, the same offers and the same nights. You find yours in the menu and at the end of a run.

## Controls

| | Mouse and keyboard | Touch |
|---|---|---|
| Play a card | Drag it to the map, or click it and then a spot. `1` to `9` picks one up | The same |
| Turn a wall or trap | `R` or the wheel while holding it | The turn button |
| Move somebody (by day) | Drag them, or click them and then a spot | The same |
| Take somebody back (by day) | Drag them down to your cards, or point at them and press `X` | Drag them down |
| Look around | Drag the ground, or `W` `A` `S` `D` | Drag |
| Zoom and turn the map | Wheel, right drag, or `Q` and `E` | Two fingers |
| Light the night, or pause | `Space` | The buttons |
| Warden's power, fuse | `F`, `G` | The buttons |
| Menu | `Esc` | The button |

Hover over anything, or hold a finger on it, to read what it does.

The game needs a browser with 3D graphics (WebGL). If it says there are none, try Firefox, turn on graphics acceleration in the browser's settings, or, on a virtual machine, 3D acceleration in the machine's settings.

## Running it

```
npm install
npm run dev
```

`npm test` runs the tests, `npm run sweep` has bots play whole runs to see how hard it is, and `npm run build` makes the finished site in `dist/`.

Pushing to `main` tests, builds and publishes the game. This needs one setting: in the repository, under Settings, Pages, set the source to **GitHub Actions**.

[AGENTS.md](AGENTS.md) explains how the code fits together.
