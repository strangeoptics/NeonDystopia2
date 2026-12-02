import { describe, expect, it } from 'vitest';
import { createItem } from '../src/data/items';
import { NPC_TEMPLATES } from '../src/data/npcs';
import { recomputePlayerStats, useOrEquipInventorySlot } from '../src/systems/inventorySystem';
import {
  B4_RADIATION_INTERVAL,
  consumeShockStun,
  createEmptyPlayerStatuses,
  curePlayerStatuses,
  inflictPlayerStatus,
  tickPlayerStatuses,
} from '../src/systems/statusSystem';
import { Entity, Item, PlayerStats } from '../src/types';
import { B4_Z, GROUND_Z } from '../src/world';

function makePlayer(z = GROUND_Z): Entity {
  return {
    id: 'player',
    name: 'Player',
    description: 'You',
    glyph: '@',
    fg: { r: 255, g: 255, b: 255 },
    x: 5,
    y: 5,
    z,
    kind: 'player',
  };
}

function makeStats(): PlayerStats {
  return {
    hp: 100,
    maxHp: 100,
    baseAttack: 12,
    baseDefense: 5,
    attack: 12,
    defense: 5,
    cryptos: 100,
    reputation: 0,
    deliveries: 0,
  };
}

describe('Player Status Effects & Remedies', () => {
  it('ticks Acid/Poison DoT, mitigates with Bio-Mesh, and cures via Antitox Stim', () => {
    const statuses = createEmptyPlayerStatuses();
    const player = makePlayer();
    const stats = makeStats();

    inflictPlayerStatus(statuses, 'acid', 4, 'Toxic Sludge Slime', () => {});
    expect(statuses.acidTurns).toBe(4);

    // Unprotected: 3 dmg/turn
    const t1 = tickPlayerStatuses(statuses, player, stats, [], undefined, 1, () => {});
    expect(t1.damaged).toBe(true);
    expect(t1.damage).toBe(3);
    expect(statuses.acidTurns).toBe(3);

    // Protected by Bio-Mesh Exosuit: 1 dmg/turn
    const bioMesh: Item = { ...createItem('biomesh_exosuit'), equipped: true };
    const t2 = tickPlayerStatuses(statuses, player, stats, [bioMesh], undefined, 2, () => {});
    expect(t2.damage).toBe(1);
    expect(statuses.acidTurns).toBe(2);

    // Use Antitox Stim -> heals & returns curedStatuses ['acid', 'shock']
    const antitox = createItem('antitox_stim');
    const inv: Item[] = [antitox];
    const useRes = useOrEquipInventorySlot(0, inv, stats, () => {});
    expect(useRes.curedStatuses).toContain('acid');
    const removed = curePlayerStatuses(statuses, useRes.curedStatuses!, () => {});
    expect(removed).toEqual(['acid']);
    expect(statuses.acidTurns).toBe(0);
  });

  it('interrupts movement while Shocked and purges Shock with Antitox Stim', () => {
    const statuses = createEmptyPlayerStatuses();
    inflictPlayerStatus(statuses, 'shock', 2, 'Wire-Leech Swarm', () => {});
    expect(statuses.shockTurns).toBe(2);

    expect(consumeShockStun(statuses, () => {})).toBe(true);
    expect(statuses.shockTurns).toBe(1);

    const removed = curePlayerStatuses(statuses, ['acid', 'shock'], () => {});
    expect(removed).toEqual(['shock']);
    expect(consumeShockStun(statuses, () => {})).toBe(false);
  });

  it('applies Radiation/Burn DoT, -2 ATK penalty, ambient B4 Geiger buildup, and Rad-Cleanse cure', () => {
    const statuses = createEmptyPlayerStatuses();
    const playerB4 = makePlayer(B4_Z);
    const stats = makeStats();

    // Ambient B4 radiation triggers on B4_RADIATION_INTERVAL without Reactor Aegis
    tickPlayerStatuses(statuses, playerB4, stats, [], undefined, B4_RADIATION_INTERVAL, () => {});
    expect(statuses.burnTurns).toBe(3);

    // -2 ATK penalty while Radiation/Burn is active
    recomputePlayerStats(stats, [], undefined, 100, statuses);
    expect(stats.attack).toBe(10);

    // Burn deals 4 dmg/turn unprotected
    const burnTick = tickPlayerStatuses(statuses, playerB4, stats, [], undefined, B4_RADIATION_INTERVAL + 1, () => {});
    expect(burnTick.damage).toBe(4);
    expect(statuses.burnTurns).toBe(2);

    // Rad-Cleanse Ampoule cures Burn and restores ATK
    const radCleanse = createItem('rad_cleanse');
    const inv: Item[] = [radCleanse];
    const useRes = useOrEquipInventorySlot(0, inv, stats, () => {});
    expect(useRes.curedStatuses).toContain('burn');
    curePlayerStatuses(statuses, useRes.curedStatuses!, () => {});
    expect(statuses.burnTurns).toBe(0);
    recomputePlayerStats(stats, inv, undefined, 100, statuses);
    expect(stats.attack).toBe(12);

    // Wearing Reactor Aegis Suit blocks ambient B4 radiation buildup
    const aegis: Item = { ...createItem('reactor_aegis'), equipped: true };
    tickPlayerStatuses(statuses, playerB4, stats, [aegis], undefined, B4_RADIATION_INTERVAL * 2, () => {});
    expect(statuses.burnTurns).toBe(0);
  });

  it('declares status attacks on B2 slimes, B3 wire-leeches, and B4 reactor horrors', () => {
    expect(NPC_TEMPLATES.toxic_slime.onHitStatus?.kind).toBe('acid');
    expect(NPC_TEMPLATES.wire_leech.onHitStatus?.kind).toBe('shock');
    expect(NPC_TEMPLATES.plasma_nautilus.onHitStatus?.kind).toBe('burn');
    expect(NPC_TEMPLATES.null_hydra.onHitStatus?.kind).toBe('burn');
    expect(NPC_TEMPLATES.abyssal_sovereign.onHitStatus?.kind).toBe('burn');
  });
});
