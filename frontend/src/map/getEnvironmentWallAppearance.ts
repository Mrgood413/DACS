import { ENV_WALL_STONE } from '../config';
import type { WallAppearance } from '../types';

const WALL_APPEARANCES: Record<number, WallAppearance> = {
  [ENV_WALL_STONE]: { shape: 'stone', color: 0x9198a2 },
};

export function getEnvironmentWallAppearance(wallId: number): WallAppearance | null {
  return WALL_APPEARANCES[wallId] ?? null;
}
