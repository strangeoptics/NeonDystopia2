import { spawnCredchip } from '../data/items';
import { FovSystem } from '../fov';
import {
  CombatVfx,
  CutQuality,
  Entity,
  Item,
  LogFn,
  RangedWeaponKind,
  RGB,
  TacticalToolKind,
  Tile,
  WorldData,
} from '../types';
import { calculateMeatValue, createMeatItem, CUT_QUALITY_META } from './sashimiSystem';

export interface LineOfFireResult {
  cells: Array<{ x: number; y: number }>;
  blocked: boolean;
  stopX: number;
  stopY: number;
}

export interface TacticalExecutionResult {
  executed: boolean;
  inventoryChanged: boolean;
  killedEnemies: Array<{ enemy: Entity; cutQuality: CutQuality }>;
  hitEnemies: Entity[];
  vfx?: CombatVfx;
  rangedSfx?: RangedWeaponKind;
  blastSfx?: TacticalToolKind;
}

export function tileBlocksProjectile(tile: Tile): boolean {
  return (
    tile.kind === 'wall' ||
    tile.kind === 'door_closed' ||
    tile.kind === 'hatch_closed' ||
    tile.kind === 'window' ||
    tile.kind === 'hvac'
  );
}

/**
 * Traces a Bresenham line from (x0, y0) to (x1, y1) on level z.
 * Excludes the starting tile (x0, y0) from `cells`.
 */
export function traceLineOfFire(
  world: WorldData,
  z: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number
): LineOfFireResult {
  const cells: Array<{ x: number; y: number }> = [];
  let x = x0;
  let y = y0;
  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;

  let stopX = x0;
  let stopY = y0;

  while (x !== x1 || y !== y1) {
    const e2 = err * 2;
    if (e2 > -dy) {
      err -= dy;
      x += sx;
    }
    if (e2 < dx) {
      err += dx;
      y += sy;
    }

    if (x < 0 || y < 0 || x >= world.width || y >= world.height) {
      return { cells, blocked: true, stopX, stopY };
    }

    const tile = world.tiles[z][y][x];
    if (tileBlocksProjectile(tile)) {
      return { cells, blocked: true, stopX, stopY };
    }

    cells.push({ x, y });
    stopX = x;
    stopY = y;
  }

  return { cells, blocked: false, stopX, stopY };
}

/**
 * Returns visible hostiles on the player's Z-level within `range`, sorted nearest first.
 */
export function getVisibleHostilesInRange(
  world: WorldData,
  player: Entity,
  fov: FovSystem,
  range: number
): Entity[] {
  const found: Array<{ ent: Entity; dist: number }> = [];
  for (const ent of world.entities) {
    if (!ent.hostile || ent.z !== player.z) continue;
    if (fov.getVisibility(ent.z, ent.x, ent.y) !== 2) continue;
    const dist = Math.hypot(ent.x - player.x, ent.y - player.y);
    if (dist <= range + 0.35) {
      found.push({ ent, dist });
    }
  }
  found.sort((a, b) => a.dist - b.dist);
  return found.map((f) => f.ent);
}

/**
 * Applies Cryo-Chill to a meat item, slowing its freshness decay by 40%.
 * Returns true if the meat was newly chilled.
 */
export function chillMeatItem(meat: Item): boolean {
  if (meat.category !== 'meat' || meat.cryoChilled) return false;
  meat.cryoChilled = true;
  if (meat.decayPerTurn !== undefined) {
    meat.decayPerTurn = Number((meat.decayPerTurn * 0.6).toFixed(3));
  }
  return true;
}

function finalizeTacticalKill(
  world: WorldData,
  enemy: Entity,
  cutQuality: CutQuality,
  cryoChilled: boolean,
  dmg: number,
  sourceLabel: string,
  log: LogFn
): void {
  const idx = world.entities.indexOf(enemy);
  if (idx !== -1) world.entities.splice(idx, 1);

  if (enemy.meatDrop) {
    const meatItem = createMeatItem(enemy, cutQuality, false, cryoChilled);
    if (meatItem) {
      world.items.push({ x: enemy.x, y: enemy.y, z: enemy.z, item: meatItem });
      const cutLabel = CUT_QUALITY_META[cutQuality].label;
      const estVal = calculateMeatValue(meatItem);
      const chillTag = cryoChilled ? ' · Cryo-Chilled' : '';
      log(
        `${sourceLabel} flatlines ${enemy.name}! Harvested ${meatItem.name} [${cutLabel}${chillTag}, ~${estVal}₵].`,
        'highlight'
      );
      return;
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
  log(`${sourceLabel} flatlines ${enemy.name} (${dmg} dmg)! Dropped ${bounty} Cryptos.`, 'highlight');
}

function getBlastColor(kind: TacticalToolKind): RGB {
  if (kind === 'emp') return { r: 85, g: 215, b: 255 };
  if (kind === 'flashbang') return { r: 255, g: 245, b: 145 };
  return { r: 125, g: 240, b: 255 };
}

function getBeamColor(kind: RangedWeaponKind): RGB {
  if (kind === 'taser') return { r: 95, g: 230, b: 255 };
  return { r: 245, g: 190, b: 85 };
}

/**
 * Executes a ranged weapon shot or tactical grenade/capsule throw from `inventory[slotIdx]`
 * toward `(targetX, targetY)`.
 */
export function executeTacticalAction(
  world: WorldData,
  player: Entity,
  inventory: Item[],
  slotIdx: number,
  targetX: number,
  targetY: number,
  log: LogFn
): TacticalExecutionResult {
  const item = inventory[slotIdx];
  if (!item || (item.category !== 'ranged' && item.category !== 'tactical')) {
    return { executed: false, inventoryChanged: false, killedEnemies: [], hitEnemies: [] };
  }

  const range = item.range ?? 6;
  const dist = Math.hypot(targetX - player.x, targetY - player.y);
  if (dist > range + 0.35) {
    log(`Target out of range (max ${range} tiles).`, 'danger');
    return { executed: false, inventoryChanged: false, killedEnemies: [], hitEnemies: [] };
  }

  const lof = traceLineOfFire(world, player.z, player.x, player.y, targetX, targetY);
  if (lof.blocked) {
    log('Line of fire is blocked by a solid obstacle!', 'danger');
    return { executed: false, inventoryChanged: false, killedEnemies: [], hitEnemies: [] };
  }

  // --- 1. Ranged Weapon (Taser Pistol / Harpoon Net-Gun) ---
  if (item.category === 'ranged' && item.rangedKind) {
    if (targetX === player.x && targetY === player.y) {
      log('Select a tile away from yourself to fire.', 'info');
      return { executed: false, inventoryChanged: false, killedEnemies: [], hitEnemies: [] };
    }

    const ammo = item.ammo ?? 0;
    if (ammo <= 0) {
      log(`${item.name} is out of ammo! Reload with a Tactical Ammo Cell or buy one at Ripperdoc Vance.`, 'danger');
      return { executed: false, inventoryChanged: false, killedEnemies: [], hitEnemies: [] };
    }

    // Find first hostile along the line of fire
    let hitEnemy: Entity | undefined;
    let impactX = targetX;
    let impactY = targetY;
    for (const cell of lof.cells) {
      const found = world.entities.find((e) => e.hostile && e.z === player.z && e.x === cell.x && e.y === cell.y);
      if (found) {
        hitEnemy = found;
        impactX = cell.x;
        impactY = cell.y;
        break;
      }
    }

    item.ammo = ammo - 1;
    const vfx: CombatVfx = {
      kind: 'beam',
      x0: player.x,
      y0: player.y,
      x1: impactX,
      y1: impactY,
      z: player.z,
      radius: 0,
      color: getBeamColor(item.rangedKind),
      life: 0.28,
      maxLife: 0.28,
    };

    if (!hitEnemy) {
      log(`You fire ${item.name} — the shot hits empty air (${item.ammo}/${item.maxAmmo} ammo).`, 'info');
      return {
        executed: true,
        inventoryChanged: true,
        killedEnemies: [],
        hitEnemies: [],
        vfx,
        rangedSfx: item.rangedKind,
      };
    }

    const baseDmg = item.rangedDamage ?? 9;
    const cyberBonus = item.rangedKind === 'taser' && hitEnemy.cybernetic ? 4 : 0;
    const armorMitigation = Math.floor((hitEnemy.defense ?? 0) * 0.5);
    const dmg = Math.max(2, baseDmg + cyberBonus - armorMitigation);

    hitEnemy.hp = Math.max(0, (hitEnemy.hp ?? 10) - dmg);
    hitEnemy.hitFlash = 0.22;

    if (item.rangedKind === 'taser') {
      const stunDur = hitEnemy.cybernetic ? 3 : 2;
      hitEnemy.stunnedTurns = Math.max(hitEnemy.stunnedTurns ?? 0, stunDur);
    } else if (item.rangedKind === 'harpoon') {
      hitEnemy.nettedTurns = Math.max(hitEnemy.nettedTurns ?? 0, 4);
    }

    const killedEnemies: Array<{ enemy: Entity; cutQuality: CutQuality }> = [];
    if (hitEnemy.hp <= 0) {
      const wasFrozen = (hitEnemy.frozenTurns ?? 0) > 0;
      // Ranged projectiles always inflict Mangled Cut as the tactical trade-off
      finalizeTacticalKill(world, hitEnemy, 'mangled', wasFrozen, dmg, item.name, log);
      killedEnemies.push({ enemy: hitEnemy, cutQuality: 'mangled' });
    } else {
      const statusMsg =
        item.rangedKind === 'taser'
          ? `STUNNED ${hitEnemy.stunnedTurns}t${hitEnemy.cybernetic ? ' [CYBER VULN]' : ''}`
          : `NETTED ${hitEnemy.nettedTurns}t`;
      log(
        `${item.name} hits ${hitEnemy.name} for ${dmg} dmg — ${statusMsg}! (${hitEnemy.hp}/${hitEnemy.maxHp} HP · ${item.ammo}/${item.maxAmmo} ammo)`,
        'highlight'
      );
    }

    return {
      executed: true,
      inventoryChanged: true,
      killedEnemies,
      hitEnemies: [hitEnemy],
      vfx,
      rangedSfx: item.rangedKind,
    };
  }

  // --- 2. Tactical Throwable Tool (EMP / Flashbang / Cryo-Capsule) ---
  if (item.category === 'tactical' && item.tacticalKind) {
    const kind = item.tacticalKind;
    const radius = item.aoeRadius ?? 2;
    const charges = item.charges ?? 1;
    if (charges <= 1) {
      inventory.splice(slotIdx, 1);
    } else {
      item.charges = charges - 1;
    }

    const targets = world.entities.filter(
      (e) => e.hostile && e.z === player.z && Math.hypot(e.x - targetX, e.y - targetY) <= radius + 0.35
    );

    const killedEnemies: Array<{ enemy: Entity; cutQuality: CutQuality }> = [];
    const hitEnemies: Entity[] = [];

    if (kind === 'emp') {
      let cyberHits = 0;
      let organicHits = 0;
      for (const enemy of targets) {
        hitEnemies.push(enemy);
        const isCyber = Boolean(enemy.cybernetic);
        const dmg = isCyber ? 16 : 6;
        const stunDur = isCyber ? 5 : 2;
        if (isCyber) cyberHits++;
        else organicHits++;

        enemy.hp = Math.max(0, (enemy.hp ?? 10) - dmg);
        enemy.hitFlash = 0.25;
        enemy.stunnedTurns = Math.max(enemy.stunnedTurns ?? 0, stunDur);

        if (enemy.hp <= 0) {
          const wasFrozen = (enemy.frozenTurns ?? 0) > 0;
          finalizeTacticalKill(world, enemy, 'mangled', wasFrozen, dmg, 'EMP Blast', log);
          killedEnemies.push({ enemy, cutQuality: 'mangled' });
        }
      }

      if (targets.length === 0) {
        log('EMP Grenade detonates with a crackling blue surge — no hostiles in blast radius.', 'info');
      } else {
        const parts: string[] = [];
        if (cyberHits > 0) parts.push(`${cyberHits} cyber-hostile${cyberHits > 1 ? 's' : ''} fried (STUN 5t, 16 dmg)`);
        if (organicHits > 0) parts.push(`${organicHits} organic${organicHits > 1 ? 's' : ''} shocked (STUN 2t, 6 dmg)`);
        log(`EMP DETONATION! ${parts.join(' · ')}.`, 'highlight');
      }
    } else if (kind === 'flashbang') {
      for (const enemy of targets) {
        hitEnemies.push(enemy);
        enemy.hitFlash = 0.22;
        enemy.blindedTurns = Math.max(enemy.blindedTurns ?? 0, 4);
      }

      if (targets.length === 0) {
        log('Flashbang detonates in a blinding strobe — no hostiles caught in the flash.', 'info');
      } else {
        log(
          `FLASHBANG! ${targets.length} hostile${targets.length > 1 ? 's' : ''} blinded & disoriented for 4 turns!`,
          'highlight'
        );
      }
    } else if (kind === 'cryo') {
      for (const enemy of targets) {
        hitEnemies.push(enemy);
        const dmg = 8;
        enemy.hp = Math.max(0, (enemy.hp ?? 10) - dmg);
        enemy.hitFlash = 0.25;
        enemy.frozenTurns = Math.max(enemy.frozenTurns ?? 0, 4);

        if (enemy.hp <= 0) {
          finalizeTacticalKill(world, enemy, 'mangled', true, dmg, 'Cryo-Capsule', log);
          killedEnemies.push({ enemy, cutQuality: 'mangled' });
        }
      }

      // Chill ground meat within blast radius
      let chilledGround = 0;
      for (const wi of world.items) {
        if (wi.z !== player.z || wi.item.category !== 'meat') continue;
        if (Math.hypot(wi.x - targetX, wi.y - targetY) <= radius + 0.35) {
          if (chillMeatItem(wi.item)) chilledGround++;
        }
      }

      // If player is within blast radius, chill carried meat too (without hurting player)
      let chilledCarried = 0;
      if (Math.hypot(player.x - targetX, player.y - targetY) <= radius + 0.35) {
        for (const invItem of inventory) {
          if (invItem.category === 'meat' && chillMeatItem(invItem)) {
            chilledCarried++;
          }
        }
      }

      const summary: string[] = [];
      if (targets.length > 0) {
        summary.push(`${targets.length} hostile${targets.length > 1 ? 's' : ''} FROZEN 4t (8 dmg, cryo-harvest active)`);
      }
      if (chilledCarried > 0) {
        summary.push(`${chilledCarried} carried cut${chilledCarried > 1 ? 's' : ''} cryo-chilled (-40% decay)`);
      }
      if (chilledGround > 0) {
        summary.push(`${chilledGround} ground cut${chilledGround > 1 ? 's' : ''} cryo-chilled`);
      }
      if (summary.length === 0) {
        log('Cryo-Capsule shatters into a cloud of liquid nitrogen mist.', 'info');
      } else {
        log(`CRYO BURST! ${summary.join(' · ')}.`, 'highlight');
      }
    }

    const vfx: CombatVfx = {
      kind: 'blast',
      x0: player.x,
      y0: player.y,
      x1: targetX,
      y1: targetY,
      z: player.z,
      radius,
      color: getBlastColor(kind),
      life: 0.38,
      maxLife: 0.38,
    };

    return {
      executed: true,
      inventoryChanged: true,
      killedEnemies,
      hitEnemies,
      vfx,
      blastSfx: kind,
    };
  }

  return { executed: false, inventoryChanged: false, killedEnemies: [], hitEnemies: [] };
}
