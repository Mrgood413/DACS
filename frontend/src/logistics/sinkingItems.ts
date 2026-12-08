import { CONVEYOR_SPEED_TILES_PER_SECOND } from '../config';
import type { ConveyorItem, Entity } from '../types';

/** Vật phẩm đã giao cho trụ súng / nhà chính nhưng hình còn đang trôi vào dưới công trình đó. */
export type SinkingItem = {
  block: Pick<Entity, 'x' | 'y'>;
  direction: number;
  item: ConveyorItem;
};

/** Cho các vật phẩm đang chìm trôi tiếp; qua giữa ô đích (progress 1.5) thì bỏ. Sửa mảng tại chỗ. */
export function updateSinkingItems(sinking: SinkingItem[], deltaSeconds: number): void {
  for (let i = sinking.length - 1; i >= 0; i--) {
    sinking[i].item.progress += CONVEYOR_SPEED_TILES_PER_SECOND * deltaSeconds;
    if (sinking[i].item.progress >= 1.5) {
      sinking.splice(i, 1);
    }
  }
}
