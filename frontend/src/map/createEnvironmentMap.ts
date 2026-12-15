import { ENV_WALL_NONE, TERRAIN_GRASS } from '../config';
import type { EnvironmentMap } from '../types';

export function createEnvironmentMap(width: number, height: number): EnvironmentMap {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width <= 0 || height <= 0) {
    throw new Error('Kích thước map không hợp lệ');
  }
  const terrain = new Uint8Array(width * height);
  terrain.fill(TERRAIN_GRASS);
  const wall = new Uint8Array(width * height);
  wall.fill(ENV_WALL_NONE);
  return { width, height, terrain, wall };
}
