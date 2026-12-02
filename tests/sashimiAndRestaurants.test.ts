import { describe, expect, it } from 'vitest';
import { createItem } from '../src/data/items';
import { ContractSystem } from '../src/systems/contractSystem';
import { getHunterRank, interactWithRestaurant } from '../src/systems/restaurantSystem';
import {
  calculateMeatValue,
  createMeatItem,
  decayMeatTurn,
  getBestCoolerInfo,
  getCutQualityForWeapon,
  getFreshnessGrade,
} from '../src/systems/sashimiSystem';
import { Entity, Item, PlayerStats } from '../src/types';

const noopLog = () => {};

function makeStats(overrides: Partial<PlayerStats> = {}): PlayerStats {
  return {
    hp: 100,
    maxHp: 100,
    baseAttack: 10,
    baseDefense: 5,
    attack: 10,
    defense: 5,
    cryptos: 0,
    reputation: 0,
    deliveries: 0,
    ...overrides,
  };
}

function makeCreature(overrides: Partial<Entity> = {}): Entity {
  return {
    id: 'rat-1',
    name: 'Sewer Rat',
    description: 'Mutated sewer vermin.',
    glyph: 'r',
    fg: { r: 200, g: 120, b: 120 },
    x: 5,
    y: 5,
    z: 2,
    kind: 'enemy',
    hostile: true,
    meatDrop: {
      name: 'Gutter-Rat Cutlet',
      description: 'Questionable street protein.',
      fg: { r: 210, g: 130, b: 120 },
      baseValue: 20,
      tier: 1,
    },
    ...overrides,
  };
}

describe('sashimiSystem', () => {
  it('maps weapon cutStyle to cutQuality accurately', () => {
    expect(getCutQualityForWeapon(undefined)).toBe('standard');
    expect(getCutQualityForWeapon(createItem('shock_baton'))).toBe('mangled');
    expect(getCutQualityForWeapon(createItem('monowire_blade'))).toBe('clean');
    expect(getCutQualityForWeapon(createItem('thermal_katana'))).toBe('seared');
  });

  it('calculates freshness grades and meat values with cut multipliers', () => {
    expect(getFreshnessGrade(90).label).toBe('Prime');
    expect(getFreshnessGrade(60).label).toBe('Fresh');
    expect(getFreshnessGrade(30).label).toBe('Stale');
    expect(getFreshnessGrade(10).label).toBe('Spoiled');

    const meat = createMeatItem(makeCreature(), 'clean')!;
    // 20 * 1.5 (Prime) * 1.35 (Clean) = 40.5 -> 41
    expect(calculateMeatValue(meat)).toBe(41);

    meat.freshness = 10;
    expect(calculateMeatValue(meat)).toBe(0);
  });

  it('applies best carried cooler multiplier during decayMeatTurn', () => {
    const meat = createMeatItem(makeCreature(), 'standard')!;
    const cryo = createItem('cryo_case'); // 0.2x decay (-80%)
    const inventory: Item[] = [meat, cryo];

    expect(getBestCoolerInfo(inventory).mult).toBe(0.2);

    const changed = decayMeatTurn(inventory, [], noopLog);
    expect(changed).toBe(true);
    // baseDecay 0.25 * 0.2 = 0.05 -> 99.95
    expect(meat.freshness).toBeCloseTo(99.95, 3);
  });
});

describe('restaurantSystem & contractSystem', () => {
  it('enforces reputation gates and pays out valid deliveries', () => {
    const stats = makeStats({ reputation: 0 });
    const meat = createMeatItem(makeCreature(), 'clean')!;
    const inventory: Item[] = [meat];

    // Apex Omakase requires high reputation -> blocked
    const blocked = interactWithRestaurant('apex_omakase', inventory, stats, noopLog);
    expect(blocked.soldCount).toBe(0);
    expect(inventory.length).toBe(1);

    // Gutter-Cart accepts tier-1 meat at rep 0
    const sold = interactWithRestaurant('gutter_cart', inventory, stats, noopLog);
    expect(sold.soldCount).toBe(1);
    expect(inventory.length).toBe(0);
    expect(stats.cryptos).toBeGreaterThan(0);
    expect(stats.reputation).toBeGreaterThan(0);
    expect(stats.deliveries).toBe(1);
  });

  it('computes hunter ranks by reputation', () => {
    expect(getHunterRank(0)).toBe('Gutter Runner');
    expect(getHunterRank(2)).toBe('Izakaya Supplier');
    expect(getHunterRank(5)).toBe('Cyber-Sushi Hunter');
    expect(getHunterRank(10)).toBe('Penthouse Purveyor');
    expect(getHunterRank(20)).toBe('Apex Omakase Legend');
  });

  it('completes active contract on matching delivery and awards bonus', () => {
    const contracts = new ContractSystem(0);
    const targetName = contracts.active.targetMeatName;
    const targetRest = contracts.active.restaurantId;
    const bonusCryptos = contracts.active.bonusCryptos;
    const bonusRep = contracts.active.bonusRep;

    const stats = makeStats();
    const soldItem: Item = {
      id: 'meat-test',
      name: targetName,
      description: 'Test meat',
      glyph: '%',
      fg: { r: 255, g: 100, b: 100 },
      category: 'meat',
      freshness: 95,
      cutQuality: 'clean',
      baseMeatValue: 20,
      meatTier: 1,
    };

    const completed = contracts.checkDelivery(targetRest, [soldItem], stats, noopLog);
    expect(completed).toBe(true);
    expect(stats.cryptos).toBe(bonusCryptos);
    expect(stats.reputation).toBe(bonusRep);
  });
});
