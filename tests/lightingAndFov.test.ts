import { describe, expect, it } from 'vitest';
import { FovSystem } from '../src/fov';
import { LightingSystem } from '../src/lighting';
import { WorldData } from '../src/types';
import { emptyTile, GROUND_Z, makeTile, openTile, sidewalkTile } from '../src/world/tiles';

function makeTwoLevelWorld(): WorldData {
  const width = 12;
  const height = 12;
  const levels = GROUND_Z + 2; // 0..5 (GF=4, 1F=5)
  const tiles = Array.from({ length: levels }, (_, z) =>
    Array.from({ length: height }, () =>
      Array.from({ length: width }, () => (z <= GROUND_Z ? sidewalkTile() : emptyTile()))
    )
  );

  // Place a closed door on GROUND_Z between (3, 5) and (5, 5)
  tiles[GROUND_Z][5][4] = makeTile('door_closed', '+', { r: 200, g: 200, b: 200 }, false, true, 'Door', 'Door', true);

  return {
    width,
    height,
    levels,
    levelNames: Array.from({ length: levels }, (_, z) => `Z${z}`),
    districts: [],
    tiles,
    lights: [
      {
        x: 2,
        y: 5,
        z: GROUND_Z,
        radius: 6,
        intensity: 1.2,
        color: { r: 255, g: 220, b: 120 },
      },
    ],
    entities: [],
    vehicles: [],
    items: [],
  };
}

describe('LightingSystem & FovSystem', () => {
  it('blocks static light behind closed door and updates after openTile + invalidateStatic', () => {
    const world = makeTwoLevelWorld();
    const lighting = new LightingSystem(world);
    const bounds = { minX: 0, minY: 0, maxX: 11, maxY: 11 };

    lighting.compute(world, 0, bounds, GROUND_Z);
    const behindBefore = lighting.data[lighting.offset(GROUND_Z, 5, 5) + 3];

    openTile(world.tiles[GROUND_Z][5][4]);
    lighting.invalidateStatic();
    lighting.compute(world, 0, bounds, GROUND_Z);
    const behindAfter = lighting.data[lighting.offset(GROUND_Z, 5, 5) + 3];

    expect(behindAfter).toBeGreaterThan(behindBefore);
  });

  it('marks open-air tiles on 1F and ground tiles directly below as visible in FOV', () => {
    const world = makeTwoLevelWorld();
    const fov = new FovSystem(world);
    const upperZ = GROUND_Z + 1;

    // Stand on an open-air/walkway cell on 1F and compute FOV
    fov.compute(world, 5, 5, upperZ);
    expect(fov.getVisibility(upperZ, 5, 5)).toBe(2);
    expect(fov.getVisibility(GROUND_Z, 5, 5)).toBe(2);
  });
});
