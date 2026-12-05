import {
  BUILDING_ELECTRIC_TURRET,
  BUILDING_TURRET,
  isEnemyType,
  TILE_SIZE,
  TURRET_BULLET_COLOR,
  TURRET_BULLET_SPEED,
  TURRET_DAMAGE,
  TURRET_FIRE_INTERVAL,
  TURRET_RANGE,
} from '../config';
import { getEntityCenter } from '../entity/getEntityCenter';
import type { Bullet, Entity, EntityType } from '../types';

/** Thông tin một phát bắn của trụ súng (dùng cho hiệu ứng đạn bay). */
export type TurretShot = {
  turretId: number;
  turretType: EntityType;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  targetId: number;
  damage: number;
  killed: boolean;
};

/**
 * Tìm enemy còn sống gần trụ súng nhất trong tầm TURRET_RANGE (10 ô).
 * @param turret Thực thể trụ súng.
 * @param bugs Danh sách các enemy hiện có.
 * @returns Enemy gần nhất trong tầm, hoặc undefined nếu không có mục tiêu hợp lệ.
 */
export function findNearestTargetInRange(turret: Entity, bugs: Entity[]): Entity | undefined {
  const center = getEntityCenter(turret);
  const maxDistancePx = TURRET_RANGE * TILE_SIZE;
  let nearest: Entity | undefined;
  let nearestDist = Infinity;

  for (const bug of bugs) {
    if (bug.hp <= 0) {
      continue;
    }
    const target = getEntityCenter(bug);
    const dist = Math.hypot(target.x - center.x, target.y - center.y);
    if (dist <= maxDistancePx && dist < nearestDist) {
      nearest = bug;
      nearestDist = dist;
    }
  }

  return nearest;
}

/**
 * Cập nhật trụ súng: hạ nhiệt độ bắn, xoay nòng về phía bug gần nhất trong tầm TURRET_RANGE (10 ô),
 * và nếu hết hồi chiêu + còn đạn thì tiêu thụ 1 đạn và bắn ra viên đạn gây TURRET_DAMAGE (1 HP).
 * @param entities Danh sách thực thể (sửa ammo/cooldown/turretAimAngle của trụ tại chỗ).
 * @param deltaSeconds Thời gian khung hình (giây).
 * @param bullets Danh sách đạn đang bay (tuỳ chọn; trụ bắn sẽ đẩy đạn mới vào mảng này).
 * @param nextBulletId Bộ đếm id đạn (tuỳ chọn).
 */
export function updateTurrets(
  entities: Entity[],
  deltaSeconds: number,
  bullets: Bullet[] = [],
  nextBulletId: { current: number } = { current: 1 },
): void {
  const turrets = entities.filter(
    (entity) =>
      (entity.type === BUILDING_TURRET || entity.type === BUILDING_ELECTRIC_TURRET) && !entity.constructing,
  );
  const bugs = entities.filter((entity) => isEnemyType(entity.type) && entity.hp > 0);
  const bulletSpeedPx = TURRET_BULLET_SPEED * TILE_SIZE;
  const maxRangePx = (TURRET_RANGE + 1) * TILE_SIZE;

  for (const turret of turrets) {
    turret.cooldown = Math.max(0, (turret.cooldown ?? 0) - deltaSeconds);
    const target = findNearestTargetInRange(turret, bugs);
    if (target === undefined) {
      continue;
    }

    const center = getEntityCenter(turret);
    const targetCenter = getEntityCenter(target);
    const angle = Math.atan2(targetCenter.y - center.y, targetCenter.x - center.x);
    turret.turretAimAngle = angle;

    if (turret.cooldown > 0 || (turret.ammo ?? 0) <= 0) {
      continue;
    }

    turret.ammo = (turret.ammo ?? 0) - 1;
    turret.cooldown = TURRET_FIRE_INTERVAL;

    const muzzleOffset = TILE_SIZE * 0.45;
    const spawnX = center.x + Math.cos(angle) * muzzleOffset;
    const spawnY = center.y + Math.sin(angle) * muzzleOffset;
    bullets.push({
      id: nextBulletId.current++,
      x: spawnX,
      y: spawnY,
      prevX: spawnX,
      prevY: spawnY,
      vx: Math.cos(angle) * bulletSpeedPx,
      vy: Math.sin(angle) * bulletSpeedPx,
      targetId: target.id,
      damage: TURRET_DAMAGE,
      remainingDistance: maxRangePx,
      color: turret.type === BUILDING_ELECTRIC_TURRET ? 0x35d2e0 : TURRET_BULLET_COLOR,
    });
  }
}
