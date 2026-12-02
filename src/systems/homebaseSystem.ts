import { Item, LogFn, PlayerStats, WorldData } from '../types';
import { createWorld, PLAYER_START_Z } from '../world';
import { MAX_INVENTORY_SLOTS, recomputePlayerStats } from './inventorySystem';

export const MAX_STASH_SLOTS = 12;

/** Coordinates of the player's personal Capsule Pod 1F-05 sleeping pad */
export const PLAYER_POD_BED = { x: 10, y: 22, z: PLAYER_START_Z };

export function hasCapsuleKeycard(inventory: Item[]): boolean {
  return inventory.some((item) => item.category === 'keycard' || item.name === 'Capsule Keycard');
}

export function isAtPlayerPodBed(x: number, y: number, z: number): boolean {
  return x === PLAYER_POD_BED.x && y === PLAYER_POD_BED.y && z === PLAYER_POD_BED.z;
}

/**
 * Repopulates all hostile entities in the world from a fresh snapshot of the same world seed,
 * leaving friendly NPCs, the player, opened doors, and ground items untouched.
 */
export function respawnWorldHostiles(world: WorldData): number {
  const fresh = createWorld(world.seed);
  const freshHostiles = fresh.entities.filter((e) => e.hostile);

  // Keep player + all non-hostile NPCs
  world.entities = world.entities.filter((e) => !e.hostile);
  for (const enemy of freshHostiles) {
    world.entities.push(enemy);
  }
  return freshHostiles.length;
}

/**
 * Sleeps in Capsule Pod 1F-05: requires the Capsule Keycard, heals to full HP,
 * and triggers an overnight hostile respawn across the megacity and sewers.
 */
export function sleepInPlayerPod(
  world: WorldData,
  inventory: Item[],
  stats: PlayerStats,
  log: LogFn
): boolean {
  if (!hasCapsuleKeycard(inventory)) {
    log('Access denied — you need your Capsule Keycard (1F-05) to activate the sleeping pod.', 'danger');
    return false;
  }

  stats.hp = stats.maxHp;
  const respawned = respawnWorldHostiles(world);
  log(
    `You sleep deeply in Pod 1F-05. HP restored (${stats.hp}/${stats.maxHp}) — ${respawned} hostiles & sewer creatures respawned overnight!`,
    'highlight'
  );
  return true;
}

/**
 * Deposits a weapon from player inventory into the Pod 1F-05 Weapon Stash.
 * Unequips the weapon automatically if currently equipped.
 */
export function depositWeaponToStash(
  inventoryIdx: number,
  inventory: Item[],
  stash: Item[],
  stats: PlayerStats,
  log: LogFn
): boolean {
  const item = inventory[inventoryIdx];
  if (!item) return false;
  if (item.category !== 'weapon') {
    log(`Only weapons can be stored in the Pod 1F-05 Weapon Stash (${item.name} is not a weapon).`, 'danger');
    return false;
  }
  if (stash.length >= MAX_STASH_SLOTS) {
    log(`Weapon Stash is full (max ${MAX_STASH_SLOTS} weapons). Withdraw one first.`, 'danger');
    return false;
  }

  inventory.splice(inventoryIdx, 1);
  if (item.equipped) {
    item.equipped = false;
    recomputePlayerStats(stats, inventory);
  }
  stash.push(item);
  log(`Stored ${item.name} in Pod 1F-05 Weapon Stash.`, 'info');
  return true;
}

/**
 * Withdraws a weapon from the Pod 1F-05 Weapon Stash back into player inventory.
 */
export function withdrawWeaponFromStash(
  stashIdx: number,
  inventory: Item[],
  stash: Item[],
  log: LogFn
): boolean {
  const item = stash[stashIdx];
  if (!item) return false;
  if (inventory.length >= MAX_INVENTORY_SLOTS) {
    log(`Your inventory is full (max ${MAX_INVENTORY_SLOTS} items). Drop something first.`, 'danger');
    return false;
  }

  stash.splice(stashIdx, 1);
  inventory.push(item);
  log(`Withdrew ${item.name} from Pod 1F-05 Weapon Stash.`, 'highlight');
  return true;
}
