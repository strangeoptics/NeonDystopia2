import { CYBERWARE_CATALOG } from '../data/cyberware';
import { CyberwareId, CyberwareSlot, InstalledCyberware, LogFn, PlayerStats } from '../types';

export const MAX_HUMANITY = 100;
export const SANDEVISTAN_DURATION = 3;
export const SANDEVISTAN_COOLDOWN = 25;

export type HumanityState = 'stable' | 'edgerunner' | 'cyberpsycho';

export interface CyberwareEffects {
  humanity: number;
  humanityState: HumanityState;
  attackBonus: number;
  defenseBonus: number;
  maxHpBonus: number;
  critChanceBonus: number;
  dodgeChance: number;
  fovRadiusBonus: number;
  thermalRange: number;
  gourmetScanner: boolean;
  hasSandevistan: boolean;
  hasAdrenalineSurge: boolean;
  alwaysCleanCut: boolean;
  cleanCutSlowDecay: boolean;
  cleanSaleMultiplier: number;
  highEndRestaurantPenalty: number;
  meatDecayMultiplier: number;
  beastDamageMultiplier: number;
  stimHealMultiplier: number;
}

/**
 * Aggregates all active bonuses and Humanity trade-offs from installed Cyberware.
 */
export function computeCyberwareEffects(
  installed: InstalledCyberware,
  adrenalineActiveTurns = 0
): CyberwareEffects {
  let humanityLoss = 0;
  for (const id of Object.values(installed)) {
    if (!id) continue;
    const spec = CYBERWARE_CATALOG[id];
    if (spec) humanityLoss += spec.humanityCost;
  }

  const humanity = Math.max(0, MAX_HUMANITY - humanityLoss);
  const humanityState: HumanityState =
    humanity < 30 ? 'cyberpsycho' : humanity < 60 ? 'edgerunner' : 'stable';

  let attackBonus = 0;
  let defenseBonus = 0;
  let maxHpBonus = 0;
  let critChanceBonus = 0;
  let dodgeChance = 0;
  let fovRadiusBonus = 0;
  let thermalRange = 0;
  let gourmetScanner = false;
  let hasSandevistan = false;
  let hasAdrenalineSurge = false;
  let alwaysCleanCut = false;
  let cleanCutSlowDecay = false;
  let cleanSaleMultiplier = 1.0;
  let meatDecayMultiplier = 1.0;
  let beastDamageMultiplier = 1.0;
  let stimHealMultiplier = 1.0;

  // Humanity overdrive & cyberpsychosis trade-offs
  if (humanityState === 'edgerunner') {
    attackBonus += 2;
  } else if (humanityState === 'cyberpsycho') {
    attackBonus += 4;
    critChanceBonus += 0.1;
  }
  const highEndRestaurantPenalty = humanityState === 'cyberpsycho' ? 0.8 : 1.0;

  // Optics
  if (installed.optics === 'gourmet_scanner') {
    gourmetScanner = true;
  } else if (installed.optics === 'lowlight_optics') {
    fovRadiusBonus += 4;
  } else if (installed.optics === 'bio_thermal') {
    fovRadiusBonus += 2;
    thermalRange = 9;
  }

  // Nervous System
  if (installed.nervous === 'synaptic_evade') {
    dodgeChance += 0.15;
    critChanceBonus += 0.08;
  } else if (installed.nervous === 'adrenaline_surge') {
    hasAdrenalineSurge = true;
  } else if (installed.nervous === 'micro_sandevistan') {
    hasSandevistan = true;
  }

  if (adrenalineActiveTurns > 0) {
    attackBonus += 4;
  }

  // Arms
  if (installed.arms === 'servo_wrists') {
    attackBonus += 2;
    cleanSaleMultiplier = 1.15;
  } else if (installed.arms === 'mantis_blades') {
    attackBonus += 5;
    alwaysCleanCut = true;
  } else if (installed.arms === 'thermal_edge_injector') {
    attackBonus += 3;
    cleanCutSlowDecay = true;
  }

  // Torso
  if (installed.torso === 'internal_cryo_pouch') {
    meatDecayMultiplier = 0.55;
  } else if (installed.torso === 'titanium_weave') {
    defenseBonus += 4;
    maxHpBonus += 25;
  } else if (installed.torso === 'biotoxin_scrubber') {
    beastDamageMultiplier = 0.8;
    stimHealMultiplier = 1.35;
  }

  return {
    humanity,
    humanityState,
    attackBonus,
    defenseBonus,
    maxHpBonus,
    critChanceBonus,
    dodgeChance,
    fovRadiusBonus,
    thermalRange,
    gourmetScanner,
    hasSandevistan,
    hasAdrenalineSurge,
    alwaysCleanCut,
    cleanCutSlowDecay,
    cleanSaleMultiplier,
    highEndRestaurantPenalty,
    meatDecayMultiplier,
    beastDamageMultiplier,
    stimHealMultiplier,
  };
}

/**
 * Installs a Cyberware implant at Ripperdoc Vance's clinic.
 * Refunds 50% of the replaced implant's price when swapping a busy slot.
 */
export function installCyberware(
  id: CyberwareId,
  installed: InstalledCyberware,
  stats: PlayerStats,
  log: LogFn
): boolean {
  const spec = CYBERWARE_CATALOG[id];
  if (!spec) return false;

  if (installed[spec.slot] === id) {
    log(`${spec.name} is already installed in your ${spec.slot} slot.`, 'info');
    return false;
  }

  if (stats.reputation < spec.minRep) {
    log(
      `Ripperdoc Vance: "${spec.name} requires ${spec.minRep} Reputation (you have ${stats.reputation})."`,
      'danger'
    );
    return false;
  }

  const prevId = installed[spec.slot];
  const prevSpec = prevId ? CYBERWARE_CATALOG[prevId] : undefined;
  const tradeIn = prevSpec ? Math.floor(prevSpec.price * 0.5) : 0;
  const netCost = Math.max(0, spec.price - tradeIn);

  if (stats.cryptos < netCost) {
    log(
      `Not enough Cryptos for ${spec.name} (need ${netCost}₵${tradeIn > 0 ? ` after ${tradeIn}₵ trade-in` : ''}, you have ${stats.cryptos}₵).`,
      'danger'
    );
    return false;
  }

  stats.cryptos -= netCost;
  installed[spec.slot] = id;

  const fx = computeCyberwareEffects(installed);
  log(
    `Surgery complete: Installed ${spec.name} for ${netCost}₵${prevSpec ? ` (swapped ${prevSpec.name}, +${tradeIn}₵ trade-in)` : ''}. Humanity: ${fx.humanity}/${MAX_HUMANITY}.`,
    'highlight'
  );
  if (fx.humanityState === 'cyberpsycho') {
    log('WARNING: Humanity critically low (<30)! High-end restaurants will penalize payouts (-20%).', 'danger');
  }
  return true;
}

/**
 * Removes an installed Cyberware implant, restoring its Humanity cost and refunding 50% of its price.
 */
export function removeCyberware(
  slot: CyberwareSlot,
  installed: InstalledCyberware,
  stats: PlayerStats,
  log: LogFn
): boolean {
  const prevId = installed[slot];
  if (!prevId) return false;
  const prevSpec = CYBERWARE_CATALOG[prevId];
  const refund = prevSpec ? Math.floor(prevSpec.price * 0.5) : 0;

  delete installed[slot];
  stats.cryptos += refund;

  const fx = computeCyberwareEffects(installed);
  log(
    `Removed ${prevSpec?.name ?? prevId} (+${refund}₵ salvage). Humanity restored to ${fx.humanity}/${MAX_HUMANITY}.`,
    'info'
  );
  return true;
}
