import type { Entity, MoveOrders } from '../types';
import { getMoveTarget } from './getMoveTarget';

export function applyMoveCommand(
  orders: MoveOrders,
  entities: Entity[],
  selectedIds: number[],
  worldX: number,
  worldY: number,
  map: { width: number; height: number },
): void {
  for (const id of selectedIds) {
    const entity = entities.find((candidate) => candidate.id === id);
    if (entity !== undefined) {
      orders.set(id, getMoveTarget(worldX, worldY, entity, map));
    }
  }
}
