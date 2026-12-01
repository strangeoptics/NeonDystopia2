import { shadeColor, TileLight, ViewportBounds } from './lighting';
import { Entity, RGB, Tile, Vehicle, WorldData } from './types';

export interface CellInspection {
  x: number;
  y: number;
  z: number;
  depthDelta: number;
  tile: Tile;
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

    const entity = world.entities.find((e) => e.z === foundZ && e.x === x && e.y === y);
    const vehicle = world.vehicles.find((v) => {
      const vx = Math.round(v.x);
      const vy = Math.round(v.y);
      return v.z === foundZ && x >= vx && x < vx + v.width && y >= vy && y < vy + v.height;
    });

    return {
      x,
      y,
      z: foundZ,
      depthDelta: viewZ - foundZ,
      tile,
      entity,
      vehicle,
      lightLevel: light.level,
    };
  }

  private getVehicleGlyph(vehicle: Vehicle, localX: number, localY: number): { glyph: string; color: RGB; emissive?: boolean } {
    if (vehicle.dy !== 0) {
      // Vertical vehicle (3x5)
      const isFront = vehicle.dy < 0 ? localY === 0 : localY === vehicle.height - 1;
      const isWindshield = vehicle.dy < 0 ? localY === 1 : localY === vehicle.height - 2;
      const isRearGlass = vehicle.dy < 0 ? localY === vehicle.height - 2 : localY === 1;

      if (isWindshield || isRearGlass) {
        return { glyph: '▓', color: vehicle.glassColor };
      }
      if (isFront && (localX === 0 || localX === vehicle.width - 1)) {
        return { glyph: '█', color: vehicle.trimColor, emissive: true };
      }
      return { glyph: '█', color: vehicle.bodyColor };
    } else {
      // Horizontal vehicle (5x3)
      const isFront = vehicle.dx < 0 ? localX === 0 : localX === vehicle.width - 1;
      const isWindshield = vehicle.dx < 0 ? localX === 1 : localX === vehicle.width - 2;
      const isRearGlass = vehicle.dx < 0 ? localX === vehicle.width - 2 : localX === 1;

      if (isWindshield || isRearGlass) {
        return { glyph: '▓', color: vehicle.glassColor };
      }
      if (isFront && (localY === 0 || localY === vehicle.height - 1)) {
        return { glyph: '█', color: vehicle.trimColor, emissive: true };
      }
      return { glyph: '█', color: vehicle.bodyColor };
    }
  }

  public render(
    world: WorldData,
    lightMap: TileLight[][][],
    viewZ: number,
    hoverTile: { x: number; y: number } | null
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
            const part = this.getVehicleGlyph(car, x - vx, y - vy);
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
          ctx.fillStyle = shadeColor(ent.fg, light, depthDelta, isPlayer);
          ctx.fillText(ent.glyph, px, py);
          continue;
        }

        const selfEmissive =
          tile.kind === 'streetlamp' ||
          tile.kind === 'neon_sign' ||
          (tile.kind === 'stairs_up' && depthDelta === 0) ||
          (tile.kind === 'terminal' && depthDelta === 0);

        ctx.fillStyle = shadeColor(tile.fg, light, depthDelta, selfEmissive);
        ctx.fillText(tile.glyph, px, py);
      }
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
}
