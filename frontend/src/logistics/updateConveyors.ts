import {
  BUILDING_CONVEYOR,
  CONVEYOR_ITEM_SPACING,
  CONVEYOR_SPEED_TILES_PER_SECOND,
} from '../config';
import type { ConveyorItems, CoreResources, Entity } from '../types';
import { getConveyorTarget } from './getConveyorTarget';
import type { SinkingItem } from './sinkingItems';
import { tryDeliverItem } from './tryDeliverItem';

export function updateConveyors(
  entities: Entity[],
  conveyorItems: ConveyorItems,
  coreResources: CoreResources,
  deltaSeconds: number,
  sinking: SinkingItem[] = [],
): void {
  const moveDistance = CONVEYOR_SPEED_TILES_PER_SECOND * deltaSeconds;

  type ItemAtEnd = { conveyor: Entity; index: number };
  const itemsAtEnd: ItemAtEnd[] = [];

  for (const conveyor of entities) {
    if (conveyor.type !== BUILDING_CONVEYOR || conveyor.constructing) {
      continue;
    }
    const items = conveyorItems.get(conveyor.id);
    if (items === undefined) {
      continue;
    }

    for (let i = items.length - 1; i >= 0; i--) {
      const item = items[i];
      const aheadProgress =
        i === items.length - 1 ? Number.POSITIVE_INFINITY : items[i + 1].progress;
      const maxMove = Math.min(
        aheadProgress - CONVEYOR_ITEM_SPACING - item.progress,
        moveDistance,
      );

      if (maxMove > 0) {
        item.progress = Math.min(1, item.progress + maxMove);
      }
      item.progress = Math.min(1, item.progress);

      if (item.progress >= 0.9999) {
        itemsAtEnd.push({ conveyor, index: i });
      }
    }
  }

  for (let k = itemsAtEnd.length - 1; k >= 0; k--) {
    const { conveyor, index } = itemsAtEnd[k];
    const items = conveyorItems.get(conveyor.id);
    if (items === undefined || index >= items.length) {
      continue;
    }
    const item = items[index];
    const target = getConveyorTarget(conveyor, entities);
    const delivered = tryDeliverItem(target, item.type, conveyor, conveyorItems, coreResources);
    if (delivered) {
      if (target.kind === 'turret' || target.kind === 'core') {
        sinking.push({ block: conveyor, direction: conveyor.rotation, item: { ...item, progress: 1 } });
      }
      items.splice(index, 1);
      if (items.length === 0) {
        conveyorItems.delete(conveyor.id);
      }
    }
  }
}
