import { Graphics, Matrix } from 'pixi.js';
import type { Texture } from 'pixi.js';
import { BUILDING_CONVEYOR, BUILDING_JUNCTION, ITEM_SIZE } from '../config';
import type { ConveyorItem, ConveyorItems, Entity } from '../types';
import { getItemPosition } from './getItemPosition';
import { getItemCovers, subtractRects } from './itemCover';
import type { SinkingItem } from './sinkingItems';

export function drawConveyorItems(
  graphics: Graphics,
  entities: Entity[],
  conveyorItems: ConveyorItems,
  icons: ReadonlyMap<number, Texture>,
  sinking: SinkingItem[] = [],
): void {
  graphics.clear();
  const covers = getItemCovers(entities);
  const draw = (block: Pick<Entity, 'x' | 'y'>, item: ConveyorItem, direction: number): void => {
    const { x, y } = getItemPosition(block, item, direction);
    const square = { x: x - ITEM_SIZE / 2, y: y - ITEM_SIZE / 2, width: ITEM_SIZE, height: ITEM_SIZE };
    const texture = icons.get(item.type);
    if (texture === undefined) {
      return;
    }
    const matrix = new Matrix(ITEM_SIZE / texture.width, 0, 0, ITEM_SIZE / texture.height, square.x, square.y);
    for (const piece of subtractRects(square, covers)) {
      graphics.rect(piece.x, piece.y, piece.width, piece.height).fill({ texture, matrix, textureSpace: 'global' });
    }
  };

  for (const block of entities) {
    if (block.constructing) {
      continue;
    }
    if (block.type === BUILDING_CONVEYOR) {
      for (const item of conveyorItems.get(block.id) ?? []) {
        draw(block, item, block.rotation);
      }
    } else if (block.type === BUILDING_JUNCTION) {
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
