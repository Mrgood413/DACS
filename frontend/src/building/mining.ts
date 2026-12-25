import { BUILDING_CORE, CORE_DEPOSIT_RANGE, UNIT_DRONE } from '../config';
import { getEntityDefinition } from '../entity/getEntityDefinition';
import { getGroundOreItem } from '../map/getOreAt';
import type { BuildPlan, BuildQueues, CoreResources, Entity, EnvironmentMap, ItemType, Point } from '../types';

export function getOreItem(map: EnvironmentMap, entities: Entity[], tile: Point): ItemType | null {
  const item = getGroundOreItem(map, tile.x, tile.y);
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
  removePlans(queue, ['mine']);
}

function removePlans(queue: BuildPlan[], actions: BuildPlan['action'][]): void {
  for (let i = queue.length - 1; i >= 0; i--) {
    if (actions.includes(queue[i].action)) {
      queue.splice(i, 1);
    }
  }
}

/** Bấm lại vào công trình đang chờ sửa thì hủy, giống bấm lại vào quặng đang đào. */
export function cancelRepairAt(buildQueues: BuildQueues, tile: Point): boolean {
  for (const [droneId, queue] of buildQueues) {
    const index = queue.findIndex((plan) => isRepairAt(plan, tile));
    if (index !== -1) {
      queue.splice(index, 1);
      if (queue.length === 0) {
        buildQueues.delete(droneId);
      }
      return true;
    }
  }
  return false;
}

export function hasRepairAt(buildQueues: BuildQueues, tile: Point): boolean {
  return [...buildQueues.values()].some((queue) => queue.some((plan) => isRepairAt(plan, tile)));
}

function isRepairAt(plan: BuildPlan, tile: Point): boolean {
  const { width, height } = getEntityDefinition(plan.type);
  return (
    plan.action === 'repair' &&
    tile.x >= plan.x && tile.x < plan.x + width &&
    tile.y >= plan.y && tile.y < plan.y + height
  );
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

/** Ra lệnh bay đi chỗ khác thì drone bỏ việc đang đào và sửa. */
export function cancelMiningAndRepair(buildQueues: BuildQueues, entities: Entity[], droneIds: number[]): void {
  for (const id of droneIds) {
    const drone = entities.find((entity) => entity.id === id);
    if (drone !== undefined) {
      dropCargo(drone);
    }
    const queue = buildQueues.get(id);
    if (queue !== undefined) {
      removePlans(queue, ['mine', 'repair']);
      if (queue.length === 0) {
        buildQueues.delete(id);
      }
    }
  }
}
