import { isEnemyType, TILE_SIZE, TURRET_BULLET_HIT_RADIUS, TURRET_BULLET_SPEED } from '../config';
import { getEntityCenter } from '../entity/getEntityCenter';
import type { Bullet, Entity, EnvironmentMap } from '../types';
import { hasClearShot } from './hasClearShot';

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

export type BulletHit = { x: number; y: number; angle: number; enemyId: number };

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

    if (map !== undefined) {
      const end = hitBug === undefined ? { x: bullet.x, y: bullet.y } : getEntityCenter(hitBug);
      if (!hasClearShot(map, { x: bullet.prevX, y: bullet.prevY }, end)) {
        bullets.splice(i, 1);
        continue;
      }
    }

    if (hitBug !== undefined) {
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
