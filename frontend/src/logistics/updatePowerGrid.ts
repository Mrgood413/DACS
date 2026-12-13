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
 * Hai công trình đủ điều kiện nối dây (chưa tính giới hạn số dây, xem computePowerGrid) khi:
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

  // Xét cặp theo công trình cũ trước (xây thêm không làm đứt dây đã có), trong cùng đợt thì dây giữa
  // hai trụ nối đi trước, rồi tới khoảng cách.
  const candidates: Array<{ a: Entity; b: Entity; newest: number; nodePair: boolean; distance: number }> = [];
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const a = nodes[i];
      const b = nodes[j];
      if (canPowerConnect(a, b)) {
        const ca = getEntityCenter(a);
        const cb = getEntityCenter(b);
        candidates.push({
          a,
          b,
          newest: Math.max(a.id, b.id),
          nodePair: a.type === BUILDING_POWER_NODE && b.type === BUILDING_POWER_NODE,
          distance: Math.hypot(ca.x - cb.x, ca.y - cb.y),
        });
      }
    }
  }
  candidates.sort(
    (x, y) => x.newest - y.newest || Number(y.nodePair) - Number(x.nodePair) || x.distance - y.distance,
  );

  const rawPairs: Array<[number, number]> = [];
  /** Số dây tới nguồn phát / trụ điện mà mỗi trụ nối đang giữ. */
  const deviceLinks = new Map<number, number>();
  /** Union-find: hai trụ nối đã chung lưới thì không kéo thêm dây thừa. */
  const parent = new Map<number, number>();
  const findRoot = (id: number): number => {
    const up = parent.get(id);
    return up === undefined ? id : findRoot(up);
  };
  const degree = (id: number): number => adj.get(id)?.length ?? 0;
  for (const { a, b, nodePair } of candidates) {
    if (nodePair) {
      if (degree(a.id) >= POWER_NODE_MAX_LINKS || degree(b.id) >= POWER_NODE_MAX_LINKS) {
        continue;
      }
      if (findRoot(a.id) === findRoot(b.id)) {
        continue;
      }
    } else {
      // Nguồn phát / trụ điện chỉ cắm một dây; trụ nối luôn chừa một dây cho trụ nối khác.
      const [node, device] = a.type === BUILDING_POWER_NODE ? [a, b] : [b, a];
      const used = deviceLinks.get(node.id) ?? 0;
      if (degree(device.id) >= 1 || used >= POWER_NODE_MAX_LINKS - 1 || degree(node.id) >= POWER_NODE_MAX_LINKS) {
        continue;
      }
      deviceLinks.set(node.id, used + 1);
    }
    const rootA = findRoot(a.id);
    const rootB = findRoot(b.id);
    if (rootA !== rootB) {
      parent.set(rootA, rootB);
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
 * - unlimited (chế độ cheat): mọi công trình điện đều đủ điện 100%, không cần nguồn phát hay dây.
 */
export function updatePowerGrid(entities: Entity[], unlimited = false): PowerGridState {
  const { state, efficiencyByEntityId } = computePowerGrid(entities);

  if (unlimited) {
    for (const entity of entities) {
      if (isPowerBuilding(entity.type) && !entity.constructing) {
        state.poweredEntityIds.add(entity.id);
        efficiencyByEntityId.set(entity.id, 1);
      }
    }
    for (const link of state.links) {
      link.active = true;
    }
  }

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
