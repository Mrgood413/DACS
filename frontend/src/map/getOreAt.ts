import { ENV_WALL_NONE, ORE_ITEMS } from '../config';
import type { EnvironmentMap, ItemType } from '../types';

function readOre(map: EnvironmentMap, x: number, y: number, insideWall: boolean): ItemType | null {
  if (x < 0 || y < 0 || x >= map.width || y >= map.height) {
    return null;
  }
  const index = y * map.width + x;
  return (map.wall[index] !== ENV_WALL_NONE) === insideWall ? (ORE_ITEMS[map.terrain[index]] ?? null) : null;
}

export function getGroundOreItem(map: EnvironmentMap, x: number, y: number): ItemType | null {
  return readOre(map, x, y, false);
}

export function getWallOreItem(map: EnvironmentMap, x: number, y: number): ItemType | null {
  return readOre(map, x, y, true);
}
