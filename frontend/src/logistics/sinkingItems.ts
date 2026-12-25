import type { ConveyorItem, Entity } from '../types';

export type SinkingItem = {
  block: Pick<Entity, 'x' | 'y'>;
  direction: number;
  item: ConveyorItem;
  speed: number;
};

export function updateSinkingItems(sinking: SinkingItem[], deltaSeconds: number): void {
  for (let i = sinking.length - 1; i >= 0; i--) {
    sinking[i].item.progress += sinking[i].speed * deltaSeconds;
    if (sinking[i].item.progress >= 1.5) {
      sinking.splice(i, 1);
    }
  }
}
