import type { Point } from '../types';

const DIRECTIONS: Point[] = [
  { x: 0, y: -1 },
  { x: 1, y: 0 },
  { x: 0, y: 1 },
  { x: -1, y: 0 },
];

export function getConveyorDirection(rotation: number): Point {
  const index = ((Math.round(rotation) % 4) + 4) % 4;
  return DIRECTIONS[index] ?? DIRECTIONS[0];
}
