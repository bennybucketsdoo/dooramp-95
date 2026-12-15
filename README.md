# Dooramp ’95

Two teams of two, one in-ground trampoline, one towel-marked triangle. A local 640 × 480 sports game built with TypeScript, Canvas and synthesized sound.

## Run locally

Use Node.js 22.18 or later and npm. Run `npm ci` and then `npm run dev`. Open the local URL Vite reports.

Run `npm run build` to generate **Release/Dooramp 95.html**. Double-click the file in Chrome or Edge. All game code and assets are embedded, so it runs offline without a web server. The supplied DOS reference material stays outside the repository and build.

## First possession

1. Hold **L** to jump, then release at the top. This opening shot decides first possession.
2. Tap **Space** to enter, or **K** to pass in. Use **WASD** for screen-relative movement.
3. Hold **J** to toss the ball before landing and regain it on the next bounce. Hold **I** to send the ball to the mat and pop it up as it falls.
4. On **LIVE**, release **I**. Use **L** for one point, tap **I** for a drop-kick worth two, or press **K** and hold **I** during the pass for a clean three-point header.
5. Use **R** for replay, **H** for training cues and **Esc** to pause.

## Verification

- `npm run check` checks TypeScript.
- `npm test` runs deterministic referee, simulation, rendering, practice, sound and control fixtures.
- `node tools/cpu-sim.mjs --mode=league --seed=1995 --verify` compares repeated seeded matches. Set `--mode=classic` for first-to-seven play.

Read the [rule coverage and interpretations](docs/rules.md), [court physics](docs/physics.md) and [cover art notes](docs/title-art.md).
