# Progress Log — HMS Aetheris (Steampunk Spaceship)

## Current State
- **Current Phase:** Phase 8 — Grand Expansion & New Ship Sections
- **Last Iteration:** 50 (KEEP)
- **Last Visual Score:** 7.8 -> 8.0/10

## Completed Milestones (Latest 12)
- Iter 030 [7.5 -> 8.0/10]: Added src/spire.js: a Grand Aether-Spire rising from the observatory dome (tiered brass/copper shaft, instanced coil rings, glowing aether core in a brass cage, precessing gyroscopic rings, amber finial reaching y≈8.95), wired into scene.js with its own animation update — ship height grew 10.72→13.73 with zero errors and no blown pixels.
- Iter 032 [7.4 -> 7.6/10]: Iteration 32 upgrade
- Iter 033 [8.1 -> 8.5/10]: Enlarged the stern astrolabe gyroscope (1.4× scale, pushed to z=-9.4 with longer struts) and added a counter-rotating copper halo ring with 6 amber beacons, plus 1.45× larger scout drones — zero new draw calls beyond +2 (645 total) and clean verification.
- Iter 035 [7.0 -> 7.1/10]: Added src/dorsalSpine.js: a copper aether main along the dorsal ridge with 5 instanced pressure vessels, brass collars, pulsing warm-glow finials and cyan aether beads (5 draw calls), and converted the 24 individual porthole meshes into 2 InstancedMeshes — draw calls 645→620 with clean verification.
- Iter 036 [7.4 -> 7.6/10]: Rebuilt src/dorsalSpine.js into a raised, silhouette-breaking aether spine: thick copper main at y≈1.9 carrying 5 large (r 0.52) copper pressure vessels on brass pedestals with double brass collars, copper caps, pulsing warm-glow finial orbs and brass spikes — all InstancedMeshes, +5 draw calls, 0 errors.
- Iter 037 [8.2 -> 8.4/10]: Brightened asteroid facet tints (warm/cool up ~45%, dark floor raised) and lifted the asteroid material (envMapIntensity 0.35→1.0, bumpScale 0.7→1.1, warm emissive fill, color 0xfff2dd) so sunlit facets read against the nebula instead of near-black silhouettes — verified clean at 625 draw calls, 0 blown pixels.
- Iter 039 [6.8 -> 7.4/10]: Constrained asteroids to believable mid-field rocks: halved radii, pushed all placements to 24–62 units (outside camera orbits), raised icosahedron detail to 2/3, switched to smooth shading, and softened the FBM displacement (removed cleavage-spike term) — verified clean at 624 draw calls, 265,725 triangles, 0 blown pixels.
- Iter 040 [7.1 -> 7.4/10]: Added per-metal procedural roughness maps (polished brass, hammered copper, matte iron) and re-tuned tints/envMapIntensity/metalness so brass, copper, and gunmetal separate crisply — 31 textures, same 624 draw calls, 0 errors.
- Iter 043 [7.1 -> 7.6/10]: Revived the dead nozzle-glow discs, boosted all three plume layers (longer, wider, brighter), flipped the plume shader to center-bright volumetric shading, and added a pulsing cyan engine-bounce light at the main nozzle.
- Iter 047 [7.2 -> 7.5/10]: Thickened the solar-sail wings into substantial sails: membrane opacity 0.27→0.78 with depthWrite restored and emissive up, panels enlarged 1.45×2.3→1.75×2.75 with deeper camber, brass rims/ribs/spine tubes roughly doubled, and main/upper spars fattened — same instanced meshes, no new draw calls (627), 294k triangles, clean verify.
- Iter 048 [7.5 -> 7.7/10]: Gave sail wings a distinct procedural quilted amber sailcloth texture (rib-shadow bands, stitched seams, camber shading) with proper panel UVs and deeper camber, so membranes read as fabric sails instead of empty gold frames — clean verify, same 627 draw calls.
- Iter 050 [7.8 -> 8.0/10]: Added src/keelGondola.js — a Victorian underbelly observation gondola hanging beneath the keel (gunmetal capsule, copper roof dome, 16 instanced brass-ring warm-glass portholes, instanced struts, copper aether boiler, pulsing lanterns) extending ship height 13.73→14.23; clean verify at 644 draw calls, 0 errors.

## Latest Visual Critique & Next Priorities
- **Critique:** The added keel gondola gives a small but real increase in underbelly detail and warm porthole glow, with no clipping or bloom regression. However it still reads as a minor protrusion in the hero and top views, so the silhouette barely changes and the wing lattice remains flat. Engine glow and the cosmic backdrop remain strong, but the gondola needs to be larger and more distinct to justify the extra draw calls.
1. Enlarge and clarify the keel gondola with a distinct copper roof dome, visible struts, copper boiler, and 16 warm arched portholes so it reads clearly in the hero 3/4 view
2. Add articulated brass solar sails and dorsal mast rigging to widen the silhouette beyond the flat wing lattice

## Failed / Rejected Attempts (Do Not Repeat)
- Iter 034 (REJECTED): Iteration 34 upgrade — Too many draw calls (651 > 650). Use InstancedMesh or merge geometries.
- Iter 038 (REJECTED): Diversified asteroids: added geometric crater-bowl dents and random elongation axes to makeFracturedRock, mixed detail-2/3 morphologies, split rocks into two PBR families (warm basalt / cool regolith), and injected a fresnel rim-light term via onBeforeCompile. — Asteroids are more varied with visible crater dents and a warm/cool split, but the new rocks are overly faceted and too large, including a flat pyramid artifact in panel 1 and a hu
- Iter 041 (REJECTED): Retuned PBR material multipliers so procedural maps drive the colors — near-white brass/copper multipliers (removing the saturated yellow/red wash), cool bright multiplier for gunmetal iron, and raised bump scales (brass 0.5, copper 1.0, iron 0.95) with higher envMapIntensity/metalness for crisper metal separation at hero distance. — AFTER is visually indistinguishable from BEFORE across all four views: the saturated brass/copper wash, dark iron, and mushy hero-distance metal separation remain unchanged, with i
- Iter 042 (REJECTED): Iteration 42 upgrade — AFTER is visually indistinguishable from BEFORE across all four views — the +1,560 triangles and +0.46 Z-extent produce no readable new silhouette, detail, or material change, and
- Iter 044 (REJECTED): Iteration 44 upgrade — pageerror: gearB is not defined; Verification exception: page.evaluate: ReferenceError: gearB is not defined
- Iter 045 (REJECTED): Iteration 45 upgrade — No code changes were made.
- Iter 046 (REJECTED): Added src/bowBattery.js: a forward twin-barrel central turret that sweeps and recoils, two flanking shielded sponson guns, swept copper bow fins and pulsing amber beacons — all in only 4 draw calls via InstancedMesh (verified clean at 634 draws, 0 errors). — No visible improvement in any of the four views: no discernible twin-barrel bow turret, sponson guns, copper bow fins, or pulsing beacons, and ship bounds are essentially unchanged
- Iter 049 (REJECTED): Iteration 49 upgrade — No visible change across all four views despite +19 draw calls and +3,720 triangles, so the upgrade delivered no discernible improvement in silhouette, detail, materials, or lighti
