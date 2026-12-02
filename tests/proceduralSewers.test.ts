import { describe, expect, it } from 'vitest';
import { Tile } from '../src/types';
import { B2_Z, B3_Z, B4_Z, createWorld } from '../src/world';
import { B2_B3_SHAFTS, B2_MANHOLES, B3_B4_SHAFTS } from '../src/world/underground';

function bfsReachable(grid: Tile[][], start: [number, number]): Set<string> {
  const h = grid.length;
  const w = grid[0].length;
  const visited = new Set<string>();
  const queue: Array<[number, number]> = [start];
  visited.add(`${start[0]},${start[1]}`);

  const dirs: Array<[number, number]> = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  while (queue.length > 0) {
    const [x, y] = queue.shift()!;
    for (const [dx, dy] of dirs) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const key = `${nx},${ny}`;
      if (visited.has(key)) continue;
      if (!grid[ny][nx].walkable) continue;
      visited.add(key);
      queue.push([nx, ny]);
    }
  }
  return visited;
}

function floorFingerprint(grid: Tile[][]): string {
  let out = '';
  for (let y = 0; y < grid.length; y++) {
    for (let x = 0; x < grid[y].length; x++) {
      out += grid[y][x].walkable ? '1' : '0';
    }
  }
  return out;
}

describe('Procedural Sewers (B2, B3, B4)', () => {
  it('is deterministic for the same seed and produces distinct layouts for different seeds', () => {
    const wA1 = createWorld(123456);
    const wA2 = createWorld(123456);
    const wB = createWorld(987654);

    expect(floorFingerprint(wA1.tiles[B2_Z])).toBe(floorFingerprint(wA2.tiles[B2_Z]));
    expect(floorFingerprint(wA1.tiles[B3_Z])).toBe(floorFingerprint(wA2.tiles[B3_Z]));
    expect(floorFingerprint(wA1.tiles[B4_Z])).toBe(floorFingerprint(wA2.tiles[B4_Z]));

    expect(floorFingerprint(wA1.tiles[B2_Z])).not.toBe(floorFingerprint(wB.tiles[B2_Z]));
    expect(floorFingerprint(wA1.tiles[B3_Z])).not.toBe(floorFingerprint(wB.tiles[B3_Z]));
    expect(floorFingerprint(wA1.tiles[B4_Z])).not.toBe(floorFingerprint(wB.tiles[B4_Z]));
  });

  it('guarantees full BFS connectivity between all manholes, shafts, and spawns across 15 seeds', () => {
    const seeds = [1, 7, 42, 1337, 2077, 4096, 9999, 31415, 65535, 100001, 222222, 555555, 777777, 888888, 999999];

    for (const seed of seeds) {
      const world = createWorld(seed);

      // B2: all 5 manholes + 3 B3 drain shafts mutually reachable
      const b2Reach = bfsReachable(world.tiles[B2_Z], B2_MANHOLES[0]);
      for (const [x, y] of [...B2_MANHOLES, ...B2_B3_SHAFTS]) {
        expect(world.tiles[B2_Z][y][x].walkable).toBe(true);
        expect(b2Reach.has(`${x},${y}`)).toBe(true);
      }

      // B3: all 3 B2 shafts + 2 B4 shafts mutually reachable
      const b3Reach = bfsReachable(world.tiles[B3_Z], B2_B3_SHAFTS[0]);
      for (const [x, y] of [...B2_B3_SHAFTS, ...B3_B4_SHAFTS]) {
        expect(world.tiles[B3_Z][y][x].walkable).toBe(true);
        expect(b3Reach.has(`${x},${y}`)).toBe(true);
      }

      // B4: both ascent shafts + Abyssal Sovereign mutually reachable
      const b4Reach = bfsReachable(world.tiles[B4_Z], B3_B4_SHAFTS[0]);
      for (const [x, y] of B3_B4_SHAFTS) {
        expect(world.tiles[B4_Z][y][x].walkable).toBe(true);
        expect(b4Reach.has(`${x},${y}`)).toBe(true);
      }
      const sovereign = world.entities.find((e) => e.z === B4_Z && e.name === 'Abyssal Sovereign');
      expect(sovereign).toBeDefined();
      expect(b4Reach.has(`${sovereign!.x},${sovereign!.y}`)).toBe(true);

      // Every underground creature & item on B2..B4 stands on a walkable tile
      for (const ent of world.entities) {
        if (ent.z === B2_Z || ent.z === B3_Z || ent.z === B4_Z) {
          expect(world.tiles[ent.z][ent.y][ent.x].walkable).toBe(true);
        }
      }
      for (const wi of world.items) {
        if (wi.z === B2_Z || wi.z === B3_Z || wi.z === B4_Z) {
          expect(world.tiles[wi.z][wi.y][wi.x].walkable).toBe(true);
        }
      }
    }
  });
});
