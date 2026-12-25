import type { Graphics } from 'pixi.js';
import { BULLET_COLOR } from '../config';
import type { Bullet, BulletStyle } from '../types';

const RADIUS: Record<BulletStyle, number> = { 0: 2, 1: 4, 2: 1.65 };

export function drawBullets(graphics: Graphics, bullets: Bullet[]): void {
  graphics.clear();
  for (const bullet of bullets) {
    graphics.circle(bullet.x, bullet.y, RADIUS[bullet.style]).fill(BULLET_COLOR);
  }
}
