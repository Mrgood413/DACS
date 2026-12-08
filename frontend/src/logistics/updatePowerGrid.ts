import {
  BUILDING_ELECTRIC_TURRET,
  BUILDING_POWER_NODE,
  BUILDING_WINDMILL,
  ELECTRIC_TURRET_POWER_DEMAND,
  POWER_NODE_MAX_LINKS,
  POWER_NODE_RANGE,
  TILE_SIZE,
  WINDMILL_POWER_OUTPUT,
} from '../config';
import { getEntityCenter } from '../entity/getEntityCenter';
import type { Entity, EntityType, PowerGridState, PowerLink } from '../types';

/** Cho biết một loại thực thể có tham gia vào mạng điện hay không. */
export function isPowerBuilding(type: EntityType): boolean {
  return (
    type === BUILDING_WINDMILL ||
    type === BUILDING_POWER_NODE ||
    type === BUILDING_ELECTRIC_TURRET
  );
}

/**
 * Hai công trình nối dây điện với nhau được khi:
 * - Cả hai đều đã xây xong (hp > 0 && !constructing)
 * - Ít nhất một trong hai là Trụ cột nối điện (BUILDING_POWER_NODE)
 * - Khoảng cách từ tâm tới tâm không vượt quá POWER_NODE_RANGE ô.
 */
export function canPowerConnect(a: Entity, b: Entity): boolean {
  if (a.id === b.id) {
    return false;
  }
  if (a.constructing || b.constructing || a.hp <= 0 || b.hp <= 0) {
    return false;
  }
  if (!isPowerBuilding(a.type) || !isPowerBuilding(b.type)) {
    return false;
  }
  if (a.type !== BUILDING_POWER_NODE && b.type !== BUILDING_POWER_NODE) {
    return false;
  }
  const ca = getEntityCenter(a);
  const cb = getEntityCenter(b);
  const maxDistPx = POWER_NODE_RANGE * TILE_SIZE;
  return Math.hypot(ca.x - cb.x, ca.y - cb.y) <= maxDistPx + 1e-6;
}

/**
 * Tính toán toàn bộ đồ thị mạng điện hiện tại từ danh sách thực thể:
 * - Gom các cụm liên thông qua trụ cột nối điện.
 * - Tính tổng công suất phát (Cối xay gió) và tổng nhu cầu (Trụ súng điện) từng cụm.
 * - Trả về danh sách đoạn dây nối (active/idle) và tập ID công trình đang có điện.
 */
export function computePowerGrid(entities: Entity[]): {
  state: PowerGridState;
  efficiencyByEntityId: Map<number, number>;
  /** Điện phát / điện cần của cụm chứa từng công trình. */
  gridByEntityId: Map<number, { generated: number; demand: number }>;
} {
  const nodes = entities.filter(
    (e) => isPowerBuilding(e.type) && !e.constructing && e.hp > 0,
  );
  const nodeById = new Map<number, Entity>();
  const adj = new Map<number, number[]>();
  for (const node of nodes) {
    nodeById.set(node.id, node);
    adj.set(node.id, []);
  }

  // Mỗi trụ nối chỉ giữ được POWER_NODE_MAX_LINKS dây. Xét cặp theo công trình mới hơn trước-sau
  // (rồi tới khoảng cách) để xây thêm không làm đứt dây đã có.
  const candidates: Array<{ a: Entity; b: Entity; newest: number; distance: number }> = [];
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const a = nodes[i];
      const b = nodes[j];
      if (canPowerConnect(a, b)) {
        const ca = getEntityCenter(a);
        const cb = getEntityCenter(b);
        candidates.push({ a, b, newest: Math.max(a.id, b.id), distance: Math.hypot(ca.x - cb.x, ca.y - cb.y) });
      }
    }
  }
  candidates.sort((x, y) => x.newest - y.newest || x.distance - y.distance);

  const rawPairs: Array<[number, number]> = [];
  const isFull = (entity: Entity): boolean =>
    entity.type === BUILDING_POWER_NODE && (adj.get(entity.id)?.length ?? 0) >= POWER_NODE_MAX_LINKS;
  for (const { a, b } of candidates) {
    if (isFull(a) || isFull(b)) {
      continue;
    }
    adj.get(a.id)?.push(b.id);
    adj.get(b.id)?.push(a.id);
    rawPairs.push([a.id, b.id]);
  }

  const visited = new Set<number>();
  const poweredEntityIds = new Set<number>();
  const efficiencyByEntityId = new Map<number, number>();
  const gridByEntityId = new Map<number, { generated: number; demand: number }>();
  let totalGenerated = 0;
  let totalDemand = 0;

  for (const start of nodes) {
    if (visited.has(start.id)) {
      continue;
    }
    const component: Entity[] = [];
    const stack = [start.id];
    visited.add(start.id);
    while (stack.length > 0) {
      const id = stack.pop();
      if (id === undefined) {
        continue;
      }
      const entity = nodeById.get(id);
      if (entity !== undefined) {
        component.push(entity);
      }
      for (const nextId of adj.get(id) ?? []) {
        if (!visited.has(nextId)) {
          visited.add(nextId);
          stack.push(nextId);
        }
      }
    }

    let compGen = 0;
    let compDemand = 0;
    for (const entity of component) {
      if (entity.type === BUILDING_WINDMILL) {
        compGen += WINDMILL_POWER_OUTPUT;
      } else if (entity.type === BUILDING_ELECTRIC_TURRET) {
        compDemand += ELECTRIC_TURRET_POWER_DEMAND;
      }
    }

    totalGenerated += compGen;
    totalDemand += compDemand;

    const active = compGen > 0;
    const efficiency = !active ? 0 : compDemand <= 0 ? 1 : Math.min(1, compGen / compDemand);
    for (const entity of component) {
      if (active) {
        poweredEntityIds.add(entity.id);
      }
      efficiencyByEntityId.set(entity.id, efficiency);
      gridByEntityId.set(entity.id, { generated: compGen, demand: compDemand });
    }
  }

  const links: PowerLink[] = rawPairs.map(([fromId, toId]) => ({
    fromId,
    toId,
    active: poweredEntityIds.has(fromId) && poweredEntityIds.has(toId),
  }));

  return {
    state: {
      links,
      poweredEntityIds,
      totalGenerated,
      totalDemand,
    },
    efficiencyByEntityId,
    gridByEntityId,
  };
}

/**
 * Cập nhật mạng điện mỗi khung hình (giống Mindustry, không có pin tích trữ):
 * - Đánh dấu `entity.powered` cho các công trình điện.
 * - Trụ điện nhận `powerEfficiency` = điện phát / điện cần của cụm (tối đa 1); thiếu điện thì bắn chậm lại.
 */
export function updatePowerGrid(entities: Entity[]): PowerGridState {
  const { state, efficiencyByEntityId } = computePowerGrid(entities);

  for (const entity of entities) {
    if (!isPowerBuilding(entity.type)) {
      continue;
    }
    entity.powered = state.poweredEntityIds.has(entity.id);
    if (entity.type === BUILDING_ELECTRIC_TURRET) {
      entity.powerEfficiency = efficiencyByEntityId.get(entity.id) ?? 0;
    }
  }

  return state;
}
