import { RESTAURANTS, RestaurantId } from '../data/restaurants';
import { Item, LogFn, PlayerStats } from '../types';
import { CyberwareEffects } from './cyberwareSystem';
import { calculateMeatValue, CUT_QUALITY_META } from './sashimiSystem';

export function getHunterRank(reputation: number): string {
  if (reputation >= 20) return 'Apex Omakase Legend';
  if (reputation >= 10) return 'Penthouse Purveyor';
  if (reputation >= 5) return 'Cyber-Sushi Hunter';
  if (reputation >= 2) return 'Izakaya Supplier';
  return 'Gutter Runner';
}

export interface SaleResult {
  soldCount: number;
  soldItems: Item[];
  totalCryptos: number;
  totalRep: number;
}

/**
 * Handles delivering/selling harvested meat at a restaurant.
 * Mutates `inventory` (removes sold meat) and `stats` (adds Cryptos, Reputation, Deliveries).
 */
export function interactWithRestaurant(
  restaurantId: string,
  inventory: Item[],
  stats: PlayerStats,
  log: LogFn,
  cyberFx?: CyberwareEffects
): SaleResult {
  const rest = RESTAURANTS[restaurantId as RestaurantId];
  if (!rest) {
    return { soldCount: 0, soldItems: [], totalCryptos: 0, totalRep: 0 };
  }

  // Reputation gate
  if (stats.reputation < rest.minReputation) {
    log(
      `${rest.chefName} (${rest.name}): "You need ${rest.minReputation} Reputation to supply us (you have ${stats.reputation}). Start at a lower-tier stall!"`,
      'info'
    );
    return { soldCount: 0, soldItems: [], totalCryptos: 0, totalRep: 0 };
  }

  const meatItems = inventory.filter((it) => it.category === 'meat');
  if (meatItems.length === 0) {
    log(rest.greeting, 'highlight');
    return { soldCount: 0, soldItems: [], totalCryptos: 0, totalRep: 0 };
  }

  let soldCount = 0;
  const soldItems: Item[] = [];
  let totalCryptos = 0;
  let totalRep = 0;
  const rejectedReasons: string[] = [];

  for (let i = inventory.length - 1; i >= 0; i--) {
    const item = inventory[i];
    if (item.category !== 'meat') continue;

    const fresh = Math.round(item.freshness ?? 0);
    const tier = item.meatTier ?? 1;
    const cut = item.cutQuality ?? 'standard';
    const baseEst = calculateMeatValue(item);

    if (baseEst <= 0 || fresh < 20) {
      rejectedReasons.push(`${item.name} (spoiled)`);
      continue;
    }
    if (fresh < rest.minFreshness) {
      rejectedReasons.push(`${item.name} (${fresh}% < ${rest.minFreshness}% min)`);
      continue;
    }
    if (tier < rest.minMeatTier) {
      rejectedReasons.push(`${item.name} (too common — needs B3/B4)`);
      continue;
    }
    if (rest.requiresCleanCut && cut === 'mangled') {
      rejectedReasons.push(`${item.name} (mangled by blunt weapon)`);
      continue;
    }

    // Prestige bonus for B4 Tier-3 delicacies at Apex Omakase!
    const apexB4Bonus = rest.tier === 4 && tier === 3 ? 1.3 : 1.0;
    const servoBonus =
      (cut === 'clean' || cut === 'seared') && cyberFx ? cyberFx.cleanSaleMultiplier : 1.0;
    const cyberpsychoMult =
      rest.tier >= 3 && cyberFx ? cyberFx.highEndRestaurantPenalty : 1.0;
    const payout = Math.max(
      1,
      Math.round(baseEst * rest.priceMultiplier * apexB4Bonus * servoBonus * cyberpsychoMult)
    );

    inventory.splice(i, 1);
    soldCount++;
    soldItems.push(item);
    totalCryptos += payout;
    totalRep += rest.repPerDelivery;

    const cutLabel = CUT_QUALITY_META[cut].label;
    log(
      `${rest.chefName} bought ${item.name} (${fresh}% · ${cutLabel}) for ${payout}₵!`,
      'highlight'
    );
  }

  if (soldCount > 0) {
    stats.cryptos += totalCryptos;
    stats.reputation += totalRep;
    stats.deliveries += soldCount;
    log(
      `Delivery complete at ${rest.name}: +${totalCryptos} Cryptos, +${totalRep} Rep!`,
      'highlight'
    );
  }

  if (rejectedReasons.length > 0) {
    log(`${rest.chefName} declined: ${rejectedReasons.join(', ')}.`, 'info');
  }

  return { soldCount, soldItems, totalCryptos, totalRep };
}
