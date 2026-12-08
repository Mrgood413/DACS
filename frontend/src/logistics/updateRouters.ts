import { BUILDING_ROUTER, CONVEYOR_SPEED_TILES_PER_SECOND } from '../config';
import type { ConveyorItems, CoreResources, Entity, ItemType } from '../types';
import { getConveyorTarget } from './getConveyorTarget';
import { tryDeliverItem } from './tryDeliverItem';

/** Xác suất dump ngẫu nhiên theo hướng rotation hiện tại (giống Mindustry 0.35). */
const ROUTER_RANDOM_DUMP_CHANCE = 0.35;

/**
 * Cập nhật mọi router theo đúng nghiệp vụ Mindustry Router (Router.java):
 * - Router chứa item trong kho (tối đa ROUTER_CAPACITY). Item vừa vào phải trôi tới giữa router mới được đẩy ra.
 * - Mỗi khung hình, nếu có item trong kho:
 *   + Nếu hướng item vừa đến (routerExtra) khác rotation, hoặc ngẫu nhiên 35% → dump theo hướng rotation.
 *   + Đích dump có thể là băng chuyền, trụ súng (nạp đạn đồng), router khác hoặc nhà chính.
 *   + Sau đó LUÔN xoay rotation sang hướng kế tiếp (0→1→2→3→0), dù dump có thành công hay không.
 * - Như vậy item được chia đều tuần tự tới các công trình ở 4 phía (round-robin).
 * - routerExtra (hướng item đến) chỉ được SET khi item mới đến router (trong tryDeliverItem),
 *   KHÔNG bao giờ thay đổi khi dump (giống Router.java handleItem).
 * @param entities Danh sách thực thể.
 * @param conveyorItems Vật phẩm trên băng chuyền (sửa tại chỗ).
 * @param deltaSeconds Thời gian khung hình (giây).
 * @param coreResources Kho nhà chính (sửa tại chỗ khi dump vào nhà chính).
 */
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
    // Item mới vào trôi từ mép tới giữa router theo tốc độ băng chuyền.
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

    // Quyết định có dump theo hướng rotation hay không (giống Mindustry Router.java):
    // dump nếu hướng item đến (extra) khác rotation, hoặc ngẫu nhiên 35%.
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
            // KHÔNG set routerExtra = rotation ở đây. Trong Router.java, extra chỉ set trong handleItem
            // khi item mới đến, không bao giờ thay đổi khi dump.
            break;
          }
        }
      }
    }

    // LUÔN xoay hướng dump sang phía kế tiếp, dù dump có thành công hay không (giống Mindustry).
    router.rotation = ((rotation + 1) % 4 + 4) % 4;
  }
}
