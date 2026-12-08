import { ENV_WALL_NONE, TILE_SIZE } from '../config';
import type { EnvironmentMap, Point } from '../types';

/** Bước dò dọc đường đạn (px). */
const STEP = TILE_SIZE / 8;

/** Đường thẳng giữa hai điểm (px thế giới) có thông không. Chỉ tường địa hình chắn; nước không chắn đạn. */
export function hasClearShot(map: EnvironmentMap, from: Point, to: Point): boolean {
  const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / STEP));
  for (let i = 0; i <= steps; i++) {
    const x = Math.floor((from.x + ((to.x - from.x) * i) / steps) / TILE_SIZE);
    const y = Math.floor((from.y + ((to.y - from.y) * i) / steps) / TILE_SIZE);
    if (x >= 0 && y >= 0 && x < map.width && y < map.height && map.wall[y * map.width + x] !== ENV_WALL_NONE) {
      return false;
    }
  }
  return true;
}
