import { WorldData } from './types';
import { buildSurfaceWorld, SURFACE_DISTRICTS } from './world/surface';
import { B1_Z, B2_Z, B3_Z, B4_Z, GROUND_Z, PLAYER_START_Z, WORLD_HEIGHT, WORLD_LEVELS, WORLD_WIDTH } from './world/tiles';
import { buildAbyssalSump, buildBioReactorTrenches, buildSubwayStation, buildUpperSewers } from './world/underground';

export { B1_Z, B2_Z, B3_Z, B4_Z, GROUND_Z, PLAYER_START_Z, WORLD_HEIGHT, WORLD_LEVELS, WORLD_WIDTH };

/**
 * Orchestrates the 8-level vertical world stack:
 * z=0: B4 Bio-Reactor Trenches | z=1: B3 Abyssal Sump | z=2: B2 Upper Sewers | z=3: B1 Undercity Metro
 * z=4: GF Street & Alleys | z=5: 1F Upper Walkways | z=6: 2F Skybridges | z=7: 3F Roofs
 */
export function createWorld(seed = 2077): WorldData {
  const surface = buildSurfaceWorld();

  // Shift all surface/upper-floor coordinates up by GROUND_Z (+4) to make room for B4, B3, B2, B1
  for (const l of surface.lights) l.z += GROUND_Z;
  for (const e of surface.entities) e.z += GROUND_Z;
  for (const v of surface.vehicles) v.z += GROUND_Z;
  for (const it of surface.items) it.z += GROUND_Z;

  const b1Tiles = buildSubwayStation(B1_Z, surface.lights, surface.entities, surface.vehicles, surface.items);
  const b2Tiles = buildUpperSewers(B2_Z, surface.lights, surface.entities, surface.items, seed);
  const b3Tiles = buildAbyssalSump(B3_Z, surface.lights, surface.entities, surface.items, seed);
  const b4Tiles = buildBioReactorTrenches(B4_Z, surface.lights, surface.entities, surface.items, seed);

  surface.tiles.unshift(b4Tiles, b3Tiles, b2Tiles, b1Tiles);

  return {
    seed,
    width: WORLD_WIDTH,
    height: WORLD_HEIGHT,
    levels: WORLD_LEVELS,
    levelNames: [
      'B4 — Bio-Reactor Trenches',
      'B3 — Abyssal Sump',
      'B2 — Upper Sewers',
      'B1 — Undercity Metro',
      'GF — Street & Alleys',
      '1F — Upper Walkways',
      '2F — Skybridge Level',
      '3F — Megacity Roofs',
    ],
    districts: SURFACE_DISTRICTS,
    tiles: surface.tiles,
    lights: surface.lights,
    entities: surface.entities,
    vehicles: surface.vehicles,
    items: surface.items,
  };
}
