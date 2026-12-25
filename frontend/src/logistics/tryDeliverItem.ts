import {
  BUILDING_JUNCTION,
  BUILDING_ROUTER,
  CONVEYOR_ITEM_SPACING,
  getStorage,
  STAT_BY_BUILDING,
  toItemAmounts,
  TURRET_STATS,
} from '../config';
import type { ConveyorItem, ConveyorItems, CoreResources, Entity, ItemType } from '../types';
import type { ConveyorTarget } from './getConveyorTarget';
import { getDirectionBetween } from './getDirectionBetween';
import { getEntryProgress } from './getEntryProgress';
import { insertConveyorItem } from './insertConveyorItem';
import { tryAcceptOnConveyor } from './tryAcceptOnConveyor';

function getAdjacentDirection(block: Entity, source: Entity): number {
  for (let y = source.y; y < source.y + source.height; y++) {
    for (let x = source.x; x < source.x + source.width; x++) {
      const direction = getDirectionBetween(block.x, block.y, x, y);
      if (direction !== -1) {
        return direction;
      }
    }
  }
  return -1;
}

export function tryDeliverItem(
  target: ConveyorTarget,
  itemType: ItemType,
  source: Entity,
  conveyorItems: ConveyorItems,
  coreResources: CoreResources,
): boolean {
  if (target.kind === 'turret') {
    const turret = target.entity;
    const stat = TURRET_STATS[turret.type];
    if (stat?.kind !== 'bullet' || !stat.ammo.has(itemType) || (turret.ammo ?? 0) >= getStorage(turret.type)) {
      return false;
    }
    turret.ammo = (turret.ammo ?? 0) + 1;
    return true;
  }
  if (target.kind === 'storage') {
    const block = target.entity;
    const limit = toItemAmounts(STAT_BY_BUILDING[block.type].tag?.item?.onlytake).get(itemType) ?? 0;
    const inventory = block.inventory ?? new Map<ItemType, number>();
    const count = inventory.get(itemType) ?? 0;
    if (count >= limit) {
      return false;
    }
    inventory.set(itemType, count + 1);
    block.inventory = inventory;
    return true;
  }
  if (target.kind === 'core') {
    coreResources.set(itemType, (coreResources.get(itemType) ?? 0) + 1);
    return true;
  }
  if (target.kind === 'router') {
    const router = target.entity;
    const inventory = router.routerInventory ?? new Map<ItemType, number>();
    const total = [...inventory.values()].reduce((a, b) => a + b, 0);
    if (total >= getStorage(BUILDING_ROUTER)) {
      return false;
    }
    inventory.set(itemType, (inventory.get(itemType) ?? 0) + 1);
    const from = getAdjacentDirection(router, source);
    router.routerExtra = from;
    if (from !== -1) {
      const arrival: ConveyorItem = { type: itemType, progress: getEntryProgress(source), from };
      router.routerArrivals = [...(router.routerArrivals ?? []), arrival];
    }
    router.routerInventory = inventory;
    return true;
  }
  if (target.kind === 'junction') {
    const junction = target.entity;
    const from = getAdjacentDirection(junction, source);
    const direction = from === -1 ? -1 : (from + 2) % 4;
    if (direction === -1) {
      return false;
    }
    const buffers = junction.junctionBuffers ?? new Map<number, ConveyorItem[]>();
    const lane = buffers.get(direction) ?? [];
    if (lane.length >= getStorage(BUILDING_JUNCTION)) {
      return false;
    }
    let backProgress = 1;
    for (const item of lane) {
      if (item.progress < backProgress) {
        backProgress = item.progress;
      }
    }
    const progress = getEntryProgress(source);
    if (backProgress < progress + CONVEYOR_ITEM_SPACING - 1e-6) {
      return false;
    }
    insertConveyorItem(lane, { type: itemType, progress });
    buffers.set(direction, lane);
    junction.junctionBuffers = buffers;
    return true;
  }
  if (target.kind === 'conveyor') {
    return tryAcceptOnConveyor(target.entity, itemType, source, conveyorItems);
  }
  return false;
}
