# CHASE 20 • Version 7

Source snapshot at 75c4864d4f97137964e8736e0ab969901e9cd0bb. Keep this folder as your editable copy, including dist. Several original assets live only in dist. Do not clean it before building.

## Put the game on your site

1. In your hosting file manager, create a new empty folder such as public_html/cricket. This keeps the game separate from your existing homepage or WordPress installation.
2. Upload the **contents** of dist into that folder. Alternatively, extract CHASE20-v7-web.zip directly inside that folder. Check that cricket/index.html and cricket/game.js sit together. Keep the filenames and credits unchanged.
3. Open https://your-domain.example/cricket/ to play or https://your-domain.example/cricket/?shots=1 for the three-shot loop. Replace the example domain. The static game needs no database, server-side Node process, API key or ChatGPT connection.
4. If loading stalls, check that the host serves .wasm as application/wasm and .bin as application/octet-stream. Ensure requests for these files return actual files instead of a WordPress page. Clear any CDN or site cache after changing the build.

## Edit and test locally

Use Node.js 24 with npm. Open a terminal in the folder containing package.json and run these commands.

```sh
npm ci
npm run build
npm test
npx --yes serve dist
```

Use the local HTTP address printed by serve. Opening index.html by double-clicking can block asset loading. After edits, rebuild and upload dist again. On a static deployment service, use npm ci && npm run build and select dist for output.

## Inside the project

- main.js and dist/index.html contain match flow, rendering, interface and the replay.
- athlete.js and dist/*.bin handle the player mesh and skinning. See tooling/make_actor.py for the optional mesh generator.
- shots.js, batting.js, captured.js and tracks.json control the stroke selection and motion.
- motion.js, flight.js, timing.js and cpu.ts cover ball physics, fielding, input timing and software rendering.
- DEVELOPMENT.md describes tests and optional offline capture. The export includes the movement data and generator scripts. Original third-party footage, raw MakeHuman inputs and the MediaPipe model are external. They are unnecessary for playing, building or running the tests.
- dist/assets.txt and dist/three-LICENSE.txt contain the asset credits and notices. Review the team names and asset rights before commercial release.
- .openai/hosting.json is retained as the original hosting configuration. It is unnecessary on your own host. Keep the source archive private. Publish only dist.
