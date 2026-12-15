import type { Entity, MoveOrders } from '../types';
import { applyUnitMovement } from './applyUnitMovement';

export function applyMoveOrders(entities: Entity[], orders: MoveOrders, speed: number, deltaSeconds: number): void {
  for (const [id, target] of orders) {
    const entity = entities.find((candidate) => candidate.id === id);
    if (entity === undefined) {
      orders.delete(id);
      continue;
    }
    const arrived = applyUnitMovement(entity, target, speed, deltaSeconds);
    if (arrived) {
      orders.delete(id);
    }
  }
}
