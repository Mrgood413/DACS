import type { Graphics } from 'pixi.js';
import { TURRET_BULLET_TRAIL_COLOR } from '../config';
import type { Bullet } from '../types';

/**
 * Vẽ toàn bộ đạn đang bay của trụ súng lên lớp thế giới. Gọi mỗi khung hình.
 * @param graphics Graphics dùng riêng cho đạn (nằm trong world).
 * @param bullets Danh sách đạn đang hoạt động.
 */
export function drawBullets(graphics: Graphics, bullets: Bullet[]): void {
  graphics.clear();
  for (const bullet of bullets) {
    const speed = Math.hypot(bullet.vx, bullet.vy);
    const dirX = speed > 0 ? bullet.vx / speed : 1;
    const dirY = speed > 0 ? bullet.vy / speed : 0;
    const tailX = bullet.x - dirX * 10;
    const tailY = bullet.y - dirY * 10;

    graphics.moveTo(tailX, tailY).lineTo(bullet.x, bullet.y);
    graphics.stroke({ width: 3, color: TURRET_BULLET_TRAIL_COLOR, alpha: 0.75 });
    graphics.circle(bullet.x, bullet.y, 3.2).fill(bullet.color);
    graphics.circle(bullet.x, bullet.y, 1.5).fill(0xfff5d6);
  }
}
