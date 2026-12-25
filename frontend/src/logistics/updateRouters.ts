import { BUILDING_ROUTER, CONVEYOR_SPEED_TILES_PER_SECOND, getItemDelay } from '../config';
import type { ConveyorItems, CoreResources, Entity } from '../types';
import { getTargetInDirection } from './getConveyorTarget';
import { tryDeliverItem } from './tryDeliverItem';

const ROUTER_RANDOM_DUMP_CHANCE = 0.35;
const EPSILON = 1e-6;

export function updateRouters(
  entities: Entity[],
  conveyorItems: ConveyorItems,
  deltaSeconds: number,
  coreResources: CoreResources = new Map(),
): void {
  for (const router of entities) {
    if (router.type !== BUILDING_ROUTER || router.constructing) {
      continue;
    }
    const arrivals = (router.routerArrivals ?? []).filter((arrival) => {
      arrival.progress += CONVEYOR_SPEED_TILES_PER_SECOND * deltaSeconds;
      return arrival.progress < 0.5;
    });
    router.routerArrivals = arrivals;
    const cooldowns = (router.routerCooldowns ?? [0, 0, 0, 0]).map((left) => Math.max(-deltaSeconds, left - deltaSeconds));
    router.routerCooldowns = cooldowns;
    const inventory = router.routerInventory;
    if (inventory === undefined || inventory.size === 0) {
      continue;
    }

    const rotation = ((Math.round(router.rotation) % 4) + 4) % 4;
    for (let turn = 0; turn < 4; turn++) {
      const direction = (rotation + turn) % 4;
      if (cooldowns[direction] > EPSILON) {
        continue;
      }
      if ((router.routerExtra ?? -1) === direction && Math.random() >= ROUTER_RANDOM_DUMP_CHANCE) {
        continue;
      }
      const target = getTargetInDirection(router, direction, entities);
      if (target.kind === 'none') {
        continue;
      }
      for (const [itemType, count] of inventory) {
        const stillArriving = arrivals.filter((arrival) => arrival.type === itemType).length;
        if (count - stillArriving <= 0) {
          continue;
        }
        if (tryDeliverItem(target, itemType, router, conveyorItems, coreResources)) {
          cooldowns[direction] += getItemDelay(target.kind === 'conveyor' ? target.entity.type : router.type);
          if (count <= 1) {
            inventory.delete(itemType);
          } else {
            inventory.set(itemType, count - 1);
          }
          break;
        }
      }
    }
    router.rotation = (rotation + 1) % 4;
  }
}
