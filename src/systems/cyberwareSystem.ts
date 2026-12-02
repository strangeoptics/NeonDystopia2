import { CYBERWARE_CATALOG } from '../data/cyberware';
import { CyberwareId, CyberwareSlot, InstalledCyberware, LogFn, PlayerStats } from '../types';

export const MAX_HUMANITY = 100;
export const SANDEVISTAN_DURATION = 3;
export const SANDEVISTAN_COOLDOWN = 25;
export const NEURO_BLOCKER_DURATION = 60;

export type HumanityState = 'stable' | 'edgerunner' | 'cyberpsycho';

export interface CyberwareEffects {
  humanity: number;
  humanityState: HumanityState;
  neuroBlockerActive: boolean;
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
  adrenalineActiveTurns = 0,
  neuroBlockerTurns = 0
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
  const neuroBlockerActive = neuroBlockerTurns > 0;
  const highEndRestaurantPenalty = humanityState === 'cyberpsycho' && !neuroBlockerActive ? 0.8 : 1.0;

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
    neuroBlockerActive,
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
    log(
      'WARNING: Humanity critically low (<30)! Luxury kitchens penalize payouts (-20%) — buy a Neuro-Blocker (20₵) at Vance to suppress.',
      'danger'
    );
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

const GLITCH_CHAR_MAP: Record<string, string> = {
  a: '4',
  e: '3',
  i: '1',
  o: '0',
  s: '5',
  t: '7',
};

const EDGERUNNER_WHISPERS: string[] = [
  '// optic-nerve micro-flicker: neon reflections smear across your HUD.',
  '// chrome-hum: your pulse syncs with the streetlamp ballast.',
  '// synaptic echo: you hear footsteps half a beat before you step.',
  '// peripheral static: a shadow twitches at the edge of your visor.',
];

const CYBERPSYCHO_WHISPERS: string[] = [
  '// NEURAL DESYNC: the walls are humming at 60Hz.',
  '// CHROME OVERLOAD: meat is just wet circuitry waiting to be carved.',
  '// OPTIC BLEED: static crawls behind your eyes — a Neuro-Blocker would quiet it.',
  '// [ERR_0x4F]: your fingers twitch before you tell them to move.',
  '// HUD ARTIFACT: every heartbeat sounds like a servo locking into place.',
];

/**
 * Applies subtle cosmetic ASCII-flicker glitches to log messages when Humanity
 * is in the Edgerunner or Cyberpsycho range (suppressed while Neuro-Blocker is active).
 * Never alters digits, currency symbols, or percentages so numbers remain legible.
 */
export function glitchLogText(
  text: string,
  state: HumanityState,
  neuroBlockerActive: boolean,
  rng: () => number = Math.random
): string {
  if (state === 'stable' || neuroBlockerActive || text.length < 6) {
    return text;
  }
  const triggerChance = state === 'cyberpsycho' ? 0.4 : 0.18;
  if (rng() >= triggerChance) {
    return text;
  }

  const candidateIndices: number[] = [];
  for (let i = 1; i < text.length - 1; i++) {
    const ch = text[i];
    if (GLITCH_CHAR_MAP[ch] && /[a-zA-Z]/.test(text[i - 1]) && /[a-zA-Z]/.test(text[i + 1])) {
      candidateIndices.push(i);
    }
  }
  if (candidateIndices.length === 0) return text;

  const swaps = state === 'cyberpsycho' ? Math.min(3, Math.max(2, Math.floor(rng() * 2) + 2)) : 1;
  const chars = text.split('');
  const used = new Set<number>();
  for (let s = 0; s < swaps && used.size < candidateIndices.length; s++) {
    const pick = candidateIndices[Math.floor(rng() * candidateIndices.length)];
    if (used.has(pick)) continue;
    used.add(pick);
    chars[pick] = GLITCH_CHAR_MAP[chars[pick]] ?? chars[pick];
  }
  return chars.join('');
}

/**
 * Occasionally returns a subtle atmospheric neural-static log whisper
 * in the Edgerunner or Cyberpsycho state (suppressed while Neuro-Blocker is active).
 */
export function getAmbientGlitchWhisper(
  state: HumanityState,
  neuroBlockerActive: boolean,
  rng: () => number = Math.random
): string | null {
  if (state === 'stable' || neuroBlockerActive) return null;
  const chance = state === 'cyberpsycho' ? 0.055 : 0.025;
  if (rng() >= chance) return null;
  const pool = state === 'cyberpsycho' ? CYBERPSYCHO_WHISPERS : EDGERUNNER_WHISPERS;
  return pool[Math.floor(rng() * pool.length)] ?? null;
}

const BORDER_GLITCH_CHARS = ['▓', '╳', '≠', '▒'];
const HP_GLITCH_VALUES = ['ERR/ERR', '999/999', '---/---', '000/ERR'];
const HUM_GLITCH_VALUES = ['ERR', '---', '999', '0x0', 'NaN'];

const PARANOID_ITEM_MAP: Array<{ pattern: RegExp; variants: string[] }> = [
  { pattern: /blade|katana|scalpel/i, variants: ['M0N0//SCALPEL', 'WETWORK//EDGE', 'CARVE//0x1'] },
  { pattern: /baton|wrench/i, variants: ['BLUNT//TRAUMA', 'BONE//CRACK'] },
  { pattern: /neuro-blocker/i, variants: ['QUIET//DOSE', 'SILENCE//AMP'] },
  { pattern: /stim|injector|vial/i, variants: ['SYNTH//VENOM', 'PULSE//SPIKE'] },
  { pattern: /cooler|cryo/i, variants: ['MORGUE//BOX', 'COLD//MEAT'] },
  { pattern: /keycard|shard/i, variants: ['CAGE//KEY', 'DATA//BLEED'] },
  { pattern: /cutlet|fillet|sashimi|loin|mantle|roe|jelly/i, variants: ['RAW//FLESH', 'PULSE//MEAT', 'WET//CIRCUIT'] },
];

/**
 * Returns a brief corrupted stat readout for HP or HUM micro-flickers.
 */
export function glitchStatValue(
  kind: 'hp' | 'hum',
  state: HumanityState,
  rng: () => number = Math.random
): string | null {
  if (state === 'stable') return null;
  const pool = kind === 'hp' ? HP_GLITCH_VALUES : HUM_GLITCH_VALUES;
  return pool[Math.floor(rng() * pool.length)] ?? pool[0];
}

/**
 * Corrupts a few characters of a HUD border, separator, or panel title
 * with block/glitch glyphs while preserving exact string length.
 */
export function glitchBorderText(
  text: string,
  state: HumanityState,
  rng: () => number = Math.random
): string {
  if (state === 'stable' || text.length === 0) return text;
  const swaps = state === 'cyberpsycho' ? Math.min(text.length, 2 + Math.floor(rng() * 3)) : Math.min(text.length, 1 + Math.floor(rng() * 2));
  const chars = text.split('');
  for (let i = 0; i < swaps; i++) {
    const idx = Math.floor(rng() * chars.length);
    chars[idx] = BORDER_GLITCH_CHARS[Math.floor(rng() * BORDER_GLITCH_CHARS.length)] ?? '▓';
  }
  return chars.join('');
}

/**
 * Generates a brief paranoid/corrupted display variant of an inventory item name.
 */
export function glitchItemName(
  name: string,
  state: HumanityState,
  rng: () => number = Math.random
): string {
  if (state === 'stable' || name.length === 0) return name;

  if (state === 'cyberpsycho' && rng() < 0.55) {
    for (const entry of PARANOID_ITEM_MAP) {
      if (entry.pattern.test(name)) {
        return entry.variants[Math.floor(rng() * entry.variants.length)] ?? entry.variants[0];
      }
    }
  }

  const chars = name.toUpperCase().split('');
  const swaps = state === 'cyberpsycho' ? 3 : 2;
  for (let s = 0; s < swaps; s++) {
    const idx = Math.floor(rng() * chars.length);
    const ch = chars[idx];
    if (ch === ' ') {
      chars[idx] = '//';
    } else if (GLITCH_CHAR_MAP[ch.toLowerCase()]) {
      chars[idx] = GLITCH_CHAR_MAP[ch.toLowerCase()];
    } else {
      chars[idx] = BORDER_GLITCH_CHARS[Math.floor(rng() * BORDER_GLITCH_CHARS.length)] ?? '▓';
    }
  }
  return chars.join('');
}
