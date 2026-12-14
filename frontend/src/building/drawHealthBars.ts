import type { Graphics } from 'pixi.js';
import {
  AMMO_BAR_BACKGROUND_COLOR,
  AMMO_BAR_COLOR,
  BUILDING_ELECTRIC_TURRET,
  BUILDING_TURRET,
  ENEMY_HEALTH_BAR_COLOR,
  HEALTH_BAR_BACKGROUND_COLOR,
  HEALTH_BAR_COLOR,
  HEALTH_BAR_HEIGHT,
  HEALTH_BAR_OFFSET,
  isEnemyType,
  TILE_SIZE,
} from '../config';
import type { Entity, Point } from '../types';
import { shouldShowHealthBar } from './shouldShowHealthBar';

/**
 * Xoá hình cũ rồi vẽ thanh máu/đạn dưới các công trình hoặc enemy đang bị thương. Gọi mỗi khung hình.
 * Công trình thường: thanh máu xanh theo tỉ lệ hp/maxHp.
 * Enemy (bug) bị thương: thanh máu đỏ theo tỉ lệ hp/maxHp.
 * Trụ súng đã xây xong: thanh đạn (đen → vàng, theo ammo/maxAmmo; trụ điện theo lượng điện), dùng cùng luật hiển thị như thanh máu.
 * Trụ súng đang xây, đang được sửa hoặc đang bị xoá: hiện thanh máu để thấy máu tăng / tụt.
 * graphics phải nằm trong lớp thế giới (di chuyển theo camera).
 * @param graphics Graphics dùng riêng cho thanh máu/đạn.
 * @param entities Danh sách thực thể.
 * @param mouseWorld Vị trí chuột trong thế giới (pixel), hoặc null khi chuột không ở trên map.
 */
export function drawHealthBars(
  graphics: Graphics,
  entities: Entity[],
  mouseWorld: Point | null,
  visibleEnemyIds?: ReadonlySet<number>,
): void {
  graphics.clear();
  const hpWorkIds = new Set(
    entities.flatMap((entity) => (entity.work && entity.work.action !== 'build' ? [entity.work.targetId] : [])),
  );
  for (const entity of entities) {
    if (
      isEnemyType(entity.type) &&
      visibleEnemyIds !== undefined &&
      !visibleEnemyIds.has(entity.id)
    ) {
      continue;
    }
    if (!shouldShowHealthBar(entity, mouseWorld)) {
      continue;
    }
    const x = entity.x * TILE_SIZE;
    const y = (entity.y + entity.height) * TILE_SIZE + HEALTH_BAR_OFFSET;
    const width = entity.width * TILE_SIZE;
    const isTurret = entity.type === BUILDING_TURRET || entity.type === BUILDING_ELECTRIC_TURRET;
    if (isTurret && !entity.constructing && !hpWorkIds.has(entity.id)) {
      const maxAmmo = entity.maxAmmo ?? 0;
      const ammo = entity.ammo ?? 0;
      // Trụ điện không có đạn: thanh này cho biết lượng điện đang được cấp.
      const ratio =
        entity.type === BUILDING_ELECTRIC_TURRET
          ? (entity.powerEfficiency ?? 0)
          : maxAmmo > 0
            ? Math.max(0, Math.min(1, ammo / maxAmmo))
            : 0;
      graphics.rect(x, y, width, HEALTH_BAR_HEIGHT).fill(AMMO_BAR_BACKGROUND_COLOR);
      if (ratio > 0) {
        graphics.rect(x, y, width * ratio, HEALTH_BAR_HEIGHT).fill(AMMO_BAR_COLOR);
      }
    } else {
      const ratio = entity.maxHp > 0 ? Math.max(0, Math.min(1, entity.hp / entity.maxHp)) : 0;
      const fillColor = isEnemyType(entity.type) ? ENEMY_HEALTH_BAR_COLOR : HEALTH_BAR_COLOR;
      graphics.rect(x, y, width, HEALTH_BAR_HEIGHT).fill(HEALTH_BAR_BACKGROUND_COLOR);
      if (ratio > 0) {
        graphics.rect(x, y, width * ratio, HEALTH_BAR_HEIGHT).fill(fillColor);
      }
    }
  }
}
