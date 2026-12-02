import { createItem } from './data/items';
import { FovSystem } from './fov';
import { computeLighting, TileLight } from './lighting';
import { RainSystem } from './rain';
import { AsciiRenderer, CellInspection } from './renderer';
import { ContractSystem } from './systems/contractSystem';
import { NpcSystem } from './systems/npcSystem';
import { getHunterRank, interactWithRestaurant } from './systems/restaurantSystem';
import {
  calculateMeatValue,
  CUT_QUALITY_META,
  decayMeatTurn,
  getBestCoolerInfo,
  getFreshnessGrade,
} from './systems/sashimiSystem';
import {
  createStartingLoadout,
  parseUrlSpawn,
  PLAYER_ARCHETYPES,
  SaveSystem,
  TELEPORT_PRESETS,
} from './systems/saveSystem';
import { buyShopOffer, getOfferDisplayName, RIPPERDOC_OFFERS } from './systems/shopSystem';
import { TrafficSystem } from './systems/trafficSystem';
import { Entity, Item, LogMessage, PlayerArchetypeId, PlayerStats, SaveSlotData, WorldData } from './types';
import { B1_Z, B2_Z, B3_Z, B4_Z, createWorld, GROUND_Z, PLAYER_START_Z } from './world';

export class NeonDystopiaGame {
  private world: WorldData;
  private renderer: AsciiRenderer;
  private fov: FovSystem;
  private rain: RainSystem;
  private npcs: NpcSystem;
  private traffic: TrafficSystem;
  private contracts: ContractSystem;
  private saves: SaveSystem;
  private lightMap: TileLight[][][];
  private stats: PlayerStats;
  private inventory: Item[] = [];
  private logs: LogMessage[] = [];
  private hoverTile: { x: number; y: number } | null = null;
  private lastTime = 0;
  private elapsedSec = 0;
  private currentDistrict = 'Capsule Hotel';
  private isDead = false;
  private shopOpen = false;
  private savesOpen = false;
  private devOpen = false;
  private godMode = false;
  /** Temporary camera Z-level offset for Z-Peek (Mouse Wheel / PageUp / PageDown) */
  private viewZOffset = 0;

  // Profile & Save metadata
  private activeSaveId = 'runner-default';
  private playerName = 'Vex';
  private archetypeId: PlayerArchetypeId = 'gutter_runner';
  private defeatedEnemyIds: string[] = [];
  private turnsSinceSave = 0;

  // DOM Elements
  private container: HTMLElement;
  private statsBody: HTMLElement;
  private levelBody: HTMLElement;
  private inventoryBody: HTMLElement;
  private logEl: HTMLElement;
  private mouseviewEl: HTMLElement;
  private shopModal: HTMLElement;
  private shopList: HTMLElement;
  private savesModal: HTMLElement;
  private savesList: HTMLElement;
  private devModal: HTMLElement;
  private devXInput: HTMLInputElement;
  private devYInput: HTMLInputElement;
  private devZInput: HTMLInputElement;

  constructor() {
    this.world = createWorld();
    const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
    this.container = document.getElementById('viewport-container') as HTMLElement;
    this.statsBody = document.getElementById('stats-body') as HTMLElement;
    this.levelBody = document.getElementById('level-body') as HTMLElement;
    this.inventoryBody = document.getElementById('inventory-body') as HTMLElement;
    this.logEl = document.getElementById('log-messages') as HTMLElement;
    this.mouseviewEl = document.getElementById('mouseview-content') as HTMLElement;
    this.shopModal = document.getElementById('shop-modal') as HTMLElement;
    this.shopList = document.getElementById('shop-list') as HTMLElement;
    this.savesModal = document.getElementById('saves-modal') as HTMLElement;
    this.savesList = document.getElementById('saves-list') as HTMLElement;
    this.devModal = document.getElementById('dev-modal') as HTMLElement;
    this.devXInput = document.getElementById('dev-x') as HTMLInputElement;
    this.devYInput = document.getElementById('dev-y') as HTMLInputElement;
    this.devZInput = document.getElementById('dev-z') as HTMLInputElement;

    document.getElementById('shop-close-btn')?.addEventListener('click', () => this.closeShop());
    document.getElementById('open-saves-btn')?.addEventListener('click', () => this.openSavesModal());
    document.getElementById('saves-close-btn')?.addEventListener('click', () => this.closeSavesModal());
    document.getElementById('save-now-btn')?.addEventListener('click', () => this.persistCurrentSave(true));
    document.getElementById('dev-close-btn')?.addEventListener('click', () => this.closeDevPanel());

    this.renderer = new AsciiRenderer(canvas);
    this.fov = new FovSystem(this.world);
    this.rain = new RainSystem();
    this.npcs = new NpcSystem();
    this.traffic = new TrafficSystem();
    this.contracts = new ContractSystem(0);
    this.saves = new SaveSystem();

    const initial = createStartingLoadout('gutter_runner');
    this.stats = initial.stats;
    this.inventory = initial.inventory;

    this.setupSavesForm();
    this.setupDevPanel();

    // Load last active save if present, otherwise initialize default profile
    const activeId = this.saves.getActiveSaveId();
    const existingSave = activeId ? this.saves.getSave(activeId) : this.saves.listSaves()[0];
    if (existingSave) {
      this.applySaveSlot(existingSave, true);
    } else {
      this.addLog('You wake up. The room is depressing, tiny and sterile. You remember ... a capsule hotel.');
      this.addLog('Press G to pick up, 1-9 to use/equip, P for Saves/Profiles, F9/Ctrl+Shift+D for Dev Panel.', 'info');
      this.persistCurrentSave(false);
    }

    // Apply optional URL spawn parameters (?x=..&y=..&z=.. or ?spot=gutter_cart / ?z=B4)
    const urlSpawn = parseUrlSpawn(window.location.search, this.world.width, this.world.height, this.world.levels);
    if (urlSpawn) {
      const p = this.player;
      if (urlSpawn.x !== undefined) p.x = urlSpawn.x;
      if (urlSpawn.y !== undefined) p.y = urlSpawn.y;
      if (urlSpawn.z !== undefined) p.z = urlSpawn.z;
      this.addLog(
        `URL Spawn override: ${urlSpawn.label ? `${urlSpawn.label} ` : ''}(${p.x}, ${p.y}, Z=${p.z}).`,
        'highlight'
      );
    }

    this.handleResize();
    this.fov.compute(this.world, this.player.x, this.player.y, this.player.z);
    const bounds = this.renderer.updateCamera(this.player.x, this.player.y, this.world);
    this.lightMap = computeLighting(this.world, 0, bounds);
    this.currentDistrict = this.getDistrictAt(this.player.x, this.player.y);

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

  private get effectiveViewZ(): number {
    return Math.max(0, Math.min(this.world.levels - 1, this.player.z + this.viewZOffset));
  }

  private adjustViewZPeek(delta: number): void {
    const p = this.player;
    // Prevent x-raying below street level when standing on surface/upper floors
    const minZ = p.z >= GROUND_Z ? GROUND_Z : 0;
    const maxZ = this.world.levels - 1;
    const targetZ = Math.max(minZ, Math.min(maxZ, this.effectiveViewZ + delta));
    const nextOffset = targetZ - p.z;
    if (nextOffset === this.viewZOffset) return;

    this.viewZOffset = nextOffset;
    this.fov.compute(this.world, p.x, p.y, this.effectiveViewZ, this.viewZOffset === 0);
    this.renderLevelPanel();
  }

  private resetViewZPeek(): void {
    if (this.viewZOffset === 0) return;
    this.viewZOffset = 0;
    this.fov.compute(this.world, this.player.x, this.player.y, this.player.z, true);
    this.renderLevelPanel();
  }

  private getEquippedWeapon(): Item | undefined {
    return this.inventory.find((it) => it.category === 'weapon' && it.equipped);
  }

  private getDistrictAt(x: number, y: number): string {
    if (this.player) {
      if (this.player.z === B4_Z) return 'Bio-Reactor Trenches (B4)';
      if (this.player.z === B3_Z) return 'Abyssal Sump (B3)';
      if (this.player.z === B2_Z) return 'Upper Sewers (B2)';
      if (this.player.z === B1_Z) return 'Undercity Metro (B1)';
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
          this.effectiveViewZ
        );
        this.renderMouseview(info);
      } else {
        this.renderMouseview(null);
      }
    });

    canvas.addEventListener(
      'wheel',
      (e) => {
        if (this.shopOpen || this.savesOpen || this.devOpen) return;
        e.preventDefault();
        // Scroll up = look up a floor (+1), scroll down = look down a floor (-1)
        this.adjustViewZPeek(e.deltaY < 0 ? 1 : -1);
      },
      { passive: false }
    );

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
    const code = e.code;

    // Dev Panel toggle: Ctrl+Shift+D or F9
    if ((e.ctrlKey && e.shiftKey && (key === 'D' || key === 'd')) || key === 'F9') {
      if (this.devOpen) this.closeDevPanel();
      else this.openDevPanel();
      return true;
    }

    // Allow normal typing when focused in an input/select inside a modal
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') {
      if (key === 'Escape') {
        this.closeSavesModal();
        this.closeDevPanel();
        return true;
      }
      return false;
    }

    if (this.devOpen) {
      if (key === 'Escape') {
        this.closeDevPanel();
        return true;
      }
      return false;
    }

    if (this.savesOpen) {
      if (key === 'Escape' || key === 'p' || key === 'P') {
        this.closeSavesModal();
        return true;
      }
      return false;
    }

    if (this.shopOpen) {
      if (key === 'Escape') {
        this.closeShop();
        return true;
      }
      if (key >= '1' && key <= String(RIPPERDOC_OFFERS.length)) {
        const idx = parseInt(key, 10) - 1;
        this.purchaseOffer(idx);
        return true;
      }
      return true;
    }

    if (key === 'p' || key === 'P') {
      this.openSavesModal();
      return true;
    }

    if (key === 'PageUp') {
      this.adjustViewZPeek(1);
      return true;
    }
    if (key === 'PageDown') {
      this.adjustViewZPeek(-1);
      return true;
    }
    if (key === 'Home' || key === '0') {
      this.resetViewZPeek();
      return true;
    }

    if (this.isDead) {
      if (key === 'r' || key === 'R') {
        this.respawnPlayer();
        return true;
      }
      return false;
    }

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
    this.viewZOffset = 0;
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
      const nearbyChef = this.world.entities.find(
        (ent) => ent !== p && ent.z === p.z && ent.restaurantId && Math.hypot(ent.x - p.x, ent.y - p.y) <= 3.5
      );
      if (nearbyChef?.restaurantId) {
        const res = interactWithRestaurant(nearbyChef.restaurantId, this.inventory, this.stats, (t, tone) =>
          this.addLog(t, tone)
        );
        if (res.soldCount > 0) {
          this.contracts.checkDelivery(nearbyChef.restaurantId, res.soldItems, this.stats, (t, tone) =>
            this.addLog(t, tone)
          );
          this.renderStats();
          this.renderLevelPanel();
          this.renderInventory();
        }
        return;
      }
      this.npcs.talkAcrossCounter(this.world, p, tile.name, (t, tone) => this.addLog(t, tone));
      return;
    }

    if (tile.kind === 'terminal') {
      this.addLog(`${tile.name}: ${tile.description}`, 'info');
      return;
    }

    const blocker = this.world.entities.find((ent) => ent !== p && ent.z === p.z && ent.x === nx && ent.y === ny);
    if (blocker) {
      if (blocker.hostile) {
        const killedId = this.npcs.attackEnemy(
          this.world,
          blocker,
          this.stats,
          (t, tone) => this.addLog(t, tone),
          this.getEquippedWeapon()
        );
        if (killedId) {
          this.defeatedEnemyIds.push(killedId);
          this.persistCurrentSave(false);
        }
        this.runEnemyTurn();
        return;
      }
      if (blocker.vendorShop) {
        this.openShop();
        return;
      }
      if (blocker.restaurantId) {
        const res = interactWithRestaurant(blocker.restaurantId, this.inventory, this.stats, (t, tone) =>
          this.addLog(t, tone)
        );
        if (res.soldCount > 0) {
          this.contracts.checkDelivery(blocker.restaurantId, res.soldItems, this.stats, (t, tone) =>
            this.addLog(t, tone)
          );
          this.renderStats();
          this.renderLevelPanel();
          this.renderInventory();
        }
        return;
      }
      this.npcs.talkToNpc(blocker, (t, tone) => this.addLog(t, tone));
      return;
    }

    const hitCar = this.traffic.isOccupiedByVehicle(this.world, nx, ny, p.z);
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

  private runEnemyTurn(): void {
    if (this.isDead) return;
    const meatChanged = decayMeatTurn(this.inventory, this.world.items, (t, tone) => this.addLog(t, tone));
    if (meatChanged) {
      this.renderInventory();
    }

    const flatlined = this.npcs.runEnemyTurn(
      this.world,
      this.player,
      this.stats,
      this.fov,
      this.traffic,
      (t, tone) => this.addLog(t, tone),
      () => this.renderStats()
    );
    if (this.godMode && this.stats.hp < this.stats.maxHp) {
      this.stats.hp = this.stats.maxHp;
      this.renderStats();
    } else if (flatlined) {
      this.isDead = true;
    }

    this.turnsSinceSave++;
    if (this.turnsSinceSave >= 10) {
      this.turnsSinceSave = 0;
      this.persistCurrentSave(false);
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

    this.viewZOffset = 0;
    p.x = destX;
    p.y = destY;
    p.z = targetZ;
    this.currentDistrict = this.getDistrictAt(p.x, p.y);
    this.fov.compute(this.world, p.x, p.y, p.z);

    this.addLog(`You move to ${this.world.levelNames[targetZ]}.`, 'highlight');
    this.renderLevelPanel();
    this.persistCurrentSave(false);
    this.runEnemyTurn();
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

    if (item.category === 'meat') {
      const fresh = Math.round(item.freshness ?? 0);
      const grade = getFreshnessGrade(fresh);
      const cutLabel = CUT_QUALITY_META[item.cutQuality ?? 'standard'].label;
      const val = calculateMeatValue(item);
      this.addLog(
        `${item.name} — ${fresh}% ${grade.label} · ${cutLabel} · Est. ${val > 0 ? `${val}₵` : 'Spoiled (0₵)'}.`,
        val > 0 ? 'info' : 'danger'
      );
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
    if (item.category === 'meat') {
      this.addLog('Nearby underground creatures may be lured by the dropped meat!', 'info');
    }
  }

  private openShop(): void {
    this.shopOpen = true;
    this.renderShop();
    this.shopModal.classList.remove('hidden');
    this.addLog('Ripperdoc Vance: "Check out my coolers, blades, and stims."', 'info');
  }

  private closeShop(): void {
    this.shopOpen = false;
    this.shopModal.classList.add('hidden');
  }

  private purchaseOffer(idx: number): void {
    const offer = RIPPERDOC_OFFERS[idx];
    if (!offer) return;
    const ok = buyShopOffer(offer, this.inventory, this.stats, (t, tone) => this.addLog(t, tone));
    if (ok) {
      this.renderStats();
      this.renderInventory();
      this.renderShop();
    }
  }

  private renderShop(): void {
    this.shopList.innerHTML = '';
    RIPPERDOC_OFFERS.forEach((offer, idx) => {
      const row = document.createElement('div');
      row.className = 'shop-row';
      row.innerHTML = `
        <span class="shop-row-name">${idx + 1}. ${getOfferDisplayName(offer)}</span>
        <span class="shop-row-tag">${offer.tag}</span>
        <span class="shop-row-price">${offer.price}₵</span>
      `;
      row.addEventListener('click', () => this.purchaseOffer(idx));
      this.shopList.appendChild(row);
    });
  }

  // --- Profiles & Save Slots ---

  private persistCurrentSave(announce: boolean): void {
    const p = this.player;
    const snap = this.saves.createNewSlotSnapshot(
      this.activeSaveId,
      this.playerName,
      this.archetypeId,
      { x: p.x, y: p.y, z: p.z },
      this.stats,
      this.inventory,
      this.contracts.active,
      this.fov.enabled,
      this.rain.enabled,
      this.world,
      this.defeatedEnemyIds
    );
    this.saves.saveGame(snap);
    if (announce) {
      this.addLog(`Saved profile "${this.playerName}" (${this.world.levelNames[p.z]}).`, 'highlight');
      this.renderSavesList();
    }
  }

  private applySaveSlot(slot: SaveSlotData, silent = false): void {
    this.world = createWorld();
    this.fov = new FovSystem(this.world);
    this.saves.applyOpenedTiles(this.world, slot.openedTiles ?? []);

    // Remove defeated enemies from fresh world
    const deadSet = new Set(slot.defeatedEnemyIds ?? []);
    this.world.entities = this.world.entities.filter((e) => !deadSet.has(e.id));

    if (slot.worldItems) {
      this.world.items = slot.worldItems.map((wi) => ({
        x: wi.x,
        y: wi.y,
        z: wi.z,
        item: { ...wi.item, fg: { ...wi.item.fg } },
      }));
    }

    this.activeSaveId = slot.id;
    this.playerName = slot.playerName;
    this.archetypeId = slot.archetypeId;
    this.defeatedEnemyIds = [...(slot.defeatedEnemyIds ?? [])];
    this.stats = { ...slot.stats };
    this.inventory = slot.inventory.map((it) => ({ ...it, fg: { ...it.fg } }));
    this.contracts.active = { ...slot.activeContract };
    this.fov.enabled = slot.fovEnabled ?? true;
    this.rain.enabled = slot.rainEnabled ?? true;
    this.isDead = this.stats.hp <= 0;

    const p = this.player;
    p.x = Math.max(0, Math.min(this.world.width - 1, slot.playerPos.x));
    p.y = Math.max(0, Math.min(this.world.height - 1, slot.playerPos.y));
    p.z = Math.max(0, Math.min(this.world.levels - 1, slot.playerPos.z));

    this.saves.setActiveSaveId(slot.id);
    this.currentDistrict = this.getDistrictAt(p.x, p.y);
    this.fov.compute(this.world, p.x, p.y, p.z);
    this.renderStats();
    this.renderLevelPanel();
    this.renderInventory();

    if (!silent) {
      this.addLog(`Loaded runner "${slot.playerName}" (${PLAYER_ARCHETYPES[slot.archetypeId]?.name ?? slot.archetypeId}).`, 'highlight');
    } else {
      this.addLog(`Resumed runner "${slot.playerName}" at ${this.world.levelNames[p.z]}.`, 'info');
    }
  }

  private startNewRunner(name: string, archetypeId: PlayerArchetypeId): void {
    const cleanName = name.trim() || 'Runner';
    this.world = createWorld();
    this.fov = new FovSystem(this.world);
    const loadout = createStartingLoadout(archetypeId);

    this.activeSaveId = `runner-${Date.now()}`;
    this.playerName = cleanName;
    this.archetypeId = archetypeId;
    this.defeatedEnemyIds = [];
    this.stats = loadout.stats;
    this.inventory = loadout.inventory;
    this.contracts = new ContractSystem(0);
    this.isDead = false;

    const p = this.player;
    this.currentDistrict = this.getDistrictAt(p.x, p.y);
    this.fov.compute(this.world, p.x, p.y, p.z);
    this.persistCurrentSave(false);
    this.renderStats();
    this.renderLevelPanel();
    this.renderInventory();
    this.closeSavesModal();
    this.addLog(`Started new runner "${cleanName}" (${PLAYER_ARCHETYPES[archetypeId].name}).`, 'highlight');
  }

  private setupSavesForm(): void {
    const classSelect = document.getElementById('new-runner-class') as HTMLSelectElement | null;
    const descEl = document.getElementById('new-runner-desc');
    const nameInput = document.getElementById('new-runner-name') as HTMLInputElement | null;
    const createBtn = document.getElementById('create-runner-btn');

    if (classSelect) {
      classSelect.innerHTML = '';
      for (const arch of Object.values(PLAYER_ARCHETYPES)) {
        const opt = document.createElement('option');
        opt.value = arch.id;
        opt.textContent = arch.name;
        classSelect.appendChild(opt);
      }
      const updateDesc = () => {
        const arch = PLAYER_ARCHETYPES[classSelect.value as PlayerArchetypeId];
        if (descEl && arch) descEl.textContent = arch.description;
      };
      classSelect.addEventListener('change', updateDesc);
      updateDesc();
    }

    createBtn?.addEventListener('click', () => {
      const chosenName = nameInput?.value || 'Vex';
      const chosenClass = (classSelect?.value as PlayerArchetypeId) || 'gutter_runner';
      this.startNewRunner(chosenName, chosenClass);
      if (nameInput) nameInput.value = '';
    });
  }

  private openSavesModal(): void {
    this.closeShop();
    this.closeDevPanel();
    this.savesOpen = true;
    this.renderSavesList();
    this.savesModal.classList.remove('hidden');
  }

  private closeSavesModal(): void {
    this.savesOpen = false;
    this.savesModal.classList.add('hidden');
  }

  private renderSavesList(): void {
    this.savesList.innerHTML = '';
    const list = this.saves.listSaves();
    if (list.length === 0) {
      this.savesList.innerHTML = `<div class="inv-empty">No saved runners yet.</div>`;
      return;
    }

    for (const slot of list) {
      const row = document.createElement('div');
      row.className = `save-row${slot.id === this.activeSaveId ? ' active' : ''}`;
      const archName = PLAYER_ARCHETYPES[slot.archetypeId]?.name ?? slot.archetypeId;
      const floorName = this.world.levelNames[slot.playerPos.z] ?? `Z=${slot.playerPos.z}`;

      const meta = document.createElement('div');
      meta.className = 'save-meta';
      meta.innerHTML = `
        <span class="save-name">${slot.playerName} · ${archName}${slot.id === this.activeSaveId ? ' [ACTIVE]' : ''}</span>
        <span class="save-sub">${floorName} · ${slot.stats.cryptos}₵ · Rep ${slot.stats.reputation}</span>
      `;

      const btns = document.createElement('div');
      btns.className = 'save-btns';

      const loadBtn = document.createElement('button');
      loadBtn.className = 'dev-btn dev-btn-accent';
      loadBtn.textContent = 'Load';
      loadBtn.addEventListener('click', () => {
        this.applySaveSlot(slot, false);
        this.closeSavesModal();
      });

      const delBtn = document.createElement('button');
      delBtn.className = 'inv-drop';
      delBtn.textContent = 'Del';
      delBtn.addEventListener('click', () => {
        this.saves.deleteSave(slot.id);
        this.renderSavesList();
      });

      btns.appendChild(loadBtn);
      btns.appendChild(delBtn);
      row.appendChild(meta);
      row.appendChild(btns);
      this.savesList.appendChild(row);
    }
  }

  // --- Dev Panel (Ctrl+Shift+D / F9) ---

  private teleportTo(x: number, y: number, z: number, label?: string): void {
    const p = this.player;
    p.x = Math.max(0, Math.min(this.world.width - 1, Math.floor(x)));
    p.y = Math.max(0, Math.min(this.world.height - 1, Math.floor(y)));
    p.z = Math.max(0, Math.min(this.world.levels - 1, Math.floor(z)));
    this.currentDistrict = this.getDistrictAt(p.x, p.y);
    this.fov.compute(this.world, p.x, p.y, p.z);
    this.renderLevelPanel();
    this.syncDevCoords();
    this.addLog(`DEV Teleport → ${label ?? `(${p.x}, ${p.y}, Z=${p.z})`}`, 'highlight');
  }

  private syncDevCoords(): void {
    const p = this.player;
    this.devXInput.value = String(p.x);
    this.devYInput.value = String(p.y);
    this.devZInput.value = String(p.z);
  }

  private setupDevPanel(): void {
    const tpContainer = document.getElementById('dev-teleports');
    if (tpContainer) {
      tpContainer.innerHTML = '';
      for (const preset of Object.values(TELEPORT_PRESETS)) {
        const btn = document.createElement('button');
        btn.className = 'dev-btn';
        btn.textContent = preset.label;
        btn.addEventListener('click', () => this.teleportTo(preset.x, preset.y, preset.z, preset.label));
        tpContainer.appendChild(btn);
      }
    }

    document.getElementById('dev-tp-btn')?.addEventListener('click', () => {
      this.teleportTo(Number(this.devXInput.value), Number(this.devYInput.value), Number(this.devZInput.value));
    });

    document.getElementById('dev-copy-url-btn')?.addEventListener('click', () => {
      const p = this.player;
      const url = `${window.location.origin}${window.location.pathname}?x=${p.x}&y=${p.y}&z=${p.z}`;
      navigator.clipboard?.writeText(url).catch(() => {});
      this.addLog(`Copied spawn URL: ${url}`, 'info');
    });

    const cheatsContainer = document.getElementById('dev-cheats');
    if (cheatsContainer) {
      const cheats: Array<{ label: string; run: () => void }> = [
        {
          label: '+100 Cryptos',
          run: () => {
            this.stats.cryptos += 100;
            this.renderStats();
            this.addLog('DEV: +100 Cryptos.', 'highlight');
          },
        },
        {
          label: '+5 Reputation',
          run: () => {
            this.stats.reputation += 5;
            this.renderStats();
            this.addLog('DEV: +5 Reputation.', 'highlight');
          },
        },
        {
          label: 'Full Heal',
          run: () => {
            this.isDead = false;
            this.stats.hp = this.stats.maxHp;
            this.renderStats();
            this.addLog('DEV: Restored full HP.', 'highlight');
          },
        },
        {
          label: 'Toggle God Mode',
          run: () => {
            this.godMode = !this.godMode;
            this.addLog(`DEV: God Mode ${this.godMode ? 'ON' : 'OFF'}.`, 'highlight');
          },
        },
        {
          label: '+Cryo-Case',
          run: () => {
            if (this.inventory.length < 9) {
              this.inventory.push(createItem('cryo_case'));
              this.renderStats();
              this.renderInventory();
              this.addLog('DEV: Added Cryo-Stasis Case.', 'highlight');
            }
          },
        },
        {
          label: '+Scalpel (+13)',
          run: () => {
            if (this.inventory.length < 9) {
              this.inventory.push(createItem('singularity_scalpel'));
              this.renderInventory();
              this.addLog('DEV: Added Singularity Scalpel.', 'highlight');
            }
          },
        },
        {
          label: '+B4 Prime Roe',
          run: () => {
            if (this.inventory.length < 9) {
              this.inventory.push({
                id: `dev-roe-${Date.now()}`,
                name: 'Sovereign Prime Roe',
                description: 'Priceless golden B4 caviar coveted by megacorp boardroom billionaires.',
                glyph: '%',
                fg: { r: 255, g: 220, b: 95 },
                category: 'meat',
                freshness: 100,
                maxFreshness: 100,
                decayPerTurn: 0.43,
                cutQuality: 'clean',
                baseMeatValue: 380,
                meatTier: 3,
              });
              this.renderInventory();
              this.addLog('DEV: Added 100% Sovereign Prime Roe (Clean Cut).', 'highlight');
            }
          },
        },
        {
          label: 'Toggle FOV',
          run: () => {
            this.fov.enabled = !this.fov.enabled;
            this.renderLevelPanel();
          },
        },
        {
          label: 'Toggle Rain',
          run: () => {
            this.rain.enabled = !this.rain.enabled;
            this.renderLevelPanel();
          },
        },
      ];

      cheatsContainer.innerHTML = '';
      for (const ch of cheats) {
        const btn = document.createElement('button');
        btn.className = 'dev-btn';
        btn.textContent = ch.label;
        btn.addEventListener('click', ch.run);
        cheatsContainer.appendChild(btn);
      }
    }
  }

  private openDevPanel(): void {
    this.closeShop();
    this.closeSavesModal();
    this.devOpen = true;
    this.syncDevCoords();
    this.devModal.classList.remove('hidden');
  }

  private closeDevPanel(): void {
    this.devOpen = false;
    this.devModal.classList.add('hidden');
  }

  private loop(timestamp: number): void {
    if (this.lastTime === 0) this.lastTime = timestamp;
    const dt = Math.min(0.1, (timestamp - this.lastTime) / 1000);
    this.lastTime = timestamp;
    this.elapsedSec += dt;

    this.traffic.update(this.world, this.player, dt);
    this.npcs.updateAmbient(this.world, this.traffic, dt);

    const bounds = this.renderer.updateCamera(this.player.x, this.player.y, this.world);
    const vp = this.renderer.getViewportSize();
    this.rain.update(dt, vp.camX, vp.camY);
    this.lightMap = computeLighting(this.world, this.elapsedSec, bounds);
    const vz = this.effectiveViewZ;
    this.renderer.render(this.world, this.lightMap, this.fov, vz, this.hoverTile, this.elapsedSec, this.rain);

    if (this.hoverTile) {
      const info = this.renderer.inspectCell(
        this.world,
        this.lightMap,
        this.fov,
        this.hoverTile.x,
        this.hoverTile.y,
        vz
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
    const rank = getHunterRank(s.reputation);
    const cooler = getBestCoolerInfo(this.inventory);
    const coolerLine = cooler.mult < 1 ? `\nCooler: ${cooler.label}` : '';
    const archName = PLAYER_ARCHETYPES[this.archetypeId]?.name ?? this.archetypeId;
    this.statsBody.innerHTML =
      `<span style="color:#f0d848;font-weight:bold">${this.playerName}</span> <span style="color:#9aa5a2;font-size:11px">(${archName})</span>\n` +
      `<span style="${hpColor}">HP: ${s.hp}/${s.maxHp}</span>\n` +
      `Attack: ${s.attack}\n` +
      `Defense: ${s.defense}\n` +
      `<div class="stat-spacer"></div>` +
      `Cryptos: ${s.cryptos}\n` +
      `Rep: ${s.reputation} (${rank})${coolerLine}`;
  }

  private renderLevelPanel(): void {
    const p = this.player;
    const vz = this.effectiveViewZ;
    const name = this.world.levelNames[p.z];
    const c = this.contracts.active;
    const peekLine =
      this.viewZOffset !== 0
        ? `<div class="key-row" style="color:#5ce1e6;font-weight:bold"><span>PEEKING</span><span>${this.world.levelNames[vz]} (${this.viewZOffset > 0 ? `+${this.viewZOffset}` : this.viewZOffset}F)</span></div>`
        : '';
    this.levelBody.innerHTML = `
      <div class="floor-badge">${name} (Z=${p.z})</div>
      ${peekLine}
      <div class="key-row"><span>District</span><span class="key-cap">${this.currentDistrict}</span></div>
      <div class="key-row"><span>Pos</span><span class="key-cap">${p.x}, ${p.y}</span></div>
      <div style="height:6px"></div>
      <div class="key-row"><span>Move (8-dir)</span><span class="key-cap">WASD/Arrows/Num</span></div>
      <div class="key-row"><span>Stairs / Peek</span><span class="key-cap">&lt;/&gt;/E · Wheel/PgUp</span></div>
      <div class="key-row"><span>Pickup / Use</span><span class="key-cap">G / 1-9</span></div>
      <div class="key-row"><span>FOV / Rain</span><span class="key-cap">F(${this.fov.enabled ? 'ON' : 'OFF'}) T(${this.rain.enabled ? 'ON' : 'OFF'})</span></div>
      <div class="contract-box">
        <div class="contract-title">Contract (+${c.bonusCryptos}₵ · +${c.bonusRep} Rep)</div>
        <div class="contract-detail">${c.targetMeatName} (≥${c.minFreshness}%) → ${c.restaurantName}</div>
      </div>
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
      } else if (item.category === 'meat') {
        const fresh = Math.round(item.freshness ?? 0);
        const grade = getFreshnessGrade(fresh);
        const val = calculateMeatValue(item);
        const cutLabel = CUT_QUALITY_META[item.cutQuality ?? 'standard'].label;
        row.title = `${item.name} (${fresh}% ${grade.label} · ${cutLabel} · Est. ${val}₵) — ${item.description}`;
        const meta = document.createElement('span');
        meta.className = 'inv-meat-meta';
        meta.style.color = grade.color;
        meta.textContent = val > 0 ? `${fresh}%·${val}₵` : 'SPOIL';
        row.appendChild(meta);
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
      if (info.item.item.category === 'meat') {
        const fresh = Math.round(info.item.item.freshness ?? 0);
        const grade = getFreshnessGrade(fresh);
        const cutLabel = CUT_QUALITY_META[info.item.item.cutQuality ?? 'standard'].label;
        const val = calculateMeatValue(info.item.item);
        desc = `[${fresh}% ${grade.label} · ${cutLabel} · ~${val}₵] ${info.item.item.description} (Press G)`;
      } else {
        desc = `${info.item.item.description} (Stand on tile & press G)`;
      }
    } else if (info.overheadSign) {
      const fl = info.overheadSign.floorsAbove;
      title = `${info.overheadSign.tile.name} (${fl}F Above · Z=${info.overheadSign.z})`;
      desc = `Overhead facade neon sign mounted ${fl} floor${fl > 1 ? 's' : ''} above. Scroll Mouse Wheel or press PageUp to peek!`;
    }

    this.mouseviewEl.innerHTML = `
      <div class="mv-title">${title}</div>
      <div class="mv-meta">${levelTag} · Light ${lightPct}% · (${info.x}, ${info.y})</div>
      <div class="mv-desc">${desc}</div>
    `;
  }
}
