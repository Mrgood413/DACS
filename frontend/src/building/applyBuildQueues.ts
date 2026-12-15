import type { BuildQueues, CoreResources, Entity, EnvironmentMap, MoveOrders } from '../types';
import { applyBuildStep } from './applyBuildStep';
import { depositCargo } from './mining';

export function applyBuildQueues(
  buildQueues: BuildQueues,
  entities: Entity[],
  moveOrders: MoveOrders,
  map: EnvironmentMap,
  speed: number,
  deltaSeconds: number,
  removedIds?: number[],
  resources?: CoreResources,
  instant = false,
): Entity[] {
  const created: Entity[] = [];
  for (const entity of entities) {
    delete entity.miningTile;
    delete entity.work;
  }
  for (const [droneId, queue] of buildQueues) {
    const drone = entities.find((entity) => entity.id === droneId);
    if (drone === undefined || queue.length === 0) {
      buildQueues.delete(droneId);
      continue;
    }
    if (moveOrders.has(droneId)) {
      continue;
    }
    const site = applyBuildStep(drone, queue, entities, map, speed, deltaSeconds, removedIds, resources, instant);
    if (site !== null) {
      created.push(site);
    }
  }
  if (resources !== undefined) {
    depositCargo(entities, resources);
  }
  return created;
}
