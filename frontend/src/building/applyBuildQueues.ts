import type { BuildQueues, CoreResources, Entity, EnvironmentMap, MoveOrders } from '../types';
import { applyBuildStep } from './applyBuildStep';
import { depositCargo } from './mining';

/**
 * Cho mọi drone làm tiếp hàng chờ xây của mình. Gọi mỗi khung hình.
 * Drone đang có lệnh di chuyển (người chơi bấm chuột phải) thì tạm dừng xây; tới nơi xong sẽ tự bay lại xây tiếp.
 * Drone không còn tồn tại thì xoá hàng chờ của nó. Hàng chờ rỗng thì xoá khỏi buildQueues.
 * @param buildQueues Hàng chờ của từng drone (sửa tại chỗ).
 * @param entities Danh sách thực thể (sửa tại chỗ — xem applyBuildStep).
 * @param moveOrders Lệnh di chuyển đang chờ.
 * @param map Map môi trường.
 * @param speed Tốc độ bay của drone (ô mỗi giây).
 * @param deltaSeconds Thời gian từ khung hình trước (giây).
 * @param instant Chế độ cheat: công trình xây xong ngay khi khởi công.
 * @returns Danh sách công trình vừa được tạo trong khung hình này (để vẽ thêm).
 */
export function applyBuildQueues(
  buildQueues: BuildQueues,
  entities: Entity[],
  moveOrders: MoveOrders,
  map: EnvironmentMap,
  speed: number,
  deltaSeconds: number,
  removedIds?: number[],
  resources?: CoreResources,
  instant = false,
): Entity[] {
  const created: Entity[] = [];
  // Tia nano chỉ hiện ở khung hình drone thật sự đang làm.
  for (const entity of entities) {
    delete entity.miningTile;
    delete entity.work;
  }
  for (const [droneId, queue] of buildQueues) {
    const drone = entities.find((entity) => entity.id === droneId);
    if (drone === undefined || queue.length === 0) {
      buildQueues.delete(droneId);
      continue;
    }
    if (moveOrders.has(droneId)) {
      continue;
    }
    const site = applyBuildStep(drone, queue, entities, map, speed, deltaSeconds, removedIds, resources, instant);
    if (site !== null) {
      created.push(site);
    }
  }
  if (resources !== undefined) {
    depositCargo(entities, resources);
  }
  return created;
}
