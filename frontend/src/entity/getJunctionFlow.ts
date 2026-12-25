import { BUILDING_ROUTER } from '../config';
import type { Entity } from '../types';
import { pushesInto } from './getConveyorShape';

const NEIGHBOURS: ReadonlyArray<readonly [number, number]> = [
  [0, -1],
  [0, 1],
  [-1, 0],
  [1, 0],
];

export function getJunctionFlow(
  junction: Pick<Entity, 'x' | 'y'>,
  findConveyorAt: (x: number, y: number) => Entity | undefined,
): number | null {
  for (const [dx, dy] of NEIGHBOURS) {
    const source = findConveyorAt(junction.x + dx, junction.y + dy);
    if (pushesInto(source, junction.x, junction.y)) {
      return dy === -1 ? 2 : dy === 1 ? 0 : dx === -1 ? 1 : 3;
    }
  }
  for (const [dx, dy] of NEIGHBOURS) {
    const source = findConveyorAt(junction.x + dx, junction.y + dy);
    if (source !== undefined && source.type === BUILDING_ROUTER && !source.constructing) {
      return dy === -1 ? 2 : dy === 1 ? 0 : dx === -1 ? 1 : 3;
    }
  }
  return null;
}
