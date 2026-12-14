# When the Mountain Calls — Nine Regions, One Pack, No Free Steps

[![make.fun competition](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/linjiangyu52-coder/when-mountain-calls-p192/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/linjiangyu52-coder/when-mountain-calls-p192/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

An original desktop-browser ASCII roguelike for the make.fun bounty
[When the Mountain Calls: The ASCII Roguelike](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890).

One adventurer (`@`) crosses a seeded mountain pass of nine connected regions,
one keyboard turn at a time. Each seed sets one quest — recover the Sun Relic,
break the pass curse, or drive out the curse hound — and a true cairn clue
names where the gear that answers the pass actually lies.

The decisions come from the pack and the encounter:

- **Six pack slots, real weight.** Crampons answer icefalls, rope answers
  chasms, a lantern reveals shadow-foes, salt unmakes curse-foes, the bell
  stuns, rations heal *or* bait. A full pack forces a swap decision, and a
  heavy pack drains stamina every region. The relic itself takes a slot home.
- **Every foe telegraphs its intent.** Wolves lunge, goats charge in a line,
  lynxes pounce diagonally, marmots steal rations, wraiths drain, the rime
  giant swings then recovers. The encounter panel prices strike / shove /
  throw / bait / brace against that known intent before you move.
- **The pass changes on the way back.** Meltwater floods the low tiles,
  rockfall seals a shortcut, fresh foes hunt the return path, and the wind
  rises. Death ends the run, and the run reports its outcome.

Art: original ASCII glyphs drawn for this game; no external asset pack used.
Libraries: none.

## Play

Serve `game/` with any static server and open it in a desktop browser, e.g.
`python3 -m http.server --directory game`. Add `?seed=<text>` for a chosen
pass, or `?shot=quest|encounter|gear|return` for the staged scenes.

Controls: WASD / arrows / vi keys move (bump to strike), `F` shove, `T` throw
stone, `B` bait, `.` brace/wait, `G` take, `X` drop, `1`-`6` use gear,
`R` new seed after a run ends.

## Layout

- `game/` — the game as static files (`index.html` + ES modules in `src/`:
  `rng`, `gear`, `foes`, `world`, `engine`, `render`, `shots`, `main`)
- `main.ts` — hand-in program: copies `game/` and `screenshots/` to `/output`
  and writes `dossier.json` with the vendored make.fun library
- `screenshots/` — four staged scenes: quest, encounter, gear swap, changed return
- `tools/` — scene dump + screenshot renderer used to produce `screenshots/`
