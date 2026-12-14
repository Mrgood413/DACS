import {
  BUILDING_BANNER,
  BUILDING_COPPER_WALL,
  BUILDING_CORE,
  BUILDING_DRILL,
  BUILDING_ELECTRIC_TURRET,
  BUILDING_IRON_WALL,
  BUILDING_JUNCTION,
  BUILDING_POWER_NODE,
  BUILDING_ROUTER,
  BUILDING_TURRET,
  BUILDING_WINDMILL,
  CONVEYOR_ITEM_CAPACITY,
  DRILL_ITEM_CAPACITY,
  DRONE_CARGO_CAPACITY,
  ITEM_COPPER,
  ITEM_IRON,
  POWER_NODE_MAX_LINKS,
  ROUTER_CAPACITY,
  UNIT_DRONE,
  WINDMILL_POWER_OUTPUT,
} from '../config';
import { getDrillOutput } from '../logistics/getDrillOutput';
import { computePowerGrid } from '../logistics/updatePowerGrid';
import type { ConveyorItems, CoreResources, Entity, EnvironmentMap, ItemType, Point } from '../types';

export type HoverInfo = { title: string; lines: string[] };

export const ITEM_NAMES: Record<number, string> = { [ITEM_COPPER]: 'Đồng', [ITEM_IRON]: 'Sắt' };

const NAMES: Record<number, string> = {
  [BUILDING_CORE]: 'Nhà chính',
  [BUILDING_BANNER]: 'Băng chuyền',
  [BUILDING_ROUTER]: 'Bộ chia',
  [BUILDING_JUNCTION]: 'Giao lộ',
  [BUILDING_DRILL]: 'Máy đào',
  [BUILDING_TURRET]: 'Trụ súng',
  [BUILDING_ELECTRIC_TURRET]: 'Trụ điện',
  [BUILDING_WINDMILL]: 'Cối xay gió',
  [BUILDING_POWER_NODE]: 'Nút điện',
  [BUILDING_COPPER_WALL]: 'Tường đồng',
  [BUILDING_IRON_WALL]: 'Tường sắt',
  [UNIT_DRONE]: 'Drone',
};

/** "Đồng 3 · Sắt 1" từ danh sách loại vật phẩm, hoặc "trống". */
function describeItems(types: ItemType[]): string {
  const parts = [ITEM_COPPER, ITEM_IRON]
    .map((item) => ({ item, count: types.filter((type) => type === item).length }))
    .filter(({ count }) => count > 0)
    .map(({ item, count }) => `${ITEM_NAMES[item]} ${count}`);
  return parts.length > 0 ? parts.join(' · ') : 'trống';
}

/**
 * Thông tin của công trình (hoặc drone) nằm ở ô đang trỏ, để hiện trong bảng thông tin.
 * @returns null nếu ô đó không có gì.
 */
export function getHoverInfo(
  tile: Point,
  entities: Entity[],
  map: EnvironmentMap,
  conveyorItems: ConveyorItems,
  resources: CoreResources,
): HoverInfo | null {
  // Drone có toạ độ lẻ: xét theo tâm ô đang trỏ.
  const x = tile.x + 0.5;
  const y = tile.y + 0.5;
  const hit = entities.filter(
    (entity) =>
      NAMES[entity.type] !== undefined &&
      x >= entity.x &&
      x < entity.x + entity.width &&
      y >= entity.y &&
      y < entity.y + entity.height,
  );
  const entity = hit.find((candidate) => candidate.type !== UNIT_DRONE) ?? hit[0];
  if (entity === undefined) {
    return null;
  }

  if (entity.type === UNIT_DRONE) {
    const count = entity.cargoCount ?? 0;
    const name = count > 0 ? ` ${ITEM_NAMES[entity.cargoItem ?? 0] ?? ''}` : '';
    return { title: NAMES[UNIT_DRONE], lines: [`Mang theo: ${count}/${DRONE_CARGO_CAPACITY}${name}`] };
  }

  const lines = [`Máu: ${Math.floor(entity.hp)}/${entity.maxHp}`];
  const info: HoverInfo = { title: NAMES[entity.type], lines };
  if (entity.constructing) {
    lines.push(`Đang xây: ${Math.floor((entity.hp / entity.maxHp) * 100)}%`);
    return info;
  }

  switch (entity.type) {
    case BUILDING_CORE:
      lines.push(`Kho: Đồng ${resources.get(ITEM_COPPER) ?? 0} · Sắt ${resources.get(ITEM_IRON) ?? 0}`);
      break;
    case BUILDING_BANNER: {
      const items = (conveyorItems.get(entity.id) ?? []).map((item) => item.type);
      lines.push(`Đang chở: ${items.length}/${CONVEYOR_ITEM_CAPACITY}`, describeItems(items));
      break;
    }
    case BUILDING_ROUTER: {
      const items: ItemType[] = [];
      for (const [type, count] of entity.routerInventory ?? []) {
        items.push(...Array<ItemType>(count).fill(type));
      }
      lines.push(`Đang giữ: ${items.length}/${ROUTER_CAPACITY}`, describeItems(items));
      break;
    }
    case BUILDING_JUNCTION: {
      const items = [...(entity.junctionBuffers?.values() ?? [])].flat().map((item) => item.type);
      lines.push(`Đang chở: ${items.length}`, describeItems(items));
      break;
    }
    case BUILDING_DRILL: {
      const output = getDrillOutput(entity, map, entities);
      lines.push(
        `Kho: ${entity.storedItems ?? 0}/${DRILL_ITEM_CAPACITY} ${ITEM_NAMES[output.itemType]}`,
        `Đào: ${Math.round(output.itemsPerSecond * 60)}/phút`,
      );
      break;
    }
    case BUILDING_TURRET:
      lines.push(`Đạn: ${entity.ammo ?? 0}/${entity.maxAmmo ?? 0}`);
      break;
    case BUILDING_ELECTRIC_TURRET:
    case BUILDING_WINDMILL:
    case BUILDING_POWER_NODE: {
      const { state, gridByEntityId } = computePowerGrid(entities, map);
      const grid = gridByEntityId.get(entity.id) ?? { generated: 0, demand: 0 };
      lines.push(`Lưới điện: phát ${grid.generated} / cần ${grid.demand}`);
      if (entity.type === BUILDING_ELECTRIC_TURRET) {
        lines.push(`Hiệu suất: ${Math.round((entity.powerEfficiency ?? 0) * 100)}%`);
      } else if (entity.type === BUILDING_WINDMILL) {
        lines.push(`Công suất: ${WINDMILL_POWER_OUTPUT}`);
      } else {
        const links = state.links.filter((link) => link.fromId === entity.id || link.toId === entity.id);
        lines.push(`Dây nối: ${links.length}/${POWER_NODE_MAX_LINKS}`);
      }
      break;
    }
    default:
      break;
  }
  return info;
}
