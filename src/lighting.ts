import { RGB, WorldData } from './types';
import { GROUND_Z } from './world/tiles';

export interface ViewportBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

interface CachedFlickerCell {
  offset: number; // index into Float32Array (multiple of 4)
  falloff: number;
  addR: number;
  addG: number;
  addB: number;
}

interface CachedFlickerLight {
  z: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  cells: CachedFlickerCell[];
}

function hasLineOfSight(
  world: WorldData,
  z: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number
): boolean {
  let cx = x0;
  let cy = y0;
  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;

  while (cx !== x1 || cy !== y1) {
    const e2 = err * 2;
    if (e2 > -dy) {
      err -= dy;
      cx += sx;
    }
    if (e2 < dx) {
      err += dx;
      cy += sy;
    }
    if (cx === x1 && cy === y1) return true;
    const tile = world.tiles[z]?.[cy]?.[cx];
    if (tile && tile.blocksLight) {
      return false;
    }
  }
  return true;
}

/**
 * High-performance lighting engine using reusable flat Float32Arrays:
 * - Pre-bakes ambient + static non-flickering lights (re-baked only when doors/hatches change).
 * - Pre-caches LOS cells for flickering static lights (zero raycasting per frame).
 * - Computes only visible Z-levels within viewport bounds each frame with zero object allocations.
 */
export class LightingSystem {
  public readonly width: number;
  public readonly height: number;
  public readonly levels: number;
  /** Flat RGBA-like buffer: [r, g, b, level] per tile at offset ((z * height + y) * width + x) * 4 */
  public readonly data: Float32Array;

  private readonly staticData: Float32Array;
  private readonly planeStride: number;
  private readonly rowStride: number;
  private flickerLights: CachedFlickerLight[] = [];
  private staticDirty = true;

  constructor(world: WorldData) {
    this.width = world.width;
    this.height = world.height;
    this.levels = world.levels;
    this.rowStride = this.width * 4;
    this.planeStride = this.height * this.rowStride;
    const totalFloats = this.levels * this.planeStride;
    this.staticData = new Float32Array(totalFloats);
    this.data = new Float32Array(totalFloats);
  }

  public invalidateStatic(): void {
    this.staticDirty = true;
  }

  public offset(z: number, x: number, y: number): number {
    return z * this.planeStride + y * this.rowStride + x * 4;
  }

  private bakeStatic(world: WorldData): void {
    const { width, height, levels } = world;
    const buf = this.staticData;

    // 1. Fill ambient lighting for all tiles
    for (let z = 0; z < levels; z++) {
      const planeOff = z * this.planeStride;
      const zTiles = world.tiles[z];
      for (let y = 0; y < height; y++) {
        const rowOff = planeOff + y * this.rowStride;
        const yTiles = zTiles[y];
        for (let x = 0; x < width; x++) {
          const base = yTiles[x].indoor ? 0.42 : 0.23;
          const off = rowOff + x * 4;
          buf[off] = base;
          buf[off + 1] = base * 1.02;
          buf[off + 2] = base * 1.06;
          buf[off + 3] = base;
        }
      }
    }

    // 2. Bake static lights (non-flickering directly into staticData; flickering into cached cell lists)
    this.flickerLights = [];

    for (const light of world.lights) {
      const rCeil = Math.ceil(light.radius);
      const lx = Math.round(light.x);
      const ly = Math.round(light.y);
      const yStart = Math.max(0, ly - rCeil);
      const yEnd = Math.min(height - 1, ly + rCeil);
      const xStart = Math.max(0, lx - rCeil);
      const xEnd = Math.min(width - 1, lx + rCeil);

      const colorR = (light.color.r / 255) * 1.15;
      const colorG = (light.color.g / 255) * 1.15;
      const colorB = (light.color.b / 255) * 1.15;
      const planeOff = light.z * this.planeStride;

      const flickerCells: CachedFlickerCell[] | null = light.flicker ? [] : null;

      for (let ty = yStart; ty <= yEnd; ty++) {
        const dy = ty - ly;
        const rowOff = planeOff + ty * this.rowStride;
        for (let tx = xStart; tx <= xEnd; tx++) {
          const dx = tx - lx;
          const dist = Math.hypot(dx, dy);
          if (dist > light.radius) continue;

          let coneWeight = 1.0;
          if (light.coneCos !== undefined && (light.dirX || light.dirY) && dist > 0.6) {
            const dot = (dx * (light.dirX ?? 0) + dy * (light.dirY ?? 0)) / dist;
            if (dot < light.coneCos) continue;
            coneWeight = Math.min(1.0, ((dot - light.coneCos) / (1 - light.coneCos)) * 1.35 + 0.15);
          }

          if (dist > 1.2 && !hasLineOfSight(world, light.z, lx, ly, tx, ty)) {
            continue;
          }

          const norm = 1 - dist / light.radius;
          const falloff = norm * norm * light.intensity * coneWeight;
          const off = rowOff + tx * 4;

          if (flickerCells) {
            flickerCells.push({
              offset: off,
              falloff,
              addR: colorR * falloff,
              addG: colorG * falloff,
              addB: colorB * falloff,
            });
          } else {
            buf[off] = Math.min(1.45, buf[off] + colorR * falloff);
            buf[off + 1] = Math.min(1.45, buf[off + 1] + colorG * falloff);
            buf[off + 2] = Math.min(1.45, buf[off + 2] + colorB * falloff);
            buf[off + 3] = Math.min(1.45, buf[off + 3] + falloff);
          }
        }
      }

      if (flickerCells && flickerCells.length > 0) {
        this.flickerLights.push({
          z: light.z,
          minX: xStart,
          maxX: xEnd,
          minY: yStart,
          maxY: yEnd,
          cells: flickerCells,
        });
      }
    }

    this.staticDirty = false;
  }

  private applyDynamicLight(
    world: WorldData,
    z: number,
    lxFloat: number,
    lyFloat: number,
    radius: number,
    intensity: number,
    cr: number,
    cg: number,
    cb: number,
    minX: number,
    minY: number,
    maxX: number,
    maxY: number,
    dirX = 0,
    dirY = 0,
    coneCos?: number
  ): void {
    const rCeil = Math.ceil(radius);
    const lx = Math.round(lxFloat);
    const ly = Math.round(lyFloat);

    if (lx + rCeil < minX || lx - rCeil > maxX || ly + rCeil < minY || ly - rCeil > maxY) {
      return;
    }

    const yStart = Math.max(minY, ly - rCeil);
    const yEnd = Math.min(maxY, ly + rCeil);
    const xStart = Math.max(minX, lx - rCeil);
    const xEnd = Math.min(maxX, lx + rCeil);

    const colorR = (cr / 255) * 1.15;
    const colorG = (cg / 255) * 1.15;
    const colorB = (cb / 255) * 1.15;
    const planeOff = z * this.planeStride;
    const buf = this.data;

    for (let ty = yStart; ty <= yEnd; ty++) {
      const dy = ty - ly;
      const rowOff = planeOff + ty * this.rowStride;
      for (let tx = xStart; tx <= xEnd; tx++) {
        const dx = tx - lx;
        const dist = Math.hypot(dx, dy);
        if (dist > radius) continue;

        let coneWeight = 1.0;
        if (coneCos !== undefined && (dirX || dirY) && dist > 0.6) {
          const dot = (dx * dirX + dy * dirY) / dist;
          if (dot < coneCos) continue;
          coneWeight = Math.min(1.0, ((dot - coneCos) / (1 - coneCos)) * 1.35 + 0.15);
        }

        if (dist > 1.2 && !hasLineOfSight(world, z, lx, ly, tx, ty)) {
          continue;
        }

        const norm = 1 - dist / radius;
        const falloff = norm * norm * intensity * coneWeight;
        const off = rowOff + tx * 4;

        buf[off] = Math.min(1.45, buf[off] + colorR * falloff);
        buf[off + 1] = Math.min(1.45, buf[off + 1] + colorG * falloff);
        buf[off + 2] = Math.min(1.45, buf[off + 2] + colorB * falloff);
        buf[off + 3] = Math.min(1.45, buf[off + 3] + falloff);
      }
    }
  }

  /**
   * Updates visible lighting for the current camera viewport and Z-slice.
   */
  public compute(world: WorldData, timeSec: number, bounds: ViewportBounds, viewZ: number): void {
    if (this.staticDirty) {
      this.bakeStatic(world);
    }

    const minX = Math.max(0, bounds.minX);
    const minY = Math.max(0, bounds.minY);
    const maxX = Math.min(this.width - 1, bounds.maxX);
    const maxY = Math.min(this.height - 1, bounds.maxY);

    // Underground levels have solid rock ceilings: only viewZ is visible.
    // Surface & upper floors can look down through open air to GROUND_Z.
    const minZ = viewZ < GROUND_Z ? viewZ : GROUND_Z;
    const maxZ = viewZ;

    const src = this.staticData;
    const dst = this.data;
    const xStartOff = minX * 4;
    const xEndOff = (maxX + 1) * 4;

    // 1. Copy pre-baked static lighting only for visible Z-levels & viewport rows
    for (let z = minZ; z <= maxZ; z++) {
      const planeOff = z * this.planeStride;
      for (let y = minY; y <= maxY; y++) {
        const rowOff = planeOff + y * this.rowStride;
        dst.set(src.subarray(rowOff + xStartOff, rowOff + xEndOff), rowOff + xStartOff);
      }
    }

    // 2. Apply pre-cached flickering static lights (no LOS raycasting!)
    if (this.flickerLights.length > 0) {
      const flickerFactor = 0.84 + 0.16 * Math.sin(timeSec * 17.3) * Math.cos(timeSec * 5.7);
      for (let i = 0; i < this.flickerLights.length; i++) {
        const fl = this.flickerLights[i];
        if (fl.z < minZ || fl.z > maxZ) continue;
        if (fl.maxX < minX || fl.minX > maxX || fl.maxY < minY || fl.minY > maxY) continue;
        const cells = fl.cells;
        for (let c = 0; c < cells.length; c++) {
          const cell = cells[c];
          const off = cell.offset;
          dst[off] = Math.min(1.45, dst[off] + cell.addR * flickerFactor);
          dst[off + 1] = Math.min(1.45, dst[off + 1] + cell.addG * flickerFactor);
          dst[off + 2] = Math.min(1.45, dst[off + 2] + cell.addB * flickerFactor);
          dst[off + 3] = Math.min(1.45, dst[off + 3] + cell.falloff * flickerFactor);
        }
      }
    }

    // 3. Apply dynamic vehicle lights (headlight cones, taillights, cruiser sirens, metro cabin)
    const sirenRed = Math.floor(timeSec * 4) % 2 === 0;
    for (let i = 0; i < world.vehicles.length; i++) {
      const car = world.vehicles[i];
      if (car.z < minZ || car.z > maxZ) continue;

      const rxRound = Math.round(car.x);
      const ryRound = Math.round(car.y);
      const cx = rxRound + (car.width - 1) / 2;
      const cy = ryRound + (car.height - 1) / 2;

      let fx = cx;
      let fy = cy;
      let rx = cx;
      let ry = cy;

      if (car.dy < 0) {
        fy = ryRound;
        ry = ryRound + car.height - 1;
      } else if (car.dy > 0) {
        fy = ryRound + car.height - 1;
        ry = ryRound;
      } else if (car.dx < 0) {
        fx = rxRound;
        rx = rxRound + car.width - 1;
      } else if (car.dx > 0) {
        fx = rxRound + car.width - 1;
        rx = rxRound;
      }

      // Headlight cone
      const isCyanBeam = car.kind === 'train' || car.kind === 'bike';
      this.applyDynamicLight(
        world,
        car.z,
        fx,
        fy,
        car.kind === 'train' ? 12.0 : car.kind === 'bike' ? 6.5 : 8.5,
        car.kind === 'train' ? 1.3 : car.kind === 'bike' ? 1.05 : 1.15,
        isCyanBeam ? 175 : 255,
        isCyanBeam ? 245 : 248,
        isCyanBeam ? 255 : 215,
        minX,
        minY,
        maxX,
        maxY,
        car.dx,
        car.dy,
        car.kind === 'bike' ? 0.82 : 0.72
      );

      // Train cabin glow
      if (car.kind === 'train') {
        this.applyDynamicLight(world, car.z, cx, cy, 6.5, 0.85, 120, 225, 255, minX, minY, maxX, maxY);
      }

      // Red taillight shimmer
      this.applyDynamicLight(
        world,
        car.z,
        rx - car.dx * 0.8,
        ry - car.dy * 0.8,
        3.4,
        0.75,
        255,
        45,
        55,
        minX,
        minY,
        maxX,
        maxY
      );

      // Flashing police siren
      if (car.kind === 'cruiser') {
        this.applyDynamicLight(
          world,
          car.z,
          cx,
          cy,
          6.2,
          0.92,
          sirenRed ? 255 : 58,
          sirenRed ? 48 : 148,
          sirenRed ? 68 : 255,
          minX,
          minY,
          maxX,
          maxY
        );
      }
    }
  }
}

const DEPTH_FACTORS = Array.from({ length: 10 }, (_, d) => (d <= 0 ? 1.0 : Math.pow(0.57, d)));
const EMISSIVE_DEPTH_FACTORS = Array.from({ length: 10 }, (_, d) => (d <= 0 ? 1.0 : Math.pow(0.68, d)));

export function shadeColor(
  base: RGB,
  lightR: number,
  lightG: number,
  lightB: number,
  depthDelta: number,
  selfEmissive = false
): string {
  const idx = depthDelta <= 0 ? 0 : depthDelta < DEPTH_FACTORS.length ? depthDelta : DEPTH_FACTORS.length - 1;
  const depthFactor = DEPTH_FACTORS[idx];
  const coolR = depthDelta > 0 ? 0.92 : 1.0;
  const coolG = depthDelta > 0 ? 0.96 : 1.0;
  const coolB = depthDelta > 0 ? 1.06 : 1.0;

  let r: number;
  let g: number;
  let b: number;

  if (selfEmissive) {
    const emissiveDepth = EMISSIVE_DEPTH_FACTORS[idx];
    r = base.r * emissiveDepth;
    g = base.g * emissiveDepth;
    b = base.b * emissiveDepth;
  } else {
    r = base.r * lightR * depthFactor * coolR;
    g = base.g * lightG * depthFactor * coolG;
    b = base.b * lightB * depthFactor * coolB;
  }

  const cr = Math.max(0, Math.min(255, Math.round(r)));
  const cg = Math.max(0, Math.min(255, Math.round(g)));
  const cb = Math.max(0, Math.min(255, Math.round(b)));
  return `rgb(${cr}, ${cg}, ${cb})`;
}
