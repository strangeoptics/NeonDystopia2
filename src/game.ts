import { AudioSystem } from './audio';
import { FovSystem } from './fov';
import { InputController } from './input/inputController';
import { LightingSystem } from './lighting';
import { RainSystem } from './rain';
import { AsciiRenderer } from './renderer';
import { BestiarySystem } from './systems/bestiarySystem';
import { ContractSystem } from './systems/contractSystem';
import {
  computeCyberwareEffects,
  CyberwareEffects,
  getAmbientGlitchWhisper,
  glitchLogText,
  installCyberware,
  removeCyberware,
  SANDEVISTAN_COOLDOWN,
  SANDEVISTAN_DURATION,
} from './systems/cyberwareSystem';
import { createDevCheats } from './systems/devCheats';
import { applyEnemyHazardTurn, applyPlayerHazardTurn } from './systems/hazardSystem';
import {
  depositWeaponToStash,
  hasCapsuleKeycard,
  isAtPlayerPodBed,
  sleepInPlayerPod,
  withdrawWeaponFromStash,
} from './systems/homebaseSystem';
import {
  cloneItem,
  dropInventorySlot,
  getEquippedWeapon,
  pickupGroundItem,
  recomputePlayerStats,
  useOrEquipInventorySlot,
} from './systems/inventorySystem';
import { NpcSystem } from './systems/npcSystem';
import { interactWithRestaurant } from './systems/restaurantSystem';
import { decayMeatTurn, getCutQualityForWeapon } from './systems/sashimiSystem';
import {
  createStartingLoadout,
  parseUrlSpawn,
  PLAYER_ARCHETYPES,
  SaveSystem,
  TELEPORT_PRESETS,
} from './systems/saveSystem';
import { buyShopOffer, RIPPERDOC_OFFERS, RIPPERDOC_TACTICAL_OFFERS } from './systems/shopSystem';
import {
  consumeShockStun,
  createEmptyPlayerStatuses,
  curePlayerStatuses,
  inflictPlayerStatus,
  tickPlayerStatuses,
} from './systems/statusSystem';
import { executeTacticalAction, getVisibleHostilesInRange } from './systems/tacticalSystem';
import { TrafficSystem } from './systems/trafficSystem';
import {
  CombatVfx,
  CyberwareId,
  CyberwareSlot,
  Entity,
  InstalledCyberware,
  Item,
  LogMessage,
  PlayerArchetypeId,
  PlayerStats,
  PlayerStatusState,
  SaveSlotData,
  TargetingState,
  WorldData,
} from './types';
import { HudView } from './ui/hudView';
import { DevCheatSpec, GameModals } from './ui/modals';
import { B1_Z, B2_Z, B3_Z, B4_Z, createWorld, GROUND_Z } from './world';
import { openTile } from './world/tiles';

export class NeonDystopiaGame {
  private world!: WorldData;
  private playerEntity!: Entity;
  private renderer: AsciiRenderer;
  private fov!: FovSystem;
  private lighting: LightingSystem;
  private rain: RainSystem;
  private audio: AudioSystem;
  private npcs: NpcSystem;
  private traffic: TrafficSystem;
  private contracts: ContractSystem;
  private bestiary: BestiarySystem;
  private saves: SaveSystem;
  private hud: HudView;
  private modals: GameModals;
  private container: HTMLElement;

  private stats: PlayerStats;
  private inventory: Item[] = [];
  private podStash: Item[] = [];
  private cyberware: InstalledCyberware = {};
  private sandevistanActiveTurns = 0;
  private sandevistanCooldown = 0;
  private adrenalineActiveTurns = 0;
  private adrenalineUsedTonight = false;
  private neuroBlockerTurns = 0;
  private playerStatuses: PlayerStatusState = createEmptyPlayerStatuses();
  private logs: LogMessage[] = [];
  private hoverTile: { x: number; y: number } | null = null;
  private mouseviewTimer = 0;
  private lastTime = 0;
  private elapsedSec = 0;
  private currentDistrict = 'Capsule Hotel';
  private isDead = false;
  private godMode = false;
  /** Temporary camera Z-level offset for Z-Peek (Mouse Wheel / PageUp / PageDown) */
  private viewZOffset = 0;
  /** Active aiming/targeting state for ranged weapons & tactical throwables */
  private targeting: TargetingState | null = null;
  /** Short-lived beam & blast VFX rendered over the ASCII canvas */
  private combatVfx: CombatVfx[] = [];

  // Profile & Save metadata
  private activeSaveId = 'runner-default';
  private playerName = 'Vex';
  private archetypeId: PlayerArchetypeId = 'gutter_runner';
  private defeatedEnemyIds: string[] = [];
  private openedTiles = new Set<string>();
  private turnsSinceSave = 0;
  private turnCount = 0;

  constructor() {
    this.world = createWorld(this.generateWorldSeed());
    this.playerEntity = this.findPlayerEntity(this.world);
    const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
    this.container = document.getElementById('viewport-container') as HTMLElement;

    this.renderer = new AsciiRenderer(canvas);
    this.fov = new FovSystem(this.world);
    this.lighting = new LightingSystem(this.world);
    this.rain = new RainSystem();
    this.audio = new AudioSystem();
    this.npcs = new NpcSystem();
    this.traffic = new TrafficSystem();
    this.contracts = new ContractSystem(0);
    this.bestiary = new BestiarySystem();
    this.saves = new SaveSystem();
    this.hud = new HudView();

    const initial = createStartingLoadout('gutter_runner');
    this.stats = initial.stats;
    this.inventory = initial.inventory;

    this.modals = new GameModals({
      onPurchaseOffer: (idx) => this.purchaseOffer(idx),
      onInstallCyberware: (id) => this.handleInstallCyberware(id),
      onRemoveCyberware: (slot) => this.handleRemoveCyberware(slot),
      getInstalledCyberware: () => this.cyberware,
      getNeuroBlockerTurns: () => this.neuroBlockerTurns,
      getPlayerStats: () => this.stats,
      onSaveNow: () => this.persistCurrentSave(true),
      onRestartRun: () => this.restartCurrentRun(),
      onStartNewRunner: (name, arch) => this.startNewRunner(name, arch),
      onLoadSave: (slot) => this.applySaveSlot(slot, false),
      onDeleteSave: (id) => this.saves.deleteSave(id),
      onTeleport: (x, y, z, label) => this.teleportTo(x, y, z, label),
      onCopySpawnUrl: () => this.copySpawnUrl(),
      onRequestBestiary: () => this.handleToggleBestiary(),
      onPodSleep: () => this.handlePodSleep(),
      onDepositWeapon: (idx) => this.handleDepositWeapon(idx),
      onWithdrawWeapon: (idx) => this.handleWithdrawWeapon(idx),
      getInventory: () => this.inventory,
      getPodStash: () => this.podStash,
      isBestiaryUnlocked: () => this.bestiary.unlocked,
      getBestiarySystem: () => this.bestiary,
      getPlayerPos: () => ({ x: this.player.x, y: this.player.y, z: this.player.z }),
      getSavesList: () => this.saves.listSaves(),
      getActiveSaveId: () => this.activeSaveId,
      getLevelName: (z) => this.world.levelNames[z] ?? `Z=${z}`,
      getDevCheats: () => this.buildDevCheats(),
    });

    // Load last active save if present, otherwise initialize default profile
    const activeId = this.saves.getActiveSaveId();
    const existingSave = activeId ? this.saves.getSave(activeId) : this.saves.listSaves()[0];
    const isFreshStart = !existingSave;
    if (existingSave) {
      this.applySaveSlot(existingSave, true);
    } else {
      this.addIntroLogs();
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
    } else if (isFreshStart) {
      this.modals.openIntro();
    }

    this.handleResize();
    this.fov.compute(this.world, this.player.x, this.player.y, this.player.z);
    const bounds = this.renderer.updateCamera(this.player.x, this.player.y, this.world);
    this.lighting.compute(this.world, 0, bounds, this.effectiveViewZ);
    this.currentDistrict = this.getDistrictAt(this.player.x, this.player.y);

    new InputController(canvas, {
      onResize: () => this.handleResize(),
      onMouseMove: (cx, cy) => this.handleMouseMove(cx, cy),
      onMouseLeave: () => {
        this.hoverTile = null;
        this.hud.renderMouseview(null);
      },
      onCanvasClick: (cx, cy) => this.handleCanvasClick(cx, cy),
      onWheelZPeek: (delta) => this.adjustViewZPeek(delta),
      onToggleDev: () => (this.modals.devOpen ? this.modals.closeDev() : this.modals.openDev()),
      onCloseModals: () => {
        this.modals.closeSaves();
        this.modals.closeDev();
        this.modals.closeBestiary();
        this.modals.closeStash();
        this.modals.closeIntro();
      },
      onCloseShop: () => this.modals.closeShop(),
      onPurchaseOffer: (idx) => this.purchaseOffer(idx),
      onToggleSaves: () => (this.modals.savesOpen ? this.modals.closeSaves() : this.modals.openSaves()),
      onToggleBestiary: () => this.handleToggleBestiary(),
      onToggleIntro: () => (this.modals.introOpen ? this.modals.closeIntro() : this.modals.openIntro()),
      onZPeek: (delta) => this.adjustViewZPeek(delta),
      onResetZPeek: () => this.resetViewZPeek(),
      onRespawn: () => this.respawnPlayer(),
      onMove: (dx, dy) => this.tryMovePlayer(dx, dy),
      onWaitTurn: () => {
        this.addLog('You pause and listen to the hum of neon signs and distant traffic.');
        this.runEnemyTurn();
      },
      onUseStairs: (dir) => this.tryUseStairs(dir),
      onPickup: () => {
        const res = pickupGroundItem(this.world, this.player, this.inventory, this.stats, (t, tone) =>
          this.addLog(t, tone)
        );
        if (res.statsChanged || res.inventoryChanged) {
          this.audio.playPickup(res.statsChanged && !res.inventoryChanged);
        }
        if (res.statsChanged) this.renderStats();
        if (res.inventoryChanged) this.renderInventory();
        this.runEnemyTurn();
      },
      onUseInventorySlot: (slotIdx) => this.handleUseSlot(slotIdx),
      onQuickAim: () => this.handleQuickAim(),
      onTargetMove: (dx, dy) => this.handleTargetMove(dx, dy),
      onTargetCycle: () => this.handleTargetCycle(),
      onTargetConfirm: () => this.handleTargetConfirm(),
      onTargetCancel: () => this.cancelTargeting(true),
      onToggleFov: () => {
        this.fov.enabled = !this.fov.enabled;
        this.audio.playUiToggle();
        this.addLog(`Field of View ${this.fov.enabled ? 'ENABLED' : 'DISABLED (Full Map)'}.`, 'info');
        this.renderLevelPanel();
      },
      onToggleRain: () => {
        this.rain.enabled = !this.rain.enabled;
        this.audio.playUiToggle();
        this.syncAmbience();
        this.addLog(`Neon Rain ${this.rain.enabled ? 'ENABLED' : 'DISABLED'}.`, 'info');
        this.renderLevelPanel();
      },
      onToggleAudio: () => {
        const on = this.audio.toggleMute();
        this.syncAmbience();
        this.addLog(`Web Audio SFX & Ambience ${on ? 'ENABLED' : 'MUTED'}.`, 'info');
        this.renderLevelPanel();
      },
      onActivateSandevistan: () => this.handleActivateSandevistan(),
      onUserGesture: () => {
        this.audio.unlock();
        this.syncAmbience();
      },
      isDead: () => this.isDead,
      isTargeting: () => this.targeting !== null,
      isDevOpen: () => this.modals.devOpen,
      isSavesOpen: () => this.modals.savesOpen,
      isShopOpen: () => this.modals.shopOpen,
      isBestiaryOpen: () => this.modals.bestiaryOpen,
      isStashOpen: () => this.modals.stashOpen,
      isIntroOpen: () => this.modals.introOpen,
    });

    this.renderStats();
    this.renderLevelPanel();
    this.renderInventory();
    this.hud.renderMouseview(null);

    requestAnimationFrame((ts) => this.loop(ts));
  }

  private findPlayerEntity(world: WorldData): Entity {
    const found = world.entities.find((e) => e.kind === 'player');
    if (!found) {
      throw new Error('World is missing player entity');
    }
    return found;
  }

  private generateWorldSeed(): number {
    return (Math.floor(Math.random() * 0x7fffffff) + 1) >>> 0;
  }

  private resetWorld(seed: number): void {
    this.world = createWorld(seed);
    this.playerEntity = this.findPlayerEntity(this.world);
    this.fov = new FovSystem(this.world);
    this.lighting.invalidateStatic();
  }

  private get player(): Entity {
    return this.playerEntity;
  }

  private get effectiveViewZ(): number {
    return Math.max(0, Math.min(this.world.levels - 1, this.player.z + this.viewZOffset));
  }

  private adjustViewZPeek(delta: number): void {
    const p = this.player;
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

  private handleResize(): void {
    this.renderer.resize(this.container, this.world.width, this.world.height);
    const vp = this.renderer.getViewportSize();
    this.rain.reseed(vp.cols, vp.rows);
  }

  private handleMouseMove(clientX: number, clientY: number): void {
    const tilePos = this.renderer.screenToTile(clientX, clientY, this.world);
    this.hoverTile = tilePos;
    if (tilePos && this.targeting) {
      this.targeting.targetX = tilePos.x;
      this.targeting.targetY = tilePos.y;
    }
    if (tilePos) {
      const info = this.renderer.inspectCell(
        this.world,
        this.lighting,
        this.fov,
        tilePos.x,
        tilePos.y,
        this.effectiveViewZ
      );
      const fx = this.getCyberFx();
      this.hud.renderMouseview(info, fx.gourmetScanner, this.contracts.active, this.turnCount);
    } else {
      this.hud.renderMouseview(null);
    }
  }

  private handleUseSlot(slotIdx: number): void {
    const itemBefore = this.inventory[slotIdx];
    const isConsumable = itemBefore?.category === 'consumable';
    const res = useOrEquipInventorySlot(
      slotIdx,
      this.inventory,
      this.stats,
      (t, tone) => this.addLog(t, tone),
      this.getCyberFx()
    );
    if (res.startTargetingSlot !== undefined) {
      this.startTargeting(res.startTargetingSlot);
      return;
    }
    if (res.neuroBlockerGranted) {
      this.neuroBlockerTurns += res.neuroBlockerGranted;
    }
    if (res.curedStatuses && res.curedStatuses.length > 0) {
      const removed = curePlayerStatuses(this.playerStatuses, res.curedStatuses, (t, tone) => this.addLog(t, tone));
      if (removed.includes('burn')) {
        this.syncCyberwareEffects();
      }
    }
    if (res.statsChanged || res.inventoryChanged) {
      this.audio.playUseItem(isConsumable);
    }
    if (res.statsChanged) this.renderStats();
    if (res.inventoryChanged) this.renderInventory();
    if (res.neuroBlockerGranted) this.persistCurrentSave(false);
  }

  private startTargeting(slotIdx: number): void {
    const item = this.inventory[slotIdx];
    if (!item || (item.category !== 'ranged' && item.category !== 'tactical')) return;
    this.viewZOffset = 0;
    const range = item.range ?? 6;
    const aoeRadius = item.aoeRadius ?? 0;
    const hostiles = getVisibleHostilesInRange(this.world, this.player, this.fov, range);
    const defaultX = hostiles.length > 0 ? hostiles[0].x : this.player.x;
    const defaultY = hostiles.length > 0 ? hostiles[0].y : this.player.y;

    this.targeting = {
      slotIdx,
      item,
      targetX: defaultX,
      targetY: defaultY,
      range,
      aoeRadius,
    };
    this.audio.playUiToggle();
    const actionLabel = item.category === 'ranged' ? 'fire' : 'throw';
    this.addLog(
      `AIMING [${item.name}]: Click / Enter to ${actionLabel} · WASD/Mouse: aim · Tab: cycle · Esc: cancel`,
      'info'
    );
  }

  private handleQuickAim(): void {
    if (this.isDead) return;
    const gunIdx = this.inventory.findIndex((it) => it.category === 'ranged' && (it.ammo ?? 0) > 0);
    if (gunIdx !== -1) {
      this.startTargeting(gunIdx);
      return;
    }
    const toolIdx = this.inventory.findIndex((it) => it.category === 'tactical' && (it.charges ?? 1) > 0);
    if (toolIdx !== -1) {
      this.startTargeting(toolIdx);
      return;
    }
    this.addLog(
      'No loaded ranged weapon or tactical tool in inventory. Visit Ripperdoc Vance → [TACTICAL & RANGED].',
      'info'
    );
  }

  private handleTargetMove(dx: number, dy: number): void {
    if (!this.targeting) return;
    this.targeting.targetX = Math.max(0, Math.min(this.world.width - 1, this.targeting.targetX + dx));
    this.targeting.targetY = Math.max(0, Math.min(this.world.height - 1, this.targeting.targetY + dy));
  }

  private handleTargetCycle(): void {
    if (!this.targeting) return;
    const hostiles = getVisibleHostilesInRange(this.world, this.player, this.fov, this.targeting.range);
    if (hostiles.length === 0) return;
    const curIdx = hostiles.findIndex((e) => e.x === this.targeting!.targetX && e.y === this.targeting!.targetY);
    const next = hostiles[(curIdx + 1) % hostiles.length];
    this.targeting.targetX = next.x;
    this.targeting.targetY = next.y;
    this.audio.playUiToggle();
  }

  private handleCanvasClick(clientX: number, clientY: number): void {
    if (!this.targeting) return;
    const tilePos = this.renderer.screenToTile(clientX, clientY, this.world);
    if (!tilePos) return;
    this.targeting.targetX = tilePos.x;
    this.targeting.targetY = tilePos.y;
    this.handleTargetConfirm();
  }

  private handleTargetConfirm(): void {
    if (!this.targeting) return;
    const { slotIdx, targetX, targetY } = this.targeting;
    const res = executeTacticalAction(
      this.world,
      this.player,
      this.inventory,
      slotIdx,
      targetX,
      targetY,
      (t, tone) => this.addLog(t, tone)
    );
    if (!res.executed) return;

    this.targeting = null;
    if (res.vfx) {
      this.combatVfx.push(res.vfx);
    }
    if (res.rangedSfx) {
      this.audio.playRangedShot(res.rangedSfx);
    } else if (res.blastSfx) {
      this.audio.playTacticalBlast(res.blastSfx);
    }

    for (const enemy of res.hitEnemies) {
      this.bestiary.recordCombatEncounter(enemy, (t, tone) => this.addLog(t, tone));
    }
    for (const { enemy, cutQuality } of res.killedEnemies) {
      if (enemy.meatDrop) {
        this.bestiary.recordHarvest(enemy, cutQuality);
      }
      this.defeatedEnemyIds.push(enemy.id);
    }

    if (res.inventoryChanged) this.renderInventory();
    if (res.killedEnemies.length > 0) this.persistCurrentSave(false);
    this.runEnemyTurn();
  }

  private cancelTargeting(announce = false): void {
    if (!this.targeting) return;
    this.targeting = null;
    if (announce) {
      this.addLog('Targeting cancelled.', 'info');
    }
  }

  private handleDropSlot(slotIdx: number): void {
    const res = dropInventorySlot(
      slotIdx,
      this.world,
      this.player,
      this.inventory,
      this.stats,
      (t, tone) => this.addLog(t, tone),
      this.getCyberFx()
    );
    if (res.statsChanged) this.renderStats();
    if (res.inventoryChanged) this.renderInventory();
  }

  private deliverToRestaurant(restaurantId: string): void {
    const res = interactWithRestaurant(
      restaurantId,
      this.inventory,
      this.stats,
      (t, tone) => this.addLog(t, tone),
      this.getCyberFx()
    );
    if (res.soldCount > 0) {
      const contractCompleted = this.contracts.checkDelivery(restaurantId, res.soldItems, this.stats, (t, tone) =>
        this.addLog(t, tone)
      );
      this.audio.playSale(contractCompleted);
      this.renderStats();
      this.renderLevelPanel();
      this.renderInventory();
    }
  }

  private tryMovePlayer(dx: number, dy: number): void {
    this.viewZOffset = 0;
    if (consumeShockStun(this.playerStatuses, (t, tone) => this.addLog(t, tone))) {
      this.audio.playHazardTick('shock');
      this.renderStats();
      this.runEnemyTurn();
      return;
    }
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

    const openedKind = openTile(tile);
    if (openedKind) {
      this.openedTiles.add(`${p.z},${nx},${ny}`);
      this.lighting.invalidateStatic();
      this.fov.compute(this.world, p.x, p.y, p.z);
      this.audio.playDoorOpen(openedKind);
      this.addLog(
        openedKind === 'hatch'
          ? 'You slide open the capsule hatch.'
          : 'The security door slides open with a pneumatic hiss.'
      );
      return;
    }

    if (tile.kind === 'counter') {
      const nearbyChef = this.world.entities.find(
        (ent) => ent !== p && ent.z === p.z && ent.restaurantId && Math.hypot(ent.x - p.x, ent.y - p.y) <= 3.5
      );
      if (nearbyChef?.restaurantId) {
        this.deliverToRestaurant(nearbyChef.restaurantId);
        return;
      }
      this.npcs.talkAcrossCounter(this.world, p, tile.name, (t, tone) => this.addLog(t, tone));
      return;
    }

    if (tile.kind === 'terminal') {
      this.addLog(`${tile.name}: ${tile.description}`, 'info');
      return;
    }

    if (tile.kind === 'stash') {
      if (!hasCapsuleKeycard(this.inventory)) {
        this.addLog(
          'Access denied — you need your Capsule Keycard (1F-05) to unlock the Weapon Stash.',
          'danger'
        );
        return;
      }
      this.audio.playUiToggle();
      this.modals.openStash();
      return;
    }

    const blocker = this.world.entities.find((ent) => ent !== p && ent.z === p.z && ent.x === nx && ent.y === ny);
    if (blocker) {
      if (blocker.hostile) {
        const weapon = getEquippedWeapon(this.inventory);
        const fx = this.getCyberFx();
        this.bestiary.recordCombatEncounter(blocker, (t, tone) => this.addLog(t, tone));
        const killedId = this.npcs.attackEnemy(
          this.world,
          blocker,
          this.stats,
          (t, tone) => this.addLog(t, tone),
          weapon,
          fx
        );
        this.audio.playAttackHit(fx.alwaysCleanCut ? 'precision' : weapon?.cutStyle, Boolean(killedId));
        if (killedId) {
          if (blocker.meatDrop) {
            this.bestiary.recordHarvest(blocker, fx.alwaysCleanCut ? 'clean' : getCutQualityForWeapon(weapon));
          }
          this.defeatedEnemyIds.push(killedId);
          this.persistCurrentSave(false);
        }
        this.runEnemyTurn();
        return;
      }
      if (blocker.vendorShop) {
        this.modals.openShop();
        this.addLog('Ripperdoc Vance: "Check out my coolers, blades, and stims."', 'info');
        return;
      }
      if (blocker.restaurantId) {
        this.deliverToRestaurant(blocker.restaurantId);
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
    this.audio.playFootstep(tile.kind, tile.indoor);
    this.syncAmbience();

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
      if (isAtPlayerPodBed(p.x, p.y, p.z)) {
        this.addLog(
          'Pod 1F-05 sleeping pad. Press E (with Capsule Keycard) to sleep (Full HP + World Respawn).',
          'info'
        );
      } else {
        this.addLog('A cramped sleeping pad. Smells faintly of ozone and disinfectant.');
      }
    }

    this.runEnemyTurn();
  }

  private runEnemyTurn(): void {
    if (this.isDead) return;
    this.turnCount++;
    const fx = this.getCyberFx();
    const meatChanged = decayMeatTurn(this.inventory, this.world.items, (t, tone) => this.addLog(t, tone), fx);
    if (meatChanged) {
      this.renderInventory();
    }

    // Active player status effects (Acid/Poison DoT, Radiation/Burn DoT & B4 Geiger buildup)
    const burnBefore = this.playerStatuses.burnTurns > 0;
    const statusTick = tickPlayerStatuses(
      this.playerStatuses,
      this.player,
      this.stats,
      this.inventory,
      fx,
      this.turnCount,
      (t, tone) => this.addLog(t, tone)
    );
    if (statusTick.damaged) {
      if (this.godMode) {
        this.stats.hp = this.stats.maxHp;
      } else {
        if (statusTick.tickedKind) {
          this.audio.playHazardTick(statusTick.tickedKind === 'burn' ? 'steam' : statusTick.tickedKind);
        }
        if (statusTick.flatlined) {
          this.audio.playPlayerHurt(true);
          this.isDead = true;
        }
      }
      this.renderStats();
      if (this.isDead) return;
    }
    if (statusTick.statusChanged) {
      if (burnBefore !== (this.playerStatuses.burnTurns > 0)) {
        this.syncCyberwareEffects();
      } else {
        this.renderStats();
      }
    }

    // Underground environmental hazards (acid puddles, electrified runoff, pulsing steam vents)
    const pHazard = applyPlayerHazardTurn(
      this.world,
      this.player,
      this.stats,
      this.inventory,
      fx,
      this.turnCount,
      (t, tone) => this.addLog(t, tone)
    );
    if (pHazard.damaged) {
      if (this.godMode) {
        this.stats.hp = this.stats.maxHp;
      } else {
        if (pHazard.hazardKind) this.audio.playHazardTick(pHazard.hazardKind);
        if (pHazard.inflictStatus) {
          const { kind, turns, source } = pHazard.inflictStatus;
          inflictPlayerStatus(this.playerStatuses, kind, turns, source, (t, tone) => this.addLog(t, tone));
          if (kind === 'burn') this.syncCyberwareEffects();
        }
        if (pHazard.flatlined) {
          this.audio.playPlayerHurt(true);
          this.isDead = true;
        }
      }
      this.renderStats();
      if (this.isDead) return;
    }

    const hazardKills = applyEnemyHazardTurn(this.world, this.player.z, this.turnCount, (t, tone) =>
      this.addLog(t, tone)
    );
    for (const { enemy, cutQuality } of hazardKills) {
      if (enemy.meatDrop) {
        this.bestiary.recordHarvest(enemy, cutQuality);
      }
      this.defeatedEnemyIds.push(enemy.id);
    }

    if (this.adrenalineActiveTurns > 0) {
      this.adrenalineActiveTurns--;
      if (this.adrenalineActiveTurns === 0) {
        this.syncCyberwareEffects();
        this.addLog('Adrenaline Surge fades.', 'info');
      }
    }

    if (this.neuroBlockerTurns > 0) {
      this.neuroBlockerTurns--;
      if (this.neuroBlockerTurns === 0) {
        const afterFx = this.getCyberFx();
        if (afterFx.humanityState === 'cyberpsycho') {
          this.addLog('Neuro-Blocker wears off — neural static & luxury sale penalty (-20%) return!', 'danger');
        } else {
          this.addLog('Neuro-Blocker wears off.', 'info');
        }
      }
      this.renderStats();
    }

    if (this.sandevistanActiveTurns > 0) {
      this.sandevistanActiveTurns--;
      if (this.sandevistanActiveTurns === 0) {
        this.addLog('Micro-Sandevistan time-dilation ends.', 'info');
      }
      this.renderStats();
    } else {
      if (this.sandevistanCooldown > 0) {
        this.sandevistanCooldown--;
        this.renderStats();
      }

      const hpBefore = this.stats.hp;
      const flatlined = this.npcs.runEnemyTurn(
        this.world,
        this.player,
        this.stats,
        this.fov,
        this.traffic,
        (t, tone) => this.addLog(t, tone),
        () => this.renderStats(),
        (attacker) => this.bestiary.recordCombatEncounter(attacker, (t, tone) => this.addLog(t, tone)),
        fx,
        (kind, turns, source) => {
          if (this.godMode) return;
          inflictPlayerStatus(this.playerStatuses, kind, turns, source, (t, tone) => this.addLog(t, tone));
          if (kind === 'burn') this.syncCyberwareEffects();
          else this.renderStats();
        }
      );
      if (this.godMode && this.stats.hp < this.stats.maxHp) {
        this.stats.hp = this.stats.maxHp;
        this.renderStats();
      } else {
        if (this.stats.hp < hpBefore || flatlined) {
          this.audio.playPlayerHurt(flatlined);
        }
        if (
          fx.hasAdrenalineSurge &&
          !this.adrenalineUsedTonight &&
          !flatlined &&
          this.stats.hp > 0 &&
          this.stats.hp <= Math.floor(this.stats.maxHp * 0.3)
        ) {
          this.adrenalineUsedTonight = true;
          this.adrenalineActiveTurns = 5;
          this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + 25);
          this.syncCyberwareEffects();
          this.audio.playUseItem(true);
          this.addLog('ADRENALINE SURGE! +25 HP & +4 ATK for 5 turns!', 'highlight');
        }
        if (flatlined) {
          this.isDead = true;
        }
      }
    }

    this.turnsSinceSave++;
    if (this.turnsSinceSave >= 10) {
      this.turnsSinceSave = 0;
      this.persistCurrentSave(false);
    }

    if (!this.isDead) {
      const postFx = this.getCyberFx();
      const whisper = getAmbientGlitchWhisper(postFx.humanityState, postFx.neuroBlockerActive);
      if (whisper) {
        this.addLog(whisper, postFx.humanityState === 'cyberpsycho' ? 'danger' : 'info');
      }
    }
  }

  private respawnPlayer(): void {
    const p = this.player;
    const spawn = TELEPORT_PRESETS.capsule;
    this.isDead = false;
    this.targeting = null;
    this.combatVfx = [];
    this.playerStatuses = createEmptyPlayerStatuses();
    this.stats.hp = this.stats.maxHp;
    this.syncCyberwareEffects();
    p.x = spawn.x;
    p.y = spawn.y;
    p.z = spawn.z;
    this.currentDistrict = this.getDistrictAt(p.x, p.y);
    this.fov.compute(this.world, p.x, p.y, p.z);
    this.renderStats();
    this.renderLevelPanel();
    this.addLog('Trauma-link reboot complete. You wake back up in your sterile capsule.', 'highlight');
  }

  private tryUseStairs(dir: 'up' | 'down' | 'auto'): void {
    const p = this.player;
    const tile = this.world.tiles[p.z][p.y][p.x];

    if (dir === 'auto' && isAtPlayerPodBed(p.x, p.y, p.z)) {
      this.handlePodSleep();
      return;
    }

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

    const goingUp = targetZ > p.z;
    this.viewZOffset = 0;
    p.x = destX;
    p.y = destY;
    p.z = targetZ;
    this.currentDistrict = this.getDistrictAt(p.x, p.y);
    this.fov.compute(this.world, p.x, p.y, p.z);
    this.audio.playStairs(goingUp ? 'up' : 'down');
    this.syncAmbience();

    this.addLog(`You move to ${this.world.levelNames[targetZ]}.`, 'highlight');
    this.renderLevelPanel();
    this.persistCurrentSave(false);
    this.runEnemyTurn();
  }

  private getCyberFx(): CyberwareEffects {
    return computeCyberwareEffects(this.cyberware, this.adrenalineActiveTurns, this.neuroBlockerTurns);
  }

  private syncCyberwareEffects(): void {
    const fx = this.getCyberFx();
    this.fov.radius = 22 + fx.fovRadiusBonus;
    const baseMaxHp = PLAYER_ARCHETYPES[this.archetypeId]?.hp ?? 100;
    recomputePlayerStats(this.stats, this.inventory, fx, baseMaxHp, this.playerStatuses);
    if (this.playerEntity) {
      this.fov.compute(this.world, this.player.x, this.player.y, this.effectiveViewZ, this.viewZOffset === 0);
    }
    this.renderStats();
  }

  private handleInstallCyberware(id: CyberwareId): void {
    const ok = installCyberware(id, this.cyberware, this.stats, (t, tone) => this.addLog(t, tone));
    if (ok) {
      this.audio.playPurchase();
      this.syncCyberwareEffects();
      this.modals.renderCyberware();
      this.persistCurrentSave(false);
    }
  }

  private handleRemoveCyberware(slot: CyberwareSlot): void {
    const ok = removeCyberware(slot, this.cyberware, this.stats, (t, tone) => this.addLog(t, tone));
    if (ok) {
      this.audio.playUiToggle();
      this.syncCyberwareEffects();
      this.modals.renderCyberware();
      this.persistCurrentSave(false);
    }
  }

  private handleActivateSandevistan(): void {
    const fx = this.getCyberFx();
    if (!fx.hasSandevistan) {
      this.addLog('No Micro-Sandevistan installed. Visit Ripperdoc Vance (1F Clinic) → Cyberware Surgery.', 'info');
      return;
    }
    if (this.sandevistanActiveTurns > 0) {
      this.addLog(`Micro-Sandevistan already active (${this.sandevistanActiveTurns} turns left).`, 'info');
      return;
    }
    if (this.sandevistanCooldown > 0) {
      this.addLog(`Micro-Sandevistan recharging (${this.sandevistanCooldown} turns remaining).`, 'info');
      return;
    }
    this.sandevistanActiveTurns = SANDEVISTAN_DURATION;
    this.sandevistanCooldown = SANDEVISTAN_COOLDOWN;
    this.audio.playUseItem(true);
    this.addLog(`MICRO-SANDEVISTAN ENGAGED! Enemies frozen for ${SANDEVISTAN_DURATION} turns!`, 'highlight');
    this.renderStats();
  }

  private handlePodSleep(): void {
    const ok = sleepInPlayerPod(this.world, this.inventory, this.stats, (t, tone) => this.addLog(t, tone));
    if (!ok) return;
    this.defeatedEnemyIds = [];
    this.isDead = false;
    this.adrenalineUsedTonight = false;
    this.sandevistanCooldown = 0;
    this.neuroBlockerTurns = 0;
    this.playerStatuses = createEmptyPlayerStatuses();
    this.syncCyberwareEffects();
    this.audio.playUseItem(true);
    this.modals.closeStash();
    this.renderStats();
    this.persistCurrentSave(false);
  }

  private handleDepositWeapon(invIdx: number): void {
    const ok = depositWeaponToStash(invIdx, this.inventory, this.podStash, this.stats, (t, tone) =>
      this.addLog(t, tone)
    );
    if (ok) {
      this.audio.playUseItem(false);
      this.renderStats();
      this.renderInventory();
      this.modals.renderStash();
      this.persistCurrentSave(false);
    }
  }

  private handleWithdrawWeapon(stashIdx: number): void {
    const ok = withdrawWeaponFromStash(stashIdx, this.inventory, this.podStash, (t, tone) => this.addLog(t, tone));
    if (ok) {
      this.audio.playPickup(false);
      this.renderInventory();
      this.modals.renderStash();
      this.persistCurrentSave(false);
    }
  }

  private handleToggleBestiary(): void {
    if (this.modals.bestiaryOpen) {
      this.modals.closeBestiary();
      return;
    }
    if (!this.bestiary.unlocked) {
      this.addLog(
        "Bestiary locked! Buy the Hunter's Bio-Codex (25₵) from Ripperdoc Vance (1F Clinic) to unlock it.",
        'danger'
      );
      return;
    }
    this.audio.playUiToggle();
    this.modals.openBestiary();
  }

  private purchaseOffer(idx: number): void {
    const list = this.modals.activeShopTab === 'tactical' ? RIPPERDOC_TACTICAL_OFFERS : RIPPERDOC_OFFERS;
    const offer = list[idx];
    if (!offer) return;
    const ok = buyShopOffer(offer, this.inventory, this.stats, (t, tone) => this.addLog(t, tone), {
      bestiaryUnlocked: this.bestiary.unlocked,
      onUnlockBestiary: () => {
        this.bestiary.unlocked = true;
        this.modals.syncBestiaryButton();
        this.persistCurrentSave(false);
      },
    });
    if (ok) {
      this.audio.playPurchase();
      this.renderStats();
      this.renderInventory();
      this.modals.renderShop();
    }
  }

  // --- Profiles & Save Slots ---

  private persistCurrentSave(announce: boolean): void {
    const p = this.player;
    const bestiaryState = this.bestiary.exportState();
    const snap = this.saves.createNewSlotSnapshot({
      id: this.activeSaveId,
      playerName: this.playerName,
      archetypeId: this.archetypeId,
      playerPos: { x: p.x, y: p.y, z: p.z },
      stats: this.stats,
      inventory: this.inventory,
      activeContract: this.contracts.active,
      fovEnabled: this.fov.enabled,
      rainEnabled: this.rain.enabled,
      world: this.world,
      defeatedEnemyIds: this.defeatedEnemyIds,
      openedTiles: this.openedTiles,
      bestiaryUnlocked: bestiaryState.unlocked,
      bestiaryProgress: bestiaryState.progress,
      worldSeed: this.world.seed,
      podStash: this.podStash,
      cyberware: this.cyberware,
      neuroBlockerTurns: this.neuroBlockerTurns,
      playerStatuses: this.playerStatuses,
    });
    this.saves.saveGame(snap);
    if (announce) {
      this.addLog(`Saved profile "${this.playerName}" (${this.world.levelNames[p.z]}).`, 'highlight');
      this.modals.renderSavesList();
    }
  }

  private applySaveSlot(slot: SaveSlotData, silent = false): void {
    this.resetWorld(slot.worldSeed ?? 2077);
    this.saves.applyOpenedTiles(this.world, slot.openedTiles ?? []);

    const deadSet = new Set(slot.defeatedEnemyIds ?? []);
    this.world.entities = this.world.entities.filter((e) => e.kind === 'player' || !deadSet.has(e.id));

    if (slot.worldItems) {
      this.world.items = slot.worldItems.map((wi) => ({
        x: wi.x,
        y: wi.y,
        z: wi.z,
        item: cloneItem(wi.item),
      }));
    }

    this.activeSaveId = slot.id;
    this.playerName = slot.playerName;
    this.archetypeId = slot.archetypeId;
    this.defeatedEnemyIds = [...(slot.defeatedEnemyIds ?? [])];
    this.openedTiles = new Set(slot.openedTiles ?? []);
    this.stats = { ...slot.stats };
    this.inventory = slot.inventory.map(cloneItem);
    this.podStash = (slot.podStash ?? []).map(cloneItem);
    this.cyberware = slot.cyberware ? { ...slot.cyberware } : {};
    this.sandevistanActiveTurns = 0;
    this.sandevistanCooldown = 0;
    this.adrenalineActiveTurns = 0;
    this.adrenalineUsedTonight = false;
    this.neuroBlockerTurns = slot.neuroBlockerTurns ?? 0;
    this.playerStatuses = slot.playerStatuses
      ? { ...slot.playerStatuses }
      : createEmptyPlayerStatuses();
    this.contracts.active = { ...slot.activeContract };
    this.fov.enabled = slot.fovEnabled ?? true;
    this.rain.enabled = slot.rainEnabled ?? true;
    this.bestiary.loadState(slot.bestiaryUnlocked ?? false, slot.bestiaryProgress);
    this.modals.syncBestiaryButton();
    this.isDead = this.stats.hp <= 0;
    this.targeting = null;
    this.combatVfx = [];

    const p = this.player;
    p.x = Math.max(0, Math.min(this.world.width - 1, slot.playerPos.x));
    p.y = Math.max(0, Math.min(this.world.height - 1, slot.playerPos.y));
    p.z = Math.max(0, Math.min(this.world.levels - 1, slot.playerPos.z));

    this.saves.setActiveSaveId(slot.id);
    this.currentDistrict = this.getDistrictAt(p.x, p.y);
    this.syncCyberwareEffects();
    this.fov.compute(this.world, p.x, p.y, p.z);
    this.renderStats();
    this.renderLevelPanel();
    this.renderInventory();

    if (!silent) {
      this.addLog(
        `Loaded runner "${slot.playerName}" (${PLAYER_ARCHETYPES[slot.archetypeId]?.name ?? slot.archetypeId}).`,
        'highlight'
      );
    } else {
      this.addLog(`Resumed runner "${slot.playerName}" at ${this.world.levelNames[p.z]}.`, 'info');
    }
  }

  private restartCurrentRun(): void {
    this.resetWorld(this.generateWorldSeed());
    const loadout = createStartingLoadout(this.archetypeId);

    this.defeatedEnemyIds = [];
    this.openedTiles.clear();
    this.stats = loadout.stats;
    this.inventory = loadout.inventory;
    this.podStash = [];
    this.cyberware = {};
    this.sandevistanActiveTurns = 0;
    this.sandevistanCooldown = 0;
    this.adrenalineActiveTurns = 0;
    this.adrenalineUsedTonight = false;
    this.neuroBlockerTurns = 0;
    this.playerStatuses = createEmptyPlayerStatuses();
    this.contracts = new ContractSystem(0);
    this.bestiary.reset();
    this.isDead = false;
    this.targeting = null;
    this.combatVfx = [];
    this.viewZOffset = 0;
    this.turnsSinceSave = 0;
    this.logs = [];

    const p = this.player;
    this.currentDistrict = this.getDistrictAt(p.x, p.y);
    this.fov.compute(this.world, p.x, p.y, p.z);
    this.persistCurrentSave(false);
    this.renderStats();
    this.renderLevelPanel();
    this.renderInventory();
    this.modals.syncBestiaryButton();
    this.modals.closeSaves();
    this.syncAmbience();
    this.audio.playUiToggle();
    this.addIntroLogs(
      `Run restarted for "${this.playerName}" (${PLAYER_ARCHETYPES[this.archetypeId].name}) · Sewer Seed #${this.world.seed}.`
    );
    this.modals.openIntro();
  }

  private startNewRunner(name: string, archetypeId: PlayerArchetypeId): void {
    const cleanName = name.trim() || 'Runner';
    this.resetWorld(this.generateWorldSeed());
    const loadout = createStartingLoadout(archetypeId);

    this.activeSaveId = `runner-${Date.now()}`;
    this.playerName = cleanName;
    this.archetypeId = archetypeId;
    this.defeatedEnemyIds = [];
    this.openedTiles.clear();
    this.stats = loadout.stats;
    this.inventory = loadout.inventory;
    this.podStash = [];
    this.cyberware = {};
    this.sandevistanActiveTurns = 0;
    this.sandevistanCooldown = 0;
    this.adrenalineActiveTurns = 0;
    this.adrenalineUsedTonight = false;
    this.neuroBlockerTurns = 0;
    this.playerStatuses = createEmptyPlayerStatuses();
    this.contracts = new ContractSystem(0);
    this.bestiary.reset();
    this.modals.syncBestiaryButton();
    this.isDead = false;
    this.targeting = null;
    this.combatVfx = [];
    this.logs = [];

    const p = this.player;
    this.currentDistrict = this.getDistrictAt(p.x, p.y);
    this.fov.compute(this.world, p.x, p.y, p.z);
    this.persistCurrentSave(false);
    this.renderStats();
    this.renderLevelPanel();
    this.renderInventory();
    this.modals.closeSaves();
    this.addIntroLogs(`Started new runner "${cleanName}" (${PLAYER_ARCHETYPES[archetypeId].name}).`);
    this.modals.openIntro();
  }

  private addIntroLogs(extraHighlight?: string): void {
    this.addLog(
      'You wake up in Pod 1F-05. The room is depressing, tiny and sterile — neon rain hums outside, and checkout is at 08:00.'
    );
    this.addLog(
      'Your credstick is nearly dry. Real meat is extinct in Neon City — only fresh sewer bio-sashimi pays fast Cryptos.'
    );
    this.addLog(
      'NEXT: Grab hotel gear (G, 1-9), take stairs (>/E) down to GF, drop into a street manhole (O) to hunt B2, and sell to Chef Goro.',
      'highlight'
    );
    if (extraHighlight) {
      this.addLog(extraHighlight, 'highlight');
    }
    this.addLog('Press ? anytime for your Wake-Up Briefing · P for Saves · F9/Ctrl+Shift+D for Dev Panel.', 'info');
  }

  // --- Dev Panel Actions ---

  private teleportTo(x: number, y: number, z: number, label?: string): void {
    const p = this.player;
    p.x = Math.max(0, Math.min(this.world.width - 1, Math.floor(x)));
    p.y = Math.max(0, Math.min(this.world.height - 1, Math.floor(y)));
    p.z = Math.max(0, Math.min(this.world.levels - 1, Math.floor(z)));
    this.currentDistrict = this.getDistrictAt(p.x, p.y);
    this.fov.compute(this.world, p.x, p.y, p.z);
    this.renderLevelPanel();
    this.modals.syncDevCoords();
    this.addLog(`DEV Teleport → ${label ?? `(${p.x}, ${p.y}, Z=${p.z})`}`, 'highlight');
  }

  private copySpawnUrl(): void {
    const p = this.player;
    const url = `${window.location.origin}${window.location.pathname}?x=${p.x}&y=${p.y}&z=${p.z}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    this.addLog(`Copied spawn URL: ${url}`, 'info');
  }

  private buildDevCheats(): DevCheatSpec[] {
    return createDevCheats({
      getStats: () => this.stats,
      getInventory: () => this.inventory,
      toggleGodMode: () => {
        this.godMode = !this.godMode;
        return this.godMode;
      },
      restoreFullHp: () => {
        this.isDead = false;
        this.playerStatuses = createEmptyPlayerStatuses();
        this.stats.hp = this.stats.maxHp;
        this.syncCyberwareEffects();
      },
      toggleFov: () => {
        this.fov.enabled = !this.fov.enabled;
        this.renderLevelPanel();
      },
      toggleRain: () => {
        this.rain.enabled = !this.rain.enabled;
        this.renderLevelPanel();
      },
      renderStats: () => this.renderStats(),
      renderInventory: () => this.renderInventory(),
      log: (t, tone) => this.addLog(t, tone),
    });
  }

  // --- Main Loop & HUD Sync ---

  private loop(timestamp: number): void {
    if (this.lastTime === 0) this.lastTime = timestamp;
    const dt = Math.min(0.1, (timestamp - this.lastTime) / 1000);
    this.lastTime = timestamp;
    this.elapsedSec += dt;

    this.traffic.update(this.world, this.player, dt);
    this.npcs.updateAmbient(this.world, this.traffic, dt);

    for (let i = this.combatVfx.length - 1; i >= 0; i--) {
      this.combatVfx[i].life -= dt;
      if (this.combatVfx[i].life <= 0) {
        this.combatVfx.splice(i, 1);
      }
    }

    const bounds = this.renderer.updateCamera(this.player.x, this.player.y, this.world);
    const vp = this.renderer.getViewportSize();
    this.rain.update(dt, vp.camX, vp.camY);
    const vz = this.effectiveViewZ;
    const fx = this.getCyberFx();
    this.hud.updateHudGlitches(dt, fx.humanityState, fx.neuroBlockerActive);
    this.syncAmbience();
    this.lighting.compute(this.world, this.elapsedSec, bounds, vz);
    this.renderer.render(
      this.world,
      this.lighting,
      this.fov,
      vz,
      this.hoverTile,
      this.elapsedSec,
      this.rain,
      fx.thermalRange,
      fx.humanityState === 'cyberpsycho' && !fx.neuroBlockerActive,
      this.targeting,
      this.combatVfx,
      this.turnCount,
      this.playerStatuses
    );

    if (this.hoverTile) {
      this.mouseviewTimer += dt;
      if (this.mouseviewTimer >= 0.1) {
        this.mouseviewTimer = 0;
        const info = this.renderer.inspectCell(
          this.world,
          this.lighting,
          this.fov,
          this.hoverTile.x,
          this.hoverTile.y,
          vz
        );
        this.hud.renderMouseview(info, fx.gourmetScanner, this.contracts.active, this.turnCount);
      }
    }

    requestAnimationFrame((ts) => this.loop(ts));
  }

  private addLog(text: string, tone: LogMessage['tone'] = 'normal'): void {
    const fx = this.getCyberFx();
    const display = text.startsWith('// ')
      ? text
      : glitchLogText(text, fx.humanityState, fx.neuroBlockerActive);
    this.logs.push({ text: display, tone });
    if (this.logs.length > 40) {
      this.logs.shift();
    }
    this.hud.renderLogs(this.logs);
  }

  private renderStats(): void {
    this.hud.renderStats(
      this.playerName,
      this.archetypeId,
      this.stats,
      this.inventory,
      this.getCyberFx(),
      {
        activeTurns: this.sandevistanActiveTurns,
        cooldown: this.sandevistanCooldown,
      },
      this.neuroBlockerTurns,
      this.playerStatuses
    );
  }

  private syncAmbience(): void {
    const p = this.player;
    const tile = this.world.tiles[p.z]?.[p.y]?.[p.x];
    this.audio.updateAmbience(p.z, tile?.indoor ?? false, this.rain.enabled);
  }

  private renderLevelPanel(): void {
    const p = this.player;
    const vz = this.effectiveViewZ;
    this.hud.renderLevelPanel({
      floorName: this.world.levelNames[p.z],
      z: p.z,
      viewZ: vz,
      viewFloorName: this.world.levelNames[vz],
      viewZOffset: this.viewZOffset,
      district: this.currentDistrict,
      x: p.x,
      y: p.y,
      fovEnabled: this.fov.enabled,
      rainEnabled: this.rain.enabled,
      audioEnabled: this.audio.enabled,
      activeContract: this.contracts.active,
    });
  }

  private renderInventory(): void {
    this.hud.renderInventory(
      this.inventory,
      (idx) => this.handleUseSlot(idx),
      (idx) => this.handleDropSlot(idx)
    );
  }
}
