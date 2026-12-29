# Emberwick Nights: notes for coding agents

A deck-building village defense game for the browser, for one player or two, in TypeScript with Babylon.js and Vite. There is no server: two browsers find each other through PeerJS and then talk directly. [README.md](README.md) explains the game itself. This file covers what you need to change it safely.

## Commands

```
npm install
npm run dev          # play locally
npm run typecheck    # about a second
npm test             # everything, about 10 seconds
npm run build        # type check, then build to dist/
npm run sweep        # bots play whole runs and count who wins, about 10 seconds
```

`npm run sweep -- "gentle standard" 40 "captain witch" 18 log` picks the difficulties, seeds per pairing, wardens and number of unlocked cards, and `log` prints every night. `"captain+witch"` is two players together.

Run `npm test` and `npm run build` before calling a change finished. There is no linter or formatter.

**Pushing to `main` publishes the game.** GitHub Actions tests, builds and deploys it to GitHub Pages.

## Layout

| Path | What it holds |
|---|---|
| `src/main.ts` | Entry point: which screen is up, the frame loop, keys, and what each button does |
| `src/meta.ts` | Saves, settings and unlocks, in `localStorage` |
| `src/config/tuning.ts` | `T`: embers, night size, prices and other balance numbers |
| `src/sim/` | The whole game, with no graphics, sound or browser APIs |
| `src/sim/world.ts` | `createWorld`, `dusk`, and `step`, which runs a night 20 times a second |
| `src/sim/orders.ts` | `why`, `can` and `act`: the only way a player changes anything |
| `src/sim/types.ts` | `World`, `Command`, `Ev`, and every entity |
| `src/sim/cards.ts`, `foes.ts`, `charms.ts`, `wardens.ts`, `lands.ts` | Tables of content, with figures and texts side by side |
| `src/sim/bodies.ts`, `works.ts`, `calls.ts`, `bosses.ts`, `guests.ts` | What folk, monsters, buildings, calls and bosses do |
| `src/sim/threats.ts`, `dawn.ts` | What a night brings, and what the morning offers |
| `src/sim/bot.ts` | Plays full runs for the tests, the sweep and the village behind the title |
| `src/net/coop.ts` | `Host` and `Guest`: two browsers going through the same run |
| `src/net/party.ts`, `peer.ts` | Codes, the lobby, dropping out and coming back; and the PeerJS line itself |
| `src/ui/seat.ts` | Which seat this screen belongs to |
| `src/render/`, `src/ui/`, `src/audio/` | Draw, describe and play what the simulation did |

## Rules that are easy to break

### The simulation must be deterministic

Co-op runs the same simulation in both browsers and sends only commands, so the same world and commands must always give the same result.

- `src/sim` may only use `+ - * /`, `Math.sqrt`, `imul`, `round`, `floor`, `ceil`, `abs`, `min` and `max`. Browsers can differ in the last digit of `Math.sin` and the like. A test looks for this.
- Never use `Math.random`, `Date` or `performance.now` there. Use `nextRandom`, `range`, `roll` and `pick` from `rng.ts`.
- `src/sim` may import from `src/config`, but never from `render`, `ui` or `audio`.
- `World` is saved and will be sent as JSON: plain objects, arrays, strings, booleans and finite numbers only. The `Ctx` made fresh for each step may hold anything.

### The same seed must bring the same run

Offers, threats and the map must not depend on how someone fights. Each such decision draws from its own `stream(seed, WHAT, n)`, not from the world's `rng`, which fighting uses up. A new kind of decision needs its own constant at the end of `rng.ts`.

### Run codes and saves outlive a release

- `LOCKED` in `cards.ts`, `WARDENS` and the stream constants are used by position. Only add to the end.
- A run code has room for 31 locked cards and 8 wardens. Beyond that the format in `code.ts` has to change.
- `savedRun` in `meta.ts` puts aside a run with a card, charm or monster it does not know. If you add a field to `World`, `Side`, `Seat` or `Body`, fill it in there for older saves, or raise `v`. `tests/saves` holds runs saved by released versions, and what some seeds brought. Add to it rather than replacing what is there.
- Give new save fields a default in `meta.ts`.
- Every key in `localStorage` starts with `en.`, because all of the owner's games share one address.

### Seats are players, sides are villages

A seat has a deck, a hand, embers and room for so many folk. A side has a hearth, a map and monsters. Playing alone is one seat on one side, co-op is two seats on one side, and versus would be one seat on each of two sides. Do not write `w.sides[0]` or `w.seats[0]` in `src/sim`; take the seat or side you were given. (Run codes are the one exception: they store a single warden.) The interface uses `mySeat`, `myself` and `mySide` from `ui/seat.ts`.

### A card is always in exactly one place

That is the draw pile, the hand, the discard pile, the map or the bench. `allCards` lists them all, and a test counts them through whole runs. The bench holds folk only, changes only by day, and stays as it is overnight. Combining costs the same there as on the map, so nobody gets to rank 3 for less. Only combining, trading in a spare (`cash`) and the trader (`drop`) take a card out of the deck, and the last two never leave fewer than 5.

### With a friend, a command is only a request

- The host puts every command and every stretch of the night in order and sends that list. Both sides do exactly what is on it. A guest's command happens when it comes back on the list, so nothing in the interface may assume that `command` has already changed the world.
- Every few seconds the host adds a fingerprint of its world. If the guest's differs, the host sends the whole world. That hides a bug instead of fixing it, so tests expect `syncs` to be 0.
- Whatever comes from the other browser goes through `read`, `cleanPlayer`, `cleanCommand` and `why`. Names are escaped with `esc` wherever they are shown.
- Who hosts can change in the middle of a run. A saved run with a friend is `en.coop`, and `en.friend` holds its code and seat.
- Bigger nights for two are set by `T.pair`. For one player nothing in it applies.

### Events must be collected

The simulation reports what happened with `emit`. `step` empties `w.events` when it starts and `act` adds to it, so read the list after every `act` and every `step`. `tell` in `main.ts` passes it on to the view, the HUD and the sound.

### People play an older version than you think

A page left open keeps running what it loaded, sometimes for hours and across several releases. `ui/fresh.ts` looks every few minutes whether the page names another script by now, and offers a refresh. When somebody reports something that was already fixed, compare the version in small print on the title screen and in the menu with the commit on `main` first.

## Adding things

- **A card:** a line in `cards.ts`. `{n}` in the text is filled from `n`, one figure per rank. Folk and works need a model of the same name in `render/models.ts` or `things.ts`, and calls a small one in `render/icons.ts`. Card art is a photograph of the model, taken when the page loads. If it is hard to make out, give it a line in `POSES` in `render/view.ts`. Calls also need a case in `calls.ts`, and the bot in `bot.ts` should know when to play it.
- **A monster or boss:** a line in `foes.ts`, a model, and a land that uses it in `lands.ts`. What a boss does goes in `bosses.ts`.
- **A charm:** a line in `charms.ts`, `has(s, 'name')` where it matters, and an icon.
- **A tip for beginners:** a line in `ui/coach.ts`.

Then run the sweep. For the bot, with 18 cards unlocked, aim for wins of about 95% on Gentle, 75 to 90% on Standard, 35 to 55% on Hard and about 5% on Brutal, alone and in pairs. That is higher than it once was: the bench made the game easier, and the owner wanted to leave it so. Do not make monsters tougher to win that back. It also lists how often runs with each card were won. Few picks make that list noisy, so check with more seeds before changing a card over it. Unlocked cards should add variety, not strength: compare a sweep with 0 unlocked to one with 18.

## Checking it on screen

`window.en` in the browser's console helps to get anywhere quickly:

- `en.begin({ seed: 7, warden: 'captain', hard: 1, pool: 18 })` starts a run
- `en.play(10, 'night')` lets the bot play up to that night
- `en.bot()` lets the bot make one choice for you, also with a friend. `en.link` and `en.party` are the two ends of a shared run
- `en.run` is the world, `en.act(command)` does something, and `en.step(0.05)` moves the clock and draws

The Chromium that tests run in draws without a graphics card and builds every shader at once. A real card builds them in the background, and whatever is drawn before they are ready is left out without an error: the card pictures were once empty for players and fine in every test. `node tests/late.mjs <address>` opens the game with shaders that are ready late, and counts empty pictures. Run it after touching `view.ts`, `materials.ts` or how the pictures are taken.

It also always has 3D graphics. Players may have none, for example on a virtual machine, because Chrome is phasing out its software replacement for websites. `ui/trouble.ts` then says so instead of leaving an empty page, and does the same for anything else that goes wrong before the title is up. It has to stay the first import in `main.ts`. `late.mjs` checks this too.

Text players read is short, plain and a little playful. Comments say why, not what.
