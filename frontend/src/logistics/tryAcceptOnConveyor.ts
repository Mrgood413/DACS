import { BUILDING_SORTER, CONVEYOR_ITEM_SPACING, getStorage } from '../config';
import { getEntityDefinition } from '../entity/getEntityDefinition';
import type { ConveyorItem, ConveyorItems, Entity, ItemType, Point } from '../types';
import { getDirectionBetween } from './getDirectionBetween';
import { getEntryProgress } from './getEntryProgress';
import { insertConveyorItem } from './insertConveyorItem';

function getAdjacentSourceTile(source: Entity, targetX: number, targetY: number): Point | undefined {
  for (let y = source.y; y < source.y + source.height; y++) {
    for (let x = source.x; x < source.x + source.width; x++) {
      if (getDirectionBetween(x, y, targetX, targetY) !== -1) {
        return { x, y };
      }
    }
  }
  return undefined;
}

function getBackProgress(items: ConveyorItem[]): number {
  if (items.length === 0) {
    return Number.POSITIVE_INFINITY;
  }
  let smallest = items[0].progress;
  for (const item of items) {
    if (item.progress < smallest) {
      smallest = item.progress;
    }
  }
  return smallest;
}

export function tryAcceptOnConveyor(
  target: Entity,
  itemType: ItemType,
  source: Entity,
  conveyorItems: ConveyorItems,
): boolean {
  if (target.constructing) {
    return false;
  }
  const sourceTile = getAdjacentSourceTile(source, target.x, target.y);
  if (sourceTile === undefined) {
    return false;
  }
  const direction = getDirectionBetween(sourceTile.x, sourceTile.y, target.x, target.y);
  const rotation = ((Math.round(target.rotation) % 4) + 4) % 4;
  const relative = ((direction - rotation) % 4 + 4) % 4;

  if (target.type === BUILDING_SORTER && relative !== 0) {
    return false;
  }

  if (getEntityDefinition(source.type).rotatable && source.type !== BUILDING_SORTER) {
    const sourceRotation = ((Math.round(source.rotation) % 4) + 4) % 4;
    if ((sourceRotation + 2) % 4 === rotation) {
      return false;
    }
  }

  if (relative === 2) {
    return false;
  }

  const list = conveyorItems.get(target.id) ?? [];
  const progress = getEntryProgress(source);
  if (list.length >= getStorage(target.type) || getBackProgress(list) < progress + CONVEYOR_ITEM_SPACING - 1e-6) {
    return false;
  }

  const item: ConveyorItem = { type: itemType, progress };
  if (relative !== 0) {
    item.from = (direction + 2) % 4;
  }
  insertConveyorItem(list, item);
  conveyorItems.set(target.id, list);
  return true;
}
