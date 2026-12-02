import { createItem, ItemTemplateId } from '../data/items';
import {
  BestiaryProgressRecord,
  ContractSpec,
  InstalledCyberware,
  Item,
  PlayerArchetype,
  PlayerArchetypeId,
  PlayerStats,
  PlayerStatusState,
  SaveSlotData,
  WorldData,
} from '../types';
import { openTile } from '../world/tiles';
import { cloneItem, recomputePlayerStats } from './inventorySystem';

const STORAGE_KEY = 'neondystopia_saves_v1';
const ACTIVE_ID_KEY = 'neondystopia_active_save_v1';

export const PLAYER_ARCHETYPES: Record<PlayerArchetypeId, PlayerArchetype> = {
  gutter_runner: {
    id: 'gutter_runner',
    name: 'Gutter Runner',
    description: 'Balanced street drifter starting with basic stats and 5 Cryptos.',
    hp: 100,
    baseAttack: 10,
    baseDefense: 5,
    cryptos: 5,
    startingItems: ['hotel_keycard'],
  },
  chrome_butcher: {
    id: 'chrome_butcher',
    name: 'Chrome Butcher',
    description: 'Blade specialist starting with a Monowire Blade (Clean Cut +5 ATK).',
    hp: 95,
    baseAttack: 12,
    baseDefense: 4,
    cryptos: 10,
    startingItems: ['hotel_keycard', 'monowire_blade'],
  },
  cryo_courier: {
    id: 'cryo_courier',
    name: 'Cryo Courier',
    description: 'Freshness specialist starting with an Insulated Cooler Bag (-50% decay) & Stim.',
    hp: 90,
    baseAttack: 9,
    baseDefense: 5,
    cryptos: 15,
    startingItems: ['hotel_keycard', 'insulated_cooler', 'synth_stim'],
  },
  street_tank: {
    id: 'street_tank',
    name: 'Street Tank',
    description: 'Heavy bruiser with 125 HP and a Neon Trenchcoat (+2 DEF).',
    hp: 125,
    baseAttack: 9,
    baseDefense: 8,
    cryptos: 5,
    startingItems: ['hotel_keycard', 'neon_trenchcoat'],
  },
};

export function createStartingLoadout(archetypeId: PlayerArchetypeId): { stats: PlayerStats; inventory: Item[] } {
  const arch = PLAYER_ARCHETYPES[archetypeId] ?? PLAYER_ARCHETYPES.gutter_runner;
  const inventory: Item[] = arch.startingItems.map((tpl) => {
    const it = createItem(tpl as ItemTemplateId);
    if (it.category === 'weapon' || it.category === 'armor') {
      it.equipped = true;
    }
    return it;
  });

  const stats: PlayerStats = {
    hp: arch.hp,
    maxHp: arch.hp,
    baseAttack: arch.baseAttack,
    baseDefense: arch.baseDefense,
    attack: arch.baseAttack,
    defense: arch.baseDefense,
    cryptos: arch.cryptos,
    reputation: 0,
    deliveries: 0,
  };
  recomputePlayerStats(stats, inventory);

  return { stats, inventory };
}

export interface SaveSnapshotInput {
  id: string;
  playerName: string;
  archetypeId: PlayerArchetypeId;
  playerPos: { x: number; y: number; z: number };
  stats: PlayerStats;
  inventory: Item[];
  activeContract: ContractSpec;
  fovEnabled: boolean;
  rainEnabled: boolean;
  world: WorldData;
  defeatedEnemyIds: string[];
  openedTiles?: Iterable<string>;
  bestiaryUnlocked?: boolean;
  bestiaryProgress?: Record<string, BestiaryProgressRecord>;
  worldSeed?: number;
  podStash?: Item[];
  cyberware?: InstalledCyberware;
  neuroBlockerTurns?: number;
  playerStatuses?: PlayerStatusState;
}

export class SaveSystem {
  public listSaves(): SaveSlotData[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as SaveSlotData[];
      return Array.isArray(parsed) ? parsed.sort((a, b) => b.savedAt - a.savedAt) : [];
    } catch {
      return [];
    }
  }

  public getActiveSaveId(): string | null {
    try {
      return localStorage.getItem(ACTIVE_ID_KEY);
    } catch {
      return null;
    }
  }

  public setActiveSaveId(id: string): void {
    try {
      localStorage.setItem(ACTIVE_ID_KEY, id);
    } catch {
      // Ignore storage quota errors
    }
  }

  public getSave(id: string): SaveSlotData | undefined {
    return this.listSaves().find((s) => s.id === id);
  }

  public saveGame(slot: SaveSlotData): void {
    const all = this.listSaves().filter((s) => s.id !== slot.id);
    all.unshift({ ...slot, savedAt: Date.now() });
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
      localStorage.setItem(ACTIVE_ID_KEY, slot.id);
    } catch {
      // Ignore storage quota errors
    }
  }

  public deleteSave(id: string): void {
    const remaining = this.listSaves().filter((s) => s.id !== id);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(remaining));
      if (this.getActiveSaveId() === id) {
        if (remaining.length > 0) {
          localStorage.setItem(ACTIVE_ID_KEY, remaining[0].id);
        } else {
          localStorage.removeItem(ACTIVE_ID_KEY);
        }
      }
    } catch {
      // Ignore storage errors
    }
  }

  public collectOpenedTiles(world: WorldData): string[] {
    const opened: string[] = [];
    for (let z = 0; z < world.levels; z++) {
      for (let y = 0; y < world.height; y++) {
        for (let x = 0; x < world.width; x++) {
          const k = world.tiles[z][y][x].kind;
          if (k === 'door_open' || k === 'hatch_open') {
            opened.push(`${z},${x},${y}`);
          }
        }
      }
    }
    return opened;
  }

  public applyOpenedTiles(world: WorldData, openedTiles: string[]): void {
    for (const key of openedTiles) {
      const [zStr, xStr, yStr] = key.split(',');
      const z = Number(zStr);
      const x = Number(xStr);
      const y = Number(yStr);
      const tile = world.tiles[z]?.[y]?.[x];
      if (tile) openTile(tile);
    }
  }

  public createNewSlotSnapshot(input: SaveSnapshotInput): SaveSlotData {
    return {
      id: input.id,
      playerName: input.playerName,
      archetypeId: input.archetypeId,
      savedAt: Date.now(),
      playerPos: { ...input.playerPos },
      stats: { ...input.stats },
      inventory: input.inventory.map(cloneItem),
      activeContract: { ...input.activeContract },
      fovEnabled: input.fovEnabled,
      rainEnabled: input.rainEnabled,
      openedTiles: input.openedTiles ? Array.from(input.openedTiles) : this.collectOpenedTiles(input.world),
      defeatedEnemyIds: [...input.defeatedEnemyIds],
      worldItems: input.world.items.map((wi) => ({
        x: wi.x,
        y: wi.y,
        z: wi.z,
        item: cloneItem(wi.item),
      })),
      bestiaryUnlocked: input.bestiaryUnlocked ?? false,
      bestiaryProgress: input.bestiaryProgress ?? {},
      worldSeed: input.worldSeed ?? input.world.seed,
      podStash: (input.podStash ?? []).map(cloneItem),
      cyberware: input.cyberware ? { ...input.cyberware } : {},
      neuroBlockerTurns: input.neuroBlockerTurns ?? 0,
      playerStatuses: input.playerStatuses ? { ...input.playerStatuses } : { acidTurns: 0, shockTurns: 0, burnTurns: 0 },
    };
  }
}

/**
 * Parses optional URL spawn parameters:
 *   ?x=19&y=45&z=4
 *   ?x=50&y=36&z=B4   (aliases: B4, B3, B2, B1, GF, 1F, 2F, 3F)
 *   ?spot=gutter_cart | ramen | ripperdoc | kuro_neko | omakase | metro | b2 | b3 | b4
 */
export const TELEPORT_PRESETS: Record<string, { label: string; x: number; y: number; z: number }> = {
  capsule: { label: 'Capsule 1F', x: 13, y: 22, z: 5 },
  gutter_cart: { label: 'Gutter-Cart (GF)', x: 18, y: 45, z: 4 },
  ramen: { label: 'Neon-Ramen (GF)', x: 43, y: 4, z: 4 },
  ripperdoc: { label: 'Ripperdoc (1F)', x: 44, y: 16, z: 5 },
  kuro_neko: { label: 'Kuro-Neko (1F)', x: 60, y: 13, z: 5 },
  omakase: { label: 'Apex Omakase (3F)', x: 76, y: 8, z: 7 },
  metro: { label: 'B1 Metro', x: 42, y: 27, z: 3 },
  b2: { label: 'B2 Sewers', x: 16, y: 29, z: 2 },
  b3: { label: 'B3 Abyssal Sump', x: 50, y: 36, z: 1 },
  b4: { label: 'B4 Bio-Reactor', x: 50, y: 36, z: 0 },
};

const FLOOR_ALIAS: Record<string, number> = {
  B4: 0,
  B3: 1,
  B2: 2,
  B1: 3,
  GF: 4,
  '1F': 5,
  '2F': 6,
  '3F': 7,
};

export function parseUrlSpawn(
  search: string,
  worldWidth: number,
  worldHeight: number,
  worldLevels: number
): { x?: number; y?: number; z?: number; label?: string } | null {
  const params = new URLSearchParams(search);

  const spot = params.get('spot')?.toLowerCase();
  if (spot && TELEPORT_PRESETS[spot]) {
    const preset = TELEPORT_PRESETS[spot];
    return { x: preset.x, y: preset.y, z: preset.z, label: preset.label };
  }

  const rawX = params.get('x');
  const rawY = params.get('y');
  const rawZ = params.get('z');
  if (rawX === null && rawY === null && rawZ === null) {
    return null;
  }

  const result: { x?: number; y?: number; z?: number } = {};
  if (rawX !== null && !Number.isNaN(Number(rawX))) {
    result.x = Math.max(0, Math.min(worldWidth - 1, Math.floor(Number(rawX))));
  }
  if (rawY !== null && !Number.isNaN(Number(rawY))) {
    result.y = Math.max(0, Math.min(worldHeight - 1, Math.floor(Number(rawY))));
  }
  if (rawZ !== null) {
    const upper = rawZ.toUpperCase();
    if (upper in FLOOR_ALIAS) {
      result.z = FLOOR_ALIAS[upper];
    } else if (!Number.isNaN(Number(rawZ))) {
      result.z = Math.max(0, Math.min(worldLevels - 1, Math.floor(Number(rawZ))));
    }
  }
  return result;
}
