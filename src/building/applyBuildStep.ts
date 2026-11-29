import { BUILD_RANGE, BUILD_TIME_SECONDS, BUILDING_CORE, TILE_SIZE } from '../config';
import { createConstructionSite } from '../entity/createConstructionSite';
import { getEntityDefinition } from '../entity/getEntityDefinition';
import { getNextEntityId } from '../entity/getNextEntityId';
import type { BuildPlan, Entity, EnvironmentMap } from '../types';
import { applyUnitMovement } from '../unit/applyUnitMovement';
import { getMoveTarget } from '../unit/getMoveTarget';
import { canPlaceBuilding } from './canPlaceBuilding';

/**
 * Cho một drone làm tiếp mục đầu hàng chờ (xây mới, xóa hoặc sửa chữa) trong một khung hình.
 * Sửa tại chỗ drone, queue, entities.
 * - 'build' (mặc định): ngoài tầm thì bay lại; trong tầm thì đặt công trình 0 máu rồi hồi dần tới maxHp.
 * - 'deconstruct': ngoài tầm thì bay lại; trong tầm thì rút máu công trình xuống theo tốc độ maxHp / BUILD_TIME_SECONDS,
 *   khi hp <= 0 thì xoá công trình khỏi entities và ghi id vào removedIds.
 * - 'repair': ngoài tầm thì bay lại; trong tầm thì hồi máu công trình lên tới maxHp.
 */
export function applyBuildStep(
  drone: Entity,
  queue: BuildPlan[],
  entities: Entity[],
  map: EnvironmentMap,
  speed: number,
  deltaSeconds: number,
  removedIds?: number[],
): Entity | null {
  const plan = queue[0];
  if (plan === undefined) {
    return null;
  }

  const action = plan.action ?? 'build';

  if (action === 'deconstruct') {
    const site = plan.entityId !== null ? entities.find((entity) => entity.id === plan.entityId) : undefined;
    if (site === undefined || site.type === BUILDING_CORE || site.hp <= 0) {
      queue.shift();
      return null;
    }
    const centerX = site.x + site.width / 2;
    const centerY = site.y + site.height / 2;
    const distance = Math.hypot(drone.x + drone.width / 2 - centerX, drone.y + drone.height / 2 - centerY);
    if (distance > BUILD_RANGE) {
      const target = getMoveTarget(centerX * TILE_SIZE, centerY * TILE_SIZE, drone, map);
      applyUnitMovement(drone, target, speed, deltaSeconds);
      return null;
    }

    site.hp = Math.max(0, site.hp - (site.maxHp / BUILD_TIME_SECONDS) * deltaSeconds);
    if (site.hp <= 0) {
      const idx = entities.indexOf(site);
      if (idx !== -1) {
        entities.splice(idx, 1);
      }
      removedIds?.push(site.id);
      queue.shift();
    }
    return null;
  }

  if (action === 'repair') {
    const site = plan.entityId !== null ? entities.find((entity) => entity.id === plan.entityId) : undefined;
    if (site === undefined || site.hp <= 0 || site.hp >= site.maxHp || site.constructing) {
      queue.shift();
      return null;
    }
    const centerX = site.x + site.width / 2;
    const centerY = site.y + site.height / 2;
    const distance = Math.hypot(drone.x + drone.width / 2 - centerX, drone.y + drone.height / 2 - centerY);
    if (distance > BUILD_RANGE) {
      const target = getMoveTarget(centerX * TILE_SIZE, centerY * TILE_SIZE, drone, map);
      applyUnitMovement(drone, target, speed, deltaSeconds);
      return null;
    }

    site.hp = Math.min(site.maxHp, site.hp + (site.maxHp / BUILD_TIME_SECONDS) * deltaSeconds);
    if (site.hp >= site.maxHp) {
      queue.shift();
    }
    return null;
  }

  // Ngoài tầm xây (khoảng cách tâm drone → tâm công trình, tính bằng ô) thì bay lại gần, khung hình này chưa xây.
  const { width, height } = getEntityDefinition(plan.type);
  const planCenterX = plan.x + width / 2;
  const planCenterY = plan.y + height / 2;
  const distance = Math.hypot(drone.x + drone.width / 2 - planCenterX, drone.y + drone.height / 2 - planCenterY);
  if (distance > BUILD_RANGE) {
    const target = getMoveTarget(planCenterX * TILE_SIZE, planCenterY * TILE_SIZE, drone, map);
    applyUnitMovement(drone, target, speed, deltaSeconds);
    return null;
  }

  if (plan.entityId === null) {
    if (!canPlaceBuilding(map, entities, [], plan.type, plan.x, plan.y)) {
      queue.shift();
      return null;
    }
    const site = createConstructionSite(getNextEntityId(entities), plan.type, plan.x, plan.y, plan.rotation);
    entities.push(site);
    plan.entityId = site.id;
    return site;
  }

  const site = entities.find((entity) => entity.id === plan.entityId);
  if (site === undefined) {
    // Công trình đang xây đã biến mất (bị phá) → bỏ.
    queue.shift();
    return null;
  }
  site.hp = Math.min(site.maxHp, site.hp + (site.maxHp / BUILD_TIME_SECONDS) * deltaSeconds);
  if (site.hp >= site.maxHp) {
    site.constructing = false;
    queue.shift();
  }
  return null;
}
