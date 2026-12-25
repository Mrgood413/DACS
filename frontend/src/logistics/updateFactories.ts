import { BUILDING_POWER_PLANT, FURNACE_RECIPES, POWER_PLANT_FUEL, POWER_PLANT_ON_SECONDS } from '../config';
import type { FurnaceRecipe } from '../config';
import type { ConveyorItems, CoreResources, Entity, ItemType } from '../types';
import { dumpItem } from './dumpItem';

const EPSILON = 1e-9;

function takeItems(block: Entity, amounts: Map<ItemType, number>): boolean {
  const inventory = block.inventory;
  if (inventory === undefined || [...amounts].some(([item, amount]) => (inventory.get(item) ?? 0) < amount)) {
    return false;
  }
  for (const [item, amount] of amounts) {
    inventory.set(item, (inventory.get(item) ?? 0) - amount);
  }
  return true;
}

function updateFurnace(
  furnace: Entity,
  recipe: FurnaceRecipe,
  deltaSeconds: number,
  dump: () => boolean,
): void {
  const power = furnace.powerEfficiency ?? 0;
  if (furnace.craftProgress !== undefined) {
    furnace.craftProgress += (deltaSeconds * power) / recipe.seconds;
    if (furnace.craftProgress >= 1 - EPSILON) {
      furnace.craftProgress = undefined;
      furnace.storedItems = 1;
    }
  }
  if ((furnace.storedItems ?? 0) > 0 && dump()) {
    furnace.storedItems = 0;
  }
  if (
    furnace.craftProgress === undefined &&
    (furnace.storedItems ?? 0) === 0 &&
    power > 0 &&
    takeItems(furnace, recipe.inputs)
  ) {
    furnace.craftProgress = 0;
  }
  furnace.working = furnace.craftProgress !== undefined && power > 0;
}

function updatePowerPlant(plant: Entity, deltaSeconds: number): void {
  const left = plant.burnSeconds ?? 0;
  let seconds = left > 0 ? left - deltaSeconds : 0;
  if (seconds <= EPSILON) {
    seconds = takeItems(plant, POWER_PLANT_FUEL) ? seconds + POWER_PLANT_ON_SECONDS : 0;
  }
  plant.burnSeconds = seconds;
  plant.working = seconds > 0;
}

export function updateFactories(
  entities: Entity[],
  conveyorItems: ConveyorItems,
  coreResources: CoreResources,
  deltaSeconds: number,
  random: () => number = Math.random,
): void {
  for (const block of entities) {
    if (block.constructing) {
      continue;
    }
    const recipe = FURNACE_RECIPES[block.type];
    if (recipe !== undefined) {
      updateFurnace(block, recipe, deltaSeconds, () =>
        dumpItem(block, recipe.output, entities, conveyorItems, coreResources, random),
      );
    } else if (block.type === BUILDING_POWER_PLANT) {
      updatePowerPlant(block, deltaSeconds);
    }
  }
}
