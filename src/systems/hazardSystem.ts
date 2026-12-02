import { spawnCredchip } from '../data/items';
import { CutQuality, Entity, Item, LogFn, PlayerStats, PlayerStatusKind, TileKind, WorldData } from '../types';
import { B4_Z } from '../world/tiles';
import { CyberwareEffects } from './cyberwareSystem';
import { calculateMeatValue, createMeatItem, CUT_QUALITY_META } from './sashimiSystem';

export const STEAM_VENT_CYCLE = 3;

export type HazardKind = 'acid' | 'shock' | 'steam';

export interface PlayerHazardResult {
  damaged: boolean;
  flatlined: boolean;
  damage: number;
  hazardKind?: HazardKind;
  inflictStatus?: { kind: PlayerStatusKind; turns: number; source: string };
}

export interface EnemyHazardKill {
  enemy: Entity;
  cutQuality: CutQuality;
}

export function isHazardTile(kind: TileKind): boolean {
  return kind === 'hazard_acid' || kind === 'hazard_shock' || kind === 'hazard_steam';
}

/**
 * Steam vents erupt on every 3rd turn (0, 3, 6, ...), warn on (2, 5, 8, ...),
 * and are safe on (1, 4, 7, ...).
 */
export function isSteamVentActive(turnCount: number): boolean {
  return turnCount > 0 && turnCount % STEAM_VENT_CYCLE === 0;
}

export function isSteamVentWarning(turnCount: number): boolean {
  return turnCount % STEAM_VENT_CYCLE === STEAM_VENT_CYCLE - 1;
}

export function getHazardStatusTag(kind: TileKind, turnCount: number): string | null {
  if (kind === 'hazard_acid') return '[HAZARD: CORROSIVE ACID]';
  if (kind === 'hazard_shock') return '[HAZARD: LIVE VOLTAGE]';
  if (kind === 'hazard_steam') {
    if (isSteamVentActive(turnCount)) return '[HAZARD: ERUPTING NOW!]';
    if (isSteamVentWarning(turnCount)) return '[HAZARD: PRESSURIZING — ERUPTS NEXT TURN]';
    return '[HAZARD: STEAM VENT — SAFE (COOLDOWN)]';
  }
  return null;
}

function hasEquippedArmor(inventory: Item[], nameFragment: string): boolean {
  return inventory.some((it) => it.category === 'armor' && it.equipped && it.name.includes(nameFragment));
}

/**
 * Applies environmental hazard damage/warnings if the player is standing on a hazard tile.
 */
export function applyPlayerHazardTurn(
  world: WorldData,
  player: Entity,
  stats: PlayerStats,
  inventory: Item[],
  cyberFx: CyberwareEffects | undefined,
  turnCount: number,
  log: LogFn
): PlayerHazardResult {
  const tile = world.tiles[player.z]?.[player.y]?.[player.x];
  if (!tile || !isHazardTile(tile.kind)) {
    return { damaged: false, flatlined: false, damage: 0 };
  }

  const hasAegis = hasEquippedArmor(inventory, 'Reactor Aegis');
  const hasBioMesh = hasEquippedArmor(inventory, 'Bio-Mesh');
  const hasScrubber = Boolean(cyberFx && cyberFx.beastDamageMultiplier < 1);
  const defMit = Math.floor(stats.defense / 4);

  if (tile.kind === 'hazard_acid') {
    let dmg = Math.max(1, 5 - defMit);
    if (hasScrubber || hasBioMesh || hasAegis) {
      dmg = Math.max(1, Math.round(dmg * 0.5));
    }
    stats.hp = Math.max(0, stats.hp - dmg);
    player.hitFlash = 0.2;
    const flatlined = stats.hp <= 0;
    log(
      flatlined
        ? `Corrosive acid burns through your boots (-${dmg} HP) — FLATLINED! Press R to reboot.`
        : `Acid puddle sizzles at your boots for ${dmg} dmg! (${stats.hp}/${stats.maxHp} HP)`,
      'danger'
    );
    return {
      damaged: true,
      flatlined,
      damage: dmg,
      hazardKind: 'acid',
      inflictStatus: flatlined ? undefined : { kind: 'acid', turns: 3, source: 'Acid Puddle' },
    };
  }

  if (tile.kind === 'hazard_shock') {
    let dmg = Math.max(1, 6 - defMit);
    if (hasAegis) {
      dmg = Math.max(1, Math.round(dmg * 0.5));
    }
    stats.hp = Math.max(0, stats.hp - dmg);
    player.hitFlash = 0.2;
    const flatlined = stats.hp <= 0;
    log(
      flatlined
        ? `Live sewer voltage fries your nervous system (-${dmg} HP) — FLATLINED! Press R to reboot.`
        : `Electrified runoff jolts you for ${dmg} shock dmg! (${stats.hp}/${stats.maxHp} HP)`,
      'danger'
    );
    return {
      damaged: true,
      flatlined,
      damage: dmg,
      hazardKind: 'shock',
      inflictStatus: !flatlined && Math.random() < 0.5 ? { kind: 'shock', turns: 1, source: 'Electrified Runoff' } : undefined,
    };
  }

  // hazard_steam
  if (isSteamVentActive(turnCount)) {
    const baseDmg = player.z === B4_Z ? 9 : 7;
    let dmg = Math.max(2, baseDmg - defMit);
    if (hasAegis) {
      dmg = Math.max(1, Math.round(dmg * 0.5));
    }
    stats.hp = Math.max(0, stats.hp - dmg);
    player.hitFlash = 0.22;
    const flatlined = stats.hp <= 0;
    log(
      flatlined
        ? `A scalding steam jet engulfs you (-${dmg} HP) — FLATLINED! Press R to reboot.`
        : `Leaking steam pipe ERUPTS beneath you for ${dmg} burn dmg! (${stats.hp}/${stats.maxHp} HP)`,
      'danger'
    );
    return {
      damaged: true,
      flatlined,
      damage: dmg,
      hazardKind: 'steam',
      inflictStatus: flatlined ? undefined : { kind: 'burn', turns: 3, source: 'Steam Pipe' },
    };
  }

  if (isSteamVentWarning(turnCount)) {
    log('Pressurized steam hisses loudly under the grate — move off before it erupts next turn!', 'info');
  }
  return { damaged: false, flatlined: false, damage: 0 };
}

function isAcidImmune(enemy: Entity): boolean {
  return enemy.id.startsWith('toxic_slime');
}

function isShockImmune(enemy: Entity): boolean {
  return enemy.id.startsWith('wire_leech') || enemy.id.startsWith('plasma_nautilus');
}

/**
 * Applies environmental hazard effects to hostile enemies on `playerZ`.
 * Returns any enemies killed by hazards so the game controller can record them.
 */
export function applyEnemyHazardTurn(
  world: WorldData,
  playerZ: number,
  turnCount: number,
  log: LogFn
): EnemyHazardKill[] {
  const kills: EnemyHazardKill[] = [];
  const steamActive = isSteamVentActive(turnCount);

  for (let i = world.entities.length - 1; i >= 0; i--) {
    const enemy = world.entities[i];
    if (!enemy.hostile || enemy.z !== playerZ) continue;
    const tile = world.tiles[enemy.z]?.[enemy.y]?.[enemy.x];
    if (!tile || !isHazardTile(tile.kind)) continue;

    let dmg = 0;
    let sourceLabel = '';
    let cutQuality: CutQuality = 'mangled';

    if (tile.kind === 'hazard_acid') {
      if (isAcidImmune(enemy)) continue;
      dmg = 5;
      sourceLabel = 'Acid puddle';
    } else if (tile.kind === 'hazard_shock') {
      if (isShockImmune(enemy)) continue;
      const isCyber = Boolean(enemy.cybernetic);
      dmg = isCyber ? 10 : 6;
      sourceLabel = 'Electrified runoff';
      if (isCyber) {
        enemy.stunnedTurns = Math.max(enemy.stunnedTurns ?? 0, 1);
      }
    } else if (tile.kind === 'hazard_steam') {
      if (!steamActive) continue;
      dmg = playerZ === B4_Z ? 9 : 7;
      sourceLabel = 'Steam eruption';
      cutQuality = 'seared';
    }

    if (dmg <= 0) continue;

    enemy.hp = Math.max(0, (enemy.hp ?? 10) - dmg);
    enemy.hitFlash = 0.2;

    if (enemy.hp <= 0) {
      world.entities.splice(i, 1);
      if (enemy.meatDrop) {
        const wasFrozen = (enemy.frozenTurns ?? 0) > 0;
        const meatItem = createMeatItem(enemy, cutQuality, false, wasFrozen);
        if (meatItem) {
          world.items.push({ x: enemy.x, y: enemy.y, z: enemy.z, item: meatItem });
          const cutLabel = CUT_QUALITY_META[cutQuality].label;
          const estVal = calculateMeatValue(meatItem);
          log(
            `${sourceLabel} kills ${enemy.name}! Dropped ${meatItem.name} [${cutLabel}, ~${estVal}₵].`,
            'highlight'
          );
          kills.push({ enemy, cutQuality });
          continue;
        }
      }
      const bounty = enemy.lootCryptos ?? 5;
      world.items.push(
        spawnCredchip(
          bounty,
          enemy.x,
          enemy.y,
          enemy.z,
          `Credchip (${bounty} Cryptos)`,
          `Dropped by ${enemy.name}. Worth ${bounty} Cryptos.`
        )
      );
      log(`${sourceLabel} flatlines ${enemy.name}! Dropped ${bounty} Cryptos.`, 'highlight');
      kills.push({ enemy, cutQuality });
    } else {
      const stunNote = tile.kind === 'hazard_shock' && enemy.cybernetic ? ' (STUNNED)' : '';
      log(`${sourceLabel} burns ${enemy.name} for ${dmg} dmg${stunNote}.`, 'info');
    }
  }

  return kills;
}
