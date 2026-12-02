import { describe, expect, it } from 'vitest';
import { createItem } from '../src/data/items';
import { spawnNpc } from '../src/data/npcs';
import {
  applyEnemyHazardTurn,
  applyPlayerHazardTurn,
  getHazardStatusTag,
  isSteamVentActive,
  isSteamVentWarning,
} from '../src/systems/hazardSystem';
import { Entity, Item, PlayerStats, Tile, WorldData } from '../src/types';
import { B2_Z, B3_Z, B4_Z, createWorld } from '../src/world';
import { acidPoolTile, electrifiedWaterTile, steamVentTile } from '../src/world/tiles';
import { B2_B3_SHAFTS, B2_MANHOLES, B3_B4_SHAFTS } from '../src/world/underground';

function makeHazardWorld(tile: Tile): { world: WorldData; player: Entity } {
  const floor: Tile = {
    kind: 'floor',
    glyph: '.',
    fg: { r: 100, g: 100, b: 100 },
    walkable: true,
    blocksLight: false,
    name: 'Floor',
    description: 'Test floor',
    indoor: true,
  };
  const tiles: Tile[][][] = [
    Array.from({ length: 6 }, () => Array.from({ length: 6 }, () => ({ ...floor }))),
  ];
  tiles[0][2][2] = tile;

  const player: Entity = {
    id: 'player',
    name: 'Player',
    description: 'You',
    glyph: '@',
    fg: { r: 255, g: 255, b: 255 },
    x: 2,
    y: 2,
    z: 0,
    kind: 'player',
  };

  const world: WorldData = {
    seed: 1,
    width: 6,
    height: 6,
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
    baseDefense: 4,
    attack: 10,
    defense: 4,
    cryptos: 50,
    reputation: 0,
    deliveries: 0,
  };
}

describe('Environmental Hazards (B2–B4)', () => {
  it('generates acid, shock, and steam hazards in B2–B4 away from ladder anchors', () => {
    const world = createWorld(2077);
    const levels = [
      { z: B2_Z, anchors: [...B2_MANHOLES, ...B2_B3_SHAFTS] },
      { z: B3_Z, anchors: [...B2_B3_SHAFTS, ...B3_B4_SHAFTS] },
      { z: B4_Z, anchors: [...B3_B4_SHAFTS] },
    ];

    for (const { z, anchors } of levels) {
      let acid = 0;
      let shock = 0;
      let steam = 0;
      for (let y = 0; y < world.height; y++) {
        for (let x = 0; x < world.width; x++) {
          const k = world.tiles[z][y][x].kind;
          if (k === 'hazard_acid') acid++;
          else if (k === 'hazard_shock') shock++;
          else if (k === 'hazard_steam') steam++;
        }
      }
      expect(acid).toBeGreaterThan(0);
      expect(shock).toBeGreaterThan(0);
      expect(steam).toBeGreaterThan(0);

      for (const [ax, ay] of anchors) {
        const k = world.tiles[z][ay][ax].kind;
        expect(k).not.toBe('hazard_acid');
        expect(k).not.toBe('hazard_shock');
        expect(k).not.toBe('hazard_steam');
      }
    }
  });

  it('damages player on acid puddles and reduces damage with Bio-Mesh Exosuit', () => {
    const { world, player } = makeHazardWorld(acidPoolTile());
    const statsNoArmor = makeStats();
    const res1 = applyPlayerHazardTurn(world, player, statsNoArmor, [], undefined, 1, () => {});
    expect(res1.damaged).toBe(true);
    expect(res1.hazardKind).toBe('acid');

    const statsBioMesh = makeStats();
    const bioMesh: Item = { ...createItem('biomesh_exosuit'), equipped: true };
    const res2 = applyPlayerHazardTurn(world, player, statsBioMesh, [bioMesh], undefined, 1, () => {});
    expect(res2.damaged).toBe(true);
    expect(res2.damage).toBeLessThan(res1.damage);
  });

  it('respects slime acid immunity and stuns cybernetic enemies on electrified runoff', () => {
    const { world } = makeHazardWorld(acidPoolTile());
    const slime = spawnNpc('toxic_slime', 2, 2, 0);
    world.entities.push(slime);
    const slimeHpBefore = slime.hp!;
    applyEnemyHazardTurn(world, 0, 1, () => {});
    expect(slime.hp).toBe(slimeHpBefore);

    // Switch tile to electrified runoff
    world.tiles[0][2][2] = electrifiedWaterTile();
    const drone = spawnNpc('rogue_drone', 2, 2, 0);
    const leech = spawnNpc('wire_leech', 2, 2, 0);
    world.entities = [world.entities[0], drone, leech];
    const droneHpBefore = drone.hp!;
    const leechHpBefore = leech.hp!;

    applyEnemyHazardTurn(world, 0, 1, () => {});
    expect(drone.hp).toBe(droneHpBefore - 10);
    expect(drone.stunnedTurns).toBe(1);
    expect(leech.hp).toBe(leechHpBefore); // Immune!
  });

  it('pulses steam vents on a 3-turn cycle and drops Seared Cut meat on steam kills', () => {
    expect(isSteamVentActive(1)).toBe(false);
    expect(isSteamVentWarning(1)).toBe(false);
    expect(isSteamVentWarning(2)).toBe(true);
    expect(isSteamVentActive(3)).toBe(true);
    expect(getHazardStatusTag('hazard_steam', 3)).toContain('ERUPTING');

    const { world, player } = makeHazardWorld(steamVentTile(false));
    const stats = makeStats();
    // Safe on turn 1
    expect(applyPlayerHazardTurn(world, player, stats, [], undefined, 1, () => {}).damaged).toBe(false);
    // Warning on turn 2
    const warnLogs: string[] = [];
    expect(applyPlayerHazardTurn(world, player, stats, [], undefined, 2, (t) => warnLogs.push(t)).damaged).toBe(false);
    expect(warnLogs.length).toBeGreaterThan(0);
    // Erupts on turn 3
    const eruptRes = applyPlayerHazardTurn(world, player, stats, [], undefined, 3, () => {});
    expect(eruptRes.damaged).toBe(true);
    expect(eruptRes.hazardKind).toBe('steam');

    // Low-HP rat on steam vent on turn 3 dies and drops Seared Cut meat
    const rat = spawnNpc('chrome_rat', 2, 2, 0);
    rat.hp = 4;
    world.entities.push(rat);
    const kills = applyEnemyHazardTurn(world, 0, 3, () => {});
    expect(kills).toHaveLength(1);
    expect(kills[0].cutQuality).toBe('seared');
    const meat = world.items.find((wi) => wi.item.category === 'meat')?.item;
    expect(meat?.cutQuality).toBe('seared');
  });
});
