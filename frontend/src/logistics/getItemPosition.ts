import { TILE_SIZE } from '../config';
import type { ConveyorItem, Entity, Point } from '../types';
import { getConveyorDirection } from './getConveyorDirection';

/**
 * Vị trí tâm vật phẩm (pixel thế giới) khi đi qua một ô 1×1.
 * Nửa đầu (progress < 0.5) đi từ phía vào tới giữa ô, nửa sau đi từ giữa ô ra theo hướng đầu ra.
 * progress âm nghĩa là vật phẩm còn ở phía ngoài ô, đang đi ra từ router.
 * @param block Ô đang chở vật phẩm.
 * @param item Vật phẩm (from = phía đi vào; không có thì vào từ phía đối diện đầu ra).
 * @param direction Hướng đầu ra 0–3.
 */
export function getItemPosition(block: Pick<Entity, 'x' | 'y'>, item: ConveyorItem, direction: number): Point {
  const centerX = (block.x + 0.5) * TILE_SIZE;
  const centerY = (block.y + 0.5) * TILE_SIZE;
  const entering = item.progress < 0.5;
  const side = getConveyorDirection(entering ? (item.from ?? (direction + 2) % 4) : direction);
  const distance = Math.abs(item.progress - 0.5) * TILE_SIZE;
  return { x: centerX + side.x * distance, y: centerY + side.y * distance };
}
