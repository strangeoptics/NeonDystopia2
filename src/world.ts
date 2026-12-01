import { WorldData } from './types';
import { buildSurfaceWorld, SURFACE_DISTRICTS } from './world/surface';
import { GROUND_Z, PLAYER_START_Z, WORLD_HEIGHT, WORLD_LEVELS, WORLD_WIDTH } from './world/tiles';
import { buildAbyssalSump, buildSubwayStation, buildUpperSewers } from './world/underground';

export { GROUND_Z, PLAYER_START_Z, WORLD_HEIGHT, WORLD_LEVELS, WORLD_WIDTH };

/**
 * Orchestrates the 7-level vertical world stack:
 * z=0: B3 Abyssal Sump | z=1: B2 Upper Sewers | z=2: B1 Undercity Metro
 * z=3: GF Street & Alleys | z=4: 1F Upper Walkways | z=5: 2F Skybridges | z=6: 3F Roofs
 */
export function createWorld(): WorldData {
  const surface = buildSurfaceWorld();

  // Shift all surface/upper-floor coordinates up by +3 to make room for B3, B2, B1
  for (const l of surface.lights) l.z += GROUND_Z;
  for (const e of surface.entities) e.z += GROUND_Z;
  for (const v of surface.vehicles) v.z += GROUND_Z;
  for (const it of surface.items) it.z += GROUND_Z;

  const b1Tiles = buildSubwayStation(2, surface.lights, surface.entities, surface.vehicles, surface.items);
  const b2Tiles = buildUpperSewers(1, surface.lights, surface.entities, surface.items);
  const b3Tiles = buildAbyssalSump(0, surface.lights, surface.entities, surface.items);

  surface.tiles.unshift(b3Tiles, b2Tiles, b1Tiles);

  return {
    width: WORLD_WIDTH,
    height: WORLD_HEIGHT,
    levels: WORLD_LEVELS,
    levelNames: [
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
