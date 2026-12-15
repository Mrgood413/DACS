import type { Point } from '../types';

export function getBuildLineOrigins(start: Point, end: Point, step: number): Point[] {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const horizontal = Math.abs(dx) >= Math.abs(dy);
  const distance = horizontal ? Math.abs(dx) : Math.abs(dy);
  const direction = Math.sign(horizontal ? dx : dy);
  const count = Math.floor(distance / step);

  const origins: Point[] = [];
  for (let i = 0; i <= count; i++) {
    const offset = i * step * direction;
    origins.push(horizontal ? { x: start.x + offset, y: start.y } : { x: start.x, y: start.y + offset });
  }
  return origins;
}
