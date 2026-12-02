import { describe, expect, it } from 'vitest';
import { createItem } from '../src/data/items';
import { spawnNpc } from '../src/data/npcs';
import { FovSystem } from '../src/fov';
import { addItemToInventory, useOrEquipInventorySlot } from '../src/systems/inventorySystem';
import { NpcSystem } from '../src/systems/npcSystem';
import { createMeatItem } from '../src/systems/sashimiSystem';
import { buyShopOffer, RIPPERDOC_TACTICAL_OFFERS } from '../src/systems/shopSystem';
import { executeTacticalAction, traceLineOfFire } from '../src/systems/tacticalSystem';
import { TrafficSystem } from '../src/systems/trafficSystem';
import { Entity, Item, PlayerStats, Tile, WorldData } from '../src/types';

function makeTestWorld(width = 16, height = 16): { world: WorldData; player: Entity } {
  const floor = (): Tile => ({
    kind: 'floor',
    glyph: '.',
    fg: { r: 100, g: 100, b: 100 },
    walkable: true,
    blocksLight: false,
    name: 'Floor',
    description: 'Test floor',
    indoor: true,
  });

  const tiles: Tile[][][] = [
    Array.from({ length: height }, () => Array.from({ length: width }, () => floor())),
  ];

  const player: Entity = {
    id: 'player',
    name: 'Player',
    description: 'You',
    glyph: '@',
    fg: { r: 255, g: 255, b: 255 },
    x: 2,
    y: 5,
    z: 0,
    kind: 'player',
  };

  const world: WorldData = {
    seed: 1,
    width,
    height,
    levels: 1,
    levelNames: ['Test'],
    districts: [],
    tiles,
    lights: [],
    entities: [player],
    vehicles: [],
    items: [],
  };

  return { world, player };
}

function makeStats(): PlayerStats {
  return {
    hp: 100,
    maxHp: 100,
    baseAttack: 10,
    baseDefense: 5,
    attack: 10,
    defense: 5,
    cryptos: 200,
    reputation: 0,
    deliveries: 0,
  };
}

describe('Tactical Tools & Ranged Combat', () => {
  it('traces clear line of fire and detects solid wall obstacles', () => {
    const { world } = makeTestWorld();
    const clear = traceLineOfFire(world, 0, 2, 5, 7, 5);
    expect(clear.blocked).toBe(false);
    expect(clear.cells).toHaveLength(5);

    world.tiles[0][5][4] = {
      kind: 'wall',
      glyph: '#',
      fg: { r: 120, g: 120, b: 120 },
      walkable: false,
      blocksLight: true,
      name: 'Wall',
      description: 'Solid wall',
      indoor: true,
    };
    const blocked = traceLineOfFire(world, 0, 2, 5, 7, 5);
    expect(blocked.blocked).toBe(true);
  });

  it('EMP Grenade heavily stuns & damages cybernetic enemies vs organics and consumes charges', () => {
    const { world, player } = makeTestWorld();
    const drone = spawnNpc('rogue_drone', 6, 5, 0);
    const rat = spawnNpc('chrome_rat', 7, 5, 0);
    world.entities.push(drone, rat);

    const emp = createItem('emp_grenade');
    const inv: Item[] = [emp];
    const logs: string[] = [];

    const res = executeTacticalAction(world, player, inv, 0, 6, 5, (t) => logs.push(t));
    expect(res.executed).toBe(true);
    expect(res.blastSfx).toBe('emp');
    expect(emp.charges).toBe(1);
    expect(drone.stunnedTurns).toBe(5);
    expect(drone.hp).toBe((drone.maxHp ?? 28) - 16);
    expect(rat.stunnedTurns).toBe(2);
    expect(rat.hp).toBe((rat.maxHp ?? 16) - 6);

    // Second throw consumes final charge and removes item from inventory
    executeTacticalAction(world, player, inv, 0, 6, 5, (t) => logs.push(t));
    expect(inv).toHaveLength(0);
  });

  it('Flashbang blinds hostiles so they do not attack the player', () => {
    const { world, player } = makeTestWorld();
    const punk = spawnNpc('street_punk', 3, 5, 0);
    world.entities.push(punk);

    const flash = createItem('flashbang');
    const inv: Item[] = [flash];
    executeTacticalAction(world, player, inv, 0, 3, 5, () => {});
    expect(punk.blindedTurns).toBe(4);

    const fov = new FovSystem(world);
    fov.compute(world, player.x, player.y, 0);
    const npcSys = new NpcSystem();
    const traffic = new TrafficSystem();
    const stats = makeStats();

    npcSys.runEnemyTurn(world, player, stats, fov, traffic, () => {}, () => {});
    expect(stats.hp).toBe(100);
    expect(punk.blindedTurns).toBe(3);
  });

  it('Cryo-Capsule freezes enemies, slows carried meat decay, and produces cryo-chilled meat on harvest', () => {
    const { world, player } = makeTestWorld();
    const gator = spawnNpc('bloat_gator', 4, 5, 0);
    gator.hp = 12;
    world.entities.push(gator);

    const carriedMeat = createMeatItem(spawnNpc('chrome_rat', 0, 0, 0), 'clean')!;
    const initialDecay = carriedMeat.decayPerTurn!;
    const cryo = createItem('cryo_capsule');
    const inv: Item[] = [cryo, carriedMeat];

    // Detonate near both player (2,5) and gator (4,5) -> target (3,5), radius 2
    executeTacticalAction(world, player, inv, 0, 3, 5, () => {});
    expect(gator.frozenTurns).toBe(4);
    expect(carriedMeat.cryoChilled).toBe(true);
    expect(carriedMeat.decayPerTurn!).toBeLessThan(initialDecay);

    // Frozen enemy skips its turn
    const fov = new FovSystem(world);
    fov.compute(world, player.x, player.y, 0);
    const npcSys = new NpcSystem();
    const stats = makeStats();
    const gatorStartX = gator.x;
    npcSys.runEnemyTurn(world, player, stats, fov, new TrafficSystem(), () => {}, () => {});
    expect(gator.x).toBe(gatorStartX);
    expect(gator.frozenTurns).toBe(3);

    // Melee killing the frozen creature drops Cryo-Chilled Clean Cut meat
    const blade = createItem('monowire_blade');
    stats.attack = 30;
    const killedId = npcSys.attackEnemy(world, gator, stats, () => {}, blade);
    expect(killedId).toBe(gator.id);
    const dropped = world.items.find((wi) => wi.item.category === 'meat')?.item;
    expect(dropped).toBeDefined();
    expect(dropped?.cutQuality).toBe('clean');
    expect(dropped?.cryoChilled).toBe(true);
  });

  it('Taser Pistol & Harpoon Net-Gun apply stun/net, consume ammo, and enforce Mangled Cut on ranged kills', () => {
    const { world, player } = makeTestWorld();
    const rat = spawnNpc('chrome_rat', 6, 5, 0);
    rat.hp = 5;
    const gator = spawnNpc('bloat_gator', 7, 5, 0);
    world.entities.push(rat, gator);

    const taser = createItem('taser_pistol');
    const harpoon = createItem('harpoon_net');
    const inv: Item[] = [taser, harpoon];

    // Kill rat at range with Taser Pistol -> Mangled Cut trade-off
    const r1 = executeTacticalAction(world, player, inv, 0, 6, 5, () => {});
    expect(r1.executed).toBe(true);
    expect(r1.rangedSfx).toBe('taser');
    expect(r1.killedEnemies).toHaveLength(1);
    expect(r1.killedEnemies[0].cutQuality).toBe('mangled');
    expect(taser.ammo).toBe(5);
    const ratMeat = world.items.find((wi) => wi.item.category === 'meat')?.item;
    expect(ratMeat?.cutQuality).toBe('mangled');

    // Hit gator with Harpoon Net-Gun -> Netted 4t, cannot move
    const r2 = executeTacticalAction(world, player, inv, 1, 7, 5, () => {});
    expect(r2.executed).toBe(true);
    expect(r2.rangedSfx).toBe('harpoon');
    expect(harpoon.ammo).toBe(3);
    expect(gator.nettedTurns).toBe(4);

    const fov = new FovSystem(world);
    fov.compute(world, player.x, player.y, 0);
    const npcSys = new NpcSystem();
    npcSys.runEnemyTurn(world, player, makeStats(), fov, new TrafficSystem(), () => {}, () => {});
    expect(gator.x).toBe(7); // Immobilized!
    expect(gator.nettedTurns).toBe(3);
  });

  it('stacks tactical tools, reloads ranged weapons via Ammo Cell, and buys from Tactical shop tab', () => {
    const inv: Item[] = [];
    const stats = makeStats();

    const empOffer = RIPPERDOC_TACTICAL_OFFERS.find((o) => o.templateId === 'emp_grenade')!;
    expect(buyShopOffer(empOffer, inv, stats, () => {})).toBe(true);
    expect(inv).toHaveLength(1);
    expect(inv[0].charges).toBe(2);

    // Buying a second EMP Grenade stacks onto the first slot instead of taking slot 2
    expect(buyShopOffer(empOffer, inv, stats, () => {})).toBe(true);
    expect(inv).toHaveLength(1);
    expect(inv[0].charges).toBe(4);

    // Taser Pistol + Ammo Cell reload
    const taser = createItem('taser_pistol', { ammo: 1 });
    addItemToInventory(taser, inv, () => {});
    const cell = createItem('ammo_cell');
    addItemToInventory(cell, inv, () => {});

    const cellIdx = inv.indexOf(cell);
    const useRes = useOrEquipInventorySlot(cellIdx, inv, stats, () => {});
    expect(useRes.inventoryChanged).toBe(true);
    expect(taser.ammo).toBe(5);
    expect(inv.includes(cell)).toBe(false);
  });
});
