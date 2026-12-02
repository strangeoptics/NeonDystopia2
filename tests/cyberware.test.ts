import { describe, expect, it } from 'vitest';
import { CYBERWARE_LIST } from '../src/data/cyberware';
import { createItem } from '../src/data/items';
import { spawnNpc } from '../src/data/npcs';
import {
  computeCyberwareEffects,
  getAmbientGlitchWhisper,
  glitchBorderText,
  glitchItemName,
  glitchLogText,
  glitchStatValue,
  installCyberware,
  MAX_HUMANITY,
  NEURO_BLOCKER_DURATION,
  removeCyberware,
} from '../src/systems/cyberwareSystem';
import { recomputePlayerStats, useOrEquipInventorySlot } from '../src/systems/inventorySystem';
import { interactWithRestaurant } from '../src/systems/restaurantSystem';
import { createMeatItem, getBestCoolerInfo } from '../src/systems/sashimiSystem';
import { buyShopOffer, RIPPERDOC_OFFERS } from '../src/systems/shopSystem';
import { InstalledCyberware, Item, PlayerStats } from '../src/types';

function makeStats(overrides?: Partial<PlayerStats>): PlayerStats {
  return {
    hp: 100,
    maxHp: 100,
    baseAttack: 10,
    baseDefense: 5,
    attack: 10,
    defense: 5,
    cryptos: 500,
    reputation: 10,
    deliveries: 0,
    ...overrides,
  };
}

describe('Phase 4 — Cyberware & Ripperdoc Surgery', () => {
  it('defines 12 implants evenly distributed across all 4 body slots', () => {
    expect(CYBERWARE_LIST.length).toBe(12);
    expect(CYBERWARE_LIST.filter((c) => c.slot === 'optics').length).toBe(3);
    expect(CYBERWARE_LIST.filter((c) => c.slot === 'nervous').length).toBe(3);
    expect(CYBERWARE_LIST.filter((c) => c.slot === 'arms').length).toBe(3);
    expect(CYBERWARE_LIST.filter((c) => c.slot === 'torso').length).toBe(3);
  });

  it('enforces Rep gates, Cryptos cost, 50% swap trade-in, and removal refunds', () => {
    const installed: InstalledCyberware = {};
    const logs: string[] = [];

    // Rep gate blocks Tier 3 implant when rep = 0
    const lowRep = makeStats({ reputation: 0, cryptos: 500 });
    expect(installCyberware('bio_thermal', installed, lowRep, (t) => logs.push(t))).toBe(false);
    expect(installed.optics).toBeUndefined();

    // Install Tier 1 optics (45₵)
    const stats = makeStats({ reputation: 10, cryptos: 300 });
    expect(installCyberware('gourmet_scanner', installed, stats, (t) => logs.push(t))).toBe(true);
    expect(installed.optics).toBe('gourmet_scanner');
    expect(stats.cryptos).toBe(255);

    // Swap to Tier 2 optics (95₵ - 22₵ trade-in = 73₵)
    expect(installCyberware('lowlight_optics', installed, stats, (t) => logs.push(t))).toBe(true);
    expect(installed.optics).toBe('lowlight_optics');
    expect(stats.cryptos).toBe(255 - (95 - 22));

    // Remove optics (+47₵ salvage, Humanity back to 100)
    const beforeRemove = stats.cryptos;
    expect(removeCyberware('optics', installed, stats, (t) => logs.push(t))).toBe(true);
    expect(installed.optics).toBeUndefined();
    expect(stats.cryptos).toBe(beforeRemove + 47);
    expect(computeCyberwareEffects(installed).humanity).toBe(MAX_HUMANITY);
  });

  it('computes Humanity states (Stable -> Edgerunner -> Cyberpsycho) and overdrive bonuses', () => {
    const stable = computeCyberwareEffects({ optics: 'gourmet_scanner' }); // -15 -> 85
    expect(stable.humanity).toBe(85);
    expect(stable.humanityState).toBe('stable');
    expect(stable.highEndRestaurantPenalty).toBe(1.0);

    const edge = computeCyberwareEffects({
      optics: 'lowlight_optics', // -25
      nervous: 'adrenaline_surge', // -25 -> 50
    });
    expect(edge.humanity).toBe(50);
    expect(edge.humanityState).toBe('edgerunner');
    expect(edge.attackBonus).toBe(2);

    const psycho = computeCyberwareEffects({
      optics: 'bio_thermal', // -35
      nervous: 'micro_sandevistan', // -35
      torso: 'biotoxin_scrubber', // -35 -> clamped 0
    });
    expect(psycho.humanity).toBe(0);
    expect(psycho.humanityState).toBe('cyberpsycho');
    expect(psycho.attackBonus).toBe(4);
    expect(psycho.critChanceBonus).toBeGreaterThanOrEqual(0.1);
    expect(psycho.highEndRestaurantPenalty).toBe(0.8);
  });

  it('applies Titanium Weave stats, Bio-Toxin stim boost, Cryo-Pouch decay, and Thermal-Edge slow Clean Cuts', () => {
    const stats = makeStats({ hp: 50, maxHp: 100 });
    const fx = computeCyberwareEffects({
      torso: 'titanium_weave',
      arms: 'thermal_edge_injector',
    });
    recomputePlayerStats(stats, [], fx, 100);
    expect(stats.defense).toBe(9); // 5 base + 4
    expect(stats.maxHp).toBe(125); // 100 base + 25
    expect(stats.hp).toBe(75); // +25 gained with maxHp increase

    // Thermal-Edge Injector gives Clean Cut with Seared slow decay (0.25 * 0.65 = 0.163)
    const chimera = spawnNpc('glass_chimera', 10, 10, 1);
    const meat = createMeatItem(chimera, 'clean', fx.cleanCutSlowDecay);
    expect(meat?.cutQuality).toBe('clean');
    expect(meat?.decayPerTurn).toBeLessThan(0.2);

    // Internal Cryo-Pouch reduces decay without an inventory cooler
    const pouchFx = computeCyberwareEffects({ torso: 'internal_cryo_pouch' });
    const coolerInfo = getBestCoolerInfo([], pouchFx);
    expect(coolerInfo.mult).toBe(0.55);
    expect(coolerInfo.label).toContain('Cryo-Pouch');

    // Bio-Toxin Scrubber boosts Synth-Stim (+25 HP -> +34 HP)
    const scrubberFx = computeCyberwareEffects({ torso: 'biotoxin_scrubber' });
    const stimStats = makeStats({ hp: 40, maxHp: 100 });
    const inv: Item[] = [createItem('synth_stim')];
    useOrEquipInventorySlot(0, inv, stimStats, () => {}, scrubberFx);
    expect(stimStats.hp).toBe(40 + Math.round(25 * 1.35));
  });

  it('applies Servo-Wrists +15% Clean sale bonus and Cyberpsycho -20% luxury restaurant penalty', () => {
    const chimera = spawnNpc('glass_chimera', 10, 10, 1);
    const meatA = createMeatItem(chimera, 'clean')!;
    const meatB = createMeatItem(chimera, 'clean')!;
    const meatC = createMeatItem(chimera, 'clean')!;

    const baseStats = makeStats({ cryptos: 0, reputation: 10 });
    const baseRes = interactWithRestaurant('kuro_neko', [meatA], baseStats, () => {});

    const servoFx = computeCyberwareEffects({ arms: 'servo_wrists' });
    const servoStats = makeStats({ cryptos: 0, reputation: 10 });
    const servoRes = interactWithRestaurant('kuro_neko', [meatB], servoStats, () => {}, servoFx);
    expect(servoRes.totalCryptos).toBeGreaterThan(baseRes.totalCryptos);

    const psychoFx = computeCyberwareEffects({
      optics: 'bio_thermal',
      nervous: 'micro_sandevistan',
      torso: 'biotoxin_scrubber',
    });
    const psychoStats = makeStats({ cryptos: 0, reputation: 10 });
    const psychoRes = interactWithRestaurant('kuro_neko', [meatC], psychoStats, () => {}, psychoFx);
    expect(psychoRes.totalCryptos).toBeLessThan(baseRes.totalCryptos);
  });

  it('allows buying and using Neuro-Blocker (20₵) to suppress -20% luxury penalty at Kuro-Neko & Apex Omakase', () => {
    const neuroOffer = RIPPERDOC_OFFERS.find((o) => o.templateId === 'neuro_blocker');
    expect(neuroOffer).toBeDefined();
    expect(neuroOffer?.price).toBe(20);

    const inv: Item[] = [];
    const shopStats = makeStats({ cryptos: 50 });
    expect(buyShopOffer(neuroOffer!, inv, shopStats, () => {})).toBe(true);
    expect(shopStats.cryptos).toBe(30);
    expect(inv.length).toBe(1);

    const useRes = useOrEquipInventorySlot(0, inv, shopStats, () => {});
    expect(useRes.inventoryChanged).toBe(true);
    expect(useRes.neuroBlockerGranted).toBe(NEURO_BLOCKER_DURATION);
    expect(inv.length).toBe(0);

    const psychoChrome: InstalledCyberware = {
      optics: 'bio_thermal',
      nervous: 'micro_sandevistan',
      torso: 'biotoxin_scrubber',
    };
    const suppressedFx = computeCyberwareEffects(psychoChrome, 0, useRes.neuroBlockerGranted);
    expect(suppressedFx.humanityState).toBe('cyberpsycho');
    expect(suppressedFx.neuroBlockerActive).toBe(true);
    expect(suppressedFx.highEndRestaurantPenalty).toBe(1.0);
    expect(suppressedFx.attackBonus).toBe(4); // Keeps combat overdrive

    // Verify full payout at both Kuro-Neko and Apex Omakase when suppressed
    const chimera = spawnNpc('glass_chimera', 10, 10, 1);
    for (const restId of ['kuro_neko', 'apex_omakase'] as const) {
      const mBase = createMeatItem(chimera, 'clean')!;
      const mSuppressed = createMeatItem(chimera, 'clean')!;
      const baseOut = interactWithRestaurant(restId, [mBase], makeStats({ cryptos: 0, reputation: 15 }), () => {});
      const supOut = interactWithRestaurant(
        restId,
        [mSuppressed],
        makeStats({ cryptos: 0, reputation: 15 }),
        () => {},
        suppressedFx
      );
      expect(supOut.totalCryptos).toBe(baseOut.totalCryptos);
    }
  });

  it('applies subtle log glitches and whispers only in Edgerunner/Cyberpsycho when not suppressed', () => {
    const sample = 'Entered Neon Avenue with 125₵ and 80% HP.';

    // Stable never glitches
    expect(glitchLogText(sample, 'stable', false, () => 0)).toBe(sample);
    expect(getAmbientGlitchWhisper('stable', false, () => 0)).toBeNull();

    // Edgerunner & Cyberpsycho glitch when triggered, without corrupting numbers/symbols
    const edgeGlitched = glitchLogText(sample, 'edgerunner', false, () => 0.05);
    expect(edgeGlitched).not.toBe(sample);
    expect(edgeGlitched).toContain('125₵');
    expect(edgeGlitched).toContain('80%');

    const psychoGlitched = glitchLogText(sample, 'cyberpsycho', false, () => 0.05);
    expect(psychoGlitched).not.toBe(sample);
    expect(psychoGlitched).toContain('125₵');

    // Ambient whispers trigger in Edgerunner & Cyberpsycho
    expect(getAmbientGlitchWhisper('edgerunner', false, () => 0.01)).toContain('// ');
    expect(getAmbientGlitchWhisper('cyberpsycho', false, () => 0.01)).toContain('// ');

    // Neuro-Blocker suppresses both log glitches and whispers
    expect(glitchLogText(sample, 'cyberpsycho', true, () => 0)).toBe(sample);
    expect(getAmbientGlitchWhisper('cyberpsycho', true, () => 0)).toBeNull();
  });

  it('generates HUD micro-flickers for stats, borders, and paranoid inventory names only outside stable state', () => {
    // Stable produces no HUD glitches
    expect(glitchStatValue('hp', 'stable', () => 0)).toBeNull();
    expect(glitchStatValue('hum', 'stable', () => 0)).toBeNull();
    expect(glitchBorderText('├─STATS─┤', 'stable', () => 0)).toBe('├─STATS─┤');
    expect(glitchItemName('Monowire Blade', 'stable', () => 0)).toBe('Monowire Blade');

    // HP & HUM stat micro-flickers
    expect(glitchStatValue('hp', 'edgerunner', () => 0)).toBe('ERR/ERR');
    expect(glitchStatValue('hum', 'cyberpsycho', () => 0)).toBe('ERR');

    // Corrupted border/title keeps exact length and swaps glyphs
    const title = '├─STATS─┤';
    const glitchedTitle = glitchBorderText(title, 'cyberpsycho', () => 0.1);
    expect(glitchedTitle.length).toBe(title.length);
    expect(glitchedTitle).not.toBe(title);

    // Inventory paranoia returns curated variant in cyberpsycho and corrupted text in edgerunner
    expect(glitchItemName('Monowire Blade', 'cyberpsycho', () => 0.1)).toBe('M0N0//SCALPEL');
    const edgeItem = glitchItemName('Monowire Blade', 'edgerunner', () => 0.1);
    expect(edgeItem).not.toBe('Monowire Blade');
  });
});
