import { ENV_WALL_NONE, TERRAIN_WATER } from '../config';
import type { EnvironmentMap } from '../types';

export function isTerrainBuildable(map: EnvironmentMap, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= map.width || y >= map.height) {
    return false;
  }
  const index = y * map.width + x;
  return map.terrain[index] !== TERRAIN_WATER && map.wall[index] === ENV_WALL_NONE;
}
