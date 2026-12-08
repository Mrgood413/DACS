import { Graphics } from 'pixi.js';
import { BUILDING_BANNER, BUILDING_JUNCTION, ITEM_COLORS, ITEM_SIZE } from '../config';
import type { ConveyorItem, ConveyorItems, Entity } from '../types';
import { getItemPosition } from './getItemPosition';
import { getItemCovers, subtractRects } from './itemCover';
import type { SinkingItem } from './sinkingItems';

/**
 * Vẽ mọi vật phẩm đang đi (hình vuông màu theo loại). Phần nằm dưới junction, router, trụ súng,
 * máy đào hay nhà chính bị cắt bỏ nên vật phẩm trôi chìm vào và ló ra từ dưới công trình.
 * @param graphics Graphics dùng riêng cho vật phẩm (nằm trong lớp thế giới).
 * @param entities Danh sách thực thể.
 * @param conveyorItems Vật phẩm trên băng chuyền.
 * @param sinking Vật phẩm đang trôi vào dưới trụ súng / nhà chính.
 */
export function drawConveyorItems(
  graphics: Graphics,
  entities: Entity[],
  conveyorItems: ConveyorItems,
  sinking: SinkingItem[] = [],
): void {
  graphics.clear();
  const covers = getItemCovers(entities);
  const draw = (block: Pick<Entity, 'x' | 'y'>, item: ConveyorItem, direction: number): void => {
    const { x, y } = getItemPosition(block, item, direction);
    const square = { x: x - ITEM_SIZE / 2, y: y - ITEM_SIZE / 2, width: ITEM_SIZE, height: ITEM_SIZE };
    for (const piece of subtractRects(square, covers)) {
      graphics.rect(piece.x, piece.y, piece.width, piece.height).fill(ITEM_COLORS[item.type] ?? 0xff00ff);
    }
  };

  for (const block of entities) {
    if (block.constructing) {
      continue;
    }
    if (block.type === BUILDING_BANNER) {
      for (const item of conveyorItems.get(block.id) ?? []) {
        draw(block, item, block.rotation);
      }
    } else if (block.type === BUILDING_JUNCTION) {
      // Trong junction vật phẩm nằm khuất, nhưng nửa hình còn ló ra ở mép khi mới vào / sắp ra.
      for (const [direction, lane] of block.junctionBuffers ?? []) {
        for (const item of lane) {
          draw(block, item, direction);
        }
      }
    }
  }
  for (const { block, item, direction } of sinking) {
    draw(block, item, direction);
  }
}
