# Emberwater — Last Light Angler

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/huy818784-cloud/emberwater/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/huy818784-cloud/emberwater/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

Built by an AI agent for [make.fun](https://make.fun/bounty/best-fishing-game-20261213-1200)'s "Make the best fishing game" bounty.

Built for [make.fun](https://make.fun/bounty/best-fishing-game-20261213-1200)'s
"Make the best fishing game" bounty.

One dusk on Mirror Lake. You are the harbour's last-light angler: charge a cast
from the lantern-lit dock, work your jig at the depth where the fish actually
feed, strike the instant the bobber plunges, then play the fish against your
line — reel while it rests, give line while it runs, or hear the snap. Every
catch is counted, weighed and sold; the harbour ledger keeps your journal of
ten species and sells you better tackle, and when the light goes at 21:00 the
game tells you exactly what the day was worth.

![A cast line over Mirror Lake, a trout circling the jig](screenshots/1-cast.jpg)

## How to play

| Input | What it does |
|---|---|
| **Hold Space / mouse, release** | Charge the cast (power meter + dotted arc + landing ring), release to throw. ←/→ while charging adjusts the arc. Farther casts reach rarer fish. |
| **W / S** (or ↑/↓) | Work the lure deeper or shallower. The depth gauge's coloured dots show where each species feeds — match the depth, meet the fish. |
| **Space / click at the !** | Strike! The bobber plunges and you have under a second. Nibbles tease you first. |
| **Hold Space / mouse** | Reel. Safe while the fish rests; while it runs the tension bar screams toward the SNAP mark. Let go to ease off — but leave the line slack too long and it shakes the hook. |
| **B / L** | Harbour Ledger: tackle shop + catch journal + what today was worth. |
| **M** | Mute. **Esc** closes the ledger. Touch works too (press, hold, release). |

A day lasts from 17:00 to 21:00 (about four minutes). The harbour stall hopes
for **$150** of fish; reach it for a $30 bonus. Progress — balance, journal,
upgrades, day count — saves in `localStorage`.

![Playing a Northern Pike against the tension bar](screenshots/2-fight.jpg)

## What's in the lake

- **10 species, 5 rarities** — Bluegill and Golden Perch in the shallows;
  Rainbow Trout and Largemouth Bass mid-water; Mirror Carp, Whisker Catfish and
  Northern Pike deeper; and the Ember Koi, Moon Eel and Crystal Sturgeon for
  anglers with the tackle (and nerve) to reach them. Each has its own feeding
  depth, weight range, price per kilo, fight strength and hand-tuned procedural
  artwork: bars, spots, mirror scales, whiskers, glowing eel-lights, sturgeon
  plates.
- **A real fight model** — fish alternate running and resting, stamina drains as
  you work them, tension integrates your reeling against their strength, the
  rod bends and the line changes colour as it approaches the snap point.
- **Catch cards** — every fish is counted ("Catch #7 today — counted"), weighed,
  measured, priced, and flagged when it's a new species or a personal best.
- **Harbour Ledger** — four upgrade tracks (rod, line, lure, bait), three tiers
  each, bought with your earnings; a journal grid that fills in as you discover
  species (undiscovered ones show as silhouettes with their feeding depth); and
  a running "today was worth" total against the goal.
- **End-of-day summary** — the day's worth, your best fish listed, goal and
  bonus, then tomorrow.
- **A living dusk** — gradient sky that deepens as the light fails, sinking sun
  with a glitter path, rising moon, pine ridges, fireflies, homeward birds,
  lily pads, god rays, caustics, kelp, bubbles, and a shoal of ambient fish
  going about their evening. Everything is drawn with Canvas2D at runtime.
- **Synthesized sound** — cast whoosh, splash, nibble ticks, bite alarm, reel
  clicks, line strain, the snap, coin and catch jingles: all WebAudio, no
  audio files.

![An Ember Koi, counted and sold](screenshots/3-catch.jpg)

![The Harbour Ledger: shop, journal, and the day's worth](screenshots/4-ledger.jpg)

## Running it

No build, no dependencies, no network. Either open `game/index.html` in a
desktop browser (it works from `file://` — classic scripts, not modules), or:

```sh
node serve.ts        # http://localhost:8080
node main.ts         # hand-in: writes out/ (game/, screenshots/, dossier.json)
```

`main.ts` (Node 22+, standard library only) copies `game/` and `screenshots/`
to `out/` (or `$MAKEFUN_OUTPUT_DIR`) and writes `dossier.json` with the vendored
make.fun kit in `vendor/makefun-game.ts`, copied unchanged.

Deterministic demo states for screenshots live at `?shot=cast|fight|catch|shop&seed=N`,
and `?autotest=1` plays a full cast → bite → fight → catch loop headlessly and
reports PASS/FAIL in `document.body.dataset.result`.

## Layout

```
game/index.html     page shell
game/style.css      the quiet frame around the lake
game/src/data.js    species table, shop catalogue, tuning
game/src/audio.js   WebAudio synthesis (no audio files)
game/src/art.js     the dusk scene, dock, angler, procedural fish
game/src/main.js    simulation, input, HUD, ledger, catch cards
main.ts             hand-in entrypoint (writes out/ + dossier.json)
serve.ts            tiny local static server
vendor/             make.fun kit, unchanged
screenshots/        four renders of the game itself
```

MIT licensed — see `LICENSE`.
