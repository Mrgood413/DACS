import {
  BUILDING_JUNCTION,
  CONVEYOR_ITEM_SPACING,
  CONVEYOR_SPEED_TILES_PER_SECOND,
} from '../config';
import type { ConveyorItems, CoreResources, Entity } from '../types';
import { getTargetInDirection } from './getConveyorTarget';
import type { SinkingItem } from './sinkingItems';
import { tryDeliverItem } from './tryDeliverItem';

/**
 * Cập nhật mọi Junction (khối giao nhau):
 * - Mỗi hướng di chuyển (0 = lên, 1 = phải, 2 = xuống, 3 = trái) có hàng đợi độc lập trong junctionBuffers,
 *   nhờ đó 2 tuyến băng chuyền giao cắt nhau không bao giờ trộn hàng hóa.
 * - Giai đoạn 1: đẩy các item trong từng làn tiến về phía đầu ra theo tốc độ băng chuyền.
 * - Giai đoạn 2: item tới đầu ra được giao thẳng sang ô phía đối diện theo đúng hướng di chuyển của làn đó.
 * @param entities Danh sách thực thể.
 * @param conveyorItems Vật phẩm trên băng chuyền (sửa tại chỗ).
 * @param coreResources Kho nhà chính (sửa tại chỗ).
 * @param deltaSeconds Thời gian khung hình (giây).
 */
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
