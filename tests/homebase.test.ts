import { describe, expect, it } from 'vitest';
import { createItem } from '../src/data/items';
import {
  depositWeaponToStash,
  hasCapsuleKeycard,
  isAtPlayerPodBed,
  PLAYER_POD_BED,
  sleepInPlayerPod,
  withdrawWeaponFromStash,
} from '../src/systems/homebaseSystem';
import { recomputePlayerStats } from '../src/systems/inventorySystem';
import { Item, PlayerStats } from '../src/types';
import { createWorld, PLAYER_START_Z } from '../src/world';

function makeStats(hp = 40): PlayerStats {
  return {
    hp,
    maxHp: 100,
    baseAttack: 10,
    baseDefense: 5,
    attack: 10,
    defense: 5,
    cryptos: 20,
    reputation: 0,
    deliveries: 0,
  };
}

describe('Capsule Pod 1F-05 Homebase', () => {
  it('places the Weapon Stash and Pod 1F-05 Sleeping Pad inside the player capsule', () => {
    const world = createWorld(2077);
    const stashTile = world.tiles[PLAYER_START_Z][22][9];
    const bedTile = world.tiles[PLAYER_START_Z][22][10];

    expect(stashTile.kind).toBe('stash');
    expect(stashTile.walkable).toBe(false);
    expect(bedTile.kind).toBe('bed');
    expect(bedTile.walkable).toBe(true);
    expect(isAtPlayerPodBed(10, 22, PLAYER_START_Z)).toBe(true);
    expect(isAtPlayerPodBed(PLAYER_POD_BED.x, PLAYER_POD_BED.y, PLAYER_POD_BED.z)).toBe(true);
  });

  it('requires Capsule Keycard to sleep, restores full HP, and respawns world hostiles', () => {
    const world = createWorld(4242);
    const initialHostiles = world.entities.filter((e) => e.hostile).length;
    const initialFriendlies = world.entities.filter((e) => !e.hostile).length;
    expect(initialHostiles).toBeGreaterThan(10);

    // Wipe all hostiles from the world
    world.entities = world.entities.filter((e) => !e.hostile);
    expect(world.entities.filter((e) => e.hostile).length).toBe(0);

    const stats = makeStats(25);
    const logs: string[] = [];

    // Without keycard -> blocked
    const noKeyInv: Item[] = [];
    expect(hasCapsuleKeycard(noKeyInv)).toBe(false);
    expect(sleepInPlayerPod(world, noKeyInv, stats, (t) => logs.push(t))).toBe(false);
    expect(stats.hp).toBe(25);
    expect(world.entities.filter((e) => e.hostile).length).toBe(0);

    // With Capsule Keycard -> heals to full & respawns all hostiles
    const keyInv: Item[] = [createItem('hotel_keycard')];
    expect(hasCapsuleKeycard(keyInv)).toBe(true);
    expect(sleepInPlayerPod(world, keyInv, stats, (t) => logs.push(t))).toBe(true);
    expect(stats.hp).toBe(100);
    expect(world.entities.filter((e) => e.hostile).length).toBe(initialHostiles);
    expect(world.entities.filter((e) => !e.hostile).length).toBe(initialFriendlies);
  });

  it('stores and withdraws weapons only, unequipping stored weapons and recomputing ATK', () => {
    const stats = makeStats(100);
    const blade = createItem('monowire_blade');
    blade.equipped = true;
    const stim = createItem('synth_stim');
    const inv: Item[] = [blade, stim];
    const stash: Item[] = [];
    const logs: string[] = [];

    recomputePlayerStats(stats, inv);
    expect(stats.attack).toBe(15); // 10 base + 5 monowire

    // Non-weapon rejected
    expect(depositWeaponToStash(1, inv, stash, stats, (t) => logs.push(t))).toBe(false);
    expect(stash.length).toBe(0);

    // Weapon accepted, auto-unequipped, ATK recomputed
    expect(depositWeaponToStash(0, inv, stash, stats, (t) => logs.push(t))).toBe(true);
    expect(stash.length).toBe(1);
    expect(stash[0].equipped).toBe(false);
    expect(stats.attack).toBe(10);
    expect(inv.length).toBe(1);

    // Withdraw back to inventory
    expect(withdrawWeaponFromStash(0, inv, stash, (t) => logs.push(t))).toBe(true);
    expect(stash.length).toBe(0);
    expect(inv.length).toBe(2);
    expect(inv[1].name).toBe('Monowire Blade');
  });
});
