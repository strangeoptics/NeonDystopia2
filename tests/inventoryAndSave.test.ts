import { describe, expect, it } from 'vitest';
import { createItem, spawnCredchip } from '../src/data/items';
import {
  dropInventorySlot,
  getEquippedWeapon,
  pickupGroundItem,
  recomputePlayerStats,
  useOrEquipInventorySlot,
} from '../src/systems/inventorySystem';
import { NpcSystem } from '../src/systems/npcSystem';
import { parseUrlSpawn, SaveSystem } from '../src/systems/saveSystem';
import { Entity, Item, PlayerStats, WorldData } from '../src/types';
import { createWorld } from '../src/world';
import { emptyTile, makeTile, openTile } from '../src/world/tiles';

const noopLog = () => {};

function makeMinimalWorld(): WorldData {
  const tiles = [
    Array.from({ length: 4 }, () => Array.from({ length: 4 }, () => emptyTile())),
  ];
  tiles[0][1][1] = makeTile('door_closed', '+', { r: 200, g: 200, b: 200 }, false, true, 'Door', 'Closed door', true);
  tiles[0][2][2] = makeTile('hatch_closed', '+', { r: 180, g: 180, b: 180 }, false, true, 'Hatch', 'Closed hatch', true);

  return {
    width: 4,
    height: 4,
    levels: 1,
    levelNames: ['Test'],
    districts: [],
    tiles,
    lights: [],
    entities: [],
    vehicles: [],
    items: [],
  };
}

function makePlayer(): Entity {
  return {
    id: 'player',
    name: 'Vex',
    description: 'Player',
    glyph: '@',
    fg: { r: 255, g: 255, b: 255 },
    x: 1,
    y: 1,
    z: 0,
    kind: 'player',
  };
}

function makeStats(): PlayerStats {
  return {
    hp: 60,
    maxHp: 100,
    baseAttack: 10,
    baseDefense: 5,
    attack: 10,
    defense: 5,
    cryptos: 0,
    reputation: 0,
    deliveries: 0,
  };
}

describe('inventorySystem', () => {
  it('picks up currency directly into cryptos and items into inventory', () => {
    const world = makeMinimalWorld();
    const player = makePlayer();
    const stats = makeStats();
    const inventory: Item[] = [];

    world.items.push(spawnCredchip(25, 1, 1, 0));
    const res1 = pickupGroundItem(world, player, inventory, stats, noopLog);
    expect(res1.statsChanged).toBe(true);
    expect(stats.cryptos).toBe(25);
    expect(inventory.length).toBe(0);

    world.items.push({ x: 1, y: 1, z: 0, item: createItem('monowire_blade') });
    const res2 = pickupGroundItem(world, player, inventory, stats, noopLog);
    expect(res2.inventoryChanged).toBe(true);
    expect(inventory.length).toBe(1);
  });

  it('equips weapons, updates stats, consumes stims, and drops items', () => {
    const world = makeMinimalWorld();
    const player = makePlayer();
    const stats = makeStats();
    const blade = createItem('monowire_blade');
    const stim = createItem('synth_stim');
    const inventory: Item[] = [blade, stim];

    useOrEquipInventorySlot(0, inventory, stats, noopLog);
    expect(blade.equipped).toBe(true);
    expect(getEquippedWeapon(inventory)).toBe(blade);
    expect(stats.attack).toBe(10 + (blade.attackBonus ?? 0));

    useOrEquipInventorySlot(1, inventory, stats, noopLog);
    expect(stats.hp).toBeGreaterThan(60);
    expect(inventory.length).toBe(1);

    dropInventorySlot(0, world, player, inventory, stats, noopLog);
    expect(inventory.length).toBe(0);
    expect(world.items.length).toBe(1);
    recomputePlayerStats(stats, inventory);
    expect(stats.attack).toBe(10);
  });
});

describe('openTile & SaveSystem', () => {
  it('opens closed doors and hatches cleanly', () => {
    const world = makeMinimalWorld();
    expect(openTile(world.tiles[0][1][1])).toBe('door');
    expect(world.tiles[0][1][1].kind).toBe('door_open');
    expect(world.tiles[0][1][1].walkable).toBe(true);
    expect(world.tiles[0][1][1].blocksLight).toBe(false);

    expect(openTile(world.tiles[0][2][2])).toBe('hatch');
    expect(world.tiles[0][2][2].kind).toBe('hatch_open');
    expect(openTile(world.tiles[0][2][2])).toBeNull();
  });

  it('applies openedTiles keys via SaveSystem', () => {
    const world = makeMinimalWorld();
    const saves = new SaveSystem();
    saves.applyOpenedTiles(world, ['0,1,1', '0,2,2']);
    expect(world.tiles[0][1][1].kind).toBe('door_open');
    expect(world.tiles[0][2][2].kind).toBe('hatch_open');
  });

  it('parses URL spawn coordinates, floor aliases, and presets', () => {
    expect(parseUrlSpawn('?x=12&y=34&z=B4', 108, 64, 8)).toEqual({ x: 12, y: 34, z: 0 });
    expect(parseUrlSpawn('?z=3F', 108, 64, 8)).toEqual({ z: 7 });
    const spot = parseUrlSpawn('?spot=gutter_cart', 108, 64, 8);
    expect(spot?.label).toBe('Gutter-Cart (GF)');
    expect(spot?.z).toBe(4);
    expect(parseUrlSpawn('', 108, 64, 8)).toBeNull();
  });

  it('produces deterministic entity IDs across createWorld() reloads', () => {
    const w1 = createWorld();
    const w2 = createWorld();
    const ids1 = w1.entities.map((e) => e.id);
    const ids2 = w2.entities.map((e) => e.id);
    expect(ids1).toEqual(ids2);
    expect(new Set(ids1).size).toBe(ids1.length);
  });

  it('tracks dialogue progression independently per NPC', () => {
    const npcs = new NpcSystem();
    const npcA: Entity = { ...makePlayer(), id: 'npc-a', kind: 'citizen', dialogue: ['A1', 'A2'] };
    const npcB: Entity = { ...makePlayer(), id: 'npc-b', kind: 'citizen', dialogue: ['B1', 'B2'] };
    const spoken: string[] = [];
    npcs.talkToNpc(npcA, (t) => spoken.push(t));
    npcs.talkToNpc(npcB, (t) => spoken.push(t));
    npcs.talkToNpc(npcA, (t) => spoken.push(t));
    expect(spoken).toEqual(['A1', 'B1', 'A2']);
  });
});
