import { ContractSpec, Item, PlayerStats } from '../types';
import { LogFn } from './npcSystem';

const CONTRACT_POOL: Array<{ minRep: number; spec: Omit<ContractSpec, 'id'> }> = [
  {
    minRep: 0,
    spec: {
      restaurantId: 'gutter_cart',
      restaurantName: 'Gutter-Cart',
      targetMeatName: 'Gutter-Rat Cutlet',
      minFreshness: 40,
      requiresCleanCut: false,
      bonusCryptos: 25,
      bonusRep: 2,
    },
  },
  {
    minRep: 0,
    spec: {
      restaurantId: 'gutter_cart',
      restaurantName: 'Gutter-Cart',
      targetMeatName: 'Acid-Slime Jelly',
      minFreshness: 45,
      requiresCleanCut: false,
      bonusCryptos: 35,
      bonusRep: 2,
    },
  },
  {
    minRep: 2,
    spec: {
      restaurantId: 'neon_ramen',
      restaurantName: 'Neon-Ramen',
      targetMeatName: 'Bloat-Gator Tail Fillet',
      minFreshness: 60,
      requiresCleanCut: false,
      bonusCryptos: 65,
      bonusRep: 3,
    },
  },
  {
    minRep: 5,
    spec: {
      restaurantId: 'kuro_neko',
      restaurantName: 'Kuro-Neko',
      targetMeatName: 'Volt-Leech Sashimi',
      minFreshness: 75,
      requiresCleanCut: true,
      bonusCryptos: 110,
      bonusRep: 4,
    },
  },
  {
    minRep: 5,
    spec: {
      restaurantId: 'kuro_neko',
      restaurantName: 'Kuro-Neko',
      targetMeatName: 'Marbled Chimera Loin',
      minFreshness: 75,
      requiresCleanCut: true,
      bonusCryptos: 150,
      bonusRep: 4,
    },
  },
  {
    minRep: 10,
    spec: {
      restaurantId: 'apex_omakase',
      restaurantName: 'Apex Omakase',
      targetMeatName: 'Plasma-Nautilus Mantle',
      minFreshness: 85,
      requiresCleanCut: true,
      bonusCryptos: 240,
      bonusRep: 6,
    },
  },
  {
    minRep: 10,
    spec: {
      restaurantId: 'apex_omakase',
      restaurantName: 'Apex Omakase',
      targetMeatName: 'Sovereign Prime Roe',
      minFreshness: 85,
      requiresCleanCut: true,
      bonusCryptos: 400,
      bonusRep: 8,
    },
  },
];

let nextContractUid = 1;

export class ContractSystem {
  public active: ContractSpec;

  constructor(initialRep = 0) {
    this.active = this.pickContract(initialRep);
  }

  private pickContract(reputation: number, avoidName?: string): ContractSpec {
    // Prefer contracts at the highest unlocked tier for the player's current reputation
    const eligible = CONTRACT_POOL.filter((c) => c.minRep <= reputation);
    const maxTierRep = Math.max(...eligible.map((c) => c.minRep));
    let topTier = eligible.filter((c) => c.minRep === maxTierRep);
    if (avoidName && topTier.length > 1) {
      topTier = topTier.filter((c) => c.spec.targetMeatName !== avoidName);
    }
    const chosen = topTier[Math.floor(Math.random() * topTier.length)] ?? CONTRACT_POOL[0];
    return {
      id: `contract-${nextContractUid++}`,
      ...chosen.spec,
    };
  }

  /**
   * Checks if any of the sold meat items fulfill the active restaurant contract.
   * Awards bonus Cryptos + Rep and rolls a fresh contract if completed!
   */
  public checkDelivery(
    restaurantId: string,
    soldItems: Item[],
    stats: PlayerStats,
    log: LogFn
  ): boolean {
    const c = this.active;
    if (c.restaurantId !== restaurantId) return false;

    const match = soldItems.find((item) => {
      if (item.name !== c.targetMeatName) return false;
      const fresh = Math.round(item.freshness ?? 0);
      if (fresh < c.minFreshness) return false;
      if (c.requiresCleanCut && item.cutQuality === 'mangled') return false;
      return true;
    });

    if (!match) return false;

    stats.cryptos += c.bonusCryptos;
    stats.reputation += c.bonusRep;
    log(
      `CONTRACT COMPLETE (${c.restaurantName}): +${c.bonusCryptos}₵ bonus, +${c.bonusRep} Rep!`,
      'highlight'
    );

    this.active = this.pickContract(stats.reputation, c.targetMeatName);
    log(
      `New Contract: Deliver ${this.active.targetMeatName} (≥${this.active.minFreshness}%) to ${this.active.restaurantName} (+${this.active.bonusCryptos}₵).`,
      'info'
    );
    return true;
  }
}
