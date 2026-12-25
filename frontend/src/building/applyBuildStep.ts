import {
  BUILD_RANGE,
  BUILD_TIME_SECONDS,
  BUILDING_CORE,
  DRONE_BUILD_SPEED,
  DRONE_CARGO_CAPACITY,
  DRONE_MINE_PER_SECOND,
  REPAIR_HP_PER_SECOND,
  STAT_BY_BUILDING,
  TILE_SIZE,
} from '../config';
import { createConstructionSite } from '../entity/createConstructionSite';
import { getEntityDefinition } from '../entity/getEntityDefinition';
import { getNextEntityId } from '../entity/getNextEntityId';
import type { BuildPlan, CoreResources, Entity, EnvironmentMap } from '../types';
import { applyUnitMovement } from '../unit/applyUnitMovement';
import { getMoveTarget } from '../unit/getMoveTarget';
import { canPay, changeResources } from './buildCost';
import { canPlaceBuilding } from './canPlaceBuilding';
import { isEnemyNearTile } from './getBlockedTiles';
import { dropCargo, getOreItem } from './mining';

function isEnemyNearFootprint(entities: Entity[], plan: BuildPlan): boolean {
  const { width, height } = getEntityDefinition(plan.type);
  for (let y = plan.y; y < plan.y + height; y++) {
    for (let x = plan.x; x < plan.x + width; x++) {
      if (isEnemyNearTile(entities, x, y)) {
        return true;
      }
    }
  }
  return false;
}

export function applyBuildStep(
  drone: Entity,
  queue: BuildPlan[],
  entities: Entity[],
  map: EnvironmentMap,
  speed: number,
  deltaSeconds: number,
  removedIds?: number[],
  resources?: CoreResources,
  instant = false,
): Entity | null {
  const plan = queue[0];
  if (plan === undefined) {
    return null;
  }

  const action = plan.action ?? 'build';

  if (action === 'mine') {
    const item = getOreItem(map, entities, plan);
    if (item === null || queue.length > 1) {
      drone.returning = false;
      queue.shift();
      return null;
    }
    if (drone.cargoItem !== item) {
      dropCargo(drone);
      drone.cargoItem = item;
    }
    const core = entities.find((entity) => entity.type === BUILDING_CORE);
    drone.returning = core !== undefined && (drone.returning || (drone.cargoCount ?? 0) >= DRONE_CARGO_CAPACITY);
    if (drone.returning && core !== undefined) {
      const target = getMoveTarget(
        (core.x + core.width / 2) * TILE_SIZE,
        (core.y + core.height / 2) * TILE_SIZE,
        drone,
        map,
      );
      applyUnitMovement(drone, target, speed, deltaSeconds);
      return null;
    }
    const distance = Math.hypot(drone.x + drone.width / 2 - plan.x - 0.5, drone.y + drone.height / 2 - plan.y - 0.5);
    if (distance > BUILD_RANGE) {
      const target = getMoveTarget((plan.x + 0.5) * TILE_SIZE, (plan.y + 0.5) * TILE_SIZE, drone, map);
      applyUnitMovement(drone, target, speed, deltaSeconds);
      return null;
    }
    if ((drone.cargoCount ?? 0) >= DRONE_CARGO_CAPACITY) {
      return null;
    }
    drone.miningTile = { x: plan.x, y: plan.y };
    const progress = (drone.mineProgress ?? 0) + DRONE_MINE_PER_SECOND * deltaSeconds;
    const mined = Math.floor(progress + 1e-9);
    drone.cargoCount = Math.min(DRONE_CARGO_CAPACITY, (drone.cargoCount ?? 0) + mined);
    drone.mineProgress = Math.max(0, progress - mined);
    return null;
  }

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
      if (site.constructing && resources !== undefined) {
        changeResources(resources, site.type, 1);
      }
      const idx = entities.indexOf(site);
      if (idx !== -1) {
        entities.splice(idx, 1);
      }
      removedIds?.push(site.id);
      queue.shift();
    } else {
      drone.work = { action, targetId: site.id, x: centerX, y: centerY };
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

    drone.work = { action, targetId: site.id, x: centerX, y: centerY };
    site.hp = Math.min(site.maxHp, site.hp + REPAIR_HP_PER_SECOND * deltaSeconds);
    if (site.hp >= site.maxHp) {
      queue.shift();
    }
    return null;
  }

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
    if (isEnemyNearFootprint(entities, plan)) {
      return null;
    }
    if (!canPlaceBuilding(map, entities, [], plan.type, plan.x, plan.y, plan.rotation)) {
      queue.shift();
      return null;
    }
    if (resources !== undefined) {
      if (!canPay(resources, plan.type)) {
        return null;
      }
      changeResources(resources, plan.type, -1);
    }
    const site = createConstructionSite(getNextEntityId(entities), plan.type, plan.x, plan.y, plan.rotation);
    entities.push(site);
    plan.entityId = site.id;
    if (instant) {
      site.hp = site.maxHp;
      site.constructing = false;
      queue.shift();
    }
    return site;
  }

  const site = entities.find((entity) => entity.id === plan.entityId);
  if (site === undefined) {
    queue.shift();
    return null;
  }
  const seconds = STAT_BY_BUILDING[site.type]?.buildtime ?? BUILD_TIME_SECONDS;
  const rate = (site.maxHp / seconds) * DRONE_BUILD_SPEED;
  drone.work = { action: 'build', targetId: site.id, x: site.x + site.width / 2, y: site.y + site.height / 2 };
  site.hp = Math.min(site.maxHp, site.hp + rate * deltaSeconds);
  if (site.hp >= site.maxHp) {
    site.constructing = false;
    queue.shift();
  }
  return null;
}
