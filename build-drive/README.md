# Drive reference: `BUILD` folder

Source: Google Drive folder **BUILD** (id `1_vnFL4gJhSHaV1bHBRoOHs1ReU9ISX0v`), inside **Build**.
Contents: `Index.html` (a gallery of 1,103 Claude Code plugins, with licences; a "Start-here.html" guide is linked), `README.txt`, and 30 `build-*` plugin folders.

## How it works (from README.txt)
Each `build-*` folder is a Claude Code plugin with `.claude-plugin/plugin.json` and one skill at `skills/prototype/SKILL.md`.
Usage from the README: `claude --plugin-dir ./build-surf`, then run `/build-surf:prototype`.
The skills are original instruction sets. They are design briefs, not game code. The examples are inspiration and may need custom assets.

## What each brief asks for
Every brief uses the same four steps: new project folder, minimal version first, run and verify, deliver source plus a six-second capture.
The unique part of each brief is its scene and mechanic. The table below lists them.

| Folder | Brief | Core mechanic |
|---|---|---|
| build-surf | This wave is code. You can surf it. | Steer a board on a curling wave; score time inside the barrel |
| build-reality | Grab the skyline. Bend the city. | Draggable skyline landmarks with reflections and undo |
| build-paint | Paint a landscape in time with music. | Canvas washes and strokes that reveal on note boundaries |
| build-math | One equation. A field of motion. | Grid of spheres driven by phase-offset waves |
| build-iron | A giant walks out of the harbour. | Articulated walking machine, layered silhouettes, footstep reflections |
| build-robot | A robot wakes up in an observatory. | Telescope robot, mechanical iris tracking a star |
| build-inside | The game is inside another game. | Camera transitions through a monitor into a mini game |
| build-ice | A ship cuts through a frozen ocean. | Ship pushes polygonal ice floes with collision impulses |
| build-storm | A meteor hits the sea. Watch the horizon. | Stylised meteor impact with trail, flash and ring plume |
| build-gravity | 500 km/h. No wheels. | Anti-gravity racer on a spline with wall banking and boosts |
| build-shipyard | Sails up. Fog in. A whole fleet at sea. | Sailing fleet, cloth driven by wind, fog reveal |
| build-harbour | The dock is flooded. Get the boat out. | Steerable boat on layered waves, foam wake, docking challenge |
| build-dig | This excavator runs in one HTML file. | Hinged excavator arm, dig and dump |
| build-dive | One diver. Three different builds. | Blender deep-sea suit, turntable of blockout/shaded/textured |
| build-mask | Turn a sketch into a museum piece. | Beaked mask from primitives, leather stitching, studio light |
| build-pilot | A pilot built piece by piece. | Blender aviator model, exploded view assembly |
| build-helm | How much detail fits on one helmet? | Fantasy helmet, grey vs textured lighting comparison |
| build-shoe | A trainer knits itself from one thread. | Blender shoe, animated knitting spline, product orbit |
| build-watch | Go inside a watch. There’s a world in it. | Watch dial zoom into a gear city, one camera move |
| build-car | Four photos became a 3D car. | Photos to Blender geometry, wireframe to lit model |
| build-burst | Pop a water balloon. Freeze the splash. | Balloon puncture, retraction, slow-motion impact |
| build-pour | This syrup is code. So is the steam. | Liquid pour with collider stack and amber translucency |
| build-forest | Fly into a forest. Keep going to atoms. | Three-scale camera zoom from tree to cells |
| build-rally | Drive through rain inside a browser. | Rainy driving, wet road, wipers that erase droplets |
| build-ship | The ocean moves. So does the ship. | Ship pitch and roll sampled from wave height |
| build-ink | Race through a Japanese woodblock print. | Three-lane woodblock racer with timed gates and Web Audio engine |
| build-planet | Zoom into this planet. People live there. | City on a sphere, buildings on normals, pedestrians, night cycle |
| build-pencil | This pencil drawing is a racing game. | Pencil-hatched circuit racer with rival and lap timer |
| build-city | 148 MILLION tokens. One city. | Neon street in Blender, modular shopfronts, puddles |
| build-flight | Watch the runway drop away. | Night takeoff, runway perspective, pilot to chase camera |

## Extra skills found in Drive (outside BUILD)
- `extra-skills/in-this-town` (Drive `1V-HTRwzcSqM5LDh83ZCKhH1qFMge5jWW`)
- `extra-skills/stream-clips` (Drive `1D3Cw_XFq7Iq7FyQZzwyfo3oD2AOgcDoA`)
- `extra-skills/gta-clipper-skill` (Drive `1v2g6XFNCBx8DWeC_RH4mLupmK6lI3W1g`)
- `extra-skills/faceless-shorts` (Drive `1k-WZS-urgKQX4VytTmHmx7nETTjVd592`)
- `extra-skills/bomvo-master` (Drive `1d_ZZhdHHWrTTtvqt1BvtLYAwevpxPN1E`)

Only the frontmatter and a short note are in the repo for these five. Their full text is larger, and it can be copied in verbatim on request.

## Notes
- `plugin.json` is included only for build-surf. The other 29 were not downloaded.
- The skill briefs were read through the Drive connector. The original `.claude-plugin` manifests for the other 29 builds were not fetched.
- Licence: `Index.html` says to review each plugin's licence and permissions before installing third-party code.
