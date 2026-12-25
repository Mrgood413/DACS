import type { ConveyorItems, CoreResources, Entity, ItemType, Point } from '../types';
import { getTargetAt } from './getConveyorTarget';
import { tryDeliverItem } from './tryDeliverItem';

export function getEdgeTiles(block: Pick<Entity, 'x' | 'y' | 'width' | 'height'>): Point[] {
  const tiles: Point[] = [];
  for (let x = block.x; x < block.x + block.width; x++) {
    tiles.push({ x, y: block.y - 1 }, { x, y: block.y + block.height });
  }
  for (let y = block.y; y < block.y + block.height; y++) {
    tiles.push({ x: block.x - 1, y }, { x: block.x + block.width, y });
  }
  return tiles;
}

/** Đẩy một item ra khối bất kỳ nằm sát cạnh, thứ tự thử ngẫu nhiên. */
export function dumpItem(
  block: Entity,
  item: ItemType,
  entities: Entity[],
  conveyorItems: ConveyorItems,
  coreResources: CoreResources,
  random: () => number,
): boolean {
  const tiles = getEdgeTiles(block);
  for (let i = tiles.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [tiles[i], tiles[j]] = [tiles[j], tiles[i]];
  }
  return tiles.some((tile) =>
    tryDeliverItem(getTargetAt(entities, tile.x, tile.y), item, block, conveyorItems, coreResources),
  );
}
