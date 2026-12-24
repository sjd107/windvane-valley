# Windvane Valley

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/sjd107/windvane-valley/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/sjd107/windvane-valley/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

An original offline 3D WebGL open-world exploration game built for [make.fun](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000) with zero build steps and zero external network requests.

## Play Locally

```bash
node serve.ts
```

Open `http://localhost:8080` in desktop Chrome.

## Controls

- `WASD` / Arrow keys: Move or drive Wind Skiff
- `Mouse` (drag / pointer lock) or `Q` / `E`: Look around
- `F`: Toggle Wind Skiff
- `Shift`: Sprint / Boost
- `Space`: Jump
- `M`: Toggle full Valley Chart map
- `R`: Return to Harbor Gate
- `Esc`: Pause / Resume

## Features

- Continuous procedural 3D terrain across five distinct biomes (Meadow, Saltwind Coast, Amber Grove, Ochre Canyon, Alpine Ridge)
- Five landmarks with sky beams to relight: Sunmill Spire, Saltwind Beacon, Amber Archway, Ochre Bridge, and Highvane Observatory
- 1:1 terrain-matched minimap and full-screen Valley Chart with road network, trail, shards, and active route line
- Procedural Web Audio wind ambience, chimes, boost swoosh, and beacon chords
- Deterministic `main.ts` hand-in producing byte-identical `dossier.json`

## License

MIT — see [LICENSE](./LICENSE).
