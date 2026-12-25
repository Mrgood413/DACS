import { ORE_ITEMS } from '../config';

export function isOreTerrain(terrainId: number): boolean {
  return ORE_ITEMS[terrainId] !== undefined;
}
