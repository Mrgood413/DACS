import { MINIMAP_SIZE, TILE_SIZE } from '../config';

export function getMinimapScale(map: { width: number; height: number }, maxSize = MINIMAP_SIZE): number {
  return maxSize / (Math.max(map.width, map.height) * TILE_SIZE);
}
