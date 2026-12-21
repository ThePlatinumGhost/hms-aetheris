# Project Specification: Steampunk Sci-Fi Spaceship in Three.js

> Obiettivo: costruire e perfezionare iterativamente una **spettacolare astronave Steampunk fantascientifica nello spazio** in Three.js puro, con materiali PBR procedurali, ingranaggi animati, propulsori eterici, ambiente cosmico ricco e illuminazione cinematografica.

## Artistic Direction
- **Subject:** *HMS Aetheris* — an intricate Victorian/Steampunk deep-space galleon / dreadnought cruiser gliding through a dramatic cosmic nebula.
- **Silhouette & Proportions:** Iconic, layered, grand Victorian/Steampunk deep-space galleon / flagship dreadnought. **You are explicitly encouraged to expand, enlarge, and add bold new architectural sections to the ship** — don't feel constrained to only tweaking the initial hull! (`verify.mjs` automatically re-frames all 4 cameras using `shipBounds`, so making the ship larger, wider, taller, or multi-hulled works seamlessly.)
- **Bold Expansion Ideas (pick freely across iterations):**
  - Articulated brass-framed **solar sails** or multi-tiered filigree wing assemblies extending from the sides/dorsal spars
  - An **underbelly keel gondola / Victorian observation gallery** slung beneath the hull with brass struts and warm arched windows
  - A grand **stern captain's gallery / balcony** with curved railings, lanterns, and stained/amber glass
  - Tall **dorsal masts, rigging cables, crow's nest, and crackling copper Tesla/aether coils**
  - **Side outrigger auxiliary hulls**, hangar/docking bay alcoves, broadside brass turrets, or a **rotating concentric brass gyroscope/astrolabe ring** encircling part of the ship
  - One or two tiny **steampunk scout drones / shuttle skiffs** flying in loose formation near the flagship!
- **Materials & Palette:**
  - Burnished & aged brass (`#c89b45`, metallic with subtle roughness variation)
  - Hammered copper tubing & pressure vessels (`#b8633a`)
  - Riveted dark gunmetal / cast iron armor plates (`#2c3038`)
  - Mahogany / dark lacquered deck trim accents (`#4a2818`)
  - Warm Victorian amber lantern/porthole glow (`#ffb85c`)
  - Cool cyan-teal aether-plasma thruster energy (`#4ee8ff`) for rich warm-vs-cool contrast!
- **Space Environment:** Deep velvety cosmos with multi-layered starfield, subtle procedural nebula backdrop shader, a distant ringed planet or moon with atmospheric rim glow, and sparse drifting cosmic dust / distant asteroids.

## Phased Improvement Roadmap
Work through these phases progressively. Focus on **ONE focused, high-impact visual or technical upgrade per iteration** rather than rewriting everything at once:

1. **Phase 1 — Hero Silhouette & Primary Architecture (`src/ship.js`)**
   - Build a cohesive, multi-deck hull (ribbed lower keel, armored mid-hull plates, dorsal ridge, sharp prow bowsprit/ram, tiered Victorian glass observatory bridge, twin/quad armored engine nacelles, dorsal/ventral stabilizer fins).
   - Ensure every sub-assembly connects cleanly to the hull with structural struts/collars (zero floating detached pieces).
2. **Phase 2 — Steampunk Mechanical Details (`src/shipDetails.js` or `src/ship.js`)**
   - Copper steam/aether pipes curving along the hull with brass flange rings, spherical/cylindrical pressure tanks, exposed clockwork gear trains (interlocking toothed gears that genuinely rotate!), porthole rings with warm glowing glass, brass deck railings, sensor telescope/astrolabe dome, riveted hull ribs, dorsal smokestacks/vents.
3. **Phase 3 — Procedural PBR Textures (`src/materials.js`, `src/textures.js`)**
   - Generate crisp offscreen `CanvasTexture` maps (albedo, bump/normal, roughness, emissive): riveted iron plating with seams, brushed/patinated brass, hammered copper, glowing Victorian paned windows, etched brass filigree patterns.
4. **Phase 4 — Propulsion, Shaders & VFX (`src/effects.js`)**
   - Custom GLSL shaders for flickering aether-plasma engine plumes (layered inner core + outer cone), glowing turbine interiors, animated drifting steam/aether ember particles trailing behind the ship, subtle pulsing brass navigation beacons (port red, starboard green, mast amber).
5. **Phase 5 — Cosmic Environment (`src/environment.js`)**
   - Procedural GLSL nebula sky sphere (deep indigo, warm rust/gold dust clouds, faint cyan rift), multi-size colored stars with subtle twinkle, a distant lit planet with atmospheric Fresnel halo and translucent rings positioned to frame the hero shot beautifully.
6. **Phase 6 — Cinematic Lighting & Post-Processing (`src/lighting.js`, `src/postfx.js`)**
   - Rich 3-point + bounce space lighting (strong warm star key light casting crisp shadows, cool cyan nebula rim light, subtle engine bounce light on the hull), procedural studio/space PMREM environment map for realistic metallic reflections, carefully calibrated `EffectComposer` + `UnrealBloomPass` (subtle glow on portholes & thrusters, never washing out details or causing NaN artifacts).
7. **Phase 7 — Living Motion & Polish (`src/effects.js`, `src/main.js`, `index.html`)**
   - Smooth mechanical life: interlocking gears spinning at mathematically matched ratios, rotating gyroscopic astrolabe rings, subtle engine heat shimmer/pulse, gentle majestic hull drift/roll, clean minimal Steampunk HUD with optional camera-view buttons (Hero, Bridge, Engines, Free Orbit) that stays unobtrusive.
8. **Phase 8 — Grand Expansion & New Ship Sections (`src/shipExpansion.js` or new modular files under `src/`)**
   - Boldly expand the flagship beyond its initial silhouette: add major new assemblies (solar sails/wings, underbelly observation gondola, stern captain's balcony, upper masts & rigging, copper Tesla coils, broadside pods, or escort scout drones). Keep new additions in dedicated modules under `src/` so files stay clean and readable.
9. **Phase 9 — Visual Polish, Framing & Optimization**
   - Inspect all 4 angles closely for clipping, flat areas, dull materials, or awkward framing. Use `InstancedMesh` for repeated rivets/pipes/lamps/asteroids/particles to keep draw calls lean while preserving maximum visual richness.

## Strict Technical Rules
- **100% Procedural & Offline:** Never load external URLs (no external HDRIs, textures, CDNs, or GLB links). Everything must be generated procedurally in Three.js / Canvas / GLSL.
- **Modular Codebase:** Keep `src/` cleanly split into focused modules (`main.js`, `scene.js`, `ship.js`, `materials.js`, `lighting.js`, `environment.js`, `effects.js`, `postfx.js`, plus new helpers like `textures.js` or `shipDetails.js` as needed). Keep individual files reasonably concise (< ~450 lines).
- **Preserve Verification Contract:** `window.__VERIFY__` in `src/main.js` MUST always remain intact (`setCamera`, `advanceTime`, `getMetrics`) so automated Playwright screenshots and metrics always work.
- **Performance Guardrails:** Keep `drawCalls < 550` (use `InstancedMesh` for repeated rivets, lamps, gears, rigging, and small parts!) and `triangles < 600000`. Avoid NaN values in shaders (NEVER write `pow(0.0, y)` or `pow(max(0.0, x), y)` — always use `pow(max(x, 1e-4), y)` and guard `length()` before `normalize()` so `UnrealBloomPass` never creates black NaN squares!).
- **No Regressions:** Every change must build cleanly (`npm run build`), produce zero console/WebGL errors, and visibly improve the 2x2 verification render.
