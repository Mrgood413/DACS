import { getEntityDefinition } from '../entity/getEntityDefinition';
import type { BuildQueues, CoreResources, Entity, PlanCancelResult, Point } from '../types';
import { changeResources } from './buildCost';

export function applyCancelPlanAt(
  buildQueues: BuildQueues,
  entities: Entity[],
  tile: Point,
  resources?: CoreResources,
): PlanCancelResult {
  for (const [droneId, queue] of buildQueues) {
    for (let i = 0; i < queue.length; i++) {
      const plan = queue[i];
      if (plan === undefined || plan.action === 'mine') {
        continue;
      }
      const { width, height } = getEntityDefinition(plan.type);
      const hit = tile.x >= plan.x && tile.x < plan.x + width && tile.y >= plan.y && tile.y < plan.y + height;
      if (!hit) {
        continue;
      }

      queue.splice(i, 1);
      if (queue.length === 0) {
        buildQueues.delete(droneId);
      }

      let removedEntityId: number | null = null;
      if (plan.entityId !== null) {
        const index = entities.findIndex((entity) => entity.id === plan.entityId);
        const site = entities[index];
        if (site !== undefined && site.constructing) {
          entities.splice(index, 1);
          if (resources !== undefined) {
            changeResources(resources, site.type, 1);
          }
          removedEntityId = site.id;
        }
      }
      return { cancelled: true, removedEntityId };
    }
  }
  return { cancelled: false, removedEntityId: null };
}
