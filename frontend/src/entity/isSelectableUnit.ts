import { UNIT_DRONE } from '../config';
import type { EntityType } from '../types';

export function isSelectableUnit(type: EntityType): boolean {
  return type === UNIT_DRONE;
}
