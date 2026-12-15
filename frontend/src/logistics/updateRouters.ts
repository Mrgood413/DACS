import { BUILDING_ROUTER, CONVEYOR_SPEED_TILES_PER_SECOND } from '../config';
import type { ConveyorItems, CoreResources, Entity, ItemType } from '../types';
import { getConveyorTarget } from './getConveyorTarget';
import { tryDeliverItem } from './tryDeliverItem';

const ROUTER_RANDOM_DUMP_CHANCE = 0.35;

export function updateRouters(
  entities: Entity[],
  conveyorItems: ConveyorItems,
  deltaSeconds: number,
  coreResources: CoreResources = new Map(),
): void {
  const random = Math.random;

  for (const router of entities) {
    if (router.type !== BUILDING_ROUTER || router.constructing) {
      continue;
    }
    const arrivals = (router.routerArrivals ?? []).filter((arrival) => {
      arrival.progress += CONVEYOR_SPEED_TILES_PER_SECOND * deltaSeconds;
      return arrival.progress < 0.5;
    });
    router.routerArrivals = arrivals;
    const inventory = router.routerInventory;
    if (inventory === undefined || inventory.size === 0) {
      continue;
    }

    const rotation = ((Math.round(router.rotation) % 4) + 4) % 4;
    router.rotation = rotation;

    const routerExtra = router.routerExtra ?? -1;
    const shouldDump = routerExtra !== rotation || random() < ROUTER_RANDOM_DUMP_CHANCE;

    if (shouldDump) {
      const target = getConveyorTarget(router, entities);
      if (target.kind !== 'none') {
        for (const [itemType, count] of inventory) {
          const stillArriving = arrivals.filter((arrival) => arrival.type === itemType).length;
          if (count - stillArriving <= 0) {
            continue;
          }
          if (tryDeliverItem(target, itemType as ItemType, router, conveyorItems, coreResources)) {
            const remaining = count - 1;
            if (remaining <= 0) {
              inventory.delete(itemType);
            } else {
              inventory.set(itemType, remaining);
            }
            break;
          }
        }
      }
    }

    router.rotation = ((rotation + 1) % 4 + 4) % 4;
  }
}
