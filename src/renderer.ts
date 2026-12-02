import { FovSystem, Visibility } from './fov';
import { shadeColor, TileLight, ViewportBounds } from './lighting';
import { RainSystem } from './rain';
import { Entity, RGB, Tile, Vehicle, WorldData, WorldItem } from './types';
import { GROUND_Z } from './world/tiles';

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

    const canvasW = this.cellW * this.viewCols;
    const canvasH = this.cellH * this.viewRows;

    this.canvas.style.width = `${canvasW}px`;
    this.canvas.style.height = `${canvasH}px`;
    this.canvas.width = Math.round(canvasW * dpr);
    this.canvas.height = Math.round(canvasH * dpr);

    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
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
    lightMap: TileLight[][][],
    fov: FovSystem,
    x: number,
    y: number,
    viewZ: number
  ): CellInspection | null {
    if (x < 0 || y < 0 || x >= world.width || y >= world.height) return null;
    let foundZ = 0;
    for (let z = viewZ; z >= 0; z--) {
      if (world.tiles[z][y][x].kind !== 'empty') {
        foundZ = z;
        break;
      }
    }

    const tile = world.tiles[foundZ][y][x];
    const light = lightMap[foundZ]?.[y]?.[x];
    if (!light) return null;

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
      lightLevel: light.level,
    };
  }

  private shadeExplored(base: RGB, depthDelta: number): string {
    const lum = base.r * 0.299 + base.g * 0.587 + base.b * 0.114;
    const depthFactor = depthDelta <= 0 ? 1.0 : Math.pow(0.62, depthDelta);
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
    const C_HEADLIGHT: RGB = { r: 255, g: 248, b: 185 };
    const C_TAILLIGHT: RGB = { r: 255, g: 56, b: 64 };
    const C_SIREN_RED: RGB = { r: 255, g: 48, b: 68 };
    const C_SIREN_BLUE: RGB = { r: 62, g: 158, b: 255 };
    const sirenRed = Math.floor(timeSec * 4) % 2 === 0;
    const isVert = vehicle.dy !== 0;

    // 0. Underground Cyberpunk Metro Train (16x3 horizontal multi-car express)
    if (vehicle.kind === 'train') {
      const fx = vehicle.dx < 0 ? localX : vehicle.width - 1 - localX;
      const isEdge = localY === 0 || localY === vehicle.height - 1;
      if (fx === 0) {
        if (isEdge) return { glyph: 'o', color: { r: 175, g: 248, b: 255 }, bg: vehicle.chassisBg, emissive: true };
        return { glyph: vehicle.dx < 0 ? '◄' : '►', color: vehicle.bodyColor, bg: vehicle.chassisBg, emissive: true };
      }
      if (fx === vehicle.width - 1) {
        if (isEdge) return { glyph: '▪', color: C_TAILLIGHT, bg: vehicle.chassisBg, emissive: true };
        return { glyph: '│', color: vehicle.bodyColor, bg: vehicle.chassisBg };
      }
      // Coupler joints between train cars
      if (fx === 5 || fx === 10) {
        return { glyph: isEdge ? '─' : '╬', color: vehicle.trimColor, bg: vehicle.chassisBg };
      }
      if (isEdge) {
        return { glyph: '═', color: vehicle.bodyColor, bg: vehicle.chassisBg };
      }
      // Lit passenger windows
      return { glyph: '▒', color: vehicle.glassColor, bg: vehicle.chassisBg, emissive: true };
    }

    // 1. Cyber-Bike (1x3 vertical or 3x1 horizontal)
    if (vehicle.kind === 'bike') {
      if (isVert) {
        const isFront = vehicle.dy < 0 ? localY === 0 : localY === vehicle.height - 1;
        const isRear = vehicle.dy < 0 ? localY === vehicle.height - 1 : localY === 0;
        if (isFront) {
          return { glyph: vehicle.dy < 0 ? '▲' : '▼', color: { r: 175, g: 248, b: 255 }, emissive: true };
        }
        if (isRear) {
          return { glyph: '▪', color: C_TAILLIGHT, emissive: true };
        }
        return { glyph: '║', color: vehicle.bodyColor, bg: vehicle.chassisBg, emissive: true };
      } else {
        const isFront = vehicle.dx < 0 ? localX === 0 : localX === vehicle.width - 1;
        const isRear = vehicle.dx < 0 ? localX === vehicle.width - 1 : localX === 0;
        if (isFront) {
          return { glyph: vehicle.dx < 0 ? '◄' : '►', color: { r: 175, g: 248, b: 255 }, emissive: true };
        }
        if (isRear) {
          return { glyph: '▪', color: C_TAILLIGHT, emissive: true };
        }
        return { glyph: '═', color: vehicle.bodyColor, bg: vehicle.chassisBg, emissive: true };
      }
    }

    // 2. Heavy Cargo Truck (3x7 vertical or 7x3 horizontal)
    if (vehicle.kind === 'truck') {
      if (isVert) {
        // Normalize y from front (0) to rear (height - 1)
        const fy = vehicle.dy < 0 ? localY : vehicle.height - 1 - localY;
        const isEdge = localX === 0 || localX === vehicle.width - 1;
        if (fy === 0) {
          if (isEdge) return { glyph: 'o', color: C_HEADLIGHT, bg: vehicle.chassisBg, emissive: true };
          return { glyph: vehicle.dy < 0 ? '▀' : '▄', color: vehicle.bodyColor, bg: vehicle.chassisBg };
        }
        if (fy === 1) {
          return isEdge
            ? { glyph: '║', color: vehicle.bodyColor, bg: vehicle.chassisBg }
            : { glyph: '▓', color: vehicle.glassColor, bg: vehicle.chassisBg };
        }
        if (fy === 2) {
          return isEdge
            ? { glyph: localX === 0 ? '╠' : '╣', color: vehicle.trimColor, bg: vehicle.chassisBg }
            : { glyph: '═', color: vehicle.trimColor, bg: vehicle.chassisBg };
        }
        if (fy === vehicle.height - 1) {
          if (isEdge) return { glyph: '▪', color: C_TAILLIGHT, bg: vehicle.chassisBg, emissive: true };
          return { glyph: vehicle.dy < 0 ? '▄' : '▀', color: vehicle.bodyColor, bg: vehicle.chassisBg };
        }
        // Armored cargo container ribs
        return isEdge
          ? { glyph: '║', color: vehicle.bodyColor, bg: vehicle.chassisBg }
          : { glyph: fy % 2 === 1 ? '╬' : '▒', color: vehicle.trimColor, bg: vehicle.chassisBg };
      } else {
        // Normalize x from front (0) to rear (width - 1)
        const fx = vehicle.dx < 0 ? localX : vehicle.width - 1 - localX;
        const isEdge = localY === 0 || localY === vehicle.height - 1;
        if (fx === 0) {
          if (isEdge) return { glyph: 'o', color: C_HEADLIGHT, bg: vehicle.chassisBg, emissive: true };
          return { glyph: '█', color: vehicle.bodyColor, bg: vehicle.chassisBg };
        }
        if (fx === 1) {
          return isEdge
            ? { glyph: '═', color: vehicle.bodyColor, bg: vehicle.chassisBg }
            : { glyph: '▓', color: vehicle.glassColor, bg: vehicle.chassisBg };
        }
        if (fx === 2) {
          return isEdge
            ? { glyph: localY === 0 ? '╦' : '╩', color: vehicle.trimColor, bg: vehicle.chassisBg }
            : { glyph: '║', color: vehicle.trimColor, bg: vehicle.chassisBg };
        }
        if (fx === vehicle.width - 1) {
          if (isEdge) return { glyph: '▪', color: C_TAILLIGHT, bg: vehicle.chassisBg, emissive: true };
          return { glyph: '║', color: vehicle.bodyColor, bg: vehicle.chassisBg };
        }
        return isEdge
          ? { glyph: '═', color: vehicle.bodyColor, bg: vehicle.chassisBg }
          : { glyph: fx % 2 === 1 ? '╬' : '▒', color: vehicle.trimColor, bg: vehicle.chassisBg };
      }
    }

    // 3. Taxi / Autonomous Sedan & Corp-Cruiser (3x5 vertical or 5x3 horizontal)
    if (isVert) {
      const fy = vehicle.dy < 0 ? localY : vehicle.height - 1 - localY;
      const isLeft = localX === 0;
      const isRight = localX === vehicle.width - 1;
      const isEdge = isLeft || isRight;

      if (fy === 0) {
        if (isEdge) return { glyph: 'o', color: C_HEADLIGHT, bg: vehicle.chassisBg, emissive: true };
        return { glyph: vehicle.dy < 0 ? '▀' : '▄', color: vehicle.bodyColor, bg: vehicle.chassisBg };
      }
      if (fy === 1) {
        return isEdge
          ? { glyph: '║', color: vehicle.bodyColor, bg: vehicle.chassisBg }
          : { glyph: '▓', color: vehicle.glassColor, bg: vehicle.chassisBg };
      }
      if (fy === 2) {
        if (isEdge) return { glyph: '║', color: vehicle.bodyColor, bg: vehicle.chassisBg };
        if (vehicle.kind === 'cruiser') {
          return { glyph: '≡', color: sirenRed ? C_SIREN_RED : C_SIREN_BLUE, bg: vehicle.chassisBg, emissive: true };
        }
        return { glyph: '≡', color: vehicle.trimColor, bg: vehicle.chassisBg, emissive: true };
      }
      if (fy === 3) {
        return isEdge
          ? { glyph: '║', color: vehicle.bodyColor, bg: vehicle.chassisBg }
          : { glyph: '▒', color: vehicle.glassColor, bg: vehicle.chassisBg };
      }
      // Rear bumper + red taillights
      if (isEdge) return { glyph: '▪', color: C_TAILLIGHT, bg: vehicle.chassisBg, emissive: true };
      return { glyph: vehicle.dy < 0 ? '▄' : '▀', color: vehicle.bodyColor, bg: vehicle.chassisBg };
    } else {
      const fx = vehicle.dx < 0 ? localX : vehicle.width - 1 - localX;
      const isTop = localY === 0;
      const isBottom = localY === vehicle.height - 1;
      const isEdge = isTop || isBottom;

      if (fx === 0) {
        if (isEdge) return { glyph: 'o', color: C_HEADLIGHT, bg: vehicle.chassisBg, emissive: true };
        return { glyph: vehicle.dx < 0 ? '◄' : '►', color: vehicle.bodyColor, bg: vehicle.chassisBg };
      }
      if (fx === 1) {
        return isEdge
          ? { glyph: '─', color: vehicle.bodyColor, bg: vehicle.chassisBg }
          : { glyph: '▓', color: vehicle.glassColor, bg: vehicle.chassisBg };
      }
      if (fx === 2) {
        if (isEdge) return { glyph: '─', color: vehicle.bodyColor, bg: vehicle.chassisBg };
        if (vehicle.kind === 'cruiser') {
          return { glyph: '≡', color: sirenRed ? C_SIREN_RED : C_SIREN_BLUE, bg: vehicle.chassisBg, emissive: true };
        }
        return { glyph: '≡', color: vehicle.trimColor, bg: vehicle.chassisBg, emissive: true };
      }
      if (fx === 3) {
        return isEdge
          ? { glyph: '─', color: vehicle.bodyColor, bg: vehicle.chassisBg }
          : { glyph: '▒', color: vehicle.glassColor, bg: vehicle.chassisBg };
      }
      // Rear bumper + red taillights
      if (isEdge) return { glyph: '▪', color: C_TAILLIGHT, bg: vehicle.chassisBg, emissive: true };
      return { glyph: '│', color: vehicle.bodyColor, bg: vehicle.chassisBg };
    }
  }

  public render(
    world: WorldData,
    lightMap: TileLight[][][],
    fov: FovSystem,
    viewZ: number,
    hoverTile: { x: number; y: number } | null,
    timeSec = 0,
    rain?: RainSystem
  ): void {
    const ctx = this.ctx;
    const totalW = this.viewCols * this.cellW;
    const totalH = this.viewRows * this.cellH;

    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, totalW, totalH);

    const fontSize = Math.round(this.cellH * 0.9);
    ctx.font = `bold ${fontSize}px Consolas, "Cascadia Mono", "DejaVu Sans Mono", "Courier New", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const entityByKey = new Map<string, Entity>();
    for (const ent of world.entities) {
      entityByKey.set(`${ent.z},${ent.x},${ent.y}`, ent);
    }

    const itemByKey = new Map<string, WorldItem>();
    for (const it of world.items) {
      itemByKey.set(`${it.z},${it.x},${it.y}`, it);
    }

    for (let row = 0; row < this.viewRows; row++) {
      const y = this.camY + row;
      if (y >= world.height) continue;
      const py = row * this.cellH + this.cellH * 0.52;

      for (let col = 0; col < this.viewCols; col++) {
        const x = this.camX + col;
        if (x >= world.width) continue;
        const px = col * this.cellW + this.cellW * 0.5;

        let foundZ = 0;
        for (let z = viewZ; z >= 0; z--) {
          if (world.tiles[z][y][x].kind !== 'empty') {
            foundZ = z;
            break;
          }
        }

        const depthDelta = viewZ - foundZ;
        const tile = world.tiles[foundZ][y][x];
        const light = lightMap[foundZ]?.[y]?.[x];
        if (!light) continue;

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

        // Render tile background (e.g. dark tarmac asphalt) shaded by light & Z-depth
        if (tile.bg) {
          ctx.fillStyle = shadeColor(tile.bg, light, depthDelta, false);
          ctx.fillRect(col * this.cellW, row * this.cellH, this.cellW, this.cellH);
        }

        // Warm streetlight / neon pool glow on outdoor ground
        if (tile.kind === 'sidewalk' || tile.kind === 'asphalt' || tile.kind === 'streetlamp') {
          const glow = Math.max(0, light.level - 0.34);
          if (glow > 0.02) {
            const depthAtten = depthDelta <= 0 ? 1.0 : Math.pow(0.55, depthDelta);
            const alpha = Math.min(0.18, glow * 0.16 * depthAtten);
            const gr = Math.min(255, Math.round(light.r * 215));
            const gg = Math.min(255, Math.round(light.g * 205));
            const gb = Math.min(255, Math.round(light.b * 185));
            ctx.fillStyle = `rgba(${gr}, ${gg}, ${gb}, ${alpha.toFixed(3)})`;
            ctx.fillRect(col * this.cellW, row * this.cellH, this.cellW, this.cellH);
          }
        }

        // Render vehicles
        let rendered = false;
        for (const car of world.vehicles) {
          if (car.z !== foundZ) continue;
          const vx = Math.round(car.x);
          const vy = Math.round(car.y);
          if (x >= vx && x < vx + car.width && y >= vy && y < vy + car.height) {
            const part = this.getVehicleCell(car, x - vx, y - vy, timeSec);
            if (part.bg) {
              ctx.fillStyle = shadeColor(part.bg, light, depthDelta, false);
              ctx.fillRect(col * this.cellW, row * this.cellH, this.cellW, this.cellH);
            }
            ctx.fillStyle = shadeColor(part.color, light, depthDelta, Boolean(part.emissive));
            ctx.fillText(part.glyph, px, py);
            rendered = true;
            break;
          }
        }
        if (rendered) continue;

        // Render entities
        const ent = entityByKey.get(`${foundZ},${x},${y}`);
        if (ent) {
          const isPlayer = ent.kind === 'player';
          if (ent.hitFlash && ent.hitFlash > 0) {
            ctx.fillStyle = 'rgba(255, 48, 62, 0.55)';
            ctx.fillRect(col * this.cellW, row * this.cellH, this.cellW, this.cellH);
            ctx.fillStyle = '#ffffff';
          } else {
            ctx.fillStyle = shadeColor(ent.fg, light, depthDelta, isPlayer || Boolean(ent.hostile && depthDelta === 0));
          }
          ctx.fillText(ent.glyph, px, py);
          continue;
        }

        // Render ground items
        const worldItem = itemByKey.get(`${foundZ},${x},${y}`);
        if (worldItem) {
          ctx.fillStyle = shadeColor(worldItem.item.fg, light, depthDelta, depthDelta === 0);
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
            const upAtten = Math.pow(0.86, overheadNeon.delta);
            const nr = Math.round(overheadNeon.tile.fg.r * upAtten);
            const ng = Math.round(overheadNeon.tile.fg.g * upAtten);
            const nb = Math.round(overheadNeon.tile.fg.b * upAtten);
            ctx.fillStyle = `rgba(${nr}, ${ng}, ${nb}, ${(0.18 * upAtten).toFixed(3)})`;
            ctx.fillRect(col * this.cellW, row * this.cellH, this.cellW, this.cellH);
            const neonCss = `rgb(${nr}, ${ng}, ${nb})`;
            ctx.save();
            ctx.shadowColor = neonCss;
            ctx.shadowBlur = 7;
            ctx.fillStyle = neonCss;
            ctx.fillText(overheadNeon.tile.glyph, px, py);
            ctx.restore();
            continue;
          }

          if (hasOverheadSkybridge) {
            // Subtle dark shadow + faint steel girder outline showing an overhead skybridge above the street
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
          const depthAtten = depthDelta <= 0 ? 1.0 : Math.pow(0.65, depthDelta);
          const nr = Math.round(tile.fg.r * depthAtten);
          const ng = Math.round(tile.fg.g * depthAtten);
          const nb = Math.round(tile.fg.b * depthAtten);
          // Subtle neon halo behind the sign cell
          ctx.fillStyle = `rgba(${nr}, ${ng}, ${nb}, ${(0.22 * depthAtten).toFixed(3)})`;
          ctx.fillRect(col * this.cellW, row * this.cellH, this.cellW, this.cellH);
          // Crisp neon tube bloom
          const neonCss = `rgb(${nr}, ${ng}, ${nb})`;
          ctx.save();
          ctx.shadowColor = neonCss;
          ctx.shadowBlur = depthDelta === 0 ? 10 : 5;
          ctx.fillStyle = neonCss;
          ctx.fillText(tile.glyph, px, py);
          ctx.restore();
          continue;
        }

        ctx.fillStyle = shadeColor(tile.fg, light, depthDelta, selfEmissive);
        ctx.fillText(tile.glyph, px, py);
      }
    }

    if (rain && rain.enabled) {
      this.renderRain(world, lightMap, fov, viewZ, rain);
    }

    if (hoverTile) {
      const hCol = hoverTile.x - this.camX;
      const hRow = hoverTile.y - this.camY;
      if (hCol >= 0 && hRow >= 0 && hCol < this.viewCols && hRow < this.viewRows) {
        ctx.strokeStyle = 'rgba(240, 216, 72, 0.75)';
        ctx.lineWidth = 1;
        ctx.strokeRect(hCol * this.cellW + 0.5, hRow * this.cellH + 0.5, this.cellW - 1, this.cellH - 1);
      }
    }
  }

  private renderRain(
    world: WorldData,
    lightMap: TileLight[][][],
    fov: FovSystem,
    viewZ: number,
    rain: RainSystem
  ): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.lineWidth = 1;

    // 1. Diagonal neon-tinted rain streaks over visible outdoor tiles
    for (const drop of rain.drops) {
      const col = Math.floor(drop.col);
      const row = Math.floor(drop.row);
      if (col < 0 || row < 0 || col >= this.viewCols || row >= this.viewRows) continue;

      const wx = this.camX + col;
      const wy = this.camY + row;
      if (wx < 0 || wy < 0 || wx >= world.width || wy >= world.height) continue;

      let foundZ = 0;
      for (let z = viewZ; z >= 0; z--) {
        if (world.tiles[z][wy][wx].kind !== 'empty') {
          foundZ = z;
          break;
        }
      }

      const tile = world.tiles[foundZ][wy][wx];
      // Never rain inside indoor buildings!
      if (tile.indoor) continue;

      if (fov.getVisibility(foundZ, wx, wy) !== 2) continue;

      const light = lightMap[foundZ]?.[wy]?.[wx];
      if (!light) continue;

      const depthDelta = viewZ - foundZ;
      const depthAtten = depthDelta <= 0 ? 1.0 : Math.pow(0.66, depthDelta);
      const r = Math.min(255, Math.round(135 + light.r * 105));
      const g = Math.min(255, Math.round(165 + light.g * 85));
      const b = Math.min(255, Math.round(195 + light.b * 65));
      const alpha = Math.min(0.65, drop.alpha * (0.55 + light.level * 0.55) * depthAtten);

      const px = drop.col * this.cellW;
      const py = drop.row * this.cellH;
      const dx = -drop.length * 0.17;
      const dy = drop.length;

      ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + dx, py + dy);
      ctx.stroke();
    }

    // 2. Subtle raindrop splashes on wet streets & rooftops
    for (const s of rain.splashes) {
      const col = s.worldX - this.camX;
      const row = s.worldY - this.camY;
      if (col < 0 || row < 0 || col >= this.viewCols || row >= this.viewRows) continue;
      if (s.worldX < 0 || s.worldY < 0 || s.worldX >= world.width || s.worldY >= world.height) continue;

      let foundZ = 0;
      for (let z = viewZ; z >= 0; z--) {
        if (world.tiles[z][s.worldY][s.worldX].kind !== 'empty') {
          foundZ = z;
          break;
        }
      }
      const tile = world.tiles[foundZ][s.worldY][s.worldX];
      if (tile.indoor) continue;
      if (fov.getVisibility(foundZ, s.worldX, s.worldY) !== 2) continue;

      const light = lightMap[foundZ]?.[s.worldY]?.[s.worldX];
      if (!light) continue;

      const t = s.life / s.maxLife;
      const depthAtten = viewZ - foundZ <= 0 ? 1.0 : Math.pow(0.62, viewZ - foundZ);
      const alpha = (1 - t) * 0.42 * depthAtten * Math.min(1.2, 0.4 + light.level);
      const rad = 1.2 + t * 3.2;

      const r = Math.min(255, Math.round(140 + light.r * 100));
      const g = Math.min(255, Math.round(175 + light.g * 80));
      const b = Math.min(255, Math.round(210 + light.b * 55));

      ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc((col + 0.5) * this.cellW, (row + 0.6) * this.cellH, rad, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }
}
