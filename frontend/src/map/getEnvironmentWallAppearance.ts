import { ENV_WALL_BUSH, ENV_WALL_GRASS, ENV_WALL_NONE, ENV_WALL_STONE } from '../config';
import type { WallAppearance } from '../types';

const WALL_APPEARANCES: Record<number, WallAppearance> = {
  [ENV_WALL_STONE]: { shape: 'stone', color: 0x9198a2 },
  [ENV_WALL_GRASS]: { shape: 'grass', color: 0x589e32 },
  [ENV_WALL_BUSH]: { shape: 'bush', color: 0x4e8e2c },
};

export function getEnvironmentWallAppearance(wallId: number): WallAppearance | null {
  return WALL_APPEARANCES[wallId] ?? null;
}
