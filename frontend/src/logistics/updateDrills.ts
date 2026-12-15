import { BUILDING_DRILL, DRILL_ITEM_CAPACITY } from '../config';
import type { ConveyorItems, DrillAccumulators, Entity, EnvironmentMap } from '../types';
import { findConveyorAt } from './findConveyorAt';
import { getDrillOutput } from './getDrillOutput';
import { tryAcceptOnConveyor } from './tryAcceptOnConveyor';

export function updateDrills(
  entities: Entity[],
  map: EnvironmentMap,
  accumulators: DrillAccumulators,
  conveyorItems: ConveyorItems,
  deltaSeconds: number,
  random: () => number = Math.random,
): void {
  for (const drill of entities) {
    if (drill.type !== BUILDING_DRILL || drill.constructing) {
      continue;
    }
    const output = getDrillOutput(drill, map, entities);
    let stored = drill.storedItems ?? 0;
    if (output.itemsPerSecond > 0 && stored < DRILL_ITEM_CAPACITY) {
      const progress = (accumulators.get(drill.id) ?? 0) + output.itemsPerSecond * deltaSeconds;
      const made = Math.min(Math.floor(progress + 1e-9), DRILL_ITEM_CAPACITY - stored);
      stored += made;
      accumulators.set(drill.id, Math.max(0, Math.min(1, progress - made)));
    } else if (output.itemsPerSecond <= 0) {
      accumulators.delete(drill.id);
    }
    drill.storedItems = stored;
    if (stored <= 0 || output.outputTiles.length === 0) {
      continue;
    }
    const candidates = [...output.outputTiles];
    for (let i = candidates.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
    }
    for (const tile of candidates) {
      const conveyor = findConveyorAt(entities, tile.x, tile.y);
      if (conveyor !== undefined && tryAcceptOnConveyor(conveyor, output.itemType, drill, conveyorItems)) {
        drill.storedItems = stored - 1;
        break;
      }
    }
  }
}
