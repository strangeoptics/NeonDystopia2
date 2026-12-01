import { LightSource, RGB, WorldData } from './types';

export interface TileLight {
  r: number;
  g: number;
  b: number;
  level: number;
}

export interface ViewportBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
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
 * Computes illumination for the visible camera viewport (plus margin) across all Z-levels.
 */
export function computeLighting(
  world: WorldData,
  timeSec: number,
  bounds?: ViewportBounds
): TileLight[][][] {
  const { width, height, levels } = world;
  const minX = bounds ? Math.max(0, bounds.minX) : 0;
  const minY = bounds ? Math.max(0, bounds.minY) : 0;
  const maxX = bounds ? Math.min(width - 1, bounds.maxX) : width - 1;
  const maxY = bounds ? Math.min(height - 1, bounds.maxY) : height - 1;

  const map: TileLight[][][] = [];
  for (let z = 0; z < levels; z++) {
    const plane: TileLight[][] = new Array(height);
    for (let y = minY; y <= maxY; y++) {
      const row: TileLight[] = new Array(width);
      for (let x = minX; x <= maxX; x++) {
        const tile = world.tiles[z][y][x];
        const base = tile.indoor ? 0.42 : 0.23;
        row[x] = { r: base, g: base * 1.02, b: base * 1.06, level: base };
      }
      plane[y] = row;
    }
    map.push(plane);
  }

  // Gather static lights + dynamic vehicle headlights
  const dynamicLights: LightSource[] = [...world.lights];
  for (const car of world.vehicles) {
    let hx = Math.round(car.x) + Math.floor(car.width / 2);
    let hy = Math.round(car.y) + Math.floor(car.height / 2);
    if (car.dy < 0) hy = Math.round(car.y) - 1;
    else if (car.dy > 0) hy = Math.round(car.y) + car.height;
    else if (car.dx < 0) hx = Math.round(car.x) - 1;
    else if (car.dx > 0) hx = Math.round(car.x) + car.width;

    dynamicLights.push({
      x: hx,
      y: hy,
      z: car.z,
      radius: 5.5,
      intensity: 0.85,
      color: { r: 235, g: 245, b: 255 },
    });
  }

  for (const light of dynamicLights) {
    const rCeil = Math.ceil(light.radius);
    const lx = Math.round(light.x);
    const ly = Math.round(light.y);

    // Skip lights completely outside viewport bounds
    if (lx + rCeil < minX || lx - rCeil > maxX || ly + rCeil < minY || ly - rCeil > maxY) {
      continue;
    }

    const flickerFactor = light.flicker
      ? 0.84 + 0.16 * Math.sin(timeSec * 17.3) * Math.cos(timeSec * 5.7)
      : 1.0;
    const effIntensity = light.intensity * flickerFactor;

    const yStart = Math.max(minY, ly - rCeil);
    const yEnd = Math.min(maxY, ly + rCeil);
    const xStart = Math.max(minX, lx - rCeil);
    const xEnd = Math.min(maxX, lx + rCeil);

    for (let ty = yStart; ty <= yEnd; ty++) {
      const dy = ty - ly;
      for (let tx = xStart; tx <= xEnd; tx++) {
        const dx = tx - lx;
        const dist = Math.hypot(dx, dy);
        if (dist > light.radius) continue;

        if (dist > 1.2 && !hasLineOfSight(world, light.z, lx, ly, tx, ty)) {
          continue;
        }

        const norm = 1 - dist / light.radius;
        const falloff = norm * norm * effIntensity;

        const cell = map[light.z][ty][tx];
        cell.r = Math.min(1.45, cell.r + (light.color.r / 255) * falloff * 1.15);
        cell.g = Math.min(1.45, cell.g + (light.color.g / 255) * falloff * 1.15);
        cell.b = Math.min(1.45, cell.b + (light.color.b / 255) * falloff * 1.15);
        cell.level = Math.min(1.45, cell.level + falloff);
      }
    }
  }

  return map;
}

export function shadeColor(base: RGB, light: TileLight, depthDelta: number, selfEmissive = false): string {
  const depthFactor = depthDelta <= 0 ? 1.0 : Math.pow(0.57, depthDelta);
  const coolR = depthDelta > 0 ? 0.92 : 1.0;
  const coolG = depthDelta > 0 ? 0.96 : 1.0;
  const coolB = depthDelta > 0 ? 1.06 : 1.0;

  let r: number;
  let g: number;
  let b: number;

  if (selfEmissive) {
    const emissiveDepth = depthDelta <= 0 ? 1.0 : Math.pow(0.68, depthDelta);
    r = base.r * emissiveDepth;
    g = base.g * emissiveDepth;
    b = base.b * emissiveDepth;
  } else {
    r = base.r * light.r * depthFactor * coolR;
    g = base.g * light.g * depthFactor * coolG;
    b = base.b * light.b * depthFactor * coolB;
  }

  const cr = Math.max(0, Math.min(255, Math.round(r)));
  const cg = Math.max(0, Math.min(255, Math.round(g)));
  const cb = Math.max(0, Math.min(255, Math.round(b)));
  return `rgb(${cr}, ${cg}, ${cb})`;
}
