import { UNIT_BUG, UNIT_SMALL_SPIDER, type EnemyKind } from '../config';
import { createEnemy } from '../entity/createEnemy';
import type { Entity, EntityType } from '../types';
import type {
  EnemySpawnInfo,
  EnemySpawnState,
  SpawnNode,
} from './types';

function resolveEnemyEntityType(enemyType: EnemyKind): EntityType {
  if (enemyType === 'small_spider') {
    return UNIT_SMALL_SPIDER;
  }
  return UNIT_BUG;
}

/**
 * Tạo một enemy tại SpawnNode và thêm vào danh sách entities.
 * Enemy ban đầu ở trạng thái 'spawning', sẽ được enemyAI chuyển sang 'entering' rồi 'seeking'.
 * @param entities Danh sách thực thể (bị sửa tại chỗ: thêm enemy mới).
 * @param spawnNode SpawnNode mà enemy xuất từ đó.
 * @param enemyType Loại kẻ địch ('spider' | 'small_spider' | 'Bug' | 'Tank').
 * @returns Entity enemy mới.
 */
export function spawnEnemyAtNode(
  entities: Entity[],
  spawnNode: SpawnNode,
  enemyType: EnemyKind,
): Entity {
  const { x, y } = spawnNode.position;

  const enemy = createEnemy(entities, x, y, spawnNode.id, resolveEnemyEntityType(enemyType));
  enemy.enemySpawnDirection = { ...spawnNode.inwardDirection };
  enemy.enemyFacingAngle = Math.atan2(spawnNode.inwardDirection.y, spawnNode.inwardDirection.x);

  (enemy as Entity & { enemySpawnInfo?: EnemySpawnInfo }).enemySpawnInfo = {
    spawnNodeId: spawnNode.id,
    spawnState: 'spawning' as EnemySpawnState,
  };

  entities.push(enemy);
  return enemy;
}

/** Lấy thông tin spawn của enemy (nếu có). */
export function getEnemySpawnInfo(
  enemy: Entity,
): EnemySpawnInfo | undefined {
  return (enemy as Entity & { enemySpawnInfo?: EnemySpawnInfo }).enemySpawnInfo;
}

/** Thiết lập trạng thái spawn của enemy. */
export function setEnemySpawnState(
  enemy: Entity,
  state: EnemySpawnState,
): void {
  const info = getEnemySpawnInfo(enemy);
  if (info) {
    info.spawnState = state;
    if (state === 'entering') {
      info.enteringStartTime = performance.now() / 1000;
    }
  }
}
