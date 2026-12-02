import { Entity, Item, LogFn, PlayerStats, WorldData } from '../types';
import { calculateMeatValue, CUT_QUALITY_META, getFreshnessGrade } from './sashimiSystem';

export const MAX_INVENTORY_SLOTS = 9;

export function cloneItem(item: Item): Item {
  return { ...item, fg: { ...item.fg } };
}

export interface InventoryChangeResult {
  statsChanged: boolean;
  inventoryChanged: boolean;
}

export function getEquippedWeapon(inventory: Item[]): Item | undefined {
  return inventory.find((it) => it.category === 'weapon' && it.equipped);
}

export function recomputePlayerStats(stats: PlayerStats, inventory: Item[]): void {
  let atk = stats.baseAttack;
  let def = stats.baseDefense;
  for (const item of inventory) {
    if (item.equipped) {
      if (item.attackBonus) atk += item.attackBonus;
      if (item.defenseBonus) def += item.defenseBonus;
    }
  }
  stats.attack = atk;
  stats.defense = def;
}

export function pickupGroundItem(
  world: WorldData,
  player: Entity,
  inventory: Item[],
  stats: PlayerStats,
  log: LogFn
): InventoryChangeResult {
  const idx = world.items.findIndex((it) => it.z === player.z && it.x === player.x && it.y === player.y);
  if (idx === -1) {
    log('There is nothing here to pick up.');
    return { statsChanged: false, inventoryChanged: false };
  }

  const found = world.items[idx];
  world.items.splice(idx, 1);

  if (found.item.category === 'currency' && found.item.cryptoValue) {
    stats.cryptos += found.item.cryptoValue;
    log(`Picked up ${found.item.name}. (+${found.item.cryptoValue} Cryptos)`, 'highlight');
    return { statsChanged: true, inventoryChanged: false };
  }

  if (inventory.length >= MAX_INVENTORY_SLOTS) {
    world.items.push(found);
    log(`Your inventory is full (max ${MAX_INVENTORY_SLOTS} items). Drop something first.`, 'highlight');
    return { statsChanged: false, inventoryChanged: false };
  }

  inventory.push(found.item);
  log(`Picked up ${found.item.name}.`, 'highlight');
  return { statsChanged: false, inventoryChanged: true };
}

export function useOrEquipInventorySlot(
  slotIdx: number,
  inventory: Item[],
  stats: PlayerStats,
  log: LogFn
): InventoryChangeResult {
  const item = inventory[slotIdx];
  if (!item) return { statsChanged: false, inventoryChanged: false };

  if (item.category === 'consumable' && item.healHp) {
    const before = stats.hp;
    stats.hp = Math.min(stats.maxHp, stats.hp + item.healHp);
    const gained = stats.hp - before;
    inventory.splice(slotIdx, 1);
    if (gained > 0) {
      log(`Used ${item.name} (+${gained} HP).`, 'highlight');
    } else {
      log(`Used ${item.name}. You were already at full HP.`, 'info');
    }
    return { statsChanged: true, inventoryChanged: true };
  }

  if (item.category === 'weapon' || item.category === 'armor') {
    if (item.equipped) {
      item.equipped = false;
      log(`Unequipped ${item.name}.`, 'info');
    } else {
      for (const other of inventory) {
        if (other.category === item.category && other.equipped) {
          other.equipped = false;
        }
      }
      item.equipped = true;
      log(`Equipped ${item.name}.`, 'highlight');
    }
    recomputePlayerStats(stats, inventory);
    return { statsChanged: true, inventoryChanged: true };
  }

  if (item.category === 'meat') {
    const fresh = Math.round(item.freshness ?? 0);
    const grade = getFreshnessGrade(fresh);
    const cutLabel = CUT_QUALITY_META[item.cutQuality ?? 'standard'].label;
    const val = calculateMeatValue(item);
    log(
      `${item.name} — ${fresh}% ${grade.label} · ${cutLabel} · Est. ${val > 0 ? `${val}₵` : 'Spoiled (0₵)'}.`,
      val > 0 ? 'info' : 'danger'
    );
    return { statsChanged: false, inventoryChanged: false };
  }

  log(`${item.name}: ${item.description}`, 'info');
  return { statsChanged: false, inventoryChanged: false };
}

export function dropInventorySlot(
  slotIdx: number,
  world: WorldData,
  player: Entity,
  inventory: Item[],
  stats: PlayerStats,
  log: LogFn
): InventoryChangeResult {
  const item = inventory[slotIdx];
  if (!item) return { statsChanged: false, inventoryChanged: false };

  item.equipped = false;
  inventory.splice(slotIdx, 1);
  world.items.push({ item, x: player.x, y: player.y, z: player.z });
  recomputePlayerStats(stats, inventory);
  log(`Dropped ${item.name}.`, 'info');
  if (item.category === 'meat') {
    log('Nearby underground creatures may be lured by the dropped meat!', 'info');
  }
  return { statsChanged: true, inventoryChanged: true };
}
