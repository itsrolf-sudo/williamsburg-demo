# Williamsburg After the Rain

An explorable Three.js streetscape with animated characters, traffic signals, wet-road reflections and golden-hour lighting.

## Run locally

From the repository root, run:

```sh
npm ci
npm run build
python3 -m http.server 8000 --directory build
```

Open http://localhost:8000 in a WebGL 2 browser. The Controls menu lists movement, camera and graphics settings.

The editable scene lives in `src/`. The `assets/` directory includes the runtime character models, compressed geometry, textures and decoders. Asset credits and third-party notices are in `Notices/`. Additional production scripts in `tools/` document the authoring process and may require intermediate files or separate tools. The normal build uses the included runtime assets directly.
