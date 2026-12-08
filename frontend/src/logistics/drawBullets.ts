import type { Graphics } from 'pixi.js';
import { TILE_SIZE, TURRET_RANGE } from '../config';
import type { Bullet } from '../types';

const TRAIL_MAX_LENGTH = 37.8;
const TRAIL_WIDTH = 2.8;
/** Các nấc của đuôi đạn từ cuối đuôi tới đầu: [đến phần mấy của chiều dài, màu, độ đậm]. */
const TRAIL_STEPS: ReadonlyArray<readonly [number, number, number]> = [
  [0.14, 0xf2c22e, 0.05],
  [0.32, 0xf2c22e, 0.18],
  [0.5, 0xf2c22e, 0.34],
  [0.66, 0xf8d346, 0.55],
  [0.82, 0xffe45e, 0.75],
  [1, 0xffe45e, 0.95],
];

/**
 * Vẽ toàn bộ đạn đang bay: đuôi vệt sáng nhạt dần và đầu đạn tròn (theo preview/gun-preview.html).
 * @param graphics Graphics dùng riêng cho đạn (nằm trong world).
 * @param bullets Danh sách đạn đang hoạt động.
 */
export function drawBullets(graphics: Graphics, bullets: Bullet[]): void {
  graphics.clear();
  const maxRange = (TURRET_RANGE + 1) * TILE_SIZE;
  for (const bullet of bullets) {
    const speed = Math.hypot(bullet.vx, bullet.vy);
    const dirX = speed > 0 ? bullet.vx / speed : 1;
    const dirY = speed > 0 ? bullet.vy / speed : 0;
    const travelled = Math.max(0, maxRange - bullet.remainingDistance);
    const length = Math.min(TRAIL_MAX_LENGTH, travelled / 2);

    if (length > 0.5) {
      let from = 0;
      for (const [to, color, alpha] of TRAIL_STEPS) {
        graphics
          .moveTo(bullet.x - dirX * length * (1 - from), bullet.y - dirY * length * (1 - from))
          .lineTo(bullet.x - dirX * length * (1 - to), bullet.y - dirY * length * (1 - to))
          .stroke({ width: TRAIL_WIDTH, color, alpha });
        from = to;
      }
    }
    graphics.circle(bullet.x, bullet.y, 1.5).fill(0xffe45e);
    graphics.circle(bullet.x, bullet.y, 0.65).fill({ color: 0xfffdf5, alpha: 0.9 });
  }
}
