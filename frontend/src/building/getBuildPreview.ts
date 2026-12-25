import { getEntityDefinition } from '../entity/getEntityDefinition';
import type { BuildGhost, BuildPlan, Entity, EntityType, EnvironmentMap, Point } from '../types';
import { getBlockedTiles } from './getBlockedTiles';
import { getBuildLineOrigins } from './getBuildLineOrigins';
import { getPlacementOrigin } from './getPlacementOrigin';

export function getBuildPreview(
  map: EnvironmentMap,
  entities: Entity[],
  plans: BuildPlan[],
  type: EntityType,
  startTile: Point | null,
  endTile: Point,
  rotation = 0,
): BuildGhost[] {
  const endOrigin = getPlacementOrigin(endTile, type);
  const { width, height, rotatable } = getEntityDefinition(type);
  const ghostRotation = rotatable ? ((rotation % 4) + 4) % 4 : 0;
  const origins =
    startTile === null
      ? [endOrigin]
      : getBuildLineOrigins(getPlacementOrigin(startTile, type), endOrigin, Math.max(width, height));

  const taken: BuildPlan[] = [...plans];
  const ghosts: BuildGhost[] = [];
  for (const origin of origins) {
    const blockedTiles = getBlockedTiles(map, entities, taken, type, origin.x, origin.y, ghostRotation);
    const valid = blockedTiles.length === 0;
    ghosts.push({ type, x: origin.x, y: origin.y, rotation: ghostRotation, valid, blockedTiles });
    if (valid) {
      taken.push({ type, x: origin.x, y: origin.y, rotation: ghostRotation, entityId: null });
    }
  }
  return ghosts;
}
