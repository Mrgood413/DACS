import { CONVEYOR_SPEED_TILES_PER_SECOND } from '../config';
import type { ConveyorItem, Entity } from '../types';

export type SinkingItem = {
  block: Pick<Entity, 'x' | 'y'>;
  direction: number;
  item: ConveyorItem;
};

export function updateSinkingItems(sinking: SinkingItem[], deltaSeconds: number): void {
  for (let i = sinking.length - 1; i >= 0; i--) {
    sinking[i].item.progress += CONVEYOR_SPEED_TILES_PER_SECOND * deltaSeconds;
    if (sinking[i].item.progress >= 1.5) {
      sinking.splice(i, 1);
    }
  }
}
