import { BUILDING_DRILL, BUILDING_WALL_DRILL, getStorage } from '../config';
import type { ConveyorItems, CoreResources, DrillAccumulators, Entity, EnvironmentMap } from '../types';
import { dumpItem } from './dumpItem';
import { getDrillOutput } from './getDrillOutput';

export function updateDrills(
  entities: Entity[],
  map: EnvironmentMap,
  accumulators: DrillAccumulators,
  conveyorItems: ConveyorItems,
  deltaSeconds: number,
  random: () => number = Math.random,
  coreResources: CoreResources = new Map(),
): void {
  for (const drill of entities) {
    if ((drill.type !== BUILDING_DRILL && drill.type !== BUILDING_WALL_DRILL) || drill.constructing) {
      continue;
    }
    const output = getDrillOutput(drill, map);
    const capacity = getStorage(drill.type);
    let stored = drill.storedItems ?? 0;
    drill.working = output.itemsPerSecond > 0 && stored < capacity;
    if (drill.working) {
      const progress = (accumulators.get(drill.id) ?? 0) + output.itemsPerSecond * deltaSeconds;
      const made = Math.min(Math.floor(progress + 1e-9), capacity - stored);
      stored += made;
      accumulators.set(drill.id, Math.max(0, Math.min(1, progress - made)));
    } else if (output.itemsPerSecond <= 0) {
      accumulators.delete(drill.id);
    }
    if (stored > 0 && dumpItem(drill, output.itemType, entities, conveyorItems, coreResources, random)) {
      stored -= 1;
    }
    drill.storedItems = stored;
  }
}
