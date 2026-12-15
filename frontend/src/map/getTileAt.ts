import { TILE_SIZE } from '../config';
import type { Point } from '../types';

export function getTileAt(worldX: number, worldY: number): Point {
  return {
    x: Math.floor(worldX / TILE_SIZE),
    y: Math.floor(worldY / TILE_SIZE),
  };
}
