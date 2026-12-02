import { CutQuality, Entity, Item, WorldItem } from '../types';
import { LogFn } from './npcSystem';

export interface FreshnessGrade {
  label: 'Prime' | 'Fresh' | 'Stale' | 'Spoiled';
  multiplier: number;
  color: string;
}

export const CUT_QUALITY_META: Record<CutQuality, { label: string; multiplier: number; decayMult: number }> = {
  mangled: { label: 'Mangled Cut', multiplier: 0.75, decayMult: 1.15 },
  standard: { label: 'Standard Cut', multiplier: 1.0, decayMult: 1.0 },
  clean: { label: 'Clean Cut', multiplier: 1.35, decayMult: 0.95 },
  seared: { label: 'Seared Cut', multiplier: 1.25, decayMult: 0.65 },
};

let nextMeatUid = 1;

export function getCutQualityForWeapon(weapon?: Item): CutQuality {
  if (!weapon || !weapon.cutStyle) return 'standard';
  if (weapon.cutStyle === 'blunt') return 'mangled';
  if (weapon.cutStyle === 'precision') return 'clean';
  if (weapon.cutStyle === 'thermal') return 'seared';
  return 'standard';
}

export function getFreshnessGrade(freshness: number): FreshnessGrade {
  if (freshness >= 80) return { label: 'Prime', multiplier: 1.5, color: '#64e84c' };
  if (freshness >= 50) return { label: 'Fresh', multiplier: 1.0, color: '#5ce1e6' };
  if (freshness >= 20) return { label: 'Stale', multiplier: 0.45, color: '#f0b848' };
  return { label: 'Spoiled', multiplier: 0.0, color: '#ff6868' };
}

export function calculateMeatValue(item: Item): number {
  if (item.category !== 'meat' || !item.baseMeatValue) return 0;
  const fresh = item.freshness ?? 0;
  const grade = getFreshnessGrade(fresh);
  if (grade.multiplier <= 0) return 0;
  const cut = CUT_QUALITY_META[item.cutQuality ?? 'standard'];
  return Math.max(1, Math.round(item.baseMeatValue * grade.multiplier * cut.multiplier));
}

export function createMeatItem(creature: Entity, cutQuality: CutQuality): Item | null {
  if (!creature.meatDrop) return null;
  const spec = creature.meatDrop;
  const cutMeta = CUT_QUALITY_META[cutQuality];
  const baseDecay = 0.25; // ~44 turns Prime (>=80%), ~111 turns Fresh (>=50%), ~178 turns before Spoiled

  return {
    id: `meat-${creature.id}-${nextMeatUid++}`,
    name: spec.name,
    description: spec.description,
    glyph: '%',
    fg: { ...spec.fg },
    category: 'meat',
    freshness: 100,
    maxFreshness: 100,
    decayPerTurn: Number((baseDecay * cutMeta.decayMult).toFixed(3)),
    cutQuality,
    baseMeatValue: spec.baseValue,
    meatTier: spec.tier,
  };
}

export function getBestCoolerInfo(inventory: Item[]): { mult: number; label: string } {
  let bestMult = 1.0;
  let bestLabel = 'None';
  for (const item of inventory) {
    if (item.category === 'cooler' && item.decayMultiplier !== undefined && item.decayMultiplier < bestMult) {
      bestMult = item.decayMultiplier;
      const pct = Math.round((1 - bestMult) * 100);
      bestLabel = `${item.name.includes('Cryo') ? 'Cryo' : 'Cooler'} (-${pct}%)`;
    }
  }
  return { mult: bestMult, label: bestLabel };
}

/**
 * Decays freshness for all meat items in player inventory and on the ground by 1 turn.
 * Applies the player's best carried cooling gear multiplier to inventory meat.
 * Returns true if any inventory meat item changed freshness (so UI can re-render).
 */
export function decayMeatTurn(inventory: Item[], worldItems: WorldItem[], log: LogFn): boolean {
  let inventoryChanged = false;
  const cooler = getBestCoolerInfo(inventory);

  for (const item of inventory) {
    if (item.category !== 'meat' || item.freshness === undefined || item.freshness <= 0) continue;
    const prev = item.freshness;
    const step = (item.decayPerTurn ?? 0.45) * cooler.mult;
    item.freshness = Math.max(0, Number((prev - step).toFixed(3)));
    inventoryChanged = true;

    if (prev >= 50 && item.freshness < 50) {
      log(`Your ${item.name} is turning stale (${Math.round(item.freshness)}% fresh)!`, 'info');
    } else if (prev >= 20 && item.freshness < 20) {
      log(`Your ${item.name} has SPOILED! Drop it (x) to use as creature bait.`, 'danger');
    }
  }

  for (const wi of worldItems) {
    const item = wi.item;
    if (item.category !== 'meat' || item.freshness === undefined || item.freshness <= 0) continue;
    const step = (item.decayPerTurn ?? 0.45) * 1.1;
    item.freshness = Math.max(0, Number((item.freshness - step).toFixed(3)));
  }

  return inventoryChanged;
}
