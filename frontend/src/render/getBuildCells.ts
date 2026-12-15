import type { Point } from '../types';

export function getBuildCells(count: number, columns: number, rows: number): Point[] {
  return Array.from({ length: Math.max(0, Math.min(count, columns * rows)) }, (_, index) => {
    const fromBottom = Math.floor(index / columns);
    const step = index % columns;
    return { x: fromBottom % 2 === 0 ? step : columns - 1 - step, y: rows - 1 - fromBottom };
  });
}
