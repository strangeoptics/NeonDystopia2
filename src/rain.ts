export interface RainDrop {
  /** Viewport-relative coordinates in cell units (float) */
  col: number;
  row: number;
  vx: number; // cells per second (slight wind slant)
  vy: number; // cells per second
  length: number; // streak length in pixels
  alpha: number;
}

export interface RainSplash {
  worldX: number;
  worldY: number;
  worldZ: number;
  life: number;
  maxLife: number;
}

export class RainSystem {
  public enabled = true;
  public drops: RainDrop[] = [];
  public splashes: RainSplash[] = [];
  private viewCols = 56;
  private viewRows = 32;
  private readonly dropCount = 150;

  constructor() {
    this.reseed(this.viewCols, this.viewRows);
  }

  public reseed(viewCols: number, viewRows: number): void {
    this.viewCols = Math.max(16, viewCols);
    this.viewRows = Math.max(12, viewRows);
    this.drops = [];
    for (let i = 0; i < this.dropCount; i++) {
      this.drops.push(this.spawnDrop(true));
    }
  }

  private spawnDrop(randomY: boolean): RainDrop {
    const drop: RainDrop = { col: 0, row: 0, vx: 0, vy: 0, length: 0, alpha: 0 };
    this.resetDrop(drop, randomY);
    return drop;
  }

  private resetDrop(drop: RainDrop, randomY: boolean): void {
    const speedScale = 0.8 + Math.random() * 0.55;
    drop.col = Math.random() * (this.viewCols + 8) - 2;
    drop.row = randomY ? Math.random() * this.viewRows : -Math.random() * 4;
    drop.vx = -3.4 * speedScale;
    drop.vy = 21.0 * speedScale;
    drop.length = 7 + Math.random() * 7;
    drop.alpha = 0.25 + Math.random() * 0.3;
  }

  public update(dt: number, camX: number, camY: number): void {
    if (!this.enabled) return;

    for (let i = 0; i < this.drops.length; i++) {
      const d = this.drops[i];
      d.col += d.vx * dt;
      d.row += d.vy * dt;

      // Occasional subtle splash ripple on the ground
      if (Math.random() < dt * 0.32 && this.splashes.length < 28) {
        this.splashes.push({
          worldX: camX + Math.floor(d.col),
          worldY: camY + Math.floor(d.row),
          worldZ: 0,
          life: 0,
          maxLife: 0.24 + Math.random() * 0.16,
        });
      }

      if (d.row > this.viewRows + 1 || d.col < -3) {
        this.resetDrop(d, false);
      }
    }

    for (let i = this.splashes.length - 1; i >= 0; i--) {
      const s = this.splashes[i];
      s.life += dt;
      if (s.life >= s.maxLife) {
        const last = this.splashes.length - 1;
        if (i !== last) this.splashes[i] = this.splashes[last];
        this.splashes.pop();
      }
    }
  }
}
