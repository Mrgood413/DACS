import type { Graphics } from 'pixi.js';
import { BUILDING_ELECTRIC_TURRET } from '../config';
import type { EntityType } from '../types';
import type { TurretShot } from './updateTurrets';

/** Hiệu ứng đạn bay / tia điện đang hiển thị trên thế giới. */
export type TurretShotEffect = {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  turretType: EntityType;
  age: number;
  duration: number;
};

const BALLISTIC_DURATION = 0.16;
const ELECTRIC_DURATION = 0.2;

/** Thêm các phát bắn mới vào danh sách hiệu ứng đang chạy. */
export function addTurretShotEffects(effects: TurretShotEffect[], shots: TurretShot[]): void {
  for (const shot of shots) {
    effects.push({
      fromX: shot.fromX,
      fromY: shot.fromY,
      toX: shot.toX,
      toY: shot.toY,
      turretType: shot.turretType,
      age: 0,
      duration: shot.turretType === BUILDING_ELECTRIC_TURRET ? ELECTRIC_DURATION : BALLISTIC_DURATION,
    });
  }
}

/** Cập nhật tuổi hiệu ứng đạn và loại bỏ những hiệu ứng đã kết thúc. */
export function updateTurretShotEffects(effects: TurretShotEffect[], deltaSeconds: number): void {
  for (let i = effects.length - 1; i >= 0; i--) {
    const effect = effects[i];
    effect.age += deltaSeconds;
    if (effect.age >= effect.duration) {
      effects.splice(i, 1);
    }
  }
}

/**
 * Vẽ đạn bay, tia lửa nòng súng, tia sét (Arc Turret) và vòng nổ va chạm lên Graphics trong world.
 */
export function drawTurretShots(graphics: Graphics, effects: TurretShotEffect[]): void {
  graphics.clear();
  for (const effect of effects) {
    const progress = Math.max(0, Math.min(1, effect.age / effect.duration));
    const alpha = Math.max(0, 1 - progress * 0.65);

    if (effect.turretType === BUILDING_ELECTRIC_TURRET) {
      // Tia điện cyan giật gấp khúc từ trụ tới mục tiêu.
      const dx = effect.toX - effect.fromX;
      const dy = effect.toY - effect.fromY;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      const mid1X = effect.fromX + dx * 0.33 + nx * 6;
      const mid1Y = effect.fromY + dy * 0.33 + ny * 6;
      const mid2X = effect.fromX + dx * 0.66 - nx * 6;
      const mid2Y = effect.fromY + dy * 0.66 - ny * 6;

      graphics
        .moveTo(effect.fromX, effect.fromY)
        .lineTo(mid1X, mid1Y)
        .lineTo(mid2X, mid2Y)
        .lineTo(effect.toX, effect.toY)
        .stroke({ width: 4, color: 0x35d2e0, alpha: alpha * 0.5 });

      graphics
        .moveTo(effect.fromX, effect.fromY)
        .lineTo(mid1X, mid1Y)
        .lineTo(mid2X, mid2Y)
        .lineTo(effect.toX, effect.toY)
        .stroke({ width: 1.8, color: 0xd9fbff, alpha });

      graphics.circle(effect.toX, effect.toY, 5 + progress * 6).stroke({ width: 2, color: 0x35d2e0, alpha });
    } else {
      // Đạn thường: vệt đạn vàng-cam bay nhanh tới mục tiêu + chớp nổ ở đầu nòng & điểm trúng.
      const travelT = Math.min(1, progress / 0.55);
      const tailT = Math.max(0, travelT - 0.35);
      const headX = effect.fromX + (effect.toX - effect.fromX) * travelT;
      const headY = effect.fromY + (effect.toY - effect.fromY) * travelT;
      const tailX = effect.fromX + (effect.toX - effect.fromX) * tailT;
      const tailY = effect.fromY + (effect.toY - effect.fromY) * tailT;

      if (progress < 0.45) {
        graphics.circle(effect.fromX, effect.fromY, 5 * (1 - progress / 0.45)).fill({ color: 0xffe48f, alpha: 0.85 });
      }

      if (travelT < 1) {
        graphics
          .moveTo(tailX, tailY)
          .lineTo(headX, headY)
          .stroke({ width: 3, color: 0xffb347, alpha });
        graphics.circle(headX, headY, 2.5).fill({ color: 0xfff3c4, alpha });
      } else {
        const hitProgress = (progress - 0.55) / 0.45;
        const radius = 3 + hitProgress * 7;
        graphics.circle(effect.toX, effect.toY, radius).fill({ color: 0xff9d3b, alpha: (1 - hitProgress) * 0.85 });
        graphics.circle(effect.toX, effect.toY, radius * 0.5).fill({ color: 0xfff5d6, alpha: 1 - hitProgress });
      }
    }
  }
}
