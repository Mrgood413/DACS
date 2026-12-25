import {
  TERRAIN_COAL_ORE,
  TERRAIN_COPPER_ORE,
  TERRAIN_CRYSTAL_ORE,
  TERRAIN_GRASS,
  TERRAIN_IRON_ORE,
  TERRAIN_SAND,
  TERRAIN_WATER,
  UNKNOWN_TILE_COLOR,
} from '../config';

const TERRAIN_COLORS: Record<number, number> = {
  [TERRAIN_GRASS]: 0x76b947,
  [TERRAIN_IRON_ORE]: 0x748ea4,
  [TERRAIN_COPPER_ORE]: 0xd97a38,
  [TERRAIN_COAL_ORE]: 0x3b3f47,
  [TERRAIN_CRYSTAL_ORE]: 0xb68cf0,
  [TERRAIN_SAND]: 0xe3cf8e,
  [TERRAIN_WATER]: 0x4e9ed6,
};

export function getTerrainColor(terrainId: number): number {
  return TERRAIN_COLORS[terrainId] ?? UNKNOWN_TILE_COLOR;
}
