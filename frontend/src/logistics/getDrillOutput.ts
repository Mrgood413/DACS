import { BUILDING_CONVEYOR, ITEM_COPPER, ITEM_IRON, TERRAIN_COPPER_ORE, TERRAIN_IRON_ORE } from '../config';
import { isOreTerrain } from '../map/isOreTerrain';
import type { Entity, EnvironmentMap, ItemType, Point } from '../types';
import { getConveyorDirection } from './getConveyorDirection';

export type DrillOutput = {
  itemsPerSecond: number;
  itemType: ItemType;
  outputTiles: Point[];
};

export function getDrillOutput(drill: Entity, map: EnvironmentMap, entities: Entity[]): DrillOutput {
  let iron = 0;
  let copper = 0;
  for (let y = drill.y; y < drill.y + drill.height; y++) {
    for (let x = drill.x; x < drill.x + drill.width; x++) {
      const terrain = map.terrain[y * map.width + x] ?? 0;
      if (!isOreTerrain(terrain)) {
        continue;
      }
      if (terrain === TERRAIN_IRON_ORE) {
        iron++;
      } else if (terrain === TERRAIN_COPPER_ORE) {
        copper++;
      }
    }
  }
  const itemsPerSecond = (iron + copper) * 0.5;

  const edgeTiles: Point[] = [];
  for (let x = drill.x; x < drill.x + drill.width; x++) {
    edgeTiles.push({ x, y: drill.y - 1 });
    edgeTiles.push({ x, y: drill.y + drill.height });
  }
  for (let y = drill.y; y < drill.y + drill.height; y++) {
    edgeTiles.push({ x: drill.x - 1, y });
    edgeTiles.push({ x: drill.x + drill.width, y });
  }

  const outputTiles: Point[] = [];
  for (const tile of edgeTiles) {
    if (tile.x < 0 || tile.y < 0 || tile.x >= map.width || tile.y >= map.height) {
      continue;
    }
    const conveyor = entities.find(
      (entity) =>
        entity.type === BUILDING_CONVEYOR &&
        entity.x === tile.x &&
        entity.y === tile.y &&
        !entity.constructing,
    );
    if (conveyor === undefined || conveyor === drill) {
      continue;
    }
    const dir = getConveyorDirection(conveyor.rotation);
    if (
      (tile.x + dir.x >= drill.x &&
        tile.x + dir.x < drill.x + drill.width &&
        tile.y + dir.y >= drill.y &&
        tile.y + dir.y < drill.y + drill.height)
    ) {
      continue;
    }
    outputTiles.push(tile);
  }

  return {
    itemsPerSecond,
    itemType: copper >= iron ? ITEM_COPPER : ITEM_IRON,
    outputTiles,
  };
}
