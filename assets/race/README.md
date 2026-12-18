# APEX // Night Circuit

Open `/race` in the existing Next.js app. The storefront and its deployment settings are unchanged. The race runs in WebGL 2, with no login or backend dependencies.

- Two timed laps against a pace rival. The pace car does not collide with the player.
- Keyboard: WASD/arrows, Space for handbrake, P/Esc to pause, R to recover (+2 s), C to change camera. Touch controls are available on phones.
- Personal best is stored in the browser. Leaving the road reduces grip/speed, outer barriers limit shortcuts, and moving backward does not count as a lap.

`build-apex.py` is the asset-generation source executed in Blender on ROG via the Blender MCP add-on. It creates a separate Blender scene, leaves the original scene active, and exports the glTF model used by the game. The asset contains procedural meshes, lights represented by emissive materials, and no external files.
