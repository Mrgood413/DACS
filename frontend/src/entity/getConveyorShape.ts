import { BUILDING_CONVEYOR, BUILDING_JUNCTION, BUILDING_ROUTER } from '../config';
import { getConveyorDirection } from '../logistics/getConveyorDirection';
import type { ConveyorShape } from '../render/buildingArt';
import type { Entity } from '../types';

export function getConveyorShape(
  conveyor: Pick<Entity, 'x' | 'y' | 'rotation'>,
  findConveyorAt: (x: number, y: number) => Entity | undefined,
): ConveyorShape {
  const dir = getConveyorDirection(conveyor.rotation);
  const left = { x: dir.y, y: -dir.x };
  const right = { x: -dir.y, y: dir.x };
  const back = { x: -dir.x, y: -dir.y };

  const pointsAt = (source: Entity | undefined, x: number, y: number): boolean => {
    if (source === undefined || source.type !== BUILDING_CONVEYOR || source.constructing) {
      return false;
    }
    const sourceDir = getConveyorDirection(source.rotation);
    return source.x + sourceDir.x === x && source.y + sourceDir.y === y;
  };

  const feeds = (side: { x: number; y: number }, isBack: boolean): boolean => {
    const x = conveyor.x + side.x;
    const y = conveyor.y + side.y;
    const source = findConveyorAt(x, y);
    if (source === undefined || source.constructing) {
      return false;
    }
    if (source.type === BUILDING_ROUTER) {
      return true;
    }
    if (source.type === BUILDING_JUNCTION) {
      return isBack || pointsAt(findConveyorAt(x + side.x, y + side.y), x, y);
    }
    return pointsAt(source, conveyor.x, conveyor.y);
  };

  const fromBack = feeds(back, true);
  const fromLeft = feeds(left, false);
  const fromRight = feeds(right, false);

  if (fromLeft && fromRight) {
    return fromBack ? 'cross' : 'tee_sides';
  }
  if (fromLeft) {
    return fromBack ? 'tee_left' : 'curve_left';
  }
  if (fromRight) {
    return fromBack ? 'tee_right' : 'curve_right';
  }
  return 'straight';
}
