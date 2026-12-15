import { TILE_SIZE } from '../config';
import type { ConveyorItem, Entity, Point } from '../types';
import { getConveyorDirection } from './getConveyorDirection';

export function getItemPosition(block: Pick<Entity, 'x' | 'y'>, item: ConveyorItem, direction: number): Point {
  const centerX = (block.x + 0.5) * TILE_SIZE;
  const centerY = (block.y + 0.5) * TILE_SIZE;
  const entering = item.progress < 0.5;
  const side = getConveyorDirection(entering ? (item.from ?? (direction + 2) % 4) : direction);
  const distance = Math.abs(item.progress - 0.5) * TILE_SIZE;
  return { x: centerX + side.x * distance, y: centerY + side.y * distance };
}
