import { WorldData } from './types';
import { findSurfaceZ } from './world/tiles';

export type Visibility = 0 | 1 | 2; // 0 = unseen, 1 = explored (memory), 2 = currently visible

export class FovSystem {
  private width: number;
  private height: number;
  private levels: number;
  private visible: Uint8Array[]; // [z][y * width + x]
  private explored: Uint8Array[]; // [z][y * width + x]
  private writeExplored = true;
  public enabled = true;
  public radius = 22;

  constructor(world: WorldData) {
    this.width = world.width;
    this.height = world.height;
    this.levels = world.levels;
    this.visible = [];
    this.explored = [];
    for (let z = 0; z < this.levels; z++) {
      this.visible.push(new Uint8Array(this.width * this.height));
      this.explored.push(new Uint8Array(this.width * this.height));
    }
  }

  public getVisibility(z: number, x: number, y: number): Visibility {
    if (!this.enabled) return 2;
    if (z < 0 || z >= this.levels || x < 0 || x >= this.width || y < 0 || y >= this.height) {
      return 0;
    }
    const idx = y * this.width + x;
    if (this.visible[z][idx]) return 2;
    if (this.explored[z][idx]) return 1;
    return 0;
  }

  /**
   * Recomputes 8-octant recursive shadowcasting FOV from (originX, originY, originZ).
   * When an open-air ('empty') tile on originZ is visible, the first solid tile directly
   * underneath it on a lower Z-level is also marked visible & explored.
   */
  public compute(world: WorldData, originX: number, originY: number, originZ: number, recordExplored = true): void {
    this.writeExplored = recordExplored;
    for (let z = 0; z < this.levels; z++) {
      this.visible[z].fill(0);
    }

    this.markVisible(world, originX, originY, originZ);

    // Standard 8-octant multipliers for recursive shadowcasting
    const mult = [
      [1, 0, 0, -1, -1, 0, 0, 1],
      [0, 1, -1, 0, 0, -1, 1, 0],
      [0, 1, 1, 0, 0, -1, -1, 0],
      [1, 0, 0, 1, -1, 0, 0, -1],
    ];

    for (let oct = 0; oct < 8; oct++) {
      this.castLight(
        world,
        originX,
        originY,
        originZ,
        1,
        1.0,
        0.0,
        this.radius,
        mult[0][oct],
        mult[1][oct],
        mult[2][oct],
        mult[3][oct]
      );
    }
  }

  private markVisible(world: WorldData, x: number, y: number, viewZ: number): void {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return;
    const idx = y * this.width + x;
    this.visible[viewZ][idx] = 1;
    if (this.writeExplored) {
      this.explored[viewZ][idx] = 1;
    }

    // If open air on viewZ, look straight down and mark the visible ground/lower floor tile too
    if (world.tiles[viewZ][y][x].kind === 'empty' && viewZ > 0) {
      const belowZ = findSurfaceZ(world.tiles, x, y, viewZ - 1);
      if (world.tiles[belowZ][y][x].kind !== 'empty') {
        this.visible[belowZ][idx] = 1;
        if (this.writeExplored) {
          this.explored[belowZ][idx] = 1;
        }
      }
    }
  }

  private blocksSight(world: WorldData, z: number, x: number, y: number): boolean {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return true;
    return world.tiles[z][y][x].blocksLight;
  }

  private castLight(
    world: WorldData,
    cx: number,
    cy: number,
    cz: number,
    row: number,
    startSlope: number,
    endSlope: number,
    radius: number,
    xx: number,
    xy: number,
    yx: number,
    yy: number
  ): void {
    if (startSlope < endSlope) return;
    const radiusSq = radius * radius;
    let nextStartSlope = startSlope;

    for (let j = row; j <= radius; j++) {
      let dx = -j - 1;
      const dy = -j;
      let blocked = false;

      while (dx <= 0) {
        dx += 1;
        const mapX = cx + dx * xx + dy * xy;
        const mapY = cy + dx * yx + dy * yy;

        const lSlope = (dx - 0.5) / (dy + 0.5);
        const rSlope = (dx + 0.5) / (dy - 0.5);

        if (startSlope < rSlope) {
          continue;
        } else if (endSlope > lSlope) {
          break;
        }

        if (dx * dx + dy * dy <= radiusSq) {
          this.markVisible(world, mapX, mapY, cz);
        }

        const isBlocking = this.blocksSight(world, cz, mapX, mapY);
        if (blocked) {
          if (isBlocking) {
            nextStartSlope = rSlope;
          } else {
            blocked = false;
            startSlope = nextStartSlope;
          }
        } else if (isBlocking && j < radius) {
          blocked = true;
          this.castLight(world, cx, cy, cz, j + 1, startSlope, lSlope, radius, xx, xy, yx, yy);
          nextStartSlope = rSlope;
        }
      }

      if (blocked) break;
    }
  }
}
