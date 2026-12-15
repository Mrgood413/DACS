import { BUILDING_CONVEYOR, BUILDING_ROUTER } from '../config';
import { getConveyorDirection } from '../logistics/getConveyorDirection';
import type { Entity } from '../types';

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
    if (source === undefined || source.type !== BUILDING_CONVEYOR || source.constructing) {
      continue;
    }
    const dir = getConveyorDirection(source.rotation);
    if (source.x + dir.x === junction.x && source.y + dir.y === junction.y) {
      return dir.y === 1 ? 2 : dir.y === -1 ? 0 : dir.x === 1 ? 1 : 3;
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
