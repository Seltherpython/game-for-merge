# Island of Naila

A mobile-first open-world survival RPG built with Babylon.js and Vite.

A castaway is stranded on an island, salvages crates from his shipwreck, and finds Naila,
another survivor. Together they make camp, light the lanterns of a cursed village, and fight
the wraiths that still haunt it.

## Run

```bash
npm install
npm run dev        # http://localhost:5173 (phones on the same network can open it too)
npm run typecheck
npm run build      # typecheck + production bundle in dist/
```

## Controls

- Desktop: WASD / arrows to move, drag to orbit, E to use, Space to strike.
- Touch: joystick (bottom left), USE and STRIKE buttons, drag the scene to orbit.

## Structure

- `src/main.ts` scene assembly, input, camera, loop
- `src/world/` terrain, environment (sky, lights, post-process), water, props, weather, fracture
- `src/game/` characters with two-bone IK, wraiths, quest state
- `src/core/` noise, IK, Voronoi helpers
- `build-drive/` design briefs from the Google Drive BUILD set (reference only)
