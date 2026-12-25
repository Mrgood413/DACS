import { BUILDING_WALL_DRILL, getItemDelay, ITEM_TYPES } from '../config';
import { getGroundOreItem, getWallOreItem } from '../map/getOreAt';
import type { Entity, EnvironmentMap, ItemType } from '../types';
import { getConveyorDirection } from './getConveyorDirection';

export type DrillOutput = { itemsPerSecond: number; itemType: ItemType };

export function getDrillOutput(drill: Entity, map: EnvironmentMap): DrillOutput {
  const ores: (ItemType | null)[] = [];
  if (drill.type === BUILDING_WALL_DRILL) {
    const front = getConveyorDirection(drill.rotation);
    ores.push(getWallOreItem(map, drill.x + front.x, drill.y + front.y));
  } else {
    for (let y = drill.y; y < drill.y + drill.height; y++) {
      for (let x = drill.x; x < drill.x + drill.width; x++) {
        ores.push(getGroundOreItem(map, x, y));
      }
    }
  }
  const count = (item: ItemType): number => ores.filter((ore) => ore === item).length;
  return {
    itemsPerSecond: ores.filter((ore) => ore !== null).length / getItemDelay(drill.type),
    itemType: ITEM_TYPES.reduce((best, item) => (count(item) > count(best) ? item : best)),
  };
}
