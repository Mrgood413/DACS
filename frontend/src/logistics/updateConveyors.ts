import {
  CONVEYOR_ITEM_SPACING,
  getItemSpeed,
  isBelt,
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
  type ItemAtEnd = { conveyor: Entity; index: number };
  const itemsAtEnd: ItemAtEnd[] = [];

  for (const conveyor of entities) {
    if (!isBelt(conveyor.type) || conveyor.constructing) {
      continue;
    }
    const items = conveyorItems.get(conveyor.id);
    if (items === undefined) {
      continue;
    }

    const moveDistance = getItemSpeed(conveyor.type) * deltaSeconds;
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
      if (target.kind === 'turret' || target.kind === 'core' || target.kind === 'storage') {
        sinking.push({ block: conveyor, direction: conveyor.rotation, item: { ...item, progress: 1 }, speed: getItemSpeed(conveyor.type) });
      }
      items.splice(index, 1);
      if (items.length === 0) {
        conveyorItems.delete(conveyor.id);
      }
    }
  }
}
