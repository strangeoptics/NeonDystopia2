import { Entity, Item, LogFn, PlayerStats, PlayerStatusKind, PlayerStatusState } from '../types';
import { B4_Z } from '../world/tiles';
import { CyberwareEffects } from './cyberwareSystem';

export const STATUS_LABELS: Record<PlayerStatusKind, string> = {
  acid: 'Acid/Poison',
  shock: 'Shock/Stun',
  burn: 'Rad/Burn',
};

export const B4_RADIATION_INTERVAL = 8;

export interface StatusTickResult {
  damaged: boolean;
  flatlined: boolean;
  damage: number;
  statusChanged: boolean;
  tickedKind?: PlayerStatusKind;
}

export function createEmptyPlayerStatuses(): PlayerStatusState {
  return { acidTurns: 0, shockTurns: 0, burnTurns: 0 };
}

export function hasAnyPlayerStatus(s: PlayerStatusState): boolean {
  return s.acidTurns > 0 || s.shockTurns > 0 || s.burnTurns > 0;
}

function hasEquippedArmor(inventory: Item[], nameFragment: string): boolean {
  return inventory.some((it) => it.category === 'armor' && it.equipped && it.name.includes(nameFragment));
}

/**
 * Inflicts a status effect on the player (refreshing duration to max of current vs new).
 */
export function inflictPlayerStatus(
  statuses: PlayerStatusState,
  kind: PlayerStatusKind,
  turns: number,
  sourceLabel: string,
  log: LogFn
): boolean {
  if (turns <= 0) return false;
  if (kind === 'acid') {
    const wasActive = statuses.acidTurns > 0;
    statuses.acidTurns = Math.max(statuses.acidTurns, turns);
    if (!wasActive) {
      log(`CORRODED! ${sourceLabel} inflicts Acid/Poison (${statuses.acidTurns}t) — use Antitox Stim!`, 'danger');
    }
    return true;
  }
  if (kind === 'shock') {
    const wasActive = statuses.shockTurns > 0;
    statuses.shockTurns = Math.max(statuses.shockTurns, turns);
    if (!wasActive) {
      log(`SHOCKED! ${sourceLabel} jolts your nerves (Stun ${statuses.shockTurns}t) — Antitox Stim purges Shock.`, 'danger');
    }
    return true;
  }
  const wasActive = statuses.burnTurns > 0;
  statuses.burnTurns = Math.max(statuses.burnTurns, turns);
  if (!wasActive) {
    log(`RAD/BURN! ${sourceLabel} inflicts Radiation Burn (${statuses.burnTurns}t, -2 ATK) — use Rad-Cleanse!`, 'danger');
  }
  return true;
}

/**
 * Cures any matching active player statuses (e.g. from Antitox Stim, Rad-Cleanse, or Abyssal Nano-Vial).
 * Returns the list of statuses that were actually active and removed.
 */
export function curePlayerStatuses(
  statuses: PlayerStatusState,
  cures: PlayerStatusKind[],
  log: LogFn
): PlayerStatusKind[] {
  const removed: PlayerStatusKind[] = [];
  for (const kind of cures) {
    if (kind === 'acid' && statuses.acidTurns > 0) {
      statuses.acidTurns = 0;
      removed.push('acid');
    } else if (kind === 'shock' && statuses.shockTurns > 0) {
      statuses.shockTurns = 0;
      removed.push('shock');
    } else if (kind === 'burn' && statuses.burnTurns > 0) {
      statuses.burnTurns = 0;
      removed.push('burn');
    }
  }
  if (removed.length > 0) {
    const names = removed.map((k) => STATUS_LABELS[k]).join(' & ');
    log(`Purged ${names}!`, 'highlight');
  }
  return removed;
}

/**
 * Consumes 1 turn of Shock/Stun when the player attempts to move/attack while shocked.
 * Returns true if the player's action was interrupted by Shock.
 */
export function consumeShockStun(statuses: PlayerStatusState, log: LogFn): boolean {
  if (statuses.shockTurns <= 0) return false;
  statuses.shockTurns = Math.max(0, statuses.shockTurns - 1);
  log(
    statuses.shockTurns > 0
      ? `Electrical spasms lock your muscles! (${statuses.shockTurns}t shock left — press 1-9 to use Antitox Stim)`
      : 'Electrical spasms jolt your limbs, costing your turn — motor control returning!',
    'danger'
  );
  return true;
}

/**
 * Advances active DoT status effects (Acid/Poison & Radiation/Burn) by 1 turn
 * and checks ambient B4 Bio-Reactor Trench radiation buildup.
 */
export function tickPlayerStatuses(
  statuses: PlayerStatusState,
  player: Entity,
  stats: PlayerStats,
  inventory: Item[],
  cyberFx: CyberwareEffects | undefined,
  turnCount: number,
  log: LogFn
): StatusTickResult {
  const hasAegis = hasEquippedArmor(inventory, 'Reactor Aegis');
  const hasBioMesh = hasEquippedArmor(inventory, 'Bio-Mesh');
  const hasScrubber = Boolean(cyberFx && cyberFx.beastDamageMultiplier < 1);

  let totalDmg = 0;
  let statusChanged = false;
  let tickedKind: PlayerStatusKind | undefined;

  // 1. Acid / Poison DoT
  if (statuses.acidTurns > 0) {
    statuses.acidTurns--;
    statusChanged = true;
    const dmg = hasScrubber || hasBioMesh || hasAegis ? 1 : 3;
    totalDmg += dmg;
    tickedKind = 'acid';
    if (statuses.acidTurns === 0) {
      log(`Acid burns for ${dmg} dmg, then finally neutralizes.`, 'info');
    } else {
      log(`Acid/Poison corrodes you for ${dmg} dmg (${statuses.acidTurns}t left).`, 'danger');
    }
  }

  // 2. Radiation / Burn DoT
  if (statuses.burnTurns > 0) {
    statuses.burnTurns--;
    statusChanged = true;
    const dmg = hasAegis ? 2 : 4;
    totalDmg += dmg;
    tickedKind = tickedKind ?? 'burn';
    if (statuses.burnTurns === 0) {
      log(`Radiation burn sears for ${dmg} dmg, then subsides.`, 'info');
    } else {
      log(`Radiation/Burn sears you for ${dmg} dmg (${statuses.burnTurns}t left, -2 ATK).`, 'danger');
    }
  }

  // 3. Ambient B4 Bio-Reactor Trench Radiation (blocked by Reactor Aegis Suit)
  if (player.z === B4_Z && turnCount > 0 && turnCount % B4_RADIATION_INTERVAL === 0 && !hasAegis) {
    if (statuses.burnTurns < 3) {
      statuses.burnTurns = 3;
      statusChanged = true;
      log(
        'GEIGER SPIKE! B4 Bio-Reactor radiation inflicts Rad/Burn (3t) — equip Reactor Aegis Suit or use Rad-Cleanse!',
        'danger'
      );
    }
  }

  if (totalDmg > 0) {
    stats.hp = Math.max(0, stats.hp - totalDmg);
    player.hitFlash = 0.18;
    const flatlined = stats.hp <= 0;
    if (flatlined) {
      log('Status affliction overwhelmed your vitals — FLATLINED! Press R to reboot at the Capsule Hotel.', 'danger');
    }
    return { damaged: true, flatlined, damage: totalDmg, statusChanged, tickedKind };
  }

  return { damaged: false, flatlined: false, damage: 0, statusChanged };
}
