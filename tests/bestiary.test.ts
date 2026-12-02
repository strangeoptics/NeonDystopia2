import { describe, expect, it } from 'vitest';
import { spawnNpc } from '../src/data/npcs';
import { BESTIARY_CATALOG, BestiarySystem } from '../src/systems/bestiarySystem';
import { buyShopOffer, RIPPERDOC_OFFERS } from '../src/systems/shopSystem';
import { Item, PlayerStats } from '../src/types';
import { B2_Z, B3_Z, B4_Z } from '../src/world';

function makeStats(cryptos: number): PlayerStats {
  return {
    hp: 100,
    maxHp: 100,
    baseAttack: 10,
    baseDefense: 5,
    attack: 10,
    defense: 5,
    cryptos,
    reputation: 0,
    deliveries: 0,
  };
}

describe('BestiarySystem & Ripperdoc Bio-Codex purchase', () => {
  it('covers all B2, B3, and B4 harvestable creatures with habitat and best weapon tips', () => {
    expect(BESTIARY_CATALOG.length).toBe(11);
    const b2 = BESTIARY_CATALOG.filter((e) => e.habitatZ === B2_Z);
    const b3 = BESTIARY_CATALOG.filter((e) => e.habitatZ === B3_Z);
    const b4 = BESTIARY_CATALOG.filter((e) => e.habitatZ === B4_Z);
    expect(b2.length).toBe(3);
    expect(b3.length).toBe(4);
    expect(b4.length).toBe(4);
    for (const entry of BESTIARY_CATALOG) {
      expect(entry.bestWeaponTip.length).toBeGreaterThan(5);
      expect(entry.habitatLabel.length).toBeGreaterThan(3);
      expect(entry.baseMeatValue).toBeGreaterThan(0);
    }
  });

  it('requires purchasing the Bio-Codex at Ripperdoc Vance and prevents duplicate buys', () => {
    const offer = RIPPERDOC_OFFERS.find((o) => o.unlocksBestiary);
    expect(offer).toBeDefined();

    const bestiary = new BestiarySystem();
    expect(bestiary.unlocked).toBe(false);

    const inv: Item[] = [];
    const logs: string[] = [];

    // Too poor
    const poorStats = makeStats(10);
    const boughtPoor = buyShopOffer(offer!, inv, poorStats, (t) => logs.push(t), {
      bestiaryUnlocked: bestiary.unlocked,
      onUnlockBestiary: () => {
        bestiary.unlocked = true;
      },
    });
    expect(boughtPoor).toBe(false);
    expect(bestiary.unlocked).toBe(false);

    // Enough Cryptos -> unlocks without consuming an inventory slot
    const richStats = makeStats(50);
    const bought = buyShopOffer(offer!, inv, richStats, (t) => logs.push(t), {
      bestiaryUnlocked: bestiary.unlocked,
      onUnlockBestiary: () => {
        bestiary.unlocked = true;
      },
    });
    expect(bought).toBe(true);
    expect(bestiary.unlocked).toBe(true);
    expect(richStats.cryptos).toBe(50 - offer!.price);
    expect(inv.length).toBe(0);

    // Second purchase blocked
    const boughtAgain = buyShopOffer(offer!, inv, richStats, (t) => logs.push(t), {
      bestiaryUnlocked: bestiary.unlocked,
      onUnlockBestiary: () => {
        bestiary.unlocked = true;
      },
    });
    expect(boughtAgain).toBe(false);
    expect(richStats.cryptos).toBe(50 - offer!.price);
  });

  it('unlocks creatures only on direct combat contact and tracks harvests + best cut quality', () => {
    const bestiary = new BestiarySystem();
    bestiary.unlocked = true;

    const rat = spawnNpc('chrome_rat', 12, 12, B2_Z);
    const punk = spawnNpc('street_punk', 10, 10, B2_Z);

    // Non-harvestable human enemies are ignored
    expect(bestiary.recordCombatEncounter(punk)).toBe(false);
    expect(bestiary.getCounts().discovered).toBe(0);

    // First combat contact with a harvestable creature unlocks it
    expect(bestiary.recordCombatEncounter(rat)).toBe(true);
    expect(bestiary.getCounts().discovered).toBe(1);
    expect(bestiary.getProgress('chrome_rat').seen).toBe(true);

    // Repeat combat contact does not re-trigger discovery
    expect(bestiary.recordCombatEncounter(rat)).toBe(false);

    const gator = spawnNpc('bloat_gator', 10, 10, B2_Z);
    bestiary.recordHarvest(gator, 'mangled');
    expect(bestiary.getProgress('bloat_gator').bestCut).toBe('mangled');
    expect(bestiary.getProgress('bloat_gator').harvestedCount).toBe(1);

    bestiary.recordHarvest(gator, 'clean');
    expect(bestiary.getProgress('bloat_gator').bestCut).toBe('clean');
    expect(bestiary.getProgress('bloat_gator').harvestedCount).toBe(2);

    // Lower cut quality does not downgrade bestCut
    bestiary.recordHarvest(gator, 'standard');
    expect(bestiary.getProgress('bloat_gator').bestCut).toBe('clean');
    expect(bestiary.getProgress('bloat_gator').harvestedCount).toBe(3);

    // Export & reload preserves state
    const exported = bestiary.exportState();
    const restored = new BestiarySystem();
    restored.loadState(exported.unlocked, exported.progress);
    expect(restored.unlocked).toBe(true);
    expect(restored.getProgress('bloat_gator').harvestedCount).toBe(3);
    expect(restored.getProgress('bloat_gator').bestCut).toBe('clean');
  });
});
