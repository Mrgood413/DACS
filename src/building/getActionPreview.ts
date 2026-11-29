import { BUILDING_CORE, BUILDING_IRON_WALL } from '../config';
import { getEntityDefinition } from '../entity/getEntityDefinition';
import type { BuildGhost, BuildPlan, BuildQueues, Entity, Point } from '../types';

export type DroneBlockAction = 'deconstruct' | 'repair';

function getTileBounds(startTile: Point | null, endTile: Point): {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
} {
  if (startTile === null) {
    return {
      minX: endTile.x,
      maxX: endTile.x,
      minY: endTile.y,
      maxY: endTile.y,
    };
  }
  return {
    minX: Math.min(startTile.x, endTile.x),
    maxX: Math.max(startTile.x, endTile.x),
    minY: Math.min(startTile.y, endTile.y),
    maxY: Math.max(startTile.y, endTile.y),
  };
}

/**
 * Tìm các công trình nằm trong ô hoặc vùng kéo [startTile..endTile] hợp lệ cho hành động xóa hoặc sửa.
 * - 'deconstruct': công trình kiến trúc không phải Core, còn hp > 0, chưa nằm trong hàng chờ xóa.
 * - 'repair': công trình kiến trúc đã xây xong nhưng bị mất máu (hp < maxHp), chưa nằm trong hàng chờ sửa.
 */
export function getActionTargets(
  entities: Entity[],
  existingPlans: BuildPlan[],
  action: DroneBlockAction,
  startTile: Point | null,
  endTile: Point,
): Entity[] {
  const { minX, maxX, minY, maxY } = getTileBounds(startTile, endTile);
  const queuedIds = new Set<number>();
  for (const plan of existingPlans) {
    if (plan.action === action && plan.entityId !== null) {
      queuedIds.add(plan.entityId);
    }
  }

  const targets: Entity[] = [];
  for (const entity of entities) {
    if (getEntityDefinition(entity.type).group !== 'Architecture') {
      continue;
    }
    const overlaps =
      entity.x <= maxX &&
      entity.x + entity.width - 1 >= minX &&
      entity.y <= maxY &&
      entity.y + entity.height - 1 >= minY;
    if (!overlaps) {
      continue;
    }
    if (queuedIds.has(entity.id)) {
      continue;
    }
    if (action === 'deconstruct') {
      if (entity.type === BUILDING_CORE || entity.hp <= 0) {
        continue;
      }
      targets.push(entity);
    } else {
      if (!entity.constructing && entity.hp > 0 && entity.hp < entity.maxHp) {
        targets.push(entity);
      }
    }
  }

  const originX = startTile?.x ?? endTile.x;
  const originY = startTile?.y ?? endTile.y;
  targets.sort((a, b) => {
    const distA = Math.hypot(a.x - originX, a.y - originY);
    const distB = Math.hypot(b.x - originX, b.y - originY);
    if (Math.abs(distA - distB) > 1e-4) {
      return distA - distB;
    }
    return a.y !== b.y ? a.y - b.y : a.x - b.x;
  });

  return targets;
}

/** Tạo bóng xem trước dưới con trỏ / vùng kéo khi ở chế độ xóa hoặc sửa. */
export function getActionPreviewGhosts(
  entities: Entity[],
  existingPlans: BuildPlan[],
  action: DroneBlockAction,
  startTile: Point | null,
  endTile: Point,
): BuildGhost[] {
  const targets = getActionTargets(entities, existingPlans, action, startTile, endTile);
  if (targets.length > 0) {
    return targets.map((entity) => ({
      type: entity.type,
      x: entity.x,
      y: entity.y,
      rotation: entity.rotation,
      valid: true,
      blockedTiles: [],
      action,
    }));
  }

  // Khi rê chuột trên vùng trống hoặc giữ Shift kéo vùng chưa trúng mục tiêu, vẽ khung định vị chế độ ở con trỏ.
  return [
    {
      type: BUILDING_IRON_WALL,
      x: endTile.x,
      y: endTile.y,
      rotation: 0,
      valid: false,
      blockedTiles: [endTile],
      action,
    },
  ];
}

/**
 * Đưa các công trình mục tiêu vào cuối hàng chờ của drone cho hành động xóa hoặc sửa.
 * Nếu xóa một công trình đang xây dở, xoá kế hoạch 'build' tương ứng khỏi hàng chờ trước để tránh xung đột.
 */
export function applyActionPlans(
  queue: BuildPlan[],
  targets: Entity[],
  action: DroneBlockAction,
  buildQueues?: BuildQueues,
): number {
  let added = 0;
  for (const target of targets) {
    if (action === 'deconstruct' && buildQueues !== undefined) {
      for (const [droneId, droneQueue] of buildQueues) {
        for (let i = droneQueue.length - 1; i >= 0; i--) {
          const plan = droneQueue[i];
          if ((plan.action ?? 'build') === 'build' && plan.entityId === target.id) {
            droneQueue.splice(i, 1);
          }
        }
        if (droneQueue.length === 0 && droneQueue !== queue) {
          buildQueues.delete(droneId);
        }
      }
    }
    queue.push({
      type: target.type,
      x: target.x,
      y: target.y,
      rotation: target.rotation,
      entityId: target.id,
      action,
    });
    added++;
  }
  return added;
}

/** Huỷ mọi bóng 'build' chưa bắt đầu nằm trong ô hoặc vùng kéo [startTile..endTile] khi đang ở chế độ xóa. */
export function applyCancelPendingBuildPlansInRect(
  buildQueues: BuildQueues,
  startTile: Point | null,
  endTile: Point,
): number {
  const { minX, maxX, minY, maxY } = getTileBounds(startTile, endTile);
  let cancelled = 0;
  for (const [droneId, queue] of buildQueues) {
    for (let i = queue.length - 1; i >= 0; i--) {
      const plan = queue[i];
      if ((plan.action ?? 'build') !== 'build' || plan.entityId !== null) {
        continue;
      }
      const { width, height } = getEntityDefinition(plan.type);
      const overlaps =
        plan.x <= maxX &&
        plan.x + width - 1 >= minX &&
        plan.y <= maxY &&
        plan.y + height - 1 >= minY;
      if (overlaps) {
        queue.splice(i, 1);
        cancelled++;
      }
    }
    if (queue.length === 0) {
      buildQueues.delete(droneId);
    }
  }
  return cancelled;
}
