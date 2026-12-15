import { BUILDING_CORE, CORE_DEPOSIT_RANGE, ITEM_COPPER, ITEM_IRON, TERRAIN_COPPER_ORE, TERRAIN_IRON_ORE, UNIT_DRONE } from '../config';
import { getEntityDefinition } from '../entity/getEntityDefinition';
import type { BuildPlan, BuildQueues, CoreResources, Entity, EnvironmentMap, ItemType, Point } from '../types';

export function getOreItem(map: EnvironmentMap, entities: Entity[], tile: Point): ItemType | null {
  if (tile.x < 0 || tile.y < 0 || tile.x >= map.width || tile.y >= map.height) {
    return null;
  }
  const terrain = map.terrain[tile.y * map.width + tile.x];
  const item = terrain === TERRAIN_IRON_ORE ? ITEM_IRON : terrain === TERRAIN_COPPER_ORE ? ITEM_COPPER : null;
  const covered = entities.some(
    (entity) =>
      getEntityDefinition(entity.type).group === 'Architecture' &&
      tile.x >= entity.x &&
      tile.x < entity.x + entity.width &&
      tile.y >= entity.y &&
      tile.y < entity.y + entity.height,
  );
  return covered ? null : item;
}

export function toggleMinePlan(queue: BuildPlan[], tile: Point): void {
  const same = queue.some((plan) => plan.action === 'mine' && plan.x === tile.x && plan.y === tile.y);
  removeMinePlans(queue);
  if (!same) {
    queue.push({ type: UNIT_DRONE, x: tile.x, y: tile.y, rotation: 0, entityId: null, action: 'mine' });
  }
}

function removeMinePlans(queue: BuildPlan[]): void {
  for (let i = queue.length - 1; i >= 0; i--) {
    if (queue[i].action === 'mine') {
      queue.splice(i, 1);
    }
  }
}

export function dropCargo(drone: Entity): void {
  drone.cargoCount = 0;
  drone.mineProgress = 0;
  drone.returning = false;
}

export function depositCargo(entities: Entity[], resources: CoreResources): void {
  const core = entities.find((entity) => entity.type === BUILDING_CORE);
  if (core === undefined) {
    return;
  }
  for (const drone of entities) {
    const count = drone.cargoCount ?? 0;
    if (count <= 0 || drone.cargoItem === undefined) {
      continue;
    }
    const x = drone.x + drone.width / 2;
    const y = drone.y + drone.height / 2;
    const dx = x - Math.max(core.x, Math.min(x, core.x + core.width));
    const dy = y - Math.max(core.y, Math.min(y, core.y + core.height));
    if (Math.hypot(dx, dy) <= CORE_DEPOSIT_RANGE) {
      resources.set(drone.cargoItem, (resources.get(drone.cargoItem) ?? 0) + count);
      drone.cargoCount = 0;
      drone.returning = false;
    }
  }
}

export function cancelMining(buildQueues: BuildQueues, entities: Entity[], droneIds: number[]): void {
  for (const id of droneIds) {
    const drone = entities.find((entity) => entity.id === id);
    if (drone !== undefined) {
      dropCargo(drone);
    }
    const queue = buildQueues.get(id);
    if (queue !== undefined) {
      removeMinePlans(queue);
      if (queue.length === 0) {
        buildQueues.delete(id);
      }
    }
  }
}
