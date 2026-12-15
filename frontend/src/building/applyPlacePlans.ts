import type { BuildGhost, BuildPlan } from '../types';

export function applyPlacePlans(queue: BuildPlan[], ghosts: BuildGhost[]): number {
  let added = 0;
  for (const ghost of ghosts) {
    if (ghost.valid) {
      queue.push({ type: ghost.type, x: ghost.x, y: ghost.y, rotation: ghost.rotation, entityId: null });
      added++;
    }
  }
  return added;
}
