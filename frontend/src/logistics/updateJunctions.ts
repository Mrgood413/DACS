import {
  BUILDING_JUNCTION,
  CONVEYOR_ITEM_SPACING,
  CONVEYOR_SPEED_TILES_PER_SECOND,
} from '../config';
import type { ConveyorItems, CoreResources, Entity } from '../types';
import { getTargetInDirection } from './getConveyorTarget';
import type { SinkingItem } from './sinkingItems';
import { tryDeliverItem } from './tryDeliverItem';

export function updateJunctions(
  entities: Entity[],
  conveyorItems: ConveyorItems,
  coreResources: CoreResources,
  deltaSeconds: number,
  sinking: SinkingItem[] = [],
): void {
  const moveDistance = CONVEYOR_SPEED_TILES_PER_SECOND * deltaSeconds;
  type ItemAtEnd = { junction: Entity; direction: number; index: number };
  const itemsAtEnd: ItemAtEnd[] = [];

  for (const junction of entities) {
    if (junction.type !== BUILDING_JUNCTION || junction.constructing) {
      continue;
    }
    const buffers = junction.junctionBuffers;
    if (buffers === undefined || buffers.size === 0) {
      continue;
    }

    for (const [direction, lane] of buffers) {
      for (let i = lane.length - 1; i >= 0; i--) {
        const item = lane[i];
        const aheadProgress =
          i === lane.length - 1 ? Number.POSITIVE_INFINITY : lane[i + 1].progress;
        const maxMove = Math.min(
          aheadProgress - CONVEYOR_ITEM_SPACING - item.progress,
          moveDistance,
        );
        if (maxMove > 0) {
          item.progress = Math.min(1, item.progress + maxMove);
        }
        item.progress = Math.min(1, item.progress);

        if (item.progress >= 0.9999) {
          itemsAtEnd.push({ junction, direction, index: i });
        }
      }
    }
  }

  for (let k = itemsAtEnd.length - 1; k >= 0; k--) {
    const { junction, direction, index } = itemsAtEnd[k];
    const buffers = junction.junctionBuffers;
    const lane = buffers?.get(direction);
    if (buffers === undefined || lane === undefined || index >= lane.length) {
      continue;
    }
    const item = lane[index];
    const target = getTargetInDirection(junction, direction, entities);
    if (tryDeliverItem(target, item.type, junction, conveyorItems, coreResources)) {
      if (target.kind === 'turret' || target.kind === 'core') {
        sinking.push({ block: junction, direction, item: { ...item, progress: 1 } });
      }
      lane.splice(index, 1);
      if (lane.length === 0) {
        buffers.delete(direction);
      }
    }
  }
}
