# Desktop cinema

The [experience specification](../../../../docs/3d-cinema.md) covers controls and defaults. The [room protocol](../../../../docs/cinema-contract.md) covers command validation, clock ownership and the lifetime of a venue.

## Run locally

Start the existing Node API against a disposable PostgreSQL database using the service's local setup. From `clients/web`, run `npm ci` and `npm run dev`. The development proxy uses the local API at port 8081 by default. Launch a party on a desktop browser with WebGL 2 and select **3D**. Press **C** for the menu. A second browser profile can join through the usual party invitation. The two-minute countdown uses the real server clock.

Three.js and Rapier are imported only after entry. The existing player remains mounted for Classic, the projected screen and Focus. Projection positions that player behind a perspective opening in the scene. The player decodes media once, including supported subtitle layers. A missing graphics context or an unavailable optional bundle returns to Classic.

## Rebuild the models

The runtime model is `src/cinema/assets/miniatures.glb`. Its source is `scripts/cinema/build.py`. Use a **fresh background process** with Blender 4.5 from the web client directory. The script starts from an empty scene and writes the GLB directly.

```sh
blender --background --factory-startup --python scripts/cinema/build.py
```

The Python module distribution of Blender 4.5 also works in a fresh interpreter. Geometry, tint channels and named nodes are authored locally. The script uses a fixed random seed and orders complete triangle triples within each opaque mesh. This keeps identical exports byte-stable without changing winding or vertex attributes. The location and node names are used by `src/cinema/graphics.ts`. Import the GLB through Vite so changes get a content-derived URL. Keep generated application bundles out of source control.

## Verification

Run the following commands from `clients/web`. Use locally generated fixture media, synthetic participants and a disposable service. Leave telemetry keys and release-upload credentials unset. Browser captures require separate permission.

```sh
npm test
npm run build
WATCHPARTY_CINEMA_E2E=1 npm run test:e2e -- e2e/cinema-live.spec.ts
```

`CHROME_PATH` selects an installed Chromium executable. `MESH_BASE_URL` selects a running local client. The tests exercise physical movement using actual keyboard input and observe public room packets. Two cases run the entire 120-second countdown. The direct video URL is intercepted in the browser and served with byte ranges from the local synthetic fixture. The remaining test denies WebGL during active Classic playback and checks player identity, room membership and controls.

Run the service checks from `backend/watchparty` with the local test database configured.

```sh
npm run build
npm run test:backend
npm run test:integration
```

The backend suite covers the authoritative simulation, duplicate purchases, admission, clock anchoring, recovery and room isolation. The integration test joins eight authenticated sockets to one venue. For audio and rendering checks, use hardware acceleration, two independent browser contexts and fake microphones. Verify that proximity falls off behind the doors, Focus restores normal conversation and returning to Classic removes cinema listeners. Software-rendered WebGL can compete with software video decoding for CPU time.
