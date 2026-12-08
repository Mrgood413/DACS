import { isEnemyType, TILE_SIZE, TURRET_BULLET_HIT_RADIUS, TURRET_BULLET_SPEED } from '../config';
import { getEntityCenter } from '../entity/getEntityCenter';
import type { Bullet, Entity, EnvironmentMap } from '../types';
import { hasClearShot } from './hasClearShot';

/**
 * Khoảng cách nhỏ nhất từ tâm điểm P tới đoạn thẳng AB (tính bằng pixel).
 * Dùng để kiểm tra va chạm viên đạn di chuyển nhanh không bị xuyên qua mục tiêu.
 */
function distancePointToSegment(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): number {
  const abx = bx - ax;
  const aby = by - ay;
  const lenSq = abx * abx + aby * aby;
  if (lenSq <= 0) {
    return Math.hypot(px - ax, py - ay);
  }
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / lenSq));
  const closestX = ax + abx * t;
  const closestY = ay + aby * t;
  return Math.hypot(px - closestX, py - closestY);
}

/** Một viên đạn vừa trúng địch: điểm trúng, hướng bay và kẻ bị trúng (dùng cho hiệu ứng). */
export type BulletHit = { x: number; y: number; angle: number; enemyId: number };

/**
 * Cập nhật quỹ đạo đạn, kiểm tra trúng bug, trừ máu và xoá bug đã chết (hp <= 0) khỏi danh sách thực thể.
 * @param bullets Danh sách đạn đang bay (sửa tại chỗ: xoá viên đã trúng hoặc hết tầm).
 * @param entities Danh sách thực thể (sửa tại chỗ: trừ hp bug trúng đạn và xoá bug đã chết).
 * @param deltaSeconds Thời gian khung hình (giây).
 * @returns Mảng ID của các enemy đã bị tiêu diệt để lớp hiển thị gỡ bỏ.
 */
export function updateBullets(
  bullets: Bullet[],
  entities: Entity[],
  deltaSeconds: number,
  hits: BulletHit[] = [],
  map?: EnvironmentMap,
): number[] {
  if (bullets.length === 0 || deltaSeconds <= 0) {
    return [];
  }

  const hitRadiusPx = TURRET_BULLET_HIT_RADIUS * TILE_SIZE;
  const speedPx = TURRET_BULLET_SPEED * TILE_SIZE;
  const bugs = entities.filter((e) => isEnemyType(e.type) && e.hp > 0);
  const deadIds: number[] = [];

  for (let i = bullets.length - 1; i >= 0; i--) {
    const bullet = bullets[i];
    bullet.prevX = bullet.x;
    bullet.prevY = bullet.y;

    // Bám nhẹ theo mục tiêu nếu mục tiêu còn sống để đạn không trượt khi bug rẽ hướng.
    const lockedTarget = bugs.find((b) => b.id === bullet.targetId && b.hp > 0);
    if (lockedTarget !== undefined) {
      const targetCenter = getEntityCenter(lockedTarget);
      const dx = targetCenter.x - bullet.x;
      const dy = targetCenter.y - bullet.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 0.001) {
        bullet.vx = (dx / dist) * speedPx;
        bullet.vy = (dy / dist) * speedPx;
      }
    }

    const stepX = bullet.vx * deltaSeconds;
    const stepY = bullet.vy * deltaSeconds;
    const stepDist = Math.hypot(stepX, stepY);
    bullet.x += stepX;
    bullet.y += stepY;
    bullet.remainingDistance -= stepDist;

    let hitBug: Entity | undefined;
    let closestHitDist = Infinity;
    for (const bug of bugs) {
      if (bug.hp <= 0) {
        continue;
      }
      const center = getEntityCenter(bug);
      const dist = distancePointToSegment(
        center.x,
        center.y,
        bullet.prevX,
        bullet.prevY,
        bullet.x,
        bullet.y,
      );
      if (dist <= hitRadiusPx && dist < closestHitDist) {
        hitBug = bug;
        closestHitDist = dist;
      }
    }

    // Đạn chạm tường địa hình trước khi tới địch thì mất.
    if (map !== undefined) {
      const end = hitBug === undefined ? { x: bullet.x, y: bullet.y } : getEntityCenter(hitBug);
      if (!hasClearShot(map, { x: bullet.prevX, y: bullet.prevY }, end)) {
        bullets.splice(i, 1);
        continue;
      }
    }

    if (hitBug !== undefined) {
      // Điểm trúng = điểm trên đoạn đường đạn gần tâm kẻ địch nhất.
      const center = getEntityCenter(hitBug);
      const angle = Math.atan2(bullet.y - bullet.prevY, bullet.x - bullet.prevX);
      const along = Math.max(
        0,
        Math.min(
          Math.hypot(bullet.x - bullet.prevX, bullet.y - bullet.prevY),
          (center.x - bullet.prevX) * Math.cos(angle) + (center.y - bullet.prevY) * Math.sin(angle),
        ),
      );
      hits.push({
        x: bullet.prevX + Math.cos(angle) * along,
        y: bullet.prevY + Math.sin(angle) * along,
        angle,
        enemyId: hitBug.id,
      });
      hitBug.hp = Math.max(0, hitBug.hp - bullet.damage);
      if (hitBug.hp <= 0) {
        deadIds.push(hitBug.id);
      }
      bullets.splice(i, 1);
      continue;
    }

    if (bullet.remainingDistance <= 0) {
      bullets.splice(i, 1);
    }
  }

  if (deadIds.length > 0) {
    const deadSet = new Set(deadIds);
    for (let i = entities.length - 1; i >= 0; i--) {
      if (deadSet.has(entities[i].id)) {
        entities.splice(i, 1);
      }
    }
  }

  return deadIds;
}
