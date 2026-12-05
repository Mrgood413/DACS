import { ENEMY_MAX_HP, SMALL_SPIDER_MAX_HP, UNIT_BUG, UNIT_SMALL_SPIDER } from '../config';
import type { Entity, EntityType } from '../types';
import { getEntityDefinition } from './getEntityDefinition';
import { getNextEntityId } from './getNextEntityId';

/**
 * Tạo một entity enemy (spider hoặc small spider) tại vị trí (x, y).
 * Toạ độ có thể âm hoặc >= map width/height vì enemy spawn ngoài ranh giới bản đồ.
 * @param entities Danh sách thực thể hiện có (dùng để cấp id mới).
 * @param x Ô góc trên-trái theo chiều ngang (có thể nằm ngoài ranh giới).
 * @param y Ô góc trên-trái theo chiều dọc (có thể nằm ngoài ranh giới).
 * @param spawnNodeId ID của spawn node mà enemy xuất từ đó.
 * @param enemyEntityType Mã loại thực thể địch (mặc định UNIT_BUG).
 * @returns Entity enemy mới, trạng thái 'spawning', mục tiêu là Core (id 1).
 */
export function createEnemy(
  entities: Entity[],
  x: number,
  y: number,
  spawnNodeId: number,
  enemyEntityType: EntityType = UNIT_BUG,
): Entity {
  const definition = getEntityDefinition(enemyEntityType);
  const maxHp = enemyEntityType === UNIT_SMALL_SPIDER ? SMALL_SPIDER_MAX_HP : ENEMY_MAX_HP;
  const entity: Entity = {
    id: getNextEntityId(entities),
    type: enemyEntityType,
    x,
    y,
    width: definition.width,
    height: definition.height,
    rotation: 0,
    hp: maxHp,
    maxHp,
    constructing: false,
    enemyState: 'spawning',
    enemyTargetId: 1, // Core luôn có id = 1 (tạo trong createStartingEntities)
    enemyPath: [],
    enemyPathIndex: 0,
    enemyLastAttackTime: 0,
    enemySpawnNodeId: spawnNodeId,
  };
  return entity;
}
