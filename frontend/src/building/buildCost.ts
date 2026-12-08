import { BUILDING_COSTS, ITEM_COPPER, ITEM_IRON } from '../config';
import type { BuildGhost, BuildPlan, CoreResources, EntityType, ItemType } from '../types';

export type CostEntry = { item: ItemType; amount: number };

/** Tài nguyên cần để xây `count` công trình loại này. */
export function getBuildCost(type: EntityType, count = 1): CostEntry[] {
  const cost = BUILDING_COSTS[type];
  const entries: CostEntry[] = [];
  if (cost?.copper) {
    entries.push({ item: ITEM_COPPER, amount: cost.copper * count });
  }
  if (cost?.iron) {
    entries.push({ item: ITEM_IRON, amount: cost.iron * count });
  }
  return entries;
}

/** Kho có đủ để xây một công trình loại này không. */
export function canPay(resources: CoreResources, type: EntityType): boolean {
  return getBuildCost(type).every(({ item, amount }) => (resources.get(item) ?? 0) >= amount);
}

/** Trừ (sign = -1) hoặc hoàn lại (sign = 1) giá công trình vào kho. */
export function changeResources(resources: CoreResources, type: EntityType, sign: 1 | -1): void {
  for (const { item, amount } of getBuildCost(type)) {
    resources.set(item, (resources.get(item) ?? 0) + sign * amount);
  }
}

/** Các loại hiện không đủ tài nguyên để đặt thêm (đã để dành cho công trình đang chờ). */
export function getUnaffordableTypes(
  types: EntityType[],
  resources: CoreResources,
  plans: BuildPlan[],
): EntityType[] {
  return types.filter((type) => {
    const probe: BuildGhost = { type, x: 0, y: 0, rotation: 0, valid: true, blockedTiles: [] };
    return !limitByResources([probe], resources, plans)[0].valid;
  });
}

/**
 * Đánh dấu không hợp lệ những bóng mà kho không đủ trả, sau khi đã để dành cho các công trình đang chờ
 * (chưa khởi công). Kéo cả hàng thì chỉ những ô đầu còn đủ tài nguyên được đặt.
 */
export function limitByResources(
  ghosts: BuildGhost[],
  resources: CoreResources,
  plans: BuildPlan[],
): BuildGhost[] {
  const left: CoreResources = new Map(resources);
  for (const plan of plans) {
    if ((plan.action ?? 'build') === 'build' && plan.entityId === null) {
      changeResources(left, plan.type, -1);
    }
  }
  return ghosts.map((ghost) => {
    if (!ghost.valid) {
      return ghost;
    }
    if (!canPay(left, ghost.type)) {
      return { ...ghost, valid: false };
    }
    changeResources(left, ghost.type, -1);
    return ghost;
  });
}
