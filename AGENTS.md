# AGENTS.md — NeonDystopia

Guide for coding agents working in the **NeonDystopia** Cyberpunk ASCII Roguelike repository.

## Project Overview

**NeonDystopia** is a browser-based, 8-level (Z-level) Cyberpunk ASCII Roguelike built with **TypeScript**, **Vite**, and an **HTML5 2D Canvas** renderer (no external game engine or UI framework).

Core visual & gameplay pillars:
- **8-Level Vertical Z-Stack (`z = 0..7`) with depth attenuation**:
  - `z = 0` — `B4 — Bio-Reactor Trenches` (`B4_Z`: deepest luminous plasma-coolant trenches, bio-vats, and ultra-rare apex abominations)
  - `z = 1` — `B3 — Abyssal Sump` (`B3_Z`: deep bioluminescent flooded caverns, bizarre bio-cybernetic horrors, 2 shafts down to `B4`)
  - `z = 2` — `B2 — Upper Sewers` (`B2_Z`: murky drainage canals, catwalks, 5 manhole ladders up to `GF`, 3 drain shafts down to `B3`)
  - `z = 3` — `B1 — Undercity Metro` (`B1_Z`: subway concourse, yellow platform safety edge, 16-tile moving Maglev Express train, 2 `SUB` exits)
  - `z = 4` — `GF — Street & Alleys` (`GROUND_Z`: roads, sidewalks, 5 cast-iron manholes `O`, hotel reception, shops, traffic)
  - `z = 5` — `1F — Upper Walkways` (`PLAYER_START_Z`: Capsule Wing A, skybridges, Ripperdoc bay, Kowloon 1F)
  - `z = 6` — `2F — Skybridge Level` (Capsule Wing B, Main Avenue skybridge)
  - `z = 7` — `3F — Megacity Roofs` (rooftops, HVAC, neon signs)
  - Open-air tiles (`kind: 'empty'`) on upper floors look straight down to lower floors, progressively dimming deeper levels (`depthDelta = player.z - foundZ`) while preserving readability.
- **Dynamic lighting & weather**: Viewport-bounded line-of-sight streetlamps, flickering neon signs, directional vehicle/train headlight cones, red taillight glow, alternating red/blue police cruiser sirens, and Z-level/indoor-aware neon rain streaks + splash ripples (`src/rain.ts`).
- **Field of View & Fog of War**: 8-octant recursive shadowcasting (`src/fov.ts`) with per-Z-level explored memory, open-air lookdown visibility, transparent armored-glass windows, and `F` toggle.
- **Inventory, Equipment & Turn-Based Combat**: Ground loot (`$`, `/`, `[`, `!`, `%`, `?`), 9-slot interactive Inventory panel (`G` pickup, `1–9` or click to use/equip, `x` to drop), bump-to-attack combat with hit-flash, 8-directional enemy AI, Credchip loot drops, and `R` respawn on flatline.
- **Classic Roguelike UI**: `Player Stats`, `Elevation & Controls` (floor, district, coordinates, FOV/Rain toggles), `Inventory`, `Log`, and hover-based `Mouseview`.

## Commands

```bash
npm install        # Install dependencies
npm run dev        # Start Vite dev server (default http://localhost:5173)
npm run build      # TypeScript check (tsc) + Vite production build
npm run preview    # Preview production bundle
npm test           # Run Vitest unit test suite
```

Always run `npm run build` after code changes to verify strict TypeScript compilation (`noUnusedLocals`, `noUnusedParameters`, `strict: true`).

## Architecture & File Map

- `index.html` — Classic roguelike layout (`#stats-panel`, `#level-panel`, `#inventory-panel`, `#game-canvas`, `#log-panel`, `#mouseview-panel`).
- `src/style.css` — Dark charcoal frame (`#3a3a3a`), light-gray panel borders, crisp monospace typography, black `#000000` canvas viewport, and danger/highlight log styling.
- `src/main.ts` — Entry point; bootstraps `NeonDystopiaGame` on `DOMContentLoaded`.
- `src/types.ts` — Core interfaces: `Tile` (including optional `targetZ`), `TileKind` (`window`, `manhole`, `water`, etc.), `RGB`, `LightSource`, `Entity`, `Vehicle`, `VehicleKind` (`taxi`, `cruiser`, `truck`, `bike`, `train`), `Item`, `WorldItem`, `DistrictZone`, `PlayerStats`, `WorldData`.
- **Data Catalogs (`src/data/`)**:
  - `src/data/npcs.ts` — Central data-driven NPC & creature blueprint catalog (`NPC_TEMPLATES`) + `spawnNpc(templateId, x, y, z, overrides?)` covering friendly NPCs, 4 restaurant chefs, surface hostiles, B2 sewer mutants, B3 abyssal horrors, and B4 bio-reactor apex abominations (with `meatDrop` specs).
  - `src/data/items.ts` — Central item blueprint catalog (`ITEM_TEMPLATES`, including weapon `cutStyle`) + `createItem()`, `spawnItem()`, and `spawnCredchip()`.
  - `src/data/restaurants.ts` — 4-tier restaurant progression catalog (`gutter_cart`, `neon_ramen`, `kuro_neko`, `apex_omakase`).
- **Simulation Systems (`src/systems/`)**:
  - `src/systems/inventorySystem.ts` — Pure inventory & equipment logic (`getEquippedWeapon`, `recomputePlayerStats`, `pickupGroundItem`, `useOrEquipInventorySlot`, `dropInventorySlot`).
  - `src/systems/npcSystem.ts` — `NpcSystem`: dialogue cycling, bump-to-attack combat, meat harvesting / Credchip loot drops, 8-directional hostile aggro AI (with corner-cutting prevention), and real-time ambient NPC wandering + hit-flash decay.
  - `src/systems/sashimiSystem.ts` — Cut quality evaluation (`mangled`, `standard`, `clean`, `seared`), freshness grades (`Prime`, `Fresh`, `Stale`, `Spoiled`), cooler decay multipliers (`Insulated Cooler Bag`, `Cryo-Stasis Case`), per-turn freshness decay, and live meat valuation.
  - `src/systems/restaurantSystem.ts` — 4-tier restaurant delivery appraisal, reputation gates, Crypto payouts, and hunter rank titles.
  - `src/systems/contractSystem.ts` — Reputation-scaled special restaurant delivery contracts with bonus Crypto & Rep payouts.
  - `src/systems/shopSystem.ts` — Ripperdoc Vance's gear & cooling upgrade shop (`#shop-modal`, keys `1–5` / click, `Esc` to close).
  - `src/systems/saveSystem.ts` — `SaveSystem` (`localStorage` multi-profile save slots, 4 playable archetypes: `Gutter Runner`, `Chrome Butcher`, `Cryo Courier`, `Street Tank`, auto-save, `#saves-modal` via `P` / `SAVES` button), `TELEPORT_PRESETS`, and `parseUrlSpawn()` (`?x=..&y=..&z=..` / `?z=B4` / `?spot=gutter_cart`).
  - `src/systems/trafficSystem.ts` — `TrafficSystem`: real-time vehicle & metro train movement, player yielding, crossroads yielding, and occupancy queries.
- **World Builders (`src/world/` + `src/world.ts`)**:
  - `src/world/tiles.ts` — World constants (`WORLD_WIDTH = 108`, `WORLD_HEIGHT = 64`, `WORLD_LEVELS = 8`, `GROUND_Z = 4`, `PLAYER_START_Z = 5`), color palette, tile factories (`roadTileAt`, `manholeTile`, `openTile`, etc.), and drawing helpers (`drawBoxWalls`, `buildSkybridgeHorizontal`, etc.).
  - `src/world/surface.ts` — Surface & building generators (Capsule Hotel, West Annex, Noodle Bar, Ripperdoc, Arcade, Kowloon Megablock, Night-Market Bazaar, Cyber-Garage, 5 street manholes) + surface spawns.
  - `src/world/underground.ts` — Underground generators: `buildSubwayStation` (`B1`), `buildUpperSewers` (`B2`), `buildAbyssalSump` (`B3`), and `buildBioReactorTrenches` (`B4`).
  - `src/world.ts` — Compact orchestrator combining `surface` + `underground` into the 8-level `WorldData` and re-exporting world constants.
- **UI & Input (`src/ui/` + `src/input/`)**:
  - `src/ui/escapeHtml.ts` — HTML escaping utility for user-supplied strings (`playerName`).
  - `src/ui/hudView.ts` — `HudView`: Stats, Elevation & Controls, Inventory, Log, and diffed Mouseview DOM rendering.
  - `src/ui/modals.ts` — `GameModals`: Ripperdoc shop, Save/Profile manager, and Dev Panel modals.
  - `src/input/inputController.ts` — `InputController`: Keyboard (WASD/Arrows/Numpad), mouse hover, Z-Peek wheel, and resize bindings.
- **Rendering, Lighting, FOV & Weather**:
  - `src/lighting.ts` — `LightingSystem`: flat `Float32Array` lighting engine with pre-baked static lights, cached flickering LOS cells, Z-level culling, viewport-bounded dynamic vehicle headlights/taillights/sirens, and LUT-accelerated `shadeColor()`.
  - `src/fov.ts` — 8-octant recursive shadowcasting Field of View (`FovSystem`) with per-Z-level explored memory (Fog of War), open-air lookdown visibility, and `F` key toggle.
  - `src/rain.ts` — Neon rain particle & splash ripple system (`RainSystem`) with in-place drop recycling, toggled with `T`.
  - `src/renderer.ts` — `AsciiRenderer` with HiDPI (`devicePixelRatio`) scaling, player-centered camera scrolling (`updateCamera`), reusable numeric spatial maps, `rainZCache`, batched neon bloom pass, quantized neon rain batching, and hover highlight.
- `src/game.ts` — Slim `NeonDystopiaGame` controller coordinating gameplay systems, `HudView`, `GameModals`, `InputController`, `LightingSystem`, `FovSystem`, `RainSystem`, and `AsciiRenderer`.
- `tests/` — Vitest unit tests covering sashimi/restaurant/contract rules, inventory/save/openTile, and lighting/FOV.

## Key Conventions & Design Rules

1. **Coordinate & Z-Level System**
   - `tiles[z][y][x]` spans `z = 0` (`B4 — Bio-Reactor Trenches`) through `z = 7` (`3F — Megacity Roofs`). Use exported `GROUND_Z` (`4`) and `PLAYER_START_Z` (`5`) from `src/world.ts` instead of hardcoding surface indices.
   - Outdoor areas on `z > GROUND_Z` MUST remain `emptyTile()` so the renderer looks down through open air to lower levels. Underground levels (`z < GROUND_Z`) use solid `indoor: true` rock/masonry tiles so surface rain never leaks underground.
   - Stairs and manholes (`stairs_up`, `stairs_down`, `manhole`) can specify an explicit `tile.targetZ` (e.g., street manholes on `z = 4` jump directly to `B2` at `z = 2`). Ensure a walkable tile exists within radius 2 of `(x, y)` on `targetZ`.

2. **Road vs. Sidewalk Visual Distinction**
   - Roads (`asphalt`) use a dark tarmac `bg` (`C_ASPHALT_BG`), curbstone edges (`│` / `─`), dashed yellow center dividers, and crosswalks (`║` / `═`).
   - Sidewalks keep a pure black `#000000` background with bright crisp `·` dots so streetlights create strong radial contrast.

3. **Controls & Keybindings**
   - Always check Numpad keys via `e.code` (`Numpad1`–`Numpad9`) so top-row `1`–`9` remain dedicated to Inventory slots.
   - Diagonal movement must prevent corner-cutting between two adjacent non-walkable tiles for both the player and enemies.
   - Keep Vi-keys (`hjkl`/`yubn`) disabled per user preference.

4. **Vehicles, Rain & Lighting Performance**
   - `computeLighting` only computes cells inside the visible camera `ViewportBounds` returned by `renderer.updateCamera(...)`. Keep new lighting features bounded to the viewport to preserve 60 FPS.
   - Vehicles support vertical (`dy = ±1`) and horizontal (`dx = ±1`) movement across 5 classes (`taxi`, `cruiser`, `truck`, `bike`, `train`) rendered in `AsciiRenderer.getVehicleCell`.
   - Keep `Vehicle.x` / `Vehicle.y` as floats for smooth speed timing and round with `Math.round()` when rendering or checking tile occupancy.

5. **Strict TypeScript**
   - `tsconfig.json` enforces `strict`, `noUnusedLocals`, and `noUnusedParameters`. Avoid `any` and keep simulation state cleanly separated from DOM/Canvas rendering.

## Common Extension Points

- **Adding a new building, underground zone, or district**: Add a builder function in `src/world.ts`, call it inside `createWorld()`, and register surface bounding boxes in `districts` (or underground Z-level names in `getDistrictAt()` in `src/game.ts`).
- **Adding new vehicle types**: Extend `VehicleKind` in `src/types.ts`, add sprite rules in `AsciiRenderer.getVehicleCell()` (`src/renderer.ts`), and custom lights in `computeLighting()` (`src/lighting.ts`).
- **Adding new items, enemies, or shops**: Add `Item` / `Entity` entries in `src/world.ts` and hook new interactions (e.g., vendor/shop UI, hacking terminals, status effects) into `NeonDystopiaGame` (`src/game.ts`).
