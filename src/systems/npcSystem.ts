import { spawnCredchip } from '../data/items';
import { FovSystem } from '../fov';
import { Entity, Item, LogFn, PlayerStats, PlayerStatusKind, WorldData } from '../types';
import { CyberwareEffects } from './cyberwareSystem';
import { calculateMeatValue, createMeatItem, CUT_QUALITY_META, getCutQualityForWeapon } from './sashimiSystem';
import { TrafficSystem } from './trafficSystem';

export class NpcSystem {
  private dialogueIndices = new Map<string, number>();

  public talkToNpc(npc: Entity, log: LogFn): void {
    if (npc.dialogue && npc.dialogue.length > 0) {
      const idx = this.dialogueIndices.get(npc.id) ?? 0;
      const line = npc.dialogue[idx % npc.dialogue.length];
      this.dialogueIndices.set(npc.id, idx + 1);
      log(line, 'highlight');
    } else {
      log(`${npc.name} mutters something and steps aside.`);
    }
  }

  public talkAcrossCounter(world: WorldData, player: Entity, counterName: string, log: LogFn): void {
    const nearbySpeaker = world.entities.find(
      (ent) => ent !== player && ent.z === player.z && ent.dialogue && Math.hypot(ent.x - player.x, ent.y - player.y) <= 3.5
    );
    if (nearbySpeaker) {
      this.talkToNpc(nearbySpeaker, log);
    } else {
      log(`You lean against the ${counterName.toLowerCase()}.`);
    }
  }

  public attackEnemy(
    world: WorldData,
    enemy: Entity,
    stats: PlayerStats,
    log: LogFn,
    equippedWeapon?: Item,
    cyberFx?: CyberwareEffects
  ): string | null {
    const enemyDef = enemy.defense ?? 0;
    const variance = Math.floor(Math.random() * 4) - 1; // -1..+2
    const isCrit = Math.random() < 0.15 + (cyberFx?.critChanceBonus ?? 0);
    let dmg = Math.max(1, stats.attack - enemyDef + variance);
    if (isCrit) dmg = Math.round(dmg * 1.4);

    enemy.hp = Math.max(0, (enemy.hp ?? 10) - dmg);
    enemy.hitFlash = 0.2;

    if (enemy.hp <= 0) {
      const idx = world.entities.indexOf(enemy);
      if (idx !== -1) world.entities.splice(idx, 1);

      if (enemy.meatDrop) {
        const cutQuality = cyberFx?.alwaysCleanCut ? 'clean' : getCutQualityForWeapon(equippedWeapon);
        const wasFrozen = (enemy.frozenTurns ?? 0) > 0;
        const meatItem = createMeatItem(enemy, cutQuality, Boolean(cyberFx?.cleanCutSlowDecay), wasFrozen);
        if (meatItem) {
          world.items.push({ x: enemy.x, y: enemy.y, z: enemy.z, item: meatItem });
          const cutLabel = CUT_QUALITY_META[cutQuality].label;
          const estVal = calculateMeatValue(meatItem);
          const chillTag = wasFrozen ? ' · Cryo-Chilled' : '';
          log(
            `${isCrit ? 'CRITICAL! ' : ''}Harvested ${meatItem.name} [${cutLabel}${chillTag}, 100% Fresh, ~${estVal}₵]!`,
            'highlight'
          );
          return enemy.id;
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
      log(
        `${isCrit ? 'CRITICAL! ' : ''}You flatline ${enemy.name} (${dmg} dmg)! Dropped ${bounty} Cryptos.`,
        'highlight'
      );
      return enemy.id;
    } else {
      log(
        `${isCrit ? 'CRITICAL! ' : ''}You hit ${enemy.name} for ${dmg} dmg. (${enemy.hp}/${enemy.maxHp} HP)`,
        isCrit ? 'highlight' : 'normal'
      );
      return null;
    }
  }

  /**
   * Executes one turn for all hostile NPCs on the player's Z-level within aggro range.
   * Returns true if the player was flatlined (HP reached 0).
   */
  public runEnemyTurn(
    world: WorldData,
    player: Entity,
    stats: PlayerStats,
    fov: FovSystem,
    traffic: TrafficSystem,
    log: LogFn,
    onStatsChanged: () => void,
    onEnemyAttack?: (attacker: Entity) => void,
    cyberFx?: CyberwareEffects,
    onInflictStatus?: (kind: PlayerStatusKind, turns: number, source: string) => void
  ): boolean {
    for (const ent of world.entities) {
      if (!ent.hostile || ent.z !== player.z) continue;

      // Tick tactical status effects (even if enemy is briefly outside aggro range)
      const isStunned = (ent.stunnedTurns ?? 0) > 0;
      const isFrozen = (ent.frozenTurns ?? 0) > 0;
      const isBlinded = (ent.blindedTurns ?? 0) > 0;
      const isNetted = (ent.nettedTurns ?? 0) > 0;

      if (isStunned) ent.stunnedTurns = Math.max(0, (ent.stunnedTurns ?? 0) - 1);
      if (isFrozen) ent.frozenTurns = Math.max(0, (ent.frozenTurns ?? 0) - 1);
      if (isBlinded) ent.blindedTurns = Math.max(0, (ent.blindedTurns ?? 0) - 1);
      if (isNetted) ent.nettedTurns = Math.max(0, (ent.nettedTurns ?? 0) - 1);

      if (isStunned || isFrozen) {
        continue;
      }

      const dist = Math.hypot(player.x - ent.x, player.y - ent.y);
      const aggro = ent.aggroRange ?? 8;
      if (dist > aggro) continue;

      const isSeen = fov.getVisibility(ent.z, ent.x, ent.y) === 2 || dist <= 2.2;
      if (!isSeen) continue;

      // Blinded enemies stumble randomly instead of chasing or attacking the player
      if (isBlinded) {
        if (!isNetted) {
          const randDirs = [
            [0, -1],
            [0, 1],
            [-1, 0],
            [1, 0],
          ];
          const [rx, ry] = randDirs[Math.floor(Math.random() * randDirs.length)];
          const nx = ent.x + rx;
          const ny = ent.y + ry;
          if (
            nx >= 0 &&
            ny >= 0 &&
            nx < world.width &&
            ny < world.height &&
            world.tiles[ent.z][ny][nx].walkable &&
            !traffic.isOccupiedByVehicle(world, nx, ny, ent.z) &&
            !world.entities.some((o) => o.z === ent.z && o.x === nx && o.y === ny)
          ) {
            ent.x = nx;
            ent.y = ny;
          }
        }
        continue;
      }

      // Tactical Bait AI: Underground creatures (meatDrop) are lured by dropped meat on the floor!
      if (ent.meatDrop) {
        let nearestBaitIdx = -1;
        let nearestBaitDist = 6.5;
        for (let bi = 0; bi < world.items.length; bi++) {
          const wi = world.items[bi];
          if (wi.z !== ent.z || wi.item.category !== 'meat') continue;
          const bDist = Math.hypot(wi.x - ent.x, wi.y - ent.y);
          if (bDist < nearestBaitDist) {
            nearestBaitDist = bDist;
            nearestBaitIdx = bi;
          }
        }
        if (nearestBaitIdx !== -1) {
          const bait = world.items[nearestBaitIdx];
          if (Math.max(Math.abs(bait.x - ent.x), Math.abs(bait.y - ent.y)) <= 1) {
            world.items.splice(nearestBaitIdx, 1);
            log(`${ent.name} is distracted devouring the dropped ${bait.item.name}!`, 'info');
            continue;
          }
          // Step toward the bait instead of the player
          const bx = Math.sign(bait.x - ent.x);
          const by = Math.sign(bait.y - ent.y);
          const bnx = ent.x + bx;
          const bny = ent.y + by;
          if (
            bnx >= 0 &&
            bny >= 0 &&
            bnx < world.width &&
            bny < world.height &&
            world.tiles[ent.z][bny][bnx].walkable &&
            !world.entities.some((o) => o.z === ent.z && o.x === bnx && o.y === bny)
          ) {
            ent.x = bnx;
            ent.y = bny;
            continue;
          }
        }
      }

      // Adjacent (including diagonally): attack player!
      if (Math.max(Math.abs(player.x - ent.x), Math.abs(player.y - ent.y)) === 1) {
        onEnemyAttack?.(ent);
        if (cyberFx && cyberFx.dodgeChance > 0 && Math.random() < cyberFx.dodgeChance) {
          log(`Synaptic Evade! You dodge ${ent.name}'s strike!`, 'info');
          continue;
        }
        const variance = Math.floor(Math.random() * 3) - 1;
        let dmg = Math.max(1, (ent.attack ?? 6) - stats.defense + variance);
        if (ent.meatDrop && cyberFx && cyberFx.beastDamageMultiplier < 1) {
          dmg = Math.max(1, Math.round(dmg * cyberFx.beastDamageMultiplier));
        }
        stats.hp = Math.max(0, stats.hp - dmg);
        player.hitFlash = 0.22;
        onStatsChanged();

        if (stats.hp <= 0) {
          log(`${ent.name} hits you for ${dmg} dmg — FLATLINED! Press R to reboot at the Capsule Hotel.`, 'danger');
          return true;
        } else {
          log(`${ent.name} strikes you for ${dmg} dmg! (${stats.hp}/${stats.maxHp} HP)`, 'danger');
          if (ent.onHitStatus && onInflictStatus && Math.random() < ent.onHitStatus.chance) {
            onInflictStatus(ent.onHitStatus.kind, ent.onHitStatus.turns, ent.name);
          }
        }
        continue;
      }

      // Netted enemies cannot move (they can still attack if adjacent above)
      if (isNetted) {
        continue;
      }

      // Greedy 8-directional pursuit step with diagonal corner-cutting prevention
      const stepX = Math.sign(player.x - ent.x);
      const stepY = Math.sign(player.y - ent.y);
      const candidates: Array<[number, number]> = [];
      if (stepX !== 0 && stepY !== 0) candidates.push([stepX, stepY]);
      if (Math.abs(player.x - ent.x) >= Math.abs(player.y - ent.y)) {
        candidates.push([stepX, 0], [0, stepY]);
      } else {
        candidates.push([0, stepY], [stepX, 0]);
      }

      for (const [cx, cy] of candidates) {
        if (cx === 0 && cy === 0) continue;
        const nx = ent.x + cx;
        const ny = ent.y + cy;
        if (nx < 0 || ny < 0 || nx >= world.width || ny >= world.height) continue;
        if (cx !== 0 && cy !== 0) {
          if (!world.tiles[ent.z][ent.y][nx].walkable && !world.tiles[ent.z][ny][ent.x].walkable) {
            continue;
          }
        }
        const tile = world.tiles[ent.z][ny][nx];
        if (!tile.walkable) continue;
        if (traffic.isOccupiedByVehicle(world, nx, ny, ent.z)) continue;
        if (world.entities.some((o) => o.z === ent.z && o.x === nx && o.y === ny)) continue;
        ent.x = nx;
        ent.y = ny;
        break;
      }
    }
    return false;
  }

  /**
   * Real-time ambient update: hit-flash decay, receptionist pacing, neutral citizen & drone wandering.
   */
  public updateAmbient(world: WorldData, traffic: TrafficSystem, dt: number): void {
    const dirs = [
      [0, -1],
      [0, 1],
      [-1, 0],
      [1, 0],
      [0, 0],
    ];

    for (const ent of world.entities) {
      if (ent.hitFlash && ent.hitFlash > 0) {
        ent.hitFlash = Math.max(0, ent.hitFlash - dt);
      }
      if (ent.kind === 'player' || ent.hostile) continue;

      if (ent.kind === 'receptionist') {
        ent.aiTimer = (ent.aiTimer ?? 2.5) - dt;
        if (ent.aiTimer <= 0) {
          ent.aiTimer = 2.2 + Math.random() * 2.5;
          const baseY = ent.homeY ?? ent.y;
          const targetY = ent.y === baseY ? baseY + 1 : baseY;
          if (targetY >= 0 && targetY < world.height && world.tiles[ent.z][targetY][ent.x].walkable) {
            ent.y = targetY;
          }
        }
        continue;
      }

      // Named shopkeepers / ripperdoc remain near their station
      if (ent.dialogue && ent.kind === 'guest') {
        continue;
      }

      ent.aiTimer = (ent.aiTimer ?? 1.0) - dt;
      if (ent.aiTimer > 0) continue;
      ent.aiTimer = ent.kind === 'drone' ? 0.55 + Math.random() * 0.45 : 0.9 + Math.random() * 1.1;

      const [dx, dy] = dirs[Math.floor(Math.random() * dirs.length)];
      if (dx === 0 && dy === 0) continue;

      const nx = ent.x + dx;
      const ny = ent.y + dy;
      if (nx < 1 || ny < 1 || nx >= world.width - 1 || ny >= world.height - 1) continue;

      const tile = world.tiles[ent.z][ny][nx];
      if (!tile.walkable) continue;
      if (ent.kind === 'citizen' && tile.kind === 'asphalt') continue;
      if (traffic.isOccupiedByVehicle(world, nx, ny, ent.z)) continue;
      if (world.entities.some((o) => o.z === ent.z && o.x === nx && o.y === ny)) continue;

      ent.x = nx;
      ent.y = ny;
    }
  }
}
