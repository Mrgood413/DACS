import type { BuildGhost, BuildQueues } from '../types';
import { getAllPlans } from './getAllPlans';

export function getPlanGhosts(buildQueues: BuildQueues): BuildGhost[] {
  const ghosts: BuildGhost[] = [];
  for (const plan of getAllPlans(buildQueues)) {
    if (plan.action === 'mine') {
      continue;
    }
    if (plan.action === 'deconstruct' || plan.action === 'repair') {
      ghosts.push({
        type: plan.type,
        x: plan.x,
        y: plan.y,
        rotation: plan.rotation,
        valid: true,
        blockedTiles: [],
        action: plan.action,
      });
    } else if (plan.entityId === null) {
      ghosts.push({ type: plan.type, x: plan.x, y: plan.y, rotation: plan.rotation, valid: true, blockedTiles: [] });
    }
  }
  return ghosts;
}
