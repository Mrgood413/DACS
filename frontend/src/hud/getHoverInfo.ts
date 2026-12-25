import {
  BUILDING_CORE,
  BUILDING_DRILL,
  BUILDING_JUNCTION,
  BUILDING_POWER_NODE,
  BUILDING_POWER_PLANT,
  BUILDING_ROUTER,
  BUILDING_SORTER,
  BUILDING_WALL_DRILL,
  DRONE_CARGO_CAPACITY,
  FURNACE_RECIPES,
  getStorage,
  isBelt,
  ITEM_TYPES,
  POWER_PLANT_FUEL,
  STAT_BY_BUILDING,
  TURRET_STATS,
  UNIT_DRONE,
} from '../config';
import { getDrillOutput } from '../logistics/getDrillOutput';
import { computePowerGrid, isPowerBuilding } from '../logistics/updatePowerGrid';
import { formatAmount } from './formatAmount';
import { ITEM_LABELS } from './itemLabels';
import type { ConveyorItems, CoreResources, Entity, EnvironmentMap, ItemType, Point } from '../types';

export type HoverInfo = { title: string; lines: string[] };

function getName(type: number): string | undefined {
  return type === UNIT_DRONE ? 'Drone' : STAT_BY_BUILDING[type]?.name;
}

function describeItems(types: ItemType[]): string {
  const parts = ITEM_TYPES
    .map((item) => ({ item, count: types.filter((type) => type === item).length }))
    .filter(({ count }) => count > 0)
    .map(({ item, count }) => `${ITEM_LABELS[item]} ${count}`);
  return parts.length > 0 ? parts.join(' · ') : 'trống';
}

export function getHoverInfo(
  tile: Point,
  entities: Entity[],
  map: EnvironmentMap,
  conveyorItems: ConveyorItems,
  resources: CoreResources,
): HoverInfo | null {
  const x = tile.x + 0.5;
  const y = tile.y + 0.5;
  const hit = entities.filter(
    (entity) =>
      getName(entity.type) !== undefined &&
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
    const name = count > 0 ? ` ${ITEM_LABELS[entity.cargoItem ?? 0] ?? ''}` : '';
    return { title: 'Drone', lines: [`Mang theo: ${count}/${DRONE_CARGO_CAPACITY}${name}`] };
  }

  const lines = [`Máu: ${Math.floor(entity.hp)}/${entity.maxHp}`];
  const info: HoverInfo = { title: getName(entity.type) ?? '', lines };
  if (entity.constructing) {
    lines.push(`Đang xây: ${Math.floor((entity.hp / entity.maxHp) * 100)}%`);
    return info;
  }

  const stat = STAT_BY_BUILDING[entity.type];
  const furnace = FURNACE_RECIPES[entity.type];
  const turret = TURRET_STATS[entity.type];
  const capacity = getStorage(entity.type);
  if (entity.type === BUILDING_CORE) {
    const held = ITEM_TYPES.filter((item) => (resources.get(item) ?? 0) > 0);
    lines.push(
      `Kho: ${held.map((item) => `${ITEM_LABELS[item]} ${formatAmount(resources.get(item) ?? 0)}`).join(' · ') || 'trống'}`,
    );
  } else if (entity.type === BUILDING_SORTER) {
    const items = (conveyorItems.get(entity.id) ?? []).map((item) => item.type);
    lines.push(
      `Đang lọc: ${entity.filterItem === undefined ? 'chưa chọn' : ITEM_LABELS[entity.filterItem]}`,
      `Đang chở: ${items.length}/${capacity} · ${describeItems(items)}`,
    );
  } else if (isBelt(entity.type)) {
    const items = (conveyorItems.get(entity.id) ?? []).map((item) => item.type);
    lines.push(`Đang chở: ${items.length}/${capacity}`, describeItems(items));
  } else if (entity.type === BUILDING_ROUTER) {
    const items = [...(entity.routerInventory ?? [])].flatMap(([type, count]) => Array<ItemType>(count).fill(type));
    lines.push(`Đang giữ: ${items.length}/${capacity}`, describeItems(items));
  } else if (entity.type === BUILDING_JUNCTION) {
    const items = [...(entity.junctionBuffers?.values() ?? [])].flat().map((item) => item.type);
    lines.push(`Đang chở: ${items.length}`, describeItems(items));
  } else if (entity.type === BUILDING_DRILL || entity.type === BUILDING_WALL_DRILL) {
    const output = getDrillOutput(entity, map);
    lines.push(
      `Kho: ${entity.storedItems ?? 0}/${capacity} ${ITEM_LABELS[output.itemType]}`,
      `Đào: ${Math.round(output.itemsPerSecond * 60)}/phút`,
    );
  } else if (furnace !== undefined || entity.type === BUILDING_POWER_PLANT) {
    const inputs = [...(furnace?.inputs ?? POWER_PLANT_FUEL)].map(
      ([item, amount]) => `${ITEM_LABELS[item]} ${entity.inventory?.get(item) ?? 0}/${amount}`,
    );
    lines.push(`Kho: ${inputs.join(' · ')}`);
    lines.push(furnace === undefined ? (entity.working ? 'Đang phát điện' : 'Chưa đủ than') : `Làm ra: ${ITEM_LABELS[furnace.output]}`);
  } else if (turret?.kind === 'bullet') {
    lines.push(`Đạn: ${entity.ammo ?? 0}/${entity.maxAmmo ?? 0} ${[...turret.ammo.keys()].map((item) => ITEM_LABELS[item]).join(' · ')}`);
  }

  if (isPowerBuilding(entity.type)) {
    const { state, gridByEntityId } = computePowerGrid(entities, map);
    const grid = gridByEntityId.get(entity.id) ?? { generated: 0, demand: 0 };
    lines.push(`Lưới điện: phát ${grid.generated} / cần ${grid.demand}`);
    if (entity.type === BUILDING_POWER_NODE) {
      const links = state.links.filter((link) => link.fromId === entity.id || link.toId === entity.id);
      lines.push(`Dây nối: ${links.length}`);
    } else if (stat.powerusage < 0) {
      lines.push(`Hiệu suất: ${Math.round((entity.powerEfficiency ?? 0) * 100)}%`);
    } else {
      lines.push(`Công suất: ${stat.powerusage}`);
    }
  }
  return info;
}
