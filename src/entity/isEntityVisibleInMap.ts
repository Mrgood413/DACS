import type { Entity, EnvironmentMap } from '../types';

/**
 * Kiểm tra xem thực thể có giao với vùng bản đồ hợp lệ [0, width) × [0, height) hay không.
 * Dùng để ẩn hoàn toàn kẻ địch khi còn nằm ngoài ranh giới đen của bản đồ,
 * chỉ cho hiện hình khi bắt đầu bước qua mép border vào trong map.
 */
export function isEntityVisibleInMap(
  entity: Pick<Entity, 'x' | 'y' | 'width' | 'height'>,
  map: Pick<EnvironmentMap, 'width' | 'height'>,
): boolean {
  return (
    entity.x + entity.width > 0 &&
    entity.y + entity.height > 0 &&
    entity.x < map.width &&
    entity.y < map.height
  );
}
