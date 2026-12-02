import { FovSystem, Visibility } from './fov';
import { LightingSystem, shadeColor, ViewportBounds } from './lighting';
import { RainSystem } from './rain';
import { isSteamVentActive, isSteamVentWarning } from './systems/hazardSystem';
import { traceLineOfFire } from './systems/tacticalSystem';
import { CombatVfx, Entity, PlayerStatusState, RGB, TargetingState, Tile, Vehicle, WorldData, WorldItem } from './types';
import { findSurfaceZ, GROUND_Z } from './world/tiles';

const LUT_LEN = 10;
const makeDepthLut = (base: number): number[] =>
  Array.from({ length: LUT_LEN }, (_, d) => (d <= 0 ? 1.0 : Math.pow(base, d)));
const depthLut = (lut: number[], delta: number): number =>
  delta <= 0 ? lut[0] : delta < LUT_LEN ? lut[delta] : lut[LUT_LEN - 1];

const LUT_EXPLORED = makeDepthLut(0.62);
const LUT_GLOW = makeDepthLut(0.55);
const LUT_OVERHEAD_NEON = makeDepthLut(0.86);
const LUT_NEON_SIGN = makeDepthLut(0.65);
const LUT_RAIN = makeDepthLut(0.66);

const C_HEADLIGHT: RGB = { r: 255, g: 248, b: 185 };
const C_CYAN_HEADLIGHT: RGB = { r: 175, g: 248, b: 255 };
const C_TAILLIGHT: RGB = { r: 255, g: 56, b: 64 };
const C_SIREN_RED: RGB = { r: 255, g: 48, b: 68 };
const C_SIREN_BLUE: RGB = { r: 62, g: 158, b: 255 };

interface QueuedNeon {
  glyph: string;
  px: number;
  py: number;
  css: string;
  blur: number;
}

interface RainBucket {
  css: string;
  coords: number[]; // flat [x0, y0, x1, y1, ...]
}

export interface CellInspection {
  x: number;
  y: number;
  z: number;
  depthDelta: number;
  visibility: Visibility;
  tile: Tile;
  overheadSign?: { tile: Tile; z: number; floorsAbove: number };
  item?: WorldItem;
  entity?: Entity;
  vehicle?: Vehicle;
  lightLevel: number;
}

export class AsciiRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private cellW = 14;
  private cellH = 20;
  private viewCols = 56;
  private viewRows = 32;
  private camX = 0;
  private camY = 0;

  // Reusable per-frame caches to avoid GC allocations
  private entityMap = new Map<number, Entity>();
  private itemMap = new Map<number, WorldItem>();
  private vehicleMap = new Map<number, Vehicle>();
  private rainZCache = new Uint8Array(56 * 32);
  private neonQueue: QueuedNeon[] = [];
  private rainBuckets = new Map<number, RainBucket>();

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not acquire 2D canvas context');
    }
    this.ctx = ctx;
  }

  public resize(container: HTMLElement, worldWidth: number, worldHeight: number): void {
    const rect = container.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;

    // Crisp classic roguelike glyph size; viewport scrolls across the larger megacity
    this.cellH = rect.height < 520 ? 16 : 20;
    this.cellW = Math.round(this.cellH * 0.72);

    this.viewCols = Math.min(worldWidth, Math.max(24, Math.floor(rect.width / this.cellW)));
    this.viewRows = Math.min(worldHeight, Math.max(16, Math.floor(rect.height / this.cellH)));
    this.rainZCache = new Uint8Array(this.viewCols * this.viewRows);

    const canvasW = this.cellW * this.viewCols;
    const canvasH = this.cellH * this.viewRows;

    this.canvas.style.width = `${canvasW}px`;
    this.canvas.style.height = `${canvasH}px`;
    this.canvas.width = Math.round(canvasW * dpr);
    this.canvas.height = Math.round(canvasH * dpr);

    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const fontSize = Math.round(this.cellH * 0.9);
    this.ctx.font = `bold ${fontSize}px Consolas, "Cascadia Mono", "DejaVu Sans Mono", "Courier New", monospace`;
    this.ctx.textAlign = 'center';
    this.ctx.textBaseline = 'middle';
  }

  public getViewportSize(): { cols: number; rows: number; camX: number; camY: number } {
    return { cols: this.viewCols, rows: this.viewRows, camX: this.camX, camY: this.camY };
  }

  public updateCamera(focusX: number, focusY: number, world: WorldData): ViewportBounds {
    const maxCamX = Math.max(0, world.width - this.viewCols);
    const maxCamY = Math.max(0, world.height - this.viewRows);

    this.camX = Math.max(0, Math.min(maxCamX, Math.floor(focusX - this.viewCols / 2)));
    this.camY = Math.max(0, Math.min(maxCamY, Math.floor(focusY - this.viewRows / 2)));

    return {
      minX: this.camX,
      minY: this.camY,
      maxX: Math.min(world.width - 1, this.camX + this.viewCols - 1),
      maxY: Math.min(world.height - 1, this.camY + this.viewRows - 1),
    };
  }

  public screenToTile(clientX: number, clientY: number, world: WorldData): { x: number; y: number } | null {
    const rect = this.canvas.getBoundingClientRect();
    const rx = clientX - rect.left;
    const ry = clientY - rect.top;
    const col = Math.floor(rx / this.cellW);
    const row = Math.floor(ry / this.cellH);
    if (col < 0 || row < 0 || col >= this.viewCols || row >= this.viewRows) {
      return null;
    }
    const x = this.camX + col;
    const y = this.camY + row;
    if (x < 0 || y < 0 || x >= world.width || y >= world.height) {
      return null;
    }
    return { x, y };
  }

  public inspectCell(
    world: WorldData,
    lighting: LightingSystem,
    fov: FovSystem,
    x: number,
    y: number,
    viewZ: number
  ): CellInspection | null {
    if (x < 0 || y < 0 || x >= world.width || y >= world.height) return null;
    const foundZ = findSurfaceZ(world.tiles, x, y, viewZ);

    const tile = world.tiles[foundZ][y][x];
    const lightLevel = lighting.data[lighting.offset(foundZ, x, y) + 3];

    const visibility = fov.getVisibility(foundZ, x, y);
    let overheadSign: { tile: Tile; z: number; floorsAbove: number } | undefined;
    if (visibility === 2 && viewZ >= GROUND_Z && tile.kind !== 'neon_sign') {
      for (let oz = viewZ + 1; oz < world.levels; oz++) {
        const upTile = world.tiles[oz][y][x];
        if (upTile.kind === 'neon_sign') {
          overheadSign = { tile: upTile, z: oz, floorsAbove: oz - viewZ };
          break;
        }
      }
    }

    const item = visibility === 2 ? world.items.find((it) => it.z === foundZ && it.x === x && it.y === y) : undefined;
    const entity =
      visibility === 2 ? world.entities.find((e) => e.z === foundZ && e.x === x && e.y === y) : undefined;
    const vehicle =
      visibility === 2
        ? world.vehicles.find((v) => {
            const vx = Math.round(v.x);
            const vy = Math.round(v.y);
            return v.z === foundZ && x >= vx && x < vx + v.width && y >= vy && y < vy + v.height;
          })
        : undefined;

    return {
      x,
      y,
      z: foundZ,
      depthDelta: viewZ - foundZ,
      visibility,
      tile,
      overheadSign,
      item,
      entity,
      vehicle,
      lightLevel,
    };
  }

  private enqueueNeon(count: number, glyph: string, px: number, py: number, css: string, blur: number): number {
    const slot = this.neonQueue[count];
    if (slot) {
      slot.glyph = glyph;
      slot.px = px;
      slot.py = py;
      slot.css = css;
      slot.blur = blur;
    } else {
      this.neonQueue.push({ glyph, px, py, css, blur });
    }
    return count + 1;
  }

  private shadeExplored(base: RGB, depthDelta: number): string {
    const lum = base.r * 0.299 + base.g * 0.587 + base.b * 0.114;
    const depthFactor = depthLut(LUT_EXPLORED, depthDelta);
    const r = Math.round(Math.min(255, lum * 0.24 * depthFactor));
    const g = Math.round(Math.min(255, lum * 0.28 * depthFactor));
    const b = Math.round(Math.min(255, lum * 0.36 * depthFactor));
    return `rgb(${r}, ${g}, ${b})`;
  }

  private getVehicleCell(
    vehicle: Vehicle,
    localX: number,
    localY: number,
    timeSec: number
  ): { glyph: string; color: RGB; bg?: RGB; emissive?: boolean } {
    const sirenRed = Math.floor(timeSec * 4) % 2 === 0;
    const isVert = vehicle.dy !== 0;
    const len = isVert ? vehicle.height : vehicle.width;
    const fwd = isVert
      ? vehicle.dy < 0
        ? localY
        : vehicle.height - 1 - localY
      : vehicle.dx < 0
        ? localX
        : vehicle.width - 1 - localX;
    const sidePos = isVert ? localX : localY;
    const sideLen = isVert ? vehicle.width : vehicle.height;
    const isEdge = sidePos === 0 || sidePos === sideLen - 1;
    const bg = vehicle.chassisBg;

    // 0. Underground Cyberpunk Metro Train (16x3 horizontal multi-car express)
    if (vehicle.kind === 'train') {
      if (fwd === 0) {
        return isEdge
          ? { glyph: 'o', color: C_CYAN_HEADLIGHT, bg, emissive: true }
          : { glyph: vehicle.dx < 0 ? '◄' : '►', color: vehicle.bodyColor, bg, emissive: true };
      }
      if (fwd === len - 1) {
        return isEdge
          ? { glyph: '▪', color: C_TAILLIGHT, bg, emissive: true }
          : { glyph: '│', color: vehicle.bodyColor, bg };
      }
      if (fwd === 5 || fwd === 10) {
        return { glyph: isEdge ? '─' : '╬', color: vehicle.trimColor, bg };
      }
      return isEdge
        ? { glyph: '═', color: vehicle.bodyColor, bg }
        : { glyph: '▒', color: vehicle.glassColor, bg, emissive: true };
    }

    // 1. Cyber-Bike (1x3 vertical or 3x1 horizontal)
    if (vehicle.kind === 'bike') {
      if (fwd === 0) {
        const nose = isVert ? (vehicle.dy < 0 ? '▲' : '▼') : vehicle.dx < 0 ? '◄' : '►';
        return { glyph: nose, color: C_CYAN_HEADLIGHT, emissive: true };
      }
      if (fwd === len - 1) {
        return { glyph: '▪', color: C_TAILLIGHT, emissive: true };
      }
      return { glyph: isVert ? '║' : '═', color: vehicle.bodyColor, bg, emissive: true };
    }

    // 2. Heavy Cargo Truck (3x7 vertical or 7x3 horizontal)
    if (vehicle.kind === 'truck') {
      const sideRail = isVert ? '║' : '═';
      if (fwd === 0) {
        if (isEdge) return { glyph: 'o', color: C_HEADLIGHT, bg, emissive: true };
        const frontGlyph = isVert ? (vehicle.dy < 0 ? '▀' : '▄') : '█';
        return { glyph: frontGlyph, color: vehicle.bodyColor, bg };
      }
      if (fwd === 1) {
        return isEdge
          ? { glyph: sideRail, color: vehicle.bodyColor, bg }
          : { glyph: '▓', color: vehicle.glassColor, bg };
      }
      if (fwd === 2) {
        const ribEdge = isVert ? (sidePos === 0 ? '╠' : '╣') : sidePos === 0 ? '╦' : '╩';
        return { glyph: isEdge ? ribEdge : isVert ? '═' : '║', color: vehicle.trimColor, bg };
      }
      if (fwd === len - 1) {
        if (isEdge) return { glyph: '▪', color: C_TAILLIGHT, bg, emissive: true };
        const rearGlyph = isVert ? (vehicle.dy < 0 ? '▄' : '▀') : '║';
        return { glyph: rearGlyph, color: vehicle.bodyColor, bg };
      }
      return isEdge
        ? { glyph: sideRail, color: vehicle.bodyColor, bg }
        : { glyph: fwd % 2 === 1 ? '╬' : '▒', color: vehicle.trimColor, bg };
    }

    // 3. Taxi / Autonomous Sedan & Corp-Cruiser (3x5 vertical or 5x3 horizontal)
    const sideRail = isVert ? '║' : '─';
    if (fwd === 0) {
      if (isEdge) return { glyph: 'o', color: C_HEADLIGHT, bg, emissive: true };
      const frontGlyph = isVert ? (vehicle.dy < 0 ? '▀' : '▄') : vehicle.dx < 0 ? '◄' : '►';
      return { glyph: frontGlyph, color: vehicle.bodyColor, bg };
    }
    if (fwd === 1) {
      return isEdge
        ? { glyph: sideRail, color: vehicle.bodyColor, bg }
        : { glyph: '▓', color: vehicle.glassColor, bg };
    }
    if (fwd === 2) {
      if (isEdge) return { glyph: sideRail, color: vehicle.bodyColor, bg };
      const roofColor = vehicle.kind === 'cruiser' ? (sirenRed ? C_SIREN_RED : C_SIREN_BLUE) : vehicle.trimColor;
      return { glyph: '≡', color: roofColor, bg, emissive: true };
    }
    if (fwd === 3) {
      return isEdge
        ? { glyph: sideRail, color: vehicle.bodyColor, bg }
        : { glyph: '▒', color: vehicle.glassColor, bg };
    }
    if (isEdge) return { glyph: '▪', color: C_TAILLIGHT, bg, emissive: true };
    const rearGlyph = isVert ? (vehicle.dy < 0 ? '▄' : '▀') : '│';
    return { glyph: rearGlyph, color: vehicle.bodyColor, bg };
  }

  private rebuildSpatialMaps(world: WorldData, viewZ: number): void {
    const wWidth = world.width;
    const planeCells = wWidth * world.height;
    const minZ = viewZ < GROUND_Z ? viewZ : GROUND_Z;
    const maxX = this.camX + this.viewCols - 1;
    const maxY = this.camY + this.viewRows - 1;

    this.entityMap.clear();
    for (let i = 0; i < world.entities.length; i++) {
      const ent = world.entities[i];
      if (ent.z < minZ || ent.z > viewZ) continue;
      if (ent.x < this.camX || ent.x > maxX || ent.y < this.camY || ent.y > maxY) continue;
      this.entityMap.set(ent.z * planeCells + ent.y * wWidth + ent.x, ent);
    }

    this.itemMap.clear();
    for (let i = 0; i < world.items.length; i++) {
      const it = world.items[i];
      if (it.z < minZ || it.z > viewZ) continue;
      if (it.x < this.camX || it.x > maxX || it.y < this.camY || it.y > maxY) continue;
      this.itemMap.set(it.z * planeCells + it.y * wWidth + it.x, it);
    }

    this.vehicleMap.clear();
    for (let i = 0; i < world.vehicles.length; i++) {
      const car = world.vehicles[i];
      if (car.z < minZ || car.z > viewZ) continue;
      const vx = Math.round(car.x);
      const vy = Math.round(car.y);
      if (vx + car.width <= this.camX || vx > maxX || vy + car.height <= this.camY || vy > maxY) continue;
      const x0 = Math.max(this.camX, vx);
      const x1 = Math.min(maxX, vx + car.width - 1);
      const y0 = Math.max(this.camY, vy);
      const y1 = Math.min(maxY, vy + car.height - 1);
      const zOff = car.z * planeCells;
      for (let cy = y0; cy <= y1; cy++) {
        const rowOff = zOff + cy * wWidth;
        for (let cx = x0; cx <= x1; cx++) {
          this.vehicleMap.set(rowOff + cx, car);
        }
      }
    }
  }

  public render(
    world: WorldData,
    lighting: LightingSystem,
    fov: FovSystem,
    viewZ: number,
    hoverTile: { x: number; y: number } | null,
    timeSec = 0,
    rain?: RainSystem,
    thermalRange = 0,
    cyberpsychoGlitch = false,
    targeting?: TargetingState | null,
    vfxList?: CombatVfx[],
    turnCount = 0,
    playerStatuses?: PlayerStatusState
  ): void {
    const ctx = this.ctx;
    const totalW = this.viewCols * this.cellW;
    const totalH = this.viewRows * this.cellH;
    const wWidth = world.width;
    const wHeight = world.height;
    const planeCells = wWidth * wHeight;
    const lData = lighting.data;

    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, totalW, totalH);

    this.rebuildSpatialMaps(world, viewZ);

    // Cyberpsycho RGB-split flicker pulse (±2px red/cyan chromatic ghost on @ & nearby hostiles)
    let rgbSplitOffset = 0;
    let playerX = -1000;
    let playerY = -1000;
    if (cyberpsychoGlitch) {
      const cycle = timeSec % 3.4;
      if (cycle < 0.16) {
        rgbSplitOffset = 2;
      } else if (cycle > 0.24 && cycle < 0.31) {
        rgbSplitOffset = -2;
      }
      if (rgbSplitOffset !== 0) {
        const player = world.entities.find((e) => e.kind === 'player');
        if (player) {
          playerX = player.x;
          playerY = player.y;
        }
      }
    }

    const rainEnabled = Boolean(rain && rain.enabled);
    if (rainEnabled) {
      this.rainZCache.fill(255);
    }
    let neonCount = 0;

    for (let row = 0; row < this.viewRows; row++) {
      const y = this.camY + row;
      if (y >= wHeight) continue;
      const py = row * this.cellH + this.cellH * 0.52;
      const rainRowOff = row * this.viewCols;

      for (let col = 0; col < this.viewCols; col++) {
        const x = this.camX + col;
        if (x >= wWidth) continue;
        const px = col * this.cellW + this.cellW * 0.5;

        const foundZ = findSurfaceZ(world.tiles, x, y, viewZ);

        const depthDelta = viewZ - foundZ;
        const tile = world.tiles[foundZ][y][x];
        const vis = fov.getVisibility(foundZ, x, y);
        if (vis === 0) {
          continue; // Unexplored darkness
        }

        // Explored (Fog of War memory): dim desaturated terrain silhouette only, no dynamic entities/vehicles
        if (vis === 1) {
          if (tile.bg) {
            ctx.fillStyle = this.shadeExplored(tile.bg, depthDelta);
            ctx.fillRect(col * this.cellW, row * this.cellH, this.cellW, this.cellH);
          }
          ctx.fillStyle = this.shadeExplored(tile.fg, depthDelta);
          ctx.fillText(tile.glyph, px, py);
          continue;
        }

        if (rainEnabled && !tile.indoor) {
          this.rainZCache[rainRowOff + col] = foundZ;
        }

        const lOff = lighting.offset(foundZ, x, y);
        const lr = lData[lOff];
        const lg = lData[lOff + 1];
        const lb = lData[lOff + 2];
        const lLevel = lData[lOff + 3];

        // Render tile background (e.g. dark tarmac asphalt) shaded by light & Z-depth
        if (tile.bg) {
          ctx.fillStyle = shadeColor(tile.bg, lr, lg, lb, depthDelta, false);
          ctx.fillRect(col * this.cellW, row * this.cellH, this.cellW, this.cellH);
        }

        // Warm streetlight / neon pool glow on outdoor ground
        if (tile.kind === 'sidewalk' || tile.kind === 'asphalt' || tile.kind === 'streetlamp') {
          const glow = Math.max(0, lLevel - 0.34);
          if (glow > 0.02) {
            const depthAtten = depthLut(LUT_GLOW, depthDelta);
            const alpha = Math.min(0.18, glow * 0.16 * depthAtten);
            const gr = Math.min(255, Math.round(lr * 215));
            const gg = Math.min(255, Math.round(lg * 205));
            const gb = Math.min(255, Math.round(lb * 185));
            ctx.fillStyle = `rgba(${gr}, ${gg}, ${gb}, ${alpha.toFixed(3)})`;
            ctx.fillRect(col * this.cellW, row * this.cellH, this.cellW, this.cellH);
          }
        }

        const cellKey = foundZ * planeCells + y * wWidth + x;

        // Render vehicles (O(1) spatial lookup)
        const car = this.vehicleMap.get(cellKey);
        if (car) {
          const part = this.getVehicleCell(car, x - Math.round(car.x), y - Math.round(car.y), timeSec);
          if (part.bg) {
            ctx.fillStyle = shadeColor(part.bg, lr, lg, lb, depthDelta, false);
            ctx.fillRect(col * this.cellW, row * this.cellH, this.cellW, this.cellH);
          }
          ctx.fillStyle = shadeColor(part.color, lr, lg, lb, depthDelta, Boolean(part.emissive));
          ctx.fillText(part.glyph, px, py);
          continue;
        }

        // Render entities (O(1) spatial lookup)
        const ent = this.entityMap.get(cellKey);
        if (ent) {
          const isPlayer = ent.kind === 'player';
          const applyRgbSplit =
            rgbSplitOffset !== 0 &&
            depthDelta === 0 &&
            (isPlayer ||
              (Boolean(ent.hostile) && Math.abs(ent.x - playerX) <= 10 && Math.abs(ent.y - playerY) <= 10));

          if (ent.hitFlash && ent.hitFlash > 0) {
            ctx.fillStyle = 'rgba(255, 48, 62, 0.55)';
            ctx.fillRect(col * this.cellW, row * this.cellH, this.cellW, this.cellH);
            ctx.fillStyle = '#ffffff';
          } else {
            // Subtle status tint on player '@' when afflicted by Acid, Shock, or Rad/Burn
            if (isPlayer && playerStatuses && depthDelta === 0) {
              if (playerStatuses.shockTurns > 0) {
                const spark = Math.floor(timeSec * 12) % 2 === 0 ? 0.36 : 0.16;
                ctx.fillStyle = `rgba(92, 225, 255, ${spark})`;
                ctx.fillRect(col * this.cellW, row * this.cellH, this.cellW, this.cellH);
              } else if (playerStatuses.burnTurns > 0) {
                ctx.fillStyle = 'rgba(255, 102, 48, 0.3)';
                ctx.fillRect(col * this.cellW, row * this.cellH, this.cellW, this.cellH);
              } else if (playerStatuses.acidTurns > 0) {
                ctx.fillStyle = 'rgba(100, 232, 76, 0.28)';
                ctx.fillRect(col * this.cellW, row * this.cellH, this.cellW, this.cellH);
              }
            }
            // Subtle tactical status overlay on affected hostiles
            if (ent.hostile && depthDelta === 0) {
              if ((ent.frozenTurns ?? 0) > 0) {
                ctx.fillStyle = 'rgba(85, 225, 255, 0.34)';
                ctx.fillRect(col * this.cellW, row * this.cellH, this.cellW, this.cellH);
              } else if ((ent.stunnedTurns ?? 0) > 0) {
                const spark = Math.floor(timeSec * 12) % 2 === 0 ? 0.36 : 0.16;
                ctx.fillStyle = `rgba(92, 195, 255, ${spark})`;
                ctx.fillRect(col * this.cellW, row * this.cellH, this.cellW, this.cellH);
              } else if ((ent.blindedTurns ?? 0) > 0) {
                const strobe = Math.floor(timeSec * 8) % 2 === 0 ? 0.34 : 0.14;
                ctx.fillStyle = `rgba(255, 242, 130, ${strobe})`;
                ctx.fillRect(col * this.cellW, row * this.cellH, this.cellW, this.cellH);
              } else if ((ent.nettedTurns ?? 0) > 0) {
                ctx.fillStyle = 'rgba(240, 175, 72, 0.28)';
                ctx.fillRect(col * this.cellW, row * this.cellH, this.cellW, this.cellH);
              }
            }
            if (applyRgbSplit) {
              ctx.fillStyle = 'rgba(255, 58, 78, 0.72)';
              ctx.fillText(ent.glyph, px - rgbSplitOffset, py);
              ctx.fillStyle = 'rgba(64, 240, 255, 0.72)';
              ctx.fillText(ent.glyph, px + rgbSplitOffset, py);
            }
            ctx.fillStyle = shadeColor(ent.fg, lr, lg, lb, depthDelta, isPlayer || Boolean(ent.hostile && depthDelta === 0));
          }
          ctx.fillText(ent.glyph, px, py);
          continue;
        }

        // Render ground items (O(1) spatial lookup)
        const worldItem = this.itemMap.get(cellKey);
        if (worldItem) {
          ctx.fillStyle = shadeColor(worldItem.item.fg, lr, lg, lb, depthDelta, depthDelta === 0);
          ctx.fillText(worldItem.item.glyph, px, py);
          continue;
        }

        // Render base tile glyph (or project overhead neon signs on surface facades!)
        if (viewZ >= GROUND_Z && tile.kind !== 'neon_sign') {
          let overheadNeon: { tile: Tile; delta: number } | null = null;
          let hasOverheadSkybridge = false;
          for (let oz = viewZ + 1; oz < world.levels; oz++) {
            const upTile = world.tiles[oz][y][x];
            if (upTile.kind === 'neon_sign' && !overheadNeon) {
              overheadNeon = { tile: upTile, delta: oz - viewZ };
            }
            if (!tile.indoor && (upTile.name === 'Skybridge Grate' || upTile.kind === 'railing')) {
              hasOverheadSkybridge = true;
            }
          }

          if (overheadNeon) {
            const upAtten = depthLut(LUT_OVERHEAD_NEON, overheadNeon.delta);
            const nr = Math.round(overheadNeon.tile.fg.r * upAtten);
            const ng = Math.round(overheadNeon.tile.fg.g * upAtten);
            const nb = Math.round(overheadNeon.tile.fg.b * upAtten);
            ctx.fillStyle = `rgba(${nr}, ${ng}, ${nb}, ${(0.18 * upAtten).toFixed(3)})`;
            ctx.fillRect(col * this.cellW, row * this.cellH, this.cellW, this.cellH);
            const neonCss = `rgb(${nr}, ${ng}, ${nb})`;
            neonCount = this.enqueueNeon(neonCount, overheadNeon.tile.glyph, px, py, neonCss, 7);
            continue;
          }

          if (hasOverheadSkybridge) {
            ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
            ctx.fillRect(col * this.cellW, row * this.cellH, this.cellW, this.cellH);
          }
        }

        const selfEmissive =
          tile.kind === 'streetlamp' ||
          tile.kind === 'neon_sign' ||
          (tile.kind === 'stairs_up' && depthDelta === 0) ||
          (tile.kind === 'terminal' && depthDelta === 0);

        if (tile.kind === 'neon_sign') {
          const depthAtten = depthLut(LUT_NEON_SIGN, depthDelta);
          const nr = Math.round(tile.fg.r * depthAtten);
          const ng = Math.round(tile.fg.g * depthAtten);
          const nb = Math.round(tile.fg.b * depthAtten);
          ctx.fillStyle = `rgba(${nr}, ${ng}, ${nb}, ${(0.22 * depthAtten).toFixed(3)})`;
          ctx.fillRect(col * this.cellW, row * this.cellH, this.cellW, this.cellH);
          const neonCss = `rgb(${nr}, ${ng}, ${nb})`;
          const blur = depthDelta === 0 ? 10 : 5;
          neonCount = this.enqueueNeon(neonCount, tile.glyph, px, py, neonCss, blur);
          continue;
        }

        // Animated underground environmental hazards (acid puddles, electrified runoff, pulsing steam vents)
        if (depthDelta === 0) {
          if (tile.kind === 'hazard_acid') {
            const bubble = Math.sin(timeSec * 3.8 + x * 0.9 + y * 1.3) > 0.35;
            ctx.fillStyle = bubble ? 'rgb(145, 255, 88)' : 'rgb(102, 232, 62)';
            ctx.fillText(bubble ? '≈' : '~', px, py);
            continue;
          }
          if (tile.kind === 'hazard_shock') {
            const spark = Math.sin(timeSec * 14.0 + x * 2.1 + y * 1.7) > 0.72;
            if (spark) {
              ctx.fillStyle = 'rgba(130, 238, 255, 0.28)';
              ctx.fillRect(col * this.cellW, row * this.cellH, this.cellW, this.cellH);
              neonCount = this.enqueueNeon(neonCount, '*', px, py, 'rgb(185, 248, 255)', 7);
            } else {
              ctx.fillStyle = 'rgb(88, 215, 255)';
              ctx.fillText('~', px, py);
            }
            continue;
          }
          if (tile.kind === 'hazard_steam') {
            if (isSteamVentActive(turnCount)) {
              ctx.fillStyle = 'rgba(255, 118, 42, 0.42)';
              ctx.fillRect(col * this.cellW, row * this.cellH, this.cellW, this.cellH);
              neonCount = this.enqueueNeon(neonCount, '▒', px, py, 'rgb(255, 215, 155)', 9);
            } else if (isSteamVentWarning(turnCount)) {
              const pulse = Math.floor(timeSec * 6) % 2 === 0;
              ctx.fillStyle = pulse ? 'rgba(255, 165, 65, 0.24)' : 'rgba(255, 165, 65, 0.1)';
              ctx.fillRect(col * this.cellW, row * this.cellH, this.cellW, this.cellH);
              ctx.fillStyle = pulse ? 'rgb(255, 195, 92)' : 'rgb(225, 145, 72)';
              ctx.fillText('^', px, py);
            } else {
              ctx.fillStyle = shadeColor({ r: 145, g: 138, b: 132 }, lr, lg, lb, depthDelta, false);
              ctx.fillText('^', px, py);
            }
            continue;
          }
        }

        ctx.fillStyle = shadeColor(tile.fg, lr, lg, lb, depthDelta, selfEmissive);
        ctx.fillText(tile.glyph, px, py);
      }
    }

    // Batched neon bloom pass (single ctx.save/restore instead of per-tile state churn)
    if (neonCount > 0) {
      ctx.save();
      let lastBlur = -1;
      for (let i = 0; i < neonCount; i++) {
        const n = this.neonQueue[i];
        if (n.blur !== lastBlur) {
          ctx.shadowBlur = n.blur;
          lastBlur = n.blur;
        }
        ctx.shadowColor = n.css;
        ctx.fillStyle = n.css;
        ctx.fillText(n.glyph, n.px, n.py);
      }
      ctx.restore();
    }

    // Kiroshi Bio-Thermal v2: pulsing thermal '?' blips for hidden hostiles through walls
    if (thermalRange > 0) {
      const player = world.entities.find((e) => e.kind === 'player');
      if (player && player.z === viewZ) {
        const pulse = 0.55 + 0.45 * Math.sin(timeSec * 6.0);
        const rRangeSq = thermalRange * thermalRange;
        ctx.save();
        ctx.shadowBlur = 7;
        ctx.shadowColor = 'rgba(255, 82, 36, 0.85)';
        ctx.fillStyle = `rgba(255, ${Math.round(92 + pulse * 68)}, 42, ${(0.55 + pulse * 0.4).toFixed(2)})`;
        for (let i = 0; i < world.entities.length; i++) {
          const ent = world.entities[i];
          if (!ent.hostile || ent.z !== viewZ) continue;
          if (fov.getVisibility(viewZ, ent.x, ent.y) === 2) continue;
          const dx = ent.x - player.x;
          const dy = ent.y - player.y;
          if (dx * dx + dy * dy > rRangeSq) continue;
          const col = ent.x - this.camX;
          const row = ent.y - this.camY;
          if (col < 0 || row < 0 || col >= this.viewCols || row >= this.viewRows) continue;
          ctx.fillText('?', col * this.cellW + this.cellW * 0.5, row * this.cellH + this.cellH * 0.5 + 0.5);
        }
        ctx.restore();
      }
    }

    if (rainEnabled && rain) {
      this.renderRain(world, lighting, viewZ, rain);
    }

    if (vfxList && vfxList.length > 0) {
      this.renderCombatVfx(vfxList, viewZ);
    }

    if (targeting) {
      this.renderTargetingOverlay(world, viewZ, targeting, timeSec);
    } else if (hoverTile) {
      const hCol = hoverTile.x - this.camX;
      const hRow = hoverTile.y - this.camY;
      if (hCol >= 0 && hRow >= 0 && hCol < this.viewCols && hRow < this.viewRows) {
        ctx.strokeStyle = 'rgba(240, 216, 72, 0.75)';
        ctx.lineWidth = 1;
        ctx.strokeRect(hCol * this.cellW + 0.5, hRow * this.cellH + 0.5, this.cellW - 1, this.cellH - 1);
      }
    }
  }

  private renderTargetingOverlay(
    world: WorldData,
    viewZ: number,
    targeting: TargetingState,
    timeSec: number
  ): void {
    const player = world.entities.find((e) => e.kind === 'player');
    if (!player || player.z !== viewZ) return;

    const ctx = this.ctx;
    const dist = Math.hypot(targeting.targetX - player.x, targeting.targetY - player.y);
    const inRange = dist <= targeting.range + 0.35;
    const lof = traceLineOfFire(world, viewZ, player.x, player.y, targeting.targetX, targeting.targetY);
    const valid = inRange && !lof.blocked;

    ctx.save();

    // 1. Line-of-fire trajectory dots
    for (let i = 0; i < lof.cells.length; i++) {
      const cell = lof.cells[i];
      const col = cell.x - this.camX;
      const row = cell.y - this.camY;
      if (col < 0 || row < 0 || col >= this.viewCols || row >= this.viewRows) continue;
      const cellDist = Math.hypot(cell.x - player.x, cell.y - player.y);
      const cellOk = cellDist <= targeting.range + 0.35 && !lof.blocked;
      ctx.fillStyle = cellOk ? 'rgba(92, 235, 255, 0.22)' : 'rgba(255, 78, 78, 0.25)';
      ctx.fillRect(col * this.cellW + 2, row * this.cellH + 2, this.cellW - 4, this.cellH - 4);
    }

    // 2. AoE blast preview for tactical throwables (EMP / Flashbang / Cryo)
    if (targeting.aoeRadius > 0) {
      const r = targeting.aoeRadius;
      const fill = valid ? 'rgba(92, 225, 255, 0.16)' : 'rgba(255, 72, 72, 0.16)';
      const stroke = valid ? 'rgba(92, 225, 255, 0.45)' : 'rgba(255, 72, 72, 0.45)';
      ctx.fillStyle = fill;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1;
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.hypot(dx, dy) > r + 0.35) continue;
          const wx = targeting.targetX + dx;
          const wy = targeting.targetY + dy;
          const col = wx - this.camX;
          const row = wy - this.camY;
          if (col < 0 || row < 0 || col >= this.viewCols || row >= this.viewRows) continue;
          ctx.fillRect(col * this.cellW, row * this.cellH, this.cellW, this.cellH);
        }
      }
    }

    // 3. Pulsing reticle crosshair on target tile
    const tCol = targeting.targetX - this.camX;
    const tRow = targeting.targetY - this.camY;
    if (tCol >= 0 && tRow >= 0 && tCol < this.viewCols && tRow < this.viewRows) {
      const pulse = 0.65 + 0.35 * Math.sin(timeSec * 10);
      const rx = tCol * this.cellW;
      const ry = tRow * this.cellH;
      ctx.strokeStyle = valid
        ? `rgba(100, 245, 255, ${pulse.toFixed(2)})`
        : `rgba(255, 78, 78, ${pulse.toFixed(2)})`;
      ctx.lineWidth = 2;
      ctx.strokeRect(rx + 1, ry + 1, this.cellW - 2, this.cellH - 2);
    }

    ctx.restore();
  }

  private renderCombatVfx(vfxList: CombatVfx[], viewZ: number): void {
    const ctx = this.ctx;
    ctx.save();

    for (let i = 0; i < vfxList.length; i++) {
      const vfx = vfxList[i];
      if (vfx.z !== viewZ || vfx.life <= 0) continue;
      const t = Math.max(0, Math.min(1, vfx.life / vfx.maxLife));
      const { r, g, b } = vfx.color;

      if (vfx.kind === 'beam') {
        const x0 = (vfx.x0 - this.camX + 0.5) * this.cellW;
        const y0 = (vfx.y0 - this.camY + 0.5) * this.cellH;
        const x1 = (vfx.x1 - this.camX + 0.5) * this.cellW;
        const y1 = (vfx.y1 - this.camY + 0.5) * this.cellH;
        ctx.shadowBlur = 10;
        ctx.shadowColor = `rgb(${r}, ${g}, ${b})`;
        ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${(t * 0.95).toFixed(2)})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();
      } else if (vfx.kind === 'blast') {
        const cx = (vfx.x1 - this.camX + 0.5) * this.cellW;
        const cy = (vfx.y1 - this.camY + 0.5) * this.cellH;
        const progress = 1 - t;
        const maxPx = (vfx.radius + 0.6) * Math.max(this.cellW, this.cellH);
        const rad = Math.max(4, progress * maxPx);
        ctx.shadowBlur = 14;
        ctx.shadowColor = `rgb(${r}, ${g}, ${b})`;
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${(t * 0.25).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${(t * 0.9).toFixed(2)})`;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  private renderRain(
    world: WorldData,
    lighting: LightingSystem,
    viewZ: number,
    rain: RainSystem
  ): void {
    const ctx = this.ctx;
    const lData = lighting.data;
    ctx.save();
    ctx.lineWidth = 1;

    // 1. Diagonal neon-tinted rain streaks batched by quantized RGBA color
    for (const bucket of this.rainBuckets.values()) {
      bucket.coords.length = 0;
    }

    for (let i = 0; i < rain.drops.length; i++) {
      const drop = rain.drops[i];
      const col = Math.floor(drop.col);
      const row = Math.floor(drop.row);
      if (col < 0 || row < 0 || col >= this.viewCols || row >= this.viewRows) continue;

      const foundZ = this.rainZCache[row * this.viewCols + col];
      if (foundZ === 255) continue;

      const wx = this.camX + col;
      const wy = this.camY + row;
      if (wx < 0 || wy < 0 || wx >= world.width || wy >= world.height) continue;

      const lOff = lighting.offset(foundZ, wx, wy);
      const lr = lData[lOff];
      const lg = lData[lOff + 1];
      const lb = lData[lOff + 2];
      const lLevel = lData[lOff + 3];

      const depthAtten = depthLut(LUT_RAIN, viewZ - foundZ);
      const r = Math.min(255, Math.round(135 + lr * 105)) & 0xe0;
      const g = Math.min(255, Math.round(165 + lg * 85)) & 0xe0;
      const b = Math.min(255, Math.round(195 + lb * 65)) & 0xe0;
      const alpha = Math.min(0.65, drop.alpha * (0.55 + lLevel * 0.55) * depthAtten);
      const aStep = Math.max(1, Math.min(6, Math.round(alpha * 10)));
      const key = (r << 16) | (g << 8) | b | aStep;

      let bucket = this.rainBuckets.get(key);
      if (!bucket) {
        bucket = { css: `rgba(${r + 16}, ${g + 16}, ${b + 16}, ${(aStep * 0.1).toFixed(2)})`, coords: [] };
        this.rainBuckets.set(key, bucket);
      }

      const px = drop.col * this.cellW;
      const py = drop.row * this.cellH;
      bucket.coords.push(px, py, px - drop.length * 0.17, py + drop.length);
    }

    for (const bucket of this.rainBuckets.values()) {
      const coords = bucket.coords;
      if (coords.length === 0) continue;
      ctx.strokeStyle = bucket.css;
      ctx.beginPath();
      for (let i = 0; i < coords.length; i += 4) {
        ctx.moveTo(coords[i], coords[i + 1]);
        ctx.lineTo(coords[i + 2], coords[i + 3]);
      }
      ctx.stroke();
    }

    // 2. Subtle raindrop splashes on wet streets & rooftops (using cached foundZ)
    for (let i = 0; i < rain.splashes.length; i++) {
      const s = rain.splashes[i];
      const col = s.worldX - this.camX;
      const row = s.worldY - this.camY;
      if (col < 0 || row < 0 || col >= this.viewCols || row >= this.viewRows) continue;

      const foundZ = this.rainZCache[row * this.viewCols + col];
      if (foundZ === 255) continue;

      const lOff = lighting.offset(foundZ, s.worldX, s.worldY);
      const lr = lData[lOff];
      const lg = lData[lOff + 1];
      const lb = lData[lOff + 2];
      const lLevel = lData[lOff + 3];

      const t = s.life / s.maxLife;
      const depthAtten = depthLut(LUT_EXPLORED, viewZ - foundZ);
      const alpha = (1 - t) * 0.42 * depthAtten * Math.min(1.2, 0.4 + lLevel);
      const rad = 1.2 + t * 3.2;

      const r = Math.min(255, Math.round(140 + lr * 100));
      const g = Math.min(255, Math.round(175 + lg * 80));
      const b = Math.min(255, Math.round(210 + lb * 55));

      ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc((col + 0.5) * this.cellW, (row + 0.6) * this.cellH, rad, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }
}
