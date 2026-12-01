import { FovSystem } from './fov';
import { computeLighting, TileLight } from './lighting';
import { RainSystem } from './rain';
import { AsciiRenderer, CellInspection } from './renderer';
import { Entity, Item, LogMessage, PlayerStats, Vehicle, WorldData } from './types';
import { createWorld, PLAYER_START_Z } from './world';

export class NeonDystopiaGame {
  private world: WorldData;
  private renderer: AsciiRenderer;
  private fov: FovSystem;
  private rain: RainSystem;
  private lightMap: TileLight[][][];
  private stats: PlayerStats;
  private inventory: Item[] = [];
  private logs: LogMessage[] = [];
  private hoverTile: { x: number; y: number } | null = null;
  private lastTime = 0;
  private elapsedSec = 0;
  private dialogueIndex = 0;
  private currentDistrict = 'Capsule Hotel';
  private isDead = false;

  // DOM Elements
  private container: HTMLElement;
  private statsBody: HTMLElement;
  private levelBody: HTMLElement;
  private inventoryBody: HTMLElement;
  private logEl: HTMLElement;
  private mouseviewEl: HTMLElement;

  constructor() {
    this.world = createWorld();
    const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
    this.container = document.getElementById('viewport-container') as HTMLElement;
    this.statsBody = document.getElementById('stats-body') as HTMLElement;
    this.levelBody = document.getElementById('level-body') as HTMLElement;
    this.inventoryBody = document.getElementById('inventory-body') as HTMLElement;
    this.logEl = document.getElementById('log-messages') as HTMLElement;
    this.mouseviewEl = document.getElementById('mouseview-content') as HTMLElement;

    this.renderer = new AsciiRenderer(canvas);
    this.fov = new FovSystem(this.world);
    this.rain = new RainSystem();
    this.stats = {
      hp: 100,
      maxHp: 100,
      baseAttack: 10,
      baseDefense: 5,
      attack: 10,
      defense: 5,
      cryptos: 5,
    };

    this.inventory = [
      {
        id: 'hotel-keycard',
        name: 'Capsule Keycard',
        description: 'Keycard for Pod 1F-05 at the Capsule Hotel.',
        glyph: '≡',
        fg: { r: 92, g: 225, b: 255 },
        category: 'keycard',
      },
    ];

    this.handleResize();
    this.fov.compute(this.world, this.player.x, this.player.y, this.player.z);
    const bounds = this.renderer.updateCamera(this.player.x, this.player.y, this.world);
    this.lightMap = computeLighting(this.world, 0, bounds);
    this.currentDistrict = this.getDistrictAt(this.player.x, this.player.y);

    this.addLog('You wake up. The room is depressing, tiny and sterile. You remember ... a capsule hotel.');
    this.addLog('Press G to pick up items, 1-9 (or click) to use/equip, F to toggle FOV.', 'info');

    this.bindEvents(canvas);
    this.renderStats();
    this.renderLevelPanel();
    this.renderInventory();
    this.renderMouseview(null);

    requestAnimationFrame((ts) => this.loop(ts));
  }

  private get player(): Entity {
    return this.world.entities[0];
  }

  private getDistrictAt(x: number, y: number): string {
    if (this.player) {
      if (this.player.z === 0) return 'Abyssal Sump (B3)';
      if (this.player.z === 1) return 'Upper Sewers (B2)';
      if (this.player.z === 2) return 'Undercity Metro (B1)';
    }
    for (const d of this.world.districts) {
      if (x >= d.x1 && x <= d.x2 && y >= d.y1 && y <= d.y2) {
        return d.name;
      }
    }
    return 'Sprawl Backstreets';
  }

  private bindEvents(canvas: HTMLCanvasElement): void {
    window.addEventListener('resize', () => this.handleResize());

    window.addEventListener('keydown', (e) => {
      if (e.repeat && (e.key === 'e' || e.key === 'E' || e.key === '<' || e.key === '>')) {
        return;
      }
      const handled = this.handleKeyDown(e);
      if (handled) {
        e.preventDefault();
      }
    });

    canvas.addEventListener('mousemove', (e) => {
      const tilePos = this.renderer.screenToTile(e.clientX, e.clientY, this.world);
      this.hoverTile = tilePos;
      if (tilePos) {
        const info = this.renderer.inspectCell(
          this.world,
          this.lightMap,
          this.fov,
          tilePos.x,
          tilePos.y,
          this.player.z
        );
        this.renderMouseview(info);
      } else {
        this.renderMouseview(null);
      }
    });

    canvas.addEventListener('mouseleave', () => {
      this.hoverTile = null;
      this.renderMouseview(null);
    });
  }

  private handleResize(): void {
    this.renderer.resize(this.container, this.world.width, this.world.height);
    const vp = this.renderer.getViewportSize();
    this.rain.reseed(vp.cols, vp.rows);
  }

  private handleKeyDown(e: KeyboardEvent): boolean {
    const key = e.key;

    if (this.isDead) {
      if (key === 'r' || key === 'R') {
        this.respawnPlayer();
        return true;
      }
      return false;
    }

    const code = e.code;
    let dx = 0;
    let dy = 0;

    // Numpad 8-directional movement (checked via e.code so top-row 1-9 remain inventory hotkeys)
    if (code === 'Numpad8') dy = -1;
    else if (code === 'Numpad2') dy = 1;
    else if (code === 'Numpad4') dx = -1;
    else if (code === 'Numpad6') dx = 1;
    else if (code === 'Numpad7') { dx = -1; dy = -1; }
    else if (code === 'Numpad9') { dx = 1; dy = -1; }
    else if (code === 'Numpad1') { dx = -1; dy = 1; }
    else if (code === 'Numpad3') { dx = 1; dy = 1; }
    else if (code === 'Numpad5') {
      this.addLog('You pause and listen to the hum of neon signs and distant traffic.');
      this.runEnemyTurn();
      return true;
    } else if (key === 'ArrowUp' || key === 'w' || key === 'W') dy = -1;
    else if (key === 'ArrowDown' || key === 's' || key === 'S') dy = 1;
    else if (key === 'ArrowLeft' || key === 'a' || key === 'A') dx = -1;
    else if (key === 'ArrowRight' || key === 'd' || key === 'D') dx = 1;
    else if (key === '<' || key === ',') {
      this.tryUseStairs('up');
      return true;
    } else if (key === '>' || key === '.') {
      this.tryUseStairs('down');
      return true;
    } else if (key === 'e' || key === 'E' || key === 'Enter') {
      this.tryUseStairs('auto');
      return true;
    } else if (key === 'g' || key === 'G') {
      this.tryPickupItem();
      this.runEnemyTurn();
      return true;
    } else if (key >= '1' && key <= '9') {
      this.useOrEquipInventorySlot(parseInt(key, 10) - 1);
      return true;
    } else if (key === 'f' || key === 'F') {
      this.fov.enabled = !this.fov.enabled;
      this.addLog(`Field of View ${this.fov.enabled ? 'ENABLED' : 'DISABLED (Full Map)'}.`, 'info');
      this.renderLevelPanel();
      return true;
    } else if (key === 't' || key === 'T') {
      this.rain.enabled = !this.rain.enabled;
      this.addLog(`Neon Rain ${this.rain.enabled ? 'ENABLED' : 'DISABLED'}.`, 'info');
      this.renderLevelPanel();
      return true;
    } else if (key === ' ') {
      this.addLog('You pause and listen to the hum of neon signs and distant traffic.');
      this.runEnemyTurn();
      return true;
    } else {
      return false;
    }

    this.tryMovePlayer(dx, dy);
    return true;
  }

  private tryMovePlayer(dx: number, dy: number): void {
    const p = this.player;
    const nx = p.x + dx;
    const ny = p.y + dy;

    if (nx < 0 || ny < 0 || nx >= this.world.width || ny >= this.world.height) {
      return;
    }

    const tile = this.world.tiles[p.z][ny][nx];

    // Prevent squeezing diagonally between two solid walls/obstacles
    if (dx !== 0 && dy !== 0) {
      const sideA = this.world.tiles[p.z][p.y][nx];
      const sideB = this.world.tiles[p.z][ny][p.x];
      if (!sideA.walkable && !sideB.walkable) {
        return;
      }
    }

    if (tile.kind === 'empty') {
      this.addLog('A sheer drop to the street below. Better not step off.', 'info');
      return;
    }

    if (tile.kind === 'hatch_closed') {
      tile.kind = 'hatch_open';
      tile.glyph = '·';
      tile.walkable = true;
      tile.blocksLight = false;
      tile.name = 'Capsule Hatch (Open)';
      this.fov.compute(this.world, p.x, p.y, p.z);
      this.addLog('You slide open the capsule hatch.');
      return;
    }

    if (tile.kind === 'door_closed') {
      tile.kind = 'door_open';
      tile.glyph = '/';
      tile.walkable = true;
      tile.blocksLight = false;
      tile.name = 'Automatic Door (Open)';
      this.fov.compute(this.world, p.x, p.y, p.z);
      this.addLog('The security door slides open with a pneumatic hiss.');
      return;
    }

    if (tile.kind === 'counter') {
      const nearbySpeaker = this.world.entities.find(
        (ent) => ent !== p && ent.z === p.z && ent.dialogue && Math.hypot(ent.x - p.x, ent.y - p.y) <= 3.5
      );
      if (nearbySpeaker && nearbySpeaker.dialogue) {
        const line = nearbySpeaker.dialogue[this.dialogueIndex % nearbySpeaker.dialogue.length];
        this.dialogueIndex++;
        this.addLog(line, 'highlight');
        return;
      }
      this.addLog(`You lean against the ${tile.name.toLowerCase()}.`);
      return;
    }

    if (tile.kind === 'terminal') {
      this.addLog(`${tile.name}: ${tile.description}`, 'info');
      return;
    }

    const blocker = this.world.entities.find((ent) => ent !== p && ent.z === p.z && ent.x === nx && ent.y === ny);
    if (blocker) {
      if (blocker.hostile) {
        this.attackEnemy(blocker);
        this.runEnemyTurn();
        return;
      }
      if (blocker.dialogue && blocker.dialogue.length > 0) {
        const line = blocker.dialogue[this.dialogueIndex % blocker.dialogue.length];
        this.dialogueIndex++;
        this.addLog(line, 'highlight');
      } else {
        this.addLog(`${blocker.name} mutters something and steps aside.`);
      }
      return;
    }

    const hitCar = this.isOccupiedByVehicle(nx, ny, p.z);
    if (hitCar) {
      this.addLog(`Watch out! A ${hitCar.name} is rushing past!`, 'highlight');
      return;
    }

    if (!tile.walkable) {
      return;
    }

    p.x = nx;
    p.y = ny;
    this.fov.compute(this.world, p.x, p.y, p.z);

    const newDistrict = this.getDistrictAt(p.x, p.y);
    if (newDistrict !== this.currentDistrict) {
      this.currentDistrict = newDistrict;
      this.addLog(`Entered ${newDistrict}.`, 'info');
    }
    this.renderLevelPanel();

    const groundItem = this.world.items.find((it) => it.z === p.z && it.x === p.x && it.y === p.y);
    if (groundItem) {
      this.addLog(`You see ${groundItem.item.name} here. Press G to pick up.`, 'info');
    }

    if (tile.kind === 'stairs_up') {
      this.addLog(`${tile.name}. Press < or E to climb up.`, 'info');
    } else if (tile.kind === 'stairs_down') {
      this.addLog(`${tile.name}. Press > or E to go down.`, 'info');
    } else if (tile.kind === 'manhole') {
      this.addLog('An iron sewer manhole (Kanaldeckel). Press > or E to climb down into the sewers.', 'info');
    } else if (tile.kind === 'bed') {
      this.addLog('A cramped sleeping pad. Smells faintly of ozone and disinfectant.');
    }

    this.runEnemyTurn();
  }

  private attackEnemy(enemy: Entity): void {
    const enemyDef = enemy.defense ?? 0;
    const variance = Math.floor(Math.random() * 4) - 1; // -1..+2
    const isCrit = Math.random() < 0.15;
    let dmg = Math.max(1, this.stats.attack - enemyDef + variance);
    if (isCrit) dmg = Math.round(dmg * 1.4);

    enemy.hp = Math.max(0, (enemy.hp ?? 10) - dmg);
    enemy.hitFlash = 0.2;

    if (enemy.hp <= 0) {
      const idx = this.world.entities.indexOf(enemy);
      if (idx !== -1) this.world.entities.splice(idx, 1);

      const bounty = enemy.lootCryptos ?? 5;
      this.world.items.push({
        x: enemy.x,
        y: enemy.y,
        z: enemy.z,
        item: {
          id: `loot-${enemy.id}-${Date.now()}`,
          name: `Credchip (${bounty} Cryptos)`,
          description: `Dropped by ${enemy.name}. Worth ${bounty} Cryptos.`,
          glyph: '$',
          fg: { r: 255, g: 220, b: 64 },
          category: 'currency',
          cryptoValue: bounty,
        },
      });
      this.addLog(
        `${isCrit ? 'CRITICAL! ' : ''}You flatline ${enemy.name} (${dmg} dmg)! Dropped ${bounty} Cryptos.`,
        'highlight'
      );
    } else {
      this.addLog(
        `${isCrit ? 'CRITICAL! ' : ''}You hit ${enemy.name} for ${dmg} dmg. (${enemy.hp}/${enemy.maxHp} HP)`,
        isCrit ? 'highlight' : 'normal'
      );
    }
  }

  private runEnemyTurn(): void {
    if (this.isDead) return;
    const p = this.player;

    for (const ent of this.world.entities) {
      if (!ent.hostile || ent.z !== p.z) continue;
      const dist = Math.hypot(p.x - ent.x, p.y - ent.y);
      const aggro = ent.aggroRange ?? 8;
      if (dist > aggro) continue;

      // Require player to be visible to enemy (using FOV symmetry or close proximity)
      const isSeen = this.fov.getVisibility(ent.z, ent.x, ent.y) === 2 || dist <= 2.2;
      if (!isSeen) continue;

      // Adjacent (including diagonally): attack player!
      if (Math.max(Math.abs(p.x - ent.x), Math.abs(p.y - ent.y)) === 1) {
        const variance = Math.floor(Math.random() * 3) - 1;
        const dmg = Math.max(1, (ent.attack ?? 6) - this.stats.defense + variance);
        this.stats.hp = Math.max(0, this.stats.hp - dmg);
        p.hitFlash = 0.22;
        this.renderStats();

        if (this.stats.hp <= 0) {
          this.isDead = true;
          this.addLog(`${ent.name} hits you for ${dmg} dmg — FLATLINED! Press R to reboot at the Capsule Hotel.`, 'danger');
          return;
        } else {
          this.addLog(`${ent.name} strikes you for ${dmg} dmg! (${this.stats.hp}/${this.stats.maxHp} HP)`, 'danger');
        }
        continue;
      }

      // Otherwise take 1 greedy step (8-directional, preventing diagonal wall-squeezing)
      const stepX = Math.sign(p.x - ent.x);
      const stepY = Math.sign(p.y - ent.y);
      const candidates: Array<[number, number]> = [];
      if (stepX !== 0 && stepY !== 0) candidates.push([stepX, stepY]);
      if (Math.abs(p.x - ent.x) >= Math.abs(p.y - ent.y)) {
        candidates.push([stepX, 0], [0, stepY]);
      } else {
        candidates.push([0, stepY], [stepX, 0]);
      }

      for (const [cx, cy] of candidates) {
        if (cx === 0 && cy === 0) continue;
        const nx = ent.x + cx;
        const ny = ent.y + cy;
        if (nx < 0 || ny < 0 || nx >= this.world.width || ny >= this.world.height) continue;
        if (cx !== 0 && cy !== 0) {
          if (!this.world.tiles[ent.z][ent.y][nx].walkable && !this.world.tiles[ent.z][ny][ent.x].walkable) {
            continue;
          }
        }
        const tile = this.world.tiles[ent.z][ny][nx];
        if (!tile.walkable) continue;
        if (this.isOccupiedByVehicle(nx, ny, ent.z)) continue;
        if (this.world.entities.some((o) => o.z === ent.z && o.x === nx && o.y === ny)) continue;
        ent.x = nx;
        ent.y = ny;
        break;
      }
    }
  }

  private respawnPlayer(): void {
    const p = this.player;
    this.isDead = false;
    this.stats.hp = this.stats.maxHp;
    p.x = 13;
    p.y = 22;
    p.z = PLAYER_START_Z;
    this.currentDistrict = this.getDistrictAt(p.x, p.y);
    this.fov.compute(this.world, p.x, p.y, p.z);
    this.renderStats();
    this.renderLevelPanel();
    this.addLog('Trauma-link reboot complete. You wake back up in your sterile capsule.', 'highlight');
  }

  private tryUseStairs(dir: 'up' | 'down' | 'auto'): void {
    const p = this.player;
    const tile = this.world.tiles[p.z][p.y][p.x];

    let targetZ = p.z;
    if ((dir === 'up' || dir === 'auto') && tile.kind === 'stairs_up') {
      targetZ = tile.targetZ !== undefined ? tile.targetZ : Math.min(this.world.levels - 1, p.z + 1);
    } else if ((dir === 'down' || dir === 'auto') && (tile.kind === 'stairs_down' || tile.kind === 'manhole')) {
      targetZ = tile.targetZ !== undefined ? tile.targetZ : Math.max(0, p.z - 1);
    } else {
      this.addLog('Stand on stairs (< / >) or a manhole (O) to change levels.');
      return;
    }

    if (targetZ === p.z) {
      this.addLog('The stairwell does not go any further in that direction.');
      return;
    }

    // Find a walkable landing spot at or near (p.x, p.y) on targetZ
    let destX = p.x;
    let destY = p.y;
    if (!this.world.tiles[targetZ][destY][destX].walkable) {
      let found = false;
      for (let rad = 1; rad <= 2 && !found; rad++) {
        for (let oy = -rad; oy <= rad && !found; oy++) {
          for (let ox = -rad; ox <= rad && !found; ox++) {
            const tx = p.x + ox;
            const ty = p.y + oy;
            if (tx >= 0 && ty >= 0 && tx < this.world.width && ty < this.world.height) {
              if (this.world.tiles[targetZ][ty][tx].walkable) {
                destX = tx;
                destY = ty;
                found = true;
              }
            }
          }
        }
      }
      if (!found) {
        this.addLog('The stairwell appears sealed on that level.');
        return;
      }
    }

    p.x = destX;
    p.y = destY;
    p.z = targetZ;
    this.currentDistrict = this.getDistrictAt(p.x, p.y);
    this.fov.compute(this.world, p.x, p.y, p.z);

    this.addLog(`You move to ${this.world.levelNames[targetZ]}.`, 'highlight');
    this.renderLevelPanel();
  }

  private recomputeStats(): void {
    let atk = this.stats.baseAttack;
    let def = this.stats.baseDefense;
    for (const item of this.inventory) {
      if (item.equipped) {
        if (item.attackBonus) atk += item.attackBonus;
        if (item.defenseBonus) def += item.defenseBonus;
      }
    }
    this.stats.attack = atk;
    this.stats.defense = def;
    this.renderStats();
  }

  private tryPickupItem(): void {
    const p = this.player;
    const idx = this.world.items.findIndex((it) => it.z === p.z && it.x === p.x && it.y === p.y);
    if (idx === -1) {
      this.addLog('There is nothing here to pick up.');
      return;
    }

    const found = this.world.items[idx];
    this.world.items.splice(idx, 1);

    if (found.item.category === 'currency' && found.item.cryptoValue) {
      this.stats.cryptos += found.item.cryptoValue;
      this.renderStats();
      this.addLog(`Picked up ${found.item.name}. (+${found.item.cryptoValue} Cryptos)`, 'highlight');
      return;
    }

    if (this.inventory.length >= 9) {
      this.world.items.push(found);
      this.addLog('Your inventory is full (max 9 items). Drop something first.', 'highlight');
      return;
    }

    this.inventory.push(found.item);
    this.renderInventory();
    this.addLog(`Picked up ${found.item.name}.`, 'highlight');
  }

  private useOrEquipInventorySlot(slotIdx: number): void {
    const item = this.inventory[slotIdx];
    if (!item) return;

    if (item.category === 'consumable' && item.healHp) {
      const before = this.stats.hp;
      this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + item.healHp);
      const gained = this.stats.hp - before;
      this.inventory.splice(slotIdx, 1);
      this.renderStats();
      this.renderInventory();
      if (gained > 0) {
        this.addLog(`Used ${item.name} (+${gained} HP).`, 'highlight');
      } else {
        this.addLog(`Used ${item.name}. You were already at full HP.`, 'info');
      }
      return;
    }

    if (item.category === 'weapon' || item.category === 'armor') {
      if (item.equipped) {
        item.equipped = false;
        this.addLog(`Unequipped ${item.name}.`, 'info');
      } else {
        // Unequip any other item in the same equipment slot
        for (const other of this.inventory) {
          if (other.category === item.category && other.equipped) {
            other.equipped = false;
          }
        }
        item.equipped = true;
        this.addLog(`Equipped ${item.name}.`, 'highlight');
      }
      this.recomputeStats();
      this.renderInventory();
      return;
    }

    this.addLog(`${item.name}: ${item.description}`, 'info');
  }

  private dropInventorySlot(slotIdx: number): void {
    const item = this.inventory[slotIdx];
    if (!item) return;
    const p = this.player;
    item.equipped = false;
    this.inventory.splice(slotIdx, 1);
    this.world.items.push({ item, x: p.x, y: p.y, z: p.z });
    this.recomputeStats();
    this.renderInventory();
    this.addLog(`Dropped ${item.name}.`, 'info');
  }

  private isOccupiedByVehicle(x: number, y: number, z: number): Vehicle | undefined {
    return this.world.vehicles.find((v) => {
      if (v.z !== z) return false;
      const vx = Math.round(v.x);
      const vy = Math.round(v.y);
      return x >= vx && x < vx + v.width && y >= vy && y < vy + v.height;
    });
  }

  private rectsOverlap(
    ax: number,
    ay: number,
    aw: number,
    ah: number,
    bx: number,
    by: number,
    bw: number,
    bh: number
  ): boolean {
    return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
  }

  private updateSimulation(dt: number): void {
    const p = this.player;

    // 1. Move vehicles (both vertical on Main Ave and horizontal on Cross-Street)
    for (const car of this.world.vehicles) {
      const nextX = car.x + car.dx * car.speed * dt;
      const nextY = car.y + car.dy * car.speed * dt;

      // Check player safety margin in front of car
      const padX = car.dx !== 0 ? 1.4 : 0.2;
      const padY = car.dy !== 0 ? 1.4 : 0.2;
      const playerBlocking =
        p.z === car.z &&
        this.rectsOverlap(nextX - padX, nextY - padY, car.width + padX * 2, car.height + padY * 2, p.x, p.y, 1, 1);

      // Yield to other vehicles at the crossroads
      let vehicleBlocking = false;
      for (const other of this.world.vehicles) {
        if (other === car || other.z !== car.z) continue;
        if (
          this.rectsOverlap(
            nextX - 1.0,
            nextY - 1.0,
            car.width + 2.0,
            car.height + 2.0,
            other.x,
            other.y,
            other.width,
            other.height
          )
        ) {
          vehicleBlocking = true;
          break;
        }
      }

      if (!playerBlocking && !vehicleBlocking) {
        car.x = nextX;
        car.y = nextY;

        if (car.dy < 0 && car.y < -car.height - 2) car.y = this.world.height + 2;
        else if (car.dy > 0 && car.y > this.world.height + 2) car.y = -car.height - 2;

        if (car.dx < 0 && car.x < -car.width - 2) car.x = this.world.width + 2;
        else if (car.dx > 0 && car.x > this.world.width + 2) car.x = -car.width - 2;
      }
    }

    // 2. Ambient NPC movement
    const dirs = [
      [0, -1],
      [0, 1],
      [-1, 0],
      [1, 0],
      [0, 0],
    ];

    for (const ent of this.world.entities) {
      if (ent.hitFlash && ent.hitFlash > 0) {
        ent.hitFlash = Math.max(0, ent.hitFlash - dt);
      }
      if (ent.kind === 'player' || ent.hostile) continue;
      if (ent.kind === 'receptionist') {
        ent.aiTimer = (ent.aiTimer ?? 2.5) - dt;
        if (ent.aiTimer <= 0) {
          ent.aiTimer = 2.2 + Math.random() * 2.5;
          const targetY = ent.y === 13 ? 14 : 13;
          if (this.world.tiles[ent.z][targetY][ent.x].walkable) {
            ent.y = targetY;
          }
        }
        continue;
      }
      if (ent.dialogue && ent.kind === 'guest') {
        // Keep named shopkeepers / ripperdoc near their station
        continue;
      }

      ent.aiTimer = (ent.aiTimer ?? 1.0) - dt;
      if (ent.aiTimer > 0) continue;
      ent.aiTimer = ent.kind === 'drone' ? 0.55 + Math.random() * 0.45 : 0.9 + Math.random() * 1.1;

      const [dx, dy] = dirs[Math.floor(Math.random() * dirs.length)];
      if (dx === 0 && dy === 0) continue;

      const nx = ent.x + dx;
      const ny = ent.y + dy;
      if (nx < 1 || ny < 1 || nx >= this.world.width - 1 || ny >= this.world.height - 1) continue;

      const tile = this.world.tiles[ent.z][ny][nx];
      if (!tile.walkable) continue;
      if (ent.kind === 'citizen' && tile.kind === 'asphalt') continue;
      if (this.isOccupiedByVehicle(nx, ny, ent.z)) continue;
      const occupied = this.world.entities.some((o) => o.z === ent.z && o.x === nx && o.y === ny);
      if (occupied) continue;

      ent.x = nx;
      ent.y = ny;
    }
  }

  private loop(timestamp: number): void {
    if (this.lastTime === 0) this.lastTime = timestamp;
    const dt = Math.min(0.1, (timestamp - this.lastTime) / 1000);
    this.lastTime = timestamp;
    this.elapsedSec += dt;

    this.updateSimulation(dt);
    const bounds = this.renderer.updateCamera(this.player.x, this.player.y, this.world);
    const vp = this.renderer.getViewportSize();
    this.rain.update(dt, vp.camX, vp.camY);
    this.lightMap = computeLighting(this.world, this.elapsedSec, bounds);
    this.renderer.render(this.world, this.lightMap, this.fov, this.player.z, this.hoverTile, this.elapsedSec, this.rain);

    if (this.hoverTile) {
      const info = this.renderer.inspectCell(
        this.world,
        this.lightMap,
        this.fov,
        this.hoverTile.x,
        this.hoverTile.y,
        this.player.z
      );
      this.renderMouseview(info);
    }

    requestAnimationFrame((ts) => this.loop(ts));
  }

  private addLog(text: string, tone: LogMessage['tone'] = 'normal'): void {
    this.logs.push({ text, tone });
    if (this.logs.length > 40) {
      this.logs.shift();
    }
    this.renderLogs();
  }

  private renderStats(): void {
    const s = this.stats;
    const hpColor = s.hp <= 30 ? 'color:#ff6868;font-weight:bold' : '';
    this.statsBody.innerHTML =
      `<span style="${hpColor}">HP: ${s.hp}/${s.maxHp}</span>\n` +
      `Attack: ${s.attack}\n` +
      `Defense: ${s.defense}\n` +
      `<div class="stat-spacer"></div>` +
      `Cryptos: ${s.cryptos}`;
  }

  private renderLevelPanel(): void {
    const p = this.player;
    const name = this.world.levelNames[p.z];
    this.levelBody.innerHTML = `
      <div class="floor-badge">${name} (Z=${p.z})</div>
      <div class="key-row"><span>District</span><span class="key-cap">${this.currentDistrict}</span></div>
      <div class="key-row"><span>Pos</span><span class="key-cap">${p.x}, ${p.y}</span></div>
      <div style="height:6px"></div>
      <div class="key-row"><span>Move (8-dir)</span><span class="key-cap">WASD/Arrows/Num</span></div>
      <div class="key-row"><span>Stairs</span><span class="key-cap">&lt; / &gt; or E</span></div>
      <div class="key-row"><span>Pickup / Use</span><span class="key-cap">G / 1-9</span></div>
      <div class="key-row"><span>FOV / Rain</span><span class="key-cap">F(${this.fov.enabled ? 'ON' : 'OFF'}) T(${this.rain.enabled ? 'ON' : 'OFF'})</span></div>
    `;
  }

  private renderInventory(): void {
    this.inventoryBody.innerHTML = '';
    if (this.inventory.length === 0) {
      this.inventoryBody.innerHTML = `<div class="inv-empty">Empty — press G on items to grab.</div>`;
      return;
    }

    this.inventory.forEach((item, idx) => {
      const row = document.createElement('div');
      row.className = 'inv-row';
      row.title = `${item.description} (Click or press ${idx + 1} to use/equip)`;

      const slot = document.createElement('span');
      slot.className = 'inv-slot';
      slot.textContent = `${idx + 1}.`;

      const glyph = document.createElement('span');
      glyph.className = 'inv-glyph';
      glyph.textContent = item.glyph;
      glyph.style.color = `rgb(${item.fg.r}, ${item.fg.g}, ${item.fg.b})`;

      const name = document.createElement('span');
      name.className = 'inv-name';
      name.textContent = item.name;

      row.appendChild(slot);
      row.appendChild(glyph);
      row.appendChild(name);

      if (item.equipped) {
        const badge = document.createElement('span');
        badge.className = 'inv-badge';
        badge.textContent = '[E]';
        row.appendChild(badge);
      }

      const dropBtn = document.createElement('button');
      dropBtn.className = 'inv-drop';
      dropBtn.textContent = 'x';
      dropBtn.title = `Drop ${item.name}`;
      dropBtn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        this.dropInventorySlot(idx);
      });
      row.appendChild(dropBtn);

      row.addEventListener('click', () => this.useOrEquipInventorySlot(idx));
      this.inventoryBody.appendChild(row);
    });

    const hint = document.createElement('div');
    hint.className = 'inv-hint';
    hint.textContent = 'Click or 1-9: Use/Equip · x: Drop';
    this.inventoryBody.appendChild(hint);
  }

  private renderLogs(): void {
    this.logEl.innerHTML = '';
    const recent = this.logs.slice(-6);
    recent.forEach((msg, idx) => {
      const div = document.createElement('div');
      div.className = 'log-entry';
      if (msg.tone === 'highlight') div.classList.add('highlight');
      else if (msg.tone === 'info') div.classList.add('info');
      else if (msg.tone === 'danger') div.classList.add('danger');
      else if (idx === recent.length - 1) div.classList.add('latest');
      div.textContent = msg.text;
      this.logEl.appendChild(div);
    });
    this.logEl.scrollTop = this.logEl.scrollHeight;
  }

  private renderMouseview(info: CellInspection | null): void {
    if (!info) {
      this.mouseviewEl.innerHTML = `<div class="mv-meta">Hover over any ASCII tile to inspect it.</div>`;
      return;
    }

    if (info.visibility === 0) {
      this.mouseviewEl.innerHTML = `
        <div class="mv-title">Unexplored</div>
        <div class="mv-meta">Out of Sight · (${info.x}, ${info.y})</div>
        <div class="mv-desc">Obscured by darkness or solid walls.</div>
      `;
      return;
    }

    const levelTag =
      info.depthDelta === 0
        ? `Current Floor (Z=${info.z})`
        : `${info.depthDelta} Floor${info.depthDelta > 1 ? 's' : ''} Below (Z=${info.z})`;

    if (info.visibility === 1) {
      this.mouseviewEl.innerHTML = `
        <div class="mv-title">${info.tile.name}</div>
        <div class="mv-meta">${levelTag} · Last Seen (Memory) · (${info.x}, ${info.y})</div>
        <div class="mv-desc">${info.tile.description}</div>
      `;
      return;
    }

    const lightPct = Math.min(100, Math.round(info.lightLevel * 85));

    let title = info.tile.name;
    let desc = info.tile.description;
    if (info.vehicle) {
      title = info.vehicle.name;
      desc = info.vehicle.description;
    } else if (info.entity) {
      title = info.entity.name;
      if (info.entity.hostile) {
        desc = `HP ${info.entity.hp}/${info.entity.maxHp} · ATK ${info.entity.attack} · DEF ${info.entity.defense} · ${info.entity.description}`;
      } else {
        desc = info.entity.description;
      }
    } else if (info.item) {
      title = info.item.item.name;
      desc = `${info.item.item.description} (Stand on tile & press G)`;
    }

    this.mouseviewEl.innerHTML = `
      <div class="mv-title">${title}</div>
      <div class="mv-meta">${levelTag} · Light ${lightPct}% · (${info.x}, ${info.y})</div>
      <div class="mv-desc">${desc}</div>
    `;
  }
}
