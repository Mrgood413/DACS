import { DRONE_ACCELERATION } from '../config';
import type { Entity, Point } from '../types';

const ARRIVE_DISTANCE = 0.02;

export function applyUnitMovement(entity: Entity, target: Point, speed: number, deltaSeconds: number): boolean {
  entity.steered = true;
  const dx = target.x - entity.x;
  const dy = target.y - entity.y;
  const distance = Math.hypot(dx, dy);

  if (distance > ARRIVE_DISTANCE && deltaSeconds > 0) {
    const wanted = Math.min(speed, Math.sqrt(2 * DRONE_ACCELERATION * distance), distance / deltaSeconds);
    accelerate(entity, (dx / distance) * wanted, (dy / distance) * wanted, deltaSeconds);
    entity.x += (entity.vx ?? 0) * deltaSeconds;
    entity.y += (entity.vy ?? 0) * deltaSeconds;
  }

  if (Math.hypot(target.x - entity.x, target.y - entity.y) <= ARRIVE_DISTANCE) {
    entity.x = target.x;
    entity.y = target.y;
    entity.vx = 0;
    entity.vy = 0;
    return true;
  }
  return false;
}

function accelerate(entity: Entity, wantedX: number, wantedY: number, deltaSeconds: number): void {
  const changeX = wantedX - (entity.vx ?? 0);
  const changeY = wantedY - (entity.vy ?? 0);
  const change = Math.hypot(changeX, changeY);
  const ratio = change === 0 ? 0 : Math.min(1, (DRONE_ACCELERATION * deltaSeconds) / change);
  entity.vx = (entity.vx ?? 0) + changeX * ratio;
  entity.vy = (entity.vy ?? 0) + changeY * ratio;
}

export function glideUnits(
  entities: Entity[],
  map: { width: number; height: number },
  deltaSeconds: number,
): void {
  for (const entity of entities) {
    if (!entity.steered && (entity.vx || entity.vy)) {
      accelerate(entity, 0, 0, deltaSeconds);
      entity.x = Math.max(0, Math.min(map.width - entity.width, entity.x + (entity.vx ?? 0) * deltaSeconds));
      entity.y = Math.max(0, Math.min(map.height - entity.height, entity.y + (entity.vy ?? 0) * deltaSeconds));
    }
    entity.steered = false;
  }
}
