import {
  BUILDING_CORE,
  ENEMY_ATTACK_INTERVAL,
  ENEMY_ATTACK_RANGE,
  ENEMY_CORNER_RADIUS,
  ENEMY_DAMAGE,
  ENEMY_SPEED,
  SMALL_SPIDER_DAMAGE,
  SMALL_SPIDER_SPEED,
  ENV_WALL_NONE,
  TERRAIN_WATER,
  UNIT_SMALL_SPIDER,
} from '../config';
import { findPath, findWeakestBreakPath, getBlockingBuildingAt } from '../pathfinding/findPath';
import type { Entity, EnvironmentMap } from '../types';

/**
 * Gần tới điểm rẽ thì chuyển sớm sang điểm kế để đi vòng cung (đường bậc thang thành đường chéo mượt).
 * Chỉ bo khi ô phía trong góc cua đi được, nên không bao giờ cắt xuyên tường, nước hay công trình.
 */
function roundCorner(enemy: Entity, entities: Entity[], map: EnvironmentMap): void {
  const path = enemy.enemyPath ?? [];
  const index = enemy.enemyPathIndex ?? 0;
  const previous = path[index - 1];
  const corner = path[index];
  const after = path[index + 1];
  if (previous === undefined || corner === undefined || after === undefined) {
    return;
  }
  if (Math.hypot(corner.x - enemy.x, corner.y - enemy.y) > ENEMY_CORNER_RADIUS) {
    return;
  }
  const inner = { x: previous.x + after.x - corner.x, y: previous.y + after.y - corner.y };
  const tile = inner.y * map.width + inner.x;
  if (
    map.terrain[tile] === TERRAIN_WATER ||
    map.wall[tile] !== ENV_WALL_NONE ||
    getBlockingBuildingAt(entities, inner.x, inner.y, enemy.id) !== undefined
  ) {
    return;
  }
  enemy.enemyPathIndex = index + 1;
}

function getEnemySpeed(enemy: Entity): number {
  return enemy.type === UNIT_SMALL_SPIDER ? SMALL_SPIDER_SPEED : ENEMY_SPEED;
}

/**
 * Khoảng cách từ tâm enemy tới điểm gần nhất trên ranh giới khối công trình đích (tính bằng ô).
 * Với Core 3×3 hoặc tường 1×1 và enemy 1×1 đứng sát cạnh, tâm enemy cách mép công trình đúng 0.5 ô.
 */
export function getDistanceToEntityBounds(enemy: Entity, target: Entity): number {
  const enemyCenterX = enemy.x + enemy.width / 2;
  const enemyCenterY = enemy.y + enemy.height / 2;
  const nearestX = Math.max(target.x, Math.min(enemyCenterX, target.x + target.width));
  const nearestY = Math.max(target.y, Math.min(enemyCenterY, target.y + target.height));
  return Math.hypot(enemyCenterX - nearestX, enemyCenterY - nearestY);
}

/**
 * Cập nhật AI của một enemy trong một khung hình.
 * State machine: 'spawning' → 'entering' → 'seeking' → 'moving' → 'attacking'.
 * - 'spawning': vừa xuất hiện tại SpawnNode (ngoài ranh giới), chuyển sang 'entering'.
 * - 'entering': di chuyển theo enemySpawnDirection vào trong bản đồ rồi chuyển sang 'seeking'.
 * - 'seeking': tìm đường tự do đến Core (findPath). Nếu bị chặn hoàn toàn, gọi findWeakestBreakPath
 *   để tìm chỗ block yếu nhất và tiến tới phá mở đường.
 * - 'moving': di chuyển theo enemyPath từng ô một; nếu gặp block mới chặn ngang đường thì chuyển 'seeking';
 *   khi vào tầm 0.5 ô của mục tiêu (Core hoặc block cần phá) → chuyển 'attacking'.
 * - 'attacking': tấn công mục tiêu mỗi giây trong tầm 0.5 ô (Spider ENEMY_DAMAGE, Small Spider SMALL_SPIDER_DAMAGE). Nếu phá xong block (hp <= 0) thì xoá block
 *   khỏi entities và chuyển 'seeking' đi tiếp tới Core.
 * @returns ID của công trình vừa bị phá huỷ (không phải Core), hoặc null nếu không có.
 */
function seekPathToCoreOrBreak(enemy: Entity, core: Entity, entities: Entity[], map: EnvironmentMap): void {
  enemy.enemyTargetId = core.id;
  enemy.enemyState = 'seeking';

  if (getDistanceToEntityBounds(enemy, core) <= ENEMY_ATTACK_RANGE) {
    enemy.enemyState = 'attacking';
    enemy.enemyLastAttackTime = 0;
    return;
  }

  const startTile = { x: Math.floor(enemy.x), y: Math.floor(enemy.y) };
  const goalTile = { x: core.x, y: core.y };

  const path = findPath(startTile, goalTile, map, entities, enemy.id);
  if (path) {
    enemy.enemyPath = path;
    enemy.enemyPathIndex = 0;
    enemy.enemyState = 'moving';
    return;
  }

  // Đường đi tới Core bị chặn hoàn toàn → tìm chỗ yếu nhất để phá block mở đường.
  const breakResult = findWeakestBreakPath(startTile, goalTile, map, entities, enemy.id);
  if (breakResult) {
    const target = breakResult.targetEntity ?? core;
    enemy.enemyTargetId = target.id;
    enemy.enemyPath = breakResult.path;
    enemy.enemyPathIndex = 0;
    if (getDistanceToEntityBounds(enemy, target) <= ENEMY_ATTACK_RANGE) {
      enemy.enemyState = 'attacking';
      enemy.enemyLastAttackTime = 0;
    } else {
      enemy.enemyState = 'moving';
    }
  }
}

export function updateEnemyAI(
  enemy: Entity,
  entities: Entity[],
  map: EnvironmentMap,
  deltaSeconds: number,
): number | null {
  const core = entities.find((e) => e.type === BUILDING_CORE);
  if (!core) {
    return null;
  }

  switch (enemy.enemyState) {
    case 'spawning': {
      const dir = enemy.enemySpawnDirection ?? { x: 0, y: 1 };
      enemy.enemyFacingAngle = Math.atan2(dir.y, dir.x);
      enemy.enemyState = 'entering';
      break;
    }

    case 'entering': {
      const dir = enemy.enemySpawnDirection ?? { x: 0, y: 1 };
      const step = getEnemySpeed(enemy) * deltaSeconds;
      enemy.enemyFacingAngle = Math.atan2(dir.y, dir.x);

      enemy.x += dir.x * step;
      enemy.y += dir.y * step;

      if (
        enemy.x >= 0 && enemy.x < map.width &&
        enemy.y >= 0 && enemy.y < map.height
      ) {
        seekPathToCoreOrBreak(enemy, core, entities, map);
      }
      break;
    }

    case 'seeking': {
      seekPathToCoreOrBreak(enemy, core, entities, map);
      break;
    }

    case 'moving': {
      const targetId = enemy.enemyTargetId ?? core.id;
      const targetEntity = entities.find((e) => e.id === targetId);
      if (!targetEntity || (targetEntity.hp <= 0 && !targetEntity.constructing)) {
        seekPathToCoreOrBreak(enemy, core, entities, map);
        break;
      }

      const path = enemy.enemyPath ?? [];
      const index = enemy.enemyPathIndex ?? 0;

      if (index >= path.length || getDistanceToEntityBounds(enemy, targetEntity) <= ENEMY_ATTACK_RANGE) {
        enemy.enemyState = 'attacking';
        enemy.enemyLastAttackTime = 0;
        break;
      }

      // Nếu người chơi mới xây công trình chặn bất kỳ ô nào phía trước trên tuyến đi tới Core, tính lại đường ngay.
      if (targetEntity.id === core.id) {
        let pathBlocked = false;
        for (let k = index; k < path.length; k++) {
          const stepTile = path[k];
          if (stepTile.x === core.x && stepTile.y === core.y) {
            continue;
          }
          if (getBlockingBuildingAt(entities, stepTile.x, stepTile.y, enemy.id) !== undefined) {
            pathBlocked = true;
            break;
          }
        }
        if (pathBlocked) {
          seekPathToCoreOrBreak(enemy, core, entities, map);
          break;
        }
      }

      if (targetEntity.id === core.id) {
        roundCorner(enemy, entities, map);
      }
      const waypoint = enemy.enemyPathIndex ?? 0;
      const nextTile = path[waypoint];
      const blocker = getBlockingBuildingAt(entities, nextTile.x, nextTile.y, enemy.id);
      if (blocker !== undefined) {
        if (blocker.id === targetEntity.id) {
          if (getDistanceToEntityBounds(enemy, targetEntity) <= ENEMY_ATTACK_RANGE) {
            enemy.enemyState = 'attacking';
            enemy.enemyLastAttackTime = 0;
            break;
          }
        } else {
          // Có công trình mới chặn ngang đường hiện tại → tính lại đường đi / tìm chỗ yếu nhất.
          seekPathToCoreOrBreak(enemy, core, entities, map);
          break;
        }
      }

      const dx = nextTile.x - enemy.x;
      const dy = nextTile.y - enemy.y;
      const distance = Math.hypot(dx, dy);
      const step = getEnemySpeed(enemy) * deltaSeconds;
      if (distance > 1e-4) {
        enemy.enemyFacingAngle = Math.atan2(dy, dx);
      }

      if (distance <= step) {
        enemy.x = nextTile.x;
        enemy.y = nextTile.y;
        enemy.enemyPathIndex = waypoint + 1;

        // Khi đang tiến tới phá tường chắn, mỗi bước kiểm tra lại xem đã có khe hở đi thẳng tới Core chưa.
        if (targetEntity.id !== core.id) {
          const openPath = findPath(
            { x: Math.floor(enemy.x), y: Math.floor(enemy.y) },
            { x: core.x, y: core.y },
            map,
            entities,
            enemy.id,
          );
          if (openPath) {
            enemy.enemyTargetId = core.id;
            enemy.enemyPath = openPath;
            enemy.enemyPathIndex = 0;
          }
        }
      } else {
        enemy.x += (dx / distance) * step;
        enemy.y += (dy / distance) * step;
      }

      const activeTarget = enemy.enemyTargetId === core.id ? core : targetEntity;
      if (
        (enemy.enemyPathIndex ?? 0) >= (enemy.enemyPath?.length ?? 0) ||
        getDistanceToEntityBounds(enemy, activeTarget) <= ENEMY_ATTACK_RANGE
      ) {
        enemy.enemyState = 'attacking';
        enemy.enemyLastAttackTime = 0;
      }
      break;
    }

    case 'attacking': {
      const targetId = enemy.enemyTargetId ?? core.id;
      const target = entities.find((e) => e.id === targetId);
      if (!target || (target.hp <= 0 && !target.constructing)) {
        seekPathToCoreOrBreak(enemy, core, entities, map);
        enemy.enemyLastAttackTime = 0;
        break;
      }

      if (getDistanceToEntityBounds(enemy, target) <= ENEMY_ATTACK_RANGE) {
        enemy.enemyFacingAngle = Math.atan2(
          target.y + target.height / 2 - (enemy.y + enemy.height / 2),
          target.x + target.width / 2 - (enemy.x + enemy.width / 2),
        );
        if (target.type === BUILDING_CORE && target.hp <= 0) {
          break;
        }
        enemy.enemyLastAttackTime = (enemy.enemyLastAttackTime ?? 0) + deltaSeconds;
        while (enemy.enemyLastAttackTime >= ENEMY_ATTACK_INTERVAL) {
          enemy.enemyLastAttackTime -= ENEMY_ATTACK_INTERVAL;
          const baseDamage = enemy.type === UNIT_SMALL_SPIDER ? SMALL_SPIDER_DAMAGE : ENEMY_DAMAGE;
          target.hp = Math.max(0, target.hp - Math.round(baseDamage * (enemy.enemyDamageScale ?? 1)));
          if (target.type !== BUILDING_CORE && target.hp <= 0) {
            const idx = entities.indexOf(target);
            if (idx !== -1) {
              entities.splice(idx, 1);
            }
            seekPathToCoreOrBreak(enemy, core, entities, map);
            enemy.enemyLastAttackTime = 0;
            return target.id;
          }
          if (target.type === BUILDING_CORE && target.hp <= 0) {
            break;
          }
        }
      } else {
        seekPathToCoreOrBreak(enemy, core, entities, map);
      }
      break;
    }
  }

  return null;
}
