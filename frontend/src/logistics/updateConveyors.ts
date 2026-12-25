import {
  BUILDING_SORTER,
  CONVEYOR_ITEM_SPACING,
  getItemSpeed,
  isBelt,
} from '../config';
import type { ConveyorItem, ConveyorItems, CoreResources, Entity } from '../types';
import { getTargetInDirection } from './getConveyorTarget';
import { getSorterOutputs } from './getSorterOutputs';
import type { SinkingItem } from './sinkingItems';
import { tryDeliverItem } from './tryDeliverItem';

export function updateConveyors(
  entities: Entity[],
  conveyorItems: ConveyorItems,
  coreResources: CoreResources,
  deltaSeconds: number,
  sinking: SinkingItem[] = [],
): void {
  type ItemAtEnd = { conveyor: Entity; item: ConveyorItem };
  const itemsAtEnd: ItemAtEnd[] = [];

  for (const conveyor of entities) {
    const isSorter = conveyor.type === BUILDING_SORTER;
    if ((!isBelt(conveyor.type) && !isSorter) || conveyor.constructing) {
      continue;
    }
    const items = conveyorItems.get(conveyor.id);
    if (items === undefined || items.length === 0) {
      continue;
    }

    let speedType = conveyor.type;
    if (isSorter) {
      const next = getTargetInDirection(conveyor, getSorterOutputs(conveyor, items[items.length - 1].type)[0], entities);
      speedType = next.kind === 'conveyor' ? next.entity.type : conveyor.type;
    }
    const moveDistance = getItemSpeed(speedType) * deltaSeconds;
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
        itemsAtEnd.push({ conveyor, item });
      }
    }
  }

  for (let k = itemsAtEnd.length - 1; k >= 0; k--) {
    const { conveyor, item } = itemsAtEnd[k];
    const items = conveyorItems.get(conveyor.id);
    if (items === undefined) {
      continue;
    }
    const outputs = conveyor.type === BUILDING_SORTER ? getSorterOutputs(conveyor, item.type) : [conveyor.rotation];
    for (const direction of outputs) {
      const target = getTargetInDirection(conveyor, direction, entities);
      if (!tryDeliverItem(target, item.type, conveyor, conveyorItems, coreResources)) {
        continue;
      }
      if (target.kind === 'turret' || target.kind === 'core' || target.kind === 'storage') {
        sinking.push({ block: conveyor, direction, item: { ...item, progress: 1 }, speed: getItemSpeed(conveyor.type) });
      }
      items.splice(items.indexOf(item), 1);
      if (items.length === 0) {
        conveyorItems.delete(conveyor.id);
      }
      if (outputs.length > 1) {
        conveyor.sorterSide = (direction - conveyor.rotation + 4) % 4 === 1 ? 3 : 1;
      }
      break;
    }
  }
}
