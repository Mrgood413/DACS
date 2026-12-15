import { TERRAIN_COPPER_ORE, TERRAIN_IRON_ORE } from '../config';

const ORE_TERRAIN = new Set<number>([TERRAIN_IRON_ORE, TERRAIN_COPPER_ORE]);

export function isOreTerrain(terrainId: number): boolean {
  return ORE_TERRAIN.has(terrainId);
}
