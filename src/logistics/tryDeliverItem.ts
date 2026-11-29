import {
  CONVEYOR_ACCEPT_BACK_PROGRESS,
  ITEM_COPPER,
  JUNCTION_CAPACITY,
  ROUTER_CAPACITY,
  TURRET_MAX_AMMO,
} from '../config';
import type { ConveyorItem, ConveyorItems, CoreResources, Entity, ItemType } from '../types';
import type { ConveyorTarget } from './getConveyorTarget';
import { getDirectionBetween } from './getDirectionBetween';
import { insertConveyorItem } from './insertConveyorItem';
import { tryAcceptOnConveyor } from './tryAcceptOnConveyor';

/**
 * Giao một vật phẩm từ nguồn tới công trình đích.
 * - Trụ súng: chỉ nhận đồng, mỗi viên +1 đạn (tối đa TURRET_MAX_AMMO); trả false nếu đầy hoặc sai loại.
 * - Nhà chính: nhận mọi loại, cộng vào kho tài nguyên; luôn trả true.
 * - Router: nhận mọi loại vào kho chứa (tối đa ROUTER_CAPACITY tổng cộng); trả false nếu đầy.
 * - Junction: nhận vật phẩm vào làn ứng với hướng di chuyển từ nguồn sang junction (tối đa JUNCTION_CAPACITY mỗi làn).
 * - Băng chuyền khác: theo luật nhận của Mindustry (xem tryAcceptOnConveyor);
 *   trả false nếu hết chỗ hoặc vật phẩm đi vào sai hướng.
 * @param target Đích lấy từ getConveyorTarget.
 * @param itemType Loại vật phẩm được giao.
 * @param source Thực thể nguồn (băng chuyền đang chở, router, junction hoặc máy đào).
 * @param conveyorItems Trạng thái item trên các băng chuyền (sửa tại chỗ).
 * @param coreResources Kho nhà chính (sửa tại chỗ).
 * @returns true nếu vật phẩm được nhận, false nếu đích đầy/không nhận/loại sai.
 */
export function tryDeliverItem(
  target: ConveyorTarget,
  itemType: ItemType,
  source: Entity,
  conveyorItems: ConveyorItems,
  coreResources: CoreResources,
): boolean {
  if (target.kind === 'turret') {
    if (itemType !== ITEM_COPPER) {
      return false;
    }
    const turret = target.entity;
    if ((turret.ammo ?? 0) >= (turret.maxAmmo ?? TURRET_MAX_AMMO)) {
      return false;
    }
    turret.ammo = (turret.ammo ?? 0) + 1;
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
    if (total >= ROUTER_CAPACITY) {
      return false;
    }
    inventory.set(itemType, (inventory.get(itemType) ?? 0) + 1);
    // Ghi nhận hướng item đến từ nguồn (giống Mindustry handleItem sets extra).
    router.routerExtra = getDirectionBetween(router.x, router.y, source.x, source.y);
    router.routerInventory = inventory;
    return true;
  }
  if (target.kind === 'junction') {
    const junction = target.entity;
    let direction = -1;
    for (let y = source.y; y < source.y + source.height && direction === -1; y++) {
      for (let x = source.x; x < source.x + source.width; x++) {
        const d = getDirectionBetween(x, y, junction.x, junction.y);
        if (d !== -1) {
          direction = d;
          break;
        }
      }
    }
    if (direction === -1) {
      return false;
    }
    const buffers = junction.junctionBuffers ?? new Map<number, ConveyorItem[]>();
    const lane = buffers.get(direction) ?? [];
    if (lane.length >= JUNCTION_CAPACITY) {
      return false;
    }
    let backProgress = 1;
    for (const item of lane) {
      if (item.progress < backProgress) {
        backProgress = item.progress;
      }
    }
    if (backProgress <= CONVEYOR_ACCEPT_BACK_PROGRESS) {
      return false;
    }
    insertConveyorItem(lane, { type: itemType, progress: 0 });
    buffers.set(direction, lane);
    junction.junctionBuffers = buffers;
    return true;
  }
  if (target.kind === 'conveyor') {
    return tryAcceptOnConveyor(target.entity, itemType, source, conveyorItems);
  }
  return false;
}
