import { BUILDING_ROUTER } from '../config';
import type { Entity } from '../types';

export function getEntryProgress(source: Pick<Entity, 'type'>): number {
  return source.type === BUILDING_ROUTER ? -0.5 : 0;
}
