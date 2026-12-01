# AGENTS.md — NeonDystopia

Guide for coding agents working in the **NeonDystopia** Cyberpunk ASCII Roguelike repository.

## Project Overview

**NeonDystopia** is a browser-based, multi-level (Z-level) Cyberpunk ASCII Roguelike built with **TypeScript**, **Vite**, and an **HTML5 2D Canvas** renderer (no external game engine or UI framework).

Core visual & gameplay pillars:
- **Multi-level Z-stack (`z = 0..3`) with depth attenuation**: Open-air tiles (`kind: 'empty'`) on upper floors look straight down to lower floors (street, alleys, lightwell courtyards), progressively dimming lower levels (`depthDelta = player.z - foundZ`) while preserving readability.
- **Dynamic lighting**: Line-of-sight streetlamps, flickering neon signs, directional vehicle headlight cones, red taillight glow, and alternating red/blue police cruiser sirens.
- **Cramped, winding Megacity Sprawl (`108×64`, 4 floors)**: Capsule Hotel (GF reception + 1F/2F capsule wings + 3F rooftop), narrow back-alleys, elevated skybridges across streets, Ripperdoc clinic, Noodle Bar, Arcade, Kowloon Megablock with an open inner lightwell, Night-Market Container Bazaar, and Cyber-Garage.
- **Classic Roguelike UI**: `Player Stats`, `Elevation & Controls` (floor, district, coordinates), `Log`, and hover-based `Mouseview`.

## Commands

```bash
npm install        # Install dependencies
npm run dev        # Start Vite dev server (default http://localhost:5173)
npm run build      # TypeScript check (tsc) + Vite production build
npm run preview    # Preview production bundle
```

Always run `npm run build` after code changes to verify strict TypeScript compilation (`noUnusedLocals`, `noUnusedParameters`, `strict: true`).

## Architecture & File Map

- `index.html` — Classic 4-panel roguelike layout (`#stats-panel`, `#level-panel`, `#game-canvas`, `#log-panel`, `#mouseview-panel`).
- `src/style.css` — Dark charcoal frame (`#3a3a3a`), light-gray panel borders, crisp monospace typography, black `#000000` canvas viewport.
- `src/main.ts` — Entry point; bootstraps `NeonDystopiaGame` on `DOMContentLoaded`.
- `src/types.ts` — All core interfaces: `Tile`, `TileKind`, `RGB`, `LightSource` (including optional directional cone fields `dirX`, `dirY`, `coneCos`), `Entity`, `Vehicle`, `VehicleKind`, `DistrictZone`, `PlayerStats`, `WorldData`.
- `src/world.ts` — Procedural/authored world builder (`WORLD_WIDTH = 108`, `WORLD_HEIGHT = 64`, `WORLD_LEVELS = 4`). Contains tile factories (`roadTileAt`, `sidewalkTile`, `wallTile`, `hatchTile`, `doorTile`, etc.), building generators, skybridge helpers, district zones, NPCs, and vehicles.
- `src/lighting.ts` — Viewport-bounded lighting pass (`computeLighting`) with Bresenham line-of-sight shadow casting, directional headlight cones, taillight glow, cruiser sirens, and `shadeColor()` for Z-depth attenuation.
- `src/fov.ts` — 8-octant recursive shadowcasting Field of View (`FovSystem`) with per-Z-level explored memory (Fog of War), open-air lookdown visibility, and `F` key toggle.
- `src/renderer.ts` — `AsciiRenderer` with HiDPI (`devicePixelRatio`) scaling, player-centered camera scrolling (`updateCamera`), Z-stack tile resolution (`inspectCell`), box-drawing ASCII vehicle sprites (`getVehicleCell`), and hover highlight.
- `src/game.ts` — `NeonDystopiaGame` controller: keyboard input (WASD / Arrows / Vi-keys `hjkl`, `<` `>` `E` for stairs), bump-to-open doors/hatches, NPC dialogue, real-time traffic & intersection yielding, ambient NPC AI, and DOM panel updates.

## Key Conventions & Design Rules

1. **Coordinate & Z-Level System**
   - `tiles[z][y][x]` where `z = 0` is Street/Ground Floor and `z = 3` is Rooftops.
   - Outdoor areas on `z > 0` MUST remain `emptyTile()` so the renderer looks down through open air to lower levels.
   - When adding stairs (`stairs_up` / `stairs_down`), ensure a walkable tile exists at or within a 1–2 tile radius of the same `(x, y)` on the target Z-level (`tryUseStairs` searches up to radius 2).

2. **Road vs. Sidewalk Visual Distinction**
   - Roads (`asphalt`) use a dark tarmac `bg` (`C_ASPHALT_BG`), curbstone edges (`│` / `─`), dashed yellow center dividers, and crosswalks (`║` / `═`).
   - Sidewalks keep a pure black `#000000` background with bright crisp `·` dots so streetlights create strong radial contrast.

3. **Vehicles & Lighting Performance**
   - `computeLighting` only computes cells inside the visible camera `ViewportBounds` returned by `renderer.updateCamera(...)`. Keep new lighting features bounded to the viewport to preserve 60 FPS.
   - Vehicles support vertical (`dy = ±1`) and horizontal (`dx = ±1`) movement and 4 classes (`taxi`, `cruiser`, `truck`, `bike`) rendered with box-drawing ASCII sprites in `AsciiRenderer.getVehicleCell`.
   - Keep `Vehicle.x` / `Vehicle.y` as floats for smooth speed timing and round with `Math.round()` when rendering or checking tile occupancy.

4. **Strict TypeScript**
   - `tsconfig.json` enforces `strict`, `noUnusedLocals`, and `noUnusedParameters`. Avoid `any` and keep simulation state cleanly separated from DOM/Canvas rendering.

## Common Extension Points

- **Adding a new building or district**: Add a builder function in `src/world.ts`, call it inside `createWorld()`, and register its bounding box in `districts` so the HUD & log announce entry.
- **Adding new vehicle types**: Extend `VehicleKind` in `src/types.ts`, add sprite rules in `AsciiRenderer.getVehicleCell()` (`src/renderer.ts`), and optionally custom lights in `computeLighting()` (`src/lighting.ts`).
- **Adding gameplay systems (FOV, combat, inventory, items)**: Add state types in `src/types.ts`, hook turn/action logic in `NeonDystopiaGame` (`src/game.ts`), and render overlays in `src/renderer.ts`.
