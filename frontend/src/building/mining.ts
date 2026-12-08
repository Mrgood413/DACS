import type { Graphics } from 'pixi.js';
import { BUILDING_CORE, CORE_DEPOSIT_RANGE, ITEM_COLORS, ITEM_COPPER, ITEM_IRON, TERRAIN_COPPER_ORE, TERRAIN_IRON_ORE, TILE_SIZE, UNIT_DRONE } from '../config';
import { getEntityDefinition } from '../entity/getEntityDefinition';
import type { BuildPlan, BuildQueues, CoreResources, Entity, EnvironmentMap, ItemType, Point } from '../types';

/** Loại vật phẩm drone đào được ở ô này, hoặc null nếu không phải quặng hay đã bị công trình che. */
export function getOreItem(map: EnvironmentMap, entities: Entity[], tile: Point): ItemType | null {
  if (tile.x < 0 || tile.y < 0 || tile.x >= map.width || tile.y >= map.height) {
    return null;
  }
  const terrain = map.terrain[tile.y * map.width + tile.x];
  const item = terrain === TERRAIN_IRON_ORE ? ITEM_IRON : terrain === TERRAIN_COPPER_ORE ? ITEM_COPPER : null;
  const covered = entities.some(
    (entity) =>
      getEntityDefinition(entity.type).group === 'Architecture' &&
      tile.x >= entity.x &&
      tile.x < entity.x + entity.width &&
      tile.y >= entity.y &&
      tile.y < entity.y + entity.height,
  );
  return covered ? null : item;
}

/** Bật lệnh đào ở ô này (thay lệnh đào cũ); đang đào đúng ô đó thì tắt. Sửa queue tại chỗ. */
export function toggleMinePlan(queue: BuildPlan[], tile: Point): void {
  const same = queue.some((plan) => plan.action === 'mine' && plan.x === tile.x && plan.y === tile.y);
  removeMinePlans(queue);
  if (!same) {
    // type chỉ để plan có kích thước 1×1; lệnh đào không dựng công trình nào.
    queue.push({ type: UNIT_DRONE, x: tile.x, y: tile.y, rotation: 0, entityId: null, action: 'mine' });
  }
}

function removeMinePlans(queue: BuildPlan[]): void {
  for (let i = queue.length - 1; i >= 0; i--) {
    if (queue[i].action === 'mine') {
      queue.splice(i, 1);
    }
  }
}

/** Bỏ toàn bộ quặng drone đang mang. */
export function dropCargo(drone: Entity): void {
  drone.cargoCount = 0;
  drone.mineProgress = 0;
  drone.returning = false;
}

/** Quặng trong drone tự chuyển vào kho khi drone cách mép nhà chính không quá CORE_DEPOSIT_RANGE ô. */
export function depositCargo(entities: Entity[], resources: CoreResources): void {
  const core = entities.find((entity) => entity.type === BUILDING_CORE);
  if (core === undefined) {
    return;
  }
  for (const drone of entities) {
    const count = drone.cargoCount ?? 0;
    if (count <= 0 || drone.cargoItem === undefined) {
      continue;
    }
    const x = drone.x + drone.width / 2;
    const y = drone.y + drone.height / 2;
    const dx = x - Math.max(core.x, Math.min(x, core.x + core.width));
    const dy = y - Math.max(core.y, Math.min(y, core.y + core.height));
    if (Math.hypot(dx, dy) <= CORE_DEPOSIT_RANGE) {
      resources.set(drone.cargoItem, (resources.get(drone.cargoItem) ?? 0) + count);
      drone.cargoCount = 0;
      drone.returning = false;
    }
  }
}

/** Người chơi ra lệnh di chuyển: dừng đào và mất số quặng đang mang. */
export function cancelMining(buildQueues: BuildQueues, entities: Entity[], droneIds: number[]): void {
  for (const id of droneIds) {
    const drone = entities.find((entity) => entity.id === id);
    if (drone !== undefined) {
      dropCargo(drone);
    }
    const queue = buildQueues.get(id);
    if (queue !== undefined) {
      removeMinePlans(queue);
      if (queue.length === 0) {
        buildQueues.delete(id);
      }
    }
  }
}

/** Tia đào từ drone tới ô quặng, màu theo loại quặng. */
export function drawMiningBeams(graphics: Graphics, entities: Entity[], map: EnvironmentMap): void {
  graphics.clear();
  for (const drone of entities) {
    const tile = drone.miningTile;
    if (tile === undefined) {
      continue;
    }
    const color = ITEM_COLORS[getOreItem(map, entities, tile) ?? ITEM_COPPER] ?? 0xffffff;
    const x = (tile.x + 0.5) * TILE_SIZE;
    const y = (tile.y + 0.5) * TILE_SIZE;
    graphics
      .moveTo((drone.x + drone.width / 2) * TILE_SIZE, (drone.y + drone.height / 2) * TILE_SIZE)
      .lineTo(x, y)
      .stroke({ width: 2, color, alpha: 0.85 });
    // Đốm sáng to dần theo tiến độ đào.
    graphics.circle(x, y, 2 + 4 * (drone.mineProgress ?? 0)).fill({ color, alpha: 0.7 });
  }
}
