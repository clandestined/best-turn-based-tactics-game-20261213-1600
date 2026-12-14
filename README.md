# Ashen Banner — Turn-Based Tactics

[![make.fun bounty](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/c/best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/clandestined/best-turn-based-tactics-game-20261213-1600/rank.svg)](https://make.fun/c/best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/clandestined/best-turn-based-tactics-game-20261213-1600/reward.svg)](https://make.fun/c/best-turn-based-tactics-game-20261213-1600)

Five heroes, three maps, one banner that must not fall. **Ashen Banner** is a complete
turn-based tactics campaign that runs offline in desktop Chrome from plain static files —
no build step, no network, no libraries. Entered in the
[make.fun best turn-based tactics game bounty](https://make.fun/c/best-turn-based-tactics-game-20261213-1600).

## Play

```sh
node serve.ts        # then open http://localhost:8080
```

Or serve `game/` with any static file server and open `game/index.html`.

## The game

- **Initiative turn order** by speed, heroes and foes interleaved, always on screen.
- **5 hero classes** with distinct silhouettes and combo abilities: Vanguard (Bulwark
  shields), Archer (Marking Shot: +4 damage from every hit), Pyromancer (Cinder Nova
  blast + Burning, friendly fire), Cleric (Mend + cleanse), Lancer (Skewer pierces
  through; charge momentum after moving 3+ tiles).
- **5 enemy types** with a planning AI that weighs kills, wounded heroes, cover, high
  ground and counterattack danger — and shows an intent chip naming who each foe hunts.
  Brutes knock you into ember cracks, hexers poison, shamans mend, and Warlord Kargath
  cleaves everyone beside him.
- **Terrain that changes the plan**: thornwood and ruins give cover, high ground extends
  range, rivers funnel you to the bridge, ember cracks burn, wayshrines mend heroes, keep walls
  block shots. Flanking grants +12% hit and +2 damage.
- **Honest damage previews** before every strike: hit %, damage range, crit chance,
  cover/flank/high-ground notes, lethality, and the counterattack you will eat. Misses
  explain themselves ("thornwood cover -20%").
- **3-map campaign** (Ember Ford → Thornwood Ambush → The Ashen Keep) with carry-over
  heroes, between-map mending and a +1 ATK banner raise, victory/defeat screens and
  campaign stats.
- Mouse or keyboard (arrows + Enter, A ability, W wait, M mute), synthesized WebAudio
  sound effects, particles, floating combat text and screen shake.

## Layout

- `game/index.html` — the page; loads `game/src/main.js` as an ES module.
- `game/src/` — one job per file: `config`, `maps`, `units`, `rules` (movement, line of
  sight, forecasts), `ai` (enemy planning), `battle` (turn flow and resolution),
  `render-board`, `render-units`, `render-ui`, `effects`, `audio`, `shots`
  (deterministic screenshot scenes), `main` (boot and input).
- `main.ts` — Node 22 hand-in program: copies `game/` and `screenshots/` to `/output`
  and writes `dossier.json` via the vendored `vendor/makefun-game.ts`.
- `screenshots/` — four real renders of the game (cover, ability targeting, boss fight,
  victory), staged deterministically with `?shot=cover|nova|boss|victory&seed=7`.

## License

MIT — see [LICENSE](LICENSE).
