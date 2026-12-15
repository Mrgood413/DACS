import { TILE_GRASS } from '../config';
import type { GameMap } from '../types';

export function createMap(width: number, height: number): GameMap {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width <= 0 || height <= 0) {
    throw new Error('Kích thước map không hợp lệ');
  }
  const tiles = new Uint8Array(width * height);
  tiles.fill(TILE_GRASS);
  return { width, height, tiles };
}
