import { Entity, Vehicle, WorldData } from '../types';

function rectsOverlap(
  ax: number,
  ay: number,
  aw: number,
  ah: number,
  bx: number,
  by: number,
  bw: number,
  bh: number
): boolean {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

export class TrafficSystem {
  public isOccupiedByVehicle(world: WorldData, x: number, y: number, z: number): Vehicle | undefined {
    return world.vehicles.find((v) => {
      if (v.z !== z) return false;
      const vx = Math.round(v.x);
      const vy = Math.round(v.y);
      return x >= vx && x < vx + v.width && y >= vy && y < vy + v.height;
    });
  }

  public update(world: WorldData, player: Entity, dt: number): void {
    for (const car of world.vehicles) {
      const nextX = car.x + car.dx * car.speed * dt;
      const nextY = car.y + car.dy * car.speed * dt;

      const padX = car.dx !== 0 ? 1.4 : 0.2;
      const padY = car.dy !== 0 ? 1.4 : 0.2;
      const playerBlocking =
        player.z === car.z &&
        rectsOverlap(nextX - padX, nextY - padY, car.width + padX * 2, car.height + padY * 2, player.x, player.y, 1, 1);

      let vehicleBlocking = false;
      for (const other of world.vehicles) {
        if (other === car || other.z !== car.z) continue;
        if (
          rectsOverlap(
            nextX - 1.0,
            nextY - 1.0,
            car.width + 2.0,
            car.height + 2.0,
            other.x,
            other.y,
            other.width,
            other.height
          )
        ) {
          vehicleBlocking = true;
          break;
        }
      }

      if (!playerBlocking && !vehicleBlocking) {
        car.x = nextX;
        car.y = nextY;

        if (car.dy < 0 && car.y < -car.height - 2) car.y = world.height + 2;
        else if (car.dy > 0 && car.y > world.height + 2) car.y = -car.height - 2;

        if (car.dx < 0 && car.x < -car.width - 2) car.x = world.width + 2;
        else if (car.dx > 0 && car.x > world.width + 2) car.x = -car.width - 2;
      }
    }
  }
}
