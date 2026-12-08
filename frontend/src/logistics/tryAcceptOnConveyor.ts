import { CONVEYOR_ITEM_CAPACITY, CONVEYOR_ITEM_SPACING } from '../config';
import { getEntityDefinition } from '../entity/getEntityDefinition';
import type { ConveyorItem, ConveyorItems, Entity, ItemType, Point } from '../types';
import { getDirectionBetween } from './getDirectionBetween';
import { getEntryProgress } from './getEntryProgress';
import { insertConveyorItem } from './insertConveyorItem';

/**
 * Tìm ô thuộc khối nguồn nằm ngay cạnh ô đích (nguồn có thể là khối nhiều ô như máy đào 2×2).
 * @param source Thực thể nguồn.
 * @param targetX Toạ độ ô ngang của đích.
 * @param targetY Toạ độ ô dọc của đích.
 * @returns Ô nguồn kề đích, hoặc undefined nếu không kề theo 4 hướng.
 */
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

/**
 * Lấy tiến độ của vật phẩm nằm sau cùng trên băng chuyền (nhỏ nhất); băng trống thì coi như 1.
 * Mindustry gọi giá trị này là minitem và dùng nó để biết còn chỗ cho vật phẩm mới hay không.
 * @param items Danh sách vật phẩm đã sắp xếp tăng dần theo progress.
 * @returns Tiến độ nhỏ nhất, hoặc 1 nếu danh sách rỗng.
 */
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

/**
 * Thử đưa một vật phẩm từ nguồn vào băng chuyền đích:
 * - Vào từ phía sau hoặc bên cạnh: cần ô còn chỗ (tối đa CONVEYOR_ITEM_CAPACITY) và vật phẩm sau cùng đã đi đủ xa. Vật phẩm bắt đầu ở mép ô phía nguồn
 *   (progress 0), nên chạy liền mạch từ ô trước sang; vào từ bên cạnh thì ghi thêm `from` để rẽ ở giữa ô.
 * - Vào từ đầu ra (nguồn nằm trước mặt băng): từ chối.
 * - Nguồn xoay được mà đang hướng ra khỏi băng đích (ngược chiều): từ chối, giống Mindustry.
 * - Nguồn là router: vật phẩm bắt đầu từ giữa router (progress −0.5).
 * @param target Băng chuyền đích.
 * @param itemType Loại vật phẩm.
 * @param source Thực thể nguồn (băng chuyền khác, máy đào...).
 * @param conveyorItems Trạng thái vật phẩm trên các băng chuyền (sửa tại chỗ).
 * @returns true nếu băng chuyền nhận vật phẩm, false nếu không đủ chỗ hoặc sai hướng.
 */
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

  if (getEntityDefinition(source.type).rotatable) {
    const sourceRotation = ((Math.round(source.rotation) % 4) + 4) % 4;
    if ((sourceRotation + 2) % 4 === rotation) {
      return false;
    }
  }

  // relative 0 = từ phía sau, 1 / 3 = từ bên cạnh, 2 = từ đầu ra (từ chối).
  if (relative === 2) {
    return false;
  }

  const list = conveyorItems.get(target.id) ?? [];
  const progress = getEntryProgress(source);
  if (list.length >= CONVEYOR_ITEM_CAPACITY || getBackProgress(list) < progress + CONVEYOR_ITEM_SPACING) {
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
