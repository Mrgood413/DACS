import { BUILDING_DRILL, DRILL_ITEM_CAPACITY } from '../config';
import type { ConveyorItems, DrillAccumulators, Entity, EnvironmentMap } from '../types';
import { findConveyorAt } from './findConveyorAt';
import { getDrillOutput } from './getDrillOutput';
import { tryAcceptOnConveyor } from './tryAcceptOnConveyor';

/**
 * Cho mọi máy đào sản xuất vật phẩm theo số ô quặng bên dưới (mỗi ô = 30 item/phút).
 * Item làm ra được giữ trong máy (tối đa DRILL_ITEM_CAPACITY) rồi đẩy ra một băng chuyền ngẫu nhiên ở cạnh,
 * theo luật nhận của băng chuyền (không nhận băng hướng vào máy). Kho đầy thì ngừng đào.
 * @param entities Danh sách thực thể.
 * @param map Map môi trường.
 * @param accumulators Bộ đếm thời gian sản xuất (sửa tại chỗ).
 * @param conveyorItems Item trên băng chuyền (sửa tại chỗ).
 * @param deltaSeconds Thời gian khung hình (giây).
 * @param random Hàm ngẫu nhiên [0,1) — truyền vào để test được (mặc định Math.random).
 */
export function updateDrills(
  entities: Entity[],
  map: EnvironmentMap,
  accumulators: DrillAccumulators,
  conveyorItems: ConveyorItems,
  deltaSeconds: number,
  random: () => number = Math.random,
): void {
  for (const drill of entities) {
    if (drill.type !== BUILDING_DRILL || drill.constructing) {
      continue;
    }
    const output = getDrillOutput(drill, map, entities);
    let stored = drill.storedItems ?? 0;
    if (output.itemsPerSecond > 0 && stored < DRILL_ITEM_CAPACITY) {
      const progress = (accumulators.get(drill.id) ?? 0) + output.itemsPerSecond * deltaSeconds;
      const made = Math.min(Math.floor(progress + 1e-9), DRILL_ITEM_CAPACITY - stored);
      stored += made;
      accumulators.set(drill.id, Math.max(0, Math.min(1, progress - made)));
    } else if (output.itemsPerSecond <= 0) {
      accumulators.delete(drill.id);
    }
    drill.storedItems = stored;
    if (stored <= 0 || output.outputTiles.length === 0) {
      continue;
    }
    // Thử các cạnh theo thứ tự ngẫu nhiên cho tới khi có băng chuyền nhận được item.
    const candidates = [...output.outputTiles];
    for (let i = candidates.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
    }
    for (const tile of candidates) {
      const conveyor = findConveyorAt(entities, tile.x, tile.y);
      if (conveyor !== undefined && tryAcceptOnConveyor(conveyor, output.itemType, drill, conveyorItems)) {
        drill.storedItems = stored - 1;
        break;
      }
    }
  }
}
